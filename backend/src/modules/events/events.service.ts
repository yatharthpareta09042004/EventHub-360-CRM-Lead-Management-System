import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class EventsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async findAll(tenantId: string) {
    return this.prisma.event.findMany({
      where: {
        booking: { tenantId: BigInt(tenantId), deletedAt: null },
        deletedAt: null,
      },
      include: {
        booking: {
          include: {
            quotation: {
              include: {
                lead: { include: { contact: true } },
              },
            },
          },
        },
        eventTasks: {
          include: {
            assignee: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        budgets: {
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { startDt: 'asc' },
    });
  }

  async listStaff(tenantId: string) {
    return this.prisma.user.findMany({
      where: {
        tenantId: BigInt(tenantId),
        isActive: true,
        deletedAt: null,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
      },
      orderBy: { firstName: 'asc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const event = await this.prisma.event.findFirst({
      where: {
        id: BigInt(id),
        booking: { tenantId: BigInt(tenantId) },
        deletedAt: null,
      },
      include: {
        booking: true,
        eventTasks: {
          include: {
            assignee: { select: { id: true, firstName: true, lastName: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
        eventVendors: { include: { vendor: true } },
        eventGuests: { include: { guest: true } },
        budgets: true,
      },
    });
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    return event;
  }

  async create(dto: any, user: any) {
    const booking = await this.prisma.booking.findFirst({
      where: {
        id: BigInt(dto.bookingId),
        tenantId: BigInt(user.tenantId),
        deletedAt: null,
      },
    });
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const event = await this.prisma.event.create({
      data: {
        bookingId: booking.id,
        title: dto.title,
        startDt: new Date(dto.startDt),
        endDt: new Date(dto.endDt || dto.startDt),
        headcount: Number(dto.headcount || 100),
        status: dto.status || 'Planning',
      },
      include: {
        booking: true,
        eventTasks: true,
        budgets: true,
      },
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'events',
      'created',
      'New Event Project Created',
      `${event.title} scheduled.`,
      { id: event.id.toString() },
    );

    return event;
  }

  async createTask(eventId: string, dto: any, user: any) {
    const event = await this.prisma.event.findFirst({
      where: {
        id: BigInt(eventId),
        booking: { tenantId: BigInt(user.tenantId) },
        deletedAt: null,
      },
    });
    if (!event) {
      throw new NotFoundException('Event not found');
    }

    const task = await this.prisma.eventTask.create({
      data: {
        eventId: event.id,
        assigneeId: dto.assigneeId ? BigInt(dto.assigneeId) : null,
        title: dto.title,
        description: dto.description || null,
        priority: dto.priority || 'Medium',
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        status: dto.status || 'Pending',
      },
      include: {
        assignee: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'events',
      'task_created',
      'New Event Task Added',
      `"${task.title}" added to ${event.title}.`,
      { eventId, taskId: task.id.toString() },
    );

    return task;
  }

  async updateTaskStatus(eventId: string, taskId: string, status: string, user: any) {
    const event = await this.prisma.event.findFirst({
      where: {
        id: BigInt(eventId),
        booking: { tenantId: BigInt(user.tenantId) },
      },
    });
    if (!event) {
      throw new NotFoundException('Event not found');
    }

    const existingTask = await this.prisma.eventTask.findFirst({
      where: { id: BigInt(taskId), eventId: event.id },
    });
    if (!existingTask) {
      throw new NotFoundException('Task not found');
    }

    const updated = await this.prisma.eventTask.update({
      where: { id: existingTask.id },
      data: { status },
      include: {
        assignee: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    this.notifications.emitDataUpdate(user.tenantId, 'events', 'task_updated', {
      eventId,
      taskId,
      status,
    });

    return updated;
  }

  async addBudget(eventId: string, dto: any, user: any) {
    const event = await this.prisma.event.findFirst({
      where: {
        id: BigInt(eventId),
        booking: { tenantId: BigInt(user.tenantId) },
      },
    });
    if (!event) {
      throw new NotFoundException('Event not found');
    }

    const estimated = Number(dto.estimated || 0);
    const actual = Number(dto.actual || 0);
    const variance = estimated - actual;

    const budget = await this.prisma.budget.create({
      data: {
        eventId: event.id,
        category: dto.category,
        estimated,
        actual,
        variance,
        notes: dto.notes || null,
      },
    });

    this.notifications.emitDataUpdate(user.tenantId, 'events', 'budget_added', {
      eventId,
      budgetId: budget.id.toString(),
    });
    this.notifications.emitDataUpdate(user.tenantId, 'finance', 'updated');

    return budget;
  }
}
