import { GoogleGenerativeAI } from '@google/generative-ai';

class GeminiService {
  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('⚠️  GEMINI_API_KEY not set — running in demo LLM mode (fallback answers).');
      this.client = null;
      this.model = null;
    } else {
      this.client = new GoogleGenerativeAI(apiKey);
      this.model = this.client.getGenerativeModel({ model: 'gemini-pro' });
    }
  }

  async generateAnswer(query, retrievedPassages) {
    // Build context from retrieved passages
    const context = retrievedPassages
      .map((p, i) => `[${i + 1}] ${p.content}\nSource: ${p.source}`)
      .join('\n\n');

    const prompt = `You are a helpful news chatbot assistant. Based on the provided news articles, answer the user's query accurately and concisely.

Context from news articles:
${context}

User Query: ${query}

Please provide a direct, informative answer based on the provided context. If the information is not available in the provided articles, state that clearly.`;

    // If model is not configured (no API key), provide a safe fallback answer
    if (!this.model) {
      try {
        // Simple extractive / summarization fallback: take first few passages and form a concise summary
        const top = retrievedPassages.slice(0, 3).map((p) => p.content.trim());
        const summary = top.join('\n\n');
        const answer = summary
          ? `Summary from available articles:\n\n${summary}`
          : 'No contextual news articles available to answer this query.';

        return {
          answer,
          success: true,
          fallback: true,
        };
      } catch (err) {
        console.error('Fallback generation error:', err);
        return {
          answer: 'Error generating response. Please try again.',
          success: false,
          error: err.message,
        };
      }
    }

    try {
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      return {
        answer: response.text(),
        success: true,
      };
    } catch (error) {
      console.error('Gemini API Error:', error);
      // If the error indicates an invalid API key or similar, fall back to local summarization
      const msg = (error && (error.message || error.toString())) || '';
      if (/API[_ ]?KEY|API key not valid|API_KEY_INVALID/i.test(msg)) {
        try {
          const top = retrievedPassages.slice(0, 3).map((p) => p.content.trim());
          const summary = top.join('\n\n');
          const answer = summary
            ? `Summary from available articles:\n\n${summary}`
            : 'No contextual news articles available to answer this query.';
          return {
            answer,
            success: true,
            fallback: true,
          };
        } catch (err) {
          console.error('Fallback generation after Gemini error failed:', err);
        }
      }

      return {
        answer: 'Error generating response. Please try again.',
        success: false,
        error: msg,
      };
    }
  }

  async streamGenerateAnswer(query, retrievedPassages) {
    const context = retrievedPassages
      .map((p, i) => `[${i + 1}] ${p.content}\nSource: ${p.source}`)
      .join('\n\n');

    const prompt = `You are a helpful news chatbot assistant. Based on the provided news articles, answer the user's query accurately and concisely.

Context from news articles:
${context}

User Query: ${query}

Please provide a direct, informative answer based on the provided context. If the information is not available in the provided articles, state that clearly.`;

    // Streaming fallback when model not available
    if (!this.model) {
      const fallbackText = retrievedPassages.slice(0, 3).map((p) => p.content.trim()).join('\n\n') || 'No data to stream.';
      // Return a simple object that the caller can iterate if expecting a stream-like interface
      return {
        async *[Symbol.asyncIterator]() {
          yield { text: fallbackText };
        },
      };
    }

    try {
      const result = await this.model.generateContentStream(prompt);
      return result;
    } catch (error) {
      console.error('Gemini API Streaming Error:', error);
      throw error;
    }
  }
}

export const geminiService = new GeminiService();
