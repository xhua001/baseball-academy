import { GameState, Player, TrainingPointType } from './types';
import { getEffectiveStats } from './protagonist';

export type TrainingPriority = 'primary' | 'secondary' | 'warning' | 'normal';

export interface TrainingAdvice {
  type: TrainingPointType;
  priority: TrainingPriority;
  badge: string;
  reason: string;
}

const makeNormal = (type: TrainingPointType): TrainingAdvice => ({
  type,
  priority: 'normal',
  badge: '',
  reason: '',
});

export function getTrainingRecommendations(
  player: Player,
  equipmentStars?: GameState['equipmentStars'],
  state?: GameState
): Record<TrainingPointType, TrainingAdvice> {
  const eff = getEffectiveStats(player, equipmentStars, state);
  const traits = new Set(player.traits);

  const map: Record<TrainingPointType, TrainingAdvice> = {
    batting: makeNormal('batting'),
    pitching: makeNormal('pitching'),
    stamina: makeNormal('stamina'),
    tactics: makeNormal('tactics'),
  };

  if (player.isTwoWay) {
    map.pitching = {
      type: 'pitching',
      priority: 'primary',
      badge: '★ 王牌推荐',
      reason: '双刀流王牌：强化先发球速与压制力',
    };
    map.batting = {
      type: 'batting',
      priority: 'primary',
      badge: '★ 强打推荐',
      reason: '双刀流强打：拉满力量与巧打火力',
    };
  } else if (player.position === 'P') {
    map.pitching = {
      type: 'pitching',
      priority: 'primary',
      badge: '★ 核心推荐',
      reason: '投手本职：强化球速、控球与变化球',
    };
    map.stamina = {
      type: 'stamina',
      priority: 'secondary',
      badge: '⚡ 进阶推荐',
      reason: '提升续航体力，支撑后半局稳健投球',
    };
  } else if (player.position === 'C') {
    map.tactics = {
      type: 'tactics',
      priority: 'primary',
      badge: '★ 指挥核心',
      reason: '捕手重守备、阻杀肩力与配球战术',
    };
    map.batting = {
      type: 'batting',
      priority: 'secondary',
      badge: '⚡ 火力补充',
      reason: '增强中下棒次安打与打点输出',
    };
  } else if (player.position === '1B' || player.position === '3B') {
    map.batting = {
      type: 'batting',
      priority: 'primary',
      badge: '★ 重炮核心',
      reason:
        eff.power >= eff.contact
          ? `发挥力量(${eff.power})优势，主攻强振与长打`
          : '角落内野主炮：优先堆高力量与巧打',
    };
    map.tactics = {
      type: 'tactics',
      priority: 'secondary',
      badge: '⚡ 守备补强',
      reason: '强化热线守备与传球稳定性',
    };
  } else if (player.position === '2B' || player.position === 'SS') {
    map.tactics = {
      type: 'tactics',
      priority: 'primary',
      badge: '★ 中线防线',
      reason: '二游防线核心：守备与双杀肩力优先',
    };
    if (eff.speed >= eff.power) {
      map.stamina = {
        type: 'stamina',
        priority: 'secondary',
        badge: '⚡ 机动快腿',
        reason: '发挥速度优势，强化跑垒与体能',
      };
    } else {
      map.batting = {
        type: 'batting',
        priority: 'secondary',
        badge: '⚡ 串联火力',
        reason: '提升巧打串联进攻棒次',
      };
    }
  } else {
    // LF / CF / RF
    map.batting = {
      type: 'batting',
      priority: 'primary',
      badge: '★ 外野火力',
      reason:
        eff.speed >= 72
          ? '外野快腿强打：兼顾巧打与安打推进'
          : '外野强打位：强化长打与安打效率',
    };
    map.stamina = {
      type: 'stamina',
      priority: 'secondary',
      badge: '⚡ 覆盖机动',
      reason: '扩大外野防守覆盖并提升跑垒速度',
    };
  }

  // Trait affinity refinements without disturbing numeric balance
  if (
    (traits.has('power_hitter') || traits.has('bases_loaded_king')) &&
    map.batting.priority === 'normal'
  ) {
    map.batting = {
      type: 'batting',
      priority: 'secondary',
      badge: '✨ 特技联动',
      reason: '已习得强打特技，补充打击放大输出',
    };
  } else if (traits.has('speedster') && map.stamina.priority === 'normal') {
    map.stamina = {
      type: 'stamina',
      priority: 'secondary',
      badge: '✨ 盗垒联动',
      reason: '搭配盗垒电光特技，拉满跑垒压迫感',
    };
  } else if (traits.has('gold_glove') && map.tactics.priority === 'normal') {
    map.tactics = {
      type: 'tactics',
      priority: 'secondary',
      badge: '✨ 铁壁联动',
      reason: '配合金手套特技，最大化守备/肩力',
    };
  }

  // Academic redline alert takes top visual urgency on tactics/study training
  if (eff.study < 55) {
    map.tactics = {
      type: 'tactics',
      priority: 'warning',
      badge: '⚠️ 防挂科优先',
      reason: `学力(${eff.study})低于安全线，建议优先补课避免考试禁赛`,
    };
  }

  return map;
}

export function getRecommendedTraits(
  player: Player,
  equipmentStars?: GameState['equipmentStars'],
  state?: GameState
): Record<string, string> {
  const eff = getEffectiveStats(player, equipmentStars, state);
  const owned = new Set(player.traits);
  const rec: Record<string, string> = {};

  const add = (id: string, reason: string) => {
    if (!owned.has(id)) {
      rec[id] = reason;
    }
  };

  if (player.position === 'P' || player.isTwoWay) {
    add('doctor_k', '契合投手：大幅提升三振率');
    add('iron_arm', '契合投手：降低投球体力消耗');
  }

  if (
    player.isTwoWay ||
    player.position === '1B' ||
    player.position === '3B' ||
    player.position === 'LF' ||
    player.position === 'RF' ||
    eff.power >= 68
  ) {
    add('power_hitter', '契合重炮：强振本垒打率大增');
    add('bases_loaded_king', '契合强打：得点圈火力爆发');
  }

  if (
    player.position === 'CF' ||
    player.position === 'SS' ||
    player.position === '2B' ||
    eff.speed >= 70
  ) {
    add('speedster', '契合快腿：盗垒与内野安打利器');
    add('spray_hitter', '契合巧打：提升安打串联率');
  }

  if (
    player.position === 'C' ||
    player.position === 'SS' ||
    player.position === '2B' ||
    eff.defense >= 65
  ) {
    add('gold_glove', '契合守备核心：守备失误归零');
  }

  if (eff.study < 60) {
    add('honor_student', '学力偏低推荐：杜绝挂科禁赛');
  }

  return rec;
}
