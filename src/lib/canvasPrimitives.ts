import type { DeliveryCardTheme } from '@/config/deliveryCard';
import type { Score, StabilityStatus } from '@/config/kidExpression';

export const CARD_WIDTH = 1080;
export const OUTER_PAD = 44;
export const CONTENT_W = CARD_WIDTH - OUTER_PAD * 2;
export const FONT_SANS =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, -apple-system, sans-serif';

export interface ThemePalette {
  accent: string;
  deep: string;
  soft: string;
  border: string;
}

export const THEME_PALETTES: Record<DeliveryCardTheme, ThemePalette> = {
  rose: { accent: '#F43F5E', deep: '#BE123C', soft: '#FFF1F2', border: '#FECDD3' },
  indigo: { accent: '#6366F1', deep: '#4338CA', soft: '#EEF2FF', border: '#C7D2FE' },
  sky: { accent: '#0EA5E9', deep: '#0369A1', soft: '#F0F9FF', border: '#BAE6FD' },
};

export const SCORE_COLORS: Record<'0' | '1' | '2' | 'null', { bg: string; text: string; border: string }> = {
  '2': { bg: '#ECFDF5', text: '#047857', border: '#A7F3D0' },
  '1': { bg: '#FFFBEB', text: '#B45309', border: '#FDE68A' },
  '0': { bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3' },
  null: { bg: '#F1F5F9', text: '#475569', border: '#CBD5E1' },
};

export const STABILITY_COLORS: Record<StabilityStatus, { bg: string; text: string; border: string }> = {
  stable: { bg: '#ECFDF5', text: '#047857', border: '#A7F3D0' },
  pending: { bg: '#FFFBEB', text: '#B45309', border: '#FDE68A' },
  progressing: { bg: '#F5F3FF', text: '#6D28D9', border: '#DDD6FE' },
  none: { bg: '#F1F5F9', text: '#475569', border: '#CBD5E1' },
};

export function scoreColorKey(score: Score | null): '0' | '1' | '2' | 'null' {
  if (score === 0 || score === 1 || score === 2) return String(score) as '0' | '1' | '2';
  return 'null';
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1.5,
  dashed = false,
) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.save();
    if (dashed) ctx.setLineDash([8, 6]);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
    ctx.restore();
  }
}

export function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  font: string,
): string[] {
  ctx.font = font;
  const paragraphs = (text || '').split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    let current = '';
    const tokens = para.match(/[A-Za-z0-9_./:-]+|\s+|./gu) ?? [];
    for (const token of tokens) {
      const candidate = current + token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else if (current.trimEnd()) {
        lines.push(current.trimEnd());
        current = token.trimStart();
      } else {
        let sub = '';
        for (const ch of token) {
          if (ctx.measureText(sub + ch).width <= maxWidth) {
            sub += ch;
          } else {
            if (sub) lines.push(sub);
            sub = ch;
          }
        }
        current = sub;
      }
    }
    if (current) lines.push(current.trimEnd());
  }
  return lines.length > 0 ? lines : [''];
}

export function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number,
  font: string,
  color: string,
  draw: boolean,
): number {
  if (draw) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    lines.forEach((line, idx) => {
      ctx.fillText(line, x, y + idx * lineHeight);
    });
  }
  return lines.length * lineHeight;
}

export function measureAndDrawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  opts: {
    font: string;
    bg: string;
    color: string;
    border?: string;
    padX?: number;
    height?: number;
    draw: boolean;
  },
): number {
  const padX = opts.padX ?? 18;
  const height = opts.height ?? 42;
  ctx.font = opts.font;
  const textW = ctx.measureText(text).width;
  const w = Math.ceil(textW + padX * 2);
  if (opts.draw) {
    fillRoundRect(ctx, x, y, w, height, height / 2, opts.bg, opts.border, 1.5);
    ctx.font = opts.font;
    ctx.fillStyle = opts.color;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + padX, y + height / 2 + 1);
  }
  return w;
}

/** 两遍测量绘制：第一遍算总高，第二遍创建精确高度画布绘制 */
export function renderMeasuredCanvas(
  renderFn: (ctx: CanvasRenderingContext2D, draw: boolean) => number,
): HTMLCanvasElement {
  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = CARD_WIDTH;
  measureCanvas.height = 200;
  const measureCtx = measureCanvas.getContext('2d');
  if (!measureCtx) throw new Error('无法初始化 Canvas 2D 上下文');

  const totalHeight = renderFn(measureCtx, false);

  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法初始化 Canvas 2D 上下文');

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  renderFn(ctx, true);
  return canvas;
}
