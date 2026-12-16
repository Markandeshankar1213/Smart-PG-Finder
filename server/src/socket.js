import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from './middleware/auth.js';
import { User } from './models/User.js';
import { Conversation } from './models/Conversation.js';

let ioInstance = null;

function parseCookieToken(cookieHeader = '') {
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=');
    if (k === 'token') return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function initSocketServer(httpServer) {
  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim());

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        parseCookieToken(socket.handshake.headers?.cookie);

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.id).select('_id name role isActive');
      if (!user || !user.isActive) {
        return next(new Error('Invalid or inactive account'));
      }

      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user._id.toString();
    socket.join(`user:${userId}`);

    socket.on('chat:join', async (conversationId) => {
      try {
        const convo = await Conversation.findById(conversationId).select(
          'tenantId ownerId'
        );
        if (!convo) return;
        const isParticipant =
          convo.tenantId.toString() === userId ||
          convo.ownerId.toString() === userId;
        if (isParticipant) {
          socket.join(`conversation:${conversationId}`);
        }
      } catch {
        // ignore invalid id
      }
    });

    socket.on('chat:leave', (conversationId) => {
      socket.leave(`conversation:${conversationId}`);
    });

    socket.on('chat:typing', async ({ conversationId, isTyping }) => {
      try {
        const convo = await Conversation.findById(conversationId).select(
          'tenantId ownerId'
        );
        if (!convo) return;
        const isParticipant =
          convo.tenantId.toString() === userId ||
          convo.ownerId.toString() === userId;
        if (!isParticipant) return;
        socket.to(`conversation:${conversationId}`).emit('chat:typing', {
          conversationId,
          userId,
          isTyping: Boolean(isTyping),
        });
      } catch {
        // ignore
      }
    });
  });

  ioInstance = io;
  return io;
}

export function getIO() {
  return ioInstance;
}
