import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

function toDataUrl(source) {
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  });
  return `data:text/javascript;base64,${Buffer.from(compiled.outputText).toString('base64')}`;
}

function installLocalStorage() {
  const store = new Map();
  globalThis.localStorage = {
    get length() {
      return store.size;
    },
    key: (i) => Array.from(store.keys())[i] ?? null,
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

installLocalStorage();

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

const quickLogUrl = toDataUrl(
  (await readFile(new URL('./quickLog.ts', import.meta.url), 'utf8'))
    .replace("from './kidExpression'", `from '${kidExpressionUrl}'`)
    .replace("from './expressionTargets'", `from '${expTargetsUrl}'`)
    .replace("from './cognitionTargets'", `from '${cogTargetsUrl}'`)
    .replace("from './chainTargets'", `from '${chainTargetsUrl}'`)
    .replace("from './chainRecord'", `from '${chainRecordUrl}'`)
    .replace("from './dtt'", `from '${dttUrl}'`),
);

const profilesUrl = toDataUrl(
  (await readFile(new URL('./childProfiles.ts', import.meta.url), 'utf8'))
    .replace("from './kidExpression'", `from '${kidExpressionUrl}'`)
    .replace("from './quickLog'", `from '${quickLogUrl}'`),
);

const mod = await import(profilesUrl);
const kidExp = await import(kidExpressionUrl);

// 1. Auto-discovery from existing books
{
  localStorage.clear();
  kidExp.saveBookTo('kidbuddy.expression.book.v1', {
    sessions: [
      {
        id: 's1',
        student: '小远',
        date: '2026-12-01',
        sessionNo: 1,
        topic: '开口要东西',
        targetId: 'B5',
        by: '教师',
        rounds: [],
        score: 2,
        threeLines: { did: '', achieved: '', stuck: '' },
        highlight: '',
        nextStep: '',
        createdAt: 1,
      },
    ],
  });
  kidExp.saveBookTo('kidbuddy.life.book.v1', {
    sessions: [
      {
        id: 's2',
        student: '乐乐',
        date: '2026-12-02',
        sessionNo: 1,
        topic: '用杯喝水',
        targetId: 'A1',
        by: '家长',
        rounds: [],
        score: 1,
        threeLines: { did: '', achieved: '', stuck: '' },
        highlight: '',
        nextStep: '',
        createdAt: 2,
      },
    ],
  });

  const profiles = mod.loadChildProfiles();
  assert.deepEqual(
    profiles.map((p) => p.name).sort(),
    ['乐乐', '小远'],
  );
}

// 2. Upsert, dedupe & active child switching across all 3 scopes + quick prefs
{
  localStorage.setItem('kidbuddy.quick.prefs.v1', JSON.stringify({ moduleId: 'expression', targetId: 'B5', student: '旧名', by: '教师', setting: 'desk' }));
  mod.upsertChildProfile('  朵朵  ', '周一三五上午');
  mod.upsertChildProfile('朵朵', '周二四下午');
  const active = mod.setActiveChildName('朵朵');
  assert.equal(active, '朵朵');
  assert.equal(mod.getActiveChildName(), '朵朵');
  assert.equal(localStorage.getItem('kidbuddy.expression.student'), '朵朵');
  assert.equal(localStorage.getItem('kidbuddy.cognition.student'), '朵朵');
  assert.equal(localStorage.getItem('kidbuddy.life.student'), '朵朵');
  assert.equal(JSON.parse(localStorage.getItem('kidbuddy.quick.prefs.v1')).student, '朵朵');
}

// 3. Non-destructive roster removal (cannot delete last stored profile; keeps session data untouched)
{
  mod.upsertChildProfile('小星');
  const after = mod.removeChildProfile('小星');
  assert.ok(after.some((p) => p.name === '朵朵'));
  assert.ok(!JSON.parse(localStorage.getItem('kidbuddy.profiles.v1')).some((p) => p.name === '小星'));
  assert.ok(kidExp.loadBookFrom('kidbuddy.expression.book.v1').sessions.some((s) => s.student === '小远'));
}

console.log('PASS childProfiles');
