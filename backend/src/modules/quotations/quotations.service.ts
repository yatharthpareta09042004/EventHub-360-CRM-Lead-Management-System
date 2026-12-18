import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class QuotationsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async findAll(tenantId: string) {
    return this.prisma.quotation.findMany({
      where: {
        lead: {
          company: { tenantId: BigInt(tenantId) },
          deletedAt: null,
        },
      },
      include: {
        lead: {
          include: { contact: true },
        },
        quotationLines: true,
        bookings: {
          where: { deletedAt: null },
          select: { id: true, bookingRef: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(dto: any, user: any) {
    const leadId = BigInt(dto.leadId);
    const lead = await this.prisma.lead.findFirst({
      where: {
        id: leadId,
        company: { tenantId: BigInt(user.tenantId) },
        deletedAt: null,
      },
      include: { contact: true },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found for your tenant');
    }

    const total = Number(dto.total || 0);
    if (total <= 0) {
      throw new BadRequestException('Quotation total must be greater than 0');
    }

    const subtotal = Number((total / 1.18).toFixed(2));
    const tax = Number((total - subtotal).toFixed(2));
    const estimatedCost = dto.estimatedCost !== undefined ? Number(dto.estimatedCost) : Number((subtotal * 0.7).toFixed(2));
    const margin = Number((subtotal - estimatedCost).toFixed(2));

    const existingCount = await this.prisma.quotation.count({
      where: { leadId },
    });

    const expiryDate = dto.expiryDate
      ? new Date(dto.expiryDate)
      : new Date(Date.now() + 30 * 24 * 3600 * 1000);

    const quotation = await this.prisma.quotation.create({
      data: {
        leadId,
        version: existingCount + 1,
        subtotal,
        tax,
        total,
        margin,
        status: 'Draft',
        expiryDate,
        quotationLines: Array.isArray(dto.lines) && dto.lines.length > 0
          ? {
              create: dto.lines.map((line: any) => ({
                itemType: line.itemType || 'Package',
                description: line.description || 'Event Package',
                quantity: Number(line.quantity || 1),
                cost: Number(line.cost || 0),
                rate: Number(line.rate || 0),
                taxRate: 18,
                amount: Number(line.amount || line.rate || 0),
              })),
            }
          : {
              create: [
                {
                  itemType: 'Package',
                  description: `${lead.eventType} Consolidated Package`,
                  quantity: 1,
                  cost: estimatedCost,
                  rate: subtotal,
                  taxRate: 18,
                  amount: total,
                },
              ],
            },
      },
      include: {
        lead: { include: { contact: true } },
        quotationLines: true,
        bookings: true,
      },
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'quotations',
      'created',
      'Quotation Drafted',
      `Quotation #${quotation.id} (v${quotation.version}) drafted for ${lead.contact.firstName} ${lead.contact.lastName}.`,
      { id: quotation.id.toString() },
    );

    return quotation;
  }

  async sendQuote(id: string, user: any) {
    const existing = await this.prisma.quotation.findFirst({
      where: {
        id: BigInt(id),
        lead: { company: { tenantId: BigInt(user.tenantId) } },
      },
      include: { lead: { include: { contact: true } } },
    });

    if (!existing) {
      throw new NotFoundException('Quotation not found');
    }

    const updated = await this.prisma.quotation.update({
      where: { id: existing.id },
      data: { status: 'Sent' },
      include: {
        lead: { include: { contact: true } },
        quotationLines: true,
        bookings: true,
      },
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'quotations',
      'sent',
      'Quotation Sent',
      `Quotation #${updated.id} sent to ${existing.lead.contact.firstName} ${existing.lead.contact.lastName}.`,
      { id: updated.id.toString() },
    );

    return updated;
  }

  async convertToBooking(id: string, user: any) {
    const existing = await this.prisma.quotation.findFirst({
      where: {
        id: BigInt(id),
        lead: { company: { tenantId: BigInt(user.tenantId) } },
      },
      include: {
        lead: { include: { contact: true } },
        bookings: { where: { deletedAt: null } },
      },
    });

    if (!existing) {
      throw new NotFoundException('Quotation not found');
    }

    if (existing.bookings.length > 0) {
      throw new BadRequestException(`Quotation already converted to booking ${existing.bookings[0].bookingRef}`);
    }

    const tenantId = BigInt(user.tenantId);
    const year = new Date().getFullYear();

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedQuote = await tx.quotation.update({
        where: { id: existing.id },
        data: { status: 'Approved' },
      });

      // Move linked lead to Won if Won stage exists
      const wonStage = await tx.pipelineStage.findFirst({
        where: { companyId: existing.lead.companyId, name: 'Won' },
      });
      if (wonStage) {
        await tx.lead.update({
          where: { id: existing.leadId },
          data: { stageId: wonStage.id },
        });
      }

      const bookingCount = await tx.booking.count();
      const bookingRef = `EH-${year}-${String(bookingCount + 1).padStart(4, '0')}-${Date.now().toString().slice(-3)}`;

      const booking = await tx.booking.create({
        data: {
          tenantId,
          quotationId: existing.id,
          bookingRef,
          status: 'Confirmed',
        },
      });

      const eventDate = existing.lead.eventDate || new Date(Date.now() + 30 * 24 * 3600 * 1000);
      const endDate = new Date(eventDate.getTime() + 8 * 3600 * 1000);

      const event = await tx.event.create({
        data: {
          bookingId: booking.id,
          title: `${existing.lead.contact.firstName} ${existing.lead.contact.lastName} — ${existing.lead.eventType}`,
          startDt: eventDate,
          endDt: endDate,
          headcount: 100,
          status: 'Planning',
        },
      });

      const invCount = await tx.invoice.count();
      const invoiceNumber = `INV-${year}-${String(invCount + 1).padStart(4, '0')}-${Date.now().toString().slice(-3)}`;

      const invoice = await tx.invoice.create({
        data: {
          bookingId: booking.id,
          invoiceNumber,
          type: 'Tax',
          subtotal: existing.subtotal,
          tax: existing.tax,
          total: existing.total,
          balance: existing.total,
          status: 'Issued',
          dueDate: existing.expiryDate || new Date(Date.now() + 15 * 24 * 3600 * 1000),
        },
      });

      return { quotation: updatedQuote, booking, event, invoice };
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'quotations',
      'converted',
      'Quotation Approved & Booked',
      `Quotation #${existing.id} locked as Booking ${result.booking.bookingRef}. Event & Invoice ${result.invoice.invoiceNumber} created.`,
      {
        quotationId: existing.id.toString(),
        bookingId: result.booking.id.toString(),
      },
    );
    this.notifications.emitDataUpdate(user.tenantId, 'bookings', 'created');
    this.notifications.emitDataUpdate(user.tenantId, 'events', 'created');
    this.notifications.emitDataUpdate(user.tenantId, 'finance', 'created');
    this.notifications.emitDataUpdate(user.tenantId, 'leads', 'updated');

    return result;
  }
}
