import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class SettingsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async getSettings(tenantId: string, companyId?: string) {
    const tid = BigInt(tenantId);
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tid },
    });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const company = companyId
      ? await this.prisma.company.findUnique({ where: { id: BigInt(companyId) } })
      : await this.prisma.company.findFirst({ where: { tenantId: tid } });

    const roles = await this.prisma.role.findMany({
      where: { tenantId: tid, deletedAt: null },
      include: {
        _count: {
          select: { userRoles: true },
        },
      },
      orderBy: { id: 'asc' },
    });

    const usersCount = await this.prisma.user.count({
      where: { tenantId: tid, isActive: true, deletedAt: null },
    });

    return {
      tenant: {
        id: tenant.id.toString(),
        name: tenant.name,
        subdomain: tenant.subdomain,
        plan: tenant.plan,
        isActive: tenant.isActive,
      },
      company: company
        ? {
            id: company.id.toString(),
            name: company.name,
            gstin: company.gstin || '',
            pan: company.pan || '',
            baseCurrency: company.baseCurrency,
          }
        : null,
      roles: roles.map((r) => ({
        key: r.id.toString(),
        id: r.id.toString(),
        role: r.name,
        scope: r.description || 'Tenant Scoped',
        count: r._count.userRoles,
      })),
      usersCount,
    };
  }

  async updateSettings(dto: any, user: any) {
    const tid = BigInt(user.tenantId);

    if (dto.subdomain) {
      const existing = await this.prisma.tenant.findFirst({
        where: {
          subdomain: dto.subdomain,
          id: { not: tid },
        },
      });
      if (existing) {
        throw new ConflictException('Subdomain is already taken');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.tenant.update({
        where: { id: tid },
        data: {
          ...(dto.companyName ? { name: dto.companyName } : {}),
          ...(dto.subdomain ? { subdomain: dto.subdomain } : {}),
          ...(dto.plan ? { plan: dto.plan } : {}),
        },
      });

      const company = user.companyId
        ? await tx.company.findUnique({ where: { id: BigInt(user.companyId) } })
        : await tx.company.findFirst({ where: { tenantId: tid } });

      if (company) {
        await tx.company.update({
          where: { id: company.id },
          data: {
            ...(dto.companyName ? { name: dto.companyName } : {}),
            ...(dto.gstin !== undefined ? { gstin: dto.gstin || null } : {}),
            ...(dto.pan !== undefined ? { pan: dto.pan || null } : {}),
            ...(dto.baseCurrency ? { baseCurrency: dto.baseCurrency } : {}),
          },
        });
      }
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'settings',
      'updated',
      'Tenant Settings Updated',
      'Organization and billing configuration saved.',
    );

    return this.getSettings(user.tenantId, user.companyId);
  }
}
