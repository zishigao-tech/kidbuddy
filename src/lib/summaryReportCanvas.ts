import type { SummaryReportData } from '@/config/summaryReport';
import {
  CONTENT_W,
  FONT_SANS,
  OUTER_PAD,
  SCORE_COLORS,
  STABILITY_COLORS,
  THEME_PALETTES,
  drawWrappedText,
  fillRoundRect,
  measureAndDrawPill,
  renderMeasuredCanvas,
  scoreColorKey,
  wrapTextLines,
} from './canvasPrimitives';

function layoutAndDrawSummary(
  ctx: CanvasRenderingContext2D,
  data: SummaryReportData,
  draw: boolean,
): number {
  const pal = THEME_PALETTES[data.theme];
  const cardPad = 36;
  const innerW = CONTENT_W - cardPad * 2;
  let y = OUTER_PAD;

  // -------------------------------------------------------------------------
  // 1. 顶部阶段月报横幅
  // -------------------------------------------------------------------------
  {
    const headerFont = `800 44px ${FONT_SANS}`;
    const subFont = `600 23px ${FONT_SANS}`;
    const pillFont = `700 21px ${FONT_SANS}`;

    const pills = [
      data.header.moduleTitle,
      data.header.rangeLabel,
      ...(data.header.signature ? [`带练：${data.header.signature}`] : []),
    ];

    let px = OUTER_PAD + cardPad;
    let pillRows = 1;
    for (const p of pills) {
      const pw = measureAndDrawPill(ctx, 0, 0, p, {
        font: pillFont,
        bg: 'rgba(255,255,255,0.2)',
        color: '#FFFFFF',
        padX: 16,
        height: 38,
        draw: false,
      });
      if (px + pw > OUTER_PAD + CONTENT_W - cardPad && px > OUTER_PAD + cardPad) {
        pillRows += 1;
        px = OUTER_PAD + cardPad;
      }
      px += pw + 12;
    }

    const titleLines = wrapTextLines(ctx, `${data.header.student} · 阶段进步月报`, innerW, headerFont);
    const bannerH = 34 + pillRows * 48 + titleLines.length * 56 + 44 + 34;

    if (draw) {
      const grad = ctx.createLinearGradient(OUTER_PAD, y, OUTER_PAD + CONTENT_W, y + bannerH);
      grad.addColorStop(0, pal.accent);
      grad.addColorStop(1, pal.deep);
      fillRoundRect(ctx, OUTER_PAD, y, CONTENT_W, bannerH, 28, grad);
    }

    let cy = y + 32;
    px = OUTER_PAD + cardPad;
    for (const p of pills) {
      const pw = measureAndDrawPill(ctx, px, cy, p, {
        font: pillFont,
        bg: 'rgba(255,255,255,0.22)',
        color: '#FFFFFF',
        padX: 16,
        height: 38,
        draw: false,
      });
      if (px + pw > OUTER_PAD + CONTENT_W - cardPad && px > OUTER_PAD + cardPad) {
        cy += 48;
        px = OUTER_PAD + cardPad;
      }
      measureAndDrawPill(ctx, px, cy, p, {
        font: pillFont,
        bg: 'rgba(255,255,255,0.22)',
        color: '#FFFFFF',
        padX: 16,
        height: 38,
        draw,
      });
      px += pw + 12;
    }

    cy += 54;
    cy += drawWrappedText(ctx, titleLines, OUTER_PAD + cardPad, cy, 56, headerFont, '#FFFFFF', draw);
    if (draw) {
      ctx.font = subFont;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.textBaseline = 'top';
      ctx.fillText(`统计周期：${data.header.dateSpan}`, OUTER_PAD + cardPad, cy + 6);
    }

    y += bannerH + 24;
  }

  // -------------------------------------------------------------------------
  // 2. 4 格核心 KPI 看板
  // -------------------------------------------------------------------------
  {
    const gap = 16;
    const tileW = (CONTENT_W - gap * 3) / 4;
    const tileH = 148;
    const tiles = [
      {
        label: '本阶段课时',
        val: `${data.kpis.totalSessions} 节`,
        sub: `师 ${data.kpis.teacherSessions} · 家 ${data.kpis.parentSessions}`,
        bg: '#FFFFFF',
        border: '#E2E8F0',
        valColor: '#0F172A',
      },
      {
        label: '已稳定目标',
        val: `${data.kpis.stableCount} 个`,
        sub: `共练 ${data.kpis.practicedTargets} 个目标`,
        bg: '#ECFDF5',
        border: '#A7F3D0',
        valColor: '#047857',
      },
      {
        label: '0/1 → 2 跃升',
        val: `${data.kpis.climbedToTwoCount} 个`,
        sub: '从需帮到自己做',
        bg: pal.soft,
        border: pal.border,
        valColor: pal.deep,
      },
      {
        label: '待复核目标',
        val: `${data.kpis.pendingCount} 个`,
        sub: data.kpis.pendingCount > 0 ? '跨主体已双 2 分' : '暂无待复核',
        bg: '#FFFBEB',
        border: '#FDE68A',
        valColor: '#B45309',
      },
    ];

    if (draw) {
      tiles.forEach((t, idx) => {
        const tx = OUTER_PAD + idx * (tileW + gap);
        fillRoundRect(ctx, tx, y, tileW, tileH, 22, t.bg, t.border, 1.5);
        ctx.font = `700 20px ${FONT_SANS}`;
        ctx.fillStyle = '#475569';
        ctx.textBaseline = 'top';
        ctx.fillText(t.label, tx + 20, y + 20);

        ctx.font = `800 38px ${FONT_SANS}`;
        ctx.fillStyle = t.valColor;
        ctx.fillText(t.val, tx + 20, y + 54);

        ctx.font = `600 17px ${FONT_SANS}`;
        ctx.fillStyle = '#64748B';
        ctx.fillText(t.sub, tx + 20, y + 108);
      });
    }

    y += tileH + 24;
  }

  // -------------------------------------------------------------------------
  // 3. 本阶段关键突破（有亮点时显示）
  // -------------------------------------------------------------------------
  if (data.highlights.length > 0) {
    const secFont = `800 26px ${FONT_SANS}`;
    const bodyFont = `600 22px ${FONT_SANS}`;
    const itemLines = data.highlights.map((h) => wrapTextLines(ctx, `✨ ${h}`, innerW - 24, bodyFont));
    let itemsH = 0;
    for (const ls of itemLines) itemsH += ls.length * 32 + 10;
    const cardH = 30 + 46 + itemsH + 20;

    if (draw) {
      fillRoundRect(ctx, OUTER_PAD, y, CONTENT_W, cardH, 28, '#ECFDF5', '#A7F3D0', 1.6);
      ctx.font = secFont;
      ctx.fillStyle = '#065F46';
      ctx.textBaseline = 'top';
      ctx.fillText('🏆 本阶段关键突破', OUTER_PAD + cardPad, y + 28);
    }

    let cy = y + 76;
    for (const ls of itemLines) {
      cy += drawWrappedText(ctx, ls, OUTER_PAD + cardPad + 8, cy, 32, bodyFont, '#064E3B', draw);
      cy += 10;
    }

    y += cardH + 24;
  }

  // -------------------------------------------------------------------------
  // 4. 各目标进步明细列表
  // -------------------------------------------------------------------------
  {
    const secFont = `800 26px ${FONT_SANS}`;
    const rowTitleFont = `800 23px ${FONT_SANS}`;
    const subFont = `600 19px ${FONT_SANS}`;

    const rowLayouts = data.targetRows.map((row) => {
      const stuckLines =
        row.status !== 'stable' && row.latestStuck
          ? wrapTextLines(ctx, `最近卡在：${row.latestStuck}`, innerW - 36, subFont)
          : [];
      const rowH = 114 + (stuckLines.length > 0 ? 8 + stuckLines.length * 26 : 0);
      return { row, stuckLines, rowH };
    });

    const listBodyH =
      rowLayouts.length === 0
        ? 86
        : rowLayouts.reduce((acc, r) => acc + r.rowH + 14, 0) - 14;
    const overflowH = data.overflowTargetCount > 0 ? 36 : 0;
    const cardH = 30 + 50 + listBodyH + overflowH + 28;

    if (draw) {
      fillRoundRect(ctx, OUTER_PAD, y, CONTENT_W, cardH, 28, '#FFFFFF', '#E2E8F0', 1.5);
      ctx.font = secFont;
      ctx.fillStyle = '#0F172A';
      ctx.textBaseline = 'top';
      ctx.fillText('📈 各目标进步明细（走势与稳态）', OUTER_PAD + cardPad, y + 28);
    }

    let cy = y + 80;
    if (rowLayouts.length === 0) {
      if (draw) {
        ctx.font = subFont;
        ctx.fillStyle = '#94A3B8';
        ctx.textBaseline = 'top';
        ctx.fillText('当前统计周期内暂无练习记录', OUTER_PAD + cardPad, cy + 20);
      }
    } else {
      for (const { row, stuckLines, rowH } of rowLayouts) {
        const stabStyle = STABILITY_COLORS[row.status];
        if (draw) {
          fillRoundRect(ctx, OUTER_PAD + cardPad, cy, innerW, rowH, 18, '#F8FAFC', '#E2E8F0', 1.2);
          ctx.font = rowTitleFont;
          ctx.fillStyle = '#0F172A';
          ctx.textBaseline = 'top';
          ctx.fillText(`${row.targetId} ${row.name}`, OUTER_PAD + cardPad + 18, cy + 16);

          const stabW = measureAndDrawPill(ctx, 0, 0, row.statusLabel, {
            font: `800 18px ${FONT_SANS}`,
            bg: stabStyle.bg,
            color: stabStyle.text,
            border: stabStyle.border,
            padX: 14,
            height: 32,
            draw: false,
          });
          measureAndDrawPill(ctx, OUTER_PAD + cardPad + innerW - stabW - 18, cy + 14, row.statusLabel, {
            font: `800 18px ${FONT_SANS}`,
            bg: stabStyle.bg,
            color: stabStyle.text,
            border: stabStyle.border,
            padX: 14,
            height: 32,
            draw: true,
          });

          // 第二行：分数方块 + 走势
          let sx = OUTER_PAD + cardPad + 18;
          const sy = cy + 60;
          for (const hs of row.historyScores) {
            const sc = SCORE_COLORS[scoreColorKey(hs.score)];
            fillRoundRect(ctx, sx, sy, 34, 34, 8, sc.bg, sc.border, 1.2);
            ctx.font = `800 18px ${FONT_SANS}`;
            ctx.fillStyle = sc.text;
            ctx.textBaseline = 'middle';
            ctx.textAlign = 'center';
            ctx.fillText(hs.score === null ? '—' : String(hs.score), sx + 17, sy + 18);
            ctx.textAlign = 'left';
            sx += 42;
          }

          ctx.font = subFont;
          ctx.fillStyle = '#475569';
          ctx.textBaseline = 'middle';
          const metaText = `${row.trendLabel} · 共 ${row.attempts} 节（${row.subjects.join('+')}）`;
          ctx.fillText(metaText, sx + 8, sy + 18);
        }

        if (stuckLines.length > 0) {
          drawWrappedText(ctx, stuckLines, OUTER_PAD + cardPad + 18, cy + 106, 26, subFont, '#64748B', draw);
        }

        cy += rowH + 14;
      }

      if (data.overflowTargetCount > 0 && draw) {
        ctx.font = subFont;
        ctx.fillStyle = '#64748B';
        ctx.textBaseline = 'top';
        ctx.fillText(
          `+ 其余 ${data.overflowTargetCount} 个目标已完整收录于 Markdown 汇总文档`,
          OUTER_PAD + cardPad,
          cy + 4,
        );
      }
    }

    y += cardH + 24;
  }

  // -------------------------------------------------------------------------
  // 5. 下阶段带练重点（琥珀提醒卡）
  // -------------------------------------------------------------------------
  {
    const secFont = `800 26px ${FONT_SANS}`;
    const bodyFont = `600 21px ${FONT_SANS}`;
    const itemLines = data.nextStageFocus.items.map((item) =>
      wrapTextLines(ctx, `👉 ${item}`, innerW - 12, bodyFont),
    );
    let itemsH = 0;
    for (const ls of itemLines) itemsH += ls.length * 31 + 10;
    const cardH = 30 + 46 + itemsH + 20;

    if (draw) {
      fillRoundRect(ctx, OUTER_PAD, y, CONTENT_W, cardH, 28, '#FFFBEB', '#FCD34D', 2);
      ctx.font = secFont;
      ctx.fillStyle = '#92400E';
      ctx.textBaseline = 'top';
      ctx.fillText(`🎯 ${data.nextStageFocus.headline}`, OUTER_PAD + cardPad, y + 28);
    }

    let cy = y + 76;
    for (const ls of itemLines) {
      cy += drawWrappedText(ctx, ls, OUTER_PAD + cardPad, cy, 31, bodyFont, '#78350F', draw);
      cy += 10;
    }

    y += cardH + 26;
  }

  // -------------------------------------------------------------------------
  // 6. 底部品牌与声明
  // -------------------------------------------------------------------------
  {
    const brandFont = `800 20px ${FONT_SANS}`;
    const discFont = `500 18px ${FONT_SANS}`;
    if (draw) {
      ctx.font = brandFont;
      ctx.fillStyle = '#475569';
      ctx.textBaseline = 'top';
      ctx.fillText(data.footer.brand, OUTER_PAD + 8, y);

      ctx.font = discFont;
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(data.footer.disclaimer, OUTER_PAD + 8, y + 30);
    }
    y += 72;
  }

  return y + OUTER_PAD - 16;
}

export function renderSummaryReportCanvas(data: SummaryReportData): HTMLCanvasElement {
  return renderMeasuredCanvas((ctx, draw) => layoutAndDrawSummary(ctx, data, draw));
}
