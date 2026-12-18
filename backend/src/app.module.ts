import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { LeadsModule } from './modules/leads/leads.module';
import { QuotationsModule } from './modules/quotations/quotations.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { EventsModule } from './modules/events/events.module';
import { HotelModule } from './modules/hotel/hotel.module';
import { FinanceModule } from './modules/finance/finance.module';
import { AiModule } from './modules/ai/ai.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { SettingsModule } from './modules/settings/settings.module';
import { UsersModule } from './modules/users/users.module';
import { VendorsModule } from './modules/vendors/vendors.module';
import { GuestsModule } from './modules/guests/guests.module';
import { FleetModule } from './modules/fleet/fleet.module';
import { PrismaService } from './common/prisma.service';
import { BootstrapService } from './common/bootstrap.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),
    AuthModule,
    LeadsModule,
    QuotationsModule,
    BookingsModule,
    EventsModule,
    HotelModule,
    FinanceModule,
    AiModule,
    NotificationsModule,
    SettingsModule,
    UsersModule,
    VendorsModule,
    GuestsModule,
    FleetModule,
  ],
  providers: [PrismaService, BootstrapService],
})
export class AppModule {}
