import { IsEmail, IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateEventGuestDto {
  @IsString()
  @IsNotEmpty()
  eventId: string;

  @IsString()
  @IsNotEmpty()
  firstName: string;

  @IsString()
  @IsNotEmpty()
  lastName: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsIn(['VIP', 'Family', 'Corporate', 'Staff', 'Standard'])
  category?: string;

  @IsOptional()
  @IsIn(['Pending', 'Attending', 'Declined', 'Tentative'])
  rsvpStatus?: string;

  @IsOptional()
  @IsString()
  dietaryNotes?: string;
}

export class UpdateRsvpDto {
  @IsString()
  @IsNotEmpty()
  eventId: string;

  @IsIn(['Pending', 'Attending', 'Declined', 'Tentative'])
  status: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  headcount?: number;

  @IsOptional()
  @IsString()
  dietaryNotes?: string;
}

export class AssignSeatingDto {
  @IsString()
  @IsNotEmpty()
  eventId: string;

  @IsString()
  @IsNotEmpty()
  tableName: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  seatNumber?: number;
}
