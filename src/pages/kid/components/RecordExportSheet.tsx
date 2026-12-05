import { useState } from 'react';
import type { DeliveryCardTheme } from '@/config/deliveryCard';
import { buildSessionMarkdown, sessionFileName, type ExpressionSession } from '@/config/kidExpression';
import { DeliveryCardPanel } from './DeliveryCardPanel';
import { MarkdownExportSheet } from './MarkdownExportSheet';

/** 单节课导出弹窗：默认生成微信课后交付长图，可一键切到 Markdown 归档 */
export function RecordExportSheet({
  session,
  history,
  accentTheme,
  moduleTitle,
  accentClass = 'bg-rose-500',
  onClose,
}: {
  session: ExpressionSession;
  history?: ExpressionSession[];
  accentTheme?: DeliveryCardTheme;
  moduleTitle?: string;
  accentClass?: string;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'card' | 'markdown'>('card');

  if (mode === 'card') {
    return (
      <DeliveryCardPanel
        session={session}
        history={history}
        accentTheme={accentTheme}
        moduleTitle={moduleTitle}
        accentClass={accentClass}
        onClose={onClose}
        onSwitchMarkdown={() => setMode('markdown')}
      />
    );
  }

  return (
    <MarkdownExportSheet
      title="课堂记录已生成"
      fileName={sessionFileName(session)}
      md={buildSessionMarkdown(session)}
      accentClass={accentClass}
      extraAction={
        <button
          type="button"
          onClick={() => setMode('card')}
          className="flex h-12 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          🖼️ 切回微信长图
        </button>
      }
      onClose={onClose}
      testId="expression-export-sheet"
    />
  );
}
