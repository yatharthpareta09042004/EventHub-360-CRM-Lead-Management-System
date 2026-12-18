import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateBookingDto {
  @IsOptional()
  @IsString()
  quotationId?: string;

  @IsOptional()
  @IsString()
  leadId?: string;

  @IsString()
  @IsNotEmpty()
  resourceId: string;

  @IsOptional()
  @IsString()
  heldFrom?: string;

  @IsOptional()
  @IsString()
  heldTo?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  holdHours?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount?: number;

  @IsOptional()
  @IsString()
  status?: string;
}

export class CreateHoldDto {
  @IsString()
  @IsNotEmpty()
  resourceId: string;

  @IsOptional()
  @IsString()
  heldFrom?: string;

  @IsOptional()
  @IsString()
  heldTo?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  holdHours?: number;
}
