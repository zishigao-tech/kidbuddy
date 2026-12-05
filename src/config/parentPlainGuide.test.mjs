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
const chainTargetsUrl = await urlOf('chainTargets.ts');
const plainUrl = await urlOf('parentPlainGuide.ts');

const mod = await import(plainUrl);
const expTargets = await import(expTargetsUrl);
const cogTargets = await import(cogTargetsUrl);
const chainTargets = await import(chainTargetsUrl);

// 1. Prompt & chain mode plain labels
assert.equal(mod.PLAIN_PROMPT_META.independent.short, '自己做到');
assert.equal(mod.PLAIN_PROMPT_META.verbal.short, '嘴上提个醒');
assert.equal(mod.PLAIN_PROMPT_META.model.short, '我先做你看');
assert.equal(mod.PLAIN_PROMPT_META.physical.short, '手带着做');
assert.ok(mod.PLAIN_CHAIN_MODE_LABEL.backward.includes('最后一步'));

// 2. DTT plain cards on B5 and C1
const b5 = expTargets.getExpressionTarget('B5');
const b5Card = mod.buildDttPlainCard(b5);
assert.ok(b5Card.doThis.length > 0 && b5Card.waitRule.length > 0 && b5Card.avoidThis.length > 0 && b5Card.fallbackTip.length > 0);

const c1 = cogTargets.getCognitionTarget('C1');
const c1Card = mod.buildDttPlainCard(c1);
assert.ok(c1Card.doThis.length > 0 && c1Card.avoidThis.includes('同一侧'));

// 3. Chain plain card on A1
const a1 = chainTargets.getChainTarget('A1');
const a1Card = mod.buildChainPlainCard(a1);
assert.ok(a1Card.doThis.length > 0 && a1Card.avoidThis.length > 0 && a1Card.fallbackTip.length > 0);

console.log('PASS parentPlainGuide');
