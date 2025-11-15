import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { redisManager } from './services/RedisManager.js';
import chatRoutes from './routes/chatRoutes.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Request logging
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// Routes
app.use('/api', chatRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'RAG Chatbot API',
    version: '1.0.0',
    endpoints: {
      'POST /api/sessions': 'Create a new chat session',
      'GET /api/sessions/:sessionId/history': 'Get session chat history',
      'DELETE /api/sessions/:sessionId': 'Clear session history',
      'POST /api/chat': 'Send a message in a session',
      'GET /api/health': 'Check API health and stats',
      'POST /api/init': 'Initialize vector store with news articles',
    },
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: 'Internal Server Error',
    message: err.message,
  });
});

// Start server
const startServer = async () => {
  try {
    // Try to connect to Redis, but allow server to start without it
    try {
      await redisManager.connect();
      // Only log connected when RedisManager reports connected
      if (redisManager.isConnected) {
        console.log('✅ Redis Connected');
      } else {
        console.warn('⚠️  Redis not available. Running in demo mode without session persistence.');
        console.warn('To enable Redis: Install and start Redis server');
      }
    } catch (redisError) {
      console.warn('⚠️  Redis connection attempt failed. Running in demo mode without session persistence.');
      console.warn('To enable Redis: Install and start Redis server');
    }

    app.listen(PORT, () => {
      console.log(`✅ Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

// Global uncaught error handler
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Soft shutdown handler: attempt to disconnect but do not forcibly exit the process
process.on('SIGINT', async () => {
  console.log('SIGINT received — attempting graceful shutdown (no forced exit).');
  try {
    await redisManager.disconnect();
    console.log('Redis disconnected (if it was connected).');
  } catch (err) {
    console.warn('Error during shutdown:', err);
  }
  // Do not call process.exit here to avoid unexpected termination in automated runs
});
