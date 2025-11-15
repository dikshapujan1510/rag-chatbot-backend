import axios from 'axios';

class EmbeddingService {
  constructor() {
    this.jenaBaseUrl = 'https://api.jina.ai/v1/embeddings';
    this.jenaApiKey = process.env.JINA_API_KEY || '';
    this.model = 'jina-embeddings-v2-base-en'; // Free model
  }

  async embedText(text) {
    try {
      // For free tier, we'll use a simpler approach
      // In production, integrate with Jina API properly
      if (this.jenaApiKey) {
        try {
          const response = await axios.post(this.jenaBaseUrl, {
            input: [text],
            model: this.model,
          }, {
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${this.jenaApiKey}`,
            },
          });

          return response.data.data[0].embedding;
        } catch (apiError) {
          console.warn('Jina API error, using fallback:', apiError.message);
          return this.simpleEmbedding(text);
        }
      } else {
        // Fallback: Use a simple hash-based embedding for demo purposes
        return this.simpleEmbedding(text);
      }
    } catch (error) {
      console.error('Embedding error:', error);
      return this.simpleEmbedding(text);
    }
  }

  // Simple deterministic embedding for demo (768 dimensions like Jina)
  simpleEmbedding(text) {
    const hash = (str) => {
      let hash = 0;
      for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash = hash & hash; // Convert to 32bit integer
      }
      return hash;
    };

    const words = text.toLowerCase().split(/\s+/);
    const embedding = new Array(768).fill(0);

    words.forEach((word, idx) => {
      const h = Math.abs(hash(word));
      for (let i = 0; i < 768; i++) {
        embedding[i] += Math.sin((h + i) * (idx + 1)) * 0.1;
      }
    });

    // Normalize
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    return embedding.map((val) => magnitude ? val / magnitude : 0);
  }

  // Cosine similarity between two vectors
  cosineSimilarity(vecA, vecB) {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);

    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (normA * normB);
  }
}

export const embeddingService = new EmbeddingService();
