import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateRoomDto {
  @IsString()
  @IsNotEmpty()
  roomNumber: string;

  @IsString()
  @IsNotEmpty()
  roomType: string;

  @Type(() => Number)
  @IsNumber()
  @Min(100)
  baseRate: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  maxCapacity?: number;

  @IsOptional()
  @IsIn(['Clean', 'Dirty', 'Occupied', 'OOO'])
  status?: string;
}

export class UpdateRoomStatusDto {
  @IsIn(['Clean', 'Dirty', 'Occupied', 'OOO'])
  status: string;
}

export class CreateReservationDto {
  @IsOptional()
  @IsString()
  roomId?: string;

  @IsOptional()
  @IsString()
  guestId?: string;

  @IsOptional()
  @IsString()
  guestName?: string;

  @IsOptional()
  @IsString()
  guestEmail?: string;

  @IsOptional()
  @IsString()
  guestPhone?: string;

  @IsOptional()
  @IsString()
  guestCategory?: string;

  @IsOptional()
  @IsString()
  eventId?: string | null;

  @IsString()
  @IsNotEmpty()
  checkIn: string;

  @IsString()
  @IsNotEmpty()
  checkOut: string;

  @IsOptional()
  @IsIn(['Held', 'Confirmed', 'CheckedIn', 'CheckedOut', 'Cancelled'])
  status?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  actualRate?: number;
}
