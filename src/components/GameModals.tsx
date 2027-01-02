import { PersonalityBadge } from './LockerSkitModal';
import { GraduationYearbookModal } from './GraduationYearbookModal';
import { scenarioOpponent, adjustIncome, getScenarioScoreMultiplier } from '../engine/scenarioEngine';
import { IS_TAPTAP } from '../channel';
import { TrialLegalLinks } from './TrialPrivacy';
import { TrialBackupPanel } from './TrialBackupPanel';
import { getTrainingFatigue, getShopCost } from '../engine/coachTalentEngine';
import { RivalBadge } from './RivalBadge';
import React, { useState } from 'react';
import {
  FacilityCategory,
  GameSettings,
  GameState,
  MatchTournamentType,
  MonthPeriod,
  PendingEventModal,
  PlayerStats,
  RivalSchoolDef,
  TrainingPointType,
} from '../engine/types';
import { HEROINES, HEROINE_IDS } from '../data/heroinesV4';
import { chosenHeroine, evaluateGraduationEndings } from '../engine/romanceEngine';
import { FACILITIES, FACILITY_MAP } from '../data/facilities';
import { COMBOS } from '../data/combos';
import { CONSUMABLES, CONSUMABLE_MAP } from '../data/consumables';
import { MANAGERS, MANAGER_GIFTS, MANAGER_MAP } from '../data/managers';
import { PRACTICE_RIVAL_COUNT, RIVAL_SCHOOLS } from '../data/rivals';
import { AwardBadges } from './AnnualAwardsModal';
import { EquipmentPanel } from './EquipmentPanel';
import { EQUIPMENTS, HEIRLOOM_BY_HEROINE, TRAINING_PRESETS, TRAITS, UNIFORMS } from '../data/traits';
import { LIMITED_UNIFORM_RULES } from '../data/achievements';
import { isUniformUnlocked } from '../engine/achievementEngine';
import {
  MEMORIAL_CGS,
  generateProDraftReport,
  unlockMemorialCg,
} from '../engine/v3MinigamesEngine';
import { COMBO_MAP } from '../data/combos';
import { facilityArtUrl } from '../renderer/campusArt';
import { findOptimalFacilityPlacement, getFacilityComboOpportunities, isFacilityLimitReached } from '../engine/campusEngine';
import {
  MAX_PLAYER_LEVEL,
  allocateGrowthPoint,
  autoAllocateGrowthPoints,
  buyConsumable,
  getExpToNextLevel,
  getGrowthPointsForRarity,
  useConsumableOnPlayer,
} from '../engine/progressionEngine';
import {
  getEffectiveStats,
  getPlayerOverall,
} from '../engine/protagonist';
import {
  getRecommendedTraits,
  getTrainingRecommendations,
  TrainingPriority,
} from '../engine/trainingAdvice';
import { getCurrentKoshienRival, getTournamentForMonth } from '../engine/seasonEngine';
import { SaveSlotId, SaveSlotMeta } from '../engine/saveManager';
import { PlayerGallery } from './PlayerGallery';
import { FieldLineupBoard } from './FieldLineupBoard';
import { PITCH_ARSENAL } from '../data/pitches';
import { BREAKTHROUGH_MAP } from '../data/breakthroughs';
import {
  MAX_STAR,
  claimBreakthroughReward,
  getTraitStars,
  learnOrUpgradePitch,
  getPitchCost,
  syncPlayerBreakthroughProgress,
} from '../engine/depthProgressionEngine';
import { ALL_POINT_TYPES, POINT_TYPE_META } from './PointsGuideModal';
import { ScheduleBoard } from './ScheduleModal';
import {
  ManagerPortrait,
  PlayerAvatar,
  CampusLook,
  ScenicBaseballBg,
} from '../renderer/animeArt';

/* ===================== 1. BUILD MODAL ===================== */
export const BuildModal: React.FC<{
  state: GameState;
  onSelectBuild: (defId: string, auto: boolean) => void;
  onExpandCampus: () => void;
  onClose: () => void;
}> = ({ state, onSelectBuild, onExpandCampus, onClose }) => {
  const [cat, setCat] = useState<FacilityCategory>('training');
  const [auto, setAuto] = useState(true);
  const priorityOrder = { ready: 0, synergy: 1, none: 2 } as const;
  const list = FACILITIES.filter((f) => f.category === cat)
    .map(f => {
      const spot = findOptimalFacilityPlacement(state, f.id);
      const potential = getFacilityComboOpportunities(state, f.id);
      const opp = spot?.comboIds.length
        ? { priority: 'ready' as const, comboNames: spot.comboIds.map(id => COMBO_MAP[id].name) }
        : { ...potential, priority: potential.priority === 'none' ? 'none' as const : 'synergy' as const };
      return { f, spot, opp };
    })
    .sort((a, b) => priorityOrder[a.opp.priority] - priorityOrder[b.opp.priority]);
  const expandCost = state.campusTier === 1 ? 1500 : 2800;
  const expandRep = state.campusTier === 1 ? 35 : 85;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>🏗️ 校园设施建造（当前资金：¥{state.funds} · 声望：{state.reputation}）</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            {state.campusTier < 3 && (
              <button
                className="btn btn-sm btn-gold"
                disabled={state.funds < expandCost || state.reputation < expandRep}
                onClick={onExpandCampus}
              >
                🗺️ 扩建校园 (¥{expandCost} / 声望{expandRep})
              </button>
            )}
            <button className="btn btn-sm btn-light" onClick={onClose}>
              关闭
            </button>
          </div>
        </div>
        <div className="modal-body">
          <div className="tab-row">
            {['🤖 智能自动摆放（推荐）', '✋ 手动指定位置'].map((label, i) =>
              <button className={'tab-btn ' + (auto === !i ? 'active' : '')} key={label}
                aria-pressed={auto === !i} onClick={() => setAuto(!i)}>{label}</button>)}
          </div>
          <div className="tab-row">
            {(
              [
                ['training', '⚾ 棒球训练 (10)'],
                ['study', '🏫 学习与生活 (9)'],
                ['commercial', '🍜 商业与人气 (5)'],
                ['decor', '🌸 环境装饰 (5)'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                className={`tab-btn ${cat === k ? 'active' : ''}`}
                onClick={() => setCat(k)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid-cards">
            {list.map(({ f, opp, spot }) => {
              const atLimit = isFacilityLimitReached(state, f.id);
              const locked = state.reputation < f.unlockReputation;
              const buildCost = getShopCost(state, f.cost);
              const poor = state.funds < buildCost;
              const comboCls =
                opp.priority === 'ready'
                  ? 'build-card--combo-ready'
                  : opp.priority === 'synergy'
                    ? 'build-card--combo-synergy'
                    : '';
              return (
                <div
                  key={f.id}
                  className={`item-card facility-card ${comboCls}`}
                  style={{ opacity: locked ? 0.75 : 1 }}
                >
                  {!atLimit && opp.priority !== 'none' && (
                    <div className="build-combo-banner">
                      <span className="build-combo-pill">
                        {opp.priority === 'ready' ? '🔥 立即可成相性' : '🔗 相性联动'}
                      </span>
                      <span className="build-combo-names">
                        {opp.comboNames.map((n) => `【${n}】`).join('')}
                      </span>
                    </div>
                  )}
                  <div className="facility-plate">
                    <img src={facilityArtUrl(f.id)} alt="" />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                    <span>
                      {f.name}
                    </span>
                    <span style={{ color: '#d97706' }}>¥{buildCost}</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#475569', flex: 1 }}>{f.description}</div>
                  <div style={{ fontSize: 11, color: '#0f766e', fontWeight: 700 }}>
                    占地 {f.width}×{f.height} · 维持费 ¥{f.upkeep}/月
                    {f.incomePerMonth > 0 ? ` · 创收 +¥${f.incomePerMonth}` : ''}
                  </div>
                  <small style={{ color: '#854d0e' }}>{atLimit ? '🏛️ 限建 1 座 · 已建成，可升级' : spot
                    ? `推荐 · ${spot.zone} (${spot.gx + 1}, ${spot.gy + 1})`
                    : '校园空地不足，可拆除或搬迁腾出空间'}</small>
                  <button
                    className={`btn btn-sm ${opp.priority === 'ready' ? 'btn-gold' : 'btn-primary'}`}
                    disabled={atLimit || locked || poor || !spot}
                    onClick={() => onSelectBuild(f.id, auto)}
                  >
                    {atLimit ? '已达建造上限' : locked
                      ? `🔒 需声望 ${f.unlockReputation}`
                      : poor
                        ? '资金不足'
                        : auto
                          ? `购买并自动建造 ¥${buildCost}`
                          : '选择并放置到校园'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ===================== 2. COMBO ENCYCLOPEDIA ===================== */
export const ComboModal: React.FC<{
  state: GameState;
  onClose: () => void;
}> = ({ state, onClose }) => {
  const activeIds = new Set(state.activeCombos.map((c) => c.comboId));
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>
            ✨ 校园相性图鉴（已发现 {state.discoveredComboIds.length}/{COMBOS.length} · 当前生效{' '}
            {state.activeCombos.length}）
          </h2>
          <button className="btn btn-sm btn-light" onClick={onClose}>
            关闭
          </button>
        </div>
        <div className="modal-body">
          <div className="grid-cards">
            {COMBOS.map((c) => {
              const discovered = state.discoveredComboIds.includes(c.id);
              const active = activeIds.has(c.id);
              return (
                <div key={c.id} className={`item-card ${active ? 'ssr' : ''}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                    <span>{discovered ? `✨ ${c.name}` : '❓ 未发现景点'}</span>
                    {active && <span className="badge badge-ssr">生效中</span>}
                  </div>
                  <div style={{ fontSize: 11, color: '#1d4ed8', fontWeight: 700 }}>
                    组合：{c.facilityIds.map((id) => FACILITY_MAP[id]?.name || id).join(' + ')}
                  </div>
                  <div style={{ fontSize: 11, color: '#475569' }}>{c.description}</div>
                  <div style={{ fontSize: 11, color: '#15803d', fontWeight: 700 }}>
                    首发现声望 +{c.reputationBonus}
                    {c.incomeBonus > 0 ? ` · 月收入 +¥${c.incomeBonus}` : ''}
                    {c.fatigueReduction > 0 ? ` · 减疲劳 +${c.fatigueReduction}` : ''}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ===================== 3. ROSTER & TRAINING MODAL ===================== */
const TRAINING_PRIORITY_ORDER: Record<TrainingPriority, number> = {
  warning: 0,
  primary: 1,
  secondary: 2,
  normal: 3,
};

export const RosterModal: React.FC<{
  state: GameState;
  initialViewMode?: 'detail' | 'lineup';
  returnMatchLabel?: string;
  onReturnStartMatch?: () => void;
  onTrain: (playerId: string, ptType: TrainingPointType) => void;
  onChangePreset: (presetId: GameState['trainingPreset']) => void;
  onLearnTrait: (playerId: string, traitId: string) => void;
  onUpdateRoster?: () => void;
  onNotify?: (msg: string) => void;
  onOpenPointsGuide?: (pt?: TrainingPointType) => void;
  onClose: () => void;
}> = ({
  state,
  initialViewMode = 'detail',
  returnMatchLabel,
  onReturnStartMatch,
  onTrain,
  onChangePreset,
  onLearnTrait,
  onUpdateRoster,
  onNotify,
  onOpenPointsGuide,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState(state.roster[0]?.id || '');
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'detail' | 'lineup'>(initialViewMode);
  const [subTab, setSubTab] = useState<'train' | 'food' | 'equip' | 'trait' | 'pitches' | 'breakthrough'>('train');
  const player = state.roster.find((p) => p.id === selectedId) || state.roster[0];

  const eff = player ? getEffectiveStats(player, state.equipmentStars, state) : null;
  const adviceMap = player ? getTrainingRecommendations(player, state.equipmentStars, state) : null;
  const recTraits = player ? getRecommendedTraits(player, state.equipmentStars, state) : {};

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>⚾ 球队管理、特训与排兵布阵</h2>
          <div className="roster-header-actions">
            <button className="btn btn-sm btn-light" onClick={() => setGalleryOpen(true)}>球员原画图鉴</button>
            <button className="btn btn-sm btn-light" onClick={onClose}>关闭</button>
          </div>
        </div>
        {galleryOpen && <PlayerGallery onBack={() => setGalleryOpen(false)} />}

        {returnMatchLabel && onReturnStartMatch && (
          <div className="roster-return-match-bar">
            <span>⚾ 正在为【{returnMatchLabel}】赛前排兵（时间已自动暂停）</span>
            <button className="btn btn-sm btn-accent" onClick={onReturnStartMatch}>
              ✅ 排兵完成，立即开赛！
            </button>
          </div>
        )}

        <div className="roster-mode-bar">
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className={`tab-btn ${viewMode === 'detail' ? 'active' : ''}`}
              onClick={() => setViewMode('detail')}
            >
              👤 球员养成与特训
            </button>
            <button
              className={`tab-btn ${viewMode === 'lineup' ? 'active' : ''}`}
              onClick={() => setViewMode('lineup')}
            >
              🏟️ 球场排兵布阵
            </button>
          </div>

          <div className="roster-points-strip">
            {ALL_POINT_TYPES.map((pt) => {
              const meta = POINT_TYPE_META[pt];
              return (
                <button
                  key={pt}
                  type="button"
                  className="roster-point-chip"
                  style={{ color: meta.color, background: meta.bg, borderColor: meta.border }}
                  onClick={() => onOpenPointsGuide?.(pt)}
                  title={`${meta.name}：点击查看获取途径与月产明细`}
                >
                  {meta.icon} {meta.short}:{state.points[pt]}
                </button>
              );
            })}
            <button
              type="button"
              className="btn btn-sm btn-light"
              style={{ minHeight: 24, padding: '2px 7px', fontSize: 11 }}
              onClick={() => onOpenPointsGuide?.()}
            >
              ❓ 点数来源
            </button>
          </div>
        </div>

        {viewMode === 'lineup' ? (
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <FieldLineupBoard roster={state.roster} state={state} onUpdateRoster={onUpdateRoster} />
          </div>
        ) : (
        <div className="modal-body roster-body">
          {/* Left Player List + Preset */}
          <div className="roster-list">
            <div className="item-card" style={{ background: '#eff6ff' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#1e3a8a' }}>
                📋 全队月度自动训练方针
              </div>
              <select
                value={state.trainingPreset}
                onChange={(e) => onChangePreset(e.target.value as GameState['trainingPreset'])}
                style={{ padding: 6, borderRadius: 8, fontWeight: 700, fontSize: 12 }}
              >
                {TRAINING_PRESETS.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name} — {pr.description.slice(0, 14)}
                  </option>
                ))}
              </select>
            </div>

            {state.roster.map((p) => (
              <button
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className={`item-card roster-person ${p.isEasterEggSSR ? 'ssr' : ''}`}
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderColor: p.id === player?.id ? '#2563eb' : undefined,
                  borderWidth: p.id === player?.id ? 2.5 : 1.5,
                  padding: 8,
                }}
              >
                <PlayerAvatar appearance={p.appearance} position={p.position}
                  portraitId={p.portraitId} edition={p.portraitEdition} name="" isSSR={p.isEasterEggSSR} size={45} />
                <div className="roster-person-label">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 800, fontSize: 13 }}>
                      {p.isProtagonist ? '★' : ''}
                      {p.name}
                    </span>
                    <span className={`badge badge-${p.rarity.toLowerCase()}`}>
                      {p.rarity} · {getPlayerOverall(p, state.equipmentStars, state)}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: '#475569' }}>
                    <PersonalityBadge player={p} /> Lv.{p.level ?? 1} · 高{p.grade} · {p.position}
                    {p.isTwoWay ? '/双刀流' : ''} · {p.battingOrder ? `${p.battingOrder}棒` : '替补'}
                    {(p.growthPoints ?? 0) > 0 && (
                      <span style={{ color: '#d97706', fontWeight: 900 }}> · +{p.growthPoints}成长点</span>
                    )}
                    {p.suspendedMonths > 0 ? ' · 🚫禁赛' : ''}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Right Player Details */}
          {player && eff && (
            <div className="roster-detail">
              <div
                className={`item-card roster-player-detail ${player.isEasterEggSSR ? 'ssr' : ''}`}
                style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}
              >
                <PlayerAvatar
                  appearance={player.appearance}
                  position={player.position}
                  portraitId={player.portraitId}
                  edition={player.portraitEdition}
                  name={player.name}
                  isSSR={player.isEasterEggSSR}
                  size={108}
                />
                <div className="roster-player-stats" style={{ flex: 1 }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 17, fontWeight: 900 }}>{player.name}</span><PersonalityBadge player={player} /><AwardBadges player={player} />
                    <span className={`badge badge-${player.rarity.toLowerCase()}`}>{player.rarity}</span>
                    <span className="badge" style={{ background: '#0f2942', color: '#fde047' }}>
                      Lv.{player.level ?? 1}
                    </span>
                    {player.isTwoWay && <span className="badge badge-ssr">ACE 投手 × 双刀流强打</span>}
                    <span style={{ fontSize: 11.5, color: '#475569' }}>
                      高{player.grade} · 疲劳 {player.fatigue}% · 升级 +{getGrowthPointsForRarity(player.rarity)}点
                    </span>
                  </div>

                  {/* EXP Progress Bar & Growth Point Allocation */}
                  <div className="stat-bar-wrap" style={{ marginTop: 4 }}>
                    <span style={{ fontWeight: 800, color: '#1e3a8a' }}>EXP</span>
                    <div className="stat-bar-track">
                      <div
                        className="stat-bar-fill"
                        style={{
                          width: `${
                            (player.level ?? 1) >= MAX_PLAYER_LEVEL
                              ? 100
                              : Math.min(
                                  100,
                                  Math.round(((player.exp ?? 0) / getExpToNextLevel(player.level ?? 1)) * 100)
                                )
                          }%`,
                          background: 'linear-gradient(90deg, #3b82f6, #8b5cf6)',
                        }}
                      />
                    </div>
                    <span style={{ color: '#475569', fontWeight: 700 }}>
                      {(player.level ?? 1) >= MAX_PLAYER_LEVEL
                        ? 'MAX'
                        : `${player.exp ?? 0}/${getExpToNextLevel(player.level ?? 1)}`}
                    </span>
                  </div>

                  {(player.growthPoints ?? 0) > 0 && (
                    <div className="roster-growth-bar">
                      <span>🌟 待分配自由成长点：{player.growthPoints}</span>
                      <button
                        type="button"
                        className="btn btn-sm btn-gold"
                        style={{ minHeight: 24, padding: '2px 8px', fontSize: 11 }}
                        onClick={() => {
                          const spent = autoAllocateGrowthPoints(player, state);
                          if (spent > 0) {
                            onUpdateRoster?.();
                            onNotify?.(`⚡ 已为 ${player.name} 按守位智能分配 ${spent} 点成长点！`);
                          }
                        }}
                      >
                        ⚡ 按位置智能加点
                      </button>
                    </div>
                  )}

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(5, 1fr)',
                      gap: 5,
                      marginTop: 6,
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    {(
                      [
                        ['power', '力量', `${eff.power}`, '#0f172a'],
                        ['contact', '巧打', `${eff.contact}`, '#0f172a'],
                        ['speed', '跑垒', `${eff.speed}`, '#0f172a'],
                        ['defense', '守备', `${eff.defense}`, '#0f172a'],
                        ['arm', '肩力', `${eff.arm}`, '#0f172a'],
                        ['velocity', '球速', `${eff.velocity}km`, '#1d4ed8'],
                        ['control', '控球', `${eff.control}`, '#1d4ed8'],
                        ['breaking', '变化', `${eff.breaking}`, '#1d4ed8'],
                        ['stamina', '体力', `${eff.stamina}`, '#15803d'],
                        ['study', '学力', `${eff.study}`, eff.study < (state.challengeModifiers?.includes('mod_strict_exam') ? 68 : 45) ? '#dc2626' : '#0f766e'],
                      ] as [keyof PlayerStats, string, string, string][]
                    ).map(([k, label, val, color]) => (
                      <div key={k} style={{ color, display: 'flex', alignItems: 'center', gap: 3 }}>
                        <span>
                          {label} {val}
                        </span>
                        {(player.growthPoints ?? 0) >= (k === 'velocity' ? 2 : 1) && (
                          <button
                            type="button"
                            className="stat-plus-btn"
                            title={k === 'velocity' ? '消耗 2 成长点 +1km/h' : '消耗 1 成长点 +1'}
                            onClick={() => {
                              const res = allocateGrowthPoint(player, k, state);
                              if (res.ok) onUpdateRoster?.();
                              else if (res.error) onNotify?.(res.error);
                            }}
                          >
                            +
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div style={{ fontSize: 11, color: '#6d28d9', marginTop: 4 }}>
                    特技：
                    {player.traits.length > 0
                      ? player.traits
                          .map((tid) => `【${TRAITS.find((t) => t.id === tid)?.name || tid} ★${getTraitStars(player, tid)}】`)
                          .join('')
                      : '暂无'}
                  </div>
                  {player.positionAptitudes && (
                    <div style={{ fontSize: 11, color: '#0f766e', marginTop: 2 }}>
                      适任守位：
                      {Object.entries(player.positionAptitudes)
                        .map(([pos, g]) => `${pos}(${g})`)
                        .join(' · ')}
                    </div>
                  )}
                </div>
                <CampusLook gender={player.gender} appearance={player.appearance} isSSR={player.isEasterEggSSR} size={54} />
              </div>

              <div className="tab-row">
                <button className={`tab-btn ${subTab === 'train' ? 'active' : ''}`} onClick={() => setSubTab('train')}>
                  🔥 专项特训 (15点)
                </button>
                <button className={`tab-btn ${subTab === 'food' ? 'active' : ''}`} onClick={() => setSubTab('food')}>
                  🍱 食饮补给 ({Object.values(state.inventoryConsumables || {}).reduce((a, b) => a + b, 0)})
                </button>
                <button className={`tab-btn ${subTab === 'equip' ? 'active' : ''}`} onClick={() => setSubTab('equip')}>
                  🧢 装备/叠星 (🪨{state.forgeMaterials ?? 0})
                </button>
                <button className={`tab-btn ${subTab === 'trait' ? 'active' : ''}`} onClick={() => setSubTab('trait')}>
                  📖 特技叠星
                </button>
                {(player.position === 'P' || player.isTwoWay) && (
                  <button className={`tab-btn ${subTab === 'pitches' ? 'active' : ''}`} onClick={() => setSubTab('pitches')}>
                    🌀 变化球库 ({(player.pitches ?? []).length}/3)
                  </button>
                )}
                <button className={`tab-btn ${subTab === 'breakthrough' ? 'active' : ''}`} onClick={() => setSubTab('breakthrough')}>
                  ⚡ 觉醒突破
                </button>
              </div>

              {subTab === 'food' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="item-card" style={{ background: '#f0fdf4', borderColor: '#86efac' }}>
                    <div style={{ fontWeight: 800, fontSize: 12.5, color: '#166534' }}>
                      🎒 我的食饮背包（点击直接给【{player.name}】使用）
                    </div>
                    {Object.entries(state.inventoryConsumables || {}).filter(([, c]) => c > 0).length === 0 ? (
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        背包暂无食饮道具，可在下方小卖部购买或通过比赛胜利掉落获得！
                      </div>
                    ) : (
                      <div className="consumable-bag-grid">
                        {Object.entries(state.inventoryConsumables || {})
                          .filter(([, count]) => count > 0)
                          .map(([itemId, count]) => {
                            const item = CONSUMABLE_MAP[itemId];
                            if (!item) return null;
                            const wrongRarity = Boolean(
                              item.upgradeRarityFrom && player.rarity !== item.upgradeRarityFrom
                            );
                            return (
                              <div key={itemId} className="item-card" style={{ padding: 8 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 12 }}>
                                  <span>
                                    {item.icon} {item.name}
                                  </span>
                                  <span className="badge badge-r">×{count}</span>
                                </div>
                                <div style={{ fontSize: 10.5, color: '#475569' }}>{item.description}</div>
                                <button
                                  className="btn btn-sm btn-green"
                                  disabled={wrongRarity}
                                  onClick={() => {
                                    const res = useConsumableOnPlayer(state, player.id, itemId);
                                    if (res.ok) {
                                      onUpdateRoster?.();
                                      if (res.message) onNotify?.(res.message);
                                    } else if (res.error) {
                                      onNotify?.(res.error);
                                    }
                                  }}
                                >
                                  {wrongRarity
                                    ? `仅限 ${item.upgradeRarityFrom} 品质`
                                    : `🍽️ 给 ${player.name} 使用`}
                                </button>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>

                  <div>
                    <div style={{ fontWeight: 800, fontSize: 12.5, marginBottom: 6, color: '#1e3a5f' }}>
                      🛒 学院小卖部（资金：¥{state.funds} · 买完即可使用，比赛胜利也会掉落）
                    </div>
                    <div className="grid-cards">
                      {CONSUMABLES.map((item) => {
                        const owned = state.inventoryConsumables?.[item.id] ?? 0;
                        const poor = state.funds < item.cost;
                        const wrongRarity = Boolean(
                          item.upgradeRarityFrom && player.rarity !== item.upgradeRarityFrom
                        );
                        return (
                          <div
                            key={item.id}
                            className={`item-card ${item.category === 'rarity' ? 'ssr' : ''}`}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 12.5 }}>
                              <span>
                                {item.icon} {item.name}
                              </span>
                              <span style={{ color: '#d97706' }}>¥{item.cost}</span>
                            </div>
                            <div style={{ fontSize: 10.5, color: '#475569', flex: 1 }}>
                              {item.description}
                            </div>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                className="btn btn-sm btn-light"
                                style={{ flex: 1 }}
                                disabled={poor}
                                onClick={() => {
                                  const res = buyConsumable(state, item.id);
                                  if (res.ok) {
                                    onUpdateRoster?.();
                                    onNotify?.(`🛒 已购买【${item.name}】存入背包（现有 ${owned + 1}）`);
                                  } else if (res.error) onNotify?.(res.error);
                                }}
                              >
                                购买入包{owned > 0 ? `(${owned})` : ''}
                              </button>
                              <button
                                className="btn btn-sm btn-primary"
                                style={{ flex: 1 }}
                                disabled={poor || wrongRarity}
                                onClick={() => {
                                  const bRes = buyConsumable(state, item.id);
                                  if (!bRes.ok) {
                                    if (bRes.error) onNotify?.(bRes.error);
                                    return;
                                  }
                                  const uRes = useConsumableOnPlayer(state, player.id, item.id);
                                  onUpdateRoster?.();
                                  if (uRes.message) onNotify?.(uRes.message);
                                  else if (uRes.error) onNotify?.(uRes.error);
                                }}
                              >
                                {wrongRarity ? `需${item.upgradeRarityFrom}` : '买并使用'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {subTab === 'train' && adviceMap && (
                <div className="grid-cards">
                  {(
                    [
                      ['batting', '🏏 打击特训', '力量+4 巧打+4', '#ef4444'],
                      ['pitching', '⚾ 投球特训', '球速+2km 控球+4 变化+4', '#2563eb'],
                      ['stamina', '🏃 体能冲刺', '体力+5 跑垒+4', '#16a34a'],
                      ['tactics', '📚 战术与学业', '守备+4 肩力+3 学力+5', '#7c3aed'],
                    ] as const
                  )
                    .slice()
                    .sort(
                      ([ptA], [ptB]) =>
                        TRAINING_PRIORITY_ORDER[adviceMap[ptA].priority] -
                        TRAINING_PRIORITY_ORDER[adviceMap[ptB].priority]
                    )
                    .map(([pt, label, gain, color]) => {
                      const adv = adviceMap[pt];
                      const cardCls =
                        adv.priority !== 'normal' ? `train-card--${adv.priority}` : '';
                      return (
                        <div key={pt} className={`item-card ${cardCls}`}>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 6,
                              flexWrap: 'wrap',
                            }}
                          >
                            <span style={{ fontWeight: 800, color }}>{label}</span>
                            {adv.priority !== 'normal' && (
                              <span className="train-rec-badge">{adv.badge}</span>
                            )}
                          </div>
                          {adv.priority !== 'normal' && (
                            <div className="train-rec-reason">{adv.reason}</div>
                          )}
                          <div style={{ fontSize: 11, color: '#475569' }}>{gain}（疲劳+{getTrainingFatigue(state, 12)}）</div>
                          <button
                            className="btn btn-sm btn-primary"
                            disabled={state.points[pt] < 15 || player.fatigue >= 85}
                            onClick={() => onTrain(player.id, pt)}
                          >
                            消耗 15 {POINT_TYPE_META[pt].name}（余 {state.points[pt]}）
                          </button>
                        </div>
                      );
                    })}
                </div>
              )}

              {subTab === 'equip' && (
                <EquipmentPanel key={player.id} state={state} player={player} onUpdate={onUpdateRoster} onNotify={onNotify} />
              )}

              {subTab === 'trait' && (
                <div className="grid-cards">
                  {TRAITS.filter((t) => t.costPoints > 0)
                    .slice()
                    .sort((a, b) => {
                      const aMax = getTraitStars(player, a.id) >= MAX_STAR ? 2 : recTraits[a.id] ? 0 : 1;
                      const bMax = getTraitStars(player, b.id) >= MAX_STAR ? 2 : recTraits[b.id] ? 0 : 1;
                      return aMax - bMax;
                    })
                    .map((t) => {
                      const stars = getTraitStars(player, t.id);
                      const isMax = stars >= MAX_STAR;
                      const recReason = recTraits[t.id];
                      const ptMeta = POINT_TYPE_META[t.pointType];
                      const havePts = state.points[t.pointType];
                      const deficit = Math.max(0, t.costPoints - havePts);
                      return (
                        <div
                          key={t.id}
                          className={`item-card ${stars === 0 && recReason ? 'trait-card--recommended' : ''}`}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontWeight: 800,
                              gap: 4,
                              alignItems: 'center',
                            }}
                          >
                            <span>
                              {t.name}{' '}
                              {stars > 0 && (
                                <span style={{ color: '#d97706', fontSize: 11 }}>
                                  {'★'.repeat(stars)}
                                  {'☆'.repeat(MAX_STAR - stars)}
                                </span>
                              )}
                            </span>
                            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                              {stars === 0 && recReason && (
                                <span className="train-rec-badge">★ 契合推荐</span>
                              )}
                              <span className={`badge badge-${t.rarity.toLowerCase()}`}>
                                {t.rarity}
                              </span>
                            </div>
                          </div>
                          {stars === 0 && recReason && (
                            <div className="train-rec-reason">{recReason}</div>
                          )}
                          <div style={{ fontSize: 11, color: '#475569' }}>
                            {t.description}（可重复学习叠星至 ★5，每星威力 +25%）
                          </div>
                          <div className="trait-cost-row">
                            <span
                              className="trait-cost-pill"
                              style={{
                                color: ptMeta.color,
                                background: ptMeta.bg,
                                borderColor: ptMeta.border,
                              }}
                            >
                              {ptMeta.icon} 需 {ptMeta.name} {t.costPoints}
                            </span>
                            {!isMax && (
                              <span
                                style={{
                                  fontSize: 10.5,
                                  fontWeight: 800,
                                  color: deficit > 0 ? '#dc2626' : '#16a34a',
                                }}
                              >
                                {deficit > 0 ? `差 ${deficit} 点` : `当前 ${havePts} 点`}
                              </span>
                            )}
                          </div>
                          <button
                            className="btn btn-sm btn-primary"
                            disabled={isMax || deficit > 0}
                            onClick={() => onLearnTrait(player.id, t.id)}
                          >
                            {isMax
                              ? '已满 ★5 巅峰'
                              : stars > 0
                                ? `重复叠星 → ★${stars + 1}（${ptMeta.icon}${t.costPoints}）`
                                : `学习（消耗 ${ptMeta.icon}${t.costPoints} ${ptMeta.short}）`}
                          </button>
                        </div>
                      );
                    })}
                </div>
              )}

              {subTab === 'pitches' && (
                <div className="grid-cards">
                  {PITCH_ARSENAL.map((pitch) => {
                    const owned = (player.pitches ?? []).find((p) => p.pitchId === pitch.id);
                    const lv = owned?.level ?? 0;
                    const isMax = lv >= 5;
                    const nextLv = lv + 1;
                    const { ptCost, fundsCost } = getPitchCost(state, pitch, nextLv);
                    return (
                      <div key={pitch.id} className={`item-card ${pitch.isLegendary ? 'ssr' : ''}`}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                          <span>
                            {pitch.icon} {pitch.name}
                          </span>
                          <span style={{ color: '#2563eb' }}>
                            {lv > 0 ? `Lv.${lv}/5` : '未习得'}
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: '#475569' }}>{pitch.description}</div>
                        <button
                          className="btn btn-sm btn-primary"
                          disabled={
                            isMax ||
                            (!owned && (player.pitches ?? []).length >= 3) ||
                            state.points.pitching < ptCost ||
                            state.funds < fundsCost
                          }
                          onClick={() => {
                            const res = learnOrUpgradePitch(state, player.id, pitch.id);
                            onUpdateRoster?.();
                            if (res.summary) onNotify?.(res.summary);
                            else if (res.error) onNotify?.(res.error);
                          }}
                        >
                          {isMax
                            ? '已满 Lv.5'
                            : lv > 0
                              ? `升级 Lv.${nextLv} (⚾${ptCost} + ¥${fundsCost})`
                              : `习得 (⚾${ptCost} + ¥${fundsCost})`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {subTab === 'breakthrough' && (
                <div className="grid-cards">
                  {(() => {
                    syncPlayerBreakthroughProgress(player);
                    return (player.breakthroughs ?? []).map((bt) => {
                      const def = BREAKTHROUGH_MAP[bt.id];
                      if (!def) return null;
                      const ready = bt.progress >= def.target && !bt.claimed;
                      return (
                        <div key={bt.id} className={`item-card ${ready ? 'ssr' : ''}`}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                            <span>
                              ⚡ 第{def.tier}阶 · {def.title}
                            </span>
                            <span style={{ color: bt.claimed ? '#16a34a' : '#d97706' }}>
                              {bt.claimed ? '✅ 已突破' : `${Math.min(bt.progress, def.target)}/${def.target}`}
                            </span>
                          </div>
                          <div style={{ fontSize: 11.5, color: '#334155' }}>{def.description}</div>
                          <div style={{ fontSize: 11, color: '#0f766e', fontWeight: 700 }}>
                            奖励：{def.rewardText}
                          </div>
                          <button
                            className={`btn btn-sm ${ready ? 'btn-gold' : 'btn-light'}`}
                            disabled={!ready}
                            onClick={() => {
                              const res = claimBreakthroughReward(state, player.id, bt.id);
                              onUpdateRoster?.();
                              if (res.summary) onNotify?.(res.summary);
                              else if (res.error) onNotify?.(res.error);
                            }}
                          >
                            {bt.claimed ? '已领取' : ready ? '⚡ 立即觉醒突破！' : '条件未达成'}
                          </button>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
};

/* ===================== 4. MANAGER AFFECTION MODAL ===================== */
export const ManagerModal: React.FC<{
  state: GameState;
  onSetActive: (id: string) => void;
  onGiveGift: (managerId: string, giftId: string) => void;
  onClose: () => void;
}> = ({ state, onSetActive, onGiveGift, onClose }) => {
  const [viewId, setViewId] = useState(state.activeManagerId);
  const def = MANAGER_MAP[viewId] || MANAGERS[0];
  const ms = state.managers[def.id];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ background: 'linear-gradient(90deg, #db2777, #f97316)' }}>
          <h2>💖 社团经理人与好感度系统</h2>
          <button className="btn btn-sm btn-light" onClick={onClose}>
            关闭
          </button>
        </div>
        <div className="modal-body manager-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="tab-row">
            {MANAGERS.map((m) => (
              <button
                key={m.id}
                className={`tab-btn ${viewId === m.id ? 'active' : ''}`}
                onClick={() => setViewId(m.id)}
              >
                {m.name}（Lv.{state.managers[m.id]?.level} · {state.managers[m.id]?.affection}/100）
                {state.activeManagerId === m.id ? ' ★当前随队' : ''}
              </button>
            ))}
          </div>

          <div className="manager-split">
            <div className="item-card manager-profile-card" style={{ alignItems: 'center', textAlign: 'center' }}>
              <ManagerPortrait managerId={def.id} level={ms.level} size={132} />
              <div style={{ fontWeight: 900, fontSize: 16 }}>{def.name}</div>
              <div style={{ fontSize: 11, color: '#db2777', fontWeight: 700 }}>{def.title}</div>
              <div style={{ width: '100%', marginTop: 4 }}>
                <div style={{ fontSize: 11, fontWeight: 700 }}>
                  好感度 Lv.{ms.level} ({ms.affection}/100)
                </div>
                <div className="stat-bar-track">
                  <div
                    className="stat-bar-fill"
                    style={{ width: `${ms.affection}%`, background: '#ec4899' }}
                  />
                </div>
              </div>
              <button
                className={`btn btn-sm ${state.activeManagerId === def.id ? 'btn-light' : 'btn-pink'}`}
                style={{ width: '100%', marginTop: 6 }}
                disabled={state.activeManagerId === def.id}
                onClick={() => onSetActive(def.id)}
              >
                {state.activeManagerId === def.id ? '★ 当前随队经理' : '设为随队经理'}
              </button>
            </div>

            <div className="manager-detail-col" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="item-card">
                <div style={{ fontSize: 12, color: '#334155' }}>{def.bio}</div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0f766e' }}>
                  🎯 心愿任务：{ms.wishText} {ms.wishCompleted ? '（✅ 已完成 +15好感）' : '（进行中）'}
                </div>
                <div style={{ fontSize: 11, color: '#475569', display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {([2, 3, 4, 5] as const).map((lv) => (
                    <div key={lv} style={{ color: ms.level >= lv ? '#15803d' : '#94a3b8', fontWeight: ms.level >= lv ? 700 : 400 }}>
                      {ms.level >= lv ? '✅' : '🔒'} Lv.{lv}：{def.passiveDescByLevel[lv]}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
                  🎁 赠送礼物（每月每位经理人限 1 次 · 当前资金 ¥{state.funds}）
                </div>
                <div className="manager-gift-grid">
                  {MANAGER_GIFTS.map((g) => (
                    <button
                      key={g.id}
                      className="item-card"
                      style={{
                        cursor: ms.giftedThisMonth || state.funds < g.cost ? 'not-allowed' : 'pointer',
                        opacity: ms.giftedThisMonth || state.funds < g.cost ? 0.55 : 1,
                        textAlign: 'left',
                      }}
                      disabled={ms.giftedThisMonth || state.funds < g.cost}
                      onClick={() => onGiveGift(def.id, g.id)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 12 }}>
                        <span>
                          {g.icon} {g.name}
                        </span>
                        <span style={{ color: '#d97706' }}>¥{g.cost}</span>
                      </div>
                      <div style={{ fontSize: 11, color: '#475569' }}>{g.description}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ===================== 5. MATCH SELECT & PRE-MATCH LINEUP MODAL ===================== */
export const MatchSelectModal: React.FC<{
  state: GameState;
  onStartMatch: (
    rival: RivalSchoolDef,
    tournament: MatchTournamentType,
    roundName: string,
    period?: MonthPeriod
  ) => void;
  onOpenBracket?: () => void;
  onUpdateRoster?: () => void;
  onNotify?: (msg: string) => void;
  onClose: () => void;
}> = ({ state, onStartMatch, onOpenBracket, onUpdateRoster, onNotify, onClose }) => {
  const [tab, setTab] = useState<'events' | 'schedule' | 'lineup'>('events');
  const [tierFilter, setTierFilter] = useState<string>('T1');
  const [showDefeated, setShowDefeated] = useState(false);

  const tour = getTournamentForMonth(state.month, state.year);
  const bracket = state.activeBracket;
  const koshienNext = bracket ? getCurrentKoshienRival(bracket) : null;
  const defeatedSet = new Set(state.defeatedPracticeRivalIds || []);
  const completedPeriods = state.completedPeriodsThisMonth || [];
  const openPeriods = (['early', 'mid', 'late'] as MonthPeriod[]).filter((p) => {
    if (completedPeriods.includes(p)) return false;
    if (state.month === 4 && p === 'early') return false;
    return true;
  });
  const isKoshienMonth = [1, 5, 8, 10].includes(state.month);

  const practiceRivals = RIVAL_SCHOOLS.filter((r) => {
    if (r.tier !== 'practice') return false;
    if (!showDefeated && defeatedSet.has(r.id)) return false;
    if (tierFilter !== 'ALL' && !r.region.startsWith(tierFilter)) return false;
    return true;
  });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ background: 'linear-gradient(90deg, #dc2626, #f97316)' }}>
          <h2>🏆 赛前整备、日程预约与出征（第{state.year}学年 {state.month}月）</h2>
          <button className="btn btn-sm btn-light" onClick={onClose}>
            关闭
          </button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="tab-row" style={{ marginBottom: 2 }}>
            <button
              className={`tab-btn ${tab === 'events' ? 'active' : ''}`}
              onClick={() => setTab('events')}
            >
              🏟️ 本月赛事出征
            </button>
            <button
              className={`tab-btn ${tab === 'schedule' ? 'active' : ''}`}
              onClick={() => setTab('schedule')}
            >
              📅 赛事日程表与约战
            </button>
            <button
              className={`tab-btn ${tab === 'lineup' ? 'active' : ''}`}
              onClick={() => setTab('lineup')}
            >
              ⚾ 球场排兵布阵
            </button>
          </div>

          {tab === 'events' ? (
            <>
              {bracket ? (
                <div className="item-card ssr">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <span className="badge badge-ssr">全国赛单月 5 轮淘汰赛！</span>
                      <div style={{ fontSize: 16, fontWeight: 900, marginTop: 4 }}>
                        {bracket.title} ·{' '}
                        {bracket.status === 'champion'
                          ? '🏆 优胜夺冠！'
                          : bracket.status === 'eliminated'
                            ? `止步第${bracket.eliminatedAtRound}轮`
                            : `当前第 ${bracket.currentRound} 轮`}
                      </div>
                      {koshienNext && (
                        <div style={{ fontSize: 12, color: '#78350f' }}>
                          下一战：{koshienNext.rival.name}（战力 {scenarioOpponent(state, koshienNext.rival).teamRating} · 王牌{' '}
                          {koshienNext.rival.aceName} {scenarioOpponent(state, koshienNext.rival).aceVelocity}km/h）<RivalBadge school={koshienNext.rival.id} />
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-sm btn-light" onClick={() => onOpenBracket?.()}>
                        📊 查看 32 强对阵图
                      </button>
                      {koshienNext && (
                        <button
                          className="btn btn-accent"
                          onClick={() =>
                            onStartMatch(koshienNext.rival, bracket.tournament, koshienNext.roundLabel)
                          }
                        >
                          🔥 出战本轮！
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : tour && (
                <div className="item-card ssr">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div>
                      <span className="badge badge-ssr">本月官方重大赛事！</span>
                      <div style={{ fontSize: 16, fontWeight: 900, marginTop: 4 }}>
                        {tour.title} · 对手：{tour.rival.name}
                      </div>
                      <div style={{ fontSize: 12, color: '#78350f' }}>
                        {tour.rival.style} · 王牌 {tour.rival.aceName} ({scenarioOpponent(state, tour.rival).aceVelocity}km/h) <RivalBadge school={tour.rival.id} /> · 综合战力{' '}
                        {scenarioOpponent(state, tour.rival).teamRating} · 冠军奖金 ¥{adjustIncome(state, tour.rival.rewardFunds)}
                      </div>
                    </div>
                    <button
                      className="btn btn-accent"
                      disabled={completedPeriods.includes('mid')}
                      onClick={() => onStartMatch(tour.rival, tour.type, tour.title, 'mid')}
                    >
                      {completedPeriods.includes('mid') ? '本月大赛已完成' : '🔥 率队出征！'}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 6,
                    marginBottom: 6,
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 800 }}>
                    ⚾ 校际练习赛（🏆 已制霸 {defeatedSet.size}/{PRACTICE_RIVAL_COUNT} 校 · 练兵刷 EXP+35% & 锻造素材！）
                  </div>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0369a1' }}>
                    {isKoshienMonth
                      ? '本月为全国赛专属月'
                      : `本月剩余约战旬位：${openPeriods.length} 场`}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
                  {(['ALL', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6'] as const).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      className={`tab-btn ${tierFilter === tf ? 'active' : ''}`}
                      style={{ padding: '2px 9px', fontSize: 11 }}
                      onClick={() => setTierFilter(tf)}
                    >
                      {tf === 'ALL' ? '全部 48 校' : `${tf} 梯队`}
                    </button>
                  ))}
                  <label style={{ fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 4 }}>
                    <input
                      type="checkbox"
                      checked={showDefeated}
                      onChange={(e) => setShowDefeated(e.target.checked)}
                    />
                    显示已制霸
                  </label>
                </div>

                <div className="grid-cards">
                  {practiceRivals.map((r) => {
                    const isDefeated = defeatedSet.has(r.id);
                    const ptTags = (Object.entries(r.rewardPoints) as [TrainingPointType, number][])
                      .filter(([, v]) => v > 0)
                      .map(([k, v]) => `${POINT_TYPE_META[k].icon}${POINT_TYPE_META[k].short}+${v}`)
                      .join(' · ');
                    return (
                      <div key={r.id} className="item-card" style={isDefeated ? { opacity: 0.65 } : undefined}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                          <span style={{ fontWeight: 800 }}>{r.name}</span>
                          <span className="badge badge-r">{r.region.split('·')[0].trim()}</span>
                        </div>
                        <div style={{ fontSize: 11, color: '#475569' }}>
                          {r.style} · 战力 {scenarioOpponent(state, r).teamRating} · 王牌 {r.aceName} ({scenarioOpponent(state, r).aceVelocity}km/h) <RivalBadge school={r.id} />
                        </div>
                        <div style={{ fontSize: 11, color: '#15803d', fontWeight: 700 }}>
                          奖金 ¥{adjustIncome(state, r.rewardFunds)} · 声望 +{r.rewardReputation}
                        </div>
                        {ptTags && (
                          <div style={{ fontSize: 11, color: '#1d4ed8', fontWeight: 700 }}>
                            掉落点数：{ptTags}
                          </div>
                        )}
                        <button
                          className="btn btn-sm btn-primary"
                          disabled={isDefeated || isKoshienMonth || openPeriods.length === 0}
                          onClick={() =>
                            onStartMatch(
                              r,
                              'practice',
                              `练习赛 · ${r.name}`,
                              openPeriods[0]
                            )
                          }
                        >
                          {isDefeated
                            ? '🏆 已制霸（不可复战）'
                            : isKoshienMonth
                              ? '全国赛期间暂不可约'
                              : openPeriods.length === 0
                                ? '本月 3 旬已满'
                                : '发起练习赛'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : tab === 'schedule' ? (
            <ScheduleBoard
              state={state}
              onUpdateState={() => onUpdateRoster?.()}
              onStartMatch={onStartMatch}
              onNotify={onNotify}
            />
          ) : (
            <FieldLineupBoard roster={state.roster} state={state} onUpdateRoster={onUpdateRoster} />
          )}
        </div>
      </div>
    </div>
  );
};

/* ===================== 6. EVENT MODAL ===================== */
export const EventModal: React.FC<{
  event: PendingEventModal;
  onChoice?: (actionId: string) => void;
  onDismiss: () => void;
}> = ({ event, onChoice, onDismiss }) => (
  <div className="modal-backdrop">
    <div className="modal-panel" style={{ maxWidth: 600 }}>
      <div className="modal-header">
        <h2>{event.title}</h2>
        {event.badgeText && <span className="badge badge-ssr">{event.badgeText}</span>}
      </div>
      <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {event.subtitle && (
          <div style={{ fontSize: 14, fontWeight: 800, color: '#1d4ed8' }}>{event.subtitle}</div>
        )}
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          {event.portraitUrl?.startsWith('svg:') && (
            <ManagerPortrait
              managerId={event.portraitUrl.replace('svg:', '')}
              level={event.portraitLevel ?? 1}
              size={104}
            />
          )}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {event.body.map((line, i) => (
              <p key={i} style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>
                {line}
              </p>
            ))}
          </div>
        </div>

        {event.choices && event.choices.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
            {event.choices.map((c) => (
              <button
                key={c.actionId}
                className="btn btn-light"
                style={{ justifyContent: 'space-between', textAlign: 'left' }}
                onClick={() => onChoice?.(c.actionId)}
              >
                <span>👉 {c.label}</span>
                <span style={{ fontSize: 11, color: '#0f766e' }}>{c.effectHint}</span>
              </button>
            ))}
          </div>
        ) : (
          <button className="btn btn-primary" onClick={onDismiss} style={{ alignSelf: 'flex-end' }}>
            确定继续
          </button>
        )}
      </div>
    </div>
  </div>
);

/* ===================== 7. GRADUATION MODAL (3 YEARS END) ===================== */
export const GraduationModal: React.FC<{
  state: GameState;
  inherited?: string[];
  report: {
    totalScore: number;
    finalRank: 'S' | 'A' | 'B' | 'C';
    teamRating: number;
    avgStudy: number;
    protagonistDestination: string;
    endingManagerId: string | null;
  };
  onNewGamePlus: (chosenManagerId?: string | null) => void;
  onContinueFreePlay: (chosenManagerId: string | null) => void;
  onRomance: () => void;
  onArchive: () => void;
  onEpilogue: () => void;
}> = ({ state, report, inherited, onNewGamePlus, onContinueFreePlay, onRomance, onArchive, onEpilogue }) => {
  const [yearbook, setYearbook] = useState(false);
  const chosen = chosenHeroine(state);
  const { secret, endings } = evaluateGraduationEndings(state);
  const unread = chosen ? [] : HEROINE_IDS.filter(id => endings[id] && !state.romance[id].unlockedChapters.includes(5));
  const [legacy, setLegacy] = useState(false);
  const maxLvManagers = Object.values(state.managers)
    .filter((m) => m.level >= 5 && MANAGER_MAP[m.id])
    .map((m) => MANAGER_MAP[m.id]);

  const [selectedMgrId, setSelectedMgrId] = useState<string | null>(
    maxLvManagers[0]?.id ?? null
  );
  const mgr = !chosen && legacy && selectedMgrId ? MANAGER_MAP[selectedMgrId] : null;
  const mgrLevel = selectedMgrId ? (state.managers[selectedMgrId]?.level ?? 0) : 0;
  const isLv5Confession = Boolean(mgr && mgrLevel >= 5);
  const cgDef = isLv5Confession && mgr ? MEMORIAL_CGS.find((c) => c.managerId === mgr.id) : undefined;
  const protag = state.roster.find((p) => p.isProtagonist);

  const confirmEnding = (proceed: (managerId: string | null) => void) => {
    if (unread.length && !window.confirm('还有未读的第 5 幕毕业约定，继续将放弃对应的个人结局与传家宝。确定继续吗？')) return;
    if (cgDef) unlockMemorialCg(cgDef.id);
    proceed(mgr?.id ?? null);
  };

  const cgSrc = cgDef
    ? cgDef.imageUrl.startsWith('./')
      ? `${import.meta.env.BASE_URL}${cgDef.imageUrl.slice(2)}`
      : cgDef.imageUrl
    : null;

  if (yearbook) return <GraduationYearbookModal state={state} inherited={inherited} onClose={() => setYearbook(false)} />;

  return (
    <div className="modal-backdrop">
      <div className="modal-panel graduation-modal" style={{ maxWidth: 860, position: 'relative' }}>
        <div className="modal-body graduation-body">
          {/* Left Cinematic Sunset Ballpark + Rank + Manager Spotlight */}
          <div className="graduation-showcase">
            <ScenicBaseballBg variant="sunset" />
            <div className="graduation-showcase-overlay">
              <div>
                <span className="badge badge-ssr">🌸 高中三年毕业典礼</span>
                <h2 style={{ margin: '6px 0 2px', fontSize: 20, fontWeight: 900 }}>
                  {state.schoolName}
                </h2>
                <div style={{ fontSize: 12, opacity: 0.9 }}>最后一次离开这片红土球场</div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
                {mgr && <ManagerPortrait managerId={mgr.id} level={5} size={86} />}
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 38, fontWeight: 900, color: '#fef08a', lineHeight: 1 }}>
                    {report.finalRank} 级
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>总分 {report.totalScore}{getScenarioScoreMultiplier(state) > 1 && ' · 含倍率 ×' + getScenarioScoreMultiplier(state)}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Graduation Report & NG+ Actions */}
          <div className="graduation-report">
            <button className="btn btn-gold" onClick={() => setYearbook(true)}>📖 生成三年青春毕业纪念册</button>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
              <div className="item-card" style={{ textAlign: 'center', padding: 7 }}>
                <div style={{ fontSize: 10.5, color: '#64748b' }}>大赛冠军</div>
                <div style={{ fontSize: 15, fontWeight: 900 }}>{state.championshipsCount} 座</div>
              </div>
              <div className="item-card" style={{ textAlign: 'center', padding: 7 }}>
                <div style={{ fontSize: 10.5, color: '#64748b' }}>球队战力</div>
                <div style={{ fontSize: 15, fontWeight: 900 }}>{report.teamRating}</div>
              </div>
              <div className="item-card" style={{ textAlign: 'center', padding: 7 }}>
                <div style={{ fontSize: 10.5, color: '#64748b' }}>发现相性</div>
                <div style={{ fontSize: 15, fontWeight: 900 }}>{state.discoveredComboIds.length}</div>
              </div>
              <div className="item-card" style={{ textAlign: 'center', padding: 7 }}>
                <div style={{ fontSize: 10.5, color: '#64748b' }}>平均学力</div>
                <div style={{ fontSize: 15, fontWeight: 900 }}>{report.avgStudy}</div>
              </div>
            </div>

            <div className="item-card">
              <div style={{ fontWeight: 800, color: '#1d4ed8', fontSize: 13 }}>
                🎓 主角 {protag?.name} 毕业去向：
              </div>
              <div style={{ fontSize: 12.5 }}>{report.protagonistDestination}</div>
            </div>

            <div className="item-card">
              {unread.length > 0 && <strong role="alert" style={{ color: '#a11242' }}>
                💌 第 5 幕尚未领取 · {unread.map(id => HEROINES[id].name).join('、')}。
                请先点「毕业约定」读完一位女主的个人故事，领取传家宝。
              </strong>}
              <button className="btn btn-sm btn-pink" onClick={onRomance}>
                {chosen ? HEROINES[chosen].name + (state.romance[chosen].confessed ? ' · 真爱恋人' : ' · 青春挚友') + ' · 重温' :
                  '毕业约定 · 选择个人结局'}
              </button>
              {chosen && <small>继承 · {EQUIPMENTS.find(e => e.id === HEIRLOOM_BY_HEROINE[chosen])?.name}</small>}
              <button className="btn btn-sm btn-light" onClick={onArchive}>荣誉头版 ({state.v4Gameplay.issues.length})</button>
              {secret && <button className="btn btn-sm btn-gold" onClick={onEpilogue}>隐藏后日谈 · 盛夏全员合照</button>}
              {!chosen && selectedMgrId && <button className="tab-btn" onClick={() => setLegacy(!legacy)}>
                {legacy ? '收起' : '查看'}经典经理人结局
              </button>}
            </div>
            {!chosen && legacy && maxLvManagers.length > 1 && (
              <div className="item-card" style={{ gap: 6 }}>
                <div style={{ fontWeight: 900, color: '#be123c', fontSize: 12.5 }}>
                  💌 多位经理达到 Lv.5 满级！请选择你要赴约的毕业告白对象：
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {maxLvManagers.map((m) => (
                    <button
                      key={m.id}
                      className={`btn btn-sm ${selectedMgrId === m.id ? 'btn-gold' : 'btn-light'}`}
                      onClick={() => setSelectedMgrId(m.id)}
                    >
                      💖 {m.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mgr && (
              <div className="item-card ssr" style={{ gap: 6 }}>
                <div style={{ fontWeight: 900, color: '#be123c', fontSize: 13 }}>
                  💖 经理人专属{isLv5Confession ? '告白' : ''}结局 · 《{mgr.endingTitle}》
                </div>
                {cgSrc && (
                  <img
                    src={cgSrc}
                    alt={cgDef?.title}
                    style={{
                      width: '100%',
                      maxHeight: 155,
                      objectFit: 'cover',
                      borderRadius: 10,
                      border: '2px solid #f59e0b',
                    }}
                  />
                )}
                <p style={{ margin: 0, fontSize: 11.5, lineHeight: 1.5 }}>{mgr.endingText}</p>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#b45309' }}>
                  🎁 二周目继承解锁：【{mgr.heirloomName}】
                  {isLv5Confession ? ' · 确认结局后，告白纪念 CG 将收入「📸 青春相册」！' : ''}
                </div>
              </div>
            )}

            {/* Graduation Pro Baseball Draft Report */}
            <div className="item-card" style={{ gap: 4 }}>
              <div style={{ fontWeight: 900, color: '#0f766e', fontSize: 12.5 }}>
                🏆 毕业职棒选秀与名校去向快报
              </div>
              {generateProDraftReport(state.roster, state.equipmentStars, state).map((d, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 11,
                    color: '#334155',
                    gap: 6,
                  }}
                >
                  <span>
                    <strong>{d.playerName}</strong> ({d.position}) · {d.destination}
                  </span>
                  <span style={{ fontWeight: 800, color: '#b45309', whiteSpace: 'nowrap' }}>
                    {d.pickLabel}
                  </span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
              <button className="btn btn-sm btn-light" onClick={() => confirmEnding(onContinueFreePlay)}>
                🏛️ 开启百年王朝（第 4 学年起续写传奇）
              </button>
              <button className="btn btn-sm btn-gold" onClick={() => confirmEnding(onNewGamePlus)}>
                ✨ 带着继承开启二周目！
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ===================== 8. SETTINGS & SAVE MODAL ===================== */
export const SettingsModal: React.FC<{
  settings: GameSettings;
  saveSlots: SaveSlotMeta[];
  state?: GameState;
  onUpdateSettings: (s: GameSettings) => void;
  onSaveSlot: (slotId: SaveSlotId) => void;
  onChangeUniform?: (uniformId: string) => void;
  onTrialApply?: (game: GameState, restored: boolean) => void;
  onExportSave?: () => void;
  onImportSave?: (rawJson: string) => void;
  onReturnTitle: () => void;
  onStartInherited?: () => void;
  onClose: () => void;
}> = ({
  settings,
  saveSlots,
  state,
  onUpdateSettings,
  onSaveSlot,
  onChangeUniform,
  onTrialApply,
  onExportSave,
  onImportSave,
  onReturnTitle,
  onStartInherited,
  onClose,
}) => {
  const currentUniformId =
    state?.roster.find((p) => p.isProtagonist)?.appearance.uniformId ||
    state?.roster[0]?.appearance.uniformId ||
    'classic_stripe';
  return (
  <div className="modal-backdrop" onClick={onClose}>
    <div className="modal-panel" style={{ maxWidth: 580 }} onClick={(e) => e.stopPropagation()}>
      <div className="modal-header">
        <h2>⚙️ 系统设置与存档管理</h2>
        <button className="btn btn-sm btn-light" onClick={onClose}>
          关闭
        </button>
      </div>
      <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="item-card">
          <div style={{ fontWeight: 800, marginBottom: 4 }}>📱 画面帧率与音效（安卓省电优化）</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className={`tab-btn ${settings.fpsCap === 60 ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ ...settings, fpsCap: 60 })}
            >
              60 FPS 流畅模式
            </button>
            <button
              className={`tab-btn ${settings.fpsCap === 30 ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ ...settings, fpsCap: 30 })}
            >
              30 FPS 省电模式
            </button>
            <button
              className={`tab-btn ${settings.voiceEnabled ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ ...settings, voiceEnabled: !settings.voiceEnabled })}
              role="switch" aria-checked={settings.voiceEnabled}
            >语音开关 {settings.voiceEnabled ? '开' : '关'}</button>
            <button className={`tab-btn ${settings.clutchManualEnabled ? 'active' : ''}`}
              role="switch" aria-checked={settings.clutchManualEnabled}
              onClick={() => onUpdateSettings({ ...settings, clutchManualEnabled: !settings.clutchManualEnabled })}
            >关键局一球决胜 · {settings.clutchManualEnabled ? '手动' : '自动'}{settings.reducedMotion && '（精简模式下自动）'}</button>
            <button className={`tab-btn ${settings.reducedMotion ? 'active' : ''}`}
              role="switch" aria-checked={!!settings.reducedMotion}
              style={{ whiteSpace: 'normal', lineHeight: 1.5 }}
              onClick={() => onUpdateSettings({ ...settings, reducedMotion: !settings.reducedMotion })}
            >精简演出模式（关闭高燃动画与粒子） {settings.reducedMotion ? '开' : '关'}</button>
            <button
              className={`tab-btn ${settings.bgmEnabled ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ ...settings, bgmEnabled: !settings.bgmEnabled })}
            >
              🎵 BGM：{settings.bgmEnabled ? '开' : '关'}
            </button>
            <button
              className={`tab-btn ${settings.sfxEnabled ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ ...settings, sfxEnabled: !settings.sfxEnabled })}
            >
              🔊 音效：{settings.sfxEnabled ? '开' : '关'}
            </button>
          </div>
          {([['bgmVolume', '背景音乐'], ['sfxVolume', '音效'], ['voiceVolume', '语音音量']] as const)
            .map(([key, label]) => <label key={key} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              {label}
              <input type="range" min="0" max="1" step="0.01" style={{ flex: 1 }}
                value={settings[key] ?? 1}
                onChange={e => onUpdateSettings({ ...settings, [key]: e.currentTarget.valueAsNumber })} />
              {Math.round((settings[key] ?? 1) * 100)}%
            </label>)}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontWeight: 800, fontSize: 13 }}>💾 手动存档（切后台时亦会自动静默存档）</div>
          {saveSlots
            .filter((s) => s.slotId !== 'auto')
            .map((slot) => (
              <div
                key={slot.slotId}
                className="item-card"
                style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <div style={{ fontSize: 12 }}>
                  <b>存档槽 {slot.slotId.replace('slot', '')}</b> —{' '}
                  {slot.exists
                    ? `${slot.schoolName} 第${slot.year}学年${slot.month}月 (${slot.protagonistName})`
                    : '空'}
                </div>
                <button className="btn btn-sm btn-primary" onClick={() => onSaveSlot(slot.slotId)}>
                  保存到此槽
                </button>
              </div>
            ))}
        </div>

        {onChangeUniform && (
          <div className="item-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontWeight: 800, fontSize: 13 }}>👕 全队战袍即时换装（含殿堂成就限定球衣）</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {UNIFORMS.map((u) => {
                const unlocked = isUniformUnlocked(u.id, state);
                const rule = LIMITED_UNIFORM_RULES.find((r) => r.uniformId === u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    className={`tab-btn ${currentUniformId === u.id ? 'active' : ''}`}
                    disabled={!unlocked}
                    title={unlocked ? u.name : `未解锁：${rule?.label ?? '成就解锁'}`}
                    onClick={() => onChangeUniform(u.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      opacity: unlocked ? 1 : 0.52,
                    }}
                  >
                    <span
                      style={{
                        width: 11,
                        height: 11,
                        borderRadius: 3,
                        background: u.secondary,
                        border: `2px solid ${u.accent}`,
                      }}
                    />
                    {!unlocked && '🔒 '}
                    {u.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {IS_TAPTAP && state && onTrialApply ? <>
          <TrialBackupPanel state={state} onApply={onTrialApply} />
          <TrialLegalLinks />
        </> : (onExportSave || onImportSave) && (
          <div className="item-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontWeight: 800, fontSize: 13 }}>📦 跨设备存档备份（Windows / 浏览器 / 安卓通用 JSON）</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {onExportSave && (
                <button type="button" className="btn btn-sm btn-gold" onClick={onExportSave}>
                  ⬇️ 导出存档 JSON
                </button>
              )}
              {onImportSave && (
                <label className="btn btn-sm btn-primary" style={{ cursor: 'pointer', margin: 0 }}>
                  ⬆️ 导入存档 JSON
                  <input
                    type="file"
                    accept="application/json,.json"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.currentTarget.files?.[0];
                      e.currentTarget.value = '';
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') onImportSave(reader.result);
                      };
                      reader.readAsText(file, 'utf-8');
                    }}
                  />
                </label>
              )}
            </div>
          </div>
        )}

        {onStartInherited && <button className="btn btn-gold" onClick={onStartInherited}>
          ✨ 开启二周目继承
        </button>}
        <button className="btn btn-sm btn-light" onClick={onReturnTitle}>
          🚪 返回标题画面
        </button>
      </div>
    </div>
  </div>
  );
};
