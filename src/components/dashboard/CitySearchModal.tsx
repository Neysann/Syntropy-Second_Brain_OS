'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Search, MapPin, X, Globe, Loader2, Check } from 'lucide-react';
import { CityResult, searchCities, POPULAR_CITIES } from '@/lib/integrations/geocoding';

interface CitySearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCity: (city: CityResult) => void;
  title?: string;
  currentCityName?: string;
}

export const CitySearchModal: React.FC<CitySearchModalProps> = ({
  isOpen,
  onClose,
  onSelectCity,
  title = 'Choisir une ville',
  currentCityName,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CityResult[]>(POPULAR_CITIES);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setResults(POPULAR_CITIES);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!query.trim()) {
      setResults(POPULAR_CITIES);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const timer = setTimeout(async () => {
      try {
        setResults(await searchCities(query));
      } catch (err) {
        console.error('Erreur recherche ville:', err);
      } finally {
        setIsLoading(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [query]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
 className="w-full max-w-md rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-hidden flex flex-col max-h-[85vh]"
        style={{ boxShadow: 'var(--shadow-modal)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[var(--border-default)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent-text)]">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
              <p className="text-[11px] text-[var(--text-muted)]">Recherche mondiale (Open-Meteo)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
 className="p-1.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-[var(--border-default)] space-y-3">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 absolute left-3 text-[var(--text-muted)] pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher une ville (Paris, Tokyo, Lyon...)"
 className="w-full h-9 pl-9 pr-9 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            {isLoading ? (
              <Loader2 className="w-4 h-4 absolute right-3 text-[var(--accent-text)] animate-spin" />
            ) : query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
 className="absolute right-2.5 p-0.5 rounded-[var(--radius-sm)] hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          {!query && (
            <div className="space-y-1.5">
              <span className="label-caps block">Villes populaires</span>
              <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                {POPULAR_CITIES.slice(0, 8).map((city) => {
                  const selected = currentCityName?.toLowerCase().includes(city.name.toLowerCase());
                  return (
                    <button
                      key={city.id}
                      type="button"
                      onClick={() => {
                        onSelectCity(city);
                        onClose();
                      }}
 className={`text-[11px] px-2.5 py-1 rounded-[var(--radius-sm)] border transition-colors flex items-center gap-1.5 cursor-pointer ${
                        selected
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-transparent font-semibold'
                          : 'bg-[var(--bg-elevated)] border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span>{city.flag || '🌐'}</span>
                      <span>{city.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1 min-h-[220px]">
          {results.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-center p-4">
              <MapPin className="w-6 h-6 text-[var(--text-muted)] mb-2" />
              <p className="text-xs font-semibold text-[var(--text-primary)]">Aucune ville trouvée pour « {query} »</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-1">Essayez en français ou en anglais.</p>
            </div>
          ) : (
            results.map((city) => {
              const isSelected = currentCityName?.toLowerCase().includes(city.name.toLowerCase()) ?? false;
              return (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => {
                    onSelectCity(city);
                    onClose();
                  }}
 className={`w-full text-left px-3 py-2 rounded-[var(--radius-md)] border flex items-center justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                      : 'hover:bg-[var(--bg-elevated)] border-transparent text-[var(--text-primary)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-lg shrink-0">{city.flag || '🌐'}</span>
                    <div className="truncate">
                      <div className="text-xs font-semibold truncate">
                        {city.name}
                        {city.admin1 && <span className="font-normal text-[var(--text-muted)] ml-1">({city.admin1})</span>}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate flex items-center gap-1.5">
                        <span>{city.country}</span>
                        <span>•</span>
                        <span className="font-mono">{city.timezone}</span>
                      </div>
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-[var(--accent-text)] shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default CitySearchModal;
