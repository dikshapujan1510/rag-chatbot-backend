# RAG Chatbot Backend

A Node.js/Express backend for a Retrieval-Augmented Generation (RAG) chatbot powered by news articles.

## Tech Stack

- **Framework**: Node.js + Express.js
- **Embeddings**: Jina Embeddings (with fallback simple embedding)
- **Vector Store**: In-memory vector store (extensible to Qdrant)
- **LLM**: Google Gemini API
- **Session Management**: Redis
- **Package Manager**: npm

## Project Structure

```
backend/
├── src/
│   ├── server.js                 # Main server entry point
│   ├── services/
│   │   ├── RedisManager.js       # Redis session & cache management
│   │   ├── EmbeddingService.js   # Text embedding generation
│   │   ├── VectorStore.js        # Vector storage & similarity search
│   │   ├── GeminiService.js      # Gemini API integration
│   │   ├── NewsIngestionService.js # News fetching from RSS feeds
│   │   └── RAGService.js         # Core RAG pipeline orchestration
│   └── routes/
│       └── chatRoutes.js         # API endpoints
├── scripts/
│   └── ingestNews.js            # Script to ingest news articles
├── package.json
├── .env.example
└── README.md
```

## Features

1. **Session Management**
   - Each user gets a unique session ID
   - Session history stored in Redis with 24-hour TTL
   - Clear/reset session functionality

2. **RAG Pipeline**
   - Fetches ~50 news articles from RSS feeds
   - Creates embeddings for each article
   - Performs vector similarity search for query
   - Generates contextual answers using Gemini API
   - Returns sources for retrieved documents

3. **Caching & Performance**
   - Redis caches session history
   - TTL-based expiration (24 hours)
   - In-memory vector store for fast retrieval

## Setup Instructions

### Prerequisites

- Node.js (v14+)
- npm
- Redis server running on localhost:6379
- Google Gemini API key

### Installation

1. Clone the repository:
```bash
git clone <repo-url>
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file:
```bash
cp .env.example .env
```

4. Update `.env` with your credentials:
```env
PORT=5000
NODE_ENV=development
REDIS_URL=redis://localhost:6379
GEMINI_API_KEY=your_api_key_here
JINA_API_KEY=your_jina_key_here (optional)
QDRANT_URL=http://localhost:6333 (optional)
```

### Running the Server

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

The server will start on `http://localhost:5000`

### Initializing the Vector Store

Before making queries, initialize the vector store with news articles:

```bash
# Via API
curl -X POST http://localhost:5000/api/init

# Or via script
node scripts/ingestNews.js
```

## API Endpoints

### 1. Create Session
```
POST /api/sessions
Response:
{
  "sessionId": "uuid",
  "createdAt": "2024-11-15T10:00:00.000Z"
}
```

### 2. Get Session History
```
GET /api/sessions/:sessionId/history
Response:
{
  "sessionId": "uuid",
  "messages": [
    { "role": "user", "content": "...", "timestamp": "..." },
    { "role": "assistant", "content": "...", "timestamp": "..." }
  ]
}
```

### 3. Clear Session
```
DELETE /api/sessions/:sessionId
Response:
{ "message": "Session cleared successfully" }
```

### 4. Send Message (Query)
```
POST /api/chat
Body:
{
  "query": "What are the latest tech news?",
  "sessionId": "uuid"
}

Response:
{
  "answer": "Based on recent news...",
  "sources": [
    { "title": "...", "source": "...", "score": 0.85 }
  ],
  "success": true
}
```

### 5. Health Check
```
GET /api/health
Response:
{
  "status": "ok",
  "vectorStore": { "totalDocuments": 50, "totalEmbeddings": 50 },
  "timestamp": "2024-11-15T10:00:00.000Z"
}
```

### 6. Initialize Vector Store
```
POST /api/init
Response:
{
  "message": "Vector store initialized with 50 articles",
  "stats": { "totalDocuments": 50, "totalEmbeddings": 50 }
}
```

## How It Works

### RAG Pipeline Flow

```
User Query
    ↓
[Embedding Service] - Convert query to vector
    ↓
[Vector Store] - Find top-5 similar documents
    ↓
[Gemini Service] - Generate answer using retrieved context
    ↓
[Redis Manager] - Store conversation in session history
    ↓
Response to User
```

### Session Management

1. User creates a session → unique sessionId generated
2. Each message stored in Redis with sessionId as key
3. Session data expires after 24 hours (TTL)
4. User can clear session anytime

### Embedding & Vector Storage

- **Jina Embeddings**: Primary embedding service (if API key provided)
- **Fallback**: Deterministic simple embedding (768 dimensions)
- **Vector Store**: In-memory implementation with cosine similarity search
- **Scalability**: Can be upgraded to Qdrant for larger datasets

## Configuration & Caching

### Redis TTL Configuration
Session TTL can be adjusted in `RedisManager.js`:
```javascript
await this.client.expire(sessionKey, 24 * 60 * 60); // 24 hours
```

### Vector Store Caching
Embedding metadata can be cached:
```javascript
await redisManager.cacheEmbeddingMetadata(key, value, ttl);
```

### Cache Warming (Production)
To pre-populate cache on startup:
```javascript
// In server.js initialization
const articles = await newsIngestionService.fetchNewsFromRSSFeeds();
await vectorStore.addBatch(articles);
```

## Performance Considerations

1. **Embedding**: Cached with Redis to avoid re-computation
2. **Vector Search**: O(n*m) complexity - optimize with Qdrant for large datasets
3. **Gemini API**: Rate-limited, consider caching similar queries
4. **Redis**: 24-hour session TTL prevents memory bloat

## Future Improvements

1. **Database Integration**: Add PostgreSQL for persistent storage
2. **Qdrant Integration**: Replace in-memory vector store with Qdrant for scalability
3. **Advanced Caching**: Implement query result caching
4. **Batch Processing**: Async job queue for bulk ingestion
5. **Monitoring**: Add logging and performance metrics
6. **Authentication**: Implement API key-based authentication

## Dependencies

- `express`: HTTP server framework
- `redis`: Session management and caching
- `@google/generative-ai`: Gemini API client
- `qdrant-js`: Vector database client (optional)
- `rss-parser`: Parse RSS feeds
- `uuid`: Session ID generation
- `cors`: Cross-origin resource sharing
- `dotenv`: Environment variable management

## License

MIT
