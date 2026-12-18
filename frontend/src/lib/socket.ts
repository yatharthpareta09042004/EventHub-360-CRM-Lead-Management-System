import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../store/auth';

const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
let sharedSocket: Socket | null = null;
let currentToken: string | null = null;

export function getRealtimeSocket(tenantId?: string | null): Socket | null {
  const token = useAuthStore.getState().token;
  if (!token) {
    return null;
  }

  if (sharedSocket && currentToken !== token) {
    sharedSocket.disconnect();
    sharedSocket = null;
  }

  if (!sharedSocket) {
    currentToken = token;
    sharedSocket = io(`${API_ORIGIN}/notifications`, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      auth: { token },
      autoConnect: true,
    });
  }

  if (tenantId && sharedSocket.connected) {
    sharedSocket.emit('joinTenant');
  }

  return sharedSocket;
}

export function disconnectRealtimeSocket() {
  if (sharedSocket) {
    sharedSocket.disconnect();
    sharedSocket = null;
    currentToken = null;
  }
}

export function useSocketStatus() {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!user?.tenantId || !token) {
      setConnected(false);
      return;
    }

    const socket = getRealtimeSocket(user.tenantId);
    if (!socket) {
      setConnected(false);
      return;
    }

    const onConnect = () => {
      setConnected(true);
      socket.emit('joinTenant');
    };
    const onDisconnect = () => setConnected(false);

    setConnected(socket.connected);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    if (socket.connected) {
      socket.emit('joinTenant');
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, [user?.tenantId, token]);

  return connected;
}

export function useRealtime(modules: string[], onUpdate: () => void) {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const callbackRef = useRef(onUpdate);
  callbackRef.current = onUpdate;

  const modulesKey = modules.join(',');

  useEffect(() => {
    if (!user?.tenantId || !token) return;
    const socket = getRealtimeSocket(user.tenantId);
    if (!socket) return;

    const handleDataUpdated = (event: { module?: string }) => {
      const targetModules = modulesKey.split(',');
      if (!event?.module || targetModules.includes('*') || targetModules.includes(event.module)) {
        callbackRef.current();
      }
    };

    socket.on('data:updated', handleDataUpdated);
    return () => {
      socket.off('data:updated', handleDataUpdated);
    };
  }, [user?.tenantId, token, modulesKey]);
}
