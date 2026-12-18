import { Module } from '@nestjs/common';
import { FleetController } from './fleet.controller';
import { FleetService } from './fleet.service';
import { PrismaService } from '../../common/prisma.service';

@Module({
  controllers: [FleetController],
  providers: [FleetService, PrismaService],
})
export class FleetModule {}
