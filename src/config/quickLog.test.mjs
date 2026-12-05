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

const mod = await import(quickLogUrl);
const kidExp = await import(kidExpressionUrl);

// 1. listQuickTargets & book keys across all 3 modules
{
  assert.equal(mod.quickLogBookKey('expression'), 'kidbuddy.expression.book.v1');
  assert.equal(mod.quickLogBookKey('cognition'), 'kidbuddy.cognition.book.v1');
  assert.equal(mod.quickLogBookKey('life'), 'kidbuddy.life.book.v1');

  const expList = mod.listQuickTargets('expression');
  const cogList = mod.listQuickTargets('cognition');
  const lifeList = mod.listQuickTargets('life');
  assert.ok(expList.length >= 11 && expList.every((t) => !t.isChain));
  assert.ok(cogList.length >= 12 && cogList.every((t) => !t.isChain));
  assert.ok(lifeList.length >= 17 && lifeList.every((t) => t.isChain && t.stepCount > 0));
}

// 2. buildQuickDttSession for Expression (B5) & Cognition (C1) with skipped exclusion & materials
{
  const book = {
    sessions: [
      {
        id: 'old-1',
        student: '小远',
        date: '2026-12-01',
        sessionNo: 2,
        topic: '开口要东西',
        targetId: 'B5',
        by: '教师',
        rounds: [],
        score: 1,
        threeLines: { did: '', achieved: '', stuck: '' },
        highlight: '',
        nextStep: '',
        createdAt: 1,
      },
    ],
  };

  const expSession = mod.buildQuickDttSession({
    moduleId: 'expression',
    targetId: 'B5',
    student: '小远',
    by: '教师',
    setting: 'desk',
    materials: { want: '泡泡水' },
    entries: [
      { id: '1', outcome: 'correct', promptLevel: 'independent', note: '我要泡泡' },
      { id: '2', outcome: 'correct', promptLevel: 'independent', note: '泡泡' },
      { id: '3', outcome: 'correct', promptLevel: 'independent' },
      { id: '4', outcome: 'correct', promptLevel: 'verbal', note: '要' },
      { id: '5', outcome: 'incorrect', promptLevel: null, skipped: true },
    ],
    note: '下次换户外练',
    book,
    now: new Date('2026-12-05T10:00:00Z'),
  });

  assert.equal(expSession.sessionNo, 3);
  assert.equal(expSession.setting, 'desk');
  assert.deepEqual(expSession.materials, { want: '泡泡水' });
  assert.equal(expSession.rounds.length, 5);
  assert.equal(expSession.rounds[4].skipped, true);
  // 3/4 = 75% -> score 1
  assert.equal(expSession.score, 1);
  assert.equal(expSession.highlight, '我要泡泡');
  assert.equal(expSession.nextStep, '下次换户外练');
  assert.ok(expSession.threeLines.did.includes('B5'));

  const cogSession = mod.buildQuickDttSession({
    moduleId: 'cognition',
    targetId: 'C1',
    student: '小远',
    by: '家长',
    setting: 'home',
    materials: { pair: '红色积木' },
    entries: [
      { id: 'c1', outcome: 'correct', promptLevel: 'independent' },
      { id: 'c2', outcome: 'correct', promptLevel: 'independent' },
      { id: 'c3', outcome: 'correct', promptLevel: 'independent' },
      { id: 'c4', outcome: 'correct', promptLevel: 'independent' },
    ],
    book: kidExp.emptyBook(),
    now: new Date('2026-12-05T10:00:00Z'),
  });
  assert.equal(cogSession.score, 2);
  assert.equal(cogSession.by, '家长');
  assert.equal(cogSession.targetId, 'C1');
}

// 3. buildQuickChainSession for Life (A1)
{
  const chainSession = mod.buildQuickChainSession({
    targetId: 'A1',
    student: '小远',
    by: '教师',
    runs: [
      {
        mode: 'backward',
        mastered: 1,
        steps: [
          { order: 3, promptLevel: 'verbal', done: true },
          { order: 4, promptLevel: 'independent', done: true },
        ],
      },
    ],
    note: '继续守住第 3 步',
    book: kidExp.emptyBook(),
    now: new Date('2026-12-05T10:00:00Z'),
  });

  assert.deepEqual(chainSession.rounds, []);
  assert.equal(chainSession.runs.length, 1);
  assert.equal(chainSession.score, 1); // 1/2 = 50% -> 1 分
  assert.ok(chainSession.threeLines.stuck.includes('第 3 步'));
}

// 4. loadQuickPrefs / saveQuickPrefs roundtrip
{
  const initial = mod.loadQuickPrefs('乐乐');
  assert.equal(initial.student, '乐乐');
  mod.saveQuickPrefs({
    moduleId: 'life',
    targetId: 'A1',
    student: '小远',
    by: '家长',
    setting: 'home',
  });
  const loaded = mod.loadQuickPrefs('乐乐');
  assert.deepEqual(loaded, {
    moduleId: 'life',
    targetId: 'A1',
    student: '小远',
    by: '家长',
    setting: 'home',
  });
}

console.log('PASS quickLog');
