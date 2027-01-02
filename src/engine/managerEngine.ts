import { recordQuestProgress } from './questEngine';
import { GameState, ManagerState } from './types';
import { MANAGERS, MANAGER_GIFTS, MANAGER_MAP } from '../data/managers';

import { getHeroineActivePerks, heroineForManager } from './romanceEngine';

export function affectionToLevel(affection: number): 1 | 2 | 3 | 4 | 5 {
  if (affection >= 90) return 5;
  if (affection >= 65) return 4;
  if (affection >= 40) return 3;
  if (affection >= 20) return 2;
  return 1;
}

export function createInitialManagers(): Record<string, ManagerState> {
  const wishes: Record<string, string> = {
    xiaoxia: '在校运会中夺得总冠军（第1名）',
    zhiqiu: '让全队平均学力达到 65 分以上',
    yuzhi: '让学院声望达到 50 以上',
  };
  const out: Record<string, ManagerState> = {};
  for (const m of MANAGERS) {
    out[m.id] = {
      id: m.id,
      affection: m.id === 'xiaoxia' ? 12 : 8,
      level: 1,
      seenStoryLevels: [],
      giftedThisMonth: false,
      wishCompleted: false,
      wishText: wishes[m.id] || '赢下正式赛事冠军',
    };
  }
  return out;
}

export function addManagerAffection(
  state: GameState,
  managerId: string,
  amount: number
): { leveledUpTo: (2 | 3 | 4 | 5) | null } {
  const ms = state.managers[managerId];
  if (!ms) return { leveledUpTo: null };
  const oldLevel = ms.level;
  ms.affection = Math.min(100, Math.max(0, ms.affection + amount));
  const newLevel = affectionToLevel(ms.affection);
  ms.level = newLevel;
  const id = heroineForManager(managerId);
  if (id && state.romance[id].bondLevel < newLevel) {
    state.romance[id].bondLevel = newLevel;
  }

  if (newLevel > oldLevel && newLevel >= 2 && !ms.seenStoryLevels.includes(newLevel)) {
    return { leveledUpTo: newLevel as 2 | 3 | 4 | 5 };
  }
  return { leveledUpTo: null };
}

export function giveGiftToManager(
  state: GameState,
  managerId: string,
  giftId: string
): {
  ok: boolean;
  error?: string;
  gain: number;
  leveledUpTo: (2 | 3 | 4 | 5) | null;
} {
  const ms = state.managers[managerId];
  const gift = MANAGER_GIFTS.find((g) => g.id === giftId);
  if (!ms || !gift) {
    return { ok: false, error: '目标不存在', gain: 0, leveledUpTo: null };
  }
  if (ms.giftedThisMonth) {
    return { ok: false, error: '本月已经送过礼物啦，下个月再来吧！', gain: 0, leveledUpTo: null };
  }
  if (state.funds < gift.cost) {
    return { ok: false, error: '学院资金不足', gain: 0, leveledUpTo: null };
  }

  state.funds -= gift.cost;
  ms.giftedThisMonth = true;
  recordQuestProgress(state, { dates: 1 });
  const gain = gift.affectionMap[managerId] ?? 10;
  const { leveledUpTo } = addManagerAffection(state, managerId, gain);
  return { ok: true, gain, leveledUpTo };
}

export function getManagerPassiveBonuses(state: GameState): {
  fatigueRecoveryMult: number;
  trainingPointsMult: number;
  studyGrowthMult: number;
  tacticsPointsMult: number;
  incomeMult: number;
  reputationMult: number;
  sportsMeetBonusMult: number;
  canUseActiveSkill: boolean;
} {
  const xx = state.managers['xiaoxia'];
  const zq = state.managers['zhiqiu'];
  const yz = state.managers['yuzhi'];
  const active = state.managers[state.activeManagerId];

  return {
    fatigueRecoveryMult: Math.max(xx && xx.level >= 2 ? 1.2 : 1, getHeroineActivePerks(state, 'xiaoxia').multiplier),
    trainingPointsMult: xx && xx.level >= 2 ? 1.1 : 1.0,
    sportsMeetBonusMult: xx && xx.level >= 3 ? 1.25 : 1.0,
    studyGrowthMult: zq && zq.level >= 2 ? 1.3 : 1.0,
    tacticsPointsMult: zq && zq.level >= 3 ? 1.25 : 1.0,
    incomeMult: yz && yz.level >= 2 ? 1.25 : 1.0,
    reputationMult: yz && yz.level >= 3 ? 1.25 : 1.0,
    canUseActiveSkill: Boolean(active && active.level >= 4),
  };
}

export function checkManagerWishes(state: GameState): string[] {
  const completedNames: string[] = [];
  const zq = state.managers['zhiqiu'];
  if (zq && !zq.wishCompleted && state.roster.length > 0) {
    const avgStudy =
      state.roster.reduce((s, p) => s + p.stats.study, 0) / state.roster.length;
    if (avgStudy >= 65) {
      zq.wishCompleted = true;
      addManagerAffection(state, 'zhiqiu', 15);
      completedNames.push(MANAGER_MAP['zhiqiu'].name);
    }
  }

  const yz = state.managers['yuzhi'];
  if (yz && !yz.wishCompleted && state.reputation >= 50) {
    yz.wishCompleted = true;
    addManagerAffection(state, 'yuzhi', 15);
    completedNames.push(MANAGER_MAP['yuzhi'].name);
  }

  return completedNames;
}

export function getBestEndingManager(state: GameState): ManagerState | null {
  const candidates = Object.values(state.managers)
    .filter((m) => m.level >= 5)
    .sort((a, b) => b.affection - a.affection);
  if (candidates.length > 0) return candidates[0];

  // Fallback to highest Lv.3+ manager if none hit Lv.5
  const fallback = Object.values(state.managers)
    .filter((m) => m.level >= 3)
    .sort((a, b) => b.affection - a.affection);
  return fallback[0] || null;
}
