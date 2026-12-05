import { useEffect, useState } from 'react';
import {
  loadChildProfiles,
  setActiveChildName,
  upsertChildProfile,
  type ChildProfile,
} from '@/config/childProfiles';

export function ChildSwitcherBar({
  student,
  onSelectStudent,
  onOpenSync,
  accentClass = 'bg-rose-500',
  testId = 'child-switcher',
}: {
  student: string;
  onSelectStudent: (name: string) => void;
  onOpenSync: () => void;
  accentClass?: string;
  testId?: string;
}) {
  const [profiles, setProfiles] = useState<ChildProfile[]>(() => loadChildProfiles(student));
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    setProfiles(loadChildProfiles(student));
  }, [student]);

  const selectChild = (name: string) => {
    const active = setActiveChildName(name);
    setProfiles(loadChildProfiles(active));
    onSelectStudent(active);
  };

  const confirmAdd = () => {
    const cleaned = draft.trim().slice(0, 16);
    if (!cleaned) return;
    upsertChildProfile(cleaned);
    const active = setActiveChildName(cleaned);
    setProfiles(loadChildProfiles(active));
    onSelectStudent(active);
    setDraft('');
    setAdding(false);
  };

  const options = profiles.some((p) => p.name === student)
    ? profiles
    : [{ name: student, createdAt: Date.now(), updatedAt: Date.now() }, ...profiles];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-sm font-bold text-slate-600">
        <span>孩子</span>
        <select
          value={student}
          data-testid={testId}
          aria-label="切换孩子档案"
          onChange={(e) => selectChild(e.target.value)}
          className="h-12 min-w-[128px] rounded-xl border-2 border-slate-200 bg-white px-3 text-sm font-extrabold text-slate-800 outline-none focus:border-slate-400"
        >
          {options.map((p) => (
            <option key={p.name} value={p.name}>
              {p.name}
            </option>
          ))}
        </select>
      </label>

      {adding ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="text"
            maxLength={16}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                confirmAdd();
              }
            }}
            placeholder="输入孩子小名"
            aria-label="新孩子小名"
            className="h-12 w-32 rounded-xl border-2 border-slate-300 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-slate-500"
          />
          <button
            type="button"
            onClick={confirmAdd}
            className={`h-12 rounded-xl ${accentClass} px-3.5 text-xs font-extrabold text-white shadow-sm`}
          >
            确定
          </button>
          <button
            type="button"
            onClick={() => {
              setAdding(false);
              setDraft('');
            }}
            className="h-12 rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-600"
          >
            取消
          </button>
        </div>
      ) : (
        <button
          type="button"
          data-testid="add-child-profile"
          onClick={() => setAdding(true)}
          className="h-12 rounded-xl border border-slate-200 bg-white px-3 text-xs font-extrabold text-slate-700 transition hover:bg-slate-50"
        >
          + 孩子
        </button>
      )}

      <button
        type="button"
        data-testid="open-sync-pack"
        onClick={onOpenSync}
        title="导出或导入单娃 .supportbuddy 同步包（微信互传合并老师与家长课时线）"
        className="h-12 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-extrabold text-slate-700 transition hover:bg-slate-100"
      >
        🔄 同步包
      </button>
    </div>
  );
}
