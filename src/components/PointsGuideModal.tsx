import { getAlumniMonthlyBonus } from '../engine/dynastyEngine';
import React from 'react';
import { GameState, TrainingPointType } from '../engine/types';
import { FACILITIES } from '../data/facilities';
import { RIVAL_SCHOOLS } from '../data/rivals';
import { estimateMonthlyPoints } from '../engine/seasonEngine';

export const POINT_TYPE_META: Record<
  TrainingPointType,
  {
    icon: string;
    short: string;
    name: string;
    color: string;
    bg: string;
    border: string;
    quickTip: string;
  }
> = {
  batting: {
    icon: '🏏',
    short: '打',
    name: '打击点数',
    color: '#dc2626',
    bg: '#fef2f2',
    border: '#fca5a5',
    quickTip: '建造打击笼/T座网，或约战练习赛获取打击点数',
  },
  pitching: {
    icon: '⚾',
    short: '投',
    name: '投球点数',
    color: '#2563eb',
    bg: '#eff6ff',
    border: '#93c5fd',
    quickTip: '建造牛棚/测速投手丘，或约战练习赛获取投球点数',
  },
  stamina: {
    icon: '🏃',
    short: '体',
    name: '体能点数',
    color: '#16a34a',
    bg: '#f0fdf4',
    border: '#86efac',
    quickTip: '建造跑道/健身房，或参加 4 月校运会获取体能点数',
  },
  tactics: {
    icon: '📚',
    short: '战',
    name: '战术点数',
    color: '#7c3aed',
    bg: '#f5f3ff',
    border: '#c4b5fd',
    quickTip: '建造教室/录像室/图书馆，或通过比赛与经理加成获取',
  },
};

export const ALL_POINT_TYPES: TrainingPointType[] = [
  'batting',
  'pitching',
  'stamina',
  'tactics',
];

export const PointsGuideModal: React.FC<{
  state: GameState;
  focusType?: TrainingPointType | null;
  onClose: () => void;
}> = ({ state, focusType, onClose }) => {
  const coaches = getAlumniMonthlyBonus(state);
  const monthlyEst = estimateMonthlyPoints(state);
  const builtDefIds = new Set(state.facilities.map((f) => f.defId));
  const practiceRivals = RIVAL_SCHOOLS.filter((r) => r.tier === 'practice');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ background: 'linear-gradient(90deg, #0f2942, #1d4ed8)' }}>
          <h2>📊 训练与技能点数来源明细</h2>
          <button className="btn btn-sm btn-light" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            className="item-card"
            style={{ background: '#eff6ff', borderColor: '#93c5fd', fontSize: 12, lineHeight: 1.5 }}
          >
            <div>
              <b>💡 点数用途：</b>4 类点数用于给球员执行 <b>🔥 专项特训（每次 15 点）</b> 与学习{' '}
              <b>📖 特技秘籍（20~80 点）</b>。
            </div>
            <div>
              <b>📈 核心获取途径：</b>
              ① 每月自动结算（校园训练/学业设施产出 × 经理人加成） · ② 约战校际练习赛 & 官方大赛胜负奖励 · ③ 4 月校运会名次奖励（体能点数） · ④ 校园随机事件。
            </div>
          </div>

          {coaches.exp > 0 && <b>校友月度加成已计入预估 · 打击 +{coaches.points.batting} · 投球 +{coaches.points.pitching}
            {' '}· 战术 +{coaches.points.tactics} · 全员 EXP +{coaches.exp}</b>}
          <div className="points-guide-grid">
            {ALL_POINT_TYPES.map((pt) => {
              const meta = POINT_TYPE_META[pt];
              const isFocused = focusType === pt;
              const topFacilities = FACILITIES.filter((f) => (f.pointOutput[pt] ?? 0) > 0)
                .sort((a, b) => (b.pointOutput[pt] ?? 0) - (a.pointOutput[pt] ?? 0))
                .slice(0, 4);
              const matchingRivals = practiceRivals
                .filter((r) => (r.rewardPoints[pt] ?? 0) > 0)
                .sort((a, b) => (b.rewardPoints[pt] ?? 0) - (a.rewardPoints[pt] ?? 0))
                .slice(0, 3);

              return (
                <div
                  key={pt}
                  className="item-card"
                  style={{
                    background: meta.bg,
                    borderColor: isFocused ? meta.color : meta.border,
                    borderWidth: isFocused ? 2.5 : 1.5,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 900, fontSize: 14, color: meta.color }}>
                      {meta.icon} {meta.name}
                    </span>
                    <span className="badge" style={{ background: meta.color, color: '#fff' }}>
                      当前 {state.points[pt]} · 预计 +{monthlyEst[pt]}/月
                    </span>
                  </div>

                  <div style={{ fontSize: 11, color: '#334155' }}>
                    <b>🏗️ 推荐建筑：</b>
                    {topFacilities
                      .map(
                        (f) =>
                          `${f.name}(+${f.pointOutput[pt]}${builtDefIds.has(f.id) ? '✓已建' : ''})`
                      )
                      .join('、')}
                  </div>

                  <div style={{ fontSize: 11, color: '#334155' }}>
                    <b>⚾ 推荐练习赛：</b>
                    {matchingRivals.length > 0
                      ? matchingRivals
                          .map((r) => `${r.name}(+${r.rewardPoints[pt]})`)
                          .join('、')
                      : '参加官方大赛与随机事件获取'}
                  </div>

                  {pt === 'stamina' && (
                    <div style={{ fontSize: 11, color: '#15803d', fontWeight: 700 }}>
                      🏃 额外来源：每年 4 月校运会名次可一次性获得大量体能点数！
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
