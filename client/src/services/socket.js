import { io } from 'socket.io-client';

let socket = null;

export function connectSocket() {
  if (socket?.connected) return socket;
  const token = localStorage.getItem('smartpg_token');
  if (!token) return null;

  const apiBase = import.meta.env.VITE_API_URL || '';
  const socketOrigin = apiBase.startsWith('http')
    ? new URL(apiBase).origin
    : undefined;

  socket = io(socketOrigin, {
    auth: { token },
    withCredentials: true,
    transports: ['websocket', 'polling'],
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
