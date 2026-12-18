import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getCorsOrigins, getJwtSecret } from '../../common/config';

@WebSocketGateway({
  cors: {
    origin: getCorsOrigins(),
    credentials: true,
  },
  namespace: 'notifications',
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private logger = new Logger('NotificationsGateway');

  constructor(private readonly jwtService: JwtService) {}

  handleConnection(client: Socket) {
    try {
      const authToken =
        client.handshake.auth?.token ||
        (typeof client.handshake.headers?.authorization === 'string'
          ? client.handshake.headers.authorization.replace(/^Bearer\s+/i, '')
          : null);

      if (!authToken) {
        this.logger.warn(`Rejected unauthenticated socket ${client.id}`);
        client.disconnect(true);
        return;
      }

      const payload = this.jwtService.verify(authToken, {
        secret: getJwtSecret(),
      });

      if (!payload?.sub || !payload?.tenantId) {
        client.disconnect(true);
        return;
      }

      client.data.user = payload;
      const room = `tenant-${payload.tenantId}`;
      client.join(room);
      this.logger.log(`Client ${client.id} authenticated & joined ${room}`);
    } catch (err) {
      this.logger.warn(`Socket auth failed for ${client.id}: ${(err as Error).message}`);
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('joinTenant')
  handleJoinTenant(client: Socket) {
    const tenantId = client.data?.user?.tenantId;
    if (!tenantId) {
      return { success: false, error: 'Unauthorized' };
    }
    const room = `tenant-${tenantId}`;
    client.join(room);
    return { success: true, room };
  }

  notifyTenant(tenantId: string, eventName: string, data: any) {
    this.server.to(`tenant-${tenantId}`).emit(eventName, data);
  }

  broadcast(eventName: string, data: any) {
    this.server.emit(eventName, data);
  }
}
