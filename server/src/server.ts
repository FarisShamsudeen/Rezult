import 'dotenv/config';
import http from 'http';
import connectDB from './config/db';
import app from './app';
import { initSocket } from './socket';

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    // Connect to database
    await connectDB();

    const httpServer = http.createServer(app);
    initSocket(httpServer);

    httpServer.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
};

startServer();
