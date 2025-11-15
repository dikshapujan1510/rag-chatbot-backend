import { createClient } from 'redis';

class RedisManager {
  constructor() {
    this.client = null;
    this.isConnected = false;
    // In-memory fallback for demo mode
    this.demoStore = new Map();
    this.demoTTLs = new Map();
  }

  async connect() {
    try {
      this.client = createClient({
        url: process.env.REDIS_URL || 'redis://localhost:6379',
        socket: { reconnectStrategy: () => false }, // Don't auto-reconnect
      });

      // Suppress error events to prevent async errors
      this.client.on('error', () => {
        // Silently ignore Redis errors
      });

      await this.client.connect();
      console.log('✅ Redis Connected');
      this.isConnected = true;
    } catch (error) {
      this.isConnected = false;
      this.client = null;
      // Re-throw so caller knows connection failed
      throw new Error('Redis connection failed: ' + error.message);
    }
  }

  async disconnect() {
    if (this.client && this.isConnected) {
      try {
        await this.client.quit();
      } catch (err) {
        // Ignore disconnect errors
      }
    }
  }

  // Session management
  async createSession(sessionId) {
    const sessionKey = `session:${sessionId}`;
    const metadata = {
      createdAt: new Date().toISOString(),
      messages: JSON.stringify([]),
    };

    if (this.isConnected && this.client) {
      await this.client.hSet(sessionKey, metadata);
      await this.client.expire(sessionKey, 24 * 60 * 60);
    } else {
      this.demoStore.set(sessionKey, metadata);
      const ttl = 24 * 60 * 60 * 1000; // 24 hours in ms
      this.demoTTLs.set(sessionKey, Date.now() + ttl);
    }
  }

  async addMessage(sessionId, message) {
    const sessionKey = `session:${sessionId}`;

    if (this.isConnected && this.client) {
      const messagesStr = await this.client.hGet(sessionKey, 'messages');
      const messages = messagesStr ? JSON.parse(messagesStr) : [];
      messages.push({
        ...message,
        timestamp: new Date().toISOString(),
      });
      await this.client.hSet(sessionKey, 'messages', JSON.stringify(messages));
      await this.client.expire(sessionKey, 24 * 60 * 60);
    } else {
      const sessionData = this.demoStore.get(sessionKey) || { messages: JSON.stringify([]) };
      const messages = JSON.parse(sessionData.messages || '[]');
      messages.push({
        ...message,
        timestamp: new Date().toISOString(),
      });
      sessionData.messages = JSON.stringify(messages);
      this.demoStore.set(sessionKey, sessionData);
      const ttl = 24 * 60 * 60 * 1000;
      this.demoTTLs.set(sessionKey, Date.now() + ttl);
    }
  }

  async getSessionHistory(sessionId) {
    const sessionKey = `session:${sessionId}`;

    if (this.isConnected && this.client) {
      const messagesStr = await this.client.hGet(sessionKey, 'messages');
      return messagesStr ? JSON.parse(messagesStr) : [];
    } else {
      const sessionData = this.demoStore.get(sessionKey);
      if (!sessionData) return [];
      const messagesStr = sessionData.messages || '[]';
      return JSON.parse(messagesStr);
    }
  }

  async clearSession(sessionId) {
    const sessionKey = `session:${sessionId}`;

    if (this.isConnected && this.client) {
      await this.client.del(sessionKey);
    } else {
      this.demoStore.delete(sessionKey);
      this.demoTTLs.delete(sessionKey);
    }
  }

  async sessionExists(sessionId) {
    const sessionKey = `session:${sessionId}`;

    if (this.isConnected && this.client) {
      return await this.client.exists(sessionKey);
    } else {
      // Check if session exists and hasn't expired in demo mode
      if (!this.demoStore.has(sessionKey)) return false;
      const ttl = this.demoTTLs.get(sessionKey);
      if (ttl && Date.now() > ttl) {
        this.demoStore.delete(sessionKey);
        this.demoTTLs.delete(sessionKey);
        return false;
      }
      return true;
    }
  }

  // Cache embeddings metadata
  async cacheEmbeddingMetadata(key, value, ttl = 86400) {
    if (this.isConnected && this.client) {
      await this.client.setEx(key, ttl, JSON.stringify(value));
    } else {
      this.demoStore.set(key, JSON.stringify(value));
      this.demoTTLs.set(key, Date.now() + (ttl * 1000));
    }
  }

  async getEmbeddingMetadata(key) {
    let value;

    if (this.isConnected && this.client) {
      value = await this.client.get(key);
    } else {
      value = this.demoStore.get(key);
      // Check TTL in demo mode
      const ttl = this.demoTTLs.get(key);
      if (ttl && Date.now() > ttl) {
        this.demoStore.delete(key);
        this.demoTTLs.delete(key);
        return null;
      }
    }

    return value ? JSON.parse(value) : null;
  }
}

export const redisManager = new RedisManager();
