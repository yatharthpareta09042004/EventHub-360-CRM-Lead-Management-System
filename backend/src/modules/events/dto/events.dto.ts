import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  bookingId: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  startDt: string;

  @IsOptional()
  @IsString()
  endDt?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  headcount?: number;

  @IsOptional()
  @IsString()
  status?: string;
}

export class CreateEventTaskDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsIn(['High', 'Medium', 'Low'])
  priority?: string;

  @IsOptional()
  @IsString()
  assigneeId?: string | null;

  @IsOptional()
  @IsString()
  dueDate?: string;

  @IsOptional()
  @IsString()
  status?: string;
}

export class UpdateTaskStatusDto {
  @IsIn(['Pending', 'In_Progress', 'Completed', 'Overdue'])
  status: string;
}

export class CreateEventBudgetDto {
  @IsString()
  @IsNotEmpty()
  category: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  estimated: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  actual: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
