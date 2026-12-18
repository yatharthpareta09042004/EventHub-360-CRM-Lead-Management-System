import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AssignSeatingDto, CreateEventGuestDto, UpdateRsvpDto } from './dto/guests.dto';

@Injectable()
export class GuestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async listByEvent(eventId: string, tenantId: string) {
    const event = await this.prisma.event.findFirst({
      where: {
        id: BigInt(eventId),
        booking: { tenantId: BigInt(tenantId) },
        deletedAt: null,
      },
    });
    if (!event) throw new NotFoundException('Event not found');

    const rows = await this.prisma.eventGuest.findMany({
      where: { eventId: event.id },
      include: {
        guest: {
          include: {
            rsvps: { where: { eventId: event.id } },
            seatingLists: { where: { eventId: event.id } },
          },
        },
      },
    });

    return rows.map((eg) => ({
      id: eg.guest.id.toString(),
      firstName: eg.guest.firstName,
      lastName: eg.guest.lastName,
      email: eg.guest.email,
      phone: eg.guest.phone,
      category: eg.guest.category,
      rsvp: eg.guest.rsvps[0] || { status: 'Pending', headcount: 1 },
      seating: eg.guest.seatingLists[0] || null,
    }));
  }

  async addGuestToEvent(dto: CreateEventGuestDto, user: any) {
    const event = await this.prisma.event.findFirst({
      where: {
        id: BigInt(dto.eventId),
        booking: { tenantId: BigInt(user.tenantId) },
        deletedAt: null,
      },
    });
    if (!event) throw new NotFoundException('Event not found');

    const guest = await this.prisma.$transaction(async (tx) => {
      const created = await tx.guest.create({
        data: {
          firstName: dto.firstName,
          lastName: dto.lastName,
          email: dto.email || null,
          phone: dto.phone || null,
          category: dto.category || 'Standard',
        },
      });

      await tx.eventGuest.create({
        data: { eventId: event.id, guestId: created.id },
      });

      await tx.rSVP.create({
        data: {
          eventId: event.id,
          guestId: created.id,
          status: dto.rsvpStatus || 'Pending',
          headcount: 1,
          dietaryNotes: dto.dietaryNotes || null,
          respondedAt: dto.rsvpStatus && dto.rsvpStatus !== 'Pending' ? new Date() : null,
        },
      });

      return created;
    });

    this.notifications.emitDataUpdate(user.tenantId, 'events', 'guest_added', { eventId: dto.eventId });
    return guest;
  }

  async updateRsvp(guestId: string, dto: UpdateRsvpDto, user: any) {
    const event = await this.prisma.event.findFirst({
      where: {
        id: BigInt(dto.eventId),
        booking: { tenantId: BigInt(user.tenantId) },
      },
    });
    if (!event) throw new NotFoundException('Event not found');

    const rsvp = await this.prisma.rSVP.upsert({
      where: {
        eventId_guestId: { eventId: event.id, guestId: BigInt(guestId) },
      },
      update: {
        status: dto.status,
        ...(dto.headcount !== undefined ? { headcount: dto.headcount } : {}),
        ...(dto.dietaryNotes !== undefined ? { dietaryNotes: dto.dietaryNotes } : {}),
        respondedAt: new Date(),
      },
      create: {
        eventId: event.id,
        guestId: BigInt(guestId),
        status: dto.status,
        headcount: dto.headcount ?? 1,
        dietaryNotes: dto.dietaryNotes || null,
        respondedAt: new Date(),
      },
    });

    this.notifications.emitDataUpdate(user.tenantId, 'events', 'rsvp_updated', { eventId: dto.eventId });
    return rsvp;
  }

  async assignSeating(guestId: string, dto: AssignSeatingDto, user: any) {
    const event = await this.prisma.event.findFirst({
      where: {
        id: BigInt(dto.eventId),
        booking: { tenantId: BigInt(user.tenantId) },
      },
    });
    if (!event) throw new NotFoundException('Event not found');

    const seating = await this.prisma.seating.upsert({
      where: {
        eventId_guestId: { eventId: event.id, guestId: BigInt(guestId) },
      },
      update: {
        tableName: dto.tableName,
        seatNumber: dto.seatNumber ?? null,
      },
      create: {
        eventId: event.id,
        guestId: BigInt(guestId),
        tableName: dto.tableName,
        seatNumber: dto.seatNumber ?? null,
      },
    });

    this.notifications.emitDataUpdate(user.tenantId, 'events', 'seating_updated', { eventId: dto.eventId });
    return seating;
  }
}
