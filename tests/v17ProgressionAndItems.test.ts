import { describe, expect, it, vi } from 'vitest';
import { CONSUMABLES } from '../src/data/consumables';
import { getFacilityComboOpportunities } from '../src/engine/campusEngine';
import {
  allocateGrowthPoint,
  autoAllocateGrowthPoints,
  buyConsumable,
  getGrowthPointsForRarity,
  grantPlayerExp,
  useConsumableOnPlayer,
} from '../src/engine/progressionEngine';
import { createNewGameState } from '../src/engine/seasonEngine';
import { applyMatchRewards, createMatchState } from '../src/engine/matchEngine';
import { loadGameFromSlot, saveGameToSlot } from '../src/engine/saveManager';
import { RIVAL_SCHOOLS } from '../src/data/rivals';

const baseConfig = {
  name: '青空翼',
  gender: 'male' as const,
  position: 'SS' as const,
  appearance: {
    hairStyle: 1,
    hairColor: '#1f2947',
    eyeStyle: 0,
    accessory: 0,
    uniformId: 'classic_stripe',
  },
};

const loadNode = <T>(id: string): Promise<T> => import(/* @vite-ignore */ id) as Promise<T>;

describe('v1.7.0 Easter Egg Hint Removal, Build Combo Priority, EXP Growth & Consumables', () => {
  it('removes visible 华堂堂 Easter egg hint strings from TitleScreen and ProtagonistCreator', async () => {
    const fs = await loadNode<{ readFile: (p: string, e: 'utf8') => Promise<string> }>('node:fs/promises');
    const path = await loadNode<{ dirname: (p: string) => string; resolve: (...s: string[]) => string }>('node:path');
    const { fileURLToPath } = await loadNode<{ fileURLToPath: (u: string) => string }>('node:url');
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

    const titleText = await fs.readFile(path.resolve(root, 'src', 'components', 'TitleScreen.tsx'), 'utf8');
    const creatorText = await fs.readFile(path.resolve(root, 'src', 'components', 'ProtagonistCreator.tsx'), 'utf8');

    expect(titleText).not.toContain('神秘彩蛋');
    expect(creatorText).not.toContain('彩蛋：输入「华堂堂」');
  });

  it('detects ready-to-trigger combo facilities accurately in BuildModal helper', () => {
    const state = createNewGameState('青空棒球学院', baseConfig);
    // Starter campus already has tee_net, classroom, clubroom, vending_machine, sakura_tree, bullpen
    // Check that batting_cage or library or ramen_shop has combo synergy/ready opportunities
    const opps = ['batting_cage', 'library', 'ramen_shop', 'bench', 'radar_mound'].map((id) =>
      getFacilityComboOpportunities(state, id)
    );
    expect(opps.some((o) => o.priority === 'ready' || o.priority === 'synergy')).toBe(true);
  });

  it('grants rarity-scaled growth points on level-up (R=3, SR=5, SSR=8) and supports manual + auto allocation', () => {
    expect(getGrowthPointsForRarity('R')).toBe(3);
    expect(getGrowthPointsForRarity('SR')).toBe(5);
    expect(getGrowthPointsForRarity('SSR')).toBe(8);

    const state = createNewGameState('青空棒球学院', baseConfig);
    const pro = state.roster.find((p) => p.isProtagonist)!; // SR
    expect(pro.level).toBe(1);
    expect(pro.growthPoints).toBe(0);

    const res = grantPlayerExp(pro, 60); // Lv.1 -> Lv.2
    expect(res.levelsGained).toBe(1);
    expect(res.growthPointsGained).toBe(5);
    expect(pro.growthPoints).toBe(5);

    const powerBefore = pro.stats.power;
    expect(allocateGrowthPoint(pro, 'power').ok).toBe(true);
    expect(pro.stats.power).toBe(powerBefore + 1);
    expect(pro.growthPoints).toBe(4);

    const autoSpent = autoAllocateGrowthPoints(pro);
    expect(autoSpent).toBe(4);
    expect(pro.growthPoints).toBe(0);
  });

  it('supports buying, winning post-match drops, and using food/drinks for stats, traits, EXP, and R->SR->SSR rarity upgrades', () => {
    expect(CONSUMABLES.length).toBe(14);
    const state = createNewGameState('青空棒球学院', baseConfig);
    state.funds = 10000;
    const rPlayer = state.roster.find((p) => p.rarity === 'R') || state.roster[1];
    rPlayer.rarity = 'R';
    rPlayer.traits = [];
    rPlayer.fatigue = 30;

    // 1. Buy and use basic food (onigiri)
    const powBefore = rPlayer.stats.power;
    expect(buyConsumable(state, 'food_onigiri').ok).toBe(true);
    expect(useConsumableOnPlayer(state, rPlayer.id, 'food_onigiri').ok).toBe(true);
    expect(rPlayer.stats.power).toBe(powBefore + 2);
    expect(rPlayer.fatigue).toBe(20);

    // 2. Buy and use skill drink (steak bento -> guarantees power_hitter)
    expect(buyConsumable(state, 'skill_steak_bento').ok).toBe(true);
    expect(useConsumableOnPlayer(state, rPlayer.id, 'skill_steak_bento').ok).toBe(true);
    expect(rPlayer.traits).toContain('power_hitter');

    // 3. Upgrade R -> SR, then SR -> SSR
    expect(buyConsumable(state, 'rarity_sr_feast').ok).toBe(true);
    expect(useConsumableOnPlayer(state, rPlayer.id, 'rarity_sr_feast').ok).toBe(true);
    expect(rPlayer.rarity).toBe('SR');

    expect(buyConsumable(state, 'rarity_ssr_banquet').ok).toBe(true);
    expect(useConsumableOnPlayer(state, rPlayer.id, 'rarity_ssr_banquet').ok).toBe(true);
    expect(rPlayer.rarity).toBe('SSR');

    // After becoming SSR, level-up grants +8 growth points!
    const expRes = grantPlayerExp(rPlayer, 60);
    expect(expRes.levelsGained).toBe(1);
    expect(expRes.growthPointsGained).toBe(8);

    // 4. Winning a match drops at least 1 consumable into inventoryConsumables and grants EXP
    const rival = RIVAL_SCHOOLS.find((r) => r.tier === 'practice')!;
    const match = createMatchState(state, rival, 'practice', '掉落测试');
    match.finished = true;
    match.playerWon = true;
    match.playerScore = 5;
    match.rivalScore = 1;
    const reward = applyMatchRewards(state, match, 'early');
    expect(reward.droppedConsumables.length).toBeGreaterThanOrEqual(1);
    expect(state.inventoryConsumables[reward.droppedConsumables[0]]).toBeGreaterThanOrEqual(1);
  });

  it('migrates legacy saves missing inventoryConsumables and player level/exp/growthPoints', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    });

    const state = createNewGameState('旧档测试', baseConfig);
    const legacy = {
      ...state,
      roster: state.roster.map((p) => {
        const copy = { ...p } as Record<string, unknown>;
        delete copy.level;
        delete copy.exp;
        delete copy.growthPoints;
        return copy;
      }),
    } as Record<string, unknown>;
    delete legacy.inventoryConsumables;
    saveGameToSlot('slot3', legacy as unknown as typeof state);

    const loaded = loadGameFromSlot('slot3');
    expect(loaded).not.toBeNull();
    expect(loaded?.inventoryConsumables).toEqual({});
    expect(loaded?.roster.every((p) => p.level === 1 && p.exp === 0 && p.growthPoints === 0)).toBe(true);

    vi.unstubAllGlobals();
  });
});
