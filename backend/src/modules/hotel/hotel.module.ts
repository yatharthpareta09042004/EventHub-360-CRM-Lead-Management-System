import { Module } from '@nestjs/common';
import { HotelService } from './hotel.service';
import { HotelController } from './hotel.controller';
import { PrismaService } from '../../common/prisma.service';

@Module({
  controllers: [HotelController],
  providers: [HotelService, PrismaService],
  exports: [HotelService],
})
export class HotelModule {}
