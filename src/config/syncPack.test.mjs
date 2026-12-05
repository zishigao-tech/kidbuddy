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

const syncPackUrl = toDataUrl(
  (await readFile(new URL('./syncPack.ts', import.meta.url), 'utf8')).replace(
    "from './kidExpression'",
    `from '${kidExpressionUrl}'`,
  ),
);

const mod = await import(syncPackUrl);
const kidExp = await import(kidExpressionUrl);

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
  threeLines: { did: '练了 B5', achieved: '独立 4 次', stuck: '无' },
  highlight: '',
  nextStep: '',
  createdAt: 100,
  ...over,
});

// 1. Single-child isolation & sinceDate filtering
{
  const books = {
    expression: {
      sessions: [
        makeSession({ id: 'a1', student: '小远', date: '2026-11-01', sessionNo: 1 }),
        makeSession({ id: 'a2', student: '小远', date: '2026-12-03', sessionNo: 2 }),
        makeSession({ id: 'other-1', student: '乐乐', date: '2026-12-04', sessionNo: 1 }),
      ],
    },
    cognition: kidExp.emptyBook(),
    life: kidExp.emptyBook(),
  };

  const fullPack = mod.buildSyncPack({
    student: '小远',
    exportedBy: '教师',
    books,
    teacherSignature: '林老师',
  });
  assert.equal(fullPack.books.expression.length, 2);
  assert.ok(fullPack.books.expression.every((s) => s.student === '小远'));

  const recentPack = mod.buildSyncPack({
    student: '小远',
    exportedBy: '教师',
    books,
    sinceDate: '2026-12-01',
  });
  assert.equal(recentPack.books.expression.length, 1);
  assert.equal(recentPack.books.expression[0].id, 'a2');
  assert.equal(mod.syncPackFileName('小 远', '2026-12-05'), '小远_同步记录包_2026-12-05.supportbuddy');
}

// 2. Serialization + checksum validation (detect tampering)
{
  const pack = mod.buildSyncPack({
    student: '小远',
    exportedBy: '家长',
    books: {
      expression: { sessions: [makeSession({ id: 'p1', by: '家长', score: 2 })] },
      cognition: kidExp.emptyBook(),
      life: kidExp.emptyBook(),
    },
  });
  const raw = mod.serializeSyncPack(pack);
  const okRes = mod.parseSyncPack(raw);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.pack.format, 'supportbuddy-sync-pack');

  // Legacy .kidbuddy format stays backward-compatible
  const legacyRaw = raw.replace('"supportbuddy-sync-pack"', '"kidbuddy-sync-pack"');
  const legacyRes = mod.parseSyncPack(legacyRaw);
  assert.equal(legacyRes.ok, true);
  assert.equal(legacyRes.pack.student, '小远');

  const tampered = raw.replace('"student": "小远"', '"student": "冒名"');
  const badRes = mod.parseSyncPack(tampered);
  assert.equal(badRes.ok, false);
  assert.match(badRes.error, /校验失败/);
}

// 3. Idempotency + cross-subject 'pending' + same-subject 'stable' + updatedAt overwrite
{
  const localTeacher = makeSession({
    id: 't-1',
    student: '小远',
    date: '2026-12-01',
    sessionNo: 1,
    by: '教师',
    score: 2,
    createdAt: 100,
  });
  const localBooks = {
    expression: { sessions: [localTeacher] },
    cognition: kidExp.emptyBook(),
    life: kidExp.emptyBook(),
  };

  // Parent sends a 2-score session -> triggers progressing -> pending ("待复核")
  const parentPack = mod.buildSyncPack({
    student: '小远',
    exportedBy: '家长',
    books: {
      expression: {
        sessions: [
          makeSession({
            id: 'p-1',
            student: '小远',
            date: '2026-12-03',
            sessionNo: 2,
            by: '家长',
            score: 2,
            createdAt: 200,
          }),
        ],
      },
      cognition: kidExp.emptyBook(),
      life: kidExp.emptyBook(),
    },
  });

  const firstRun = mod.previewMergeSyncPack(parentPack, localBooks);
  assert.equal(firstRun.preview.added, 1);
  assert.equal(firstRun.preview.updated, 0);
  assert.equal(firstRun.preview.skipped, 0);
  assert.deepEqual(firstRun.preview.stabilityChanges, [
    { moduleId: 'expression', targetId: 'B5', before: 'progressing', after: 'pending' },
  ]);

  // Re-importing the exact same pack is completely idempotent
  const secondRun = mod.previewMergeSyncPack(parentPack, firstRun.merged);
  assert.equal(secondRun.preview.added, 0);
  assert.equal(secondRun.preview.updated, 0);
  assert.equal(secondRun.preview.skipped, 1);
  assert.equal(secondRun.merged.expression.sessions.length, 2);

  // Teacher updates local 't-1' or adds a newer teacher 2-score session -> pending -> stable
  const teacherConfirmPack = mod.buildSyncPack({
    student: '小远',
    exportedBy: '教师',
    books: {
      expression: {
        sessions: [
          makeSession({
            id: 'p-1',
            student: '小远',
            date: '2026-12-03',
            sessionNo: 2,
            by: '家长',
            score: 2,
            createdAt: 200,
            updatedAt: 500,
            nextStep: '已更新复核备注',
          }),
          makeSession({
            id: 't-2',
            student: '小远',
            date: '2026-12-04',
            sessionNo: 3,
            by: '教师',
            score: 2,
            createdAt: 300,
          }),
          makeSession({
            id: 't-3',
            student: '小远',
            date: '2026-12-05',
            sessionNo: 4,
            by: '教师',
            score: 2,
            createdAt: 400,
          }),
        ],
      },
      cognition: kidExp.emptyBook(),
      life: kidExp.emptyBook(),
    },
  });

  const thirdRun = mod.previewMergeSyncPack(teacherConfirmPack, firstRun.merged);
  assert.equal(thirdRun.preview.added, 2);
  assert.equal(thirdRun.preview.updated, 1);
  assert.equal(
    thirdRun.merged.expression.sessions.find((s) => s.id === 'p-1').nextStep,
    '已更新复核备注',
  );
  assert.deepEqual(thirdRun.preview.stabilityChanges, [
    { moduleId: 'expression', targetId: 'B5', before: 'pending', after: 'stable' },
  ]);
}

console.log('PASS syncPack');
