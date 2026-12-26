import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';

let io: Server | null = null;

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const initSocket = (httpServer: HttpServer): Server => {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS'));
        }
      },
      credentials: true,
    },
  });

  io.use((socket: Socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) {
      return next(new Error('Authentication error: No token'));
    }
    try {
      const secret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
      if (!secret) return next(new Error('JWT secret not configured'));
      const decoded = jwt.verify(token, secret) as { id: string; role: string };
      (socket as any).user = decoded;
      next();
    } catch {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = (socket as any).user as { id: string; role: string } | undefined;
    if (user?.id) {
      socket.join(`user:${user.id}`);
    }
  });

  return io;
};

export const emitToUser = (userId: string, event: string, payload: unknown) => {
  if (!io || !userId) return;
  io.to(`user:${userId}`).emit(event, payload);
};
