import { embeddingService } from './EmbeddingService.js';

class VectorStore {
  constructor() {
    // In-memory vector store for demo (can be replaced with Qdrant)
    this.documents = [];
    this.embeddings = [];
    this.documentIndex = 0;
  }

  async addDocument(doc) {
    const embedding = await embeddingService.embedText(doc.content);

    this.documents.push({
      id: this.documentIndex++,
      ...doc,
    });

    this.embeddings.push(embedding);
    return this.documents[this.documents.length - 1].id;
  }

  async addBatch(docs) {
    const ids = [];
    for (const doc of docs) {
      const id = await this.addDocument(doc);
      ids.push(id);
    }
    return ids;
  }

  async search(query, topK = 5) {
    if (this.documents.length === 0) {
      return [];
    }

    const queryEmbedding = await embeddingService.embedText(query);

    // Calculate similarity scores
    const scores = this.embeddings.map((emb, idx) => ({
      docId: this.documents[idx].id,
      doc: this.documents[idx],
      similarity: embeddingService.cosineSimilarity(queryEmbedding, emb),
    }));

    // Sort by similarity (descending) and return top-k
    return scores
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK)
      .map((item) => ({
        id: item.docId,
        content: item.doc.content,
        source: item.doc.source,
        title: item.doc.title,
        score: item.similarity,
      }));
  }

  getStats() {
    return {
      totalDocuments: this.documents.length,
      totalEmbeddings: this.embeddings.length,
    };
  }

  async clear() {
    this.documents = [];
    this.embeddings = [];
    this.documentIndex = 0;
  }
}

export const vectorStore = new VectorStore();
