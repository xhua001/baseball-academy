import type { Gender, Position } from '../engine/types';

export interface PlayerArtwork {
  id: string;
  title: string;
  gender: Gender;
  hairStyle: number;
  position: Position;
  ssr: boolean;
}

export const PLAYER_ARTWORK: readonly PlayerArtwork[] = [
  { id: 'p01', title: '双刀流王牌', gender: 'male', hairStyle: 0, position: 'P', ssr: true },
  { id: 'p02', title: '左腕弧线', gender: 'male', hairStyle: 1, position: 'P', ssr: false },
  { id: 'p03', title: '本垒铁壁', gender: 'male', hairStyle: 2, position: 'C', ssr: false },
  { id: 'p04', title: '长打蓄势', gender: 'male', hairStyle: 3, position: '1B', ssr: false },
  { id: 'p05', title: '快手中继', gender: 'male', hairStyle: 4, position: '2B', ssr: false },
  { id: 'p06', title: '三垒封锁', gender: 'male', hairStyle: 5, position: '3B', ssr: false },
  { id: 'p07', title: '游击穿针', gender: 'male', hairStyle: 6, position: 'SS', ssr: false },
  { id: 'p08', title: '追风接杀', gender: 'male', hairStyle: 7, position: 'CF', ssr: false },
  { id: 'p09', title: '深远回传', gender: 'male', hairStyle: 0, position: 'RF', ssr: false },
  { id: 'p10', title: '左翼强打', gender: 'male', hairStyle: 1, position: 'LF', ssr: false },
  { id: 'p11', title: '低肩投手', gender: 'male', hairStyle: 2, position: 'P', ssr: false },
  { id: 'p12', title: '指叉落点', gender: 'male', hairStyle: 3, position: 'P', ssr: false },
  { id: 'p13', title: '弧线盗垒', gender: 'male', hairStyle: 4, position: '2B', ssr: false },
  { id: 'p14', title: '本垒暗号', gender: 'male', hairStyle: 5, position: 'C', ssr: false },
  { id: 'p15', title: '逆光飞扑', gender: 'male', hairStyle: 6, position: 'LF', ssr: false },
  { id: 'p16', title: '一垒稳手', gender: 'male', hairStyle: 7, position: '1B', ssr: false },
  { id: 'p17', title: '最后一棒', gender: 'male', hairStyle: 0, position: 'RF', ssr: false },
  { id: 'p18', title: '界线救球', gender: 'male', hairStyle: 1, position: '3B', ssr: false },
  { id: 'p19', title: '诱打配球', gender: 'male', hairStyle: 2, position: 'C', ssr: false },
  { id: 'p20', title: '外野长传', gender: 'male', hairStyle: 3, position: 'CF', ssr: false },
  { id: 'p21', title: '截球转身', gender: 'male', hairStyle: 4, position: 'SS', ssr: false },
  { id: 'p22', title: '沉球压制', gender: 'male', hairStyle: 5, position: 'P', ssr: false },
  { id: 'p23', title: '短打突袭', gender: 'male', hairStyle: 6, position: 'LF', ssr: false },
  { id: 'p24', title: '中路穿越', gender: 'male', hairStyle: 7, position: '2B', ssr: false },
  { id: 'p25', title: '王牌接力', gender: 'male', hairStyle: 0, position: 'P', ssr: true },
  { id: 'p26', title: '垒间疾风', gender: 'male', hairStyle: 1, position: 'SS', ssr: false },
  { id: 'p27', title: '接杀预判', gender: 'male', hairStyle: 2, position: 'CF', ssr: false },
  { id: 'p28', title: '精准触击', gender: 'male', hairStyle: 3, position: '2B', ssr: false },
  { id: 'p29', title: '好球边角', gender: 'male', hairStyle: 4, position: 'P', ssr: false },
  { id: 'p30', title: '热区重炮', gender: 'male', hairStyle: 5, position: '1B', ssr: false },
  { id: 'p31', title: '外野飞线', gender: 'male', hairStyle: 6, position: 'RF', ssr: false },
  { id: 'p32', title: '三垒快反', gender: 'male', hairStyle: 7, position: '3B', ssr: false },
  { id: 'p33', title: '反手拦截', gender: 'male', hairStyle: 0, position: 'SS', ssr: false },
  { id: 'p34', title: '捕手指令', gender: 'male', hairStyle: 5, position: 'C', ssr: false },
  { id: 'p35', title: '冲垒安打', gender: 'male', hairStyle: 6, position: 'LF', ssr: false },
  { id: 'p36', title: '九局救援', gender: 'male', hairStyle: 7, position: 'P', ssr: false },
];

export function playerArtworkUrl(id: string): string {
  return `${import.meta.env.BASE_URL}assets/manga/players/${id}.webp?v=1.2`;
}
