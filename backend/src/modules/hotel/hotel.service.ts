import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class HotelService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  private async resolveCompanyId(tenantId: string, companyId?: string): Promise<bigint> {
    if (companyId) {
      return BigInt(companyId);
    }
    const company = await this.prisma.company.findFirst({
      where: { tenantId: BigInt(tenantId) },
    });
    if (!company) {
      throw new BadRequestException('Company not found for tenant');
    }
    return company.id;
  }

  async findAllRooms(tenantId: string, companyId?: string) {
    const cid = await this.resolveCompanyId(tenantId, companyId);
    return this.prisma.hotelRoom.findMany({
      where: {
        property: { companyId: cid },
        deletedAt: null,
      },
      include: {
        roomType: true,
        property: true,
      },
      orderBy: { roomNumber: 'asc' },
    });
  }

  async createRoom(dto: any, user: any) {
    const cid = await this.resolveCompanyId(user.tenantId, user.companyId);
    const roomNumber = (dto.roomNumber || '').trim();
    if (!roomNumber) {
      throw new BadRequestException('Room number is required');
    }

    const room = await this.prisma.$transaction(async (tx) => {
      let property = await tx.property.findFirst({
        where: { companyId: cid, deletedAt: null },
      });
      if (!property) {
        property = await tx.property.create({
          data: {
            companyId: cid,
            name: 'Main Property',
          },
        });
      }

      const existingRoom = await tx.hotelRoom.findFirst({
        where: {
          propertyId: property.id,
          roomNumber,
          deletedAt: null,
        },
      });
      if (existingRoom) {
        throw new ConflictException(`Room ${roomNumber} already exists`);
      }

      const typeName = (dto.roomType || 'Deluxe Suite').trim();
      const baseRate = Number(dto.baseRate || 5000);
      let roomType = await tx.roomType.findFirst({
        where: { propertyId: property.id, name: typeName, deletedAt: null },
      });
      if (!roomType) {
        roomType = await tx.roomType.create({
          data: {
            propertyId: property.id,
            name: typeName,
            baseRate,
            maxCapacity: Number(dto.maxCapacity || 2),
          },
        });
      }

      return tx.hotelRoom.create({
        data: {
          propertyId: property.id,
          roomTypeId: roomType.id,
          roomNumber,
          status: dto.status || 'Clean',
        },
        include: {
          roomType: true,
          property: true,
        },
      });
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'hotel',
      'room_created',
      'Hotel Room Added',
      `Room ${room.roomNumber} (${room.roomType.name}) added to PMS.`,
      { id: room.id.toString() },
    );

    return room;
  }

  async updateRoomStatus(id: string, status: string, user: any) {
    const cid = await this.resolveCompanyId(user.tenantId, user.companyId);
    const existing = await this.prisma.hotelRoom.findFirst({
      where: {
        id: BigInt(id),
        property: { companyId: cid },
        deletedAt: null,
      },
    });
    if (!existing) {
      throw new NotFoundException('Room not found');
    }

    const updated = await this.prisma.hotelRoom.update({
      where: { id: existing.id },
      data: { status },
      include: { roomType: true, property: true },
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'hotel',
      'room_status_updated',
      'Room Status Updated',
      `Room ${updated.roomNumber} marked as ${status}.`,
      { id: updated.id.toString(), status },
    );

    return updated;
  }

  async findAllReservations(tenantId: string, companyId?: string) {
    const cid = await this.resolveCompanyId(tenantId, companyId);
    return this.prisma.reservation.findMany({
      where: {
        OR: [
          { room: { property: { companyId: cid } } },
          { event: { booking: { tenantId: BigInt(tenantId) } } },
        ],
      },
      include: {
        room: { include: { roomType: true } },
        guest: true,
        event: true,
      },
      orderBy: { checkIn: 'asc' },
    });
  }

  async createReservation(dto: any, user: any) {
    const cid = await this.resolveCompanyId(user.tenantId, user.companyId);

    const reservation = await this.prisma.$transaction(async (tx) => {
      let roomId: bigint | null = null;
      let rate = Number(dto.actualRate || 5000);

      if (dto.roomId) {
        const room = await tx.hotelRoom.findFirst({
          where: { id: BigInt(dto.roomId), property: { companyId: cid }, deletedAt: null },
          include: { roomType: true },
        });
        if (!room) {
          throw new NotFoundException('Selected room not found');
        }
        roomId = room.id;
        if (!dto.actualRate) {
          rate = Number(room.roomType.baseRate);
        }
      }

      let guestId: bigint;
      if (dto.guestId) {
        guestId = BigInt(dto.guestId);
      } else {
        const parts = (dto.guestName || 'Guest').trim().split(/\s+/);
        const guest = await tx.guest.create({
          data: {
            firstName: parts[0] || 'Guest',
            lastName: parts.slice(1).join(' ') || '-',
            email: dto.guestEmail || null,
            phone: dto.guestPhone || null,
            category: dto.guestCategory || 'Standard',
          },
        });
        guestId = guest.id;
      }

      const status = dto.status || 'Confirmed';
      const res = await tx.reservation.create({
        data: {
          roomId,
          guestId,
          eventId: dto.eventId ? BigInt(dto.eventId) : null,
          checkIn: new Date(dto.checkIn),
          checkOut: new Date(dto.checkOut),
          status,
          actualRate: rate,
        },
        include: {
          room: { include: { roomType: true } },
          guest: true,
          event: true,
        },
      });

      if (roomId && status === 'CheckedIn') {
        await tx.hotelRoom.update({
          where: { id: roomId },
          data: { status: 'Occupied' },
        });
      }

      return res;
    });

    await this.notifications.notifyTenantUsers(
      user.tenantId,
      'hotel',
      'reservation_created',
      'Room Reservation Created',
      `Room ${reservation.room?.roomNumber || 'Unassigned'} reserved for ${reservation.guest.firstName} ${reservation.guest.lastName}.`,
      { id: reservation.id.toString() },
    );

    return reservation;
  }
}
