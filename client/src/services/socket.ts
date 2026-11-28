import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;

export const getSocket = (token?: string | null): Socket | null => {
  const authToken = token ?? localStorage.getItem('token');
  if (!authToken) return null;

  if (!socket) {
    socket = io('http://localhost:5000', {
      auth: { token: authToken },
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });
  }
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
