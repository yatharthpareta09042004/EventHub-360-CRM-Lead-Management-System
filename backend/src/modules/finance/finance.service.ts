import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

@Injectable()
export class FinanceService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  private async resolveCompanyId(tenantId: string, companyId?: string): Promise<bigint> {
    if (companyId) {
      return BigInt(companyId);
    }
    const company = await this.prisma.company.findFirst({
      where: { tenantId: BigInt(tenantId) },
    });
    if (!company) {
      throw new BadRequestException('No company associated with tenant');
    }
    return company.id;
  }

  async findAllInvoices(tenantId: string) {
    return this.prisma.invoice.findMany({
      where: {
        booking: { tenantId: BigInt(tenantId), deletedAt: null },
        deletedAt: null,
      },
      include: {
        booking: {
          include: {
            quotation: {
              include: {
                lead: {
                  include: { contact: true },
                },
              },
            },
          },
        },
        payments: {
          orderBy: { paymentDate: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createInvoice(dto: any, user: any) {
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

    const total = Number(dto.total || 0);
    if (total <= 0) {
      throw new BadRequestException('Invoice total must be greater than 0');
    }

    const subtotal = dto.subtotal !== undefined ? Number(dto.subtotal) : Number((total / 1.18).toFixed(2));
    const tax = dto.tax !== undefined ? Number(dto.tax) : Number((total - subtotal).toFixed(2));
    const count = await this.prisma.invoice.count();
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}-${Date.now().toString().slice(-3)}`;

    const invoice = await this.prisma.invoice.create({
      data: {
        bookingId: booking.id,
        invoiceNumber,
        type: dto.type || 'Tax',
        subtotal,
        tax,
        total,
        balance: total,
        status: 'Issued',
        dueDate: dto.dueDate ? new Date(dto.dueDate) : new Date(Date.now() + 15 * 24 * 3600 * 1000),
      },
      include: {
        booking: {
          include: {
            quotation: {
              include: { lead: { include: { contact: true } } },
            },
          },
        },
        payments: true,
      },
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'finance',
      'invoice_created',
      'Invoice Issued',
      `${invoice.invoiceNumber} issued for ₹${total.toLocaleString('en-IN')}.`,
      { id: invoice.id.toString() },
    );

    return invoice;
  }

  async recordPayment(dto: any, user: any) {
    const invoice = await this.prisma.invoice.findFirst({
      where: {
        id: BigInt(dto.invoiceId),
        booking: { tenantId: BigInt(user.tenantId) },
        deletedAt: null,
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    const amount = Number(dto.amount || 0);
    if (amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than 0');
    }
    if (amount > Number(invoice.balance)) {
      throw new BadRequestException('Collected amount cannot exceed outstanding invoice balance');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          invoiceId: invoice.id,
          mode: dto.mode || 'BankTransfer',
          amount,
          gatewayRef: dto.gatewayRef || null,
          reconciled: true,
        },
      });

      const agg = await tx.payment.aggregate({
        where: { invoiceId: invoice.id },
        _sum: { amount: true },
      });

      const totalPaid = Number(agg._sum.amount || 0);
      const newBalance = Math.max(0, Number(invoice.total) - totalPaid);
      const status = newBalance <= 0 ? 'Paid' : totalPaid > 0 ? 'PartiallyPaid' : 'Issued';

      const updatedInvoice = await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          balance: newBalance,
          status,
        },
      });

      return { payment, invoice: updatedInvoice };
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'finance',
      'payment_recorded',
      'Payment Verified',
      `₹${amount.toLocaleString('en-IN')} received for ${invoice.invoiceNumber}.`,
      { invoiceId: invoice.id.toString(), paymentId: result.payment.id.toString() },
    );

    return result;
  }

  async listExpenses(tenantId: string, companyId?: string) {
    const cid = await this.resolveCompanyId(tenantId, companyId);
    return this.prisma.expense.findMany({
      where: { companyId: cid },
      orderBy: { expenseDate: 'desc' },
    });
  }

  async createExpense(dto: any, user: any) {
    const cid = await this.resolveCompanyId(user.tenantId, user.companyId);
    const expense = await this.prisma.expense.create({
      data: {
        companyId: cid,
        category: dto.category,
        amount: Number(dto.amount),
        description: dto.description || null,
        status: dto.status || 'Approved',
        expenseDate: dto.expenseDate ? new Date(dto.expenseDate) : new Date(),
      },
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'finance',
      'expense_created',
      'Expense Recorded',
      `${expense.category} expense of ₹${Number(expense.amount).toLocaleString('en-IN')} logged.`,
      { id: expense.id.toString() },
    );

    return expense;
  }

  async deleteExpense(id: string, user: any) {
    const cid = await this.resolveCompanyId(user.tenantId, user.companyId);
    const existing = await this.prisma.expense.findFirst({
      where: { id: BigInt(id), companyId: cid },
    });
    if (!existing) {
      throw new NotFoundException('Expense not found');
    }
    await this.prisma.expense.delete({ where: { id: existing.id } });
    this.notifications.emitDataUpdate(user.tenantId, 'finance', 'expense_deleted');
    return { success: true };
  }

  async getPnlSummary(tenantId: string, companyId?: string) {
    const tid = BigInt(tenantId);
    const cid = await this.resolveCompanyId(tenantId, companyId);

    const [invoices, bookings, expenses, budgets] = await Promise.all([
      this.prisma.invoice.findMany({
        where: { booking: { tenantId: tid, deletedAt: null }, deletedAt: null },
        include: {
          payments: true,
          booking: {
            include: {
              quotation: {
                include: { lead: true },
              },
            },
          },
        },
      }),
      this.prisma.booking.findMany({
        where: { tenantId: tid, deletedAt: null, status: { not: 'Cancelled' } },
        include: {
          quotation: { include: { lead: true } },
        },
      }),
      this.prisma.expense.findMany({
        where: { companyId: cid },
      }),
      this.prisma.budget.findMany({
        where: { event: { booking: { tenantId: tid, deletedAt: null } } },
        include: {
          event: {
            include: {
              booking: {
                include: {
                  quotation: { include: { lead: true } },
                },
              },
            },
          },
        },
      }),
    ]);

    const totalRevenue = invoices.reduce((sum, inv) => sum + Number(inv.total), 0);
    const collectedRevenue = invoices.reduce(
      (sum, inv) => sum + inv.payments.reduce((ps, p) => ps + Number(p.amount), 0),
      0,
    );
    const pendingReceivables = invoices.reduce((sum, inv) => sum + Number(inv.balance), 0);

    const budgetActualCost = budgets.reduce((sum, b) => sum + Number(b.actual), 0);
    const expenseCost = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const totalCost = budgetActualCost + expenseCost;

    // If no actual cost logged yet, compute net profit from quotation margins if available, else revenue - totalCost
    const quotedMargin = bookings.reduce((sum, b) => sum + Number(b.quotation?.margin || 0), 0);
    const netProfit = totalCost > 0 ? totalRevenue - totalCost : quotedMargin;
    const marginPercentage = totalRevenue > 0 ? Number(((netProfit / totalRevenue) * 100).toFixed(2)) : 0;

    // Segment breakdown from real bookings/invoices
    const segmentMap = new Map<string, { name: string; revenue: number; cost: number; profit: number }>();

    for (const inv of invoices) {
      const segment = inv.booking?.quotation?.lead?.eventType || 'Other';
      const entry = segmentMap.get(segment) || { name: segment, revenue: 0, cost: 0, profit: 0 };
      entry.revenue += Number(inv.total);
      entry.profit += Number(inv.booking?.quotation?.margin || 0);
      segmentMap.set(segment, entry);
    }

    for (const b of budgets) {
      const segment = b.event?.booking?.quotation?.lead?.eventType || 'Other';
      const entry = segmentMap.get(segment) || { name: segment, revenue: 0, cost: 0, profit: 0 };
      entry.cost += Number(b.actual);
      segmentMap.set(segment, entry);
    }

    const categories = Array.from(segmentMap.values()).map((c) => ({
      ...c,
      profit: c.cost > 0 ? c.revenue - c.cost : c.profit,
    }));

    // Monthly trends from real invoices & expenses
    const monthMap = new Map<string, { month: string; sortKey: string; revenue: number; expenses: number; bookings: number }>();

    for (const inv of invoices) {
      const d = new Date(inv.createdAt);
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = `${MONTH_NAMES[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
      const m = monthMap.get(sortKey) || { month: label, sortKey, revenue: 0, expenses: 0, bookings: 0 };
      m.revenue += Number(inv.total);
      monthMap.set(sortKey, m);
    }

    for (const bkg of bookings) {
      const d = new Date(bkg.createdAt);
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = `${MONTH_NAMES[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
      const m = monthMap.get(sortKey) || { month: label, sortKey, revenue: 0, expenses: 0, bookings: 0 };
      m.bookings += 1;
      monthMap.set(sortKey, m);
    }

    for (const exp of expenses) {
      const d = new Date(exp.expenseDate);
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = `${MONTH_NAMES[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
      const m = monthMap.get(sortKey) || { month: label, sortKey, revenue: 0, expenses: 0, bookings: 0 };
      m.expenses += Number(exp.amount);
      monthMap.set(sortKey, m);
    }

    const monthlyTrends = Array.from(monthMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .map(({ sortKey, ...rest }) => rest);

    return {
      totalRevenue,
      collectedRevenue,
      pendingReceivables,
      totalCost,
      netProfit,
      marginPercentage,
      categories,
      monthlyTrends,
    };
  }

  async getDashboardMetrics(tenantId: string, companyId?: string, range = 'yearly') {
    const tid = BigInt(tenantId);
    const cid = await this.resolveCompanyId(tenantId, companyId);

    const [
      pnl,
      bookings,
      activeEventsCount,
      rooms,
      vendors,
      rsvps,
      vehicles,
      activeTripsCount,
      leads,
      quotationsCount,
      pendingInvoicesCount,
      allInvoices,
      allExpenses,
    ] = await Promise.all([
      this.getPnlSummary(tenantId, companyId),
      this.prisma.booking.findMany({
        where: { tenantId: tid, deletedAt: null },
        include: {
          quotation: {
            include: {
              lead: { include: { contact: true } },
            },
          },
          events: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      this.prisma.event.count({
        where: {
          booking: { tenantId: tid, deletedAt: null },
          deletedAt: null,
          status: { in: ['Planning', 'Live'] },
        },
      }),
      this.prisma.hotelRoom.findMany({
        where: { property: { companyId: cid }, deletedAt: null },
      }),
      this.prisma.vendor.findMany({
        where: { companyId: cid, deletedAt: null },
        select: { rating: true },
      }),
      this.prisma.rSVP.findMany({
        where: {
          guest: {
            eventGuests: {
              some: { event: { booking: { tenantId: tid } } },
            },
          },
        },
        select: { status: true },
      }),
      this.prisma.vehicle.count(),
      this.prisma.transportTrip.count({
        where: {
          event: { booking: { tenantId: tid } },
          status: { in: ['Scheduled', 'Live'] },
        },
      }),
      this.prisma.lead.findMany({
        where: { companyId: cid, deletedAt: null },
        include: { stage: true, contact: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.quotation.count({
        where: { lead: { companyId: cid, deletedAt: null } },
      }),
      this.prisma.invoice.count({
        where: {
          booking: { tenantId: tid, deletedAt: null },
          deletedAt: null,
          balance: { gt: 0 },
        },
      }),
      this.prisma.invoice.findMany({
        where: { booking: { tenantId: tid, deletedAt: null }, deletedAt: null },
        include: { payments: true },
      }),
      this.prisma.expense.findMany({
        where: { companyId: cid },
      }),
    ]);

    const totalBookingsCount = await this.prisma.booking.count({
      where: { tenantId: tid, deletedAt: null },
    });

    const totalRooms = rooms.length;
    const occupiedRooms = rooms.filter((r) => r.status === 'Occupied').length;
    const cleanRooms = rooms.filter((r) => r.status === 'Clean').length;
    const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;
    const cleanRate = totalRooms > 0 ? Math.round((cleanRooms / totalRooms) * 100) : 0;

    const avgVendorRating =
      vendors.length > 0
        ? Number((vendors.reduce((acc, v) => acc + Number(v.rating), 0) / vendors.length).toFixed(1))
        : 0;

    const rsvpCompleted = rsvps.filter((r) => r.status !== 'Pending').length;
    const rsvpRate = rsvps.length > 0 ? Math.round((rsvpCompleted / rsvps.length) * 100) : 0;

    const fleetRate = vehicles > 0 ? Math.min(100, Math.round((activeTripsCount / vehicles) * 100)) : 0;

    const wonLeads = leads.filter((l) => l.stage?.name === 'Won').length;
    const leadConversionRate = leads.length > 0 ? Math.round((wonLeads / leads.length) * 100) : 0;

    // Build timeframe-aware chart buckets from real invoices & expenses
    const bucketMap = new Map<string, { name: string; sortKey: string; revenue: number; expenses: number; bookings: number }>();
    const getBucket = (dateVal: Date) => {
      const d = new Date(dateVal);
      if (range === 'daily') {
        const key = d.toISOString().slice(0, 10);
        return { sortKey: key, name: key.slice(5) };
      }
      if (range === 'weekly') {
        const startOfWeek = new Date(d);
        startOfWeek.setDate(d.getDate() - d.getDay());
        const key = startOfWeek.toISOString().slice(0, 10);
        return { sortKey: key, name: `W ${key.slice(5)}` };
      }
      if (range === 'monthly') {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        return { sortKey: key, name: `${MONTH_NAMES[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}` };
      }
      // yearly -> 12 months of current year or all months
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return { sortKey: key, name: MONTH_NAMES[d.getMonth()] };
    };

    for (const inv of allInvoices) {
      const b = getBucket(inv.createdAt);
      const entry = bucketMap.get(b.sortKey) || { name: b.name, sortKey: b.sortKey, revenue: 0, expenses: 0, bookings: 0 };
      entry.revenue += Number(inv.total || 0);
      bucketMap.set(b.sortKey, entry);
    }

    for (const bkg of bookings) {
      const b = getBucket(bkg.createdAt);
      const entry = bucketMap.get(b.sortKey) || { name: b.name, sortKey: b.sortKey, revenue: 0, expenses: 0, bookings: 0 };
      entry.bookings += 1;
      bucketMap.set(b.sortKey, entry);
    }

    for (const exp of allExpenses) {
      const b = getBucket(exp.expenseDate);
      const entry = bucketMap.get(b.sortKey) || { name: b.name, sortKey: b.sortKey, revenue: 0, expenses: 0, bookings: 0 };
      entry.expenses += Number(exp.amount || 0);
      bucketMap.set(b.sortKey, entry);
    }

    const chartData = Array.from(bucketMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .map(({ sortKey, ...rest }) => rest);

    const latestCustomers = leads.slice(0, 5).map((l) => ({
      id: l.id.toString(),
      name: `${l.contact?.firstName || ''} ${l.contact?.lastName || ''}`.trim() || 'Client',
      email: l.contact?.email || '',
      eventType: l.eventType,
      stage: l.stage?.name || 'New',
    }));

    const categoryTotals = new Map<string, { name: string; count: number; total: number }>();
    for (const b of bookings) {
      const cat = b.quotation?.lead?.eventType || 'Event';
      const cur = categoryTotals.get(cat) || { name: cat, count: 0, total: 0 };
      cur.count += 1;
      cur.total += Number(b.quotation?.total || 0);
      categoryTotals.set(cat, cur);
    }
    const popularCategories = Array.from(categoryTotals.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 3);

    return {
      totalRevenue: pnl.totalRevenue,
      collectedRevenue: pnl.collectedRevenue,
      pendingPayments: pnl.pendingReceivables,
      marginPercentage: pnl.marginPercentage,
      netProfit: pnl.netProfit,
      totalBookings: totalBookingsCount,
      activeEvents: activeEventsCount,
      occupancy: occupancyRate,
      occupiedRooms,
      totalRooms,
      vendorRating: avgVendorRating,
      vendorCount: vendors.length,
      chartData,
      recentBookings: bookings.map((b) => ({
        key: b.id.toString(),
        ref: b.bookingRef,
        client: b.quotation?.lead?.contact
          ? `${b.quotation.lead.contact.firstName} ${b.quotation.lead.contact.lastName}`
          : '—',
        event: b.quotation?.lead?.eventType || 'Event',
        status: b.status,
        value: Number(b.quotation?.total || 0),
        createdAt: b.createdAt,
      })),
      latestCustomers,
      popularCategories,
      sidebarCounts: {
        leads: leads.length,
        quotations: quotationsCount,
        bookings: totalBookingsCount,
        events: activeEventsCount,
        pendingInvoices: pendingInvoicesCount,
      },
      operationalPerformance: {
        housekeepingCleanRate: cleanRate,
        guestRsvpCompletion: rsvpRate,
        driverFleetUtilisation: fleetRate,
        leadConversionRate,
      },
    };
  }
}
