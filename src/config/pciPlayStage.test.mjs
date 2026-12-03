import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

function toDataUrl(source) {
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  });
  return `data:text/javascript;base64,${Buffer.from(compiled.outputText).toString('base64')}`;
}

const stage = await import(toDataUrl(await readFile(new URL('./pciPlayStage.ts', import.meta.url), 'utf8')));

// 1. 4 个 PCI 类目映射
assert.equal(stage.pciStageKindFor('kid-curious-doctor'), 'sensory');
assert.equal(stage.pciStageKindFor('kid-story-fairy'), 'pretend');
assert.equal(stage.pciStageKindFor('kid-math-bear'), 'life');
assert.equal(stage.pciStageKindFor('kid-drawing-bunny'), 'coop');
assert.equal(stage.pciStageKindFor('music-duet'), 'music');
assert.equal(stage.pciStageKindFor('reading-corner'), 'reading');
assert.equal(stage.pciStageKindFor('playground'), null);

// 音乐对唱曲库与一起读书角书库完整性
assert.equal(stage.DUET_SONGS.length, 3);
for (const song of stage.DUET_SONGS) {
  assert.ok(song.lines.length >= 3 && song.lines.every((l) => l.lead && l.reply && l.melody.length >= 4));
}
assert.equal(stage.READING_BOOKS.length, 3);
for (const book of stage.READING_BOOKS) {
  assert.ok(book.pages.length >= 3 && book.pages.every((p) => p.emoji && p.text && p.question));
}

// 2. 泡泡停顿与躲猫猫动物轮换
let bubbles = stage.createBubbles();
assert.equal(stage.remainingBubbles(bubbles), 5);
bubbles = stage.popBubble(bubbles, bubbles[0].id);
assert.equal(stage.remainingBubbles(bubbles), 4);
assert.equal(stage.PEEK_ANIMALS.length, 4);
assert.equal(stage.nextPeekIndex(3), 0, '躲猫猫动物列表循环轮换');

// 3. 假想变变变：每个场景支持按步骤推进并在完成后重置
assert.equal(stage.PRETEND_SCENES.length, 4);
for (const s of stage.PRETEND_SCENES) {
  assert.ok(s.cue(0) && s.cue(s.maxSteps) && s.actionLabel(0) && s.tip && s.prompt, `${s.id} 缺少互动文案`);
}
assert.equal(stage.advancePretendStep(0, 3), 1);
assert.equal(stage.advancePretendStep(2, 3), 3);
assert.equal(stage.advancePretendStep(3, 3), 0);

// 4. 生活任务：完成态不重复累加
let done = stage.toggleDoneId([], 'ball');
done = stage.toggleDoneId(done, 'ball');
assert.deepEqual(done, ['ball']);

// 5. 轮流合作搭高楼：必须严格轮流，且到 MAX_TOWER_HEIGHT 封顶
let tower = stage.createCoopTower();
assert.equal(tower.turn, 'kid');
tower = stage.placeCoopBlock(tower, 'partner');
assert.equal(tower.blocks.length, 0);
for (let i = 0; i < stage.MAX_TOWER_HEIGHT; i += 1) {
  const actor = i % 2 === 0 ? 'kid' : 'partner';
  tower = stage.placeCoopBlock(tower, actor);
}
assert.equal(tower.blocks.length, stage.MAX_TOWER_HEIGHT);
const afterMax = stage.placeCoopBlock(tower, tower.turn);
assert.equal(afterMax.blocks.length, stage.MAX_TOWER_HEIGHT, '封顶后不能再叠');

// 6. 对话实时驱动舞台：原生动作 + 预设外动态情景卡
assert.deepEqual(stage.detectStageSignal('sensory', '我想玩躲猫猫！', 'kid'), {
  type: 'sensory_peekaboo',
  reveal: false,
  label: '已切到躲猫猫 · 藏好啦',
});
assert.equal(stage.detectStageSignal('sensory', '吹泡泡啦', 'kid')?.type, 'sensory_bubbles');
assert.equal(stage.detectStageSignal('pretend', '小汽车开进洗车房冲泡泡啦', 'ai')?.sceneId, 'wash');
assert.equal(stage.detectStageSignal('pretend', '三、二、一，小车变飞船起飞！', 'ai')?.step, 3);
assert.deepEqual(stage.detectStageSignal('life', '把足球送回玩具箱', 'kid'), {
  type: 'life_tidy',
  itemId: 'ball',
  label: '送一件玩具进箱子啦！',
});
assert.equal(stage.detectStageSignal('coop', '宝贝放一块积木', 'kid')?.actor, 'kid');
assert.equal(stage.detectStageSignal('coop', '轮到我放一块啦', 'ai')?.actor, 'partner');
const dyn = stage.detectStageSignal('pretend', '我们玩假装给小熊看病吧！', 'kid');
assert.equal(dyn?.type, 'dynamic');
assert.equal(dyn?.scene.id, 'doctor');

// 7. 任意随机话题也能实时生成动态情景与道具，但纯应答词不误切
const free1 = stage.detectStageSignal('pretend', '我想给小恐龙吃冰淇淋', 'kid');
assert.equal(free1?.type, 'dynamic');
assert.ok(free1?.scene.props.includes('🦕') && free1?.scene.props.includes('🍦'), '随机话题自动匹配恐龙与冰淇淋道具');
const free2 = stage.detectStageSignal('sensory', '我们来玩外星人开飞碟打怪兽', 'kid');
assert.equal(free2?.type, 'dynamic');
assert.equal(free2?.scene.props.length, 4, '哪怕未命中词典也能补齐 4 个类目道具');
assert.equal(stage.detectStageSignal('sensory', '嗯嗯', 'kid'), null, '纯应答词不误切舞台');

// 8. AI 实时游戏剧本 Prompt 与容错 JSON 解析
const prompt = stage.buildAiStagePlanPrompt('coop', '我们玩老鹰捉小鸡吧');
assert.match(prompt, /老鹰捉小鸡/);
const parsed = stage.parseAiStagePlan(
  '```json\n{"title":"老鹰捉小鸡","goal":"听停顿与躲闪","steps":[{"emoji":"🐔","action":"拉紧妈妈衣角","cue":"抓紧衣服准备啦","tip":"建立身体连结"},{"emoji":"🦅","action":"老鹰来啦停住","cue":"一、二……停两秒！","tip":"等孩子看过来"},{"emoji":"🏃","action":"快躲到身后","cue":"哈哈没抓到！","tip":"让孩子赢一次"}]}\n```',
);
assert.equal(parsed?.title, '老鹰捉小鸡');
assert.equal(parsed?.steps.length, 3);
assert.equal(parsed?.steps[1].emoji, '🦅');
assert.equal(stage.parseAiStagePlan('not json'), null);
assert.equal(stage.parseAiStagePlan('{"title":"缺步骤","steps":[]}'), null);

// 9. 确认开始游戏判定：日常闲聊不触发展示，明确开玩时才触发
assert.equal(stage.isGameStartIntent('今天外面在下雨'), false);
assert.equal(stage.isGameStartIntent('我喜欢恐龙和冰淇淋'), false);
assert.equal(stage.isGameStartIntent('我们开始玩老鹰捉小鸡吧'), true);
assert.equal(stage.isGameStartIntent('游戏开始！'), true);
assert.equal(stage.isGameStartIntent('就玩这个吧'), true);

// 10. 读书角引导语与朗读句拆分
assert.deepEqual(stage.splitReadingBubble('请跟我一起读\n小兔子 蹦蹦跳跳 去草地上\n轮到你读啦'), {
  lead: '请跟我一起读',
  readText: '小兔子 蹦蹦跳跳 去草地上',
  tail: '轮到你读啦',
});
assert.deepEqual(stage.splitReadingBubble('读得真清楚 下一句 请跟我一起读\n大萝卜拔出来啦'), {
  lead: '读得真清楚 下一句 请跟我一起读',
  readText: '大萝卜拔出来啦',
  tail: '',
});
assert.equal(stage.splitReadingBubble('欢迎来到一起读书角！'), null, '普通单行欢迎语不误框');

// 11. 音乐对唱识别歌词切歌 + 接唱气泡视觉拆分
assert.deepEqual(stage.detectStageSignal('music', '一闪一闪亮晶晶', 'kid'), {
  type: 'music_song',
  songId: 'star',
  lineIndex: 1,
  label: '听出来啦：《小星星》',
});
assert.deepEqual(stage.detectStageSignal('music', '两只老虎 两只老虎', 'kid'), {
  type: 'music_song',
  songId: 'tiger',
  lineIndex: 1,
  label: '听出来啦：《两只老虎》',
});
assert.deepEqual(stage.splitReadingBubble('听出来啦 是小星星 我来接下一句\n满天都是 小星星\n轮到你接着唱啦'), {
  lead: '听出来啦 是小星星 我来接下一句',
  readText: '满天都是 小星星',
  tail: '轮到你接着唱啦',
});
assert.equal(stage.matchSongMelody('两只老虎 跑得快')[0], 523);
assert.equal(stage.matchSongMelody('祝你生日快乐')[0], 392);
assert.ok(stage.matchSongMelody('自编儿歌').length >= 4);

// 12. 任意歌曲简谱解析（支持高低音、延音、休止、连写八分音符、调号过滤与唱名）
const jianpu = stage.parseJianpuToNotes("6 5 3 5 1' 6 5 - 0 5.");
assert.equal(jianpu.length, 9);
assert.equal(Math.round(jianpu[4].freq), 1047, "1' 为高音 C6");
assert.equal(jianpu[6].beats, 2, '延音 - 增加拍数');
assert.equal(jianpu[7].freq, 0, '0 为休止符');
assert.equal(Math.round(jianpu[8].freq), 392, '5. 为低音 G4');

const grouped = stage.parseJianpuToNotes("<think>1=C 4/4 第1句</think>\n1=C 4/4\n简谱：65 35 | 1'6 5-");
assert.equal(grouped.length, 7);
assert.equal(grouped[0].beats, 0.5, '连写双音自动作为半拍八分音符');
assert.equal(grouped[6].beats, 2, '粘连延音 5- 识别为 2 拍');

const solfege = stage.parseJianpuToNotes('do re mi fa sol -');
assert.equal(solfege.length, 5);
assert.equal(Math.round(solfege[0].freq), 523);
assert.equal(solfege[4].beats, 2);

assert.ok(stage.matchKnownSongNotes('世上只有 妈妈好')?.length, '空格断句也能命中本地儿歌简谱');
assert.equal(stage.matchKnownSongNotes('完全陌生的自编歌词'), null, '未知歌词返回 null 交给 AI 查谱');
assert.match(stage.notesToJianpuText(jianpu), /1'/);
assert.deepEqual(stage.parseJianpuToNotes('无简谱文本'), []);
assert.match(stage.buildJianpuPrompt('世上只有妈妈好'), /简谱/);

console.log('pciPlayStage.test.mjs: ok');
