import { SCENARIOS } from '../data/questsAndScenarios';
import { GraduationYearbookModal } from './GraduationYearbookModal';
import { PRO_WORLD_TEAMS } from '../data/proWorldTeams';
import { useState } from 'react';
import { CUPS, getHonorWall, totalHonors, type CupId } from '../engine/honorWallStore';
import { AWARDS, isGrandSlam, isHomeAward } from '../engine/awardsEngine';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_CATEGORIES,
  LIMITED_UNIFORM_RULES,
  type AchievementCategory,
} from '../data/achievements';
import { claimAllAchievementRewards, evaluateAchievements } from '../engine/achievementEngine';
import type { GameState } from '../engine/types';
import { EXPEDITIONS } from '../data/expeditions';
import { EQUIPMENTS, UNIFORMS } from '../data/traits';
import './honors.css';
import './v51Social.css';

interface Props {
  state?: GameState;
  inherited?: string[];
  onClaimRewards?: (msg: string) => void;
  onClose: () => void;
}
const exhibits = ['冠军奖杯', '年度大赏', '探险与传家宝', '🎖️ 殿堂成就'];

export function HonorWallModal({ state, inherited, onClaimRewards, onClose }: Props) {
  const [tab, setTab] = useState(0);
  const [yearbook, setYearbook] = useState(false);
  const [achFilter, setAchFilter] = useState<'all' | AchievementCategory>('all');
  const [, setRefreshTick] = useState(0);
  if (state && yearbook) return <GraduationYearbookModal state={state} inherited={inherited} onClose={() => setYearbook(false)} />;
  const wall = getHonorWall(state, inherited);
  const achEval = evaluateAchievements(state, inherited);
  const unlockedSet = new Set(achEval.store.unlockedIds);
  const claimedSet = new Set(state?.claimedAchievementIds ?? []);
  const unclaimedCount = state
    ? achEval.store.unlockedIds.filter((id) => !claimedSet.has(id)).length
    : 0;
  const jerseys = wall.retiredJerseys.filter(j => !state || j.school === state.schoolName);
  const runs = [...new Set(wall.awards.map(a => a.run))].reverse();
  return <div className="modal-backdrop honors-backdrop" onClick={onClose}>
    <section className="modal-panel honors-panel" role="dialog" aria-modal="true" aria-label="学院荣誉墙" onClick={e => e.stopPropagation()}>
      <header>
        <h2>🏛️ 学院荣誉墙 · {totalHonors(wall)}</h2>
        {state && <button className="btn btn-sm" onClick={() => setYearbook(true)}>📖 毕业纪念册</button>}
        <button className="btn btn-sm" onClick={onClose}>关闭</button>
      </header>
      <nav aria-label="荣誉展区">
        {exhibits.map((label, i) =>
          <button key={label} aria-pressed={tab === i} onClick={() => setTab(i)}>{label}</button>)}
      </nav>
      <div className="modal-body" key={tab}>
        {tab === 0 && <>
          <h3>🏅 永久退役球衣 · {jerseys.length}{state && '/6'}</h3>
          {!jerseys.length && <p>在校友名册为综合 ≥90 或获年度大奖的毕业生退役球衣。</p>}
          <div className="honors-shelf">
            {jerseys.map(j => <article key={j.school + ':' + j.jerseyNumber} className="lit">
              <div>👕 #{j.jerseyNumber}</div><strong>{j.playerName} · {j.position}</strong>
              <small>{j.school} · 第 {j.retiredYear} 年</small><small>OVR {j.ovr} · {j.titleSummary}</small>
            </article>)}
          </div>
          <h3>💎 职业殿堂制霸{wall.legendTitleUnlocked && ' · 世界棒球传奇名校'}</h3>
          <div className="honors-shelf dynasty-diamonds">
            {PRO_WORLD_TEAMS.map((team, i) => {
              const lit = wall.proChallengeCleared.includes(team.id);
              return <article key={team.id} className={lit ? 'lit' : ''}>
                <div aria-hidden="true">{i === 3 ? '👑' : '💎'}</div>
                <strong>{team.name}</strong><small>{lit ? '已制霸' : '待挑战'}</small>
              </article>;
            })}
          </div>
          <h3>剧本毕业 · 最高挑战星级</h3>
          <div className="honors-shelf">
            {SCENARIOS.map(({ id, name }) => {
              const stars = wall.scenarioMastery[id];
              return <article key={id} className={stars === undefined ? '' : 'lit'}>
                <strong>{name}</strong><small>{stars === undefined ? '尚未毕业' : stars ? '★'.repeat(stars) : '已毕业'}</small>
              </article>;
            })}
          </div>
          {wall.scenarioBadges.length > 0 && <p>🏅 {wall.scenarioBadges.join(' · ')}</p>}
          <h3>校史冠军</h3>
          <div className="honors-shelf">
            {(Object.keys(CUPS) as CupId[]).map(id => {
              const wins = wall.cups.filter(c => c.id === id);
              const recent = wins.at(-1);
              return <article className={recent ? 'lit' : ''} key={id}>
                <div className="honors-cup">🏆</div>
                <strong>{CUPS[id]}</strong>
                <small>{recent ? `夺冠 ${wins.length} 次 · 最近第 ${recent.year} 学年` : '尚未夺冠'}</small>
              </article>;
            })}
          </div>
          <p>全明星本垒打大赛中当选全明星 MVP 即可点亮奖杯。</p>
        </>}
        {tab === 1 && (runs.length ? runs.map((run, idx) => {
          const records = wall.awards.filter(a => a.run === run);
          return <section key={run}>
            <h3>{records[0].school} · 第 {runs.length - idx} 段校史</h3>
            {[...new Set(records.map(a => a.year))].sort((a, b) => a - b).map(year => {
              const yearAwards = records.filter(a => a.year === year);
              return yearAwards.length ? <div key={year} className="honors-year">
                <h4>第 {year} 届</h4>
                {yearAwards.map(a => {
                  const slam = isHomeAward(a) && isGrandSlam({ awards: records.filter(b => b.playerId === a.playerId) });
                  return <div key={a.id} className="honors-row">
                    <b>{AWARDS[a.id].label}</b>
                    <span>{a.name}{slam && <strong> · 传奇满贯状元</strong>}
                      {a.rivalId && <small className="honors-rival">⚔️ 一生之敌 · 不可挖角</small>}</span>
                    <span>{!a.vacant && `${a.score} 分`}</span>
                    <span>{a.data}</span>
                  </div>;
                })}
              </div> : null;
            })}
          </section>;
        }) : <p>每学年八月末揭晓五项年度大奖，获奖名单将永久陈列于此。</p>)}
        {tab === 2 && <>
          <h3>野外探险 · 历史最高探索度</h3>
          <div className="honors-shelf">
            {EXPEDITIONS.map(area => {
              const progress = wall.progress[area.id] ?? 0;
              return <article className={progress === 100 ? 'lit' : ''} key={area.id}>
                <b>{area.icon} {area.name}</b>
                <small>{progress === 100 && '🥇 制霸 '}{progress}%</small>
              </article>;
            })}
          </div>
          <h3>传奇传家宝</h3>
          <div className="honors-shelf">
            {EQUIPMENTS.filter(e => e.legendarySkill).map(e => {
              const lit = wall.heirlooms.includes(e.id);
              return <article className={lit ? 'lit' : ''} key={e.id}>
                <b>{e.name}</b><small>{lit ? '🌟' : '🔒'} {e.legendarySkill}</small>
              </article>;
            })}
          </div>
          <h3>校史个人生涯纪录</h3>
          <p>本垒打　{wall.hr ? wall.hr.name + ' · ' + wall.hr.score + ' 支' : '待刷新'}</p>
          <p>三振　{wall.strikeouts ? wall.strikeouts.name + ' · ' + wall.strikeouts.score + ' 次' : '待刷新'}</p>
        </>}
        {tab === 3 && <>
          <div className="ach-summary">
            <div>
              <strong>🎖️ 殿堂成就进度：{achEval.store.unlockedIds.length} / {ACHIEVEMENTS.length}</strong>
              <div style={{ fontSize: 11.5, color: '#fde68a' }}>
                累计成就积分：{achEval.totalPoints} 分 · 已解锁限定战袍：{achEval.unlockedUniformIds.length} / {LIMITED_UNIFORM_RULES.length} 套
              </div>
            </div>
            {state && unclaimedCount > 0 && (
              <button
                className="btn btn-sm btn-gold"
                onClick={() => {
                  const res = claimAllAchievementRewards(state);
                  setRefreshTick((t) => t + 1);
                  if (res.claimedCount > 0) {
                    onClaimRewards?.(
                      `🎖️ 领取 ${res.claimedCount} 项成就奖赏：资金 +¥${res.funds}、锻造石 +${res.forge}、声望 +${res.reputation}！`
                    );
                  }
                }}
              >
                🎁 一键领取 {unclaimedCount} 项奖赏
              </button>
            )}
          </div>

          <h3>👕 成就限定战袍解锁进度</h3>
          <div className="ach-uniform-strip">
            {LIMITED_UNIFORM_RULES.map((rule) => {
              const uni = UNIFORMS.find((u) => u.id === rule.uniformId);
              const lit = achEval.unlockedUniformIds.includes(rule.uniformId);
              return (
                <div key={rule.uniformId} className={`ach-uniform-card ${lit ? 'lit' : ''}`}>
                  <span
                    className="ach-swatch"
                    style={{
                      background: uni
                        ? `linear-gradient(135deg, ${uni.primary} 45%, ${uni.secondary} 45%, ${uni.secondary} 80%, ${uni.accent} 80%)`
                        : '#334155',
                    }}
                  />
                  <div>
                    <b>{lit ? '✅ ' : '🔒 '}{uni?.name ?? rule.uniformId}</b>
                    <div style={{ fontSize: 10.5, color: '#cbd5e1' }}>{rule.label}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="ach-filters">
            <button
              type="button"
              className={achFilter === 'all' ? 'active' : ''}
              onClick={() => setAchFilter('all')}
            >
              全部 ({ACHIEVEMENTS.length})
            </button>
            {(Object.keys(ACHIEVEMENT_CATEGORIES) as AchievementCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                className={achFilter === cat ? 'active' : ''}
                onClick={() => setAchFilter(cat)}
              >
                {ACHIEVEMENT_CATEGORIES[cat]}
              </button>
            ))}
          </div>

          <div className="ach-grid">
            {ACHIEVEMENTS.filter((a) => achFilter === 'all' || a.category === achFilter).map((ach) => {
              const lit = unlockedSet.has(ach.id);
              const claimed = claimedSet.has(ach.id);
              return (
                <article key={ach.id} className={`ach-card ${lit ? 'lit' : ''}`}>
                  <div className="ach-icon" aria-hidden="true">{lit ? ach.icon : '🔒'}</div>
                  <div className="ach-meta">
                    <b>{ach.title}</b>
                    <small>{ach.description}</small>
                    <span className="ach-pts">
                      +{ach.points}分 · 奖 ¥{ach.rewardFunds} / 🪨{ach.rewardForge} / ⭐{ach.rewardRep}
                      {lit && state ? (claimed ? ' · 已领' : ' · 可领！') : ''}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </>}
      </div>
    </section>
  </div>;
}
