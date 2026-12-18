import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateVehicleDto {
  @IsIn(['Sedan', 'SUV', 'Tempo', 'Bus'])
  type: string;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  capacity: number;

  @IsString()
  @IsNotEmpty()
  regNo: string;

  @IsIn(['Owned', 'Vendor'])
  ownerType: string;
}

export class CreateTripDto {
  @IsString()
  @IsNotEmpty()
  eventId: string;

  @IsString()
  @IsNotEmpty()
  vehicleId: string;

  @IsOptional()
  @IsString()
  driverId?: string | null;

  @IsString()
  @IsNotEmpty()
  routeFrom: string;

  @IsString()
  @IsNotEmpty()
  routeTo: string;

  @IsString()
  @IsNotEmpty()
  startTime: string;

  @IsString()
  @IsNotEmpty()
  endTime: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  cost?: number;
}

export class UpdateTripStatusDto {
  @IsIn(['Scheduled', 'Live', 'Completed', 'Cancelled'])
  status: string;
}
