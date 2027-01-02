import { scenarioOpponent } from './engine/scenarioEngine';
import { buildDailyChallengeMatch, claimDailySupply, recordDailyChallengeResult } from './engine/dailyChallengeEngine';
import { LockerSkitModal } from './components/LockerSkitModal';
import { SeasonalMerchantModal } from './components/SeasonalMerchantModal';
import './components/bondsSetsMerchant.css';
import { QuestTrackerCard } from './components/QuestTrackerCard';
import { DailyChallengeModal } from './components/DailyChallengeModal';
import './components/v6Retention.css';
import { consumePickerPause } from './engine/trialPicker';
import { IS_TAPTAP } from './channel';
import { FreshmanDraftModal } from './components/FreshmanDraftModal';
import { AlumniCoachModal } from './components/AlumniCoachModal';
import { CoachTalentModal } from './components/CoachTalentModal';
import { ProChallengeModal } from './components/ProChallengeModal';
import { getAvailableCoachTalentPoints } from './engine/coachTalentEngine';
import { applyProChallengeVictory, buildLegendDreamTeamRoster, completeFreshmanDraft,
  enterDynastyMode, isProChallengeUnlocked } from './engine/dynastyEngine';
import type { ProWorldTeam } from './data/proWorldTeams';
import './components/v5Dynasty.css';
import { RivalBadge } from './components/RivalBadge';
import { isAwardsDue, claimAnnualAwards } from './engine/awardsEngine';
import { syncHonorWall } from './engine/honorWallStore';
import { HonorWallModal } from './components/HonorWallModal';
import { AnnualAwardsModal } from './components/AnnualAwardsModal';
import React, { useEffect, useRef, useState } from 'react';
import {
  GameSettings,
  GameState,
  MatchState,
  MatchTournamentType,
  MonthPeriod,
  NewGamePlusData,
  PendingEventModal,
  Player,
  ProtagonistConfig,
  RivalSchoolDef,
  ScheduledMatch,
  StoryDialogueLine,
  StoryNodeDef,
  TrainingPointType,
} from './engine/types';
import {
  PERIOD_META,
  advanceKoshienBracket,
  advanceOneMonth,
  applyRandomEventChoice,
  computeGraduationReport,
  finishGraduation,
  createNewGameState,
  expandCampus,
  getScheduledMatchForMonth,
  getScheduledMatchesForMonth,
  getTournamentForMonth,
  markScheduledMatchStatus,
  recruitPlayerFromRival,
  trainPlayerWithPoints,
} from './engine/seasonEngine';
import {
  canDeferGraduationAwards,
  getPendingMatchesForCurrentMonth,
  isU18Pending,
} from './engine/managementEngine';
import {
  completeStoryNode,
  getDueMonthlyStoryNode,
  getStoryReplayExtraLines,
  recordRivalMatchResult,
} from './engine/storyEngine';
import {
  autoPlaceFacilityOnCampus,
  demolishFacility,
  placeFacilityOnCampus,
  relocateFacility,
  upgradeFacility,
} from './engine/campusEngine';
import { addManagerAffection, giveGiftToManager } from './engine/managerEngine';
import { DateHubModal } from './components/DateHubModal';
import { AllStarModal } from './components/AllStarModal';
import { NewspaperArchiveModal } from './components/NewspaperArchiveModal';
import { isAllStarWeekendReady, updateNationalRankings } from './engine/v4GameplayEngine';
import { HEROINE_IDS } from './data/heroinesV4';
import { earnedMemorials } from './data/romanceGallery';
import { triggerHeroineChapter } from './engine/romanceEngine';
import { getUnlockedCgIds, unlockMemorialCg } from './engine/v3MinigamesEngine';
import { applyMatchRewards, createMatchState } from './engine/matchEngine';
import {
  exportSaveJson,
  importSaveJson,
  listSaveSlots,
  loadGameFromSlot,
  loadNewGamePlusData,
  loadSettings,
  saveGameToSlot,
  saveSettings,
  SaveSlotId,
} from './engine/saveManager';
import { TeamChallengeModal } from './components/TeamChallengeModal';
import {
  applyAsyncChallengeRewards,
  snapshotToChallengeRival,
  type SharedTeamSnapshot,
} from './engine/teamShareCodeEngine';
import {
  evaluateAchievements,
  recordMatchAchievementStats,
} from './engine/achievementEngine';
import { audioEngine } from './engine/audioEngine';
import {
  CampusCamera,
  CampusInteractionState,
  computeAutoFitCamera,
  renderIsometricCampus,
  resetCampusMotionState,
  screenToGrid,
  stepCampusChibiMovement,
} from './renderer/isoCampusCanvas';
import { FACILITY_MAP } from './data/facilities';
import { COMBO_MAP } from './data/combos';
import { MANAGER_MAP } from './data/managers';
import { RIVAL_SCHOOLS, generateRecruitCandidatesFromRival } from './data/rivals';
import { TRAITS } from './data/traits';
import { ManagerPortrait } from './renderer/animeArt';
import { TitleScreen } from './components/TitleScreen';
import { ProtagonistCreator } from './components/ProtagonistCreator';
import { MatchView } from './components/MatchView';
import { PointsGuideModal } from './components/PointsGuideModal';
import { ScheduleModal } from './components/ScheduleModal';
import { KoshienBracketModal } from './components/KoshienBracketModal';
import { PostMatchRecruitModal } from './components/PostMatchRecruitModal';
import { ManagementModal } from './components/ManagementModal';
import { OPENING_STORY_CHOICES, StoryDialogModal } from './components/StoryDialogModal';
import { StoryLogModal } from './components/StoryLogModal';
import { TrainingCampModal } from './components/TrainingCampModal';
import { WorldCupDreamTeamModal } from './components/WorldCupDreamTeamModal';
import { MemorialGalleryModal } from './components/MemorialGalleryModal';
import {
  applyLineupPreset,
  getCampKey,
  getCampSeasonForMonth,
  learnOrUpgradeTraitStar,
} from './engine/depthProgressionEngine';
import {
  BuildModal,
  ComboModal,
  EventModal,
  GraduationModal,
  ManagerModal,
  MatchSelectModal,
  RosterModal,
  SettingsModal,
} from './components/GameModals';

type ScreenMode = 'title' | 'create' | 'campus' | 'match';

const WEATHER_ICON: Record<GameState['weather'], string> = {
  sunny: '☀️ 晴',
  sakura: '🌸 樱风',
  rainy: '🌧️ 雨',
  autumn: '🍁 秋晴',
  snowy: '❄️ 雪',
};

export const App: React.FC = () => {
  const [screen, setScreen] = useState<ScreenMode>('title');
  const [state, setState] = useState<GameState | null>(null);
  const proSession = useRef<{ team: ProWorldTeam; game: GameState } | null>(null);
  const challengeSession = useRef<{ snapshot: SharedTeamSnapshot; code: string; game: GameState } | null>(null);
  const [daily, setDaily] = useState<(ReturnType<typeof buildDailyChallengeMatch> & { origin: ScreenMode }) | null>(null);
  const [dailyResult, setDailyResult] = useState('');
  const [activeMatch, setActiveMatch] = useState<MatchState | null>(null);
  const [ngPlus, setNgPlus] = useState<NewGamePlusData>(() => loadNewGamePlusData());
  useEffect(() => { syncHonorWall(undefined, ngPlus.heirloomEquipmentIds); }, [ngPlus]);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [saveSlots, setSaveSlots] = useState(() => listSaveSlots());

  const [openModal, setOpenModal] = useState<
    | null
    | 'build'
    | 'combo'
    | 'roster'
    | 'manager'
    | 'match_select'
    | 'settings'
    | 'points'
    | 'schedule'
    | 'bracket'
    | 'management'
    | 'story_log'
    | 'camp'
    | 'world_cup'
    | 'awards'
    | 'talent' | 'alumni' | 'pro' | 'challenge' | 'daily'
    | 'wall' | 'merchant'
    | 'cg_gallery'
    | 'date_hub'
    | 'league'
    | 'newspaper'
    | 'epilogue'
  >(null);
  const [activeStoryModal, setActiveStoryModal] = useState<{
    node: StoryNodeDef;
    isReplay?: boolean;
    extraLines?: StoryDialogueLine[];
  } | null>(null);
  const activeStoryModalRef = useRef(activeStoryModal);
  activeStoryModalRef.current = activeStoryModal;
  const [pointsFocusType, setPointsFocusType] = useState<TrainingPointType | null>(null);
  const [scheduledReminder, setScheduledReminder] = useState<ScheduledMatch | null>(null);
  const [monthEndGuard, setMonthEndGuard] = useState<string[] | null>(null);
  const [pendingMatchReturn, setPendingMatchReturn] = useState<{
    source: 'scheduled' | 'koshien';
    rival: RivalSchoolDef;
    tournament: MatchTournamentType;
    roundName: string;
    period?: MonthPeriod;
    reminder?: ScheduledMatch;
  } | null>(null);
  const [pendingRecruit, setPendingRecruit] = useState<{
    rival: RivalSchoolDef;
    candidates: Player[];
    lockedRivalAce?: ReturnType<typeof generateRecruitCandidatesFromRival>['lockedRivalAce'];
  } | null>(null);
  const activeMatchPeriodRef = useRef<MonthPeriod | undefined>(undefined);
  const monthEndWarnedMonthRef = useRef<number>(-1);
  const scheduledReminderRef = useRef<ScheduledMatch | null>(null);
  scheduledReminderRef.current = scheduledReminder;
  const monthEndGuardRef = useRef<string[] | null>(null);
  monthEndGuardRef.current = monthEndGuard;
  const pendingRecruitRef = useRef(pendingRecruit);
  pendingRecruitRef.current = pendingRecruit;
  const [eventQueue, setEventQueue] = useState<PendingEventModal[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Campus Canvas interaction state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GameState | null>(null);
  // A daily game must never enter the background auto-save path.
  stateRef.current = daily ? null : state;

  const focusRef = useRef<{ gx: number; gy: number; until: number } | null>(null);
  const camRef = useRef<CampusCamera>({ offsetX: 0, offsetY: 18, zoom: 1.0 });
  const hasAutoFittedRef = useRef(false);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ active: boolean; startDist: number; startZoom: number }>({
    active: false,
    startDist: 0,
    startZoom: 1,
  });
  const dragRef = useRef<{ active: boolean; moved: boolean; sx: number; sy: number; ox: number; oy: number }>({
    active: false,
    moved: false,
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
  });

  const [inter, setInter] = useState<CampusInteractionState & { singleMove?: boolean }>({
    buildDefId: null,
    blueprintMode: false,
    relocatingUid: null,
    hoverGrid: null,
    selectedFacilityUid: null,
  });
  const interRef = useRef(inter);
  interRef.current = inter;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  };

  useEffect(() => {
    audioEngine.updateSettings(settings);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (!state) return;
    const earned = earnedMemorials(state);
    if (!earned.length) return;
    const unlocked = new Set(getUnlockedCgIds());
    for (const id of earned) if (!unlocked.has(id)) unlockMemorialCg(id);
  }, [state?.romance, state?.graduated, state?.u18WorldCupWon]);

  // Trigger due main storyline chapter when on campus with no other modals blocking
  useEffect(() => {
    if (
      screen !== 'campus' ||
      !state ||
      state.graduated ||
      openModal !== null ||
      activeStoryModal !== null ||
      eventQueue.length > 0 ||
      scheduledReminder !== null ||
      monthEndGuard !== null ||
      pendingRecruit !== null
    ) {
      return;
    }
    const dueNode = getDueMonthlyStoryNode(state);
    if (dueNode) {
      setActiveStoryModal({ node: dueNode, isReplay: false });
    }
  }, [
    screen,
    state,
    openModal,
    activeStoryModal,
    eventQueue.length,
    scheduledReminder,
    monthEndGuard,
    pendingRecruit,
  ]);

  // Auto-pause & silent auto-save when Android app goes to background!
  useEffect(() => {
    const clearPointerGestures = () => {
      pointersRef.current.clear();
      pinchRef.current.active = false;
      dragRef.current.active = false;
      dragRef.current.moved = false;
    };
    const onVis = () => {
      audioEngine.setHidden(document.hidden);
      if (document.hidden && stateRef.current) {
        clearPointerGestures();
        if (IS_TAPTAP && consumePickerPause()) return;
        if (!saveGameToSlot('auto', stateRef.current) && IS_TAPTAP) showToast('自动保存失败，请检查可用空间。');
        setSaveSlots(listSaveSlots());
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', clearPointerGestures);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', clearPointerGestures);
    };
  }, []);

  // The three interactive views own their live sub-scenes while mounted.
  useEffect(() => {
    if (screen === 'match') return;
    if (screen !== 'campus') return audioEngine.startBgm('title');
    if (openModal === 'world_cup' || openModal === 'date_hub') return;
    if (activeStoryModal) return audioEngine.startBgm('story', true);
    if (pendingRecruit) return audioEngine.startBgm('campus');
    if (openModal === 'epilogue' || (openModal === 'bracket' && state?.activeBracket?.status === 'champion')) {
      return audioEngine.startBgm('victory');
    }
    if (state?.graduated) return audioEngine.startBgm('graduation');
    audioEngine.startBgm(openModal === 'camp' ? 'camp' : 'campus');
  }, [screen, openModal, activeStoryModal, pendingRecruit, state?.graduated, state?.activeBracket?.status]);

  // Campus render & real-time loop (respects 30/60fps cap)
  useEffect(() => {
    if (screen !== 'campus') return;
    let raf = 0;
    let lastFrame = performance.now();
    let monthAccum = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const minDelta = 1000 / settings.fpsCap;
      const dtMs = now - lastFrame;
      if (dtMs < minDelta * 0.9) return;
      lastFrame = now;
      const dtSec = Math.min(0.1, dtMs / 1000);

      const st = stateRef.current;
      if (!st) return;

      // Move chibi players
      const paused =
        st.gameSpeed === 0 || !!st.expedition ||
        st.graduated || !!st.pendingLockerSkit || st.dynasty.pendingDraftProspects.length > 0 ||
        openModal !== null ||
        eventQueue.length > 0 ||
        scheduledReminderRef.current !== null ||
        monthEndGuardRef.current !== null ||
        pendingRecruitRef.current !== null ||
        activeStoryModalRef.current !== null ||
        interRef.current.blueprintMode ||
        interRef.current.buildDefId !== null;

      if (!paused) {
        stepCampusChibiMovement(st, dtSec);
        // Slower, comfortable pace: 1x ≈ 30s/month (~10s per period), 0.5x ≈ 60s/month, 2x ≈ 15s/month
        monthAccum += dtSec * st.gameSpeed * 3.33;
        if (monthAccum >= 2) {
          const delta = Math.floor(monthAccum);
          monthAccum -= delta;
          const week = Math.floor(st.dayProgress / 25);
          st.dayProgress += delta;
          if (Math.floor(st.dayProgress / 25) !== week) {
            st.v4Gameplay = updateNationalRankings(st).v4Gameplay;
          }
          if (st.dayProgress >= 95 && monthEndWarnedMonthRef.current !== st.totalMonthsElapsed) {
            const pendingList = getPendingMatchesForCurrentMonth(st);
            if (pendingList.length > 0) {
              st.dayProgress = 95;
              monthEndWarnedMonthRef.current = st.totalMonthsElapsed;
              setMonthEndGuard(pendingList);
              setState({ ...st });
              return;
            }
          }
          if (st.dayProgress >= 100) {
            if (isAwardsDue(st)) {
              st.dayProgress = 100;
              setOpenModal('awards');
              return;
            }
            // Mark any leftover unplayed scheduled matches in leaving month as skipped
            for (const sm of getScheduledMatchesForMonth(st, st.year, st.month)) {
              if (sm.status === 'scheduled') sm.status = 'skipped';
            }
            const { events } = advanceOneMonth(st);
            monthEndWarnedMonthRef.current = -1;
            if (!saveGameToSlot('auto', st) && IS_TAPTAP) showToast('自动保存失败，请检查可用空间。');
            setSaveSlots(listSaveSlots());
            if (events.length > 0) {
              setEventQueue((q) => [...q, ...events]);
            }
          } else {
            const dueList = getScheduledMatchesForMonth(st, st.year, st.month);
            const due = dueList.find(
              (s) =>
                s.status === 'scheduled' &&
                !s.triggered &&
                !(st.completedPeriodsThisMonth || []).includes(s.period) &&
                st.dayProgress >= PERIOD_META[s.period].triggerProgress
            );
            if (due) {
              due.triggered = true;
              setScheduledReminder({ ...due });
            }
          }
          setState({ ...st });
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const rect = canvas.getBoundingClientRect();
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const cssW = Math.max(320, rect.width);
          const cssH = Math.max(240, rect.height);
          const targetW = Math.round(cssW * dpr);
          const targetH = Math.round(cssH * dpr);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          if (!hasAutoFittedRef.current && rect.width >= 200 && rect.height >= 200) {
            camRef.current = computeAutoFitCamera(cssW, cssH, st.gridWidth, st.gridHeight);
            hasAutoFittedRef.current = true;
          }
          const focus = focusRef.current;
          if (focus) {
            const cam = camRef.current;
            const amount = settings.reducedMotion || focus.until <= now ? 1 : 1 - Math.exp(-9 * dtSec);
            cam.offsetX += (-32 * (focus.gx - focus.gy) * cam.zoom - cam.offsetX) * amount;
            cam.offsetY += (cssH * .29 - 16 * (focus.gx + focus.gy) * cam.zoom - cam.offsetY) * amount;
            if (amount === 1) focusRef.current = null;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderIsometricCampus(
            ctx,
            cssW,
            cssH,
            st,
            camRef.current,
            interRef.current,
            now / 1000,
            settings.reducedMotion
          );
        }
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [screen, settings.fpsCap, settings.reducedMotion, openModal, eventQueue.length]);

  const resetSessionUiState = () => {
    proSession.current = null;
    setDaily(null);
    setDailyResult('');
    challengeSession.current = null;
    hasAutoFittedRef.current = false;
    monthEndWarnedMonthRef.current = -1;
    activeMatchPeriodRef.current = undefined;
    pointersRef.current.clear();
    pinchRef.current.active = false;
    dragRef.current.active = false;
    dragRef.current.moved = false;
    setOpenModal(null);
    setActiveStoryModal(null);
    setScheduledReminder(null);
    setMonthEndGuard(null);
    setPendingMatchReturn(null);
    setPendingRecruit(null);
    setEventQueue([]);
    setActiveMatch(null);
    setInter({
      buildDefId: null,
      blueprintMode: false,
      relocatingUid: null,
      hoverGrid: null,
      selectedFacilityUid: null,
    });
    resetCampusMotionState();
  };

  const handleCreateConfirm = (schoolName: string, config: ProtagonistConfig) => {
    const fresh = createNewGameState(schoolName, config, ngPlus);
    resetSessionUiState();
    setState(fresh);
    if (!saveGameToSlot('auto', fresh) && IS_TAPTAP) showToast('新游戏未能保存，请检查可用空间。');
    setSaveSlots(listSaveSlots());
    setScreen('campus');

    const protag = fresh.roster.find((p) => p.isProtagonist);
    if (protag?.isEasterEggSSR) {
      audioEngine.playSfx('easter_egg');
      setEventQueue([
        {
          id: 'easter_egg_intro',
          type: 'easter_egg',
          title: '🌟 传说降临：SSR 双刀流【华堂堂】入学！',
          subtitle: '隐藏传奇彩蛋已激活！',
          badgeText: 'SSR 传奇王牌',
          body: [
            '全国棒球界震动！百年一遇的天才双刀流王牌「华堂堂」正式加入本校！',
            '初始球速 155km/h + 顶级强打，自带【绝世双刀流】与【绝对王牌】双重 SSR 特质！',
            '快建造设施、培养经理人好感度，在高中三年里横扫春夏大会与10月国庆赛会吧！',
          ],
        },
      ]);
    }
  };

  const handleLoadSlot = (slotId: SaveSlotId) => {
    const loaded = loadGameFromSlot(slotId);
    if (!loaded) return;
    resetSessionUiState();
    syncHonorWall(loaded);
    setState(loaded);
    setScreen('campus');
    showToast('存档读取成功！');
  };

  const pushManagerStoryIfNeeded = (managerId: string, level: 2 | 3 | 4 | 5) => {
    const def = MANAGER_MAP[managerId];
    const story = def?.stories.find((s) => s.level === level);
    if (!def || !story || !state) return;
    state.managers[managerId].seenStoryLevels.push(level);
    audioEngine.playSfx('heart');
    setEventQueue((q) => [
      ...q,
      {
        id: `mgr_story_${managerId}_${level}`,
        type: 'manager_story',
        title: `💖 ${def.name}好感度 Lv.${level} · 《${story.title}》`,
        subtitle: story.rewardText,
        portraitUrl: def.portraitUrl,
        portraitLevel: level,
        body: story.dialogue,
      },
    ]);
  };

  const adjustCampusZoom = (delta: number) => {
    camRef.current.zoom = Number(
      Math.min(1.8, Math.max(0.55, camRef.current.zoom + delta)).toFixed(2)
    );
  };

  const recenterCampusCamera = () => {
    const canvas = canvasRef.current;
    if (!canvas || !state) return;
    const rect = canvas.getBoundingClientRect();
    camRef.current = computeAutoFitCamera(
      Math.max(320, rect.width),
      Math.max(240, rect.height),
      state.gridWidth,
      state.gridHeight
    );
  };

  // Canvas pointer handlers (pan + touch pinch-to-zoom + tap-to-build / relocate / select)
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic/unsupported pointer capture
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchRef.current = {
        active: true,
        startDist: Math.max(10, dist),
        startZoom: camRef.current.zoom,
      };
      dragRef.current.active = false;
      return;
    }
    if (pointersRef.current.size === 1 && !pinchRef.current.active) {
      dragRef.current = {
        active: true,
        moved: false,
        sx: e.clientX,
        sy: e.clientY,
        ox: camRef.current.offsetX,
        oy: camRef.current.offsetY,
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pointersRef.current.size === 2 && pinchRef.current.active) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextZoom = pinchRef.current.startZoom * (dist / pinchRef.current.startDist);
      camRef.current.zoom = Number(Math.min(1.8, Math.max(0.55, nextZoom)).toFixed(2));
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;

    if (dragRef.current.active && !pinchRef.current.active) {
      const dx = e.clientX - dragRef.current.sx;
      const dy = e.clientY - dragRef.current.sy;
      if (Math.hypot(dx, dy) > 8) {
        dragRef.current.moved = true;
        camRef.current.offsetX = dragRef.current.ox + dx;
        camRef.current.offsetY = dragRef.current.oy + dy;
      }
    }

    if (interRef.current.buildDefId || interRef.current.relocatingUid) {
      const g = screenToGrid(lx, ly, camRef.current, rect.width, rect.height);
      setInter((cur) => ({ ...cur, hoverGrid: g }));
    }
  };

  const onPointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore if already released
    }
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0) {
      pinchRef.current.active = false;
      dragRef.current.active = false;
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore if already released
    }
    pointersRef.current.delete(e.pointerId);
    if (pinchRef.current.active) {
      if (pointersRef.current.size === 0) {
        pinchRef.current.active = false;
      }
      dragRef.current.active = false;
      return;
    }
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved || !state || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    const { gx, gy } = screenToGrid(
      lx,
      ly,
      camRef.current,
      rect.width,
      rect.height
    );

    // 1. Build mode
    if (inter.buildDefId) {
      const res = placeFacilityOnCampus(state, inter.buildDefId, gx, gy);
      if (res.ok) {
        audioEngine.playSfx('build');
        setState({ ...state });
        setInter((cur) => ({ ...cur, buildDefId: null, hoverGrid: null }));
        showToast(`建造成功！`);
        if (res.newlyDiscoveredCombos.length > 0) {
          audioEngine.playSfx('levelup');
          const c = COMBO_MAP[res.newlyDiscoveredCombos[0]];
          if (c) {
            setEventQueue((q) => [
              ...q,
              {
                id: `combo_${c.id}`,
                type: 'combo_discovery',
                title: `✨ 发现全新校园相性：【${c.name}】！`,
                subtitle: `声望 +${c.reputationBonus}`,
                body: [c.description],
              },
            ]);
          }
        }
      } else if (res.error) {
        showToast(res.error);
      }
      return;
    }

    // 2. Blueprint relocating mode
    if (inter.relocatingUid) {
      const res = relocateFacility(state, inter.relocatingUid, gx, gy);
      if (res.ok) {
        audioEngine.playSfx('build');
        setState({ ...state });
        setInter(cur => ({ ...cur, relocatingUid: null, hoverGrid: null,
          blueprintMode: cur.blueprintMode && !cur.singleMove, singleMove: false }));
        showToast('建筑已移动至新位置！');
      } else {
        showToast('该位置无法放置');
      }
      return;
    }

    // 3. Click on existing facility
    const clicked = state.facilities.find((f) => {
      const def = FACILITY_MAP[f.defId];
      if (!def) return false;
      return gx >= f.gx && gx < f.gx + def.width && gy >= f.gy && gy < f.gy + def.height;
    });

    if (clicked) {
      if (inter.blueprintMode) {
        setInter((cur) => ({ ...cur, relocatingUid: clicked.uid, selectedFacilityUid: null }));
        showToast(`正在搬迁【${FACILITY_MAP[clicked.defId]?.name}】，点击空地放置`);
      } else {
        setInter((cur) => ({ ...cur, selectedFacilityUid: clicked.uid }));
      }
    } else {
      setInter((cur) => ({ ...cur, selectedFacilityUid: null }));
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const next = Math.min(1.8, Math.max(0.55, camRef.current.zoom - e.deltaY * 0.001));
    camRef.current.zoom = next;
  };

  const startDaily = () => {
    setDaily({ ...buildDailyChallengeMatch(), origin: screen });
    setDailyResult('');
    setScreen('match');
  };
  const closeDaily = () => { setDailyResult(''); setOpenModal(null); };

  // This branch never enters campaign settlement, achievements or schedule handling.
  if (screen === 'match' && daily) {
    return <MatchView gameState={daily.state} initialMatch={daily.match}
      clutchManualEnabled={settings.clutchManualEnabled} reducedMotion={settings.reducedMotion}
      onFinishMatch={final => {
        const saved = recordDailyChallengeResult(final);
        const score = final.playerScore + '∶' + final.rivalScore;
        setDailyResult(score + (final.playerWon ? saved ? ' · 通关成功！' : ' · 通关记录保存失败，请检查存储空间。' : ' · 惜败，再试一次吧！'));
        setDaily(null);
        setScreen(daily.origin);
      }} />;
  }
  // Render Title / Creator / Match / Campus
  if (screen === 'title') {
    return (
      <>
        <TitleScreen
          reducedMotion={settings.reducedMotion}
          saveSlots={saveSlots}
          ngPlus={ngPlus}
          onDaily={() => setOpenModal('daily')}
          onStartNew={() => setScreen('create')}
          onLoadSlot={handleLoadSlot}
        />
        {openModal === 'daily' && <DailyChallengeModal onStart={startDaily} result={dailyResult} onClose={closeDaily} />}
        <div className="portrait-hint">
          <div style={{ fontSize: 40 }}>📱↻</div>
          <h2>请将手机横屏游玩</h2>
          <p>《青春全垒打：棒球学院物语》为安卓横屏专属体验</p>
        </div>
      </>
    );
  }

  if (screen === 'create') {
    return (
      <ProtagonistCreator
        onConfirm={handleCreateConfirm}
        onBack={() => setScreen('title')}
      />
    );
  }

  if (screen === 'match' && state && activeMatch) {
    return (
      <MatchView
        clutchManualEnabled={settings.clutchManualEnabled}
        gameState={proSession.current?.game ?? challengeSession.current?.game ?? state}
        reducedMotion={settings.reducedMotion}
        initialMatch={activeMatch}
        onFinishMatch={(finalMatch) => {
          recordMatchAchievementStats(finalMatch);
          // Async PvP Team Share Code Exhibition
          if (finalMatch.rival.asyncChallengeCode) {
            const session = challengeSession.current;
            if (!session || session.code !== finalMatch.rival.asyncChallengeCode) return;
            challengeSession.current = null;
            const res = applyAsyncChallengeRewards(state, session.snapshot, finalMatch.playerWon);
            const ach = evaluateAchievements(state, ngPlus.heirloomEquipmentIds);
            const saved = saveGameToSlot('auto', state);
            setSaveSlots(listSaveSlots());
            setState({ ...state });
            setActiveMatch(null);
            setScreen('campus');
            setOpenModal('challenge');
            const achNote = ach.newlyUnlocked.length > 0 ? ` 🎖️解锁成就【${ach.newlyUnlocked[0].title}】！` : '';
            showToast((!saved ? '自动保存失败，请手动存档。' : res.summary) + achNote);
            return;
          }
          // An exhibition never consumes the campus schedule or its tournament rewards.
          if (finalMatch.rival.proWorldAce) {
            const session = proSession.current;
            if (!session || session.team.id !== finalMatch.rival.id) return;
            proSession.current = null;
            const result = finalMatch.playerWon ? applyProChallengeVictory(state, session.team.id) : null;
            const ach = evaluateAchievements(state, ngPlus.heirloomEquipmentIds);
            const saved = saveGameToSlot('auto', state);
            setSaveSlots(listSaveSlots());
            setState({ ...state });
            setActiveMatch(null);
            setScreen('campus');
            setOpenModal(result?.ok && session.team.id === 'pro_legends' ? 'newspaper' : 'pro');
            const achNote = ach.newlyUnlocked.length > 0 ? ` 🎖️解锁成就【${ach.newlyUnlocked[0].title}】！` : '';
            showToast((!saved ? '自动保存失败，请手动存档。' : result?.summary ??
              (finalMatch.playerWon ? '再战获胜，首通奖励已领取。' : '挑战结束，调整阵容再来！')) + achNote);
            return;
          }
          const playedPeriod = activeMatchPeriodRef.current;
          activeMatchPeriodRef.current = undefined;
          const reward = applyMatchRewards(state, finalMatch, playedPeriod);
          markScheduledMatchStatus(state, state.year, state.month, 'completed', playedPeriod);
          const rivalOutcome = recordRivalMatchResult(
            state,
            finalMatch.rival.id,
            finalMatch.playerWon
          );
          if (rivalOutcome.rival) {
            state.storyState = rivalOutcome.state.storyState;
            if (rivalOutcome.reactionLine) {
              state.newsTicker = [
                `🔥 ${rivalOutcome.rival.name}：「${rivalOutcome.reactionLine}」`,
                ...state.newsTicker,
              ].slice(0, 12);
            }
          }
          if (rivalOutcome.epilogueNode && rivalOutcome.epilogueLines.length > 0) {
            setActiveStoryModal({
              node: {
                ...rivalOutcome.epilogueNode,
                lines: rivalOutcome.epilogueLines,
              },
              isReplay: true,
            });
          }

          let toastMsg = `${finalMatch.playerWon ? '🏆 胜利' : '💪 完赛'}！资金 +¥${reward.fundsGain}，声望 +${reward.reputationGain}${
            reward.forgeMaterialsGain > 0 ? `，锻造素材 +${reward.forgeMaterialsGain}，练习赛经验+35%` : ''
          }`;

          const completedRoundBeforeAdvance = state.activeBracket?.currentRound;
          if (state.activeBracket && finalMatch.tournament !== 'practice') {
            const kRes = advanceKoshienBracket(
              state,
              finalMatch.playerWon,
              finalMatch.playerScore,
              finalMatch.rivalScore
            );
            if (kRes.champion) {
              toastMsg = `🏆🏆 恭喜夺得【${state.activeBracket.title}】32强总冠军！！`;
            } else if (!kRes.finished) {
              toastMsg = `🔥 ${state.activeBracket.title}晋级！赛后冰敷疲劳 -${kRes.fatigueRecovered}%，准备下一轮！`;
            } else {
              toastMsg = `⚾ 赛会止步${kRes.roundName}，资金 +¥${reward.fundsGain}`;
            }
            setOpenModal('bracket');
          }

          // v1.9: Recruitment ONLY triggers on major tournament wins (NEVER on practice matches!)
          if (reward.canRecruitFromTournament) {
            const uniformId =
              state.roster.find((p) => p.isProtagonist)?.appearance.uniformId ||
              'classic_stripe';
            const pool = generateRecruitCandidatesFromRival(
              finalMatch.rival,
              uniformId,
              completedRoundBeforeAdvance
            );
            setPendingRecruit({ rival: finalMatch.rival, ...pool });
          }

          if (
            state.activeBracket?.status === 'in_progress' ||
            getPendingMatchesForCurrentMonth(state).length > 0
          ) {
            monthEndWarnedMonthRef.current = -1;
            state.dayProgress = Math.min(state.dayProgress, 90);
          }

          setState({ ...state });
          setActiveMatch(null);
          setScreen('campus');
          const ach = evaluateAchievements(state, ngPlus.heirloomEquipmentIds);
          if (!saveGameToSlot('auto', state) && IS_TAPTAP) showToast('自动保存失败，请检查可用空间。');
          setSaveSlots(listSaveSlots());
          const achNote = ach.newlyUnlocked.length > 0 ? ` 🎖️解锁成就【${ach.newlyUnlocked[0].title}】！` : '';
          showToast(toastMsg + achNote);
        }}
      />
    );
  }

  if (!state) return null;

  const activeMgrDef = MANAGER_MAP[state.activeManagerId];
  const activeMgrState = state.managers[state.activeManagerId];
  const currentTour = getTournamentForMonth(state.month, state.year);
  const selectedFac = inter.selectedFacilityUid
    ? state.facilities.find((f) => f.uid === inter.selectedFacilityUid)
    : null;
  const gradReport = state.graduated ? computeGraduationReport(state) : null;

  const completeGraduation = (destination: 'free_play' | 'new_game_plus', managerId: string | null) => {
    const updated = destination === 'free_play'
      ? enterDynastyMode(state, managerId) : finishGraduation(state, destination, managerId);
    if (!updated) {
      showToast('毕业继承保存失败，请检查存储空间后重试。');
      return;
    }
    setNgPlus(updated);
    if (state.freePlayMode) {
      setState({ ...state });
      if (!saveGameToSlot('auto', state)) {
        showToast('毕业继承已保存，王朝存档写入失败，请手动保存。');
        return;
      }
      setSaveSlots(listSaveSlots());
    }
    if (destination === 'free_play') {
      monthEndWarnedMonthRef.current = -1;
      setOpenModal(null);
      showToast('百年王朝开启，欢迎新一届球员！');
    } else {
      resetSessionUiState();
      setState(null);
      setScreen('create');
    }
  };

  const saveDynastyAction = () => {
    setState({ ...state });
    if (!saveGameToSlot('auto', state)) showToast('自动保存失败，请在设置中手动保存。');
    setSaveSlots(listSaveSlots());
  };

  const dailyProps = {
    onStart: startDaily, result: dailyResult,
    onClaim: () => {
      if (!claimDailySupply(state)) return;
      setDailyResult('补给已发放至' + state.schoolName + '！');
      saveDynastyAction();
    },
  };

  const launchProMatch = (team: ProWorldTeam, dream: boolean) => {
    if (state.expedition || !isProChallengeUnlocked(state, team.id) || proSession.current || challengeSession.current) return;
    const roster = dream ? buildLegendDreamTeamRoster(state) : structuredClone(state.roster);
    if (roster.length < 9) return;
    const game = { ...state, roster, activeBracket: null };
    proSession.current = { team, game };
    activeMatchPeriodRef.current = undefined;
    setActiveMatch(createMatchState(game, team, 'practice', '职业世界联队 · 九局挑战'));
    setOpenModal(null);
    setScreen('match');
  };

  const launchAsyncChallenge = (snapshot: SharedTeamSnapshot, code: string, dream: boolean) => {
    if (state.expedition || proSession.current || challengeSession.current) return;
    const roster = dream ? buildLegendDreamTeamRoster(state) : structuredClone(state.roster);
    if (roster.length < 9) {
      showToast('上场阵容不足 9 人，请先补齐球员！');
      return;
    }
    const rival = snapshotToChallengeRival(snapshot, code);
    const game = { ...state, roster, activeBracket: null };
    challengeSession.current = { snapshot, code, game };
    activeMatchPeriodRef.current = undefined;
    setActiveMatch(createMatchState(game, rival, 'practice', '跨校挑战码 · 九局友谊赛'));
    setOpenModal(null);
    setScreen('match');
  };

  const commitAdvanceMonth = (st: GameState) => {
    if (st.expedition) {
      showToast('探险尚未结束，请先完成探险或安全撤离。');
      setOpenModal('management');
      return;
    }
    if (isAwardsDue(st)) { setOpenModal('awards'); return; }
    for (const sm of getScheduledMatchesForMonth(st, st.year, st.month)) {
      if (sm.status === 'scheduled') sm.status = 'skipped';
    }
    const { events } = advanceOneMonth(st);
    monthEndWarnedMonthRef.current = -1;
    if (!saveGameToSlot('auto', st) && IS_TAPTAP) showToast('自动保存失败，请检查可用空间。');
    setSaveSlots(listSaveSlots());
    setState({ ...st });
    if (events.length > 0) setEventQueue((q) => [...q, ...events]);
  };

  const periodText =
    state.dayProgress < 34 ? '上旬' : state.dayProgress < 68 ? '中旬' : '下旬';

  return (
    <div className="app-root">
      {/* Fullscreen 2.5D Isometric Campus Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onPointerCancel}
        onWheel={onWheel}
        style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
      />

      {/* TOP HUD BAR */}
      <div className="hud-top">
        {IS_TAPTAP && <button type="button" className="btn btn-sm btn-light trial-settings"
          aria-label="设置与存档" onClick={() => setOpenModal('settings')}>⚙ 存档</button>}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="hud-pill hud-date-pill" style={{ background: '#f59e0b', color: '#451a03' }}>
            <span>
              📅 {state.dynasty.enabled ? '王朝第' + state.year + '学年' : state.freePlayMode ? '自由经营' : '高' + state.year + '年'} {state.month}月·{periodText} ({state.totalMonthsElapsed}{!state.freePlayMode && '/36'})
            </span>
            <span className="hud-month-bar" aria-hidden="true">
              <span
                className="hud-month-bar-fill"
                style={{ width: `${Math.min(100, Math.max(4, state.dayProgress))}%` }}
              />
            </span>
          </span>
          <button className="dynasty-hud" onClick={() => setOpenModal('talent')}>
            名帅天赋 <b>{getAvailableCoachTalentPoints(state)}</b>
          </button>
          <button
            className="btn btn-sm btn-light"
            style={{ minHeight: 28, padding: '2px 8px' }}
            onClick={() => setOpenModal('challenge')}
            title="导出母校挑战码或输入好友挑战码切磋"
          >
            🌐 挑战码
          </button>
          <span className="hud-pill">{WEATHER_ICON[state.weather]}</span>
          {(() => {
            const campSeason = getCampSeasonForMonth(state.month);
            if (!campSeason) return null;
            const campDone = (state.completedCampKeys ?? []).includes(
              getCampKey(state.year, campSeason)
            );
            if (campDone) return null;
            return (
              <button
                className="btn btn-sm btn-accent"
                style={{ minHeight: 28, padding: '2px 9px' }}
                onClick={() => setOpenModal('camp')}
              >
                {campSeason === 'winter' ? '❄️ 寒冬搜打撤合宿' : '🏖️ 盛夏搜打撤合宿'}
              </button>
            );
          })()}
          {(state.year === 3 || state.freePlayMode) && !state.u18WorldCupWon && (
            <button
              className="btn btn-sm btn-gold"
              style={{ minHeight: 28, padding: '2px 9px', border: '1.5px solid #dc2626' }}
              onClick={() => setOpenModal('world_cup')}
            >
              🌍 U18世界赛
            </button>
          )}
          <button
            className="btn btn-sm btn-light"
            style={{ minHeight: 28, padding: '2px 8px' }}
            onClick={() =>
              setState({
                ...state,
                gameSpeed:
                  state.gameSpeed === 0
                    ? 0.5
                    : state.gameSpeed === 0.5
                      ? 1
                      : state.gameSpeed === 1
                        ? 2
                        : 0,
              })
            }
          >
            {state.gameSpeed === 0
              ? '⏸ 暂停'
              : state.gameSpeed === 0.5
                ? '🐢 0.5x'
                : state.gameSpeed === 1
                  ? '▶ 1x'
                  : '⏩ 2x'}
          </button>
          <button
            className="btn btn-sm btn-gold"
            style={{ minHeight: 28, padding: '2px 8px' }}
            onClick={() => {
              const pendingList = getPendingMatchesForCurrentMonth(state);
              if (pendingList.length > 0) {
                setMonthEndGuard(pendingList);
              } else {
                commitAdvanceMonth(state);
              }
            }}
          >
            ⏭ 下个月
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="hud-pill" style={{ color: '#fde047' }}>
            💰 ¥{state.funds}
          </span>
          <span className="hud-pill" style={{ color: '#93c5fd' }}>
            ⭐ 声望 {state.reputation}
          </span>
          <button
            type="button"
            className="hud-pill hud-points-btn"
            onClick={() => {
              setPointsFocusType(null);
              setOpenModal('points');
            }}
            title="点击查看 4 类训练/技能点数的获取途径与月产预估"
          >
            <span>🏏打{state.points.batting}</span>
            <span>⚾投{state.points.pitching}</span>
            <span>🏃体{state.points.stamina}</span>
            <span>📚战{state.points.tactics}</span>
            <span className="hud-points-help">?</span>
          </button>
          {!IS_TAPTAP && <button
            className="btn btn-sm btn-light"
            style={{ minHeight: 28, padding: '2px 8px' }}
            onClick={() => setOpenModal('settings')}
          >
            ⚙️
          </button>}
        </div>
      </div>

      {/* LEFT HUD: Active Manager & Current Goal */}
      <div className="hud-left">
        {state.seasonalMerchant?.active && <button className="merchant-lantern" onClick={() => setOpenModal('merchant')}>
          🏮 神秘游商 <small>本月限定</small>
        </button>}
        <QuestTrackerCard state={state} onSave={saveDynastyAction} onDaily={() => setOpenModal('daily')} />
        <div
          className="hud-card"
          style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}
          onClick={() => setOpenModal('manager')}
        >
          <ManagerPortrait managerId={activeMgrDef.id} level={activeMgrState.level} size={46} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 900, fontSize: 12 }}>{activeMgrDef.name}</div>
            <div style={{ fontSize: 11, color: '#db2777', fontWeight: 700 }}>
              💖 Lv.{activeMgrState.level} ({activeMgrState.affection}%)
            </div>
          </div>
        </div>

        {state.activeBracket && state.activeBracket.status === 'in_progress' ? (
          <div
            className="hud-card"
            style={{ background: '#fef08a', borderColor: '#d97706', cursor: 'pointer' }}
            onClick={() => setOpenModal('bracket')}
          >
            <div style={{ fontWeight: 900, color: '#9a3412' }}>
              🏟️ 全国赛第 {state.activeBracket.currentRound} 轮
            </div>
            <div style={{ fontSize: 11, fontWeight: 700 }}>{state.activeBracket.title}</div>
          </div>
        ) : currentTour && !state.matchThisMonthDone && (
          <div
            className="hud-card"
            style={{ background: '#fef08a', borderColor: '#d97706', cursor: 'pointer' }}
            onClick={() => setOpenModal('match_select')}
          >
            <div style={{ fontWeight: 900, color: '#9a3412' }}>🏆 本月重大赛事</div>
            <div style={{ fontSize: 11, fontWeight: 700 }}>{currentTour.title}</div>
          </div>
        )}

        {(() => {
          const curSched = getScheduledMatchForMonth(state, state.year, state.month);
          const schedRival = curSched
            ? RIVAL_SCHOOLS.find((r) => r.id === curSched.rivalId)
            : null;
          if (!curSched || curSched.status !== 'scheduled' || state.matchThisMonthDone || !schedRival) {
            return null;
          }
          return (
            <div
              className="hud-card"
              style={{ background: '#e0f2fe', borderColor: '#0284c7', cursor: 'pointer' }}
              onClick={() => setOpenModal('schedule')}
            >
              <div style={{ fontWeight: 900, color: '#0369a1' }}>
                📅 本月预约（{PERIOD_META[curSched.period].label}）
              </div>
              <div style={{ fontSize: 11, fontWeight: 700 }}>VS {schedRival.name}</div>
            </div>
          );
        })()}
      </div>

      {/* RIGHT HUD: Blueprint / Build Cancel or Selected Facility Inspector */}
      <div className="hud-right">
        {(inter.buildDefId || inter.blueprintMode) && (
          <div className="hud-card" style={{ background: '#eff6ff', borderColor: '#2563eb' }}>
            <div style={{ fontWeight: 800, color: '#1d4ed8', marginBottom: 4 }}>
              {inter.buildDefId
                ? `正在建造：${FACILITY_MAP[inter.buildDefId]?.name}`
                : inter.relocatingUid
                  ? '点击空地放下建筑'
                  : '📐 蓝图编辑模式（点建筑搬迁）'}
            </div>
            <button
              className="btn btn-sm btn-accent"
              style={{ width: '100%' }}
              onClick={() =>
                setInter({
                  buildDefId: null,
                  blueprintMode: false,
                  relocatingUid: null,
                  hoverGrid: null,
                  selectedFacilityUid: null,
                })
              }
            >
              完成 / 退出编辑
            </button>
          </div>
        )}

        {selectedFac && !inter.blueprintMode && (
          <div className="hud-card" style={{ width: 195 }}>
            <div style={{ fontWeight: 900, marginBottom: 3 }}>
              <button className="btn btn-sm btn-light" aria-label="关闭设施卡" style={{ float: 'right' }}
                onClick={() => setInter(c => ({ ...c, selectedFacilityUid: null }))}>×</button>
              {FACILITY_MAP[selectedFac.defId]?.icon} {FACILITY_MAP[selectedFac.defId]?.name} Lv.
              {selectedFac.level}
            </div>
            <div style={{ fontSize: 11, color: '#475569', marginBottom: 6 }}>
              {FACILITY_MAP[selectedFac.defId]?.description}
            </div>
            {['honor_wall', 'trophy_hall'].includes(selectedFac.defId) &&
              <button className="btn btn-sm btn-gold" onClick={() => setOpenModal('wall')}>🏛️ 瞻仰学院荣誉墙</button>}
            <button className="btn btn-sm btn-light" onClick={() => {
              setInter(c => ({ ...c, blueprintMode: true, singleMove: true, relocatingUid: selectedFac.uid, selectedFacilityUid: null }));
              showToast('点击空地免费搬迁');
            }}>免费搬迁</button>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                className="btn btn-sm btn-green"
                style={{ flex: 1 }}
                onClick={() => {
                  const res = upgradeFacility(state, selectedFac.uid);
                  if (res.ok) {
                    audioEngine.playSfx('levelup');
                    setState({ ...state });
                    showToast('设施升级成功！');
                  } else if (res.error) {
                    showToast(res.error);
                  }
                }}
              >
                ⬆️ 升级
              </button>
              <button
                className="btn btn-sm btn-light"
                onClick={() => {
                  const ref = demolishFacility(state, selectedFac.uid);
                  setInter((c) => ({ ...c, selectedFacilityUid: null }));
                  setState({ ...state });
                  showToast(`已拆除，返还 ¥${ref}`);
                }}
              >
                拆除
              </button>
            </div>
          </div>
        )}
      </div>

      {/* TOAST */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: 64,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 150,
            background: 'rgba(15, 23, 42, 0.92)',
            color: '#fef08a',
            padding: '7px 16px',
            borderRadius: 999,
            fontWeight: 800,
            fontSize: 13,
            border: '2px solid #facc15',
          }}
        >
          {toast}
        </div>
      )}

      {/* MOBILE/DESKTOP TOUCH ZOOM CONTROLS */}
      <div className="campus-zoom-controls" aria-label="校园视野缩放">
        <button className="btn btn-sm btn-light" onClick={() => adjustCampusZoom(0.18)} aria-label="放大视野">
          ＋
        </button>
        <button className="btn btn-sm btn-light" onClick={() => adjustCampusZoom(-0.18)} aria-label="缩小视野">
          －
        </button>
        <button className="btn btn-sm btn-light" onClick={recenterCampusCamera} aria-label="居中全景">
          🎯 居中
        </button>
      </div>

      {/* BOTTOM DUAL-THUMB ACTION BAR */}
      <div className="hud-bottom">
        <div className="thumb-group">
          <button className="btn btn-primary" onClick={() => setOpenModal('build')}>
            🏗️ 建造
          </button>
          <button
            className={`btn ${inter.blueprintMode ? 'btn-gold' : 'btn-light'}`}
            onClick={() =>
              setInter((c) => ({
                ...c,
                blueprintMode: !c.blueprintMode,
                singleMove: false,
                buildDefId: null,
                relocatingUid: null,
                selectedFacilityUid: null,
              }))
            }
          >
            📐 蓝图
          </button>
          <button className="btn btn-light" onClick={() => setOpenModal('combo')}>
            ✨ 相性({state.activeCombos.length})
          </button>
          <button className="btn btn-gold" onClick={() => setOpenModal('management')}>
            💼 赞助/活动
          </button>
          <button
            className="btn btn-light"
            style={{ position: 'relative' }}
            onClick={() => {
              if (state.storyState?.hasUnreadStory) {
                state.storyState = { ...state.storyState, hasUnreadStory: false };
                setState({ ...state });
              }
              setOpenModal('story_log');
            }}
          >
            📖 故事
            {state.storyState?.hasUnreadStory && (
              <span className="hud-schedule-dot" aria-label="有新主线或宿敌记录" />
            )}
          </button>
          <button className="btn btn-pink" style={{ position: 'relative' }} onClick={() => setOpenModal('date_hub')}>
            约会
            {(state.freeDateState.actionsLeftThisMonth > 0 || HEROINE_IDS.some(id => triggerHeroineChapter(state, id))) &&
              <span className="hud-schedule-dot" aria-label="有周末行动或新剧情" />}
          </button>
          <button className="btn btn-gold" onClick={() => setOpenModal('league')}
            title="全国排名、全明星、宿敌合宿、招牌绝技与荣誉头版">
            {isAllStarWeekendReady(state) ? '★ 全明星' : '全国赛场'}
          </button>
          <button className="btn btn-light" onClick={() => setOpenModal('cg_gallery')}>
            📸 相册
          </button>
        </div>

        <div className="ticker-box">{state.newsTicker[0] || '⚾ 青春全垒打：向全国冠军出发！'}</div>

        <div className="thumb-group">
          <button className="btn btn-pink" onClick={() => setOpenModal('manager')}>
            💖 经理人
          </button>
          <button className="btn btn-green" onClick={() => setOpenModal('roster')}>
            ⚾ 球队/特训
          </button>
          <button
            className="btn btn-light"
            style={{ position: 'relative' }}
            onClick={() => setOpenModal('schedule')}
          >
            📅 日程
            {(() => {
              const s = getScheduledMatchForMonth(state, state.year, state.month);
              return s && s.status === 'scheduled' && !state.matchThisMonthDone ? (
                <span className="hud-schedule-dot" aria-label="本月有预约赛事" />
              ) : null;
            })()}
          </button>
          <button className="btn btn-accent" onClick={() => setOpenModal('match_select')}>
            🏆 比赛
          </button>
        </div>
      </div>

      {/* MODALS */}
      {openModal === 'merchant' && state.seasonalMerchant?.active &&
        <SeasonalMerchantModal state={state} onChange={saveDynastyAction} onClose={() => setOpenModal(null)} />}
      {state.pendingLockerSkit && !state.graduated && !state.dynasty.pendingDraftProspects.length &&
        !activeMatch && !openModal && !activeStoryModal && !eventQueue.length && !scheduledReminder &&
        !monthEndGuard && !pendingRecruit && !state.expedition && !inter.blueprintMode && !inter.buildDefId &&
        <LockerSkitModal key={state.pendingLockerSkit.id} state={state} onChange={saveDynastyAction} />}

      {state.dynasty.pendingDraftProspects.length > 0 && <FreshmanDraftModal state={state} onSign={ids => {
        const result = completeFreshmanDraft(state, ids);
        showToast(result.summary ?? result.error ?? '');
        if (result.ok) saveDynastyAction();
      }} />}
      {openModal === 'talent' && <CoachTalentModal state={state} onChange={saveDynastyAction}
        onNavigate={setOpenModal} onClose={() => setOpenModal(null)}
        onContinue={() => {
          if (window.confirm('将结束现有自由经营学期，高三毕业并进入王朝第 4 学年。确认继续？')) {
            completeGraduation('free_play', null);
          }
        }} />}
      {openModal === 'alumni' && <AlumniCoachModal state={state} onChange={saveDynastyAction}
        onBack={() => setOpenModal('talent')} />}
      {openModal === 'pro' && <ProChallengeModal state={state} onLaunch={launchProMatch}
        onBack={() => setOpenModal('talent')} />}
      {openModal === 'daily' && <DailyChallengeModal {...dailyProps} state={state} onClose={closeDaily} />}
      {openModal === 'challenge' && (
        <TeamChallengeModal
          daily={dailyProps}
          state={state}
          onChallenge={launchAsyncChallenge}
          onNotify={showToast}
          onClose={closeDaily}
        />
      )}
      {openModal === 'wall' && (
        <HonorWallModal
          state={state}
          inherited={ngPlus.heirloomEquipmentIds}
          onClaimRewards={(msg) => {
            if (!saveGameToSlot('auto', state) && IS_TAPTAP) showToast('自动保存失败，请检查可用空间。');
            setSaveSlots(listSaveSlots());
            setState({ ...state });
            showToast(msg);
          }}
          onClose={() => setOpenModal(null)}
        />
      )}
      {openModal === 'awards' && <AnnualAwardsModal state={state}
        canDefer={canDeferGraduationAwards(state)}
        onDefer={openCup => {
          state.gameSpeed = 0;
          state.dayProgress = Math.min(90, state.dayProgress);
          monthEndWarnedMonthRef.current = -1;
          setState({ ...state });
          setOpenModal(openCup ? 'world_cup' : null);
        }}
        onClaim={() => {
          if (!claimAnnualAwards(state)) return;
          setOpenModal(null);
          commitAdvanceMonth(state);
        }} />}
      {openModal === 'build' && (
        <BuildModal
          state={state}
          onSelectBuild={(defId, auto) => {
            if (auto) {
              const { ok, error, placement } = autoPlaceFacilityOnCampus(state, defId);
              if (!ok || !placement) { showToast(error || '建造失败'); return; }
              const built = state.facilities[state.facilities.length - 1];
              const def = FACILITY_MAP[defId];
              const now = performance.now();
              focusRef.current = { gx: built.gx + def.width / 2, gy: built.gy + def.height / 2, until: now + 650 };
              setInter({ buildDefId: null, blueprintMode: false, relocatingUid: null, hoverGrid: null,
                selectedFacilityUid: built.uid, completion: { uid: built.uid, at: now / 1000 } });
              const combos = placement.comboIds.map(id => COMBO_MAP[id].name).join('、');
              audioEngine.playSfx(combos ? 'levelup' : 'build');
              setOpenModal(null);
              setState({ ...state });
              showToast(`${def.name}落成！${combos && '✨ 激活相性 · ' + combos}`);
              return;
            }
            setOpenModal(null);
            setInter({
              buildDefId: defId,
              blueprintMode: false,
              relocatingUid: null,
              hoverGrid: { gx: 6, gy: 5 },
              selectedFacilityUid: null,
            });
            showToast('点击校园空地即可放置建筑！');
          }}
          onExpandCampus={() => {
            const res = expandCampus(state);
            if (res.ok) {
              audioEngine.playSfx('levelup');
              setState({ ...state });
              showToast('校园扩建成功！');
            } else if (res.error) showToast(res.error);
          }}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'combo' && <ComboModal state={state} onClose={() => setOpenModal(null)} />}

      {openModal === 'story_log' && (
        <StoryLogModal
          state={state}
          onReplayNode={(node) => {
            setOpenModal(null);
            setActiveStoryModal({
              node,
              isReplay: true,
              extraLines: getStoryReplayExtraLines(state, node),
            });
          }}
          onClose={() => setOpenModal(null)}
        />
      )}

      {activeStoryModal && !state.graduated && (
        <StoryDialogModal
          reducedMotion={settings.reducedMotion}
          key={activeStoryModal.node.id}
          state={state}
          node={activeStoryModal.node}
          isReplay={activeStoryModal.isReplay}
          extraLines={activeStoryModal.extraLines}
          onApplyOpeningChoice={(choiceId) => {
            state.openingOath = OPENING_STORY_CHOICES.find(option => option.id === choiceId)?.label.replace(/^.*?「|」$/g, '');
            if (choiceId === 'passion') {
              for (const p of state.roster) p.morale = Math.min(100, p.morale + 15);
              addManagerAffection(state, 'xiaoxia', 10);
              showToast('🔥 誓言生效：全队士气 +15，林小夏好感 +10！');
            } else if (choiceId === 'tactics') {
              state.points.tactics += 20;
              addManagerAffection(state, 'zhiqiu', 10);
              showToast('📊 誓言生效：战术点 +20，苏知秋好感 +10！');
            } else if (choiceId === 'fame') {
              state.reputation += 10;
              addManagerAffection(state, 'yuzhi', 10);
              showToast('✨ 誓言生效：声望 +10，白书瑶好感 +10！');
            }
            setState({ ...state });
          }}
          onFinish={() => {
            if (!activeStoryModal.isReplay) {
              const { state: nextSt, appliedRewardText } = completeStoryNode(
                state,
                activeStoryModal.node.id,
                'normal'
              );
              setState(nextSt);
              if (!saveGameToSlot('auto', nextSt) && IS_TAPTAP) showToast('自动保存失败，请检查可用空间。');
              setSaveSlots(listSaveSlots());
              if (appliedRewardText) {
                audioEngine.playSfx('levelup');
                showToast(`📖 主线达成！${appliedRewardText}`);
              }
            }
            setActiveStoryModal(null);
          }}
        />
      )}

      {openModal === 'roster' && (
        <RosterModal
          state={state}
          initialViewMode={pendingMatchReturn ? 'lineup' : 'detail'}
          returnMatchLabel={pendingMatchReturn?.roundName}
          onReturnStartMatch={
            pendingMatchReturn
              ? () => {
                  const ctx = pendingMatchReturn;
                  setPendingMatchReturn(null);
                  setOpenModal(null);
                  activeMatchPeriodRef.current = ctx.period;
                  const m = createMatchState(state, ctx.rival, ctx.tournament, ctx.roundName);
                  setActiveMatch(m);
                  setScreen('match');
                }
              : undefined
          }
          onTrain={(playerId, pt) => {
            const res = trainPlayerWithPoints(state, playerId, pt);
            if (res.ok) {
              audioEngine.playSfx('levelup');
              setState({ ...state });
              showToast(`特训成功！${res.gainedText}`);
            } else if (res.error) showToast(res.error);
          }}
          onChangePreset={(preset) => {
            state.trainingPreset = preset;
            setState({ ...state });
            showToast('已切换全队训练方针！');
          }}
          onLearnTrait={(playerId, traitId) => {
            const tr = TRAITS.find((t) => t.id === traitId);
            const p = state.roster.find((pl) => pl.id === playerId);
            if (!tr || !p || state.points[tr.pointType] < tr.costPoints) return;
            state.points[tr.pointType] -= tr.costPoints;
            const res = learnOrUpgradeTraitStar(p, tr.id, state);
            audioEngine.playSfx('levelup');
            setState({ ...state, roster: [...state.roster] });
            showToast(`${p.name} ${res.summary}`);
          }}
          onUpdateRoster={() => setState({ ...state, roster: [...state.roster] })}
          onNotify={showToast}
          onOpenPointsGuide={(pt) => {
            setPendingMatchReturn(null);
            setPointsFocusType(pt ?? null);
            setOpenModal('points');
          }}
          onClose={() => {
            const ret = pendingMatchReturn;
            setPendingMatchReturn(null);
            if (ret?.source === 'koshien') {
              setOpenModal('bracket');
            } else if (ret?.source === 'scheduled' && ret.reminder) {
              setOpenModal(null);
              setScheduledReminder(ret.reminder);
            } else {
              setOpenModal(null);
            }
          }}
        />
      )}

      {openModal === 'manager' && (
        <ManagerModal
          state={state}
          onSetActive={(id) => {
            state.activeManagerId = id;
            setState({ ...state });
            showToast(`已切换 ${MANAGER_MAP[id]?.name} 为当前随队经理！`);
          }}
          onGiveGift={(managerId, giftId) => {
            const res = giveGiftToManager(state, managerId, giftId);
            if (res.ok) {
              audioEngine.playSfx('heart');
              setState({ ...state });
              showToast(`${MANAGER_MAP[managerId]?.name} 好感度 +${res.gain}！`);
              if (res.leveledUpTo) {
                setOpenModal(null);
                pushManagerStoryIfNeeded(managerId, res.leveledUpTo);
              }
            } else if (res.error) showToast(res.error);
          }}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'match_select' && (
        <MatchSelectModal
          state={state}
          onUpdateRoster={() => setState({ ...state, roster: [...state.roster] })}
          onNotify={showToast}
          onOpenBracket={() => setOpenModal('bracket')}
          onStartMatch={(
            rival: RivalSchoolDef,
            tour: MatchTournamentType,
            roundName: string,
            period?: MonthPeriod
          ) => {
            setOpenModal(null);
            activeMatchPeriodRef.current = period;
            const m = createMatchState(state, rival, tour, roundName);
            setActiveMatch(m);
            setScreen('match');
          }}
          onClose={() => setOpenModal(null)}
        />
      )}

      {/* Retain the bracket until the epilogue and optional recruitment have both finished. */}
      {!activeStoryModal && !pendingRecruit && openModal === 'bracket' && state.activeBracket && (
        <KoshienBracketModal
          state={state}
          onOpenLineup={() => {
            const cur = state.activeBracket
              ? RIVAL_SCHOOLS.find(
                  (r) =>
                    r.id ===
                    state.activeBracket?.nodes.find(
                      (n) => n.round === state.activeBracket?.currentRound && n.isPlayerMatch
                    )?.rivalId
                )
              : null;
            if (cur && state.activeBracket) {
              setPendingMatchReturn({
                source: 'koshien',
                rival: cur,
                tournament: state.activeBracket.tournament,
                roundName: `${state.activeBracket.title} · 第${state.activeBracket.currentRound}轮`,
              });
            }
            setOpenModal('roster');
          }}
          onStartRound={(rival, tour, roundName) => {
            setOpenModal(null);
            activeMatchPeriodRef.current = undefined;
            const m = createMatchState(state, rival, tour, roundName);
            setActiveMatch(m);
            setScreen('match');
          }}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'management' && (
        <ManagementModal
          state={state}
          onUpdateState={() => {
            setState({ ...state });
            if (!saveGameToSlot('auto', state)) showToast('自动保存失败，请检查存储空间');
          }}
          onNotify={showToast}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'points' && (
        <PointsGuideModal
          state={state}
          focusType={pointsFocusType}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'camp' && (() => {
        const campSeason = getCampSeasonForMonth(state.month);
        if (!campSeason) return null;
        return (
          <TrainingCampModal
            state={state}
            season={campSeason}
            onComplete={(summary) => {
              setOpenModal(null);
              setState({ ...state, roster: [...state.roster] });
              if (!saveGameToSlot('auto', state) && IS_TAPTAP) showToast('自动保存失败，请检查可用空间。');
              setSaveSlots(listSaveSlots());
              showToast(summary);
            }}
            onClose={() => setOpenModal(null)}
          />
        );
      })()}

      {openModal === 'schedule' && (
        <ScheduleModal
          state={state}
          onUpdateState={() => setState({ ...state })}
          onNotify={showToast}
          onStartMatch={(
            rival: RivalSchoolDef,
            tour: MatchTournamentType,
            roundName: string,
            period?: MonthPeriod
          ) => {
            setOpenModal(null);
            activeMatchPeriodRef.current = period;
            const m = createMatchState(state, rival, tour, roundName);
            setActiveMatch(m);
            setScreen('match');
          }}
          onClose={() => setOpenModal(null)}
        />
      )}

      {/* KAIROSOFT POST-MATCH 3-CHOOSE-1 RECRUIT MODAL */}
      {!activeStoryModal && pendingRecruit && !state.graduated && (
        <PostMatchRecruitModal
          state={state}
          rival={pendingRecruit.rival}
          candidates={pendingRecruit.candidates}
          lockedRivalAce={pendingRecruit.lockedRivalAce}
          onRecruit={(candidate, replacePlayerId) => {
            const res = recruitPlayerFromRival(state, candidate, replacePlayerId);
            if (res.ok) {
              audioEngine.playSfx('levelup');
              setPendingRecruit(null);
              setState({ ...state });
              if (!saveGameToSlot('auto', state) && IS_TAPTAP) showToast('自动保存失败，请检查可用空间。');
              showToast(`🌟 ${res.recruitedName} 正式加盟本校！`);
            } else if (res.error) {
              showToast(res.error);
            }
          }}
          onSkip={() => setPendingRecruit(null)}
        />
      )}

      {/* SCHEDULED MATCH DUE REMINDER */}
      {scheduledReminder && !state.graduated && (() => {
        const rival = RIVAL_SCHOOLS.find((r) => r.id === scheduledReminder.rivalId);
        if (!rival) return null;
        return (
          <div className="modal-backdrop">
            <div className="modal-panel" style={{ maxWidth: 520 }}>
              <div
                className="modal-header"
                style={{ background: 'linear-gradient(90deg, #0f766e, #2563eb)' }}
              >
                <h2>📅 预约对战日到啦！</h2>
              </div>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 15, fontWeight: 900, color: '#0f2942' }}>
                  第{scheduledReminder.year}学年 {scheduledReminder.month}月
                  {PERIOD_META[scheduledReminder.period].label}（
                  {PERIOD_META[scheduledReminder.period].dayLabel}）· 对阵 {rival.name} <RivalBadge school={rival.id} />
                </div>
                <div className="item-card" style={{ background: '#eff6ff', fontSize: 12 }}>
                  <div>
                    对手风格：<b>{rival.style}</b> · 综合战力 <b>{scenarioOpponent(state, rival).teamRating}</b> · 王牌球速{' '}
                    <b>{scenarioOpponent(state, rival).aceVelocity}km/h</b>
                  </div>
                  <div style={{ color: '#15803d', fontWeight: 700 }}>
                    获胜奖金 ¥{rival.rewardFunds} · 声望 +{rival.rewardReputation}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <button
                    className="btn btn-sm btn-light"
                    onClick={() => setScheduledReminder(null)}
                  >
                    🗓️ 稍后自行开赛
                  </button>
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      const rem = scheduledReminder;
                      setScheduledReminder(null);
                      setPendingMatchReturn({
                        source: 'scheduled',
                        rival,
                        tournament: 'practice',
                        roundName: `预约练习赛 · ${rival.name}`,
                        period: rem.period,
                        reminder: rem,
                      });
                      setOpenModal('roster');
                    }}
                  >
                    ⚾ 先调整排兵布阵
                  </button>
                  <button
                    className="btn btn-accent"
                    onClick={() => {
                      const remindPeriod = scheduledReminder.period;
                      setScheduledReminder(null);
                      activeMatchPeriodRef.current = remindPeriod;
                      const m = createMatchState(
                        state,
                        rival,
                        'practice',
                        `预约练习赛 · ${rival.name}`
                      );
                      setActiveMatch(m);
                      setScreen('match');
                    }}
                  >
                    🔥 立即前往比赛！
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {openModal === 'settings' && (
        <SettingsModal
          settings={settings}
          saveSlots={saveSlots}
          state={state}
          onStartInherited={state.freePlayMode ? () => completeGraduation('new_game_plus', null) : undefined}
          onUpdateSettings={(s) => setSettings(s)}
          onChangeUniform={(uniId) => {
            for (const p of state.roster) {
              p.appearance = { ...p.appearance, uniformId: uniId };
            }
            const saved = saveGameToSlot('auto', state);
            setSaveSlots(listSaveSlots());
            setState({ ...state });
            showToast(!saved && IS_TAPTAP ? '换装已生效，但未能保存。请检查可用空间。' : '👕 全队已换装新战袍！');
          }}
          onTrialApply={(game, restored) => {
            resetSessionUiState();
            stateRef.current = game;
            setState(game);
            setSaveSlots(listSaveSlots());
            setScreen('campus');
            showToast(restored ? '已恢复导入前的进度。' : '已导入存档。可在设置中恢复导入前的进度。');
          }}
          onExportSave={() => {
            try {
              const json = exportSaveJson(state);
              const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `baseball-academy-${state.schoolName}-Y${state.year}M${state.month}.json`;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
              showToast('📦 已导出跨设备 JSON 存档备份！');
            } catch {
              showToast('导出存档失败，请重试。');
            }
          }}
          onImportSave={(rawJson) => {
            const imported = importSaveJson(rawJson);
            if (!imported) {
              showToast('⚠️ 存档 JSON 无效或已损坏，无法导入。');
              return;
            }
            saveGameToSlot('auto', imported);
            setSaveSlots(listSaveSlots());
            setState(imported);
            setOpenModal(null);
            showToast(`✅ 已成功导入【${imported.schoolName}】第${imported.year}学年${imported.month}月存档！`);
          }}
          onSaveSlot={(slotId) => {
            if (!saveGameToSlot(slotId, state) && IS_TAPTAP) {
              showToast('手动保存失败，请检查可用空间。');
              return;
            }
            setSaveSlots(listSaveSlots());
            showToast('保存成功！');
          }}
          onReturnTitle={() => {
            if (!saveGameToSlot('auto', state) && IS_TAPTAP) {
              showToast('保存失败，已留在当前游戏。请先备份进度。');
              return;
            }
            if (IS_TAPTAP) {
              stateRef.current = null;
              setState(null);
            }
            setSaveSlots(listSaveSlots());
            resetSessionUiState();
            setScreen('title');
          }}
          onClose={() => setOpenModal(null)}
        />
      )}

      {/* END-OF-MONTH UNPLAYED MATCH GUARD */}
      {monthEndGuard && !state.graduated && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 480 }}>
            <div
              className="modal-header"
              style={{ background: 'linear-gradient(90deg, #b45309, #dc2626)' }}
            >
              <h2>⚠️ 本月仍有重要赛事未完成！</h2>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                时间已自动暂停，以下赛事尚未出战：
              </div>
              <ul style={{ margin: 0, paddingLeft: 20, fontSize: 12.5, color: '#991b1b', fontWeight: 800 }}>
                {monthEndGuard.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button
                  className="btn btn-sm btn-light"
                  onClick={() => {
                    setMonthEndGuard(null);
                    commitAdvanceMonth(state);
                  }}
                >
                  ⏭ 确认跳过并进入下个月
                </button>
                <button
                  className="btn btn-accent"
                  onClick={() => {
                    setMonthEndGuard(null);
                    if (state.activeBracket && state.activeBracket.status === 'in_progress') {
                      setOpenModal('bracket');
                    } else if (isU18Pending(state)) {
                      setOpenModal('world_cup');
                    } else {
                      setOpenModal('match_select');
                    }
                  }}
                >
                  🔥 立即前往比赛！
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EVENT QUEUE MODAL */}
      {eventQueue.length > 0 && !state.graduated && !state.dynasty.pendingDraftProspects.length && (
        <EventModal
          event={eventQueue[0]}
          onChoice={(actionId) => {
            const { leveledUpManager } = applyRandomEventChoice(state, actionId);
            setState({ ...state });
            setEventQueue((q) => q.slice(1));
            if (leveledUpManager) {
              pushManagerStoryIfNeeded(leveledUpManager.id, leveledUpManager.level);
            }
          }}
          onDismiss={() => setEventQueue((q) => q.slice(1))}
        />
      )}

      {/* U18 WORLD CUP DREAM TEAM MODAL */}
      {openModal === 'world_cup' && (
        <WorldCupDreamTeamModal
          state={state}
          onUpdateState={() => {
            setState({ ...state });
            if (!saveGameToSlot('auto', state)) showToast('自动保存失败，请检查存储空间');
            setSaveSlots(listSaveSlots());
          }}
          onNotify={showToast}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'league' && (
        <AllStarModal state={state} onClose={() => setOpenModal(null)}
          onArchive={() => setOpenModal('newspaper')}
          onChange={next => {
            setState(next);
            if (!saveGameToSlot('auto', next)) showToast('自动保存失败，请检查存储空间');
            setSaveSlots(listSaveSlots());
          }} />
      )}
      {openModal === 'newspaper' && (
        <NewspaperArchiveModal issues={state.v4Gameplay.issues}
          onClose={() => setOpenModal(state.graduated ? null : 'league')} />
      )}

      {/* MEMORIAL CG GALLERY MODAL */}
      {openModal === 'date_hub' && (
        <DateHubModal state={state} settings={settings} onSettings={setSettings}
          onChange={next => {
            setState(next);
            if (!saveGameToSlot('auto', next)) showToast('自动保存失败，请检查存储空间');
            setSaveSlots(listSaveSlots());
          }} onClose={() => setOpenModal(null)} />
      )}

      {(openModal === 'cg_gallery' || openModal === 'epilogue') && (
        <MemorialGalleryModal earned={earnedMemorials(state)} reduced={settings.reducedMotion}
          showSecret={openModal === 'epilogue'} onClose={() => setOpenModal(null)} />
      )}

      {/* 3-YEAR GRADUATION CEREMONY MODAL */}
      {state.graduated && gradReport && (
        <GraduationModal
          state={state}
          inherited={ngPlus.heirloomEquipmentIds}
          report={gradReport}
          onRomance={() => setOpenModal('date_hub')}
          onArchive={() => setOpenModal('newspaper')}
          onEpilogue={() => setOpenModal('epilogue')}
          onContinueFreePlay={managerId => completeGraduation('free_play', managerId)}
          onNewGamePlus={managerId => completeGraduation('new_game_plus', managerId ?? null)}
        />
      )}

      {/* Portrait Mode Warning for Mobile */}
      <div className="portrait-hint">
        <div style={{ fontSize: 40 }}>📱↻</div>
        <h2>请将手机横屏游玩</h2>
        <p>《青春全垒打：棒球学院物语》为安卓横屏专属体验</p>
      </div>
    </div>
  );
};

export default App;
