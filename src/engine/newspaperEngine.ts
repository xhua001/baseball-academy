import type { GameState } from './types';

const columns = {
  awards: '红毯尽头，他们对着镜头举起奖杯。回校的车上，大家却抢着翻看春天输掉那一场的记分册。',
  expedition: '按下快门时，他们已经把最后一段山路踩成了一条通向球场的小径。',
  championship: '捧杯的照片只拍了一秒。底片里，还有他们每天收完球才走的背影。',
  derby: '第五球落地，看台上的孩子还举着手套。明年的打席，也许就轮到他们了。',
  big_win: '我把镜头从记分牌移开，正好拍到替补席上那一排举起的手。',
  no_hitter: '安打栏那一个零，投手写了一半，身后的手套写完了另一半。',
  confession: '这次我没有按下快门。毕业那天的那句话，留给两个人记得就好。',
};

export type IssueKind = keyof typeof columns;
export interface NewspaperIssue {
  number: number;
  year: number;
  month: number;
  kind: IssueKind;
  headline: string;
  summary: string;
  heroName?: string;
  quote: string;
}

export function isNewspaperIssue(issue: NewspaperIssue) {
  return !!issue && Object.hasOwn(columns, issue.kind) &&
    Number.isInteger(issue.number) && issue.number > 0 &&
    Number.isInteger(issue.year) && issue.year > 0 &&
    Number.isInteger(issue.month) && issue.month >= 1 && issue.month <= 12 &&
    [issue.headline, issue.summary, issue.quote].every(value => typeof value === 'string') &&
    (issue.heroName === undefined || typeof issue.heroName === 'string');
}

export function recordNewspaperIssue(state: GameState, kind: IssueKind, headline: string,
  summary: string, heroName?: string): GameState {
  const { issues } = state.v4Gameplay;
  const issue: NewspaperIssue = {
    number: (issues[0]?.number ?? 0) + 1, year: state.year, month: state.month,
    kind, headline, summary, ...(heroName ? { heroName } : {}), quote: columns[kind],
  };
  return { ...state, v4Gameplay: { ...state.v4Gameplay, issues: [issue, ...issues] } };
}
