import React, { useMemo, useState } from 'react';
import {
  GameState,
  RivalCharacterId,
  StoryDialogueLine,
  StoryNodeDef,
  StorySpeakerType,
} from '../engine/types';
import { RIVAL_CHARACTER_MAP } from '../data/storyline';
import { ManagerPortrait, PlayerAvatar } from '../renderer/animeArt';

interface StoryDialogModalProps {
  state: GameState;
  node: StoryNodeDef;
  isReplay?: boolean;
  extraLines?: StoryDialogueLine[];
  onFinish: () => void;
}

const MOOD_META: Record<
  StoryNodeDef['mood'],
  { label: string; gradient: string; icon: string }
> = {
  sakura: {
    label: '樱花春风',
    gradient: 'linear-gradient(135deg, #fdf2f8 0%, #fce7f3 50%, #fef3c7 100%)',
    icon: '🌸',
  },
  summer: {
    label: '烈日全国赛场',
    gradient: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 45%, #fef3c7 100%)',
    icon: '☀️',
  },
  sunset: {
    label: '夕阳球场',
    gradient: 'linear-gradient(135deg, #fff7ed 0%, #fed7aa 55%, #fde68a 100%)',
    icon: '🌇',
  },
  winter: {
    label: '寒冬部室',
    gradient: 'linear-gradient(135deg, #f1f5f9 0%, #e0f2fe 55%, #e2e8f0 100%)',
    icon: '❄️',
  },
};

function isRivalSpeaker(s: StorySpeakerType): s is RivalCharacterId {
  return s in RIVAL_CHARACTER_MAP;
}

export const StoryDialogModal: React.FC<StoryDialogModalProps> = ({
  state,
  node,
  isReplay = false,
  extraLines,
  onFinish,
}) => {
  const allLines = useMemo(
    () => (extraLines && extraLines.length > 0 ? [...node.lines, ...extraLines] : node.lines),
    [node, extraLines]
  );

  const [idx, setIdx] = useState(0);
  const currentLine = allLines[Math.min(idx, allLines.length - 1)];
  const isLast = idx >= allLines.length - 1;
  const mood = MOOD_META[node.mood];
  const protagonist = state.roster.find((p) => p.isProtagonist) ?? state.roster[0];

  const getSpeakerInfo = (
    speaker: StorySpeakerType
  ): { name: string; badge: string; accent: string } => {
    if (speaker === 'narrator') {
      return { name: '旁白', badge: '剧情', accent: '#475569' };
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
      return { name: '白羽织', badge: '应援经理', accent: '#db2777' };
    }
    if (isRivalSpeaker(speaker)) {
      const r = RIVAL_CHARACTER_MAP[speaker];
      return { name: r.name, badge: `${r.schoolName} · ${r.epithet}`, accent: r.accentColor };
    }
    return { name: '部员', badge: state.schoolName, accent: '#334155' };
  };

  const renderPortrait = (speaker: StorySpeakerType) => {
    if (speaker === 'narrator') return null;
    if (speaker === 'protagonist' && protagonist) {
      return (
        <PlayerAvatar
          appearance={protagonist.appearance}
          position={protagonist.position}
          portraitId={protagonist.portraitId}
          name={protagonist.name}
          isSSR={protagonist.isEasterEggSSR}
          size={112}
        />
      );
    }
    if (speaker === 'manager_xiaoxia') {
      return (
        <ManagerPortrait
          managerId="xiaoxia"
          level={state.managers.xiaoxia?.level ?? 1}
          size={112}
        />
      );
    }
    if (speaker === 'manager_zhiqiu') {
      return (
        <ManagerPortrait
          managerId="zhiqiu"
          level={state.managers.zhiqiu?.level ?? 1}
          size={112}
        />
      );
    }
    if (speaker === 'manager_yuzhi') {
      return (
        <ManagerPortrait
          managerId="yuzhi"
          level={state.managers.yuzhi?.level ?? 1}
          size={112}
        />
      );
    }
    if (isRivalSpeaker(speaker)) {
      const r = RIVAL_CHARACTER_MAP[speaker];
      const src = r.portraitUrl.startsWith('./')
        ? `${import.meta.env.BASE_URL}${r.portraitUrl.slice(2)}`
        : r.portraitUrl;
      return (
        <span
          className="story-rival-portrait"
          style={{ borderColor: r.accentColor }}
        >
          <img src={src} alt={r.name} draggable={false} />
        </span>
      );
    }
    return null;
  };

  const info = getSpeakerInfo(currentLine.speaker);

  const handleAdvance = () => {
    if (isLast) {
      onFinish();
    } else {
      setIdx((prev) => prev + 1);
    }
  };

  return (
    <div className="modal-backdrop story-modal-backdrop" role="dialog" aria-modal="true">
      <div className="story-dialog-card">
        <div className="story-dialog-banner" style={{ background: mood.gradient }}>
          <div className="story-banner-meta">
            <span className="story-act-pill">
              {mood.icon} 第 {node.act} 幕 · {node.subtitle}
            </span>
            <h3 className="story-dialog-title">{node.title}</h3>
          </div>
          <button
            type="button"
            className="btn btn-sm story-skip-btn"
            onClick={onFinish}
          >
            {isReplay ? '关闭回看' : '跳过本幕 ⏭'}
          </button>
        </div>

        <div className="story-stage" onClick={handleAdvance}>
          {currentLine.speaker !== 'narrator' && (
            <div
              className={`story-portrait-slot story-portrait-slot--${
                currentLine.side ?? 'left'
              }`}
            >
              {renderPortrait(currentLine.speaker)}
            </div>
          )}

          <div className="story-textbox">
            <div className="story-speaker-row">
              <span
                className="story-speaker-name"
                style={{ backgroundColor: info.accent }}
              >
                {currentLine.speakerName || info.name}
              </span>
              <span className="story-speaker-badge">{info.badge}</span>
              <span className="story-step-counter">
                {idx + 1} / {allLines.length}
              </span>
            </div>
            <p className="story-dialogue-text">{currentLine.text}</p>
          </div>
        </div>

        <div className="story-dialog-footer">
          <div className="story-reward-chip">
            {isReplay ? (
              <span>📖 剧情回看模式（奖励已领取）</span>
            ) : (
              <span>🎁 篇章助力：{node.rewardSummary}</span>
            )}
          </div>
          <button
            type="button"
            className="btn btn-primary story-next-btn"
            onClick={handleAdvance}
          >
            {isLast ? (isReplay ? '结束回看' : '收下助力并继续 ▶') : '下一句 ▶'}
          </button>
        </div>
      </div>
    </div>
  );
};
