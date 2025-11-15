import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { redisManager } from '../services/RedisManager.js';
import { ragService } from '../services/RAGService.js';
import { vectorStore } from '../services/VectorStore.js';
import { newsIngestionService } from '../services/NewsIngestionService.js';

const router = express.Router();

// Initialize a new chat session
router.post('/sessions', async (req, res) => {
  try {
    const sessionId = uuidv4();
    await redisManager.createSession(sessionId);
    res.status(201).json({
      sessionId,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get session history
router.get('/sessions/:sessionId/history', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const exists = await redisManager.sessionExists(sessionId);

    if (!exists) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const history = await redisManager.getSessionHistory(sessionId);
    res.json({
      sessionId,
      messages: history,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Clear session history
router.delete('/sessions/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const exists = await redisManager.sessionExists(sessionId);

    if (!exists) {
      return res.status(404).json({ error: 'Session not found' });
    }

    await redisManager.clearSession(sessionId);
    res.json({ message: 'Session cleared successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Chat endpoint - ask a question
router.post('/chat', async (req, res) => {
  try {
    const { query, sessionId } = req.body;

    if (!query || !sessionId) {
      return res.status(400).json({
        error: 'query and sessionId are required',
      });
    }

    // Verify session exists
    const exists = await redisManager.sessionExists(sessionId);
    if (!exists) {
      return res.status(404).json({ error: 'Session not found' });
    }

    // Process the query
    const result = await ragService.processQuery(query, sessionId);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check endpoint
router.get('/health', async (req, res) => {
  try {
    console.log('Health endpoint called');
    const stats = ragService.getVectorStoreStats();
    console.log('Got stats:', stats);
    res.json({
      status: 'ok',
      vectorStore: stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Health endpoint error:', error);
    res.status(500).json({ status: 'error', error: error.message });
  }
});

// Initialize vector store with news articles
router.post('/init', async (req, res) => {
  try {
    // Check if already initialized
    const stats = ragService.getVectorStoreStats();
    if (stats.totalDocuments > 0) {
      return res.json({
        message: 'Vector store already initialized',
        stats,
      });
    }

    // Fetch news articles
    let articles = [];
    try {
      articles = await newsIngestionService.fetchNewsFromRSSFeeds(50);
      if (articles.length === 0) {
        throw new Error('No articles fetched from RSS feeds');
      }
    } catch (error) {
      console.warn('RSS feed fetch failed, using sample data:', error.message);
      articles = newsIngestionService.generateSampleNews(50);
    }

    // Add to vector store
    await vectorStore.addBatch(articles);

    const stats2 = ragService.getVectorStoreStats();
    res.json({
      message: `Vector store initialized with ${articles.length} articles`,
      stats: stats2,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
