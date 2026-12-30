'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Rss, ExternalLink, BookmarkPlus, Check, Search } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { WidgetSize } from '@/types/dashboard';

interface ArticleItem {
  id: string;
  title: string;
  source: string;
  date: string;
  url: string;
  category: string;
  readTime: string;
}

const DEFAULT_ARTICLES: ArticleItem[] = [
  {
    id: 'art-1',
    title: 'Building Second Brains: How AI Augmented Workflows Redefine Knowledge',
    source: 'Dev.to',
    date: "Aujourd'hui",
    url: 'https://dev.to',
    category: 'IA & Outils',
    readTime: '4 min',
  },
  {
    id: 'art-2',
    title: 'Next.js 16 App Router Performance Patterns and SSG Best Practices',
    source: 'Hacker News',
    date: 'Hier',
    url: 'https://news.ycombinator.com',
    category: 'Architecture',
    readTime: '6 min',
  },
  {
    id: 'art-3',
    title: 'Minimalist UX Design: Calm Bento Dashboards & Spatial Hierarchy',
    source: 'Design Weekly',
    date: 'Il y a 2j',
    url: 'https://uiverse.io',
    category: 'Design',
    readTime: '3 min',
  },
  {
    id: 'art-4',
    title: 'Local First Software: Why Sync Engines Are Replacing Traditional Backends',
    source: 'TechCrunch',
    date: 'Il y a 3j',
    url: 'https://techcrunch.com',
    category: 'Local First',
    readTime: '5 min',
  },
];

interface RssFeedWidgetProps {
  size?: WidgetSize;
}

export const RssFeedWidget: React.FC<RssFeedWidgetProps> = ({ size = 'medium' }) => {
  const { addNote } = useData();
  const [savedArticles, setSavedArticles] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const handleSaveToNotes = async (art: ArticleItem) => {
    await addNote({
      title: `[Veille] ${art.title}`,
      content: `# ${art.title}\n\nSource : **${art.source}**\nLien : ${art.url}\n\n---\n*Ressource enregistrée depuis le widget Veille Syntropy.*`,
      category: 'resource',
      tags: ['Veille', art.category, 'RSS'],
    });
    setSavedArticles((prev) => new Set([...prev, art.id]));
  };

  if (size === 'small') {
    const topArt = DEFAULT_ARTICLES[0];
    const isSaved = savedArticles.has(topArt.id);
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <Rss className="w-3.5 h-3.5 text-[var(--tone-teal-text)]" />
            <span>Veille</span>
          </span>
          <span className="font-mono text-[9px] text-[var(--text-muted)]">{topArt.readTime}</span>
        </div>

        <a
          href={topArt.url}
          target="_blank"
          rel="noopener noreferrer"
          className="my-auto group block"
        >
          <span className="font-mono text-[10px] text-[var(--tone-teal-text)] font-medium block mb-1">
            {topArt.source}
          </span>
          <h4 className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--tone-teal-text)] line-clamp-3 leading-snug transition-colors">
            {topArt.title}
          </h4>
        </a>

        <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
          <a href={topArt.url} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--text-primary)] flex items-center gap-0.5">
            Lire <ExternalLink className="w-2.5 h-2.5" />
          </a>
          <button
            type="button"
            onClick={() => handleSaveToNotes(topArt)}
            className="text-[var(--accent-text)] hover:underline cursor-pointer flex items-center gap-1"
          >
            {isSaved ? <Check className="w-3 h-3 text-emerald-500" /> : <BookmarkPlus className="w-3 h-3" />}
            <span>{isSaved ? 'Sauvé' : 'Sauver'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (size === 'large' || size === 'full') {
    const categories = ['all', ...Array.from(new Set(DEFAULT_ARTICLES.map((a) => a.category)))];
    const filtered = DEFAULT_ARTICLES.filter((a) => {
      const matchCat = selectedCategory === 'all' || a.category === selectedCategory;
      const matchSearch = !search.trim() || a.title.toLowerCase().includes(search.toLowerCase());
      return matchCat && matchSearch;
    });

    return (
      <div className="flex flex-col h-full p-4 select-none gap-3 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-default)]">
          <div className="flex items-center gap-2">
            <Rss className="w-4 h-4 text-[var(--tone-teal-text)]" />
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Veille & RSS</h3>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">{DEFAULT_ARTICLES.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                placeholder="Filtrer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-7 pl-7 pr-3 rounded-full text-xs bg-[var(--bg-canvas)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none w-36"
              />
            </div>
            <Link
              href="/notes"
              className="h-7 px-3 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] hover:border-[var(--border-strong)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1"
            >
              <span>Notes</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none flex-shrink-0">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-default)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cat === 'all' ? 'Tout' : cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1 min-h-0 overflow-y-auto pr-0.5">
          {filtered.map((art) => {
            const isSaved = savedArticles.has(art.id);
            return (
              <div
                key={art.id}
                className="p-3.5 rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--border-default)] hover:border-[var(--border-strong)] flex flex-col justify-between gap-2 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)] mb-1">
                    <span className="text-[var(--tone-teal-text)] font-medium">{art.category}</span>
                    <span>{art.readTime}</span>
                  </div>
                  <a
                    href={art.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)] line-clamp-2 leading-snug"
                  >
                    {art.title}
                  </a>
                </div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-mono text-[var(--text-muted)]">{art.source}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSaveToNotes(art)}
                      className="px-2 py-0.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                    >
                      {isSaved ? <Check className="w-2.5 h-2.5 text-emerald-500" /> : <BookmarkPlus className="w-2.5 h-2.5" />}
                      <span>{isSaved ? 'Sauvé' : 'Sauver'}</span>
                    </button>
                    <a
                      href={art.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // MEDIUM (2×1)
  return (
    <div className="flex flex-col h-full justify-between p-4 select-none gap-2 overflow-hidden">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Rss className="w-3.5 h-3.5 text-[var(--tone-teal-text)]" />
          <span>Veille & RSS</span>
        </span>
        <Link href="/notes" className="text-[10px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)]">
          Notes →
        </Link>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
        {DEFAULT_ARTICLES.slice(0, 3).map((art) => {
          const isSaved = savedArticles.has(art.id);
          return (
            <div
              key={art.id}
              className="px-3 py-2 rounded-[12px] bg-[var(--bg-canvas)]/75 hover:bg-[var(--bg-elevated)] border border-[var(--border-default)] transition-colors flex items-center justify-between gap-2.5"
            >
              <a
                href={art.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 flex-1 group"
              >
                <p className="text-xs font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-text)] truncate transition-colors">
                  {art.title}
                </p>
                <p className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5">
                  {art.source} • {art.category} • {art.readTime}
                </p>
              </a>
              <button
                type="button"
                onClick={() => handleSaveToNotes(art)}
                aria-label="Sauvegarder dans mes notes"
                className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-surface)] cursor-pointer flex-shrink-0"
              >
                {isSaved ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default RssFeedWidget;
