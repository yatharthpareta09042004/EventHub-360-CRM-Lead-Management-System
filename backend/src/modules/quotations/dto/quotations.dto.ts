import { IsArray, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateQuotationDto {
  @IsString()
  @IsNotEmpty()
  leadId: string;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  total: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  estimatedCost?: number;

  @IsOptional()
  @IsString()
  expiryDate?: string;

  @IsOptional()
  @IsArray()
  lines?: any[];
}
