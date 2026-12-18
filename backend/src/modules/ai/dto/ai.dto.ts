import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class AiChatDto {
  @IsString()
  @IsNotEmpty()
  message: string;
}

export class GenerateProposalDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsOptional()
  @IsString()
  eventType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1000)
  budget?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  headcount?: number;

  @IsOptional()
  @IsString()
  preferences?: string;
}
