import React, { useEffect, useMemo, useState } from 'react';
import {
  GameState,
  RivalCharacterId,
  StoryDialogueLine,
  StoryNodeDef,
  StorySpeakerType,
} from '../engine/types';
import { RIVAL_CHARACTER_MAP } from '../data/storyline';
import { ManagerPortrait, PlayerAvatar } from '../renderer/animeArt';

export interface OpeningChoiceOption {
  id: 'passion' | 'tactics' | 'fame';
  label: string;
  rewardHint: string;
}

export const OPENING_STORY_CHOICES: OpeningChoiceOption[] = [
  {
    id: 'passion',
    label: '🔥 「今年就要打进全国夏季总决赛！」',
    rewardHint: '全队士气 +15 · 林小夏好感 +10',
  },
  {
    id: 'tactics',
    label: '📊 「用科学训练和战术打败所有名门！」',
    rewardHint: '战术点 +20 · 苏知秋好感 +10',
  },
  {
    id: 'fame',
    label: '✨ 「让全上海都知道申江中学棒球队！」',
    rewardHint: '声望 +10 · 白书瑶好感 +10',
  },
];

interface StoryDialogModalProps {
  state: GameState;
  node: StoryNodeDef;
  isReplay?: boolean;
  extraLines?: StoryDialogueLine[];
  cgUrl?: string;
  onApplyOpeningChoice?: (choiceId: OpeningChoiceOption['id']) => void;
  onFinish: () => void;
}

const MOOD_META: Record<
  StoryNodeDef['mood'],
  { label: string; gradient: string; icon: string; particle: string }
> = {
  sakura: {
    label: '樱花春风',
    gradient: 'linear-gradient(160deg, #1e1b4b 0%, #701a75 38%, #f472b6 76%, #fef3c7 100%)',
    icon: '🌸',
    particle: '🌸',
  },
  summer: {
    label: '烈日全国赛场',
    gradient: 'linear-gradient(160deg, #0c4a6e 0%, #0284c7 45%, #38bdf8 78%, #fef08a 100%)',
    icon: '☀️',
    particle: '✨',
  },
  sunset: {
    label: '夕阳球场',
    gradient: 'linear-gradient(160deg, #431407 0%, #c2410c 42%, #fb923c 76%, #fde68a 100%)',
    icon: '🌇',
    particle: '🍂',
  },
  winter: {
    label: '寒冬部室',
    gradient: 'linear-gradient(160deg, #0f172a 0%, #1e3a8a 46%, #60a5fa 82%, #e0f2fe 100%)',
    icon: '❄️',
    particle: '❄️',
  },
};

function isRivalSpeaker(s: StorySpeakerType): s is RivalCharacterId {
  return s in RIVAL_CHARACTER_MAP;
}

function detectEmotionBadge(text: string): string | null {
  if (text.includes('！') && (text.includes('全垒打') || text.includes('决胜') || text.includes('誓言') || text.includes('称霸'))) {
    return '🔥';
  }
  if (text.includes('心跳') || text.includes('喜欢') || text.includes('约定') || text.includes('一辈子')) {
    return '💖';
  }
  if (text.includes('？') || text.includes('居然') || text.includes('竟然')) {
    return '❗';
  }
  return null;
}

export const StoryDialogModal: React.FC<StoryDialogModalProps> = ({
  state,
  node,
  isReplay = false,
  extraLines,
  cgUrl,
  onApplyOpeningChoice,
  onFinish,
}) => {
  const allLines = useMemo(
    () => (extraLines && extraLines.length > 0 ? [...node.lines, ...extraLines] : node.lines),
    [node, extraLines]
  );

  const [idx, setIdx] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [hideUi, setHideUi] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [choicePicked, setChoicePicked] = useState<OpeningChoiceOption['id'] | null>(null);

  const currentLine = allLines[Math.min(idx, allLines.length - 1)];
  const isLast = idx >= allLines.length - 1;
  const isTypingDone = typedChars >= currentLine.text.length;
  const showOpeningChoices =
    node.id === 'm01_sakura_oath' &&
    !isReplay &&
    isLast &&
    isTypingDone &&
    !choicePicked &&
    Boolean(onApplyOpeningChoice);

  const mood = MOOD_META[node.mood];
  const protagonist = state.roster.find((p) => p.isProtagonist) ?? state.roster[0];

  // Reset typewriter on line change
  useEffect(() => {
    setTypedChars(0);
  }, [idx, node.id]);

  // Typewriter tick
  useEffect(() => {
    if (typedChars >= currentLine.text.length) return;
    const timer = window.setTimeout(() => {
      setTypedChars((c) => Math.min(currentLine.text.length, c + 2));
    }, 24);
    return () => window.clearTimeout(timer);
  }, [typedChars, currentLine.text]);

  // Auto-play advance
  useEffect(() => {
    if (!autoPlay || !isTypingDone || showOpeningChoices || showLog || hideUi) return;
    const timer = window.setTimeout(() => {
      if (isLast) {
        onFinish();
      } else {
        setIdx((i) => i + 1);
      }
    }, 2100);
    return () => window.clearTimeout(timer);
  }, [autoPlay, isTypingDone, isLast, showOpeningChoices, showLog, hideUi, onFinish]);

  const getSpeakerInfo = (
    speaker: StorySpeakerType
  ): { name: string; badge: string; accent: string } => {
    if (speaker === 'narrator') {
      return { name: '旁白', badge: '剧情演出', accent: '#475569' };
    }
    if (speaker === 'protagonist') {
      return {
        name: protagonist?.name ?? '主角',
        badge: state.schoolName,
        accent: '#1d4ed8',
      };
    }
    if (speaker === 'manager_xiaoxia') {
      return { name: '林小夏', badge: '体能经理', accent: '#d97706' };
    }
    if (speaker === 'manager_zhiqiu') {
      return { name: '苏知秋', badge: '战术经理', accent: '#0f766e' };
    }
    if (speaker === 'manager_yuzhi') {
      return { name: '白书瑶', badge: '应援经理', accent: '#db2777' };
    }
    if (isRivalSpeaker(speaker)) {
      const r = RIVAL_CHARACTER_MAP[speaker];
      return { name: r.name, badge: `${r.schoolName} · ${r.epithet}`, accent: r.accentColor };
    }
    return { name: '部员', badge: state.schoolName, accent: '#334155' };
  };

  const renderPortrait = (speaker: StorySpeakerType) => {
    if (speaker === 'narrator' || cgUrl) return null;
    if (speaker === 'protagonist' && protagonist) {
      return (
        <PlayerAvatar
          appearance={protagonist.appearance}
          position={protagonist.position}
          portraitId={protagonist.portraitId}
          name={protagonist.name}
          isSSR={protagonist.isEasterEggSSR}
          size={144}
        />
      );
    }
    if (speaker === 'manager_xiaoxia') {
      return (
        <ManagerPortrait
          managerId="xiaoxia"
          level={state.managers.xiaoxia?.level ?? 1}
          size={144}
        />
      );
    }
    if (speaker === 'manager_zhiqiu') {
      return (
        <ManagerPortrait
          managerId="zhiqiu"
          level={state.managers.zhiqiu?.level ?? 1}
          size={144}
        />
      );
    }
    if (speaker === 'manager_yuzhi') {
      return (
        <ManagerPortrait
          managerId="yuzhi"
          level={state.managers.yuzhi?.level ?? 1}
          size={144}
        />
      );
    }
    if (isRivalSpeaker(speaker)) {
      const r = RIVAL_CHARACTER_MAP[speaker];
      const src = r.portraitUrl.startsWith('./')
        ? `${import.meta.env.BASE_URL}${r.portraitUrl.slice(2)}`
        : r.portraitUrl;
      return (
        <img
          src={src}
          alt={r.name}
          style={{
            width: 152,
            height: 152,
            objectFit: 'cover',
            borderRadius: 18,
            border: `3px solid ${r.accentColor}`,
            boxShadow: `0 12px 28px rgba(0,0,0,0.45)`,
          }}
        />
      );
    }
    return null;
  };

  const speakerInfo = getSpeakerInfo(currentLine.speaker);
  const portrait = renderPortrait(currentLine.speaker);
  const emoBadge = detectEmotionBadge(currentLine.text);
  const shownText = currentLine.text.slice(0, typedChars);

  const handleAdvance = () => {
    if (hideUi) {
      setHideUi(false);
      return;
    }
    if (showLog || showOpeningChoices) return;
    if (!isTypingDone) {
      setTypedChars(currentLine.text.length);
      return;
    }
    if (isLast) {
      onFinish();
    } else {
      setIdx((i) => i + 1);
    }
  };

  return (
    <div
      className="modal-backdrop"
      style={{
        zIndex: 95,
        background: 'rgba(6, 10, 22, 0.86)',
        padding: 12,
      }}
      onClick={handleAdvance}
    >
      <style>{`
        @keyframes galKenBurns {
          0% { transform: scale(1.0) translate(0, 0); }
          100% { transform: scale(1.07) translate(-1.2%, -0.8%); }
        }
        @keyframes galCharEnter {
          0% { opacity: 0; transform: translateY(18px) scale(0.95); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes galFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-5px); }
        }
        @keyframes galPetalFall {
          0% { transform: translateY(-10%) translateX(0) rotate(0deg); opacity: 0; }
          15% { opacity: 0.85; }
          85% { opacity: 0.85; }
          100% { transform: translateY(110%) translateX(30px) rotate(180deg); opacity: 0; }
        }
      `}</style>

      <div
        className="modal-card"
        style={{
          maxWidth: 880,
          width: '96vw',
          height: 'min(86vh, 560px)',
          padding: 0,
          overflow: 'hidden',
          position: 'relative',
          border: '2px solid rgba(250, 204, 21, 0.65)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.65)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#0f172a',
        }}
        onClick={(e) => {
          e.stopPropagation();
          handleAdvance();
        }}
      >
        {/* LAYER 1: Animated Ken-Burns Scenic / CG Backdrop */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: mood.gradient,
            overflow: 'hidden',
            zIndex: 0,
          }}
        >
          {cgUrl && (
            <img
              src={cgUrl}
              alt={node.title}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                animation: 'galKenBurns 14s ease-in-out infinite alternate',
              }}
            />
          )}
          {/* Ambient drifting mood particles */}
          {[0, 1, 2, 3, 4, 5, 6].map((pIdx) => (
            <span
              key={pIdx}
              style={{
                position: 'absolute',
                left: `${10 + pIdx * 13}%`,
                top: '-8%',
                fontSize: 16 + (pIdx % 3) * 5,
                pointerEvents: 'none',
                animation: `galPetalFall ${5.5 + pIdx * 0.7}s linear infinite`,
                animationDelay: `${pIdx * 0.6}s`,
                opacity: 0.75,
              }}
            >
              {mood.particle}
            </span>
          ))}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, rgba(15,23,42,0.45) 0%, rgba(15,23,42,0.08) 45%, rgba(10,16,30,0.82) 100%)',
            }}
          />
        </div>

        {/* LAYER 2: Top Chapter Bar */}
        {!hideUi && (
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 18px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  background: 'rgba(15,23,42,0.78)',
                  color: '#fde047',
                  border: '1px solid rgba(250,204,21,0.6)',
                  borderRadius: 999,
                  padding: '4px 12px',
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                {mood.icon} {node.title}
              </span>
              <span style={{ color: '#e2e8f0', fontSize: 12, fontWeight: 700, textShadow: '0 1px 4px #000' }}>
                {node.subtitle}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                className={`btn btn-sm ${autoPlay ? 'btn-gold' : 'btn-light'}`}
                onClick={() => setAutoPlay((v) => !v)}
              >
                {autoPlay ? '⏸ 自动中' : '▶ 自动'}
              </button>
              <button className="btn btn-sm btn-light" onClick={() => setShowLog(true)}>
                📜 履历
              </button>
              <button className="btn btn-sm btn-light" onClick={() => setHideUi(true)}>
                👁 赏图
              </button>
              <button className="btn btn-sm btn-light" onClick={onFinish}>
                ⏭ 跳过
              </button>
            </div>
          </div>
        )}

        {/* LAYER 3: Center Character Stage (Animated Slide-In + Breathing + Emotion Bubble) */}
        {!hideUi && portrait && (
          <div
            key={`${currentLine.speaker}-${idx}`}
            style={{
              position: 'relative',
              zIndex: 2,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'flex-end',
              flex: 1,
              paddingBottom: 6,
              animation: 'galCharEnter 0.32s ease-out',
            }}
          >
            <div style={{ position: 'relative', animation: 'galFloat 3.4s ease-in-out infinite' }}>
              {portrait}
              {emoBadge && (
                <span
                  style={{
                    position: 'absolute',
                    top: -10,
                    right: -12,
                    background: '#fff',
                    borderRadius: 999,
                    width: 34,
                    height: 34,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 18,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
                  }}
                >
                  {emoBadge}
                </span>
              )}
            </div>
          </div>
        )}

        {/* LAYER 4: Opening Interactive Branch Choices */}
        {!hideUi && showOpeningChoices && (
          <div
            style={{
              position: 'relative',
              zIndex: 4,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              padding: '0 28px 12px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ textAlign: 'center', color: '#fef08a', fontWeight: 900, fontSize: 13 }}>
              ★ 做出你的高一开学宣言（影响初始加成与经理好感）
            </div>
            {OPENING_STORY_CHOICES.map((opt) => (
              <button
                key={opt.id}
                className="btn btn-primary"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 16px',
                  background: 'rgba(15, 23, 42, 0.9)',
                  border: '2px solid #facc15',
                  color: '#fff',
                }}
                onClick={() => {
                  setChoicePicked(opt.id);
                  onApplyOpeningChoice?.(opt.id);
                  onFinish();
                }}
              >
                <span style={{ fontWeight: 900, fontSize: 14 }}>{opt.label}</span>
                <span style={{ fontSize: 12, color: '#fde047', fontWeight: 700 }}>{opt.rewardHint}</span>
              </button>
            ))}
          </div>
        )}

        {/* LAYER 5: Galgame Translucent Dialogue Box */}
        {!hideUi && (
          <div
            style={{
              position: 'relative',
              zIndex: 3,
              margin: '0 18px 16px',
              background: 'rgba(10, 16, 30, 0.88)',
              border: `2px solid ${speakerInfo.accent}`,
              borderRadius: 16,
              padding: '14px 18px',
              boxShadow: '0 10px 28px rgba(0,0,0,0.5)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    background: speakerInfo.accent,
                    color: '#fff',
                    fontWeight: 900,
                    fontSize: 14,
                    padding: '3px 12px',
                    borderRadius: 999,
                  }}
                >
                  {speakerInfo.name}
                </span>
                <span style={{ color: '#94a3b8', fontSize: 12, fontWeight: 700 }}>
                  {speakerInfo.badge}
                </span>
              </div>
              <span style={{ color: '#94a3b8', fontSize: 11 }}>
                {idx + 1} / {allLines.length}
              </span>
            </div>

            <div
              style={{
                color: '#f8fafc',
                fontSize: 15,
                lineHeight: 1.65,
                minHeight: 50,
                fontWeight: 600,
              }}
            >
              {shownText}
              {!isTypingDone && <span style={{ color: '#facc15' }}>▌</span>}
            </div>

            {!isReplay && node.rewardSummary && isLast && isTypingDone && !showOpeningChoices && (
              <div
                style={{
                  marginTop: 8,
                  padding: '5px 10px',
                  borderRadius: 8,
                  background: 'rgba(250, 204, 21, 0.16)',
                  color: '#fde047',
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                🎁 章节奖励：{node.rewardSummary}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
              <span style={{ color: '#fde047', fontSize: 12, fontWeight: 800 }}>
                {!isTypingDone
                  ? '点击快速显示 ▸'
                  : showOpeningChoices
                    ? '请选择你的开学宣言 ▴'
                    : isLast
                      ? '点击完成本幕 ✔'
                      : '点击继续 ▾'}
              </span>
            </div>
          </div>
        )}

        {/* Backlog Overlay */}
        {showLog && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 10,
              background: 'rgba(10, 16, 30, 0.94)',
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, color: '#fde047' }}>📜 对话履历</h3>
              <button className="btn btn-sm btn-light" onClick={() => setShowLog(false)}>
                返回剧情
              </button>
            </div>
            <div style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {allLines.slice(0, idx + 1).map((ln, i) => {
                const sp = getSpeakerInfo(ln.speaker);
                return (
                  <div
                    key={i}
                    style={{
                      background: 'rgba(30, 41, 59, 0.85)',
                      borderRadius: 10,
                      padding: '8px 12px',
                      borderLeft: `3px solid ${sp.accent}`,
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#fde047', marginBottom: 3 }}>
                      {sp.name}
                    </div>
                    <div style={{ fontSize: 13, color: '#e2e8f0', lineHeight: 1.5 }}>{ln.text}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
