'use client';

import React, { useState, useEffect } from 'react';
import { Timer, Play, Pause, RotateCcw } from 'lucide-react';
import { FocusTimerWidgetSettings, WidgetSize } from '@/types/dashboard';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/core/firebase';
import { useAuth } from '@/context/AuthContext';
import { DashButton, DashIconButton, SegmentedControl } from '../controls';

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

interface FocusTimerWidgetProps {
  size?: WidgetSize;
  settings?: FocusTimerWidgetSettings;
  onOpenSettings?: () => void;
}

export const FocusTimerWidget: React.FC<FocusTimerWidgetProps> = ({
  size = 'small',
  settings,
}) => {
  const { user } = useAuth();
  const focusMinutes = settings?.focusDuration || 25;
  const breakMinutes = settings?.breakDuration || 5;
  const soundAlert = settings?.soundAlert ?? settings?.soundEnabled ?? true;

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

  // Resynchroniser quand la durée réglée change hors exécution
  useEffect(() => {
    if (!isRunning) {
      setTimeLeft(mode === 'focus' ? focusMinutes * 60 : breakMinutes * 60);
    }
  }, [focusMinutes, breakMinutes, mode, isRunning]);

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
        }
      },
      (err) => console.warn('Erreur sync Pomodoro Firestore :', err)
    );

    return () => unsubscribe();
  }, [user]);

  const strokeColor = mode === 'focus' ? 'var(--accent)' : 'var(--tone-teal)';
  const totalTime = mode === 'focus' ? focusMinutes * 60 : breakMinutes * 60;

  const playAlertSound = () => {
    if (!soundAlert || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
      // ignore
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
          if (typeof window !== 'undefined') {
            localStorage.setItem('syntropy_pomodoro_completed_today', String(next));
          }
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
  const progress = totalTime > 0 ? ((totalTime - timeLeft) / totalTime) * 100 : 0;

  if (size === 'small') {
    const r = 32;
    const c = 2 * Math.PI * r;
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <Timer className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>{mode === 'focus' ? 'Focus' : 'Pause'}</span>
          </span>
          <DashButton
            variant="ghost"
            size="xs"
            onClick={() => handleModeChange(mode === 'focus' ? 'break' : 'focus')}
          >
            {mode === 'focus' ? `${breakMinutes}m pause` : `${focusMinutes}m focus`}
          </DashButton>
        </div>

        <div className="relative flex items-center justify-center my-auto">
          <svg className={`w-[84px] h-[84px] -rotate-90 ${isRunning ? 'anim-timer-glow' : ''}`} viewBox="0 0 80 80">
            <circle cx="40" cy="40" r={r} stroke="var(--bg-subtle)" strokeWidth="5" fill="none" />
            <circle
              cx="40"
              cy="40"
              r={r}
              stroke={strokeColor}
              strokeWidth="5"
              strokeDasharray={c}
              strokeDashoffset={c - (progress / 100) * c}
              strokeLinecap="round"
              fill="none"
              className="anim-progress"
            />
          </svg>
          <span className="absolute font-mono text-base font-bold tabular-nums text-[var(--text-primary)]">
            {formattedTime}
          </span>
        </div>

        <div className="flex items-center justify-center gap-2">
          <DashIconButton bordered size="xs" onClick={handleReset} aria-label="Réinitialiser">
            <RotateCcw className="w-3 h-3" />
          </DashIconButton>
          <DashButton variant="primary" size="xs" onClick={() => setIsRunning((v) => !v)} className="px-3.5">
            {isRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
            <span>{isRunning ? 'Pause' : 'Démarrer'}</span>
          </DashButton>
        </div>
      </div>
    );
  }

  if (size === 'large' || size === 'full') {
    const r = 52;
    const c = 2 * Math.PI * r;
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
            <Timer className="w-4 h-4 text-[var(--accent-text)]" />
            <span>Minuteur Focus</span>
            <span className="font-mono text-[11px] font-medium text-[var(--text-muted)]">
              • {completedSessions} session{completedSessions > 1 ? 's' : ''}
            </span>
          </span>
          <SegmentedControl
            size="xs"
            options={[
              { value: 'focus', label: 'Focus' },
              { value: 'break', label: 'Pause' },
            ]}
            value={mode}
            onChange={handleModeChange}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-auto items-center">
          <div className="flex flex-col items-center justify-center py-3">
            <div className="relative w-32 h-32 flex items-center justify-center">
              <svg className={`w-full h-full -rotate-90 ${isRunning ? 'anim-timer-glow' : ''}`} viewBox="0 0 128 128">
                <circle cx="64" cy="64" r={r} stroke="var(--bg-subtle)" strokeWidth="7" fill="none" />
                <circle
                  cx="64"
                  cy="64"
                  r={r}
                  stroke={strokeColor}
                  strokeWidth="7"
                  strokeDasharray={c}
                  strokeDashoffset={c - (progress / 100) * c}
                  strokeLinecap="round"
                  fill="none"
                  className="anim-progress"
                />
              </svg>
              <span className="absolute font-mono text-3xl font-bold tabular-nums text-[var(--text-primary)]">
                {formattedTime}
              </span>
            </div>

            <div className="flex items-center gap-2 mt-4">
              <DashIconButton bordered onClick={handleReset} aria-label="Réinitialiser">
                <RotateCcw className="w-3.5 h-3.5" />
              </DashIconButton>
              <DashButton variant="primary" size="md" onClick={() => setIsRunning((v) => !v)} className="px-6">
                {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                <span>{isRunning ? 'Pause' : 'Démarrer'}</span>
              </DashButton>
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <span className="label-caps block">Durées rapides</span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Sprint', mins: 15 },
                  { label: 'Classique', mins: 25 },
                  { label: 'Profond', mins: 45 },
                  { label: 'Long', mins: 60 },
                ].map((item) => (
                  <button
                    key={item.mins}
                    type="button"
                    onClick={() => setCustomMinutes(item.mins)}
                    className="p-3 rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] hover:border-[var(--accent-border)] text-left cursor-pointer transition-colors"
                  >
                    <span className="text-xs font-semibold text-[var(--text-primary)] block">{item.label}</span>
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">{item.mins} min</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-[14px] bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Cycle {(completedSessions % 4) + 1} / 4
              </span>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4].map((dot) => (
                  <span
                    key={dot}
                    className={`w-2.5 h-2.5 rounded-full ${
                      completedSessions % 4 >= dot ? 'bg-[var(--accent)]' : 'bg-[var(--bg-surface)]/80'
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

  const r = 32;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex flex-col h-full justify-between p-4 select-none">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Timer className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          <span>Minuteur Focus</span>
        </span>
        <span className="font-mono text-[10px] text-[var(--text-muted)]">
          {completedSessions} fait{completedSessions > 1 ? 's' : ''}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4 my-auto">
        <div className="relative w-[88px] h-[88px] flex items-center justify-center shrink-0">
          <svg className={`w-full h-full -rotate-90 ${isRunning ? 'anim-timer-glow' : ''}`} viewBox="0 0 80 80">
            <circle cx="40" cy="40" r={r} stroke="var(--bg-subtle)" strokeWidth="5.5" fill="none" />
            <circle
              cx="40"
              cy="40"
              r={r}
              stroke={strokeColor}
              strokeWidth="5.5"
              strokeDasharray={c}
              strokeDashoffset={c - (progress / 100) * c}
              strokeLinecap="round"
              fill="none"
              className="anim-progress"
            />
          </svg>
          <span className="absolute font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
            {formattedTime}
          </span>
        </div>

        <div className="flex flex-col gap-2.5 flex-1 min-w-0">
          <SegmentedControl
            fullWidth
            size="sm"
            options={[
              { value: 'focus', label: 'Focus' },
              { value: 'break', label: 'Pause' },
            ]}
            value={mode}
            onChange={handleModeChange}
          />
          <div className="flex items-center gap-2">
            <DashButton variant="primary" size="sm" onClick={() => setIsRunning((v) => !v)} className="flex-1">
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{isRunning ? 'Pause' : 'Démarrer'}</span>
            </DashButton>
            <DashIconButton bordered onClick={handleReset} aria-label="Réinitialiser">
              <RotateCcw className="w-3.5 h-3.5" />
            </DashIconButton>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FocusTimerWidget;
