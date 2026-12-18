import { Controller, Get, Post, Patch, Body, Param, UseGuards, Request } from '@nestjs/common';
import { EventsService } from './events.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../common/roles.decorator';
import {
  CreateEventBudgetDto,
  CreateEventDto,
  CreateEventTaskDto,
  UpdateTaskStatusDto,
} from './dto/events.dto';

@Controller('events')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EventsController {
  constructor(private eventsService: EventsService) {}

  @Get()
  async findAll(@Request() req: any) {
    return this.eventsService.findAll(req.user.tenantId);
  }

  @Get('staff')
  async listStaff(@Request() req: any) {
    return this.eventsService.listStaff(req.user.tenantId);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Request() req: any) {
    return this.eventsService.findOne(id, req.user.tenantId);
  }

  @Post()
  @Roles('Super Admin', 'Admin', 'Event Manager')
  async create(@Body() dto: CreateEventDto, @Request() req: any) {
    return this.eventsService.create(dto, req.user);
  }

  @Post(':id/tasks')
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Staff')
  async createTask(@Param('id') id: string, @Body() dto: CreateEventTaskDto, @Request() req: any) {
    return this.eventsService.createTask(id, dto, req.user);
  }

  @Patch(':id/tasks/:taskId')
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Staff')
  async updateTaskStatus(
    @Param('id') id: string,
    @Param('taskId') taskId: string,
    @Body() dto: UpdateTaskStatusDto,
    @Request() req: any,
  ) {
    return this.eventsService.updateTaskStatus(id, taskId, dto.status, req.user);
  }

  @Post(':id/budgets')
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Finance Manager')
  async addBudget(@Param('id') id: string, @Body() dto: CreateEventBudgetDto, @Request() req: any) {
    return this.eventsService.addBudget(id, dto, req.user);
  }
}
