import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

function toDataUrl(source) {
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  });
  return `data:text/javascript;base64,${Buffer.from(compiled.outputText).toString('base64')}`;
}

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

const custom = await import(toDataUrl(await readFile(new URL('./customTasks.ts', import.meta.url), 'utf8')));
const scenes = await import(toDataUrl(await readFile(new URL('./taskScenes.ts', import.meta.url), 'utf8')));

const SCOPE = 'kidbuddy.expression';

// 1. 边界校验：空题干 / 太短拒绝
{
  const r1 = custom.addCustomTask(SCOPE, {}, 'G1', { ask: ' ' });
  assert.ok('error' in r1);
  const r2 = custom.addCustomTask(SCOPE, {}, 'G1', { ask: '啊' });
  assert.ok('error' in r2);
}

// 2. 新增自定义题、持久化、合并与场景筛选
{
  const res = custom.addCustomTask(SCOPE, {}, 'G1', {
    ask: '（指着阳台上的花）这是什么？',
    hint: '「这是花」',
    checksText: '说出名称、不用提示',
    scenes: ['outdoor', 'floor'], // floor 不在 allowedScenes 中，应被过滤
    allowedScenes: ['home', 'desk', 'outdoor'],
  });
  assert.ok('task' in res);
  assert.equal(res.task.custom, true);
  assert.deepEqual(res.task.checks, ['说出名称', '不用提示']);
  assert.deepEqual(res.task.scenes, ['outdoor']);

  // 重新从 localStorage 加载应一致
  const reloaded = custom.loadCustomTasks(SCOPE);
  assert.equal(custom.customTasksFor(reloaded, 'G1').length, 1);

  // 合并进题库后可参与场景筛选和统计
  const merged = custom.tasksWithCustom({ id: 'G1', tasks: [] }, reloaded);
  assert.equal(merged.length, 1);
  assert.equal(scenes.taskFitsScene(merged[0].id, 'outdoor', merged[0].scenes), true);
  assert.equal(scenes.sceneLoad(merged, 'outdoor').inScene, 1);
  assert.equal(scenes.sceneMixLine(merged), '户外 1');

  // 删除后应清理干净
  const afterDel = custom.removeCustomTask(SCOPE, reloaded, 'G1', res.task.id);
  assert.equal(custom.customTasksFor(afterDel, 'G1').length, 0);
  assert.deepEqual(custom.loadCustomTasks(SCOPE), {});
}

console.log('customTasks.test.mjs: ok');
