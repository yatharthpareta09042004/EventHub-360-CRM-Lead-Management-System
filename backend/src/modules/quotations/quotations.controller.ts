import { Controller, Get, Post, Patch, Param, Body, UseGuards, Request } from '@nestjs/common';
import { QuotationsService } from './quotations.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../common/roles.decorator';
import { CreateQuotationDto } from './dto/quotations.dto';

@Controller('quotations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class QuotationsController {
  constructor(private readonly quotationsService: QuotationsService) {}

  @Get()
  async findAll(@Request() req: any) {
    return this.quotationsService.findAll(req.user.tenantId);
  }

  @Post()
  @Roles('Super Admin', 'Admin', 'Sales Manager', 'Event Manager', 'Finance Manager')
  async create(@Body() dto: CreateQuotationDto, @Request() req: any) {
    return this.quotationsService.create(dto, req.user);
  }

  @Patch(':id/send')
  @Roles('Super Admin', 'Admin', 'Sales Manager', 'Event Manager')
  async sendQuote(@Param('id') id: string, @Request() req: any) {
    return this.quotationsService.sendQuote(id, req.user);
  }

  @Post(':id/convert-booking')
  @Roles('Super Admin', 'Admin', 'Sales Manager', 'Event Manager', 'Finance Manager')
  async convertToBooking(@Param('id') id: string, @Request() req: any) {
    return this.quotationsService.convertToBooking(id, req.user);
  }
}
