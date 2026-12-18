import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { ConflictException, BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { BigIntInterceptor } from '../src/common/bigint.interceptor';
import { RolesGuard } from '../src/auth/guards/roles.guard';
import { getCorsOrigins, getJwtSecret } from '../src/common/config';
import { BookingsService } from '../src/modules/bookings/bookings.service';
import { FinanceService } from '../src/modules/finance/finance.service';
import { NotificationsGateway } from '../src/modules/notifications/notifications.gateway';

test('BigIntInterceptor serializes bigint, Date, and Decimal cleanly', () => {
  const interceptor = new BigIntInterceptor() as any;
  const now = new Date('2026-12-18T10:00:00.000Z');
  const fakeDecimal = { s: 1, e: 5, d: [125000], toNumber: () => 125000 };

  const out = interceptor.serialize({
    id: BigInt(42),
    createdAt: now,
    amount: fakeDecimal,
    items: [{ id: BigInt(99) }],
  });

  assert.equal(out.id, '42');
  assert.equal(out.createdAt, '2026-12-18T10:00:00.000Z');
  assert.equal(out.amount, 125000);
  assert.equal(out.items[0].id, '99');
});

test('RolesGuard enforces required roles and permits matching roles', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);

  const makeCtx = (rolesRequired: string[] | undefined, userRoles: string[]) =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user: { roles: userRoles } }),
      }),
      __roles: rolesRequired,
    }) as any;

  (reflector as any).getAllAndOverride = (_key: string, targets: any[]) => {
    void targets;
    return currentRoles;
  };

  let currentRoles: string[] | undefined = ['Admin', 'Finance Manager'];
  assert.equal(guard.canActivate(makeCtx(currentRoles, ['Finance Manager'])), true);
  assert.equal(guard.canActivate(makeCtx(currentRoles, ['Staff'])), false);

  currentRoles = undefined;
  assert.equal(guard.canActivate(makeCtx(currentRoles, ['Staff'])), true);
});

test('Config enforces strong JWT_SECRET in production and parses CORS_ORIGINS', () => {
  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.JWT_SECRET;
  const prevCors = process.env.CORS_ORIGINS;

  try {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;
    assert.throws(() => getJwtSecret(), /JWT_SECRET must be set/);

    process.env.JWT_SECRET = 'super-strong-prod-secret-value';
    assert.equal(getJwtSecret(), 'super-strong-prod-secret-value');

    process.env.CORS_ORIGINS = 'https://app.example.com, https://admin.example.com';
    assert.deepEqual(getCorsOrigins(), ['https://app.example.com', 'https://admin.example.com']);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
    if (prevCors === undefined) delete process.env.CORS_ORIGINS;
    else process.env.CORS_ORIGINS = prevCors;
  }
});

test('BookingsService rejects overlapping venue holds with ConflictException', async () => {
  const mockPrisma: any = {
    $transaction: async (fn: any) =>
      fn({
        bookingHold: {
          findFirst: async () => ({
            id: BigInt(10),
            booking: {
              bookingRef: 'BKG-2026-0001',
              quotation: { lead: { contact: { firstName: 'Aarav', lastName: 'Sharma' } } },
            },
          }),
        },
      }),
  };
  const mockNotif: any = {
    notifyTenantUsers: async () => {},
    emitDataUpdate: () => {},
  };

  const service = new BookingsService(mockPrisma, mockNotif);
  await assert.rejects(
    () =>
      service.create(
        {
          leadId: '1',
          resourceId: 'Main Banquet Hall',
          heldFrom: '2026-09-12T09:00:00Z',
          heldTo: '2026-09-12T23:00:00Z',
        },
        { tenantId: '1' },
      ),
    ConflictException,
  );
});

test('FinanceService rejects overpayment and computes real P&L summary', async () => {
  const mockPrisma: any = {
    company: { findFirst: async () => ({ id: BigInt(1) }) },
    invoice: {
      findFirst: async () => ({
        id: BigInt(5),
        invoiceNumber: 'INV-2026-0001',
        total: 100000,
        balance: 40000,
      }),
      findMany: async () => [
        {
          total: 100000,
          balance: 40000,
          createdAt: new Date('2026-06-10T00:00:00Z'),
          payments: [{ amount: 60000 }],
          booking: { quotation: { margin: 30000, lead: { eventType: 'Wedding' } } },
        },
      ],
    },
    booking: {
      findMany: async () => [
        {
          createdAt: new Date('2026-06-10T00:00:00Z'),
          quotation: { margin: 30000, lead: { eventType: 'Wedding' } },
        },
      ],
    },
    expense: {
      findMany: async () => [{ amount: 25000, expenseDate: new Date('2026-06-12T00:00:00Z') }],
    },
    budget: {
      findMany: async () => [
        {
          actual: 15000,
          event: { booking: { quotation: { lead: { eventType: 'Wedding' } } } },
        },
      ],
    },
  };
  const mockNotif: any = { notifyTenantUsers: async () => {}, emitDataUpdate: () => {} };

  const service = new FinanceService(mockPrisma, mockNotif);

  await assert.rejects(
    () => service.recordPayment({ invoiceId: '5', amount: 50000, mode: 'UPI' }, { tenantId: '1' }),
    BadRequestException,
  );

  const pnl = await service.getPnlSummary('1', '1');
  assert.equal(pnl.totalRevenue, 100000);
  assert.equal(pnl.collectedRevenue, 60000);
  assert.equal(pnl.pendingReceivables, 40000);
  assert.equal(pnl.totalCost, 40000); // 15000 budget + 25000 expense
  assert.equal(pnl.netProfit, 60000);
});

test('NotificationsGateway rejects unauthenticated sockets and joins verified tenant room', () => {
  const jwtService = new JwtService({ secret: getJwtSecret() });
  const gateway = new NotificationsGateway(jwtService);

  let disconnected = false;
  const unauthSocket: any = {
    id: 'sock-1',
    handshake: { auth: {}, headers: {} },
    data: {},
    disconnect: () => {
      disconnected = true;
    },
    join: () => {},
  };
  gateway.handleConnection(unauthSocket);
  assert.equal(disconnected, true);

  const validToken = jwtService.sign({ sub: '7', tenantId: '9', roles: ['Admin'] });
  const joinedRooms: string[] = [];
  let authDisconnected = false;
  const authSocket: any = {
    id: 'sock-2',
    handshake: { auth: { token: validToken }, headers: {} },
    data: {},
    disconnect: () => {
      authDisconnected = true;
    },
    join: (room: string) => {
      joinedRooms.push(room);
    },
  };
  gateway.handleConnection(authSocket);
  assert.equal(authDisconnected, false);
  assert.deepEqual(joinedRooms, ['tenant-9']);

  const res = gateway.handleJoinTenant(authSocket);
  assert.deepEqual(res, { success: true, room: 'tenant-9' });
});
