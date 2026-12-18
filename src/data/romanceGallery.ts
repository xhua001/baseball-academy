import { CHAPTERS, HEROINES, HEROINE_IDS } from './heroinesV4';
import type { GameState, HeroineId } from '../engine/types';
import { evaluateGraduationEndings, legacyManager } from '../engine/romanceEngine';
import { MEMORIAL_CGS, type MemorialCgDef } from '../engine/v3MinigamesEngine';

const suffix = (id: HeroineId) => id.replace(/^(wen|lu)_/, '');
export const dateCg = (id: HeroineId) => `v4_date_${suffix(id)}` as const;
export const confessionCg = (id: HeroineId): MemorialCgDef['id'] =>
  MEMORIAL_CGS.find(c => c.managerId && c.managerId === legacyManager[id])?.id ?? `v4_confess_${suffix(id)}`;
export const secretCg = 'v4_epilogue_allstars';
export const cgPath = (key: string) => `./assets/manga/cg/${key}.webp`;

function personalCg(id: HeroineId, confession: boolean): MemorialCgDef {
  const key = confession ? confessionCg(id) : dateCg(id);
  const chapter = CHAPTERS[id][confession ? 4 : 2];
  return {
    id: key, title: chapter.title, imageUrl: cgPath(key),
    subtitle: HEROINES[id].name + (confession ? ' · 毕业告白' : ' · 心动之约'),
    unlockHint: confession ? '毕业时完成真爱结局' : '完成个人剧情第三幕',
    quote: (confession ? chapter.love : chapter.lines)?.find(l => !l.speaker)?.text ?? HEROINES[id].cheer,
  };
}

export const ALL_MEMORIALS: MemorialCgDef[] = [
  ...MEMORIAL_CGS,
  ...HEROINE_IDS.map(id => personalCg(id, false)),
  ...HEROINE_IDS.filter(id => !legacyManager[id]).map(id => personalCg(id, true)),
  {
    id: secretCg, title: '盛夏全员合照', subtitle: '隐藏后日谈 · 快门响起之前',
    imageUrl: cgPath(secretCg), unlockHint: '毕业时 U18 夺冠且至少三人羁绊达到 Lv.4',
    quote: '知夏按下十秒倒计时。小夏冲进画面，知秋扶住三脚架，书瑶和昭宁举起奖杯。快门响时，我们谁也没来得及摆好姿势。那却是三年来，大家笑得最开心的一张。',
  },
];

export function earnedMemorials(state: GameState) {
  const ids: MemorialCgDef['id'][] = [];
  for (const id of HEROINE_IDS) {
    if (state.romance[id].unlockedChapters.includes(3)) ids.push(dateCg(id));
    if (state.romance[id].confessed) ids.push(confessionCg(id));
  }
  if (state.graduated && evaluateGraduationEndings(state).secret) ids.push(secretCg);
  return ids;
}
