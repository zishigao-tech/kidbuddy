import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('./kidMiniGames.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
});
const mini = await import(`data:text/javascript;base64,${Buffer.from(compiled.outputText).toString('base64')}`);

// ---- 找不同 ----
{
  assert.equal(mini.SPOT_DIFF_THEMES.length, 9);
  for (let lv = 1; lv <= 49; lv += 1) {
    const pre = mini.createSpotDiffLevel(lv, 'preschool');
    const sch = mini.createSpotDiffLevel(lv, 'school');
    assert.equal(pre.left.length, pre.rows * pre.cols);
    assert.equal(pre.right.length, pre.rows * pre.cols);
    assert.ok(pre.diffIndices.length >= 2 && pre.diffIndices.length <= 5);
    assert.ok(sch.diffIndices.length >= 3 && sch.diffIndices.length <= 7);
    for (let i = 0; i < pre.left.length; i += 1) {
      if (pre.diffIndices.includes(i)) {
        assert.notEqual(pre.left[i], pre.right[i], `第 ${lv} 关差异位 ${i} 必须不同`);
      } else {
        assert.equal(pre.left[i], pre.right[i], `第 ${lv} 关非差异位 ${i} 必须一致`);
      }
    }
  }
  assert.equal(mini.spotDiffStars(0, 0), 3);
  assert.equal(mini.spotDiffStars(1, 1), 2);
  assert.equal(mini.spotDiffStars(3, 0), 1);
}

// ---- 消消乐 ----
{
  const lv1Pre = mini.matchThreeLevelFor(1, 'preschool');
  const lv49Sch = mini.matchThreeLevelFor(49, 'school');
  assert.equal(lv1Pre.rows, 5);
  assert.equal(lv49Sch.rows, 6);
  assert.equal(lv49Sch.levelNumber, 49);
  assert.ok(lv1Pre.targetScore < lv49Sch.targetScore);

  const rand = mini.seededRandom(42);
  const board = mini.createMatchBoard(5, 5, 5, rand);
  assert.equal(board.length, 25);
  assert.deepEqual(mini.findMatchIndices(board, 5, 5), [], '开局盘面不能已有三连');
  const hint = mini.findHintSwap(board, 5, 5);
  assert.ok(hint && mini.areAdjacent(hint[0], hint[1], 5), '开局必须至少有一步可消');

  // 合法交换产生消除
  const ok = mini.applyMatchSwap(board, 5, 5, hint[0], hint[1], 5, rand);
  assert.equal(ok.valid, true);
  assert.ok(ok.cleared >= 3);
  assert.ok(ok.cascades >= 1);
  assert.deepEqual(mini.findMatchIndices(ok.board, 5, 5), [], '结算完成后盘面不应残留三连');
  assert.ok(mini.findHintSwap(ok.board, 5, 5), '结算完成后应保证仍有可行步');

  // 不相邻交换被拒绝
  const bad = mini.applyMatchSwap(board, 5, 5, 0, 24, 5, rand);
  assert.equal(bad.valid, false);
  assert.equal(bad.cleared, 0);

  // 评星
  assert.equal(mini.matchThreeStars(10, 12, 5), 0);
  assert.equal(mini.matchThreeStars(12, 12, 5), 3);
  assert.equal(mini.matchThreeStars(12, 12, 2), 2);
  assert.equal(mini.matchThreeStars(12, 12, 0), 1);
}

// ---- 五子棋 ----
{
  const pre1 = mini.gomokuLevelFor(1, 'preschool');
  const sch49 = mini.gomokuLevelFor(49, 'school');
  assert.equal(pre1.size, 7);
  assert.equal(pre1.winLength, 4);
  assert.equal(sch49.size, 11);
  assert.equal(sch49.winLength, 5);
  assert.equal(sch49.aiSkill, 5);

  // 横向判胜
  const b = mini.createGomokuBoard(9);
  for (let c = 2; c < 7; c += 1) b[4 * 9 + c] = 1;
  const win = mini.checkGomokuWin(b, 9, 5);
  assert.equal(win?.winner, 1);
  assert.equal(win?.line.length, 5);

  // AI 必须能堵住孩子即将在下一手成五的杀棋
  const danger = mini.createGomokuBoard(9);
  danger[4 * 9 + 1] = 1;
  danger[4 * 9 + 2] = 1;
  danger[4 * 9 + 3] = 1;
  danger[4 * 9 + 4] = 1;
  const block = mini.pickGomokuAiMove(danger, 9, 5, 3, () => 0.5);
  assert.ok(block === 4 * 9 + 0 || block === 4 * 9 + 5, 'AI 应堵住四连杀棋');

  // 建议落子在自己四连时直接落胜手
  const hint = mini.suggestGomokuKidMove(danger, 9, 5);
  assert.ok(hint === 4 * 9 + 0 || hint === 4 * 9 + 5);

  assert.equal(mini.gomokuStars(false, 0), 0);
  assert.equal(mini.gomokuStars(true, 0), 3);
  assert.equal(mini.gomokuStars(true, 1), 2);
  assert.equal(mini.gomokuStars(true, 3), 1);
}

console.log('kidMiniGames.test.mjs: ok');
