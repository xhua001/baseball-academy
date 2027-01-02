import type { MatchCutinEvent } from './animationV4';

export type Gender = 'male' | 'female';

export type Position =
  | 'P'
  | 'C'
  | '1B'
  | '2B'
  | '3B'
  | 'SS'
  | 'LF'
  | 'CF'
  | 'RF';

export type Rarity = 'R' | 'SR' | 'SSR';

export type TrainingPointType = 'batting' | 'pitching' | 'stamina' | 'tactics';

export type WeatherType = 'sunny' | 'sakura' | 'rainy' | 'autumn' | 'snowy';

export type FacilityCategory = 'training' | 'study' | 'commercial' | 'decor';

export interface AppearanceConfig {
  hairStyle: number; // 0..7
  hairColor: string;
  eyeStyle: number; // 0..3
  accessory: number; // 0: none, 1: glasses, 2: headband, 3: bandage
  uniformId: string;
}

export type ScenarioId = 'standard' | 'club_revival' | 'romance_harem' | 'trick_pitch' | 'dynasty_target';
export type ChallengeModifierId = 'mod_tight_budget' | 'mod_no_ssr_shop' | 'mod_rival_buff'
  | 'mod_strict_exam' | 'mod_heavy_fatigue' | 'mod_clutch_hard';

export interface MonthlyCommissionItem {
  id: string;
  claimed: boolean;
}
export interface QuestProgressState {
  onboardingClaimedIds: string[];
  milestones: string[];
  monthlyMonthKey: string;
  monthlyQuests: MonthlyCommissionItem[];
  monthlyFullClearClaimed: boolean;
  monthlyTrackers: {
    hits: number; hrs: number; matchesWon: number; expeditions: number;
    dates: number; heartbeatGain: number; gearForged: number; challengeWins: number;
  };
  collapsed?: boolean;
}

export interface ProtagonistConfig {
  scenarioId?: ScenarioId;
  challengeModifiers?: ChallengeModifierId[];
  name: string;
  gender: Gender;
  appearance: AppearanceConfig;
  position: Position;
  portraitId?: string;
}

export interface PlayerStats {
  // Batter stats (1..99, SSR can break to 110)
  power: number;
  contact: number;
  speed: number;
  defense: number;
  arm: number;
  // Pitcher stats
  velocity: number; // 115..168 km/h
  control: number;
  breaking: number;
  stamina: number;
  // Campus stats
  study: number; // 1..100
}

export type TeammatePersonality = 'hotblood' | 'scholar' | 'foodie' | 'genius' | 'moodmaker';
export type EquipmentSetId = 'swift_steal' | 'power_bomber' | 'ace_iron' | 'gold_defense' | 'scholar_all' | 'youth_quintet';

export interface RetiredJerseyRecord {
  jerseyNumber: number;
  playerId: string;
  playerName: string;
  position: Position;
  ovr: number;
  retiredYear: number;
  titleSummary: string;
  run?: string; // Roster IDs recur in new careers at the same school.
}

export interface LockerChoice {
  label: string;
  chemistryGain: number;
  moraleNote: string;
  pointBonus?: Partial<Record<TrainingPointType, number>>;
}
export interface LockerRoomSkit {
  id: string;
  title: string;
  playerAId: string;
  playerBId: string;
  text: string;
  choices: [LockerChoice, LockerChoice];
}
export interface MerchantOffer {
  id: 'forge_pack' | 'featured_gear' | 'mystery_box' | 'master_scroll';
  price: number;
  equipmentId?: string;
  purchased: boolean;
}
export interface SeasonalMerchantState {
  monthKey: string;
  active: boolean;
  offers: MerchantOffer[];
}

export interface Player {
  personality?: TeammatePersonality;
  seasonStats?: import('./awardsEngine').SeasonStats;
  awards?: import('./awardsEngine').AnnualAwardRecord[];
  isLifelongRival?: boolean;
  recruitable?: boolean;
  id: string;
  portraitId?: string;
  portraitEdition?: number;
  name: string;
  gender: Gender;
  grade: 1 | 2 | 3; // 高一, 高二, 高三
  isProtagonist: boolean;
  isEasterEggSSR: boolean; // 华堂堂
  isTwoWay: boolean; // 双刀流（可投可打且不衰减）
  rarity: Rarity;
  level: number; // 1..30
  exp: number;
  growthPoints: number;
  position: Position;
  assignedPosition?: Position;
  secondaryPositions: Position[];
  appearance: AppearanceConfig;
  stats: PlayerStats;
  fatigue: number; // 0..100
  morale: number; // 0..100
  traits: string[]; // trait IDs
  traitStars?: Record<string, number>; // 1..5 stars per trait
  positionAptitudes?: Partial<Record<Position, 'S' | 'A' | 'B'>>;
  pitches?: { pitchId: string; level: number }[];
  breakthroughs?: { id: string; progress: number; claimed: boolean }[];
  statCapBonus?: number; // permanent cap bonus from breakthroughs and Pro Challenge
  equipmentIds: string[];
  suspendedMonths: number; // 挂科禁赛月数
  battingOrder: number | null; // 1..9 or null (bench)
  isStartingPitcher: boolean;
  careerHR: number;
  careerHits: number;
  careerStrikeouts: number;
  // Campus visual position (in grid coords)
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  activityText: string;
}

export interface FacilityDef {
  id: string;
  name: string;
  category: FacilityCategory;
  cost: number;
  upkeep: number;
  width: number;
  height: number;
  unlockReputation: number;
  color: string;
  accentColor: string;
  icon: string;
  description: string;
  pointOutput: Partial<Record<TrainingPointType, number>>;
  statBoost: Partial<PlayerStats>;
  incomePerMonth: number;
  fatigueDelta: number; // negative = recovery
  appeal: number;
}

export interface PlacedFacility {
  uid: string;
  defId: string;
  gx: number;
  gy: number;
  level: number;
}

export interface ComboDef {
  id: string;
  name: string;
  facilityIds: string[]; // 2 or 3 unique facility defIds within 3x3
  bonusPoints: Partial<Record<TrainingPointType, number>>;
  incomeBonus: number;
  fatigueReduction: number;
  reputationBonus: number;
  description: string;
}

export interface ActiveCombo {
  comboId: string;
  anchorUid: string;
  participantUids: string[];
}

export interface ManagerGiftDef {
  id: string;
  name: string;
  cost: number;
  icon: string;
  description: string;
  affectionMap: Record<string, number>; // managerId -> affection gain
}

export interface ManagerStoryEvent {
  level: 2 | 3 | 4 | 5;
  title: string;
  dialogue: string[];
  rewardText: string;
}

export interface ManagerDef {
  id: string;
  name: string;
  title: string;
  archetype: string;
  portraitUrl: string;
  themeColor: string;
  bio: string;
  activeSkillName: string;
  activeSkillDesc: string;
  passiveDescByLevel: Record<2 | 3 | 4 | 5, string>;
  stories: ManagerStoryEvent[];
  endingTitle: string;
  endingText: string;
  heirloomId: string;
  heirloomName: string;
}

export interface ManagerState {
  id: string;
  affection: number; // 0..100
  level: 1 | 2 | 3 | 4 | 5;
  seenStoryLevels: number[];
  giftedThisMonth: boolean;
  wishCompleted: boolean;
  wishText: string;
}

export interface RivalSchoolDef {
  id: string;
  name: string;
  region: string;
  tier: 'practice' | 'spring' | 'summer' | 'national_day' | 'new_year';
  difficulty: number; // 1..10
  style: string;
  aceName: string;
  proWorldAce?: boolean;
  asyncChallengeCode?: string;
  dailyChallengeDate?: string;
  dailyTemplate?: 'ninth_comeback' | 'one_run_save' | 'rival_extras' | 'slugfest_blitz';
  aceVelocity: number;
  teamRating: number; // 40..108
  rewardFunds: number;
  rewardReputation: number;
  rewardPoints: Partial<Record<TrainingPointType, number>>;
  color: string;
}

export interface TraitDef {
  id: string;
  name: string;
  rarity: Rarity;
  category: 'batting' | 'pitching' | 'team' | 'legend';
  description: string;
  costPoints: number;
  pointType: TrainingPointType;
}

export type EquipmentRarity = 'N' | Rarity;
export interface EquipmentDef {
  rarity: EquipmentRarity;
  legendarySkill?: string;
  unlockReputation?: number;
  unlockFacilityId?: string;
  unlockFacilityLevel?: number;
  unlockByTitle?: boolean;
  id: string;
  name: string;
  slot: 'bat' | 'glove' | 'cleats' | 'charm';
  cost: number;
  description: string;
  statBonus: Partial<PlayerStats>;
}

export interface TrainingPreset {
  id: 'balanced' | 'slugger' | 'pitching' | 'defense' | 'study';
  name: string;
  description: string;
}

export type MatchTournamentType =
  | 'practice'
  | 'spring'
  | 'summer'
  | 'national_day'
  | 'new_year';

export type MatchTactic =
  | 'power_swing'
  | 'contact_hit'
  | 'bunt'
  | 'steal'
  | 'pitch_challenge'
  | 'pitch_corner'
  | 'intentional_walk'
  | 'infield_in'
  | 'change_pitcher'
  | 'youth_spirit'
  | 'manager_cheer';

export interface ClutchPrompt {
  inning: number;
  isTop: boolean;
  isPlayerBatting: boolean;
  outs: number;
  bases: [boolean, boolean, boolean];
  batterName: string;
  pitcherName: string;
  pitcherStaminaPct: number;
  situationText: string;
  beginnerHint: string;
  recommendedTactic: MatchTactic;
  availableTactics: MatchTactic[];
}

export interface MatchLogEntry {
  inning: number;
  isTop: boolean;
  text: string;
  highlight?: 'hr' | 'hit' | 'out' | 'special' | 'score';
}

export interface BatterBoxLine {
  name: string;
  ab: number;
  hits: number;
  doubles: number;
  triples: number;
  hr: number;
  rbi: number;
  bb: number;
  strikeouts: number;
  sb: number;
}

export interface PitcherBoxLine {
  name: string;
  outs: number; // Store thirds of an inning, never decimal IP.
  pitches: number;
  hits: number;
  er: number;
  strikeouts: number;
  bb: number;
}

export type StrikeZoneHeatmap = Array<{ hits: number; outs: number; strikeouts: number; total: number }>;

export interface MatchBoxScore {
  inningRunsPlayer: number[];
  inningRunsRival: number[];
  playerHits: number;
  rivalHits: number;
  playerErrors: number;
  rivalErrors: number;
  batters: Record<string, BatterBoxLine>;
  pitchers: Record<string, PitcherBoxLine>;
  strikeZoneGrid: StrikeZoneHeatmap;
  pitchingGrid: StrikeZoneHeatmap;
  battingGrid: StrikeZoneHeatmap;
  // Offensive runners carry the batter id. Defensive runners carry the responsible pitcher id.
  runnerIds: (string | null)[];
  rivalBatterIdx: number;
  sampleSeed: number;
  settlement?: import('./matchEngine').MatchRewards;
}

export type ClutchDuelMode = 'batting' | 'pitching';
export type ClutchGrade = 'perfect' | 'good' | 'miss';
export interface ClutchDuelContext {
  playerId: string;
  mode: ClutchDuelMode;
  targetZone: number;
  focusZone: number;
  insight: boolean;
  zoneActive: boolean;
}
export interface ClutchDuelOutcome {
  grade: ClutchGrade;
  targetZone: number;
  pitchId?: string;
}

export interface MatchState {
  pairCallouts?: import('./teammateBondEngine').PairCombo[];
  managerCheerCount?: number;
  crisisCheerCount?: number;
  boxScore: MatchBoxScore;
  clutchDuelCount: number;
  clutchDuel?: ClutchDuelContext;
  lastVoiceCue?: 'home_run' | 'grand_slam' | 'strike_out' | 'double_play' | 'diving_catch';
  zoneAwakened?: boolean;
  participantIds?: string[];
  zone: import('./zoneAndSignatureEngine').ZoneState;
  duelDisplay?: { player: string; turns: number; move?: string; combo?: string; sequence: number };
  rival: RivalSchoolDef;
  tournament: MatchTournamentType;
  roundName: string;
  inning: number; // 1..9 (or extra)
  isTop: boolean; // true = rival bats (or away), false = player bats (home)
  outs: number;
  bases: [boolean, boolean, boolean];
  playerScore: number;
  rivalScore: number;
  playerInningScores: number[];
  rivalInningScores: number[];
  playerHits: number;
  rivalHits: number;
  playerBatterIdx: number;
  pitcherId: string;
  pitcherStaminaLeft: number;
  spiritGauge: number; // 0..100
  managerCheerUsed: boolean;
  speed: 1 | 2 | 4;
  pausedForClutch: ClutchPrompt | null;
  pendingTactic: MatchTactic | null;
  finished: boolean;
  playerWon: boolean;
  logs: MatchLogEntry[];
  fastballCutinCount: number;
  lastCutin?: MatchCutinEvent | null;
  lastDefenseCutinInning?: number;
  crisisCheerUsed?: boolean;
  sonicAceTriggered: boolean;
  lastPlayAnim: {
    type: 'idle' | 'pitch' | 'hit' | 'hr' | 'out' | 'special';
    label: string;
    timestamp: number;
    batterId?: string;
    batterName?: string;
    runsScored?: number;
    isPlayerHit?: boolean;
    isGrandSlam?: boolean;
    pitcherId?: string;
    pitcherName?: string;
    pitchVelocity?: number;
    isPowerFastball?: boolean;
    isSonicAce?: boolean;
  };
}

export type MonthPeriod = 'early' | 'mid' | 'late';

export interface ScheduledMatch {
  id: string;
  year: number;
  month: number; // 1..12
  period: MonthPeriod;
  rivalId: string;
  status: 'scheduled' | 'completed' | 'skipped';
  triggered?: boolean;
}

export type MajorTournamentType = 'national_day' | 'new_year' | 'spring' | 'summer';

export interface BracketMatchNode {
  id: string;
  round: 1 | 2 | 3 | 4 | 5; // 1=32强, 2=16强, 3=8强, 4=半决赛, 5=总决赛
  slotIndex: number; // 0..15 for R1, 0..7 for R2, 0..3 for R3, 0..1 for R4, 0 for R5
  homeName: string;
  awayName: string;
  homeRivalId?: string;
  awayRivalId?: string;
  rivalId?: string;
  homeScore?: number;
  awayScore?: number;
  winnerName?: string;
  winnerRivalId?: string;
  isPlayerMatch: boolean;
  played: boolean;
}

export interface KoshienBracketState {
  year: number;
  month: 10 | 1 | 5 | 8;
  tournament: MajorTournamentType;
  title: string;
  bracketSize: 32;
  currentRound: 1 | 2 | 3 | 4 | 5;
  status: 'in_progress' | 'eliminated' | 'champion';
  eliminatedAtRound?: 1 | 2 | 3 | 4 | 5;
  nodes: BracketMatchNode[];
}

export interface LineupPreset {
  id: string;
  name: string;
  battingOrderIds: string[]; // up to 9 player IDs in batting order 1..9
  positionMap: Partial<Record<Position, string>>; // field position -> player ID
  startingPitcherId: string | null;
}

export interface PitchDef {
  id: string;
  name: string;
  icon: string;
  style: string;
  costPoints: number;
  costFunds: number;
  strikeoutBonus: number; // per level
  sluggingSuppress: number; // per level
  groundballBonus?: number; // per level
  isLegendary?: boolean;
  description: string;
}

export interface BreakthroughQuestDef {
  id: string;
  tier: 1 | 2 | 3;
  role: 'pitcher' | 'fielder';
  title: string;
  description: string;
  target: number;
  rewardText: string;
}

export interface SportsMeetResult {
  year: number;
  relayRank: 1 | 2 | 3;
  baseRunRank: 1 | 2 | 3;
  pitchTargetRank: 1 | 2 | 3;
  totalRank: 1 | 2 | 3;
  reputationGain: number;
  fundsGain: number;
  staminaPointsGain: number;
  affectionGain: number;
  mvpName: string;
  summary: string;
}

export interface PendingEventModal {
  id: string;
  type:
    | 'sports_meet'
    | 'exam'
    | 'random'
    | 'manager_story'
    | 'combo_discovery'
    | 'easter_egg'
    | 'tournament_invite'
    | 'graduation_notice';
  title: string;
  subtitle?: string;
  body: string[];
  portraitUrl?: string;
  portraitLevel?: number;
  badgeText?: string;
  choices?: { label: string; effectHint: string; actionId: string }[];
  sportsMeetResult?: SportsMeetResult;
}

export interface HallOfFameEntry {
  id: string;
  schoolName: string;
  protagonistName: string;
  isEasterEggSSR: boolean;
  finalRank: 'S' | 'A' | 'B' | 'C';
  score: number;
  championships: number;
  endingManagerName: string | null;
  completedAt: string;
}

export interface NewGamePlusData {
  discoveredComboIds: string[];
  unlockedEndingManagerIds: string[];
  heirloomEquipmentIds: string[];
  hallOfFame: HallOfFameEntry[];
  playthroughCount: number;
}

export type HeroineId = 'xiaoxia' | 'zhiqiu' | 'shuyao' | 'wen_zhixia' | 'lu_zhaoning';
export type HeroineExpression = 'normal' | 'happy' | 'blush' | 'surprised' | 'tearful';
export type DateLocationId = 'wutong_cafe' | 'riverside_walk' | 'nanjing_west_shop'
  | 'bund_clocktower' | 'school_rooftop' | 'chenghuang_festival';
export type RomanceEnding = 'true_love' | 'youth_partners';

export interface HeroineRomanceState {
  bondProgress?: number;
  bondLevel: 0 | 1 | 2 | 3 | 4 | 5;
  heartbeat: number;
  unlockedChapters: number[]; // completed acts, in order
  datesCount: number;
  giftedIds: string[];
  outfit: 'uniform' | 'special';
  confessed: boolean;
  endingType: RomanceEnding | null;
}
export type RomanceState = Record<HeroineId, HeroineRomanceState>;

export interface FreeDateState {
  actionsLeftThisMonth: number;
  lastDateMonthKey: string;
  history: {
    monthKey: string;
    heroine: HeroineId;
    location?: DateLocationId;
    gift?: string;
    minigame?: 'pending' | 'won' | 'lost' | 'skipped';
    gain: number;
  }[];
}

export interface GameSettings {
  voiceEnabled: boolean;
  voiceVolume: number;
  clutchManualEnabled: boolean;
  reducedMotion?: boolean;
  fpsCap: 30 | 60;
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  bgmVolume: number;
  sfxVolume: number;
}

export interface SponsorDef {
  id: string;
  name: string;
  icon: string;
  tier: 1 | 2 | 3 | 4;
  tierLabel: string;
  unlockReputation: number;
  requireChampionship?: boolean;
  requireKoshienChampionOrRep?: number;
  requireKoshienAdvanceOrRep?: number;
  baseMonthlyFunds: number;
  monthlyPoints?: Partial<Record<TrainingPointType, number>>;
  fatigueReliefBonus?: number;
  studyGrowthBonus?: number;
  matchFundsBonusPct?: number;
  matchReputationBonusPct?: number;
  description: string;
}

export interface SponsorState {
  sponsorId: string;
  signed: boolean;
  level: 1 | 2 | 3;
  satisfaction: number; // 0..100
}

export interface ClubActivityDef {
  id: string;
  name: string;
  icon: string;
  costFunds: number;
  costPoints?: Partial<Record<TrainingPointType, number>>;
  minReputation?: number;
  cooldownMonths: number;
  fatigueDelta: number; // positive = adds fatigue, negative = recovers
  description: string;
  effectSummary: string;
}

export type ConsumableCategory = 'basic' | 'skill' | 'rarity';

export interface ConsumableDef {
  id: string;
  name: string;
  icon: string;
  category: ConsumableCategory;
  cost: number;
  description: string;
  statBoost?: Partial<PlayerStats>;
  fatigueDelta?: number;
  expGain?: number;
  grantTraitId?: string;
  upgradeRarityFrom?: 'R' | 'SR';
  upgradeRarityTo?: 'SR' | 'SSR';
}

export type RivalCharacterId =
  | 'r01_amagi'
  | 'r02_shiratori'
  | 'r03_kurosawa'
  | 'r04_mikage';

export interface RivalCharacterDef {
  isLifelongRival?: boolean;
  recruitable?: boolean;
  id: RivalCharacterId;
  code: string;
  name: string;
  epithet: string;
  schoolId: string;
  schoolName: string;
  positionLabel: string;
  portraitUrl: string;
  accentColor: string;
  summary: string;
  signatureQuote: string;
  faceOffQuote: string;
  clutchQuotes: string[];
  winReaction: string;
  lossReaction: string;
}

export type StoryMood = 'sakura' | 'summer' | 'sunset' | 'winter';

export type StorySpeakerSide = 'left' | 'right' | 'center';

export type StorySpeakerType =
  | 'protagonist'
  | 'manager_xiaoxia'
  | 'manager_zhiqiu'
  | 'manager_yuzhi'
  | RivalCharacterId
  | 'narrator';

export interface StoryDialogueLine {
  speaker: StorySpeakerType;
  speakerName?: string;
  side?: StorySpeakerSide;
  text: string;
}

export interface StoryNodeReward {
  funds?: number;
  reputation?: number;
  points?: Partial<Record<TrainingPointType, number>>;
  consumables?: Record<string, number>;
  teamExp?: number;
  protagonistGrowthPoints?: number;
  fatigueRecover?: number;
  badgeTitle?: string;
}

export interface StoryNodeDef {
  id: string;
  act: 1 | 2 | 3;
  order: number;
  title: string;
  subtitle: string;
  mood: StoryMood;
  triggerType: 'monthly' | 'match_post';
  triggerYear: 1 | 2 | 3;
  triggerMonth: number;
  triggerSchoolIds?: string[];
  featuredRivalIds?: RivalCharacterId[];
  unlockRivalIds?: RivalCharacterId[];
  lines: StoryDialogueLine[];
  winLines?: StoryDialogueLine[];
  lossLines?: StoryDialogueLine[];
  reward: StoryNodeReward;
  rewardSummary: string;
}

export type StoryOutcome = 'normal' | 'win' | 'loss' | 'archived';

export interface RivalMatchRecord {
  wins: number;
  losses: number;
  lastYear?: number;
  lastMonth?: number;
}

export interface StoryProgressState {
  completedNodeIds: string[];
  nodeOutcomes: Record<string, StoryOutcome>;
  unlockedRivalIds: RivalCharacterId[];
  rivalRecords: Partial<Record<RivalCharacterId, RivalMatchRecord>>;
  earnedBadges: string[];
  hasUnreadStory: boolean;
}

export interface AlumniRecord {
  player: Player;
  graduationYear: number;
}

export interface DraftProspect {
  id: string;
  player: Player;
  region: string;
  rarity: Rarity;
}

export interface DynastyState {
  enabled: boolean;
  dynastyYear: number;
  alumniRoster: AlumniRecord[];
  guestCoachIds: string[];
  mentorshipUsedYear: number;
  draftCompletedYear: number;
  pendingDraftProspects: DraftProspect[];
}

export type ProChallengeStageId = 'pro_cpbl' | 'pro_asia' | 'pro_mlb' | 'pro_legends';
export interface ProChallengeState {
  clearedStageIds: ProChallengeStageId[];
  legendTitleUnlocked: boolean;
}

export interface CoachTalentState {
  unlockedIds: string[];
  respecUsedYear: number;
}

export interface GameState {
  openingOath?: string;
  retiredJerseys?: RetiredJerseyRecord[];
  pendingLockerSkit?: LockerRoomSkit | null;
  lastLockerMonth?: number;
  seasonalMerchant?: SeasonalMerchantState | null;
  scenarioId?: ScenarioId;
  challengeModifiers?: ChallengeModifierId[];
  revivalDeadlinePassed?: boolean;
  scenarioBadges?: string[];
  quests: QuestProgressState;
  dailySupplyClaimedDates?: string[];
  dynasty: DynastyState;
  proChallenge: ProChallengeState;
  coachTalents: CoachTalentState;
  equipmentStock: Record<string, number>;
  expeditionProgress?: Record<string, number>;
  expedition?: import('./expeditionEngine').ExpeditionSession;
  awardHistory?: import('./awardsEngine').AnnualAwardRecord[];
  honorRunId?: string;
  v4Gameplay: import('./v4GameplayEngine').V4GameplayState;
  version: number;
  schoolName: string;
  year: number; // Academic year, unbounded in Dynasty
  month: number; // 9..12, 1..8
  totalMonthsElapsed: number; // 36 at graduation
  dayProgress: number; // 0..100 within current month
  weather: WeatherType;
  gameSpeed: 0 | 0.5 | 1 | 2; // 0 = paused
  funds: number;
  reputation: number;
  points: Record<TrainingPointType, number>;
  gridWidth: number;
  gridHeight: number;
  campusTier: 1 | 2 | 3;
  facilities: PlacedFacility[];
  activeCombos: ActiveCombo[];
  discoveredComboIds: string[];
  roster: Player[];
  trainingPreset: TrainingPreset['id'];
  activeManagerId: string;
  managers: Record<string, ManagerState>;
  romance: RomanceState;
  freeDateState: FreeDateState;
  inventoryEquipment: string[];
  inventoryConsumables: Record<string, number>;
  trophies: { year: number; tournament: string; title: string }[];
  newsTicker: string[];
  graduated: boolean;
  freePlayMode: boolean;
  matchThisMonthDone: boolean;
  completedPeriodsThisMonth: MonthPeriod[];
  scheduledMatches: ScheduledMatch[];
  defeatedPracticeRivalIds: string[];
  activeBracket: KoshienBracketState | null;
  sponsors: Record<string, SponsorState>;
  activitiesUsedThisMonth: number;
  activityCooldowns: Record<string, number>;
  championshipsCount: number;
  hasAdvancedKoshien?: boolean;
  playthroughNumber: number;
  storyState: StoryProgressState;
  equipmentStars?: Record<string, number>;
  forgeMaterials?: number;
  lineupPresets?: LineupPreset[];
  activeLineupPresetIdx?: 0 | 1 | 2;
  chemistryPairs?: Record<string, number>;
  completedCampKeys?: string[];
  u18WorldCupWon?: boolean;
  u18ConsolationAwarded?: boolean;
  negotiationBlockedMonths?: Record<string, string>;
  negotiationBonusClaimedIds?: string[];
  claimedAchievementIds?: string[];
  asyncChallengeWins?: number;
  asyncChallengeRewardedMonthKey?: string;
  asyncChallengeRewardsUsedThisMonth?: number;
}
