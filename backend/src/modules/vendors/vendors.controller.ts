import { Body, Controller, Get, Param, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../common/roles.decorator';
import { VendorsService } from './vendors.service';
import {
  CreatePurchaseOrderDto,
  CreateVendorDto,
  UpdatePurchaseOrderStatusDto,
  UpdateVendorDto,
} from './dto/vendors.dto';

@Controller('vendors')
@UseGuards(JwtAuthGuard, RolesGuard)
export class VendorsController {
  constructor(private readonly vendorsService: VendorsService) {}

  @Get()
  async findAll(@Request() req: any) {
    return this.vendorsService.findAll(req.user.tenantId, req.user.companyId);
  }

  @Post()
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Finance Manager')
  async create(@Body() dto: CreateVendorDto, @Request() req: any) {
    return this.vendorsService.create(dto, req.user);
  }

  @Patch(':id')
  @Roles('Super Admin', 'Admin', 'Event Manager')
  async update(@Param('id') id: string, @Body() dto: UpdateVendorDto, @Request() req: any) {
    return this.vendorsService.update(id, dto, req.user);
  }

  @Get('purchase-orders')
  async listPurchaseOrders(@Request() req: any) {
    return this.vendorsService.listPurchaseOrders(req.user.tenantId, req.user.companyId);
  }

  @Post('purchase-orders')
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Finance Manager')
  async createPurchaseOrder(@Body() dto: CreatePurchaseOrderDto, @Request() req: any) {
    return this.vendorsService.createPurchaseOrder(dto, req.user);
  }

  @Patch('purchase-orders/:id/status')
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Finance Manager')
  async updatePurchaseOrderStatus(
    @Param('id') id: string,
    @Body() dto: UpdatePurchaseOrderStatusDto,
    @Request() req: any,
  ) {
    return this.vendorsService.updatePurchaseOrderStatus(id, dto.status, req.user);
  }
}
