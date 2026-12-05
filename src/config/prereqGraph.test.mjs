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
const cogTargetsUrl = toDataUrl(
  (await readFile(new URL('./cognitionTargets.ts', import.meta.url), 'utf8')).replace(
    "from './expressionTargets'",
    `from '${expTargetsUrl}'`,
  ),
);

const prereqUrl = toDataUrl(
  (await readFile(new URL('./prereqGraph.ts', import.meta.url), 'utf8'))
    .replace("from './expressionTargets'", `from '${expTargetsUrl}'`)
    .replace("from './cognitionTargets'", `from '${cogTargetsUrl}'`),
);

const mod = await import(prereqUrl);
const expTargets = await import(expTargetsUrl);
const cogTargets = await import(cogTargetsUrl);

// 1. Both tracks must be strictly acyclic and reference valid target IDs
{
  assert.equal(mod.isAcyclic('expression'), true, 'expression DAG must be acyclic');
  assert.equal(mod.isAcyclic('cognition'), true, 'cognition DAG must be acyclic');

  const expSet = new Set(expTargets.EXPRESSION_TARGETS.map((t) => t.id));
  const cogSet = new Set(cogTargets.COGNITION_TARGETS.map((t) => t.id));

  for (const e of mod.getPrereqEdges('expression')) {
    assert.ok(expSet.has(e.from), `invalid expression from: ${e.from}`);
    assert.ok(expSet.has(e.to), `invalid expression to: ${e.to}`);
    assert.ok(e.reason.length > 0);
  }
  for (const e of mod.getPrereqEdges('cognition')) {
    assert.ok(cogSet.has(e.from), `invalid cognition from: ${e.from}`);
    assert.ok(cogSet.has(e.to), `invalid cognition to: ${e.to}`);
    assert.ok(e.reason.length > 0);
  }
}

// 2. Multi-step fail backtracking along hard edges to root cause
{
  const passed = new Set();
  const r1 = mod.backtrackOnFail('expression', 'K1', passed);
  assert.equal(r1.isRootCause, false);
  assert.equal(r1.nextId, 'G2');

  const r2 = mod.backtrackOnFail('expression', 'G2', passed);
  assert.equal(r2.nextId, 'G1');

  const r3 = mod.backtrackOnFail('expression', 'G1', passed);
  assert.equal(r3.nextId, 'B5');

  const r4 = mod.backtrackOnFail('expression', 'B5', passed);
  assert.equal(r4.nextId, 'B1');

  const r5 = mod.backtrackOnFail('expression', 'B1', passed);
  assert.equal(r5.isRootCause, true);
  assert.equal(r5.nextId, null);
}

// 3. Cognition C12 backtracking -> C3 -> C2 -> C1 root cause, and pass unlocking failed node
{
  const passed = new Set();
  const failed = new Set(['C3']);
  assert.equal(mod.backtrackOnFail('cognition', 'C12', passed).nextId, 'C3');
  assert.equal(mod.backtrackOnFail('cognition', 'C3', passed).nextId, 'C2');
  assert.equal(mod.backtrackOnFail('cognition', 'C2', passed).nextId, 'C1');
  assert.equal(mod.backtrackOnFail('cognition', 'C1', passed).isRootCause, true);

  // Pass C1 -> suggests C2; Pass C2 -> locks previously failed C3 as root cause!
  passed.add('C1');
  const afterC1 = mod.suggestNextAfterPass('cognition', passed, failed);
  assert.equal(afterC1.nextId, 'C2');
  assert.equal(afterC1.lockedRootCause, null);

  passed.add('C2');
  const afterC2 = mod.suggestNextAfterPass('cognition', passed, failed);
  assert.equal(afterC2.lockedRootCause, 'C3');
  assert.equal(afterC2.nextId, 'C3');
}

console.log('PASS prereqGraph');
