'use client';

import React, { useState, useEffect } from 'react';
import { Timer, Play, Pause, RotateCcw, Settings, Flame, Coffee, Zap } from 'lucide-react';
import { FocusTimerWidgetSettings, WidgetSize } from '@/types/dashboard';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/core/firebase';
import { useAuth } from '@/context/AuthContext';

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface FocusTimerWidgetProps {
  size?: WidgetSize;
  settings?: FocusTimerWidgetSettings;
  onOpenSettings?: () => void;
}

export const FocusTimerWidget: React.FC<FocusTimerWidgetProps> = ({
  size = 'small',
  settings,
  onOpenSettings,
}) => {
  const { user } = useAuth();
  const focusMinutes = settings?.focusDuration || 25;
  const breakMinutes = settings?.breakDuration || 5;
  const soundAlert = settings?.soundAlert ?? true;

  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [timeLeft, setTimeLeft] = useState<number>(focusMinutes * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [completedSessions, setCompletedSessions] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('syntropy_pomodoro_completed_today');
      return saved ? parseInt(saved, 10) || 0 : 0;
    }
    return 0;
  });

  // Synchronisation temps réel Firestore du compteur Pomodoro quotidien
  useEffect(() => {
    if (!user || !isFirebaseConfigured || !db) return;
    const today = getTodayKey();
    const ref = doc(db, 'users', user.uid, 'settings', 'pomodoro');

    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { date?: string; count?: number };
          const cloudCount = data.date === today && typeof data.count === 'number' ? data.count : 0;
          setCompletedSessions(cloudCount);
          try {
            localStorage.setItem('syntropy_pomodoro_completed_today', String(cloudCount));
          } catch {
            // ignore
          }
        } else {
          try {
            const saved = parseInt(localStorage.getItem('syntropy_pomodoro_completed_today') || '0', 10) || 0;
            if (saved > 0) {
              setDoc(ref, { date: today, count: saved, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
            }
          } catch {
            // ignore
          }
        }
      },
      (err) => console.warn('Erreur sync Pomodoro Firestore :', err)
    );

    return () => unsubscribe();
  }, [user]);

  const totalTime = mode === 'focus' ? focusMinutes * 60 : breakMinutes * 60;

  const playAlertSound = () => {
    if (!soundAlert || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.4);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch {
      // ignore audio errors
    }
  };

  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (isRunning && timeLeft > 0) {
      timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    } else if (timeLeft === 0 && isRunning) {
      setIsRunning(false);
      playAlertSound();
      if (mode === 'focus') {
        setCompletedSessions((prev) => {
          const next = prev + 1;
          if (typeof window !== 'undefined') localStorage.setItem('syntropy_pomodoro_completed_today', String(next));
          if (user && isFirebaseConfigured && db) {
            const ref = doc(db, 'users', user.uid, 'settings', 'pomodoro');
            setDoc(
              ref,
              { date: getTodayKey(), count: next, updatedAt: new Date().toISOString() },
              { merge: true }
            ).catch(() => {});
          }
          return next;
        });
        setMode('break');
        setTimeLeft(breakMinutes * 60);
      } else {
        setMode('focus');
        setTimeLeft(focusMinutes * 60);
      }
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isRunning, timeLeft, mode, focusMinutes, breakMinutes, soundAlert, user]);

  const handleModeChange = (newMode: 'focus' | 'break') => {
    setMode(newMode);
    setIsRunning(false);
    setTimeLeft(newMode === 'focus' ? focusMinutes * 60 : breakMinutes * 60);
  };

  const handleReset = () => {
    setIsRunning(false);
    setTimeLeft(mode === 'focus' ? focusMinutes * 60 : breakMinutes * 60);
  };

  const setCustomMinutes = (mins: number) => {
    setIsRunning(false);
    setMode('focus');
    setTimeLeft(mins * 60);
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const progress = ((totalTime - timeLeft) / totalTime) * 100;
  const strokeColor = mode === 'focus' ? 'var(--accent)' : '#16A34A';

  if (size === 'small') {
    const r = 30;
    const c = 2 * Math.PI * r;
    return (
      <div className="flex flex-col h-full justify-between p-3.5 select-none">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-1.5">
          <span className="label-caps flex items-center gap-1.5 text-[var(--text-primary)]">
            <Timer className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            {mode === 'focus' ? 'Focus' : 'Pause'}
          </span>
          <button
            type="button"
            onClick={() => handleModeChange(mode === 'focus' ? 'break' : 'focus')}
 className="font-mono text-[10px] px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {mode === 'focus' ? 'Pause' : 'Focus'}
          </button>
        </div>

        <div className="relative flex items-center justify-center my-auto">
          <svg className="w-20 h-20 -rotate-90">
            <circle cx="40" cy="40" r={r} stroke="var(--bg-subtle)" strokeWidth="4" fill="transparent" />
            <circle
              cx="40"
              cy="40"
              r={r}
              stroke={strokeColor}
              strokeWidth="4"
              strokeDasharray={c}
              strokeDashoffset={c - (progress / 100) * c}
              strokeLinecap="round"
              fill="transparent"
 className="transition-all duration-500"
            />
          </svg>
          <span className="absolute font-mono text-base font-bold text-[var(--text-primary)]">{formattedTime}</span>
        </div>

        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            aria-label="Réinitialiser"
 className="h-7 w-7 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setIsRunning(!isRunning)}
 className={`h-7 px-3 rounded-[var(--radius-sm)] text-xs font-semibold flex items-center gap-1 cursor-pointer ${
              isRunning
                ? 'bg-[#D97706] text-white'
                : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)]'
            }`}
          >
            {isRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
            <span>{isRunning ? 'Pause' : 'Start'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (size === 'large' || size === 'full') {
    const r = 52;
    const c = 2 * Math.PI * r;
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-3">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] flex items-center justify-center">
              <Timer className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Station Pomodoro</h3>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                {completedSessions} session{completedSessions > 1 ? 's' : ''} aujourd&apos;hui
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleModeChange(mode === 'focus' ? 'break' : 'focus')}
 className="h-7 px-2.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-elevated)] font-mono text-[10px] uppercase font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              {mode === 'focus' ? 'Mode : Focus' : 'Mode : Pause'}
            </button>
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Paramètres minuteur"
 className="h-7 w-7 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-auto items-center">
          <div className="flex flex-col items-center justify-center p-4 rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-default)]">
            <div className="relative w-32 h-32 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90">
                <circle cx="64" cy="64" r={r} stroke="var(--bg-subtle)" strokeWidth="7" fill="transparent" />
                <circle
                  cx="64"
                  cy="64"
                  r={r}
                  stroke={strokeColor}
                  strokeWidth="7"
                  strokeDasharray={c}
                  strokeDashoffset={c - (progress / 100) * c}
                  strokeLinecap="round"
                  fill="transparent"
 className="transition-all duration-500"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="font-mono text-3xl font-bold text-[var(--text-primary)]">{formattedTime}</span>
                <span className="label-caps text-[9px] mt-0.5">{mode === 'focus' ? 'Focus' : 'Pause'}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 mt-3">
              <button
                type="button"
                onClick={handleReset}
 className="h-9 w-9 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                title="Réinitialiser"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsRunning(!isRunning)}
 className={`h-9 px-5 rounded-[var(--radius-md)] text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                  isRunning
                    ? 'bg-[#D97706] text-white'
                    : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)]'
                }`}
              >
                {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                <span>{isRunning ? 'Pause' : 'Démarrer'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3">
            <div>
              <span className="label-caps block mb-2">Durées rapides</span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Sprint', mins: 15, icon: Zap },
                  { label: 'Classique', mins: 25, icon: Timer },
                  { label: 'Deep Work', mins: 45, icon: Flame },
                  { label: 'Long', mins: 60, icon: Coffee },
                ].map((item) => (
                  <button
                    key={item.mins}
                    type="button"
                    onClick={() => setCustomMinutes(item.mins)}
 className="p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-default)] hover:border-[var(--accent-border)] text-left flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">{item.label}</div>
                      <div className="font-mono text-[10px] text-[var(--text-muted)]">{item.mins} min</div>
                    </div>
                    <item.icon className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-[var(--radius-md)] bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Cycle {(completedSessions % 4) + 1} / 4
                </div>
                <div className="text-[10px] text-[var(--text-secondary)]">Pause longue après 4 sessions</div>
              </div>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4].map((dot) => (
                  <span
                    key={dot}
 className={`w-2.5 h-2.5 rounded-full ${
                      completedSessions % 4 >= dot ? 'bg-[var(--accent)]' : 'bg-[var(--bg-subtle)]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Format medium (2x1)
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex flex-col h-full justify-between p-3.5 select-none">
      <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-1.5">
        <span className="label-caps flex items-center gap-1.5 text-[var(--text-primary)]">
          <Timer className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          Minuteur Focus
        </span>
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[10px] text-[var(--text-muted)]">
            {mode === 'focus' ? `${focusMinutes}M` : `${breakMinutes}M`}
          </span>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Options minuteur"
 className="p-1 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <Settings className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 my-auto px-1">
        <div className="relative w-20 h-20 flex items-center justify-center flex-shrink-0">
          <svg className="w-full h-full -rotate-90">
            <circle cx="40" cy="40" r={r} stroke="var(--bg-subtle)" strokeWidth="5" fill="transparent" />
            <circle
              cx="40"
              cy="40"
              r={r}
              stroke={strokeColor}
              strokeWidth="5"
              strokeDasharray={c}
              strokeDashoffset={c - (progress / 100) * c}
              strokeLinecap="round"
              fill="transparent"
 className="transition-all duration-500"
            />
          </svg>
          <span className="absolute font-mono text-sm font-bold text-[var(--text-primary)]">{formattedTime}</span>
        </div>

        <div className="flex flex-col gap-2 flex-1 min-w-0">
          <div className="grid grid-cols-2 p-0.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)]">
            <button
              type="button"
              onClick={() => handleModeChange('focus')}
 className={`h-6 rounded-[3px] font-mono text-[10px] font-semibold uppercase cursor-pointer ${
                mode === 'focus' ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              Focus
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('break')}
 className={`h-6 rounded-[3px] font-mono text-[10px] font-semibold uppercase cursor-pointer ${
                mode === 'break' ? 'bg-[#16A34A] text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              Pause
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsRunning(!isRunning)}
 className={`flex-1 h-8 rounded-[var(--radius-md)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                isRunning
                  ? 'bg-[#D97706] text-white'
                  : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)]'
              }`}
            >
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{isRunning ? 'Pause' : 'Démarrer'}</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Réinitialiser"
 className="h-8 w-8 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FocusTimerWidget;
