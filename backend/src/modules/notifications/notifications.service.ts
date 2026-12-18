import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsGateway } from './notifications.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
  ) {}

  async listForUser(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId: BigInt(userId) },
      orderBy: { sentAt: 'desc' },
      take: 25,
    });
  }

  async markAsRead(id: string, userId: string) {
    return this.prisma.notification.updateMany({
      where: {
        id: BigInt(id),
        userId: BigInt(userId),
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }

  async markAllRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: {
        userId: BigInt(userId),
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }

  async notifyTenantUsers(
    tenantId: string | bigint,
    module: string,
    action: string,
    title: string,
    messageText: string,
    payload?: any,
  ) {
    const tid = BigInt(tenantId);
    const users = await this.prisma.user.findMany({
      where: { tenantId: tid, isActive: true, deletedAt: null },
      select: { id: true },
    });

    if (users.length > 0) {
      await this.prisma.notification.createMany({
        data: users.map((u) => ({
          userId: u.id,
          title: title.slice(0, 100),
          message: messageText,
          isRead: false,
        })),
      });
    }

    const tenantStr = tid.toString();
    this.gateway.notifyTenant(tenantStr, 'data:updated', {
      module,
      action,
      payload,
      timestamp: new Date().toISOString(),
    });
    this.gateway.notifyTenant(tenantStr, 'notification:new', {
      title,
      message: messageText,
      module,
      sentAt: new Date().toISOString(),
    });
  }

  emitDataUpdate(tenantId: string | bigint, module: string, action: string, payload?: any) {
    this.gateway.notifyTenant(tenantId.toString(), 'data:updated', {
      module,
      action,
      payload,
      timestamp: new Date().toISOString(),
    });
  }
}
