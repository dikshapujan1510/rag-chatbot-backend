import Parser from 'rss-parser';

class NewsIngestionService {
  constructor() {
    this.parser = new Parser();
    this.rssFeeds = [
      'https://feeds.bloomberg.com/markets/news.rss',
      'https://feeds.cnbc.com/cnbc/world/',
      'https://www.cnbc.com/id/100003114/device/rss/rss.html',
      'http://feeds.reuters.com/reuters/topNews',
      'http://feeds.reuters.com/reuters/businessNews',
      'http://feeds.reuters.com/reuters/technologyNews',
      'https://www.bbc.com/news/rss.xml',
      'https://feeds.bbci.co.uk/news/rss.xml',
      'https://feeds.theguardian.com/theguardian/world/rss',
      'https://feeds.theguardian.com/theguardian/business/rss',
    ];
  }

  async fetchNewsFromRSSFeeds(maxArticles = 50) {
    const articles = [];
    const seenTitles = new Set();

    for (const feedUrl of this.rssFeeds) {
      if (articles.length >= maxArticles) break;

      try {
        console.log(`Fetching from ${feedUrl}...`);
        const feed = await this.parser.parseURL(feedUrl);

        const feedArticles = (feed.items || []).slice(0, 10).map((item) => ({
          title: item.title || 'No Title',
          content: item.content || item.summary || item.description || '',
          source: feed.title || new URL(feedUrl).hostname,
          url: item.link || '',
          pubDate: item.pubDate || new Date().toISOString(),
        }));

        for (const article of feedArticles) {
          if (articles.length >= maxArticles) break;
          if (!seenTitles.has(article.title)) {
            seenTitles.add(article.title);
            // Clean content (remove HTML tags)
            article.content = article.content
              .replace(/<[^>]*>/g, '')
              .replace(/&nbsp;/g, ' ')
              .replace(/&amp;/g, '&')
              .substring(0, 500);
            articles.push(article);
          }
        }
      } catch (error) {
        console.warn(`Failed to fetch from ${feedUrl}:`, error.message);
      }
    }

    return articles.slice(0, maxArticles);
  }

  // Fallback: Generate sample news articles for demo
  generateSampleNews(count = 50) {
    const topics = [
      'Technology stocks surge',
      'Global inflation concerns',
      'AI breakthroughs',
      'Market volatility',
      'Corporate earnings',
      'Trade negotiations',
      'Energy sector growth',
      'Real estate trends',
      'Banking sector updates',
      'Healthcare innovations',
      'Cryptocurrency movements',
      'Tech layoffs continue',
      'Supply chain recovery',
      'Interest rate changes',
      'Merger and acquisition news',
    ];

    const articles = [];

    for (let i = 0; i < count; i++) {
      const topic = topics[i % topics.length];
      articles.push({
        title: `${topic} - Article ${i + 1}`,
        content: `This is a detailed news article about ${topic}. 
        Markets showed significant movement today as investors reacted to new economic data. 
        Industry experts believe this trend will continue into the next quarter. 
        Our analysis shows that ${topic.toLowerCase()} could have major implications for the sector. 
        Stakeholders are closely monitoring developments in this space. 
        The impact on related sectors remains to be seen in the coming weeks.`,
        source: `News Source ${(i % 3) + 1}`,
        url: `https://example.com/article-${i}`,
        pubDate: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
      });
    }

    return articles;
  }
}

export const newsIngestionService = new NewsIngestionService();
