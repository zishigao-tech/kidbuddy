import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

function toDataUrl(source) {
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  });
  return `data:text/javascript;base64,${Buffer.from(compiled.outputText).toString('base64')}`;
}

const stdUrl = toDataUrl(await readFile(new URL('./devStandards.ts', import.meta.url), 'utf8'));
const exprUrl = toDataUrl(await readFile(new URL('./expressionTargets.ts', import.meta.url), 'utf8'));
const cogUrl = toDataUrl(
  (await readFile(new URL('./cognitionTargets.ts', import.meta.url), 'utf8')).replace(
    "from './expressionTargets'",
    `from '${exprUrl}'`,
  ),
);
const chainUrl = toDataUrl(await readFile(new URL('./chainTargets.ts', import.meta.url), 'utf8'));

const std = await import(stdUrl);
const expr = await import(exprUrl);
const cog = await import(cogUrl);
const chain = await import(chainUrl);

const allIds = [
  ...expr.EXPRESSION_TARGETS.map((t) => t.id),
  ...cog.COGNITION_TARGETS.map((t) => t.id),
  ...chain.CHAIN_TARGETS.map((t) => t.id),
];

assert.equal(new Set(allIds).size, allIds.length, '全库目标 id 不能重复');
assert.equal(allIds.length, 48, '全库合计 48 个目标（说说 15 + 认知 15 + 生活 18）');

const mapKeys = Object.keys(std.TARGET_STANDARDS);
assert.equal(mapKeys.length, allIds.length, '标准对照表条数必须与目标总数一致');

for (const id of allIds) {
  const entry = std.getTargetStandard(id);
  assert.ok(entry, `缺少目标 ${id} 的课标与量表映射`);
  assert.ok(std.isDevStageLevel(entry.vbStage), `${id} vbStage 必须为 1/2/3`);
  assert.ok(entry.vbTag && entry.ageMonths, `${id} 缺 VB-MAPP 简标或月龄参考`);
  assert.ok(['生活语文', '生活数学', '生活适应', '劳动技能'].includes(entry.peizhi.subject), `${id} 培智学科非法`);
  assert.ok(['低段', '中段', '高段'].includes(entry.peizhi.gradeBand), `${id} 培智学段非法`);
  assert.ok(entry.peizhi.topic && entry.peizhi.short, `${id} 缺培智课标主题`);
  assert.ok(entry.erxin && entry.gesell && entry.pep3, `${id} 缺发展心理学量表参考`);

  const summary = std.formatStandardSummary(id);
  assert.match(summary, /培智课标：/);
  assert.match(summary, /VB-MAPP L[123]/);
  assert.match(summary, /儿心：/);
  assert.match(summary, /Gesell：/);
  assert.match(summary, /PEP-3：/);

  const tip = std.formatStandardTooltip(id);
  assert.match(tip, /【培智课标（2016）】/);
  assert.match(tip, /【主分级 VB-MAPP】/);
  assert.match(tip, /【儿心量表 0–6岁】/);
  assert.match(tip, /【格塞尔 Gesell】/);
  assert.match(tip, /【PEP-3】/);
}

for (const id of mapKeys) {
  assert.ok(allIds.includes(id), `标准对照表存在未使用的冗余条目：${id}`);
}

// 说说与认知的每个目标自身的 vbMapp.level 必须与主分级一致
for (const t of [...expr.EXPRESSION_TARGETS, ...cog.COGNITION_TARGETS]) {
  assert.equal(
    std.TARGET_STANDARDS[t.id].vbStage,
    t.vbMapp.level,
    `${t.id} 在 devStandards 中的 vbStage 必须与其自身的 vbMapp.level 一致`,
  );
}

assert.equal(std.getTargetStandard('NOPE'), undefined);
assert.equal(std.formatStandardSummary('NOPE'), '');
assert.equal(std.formatStandardTooltip('NOPE'), '');

console.log('devStandards.test.mjs: ok');
