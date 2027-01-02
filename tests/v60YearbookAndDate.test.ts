import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drawYearbook, GraduationYearbookModal } from '../src/components/GraduationYearbookModal';
import { DateMinigamePanel } from '../src/components/DateMinigamePanel';
import { QUIZZES, RIDDLES } from '../src/data/dateMinigames';
import { HEROINE_IDS, LOCATIONS } from '../src/data/heroinesV4';
import { HOME_ID } from '../src/data/leagueRankings';
import { RIVAL_SCHOOLS } from '../src/data/rivals';
import { applyMatchRewards, createMatchState } from '../src/engine/matchEngine';
import { getPlayerOverall } from '../src/engine/protagonist';
import { giveHeroineGift, performDateAction, refreshMonthlyFreeDateActions } from '../src/engine/romanceEngine';
import { hydrateLoadedState, loadSettings } from '../src/engine/saveManager';
import { computeGraduationReport, createNewGameState } from '../src/engine/seasonEngine';
import { mulberry32 } from '../src/engine/seededRandom';
import type { GameState } from '../src/engine/types';
import { generateProDraftReport } from '../src/engine/v3MinigamesEngine';
import { updateNationalRankings } from '../src/engine/v4GameplayEngine';
import {
  applyDateMinigameResult, buildYearbookData, clawPosition, dateReaction, evaluateClaw, getDateMinigame,
} from '../src/engine/yearbookAndDateEngine';

const channel = vi.hoisted(() => ({ trial: false }));
vi.mock('../src/channel', () => ({ get IS_TAPTAP() { return channel.trial; } }));

beforeEach(() => {
  channel.trial = false;
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function game() {
  return createNewGameState('申江实验', {
    name: '陆明轩', position: 'P', gender: 'male',
    appearance: { hairStyle: 1, hairColor: '#333', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
  }, null, mulberry32(27));
}
const reload = (s: GameState) => hydrateLoadedState(JSON.parse(JSON.stringify(s)))!;
const date = (s = game()) => performDateAction(s, 'xiaoxia', 'riverside_walk');

describe('career yearbook', () => {
  it('builds a deterministic first-year snapshot without reading the cross-run wall or changing the save', () => {
    const s = game();
    const before = structuredClone(s);
    const read = vi.spyOn(localStorage, 'getItem');
    const data = buildYearbookData(s);
    expect(data).toEqual(buildYearbookData(s));
    expect(read).not.toHaveBeenCalled();
    expect(s).toEqual(before);
    expect(data).toMatchObject({ schoolName: '申江实验', year: 1, playthrough: 1, openingOath: null,
      scenario: '标准青春物语', wins: 0, championships: 0, trophies: [], retiredJerseys: [],
      partialRecords: false, bestNationalRank: s.v4Gameplay.rankings.findIndex(row => row.id === HOME_ID) + 1 });
    expect(data.stars).toHaveLength(3);
    expect(data.stars.map(p => p.ovr)).toEqual(s.roster.map(p => getPlayerOverall(p, s.equipmentStars, s))
      .sort((a, b) => b - a).slice(0, 3));
  });

  it('uses graduation and draft scoring, merges MLB medals and preserves a completed confession', () => {
    const s = game();
    s.year = 3;
    s.graduated = true;
    s.month = 8;
    s.totalMonthsElapsed = 36;
    s.scenarioId = 'club_revival';
    s.scenarioBadges = ['废部奇迹'];
    s.challengeModifiers = ['mod_tight_budget'];
    s.openingOath = '今年就要打进全国夏季总决赛！';
    s.trophies = [{ year: 3, tournament: '夏季', title: '冠军' }, { year: 2, tournament: '全明星', title: 'MVP' }];
    s.championshipsCount = 1;
    s.discoveredComboIds = ['a', 'b'];
    s.expeditionProgress = { sheshan_bamboo: 100, dianshan_wetland: 99, unknown: 100 };
    Object.assign(s.romance.wen_zhixia, { bondLevel: 5, heartbeat: 87, confessed: true, endingType: 'true_love' });
    Object.assign(s.romance.zhiqiu, { bondLevel: 5, heartbeat: 99 });
    const p = s.roster.find(x => x.id === buildYearbookData(s).stars[0].id)!;
    p.careerHR = 28;
    p.careerStrikeouts = 117;
    const medal = { year: 3, id: 'mvp' as const, name: p.name, playerId: p.id, data: 'MVP', score: 500 };
    p.awards = [medal];
    s.awardHistory = [medal, { ...medal, id: 'gold_glove' }, { ...medal, id: 'cy_young', vacant: true }];
    const data = buildYearbookData(s, ['pin', 'pin']);
    expect(data).toMatchObject({ ...computeGraduationReport(s), year: 3, yearSpan: '第 1–3 学年',
      scenario: '废部逆袭', badges: ['废部奇迹'], modifiers: ['铁血预算'], openingOath: s.openingOath,
      championships: 1, trophies: s.trophies, combos: 2, masteredExpeditions: 1, heirlooms: ['pin'],
      draft: generateProDraftReport(s.roster, s.equipmentStars, s),
      heroine: { name: '温知夏', bondLevel: 5, heartbeat: 87, endingLabel: '真爱恋人',
        cgUnlocked: true, cgUrl: './assets/manga/cg/v4_confess_zhixia.webp' } });
    expect(data.stars[0]).toMatchObject({ careerHR: 28, careerK: 117 });
    expect(data.stars[0].medals.map(m => m.id)).toEqual(['mvp', 'gold_glove']);
  });

  it('includes departed stars and retired jerseys in a Y5 Dynasty retrospective', () => {
    const s = game();
    s.year = s.dynasty.dynastyYear = 5;
    s.freePlayMode = s.dynasty.enabled = true;
    const id = buildYearbookData(s).stars[0].id;
    const [player] = s.roster.splice(s.roster.findIndex(p => p.id === id), 1);
    s.dynasty.alumniRoster.push({ player, graduationYear: 3 });
    s.retiredJerseys = [{ jerseyNumber: 18, playerId: id, playerName: player.name, position: player.position,
      ovr: 92, retiredYear: 4, titleSummary: '赛扬奖' }];
    const data = buildYearbookData(s);
    expect(data.yearSpan).toBe('第 1–5 学年');
    expect(data.title).toBe('王朝校史纪念册');
    expect(data.stars.map(p => p.id)).toContain(id);
    expect(data.retiredJerseys).toEqual(s.retiredJerseys);
    expect(data.retiredJerseys[0]).not.toBe(s.retiredJerseys[0]);
  });

  it('distinguishes legacy extended Free Play from Dynasty', () => {
    const s = game();
    s.freePlayMode = true;
    s.year = 3;
    s.totalMonthsElapsed = 37;
    expect(buildYearbookData(s)).toMatchObject({ year: 4, title: '青春校史纪念册' });
  });

  it('remembers peak standing, oath and one win after a ranking drop, duplicate settlement and reload', () => {
    let s = game();
    s.openingOath = '入学第一天';
    const match = createMatchState(s, RIVAL_SCHOOLS[0], 'practice', '练习赛');
    match.finished = match.playerWon = true;
    match.playerScore = 2;
    applyMatchRewards(s, match);
    applyMatchRewards(s, match);
    s = updateNationalRankings(s, 900);
    expect(s.v4Gameplay.rankings[0].id).toBe(HOME_ID);
    s = reload(updateNationalRankings(s, -900));
    expect(s.v4Gameplay.rankings[0].id).not.toBe(HOME_ID);
    expect(buildYearbookData(s)).toMatchObject({ wins: 1, bestNationalRank: 1, openingOath: '入学第一天' });
    expect(s.version).toBe(4);
  });

  it('marks older records and does not infer an oath or unlock an unread CG', () => {
    const s = game();
    delete s.v4Gameplay.bestNationalRank;
    delete s.v4Gameplay.careerWins;
    Object.assign(s.romance.shuyao, { bondLevel: 5, heartbeat: 90 });
    const loaded = reload(s);
    expect(buildYearbookData(loaded)).toMatchObject({ partialRecords: true, openingOath: null,
      heroine: { cgUnlocked: false, endingLabel: '故事未完', cgUrl: './assets/manga/cg/v4_date_shuyao.webp' } });
    loaded.romance.shuyao.unlockedChapters = [1, 2, 3];
    expect(buildYearbookData(loaded).heroine?.cgUnlocked).toBe(true);
  });

  it.each([true, false])('renders the full canvas with the right channel affordances (trial %s)', trial => {
    channel.trial = trial;
    const html = renderToStaticMarkup(createElement(GraduationYearbookModal, { state: game(), onClose: vi.fn() }));
    expect(html).toContain('width="1080" height="1620"');
    expect(html.includes('系统截图')).toBe(trial);
    expect(html.includes('保存高清纪念册 PNG')).toBe(!trial);
    expect(html).not.toContain('href=');
  });

  it('keeps the printed insert if drawing a local photo fails', () => {
    const c = { fillRect: vi.fn(), fillText: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), stroke: vi.fn(),
      save: vi.fn(), restore: vi.fn(), translate: vi.fn(), rotate: vi.fn(), drawImage: vi.fn(() => { throw Error(); }) };
    const data = buildYearbookData(game());
    expect(drawYearbook({ getContext: () => c } as unknown as HTMLCanvasElement, data,
      { naturalWidth: 1600, naturalHeight: 900 } as HTMLImageElement)).toBe(true);
    expect(c.drawImage).toHaveBeenCalledOnce();
    expect(c.fillText.mock.calls.flat()).toContain('职 棒 选 秀');
    expect(drawYearbook({ getContext: () => null } as unknown as HTMLCanvasElement, data)).toBe(false);
  });
});

describe('Shanghai date activities', () => {
  it.each(HEROINE_IDS)('maps all six spots and rotates three personal questions for %s', id => {
    const s = game();
    expect(LOCATIONS).toHaveLength(6);
    for (const { id: spot } of LOCATIONS) {
      const expected = spot === 'chenghuang_festival' ? 'riddle' : spot === 'nanjing_west_shop' ? 'claw' : 'quiz';
      expect(getDateMinigame(s, id, spot).mode).toBe(expected);
    }
    expect(QUIZZES[id]).toHaveLength(3);
    for (const question of QUIZZES[id]) {
      expect(getDateMinigame(s, id, 'bund_clocktower')).toEqual({ mode: 'quiz', question });
      s.freeDateState.history.push({ monthKey: '1-9', heroine: id, location: 'wutong_cafe', gain: 10 });
    }
    expect(['blush', 'happy']).toContain(dateReaction(id, true).expression);
    expect(dateReaction(id, true).voiceCue).toBe('encourage');
  });

  it('has 12 unique riddles and 15 unique affinity prompts with three distinct choices', () => {
    const all = [...RIDDLES, ...Object.values(QUIZZES).flat()];
    expect(RIDDLES).toHaveLength(12);
    expect(all).toHaveLength(27);
    expect(new Set(all.map(q => q.prompt)).size).toBe(27);
    for (const q of all) {
      expect(q.prompt.trim()).toBeTruthy();
      expect(new Set(q.choices.map(c => c.trim())).size).toBe(3);
      expect(q.choices.every(c => c.trim().length > 0)).toBe(true);
      expect([0, 1, 2]).toContain(q.answer);
    }
  });

  it('oscillates through both endpoints and accepts exact sweet spot boundaries', () => {
    expect([0, 700, 1400, 2100, 2800].map(clawPosition)).toEqual([0, 50, 100, 50, 0]);
    for (const x of [41, 50, 59]) expect(evaluateClaw(x, 50, 9)).toBe(true);
    for (const x of [40.9, 59.1, NaN, -1, 101]) expect(evaluateClaw(x, 50, 9)).toBe(false);
  });

  it('rotates every festival riddle, ignoring unrelated dates and malformed imported history', () => {
    const s = game();
    s.freeDateState.history = JSON.parse('[null,{}]');
    for (const question of [...RIDDLES, RIDDLES[0]]) {
      expect(getDateMinigame(s, 'xiaoxia', 'chenghuang_festival')).toEqual({ mode: 'riddle', question });
      for (const location of ['chenghuang_festival', 'school_rooftop'] as const) {
        s.freeDateState.history.push({ monthKey: '1-7', heroine: 'xiaoxia', location, gain: 12 });
      }
    }
  });

  it('offers a playable static claw and immediate skip when reduced motion is enabled', () => {
    const place = LOCATIONS.find(l => l.id === 'nanjing_west_shop')!;
    const html = renderToStaticMarkup(createElement(DateMinigamePanel, {
      state: game(), id: 'xiaoxia', place, settings: { ...loadSettings(), reducedMotion: true }, onFinish: vi.fn(),
    }));
    expect(html).toContain('跳过互动');
    expect(html).toContain('正中 50%');
    expect(html).not.toContain('抓取玩偶');
  });
});

describe('date bonus settlement', () => {
  it.each([
    { won: true, skip: false, bonus: 10, tag: 'won' },
    { won: false, skip: false, bonus: 2, tag: 'lost' },
    { won: true, skip: true, bonus: 2, tag: 'skipped' },
  ])('adds only the actual bonus once and preserves the base reward ($tag)', ({ won, skip, bonus, tag }) => {
    const base = date();
    const before = structuredClone(base);
    const next = applyDateMinigameResult(base, 'xiaoxia', won, skip);
    expect(base).toEqual(before);
    expect(next.romance.xiaoxia.heartbeat).toBe(base.romance.xiaoxia.heartbeat + bonus);
    expect(next.romance.xiaoxia.bondLevel).toBe(base.romance.xiaoxia.bondLevel);
    expect(next.freeDateState.actionsLeftThisMonth).toBe(0);
    expect(next.quests.monthlyTrackers.dates).toBe(1);
    expect(next.quests.monthlyTrackers.heartbeatGain).toBe(base.quests.monthlyTrackers.heartbeatGain + bonus);
    expect(next.freeDateState.history[0]).toMatchObject({ minigame: tag, gain: base.freeDateState.history[0].gain + bonus });
    expect(applyDateMinigameResult(next, 'xiaoxia', true)).toBe(next);
    const loaded = reload(next);
    expect(applyDateMinigameResult(loaded, 'xiaoxia', false)).toBe(loaded);
  });

  it.each([98, 100])('consumes the claim even at the cap, starting at %s', heartbeat => {
    const base = date();
    base.romance.xiaoxia.heartbeat = heartbeat;
    const next = applyDateMinigameResult(base, 'xiaoxia', true);
    expect(next.romance.xiaoxia.heartbeat).toBe(100);
    expect(next.quests.monthlyTrackers.heartbeatGain - base.quests.monthlyTrackers.heartbeatGain).toBe(100 - heartbeat);
    expect(applyDateMinigameResult(next, 'xiaoxia', true)).toBe(next);
  });

  it('blocks pre-date, gifts, stale dates, legacy records and the wrong heroine', () => {
    const s = game();
    const base = date(s);
    const gift = giveHeroineGift(s, 'xiaoxia', 'lemon_charm');
    const stale = refreshMonthlyFreeDateActions({ ...base, month: 10 });
    const old = structuredClone(base);
    delete old.freeDateState.history[0].minigame;
    for (const bad of [s, gift, stale, old]) expect(applyDateMinigameResult(bad, 'xiaoxia', true)).toBe(bad);
    expect(applyDateMinigameResult(base, 'zhiqiu', true)).toBe(base);
    expect(s.quests.monthlyTrackers.heartbeatGain).toBe(0);
  });

  it('supports two separate dates in a single month without duplicating the shop souvenir', () => {
    const s = game();
    s.freeDateState.actionsLeftThisMonth = 2;
    const shop = (state: GameState) => performDateAction(state, 'xiaoxia', 'nanjing_west_shop');
    const one = applyDateMinigameResult(shop(s), 'xiaoxia', true);
    const two = applyDateMinigameResult(shop(one), 'xiaoxia', false, true);
    expect(two.romance.xiaoxia.giftedIds).toEqual(['limited_pin']);
    expect(two.freeDateState.history.map(row => row.minigame)).toEqual(['won', 'skipped']);
    expect(two.quests.monthlyTrackers.dates).toBe(2);
    expect(two.quests.monthlyTrackers.heartbeatGain).toBe(two.romance.xiaoxia.heartbeat);
  });
});
