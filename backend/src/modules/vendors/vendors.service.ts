import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreatePurchaseOrderDto, CreateVendorDto, UpdateVendorDto } from './dto/vendors.dto';

@Injectable()
export class VendorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private async resolveCompanyId(tenantId: string, companyId?: string): Promise<bigint> {
    if (companyId) return BigInt(companyId);
    const c = await this.prisma.company.findFirst({ where: { tenantId: BigInt(tenantId) } });
    if (!c) throw new BadRequestException('Company not found for tenant');
    return c.id;
  }

  async findAll(tenantId: string, companyId?: string) {
    const cid = await this.resolveCompanyId(tenantId, companyId);
    return this.prisma.vendor.findMany({
      where: { companyId: cid, deletedAt: null },
      include: {
        _count: { select: { purchaseOrders: true, eventVendors: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(dto: CreateVendorDto, user: any) {
    const cid = await this.resolveCompanyId(user.tenantId, user.companyId);
    const vendor = await this.prisma.vendor.create({
      data: {
        companyId: cid,
        name: dto.name,
        category: dto.category,
        gstin: dto.gstin || null,
        pan: dto.pan || null,
        bankDetails: dto.bankDetails || null,
        rating: dto.rating ?? 5.0,
      },
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'vendors',
      'created',
      'Vendor Registered',
      `${vendor.name} (${vendor.category}) added to vendor directory.`,
      { id: vendor.id.toString() },
    );

    return vendor;
  }

  async update(id: string, dto: UpdateVendorDto, user: any) {
    const cid = await this.resolveCompanyId(user.tenantId, user.companyId);
    const existing = await this.prisma.vendor.findFirst({
      where: { id: BigInt(id), companyId: cid, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Vendor not found');

    const updated = await this.prisma.vendor.update({
      where: { id: existing.id },
      data: {
        ...(dto.isBlacklisted !== undefined ? { isBlacklisted: dto.isBlacklisted } : {}),
        ...(dto.rating !== undefined ? { rating: dto.rating } : {}),
      },
    });

    this.notifications.emitDataUpdate(user.tenantId, 'vendors', 'updated');
    return updated;
  }

  async listPurchaseOrders(tenantId: string, companyId?: string) {
    const cid = await this.resolveCompanyId(tenantId, companyId);
    return this.prisma.purchaseOrder.findMany({
      where: {
        vendor: { companyId: cid, deletedAt: null },
      },
      include: {
        vendor: true,
        event: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createPurchaseOrder(dto: CreatePurchaseOrderDto, user: any) {
    const cid = await this.resolveCompanyId(user.tenantId, user.companyId);

    const [vendor, event] = await Promise.all([
      this.prisma.vendor.findFirst({
        where: { id: BigInt(dto.vendorId), companyId: cid, deletedAt: null },
      }),
      this.prisma.event.findFirst({
        where: { id: BigInt(dto.eventId), booking: { tenantId: BigInt(user.tenantId) }, deletedAt: null },
      }),
    ]);

    if (!vendor) throw new NotFoundException('Vendor not found');
    if (!event) throw new NotFoundException('Event not found');

    const count = await this.prisma.purchaseOrder.count();
    const poNumber = `PO-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}-${Date.now().toString().slice(-3)}`;

    const po = await this.prisma.purchaseOrder.create({
      data: {
        vendorId: vendor.id,
        eventId: event.id,
        poNumber,
        status: 'Issued',
        totalAmount: dto.totalAmount,
      },
      include: { vendor: true, event: true },
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'vendors',
      'po_created',
      'Purchase Order Issued',
      `${po.poNumber} issued to ${vendor.name} for ₹${dto.totalAmount.toLocaleString('en-IN')}.`,
      { id: po.id.toString() },
    );

    return po;
  }

  async updatePurchaseOrderStatus(id: string, status: string, user: any) {
    const cid = await this.resolveCompanyId(user.tenantId, user.companyId);
    const existing = await this.prisma.purchaseOrder.findFirst({
      where: { id: BigInt(id), vendor: { companyId: cid } },
    });
    if (!existing) throw new NotFoundException('Purchase order not found');

    const updated = await this.prisma.purchaseOrder.update({
      where: { id: existing.id },
      data: { status },
    });
    this.notifications.emitDataUpdate(user.tenantId, 'vendors', 'po_updated');
    return updated;
  }
}
