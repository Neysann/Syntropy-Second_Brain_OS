'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Music,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Volume2,
  VolumeX,
  ExternalLink,
  Plus,
  Trash2,
  Laptop,
  Headphones,
  Check,
  ListMusic,
} from 'lucide-react';
import { AudioPlayerWidgetSettings, WidgetSize } from '@/types/dashboard';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/core/firebase';
import { useAuth } from '@/context/AuthContext';

interface PCMediaInfo {
  title?: string;
  artist?: string;
  albumTitle?: string;
  appId?: string;
  status?: string;
  canPlay?: boolean;
  canPause?: boolean;
  canNext?: boolean;
  canPrevious?: boolean;
  active?: boolean;
}

interface SavedPlaylist {
  id: string;
  title: string;
  service: 'spotify' | 'youtube' | 'deezer';
  urlOrId: string;
}

const DEFAULT_PLAYLISTS: SavedPlaylist[] = [
  { id: 'p-1', title: 'Lofi Beats to Study', service: 'spotify', urlOrId: '37i9dQZF1DXcBWIGoYBM5M' },
  { id: 'p-2', title: 'Deep Focus & Ambient', service: 'spotify', urlOrId: '37i9dQZF1DWZeKCadgRdKQ' },
  { id: 'p-3', title: 'Lofi Girl Live Radio', service: 'youtube', urlOrId: 'jfKfPfyJRdk' },
  { id: 'p-4', title: 'Synthwave Chill Radio', service: 'youtube', urlOrId: '4xDzrJKXOOY' },
  { id: 'p-5', title: 'Flow Concentration', service: 'deezer', urlOrId: '1306931615' },
];

type ZenSoundId = NonNullable<AudioPlayerWidgetSettings['defaultZenSound']>;

const ZEN_SOUNDS: { id: ZenSoundId; name: string; desc: string; icon: string }[] = [
  { id: 'alpha', name: 'Ondes Alpha (432Hz)', desc: 'Concentration profonde et flow', icon: '🧠' },
  { id: 'rain', name: 'Pluie Douce', desc: 'Gouttes apaisantes sur vitre', icon: '🌧️' },
  { id: 'waves', name: 'Vagues de l’Océan', desc: 'Ressac régulier relaxant', icon: '🌊' },
  { id: 'cafe', name: 'Café & Ambiance', desc: 'Murmures feutrés de brasserie', icon: '☕' },
  { id: 'fire', name: 'Feu de Cheminée', desc: 'Crépitement chaleureux', icon: '🔥' },
  { id: 'birds', name: 'Forêt & Oiseaux', desc: 'Sérénade naturelle', icon: '🌲' },
];

interface AudioPlayerWidgetProps {
  size?: WidgetSize;
  settings?: AudioPlayerWidgetSettings;
  onOpenSettings?: () => void;
}

export const AudioPlayerWidget: React.FC<AudioPlayerWidgetProps> = ({
  size = 'small',
  settings,
}) => {
  const initialMode: 'pc' | 'stream' | 'zen' =
    settings?.defaultService === 'zen'
      ? 'zen'
      : settings?.defaultService
      ? 'stream'
      : 'pc';
  const [activeMode, setActiveMode] = useState<'pc' | 'stream' | 'zen'>(initialMode);
  const [pcMedia, setPcMedia] = useState<PCMediaInfo | null>(null);
  const [isDesktopAvailable, setIsDesktopAvailable] = useState(false);

  const [playlists, setPlaylists] = useState<SavedPlaylist[]>(DEFAULT_PLAYLISTS);
  const [activePlaylist, setActivePlaylist] = useState<SavedPlaylist>(DEFAULT_PLAYLISTS[0]);
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');
  const [newPlaylistUrl, setNewPlaylistUrl] = useState('');
  const [isAddingPlaylist, setIsAddingPlaylist] = useState(false);

  const [isZenPlaying, setIsZenPlaying] = useState(false);
  const [activeZenSound, setActiveZenSound] = useState(settings?.defaultZenSound || 'alpha');
  const [volume, setVolume] = useState(0.7);
  const [isMuted, setIsMuted] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const osc1Ref = useRef<OscillatorNode | null>(null);
  const osc2Ref = useRef<OscillatorNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  // Respecter les réglages defaultService / defaultZenSound quand l'utilisateur les change
  useEffect(() => {
    if (!settings?.defaultService) return;
    if (settings.defaultService === 'zen') {
      setActiveMode('zen');
    } else {
      setActiveMode('stream');
      const match = playlists.find((p) => p.service === settings.defaultService);
      if (match) setActivePlaylist(match);
    }
  }, [settings?.defaultService, playlists]);

  useEffect(() => {
    if (settings?.defaultZenSound) {
      setActiveZenSound(settings.defaultZenSound);
    }
  }, [settings?.defaultZenSound]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const electronAPI = (window as unknown as { electronAPI?: any })?.electronAPI;
    const isDesktop = Boolean(electronAPI?.isDesktop && electronAPI?.getNowPlaying);
    setIsDesktopAvailable(isDesktop);

    if (!isDesktop) {
      setActiveMode((prev) => (prev === 'pc' ? 'zen' : prev));
      return;
    }

    let isSubscribed = true;
    const checkNowPlaying = async () => {
      try {
        const info = await electronAPI.getNowPlaying();
        if (isSubscribed) {
          if (info && info.active) setPcMedia(info);
          else setPcMedia((prev) => (prev?.active ? { ...prev, active: false } : prev));
        }
      } catch {
        // ignore
      }
    };

    checkNowPlaying();
    const interval = setInterval(checkNowPlaying, 2500);
    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  }, []);

  const { user } = useAuth();
  const lastPlaylistsSigRef = useRef<string>('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('syntropy_user_playlists');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          lastPlaylistsSigRef.current = JSON.stringify(parsed);
          setPlaylists(parsed);
          setActivePlaylist(parsed[0]);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!user || !isFirebaseConfigured || !db) return;
    const ref = doc(db, 'users', user.uid, 'settings', 'audio_playlists');

    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { playlists?: unknown };
          if (Array.isArray(data.playlists)) {
            const clean = JSON.parse(JSON.stringify(data.playlists)) as SavedPlaylist[];
            const sig = JSON.stringify(clean);
            if (sig === lastPlaylistsSigRef.current) return;
            lastPlaylistsSigRef.current = sig;
            setPlaylists(clean);
            setActivePlaylist((prev) => clean.find((p) => p.id === prev?.id) || clean[0] || prev);
            try {
              localStorage.setItem('syntropy_user_playlists', sig);
            } catch {
              // ignore
            }
          }
        } else {
          try {
            const saved = localStorage.getItem('syntropy_user_playlists');
            if (saved) {
              const parsed = JSON.parse(saved);
              if (Array.isArray(parsed) && parsed.length > 0) {
                const clean = JSON.parse(JSON.stringify(parsed));
                lastPlaylistsSigRef.current = JSON.stringify(clean);
                setDoc(ref, { playlists: clean, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
              }
            }
          } catch {
            // ignore
          }
        }
      },
      (err) => console.warn('Erreur sync playlists audio :', err)
    );

    return () => unsubscribe();
  }, [user]);

  const persistPlaylists = (updated: SavedPlaylist[]) => {
    const clean = JSON.parse(JSON.stringify(updated)) as SavedPlaylist[];
    const sig = JSON.stringify(clean);
    lastPlaylistsSigRef.current = sig;
    try {
      localStorage.setItem('syntropy_user_playlists', sig);
    } catch {
      // ignore
    }
    if (user && isFirebaseConfigured && db) {
      const ref = doc(db, 'users', user.uid, 'settings', 'audio_playlists');
      setDoc(ref, { playlists: clean, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
    }
  };

  const handleControlPcMedia = async (action: 'play' | 'pause' | 'toggle' | 'next' | 'previous') => {
    const electronAPI = (window as unknown as { electronAPI?: any })?.electronAPI;
    if (!electronAPI?.controlMedia) return;
    try {
      await electronAPI.controlMedia(action);
      setTimeout(async () => {
        const updated = await electronAPI.getNowPlaying();
        if (updated) setPcMedia(updated);
      }, 300);
    } catch {
      // ignore
    }
  };

  const stopZenAudio = () => {
    try {
      if (osc1Ref.current) {
        osc1Ref.current.stop();
        osc1Ref.current.disconnect();
        osc1Ref.current = null;
      }
      if (osc2Ref.current) {
        osc2Ref.current.stop();
        osc2Ref.current.disconnect();
        osc2Ref.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    } catch {
      // ignore
    }
    setIsZenPlaying(false);
  };

  const startZenAudio = (soundId: string) => {
    stopZenAudio();
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(isMuted ? 0 : volume * 0.15, ctx.currentTime);
      masterGain.connect(ctx.destination);
      gainNodeRef.current = masterGain;

      if (soundId === 'alpha') {
        const oscLeft = ctx.createOscillator();
        const oscRight = ctx.createOscillator();
        oscLeft.type = 'sine';
        oscRight.type = 'sine';
        oscLeft.frequency.setValueAtTime(432, ctx.currentTime);
        oscRight.frequency.setValueAtTime(442, ctx.currentTime);
        oscLeft.connect(masterGain);
        oscRight.connect(masterGain);
        oscLeft.start();
        oscRight.start();
        osc1Ref.current = oscLeft;
        osc2Ref.current = oscRight;
      } else {
        const bufferSize = ctx.sampleRate * 2;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          output[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = output[i];
          output[i] *= 3.5;
        }
        const whiteNoise = ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = soundId === 'fire' ? 'bandpass' : 'lowpass';
        filter.frequency.setValueAtTime(soundId === 'rain' ? 800 : soundId === 'waves' ? 400 : 1200, ctx.currentTime);

        whiteNoise.connect(filter);
        filter.connect(masterGain);
        whiteNoise.start();
      }
      setIsZenPlaying(true);
    } catch {
      // ignore
    }
  };

  const toggleZen = () => {
    if (isZenPlaying) stopZenAudio();
    else startZenAudio(activeZenSound);
  };

  useEffect(() => () => stopZenAudio(), []);

  const embedUrl = useMemo(() => {
    const { service, urlOrId } = activePlaylist;
    if (service === 'spotify') {
      const match = urlOrId.match(/(playlist|album|track|artist)\/([a-zA-Z0-9]+)/);
      if (match) return `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator&theme=0`;
      return `https://open.spotify.com/embed/playlist/${urlOrId}?utm_source=generator&theme=0`;
    }
    if (service === 'youtube') {
      let clean = urlOrId;
      if (clean.includes('v=')) clean = clean.split('v=')[1]?.split('&')[0] || clean;
      else if (clean.includes('youtu.be/')) clean = clean.split('youtu.be/')[1]?.split('?')[0] || clean;
      return `https://www.youtube.com/embed/${clean}?autoplay=0&enablejsapi=1`;
    }
    if (service === 'deezer') {
      const match = urlOrId.match(/(playlist|album|track)\/([0-9]+)/);
      if (match)
        return `https://widget.deezer.com/widget/dark/${match[1]}/${match[2]}?app_id=457142&autoplay=false&radius=true&tracklist=true`;
      return `https://widget.deezer.com/widget/dark/playlist/${urlOrId}?app_id=457142&autoplay=false&radius=true&tracklist=true`;
    }
    return '';
  }, [activePlaylist]);

  const handleAddPlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistTitle.trim() || !newPlaylistUrl.trim()) return;
    let service: 'spotify' | 'youtube' | 'deezer' = 'spotify';
    if (newPlaylistUrl.includes('youtube.com') || newPlaylistUrl.includes('youtu.be')) service = 'youtube';
    else if (newPlaylistUrl.includes('deezer.com')) service = 'deezer';

    const newP: SavedPlaylist = {
      id: `p-${Date.now()}`,
      title: newPlaylistTitle.trim(),
      service,
      urlOrId: newPlaylistUrl.trim(),
    };
    const updated = [newP, ...playlists];
    setPlaylists(updated);
    setActivePlaylist(newP);
    setNewPlaylistTitle('');
    setNewPlaylistUrl('');
    setIsAddingPlaylist(false);
    persistPlaylists(updated);
  };

  const handleDeletePlaylist = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = playlists.filter((p) => p.id !== id);
    setPlaylists(updated);
    if (activePlaylist.id === id && updated.length > 0) setActivePlaylist(updated[0]);
    persistPlaylists(updated);
  };

  const pcAppName = useMemo(() => {
    if (!pcMedia?.appId) return 'Lecteur PC';
    const app = pcMedia.appId.toLowerCase();
    if (app.includes('spotify')) return 'Spotify';
    if (app.includes('music.youtube')) return 'YouTube Music';
    if (app.includes('chrome')) return 'Chrome';
    if (app.includes('edge')) return 'Edge';
    if (app.includes('vlc')) return 'VLC';
    if (app.includes('deezer')) return 'Deezer';
    if (app.includes('apple')) return 'Apple Music';
    return pcMedia.appId.split('!')[0] || 'Média PC';
  }, [pcMedia?.appId]);

  const isPcPlaying = pcMedia?.status === 'Playing';
  const currentZenObj = ZEN_SOUNDS.find((s) => s.id === activeZenSound) || ZEN_SOUNDS[0];
  const openPlaylistHref = activePlaylist.urlOrId.startsWith('http')
    ? activePlaylist.urlOrId
    : `https://open.spotify.com/playlist/${activePlaylist.urlOrId}`;

  // Pochette atmosphérique chaleureuse (Corail + Or façon EmberDeck Media)
  const CoverArt = ({ compact = false }: { compact?: boolean }) => (
    <div
      className={`${compact ? 'w-12 h-12 rounded-[14px]' : 'w-20 h-20 sm:w-24 sm:h-24 rounded-[18px]'} relative overflow-hidden flex-shrink-0 border border-[var(--tone-coral-border)] flex items-center justify-center`}
      style={{
        background:
          'radial-gradient(circle at 50% 60%, var(--tone-amber) 0%, var(--tone-coral) 52%, var(--bg-canvas) 100%)',
      }}
    >
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 right-0 w-full h-1/2 opacity-45 text-[var(--bg-canvas)] fill-current"
      >
        <path d="M0,40 L0,20 C25,8 48,30 74,16 C86,10 94,18 100,14 L100,40 Z" />
      </svg>
      <span className="relative text-lg">
        {pcMedia?.active ? <Music className="w-5 h-5 text-white" /> : activeMode === 'zen' ? currentZenObj.icon : <Music className="w-5 h-5 text-white" />}
      </span>
    </div>
  );

  // 1. SMALL (1×1) : Carte média compacte EmberDeck
  if (size === 'small') {
    const title = pcMedia?.active ? pcMedia.title || 'En lecture' : activeMode === 'zen' ? currentZenObj.name : activePlaylist.title;
    const subtitle = pcMedia?.active ? pcMedia.artist || pcAppName : activeMode === 'zen' ? 'Ambiance Zen' : activePlaylist.service.toUpperCase();
    const playing = pcMedia?.active ? isPcPlaying : isZenPlaying;

    return (
      <div className="relative flex flex-col h-full justify-between p-4 select-none overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)] truncate">
            <Music className="w-3.5 h-3.5 text-[var(--tone-coral-text)] flex-shrink-0" />
            <span className="truncate">{pcMedia?.active ? pcAppName : 'Média'}</span>
          </span>
        </div>

        <div className="flex items-center gap-3 my-auto min-w-0">
          <CoverArt compact />
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-bold text-[var(--text-primary)] truncate leading-snug">{title}</h4>
            <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          {pcMedia?.active ? (
            <>
              <button
                type="button"
                onClick={() => handleControlPcMedia('previous')}
                className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                aria-label="Précédent"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleControlPcMedia(isPcPlaying ? 'pause' : 'play')}
                className="w-9 h-9 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                aria-label={isPcPlaying ? 'Pause' : 'Lecture'}
              >
                {isPcPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={() => handleControlPcMedia('next')}
                className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                aria-label="Suivant"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <div className="flex items-end gap-0.5 h-4">
                {[35, 80, 50, 95, 60].map((h, i) => (
                  <span
                    key={i}
                    className={`w-1 h-full rounded-full bg-[var(--tone-coral)] ${
                      playing ? 'anim-eq-bar' : 'opacity-35 scale-y-[0.28] origin-bottom transition-transform duration-200'
                    }`}
                    style={
                      playing
                        ? {
                            animationDelay: `${i * 110}ms`,
                            animationDuration: `${680 + (i % 3) * 180}ms`,
                          }
                        : { transform: `scaleY(${Math.max(0.22, h / 320)})` }
                    }
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (activeMode === 'zen') toggleZen();
                  else window.open(openPlaylistHref, '_blank', 'noopener,noreferrer');
                }}
                className="w-9 h-9 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                aria-label={playing ? 'Arrêter' : 'Lire'}
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  // 2. MEDIUM (2×1) : Carte Média EmberDeck complète
  if (size === 'medium') {
    const showPcActive = activeMode === 'pc' && pcMedia?.active;
    return (
      <div className="relative flex flex-col h-full justify-between p-4 select-none overflow-hidden gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <Music className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>Média</span>
          </span>

          <div className="flex items-center gap-1 p-0.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)]">
            {isDesktopAvailable && (
              <button
                type="button"
                onClick={() => setActiveMode('pc')}
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                  activeMode === 'pc'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Laptop className="w-2.5 h-2.5" />
                <span>PC</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveMode('stream')}
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                activeMode === 'stream'
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ListMusic className="w-2.5 h-2.5" />
              <span>Playlists</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('zen')}
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                activeMode === 'zen'
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Headphones className="w-2.5 h-2.5" />
              <span>Zen</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4 my-auto min-w-0">
          <CoverArt />
          <div className="min-w-0 flex-1 flex flex-col justify-between gap-2.5">
            <div className="min-w-0">
              <h4 className="text-base sm:text-lg font-bold text-[var(--text-primary)] truncate leading-tight">
                {showPcActive
                  ? pcMedia?.title || 'Piste en cours'
                  : activeMode === 'stream'
                  ? activePlaylist.title
                  : currentZenObj.name}
              </h4>
              <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                {showPcActive
                  ? `${pcMedia?.artist || 'Artiste'} • ${pcAppName}`
                  : activeMode === 'stream'
                  ? `${activePlaylist.service.toUpperCase()} • ${playlists.length} playlist(s)`
                  : activeMode === 'pc'
                  ? 'Aucune lecture détectée sur le PC'
                  : currentZenObj.desc}
              </p>
            </div>

            {activeMode === 'pc' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleControlPcMedia('previous')}
                  disabled={!pcMedia?.active}
                  className="p-2 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35 cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleControlPcMedia(isPcPlaying ? 'pause' : 'play')}
                  disabled={!pcMedia?.active}
                  className="w-10 h-10 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-40 text-[var(--accent-fg)] flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                >
                  {isPcPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => handleControlPcMedia('next')}
                  disabled={!pcMedia?.active}
                  className="p-2 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>
            )}

            {activeMode === 'stream' && (
              <div className="flex items-center gap-2">
                <select
                  value={activePlaylist.id}
                  onChange={(e) => {
                    const target = playlists.find((p) => p.id === e.target.value);
                    if (target) setActivePlaylist(target);
                  }}
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-full text-xs bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-default)]"
                >
                  {playlists.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <a
                  href={openPlaylistHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-semibold flex items-center gap-1 flex-shrink-0"
                >
                  <span>Ouvrir</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

            {activeMode === 'zen' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleZen}
                  className="w-10 h-10 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] flex items-center justify-center flex-shrink-0 cursor-pointer transition-transform active:scale-95"
                >
                  {isZenPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
                <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
                  {ZEN_SOUNDS.slice(0, 4).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setActiveZenSound(s.id);
                        if (isZenPlaying) startZenAudio(s.id);
                      }}
                      className={`h-8 px-2.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        activeZenSound === s.id
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-default)]'
                      }`}
                    >
                      {s.icon} {s.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. LARGE & FULL : Studio Audio Complet
  return (
    <div className="flex flex-col h-full p-4 select-none gap-3 overflow-hidden">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2 min-w-0">
          <Music className="w-4 h-4 text-[var(--accent-text)] flex-shrink-0" />
          <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">
            Studio Audio{pcMedia?.active ? ` • ${pcAppName}` : ''}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setIsAddingPlaylist((v) => !v)}
          className="h-7 px-3 rounded-full text-[11px] font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] flex items-center gap-1 cursor-pointer flex-shrink-0"
        >
          <Plus className="w-3 h-3" />
          <span>Ajouter playlist</span>
        </button>
      </div>

      {isAddingPlaylist && (
        <form
          onSubmit={handleAddPlaylist}
          className="p-3 rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--accent-border)] space-y-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={newPlaylistTitle}
              onChange={(e) => setNewPlaylistTitle(e.target.value)}
              placeholder="Nom (ex: Synthwave Focus)"
              className="h-8 px-3 rounded-[10px] text-xs bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-primary)] focus:outline-none"
              required
            />
            <input
              type="text"
              value={newPlaylistUrl}
              onChange={(e) => setNewPlaylistUrl(e.target.value)}
              placeholder="Lien Spotify, YouTube ou Deezer"
              className="h-8 px-3 rounded-[10px] text-xs bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-primary)] focus:outline-none"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAddingPlaylist(false)}
              className="px-3 py-1 rounded-full text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--accent)] text-[var(--accent-fg)] cursor-pointer"
            >
              Enregistrer
            </button>
          </div>
        </form>
      )}

      {pcMedia?.active && (
        <div className="p-3 rounded-[18px] bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <CoverArt compact />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                {pcMedia.title || 'Piste en cours'}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                {pcMedia.artist || 'Artiste'} • {pcAppName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={() => handleControlPcMedia('previous')}
              className="p-1.5 rounded-full hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] cursor-pointer"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleControlPcMedia(isPcPlaying ? 'pause' : 'play')}
              className="w-9 h-9 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center cursor-pointer"
            >
              {isPcPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => handleControlPcMedia('next')}
              className="p-1.5 rounded-full hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 min-h-0">
        {/* Playlists */}
        <div className="p-3 rounded-[18px] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex flex-col gap-2 min-h-0">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
            <span className="flex items-center gap-1.5">
              <ListMusic className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              Playlists
            </span>
            <span className="text-[10px] font-mono text-[var(--text-muted)]">{playlists.length}</span>
          </div>

          <div className="space-y-1.5 overflow-y-auto flex-1 pr-0.5">
            {playlists.map((p) => {
              const isSelected = activePlaylist.id === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => setActivePlaylist(p)}
                  className={`p-2 rounded-[12px] border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    isSelected
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                      {p.service}
                    </span>
                    <span className="text-xs truncate">{p.title}</span>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <a
                      href={p.urlOrId.startsWith('http') ? p.urlOrId : `https://open.spotify.com/playlist/${p.urlOrId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    {playlists.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => handleDeletePlaylist(p.id, e)}
                        className="p-1 text-[var(--text-muted)] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {embedUrl && (
            <iframe
              src={embedUrl}
              width="100%"
              height="80"
              frameBorder="0"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              className="rounded-[12px] flex-shrink-0"
            />
          )}
        </div>

        {/* Ambiances Zen */}
        <div className="p-3 rounded-[18px] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex flex-col gap-2 min-h-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
              <Headphones className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              Ambiance Zen
            </span>
            <button
              type="button"
              onClick={toggleZen}
              className="h-7 px-3 rounded-full text-[11px] font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] flex items-center gap-1 cursor-pointer"
            >
              {isZenPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{isZenPlaying ? 'Stop' : 'Lancer'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 overflow-y-auto flex-1 pr-0.5">
            {ZEN_SOUNDS.map((s) => {
              const isSelected = activeZenSound === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setActiveZenSound(s.id);
                    if (isZenPlaying) startZenAudio(s.id);
                  }}
                  className={`p-2.5 rounded-[12px] border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>{s.icon}</span>
                    {isSelected && <Check className="w-3 h-3 text-[var(--accent-text)]" />}
                  </div>
                  <div className="mt-1">
                    <span className="text-[11px] font-semibold block leading-tight">{s.name}</span>
                    <span className="text-[9px] text-[var(--text-muted)] block leading-tight mt-0.5">{s.desc}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pt-1.5 border-t border-[var(--border-default)]">
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Couper ou rétablir le son"
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={isMuted ? 0 : volume}
              onChange={(e) => {
                const val = Number(e.target.value);
                setVolume(val);
                setIsMuted(false);
                if (gainNodeRef.current && audioCtxRef.current) {
                  gainNodeRef.current.gain.setValueAtTime(val * 0.15, audioCtxRef.current.currentTime);
                }
              }}
              className="w-full h-1.5 bg-[var(--bg-subtle)] rounded-full appearance-none cursor-pointer accent-[var(--accent)]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default AudioPlayerWidget;
