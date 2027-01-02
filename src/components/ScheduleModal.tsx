import { scenarioOpponent, adjustIncome } from '../engine/scenarioEngine';
import { RivalBadge } from './RivalBadge';
import React, { useMemo, useState } from 'react';
import {
  GameState,
  MatchTournamentType,
  MonthPeriod,
  RivalSchoolDef,
  TrainingPointType,
} from '../engine/types';
import { PRACTICE_RIVAL_COUNT, RIVAL_SCHOOLS } from '../data/rivals';
import {
  PERIOD_META,
  academicMonthIndex,
  cancelScheduledMatch,
  getScheduledMatchForSlot,
  getScheduledMatchesForMonth,
  isSlotBlockedByOfficialEvent,
  schedulePracticeMatch,
} from '../engine/seasonEngine';
import { POINT_TYPE_META } from './PointsGuideModal';
import { audioEngine } from '../engine/audioEngine';

const ACADEMIC_MONTHS = [9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8];
const PERIODS: MonthPeriod[] = ['early', 'mid', 'late'];

function getOfficialBadges(month: number): string[] {
  const list: string[] = [];
  if (month === 4) list.push('🏃 校运会(上旬)');
  if (month === 5) list.push('🌸 全国春季锦标赛(5轮)');
  if (month === 11) list.push('📝 期中考试');
  if (month === 8) list.push('☀️ 全国夏季总决赛(5轮)', '🏅 年度大赏');
  if (month === 10) list.push('🎆 国庆杯（整月）');
  if (month === 1) list.push('🎍 新年全国杯（整月）');
  if (month === 6) list.push('📝 期末考试', '⭐ 全明星周末');
  return list;
}

export interface ScheduleBoardProps {
  state: GameState;
  onUpdateState: () => void;
  onStartMatch: (
    rival: RivalSchoolDef,
    tournament: MatchTournamentType,
    roundName: string,
    period?: MonthPeriod
  ) => void;
  onNotify?: (msg: string) => void;
}

export const ScheduleBoard: React.FC<ScheduleBoardProps> = ({
  state,
  onUpdateState,
  onStartMatch,
  onNotify,
}) => {
  const defeatedSet = useMemo(
    () => new Set(state.defeatedPracticeRivalIds || []),
    [state.defeatedPracticeRivalIds]
  );

  const practiceRivals = useMemo(
    () => RIVAL_SCHOOLS.filter((r) => r.tier === 'practice'),
    []
  );

  const [viewYear, setViewYear] = useState<number>(state.year);
  const [selectedMonth, setSelectedMonth] = useState<number>(state.month);
  const [period, setPeriod] = useState<MonthPeriod>(() =>
    state.month === 4 ? 'mid' : 'early'
  );
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [showDefeated, setShowDefeated] = useState(false);

  const existingForSlot = getScheduledMatchForSlot(state, viewYear, selectedMonth, period);
  const firstAvailableRival = useMemo(
    () => practiceRivals.find((r) => !defeatedSet.has(r.id)) || practiceRivals[0],
    [practiceRivals, defeatedSet]
  );
  const [rivalId, setRivalId] = useState<string>(
    existingForSlot?.rivalId ?? firstAvailableRival?.id ?? ''
  );

  const filteredRivals = useMemo(() => {
    return practiceRivals.filter((r) => {
      if (!showDefeated && defeatedSet.has(r.id)) return false;
      if (tierFilter !== 'ALL' && !r.region.startsWith(tierFilter)) return false;
      return true;
    });
  }, [practiceRivals, defeatedSet, showDefeated, tierFilter]);

  const curIdx = academicMonthIndex(state.year, state.month);
  const selIdx = academicMonthIndex(viewYear, selectedMonth);
  const isPastMonth = selIdx < curIdx;
  const isCurrentMonth = selIdx === curIdx;
  const slotBlockReason = isSlotBlockedByOfficialEvent(selectedMonth, period);
  const slotCompleted =
    isCurrentMonth && (state.completedPeriodsThisMonth || []).includes(period);

  const handleSelectMonth = (m: number) => {
    audioEngine.playSfx('click');
    setSelectedMonth(m);
    const defaultP: MonthPeriod = m === 4 ? 'mid' : m === 10 ? 'early' : period;
    setPeriod(defaultP);
    const ex = getScheduledMatchForSlot(state, viewYear, m, defaultP);
    if (ex) setRivalId(ex.rivalId);
  };

  const handleSelectPeriod = (p: MonthPeriod) => {
    audioEngine.playSfx('click');
    setPeriod(p);
    const ex = getScheduledMatchForSlot(state, viewYear, selectedMonth, p);
    if (ex) setRivalId(ex.rivalId);
  };

  const handleConfirmSchedule = () => {
    const res = schedulePracticeMatch(state, viewYear, selectedMonth, period, rivalId);
    if (res.ok) {
      audioEngine.playSfx('click');
      onUpdateState();
      const rival = practiceRivals.find((r) => r.id === rivalId);
      onNotify?.(
        `📅 已预约第${viewYear}学年 ${selectedMonth}月${PERIOD_META[period].label} 对战【${rival?.name ?? ''}】！`
      );
    } else if (res.error) {
      onNotify?.(res.error);
    }
  };

  const handleCancelSchedule = () => {
    if (cancelScheduledMatch(state, viewYear, selectedMonth, period)) {
      audioEngine.playSfx('click');
      onUpdateState();
      onNotify?.(`已取消第${viewYear}学年 ${selectedMonth}月${PERIOD_META[period].label} 的预约。`);
    }
  };

  const selectedRival = practiceRivals.find((r) => r.id === rivalId) || firstAvailableRival;

  return (
    <div className="schedule-board">
      <div className="schedule-year-bar">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(state.year > 3 ? [state.year, state.year + 1, state.year + 2] : [1, 2, 3]).map((y) => (
            <button
              key={y}
              type="button"
              className={`tab-btn ${viewYear === y ? 'active' : ''}`}
              onClick={() => setViewYear(y)}
            >
              第{y}学年 {state.year === y ? '(当前)' : ''}
            </button>
          ))}
        </div>
        <span className="badge badge-ssr">
          🏆 练习赛制霸：{defeatedSet.size} / {PRACTICE_RIVAL_COUNT} 校（练兵刷 EXP+35% & 锻造素材，招揽仅限四大全国赛！）
        </span>
      </div>

      {/* 12 Academic Months Calendar Grid (Up to 3 Practice Slots per Non-Koshien Month) */}
      <div className="schedule-grid">
        {ACADEMIC_MONTHS.map((m) => {
          const idx = academicMonthIndex(viewYear, m);
          const isPast = idx < curIdx;
          const isCur = idx === curIdx;
          const isSel = selectedMonth === m;
          const officialBadges = getOfficialBadges(m);
          const monthMatches = getScheduledMatchesForMonth(state, viewYear, m);

          return (
            <button
              key={m}
              type="button"
              onClick={() => handleSelectMonth(m)}
              className={`schedule-month-card ${isPast ? 'is-past' : ''} ${
                isCur ? 'is-current' : ''
              } ${isSel ? 'is-selected' : ''} ${monthMatches.length > 0 ? 'has-schedule' : ''}`}
            >
              <div className="schedule-month-head">
                <b>{m}月</b>
                <span className="schedule-month-status">
                  {m === 5 || m === 8 || m === 10 || m === 1 ? '全国赛' : isCur ? '本月' : isPast ? '已过' : '3旬可约'}
                </span>
              </div>

              {officialBadges.length > 0 && (
                <div className="schedule-official-list">
                  {officialBadges.map((b) => (
                    <span key={b} className="schedule-official-pill">
                      {b}
                    </span>
                  ))}
                </div>
              )}

              {monthMatches.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {monthMatches.map((sm) => {
                    const rv = RIVAL_SCHOOLS.find((r) => r.id === sm.rivalId);
                    return (
                      <div key={sm.id} className="schedule-booked-tag">
                        <span>
                          {PERIOD_META[sm.period].label[0]}·{rv?.name ?? ''}
                          {sm.status === 'completed' ? ' ✓' : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                m !== 5 &&
                m !== 8 && (
                  <div className="schedule-empty-hint">
                    {isPast ? '—' : '+ 上/中/下旬可约'}
                  </div>
                )
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Month & Period Reservation Panel */}
      <div className="item-card schedule-editor-card">
        <div className="schedule-editor-head">
          <span>
            <b>
              第{viewYear}学年 {selectedMonth}月
            </b>{' '}
            · 上/中/下旬独立约战设置
          </span>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            {(['ALL', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6'] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                className={`tab-btn ${tierFilter === tf ? 'active' : ''}`}
                style={{ padding: '2px 8px', fontSize: 10.5 }}
                onClick={() => setTierFilter(tf)}
              >
                {tf === 'ALL' ? '全梯队' : tf}
              </button>
            ))}
            <label style={{ fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <input
                type="checkbox"
                checked={showDefeated}
                onChange={(e) => setShowDefeated(e.target.checked)}
              />
              显示已制霸
            </label>
          </div>
        </div>

        <div className="schedule-editor-row">
          <span className="schedule-editor-label">对战旬位：</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {PERIODS.map((p) => {
              const booked = getScheduledMatchForSlot(state, viewYear, selectedMonth, p);
              const done = isCurrentMonth && (state.completedPeriodsThisMonth || []).includes(p);
              return (
                <button
                  key={p}
                  type="button"
                  className={`tab-btn ${period === p ? 'active' : ''}`}
                  onClick={() => handleSelectPeriod(p)}
                >
                  {selectedMonth}月{PERIOD_META[p].label}（{PERIOD_META[p].dayLabel}）
                  {done ? ' ✓已赛' : booked ? ' 📅已约' : ''}
                </button>
              );
            })}
          </div>
        </div>

        {slotBlockReason ? (
          <div style={{ fontSize: 12, color: '#92400e', fontWeight: 700 }}>
            🏆 {slotBlockReason}
          </div>
        ) : isPastMonth ? (
          <div style={{ fontSize: 12, color: '#64748b' }}>
            该月份已结束，请选择本月或后续月份预约练习赛。
          </div>
        ) : (
          <>
            <div className="schedule-editor-row">
              <span className="schedule-editor-label">预约球队：</span>
              <div className="schedule-rival-list" style={{ maxHeight: 132, overflowY: 'auto' }}>
                {filteredRivals.map((r) => {
                  const isDefeated = defeatedSet.has(r.id);
                  const ptSummary = (Object.entries(r.rewardPoints) as [TrainingPointType, number][])
                    .filter(([, v]) => v > 0)
                    .map(([k, v]) => `${POINT_TYPE_META[k].icon}${POINT_TYPE_META[k].short}+${v}`)
                    .join(' ');
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={isDefeated}
                      className={`schedule-rival-chip ${rivalId === r.id ? 'is-active' : ''} ${
                        isDefeated ? 'is-defeated' : ''
                      }`}
                      onClick={() => setRivalId(r.id)}
                    >
                      <b>
                        {isDefeated ? '🏆 ' : ''}
                        {r.name} <small style={{ color: '#64748b' }}>({r.region})</small> <RivalBadge school={r.id} />
                      </b>
                      <span>
                        战力{scenarioOpponent(state, r).teamRating} · {scenarioOpponent(state, r).aceVelocity}km · ¥{adjustIncome(state, r.rewardFunds)} · {ptSummary}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="schedule-editor-actions">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={slotCompleted || !selectedRival || defeatedSet.has(selectedRival.id)}
                onClick={handleConfirmSchedule}
              >
                {existingForSlot?.status === 'scheduled' ? '✅ 更新本旬预约' : '✅ 确认本旬预约'}
              </button>

              {existingForSlot?.status === 'scheduled' && (
                <button
                  type="button"
                  className="btn btn-sm btn-light"
                  onClick={handleCancelSchedule}
                >
                  🗑️ 取消本旬预约
                </button>
              )}

              {isCurrentMonth &&
                !slotCompleted &&
                selectedRival &&
                !defeatedSet.has(selectedRival.id) && (
                  <button
                    type="button"
                    className="btn btn-sm btn-accent"
                    onClick={() =>
                      onStartMatch(
                        selectedRival,
                        'practice',
                        `预约练习赛 · ${selectedRival.name}`,
                        period
                      )
                    }
                  >
                    🔥 立即开赛（{selectedRival.name}）
                  </button>
                )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export const ScheduleModal: React.FC<ScheduleBoardProps & { onClose: () => void }> = ({
  onClose,
  ...props
}) => (
  <div className="modal-backdrop" onClick={onClose}>
    <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
      <div className="modal-header" style={{ background: 'linear-gradient(90deg, #0f766e, #0284c7)' }}>
        <h2>📅 学院年度赛事日程表（上/中/下旬约战 · 48校不重复制霸）</h2>
        <button className="btn btn-sm btn-light" onClick={onClose}>
          关闭
        </button>
      </div>
      <div className="modal-body">
        <ScheduleBoard {...props} />
      </div>
    </div>
  </div>
);
