'use client';

import React, { useState } from 'react';
import { Calculator, Delete, History, RotateCcw } from 'lucide-react';
import { WidgetSize } from '@/types/dashboard';
import { DashButton } from '../controls';

interface InteractiveCalcWidgetProps {
  size?: WidgetSize;
}

export const InteractiveCalcWidget: React.FC<InteractiveCalcWidgetProps> = ({ size = 'small' }) => {
  const [calcInput, setCalcInput] = useState('0');
  const [history, setHistory] = useState<string[]>([]);

  const handleBtn = (val: string) => {
    if (val === 'C') {
      setCalcInput('0');
      return;
    }
    if (val === 'DEL') {
      setCalcInput((prev) => (prev.length <= 1 || prev === 'Erreur' ? '0' : prev.slice(0, -1)));
      return;
    }
    if (val === 'sqrt') {
      const num = parseFloat(calcInput);
      if (Number.isNaN(num) || num < 0) setCalcInput('Erreur');
      else setCalcInput(String(Math.round(Math.sqrt(num) * 10000) / 10000));
      return;
    }
    if (val === 'sq') {
      const num = parseFloat(calcInput);
      if (Number.isNaN(num)) setCalcInput('Erreur');
      else setCalcInput(String(Math.round(num * num * 10000) / 10000));
      return;
    }
    if (val === '=') {
      try {
        const clean = calcInput.replace(/[^0-9+\-*/.]/g, '');
        if (!clean) return;
        const res = Function(`'use strict'; return (${clean})`)();
        const resStr = Number.isFinite(res) ? String(Math.round(res * 10000) / 10000) : 'Erreur';
        if (resStr !== 'Erreur') {
          setHistory((prev) => [`${calcInput} = ${resStr}`, ...prev.slice(0, 7)]);
        }
        setCalcInput(resStr);
      } catch {
        setCalcInput('Erreur');
      }
      return;
    }
    setCalcInput((prev) => (prev === '0' || prev === 'Erreur' ? val : prev + val));
  };

  const KeyBtn = ({ b, label }: { b: string; label?: React.ReactNode }) => {
    const isEqual = b === '=';
    const isClear = b === 'C';
    const isOp = ['/', '*', '-', '+', 'sqrt', 'sq', 'DEL'].includes(b);
    return (
      <button
        type="button"
        onClick={() => handleBtn(b)}
        className={`h-full min-h-[26px] rounded-[10px] font-mono text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer active:scale-[0.95] ${
          isEqual
            ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)]'
            : isClear
            ? 'bg-[var(--color-status-danger)]/12 hover:bg-[var(--color-status-danger)]/22 text-[var(--color-status-danger)]'
            : isOp
            ? 'bg-[var(--bg-subtle)] hover:bg-[var(--border-strong)] text-[var(--text-primary)]'
            : 'bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-default)]'
        }`}
      >
        {label ?? (b === '*' ? '×' : b === '/' ? '÷' : b)}
      </button>
    );
  };

  if (size === 'small') {
    return (
      <div className="flex flex-col h-full justify-between p-3.5 select-none gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <Calculator className="w-3.5 h-3.5 text-[var(--tone-teal-text)]" />
            <span>Calcul</span>
          </span>
          <button
            type="button"
            onClick={() => handleBtn('DEL')}
            aria-label="Effacer le dernier caractère"
            className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
          >
            <Delete className="w-3 h-3" />
          </button>
        </div>

        <div className="px-2.5 py-1.5 rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-default)] text-right font-mono text-base font-bold tabular-nums text-[var(--text-primary)] truncate">
          {calcInput}
        </div>

        <div className="grid grid-cols-4 gap-1 flex-1 min-h-0">
          {['7', '8', '9', '/'].map((b) => <KeyBtn key={b} b={b} />)}
          {['4', '5', '6', '*'].map((b) => <KeyBtn key={b} b={b} />)}
          {['1', '2', '3', '-'].map((b) => <KeyBtn key={b} b={b} />)}
          {['C', '0', '=', '+'].map((b) => <KeyBtn key={b} b={b} />)}
        </div>
      </div>
    );
  }

  if (size === 'large' || size === 'full') {
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-3 overflow-hidden">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-default)]">
          <span className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <Calculator className="w-4 h-4 text-[var(--tone-teal-text)]" />
            <span>Calculatrice</span>
          </span>
          <DashButton
            size="xs"
            variant="ghost"
            onClick={() => {
              setCalcInput('0');
              setHistory([]);
            }}
          >
            <RotateCcw className="w-3 h-3" />
            <span>Effacer</span>
          </DashButton>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1 min-h-0">
          <div className="flex flex-col gap-2 min-h-0">
            <div className="px-3.5 py-3 rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] text-right font-mono text-2xl font-bold tabular-nums text-[var(--text-primary)] truncate">
              {calcInput}
            </div>
            <div className="grid grid-cols-4 gap-1.5 flex-1 min-h-0">
              <KeyBtn b="C" />
              <KeyBtn b="DEL" label={<Delete className="w-3.5 h-3.5" />} />
              <KeyBtn b="sqrt" label="√x" />
              <KeyBtn b="/" />
              {['7', '8', '9', '*'].map((b) => <KeyBtn key={b} b={b} />)}
              {['4', '5', '6', '-'].map((b) => <KeyBtn key={b} b={b} />)}
              {['1', '2', '3', '+'].map((b) => <KeyBtn key={b} b={b} />)}
              <KeyBtn b="0" />
              <KeyBtn b="." />
              <KeyBtn b="sq" label="x²" />
              <KeyBtn b="=" />
            </div>
          </div>

          <div className="p-3 rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex flex-col gap-2 min-h-0">
            <span className="flex items-center gap-1.5 label-caps">
              <History className="w-3 h-3 text-[var(--tone-teal-text)]" />
              Historique
            </span>
            <div className="flex-1 overflow-y-auto space-y-1 font-mono text-xs">
              {history.length === 0 ? (
                <p className="text-center text-[var(--text-muted)] text-[11px] py-6">Aucun calcul</p>
              ) : (
                history.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      const res = h.split('=')[1]?.trim();
                      if (res) setCalcInput(res);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-[10px] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                  >
                    {h}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full justify-between p-4 select-none gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Calculator className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          <span>Calculatrice</span>
        </span>
        <button
          type="button"
          onClick={() => handleBtn('DEL')}
          aria-label="Effacer le dernier caractère"
          className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
        >
          <Delete className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-12 gap-3 flex-1 min-h-0 items-stretch">
        <div className="col-span-5 px-3 py-2.5 rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex flex-col justify-end text-right">
          <span className="text-[10px] font-mono text-[var(--text-muted)] truncate">
            {history[0] || 'Prêt'}
          </span>
          <div className="font-mono text-2xl font-bold tabular-nums text-[var(--text-primary)] truncate mt-0.5">
            {calcInput}
          </div>
        </div>
        <div className="col-span-7 grid grid-cols-4 gap-1">
          {['7', '8', '9', '/'].map((b) => <KeyBtn key={b} b={b} />)}
          {['4', '5', '6', '*'].map((b) => <KeyBtn key={b} b={b} />)}
          {['1', '2', '3', '-'].map((b) => <KeyBtn key={b} b={b} />)}
          {['C', '0', '=', '+'].map((b) => <KeyBtn key={b} b={b} />)}
        </div>
      </div>
    </div>
  );
};

export default InteractiveCalcWidget;
