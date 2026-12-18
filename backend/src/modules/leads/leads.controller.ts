import { Controller, Get, Post, Body, Param, Patch, Delete, UseGuards, Request } from '@nestjs/common';
import { LeadsService } from './leads.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../common/roles.decorator';
import { CreateLeadDto, UpdateLeadStageDto } from './dto/leads.dto';

@Controller('leads')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LeadsController {
  constructor(private leadsService: LeadsService) {}

  @Get()
  async findAll(@Request() req: any) {
    return this.leadsService.findAll(req.user.tenantId, req.user.companyId);
  }

  @Post()
  @Roles('Super Admin', 'Admin', 'Sales Manager', 'Event Manager', 'Staff')
  async create(@Body() dto: CreateLeadDto, @Request() req: any) {
    return this.leadsService.create(dto, req.user);
  }

  @Patch(':id/stage')
  @Roles('Super Admin', 'Admin', 'Sales Manager', 'Event Manager')
  async updateStage(@Param('id') id: string, @Body() dto: UpdateLeadStageDto, @Request() req: any) {
    return this.leadsService.updateStage(id, dto.stage, req.user);
  }

  @Delete(':id')
  @Roles('Super Admin', 'Admin', 'Sales Manager')
  async remove(@Param('id') id: string, @Request() req: any) {
    return this.leadsService.remove(id, req.user);
  }
}
