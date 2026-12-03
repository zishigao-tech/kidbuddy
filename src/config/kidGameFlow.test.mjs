import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

function toDataUrl(source) {
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  });
  return `data:text/javascript;base64,${Buffer.from(compiled.outputText).toString('base64')}`;
}

const aiGameUrl = toDataUrl(await readFile(new URL('./aiGame.ts', import.meta.url), 'utf8'));
const flowSource = (await readFile(new URL('./kidGameFlow.ts', import.meta.url), 'utf8')).replace("from './aiGame'", `from '${aiGameUrl}'`);
const flow = await import(toDataUrl(flowSource));
const game = await import(aiGameUrl);

const first = () => 0;

// ---- 猜动物 ----
{
  const level = game.generateKidGameLevel('guess_animal', 1, 'school');
  let state = flow.startGuessGame(level, first);
  assert.equal(state.animal.name, '小猫');
  assert.deepEqual(state.hintsGiven, [state.animal.hints[0]], 'first hint is given immediately');

  let res = flow.submitGuess(state, '小狗');
  assert.equal(res.correct, false);
  state = res.state;
  assert.deepEqual(state.wrongGuesses, ['小狗']);

  const hinted = flow.requestHint(level, state);
  assert.equal(hinted.hintsGiven.length, 2);
  state = hinted;
  while (flow.canRequestHint(level, state)) state = flow.requestHint(level, state);
  assert.equal(state.hintsGiven.length, flow.maxHints(level, state));
  assert.equal(flow.requestHint(level, state), state, 'no hint beyond the limit');

  res = flow.submitGuess(state, '我猜是猫咪吧');
  assert.equal(res.correct, true);
  assert.equal(res.state.status, 'won');
  assert.equal(flow.guessGameStars(level, res.state), 1, 'many hints → 1 star');
  assert.equal(flow.submitGuess(res.state, '小猫').correct, false, 'finished game ignores guesses');

  const quick = flow.submitGuess(flow.startGuessGame(level, first), '小猫').state;
  assert.equal(flow.guessGameStars(level, quick), 3, 'first-hint guess → 3 stars');

  const revealed = flow.revealAnimal(flow.startGuessGame(level, first));
  assert.equal(revealed.status, 'revealed');
  assert.equal(flow.guessGameStars(level, revealed), 0);
}

console.log('kidGameFlow.test.mjs: ok');
