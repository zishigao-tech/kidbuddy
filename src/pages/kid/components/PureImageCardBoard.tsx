import { useState } from 'react';
import {
  buildPureImageRound,
  loadHideChoiceText,
  nextTargetSlot,
  saveHideChoiceText,
  type PureImageGlyph,
} from '@/config/pureImageCards';

function PureGlyphSvg({ glyph, color }: { glyph: PureImageGlyph; color: string }) {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14" style={{ color }} aria-hidden>
      {glyph === 'cube' && (
        <g>
          <polygon points="14,50 44,50 44,22 14,22" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="14,22 44,22 54,12 24,12" fill="currentColor" fillOpacity="0.32" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="44,50 54,40 54,12 44,22" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
        </g>
      )}
      {glyph === 'ball' && (
        <g>
          <circle cx="32" cy="32" r="20" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="2.5" />
          <ellipse cx="32" cy="32" rx="20" ry="7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeDasharray="4 3" />
          <ellipse cx="32" cy="32" rx="8" ry="20" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </g>
      )}
      {glyph === 'spoon' && (
        <g>
          <rect x="8" y="28" width="26" height="8" rx="4" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="2.5" />
          <ellipse cx="44" cy="32" rx="13" ry="10" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="2.5" />
        </g>
      )}
      {glyph === 'cup' && (
        <g>
          <path d="M18 18h24l-3 30a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4L18 18z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M42 24h5a5 5 0 0 1 0 10h-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
      {glyph === 'star' && (
        <polygon
          points="32,10 38,24 54,26 42,36 45,52 32,44 19,52 22,36 10,26 26,24"
          fill="currentColor"
          fillOpacity="0.24"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
      {glyph === 'triangle' && (
        <polygon
          points="32,12 52,50 12,50"
          fill="currentColor"
          fillOpacity="0.22"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function PureImageCardBoard({ scope }: { scope: string }) {
  const [hideText, setHideText] = useState(() => loadHideChoiceText(scope));
  const [optionCount, setOptionCount] = useState<2 | 3>(3);
  const [targetSlot, setTargetSlot] = useState(1);
  const [presetIdx, setPresetIdx] = useState(0);
  const [feedback, setFeedback] = useState<string>('纯图视觉配对辅助板：位置每轮自动轮换，避免靠左/右位置猜。');

  const round = buildPureImageRound(targetSlot, optionCount, presetIdx);

  const toggleHideText = () => {
    const next = !hideText;
    setHideText(next);
    saveHideChoiceText(scope, next);
  };

  const toggleCount = () => {
    const next: 2 | 3 = optionCount === 3 ? 2 : 3;
    setOptionCount(next);
    setTargetSlot(nextTargetSlot(targetSlot, next));
    setFeedback(next === 2 ? '已降级为 2 选 1，先帮孩子建立首次拿对信心。' : '已恢复标准 3 选 1 候选摆开。');
  };

  const handlePick = (slotIdx: number) => {
    const ok = slotIdx === round.targetSlot;
    setFeedback(
      ok
        ? '✅ 首次就找对了！已自动轮换下一轮样本位置，防位置猜测。'
        : '↩️ 没选对（不批评）：可只保留 2 选 1 或先指一下样本，再试一轮。',
    );
    setTargetSlot((prev) => nextTargetSlot(prev, optionCount));
    setPresetIdx((prev) => prev + 1);
  };

  return (
    <div
      className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-3.5"
      data-testid="pure-image-board"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-indigo-900">🖼️ 桌面视觉配对板（自动轮换防位置猜）</span>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            data-testid="toggle-hide-choice-text"
            onClick={toggleHideText}
            className={`h-12 rounded-xl px-3 text-xs font-extrabold transition ${
              hideText
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'border border-indigo-200 bg-white text-indigo-700'
            }`}
          >
            {hideText ? '纯图模式：开（已藏字）' : '纯图模式：关'}
          </button>
          <button
            type="button"
            data-testid="toggle-pure-image-count"
            onClick={toggleCount}
            className="h-12 rounded-xl border border-indigo-200 bg-white px-3 text-xs font-extrabold text-slate-700"
          >
            {optionCount === 3 ? '3 选 1' : '2 选 1（降级）'}
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-[130px_1fr]">
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-indigo-200 bg-white p-3">
          <span className="mb-1 text-[11px] font-bold text-indigo-600">桌上样本</span>
          <PureGlyphSvg glyph={round.sample.glyph} color={round.sample.color} />
          {!hideText && <span className="mt-1 text-xs font-extrabold text-slate-700">{round.sample.name}</span>}
        </div>

        <div className={`grid gap-2 ${optionCount === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {round.choices.map((item, idx) => (
            <button
              key={`${item.id}-${idx}`}
              type="button"
              onClick={() => handlePick(idx)}
              className="flex min-h-24 flex-col items-center justify-center rounded-2xl border-2 border-slate-200 bg-white p-2.5 transition hover:border-indigo-300 active:scale-[0.98]"
            >
              <PureGlyphSvg glyph={item.glyph} color={item.color} />
              {!hideText && <span className="mt-1 text-xs font-bold text-slate-700">{item.name}</span>}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-2.5 text-xs font-semibold text-indigo-900/80">{feedback}</p>
    </div>
  );
}
