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

const mod = await import(toDataUrl(await readFile(new URL('./pureImageCards.ts', import.meta.url), 'utf8')));

// 1. Supported targets
assert.equal(mod.supportsPureImageMode('C1'), true);
assert.equal(mod.supportsPureImageMode('C11'), true);
assert.equal(mod.supportsPureImageMode('B5'), false);

// 2. Slot rotation avoids position bias
assert.equal(mod.nextTargetSlot(0, 3), 1);
assert.equal(mod.nextTargetSlot(1, 3), 2);
assert.equal(mod.nextTargetSlot(2, 3), 0);
assert.equal(mod.nextTargetSlot(1, 2), 0);

// 3. 3-choose-1 and 2-choose-1 round generation
const r3 = mod.buildPureImageRound(2, 3, 0);
assert.equal(r3.choices.length, 3);
assert.equal(r3.choices[2].id, r3.sample.id);

const r2 = mod.buildPureImageRound(1, 2, 1);
assert.equal(r2.choices.length, 2);
assert.equal(r2.choices[1].id, r2.sample.id);

// 4. hideChoiceText persistence
assert.equal(mod.loadHideChoiceText('kidbuddy.cognition'), false);
mod.saveHideChoiceText('kidbuddy.cognition', true);
assert.equal(mod.loadHideChoiceText('kidbuddy.cognition'), true);
mod.saveHideChoiceText('kidbuddy.cognition', false);
assert.equal(mod.loadHideChoiceText('kidbuddy.cognition'), false);

console.log('PASS pureImageCards');
