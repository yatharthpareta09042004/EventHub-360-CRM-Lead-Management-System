import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class LeadsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  private async resolveCompanyId(user: any): Promise<bigint> {
    if (user.companyId) {
      return BigInt(user.companyId);
    }
    const company = await this.prisma.company.findFirst({
      where: { tenantId: BigInt(user.tenantId) },
    });
    if (!company) {
      throw new BadRequestException('No company associated with your tenant');
    }
    return company.id;
  }

  async findAll(tenantId: string, companyId?: string) {
    const where: any = { deletedAt: null };
    if (companyId) {
      where.companyId = BigInt(companyId);
    } else if (tenantId) {
      where.company = { tenantId: BigInt(tenantId) };
    }

    return this.prisma.lead.findMany({
      where,
      include: {
        contact: true,
        stage: true,
        owner: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(dto: any, user: any) {
    const companyId = await this.resolveCompanyId(user);
    const stageName = dto.stage || 'New';

    const lead = await this.prisma.$transaction(async (tx) => {
      let stage = await tx.pipelineStage.findFirst({
        where: { companyId, name: stageName },
      });

      if (!stage) {
        stage = await tx.pipelineStage.create({
          data: {
            companyId,
            name: stageName,
            sortOrder: 1,
          },
        });
      }

      const fullName = (dto.contactName || '').trim();
      const parts = fullName.split(/\s+/);
      const firstName = parts[0] || 'Client';
      const lastName = parts.slice(1).join(' ') || '-';

      const contact = await tx.contact.create({
        data: {
          companyId,
          firstName,
          lastName,
          phone: dto.phone || '',
          email: dto.email || null,
        },
      });

      return tx.lead.create({
        data: {
          companyId,
          contactId: contact.id,
          stageId: stage.id,
          ownerId: BigInt(user.id),
          source: dto.source || 'Website',
          eventType: dto.eventType || 'Wedding',
          eventDate: dto.eventDate ? new Date(dto.eventDate) : null,
          budget: Number(dto.budget || 0),
          notes: dto.notes || null,
        },
        include: {
          contact: true,
          stage: true,
          owner: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
      });
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'leads',
      'created',
      'New CRM Lead Created',
      `${lead.contact.firstName} ${lead.contact.lastName} (${lead.eventType}) added to pipeline.`,
      { id: lead.id.toString() },
    );

    return lead;
  }

  async updateStage(id: string, stageName: string, user: any) {
    const companyId = await this.resolveCompanyId(user);
    const existing = await this.prisma.lead.findFirst({
      where: {
        id: BigInt(id),
        companyId,
        deletedAt: null,
      },
      include: { contact: true },
    });

    if (!existing) {
      throw new NotFoundException('Lead not found');
    }

    let stage = await this.prisma.pipelineStage.findFirst({
      where: { companyId, name: stageName },
    });

    if (!stage) {
      stage = await this.prisma.pipelineStage.create({
        data: {
          companyId,
          name: stageName,
          sortOrder: 1,
        },
      });
    }

    const updated = await this.prisma.lead.update({
      where: { id: existing.id },
      data: { stageId: stage.id },
      include: {
        contact: true,
        stage: true,
        owner: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'leads',
      'stage_updated',
      'Lead Pipeline Updated',
      `${existing.contact.firstName} ${existing.contact.lastName} moved to ${stageName}.`,
      { id: updated.id.toString(), stage: stageName },
    );

    return updated;
  }

  async remove(id: string, user: any) {
    const companyId = await this.resolveCompanyId(user);
    const existing = await this.prisma.lead.findFirst({
      where: { id: BigInt(id), companyId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Lead not found');
    }

    await this.prisma.lead.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    this.notifications.emitDataUpdate(user.tenantId, 'leads', 'deleted', { id });
    return { success: true };
  }
}
