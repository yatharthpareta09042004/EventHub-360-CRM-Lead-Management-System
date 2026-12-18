import { Injectable, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateUserDto } from './dto/users.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async findAll(tenantId: string) {
    const users = await this.prisma.user.findMany({
      where: {
        tenantId: BigInt(tenantId),
        deletedAt: null,
      },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return users.map((u) => ({
      id: u.id.toString(),
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      phone: u.phone || '',
      isActive: u.isActive,
      roles: u.userRoles.map((ur) => ur.role.name),
      createdAt: u.createdAt,
    }));
  }

  async create(dto: CreateUserDto, currentUser: any) {
    const tenantId = BigInt(currentUser.tenantId);

    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const role = await this.prisma.role.findFirst({
      where: { tenantId, name: dto.roleName, deletedAt: null },
    });
    if (!role) {
      throw new BadRequestException(`Role "${dto.roleName}" does not exist for this tenant`);
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          tenantId,
          companyId: currentUser.companyId ? BigInt(currentUser.companyId) : null,
          email: dto.email,
          passwordHash,
          firstName: dto.firstName,
          lastName: dto.lastName,
          phone: dto.phone || null,
          isActive: true,
        },
      });

      await tx.userRole.create({
        data: {
          userId: user.id,
          roleId: role.id,
        },
      });

      return user;
    });

    await this.notifications.notifyTenantUsers(
      currentUser.tenantId,
      'settings',
      'user_created',
      'Team Member Added',
      `${created.firstName} ${created.lastName} joined as ${role.name}.`,
    );

    return {
      id: created.id.toString(),
      email: created.email,
      firstName: created.firstName,
      lastName: created.lastName,
      phone: created.phone || '',
      isActive: created.isActive,
      roles: [role.name],
      createdAt: created.createdAt,
    };
  }

  async updateRole(id: string, roleName: string, currentUser: any) {
    const tenantId = BigInt(currentUser.tenantId);
    const target = await this.prisma.user.findFirst({
      where: { id: BigInt(id), tenantId, deletedAt: null },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }

    const role = await this.prisma.role.findFirst({
      where: { tenantId, name: roleName, deletedAt: null },
    });
    if (!role) {
      throw new BadRequestException(`Role "${roleName}" not found`);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({ where: { userId: target.id } });
      await tx.userRole.create({
        data: { userId: target.id, roleId: role.id },
      });
    });

    this.notifications.emitDataUpdate(currentUser.tenantId, 'settings', 'user_role_updated');
    return { success: true, role: role.name };
  }

  async updateStatus(id: string, isActive: boolean, currentUser: any) {
    const tenantId = BigInt(currentUser.tenantId);
    if (id === currentUser.id && !isActive) {
      throw new BadRequestException('You cannot deactivate your own active admin account');
    }

    const target = await this.prisma.user.findFirst({
      where: { id: BigInt(id), tenantId, deletedAt: null },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }

    await this.prisma.user.update({
      where: { id: target.id },
      data: { isActive },
    });

    this.notifications.emitDataUpdate(currentUser.tenantId, 'settings', 'user_status_updated');
    return { success: true, isActive };
  }
}
