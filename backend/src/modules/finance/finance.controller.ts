import { Controller, Get, Post, Delete, Param, Body, Query, UseGuards, Request } from '@nestjs/common';
import { FinanceService } from './finance.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../common/roles.decorator';
import { CreateExpenseDto, CreateInvoiceDto, RecordPaymentDto } from './dto/finance.dto';

@Controller('finance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FinanceController {
  constructor(private financeService: FinanceService) {}

  @Get('invoices')
  async findAllInvoices(@Request() req: any) {
    return this.financeService.findAllInvoices(req.user.tenantId);
  }

  @Post('invoices')
  @Roles('Super Admin', 'Admin', 'Finance Manager')
  async createInvoice(@Body() dto: CreateInvoiceDto, @Request() req: any) {
    return this.financeService.createInvoice(dto, req.user);
  }

  @Post('payments')
  @Roles('Super Admin', 'Admin', 'Finance Manager')
  async recordPayment(@Body() dto: RecordPaymentDto, @Request() req: any) {
    return this.financeService.recordPayment(dto, req.user);
  }

  @Get('expenses')
  async listExpenses(@Request() req: any) {
    return this.financeService.listExpenses(req.user.tenantId, req.user.companyId);
  }

  @Post('expenses')
  @Roles('Super Admin', 'Admin', 'Finance Manager', 'Event Manager')
  async createExpense(@Body() dto: CreateExpenseDto, @Request() req: any) {
    return this.financeService.createExpense(dto, req.user);
  }

  @Delete('expenses/:id')
  @Roles('Super Admin', 'Admin', 'Finance Manager')
  async deleteExpense(@Param('id') id: string, @Request() req: any) {
    return this.financeService.deleteExpense(id, req.user);
  }

  @Get('pnl')
  async getPnlSummary(@Request() req: any) {
    return this.financeService.getPnlSummary(req.user.tenantId, req.user.companyId);
  }

  @Get('dashboard')
  async getDashboardMetrics(@Request() req: any, @Query('range') range?: string) {
    return this.financeService.getDashboardMetrics(req.user.tenantId, req.user.companyId, range);
  }
}
