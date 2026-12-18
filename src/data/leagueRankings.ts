import { RIVAL_SCHOOLS } from './rivals';

export const HOME_ID = 'home';
export const ALL_STAR_MONTH = 6;
export const MVP_SCORE = 70;
export const DERBY_PITCHES = [
  { label: '直球', target: 0.64, duration: 1900 },
  { label: '变速球', target: 0.76, duration: 2300 },
  { label: '滑球', target: 0.52, duration: 1800 },
  { label: '曲球', target: 0.71, duration: 1600 },
  { label: '高速直球', target: 0.6, duration: 1350 },
] as const;

export interface SchoolRanking {
  id: string;
  name: string;
  region: string;
  points: number;
}

// The host takes the last qualifying berth. Keep the strongest 63 visiting schools.
const visitors = [...RIVAL_SCHOOLS].sort((a, b) => b.teamRating - a.teamRating).slice(0, 63);

export function buildRankingSeeds(schoolName: string): SchoolRanking[] {
  return [
    ...visitors.map((school, index) => ({
      id: school.id, name: school.name,
      region: school.region.replace(/^T\d+ · /, ''),
      points: 810 - index * 10,
    })),
    { id: HOME_ID, name: schoolName, region: '上海市·华东', points: 255 },
  ];
}
