import { Injectable, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class BookingsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async findAll(tenantId: string) {
    return this.prisma.booking.findMany({
      where: {
        tenantId: BigInt(tenantId),
        deletedAt: null,
      },
      include: {
        quotation: {
          include: {
            lead: {
              include: { contact: true },
            },
          },
        },
        bookingHolds: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
        },
        deposits: true,
        events: {
          where: { deletedAt: null },
          select: { id: true, title: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  private async assertNoHoldConflict(
    tx: any,
    tenantId: bigint,
    resourceId: string,
    heldFrom: Date,
    heldTo: Date,
    excludeBookingId?: bigint,
  ) {
    const now = new Date();
    const conflict = await tx.bookingHold.findFirst({
      where: {
        resourceId,
        isActive: true,
        heldFrom: { lte: heldTo },
        heldTo: { gte: heldFrom },
        booking: {
          tenantId,
          deletedAt: null,
          status: { not: 'Cancelled' },
          ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
        },
        OR: [
          { booking: { status: 'Confirmed' } },
          { expiresAt: { gt: now } },
        ],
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
      },
    });

    if (conflict) {
      const contact = conflict.booking?.quotation?.lead?.contact;
      const clientLabel = contact ? `${contact.firstName} ${contact.lastName}` : conflict.booking.bookingRef;
      throw new ConflictException(
        `Double-booking conflict: "${resourceId}" is already held/booked for ${clientLabel} (${conflict.booking.bookingRef}) during this date range.`,
      );
    }
  }

  async create(dto: any, user: any) {
    const tenantId = BigInt(user.tenantId);
    const resourceId = dto.resourceId || 'Main Banquet Hall';
    const holdHours = Number(dto.holdHours || 48);
    const heldFrom = dto.heldFrom ? new Date(dto.heldFrom) : new Date();
    const heldTo = dto.heldTo ? new Date(dto.heldTo) : new Date(heldFrom.getTime() + 12 * 3600 * 1000);
    const expiresAt = new Date(Date.now() + holdHours * 3600 * 1000);

    const created = await this.prisma.$transaction(async (tx) => {
      await this.assertNoHoldConflict(tx, tenantId, resourceId, heldFrom, heldTo);

      let quotationId: bigint;
      if (dto.quotationId) {
        const quotation = await tx.quotation.findFirst({
          where: {
            id: BigInt(dto.quotationId),
            lead: { company: { tenantId } },
          },
        });
        if (!quotation) {
          throw new NotFoundException('Selected quotation not found');
        }
        quotationId = quotation.id;
      } else if (dto.leadId) {
        const lead = await tx.lead.findFirst({
          where: {
            id: BigInt(dto.leadId),
            company: { tenantId },
            deletedAt: null,
          },
        });
        if (!lead) {
          throw new NotFoundException('Selected lead not found');
        }
        const total = Number(dto.amount || lead.budget || 500000);
        const subtotal = Number((total / 1.18).toFixed(2));
        const tax = Number((total - subtotal).toFixed(2));
        const margin = Number((subtotal * 0.3).toFixed(2));
        const quotation = await tx.quotation.create({
          data: {
            leadId: lead.id,
            version: 1,
            subtotal,
            tax,
            total,
            margin,
            status: 'Sent',
            expiryDate: expiresAt,
          },
        });
        quotationId = quotation.id;
      } else {
        throw new BadRequestException('Please select an existing Quotation or Lead to place a booking hold.');
      }

      const count = await tx.booking.count();
      const bookingRef = `BKG-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}-${Date.now().toString().slice(-3)}`;

      const booking = await tx.booking.create({
        data: {
          tenantId,
          quotationId,
          bookingRef,
          status: dto.status || 'Tentative',
          holdExpiresAt: expiresAt,
        },
      });

      await tx.bookingHold.create({
        data: {
          bookingId: booking.id,
          resourceId,
          heldFrom,
          heldTo,
          expiresAt,
          isActive: true,
        },
      });

      return tx.booking.findUnique({
        where: { id: booking.id },
        include: {
          quotation: {
            include: {
              lead: { include: { contact: true } },
            },
          },
          bookingHolds: true,
          deposits: true,
          events: true,
        },
      });
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'bookings',
      'created',
      'New Resource Hold Placed',
      `${resourceId} held under ${created?.bookingRef} for ${holdHours} hours.`,
      { id: created?.id.toString() },
    );

    return created;
  }

  async confirm(id: string, user: any) {
    const tenantId = BigInt(user.tenantId);
    const existing = await this.prisma.booking.findFirst({
      where: { id: BigInt(id), tenantId, deletedAt: null },
      include: {
        quotation: {
          include: {
            lead: { include: { contact: true } },
          },
        },
        bookingHolds: { where: { isActive: true } },
        events: { where: { deletedAt: null } },
      },
    });

    if (!existing) {
      throw new NotFoundException('Booking not found');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.booking.update({
        where: { id: existing.id },
        data: {
          status: 'Confirmed',
          holdExpiresAt: null,
        },
      });

      await tx.quotation.update({
        where: { id: existing.quotationId },
        data: { status: 'Approved' },
      });

      if (existing.events.length === 0) {
        const firstHold = existing.bookingHolds[0];
        const startDt = firstHold?.heldFrom || existing.quotation.lead.eventDate || new Date();
        const endDt = firstHold?.heldTo || new Date(startDt.getTime() + 8 * 3600 * 1000);
        await tx.event.create({
          data: {
            bookingId: existing.id,
            title: `${existing.quotation.lead.contact.firstName} ${existing.quotation.lead.contact.lastName} — ${existing.quotation.lead.eventType}`,
            startDt,
            endDt,
            headcount: 100,
            status: 'Planning',
          },
        });
      }

      const existingInvoice = await tx.invoice.findFirst({
        where: { bookingId: existing.id, deletedAt: null },
      });
      if (!existingInvoice) {
        const invCount = await tx.invoice.count();
        const invoiceNumber = `INV-${new Date().getFullYear()}-${String(invCount + 1).padStart(4, '0')}-${Date.now().toString().slice(-3)}`;
        await tx.invoice.create({
          data: {
            bookingId: existing.id,
            invoiceNumber,
            type: 'Tax',
            subtotal: existing.quotation.subtotal,
            tax: existing.quotation.tax,
            total: existing.quotation.total,
            balance: existing.quotation.total,
            status: 'Issued',
            dueDate: new Date(Date.now() + 15 * 24 * 3600 * 1000),
          },
        });
      }

      return updated;
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'bookings',
      'confirmed',
      'Booking Confirmed',
      `Booking ${existing.bookingRef} confirmed. Event & Invoice synced.`,
      { id: result.id.toString() },
    );
    this.notifications.emitDataUpdate(user.tenantId, 'events', 'created');
    this.notifications.emitDataUpdate(user.tenantId, 'finance', 'created');
    this.notifications.emitDataUpdate(user.tenantId, 'quotations', 'updated');

    return result;
  }

  async hold(id: string, dto: any, user: any) {
    const tenantId = BigInt(user.tenantId);
    const booking = await this.prisma.booking.findFirst({
      where: { id: BigInt(id), tenantId, deletedAt: null },
    });
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const resourceId = dto.resourceId || 'Main Banquet Hall';
    const holdHours = Number(dto.holdHours || 48);
    const heldFrom = dto.heldFrom ? new Date(dto.heldFrom) : new Date();
    const heldTo = dto.heldTo ? new Date(dto.heldTo) : new Date(heldFrom.getTime() + 12 * 3600 * 1000);
    const expiresAt = new Date(Date.now() + holdHours * 3600 * 1000);

    const hold = await this.prisma.$transaction(async (tx) => {
      await this.assertNoHoldConflict(tx, tenantId, resourceId, heldFrom, heldTo, booking.id);
      return tx.bookingHold.create({
        data: {
          bookingId: booking.id,
          resourceId,
          heldFrom,
          heldTo,
          expiresAt,
          isActive: true,
        },
      });
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'bookings',
      'hold_created',
      'Resource Hold Added',
      `${resourceId} held for booking ${booking.bookingRef}.`,
      { bookingId: id, holdId: hold.id.toString() },
    );

    return hold;
  }

  async getLogs(id: string, tenantId: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: BigInt(id), tenantId: BigInt(tenantId) },
      include: {
        bookingHolds: { orderBy: { createdAt: 'desc' } },
        deposits: { orderBy: { createdAt: 'desc' } },
        invoices: { include: { payments: true } },
      },
    });
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }
    return booking;
  }
}
