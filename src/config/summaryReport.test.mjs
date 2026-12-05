import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

function toDataUrl(source) {
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  });
  return `data:text/javascript;base64,${Buffer.from(compiled.outputText).toString('base64')}`;
}

const urlOf = async (name) => toDataUrl(await readFile(new URL(`./${name}`, import.meta.url), 'utf8'));

const expTargetsUrl = await urlOf('expressionTargets.ts');
const dttUrl = await urlOf('dtt.ts');
const chainTrainingUrl = await urlOf('chainTraining.ts');
const chainTargetsUrl = await urlOf('chainTargets.ts');
const devStandardsUrl = await urlOf('devStandards.ts');

const cogTargetsUrl = toDataUrl(
  (await readFile(new URL('./cognitionTargets.ts', import.meta.url), 'utf8')).replace(
    "from './expressionTargets'",
    `from '${expTargetsUrl}'`,
  ),
);

const chainRecordUrl = toDataUrl(
  (await readFile(new URL('./chainRecord.ts', import.meta.url), 'utf8'))
    .replace("from './chainTraining'", `from '${chainTrainingUrl}'`)
    .replace("from './chainTargets'", `from '${chainTargetsUrl}'`),
);

const kidExpressionUrl = toDataUrl(
  (await readFile(new URL('./kidExpression.ts', import.meta.url), 'utf8'))
    .replace("from './expressionTargets'", `from '${expTargetsUrl}'`)
    .replace("from './dtt'", `from '${dttUrl}'`)
    .replace("from './chainRecord'", `from '${chainRecordUrl}'`)
    .replace("from './devStandards'", `from '${devStandardsUrl}'`),
);

const summaryUrl = toDataUrl(
  (await readFile(new URL('./summaryReport.ts', import.meta.url), 'utf8'))
    .replace("from './kidExpression'", `from '${kidExpressionUrl}'`)
    .replace("from './expressionTargets'", `from '${expTargetsUrl}'`)
    .replace("from './cognitionTargets'", `from '${cogTargetsUrl}'`)
    .replace("from './chainTargets'", `from '${chainTargetsUrl}'`),
);

const mod = await import(summaryUrl);

const makeSession = (over) => ({
  id: `s-${Math.random()}`,
  student: '小远',
  date: '2026-12-05',
  sessionNo: 1,
  topic: '开口要东西',
  targetId: 'B5',
  by: '教师',
  rounds: [],
  score: 2,
  threeLines: { did: '', achieved: '', stuck: '' },
  highlight: '',
  nextStep: '',
  createdAt: 100,
  ...over,
});

const now = new Date('2026-12-05T12:00:00Z');

// 1. Range filtering, defaultSummaryRange, and cross-month stability check
{
  const sessions = [
    // Older than 30d (2026-10-15) -> 2 score by teacher on B5
    makeSession({ id: 'b5-old', date: '2026-10-15', sessionNo: 1, targetId: 'B5', by: '教师', score: 0, createdAt: 10 }),
    makeSession({ id: 'b5-mid', date: '2026-11-01', sessionNo: 2, targetId: 'B5', by: '教师', score: 2, createdAt: 20 }),
    // Inside 30d (2026-11-20..2026-12-05)
    makeSession({ id: 'b5-new', date: '2026-11-25', sessionNo: 3, targetId: 'B5', by: '教师', score: 2, createdAt: 30, highlight: '我要泡泡' }),
    // G1 climbed 1 -> 2, cross-subject pending
    makeSession({ id: 'g1-1', date: '2026-11-20', sessionNo: 4, targetId: 'G1', by: '教师', score: 1, createdAt: 40 }),
    makeSession({ id: 'g1-2', date: '2026-11-28', sessionNo: 5, targetId: 'G1', by: '教师', score: 2, createdAt: 50 }),
    makeSession({ id: 'g1-3', date: '2026-12-04', sessionNo: 6, targetId: 'G1', by: '家长', score: 2, createdAt: 60 }),
    // Other student excluded
    makeSession({ id: 'other', student: '乐乐', date: '2026-12-04', sessionNo: 1, targetId: 'B5', by: '教师', score: 2, createdAt: 70 }),
  ];

  assert.equal(mod.defaultSummaryRange(sessions, now), '30d');
  assert.equal(mod.defaultSummaryRange([sessions[0]], now), 'all');

  const monthly = mod.buildSummaryReportData(sessions, {
    student: '小远',
    moduleTitle: '说说小课堂',
    accentTheme: 'rose',
    range: '30d',
    teacherSignature: '林老师',
    now,
  });

  assert.equal(monthly.kpis.totalSessions, 4);
  assert.equal(monthly.kpis.teacherSessions, 3);
  assert.equal(monthly.kpis.parentSessions, 1);
  assert.equal(monthly.kpis.practicedTargets, 2);
  // B5: b5-mid (2, teacher) + b5-new (2, teacher) => stable!
  assert.equal(monthly.kpis.stableCount, 1);
  // G1: g1-2 (2, teacher) + g1-3 (2, parent) => pending! Climbed 1 -> 2!
  assert.equal(monthly.kpis.pendingCount, 1);
  assert.equal(monthly.kpis.climbedToTwoCount, 1);
  assert.equal(monthly.header.signature, '林老师');
  assert.ok(monthly.highlights.some((h) => h.includes('G1') && h.includes('跃升')));
  assert.ok(monthly.nextStageFocus.items[0].includes('G1'), 'pending target should be prioritized first');

  const allReport = mod.buildSummaryReportData(sessions, {
    student: '小远',
    moduleTitle: '说说小课堂',
    range: 'all',
    now,
  });
  // Across all history, B5 climbed 0 -> 2 and G1 climbed 1 -> 2
  assert.equal(allReport.kpis.totalSessions, 6);
  assert.equal(allReport.kpis.climbedToTwoCount, 2);
}

// 2. Empty window graceful fallback + filename formatting
{
  const empty = mod.buildSummaryReportData([], {
    student: '小 远',
    moduleTitle: '生活小能手',
    accentTheme: 'sky',
    range: '30d',
    now,
  });
  assert.equal(empty.kpis.totalSessions, 0);
  assert.equal(empty.header.dateSpan, '本阶段暂无记录');
  assert.ok(empty.nextStageFocus.items.length === 1);
  assert.equal(
    mod.summaryImageFileName('小 远', '生活小能手', '30d', '2026-12-05'),
    '小远_生活小能手_近30天月报_2026-12-05.png',
  );
}

console.log('PASS summaryReport');
