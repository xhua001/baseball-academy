import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GameState,
  RivalCharacterId,
  StoryDialogueLine,
  StoryNodeDef,
  StorySpeakerType,
} from '../engine/types';
import { RIVAL_CHARACTER_MAP } from '../data/storyline';
import { ManagerPortrait, PlayerAvatar } from '../renderer/animeArt';
import { audioEngine } from '../engine/audioEngine';
import type { HeroineCue } from '../data/voiceManifest';

import { GalgameStage, emotionNames } from './GalgameStage';
import { RivalBadge } from './RivalBadge';
import type { GameSettings, HeroineId } from '../engine/types';
import { HEROINES, type HeroineLine, type ChapterChoice } from '../data/heroinesV4';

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
  reducedMotion?: boolean;
  isReplay?: boolean;
  extraLines?: StoryDialogueLine[];
  cgUrl?: string;
  onApplyOpeningChoice?: (choiceId: OpeningChoiceOption['id']) => void;
  onFinish: () => void;
}

const MOOD_META: Record<
  StoryNodeDef['mood'],
  { label: string; gradient: string; icon: string; particle: string; defaultBg: string }
> = {
  sakura: {
    label: '金秋校园',
    gradient: 'linear-gradient(160deg, #1e1b4b 0%, #701a75 38%, #f472b6 76%, #fef3c7 100%)',
    icon: '🌸',
    particle: '🌸',
    defaultBg: 'assets/manga/cg/op_01_campus_gate.webp',
  },
  summer: {
    label: '烈日全国赛场',
    gradient: 'linear-gradient(160deg, #0c4a6e 0%, #0284c7 45%, #38bdf8 78%, #fef08a 100%)',
    icon: '☀️',
    particle: '✨',
    defaultBg: 'assets/manga/cg/op_02_pitch_swing.webp',
  },
  sunset: {
    label: '夕阳球场',
    gradient: 'linear-gradient(160deg, #431407 0%, #c2410c 42%, #fb923c 76%, #fde68a 100%)',
    icon: '🌇',
    particle: '🍂',
    defaultBg: 'assets/manga/cg/op_01_campus_gate.webp',
  },
  winter: {
    label: '寒冬部室',
    gradient: 'linear-gradient(160deg, #0f172a 0%, #1e3a8a 46%, #60a5fa 82%, #e0f2fe 100%)',
    icon: '❄️',
    particle: '❄️',
    defaultBg: 'assets/manga/cg/op_03_managers_welcome.webp',
  },
};

interface OpeningShotConfig {
  bg: string;
  camera: 'zoom_in' | 'pan_right' | 'impact_shake';
  flash?: boolean;
  hidePortrait?: boolean;
}

const OPENING_LINE_SHOTS: OpeningShotConfig[] = [
  { bg: 'assets/manga/cg/op_01_campus_gate.webp', camera: 'zoom_in', hidePortrait: true },
  { bg: 'assets/manga/cg/op_03_managers_welcome.webp', camera: 'pan_right', flash: true, hidePortrait: true },
  { bg: 'assets/manga/cg/op_03_managers_welcome.webp', camera: 'zoom_in', hidePortrait: true },
  { bg: 'assets/manga/cg/op_02_pitch_swing.webp', camera: 'impact_shake', flash: true, hidePortrait: true },
];

function isRivalSpeaker(s: StorySpeakerType): s is RivalCharacterId {
  return s in RIVAL_CHARACTER_MAP;
}

function detectEmotionBadge(text: string): string | null {
  if (text.includes('！') && (text.includes('全垒打') || text.includes('决胜') || text.includes('誓言') || text.includes('称霸') || text.includes('世界'))) {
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

export interface PersonalScene {
  id: HeroineId;
  title: string;
  bg: string;
  weather: React.ComponentProps<typeof GalgameStage>['weather'];
  lines: HeroineLine[];
  choices: ChapterChoice[];
  cg?: string;
  cgStart?: number;
  audioUrl?: (index: number) => string | undefined;
  voiceCue?: HeroineCue;
}

interface PersonalProps {
  scene: PersonalScene;
  state: GameState;
  settings: GameSettings;
  onSettings: (settings: GameSettings) => void;
  onCancel: () => void;
  onComplete: (index: number) => void;
}

export function StoryDialogModal(props: StoryDialogModalProps | PersonalProps) {
  return 'scene' in props ? <PersonalStory {...props} /> : <MainStory {...props} />;
}

function PersonalStory({ scene, state, settings, onSettings, onCancel, onComplete }: PersonalProps) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number>();
  const [auto, setAuto] = useState(false);
  const [log, setLog] = useState(false);
  const [hide, setHide] = useState(false);
  const [chars, setChars] = useState(0);
  const done = useRef(false);
  const profile = HEROINES[scene.id];
  const route = state.romance[scene.id];
  const choice = picked === undefined ? undefined : scene.choices[picked];
  const line = choice?.reply ?? scene.lines[idx];
  const last = !!choice || idx === scene.lines.length - 1;
  const choosing = last && !choice && scene.choices.length > 0;
  const typed = !!settings.reducedMotion || chars >= line.text.length;
  const isCg = !!scene.cg && idx >= (scene.cgStart ?? 0);
  const speaker = (l: HeroineLine) => l.speaker === 'me' ? '我' : l.speaker ? '旁白' : profile.name;
  const clip = scene.audioUrl?.(choice ? scene.lines.length + (picked ?? 0) : idx);
  const voice = settings.voiceEnabled;
  const volume = settings.voiceVolume;
  // The fifth act opens on a shared scene. Keep the confession with its true-love CG.
  const cueIndex = scene.voiceCue === 'confess' ? scene.cgStart : 0;
  const cue = !choice && idx === cueIndex ? scene.voiceCue : undefined;

  useEffect(() => {
    if (typed || hide || log) return;
    const timer = window.setTimeout(() => setChars(c => c + 2), 32);
    return () => window.clearTimeout(timer);
  }, [chars, line, typed, hide, log]);

  useEffect(() => {
    if (!voice || !volume || (!cue && line.speaker) || log || hide || document.hidden) return;
    let stopped = false;
    const speak = () => {
      if (line.speaker || stopped || document.hidden || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      const local = window.speechSynthesis.getVoices().find(v => v.localService && /^zh[-_]CN/i.test(v.lang));
      if (!local) return;
      const utterance = new SpeechSynthesisUtterance(line.text);
      utterance.voice = local;
      utterance.lang = 'zh-CN';
      utterance.volume = volume;
      window.speechSynthesis.speak(utterance);
    };
    const audio = clip ? new Audio(clip) : null;
    // Let the parent apply any voice toggle before deciding whether to play.
    queueMicrotask(async () => {
      if (stopped) return;
      if (cue && await audioEngine.playVoice(`${scene.id}_${cue}`)) return;
      if (stopped) return;
      if (audio) {
        audio.volume = volume;
        void audio.play().catch(speak);
      } else speak();
    });
    const silenceClip = () => {
      if (!document.hidden) return;
      stopped = true;
      audio?.pause();
    };
    document.addEventListener('visibilitychange', silenceClip);
    return () => {
      document.removeEventListener('visibilitychange', silenceClip);
      stopped = true;
      if (cue) audioEngine.stopVoice();
      audio?.pause();
      window.speechSynthesis?.cancel();
    };
  }, [voice, volume, line, clip, cue, scene.id, log, hide]);

  function advance() {
    if (done.current) return;
    if (!typed) { setChars(line.text.length); return; }
    if (choosing) return;
    if (last) {
      done.current = true;
      onComplete(picked ?? 0);
    } else {
      setChars(0);
      setIdx(idx + 1);
    }
  }

  useEffect(() => {
    if (!auto || !typed || choosing || hide || log || last) return;
    const timer = window.setTimeout(() => { setChars(0); setIdx(idx + 1); }, Math.max(1700, line.text.length * (voice ? 240 : 90)));
    return () => window.clearTimeout(timer);
  }, [auto, typed, choosing, hide, log, last, idx, line, voice]);

  return <div className="vn-film" role="dialog" aria-label={scene.title}>
    <GalgameStage id={scene.id} emotion={line.expression} bg={isCg ? scene.cg! : scene.bg}
      weather={scene.weather} cg={isCg} reduced={settings.reducedMotion} speaking={!line.speaker}
      special={route.outfit === 'special'} />
    {hide ? <button className="vn-restore" onClick={() => setHide(false)}>显示对话</button> : <>
      <header>
        <strong>{scene.title}</strong>
        <button aria-pressed={voice} onClick={() => onSettings({ ...settings, voiceEnabled: !voice })}>语音 {voice ? '开' : '关'}</button>
        <button aria-pressed={auto} onClick={() => setAuto(!auto)}>自动</button>
        <button disabled={last} onClick={() => { setIdx(scene.lines.length - 1); setChars(Infinity); }}>快进</button>
        <button onClick={() => setLog(!log)}>{log ? '返回' : '回看'}</button>
        <button onClick={() => setHide(true)}>隐藏</button>
        {!choice && <button onClick={onCancel}>退出</button>}
      </header>
      {log ? <section className="vn-log">
        {scene.lines.slice(0, idx + 1).map((l, i) => <p key={i}><b>{speaker(l)}</b>　{l.text}</p>)}
        {choice && <><p>我　{choice.text}</p><p>{profile.name}　{line.text}</p></>}
      </section> : <section className="vn-dialog">
        <button className="vn-line" onClick={advance}>
          <b style={{ borderColor: profile.color }}>{speaker(line)}　<small>{emotionNames[line.expression]}</small></b>
          <em>♥ {Math.max(0, Math.min(100, route.heartbeat + (choice?.heartbeat ?? 0)))}</em>
          <span className={isCg ? 'vn-letter' : ''}>{typed ? line.text : line.text.slice(0, chars)}</span>
          <small>{typed && last ? choosing ? '请选择' : '完成 ✓' : '继续 ▸'}</small>
        </button>
        {choosing && typed && scene.choices.map((c, i) =>
          <button className="vn-option" key={i} onClick={() => { setPicked(i); setChars(0); }}>{c.text}</button>)}
      </section>}
    </>}
  </div>;
}

const MainStory: React.FC<StoryDialogModalProps> = ({
  state,
  node,
  reducedMotion = false,
  isReplay = false,
  extraLines,
  cgUrl,
  onApplyOpeningChoice,
  onFinish,
}) => {
  const isOpeningNode = node.id === 'm01_sakura_oath';
  const allLines = useMemo(
    () => (extraLines && extraLines.length > 0 ? [...node.lines, ...extraLines] : node.lines),
    [node, extraLines]
  );

  // Full-screen animated anime intro sequence for m01_sakura_oath:
  // stage 0: Shot 1 Campus Gate pan + poetic caption (0..2.0s)
  // stage 1: Flash cut + Shot 2 Home Run Impact + Animated Title Card Wipe (2.0..4.4s)
  // stage 2: Interactive Full-Screen CG Galgame Dialogue
  const [introStage, setIntroStage] = useState<0 | 1 | 2>(isOpeningNode && !reducedMotion ? 0 : 2);
  const [idx, setIdx] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [hideUi, setHideUi] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [flashKey, setFlashKey] = useState(0);
  const [choicePicked, setChoicePicked] = useState<OpeningChoiceOption['id'] | null>(null);
  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const safeFinish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinishRef.current();
  };

  // Reset all local cutscene state cleanly when node.id changes
  useEffect(() => {
    finishedRef.current = false;
    setIntroStage(isOpeningNode && !reducedMotion ? 0 : 2);
    setIdx(0);
    setTypedChars(0);
    setAutoPlay(false);
    setHideUi(false);
    setShowLog(false);
    setChoicePicked(null);
  }, [node.id, isOpeningNode, reducedMotion]);

  const currentLine = allLines[Math.min(idx, allLines.length - 1)];
  const isLast = idx >= allLines.length - 1;
  const isTypingDone = reducedMotion || typedChars >= currentLine.text.length;
  const showOpeningChoices =
    isOpeningNode &&
    introStage === 2 &&
    !isReplay &&
    isLast &&
    isTypingDone &&
    !choicePicked &&
    Boolean(onApplyOpeningChoice);

  const mood = MOOD_META[node.mood];
  const protagonist = state.roster.find((p) => p.isProtagonist) ?? state.roster[0];

  // Opening anime pre-roll cutscene choreography
  useEffect(() => {
    if (!isOpeningNode) return;
    if (introStage === 0) {
      const t1 = window.setTimeout(() => {
        audioEngine.playSfx('fastball');
        setFlashKey((k) => k + 1);
        setIntroStage(1);
      }, 2100);
      return () => window.clearTimeout(t1);
    }
    if (introStage === 1) {
      const t2 = window.setTimeout(() => {
        setFlashKey((k) => k + 1);
        setIntroStage(2);
      }, 2500);
      return () => window.clearTimeout(t2);
    }
  }, [isOpeningNode, introStage]);

  // Trigger flash & SFX on dramatic line transitions
  useEffect(() => {
    if (!reducedMotion && isOpeningNode && introStage === 2) {
      const shot = OPENING_LINE_SHOTS[Math.min(idx, OPENING_LINE_SHOTS.length - 1)];
      if (shot?.flash) {
        setFlashKey((k) => k + 1);
        if (shot.camera === 'impact_shake') {
          audioEngine.playSfx('fastball');
        }
      }
    }
  }, [idx, node.id, isOpeningNode, introStage, reducedMotion]);

  // Typewriter tick
  useEffect(() => {
    if (introStage !== 2 || isTypingDone) return;
    const timer = window.setTimeout(() => {
      setTypedChars((c) => Math.min(currentLine.text.length, c + 2));
    }, 24);
    return () => window.clearTimeout(timer);
  }, [typedChars, currentLine.text, introStage, isTypingDone]);

  // Auto-play advance (uses ref so parent re-renders never reset timer!)
  useEffect(() => {
    if (introStage !== 2 || !autoPlay || !isTypingDone || showOpeningChoices || showLog || hideUi) return;
    const timer = window.setTimeout(() => {
      if (isLast) {
        safeFinish();
      } else {
        setTypedChars(0);
        setIdx((i) => i + 1);
      }
    }, 2100);
    return () => window.clearTimeout(timer);
  }, [introStage, autoPlay, idx, isTypingDone, isLast, showOpeningChoices, showLog, hideUi]);

  // Determine current full-screen CG & camera motion
  const openingShot = isOpeningNode
    ? OPENING_LINE_SHOTS[Math.min(idx, OPENING_LINE_SHOTS.length - 1)]
    : null;

  const activeBgPath =
    introStage === 0
      ? 'assets/manga/cg/op_01_campus_gate.webp'
      : introStage === 1
        ? 'assets/manga/cg/op_02_pitch_swing.webp'
        : cgUrl
          ? cgUrl
          : openingShot
            ? openingShot.bg
            : mood.defaultBg;

  const resolvedBgUrl = activeBgPath.startsWith('http') || activeBgPath.startsWith('/')
    ? activeBgPath
    : activeBgPath.startsWith('./')
      ? `${import.meta.env.BASE_URL}${activeBgPath.slice(2)}`
      : `${import.meta.env.BASE_URL}${activeBgPath}`;

  const activeCamera =
    introStage === 0
      ? 'zoom_in'
      : introStage === 1
        ? 'impact_shake'
        : openingShot?.camera ?? 'zoom_in';

  const getSpeakerInfo = (
    speaker: StorySpeakerType
  ): { name: string; badge: string; accent: string } => {
    if (speaker === 'narrator') {
      return { name: '旁白', badge: '全屏剧情演出', accent: '#475569' };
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
    if (speaker === 'narrator' || cgUrl || openingShot?.hidePortrait) return null;
    if (speaker === 'protagonist' && protagonist) {
      return (
        <PlayerAvatar
          appearance={protagonist.appearance}
          position={protagonist.position}
          portraitId={protagonist.portraitId}
          name={protagonist.name}
          isSSR={protagonist.isEasterEggSSR}
          size={148}
        />
      );
    }
    if (speaker === 'manager_xiaoxia') {
      return <ManagerPortrait managerId="xiaoxia" level={state.managers.xiaoxia?.level ?? 1} size={148} />;
    }
    if (speaker === 'manager_zhiqiu') {
      return <ManagerPortrait managerId="zhiqiu" level={state.managers.zhiqiu?.level ?? 1} size={148} />;
    }
    if (speaker === 'manager_yuzhi') {
      return <ManagerPortrait managerId="yuzhi" level={state.managers.yuzhi?.level ?? 1} size={148} />;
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
            width: 158,
            height: 158,
            objectFit: 'cover',
            borderRadius: 18,
            border: `3px solid ${r.accentColor}`,
            boxShadow: '0 14px 32px rgba(0,0,0,0.55)',
          }}
        />
      );
    }
    return null;
  };

  const speakerInfo = getSpeakerInfo(currentLine.speaker);
  const portrait = introStage === 2 ? renderPortrait(currentLine.speaker) : null;
  const emoBadge = detectEmotionBadge(currentLine.text);
  const shownText = isTypingDone ? currentLine.text : currentLine.text.slice(0, typedChars);

  const handleAdvance = () => {
    if (introStage < 2) {
      // Allow clicking during intro animation to advance to next cutscene beat
      setFlashKey((k) => k + 1);
      setIntroStage((s) => (s === 0 ? 1 : 2));
      return;
    }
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
      safeFinish();
    } else {
      setTypedChars(0);
      setIdx((i) => i + 1);
    }
  };

  const bgAnimName =
    activeCamera === 'impact_shake'
      ? 'galImpactShake 0.55s ease-out, galZoomIn 12s ease-out forwards'
      : activeCamera === 'pan_right'
        ? 'galPanRight 12s ease-in-out infinite alternate'
        : 'galZoomIn 14s ease-out forwards';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 98,
        background: '#050814',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        userSelect: 'none',
        cursor: 'pointer',
      }}
      onClick={handleAdvance}
    >
      <style>{`
        .story-toolbar {
          flex: none;
          gap: 8px;
          padding: calc(var(--safe-top) + 14px) calc(var(--safe-right) + 22px) 14px calc(var(--safe-left) + 22px);
        }
        .story-toolbar > div:first-child { min-width: 0; }
        .story-toolbar span { white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
        .story-toolbar > div:last-child { white-space: nowrap; flex: none; }
        .story-stack {
          position: relative;
          z-index: 5;
          min-height: 0;
          overflow-y: auto;
          padding: 0 var(--safe-right) var(--safe-bottom) var(--safe-left);
        }
        .story-oath { margin: 0 auto 14px; gap: 8px; }
        .story-oath .btn { padding: 11px 18px; }
        .story-dialogue { padding: 16px 22px; margin: 0 auto 20px; }
        .story-text { font-size: 16.5px; line-height: 1.7; min-height: 54px; }
        @media (max-height: 480px) {
          .story-toolbar { padding: calc(var(--safe-top) + 4px) calc(var(--safe-right) + 8px) 6px calc(var(--safe-left) + 8px); }
          .story-toolbar span + span { display: none; }
          .story-toolbar .btn { padding: 3px 7px; min-height: 30px; }
          .story-oath { margin-bottom: 8px; gap: 5px; }
          .story-oath .btn { padding: 4px 10px; min-height: 36px; }
          .story-dialogue { margin-bottom: 6px; padding: 6px 12px; }
          .story-text { font-size: 15px; line-height: 1.4; min-height: 0; }
        }
        @keyframes galZoomIn {
          0% { transform: scale(1.0) translate(0, 0); }
          100% { transform: scale(1.09) translate(-1%, -0.8%); }
        }
        @keyframes galPanRight {
          0% { transform: scale(1.08) translateX(-2.2%); }
          100% { transform: scale(1.08) translateX(2.2%); }
        }
        @keyframes galImpactShake {
          0% { transform: scale(1.14) translate(0, 0); }
          18% { transform: scale(1.12) translate(-10px, 6px); }
          36% { transform: scale(1.10) translate(9px, -6px); }
          54% { transform: scale(1.08) translate(-6px, 4px); }
          72% { transform: scale(1.06) translate(4px, -2px); }
          100% { transform: scale(1.05) translate(0, 0); }
        }
        @keyframes galFlashFade {
          0% { opacity: 0.92; }
          100% { opacity: 0; }
        }
        @keyframes galTitleWipe {
          0% { opacity: 0; transform: scale(1.18) translateY(14px); letter-spacing: 14px; }
          35% { opacity: 1; transform: scale(1.0) translateY(0); letter-spacing: 5px; }
          100% { opacity: 1; transform: scale(1.0) translateY(0); letter-spacing: 6px; }
        }
        @keyframes galCharEnter {
          0% { opacity: 0; transform: translateY(20px) scale(0.94); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes galFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        @keyframes galPetalFall {
          0% { transform: translateY(-10vh) translateX(0) rotate(0deg); opacity: 0; }
          15% { opacity: 0.85; }
          85% { opacity: 0.85; }
          100% { transform: translateY(108vh) translateX(48px) rotate(220deg); opacity: 0; }
        }
      `}</style>

      {/* LAYER 1: Full-Viewport 100vw x 100vh Animated Anime CG Backdrop */}
      <div style={{ position: 'absolute', inset: 0, background: mood.gradient, zIndex: 0 }}>
        <img
          key={resolvedBgUrl}
          src={resolvedBgUrl}
          alt={node.title}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            animation: reducedMotion ? 'none' : bgAnimName,
          }}
        />
        {/* Ambient drifting mood particles */}
        {!reducedMotion && [0, 1, 2, 3, 4, 5, 6, 7, 8].map((pIdx) => (
          <span
            key={pIdx}
            style={{
              position: 'absolute',
              left: `${6 + pIdx * 11}%`,
              top: '-6%',
              fontSize: 18 + (pIdx % 3) * 6,
              pointerEvents: 'none',
              animation: `galPetalFall ${5.2 + pIdx * 0.65}s linear infinite`,
              animationDelay: `${pIdx * 0.55}s`,
              opacity: 0.8,
            }}
          >
            {mood.particle}
          </span>
        ))}
        {/* Subtle cinema vignette */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              introStage < 2
                ? 'radial-gradient(circle at center, rgba(0,0,0,0.05) 35%, rgba(5,8,20,0.58) 100%)'
                : 'linear-gradient(180deg, rgba(5,8,20,0.42) 0%, rgba(5,8,20,0.04) 44%, rgba(5,8,20,0.84) 100%)',
          }}
        />
      </div>

      {/* LAYER 1.5: White Flash Cut Transition Overlay */}
      {!reducedMotion && flashKey > 0 && (
        <div
          key={`flash-${flashKey}`}
          style={{
            position: 'absolute',
            inset: 0,
            background: '#ffffff',
            zIndex: 8,
            pointerEvents: 'none',
            animation: 'galFlashFade 0.55s ease-out forwards',
          }}
        />
      )}

      {/* CINEMA LETTERBOX BARS during Opening Intro Pre-Roll */}
      {introStage < 2 && (
        <>
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '10vh', background: '#03050c', zIndex: 5 }} />
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '10vh', background: '#03050c', zIndex: 5 }} />
        </>
      )}

      {/* OPENING ANIME PRE-ROLL OVERLAYS (Stage 0 & Stage 1) */}
      {introStage === 0 && (
        <div
          style={{
            position: 'relative',
            zIndex: 6,
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: 24,
          }}
        >
          <div
            style={{
              background: 'rgba(5, 8, 20, 0.62)',
              borderTop: '2px solid #facc15',
              borderBottom: '2px solid #facc15',
              padding: '16px 38px',
              animation: 'galTitleWipe 1.6s ease-out forwards',
            }}
          >
            <div style={{ color: '#fde047', fontSize: 16, fontWeight: 800, letterSpacing: 4 }}>
              高一 · 金秋九月 · 新的篇章
            </div>
            <div style={{ color: '#ffffff', fontSize: 34, fontWeight: 900, marginTop: 6, textShadow: '0 4px 18px rgba(0,0,0,0.8)' }}>
              {state.schoolName} · 棒球部启程
            </div>
          </div>
          <div style={{ position: 'absolute', bottom: '13vh', color: 'rgba(255,255,255,0.75)', fontSize: 12 }}>
            点击屏幕可加速过场 ▸
          </div>
        </div>
      )}

      {introStage === 1 && (
        <div
          style={{
            position: 'relative',
            zIndex: 6,
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: 24,
          }}
        >
          <div
            style={{
              background: 'linear-gradient(90deg, rgba(15,23,42,0) 0%, rgba(15,23,42,0.84) 20%, rgba(15,23,42,0.84) 80%, rgba(15,23,42,0) 100%)',
              padding: '24px 64px',
              animation: 'galTitleWipe 1.2s ease-out forwards',
            }}
          >
            <div style={{ color: '#facc15', fontSize: 44, fontWeight: 900, textShadow: '0 4px 24px rgba(0,0,0,0.9)' }}>
              青春全垒打：棒球学院物语
            </div>
            <div style={{ color: '#e2e8f0', fontSize: 18, fontWeight: 700, marginTop: 8, letterSpacing: 4 }}>
              把高中三年的青春，轰向全国总决赛与世界之巅！
            </div>
          </div>
          <div style={{ position: 'absolute', bottom: '13vh', color: 'rgba(255,255,255,0.75)', fontSize: 12 }}>
            点击进入剧情 ▸
          </div>
        </div>
      )}

      {/* INTERACTIVE FULL-SCREEN GALGAME STAGE (Stage 2) */}
      {introStage === 2 && !hideUi && (
        <div
          style={{
            position: 'relative',
            zIndex: 6,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
          className="story-toolbar"
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                background: 'rgba(10,16,30,0.82)',
                color: '#fde047',
                border: '1.5px solid rgba(250,204,21,0.7)',
                borderRadius: 999,
                padding: '5px 14px',
                fontSize: 13,
                fontWeight: 900,
              }}
            >
              {mood.icon} {node.title}
            </span>
            <span style={{ color: '#f8fafc', fontSize: 13, fontWeight: 700, textShadow: '0 2px 6px #000' }}>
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
            <button
              className="btn btn-sm btn-light"
              onClick={() => {
                if (isOpeningNode && !isReplay && !choicePicked && onApplyOpeningChoice) {
                  // Jump straight to final line & show the 3-choice opening oath instead of forfeiting it!
                  setIntroStage(2);
                  const lastIdx = allLines.length - 1;
                  setIdx(lastIdx);
                  setTypedChars(allLines[lastIdx].text.length);
                  return;
                }
                safeFinish();
              }}
            >
              ⏭ 跳过
            </button>
          </div>
        </div>
      )}

      {/* Center Character Stage (for non-full-CG chapters) */}
      {introStage === 2 && !hideUi && portrait && (
        <div
          key={`${currentLine.speaker}-${idx}`}
          style={{
            position: 'relative',
            zIndex: 3,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-end',
            flex: 1,
            paddingBottom: 10,
            minHeight: 0,
            animation: reducedMotion ? 'none' : 'galCharEnter 0.32s ease-out',
          }}
        >
          <div style={{ position: 'relative', animation: reducedMotion ? 'none' : 'galFloat 3.4s ease-in-out infinite' }}>
            {portrait}
            {emoBadge && (
              <span
                style={{
                  position: 'absolute',
                  top: -10,
                  right: -12,
                  background: '#fff',
                  borderRadius: 999,
                  width: 36,
                  height: 36,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 19,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
                }}
              >
                {emoBadge}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Spacer when full-screen CG owns the center */}
      {introStage === 2 && (!portrait || hideUi) && <div style={{ flex: 1 }} />}

      {introStage === 2 && !hideUi && (
        <div className="story-stack">
          {/* Opening Interactive 3-Choice Oath Branch */}
          {showOpeningChoices && (
            <div
              style={{
                position: 'relative',
                zIndex: 5,
                maxWidth: 780,
                width: '92%',
                display: 'flex',
                flexDirection: 'column',
              }}
              className="story-oath"
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ textAlign: 'center', color: '#fef08a', fontWeight: 900, fontSize: 14, textShadow: '0 2px 8px #000' }}>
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
                    background: 'rgba(10, 16, 30, 0.9)',
                    border: '2px solid #facc15',
                    color: '#fff',
                  }}
                  onClick={() => {
                    if (finishedRef.current) return;
                    setChoicePicked(opt.id);
                    onApplyOpeningChoice?.(opt.id);
                    safeFinish();
                  }}
                >
                  <span style={{ fontWeight: 900, fontSize: 14.5 }}>{opt.label}</span>
                  <span style={{ fontSize: 12, color: '#fde047', fontWeight: 700 }}>{opt.rewardHint}</span>
                </button>
              ))}
            </div>
          )}

          {/* Full-Width Galgame Dialogue Box at Bottom */}
          <div
            style={{
              position: 'relative',
              zIndex: 4,
              maxWidth: 1020,
              width: '94%',
              background: 'rgba(8, 13, 26, 0.86)',
              backdropFilter: 'blur(6px)',
              border: `2px solid ${speakerInfo.accent}`,
              borderRadius: 18,
              boxShadow: '0 14px 36px rgba(0,0,0,0.6)',
            }}
            className="story-dialogue"
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <span
                  style={{
                    background: speakerInfo.accent,
                    color: '#fff',
                    fontWeight: 900,
                    fontSize: 15,
                    padding: '3px 14px',
                    borderRadius: 999,
                  }}
                >
                  {speakerInfo.name}
                </span>
                <span style={{ color: '#cbd5e1', fontSize: 12.5, fontWeight: 700 }}>
                  {speakerInfo.badge}
                </span>
                {isRivalSpeaker(currentLine.speaker) && <RivalBadge school={currentLine.speaker} />}
              </div>
              <span style={{ color: '#94a3b8', fontSize: 12 }}>
                {idx + 1} / {allLines.length}
              </span>
            </div>

            <div
              className="story-text"
              style={{
                color: '#f8fafc',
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
                  padding: '6px 12px',
                  borderRadius: 8,
                  background: 'rgba(250, 204, 21, 0.16)',
                  color: '#fde047',
                  fontSize: 12.5,
                  fontWeight: 800,
                }}
              >
                🎁 章节奖励：{node.rewardSummary}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
              <span style={{ color: '#fde047', fontSize: 12.5, fontWeight: 800 }}>
                {!isTypingDone
                  ? '点击快速显示 ▸'
                  : showOpeningChoices
                    ? '请选择你的开学宣言 ▴'
                    : isLast
                      ? '点击进入校园 ✔'
                      : '点击继续 ▾'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Backlog Overlay */}
      {showLog && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 12,
            background: 'rgba(8, 13, 26, 0.94)',
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: 900, width: '100%', margin: '0 auto' }}>
            <h3 style={{ margin: 0, color: '#fde047' }}>📜 对话履历</h3>
            <button className="btn btn-sm btn-light" onClick={() => setShowLog(false)}>
              返回剧情
            </button>
          </div>
          <div style={{ overflowY: 'auto', flex: 1, maxWidth: 900, width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {allLines.slice(0, idx + 1).map((ln, i) => {
              const sp = getSpeakerInfo(ln.speaker);
              return (
                <div
                  key={i}
                  style={{
                    background: 'rgba(30, 41, 59, 0.85)',
                    borderRadius: 10,
                    padding: '10px 14px',
                    borderLeft: `3px solid ${sp.accent}`,
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: '#fde047', marginBottom: 4 }}>
                    {sp.name}
                  </div>
                  <div style={{ fontSize: 14, color: '#e2e8f0', lineHeight: 1.55 }}>{ln.text}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
