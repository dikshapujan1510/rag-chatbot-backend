import { vectorStore } from './VectorStore.js';
import { geminiService } from './GeminiService.js';
import { redisManager } from './RedisManager.js';

class RAGService {
  constructor() {
    this.topK = 5; // Number of documents to retrieve
  }

  async processQuery(query, sessionId) {
    try {
      // Retrieve relevant documents
      const retrievedDocs = await vectorStore.search(query, this.topK);

      if (retrievedDocs.length === 0) {
        return {
          answer: 'No relevant information found in the knowledge base. Please try rephrasing your question.',
          sources: [],
          success: true,
        };
      }

      // Generate answer using Gemini
      const result = await geminiService.generateAnswer(query, retrievedDocs);

      // Add to session history
      await redisManager.addMessage(sessionId, {
        role: 'user',
        content: query,
      });

      await redisManager.addMessage(sessionId, {
        role: 'assistant',
        content: result.answer,
        sources: retrievedDocs.map((doc) => ({
          title: doc.title,
          source: doc.source,
          score: doc.score,
        })),
      });

      return {
        answer: result.answer,
        sources: retrievedDocs.map((doc) => ({
          title: doc.title,
          source: doc.source,
          score: doc.score,
        })),
        success: result.success,
      };
    } catch (error) {
      console.error('RAG processing error:', error);
      return {
        answer: 'Error processing your query. Please try again.',
        sources: [],
        success: false,
        error: error.message,
      };
    }
  }

  async streamProcessQuery(query, sessionId) {
    try {
      // Retrieve relevant documents
      const retrievedDocs = await vectorStore.search(query, this.topK);

      if (retrievedDocs.length === 0) {
        return {
          answer: 'No relevant information found in the knowledge base. Please try rephrasing your question.',
          sources: [],
          success: true,
          stream: null,
        };
      }

      // Add user query to history
      await redisManager.addMessage(sessionId, {
        role: 'user',
        content: query,
      });

      // Get streaming response
      const streamResponse = await geminiService.streamGenerateAnswer(query, retrievedDocs);

      return {
        stream: streamResponse,
        sources: retrievedDocs.map((doc) => ({
          title: doc.title,
          source: doc.source,
          score: doc.score,
        })),
        sessionId,
      };
    } catch (error) {
      console.error('RAG streaming error:', error);
      throw error;
    }
  }

  getVectorStoreStats() {
    return vectorStore.getStats();
  }
}

export const ragService = new RAGService();
