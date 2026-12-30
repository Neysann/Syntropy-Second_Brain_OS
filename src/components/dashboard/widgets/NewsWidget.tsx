'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Newspaper, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { WidgetSize } from '@/types/dashboard';

export interface NewsItem {
  id: string;
  title: string;
  link: string;
  pubDate: string;
  source: string;
  category: 'tech' | 'science' | 'general' | 'business';
  snippet?: string;
}

interface NewsWidgetProps {
  size?: WidgetSize;
}

type NewsCategory = 'all' | 'tech' | 'science' | 'general' | 'business';

const FEEDS_CONFIG: {
  url: string;
  source: string;
  category: 'tech' | 'science' | 'general' | 'business';
}[] = [
  { url: 'https://www.theverge.com/rss/index.xml', source: 'The Verge', category: 'tech' },
  { url: 'https://news.ycombinator.com/rss', source: 'Hacker News', category: 'tech' },
  { url: 'https://www.frandroid.com/feed', source: 'Frandroid', category: 'tech' },
  { url: 'https://www.futura-sciences.com/rss/actualites.xml', source: 'Futura', category: 'science' },
  { url: 'https://www.francetvinfo.fr/titres.rss', source: 'Franceinfo', category: 'general' },
  { url: 'https://www.lemonde.fr/rss/une.xml', source: 'Le Monde', category: 'general' },
  { url: 'https://services.lesechos.fr/rss/les-echos-tech-medias.xml', source: 'Les Echos', category: 'business' },
];

const FALLBACK_NEWS: NewsItem[] = [
  {
    id: 'fb-1',
    title: 'Nouveaux modèles de raisonnement IA disponibles en production',
    link: 'https://news.ycombinator.com',
    pubDate: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    source: 'Hacker News',
    category: 'tech',
    snippet: "Les architectures multimodales et d'inférence rapide transforment les assistants personnels.",
  },
  {
    id: 'fb-2',
    title: 'Web moderne : adoption croissante des applications locales et hors-ligne',
    link: 'https://www.theverge.com',
    pubDate: new Date(Date.now() - 95 * 60 * 1000).toISOString(),
    source: 'The Verge',
    category: 'tech',
    snippet: 'La navigation instantanée s’impose sur les outils de productivité multi-appareils.',
  },
  {
    id: 'fb-3',
    title: 'Exploration spatiale : nouvelles analyses atmosphériques par James Webb',
    link: 'https://www.futura-sciences.com',
    pubDate: new Date(Date.now() - 180 * 60 * 1000).toISOString(),
    source: 'Futura',
    category: 'science',
    snippet: 'Des signatures atmosphériques étudiées avec une précision spectroscopique inédite.',
  },
  {
    id: 'fb-4',
    title: 'Productivité & souveraineté : essor des systèmes locaux et du Markdown',
    link: 'https://www.lemonde.fr',
    pubDate: new Date(Date.now() - 320 * 60 * 1000).toISOString(),
    source: 'Le Monde',
    category: 'business',
    snippet: 'Les utilisateurs privilégient des outils respectueux de leurs données personnelles.',
  },
];

function formatRelativeTime(dateString: string): string {
  try {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return 'Récent';
    const diffMins = Math.floor((Date.now() - date.getTime()) / 60000);
    if (diffMins < 1) return "À l'instant";
    if (diffMins < 60) return `${diffMins}m`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h`;
    return `${Math.floor(diffHours / 24)}j`;
  } catch {
    return 'Récent';
  }
}

export const NewsWidget: React.FC<NewsWidgetProps> = ({ size = 'medium' }) => {
  const [items, setItems] = useState<NewsItem[]>(FALLBACK_NEWS);
  const [selectedCategory, setSelectedCategory] = useState<NewsCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    try {
      const cached = localStorage.getItem('syntropy_news_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) setItems(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchFeed = async (feed: (typeof FEEDS_CONFIG)[0]): Promise<NewsItem[]> => {
    try {
      const electronAPI = (
        window as unknown as {
          electronAPI?: { fetchUrl?: (url: string) => Promise<{ success: boolean; data: string }> };
        }
      )?.electronAPI;

      let xmlText = '';
      if (electronAPI?.fetchUrl) {
        const res = await electronAPI.fetchUrl(feed.url);
        if (res.success && res.data) xmlText = res.data;
      }

      if (!xmlText) {
        const proxyUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed.url)}`;
        const res = await fetch(proxyUrl, { headers: { Accept: 'application/json' } });
        if (res.ok) {
          const json = await res.json();
          if (json.status === 'ok' && Array.isArray(json.items)) {
            return json.items.slice(0, 6).map((entry: any, idx: number) => ({
              id: `${feed.source}-${entry.guid || idx}`,
              title: entry.title ? entry.title.replace(/<[^>]*>/g, '').trim() : 'Actualité',
              link: entry.link || '#',
              pubDate: entry.pubDate || new Date().toISOString(),
              source: feed.source,
              category: feed.category,
              snippet: entry.description
                ? entry.description.replace(/<[^>]*>/g, '').slice(0, 140).trim() + '...'
                : undefined,
            }));
          }
        }
      } else {
        const parser = new DOMParser();
        const doc = parser.parseFromString(xmlText, 'text/xml');
        const entryNodes = doc.querySelectorAll('item, entry');
        const parsedList: NewsItem[] = [];
        entryNodes.forEach((node, idx) => {
          if (idx >= 6) return;
          const title = node.querySelector('title')?.textContent || '';
          const link = node.querySelector('link')?.textContent || node.querySelector('link')?.getAttribute('href') || '#';
          const pubDate = node.querySelector('pubDate, updated, published')?.textContent || new Date().toISOString();
          const desc = node.querySelector('description, summary, content')?.textContent || '';
          if (title) {
            parsedList.push({
              id: `${feed.source}-${idx}-${title.slice(0, 10)}`,
              title: title.trim(),
              link,
              pubDate,
              source: feed.source,
              category: feed.category,
              snippet: desc ? desc.replace(/<[^>]*>/g, '').slice(0, 140).trim() + '...' : undefined,
            });
          }
        });
        if (parsedList.length > 0) return parsedList;
      }
    } catch {
      // ignore individual feed errors
    }
    return [];
  };

  const refreshNews = useCallback(async () => {
    setIsLoading(true);
    try {
      const results = await Promise.allSettled(FEEDS_CONFIG.map((feed) => fetchFeed(feed)));
      const collected: NewsItem[] = [];
      results.forEach((res) => {
        if (res.status === 'fulfilled' && res.value.length > 0) collected.push(...res.value);
      });
      if (collected.length > 0) {
        collected.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
        setItems(collected);
        try {
          localStorage.setItem('syntropy_news_cache', JSON.stringify(collected.slice(0, 30)));
        } catch {
          // ignore
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshNews();
    const interval = setInterval(refreshNews, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, [refreshNews]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchCat = selectedCategory === 'all' || item.category === selectedCategory;
      const matchSearch = !q || item.title.toLowerCase().includes(q) || item.source.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [items, selectedCategory, searchQuery]);

  const topItem = filteredItems[0] || FALLBACK_NEWS[0];

  // SMALL (1×1)
  if (size === 'small') {
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <Newspaper className="w-3.5 h-3.5 text-[var(--tone-teal-text)]" />
            <span>Actualités</span>
          </span>
          <button
            type="button"
            onClick={refreshNews}
            aria-label="Actualiser"
            className={`p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer ${isLoading ? 'animate-spin' : ''}`}
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>

        <a
          href={topItem.link}
          target="_blank"
          rel="noopener noreferrer"
          className="my-auto group block"
        >
          <span className="font-mono text-[10px] text-[var(--tone-teal-text)] font-medium block mb-1">
            {topItem.source} • {formatRelativeTime(topItem.pubDate)}
          </span>
          <h4 className="text-xs sm:text-[13px] font-semibold text-[var(--text-primary)] group-hover:text-[var(--tone-teal-text)] line-clamp-3 leading-snug transition-colors">
            {topItem.title}
          </h4>
        </a>

        <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)]">
          <span>{filteredItems.length} dépêches</span>
          <a
            href={topItem.link}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-0.5"
          >
            Lire <ExternalLink className="w-2.5 h-2.5" />
          </a>
        </div>
      </div>
    );
  }

  // MEDIUM (2×1)
  if (size === 'medium') {
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-2 overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <Newspaper className="w-3.5 h-3.5 text-[var(--tone-teal-text)]" />
            <span>Actualités</span>
          </span>
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
            {(['all', 'tech', 'science', 'general'] as NewsCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {cat === 'all' ? 'Tout' : cat === 'tech' ? 'Tech' : cat === 'science' ? 'Science' : 'Monde'}
              </button>
            ))}
            <button
              type="button"
              onClick={refreshNews}
              disabled={isLoading}
              aria-label="Actualiser les actualités"
              className={`p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer ${isLoading ? 'animate-spin' : ''}`}
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
          {filteredItems.slice(0, 5).map((item) => (
            <a
              key={item.id}
              href={item.link}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-[12px] bg-[var(--bg-canvas)]/75 hover:bg-[var(--bg-elevated)] border border-[var(--border-default)] transition-colors flex items-center justify-between gap-3 group"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[var(--text-primary)] group-hover:text-[var(--tone-teal-text)] truncate transition-colors">
                  {item.title}
                </p>
                <p className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5">
                  <span className="text-[var(--tone-teal-text)]">{item.source}</span> • {formatRelativeTime(item.pubDate)}
                </p>
              </div>
              <ExternalLink className="w-3 h-3 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] flex-shrink-0" />
            </a>
          ))}
        </div>
      </div>
    );
  }

  // LARGE & FULL
  return (
    <div className="flex flex-col h-full p-4 select-none gap-3 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2">
          <Newspaper className="w-4 h-4 text-[var(--tone-teal-text)]" />
          <h3 className="text-sm font-bold text-[var(--text-primary)]">Actualités en direct</h3>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">{filteredItems.length}</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrer..."
              className="h-7 pl-7 pr-3 rounded-full text-xs bg-[var(--bg-canvas)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none w-36 sm:w-44"
            />
          </div>
          <button
            type="button"
            onClick={refreshNews}
            disabled={isLoading}
            className={`w-7 h-7 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer ${isLoading ? 'animate-spin' : ''}`}
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none flex-shrink-0">
        {(
          [
            { id: 'all', label: 'Tout' },
            { id: 'tech', label: 'Tech & IA' },
            { id: 'science', label: 'Sciences' },
            { id: 'general', label: 'Monde' },
            { id: 'business', label: 'Économie' },
          ] as { id: NewsCategory; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSelectedCategory(tab.id)}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategory === tab.id
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-default)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 flex-1 min-h-0 overflow-y-auto pr-0.5">
        {filteredItems.map((item) => (
          <a
            key={item.id}
            href={item.link}
            target="_blank"
            rel="noopener noreferrer"
            className="p-3.5 rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--border-default)] hover:border-[var(--border-strong)] transition-colors flex flex-col justify-between gap-2 group"
          >
            <div>
              <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)] mb-1">
                <span className="text-[var(--tone-teal-text)] font-medium">{item.source}</span>
                <span>{formatRelativeTime(item.pubDate)}</span>
              </div>
              <h4 className="text-xs sm:text-[13px] font-semibold text-[var(--text-primary)] group-hover:text-[var(--tone-teal-text)] line-clamp-2 leading-snug transition-colors">
                {item.title}
              </h4>
              {item.snippet && (
                <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 mt-1 leading-relaxed">
                  {item.snippet}
                </p>
              )}
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
              <span className="uppercase">{item.category}</span>
              <span className="flex items-center gap-1 text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]">
                Lire <ExternalLink className="w-2.5 h-2.5" />
              </span>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
};

export default NewsWidget;
