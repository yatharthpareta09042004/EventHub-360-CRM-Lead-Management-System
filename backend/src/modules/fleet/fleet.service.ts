import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateTripDto, CreateVehicleDto } from './dto/fleet.dto';

@Injectable()
export class FleetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async listVehicles() {
    return this.prisma.vehicle.findMany({
      include: {
        _count: { select: { trips: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createVehicle(dto: CreateVehicleDto, user: any) {
    const existing = await this.prisma.vehicle.findUnique({
      where: { regNo: dto.regNo.trim().toUpperCase() },
    });
    if (existing) {
      throw new ConflictException(`Vehicle ${dto.regNo} is already registered`);
    }

    const vehicle = await this.prisma.vehicle.create({
      data: {
        type: dto.type,
        capacity: dto.capacity,
        regNo: dto.regNo.trim().toUpperCase(),
        ownerType: dto.ownerType,
      },
    });

    this.notifications.emitDataUpdate(user.tenantId, 'fleet', 'vehicle_created');
    return vehicle;
  }

  async listTrips(tenantId: string) {
    return this.prisma.transportTrip.findMany({
      where: {
        event: { booking: { tenantId: BigInt(tenantId) } },
      },
      include: {
        event: true,
        vehicle: true,
        driver: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { startTime: 'asc' },
    });
  }

  async createTrip(dto: CreateTripDto, user: any) {
    const [event, vehicle] = await Promise.all([
      this.prisma.event.findFirst({
        where: { id: BigInt(dto.eventId), booking: { tenantId: BigInt(user.tenantId) }, deletedAt: null },
      }),
      this.prisma.vehicle.findUnique({ where: { id: BigInt(dto.vehicleId) } }),
    ]);

    if (!event) throw new NotFoundException('Event not found');
    if (!vehicle) throw new NotFoundException('Vehicle not found');

    const trip = await this.prisma.transportTrip.create({
      data: {
        eventId: event.id,
        vehicleId: vehicle.id,
        driverId: dto.driverId ? BigInt(dto.driverId) : null,
        routeFrom: dto.routeFrom,
        routeTo: dto.routeTo,
        startTime: new Date(dto.startTime),
        endTime: new Date(dto.endTime),
        status: 'Scheduled',
        cost: dto.cost ?? 0,
      },
      include: { event: true, vehicle: true },
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'fleet',
      'trip_created',
      'Transport Trip Scheduled',
      `${vehicle.type} (${vehicle.regNo}) scheduled: ${dto.routeFrom} → ${dto.routeTo}.`,
      { id: trip.id.toString() },
    );

    return trip;
  }

  async updateTripStatus(id: string, status: string, user: any) {
    const trip = await this.prisma.transportTrip.findFirst({
      where: {
        id: BigInt(id),
        event: { booking: { tenantId: BigInt(user.tenantId) } },
      },
    });
    if (!trip) throw new NotFoundException('Trip not found');

    const updated = await this.prisma.transportTrip.update({
      where: { id: trip.id },
      data: { status },
    });
    this.notifications.emitDataUpdate(user.tenantId, 'fleet', 'trip_updated');
    return updated;
  }
}
