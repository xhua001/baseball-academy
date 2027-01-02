import { SCENARIOS, CHALLENGE_MODIFIERS } from '../data/questsAndScenarios';
import { getScenarioScoreMultiplier } from '../engine/scenarioEngine';
import type { ScenarioId, ChallengeModifierId } from '../engine/types';
import React, { useEffect, useState } from 'react';
import { Position, ProtagonistConfig } from '../engine/types';
import {
  isEasterEggName,
  ALL_POSITIONS,
  DEFAULT_SCHOOL_NAME,
  DEFAULT_PROTAGONIST_NAME,
} from '../engine/protagonist';
import { HAIR_COLORS, UNIFORMS } from '../data/traits';
import { LIMITED_UNIFORM_RULES } from '../data/achievements';
import { isUniformUnlocked } from '../engine/achievementEngine';
import { PLAYER_ARTWORK } from '../data/playerArtwork';
import { protagonistArtworkId } from '../engine/portraitAssignment';
import { PlayerAvatar, CampusLook, ScenicBaseballBg } from '../renderer/animeArt';
import { audioEngine } from '../engine/audioEngine';

interface Props {
  onConfirm: (schoolName: string, config: ProtagonistConfig) => void;
  onBack: () => void;
}

const POSITION_LABELS: Record<Position, string> = {
  P: '投手 (P)',
  C: '捕手 (C)',
  '1B': '一垒 (1B)',
  '2B': '二垒 (2B)',
  '3B': '三垒 (3B)',
  SS: '游击 (SS)',
  LF: '左外野 (LF)',
  CF: '中外野 (CF)',
  RF: '右外野 (RF)',
};

const ACCESSORIES = ['无配饰', '学霸眼镜', '热血头带', '青春创可贴'];
const HAIRSTYLES = ['队帽短发', '朝天碎发', '侧分', '蓬松卷发', '高马尾', '齐刘海短发', '双束发', '披肩长发'];
const HAIR_COLOR_NAMES = ['墨黑', '栗棕', '琥珀金', '深海蓝', '绯红', '星紫'];

export const ProtagonistCreator: React.FC<Props> = ({ onConfirm, onBack }) => {
  const [scenarioId, setScenario] = useState<ScenarioId>('standard');
  const [challengeModifiers, setModifiers] = useState<ChallengeModifierId[]>([]);
  const [schoolName, setSchoolName] = useState(DEFAULT_SCHOOL_NAME);
  const [name, setName] = useState(DEFAULT_PROTAGONIST_NAME);
  const [position, setPosition] = useState<Position>('P');
  const [hairStyle, setHairStyle] = useState(0);
  const [hairColor, setHairColor] = useState(HAIR_COLORS[0]);
  const [eyeStyle, setEyeStyle] = useState(0);
  const [accessory, setAccessory] = useState(0);
  const [uniformId, setUniformId] = useState(UNIFORMS[0].id);
  const [manualPortraitIdx, setManualPortraitIdx] = useState<number | null>(null);

  const easterEgg = isEasterEggName(name);

  useEffect(() => {
    if (easterEgg) {
      audioEngine.playSfx('easter_egg');
      setManualPortraitIdx(null);
    }
  }, [easterEgg]);

  const appearance = { hairStyle, hairColor, eyeStyle, accessory, uniformId };
  const autoPortraitId = protagonistArtworkId(hairStyle, position, easterEgg);
  const effectivePortraitId =
    manualPortraitIdx !== null ? PLAYER_ARTWORK[manualPortraitIdx].id : autoPortraitId;
  const activePortraitIdx = Math.max(
    0,
    PLAYER_ARTWORK.findIndex((a) => a.id === effectivePortraitId)
  );
  const activeArt = PLAYER_ARTWORK[activePortraitIdx] || PLAYER_ARTWORK[0];

  const cyclePortrait = (delta: number) => {
    audioEngine.playSfx('click');
    setManualPortraitIdx((activePortraitIdx + delta + PLAYER_ARTWORK.length) % PLAYER_ARTWORK.length);
  };

  return (
    <div
      className="app-root creator-screen"
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    >
      <ScenicBaseballBg variant="spring" />
      <div
        className="modal-panel creator-modal"
        style={{
          position: 'relative',
          zIndex: 10,
          width: 'min(900px, 100%)',
          maxWidth: '100%',
          maxHeight: '92dvh',
        }}
      >
        <div className="modal-header">
          <h2>🎓 男子棒球部 · 新生入学档案</h2>
          <button className="btn btn-sm btn-light" onClick={onBack}>
            返回标题
          </button>
        </div>

        <div className="modal-body creator-body">
          {/* Left Preview Card (Primary CTA stays pinned & visible on mobile landscape!) */}
          <div
            className={`item-card creator-preview ${easterEgg ? 'ssr' : ''}`}
            style={{ alignItems: 'center', textAlign: 'center' }}
          >
            <div className="creator-portraits-row">
              <PlayerAvatar
                appearance={appearance}
                position={position}
                portraitId={effectivePortraitId}
                name={name.trim() || DEFAULT_PROTAGONIST_NAME}
                isSSR={easterEgg}
                size={132}
              />
              <CampusLook gender="male" appearance={appearance} isSSR={easterEgg} size={58} />
            </div>

            <div className="creator-portrait-pager">
              <button
                type="button"
                className="btn btn-sm btn-light"
                onClick={() => cyclePortrait(-1)}
                aria-label="上一款漫画原画"
              >
                ◀
              </button>
              <span title={`原画 ${activeArt.title}`}>
                原画 {String(activePortraitIdx + 1).padStart(2, '0')}/{PLAYER_ARTWORK.length} ·{' '}
                {activeArt.title}
              </span>
              <button
                type="button"
                className="btn btn-sm btn-light"
                onClick={() => cyclePortrait(1)}
                aria-label="下一款漫画原画"
              >
                ▶
              </button>
            </div>

            <div style={{ fontWeight: 900, fontSize: 16 }}>
              {name.trim() || DEFAULT_PROTAGONIST_NAME}
            </div>

            {easterEgg ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'center' }}>
                <span className="badge badge-ssr">🌟 SSR 双刀流传奇彩蛋！</span>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#b45309' }}>
                  球速155km · 力量94 · 巧打92
                </div>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: '#dc2626' }}>
                  🎁 {scenarioId === 'standard' || scenarioId === 'trick_pitch' ? '资金 +¥5,000 + ' : '按剧本资金开局，赠送'}巅峰四件套装备！
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'center' }}>
                <span className="badge badge-sr">SR 潜力学园核心</span>
                <div style={{ fontSize: 11.5, color: '#475569' }}>
                  高一新生 · {POSITION_LABELS[position]}
                </div>
              </div>
            )}

            <button
              className={`btn creator-submit-btn ${easterEgg ? 'btn-gold' : 'btn-accent'}`}
              style={{ width: '100%' }}
              onClick={() =>
                onConfirm(schoolName, {
                  scenarioId, challengeModifiers,
                  name: name.trim() || DEFAULT_PROTAGONIST_NAME,
                  gender: 'male',
                  appearance,
                  position: easterEgg ? 'P' : position,
                  portraitId: effectivePortraitId,
                })
              }
            >
              {easterEgg ? '🔥 以传奇双刀流身份入学！' : '⚾ 正式入学，开启三年！'}
            </button>
          </div>

          {/* Right Customization Controls (independently scrollable on tight mobile screens) */}
          <div className="creator-controls">
            <details className="scenario-panel">
              <summary>🎭 开局剧本 &amp; 挑战词条 · {SCENARIOS.find(s => s.id === scenarioId)?.name} ×{getScenarioScoreMultiplier({ scenarioId, challengeModifiers })}</summary>
              <div className="scenario-options">
                {SCENARIOS.map(s => <button key={s.id} type="button" aria-pressed={s.id === scenarioId}
                  onClick={() => setScenario(s.id)}>{s.name} ×{s.multiplier}</button>)}
              </div>
              <p>{SCENARIOS.find(s => s.id === scenarioId)?.detail}</p>
              <div className="modifier-options">
                {CHALLENGE_MODIFIERS.map(m => <label key={m.id}>
                  <input type="checkbox" checked={challengeModifiers.includes(m.id)} onChange={e => setModifiers(
                    e.target.checked ? [...challengeModifiers, m.id] : challengeModifiers.filter(id => id !== m.id)
                  )} />
                  <span>{m.name} +{m.bonus}%<small>{m.detail}</small></span>
                </label>)}
              </div>
            </details>
            <div className="creator-inputs-grid">
              <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12, fontWeight: 700, minWidth: 0 }}>
                学院名称
                <input
                  value={schoolName}
                  maxLength={10}
                  onChange={(e) => setSchoolName(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '6px 9px',
                    borderRadius: 9,
                    border: '2px solid #cbd5e1',
                    fontSize: 13.5,
                    fontWeight: 700,
                  }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12, fontWeight: 700, minWidth: 0 }}>
                主角姓名
                <input
                  value={name}
                  maxLength={8}
                  onChange={(e) => setName(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '6px 9px',
                    borderRadius: 9,
                    border: easterEgg ? '2px solid #eab308' : '2px solid #cbd5e1',
                    background: easterEgg ? '#fefce8' : '#fff',
                    fontSize: 13.5,
                    fontWeight: 800,
                  }}
                />
              </label>
            </div>

            {!easterEgg && (
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, fontWeight: 700 }}>
                守备位置：
                <select
                  value={position}
                  onChange={(e) => setPosition(e.target.value as Position)}
                  style={{
                    padding: '4px 9px',
                    borderRadius: 8,
                    border: '1.5px solid #cbd5e1',
                    fontWeight: 700,
                  }}
                >
                  {ALL_POSITIONS.map((p) => (
                    <option key={p} value={p}>
                      {POSITION_LABELS[p]}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <p style={{ margin: 0, color: '#50655d', fontSize: 11.5 }}>
              提示：左侧 ◀/▶ 可自选 36 款漫画原画；发色、眉眼、配饰和队服实时同步在「校园造型」小人中。
            </p>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>校园发型：</span>
              {HAIRSTYLES.map((label, i) => (
                <button
                  key={i}
                  className={`tab-btn ${hairStyle === i ? 'active' : ''}`}
                  onClick={() => setHairStyle(i)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>发色：</span>
              {HAIR_COLORS.map((c, i) => (
                <button
                  key={c}
                  title={HAIR_COLOR_NAMES[i]}
                  aria-label={HAIR_COLOR_NAMES[i] + '发色'}
                  aria-pressed={hairColor === c}
                  onClick={() => setHairColor(c)}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: c,
                    border: hairColor === c ? '3px solid #f59e0b' : '2px solid #fff',
                    boxShadow: '0 0 0 1px #64748b',
                    cursor: 'pointer',
                  }}
                />
              ))}

              <span style={{ fontSize: 12, fontWeight: 700, marginLeft: 4 }}>眉眼：</span>
              {[0, 1, 2, 3].map((i) => (
                <button
                  key={i}
                  className={`tab-btn ${eyeStyle === i ? 'active' : ''}`}
                  onClick={() => setEyeStyle(i)}
                >
                  {['清澈', '锐利', '微笑', '星眸'][i]}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>配饰：</span>
              {ACCESSORIES.map((label, i) => (
                <button
                  key={label}
                  className={`tab-btn ${accessory === i ? 'active' : ''}`}
                  onClick={() => setAccessory(i)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                初始队服 / 衣服款式：
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {UNIFORMS.map((u) => {
                  const unlocked = isUniformUnlocked(u.id);
                  const rule = LIMITED_UNIFORM_RULES.find((r) => r.uniformId === u.id);
                  return (
                    <button
                      key={u.id}
                      className={`tab-btn ${uniformId === u.id ? 'active' : ''}`}
                      disabled={!unlocked}
                      title={unlocked ? u.name : `未解锁：${rule?.label ?? '成就解锁'}`}
                      onClick={() => setUniformId(u.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        opacity: unlocked ? 1 : 0.5,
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
          </div>
        </div>
      </div>
    </div>
  );
};
