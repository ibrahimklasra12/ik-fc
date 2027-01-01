import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  CLUBS,
  GOAL_BANNER_PRIMARY,
  GOAL_BANNER_SECONDARY,
  PLAYERS,
  STADIUMS,
} from '../data/gameData';
import { BallRig, BALL_RADIUS, createMatchBall, updateBallVisual } from '../three/ballModel';
import { loadPlayerAssets } from '../three/playerAssetLoader';
import {
  ActiveIndicatorHandle,
  animatePlayerRig,
  createActivePlayerIndicator,
  createFootballerRig,
  createRefereeRig,
  getRightHandWorldPos,
  PlayerInteraction,
  PlayerRig,
  RefereeSignal,
  ShotStyle,
  SkillStyle,
} from '../three/playerModel';
import {
  buildCelebrationPlan,
  CelebrationPlan,
  CelebrationType,
  computeCelebrationCamera,
  FacialExpression,
  ShirtClothSim,
  updateCelebrationChoreography,
} from '../three/celebrationSystem';
import { afterSoftwareDraw, createStadiumRenderer } from '../three/rendererSetup';
import {
  buildStadium3D,
  GOAL_HALF_W,
  GOAL_HEIGHT,
  PITCH_HALF_X,
  PITCH_HALF_Z,
  StadiumHandle,
} from '../three/stadiumBuilder';
import { ClubId, GameSettings, MatchCompleteReport, MatchSelection, PlayerProfile, WeatherMode } from '../types/game';
import { requestLandscapeOrientation } from '../hooks/useLandscapeOrientation';
import { musicEngine } from '../utils/musicEngine';
import { playerTracker } from '../utils/playerTracker';
import { soundFx } from '../utils/soundFx';
import {
  createPresentationStages,
  PresentationStagesHandle,
} from '../three/presentationScenes';
import { MatchCameraMode, MatchSettingsPanel } from './MatchSettingsPanel';

interface MatchEngineProps {
  selection: MatchSelection;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onUpdateSelection: (patch: Partial<MatchSelection>) => void;
  onMatchComplete?: (report: MatchCompleteReport) => void;
  onExitToMenu: () => void;
  onToggleSound: () => void;
}

type MatchPhase =
  | 'INTRO'
  | 'KICKOFF'
  | 'LIVE'
  | 'SET_PIECE'
  | 'PAUSED'
  | 'VAR_REVIEW'
  | 'GOAL_CELEBRATION'
  | 'GOAL_REPLAY'
  | 'HALFTIME'
  | 'POSTMATCH_CEREMONY'
  | 'FULLTIME';

type CameraMode = MatchCameraMode;

type CutawayType =
  | 'NONE'
  | 'SUB_BOARD'
  | 'COACH_TACTICS'
  | 'WARM_SUBS'
  | 'CROWD_CHEER'
  | 'GK_PREP'
  | 'REF_ARGUE'
  | 'CONFRONTATION'
  | 'CAPTAIN_MOTIVATE'
  | 'INJURY_CHECK';

interface SetPieceState {
  type: 'FREE_KICK' | 'PENALTY' | 'CORNER_KICK' | 'THROW_IN';
  team: 'user' | 'ai';
  takerId: string;
  spotX: number;
  spotZ: number;
  aiTimer: number;
}

interface SimPlayer {
  id: string;
  profileId: string;
  name: string;
  shortName: string;
  number: number;
  role: 'GK' | 'DEF' | 'MID' | 'FWD';
  team: 'user' | 'ai';
  x: number;
  z: number;
  vx: number;
  vz: number;
  baseX: number;
  baseZ: number;
  yaw: number;
  targetYaw: number;
  turnRate: number;
  stamina: number;
  pac: number;
  sho: number;
  dri: number;
  pas: number;
  def: number;
  skillTimer: number;
  skillDuration: number;
  skillStyle: SkillStyle;
  lastSkillTime: number;
  skillExitBoost: number;
  wrongFootTimer: number;
  feintLean: number;
  lookAtAngle: number;
  interaction: PlayerInteraction | null;
  interactionTimer: number;
  tackleTimer: number;
  standingTackle: boolean;
  injuredTimer: number;
  stunTimer: number;
  kickTimer: number;
  shotStyle: ShotStyle;
  lastKickWasPass: boolean;
  headerTimer: number;
  diveDir: number;
  diveTimer: number;
  yellowCount: number;
  sentOff: boolean;
  controlSettleTimer: number;
  decisionWaitTimer: number;
  phaseOffset: number;
  signatureCelebration: string;
}

interface ReplayFrame {
  ballX: number;
  ballY: number;
  ballZ: number;
  players: {
    id: string;
    x: number;
    z: number;
    yaw: number;
    speed: number;
    kickTimer: number;
    shotStyle: ShotStyle;
    lastKickWasPass: boolean;
    headerTimer: number;
    diveDir: number;
    sentOff: boolean;
  }[];
}

interface VarContext {
  verdict: 'OFFSIDE' | 'GOAL_CONFIRMED';
  attackerX: number;
  defenderLineX: number;
  scorerName: string;
  scorerTeam: 'user' | 'ai';
  timer: number;
  decided: boolean;
}

interface MatchStats {
  userScore: number;
  aiScore: number;
  userShots: number;
  aiShots: number;
  userOnTarget: number;
  aiOnTarget: number;
  userPasses: number;
  aiPasses: number;
  userTackles: number;
  aiTackles: number;
  userFouls: number;
  aiFouls: number;
  userCorners: number;
  aiCorners: number;
  userYellowCards: number;
  aiYellowCards: number;
  userRedCards: number;
  aiRedCards: number;
  userPossessionTicks: number;
  aiPossessionTicks: number;
  varChecks: number;
  offsides: number;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3();
const _handWorldPos = new THREE.Vector3();

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function wrapPi(a: number) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function dampAngle(current: number, target: number, lambda: number, dt: number) {
  const diff = wrapPi(target - current);
  return wrapPi(current + diff * (1 - Math.exp(-lambda * dt)));
}

function distXZ(x1: number, z1: number, x2: number, z2: number) {
  return Math.hypot(x2 - x1, z2 - z1);
}

function hexColorDistance(hexA: string, hexB: string): number {
  const parse = (h: string) => {
    const clean = h.replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
    return [
      parseInt(full.slice(0, 2), 16) || 0,
      parseInt(full.slice(2, 4), 16) || 0,
      parseInt(full.slice(4, 6), 16) || 0,
    ];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

function pointToSegmentInfo(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): { dist: number; t: number } {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.0001) return { dist: Math.hypot(px - ax, pz - az), t: 0 };
  const t = clamp(((px - ax) * vx + (pz - az) * vz) / lenSq, 0, 1);
  const cx = ax + vx * t;
  const cz = az + vz * t;
  return { dist: Math.hypot(px - cx, pz - cz), t };
}

interface PassDecision {
  target: SimPlayer;
  tx: number;
  tz: number;
  score: number;
  isThrough: boolean;
}

function evaluateBestPassOption(
  actor: SimPlayer,
  players: SimPlayer[],
  ballX: number,
  activeUserId: string
): PassDecision | null {
  const attackSign = actor.team === 'user' ? 1 : -1;
  const opponents = players.filter((p) => p.team !== actor.team && !p.sentOff);
  const oppByGoal = [...opponents].sort((a, b) => (attackSign === 1 ? b.x - a.x : a.x - b.x));
  const secondLastOppX = oppByGoal[1]?.x ?? attackSign * PITCH_HALF_X;

  let best: PassDecision | null = null;

  for (const mate of players) {
    if (mate.team !== actor.team || mate.id === actor.id || mate.sentOff) continue;
    const d = distXZ(actor.x, actor.z, mate.x, mate.z);
    if (d < 4.2 || d > 54) continue;

    let nearestOppToMate = Infinity;
    let laneClearance = Infinity;
    for (const opp of opponents) {
      const dm = distXZ(opp.x, opp.z, mate.x, mate.z);
      if (dm < nearestOppToMate) nearestOppToMate = dm;
      const seg = pointToSegmentInfo(opp.x, opp.z, actor.x, actor.z, mate.x, mate.z);
      if (seg.t > 0.08 && seg.dist < laneClearance) {
        laneClearance = seg.dist;
      }
    }

    // Avoid offside traps on forward passes
    const offsideViolation =
      mate.role !== 'GK' &&
      mate.x * attackSign > 1.5 &&
      mate.x * attackSign > ballX * attackSign + 1.0 &&
      mate.x * attackSign > secondLastOppX * attackSign + 0.35;
    if (offsideViolation) continue;

    // Check open ahead pocket for through-balls
    const aheadX = clamp(mate.x + attackSign * 6.5, -PITCH_HALF_X + 4, PITCH_HALF_X - 4);
    const spaceAhead = !opponents.some((o) => distXZ(o.x, o.z, aheadX, mate.z) < 4.6);
    const isForwardRun = (mate.x - actor.x) * attackSign > 3.5 && mate.vx * attackSign > 1.4;
    const isThrough = mate.role !== 'GK' && spaceAhead && isForwardRun && laneClearance > 1.75;

    const laneScore =
      laneClearance < 1.65 && d < 28 ? -42 + laneClearance * 12 : Math.min(laneClearance, 7.5) * 3.1;
    const openScore = Math.min(nearestOppToMate, 11) * 2.2 - (nearestOppToMate < 2.2 ? 15 : 0);
    const progScore = (mate.x - actor.x) * attackSign * 0.95;
    const gkPenalty =
      mate.role === 'GK' ? (actor.x * attackSign < -16 ? -4 : -34) : 0;
    const userPriority =
      actor.team === 'user' &&
      mate.id === activeUserId &&
      laneClearance >= 1.6 &&
      nearestOppToMate >= 2.3
        ? (mate.x - actor.x) * attackSign > -4
          ? 12.5
          : 5.0
        : 0;
    const throughBonus = isThrough ? 9.5 : 0;

    const totalScore = laneScore + openScore + progScore + gkPenalty + userPriority + throughBonus;
    if (!best || totalScore > best.score) {
      const leadX = isThrough ? attackSign * 4.4 + mate.vx * 0.34 : mate.vx * 0.25;
      const leadZ = isThrough ? mate.vz * 0.34 : mate.vz * 0.24;
      best = {
        target: mate,
        tx: clamp(mate.x + leadX, -PITCH_HALF_X + 2.5, PITCH_HALF_X - 2.5),
        tz: clamp(mate.z + leadZ, -PITCH_HALF_Z + 2.0, PITCH_HALF_Z - 2.0),
        score: totalScore,
        isThrough,
      };
    }
  }

  return best;
}

function evaluateSmartShotOption(
  actor: SimPlayer,
  players: SimPlayer[]
): { power: number; aimDz: number } | null {
  const attackSign = actor.team === 'user' ? 1 : -1;
  const targetGoalX = attackSign * (PITCH_HALF_X + 0.5);
  const distToGoal = distXZ(actor.x, actor.z, targetGoalX, 0);
  if (distToGoal > 26.5 || Math.abs(actor.z) > 20.5) return null;

  const oppGk = players.find((p) => p.team !== actor.team && p.role === 'GK');
  const cornerZ = oppGk && oppGk.z > 0.25 ? -GOAL_HALF_W * 0.65 : GOAL_HALF_W * 0.65;

  let blockers = 0;
  for (const opp of players) {
    if (opp.team === actor.team || opp.role === 'GK' || opp.sentOff) continue;
    const seg = pointToSegmentInfo(opp.x, opp.z, actor.x, actor.z, targetGoalX, cornerZ);
    if (seg.t > 0.04 && seg.t < 0.85 && seg.dist < 1.55) {
      blockers += 1;
    }
  }

  if (blockers > 1 || (blockers === 1 && distToGoal > 16.5)) return null;
  const power = clamp(0.56 + (distToGoal / 34) * 0.34, 0.56, 0.92);
  return {
    power,
    aimDz: clamp(cornerZ / GOAL_HALF_W, -0.92, 0.92),
  };
}

function computeSmartDribbleVector(
  actor: SimPlayer,
  players: SimPlayer[],
  attackSign: 1 | -1
): { dx: number; dz: number; pressured: boolean } {
  const goalX = attackSign * PITCH_HALF_X;
  let vx = (goalX - actor.x) * 0.08;
  let vz = -actor.z * 0.045;
  const normBase = Math.max(0.1, Math.hypot(vx, vz));
  vx /= normBase;
  vz /= normBase;

  let pressured = false;
  for (const opp of players) {
    if (opp.team === actor.team || opp.sentOff) continue;
    const d = distXZ(actor.x, actor.z, opp.x, opp.z);
    if (d < 7.2 && d > 0.05) {
      if (d < 3.6) pressured = true;
      const weight = ((7.2 - d) / 7.2) * 1.45;
      vx += ((actor.x - opp.x) / d) * weight;
      vz += ((actor.z - opp.z) / d) * weight;
    }
  }
  // Keep away from sidelines while dribbling
  if (Math.abs(actor.z) > PITCH_HALF_Z - 6) {
    vz += (actor.z > 0 ? -1 : 1) * 0.85;
  }
  const n = Math.max(0.1, Math.hypot(vx, vz));
  return { dx: vx / n, dz: vz / n, pressured };
}

function buildTeamEntities(
  clubId: ClubId,
  team: 'user' | 'ai',
  formation: string,
  customLineupIds?: string[]
): SimPlayer[] {
  const roster = PLAYERS.filter((p) => p.clubId === clubId);
  const gk = roster.find((p) => p.role === 'GK') ?? roster[roster.length - 1];
  let outfield = roster.filter((p) => p.id !== gk.id).slice(0, 6);
  if (customLineupIds && customLineupIds.length >= 7) {
    const resolved = customLineupIds
      .map((id) => roster.find((p) => p.id === id))
      .filter((p): p is PlayerProfile => !!p && p.id !== gk.id);
    if (resolved.length >= 6) {
      outfield = resolved.slice(0, 6);
    }
  }

  const slots: { nx: number; nz: number }[] =
    formation === '4-3-3'
      ? [
          { nx: 0.19, nz: 0.0 },
          { nx: 0.34, nz: -0.28 },
          { nx: 0.32, nz: 0.0 },
          { nx: 0.34, nz: 0.28 },
          { nx: 0.45, nz: -0.2 },
          { nx: 0.47, nz: 0.16 },
        ]
      : formation === '4-4-2'
      ? [
          { nx: 0.2, nz: -0.18 },
          { nx: 0.2, nz: 0.18 },
          { nx: 0.35, nz: -0.28 },
          { nx: 0.35, nz: 0.28 },
          { nx: 0.46, nz: -0.14 },
          { nx: 0.46, nz: 0.14 },
        ]
      : [
          { nx: 0.2, nz: -0.18 },
          { nx: 0.2, nz: 0.18 },
          { nx: 0.33, nz: -0.12 },
          { nx: 0.33, nz: 0.12 },
          { nx: 0.44, nz: -0.24 },
          { nx: 0.47, nz: 0.16 },
        ];

  const orderedOutfield: PlayerProfile[] = [...outfield].reverse();

  const makePlayer = (p: PlayerProfile, nx: number, nz: number, idx: number): SimPlayer => {
    const px =
      team === 'user'
        ? -PITCH_HALF_X + nx * (PITCH_HALF_X * 2)
        : PITCH_HALF_X - nx * (PITCH_HALF_X * 2);
    const pz = nz * (PITCH_HALF_Z * 2);
    return {
      id: `${team}_${p.id}`,
      profileId: p.id,
      name: p.name,
      shortName: p.shortName,
      number: p.number,
      role: p.role,
      team,
      x: px,
      z: pz,
      vx: 0,
      vz: 0,
      baseX: px,
      baseZ: pz,
      yaw: team === 'user' ? Math.PI / 2 : -Math.PI / 2,
      targetYaw: team === 'user' ? Math.PI / 2 : -Math.PI / 2,
      turnRate: 0,
      stamina: 100,
      pac: p.stats.pac,
      sho: p.stats.sho,
      dri: p.stats.dri,
      pas: p.stats.pas,
      def: p.stats.def,
      skillTimer: 0,
      skillDuration: 0.44,
      skillStyle: 'stepover',
      lastSkillTime: 0,
      skillExitBoost: 0,
      wrongFootTimer: 0,
      feintLean: 0,
      lookAtAngle: 0,
      interaction: null,
      interactionTimer: 0,
      tackleTimer: 0,
      standingTackle: false,
      injuredTimer: 0,
      stunTimer: 0,
      kickTimer: 0,
      shotStyle: 'normal',
      lastKickWasPass: true,
      headerTimer: 0,
      diveDir: 0,
      diveTimer: 0,
      yellowCount: 0,
      sentOff: false,
      controlSettleTimer: 0,
      decisionWaitTimer: 0,
      phaseOffset: idx * 0.9,
      signatureCelebration: p.signatureCelebration,
    };
  };

  const list: SimPlayer[] = [makePlayer(gk, 0.025, 0, 0)];
  orderedOutfield.forEach((p, idx) => {
    const slot = slots[idx] ?? { nx: 0.32, nz: 0 };
    list.push(makePlayer(p, slot.nx, slot.nz, idx + 1));
  });
  return list;
}

export const MatchEngine: React.FC<MatchEngineProps> = ({
  selection,
  settings,
  onUpdateSettings,
  onUpdateSelection,
  onMatchComplete,
  onExitToMenu,
  onToggleSound,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const userLineupIdsRef = useRef<string[] | undefined>(selection.userLineupIds);
  useEffect(() => {
    userLineupIdsRef.current = selection.userLineupIds;
  }, [selection.userLineupIds]);
  const cameraDistanceRef = useRef(settings.cameraDistance);
  useEffect(() => {
    cameraDistanceRef.current = settings.cameraDistance;
  }, [settings.cameraDistance]);
  const isAutoPlayerControl =
    settings.switchMode !== 'manual_only' && settings.autoPlayerControl === true;
  const autoPlayerControlRef = useRef(isAutoPlayerControl);
  useEffect(() => {
    autoPlayerControlRef.current = isAutoPlayerControl;
  }, [isAutoPlayerControl]);
  const onMatchCompleteRef = useRef(onMatchComplete);
  onMatchCompleteRef.current = onMatchComplete;
  const matchSettingsRef = useRef({
    halfDurationSeconds: settings.halfDurationSeconds,
    difficulty: settings.difficulty,
    varEnabled: settings.varEnabled,
    slowMoReplayEnabled: settings.slowMoReplayEnabled,
  });
  matchSettingsRef.current = {
    halfDurationSeconds: settings.halfDurationSeconds,
    difficulty: settings.difficulty,
    varEnabled: settings.varEnabled,
    slowMoReplayEnabled: settings.slowMoReplayEnabled,
  };

  const userClub = CLUBS[selection.userClub] ?? CLUBS.real_madrid;
  const fallbackOpponent =
    selection.userClub === 'real_madrid' ? 'fc_barcelona' : 'real_madrid';
  const aiClubId =
    selection.opponentClub &&
    selection.opponentClub !== selection.userClub &&
    CLUBS[selection.opponentClub]
      ? selection.opponentClub
      : fallbackOpponent;
  const aiClub = CLUBS[aiClubId];
  const userPrimaryHex =
    selection.homeKit === 'away' ? userClub.colors.awayPrimary : userClub.colors.homePrimary;
  const requestedAwayVariant = selection.awayKit ?? 'home';
  const aiRequestedHex =
    requestedAwayVariant === 'away' ? aiClub.colors.awayPrimary : aiClub.colors.homePrimary;
  // Auto-prevent kit clashes so both teams are always unmistakably distinct
  const effectiveAwayKitVariant: 'home' | 'away' =
    hexColorDistance(userPrimaryHex, aiRequestedHex) < 118
      ? requestedAwayVariant === 'home'
        ? 'away'
        : 'home'
      : requestedAwayVariant;
  const aiDisplayName = selection.activeCareerOpponentName ?? aiClub.name;
  const aiDisplayShort = selection.activeCareerOpponentShort ?? aiClub.shortCode;
  const stadium = STADIUMS.find((s) => s.id === selection.stadiumId) ?? STADIUMS[0];
  const activeWeather: WeatherMode =
    selection.weatherOverride && selection.weatherOverride !== 'auto'
      ? selection.weatherOverride
      : stadium.weather;
  const gameMode = selection.gameMode ?? 'classic_match';

  const [phase, setPhase] = useState<MatchPhase>('INTRO');
  const [cameraMode, setCameraMode] = useState<CameraMode>('TV_BROADCAST');
  const [matchMinute, setMatchMinute] = useState<number>(0);
  const [injuryAddedMin, setInjuryAddedMin] = useState<number>(0);
  const [introStage, setIntroStage] = useState<number>(1);
  const [lineupFocus, setLineupFocus] = useState<{
    name: string;
    shortName: string;
    number: number;
    position: string;
    clubName: string;
    clubColor: string;
    ovr: number;
    roleLabel: string;
  } | null>(null);
  const [coinTossWinner, setCoinTossWinner] = useState<'user' | 'ai' | null>(null);
  const [coinTossChoice, setCoinTossChoice] = useState<'kickoff' | 'side' | null>(null);
  const [postMatchStage, setPostMatchStage] = useState<number>(1);
  const [motmInfo, setMotmInfo] = useState<{
    id: string;
    name: string;
    shortName: string;
    number: number;
    clubName: string;
    clubColor: string;
    goals: number;
    assists: number;
    rating: string;
    team: 'user' | 'ai';
  } | null>(null);
  const [cutawayTag, setCutawayTag] = useState<{ title: string; subtitle: string } | null>(null);
  const [hasReplaySaved, setHasReplaySaved] = useState<boolean>(false);
  const [shotCharge, setShotCharge] = useState<number>(0);
  const [webglLost, setWebglLost] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [manualPaused, setManualPaused] = useState<boolean>(false);
  const [benchPlayers, setBenchPlayers] = useState<PlayerProfile[]>([]);
  const [shotStyleToast, setShotStyleToast] = useState<string | null>(null);
  const [replayCaption, setReplayCaption] = useState<string | null>(null);
  const preSettingsPhaseRef = useRef<MatchPhase>('LIVE');
  const stadiumHandleRef = useRef<StadiumHandle | null>(null);
  const lastStatsSigRef = useRef<string>('');
  const lastIntroStageRef = useRef<number>(0);
  const lastPostStageRef = useRef<number>(0);
  const lastLineupKeyRef = useRef<string>('');
  const introImpactFiredRef = useRef<number>(0);
  const musicEnabledRef = useRef<boolean>((settings.musicEnabled ?? true) && settings.soundEnabled);
  musicEnabledRef.current = (settings.musicEnabled ?? true) && settings.soundEnabled;
  const skipIntroToKickoffRef = useRef<(kickoffTeam?: 'user' | 'ai') => void>(() => {});
  const computePlayerOfTheMatchRef = useRef<() => {
    id: string;
    name: string;
    shortName: string;
    number: number;
    clubName: string;
    clubColor: string;
    goals: number;
    assists: number;
    rating: string;
    team: 'user' | 'ai';
  } | null>(() => null);
  const finishPostMatchCeremonyRef = useRef<() => void>(() => {});
  const getSimPlayerOvr = (p: SimPlayer): number => {
    if (p.profileId === 'ronaldo' || p.profileId === 'messi') {
      return Math.max(91, Math.round((p.pac + p.sho + p.dri + p.pas) / 4));
    }
    if (p.role === 'GK') {
      return Math.min(94, Math.max(76, Math.round((p.def * 1.15 + p.pas * 0.65 + p.pac * 0.6) / 2.4)));
    }
    if (p.role === 'DEF') {
      return Math.min(94, Math.max(75, Math.round((p.def * 1.3 + p.pas + p.pac + p.dri * 0.7) / 4)));
    }
    if (p.role === 'MID') {
      return Math.min(94, Math.max(75, Math.round((p.pas * 1.2 + p.dri * 1.15 + p.pac + p.sho * 0.8 + p.def * 0.7) / 4.85)));
    }
    return Math.min(94, Math.max(75, Math.round((p.sho * 1.25 + p.dri * 1.15 + p.pac * 1.1 + p.pas * 0.8) / 4.3)));
  };
  const [stats, setStats] = useState<MatchStats>({
    userScore: 0,
    aiScore: 0,
    userShots: 0,
    aiShots: 0,
    userOnTarget: 0,
    aiOnTarget: 0,
    userPasses: 0,
    aiPasses: 0,
    userTackles: 0,
    aiTackles: 0,
    userFouls: 0,
    aiFouls: 0,
    userCorners: 0,
    aiCorners: 0,
    userYellowCards: 0,
    aiYellowCards: 0,
    userRedCards: 0,
    aiRedCards: 0,
    userPossessionTicks: 1,
    aiPossessionTicks: 1,
    varChecks: 0,
    offsides: 0,
  });
  const [bannerText, setBannerText] = useState<{
    title: string;
    subtitle: string;
    tone: 'blue' | 'gold' | 'red';
  } | null>(null);
  const [varUi, setVarUi] = useState<{
    verdict: 'CHECKING' | 'OFFSIDE' | 'GOAL_CONFIRMED';
    scorerName: string;
  } | null>(null);
  const [goalScorerOverlay, setGoalScorerOverlay] = useState<{
    scorerName: string;
    number: number;
    celebration: string;
    clubName: string;
    minute: number;
  } | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(false);

  const simRef = useRef({
    phase: 'INTRO' as MatchPhase,
    cameraMode: 'TV_BROADCAST' as CameraMode,
    half: 1 as 1 | 2,
    elapsedHalfSec: 0,
    phaseTimer: 3.6,
    players: [] as SimPlayer[],
    activeUserId: '',
    lastSwitchPressTime: 0,
    switchCycleIndex: 0,
    referee: { x: 0, z: -12, vx: 0, vz: 0, yaw: 0 },
    refSignal: 'none' as RefereeSignal,
    refSignalTimer: 0,
    ball: {
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      ownerId: null as string | null,
      lastTouchTeam: 'user' as 'user' | 'ai',
      lastTouchPlayerId: '' as string,
      pendingOffsideReceiverId: null as string | null,
      pendingOffsideLineX: 0,
      pendingAttackerX: 0,
      pickupCooldown: 0,
      knuckleDip: 0,
      curveSpin: 0,
      activeShotStyle: 'normal' as ShotStyle,
      isShot: false,
    },
    keys: new Set<string>(),
    joystick: { active: false, dx: 0, dz: 0 },
    touchSprint: false,
    shootCharging: false,
    shootChargeVal: 0,
    replayBuffer: [] as ReplayFrame[],
    replayPlaybackIdx: 0,
    replayTimer: 0,
    replayGoalTeam: 'user' as 'user' | 'ai',
    replayScorerId: '' as string,
    replaySnapshot: [] as ReplayFrame[],
    replayGoalOverlaySnapshot: null as {
      scorerName: string;
      number: number;
      celebration: string;
      clubName: string;
      minute: number;
    } | null,
    replayReturnPhase: 'KICKOFF' as MatchPhase,
    lastGoalShotStyle: 'normal' as ShotStyle,
    goalScorerId: '' as string,
    goalTargetX: 48,
    goalTargetZ: 30,
    goalHuggerIds: [] as string[],
    goalCelebrationType: 'slide' as CelebrationType,
    goalCelebrationTime: 0,
    goalCelebrationPlan: null as CelebrationPlan | null,
    crowdExcitement: 0,
    varCtx: null as VarContext | null,
    netRipple: { left: 0, right: 0 },
    stats: {
      userScore: 0,
      aiScore: 0,
      userShots: 0,
      aiShots: 0,
      userOnTarget: 0,
      aiOnTarget: 0,
      userPasses: 0,
      aiPasses: 0,
      userTackles: 0,
      aiTackles: 0,
      userFouls: 0,
      aiFouls: 0,
      userCorners: 0,
      aiCorners: 0,
      userYellowCards: 0,
      aiYellowCards: 0,
      userRedCards: 0,
      aiRedCards: 0,
      userPossessionTicks: 1,
      aiPossessionTicks: 1,
      varChecks: 0,
      offsides: 0,
    } as MatchStats,
    aiDecisionCooldown: 0.25,
    userMateDecisionCooldown: 0.28,
    smartSwitchCooldown: 0,
    userPassKeepControlTimer: 0,
    coinTossWinner: 'user' as 'user' | 'ai',
    coinTossDecided: false,
    postMatchTime: 0,
    motmPlayerId: '' as string,
    gkHoldTimer: 0,
    shotCamTimer: 0,
    chantCooldown: 12,
    stoppageEvents: 0,
    addedInjuryMin: 0,
    inInjuryTime: false,
    injuryTimer: 0,
    cutawayMode: 'NONE' as CutawayType,
    cutawayTimer: 0,
    cutawayActorId: '',
    confrontationRivalId: '',
    pendingSubBoard: null as { inNum: number; outNum: number } | null,
    pendingMedicalAlert: null as { x: number; z: number } | null,
    lastPasserProfileId: '' as string,
    lastPasserTeam: 'user' as 'user' | 'ai',
    goalsByProfileId: {} as Record<string, number>,
    assistsByProfileId: {} as Record<string, number>,
    fullTimeReported: false,
    frameCounter: 0,
    simTime: 0,
    footstepAccum: 0,
    skillCycleIdx: 0,
    setPiece: null as SetPieceState | null,
    subQueue: [] as { pitchId: string; benchProfileId: string }[],
    usedSubIds: [] as string[],
  });

  const joystickCenterRef = useRef<{ x: number; y: number; maxR: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsTouchDevice(hasTouch);
      void requestLandscapeOrientation(false);
    }
    const startAudio = () => {
      soundFx.startAmbience();
    };
    window.addEventListener('pointerdown', startAudio, { once: true });
    window.addEventListener('keydown', startAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', startAudio);
      window.removeEventListener('keydown', startAudio);
      soundFx.stopAmbience();
    };
  }, []);

  useEffect(() => {
    simRef.current.cameraMode = cameraMode;
  }, [cameraMode]);

  const computeBenchList = useCallback(() => {
    const sim = simRef.current;
    const onPitchIds = new Set(
      sim.players.filter((p) => p.team === 'user').map((p) => p.profileId)
    );
    const usedIds = new Set(sim.usedSubIds);
    return PLAYERS.filter(
      (pl) =>
        pl.clubId === selection.userClub &&
        pl.role !== 'GK' &&
        !onPitchIds.has(pl.id) &&
        !usedIds.has(pl.id)
    );
  }, [selection.userClub]);

  const handleMakeSubstitution = useCallback(
    (benchProfileId: string) => {
      const sim = simRef.current;
      const benchProfile = PLAYERS.find((p) => p.id === benchProfileId);
      if (!benchProfile) return;
      const userOutfield = sim.players.filter(
        (p) => p.team === 'user' && p.role !== 'GK' && !p.sentOff
      );
      if (userOutfield.length === 0) return;

      // Replace lowest stamina non-Ronaldo teammate (or matching role if available)
      const candidates = [...userOutfield].sort((a, b) => {
        if (a.profileId === 'ronaldo') return 1;
        if (b.profileId === 'ronaldo') return -1;
        const aRoleMatch = a.role === benchProfile.role ? -30 : 0;
        const bRoleMatch = b.role === benchProfile.role ? -30 : 0;
        return a.stamina + aRoleMatch - (b.stamina + bRoleMatch);
      });
      const outgoing = candidates[0];
      if (!outgoing) return;

      sim.subQueue.push({ pitchId: outgoing.id, benchProfileId });
      sim.pendingSubBoard = { inNum: benchProfile.number, outNum: outgoing.number };
      sim.stoppageEvents += 1;
      sim.cutawayMode = 'SUB_BOARD';
      sim.cutawayTimer = 2.6;
      setCutawayTag({
        title: `4TH OFFICIAL SUB BOARD • IN #${benchProfile.number} / OUT #${outgoing.number}`,
        subtitle: `${benchProfile.shortName} replaces ${outgoing.shortName}`,
      });
      setBenchPlayers((prev) => prev.filter((p) => p.id !== benchProfileId));
      setBannerText({
        title: 'SUBSTITUTION',
        subtitle: `IN #${benchProfile.number} ${benchProfile.shortName} · OUT #${outgoing.number} ${outgoing.shortName}`,
        tone: 'blue',
      });
      window.setTimeout(() => setBannerText(null), 2200);
    },
    []
  );

  const showTouchControls =
    settings.touchControlsMode !== 'off' &&
    (settings.touchControlsMode === 'always_on' || isTouchDevice);

  const handleOpenSettings = useCallback(() => {
    soundFx.playClick();
    const sim = simRef.current;
    if (sim.phase !== 'PAUSED' && sim.phase !== 'FULLTIME') {
      preSettingsPhaseRef.current = sim.phase;
      sim.phase = 'PAUSED';
      setPhase('PAUSED');
    }
    setSettingsOpen(true);
  }, []);

  const handlePauseMatch = useCallback(() => {
    soundFx.playClick();
    simRef.current.phase = 'PAUSED';
    setPhase('PAUSED');
    setManualPaused(true);
  }, []);

  const handleResumeMatch = useCallback(() => {
    soundFx.playConfirm();
    const sim = simRef.current;
    const restorePhase =
      preSettingsPhaseRef.current === 'PAUSED' || preSettingsPhaseRef.current === 'FULLTIME'
        ? 'LIVE'
        : preSettingsPhaseRef.current;
    sim.phase = restorePhase;
    setPhase(restorePhase);
    setManualPaused(false);
    setSettingsOpen(false);
  }, []);

  const handleCloseSettings = useCallback(() => {
    soundFx.playClick();
    const sim = simRef.current;
    if (sim.phase === 'PAUSED') {
      const restorePhase =
        preSettingsPhaseRef.current === 'PAUSED' || preSettingsPhaseRef.current === 'FULLTIME'
          ? 'LIVE'
          : preSettingsPhaseRef.current;
      sim.phase = restorePhase;
      setPhase(restorePhase);
    }
    setManualPaused(false);
    setSettingsOpen(false);
  }, []);

  const settingsToggleRef = useRef<() => void>(() => {});
  useEffect(() => {
    settingsToggleRef.current = () => {
      if (settingsOpen) {
        handleCloseSettings();
      } else {
        handleOpenSettings();
      }
    };
  }, [handleCloseSettings, handleOpenSettings, settingsOpen]);

  const resetPositions = useCallback(
    (kickoffTeam: 'user' | 'ai') => {
      const sim = simRef.current;
      const userPlayers = buildTeamEntities(
        selection.userClub,
        'user',
        selection.formation,
        userLineupIdsRef.current
      );
      const aiPlayers = buildTeamEntities(aiClubId, 'ai', CLUBS[aiClubId].defaultFormation);
      sim.players = [...userPlayers, ...aiPlayers];
      sim.setPiece = null;

      const starterList = sim.players.filter((p) => p.team === kickoffTeam && p.role !== 'GK');
      const kicker = starterList[starterList.length - 1];
      if (kicker) {
        kicker.x = kickoffTeam === 'user' ? -1.8 : 1.8;
        kicker.z = 0;
      }

      sim.referee = { x: -4, z: -14, vx: 0, vz: 0, yaw: 0 };
      sim.ball.x = 0;
      sim.ball.y = 0;
      sim.ball.z = 0;
      sim.ball.vx = 0;
      sim.ball.vy = 0;
      sim.ball.vz = 0;
      sim.ball.ownerId = null;
      sim.ball.pendingOffsideReceiverId = null;
      sim.ball.pickupCooldown = 0.2;
      sim.ball.isShot = false;
      sim.userPassKeepControlTimer = 0;
      sim.gkHoldTimer = 0;

      const starter =
        (gameMode === 'ronaldo_superstar' || gameMode === 'free_kick_challenge'
          ? sim.players.find((p) => p.team === 'user' && p.profileId === 'ronaldo')
          : undefined) ??
        sim.players.find((p) => p.team === 'user' && p.profileId === selection.captainId) ??
        sim.players.find((p) => p.team === 'user' && p.profileId === 'ronaldo') ??
        userPlayers[userPlayers.length - 1];
      sim.activeUserId = starter.id;
      sim.switchCycleIndex = 0;

      if (gameMode === 'ronaldo_superstar' && kickoffTeam === 'user') {
        const r7 = sim.players.find((p) => p.team === 'user' && p.profileId === 'ronaldo');
        if (r7) {
          r7.x = -1.2;
          r7.z = 0;
          sim.activeUserId = r7.id;
        }
      }
      setBenchPlayers(computeBenchList());
    },
    [aiClubId, computeBenchList, gameMode, selection.captainId, selection.formation, selection.userClub]
  );

  const setupAttackingFreeKick = useCallback(() => {
    const sim = simRef.current;
    const spotX = PITCH_HALF_X - (19 + Math.random() * 8.5);
    const spotZ = (Math.random() - 0.5) * 18;
    const taker =
      sim.players.find((p) => p.team === 'user' && p.profileId === 'ronaldo') ??
      sim.players.find((p) => p.team === 'user' && p.role === 'FWD') ??
      sim.players[0];
    if (!taker) return;
    sim.activeUserId = taker.id;
    const goalX = PITCH_HALF_X;
    const aimYaw = Math.atan2(goalX - spotX, -spotZ);
    taker.x = spotX - Math.sin(aimYaw) * 1.15;
    taker.z = spotZ - Math.cos(aimYaw) * 1.15;
    taker.vx = 0;
    taker.vz = 0;
    taker.yaw = aimYaw;
    taker.targetYaw = aimYaw;

    sim.ball.ownerId = null;
    sim.ball.x = spotX;
    sim.ball.z = spotZ;
    sim.ball.y = 0;
    sim.ball.vx = 0;
    sim.ball.vy = 0;
    sim.ball.vz = 0;
    sim.ball.curveSpin = 0;
    sim.ball.knuckleDip = 0;

    const defenders = sim.players.filter((p) => p.team === 'ai' && p.role !== 'GK' && !p.sentOff);
    defenders.forEach((d, idx) => {
      if (idx < 3) {
        const wallDist = Math.min(9.15, distXZ(spotX, spotZ, goalX, 0) * 0.45);
        d.x = spotX + Math.sin(aimYaw) * wallDist + (idx - 1) * 0.35;
        d.z = spotZ + Math.cos(aimYaw) * wallDist + (idx - 1) * 0.85;
      } else {
        d.x = PITCH_HALF_X - 11;
        d.z = (idx - 4) * 5;
      }
      d.vx = 0;
      d.vz = 0;
      d.yaw = wrapPi(aimYaw + Math.PI);
    });

    const oppGk = sim.players.find((p) => p.team === 'ai' && p.role === 'GK');
    if (oppGk) {
      oppGk.x = PITCH_HALF_X - 1.25;
      oppGk.z = clamp(-spotZ * 0.14, -1.6, 1.6);
      oppGk.vx = 0;
      oppGk.vz = 0;
    }

    sim.setPiece = {
      type: 'FREE_KICK',
      team: 'user',
      takerId: taker.id,
      spotX,
      spotZ,
      aiTimer: 1.5,
    };
    sim.phase = 'SET_PIECE';
    setPhase('SET_PIECE');
    setBannerText({
      title: 'RONALDO FREE KICK CHALLENGE',
      subtitle: 'Hold Shoot 70%+ for Knuckleball · Tap for Curler',
      tone: 'gold',
    });
  }, []);

  const initNewMatch = useCallback(() => {
    const sim = simRef.current;
    sim.half = 1;
    sim.elapsedHalfSec = 0;
    sim.replayBuffer = [];
    sim.replaySnapshot = [];
    sim.replayGoalOverlaySnapshot = null;
    sim.varCtx = null;
    sim.crowdExcitement = 0.25;
    sim.usedSubIds = [];
    sim.subQueue = [];
    sim.pendingSubBoard = null;
    sim.refSignal = 'none';
    sim.refSignalTimer = 0;
    sim.stoppageEvents = 0;
    sim.addedInjuryMin = 0;
    sim.inInjuryTime = false;
    sim.injuryTimer = 0;
    sim.cutawayMode = 'NONE';
    sim.cutawayTimer = 0;
    sim.goalsByProfileId = {};
    sim.assistsByProfileId = {};
    sim.fullTimeReported = false;
    sim.stats = {
      userScore: 0,
      aiScore: 0,
      userShots: 0,
      aiShots: 0,
      userOnTarget: 0,
      aiOnTarget: 0,
      userPasses: 0,
      aiPasses: 0,
      userTackles: 0,
      aiTackles: 0,
      userFouls: 0,
      aiFouls: 0,
      userCorners: 0,
      aiCorners: 0,
      userYellowCards: 0,
      aiYellowCards: 0,
      userRedCards: 0,
      aiRedCards: 0,
      userPossessionTicks: 1,
      aiPossessionTicks: 1,
      varChecks: 0,
      offsides: 0,
    };
    resetPositions('user');
    setStats({ ...sim.stats });
    setMatchMinute(0);
    setInjuryAddedMin(0);
    setHasReplaySaved(false);
    setCutawayTag(null);
    setManualPaused(false);
    setSettingsOpen(false);
    setVarUi(null);
    setGoalScorerOverlay(null);
    setShotStyleToast(null);
    setBannerText(null);

    if (gameMode === 'free_kick_challenge') {
      setupAttackingFreeKick();
    } else {
      const winner: 'user' | 'ai' = Math.random() < 0.65 ? 'user' : 'ai';
      sim.coinTossWinner = winner;
      sim.coinTossDecided = false;
      sim.postMatchTime = 0;
      sim.motmPlayerId = '';
      setCoinTossWinner(winner);
      setCoinTossChoice(null);
      setLineupFocus(null);
      setMotmInfo(null);
      setPostMatchStage(1);
      sim.phase = 'INTRO';
      sim.phaseTimer = 11.2;
      lastIntroStageRef.current = 1;
      lastLineupKeyRef.current = '';
      introImpactFiredRef.current = 0;
      setIntroStage(1);
      setPhase('INTRO');
      soundFx.startAmbience();
      if (musicEnabledRef.current) {
        musicEngine.playTrack('entrance');
      } else {
        musicEngine.stop();
      }
    }
  }, [gameMode, resetPositions, setupAttackingFreeKick]);

  const skipIntroToKickoff = useCallback(
    (kickoffTeam?: 'user' | 'ai') => {
      const sim = simRef.current;
      const startTeam = kickoffTeam ?? (sim.coinTossWinner === 'ai' ? 'ai' : 'user');
      resetPositions(startTeam);
      lastLineupKeyRef.current = '';
      setLineupFocus(null);
      setCoinTossChoice(null);
      sim.phase = 'KICKOFF';
      sim.phaseTimer = 0.85;
      setPhase('KICKOFF');
      musicEngine.stop();
      soundFx.playWhistle(true);
    },
    [resetPositions]
  );

  const jumpToNextIntroStage = useCallback(() => {
    const sim = simRef.current;
    if (sim.phase !== 'INTRO') return;
    const elapsed = 11.2 - Math.max(0, sim.phaseTimer);
    if (elapsed < 3.2) sim.phaseTimer = 11.2 - 3.25;
    else if (elapsed < 6.0) sim.phaseTimer = 11.2 - 6.05;
    else if (elapsed < 8.8) sim.phaseTimer = 11.2 - 8.85;
    else skipIntroToKickoff();
  }, [skipIntroToKickoff]);

  const handleCoinTossChoice = useCallback(
    (choice: 'kickoff' | 'side') => {
      soundFx.playConfirm();
      setCoinTossChoice(choice);
      simRef.current.coinTossDecided = true;
      const kickoffTeam: 'user' | 'ai' = choice === 'kickoff' ? 'user' : 'ai';
      window.setTimeout(() => {
        if (simRef.current.phase === 'INTRO') {
          skipIntroToKickoff(kickoffTeam);
        }
      }, 650);
    },
    [skipIntroToKickoff]
  );

  const computePlayerOfTheMatch = useCallback(() => {
    const sim = simRef.current;
    let bestPlayer = sim.players[0];
    let bestScore = -1;
    let bestGoals = 0;
    let bestAssists = 0;
    for (const p of sim.players) {
      if (p.sentOff) continue;
      const g = sim.goalsByProfileId[p.profileId] ?? 0;
      const a = sim.assistsByProfileId[p.profileId] ?? 0;
      const teamBonus =
        (p.team === 'user' && sim.stats.userScore > sim.stats.aiScore) ||
        (p.team === 'ai' && sim.stats.aiScore > sim.stats.userScore)
          ? 2.2
          : 0.4;
      const starBonus = p.profileId === 'ronaldo' || p.profileId === 'messi' ? 0.65 : 0;
      const roleBonus = p.role === 'GK' ? 0.35 : p.role === 'FWD' ? 0.25 : 0.15;
      const score = g * 5.0 + a * 3.0 + teamBonus + starBonus + roleBonus + (getSimPlayerOvr(p) - 80) * 0.08;
      if (score > bestScore) {
        bestScore = score;
        bestPlayer = p;
        bestGoals = g;
        bestAssists = a;
      }
    }
    if (!bestPlayer) return null;
    const rawRating = Math.min(9.9, Math.max(7.2, 7.1 + bestGoals * 0.9 + bestAssists * 0.55 + (bestScore > 5 ? 0.6 : 0.2)));
    const club = bestPlayer.team === 'user' ? userClub : aiClub;
    return {
      id: bestPlayer.id,
      name: bestPlayer.name,
      shortName: bestPlayer.shortName,
      number: bestPlayer.number,
      clubName: bestPlayer.team === 'user' ? userClub.name : aiDisplayName,
      clubColor: club.colors.homePrimary,
      goals: bestGoals,
      assists: bestAssists,
      rating: rawRating.toFixed(1),
      team: bestPlayer.team,
    };
  }, [aiClub, aiDisplayName, userClub]);

  const finishPostMatchCeremony = useCallback(() => {
    const sim = simRef.current;
    stadiumHandleRef.current?.clearGoalCelebration();
    sim.phase = 'FULLTIME';
    setPhase('FULLTIME');
    setStats({ ...sim.stats });
  }, []);

  const handleWatchCeremonyAgain = useCallback(() => {
    const sim = simRef.current;
    sim.postMatchTime = 0;
    sim.phase = 'POSTMATCH_CEREMONY';
    setPostMatchStage(1);
    setPhase('POSTMATCH_CEREMONY');
    soundFx.setCrowdExcitement(0.8);
    soundFx.playCelebrationSurge();
  }, []);

  skipIntroToKickoffRef.current = skipIntroToKickoff;
  computePlayerOfTheMatchRef.current = computePlayerOfTheMatch;
  finishPostMatchCeremonyRef.current = finishPostMatchCeremony;

  const handleWatchInstantReplay = useCallback(() => {
    const sim = simRef.current;
    if (sim.replaySnapshot.length < 15) return;
    sim.replayReturnPhase = sim.phase === 'FULLTIME' ? 'FULLTIME' : sim.phase === 'PAUSED' ? 'LIVE' : sim.phase;
    sim.replayBuffer = sim.replaySnapshot;
    sim.replayPlaybackIdx = Math.max(0, sim.replaySnapshot.length - 96);
    sim.replayTimer = 5.4;
    sim.goalCelebrationTime = 0;
    sim.goalCelebrationPlan = null;
    if (sim.replayGoalOverlaySnapshot) {
      setGoalScorerOverlay(sim.replayGoalOverlaySnapshot);
    }
    setSettingsOpen(false);
    setManualPaused(false);
    sim.phase = 'GOAL_REPLAY';
    setPhase('GOAL_REPLAY');
    setReplayCaption(soundFx.playReplayAnnouncer());
  }, []);

  useEffect(() => {
    initNewMatch();
  }, [initNewMatch]);

  // PLAYER SWITCHING — cycles cleanly to the next suitable nearby teammate
  const handleManualPlayerSwitch = useCallback(() => {
    const sim = simRef.current;
    const outfield = sim.players.filter((p) => p.team === 'user' && p.role !== 'GK' && !p.sentOff);
    if (outfield.length === 0) return;

    const now = performance.now();
    const candidates = [...outfield].sort((a, b) => {
      const aHasBall = sim.ball.ownerId === a.id ? -1000 : 0;
      const bHasBall = sim.ball.ownerId === b.id ? -1000 : 0;
      if (aHasBall !== bHasBall) return aHasBall - bHasBall;
      const aSuit = distXZ(a.x, a.z, sim.ball.x, sim.ball.z) + (a.x < sim.ball.x ? -1.4 : 0);
      const bSuit = distXZ(b.x, b.z, sim.ball.x, sim.ball.z) + (b.x < sim.ball.x ? -1.4 : 0);
      return aSuit - bSuit;
    });

    const others = candidates.filter((p) => p.id !== sim.activeUserId);
    if (others.length === 0) return;

    if (now - sim.lastSwitchPressTime < 1800) {
      sim.switchCycleIndex = (sim.switchCycleIndex + 1) % others.length;
    } else {
      sim.switchCycleIndex = 0;
    }
    sim.lastSwitchPressTime = now;

    const chosen = others[sim.switchCycleIndex] ?? others[0];
    sim.activeUserId = chosen.id;
    sim.userPassKeepControlTimer = 0;
    sim.smartSwitchCooldown = 0.65;
    sim.shootCharging = false;
    sim.shootChargeVal = 0;
    setShotCharge(0);
    soundFx.playClick();
  }, []);

  const executePass = useCallback(
    (
      actor: SimPlayer,
      inputDx: number,
      inputDz: number,
      explicitTarget?: { x: number; z: number; receiver?: SimPlayer; isThrough?: boolean }
    ) => {
      const sim = simRef.current;
      if (sim.ball.ownerId !== actor.id) return;

      const teammates = sim.players.filter((p) => p.team === actor.team && p.id !== actor.id && !p.sentOff);
      const aimX = Math.hypot(inputDx, inputDz) > 0.2 ? inputDx : Math.sin(actor.yaw);
      const aimZ = Math.hypot(inputDx, inputDz) > 0.2 ? inputDz : Math.cos(actor.yaw);
      const aimYaw = Math.atan2(aimX, aimZ);

      let bestTarget: SimPlayer | null = explicitTarget?.receiver ?? null;
      if (!explicitTarget) {
        let bestScore = -Infinity;
        for (const mate of teammates) {
          const d = distXZ(actor.x, actor.z, mate.x, mate.z);
          if (d < 3.5) continue;
          const ang = Math.atan2(mate.x - actor.x, mate.z - actor.z);
          let diff = Math.abs(ang - aimYaw);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          const score = (Math.PI - diff) * 14 - d * 0.22 + (mate.role === 'GK' ? -12 : 3);
          if (score > bestScore) {
            bestScore = score;
            bestTarget = mate;
          }
        }
      }

      const oppDefs = sim.players
        .filter((p) => p.team !== actor.team && !p.sentOff)
        .sort((a, b) => (actor.team === 'user' ? b.x - a.x : a.x - b.x));
      const secondLastDef = oppDefs[1];

      sim.ball.pendingOffsideReceiverId = null;
      if (bestTarget && secondLastDef && bestTarget.role !== 'GK') {
        if (actor.team === 'user') {
          if (bestTarget.x > 1.5 && bestTarget.x > sim.ball.x + 1.2 && bestTarget.x > secondLastDef.x + 1.0) {
            sim.ball.pendingOffsideReceiverId = bestTarget.id;
            sim.ball.pendingOffsideLineX = secondLastDef.x;
            sim.ball.pendingAttackerX = bestTarget.x;
          }
        } else {
          if (bestTarget.x < -1.5 && bestTarget.x < sim.ball.x - 1.2 && bestTarget.x < secondLastDef.x - 1.0) {
            sim.ball.pendingOffsideReceiverId = bestTarget.id;
            sim.ball.pendingOffsideLineX = secondLastDef.x;
            sim.ball.pendingAttackerX = bestTarget.x;
          }
        }
      }

      const tx = explicitTarget
        ? explicitTarget.x
        : bestTarget
        ? bestTarget.x + bestTarget.vx * 0.28
        : actor.x + aimX * 18;
      const tz = explicitTarget
        ? explicitTarget.z
        : bestTarget
        ? bestTarget.z + bestTarget.vz * 0.28
        : actor.z + aimZ * 18;
      const passDist = distXZ(actor.x, actor.z, tx, tz);
      const underPressure = sim.players.some(
        (o) => o.team !== actor.team && !o.sentOff && distXZ(actor.x, actor.z, o.x, o.z) < 3.6
      );
      const speed = clamp(
        12.2 + passDist * 0.42 + (explicitTarget?.isThrough ? 1.8 : 0) + (underPressure ? 1.4 : 0),
        12.8,
        28.0
      );
      const dirX = (tx - actor.x) / Math.max(0.1, passDist);
      const dirZ = (tz - actor.z) / Math.max(0.1, passDist);

      actor.yaw = Math.atan2(dirX, dirZ);
      actor.targetYaw = actor.yaw;
      actor.kickTimer = 0.32;
      actor.lastKickWasPass = true;
      actor.interaction = 'glance_pass';
      actor.interactionTimer = 0.38;

      sim.ball.ownerId = null;
      sim.ball.pickupCooldown = 0.18;
      sim.ball.vx = dirX * speed;
      sim.ball.vz = dirZ * speed;
      sim.ball.vy = passDist > 26 ? 4.8 : 0.8;
      sim.ball.curveSpin = 0;
      sim.ball.knuckleDip = 0;
      sim.ball.activeShotStyle = 'normal';
      sim.ball.isShot = false;
      sim.ball.lastTouchTeam = actor.team;
      sim.ball.lastTouchPlayerId = actor.id;
      sim.lastPasserProfileId = actor.profileId;
      sim.lastPasserTeam = actor.team;

      if (actor.team === 'user') {
        sim.stats.userPasses += 1;
        if (actor.id === sim.activeUserId) {
          // Hold active control smoothly while pass travels (when AUTO PLAYER CONTROL is ON, receiving teammate claims control on touch)
          sim.userPassKeepControlTimer = 1.25;
        }
      } else {
        sim.stats.aiPasses += 1;
      }

      soundFx.playKick(0.45);
    },
    []
  );

  const triggerSignatureToast = useCallback((label: string) => {
    setShotStyleToast(label);
    window.setTimeout(() => {
      setShotStyleToast((cur) => (cur === label ? null : cur));
    }, 1500);
  }, []);

  const executeShoot = useCallback(
    (actor: SimPlayer, power: number, aimDz: number, isSetPiece = false) => {
      const sim = simRef.current;
      const dToLooseBall = distXZ(actor.x, actor.z, sim.ball.x, sim.ball.z);
      const isAerialVolley =
        !sim.ball.ownerId && sim.ball.y >= 0.28 && sim.ball.y <= 1.95 && dToLooseBall < 2.65;
      if (sim.ball.ownerId !== actor.id && !isAerialVolley) return false;

      const isRonaldo = actor.profileId === 'ronaldo';
      const targetGoalX = actor.team === 'user' ? PITCH_HALF_X + 1.2 : -PITCH_HALF_X - 1.2;
      const aimOffset = clamp(aimDz, -1, 1) * (GOAL_HALF_W - 0.32);
      const jitter = (Math.random() - 0.5) * (1 - actor.sho / 122) * (isRonaldo ? 1.8 : 3.0);
      const targetZ = clamp(aimOffset + jitter, -GOAL_HALF_W - 0.9, GOAL_HALF_W + 0.9);

      const dx = targetGoalX - actor.x;
      const dz = targetZ - actor.z;
      const d = Math.hypot(dx, dz);
      const inBox = Math.abs(dx) < 17.5 && Math.abs(actor.z) < 18.5;
      const recentSkill = performance.now() - actor.lastSkillTime < 1200;

      // Determine Signature Shot Style
      let style: ShotStyle = 'normal';
      let shotVy = (isRonaldo ? 3.2 : 2.6) + power * 4.4;
      let speed = (isRonaldo ? 28.0 : 24.5) + power * (isRonaldo ? 19.0 : 17.0) + (actor.sho - 75) * 0.16;
      let knuckleDip = 0;
      let curveSpin = 0;

      if (isSetPiece && sim.setPiece?.type === 'FREE_KICK') {
        if (power >= 0.68) {
          style = 'knuckle';
          knuckleDip = 11.4 * power;
          shotVy = 6.2 + power * 2.2;
          speed += 3.5;
          if (actor.team === 'user') triggerSignatureToast('KNUCKLEBALL FREE KICK!');
        } else {
          style = 'curve';
          curveSpin = aimDz >= 0 ? -10.2 : 10.2;
          shotVy = 5.4 + power * 2.4;
          if (actor.team === 'user') triggerSignatureToast('CURVED FREE KICK!');
        }
      } else if ((isAerialVolley && sim.ball.y >= 0.72) || (recentSkill && inBox)) {
        style = Math.abs(actor.z) < 8 ? 'bicycle' : 'scissor';
        shotVy = 4.6 + power * 2.2;
        speed += 4.2;
        if (actor.team === 'user') {
          triggerSignatureToast(style === 'bicycle' ? 'BICYCLE KICK!' : 'ACROBATIC SCISSOR FINISH!');
        }
      } else if (isAerialVolley) {
        style = 'volley';
        shotVy = 3.1 + power * 2.8;
        speed += 3.4;
        if (actor.team === 'user') triggerSignatureToast('FIRST-TIME VOLLEY!');
      } else if (inBox && power < 0.44 && !isSetPiece) {
        style = 'chip';
        speed = clamp(16.5 + d * 0.48, 16, 23.5);
        shotVy = 8.9 + (d / 16) * 1.4;
        if (actor.team === 'user') triggerSignatureToast('CHIP SHOT!');
      } else if (d > 20.5 && power >= 0.62) {
        style = isRonaldo ? 'knuckle' : 'power';
        knuckleDip = isRonaldo ? 10.2 * power : 5.5 * power;
        speed += 3.8;
        if (actor.team === 'user') {
          triggerSignatureToast(isRonaldo ? 'POWER KNUCKLEBALL!' : 'LONG-RANGE ROCKET!');
        }
      }

      actor.yaw = Math.atan2(dx, dz);
      actor.targetYaw = actor.yaw;
      actor.kickTimer = style === 'bicycle' || style === 'scissor' ? 0.56 : 0.38;
      actor.shotStyle = style;
      actor.lastKickWasPass = false;

      sim.ball.ownerId = null;
      sim.ball.pickupCooldown = 0.24;
      sim.ball.pendingOffsideReceiverId = null;
      sim.ball.vx = (dx / d) * speed;
      sim.ball.vz = (dz / d) * speed;
      sim.ball.vy = shotVy;
      sim.ball.knuckleDip = knuckleDip;
      sim.ball.curveSpin = curveSpin;
      sim.ball.activeShotStyle = style;
      sim.ball.isShot = true;
      sim.ball.lastTouchTeam = actor.team;
      sim.ball.lastTouchPlayerId = actor.id;

      if (actor.team === 'user') {
        sim.stats.userShots += 1;
        if (Math.abs(targetZ) <= GOAL_HALF_W) sim.stats.userOnTarget += 1;
      } else {
        sim.stats.aiShots += 1;
        if (Math.abs(targetZ) <= GOAL_HALF_W) sim.stats.aiOnTarget += 1;
      }

      const oppGk = sim.players.find((p) => p.team !== actor.team && p.role === 'GK');
      if (oppGk && d < 32 && Math.abs(targetZ) <= GOAL_HALF_W + 1.2) {
        oppGk.diveDir = targetZ > oppGk.z ? 1 : -1;
        oppGk.diveTimer = 0.56;
      }

      sim.shotCamTimer = 0.72;
      soundFx.playKick(0.72 + power * 0.28);
      return true;
    },
    [triggerSignatureToast]
  );

  const executeHeader = useCallback(
    (actor: SimPlayer, isShot: boolean, aimDz: number) => {
      const sim = simRef.current;
      if (actor.headerTimer > 0 || actor.stunTimer > 0) return false;
      const dBall = distXZ(actor.x, actor.z, sim.ball.x, sim.ball.z);
      if (sim.ball.ownerId || sim.ball.y < 0.78 || sim.ball.y > 2.85 || dBall > 2.75) {
        return false;
      }

      const isRonaldo = actor.profileId === 'ronaldo';
      actor.headerTimer = 0.48;
      sim.ball.ownerId = null;
      sim.ball.pickupCooldown = 0.24;
      sim.ball.pendingOffsideReceiverId = null;
      sim.ball.knuckleDip = 0;
      sim.ball.curveSpin = 0;
      sim.ball.activeShotStyle = 'normal';
      sim.ball.isShot = isShot;
      sim.ball.lastTouchTeam = actor.team;
      sim.ball.lastTouchPlayerId = actor.id;

      if (isShot) {
        const targetGoalX = actor.team === 'user' ? PITCH_HALF_X + 1.0 : -PITCH_HALF_X - 1.0;
        const targetZ = clamp(aimDz * (GOAL_HALF_W - 0.4), -GOAL_HALF_W + 0.3, GOAL_HALF_W - 0.3);
        const dx = targetGoalX - actor.x;
        const dz = targetZ - actor.z;
        const d = Math.max(0.1, Math.hypot(dx, dz));
        const spd = isRonaldo ? 27.5 : 22.5;
        actor.yaw = Math.atan2(dx, dz);
        actor.targetYaw = actor.yaw;
        sim.ball.vx = (dx / d) * spd;
        sim.ball.vz = (dz / d) * spd;
        sim.ball.vy = -1.2;
        if (actor.team === 'user') {
          sim.stats.userShots += 1;
          sim.stats.userOnTarget += 1;
          if (isRonaldo) triggerSignatureToast('TOWERING HEADER!');
        } else {
          sim.stats.aiShots += 1;
          sim.stats.aiOnTarget += 1;
        }
        const oppGk = sim.players.find((p) => p.team !== actor.team && p.role === 'GK');
        if (oppGk && d < 28) {
          oppGk.diveDir = targetZ > oppGk.z ? 1 : -1;
          oppGk.diveTimer = 0.5;
        }
      } else {
        const dirX = actor.team === 'user' ? 1 : -1;
        const dirZ = clamp(aimDz, -0.7, 0.7);
        const n = Math.hypot(dirX, dirZ);
        sim.ball.vx = (dirX / n) * 19.5;
        sim.ball.vz = (dirZ / n) * 19.5;
        sim.ball.vy = 1.6;
        if (actor.team === 'user') sim.stats.userPasses += 1;
        else sim.stats.aiPasses += 1;
      }

      soundFx.playHeaderThud();
      return true;
    },
    [triggerSignatureToast]
  );

  const executeTackle = useCallback(
    (actor: SimPlayer) => {
      const sim = simRef.current;
      if (actor.tackleTimer > 0 || actor.stunTimer > 0 || actor.sentOff) return;
      const distToBall = distXZ(actor.x, actor.z, sim.ball.x, sim.ball.z);
      const isSprinting =
        actor.id === sim.activeUserId && (sim.keys.has('ShiftLeft') || sim.touchSprint);
      const standing = distToBall < 1.85 && !isSprinting;
      actor.standingTackle = standing;
      actor.tackleTimer = standing ? 0.24 : 0.36;
      const lungeSpeed = standing ? 8.2 : activeWeather === 'rain_night' ? 14.8 : 12.4;
      actor.vx = Math.sin(actor.yaw) * lungeSpeed;
      actor.vz = Math.cos(actor.yaw) * lungeSpeed;
      if (actor.team === 'user') sim.stats.userTackles += 1;
      else sim.stats.aiTackles += 1;
      if (standing) {
        soundFx.playKick(0.3);
      } else {
        soundFx.playTackleScrape();
      }
    },
    [activeWeather]
  );

  const executeSkillMove = useCallback(
    (actor: SimPlayer) => {
      const sim = simRef.current;
      if (actor.skillTimer > 0 || actor.stamina < 8 || actor.sentOff) return;

      const fwdX = Math.sin(actor.yaw);
      const fwdZ = Math.cos(actor.yaw);
      const rightX = Math.cos(actor.yaw);
      const rightZ = -Math.sin(actor.yaw);

      let inX =
        (sim.keys.has('KeyD') || sim.keys.has('ArrowRight') ? 1 : 0) -
        (sim.keys.has('KeyA') || sim.keys.has('ArrowLeft') ? 1 : 0);
      let inZ =
        (sim.keys.has('KeyS') || sim.keys.has('ArrowDown') ? 1 : 0) -
        (sim.keys.has('KeyW') || sim.keys.has('ArrowUp') ? 1 : 0);
      if (sim.joystick.active) {
        inX = sim.joystick.dx;
        inZ = sim.joystick.dz;
      }

      const fwdDot = inX * fwdX + inZ * fwdZ;
      const latDot = inX * rightX + inZ * rightZ;
      const isSprinting =
        actor.id === sim.activeUserId && (sim.keys.has('ShiftLeft') || sim.touchSprint);

      const closeOpp = sim.players.find(
        (o) => o.team !== actor.team && !o.sentOff && distXZ(actor.x, actor.z, o.x, o.z) < 3.4
      );

      let chosenStyle: SkillStyle;
      if (closeOpp && actor.profileId === 'ronaldo' && Math.abs(latDot) > 0.35) {
        chosenStyle = 'ronaldo_chop';
      } else if (closeOpp && actor.profileId === 'messi' && isSprinting) {
        chosenStyle = 'elastico';
      } else if (Math.abs(latDot) > 0.45) {
        chosenStyle = isSprinting ? 'ronaldo_chop' : 'ball_roll';
      } else if (fwdDot < -0.35) {
        chosenStyle = closeOpp ? 'heel_flick' : 'drag_back';
      } else if (closeOpp) {
        const pressureSkills: SkillStyle[] = [
          'double_stepover',
          'elastico',
          'ronaldo_chop',
          'heel_flick',
          'nutmeg',
        ];
        sim.skillCycleIdx = (sim.skillCycleIdx + 1) % pressureSkills.length;
        chosenStyle = pressureSkills[sim.skillCycleIdx];
      } else {
        const flowSkills: SkillStyle[] = ['stepover', 'double_stepover', 'ball_roll', 'body_feint'];
        sim.skillCycleIdx = (sim.skillCycleIdx + 1) % flowSkills.length;
        chosenStyle = flowSkills[sim.skillCycleIdx];
      }

      actor.skillStyle = chosenStyle;
      const dur =
        chosenStyle === 'double_stepover'
          ? 0.52
          : chosenStyle === 'ronaldo_chop' || chosenStyle === 'elastico'
          ? 0.42
          : 0.46;
      actor.skillDuration = dur;
      actor.skillTimer = dur;
      actor.lastSkillTime = performance.now();
      actor.stamina = Math.max(0, actor.stamina - 8);
      if (actor.team === 'user') {
        const labelMap: Record<SkillStyle, string> = {
          stepover: 'STEPOVER!',
          double_stepover: 'DOUBLE STEPOVER!',
          ronaldo_chop: 'RONALDO CHOP!',
          ball_roll: 'BALL ROLL!',
          drag_back: 'DRAG BACK!',
          body_feint: 'BODY FEINT!',
          elastico: 'ELASTICO!',
          heel_flick: 'HEEL FLICK!',
          nutmeg: 'NUTMEG FLICK!',
        };
        triggerSignatureToast(labelMap[chosenStyle]);
      }
      soundFx.playClick();
    },
    [triggerSignatureToast]
  );

  // Keyboard Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const sim = simRef.current;
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (code === 'Escape') {
        settingsToggleRef.current();
        return;
      }
      if (code === 'KeyC') {
        setCameraMode((prev) =>
          prev === 'TV_BROADCAST'
            ? 'SIDELINE_LOW'
            : prev === 'SIDELINE_LOW'
            ? 'TACTICAL_OVERHEAD'
            : prev === 'TACTICAL_OVERHEAD'
            ? 'CLOSE_UP'
            : prev === 'CLOSE_UP'
            ? 'GOAL_AREA'
            : prev === 'GOAL_AREA'
            ? 'BEHIND_PLAYER'
            : 'TV_BROADCAST'
        );
        soundFx.playClick();
        return;
      }

      if (code === 'KeyQ' && (sim.phase === 'LIVE' || sim.phase === 'KICKOFF')) {
        handleManualPlayerSwitch();
        return;
      }

      if (sim.phase === 'SET_PIECE' && sim.setPiece?.team === 'user') {
        sim.keys.add(code);
        const taker = sim.players.find((p) => p.id === sim.setPiece?.takerId);
        if (!taker) return;
        const aimDz =
          (sim.keys.has('KeyS') || sim.keys.has('ArrowDown') ? 1 : 0) -
          (sim.keys.has('KeyW') || sim.keys.has('ArrowUp') ? 1 : 0);
        if (code === 'Space' || code === 'KeyJ') {
          sim.ball.ownerId = taker.id;
          executePass(taker, 1, aimDz);
          sim.setPiece = null;
          sim.phase = 'LIVE';
          setPhase('LIVE');
          setBannerText(null);
        } else if ((code === 'KeyK' || code === 'Enter') && !e.repeat) {
          sim.shootCharging = true;
          sim.shootChargeVal = 0.35;
        }
        return;
      }

      if (sim.phase !== 'LIVE') return;
      sim.keys.add(code);

      const activePlayer = sim.players.find((p) => p.id === sim.activeUserId);
      if (!activePlayer) return;
      const hasBall = sim.ball.ownerId === activePlayer.id;

      if (code === 'KeyE') {
        executeSkillMove(activePlayer);
      } else if (code === 'Space' || code === 'KeyJ') {
        const dz =
          (sim.keys.has('KeyS') || sim.keys.has('ArrowDown') ? 1 : 0) -
          (sim.keys.has('KeyW') || sim.keys.has('ArrowUp') ? 1 : 0);
        if (hasBall) {
          const dx =
            (sim.keys.has('KeyD') || sim.keys.has('ArrowRight') ? 1 : 0) -
            (sim.keys.has('KeyA') || sim.keys.has('ArrowLeft') ? 1 : 0);
          executePass(activePlayer, dx, dz);
        } else {
          executeHeader(activePlayer, false, dz);
        }
      } else if ((code === 'KeyK' || code === 'Enter') && !e.repeat) {
        const dz =
          (sim.keys.has('KeyS') || sim.keys.has('ArrowDown') ? 1 : 0) -
          (sim.keys.has('KeyW') || sim.keys.has('ArrowUp') ? 1 : 0);
        if (hasBall) {
          sim.shootCharging = true;
          sim.shootChargeVal = 0.28;
        } else if (
          !executeShoot(activePlayer, 0.85, dz) &&
          !executeHeader(activePlayer, true, dz)
        ) {
          executeTackle(activePlayer);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const sim = simRef.current;
      sim.keys.delete(e.code);
      if ((e.code === 'KeyK' || e.code === 'Enter') && sim.shootCharging) {
        if (sim.phase === 'SET_PIECE' && sim.setPiece?.team === 'user') {
          const taker = sim.players.find((p) => p.id === sim.setPiece?.takerId);
          if (taker) {
            const dz =
              (sim.keys.has('KeyS') || sim.keys.has('ArrowDown') ? 1 : 0) -
              (sim.keys.has('KeyW') || sim.keys.has('ArrowUp') ? 1 : 0);
            sim.ball.ownerId = taker.id;
            executeShoot(taker, clamp(sim.shootChargeVal, 0.35, 1.0), dz, true);
            sim.setPiece = null;
            sim.phase = 'LIVE';
            setPhase('LIVE');
            setBannerText(null);
          }
        } else {
          const activePlayer = sim.players.find((p) => p.id === sim.activeUserId);
          if (activePlayer) {
            const dz =
              (sim.keys.has('KeyS') || sim.keys.has('ArrowDown') ? 1 : 0) -
              (sim.keys.has('KeyW') || sim.keys.has('ArrowUp') ? 1 : 0);
            executeShoot(activePlayer, sim.shootChargeVal, dz);
          }
        }
        sim.shootCharging = false;
        sim.shootChargeVal = 0;
        setShotCharge(0);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [executeHeader, executePass, executeShoot, executeSkillMove, executeTackle, handleManualPlayerSwitch]);

  // Main Three.js 3D Scene Mount & 60fps Loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34.2,
      Math.max(container.clientWidth, 320) / Math.max(container.clientHeight, 240),
      0.25,
      360
    );
    camera.position.set(-4.5, 4.2, 11.5);
    _camCurrentLook.set(-1.5, 1.15, 0);
    camera.lookAt(_camCurrentLook);

    const {
      renderer,
      isSoftwareGl,
      renderFrame,
      resize,
      reportFrameDt,
      disposeEnvironment,
    } = createStadiumRenderer(
      container,
      scene,
      camera,
      activeWeather,
      settings.graphicsQuality
    );
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const stadiumHandle: StadiumHandle = buildStadium3D(
      scene,
      stadium,
      maxAnisotropy,
      isSoftwareGl,
      settings.graphicsQuality,
      activeWeather,
      userClub,
      aiClub
    );
    stadiumHandleRef.current = stadiumHandle;
    const presentationStages: PresentationStagesHandle = createPresentationStages(
      scene,
      userClub,
      aiClub,
      maxAnisotropy
    );
    const ballRig: BallRig = createMatchBall(maxAnisotropy);
    scene.add(ballRig.group);

    // Active Player 3D Indicator (glowing overhead triangle + foot ring + floating nameplate)
    const activeIndicator: ActiveIndicatorHandle = createActivePlayerIndicator();
    scene.add(activeIndicator.group);
    const shirtCloth = new ShirtClothSim(scene);
    playerTracker.setContext({ screen: 'MATCH', phase: 'INTRO', clubId: selection.userClub, superstar: selection.featuredSuperstar });
    playerTracker.trackEvent('match_start', `${userClub.shortCode} vs ${aiDisplayShort}`);

    // 3D Turf & Grass Spray Particle Pool for kicks, tackles & SIUUU stomps
    const TURF_POOL = 48;
    const turfGeo = new THREE.BoxGeometry(0.06, 0.04, 0.09);
    const turfMat = new THREE.MeshStandardMaterial({
      color: 0x267339,
      roughness: 0.85,
    });
    const turfInst = new THREE.InstancedMesh(turfGeo, turfMat, TURF_POOL);
    turfInst.frustumCulled = false;
    scene.add(turfInst);
    const turfParticles = Array.from({ length: TURF_POOL }, () => ({
      x: 0,
      y: -5,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      rot: 0,
    }));
    let turfCursor = 0;
    const turfDummy = new THREE.Object3D();
    const spawnTurfBurst = (px: number, pz: number, dirX: number, dirZ: number, count: number, power = 1) => {
      for (let i = 0; i < count; i++) {
        const pt = turfParticles[turfCursor];
        turfCursor = (turfCursor + 1) % TURF_POOL;
        pt.x = px + (Math.random() - 0.5) * 0.35;
        pt.y = 0.08;
        pt.z = pz + (Math.random() - 0.5) * 0.35;
        pt.vx = dirX * (2.5 + Math.random() * 4.5) * power + (Math.random() - 0.5) * 3.2;
        pt.vy = (2.2 + Math.random() * 3.2) * power;
        pt.vz = dirZ * (2.5 + Math.random() * 4.5) * power + (Math.random() - 0.5) * 3.2;
        pt.life = 0.45 + Math.random() * 0.25;
        pt.rot = Math.random() * Math.PI;
      }
    };

    let disposed = false;
    const playerRigMap = new Map<string, PlayerRig>();
    let refRig: PlayerRig | null = null;
    let cachedAssets: Awaited<ReturnType<typeof loadPlayerAssets>> | null = null;

    const mountPlayerRigs = (assets: Awaited<ReturnType<typeof loadPlayerAssets>>) => {
      if (disposed) return;
      cachedAssets = assets;
      for (const p of simRef.current.players) {
        if (playerRigMap.has(p.id)) continue;
        const clubId = p.team === 'user' ? selection.userClub : aiClubId;
        const kitVariant = p.team === 'user' ? selection.homeKit : effectiveAwayKitVariant;
        const rig = createFootballerRig(
          {
            playerId: p.profileId,
            shortName: p.shortName,
            number: p.number,
            clubId,
            kitVariant,
            isGk: p.role === 'GK',
            isCaptain: p.team === 'user' && p.profileId === selection.captainId,
          },
          assets,
          maxAnisotropy
        );
        const safeX = Number.isFinite(p.x) ? p.x : 0;
        const safeZ = Number.isFinite(p.z) ? p.z : 0;
        const safeYaw = Number.isFinite(p.yaw) ? p.yaw : 0;
        rig.root.position.set(safeX, 0, safeZ);
        rig.root.rotation.y = safeYaw;
        rig.root.visible = !p.sentOff;
        rig.modelGroup.visible = true;
        scene.add(rig.root);
        playerRigMap.set(p.id, rig);
      }

      if (!refRig) {
        refRig = createRefereeRig(assets, maxAnisotropy);
        refRig.root.position.set(
          Number.isFinite(simRef.current.referee.x) ? simRef.current.referee.x : 0,
          0,
          Number.isFinite(simRef.current.referee.z) ? simRef.current.referee.z : 0
        );
        refRig.modelGroup.visible = true;
        scene.add(refRig.root);
      }

      // Skip blocking full-scene compile on mobile GPUs to prevent match-start freeze
      const isMobileUa = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      if (!isSoftwareGl && !isMobileUa) {
        renderer.compile(scene, camera);
      }
    };

    loadPlayerAssets()
      .then(mountPlayerRigs)
      .catch(() => {
        if (disposed) return;
        // Automatic single retry if flaky mobile network or cache warming interrupted initial load
        window.setTimeout(() => {
          if (disposed) return;
          loadPlayerAssets()
            .then(mountPlayerRigs)
            .catch((err) => {
              console.error('Failed to load 3D player GLB assets:', err);
            });
        }, 600);
      });

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    let resizeTimeoutId: number | null = null;
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth || window.innerWidth, 1);
      const h = Math.max(container.clientHeight || window.innerHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      resize(w, h);
    };
    const handleOrientationResize = () => {
      handleResize();
      if (resizeTimeoutId !== null) window.clearTimeout(resizeTimeoutId);
      resizeTimeoutId = window.setTimeout(handleResize, 120);
    };
    handleResize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => handleResize()) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientationResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    window.screen?.orientation?.addEventListener?.('change', handleOrientationResize);

    const triggerGoal = (scoringTeam: 'user' | 'ai') => {
      const sim = simRef.current;
      const scorer =
        sim.players.find((p) => p.id === sim.ball.lastTouchPlayerId) ??
        sim.players.find((p) => p.team === scoringTeam && p.role === 'FWD') ??
        sim.players[0];

      const minute = clamp(
        Math.round((sim.elapsedHalfSec / matchSettingsRef.current.halfDurationSeconds) * 45) + (sim.half === 2 ? 45 : 0),
        1,
        90
      );

      const shouldCheckVar = matchSettingsRef.current.varEnabled && Math.random() < 0.22;
      if (shouldCheckVar) {
        sim.stats.varChecks += 1;
        sim.phase = 'VAR_REVIEW';
        setPhase('VAR_REVIEW');
        const defenders = sim.players
          .filter((p) => p.team !== scoringTeam)
          .sort((a, b) => (scoringTeam === 'user' ? b.x - a.x : a.x - b.x));
        const defLineX = defenders[1]?.x ?? scorer.x;
        sim.varCtx = {
          verdict: 'GOAL_CONFIRMED',
          attackerX: scorer.x,
          defenderLineX: defLineX,
          scorerName: scorer.shortName,
          scorerTeam: scoringTeam,
          timer: 2.2,
          decided: false,
        };
        setVarUi({ verdict: 'CHECKING', scorerName: scorer.shortName });
        soundFx.playVarAlert();
        return;
      }

      confirmGoal(scoringTeam, scorer, minute);
    };

    const confirmGoal = (scoringTeam: 'user' | 'ai', scorer: SimPlayer, minute: number) => {
      const sim = simRef.current;
      if (scoringTeam === 'user') {
        sim.stats.userScore += 1;
        sim.netRipple.right = 1;
      } else {
        sim.stats.aiScore += 1;
        sim.netRipple.left = 1;
      }
      setStats({ ...sim.stats });
      playerTracker.trackEvent('goal_scored', `${scorer.shortName} (${scoringTeam === 'user' ? userClub.shortCode : aiDisplayShort}) ${minute}'`);

      sim.goalsByProfileId[scorer.profileId] = (sim.goalsByProfileId[scorer.profileId] ?? 0) + 1;
      if (
        sim.lastPasserProfileId &&
        sim.lastPasserProfileId !== scorer.profileId &&
        sim.lastPasserTeam === scoringTeam
      ) {
        sim.assistsByProfileId[sim.lastPasserProfileId] =
          (sim.assistsByProfileId[sim.lastPasserProfileId] ?? 0) + 1;
      }
      sim.stoppageEvents += 1;

      const captainProfileId =
        scoringTeam === 'user'
          ? selection.captainId
          : sim.players.find((p) => p.team === 'ai' && (p.profileId === 'messi' || p.profileId === 'ronaldo'))?.profileId ??
            sim.players.find((p) => p.team === 'ai' && p.role !== 'GK')?.profileId ??
            '';

      const plan = buildCelebrationPlan({
        scoringTeam,
        scorerId: scorer.id,
        scorerProfileId: scorer.profileId,
        scorerX: scorer.x,
        scorerZ: scorer.z,
        scorerGoalsToday: sim.goalsByProfileId[scorer.profileId] ?? 1,
        scorerYellowCards: scorer.yellowCount,
        minute,
        userScore: sim.stats.userScore,
        aiScore: sim.stats.aiScore,
        shotStyle: sim.ball.activeShotStyle,
        captainProfileId,
        teammates: sim.players.filter((p) => p.team === scoringTeam),
        opponents: sim.players.filter((p) => p.team !== scoringTeam),
      });

      sim.goalCelebrationPlan = plan;
      sim.goalScorerId = scorer.id;
      sim.lastGoalShotStyle = sim.ball.activeShotStyle;
      sim.goalTargetX = plan.runTargetX;
      sim.goalTargetZ = plan.runTargetZ;
      sim.goalHuggerIds = plan.participants
        .filter((part) => part.role === 'captain' || part.role === 'hugger')
        .map((part) => part.playerId);
      sim.goalCelebrationType = plan.type;
      sim.goalCelebrationTime = 0;
      sim.crowdExcitement = 1.0;

      stadiumHandle.triggerGoalCelebration(
        scoringTeam,
        plan.runTargetX,
        plan.runTargetZ,
        plan.duration,
        plan.isImportantGoal
      );

      const scoringClub = scoringTeam === 'user' ? userClub : aiClub;
      const overlayObj = {
        scorerName: scorer.name,
        number: scorer.number,
        celebration: plan.isShirtOff ? 'SHIRT OFF · BOOKED' : scorer.signatureCelebration,
        clubName: scoringTeam === 'user' ? scoringClub.name : aiDisplayName,
        minute,
      };
      setGoalScorerOverlay(overlayObj);
      sim.replaySnapshot = sim.replayBuffer.map((f) => ({
        ballX: f.ballX,
        ballY: f.ballY,
        ballZ: f.ballZ,
        players: f.players.map((pl) => ({ ...pl })),
      }));
      sim.replayGoalOverlaySnapshot = overlayObj;
      sim.replayReturnPhase = 'KICKOFF';
      setHasReplaySaved(sim.replaySnapshot.length > 15);

      setBannerText({
        title: GOAL_BANNER_PRIMARY,
        subtitle: `${GOAL_BANNER_SECONDARY} · #${scorer.number} ${scorer.shortName} (${minute}')`,
        tone: scoringTeam === 'user' ? 'blue' : 'gold',
      });
      soundFx.playNetSwish();
      soundFx.playGoalHorn();
      soundFx.playSupporterChant();
      soundFx.playCelebrationSurge();
      if (scorer.profileId === 'ronaldo') {
        soundFx.playSiuuuRoar();
      }

      sim.phase = 'GOAL_CELEBRATION';
      sim.phaseTimer = plan.duration;
      sim.replayGoalTeam = scoringTeam;
      sim.replayScorerId = scorer.id;
      setPhase('GOAL_CELEBRATION');
    };

    const assignBallPossession = (p: SimPlayer, fromSteal: boolean) => {
      const sim = simRef.current;
      const b = sim.ball;
      b.ownerId = p.id;
      b.isShot = false;
      b.pendingOffsideReceiverId = null;
      b.lastTouchTeam = p.team;
      b.lastTouchPlayerId = p.id;
      b.y = 0;
      b.knuckleDip = 0;
      b.curveSpin = 0;

      let nearestOpp = Infinity;
      for (const o of sim.players) {
        if (o.team !== p.team && !o.sentOff) {
          const d = distXZ(p.x, p.z, o.x, o.z);
          if (d < nearestOpp) nearestOpp = d;
        }
      }

      if (p.role === 'GK') {
        sim.gkHoldTimer = 0.65;
        p.controlSettleTimer = 0.45;
        p.decisionWaitTimer = 0.35;
      } else {
        const heavyPressure = nearestOpp < 3.6;
        const skillFactor = clamp((p.dri - 70) / 30, 0, 1);
        p.controlSettleTimer = heavyPressure
          ? 0.14 + Math.random() * 0.12
          : (0.28 + Math.random() * 0.22) * (1 - skillFactor * 0.18);
        if (heavyPressure) {
          p.decisionWaitTimer = 0.16 + Math.random() * 0.26;
        } else if (nearestOpp < 8.5) {
          p.decisionWaitTimer = 0.55 + Math.random() * 0.65;
        } else {
          p.decisionWaitTimer = 0.95 + Math.random() * 1.15;
        }
        // Occasional crisp 1-2 touch build-up when receiving cleanly in midfield
        if (!fromSteal && !heavyPressure && nearestOpp < 9.5 && Math.random() < 0.18) {
          p.decisionWaitTimer = Math.min(p.decisionWaitTimer, 0.24);
        }
      }

      if (p.team === 'user' && p.role !== 'GK' && autoPlayerControlRef.current) {
        sim.activeUserId = p.id;
        sim.userPassKeepControlTimer = 0;
        sim.smartSwitchCooldown = 0.3;
      }
    };

    const stepSimulation = (dt: number) => {
      const sim = simRef.current;

      sim.netRipple.left = Math.max(0, sim.netRipple.left - dt * 1.4);
      sim.netRipple.right = Math.max(0, sim.netRipple.right - dt * 1.4);
      sim.crowdExcitement = Math.max(0, sim.crowdExcitement - dt * 0.22);
      sim.shotCamTimer = Math.max(0, sim.shotCamTimer - dt);
      sim.smartSwitchCooldown = Math.max(0, sim.smartSwitchCooldown - dt);
      sim.userPassKeepControlTimer = Math.max(0, sim.userPassKeepControlTimer - dt);
      if (sim.cutawayTimer > 0) {
        sim.cutawayTimer = Math.max(0, sim.cutawayTimer - dt);
        if (sim.cutawayTimer <= 0) {
          sim.cutawayMode = 'NONE';
          setCutawayTag(null);
        }
      }
      sim.chantCooldown -= dt;
      if (sim.chantCooldown <= 0 && sim.phase === 'LIVE') {
        sim.chantCooldown = 14 + Math.random() * 10;
        soundFx.playSupporterChant();
      }
      if (sim.refSignalTimer > 0) {
        sim.refSignalTimer = Math.max(0, sim.refSignalTimer - dt);
        if (sim.refSignalTimer <= 0) sim.refSignal = 'none';
      }
      if (sim.frameCounter % 10 === 0) {
        soundFx.setCrowdExcitement(sim.crowdExcitement);
      }

      if (sim.phase === 'PAUSED' || sim.phase === 'FULLTIME') return;

      if (sim.phase === 'POSTMATCH_CEREMONY') {
        sim.postMatchTime += dt;
        sim.simTime += dt;
        const pStage = sim.postMatchTime < 3.4 ? 1 : sim.postMatchTime < 6.2 ? 2 : 3;
        if (lastPostStageRef.current !== pStage) {
          lastPostStageRef.current = pStage;
          setPostMatchStage(pStage);
        }
        sim.frameCounter += 1;
        if (sim.postMatchTime >= 8.9) {
          finishPostMatchCeremonyRef.current();
        }
        return;
      }

      if (sim.phase === 'INTRO') {
        sim.phaseTimer -= dt;
        sim.simTime += dt;
        const elapsedIntro = 11.2 - Math.max(0, sim.phaseTimer);
        const stage = elapsedIntro < 3.2 ? 1 : elapsedIntro < 6.0 ? 2 : elapsedIntro < 8.8 ? 3 : 4;

        // Fire synchronized beat impact on Superstar Reveal (Stage 2) & Logo Slam (Stage 3)
        if (stage > introImpactFiredRef.current) {
          introImpactFiredRef.current = stage;
          if ((stage === 2 || stage === 3) && musicEnabledRef.current) {
            musicEngine.playIntroImpact();
          }
        }

        if (lastIntroStageRef.current !== stage) {
          lastIntroStageRef.current = stage;
          setIntroStage(stage);
        }

        if (stage === 2) {
          // Dramatic Ronaldo & Messi showcase lower-third
          const showSecond = elapsedIntro >= 4.6;
          const ronaldoP = sim.players.find((x) => x.profileId === 'ronaldo');
          const messiP = sim.players.find((x) => x.profileId === 'messi');
          const primary = showSecond
            ? messiP ?? ronaldoP ?? sim.players[0]
            : ronaldoP ?? messiP ?? sim.players[0];
          const key = primary ? `${primary.id}_${showSecond ? '2' : '1'}` : '';
          if (primary && lastLineupKeyRef.current !== key) {
            lastLineupKeyRef.current = key;
            const club = primary.team === 'user' ? userClub : aiClub;
            setLineupFocus({
              name: primary.name,
              shortName: primary.shortName,
              number: primary.number,
              position: primary.role,
              clubName: primary.team === 'user' ? userClub.name : aiDisplayName,
              clubColor: club.colors.homePrimary,
              ovr: getSimPlayerOvr(primary),
              roleLabel:
                primary.profileId === 'ronaldo'
                  ? 'SUPERSTAR • CR7'
                  : primary.profileId === 'messi'
                  ? 'SUPERSTAR • LM10'
                  : 'CAPTAIN SPOTLIGHT',
            });
          }
        } else if (lastLineupKeyRef.current !== '') {
          lastLineupKeyRef.current = '';
          setLineupFocus(null);
        }

        sim.frameCounter += 1;

        if (stage === 4 && sim.phaseTimer < 0.65 && sim.refSignal !== 'whistle') {
          sim.refSignal = 'whistle';
          sim.refSignalTimer = 0.65;
          soundFx.playWhistle(true);
        } else if (stage === 4 && sim.phaseTimer >= 0.65) {
          sim.refSignal = 'coin_toss';
          sim.refSignalTimer = 1.0;
        }
        if (sim.phaseTimer <= 0) {
          skipIntroToKickoffRef.current(sim.coinTossWinner === 'ai' ? 'ai' : 'user');
        }
        return;
      }

      if (sim.phase === 'KICKOFF' || sim.phase === 'HALFTIME') {
        sim.phaseTimer -= dt;
        if (sim.phaseTimer <= 0) {
          if (sim.phase === 'HALFTIME') {
            sim.half = 2;
            sim.elapsedHalfSec = 0;
            sim.inInjuryTime = false;
            sim.injuryTimer = 0;
            sim.addedInjuryMin = 0;
            setInjuryAddedMin(0);
            resetPositions('ai');
          }
          sim.phase = 'LIVE';
          setPhase('LIVE');
          setBannerText(null);
          soundFx.playWhistle(false);
        }
        return;
      }

      if (sim.phase === 'VAR_REVIEW' && sim.varCtx) {
        sim.varCtx.timer -= dt;
        if (sim.varCtx.timer <= 0.75 && !sim.varCtx.decided) {
          sim.varCtx.decided = true;
          setVarUi({ verdict: sim.varCtx.verdict, scorerName: sim.varCtx.scorerName });
          soundFx.playWhistle(sim.varCtx.verdict === 'OFFSIDE');
        }
        if (sim.varCtx.timer <= 0) {
          const ctx = sim.varCtx;
          sim.varCtx = null;
          setVarUi(null);
          if (ctx.verdict === 'OFFSIDE') {
            sim.stats.offsides += 1;
            sim.stoppageEvents += 1;
            setStats({ ...sim.stats });
            const defTeam = ctx.scorerTeam === 'user' ? 'ai' : 'user';
            sim.ball.ownerId = null;
            sim.ball.vx = 0;
            sim.ball.vy = 0;
            sim.ball.vz = 0;
            sim.ball.x = clamp(ctx.defenderLineX, -PITCH_HALF_X + 12, PITCH_HALF_X - 12);
            sim.ball.z = 0;
            sim.ball.pendingOffsideReceiverId = null;
            const freeKickTaker = sim.players.find((p) => p.team === defTeam && p.role === 'DEF' && !p.sentOff);
            if (freeKickTaker) {
              freeKickTaker.x = sim.ball.x;
              freeKickTaker.z = sim.ball.z;
              sim.ball.ownerId = freeKickTaker.id;
            }
            sim.phase = 'LIVE';
            setPhase('LIVE');
            setBannerText({ title: 'GOAL DISALLOWED — OFFSIDE', subtitle: 'Free Kick Awarded', tone: 'red' });
            setTimeout(() => setBannerText(null), 1800);
          } else {
            const scorer =
              sim.players.find((p) => p.id === sim.ball.lastTouchPlayerId) ?? sim.players[0];
            const min = clamp(
              Math.round((sim.elapsedHalfSec / matchSettingsRef.current.halfDurationSeconds) * 45) + (sim.half === 2 ? 45 : 0),
              1,
              90
            );
            confirmGoal(ctx.scorerTeam, scorer, min);
          }
        }
        return;
      }

      if (sim.phase === 'GOAL_CELEBRATION') {
        sim.phaseTimer -= dt;
        sim.goalCelebrationTime += dt;

        const plan = sim.goalCelebrationPlan;
        if (plan) {
          updateCelebrationChoreography(plan, sim.players, sim.goalCelebrationTime, dt);

          // Trigger cloth whip sound & Verlet jersey activation when Ronaldo pulls his shirt off
          if (plan.isShirtOff && !plan.shirtOffTriggered && sim.goalCelebrationTime >= plan.shirtDropTime) {
            plan.shirtOffTriggered = true;
            const scorerRig = playerRigMap.get(plan.scorerId);
            if (scorerRig) {
              getRightHandWorldPos(scorerRig, _handWorldPos);
              shirtCloth.activate(
                _handWorldPos,
                scorerRig.shirtColorHex ?? '#ffffff',
                scorerRig.shirtTexture ?? null
              );
            }
            if (!plan.shirtWhipPlayed) {
              plan.shirtWhipPlayed = true;
              soundFx.playShirtWhip();
            }
          }
        }

        if (sim.phaseTimer <= 0) {
          // Authentic yellow-card booking for rare shirt-removal celebration
          if (plan?.bookingRecommended && plan.isShirtOff) {
            const scorer = sim.players.find((p) => p.id === plan.scorerId);
            if (scorer && scorer.yellowCount === 0) {
              scorer.yellowCount = 1;
              if (scorer.team === 'user') sim.stats.userYellowCards += 1;
              else sim.stats.aiYellowCards += 1;
              setStats({ ...sim.stats });
            }
          }
          shirtCloth.deactivate();
          stadiumHandle.clearGoalCelebration();
          sim.goalCelebrationPlan = null;

          if (matchSettingsRef.current.slowMoReplayEnabled && sim.replayBuffer.length > 20) {
            sim.phase = 'GOAL_REPLAY';
            sim.replayPlaybackIdx = Math.max(0, sim.replayBuffer.length - 96);
            sim.replayTimer = 5.4;
            setPhase('GOAL_REPLAY');
            setReplayCaption(soundFx.playReplayAnnouncer());
          } else {
            soundFx.stopReplayAnnouncer();
            setReplayCaption(null);
            setGoalScorerOverlay(null);
            setBannerText(null);
            if (gameMode === 'free_kick_challenge') {
              resetPositions('user');
              setupAttackingFreeKick();
            } else {
              const kickoffTeam = sim.replayGoalTeam === 'user' ? 'ai' : 'user';
              resetPositions(kickoffTeam);
              sim.phase = 'KICKOFF';
              sim.phaseTimer = 0.9;
              setPhase('KICKOFF');
            }
          }
        }
        return;
      }

      if (sim.phase === 'GOAL_REPLAY') {
        sim.replayTimer -= dt;
        sim.replayPlaybackIdx += dt * 14.5;
        sim.goalCelebrationTime += dt;
        if (sim.replayTimer <= 0 || sim.replayPlaybackIdx >= sim.replayBuffer.length - 1) {
          soundFx.stopReplayAnnouncer();
          setReplayCaption(null);
          setGoalScorerOverlay(null);
          setBannerText(null);
          if (sim.replayReturnPhase === 'FULLTIME') {
            sim.phase = 'FULLTIME';
            setPhase('FULLTIME');
          } else if (sim.replayReturnPhase === 'LIVE') {
            sim.phase = 'LIVE';
            setPhase('LIVE');
          } else if (gameMode === 'free_kick_challenge') {
            resetPositions('user');
            setupAttackingFreeKick();
          } else {
            const kickoffTeam = sim.replayGoalTeam === 'user' ? 'ai' : 'user';
            resetPositions(kickoffTeam);
            sim.phase = 'KICKOFF';
            sim.phaseTimer = 0.9;
            setPhase('KICKOFF');
          }
        }
        return;
      }

      if (sim.phase === 'SET_PIECE' && sim.setPiece) {
        const sp = sim.setPiece;
        if (sim.shootCharging) {
          sim.shootChargeVal = clamp(sim.shootChargeVal + dt * 1.1, 0.35, 1.0);
          setShotCharge(sim.shootChargeVal);
        }
        if (sp.team === 'ai') {
          sp.aiTimer -= dt;
          if (sp.aiTimer <= 0) {
            const taker = sim.players.find((p) => p.id === sp.takerId);
            if (taker) {
              sim.ball.ownerId = taker.id;
              if (sp.type === 'CORNER_KICK' || sp.type === 'THROW_IN') {
                executePass(taker, -1, sp.spotZ > 0 ? -0.6 : 0.6);
              } else {
                executeShoot(taker, sp.type === 'PENALTY' ? 0.85 : 0.74, (Math.random() - 0.5) * 1.4, true);
              }
            }
            sim.setPiece = null;
            sim.phase = 'LIVE';
            setPhase('LIVE');
            setBannerText(null);
          }
        }
        return;
      }

      // LIVE 3D SIMULATION
      sim.elapsedHalfSec += dt;
      sim.simTime += dt;
      const baseHalfMin = sim.half === 2 ? 90 : 45;
      const computedMinute = clamp(
        Math.floor((sim.elapsedHalfSec / matchSettingsRef.current.halfDurationSeconds) * 45) + (sim.half === 2 ? 45 : 0),
        0,
        baseHalfMin
      );
      if (sim.frameCounter % 24 === 0) {
        setMatchMinute((prev) => (prev === computedMinute ? prev : computedMinute));
        const st = sim.stats;
        const totalPoss = st.userPossessionTicks + st.aiPossessionTicks;
        const possPct = totalPoss > 0 ? Math.round((st.userPossessionTicks / totalPoss) * 100) : 50;
        const sig = `${st.userScore}:${st.aiScore}:${st.userShots}:${st.aiShots}:${st.userOnTarget}:${st.aiOnTarget}:${st.userPasses}:${st.aiPasses}:${st.userTackles}:${st.aiTackles}:${st.userFouls}:${st.aiFouls}:${st.userCorners}:${st.aiCorners}:${possPct}`;
        if (sig !== lastStatsSigRef.current) {
          lastStatsSigRef.current = sig;
          setStats({ ...st });
        }
      }

      if (sim.elapsedHalfSec >= matchSettingsRef.current.halfDurationSeconds) {
        if (!sim.inInjuryTime) {
          sim.inInjuryTime = true;
          const added = clamp(1 + Math.floor(sim.stoppageEvents * 0.65), 1, 4);
          sim.addedInjuryMin = added;
          sim.injuryTimer = added * Math.max(1.8, matchSettingsRef.current.halfDurationSeconds / 22);
          setInjuryAddedMin(added);
          setBannerText({
            title: `INJURY TIME +${added}'`,
            subtitle: sim.half === 1 ? 'Added Time First Half' : 'Final Minutes Stoppage Time',
            tone: 'gold',
          });
          window.setTimeout(() => setBannerText(null), 1800);
        } else {
          sim.injuryTimer -= dt;
        }
      }

      if (sim.inInjuryTime && sim.injuryTimer <= 0) {
        if (sim.half === 1) {
          sim.phase = 'HALFTIME';
          sim.phaseTimer = 2.6;
          setPhase('HALFTIME');
          setBannerText({
            title: 'HALF TIME',
            subtitle: `${userClub.shortCode} ${sim.stats.userScore} – ${sim.stats.aiScore} ${aiDisplayShort}`,
            tone: 'blue',
          });
          soundFx.playPeriodWhistle(false);
          return;
        } else {
          const motm = computePlayerOfTheMatchRef.current();
          sim.motmPlayerId = motm?.id ?? '';
          setMotmInfo(motm);
          sim.postMatchTime = 0;
          sim.phase = 'POSTMATCH_CEREMONY';
          setPostMatchStage(1);
          setPhase('POSTMATCH_CEREMONY');
          setStats({ ...sim.stats });
          soundFx.playPeriodWhistle(true);
          soundFx.setCrowdExcitement(0.88);
          soundFx.playCelebrationSurge();
          if (sim.stats.userScore > sim.stats.aiScore) {
            stadiumHandleRef.current?.triggerGoalCelebration('user', 0, 0, 6.0, true);
          } else if (sim.stats.aiScore > sim.stats.userScore) {
            stadiumHandleRef.current?.triggerGoalCelebration('ai', 0, 0, 6.0, true);
          }
          if (!sim.fullTimeReported) {
            sim.fullTimeReported = true;
            const matchRes =
              sim.stats.userScore > sim.stats.aiScore
                ? 'win'
                : sim.stats.userScore < sim.stats.aiScore
                ? 'loss'
                : 'draw';
            playerTracker.trackEvent(
              'match_complete',
              `FT ${userClub.shortCode} ${sim.stats.userScore}-${sim.stats.aiScore} ${aiDisplayShort}`,
              { result: matchRes }
            );
            onMatchCompleteRef.current?.({
              userScore: sim.stats.userScore,
              aiScore: sim.stats.aiScore,
              goalsByProfileId: { ...sim.goalsByProfileId },
              assistsByProfileId: { ...sim.assistsByProfileId },
            });
          }
          return;
        }
      }

      if (sim.shootCharging) {
        sim.shootChargeVal = clamp(sim.shootChargeVal + dt * 1.15, 0.28, 1.0);
        setShotCharge(sim.shootChargeVal);
      }

      let inX =
        (sim.keys.has('KeyD') || sim.keys.has('ArrowRight') ? 1 : 0) -
        (sim.keys.has('KeyA') || sim.keys.has('ArrowLeft') ? 1 : 0);
      let inZ =
        (sim.keys.has('KeyS') || sim.keys.has('ArrowDown') ? 1 : 0) -
        (sim.keys.has('KeyW') || sim.keys.has('ArrowUp') ? 1 : 0);
      if (sim.joystick.active) {
        inX = sim.joystick.dx;
        inZ = sim.joystick.dz;
      }
      const inMag = Math.hypot(inX, inZ);
      if (inMag > 1) {
        inX /= inMag;
        inZ /= inMag;
      }
      const isSprinting =
        sim.keys.has('ShiftLeft') || sim.keys.has('ShiftRight') || sim.touchSprint;

      const diffSpeedMult =
        matchSettingsRef.current.difficulty === 'legendary'
          ? 1.06
          : matchSettingsRef.current.difficulty === 'world_class'
          ? 0.96
          : 0.84;

      sim.ball.pickupCooldown = Math.max(0, sim.ball.pickupCooldown - dt);
      sim.aiDecisionCooldown = Math.max(0, sim.aiDecisionCooldown - dt);
      sim.userMateDecisionCooldown = Math.max(0, sim.userMateDecisionCooldown - dt);
      sim.gkHoldTimer = Math.max(0, sim.gkHoldTimer - dt);

      const possTeam: 'user' | 'ai' | null = sim.ball.ownerId?.startsWith('user_')
        ? 'user'
        : sim.ball.ownerId?.startsWith('ai_')
        ? 'ai'
        : null;

      // Auto Player Control (ON / OFF) + Possession-Based Selection
      const currentActive = sim.players.find((p) => p.id === sim.activeUserId && !p.sentOff);
      if (autoPlayerControlRef.current) {
        if (possTeam === 'user' && sim.ball.ownerId && sim.ball.ownerId !== sim.activeUserId) {
          const ownerP = sim.players.find((p) => p.id === sim.ball.ownerId);
          if (ownerP && ownerP.role !== 'GK') {
            sim.activeUserId = ownerP.id;
            sim.userPassKeepControlTimer = 0;
            sim.smartSwitchCooldown = 0.25;
          }
        } else if (possTeam !== 'user' && sim.userPassKeepControlTimer <= 0 && sim.smartSwitchCooldown <= 0) {
          const curDist = currentActive
            ? distXZ(currentActive.x, currentActive.z, sim.ball.x, sim.ball.z)
            : 999;
          // On defense, assist-switch if the active player is far from play (> 15m) so player can defend near the ball
          if (curDist > 15.0) {
            const userOutfield = sim.players.filter((p) => p.team === 'user' && p.role !== 'GK' && !p.sentOff);
            let bestDef: SimPlayer | null = null;
            let bestScore = curDist;
            for (const m of userOutfield) {
              const d = distXZ(m.x, m.z, sim.ball.x, sim.ball.z);
              const goalSideBonus = m.x < sim.ball.x ? -2.2 : 0;
              const score = d + goalSideBonus;
              if (score < bestScore - 3.5) {
                bestScore = score;
                bestDef = m;
              }
            }
            if (bestDef && bestDef.id !== sim.activeUserId) {
              sim.activeUserId = bestDef.id;
              sim.smartSwitchCooldown = 0.65;
            }
          }
        }
      }

      // Build Symmetric Squad Tactical Assignments for BOTH teams ('user' and 'ai')
      interface TeamTactics {
        presserId: string;
        coverId: string;
        interceptorId: string;
        markingMap: Map<string, SimPlayer>;
        oppSecondLastDefX: number;
      }
      const buildTeamTactics = (team: 'user' | 'ai'): TeamTactics => {
        const attackSign = team === 'user' ? 1 : -1;
        const ownGoalX = -attackSign * PITCH_HALF_X;
        const oppList = sim.players.filter((p) => p.team !== team && p.role !== 'GK' && !p.sentOff);
        const oppSorted = [...oppList].sort((a, b) =>
          attackSign === 1 ? b.x - a.x : a.x - b.x
        );
        const oppSecondLastDefX = oppSorted[1]?.x ?? attackSign * PITCH_HALF_X;

        const ownOutfield = sim.players.filter(
          (p) =>
            p.team === team &&
            p.role !== 'GK' &&
            !p.sentOff &&
            (team !== 'user' || p.id !== sim.activeUserId)
        );
        const rankedByBall = [...ownOutfield].sort((a, b) => {
          const aGoalSide = (a.x - sim.ball.x) * attackSign < 0 ? -2.4 : 0;
          const bGoalSide = (b.x - sim.ball.x) * attackSign < 0 ? -2.4 : 0;
          return (
            distXZ(a.x, a.z, sim.ball.x, sim.ball.z) +
            aGoalSide -
            (distXZ(b.x, b.z, sim.ball.x, sim.ball.z) + bGoalSide)
          );
        });

        let presserId = rankedByBall[0]?.id ?? '';
        // If human player is already tightly pressing (< 3.2m from ball) and moving, second teammate becomes immediate cover instead of double-charging blindly
        if (team === 'user' && currentActive && possTeam === 'ai') {
          const humanDist = distXZ(currentActive.x, currentActive.z, sim.ball.x, sim.ball.z);
          if (humanDist < 3.1 && inMag > 0.15) {
            presserId = rankedByBall[1]?.id ?? presserId;
          }
        }

        // Cover defender prefers DEF role protecting goal/penalty area
        const coverCandidates = rankedByBall.filter((p) => p.id !== presserId);
        coverCandidates.sort((a, b) => {
          const aDefBonus = a.role === 'DEF' ? -8 : a.role === 'MID' ? -3 : 0;
          const bDefBonus = b.role === 'DEF' ? -8 : b.role === 'MID' ? -3 : 0;
          return (
            distXZ(a.x, a.z, ownGoalX, sim.ball.z * 0.4) +
            aDefBonus -
            (distXZ(b.x, b.z, ownGoalX, sim.ball.z * 0.4) + bDefBonus)
          );
        });
        const coverId = coverCandidates[0]?.id ?? '';

        // Loose-ball / pass interceptor
        let interceptorId = '';
        if (!sim.ball.ownerId && Math.hypot(sim.ball.vx, sim.ball.vz) > 4.5) {
          const predX = sim.ball.x + sim.ball.vx * 0.42;
          const predZ = sim.ball.z + sim.ball.vz * 0.42;
          let bestIntD = Infinity;
          for (const m of ownOutfield) {
            const dInt = distXZ(m.x, m.z, predX, predZ);
            if (dInt < bestIntD && dInt < 18) {
              bestIntD = dInt;
              interceptorId = m.id;
            }
          }
        }

        // Pair remaining defenders/midfielders to dangerous unmarked opponents (Set lookup avoids Array.from churn)
        const markingMap = new Map<string, SimPlayer>();
        const markedOppIds = new Set<string>();
        const dangerousOpps = oppList
          .filter((o) => o.id !== sim.ball.ownerId)
          .sort(
            (a, b) =>
              distXZ(a.x, a.z, ownGoalX, 0) - distXZ(b.x, b.z, ownGoalX, 0)
          );
        for (const marker of ownOutfield) {
          if (marker.id === presserId || marker.id === coverId || marker.id === interceptorId) continue;
          let chosenOpp: SimPlayer | null = null;
          let bestPairScore = Infinity;
          for (const opp of dangerousOpps) {
            if (markedOppIds.has(opp.id)) continue;
            // Only mark opponents advancing into danger or midfield zone
            if ((opp.x - ownGoalX) * attackSign > 72) continue;
            const pairD = distXZ(marker.x, marker.z, opp.x, opp.z);
            if (pairD < bestPairScore) {
              bestPairScore = pairD;
              chosenOpp = opp;
            }
          }
          if (chosenOpp && bestPairScore < 28) {
            markingMap.set(marker.id, chosenOpp);
            markedOppIds.add(chosenOpp.id);
          }
        }

        return { presserId, coverId, interceptorId, markingMap, oppSecondLastDefX };
      };

      const userTactics = buildTeamTactics('user');
      const aiTactics = buildTeamTactics('ai');

      // Dynamic Crowd Excitement builds naturally in attacking final third
      if (Math.abs(sim.ball.x) > PITCH_HALF_X * 0.56) {
        sim.crowdExcitement = Math.min(1, sim.crowdExcitement + dt * 0.18);
      }

      // Update players
      for (const p of sim.players) {
        if (p.sentOff) {
          p.vx = 0;
          p.vz = 0;
          p.x = -6;
          p.z = PITCH_HALF_Z + 8;
          continue;
        }
        p.skillTimer = Math.max(0, p.skillTimer - dt);
        p.skillExitBoost = Math.max(0, p.skillExitBoost - dt);
        p.wrongFootTimer = Math.max(0, p.wrongFootTimer - dt);
        p.controlSettleTimer = Math.max(0, p.controlSettleTimer - dt);
        p.decisionWaitTimer = Math.max(0, p.decisionWaitTimer - dt);
        p.interactionTimer = Math.max(0, p.interactionTimer - dt);
        if (p.interactionTimer <= 0) p.interaction = null;
        p.tackleTimer = Math.max(0, p.tackleTimer - dt);
        p.injuredTimer = Math.max(0, p.injuredTimer - dt);
        p.stunTimer = Math.max(0, p.stunTimer - dt);
        p.kickTimer = Math.max(0, p.kickTimer - dt);
        if (p.kickTimer <= 0) p.shotStyle = 'normal';
        p.headerTimer = Math.max(0, p.headerTimer - dt);
        p.diveTimer = Math.max(0, p.diveTimer - dt);
        if (p.diveTimer <= 0) p.diveDir = 0;

        if (p.stunTimer > 0) {
          p.x = clamp(p.x + p.vx * dt, -PITCH_HALF_X + 0.65, PITCH_HALF_X - 0.65);
          p.z = clamp(p.z + p.vz * dt, -PITCH_HALF_Z + 0.65, PITCH_HALF_Z - 0.65);
          const stunDamp = Math.pow(0.88, dt * 60);
          p.vx *= stunDamp;
          p.vz *= stunDamp;
          continue;
        }

        if (p.tackleTimer > 0) {
          p.x = clamp(p.x + p.vx * dt, -PITCH_HALF_X + 0.65, PITCH_HALF_X - 0.65);
          p.z = clamp(p.z + p.vz * dt, -PITCH_HALF_Z + 0.65, PITCH_HALF_Z - 0.65);
          const tackleDamp = Math.pow(0.92, dt * 60);
          p.vx *= tackleDamp;
          p.vz *= tackleDamp;
          continue;
        }

        const isRonaldo = p.profileId === 'ronaldo';
        const isMessi = p.profileId === 'messi';
        const baseSpeed = 6.9 + (p.pac - 65) * 0.092 + (isRonaldo ? 0.35 : isMessi ? 0.2 : 0);

        if (p.id === sim.activeUserId) {
          // User controlled footballer (Ronaldo/Messi close-control dribbling + burst)
          const sprintBoost = isSprinting && p.stamina > 5 ? (isRonaldo ? 1.35 : 1.31) : 1.0;
          const skillBoost = p.skillTimer > 0 ? 1.24 : p.skillExitBoost > 0 ? 1.32 : 1.0;
          if (isSprinting && inMag > 0.2) {
            p.stamina = Math.max(0, p.stamina - 19 * dt);
            sim.footstepAccum += dt;
            if (sim.footstepAccum > 0.26) {
              sim.footstepAccum = 0;
              soundFx.playFootstepTick();
            }
          } else {
            p.stamina = Math.min(100, p.stamina + 14 * dt);
          }

          const closeOpp =
            sim.ball.ownerId === p.id
              ? sim.players.find(
                  (o) => o.team !== p.team && !o.sentOff && distXZ(p.x, p.z, o.x, o.z) < 4.2
                )
              : undefined;
          if (closeOpp && inMag > 0.15) {
            p.feintLean = Math.sin(sim.simTime * 10.8 + p.phaseOffset) * (isMessi ? 0.72 : 0.58);
          } else {
            p.feintLean *= Math.pow(0.85, dt * 60);
          }

          const spd = baseSpeed * sprintBoost * skillBoost;
          p.vx = inX * spd;
          p.vz = inZ * spd;
          if (inMag > 0.12) {
            p.targetYaw = Math.atan2(inX, inZ);
          }
          p.lookAtAngle = 0;
        } else if (p.role === 'GK') {
          // Intelligent Goalkeeper positioning: bisect shooting angle + anticipate incoming shot trajectory + clean distribution
          const goalLineX = p.team === 'user' ? -PITCH_HALF_X + 1.85 : PITCH_HALF_X - 1.85;
          const ownGoalSign = p.team === 'user' ? -1 : 1;
          const ballInDangerHalf =
            p.team === 'user' ? sim.ball.x < -12 : sim.ball.x > 12;
          const advanceOffLine = ballInDangerHalf ? 1.85 : 0.5;
          const targetX = goalLineX - ownGoalSign * advanceOffLine;

          const shotTowardOwnGoal =
            !sim.ball.ownerId &&
            Math.abs(sim.ball.vx) > 9 &&
            (p.team === 'user' ? sim.ball.vx < 0 : sim.ball.vx > 0);
          let desiredZ = sim.ball.z * 0.36;
          if (shotTowardOwnGoal) {
            const tHit = Math.abs((goalLineX - sim.ball.x) / sim.ball.vx);
            const predictedZ = sim.ball.z + sim.ball.vz * clamp(tHit, 0, 1.2);
            desiredZ = clamp(predictedZ, -GOAL_HALF_W + 0.35, GOAL_HALF_W - 0.35);
            if (Math.abs(sim.ball.x - goalLineX) < 22 && Math.abs(desiredZ - p.z) > 0.85 && p.diveTimer <= 0) {
              p.diveDir = desiredZ > p.z ? 1 : -1;
              p.diveTimer = 0.5;
            }
          }
          const targetZ = clamp(desiredZ, -GOAL_HALF_W + 0.4, GOAL_HALF_W - 0.4);
          const dx = targetX - p.x;
          const dz = targetZ - p.z;
          const d = Math.hypot(dx, dz);
          const gkSpeed = 9.2 * (p.team === 'ai' ? diffSpeedMult : 1);
          if (d > 0.2) {
            p.vx = (dx / d) * Math.min(gkSpeed, d * 5.8);
            p.vz = (dz / d) * Math.min(gkSpeed, d * 5.8);
            p.targetYaw = Math.atan2(sim.ball.x - p.x, sim.ball.z - p.z);
          } else {
            p.vx = 0;
            p.vz = 0;
            p.targetYaw = p.team === 'user' ? Math.PI / 2 : -Math.PI / 2;
          }
          p.lookAtAngle = 0;

          if (!ballInDangerHalf && sim.frameCounter % 240 === 90 && !p.interaction) {
            p.interaction = 'point_space';
            p.interactionTimer = 0.9;
          }

          if (sim.ball.ownerId === p.id && sim.gkHoldTimer <= 0) {
            const bestPass = evaluateBestPassOption(p, sim.players, sim.ball.x, sim.activeUserId);
            if (bestPass) {
              executePass(p, bestPass.tx - p.x, bestPass.tz - p.z, {
                x: bestPass.tx,
                z: bestPass.tz,
                receiver: bestPass.target,
                isThrough: bestPass.isThrough,
              });
            } else {
              executePass(p, p.team === 'user' ? 1 : -1, (Math.random() - 0.5) * 0.6);
            }
            sim.aiDecisionCooldown = 0.45;
            sim.userMateDecisionCooldown = 0.45;
          }
        } else {
          // Symmetric Pro Squad AI for BOTH user teammates AND AI opponents!
          const team = p.team;
          const attackSign: 1 | -1 = team === 'user' ? 1 : -1;
          const ownGoalX = -attackSign * PITCH_HALF_X;
          const tactics = team === 'user' ? userTactics : aiTactics;
          const skillPaceMult = team === 'ai' ? diffSpeedMult : 1.0;
          const hasBall = sim.ball.ownerId === p.id;
          const teamPossessing = possTeam === team;

          if (hasBall) {
            // 1. Realistic Ball Control -> Observation -> Dribble / Pass / Shoot Decision
            const drib = computeSmartDribbleVector(p, sim.players, attackSign);
            let nearestOppDist = Infinity;
            for (const o of sim.players) {
              if (o.team !== team && !o.sentOff) {
                const od = distXZ(p.x, p.z, o.x, o.z);
                if (od < nearestOppDist) nearestOppDist = od;
              }
            }
            const heavyPressure = nearestOppDist < 3.1;
            const targetGoalX = attackSign * PITCH_HALF_X;
            const distToGoal = distXZ(p.x, p.z, targetGoalX, 0);

            if (p.controlSettleTimer > 0) {
              // First touch: cushion & settle ball before choosing next action
              const settleSpd = baseSpeed * skillPaceMult * 0.64;
              p.vx = drib.dx * settleSpd;
              p.vz = drib.dz * settleSpd;
              p.targetYaw = Math.atan2(p.vx, p.vz);
              p.lookAtAngle = Math.sin(sim.simTime * 7.2 + p.phaseOffset) * 0.32;

              // Only emergency finish or immediate danger clearance happens before settling completes
              if (distToGoal < 10.5) {
                const tapInOpt = evaluateSmartShotOption(p, sim.players);
                if (tapInOpt) {
                  executeShoot(p, tapInOpt.power, tapInOpt.aimDz);
                }
              } else if (nearestOppDist < 1.85 && (p.x - ownGoalX) * attackSign < 22) {
                const panicPass = evaluateBestPassOption(p, sim.players, sim.ball.x, sim.activeUserId);
                if (panicPass) {
                  executePass(p, panicPass.tx - p.x, panicPass.tz - p.z, {
                    x: panicPass.tx,
                    z: panicPass.tz,
                    receiver: panicPass.target,
                    isThrough: panicPass.isThrough,
                  });
                }
              }
            } else {
              const carrySpd = baseSpeed * skillPaceMult * (drib.pressured ? 0.89 : 0.94);
              p.vx = drib.dx * carrySpd;
              p.vz = drib.dz * carrySpd;
              p.targetYaw = Math.atan2(p.vx, p.vz);
              p.lookAtAngle =
                p.decisionWaitTimer > 0.18
                  ? Math.sin(sim.simTime * 5.4 + p.phaseOffset) * 0.28
                  : 0;

              if (drib.pressured && p.skillTimer <= 0 && p.stamina > 24 && p.dri >= 84 && Math.random() < 0.025) {
                executeSkillMove(p);
              }

              const decisionCd = team === 'user' ? sim.userMateDecisionCooldown : sim.aiDecisionCooldown;
              const shotOpt = evaluateSmartShotOption(p, sim.players);
              if (shotOpt && (distToGoal < 16.5 || (p.decisionWaitTimer <= 0.28 && decisionCd <= 0))) {
                if (team === 'user') sim.userMateDecisionCooldown = 0.58;
                else sim.aiDecisionCooldown = 0.65;
                executeShoot(p, shotOpt.power, shotOpt.aimDz);
              } else if (p.decisionWaitTimer <= 0 || (heavyPressure && decisionCd <= 0)) {
                const passOpt = evaluateBestPassOption(p, sim.players, sim.ball.x, sim.activeUserId);
                const userOpenAhead =
                  team === 'user' &&
                  passOpt &&
                  passOpt.target.id === sim.activeUserId &&
                  passOpt.target.x > p.x - 3.5 &&
                  passOpt.score > 7.5;
                const shouldPassNow =
                  passOpt &&
                  ((heavyPressure && passOpt.score > 1) ||
                    (passOpt.isThrough && passOpt.score > 13.5) ||
                    userOpenAhead ||
                    passOpt.score > 15.8);
                if (shouldPassNow && passOpt) {
                  if (team === 'user') sim.userMateDecisionCooldown = 0.48;
                  else sim.aiDecisionCooldown = 0.55;
                  executePass(p, passOpt.tx - p.x, passOpt.tz - p.z, {
                    x: passOpt.tx,
                    z: passOpt.tz,
                    receiver: passOpt.target,
                    isThrough: passOpt.isThrough,
                  });
                } else {
                  // Hold possession and keep probing with the ball rather than forcing an unnatural pass
                  p.decisionWaitTimer = 0.42 + Math.random() * 0.52;
                }
              }
            }
          } else if (p.wrongFootTimer > 0) {
            const wfDamp = Math.pow(0.85, dt * 60);
            p.vx *= wfDamp;
            p.vz *= wfDamp;
          } else if (!teamPossessing && p.id === tactics.interceptorId) {
            // 2. Intercept loose pass along trajectory
            const tx = clamp(sim.ball.x + sim.ball.vx * 0.35, -PITCH_HALF_X + 2, PITCH_HALF_X - 2);
            const tz = clamp(sim.ball.z + sim.ball.vz * 0.35, -PITCH_HALF_Z + 1.5, PITCH_HALF_Z - 1.5);
            const dx = tx - p.x;
            const dz = tz - p.z;
            const d = Math.hypot(dx, dz);
            const spd = baseSpeed * skillPaceMult * 1.05;
            p.vx = d > 0.2 ? (dx / d) * spd : 0;
            p.vz = d > 0.2 ? (dz / d) * spd : 0;
            p.targetYaw = Math.atan2(sim.ball.x - p.x, sim.ball.z - p.z);
          } else if (!teamPossessing && p.id === tactics.presserId) {
            // 3. Primary Presser: close down carrier goal-side, protect box, jockey & execute intelligent tackles
            const goalSideOffset = sim.ball.ownerId ? -attackSign * 1.15 : 0;
            const targetX = clamp(sim.ball.x + goalSideOffset, -PITCH_HALF_X + 3, PITCH_HALF_X - 3);
            const targetZ = clamp(sim.ball.z * 0.96, -PITCH_HALF_Z + 1.5, PITCH_HALF_Z - 1.5);
            const dx = targetX - p.x;
            const dz = targetZ - p.z;
            const d = Math.hypot(dx, dz);
            const rawDist = distXZ(p.x, p.z, sim.ball.x, sim.ball.z);
            const carrierHasBall = !!sim.ball.ownerId && !sim.ball.ownerId.startsWith(`${team}_`);
            const jockeying = rawDist < 3.4 && carrierHasBall;
            const inOwnBoxApproach = (sim.ball.x - ownGoalX) * attackSign < 30;
            const spd = baseSpeed * skillPaceMult * (jockeying ? 0.8 : inOwnBoxApproach ? 1.06 : 1.0);
            if (d > 0.25) {
              p.vx = (dx / d) * spd;
              p.vz = (dz / d) * spd;
            } else {
              p.vx = 0;
              p.vz = 0;
            }
            p.targetYaw = Math.atan2(sim.ball.x - p.x, sim.ball.z - p.z);

            const tackleSkillBonus = (p.def - 65) * 0.0028;
            const tackleWindow = inOwnBoxApproach ? 3.05 : 2.75;
            const tackleReady = team === 'user' ? sim.userMateDecisionCooldown <= 0 : sim.aiDecisionCooldown <= 0;
            const baseTackleProb =
              team === 'user'
                ? 0.22 + tackleSkillBonus
                : (matchSettingsRef.current.difficulty === 'legendary' ? 0.16 : 0.1) + tackleSkillBonus;
            if (rawDist < tackleWindow && carrierHasBall && tackleReady && Math.random() < baseTackleProb) {
              if (team === 'user') sim.userMateDecisionCooldown = 0.62;
              else sim.aiDecisionCooldown = 0.78;
              executeTackle(p);
            }
          } else if (!teamPossessing && p.id === tactics.coverId) {
            // 4. Second Cover / Penalty-Box Defender: guard direct shooting/driving lane to own goal
            const boxGuardAnchorX = ownGoalX + attackSign * 11.5;
            const coverX = clamp(
              sim.ball.x * 0.52 + boxGuardAnchorX * 0.48,
              -PITCH_HALF_X + 6.5,
              PITCH_HALF_X - 6.5
            );
            const coverZ = clamp(sim.ball.z * 0.48, -16, 16);
            const dx = coverX - p.x;
            const dz = coverZ - p.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.65) {
              const spd = baseSpeed * skillPaceMult * 0.96;
              p.vx = (dx / d) * spd;
              p.vz = (dz / d) * spd;
            } else {
              p.vx = 0;
              p.vz = 0;
            }
            p.targetYaw = Math.atan2(sim.ball.x - p.x, sim.ball.z - p.z);
            if (distXZ(p.x, p.z, sim.ball.x, sim.ball.z) < 2.6 && !!sim.ball.ownerId && !sim.ball.ownerId.startsWith(`${team}_`)) {
              executeTackle(p);
            }
          } else if (!teamPossessing && tactics.markingMap.has(p.id)) {
            // 5. Intelligent Man-Marking: stay goal-side of dangerous opponent & cut passing lane
            const markTarget = tactics.markingMap.get(p.id)!;
            const tx = clamp(markTarget.x - attackSign * 2.1, -PITCH_HALF_X + 5, PITCH_HALF_X - 5);
            const tz = clamp(markTarget.z * 0.94, -PITCH_HALF_Z + 2.5, PITCH_HALF_Z - 2.5);
            const dx = tx - p.x;
            const dz = tz - p.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.7) {
              const spd = baseSpeed * skillPaceMult * 0.93;
              p.vx = (dx / d) * spd;
              p.vz = (dz / d) * spd;
              p.targetYaw = Math.atan2(dx, dz);
            } else {
              p.vx = 0;
              p.vz = 0;
              p.targetYaw = Math.atan2(sim.ball.x - p.x, sim.ball.z - p.z);
            }
            p.lookAtAngle = wrapPi(Math.atan2(sim.ball.x - p.x, sim.ball.z - p.z) - p.yaw);
          } else {
            // 6. Coordinated Attacking Formation / Defensive Compact Shape (NO ball chasing or clustering!)
            const carrier = sim.ball.ownerId
              ? sim.players.find((pl) => pl.id === sim.ball.ownerId)
              : null;
            const ballRatioX = sim.ball.x / (PITCH_HALF_X * 2);
            let tx = p.baseX;
            let tz = p.baseZ;

            if (teamPossessing && carrier) {
              const onsideCapX = tactics.oppSecondLastDefX - attackSign * 1.1;
              const isWideRole = Math.abs(p.baseZ) > 14;
              if (p.role === 'FWD') {
                // Strikers make vertical & diagonal forward runs into open space ahead of ball
                const rawForwardX = Math.max(
                  carrier.x * attackSign + 14,
                  p.baseX * attackSign + 18
                ) * attackSign;
                tx = attackSign === 1
                  ? clamp(rawForwardX, -PITCH_HALF_X + 14, Math.min(PITCH_HALF_X - 7, onsideCapX))
                  : clamp(rawForwardX, Math.max(-PITCH_HALF_X + 7, onsideCapX), PITCH_HALF_X - 14);
                const oppFlankSign = carrier.z >= 0 ? -1 : 1;
                tz = clamp(
                  p.baseZ * 0.55 + oppFlankSign * 11.5,
                  -PITCH_HALF_Z + 5,
                  PITCH_HALF_Z - 5
                );
              } else if (isWideRole) {
                // Wingers stretch width into open wide channels
                const rawWingX = (carrier.x * attackSign + 11) * attackSign;
                tx = attackSign === 1
                  ? clamp(rawWingX, -PITCH_HALF_X + 16, Math.min(PITCH_HALF_X - 6, onsideCapX))
                  : clamp(rawWingX, Math.max(-PITCH_HALF_X + 6, onsideCapX), PITCH_HALF_X - 16);
                const sideSign = p.baseZ >= 0 ? 1 : -1;
                tz = sideSign * clamp(Math.abs(p.baseZ) + 7.5, 22, PITCH_HALF_Z - 3.5);
              } else if (p.role === 'MID') {
                // Midfielders create triangular passing support pockets around ball carrier
                const triangleOffsetZ = carrier.z >= 0 ? -12.5 : 12.5;
                tx = clamp(
                  carrier.x + attackSign * (p.baseZ >= 0 ? 6.5 : -7.5),
                  -PITCH_HALF_X + 14,
                  PITCH_HALF_X - 14
                );
                tz = clamp(
                  carrier.z + triangleOffsetZ + p.baseZ * 0.35,
                  -PITCH_HALF_Z + 5,
                  PITCH_HALF_Z - 5
                );
              } else {
                // Defenders hold defensive coverage & offer safe back-pass outlet
                tx = clamp(
                  carrier.x - attackSign * 24,
                  attackSign === 1 ? -PITCH_HALF_X + 10 : -12,
                  attackSign === 1 ? 12 : PITCH_HALF_X - 10
                );
                tz = clamp(p.baseZ + sim.ball.z * 0.25, -PITCH_HALF_Z + 6, PITCH_HALF_Z - 6);
              }

              // Anti-crowding spacing repulsion: spread out away from carrier & teammates!
              const dToCarrier = distXZ(tx, tz, carrier.x, carrier.z);
              if (dToCarrier < 10.5 && dToCarrier > 0.01) {
                const push = 10.5 - dToCarrier;
                tx += ((tx - carrier.x) / dToCarrier) * push;
                tz += ((tz - carrier.z) / dToCarrier) * push;
              }
              for (const other of sim.players) {
                if (other.team !== team || other.id === p.id || other.role === 'GK' || other.sentOff) continue;
                const dMate = distXZ(tx, tz, other.x, other.z);
                if (dMate < 7.5 && dMate > 0.01) {
                  const push = (7.5 - dMate) * 0.65;
                  tx += ((tx - other.x) / dMate) * push;
                  tz += ((tz - other.z) / dMate) * push;
                }
              }
              tx = clamp(tx, -PITCH_HALF_X + 5, PITCH_HALF_X - 5);
              tz = clamp(tz, -PITCH_HALF_Z + 3, PITCH_HALF_Z - 3);
            } else {
              // Compact defensive recovery formation when opponent holds ball
              const shiftX = ballRatioX * 26 - attackSign * 11;
              tx = clamp(p.baseX + shiftX, -PITCH_HALF_X + 7, PITCH_HALF_X - 7);
              tz = clamp(p.baseZ * 0.82 + sim.ball.z * 0.34, -PITCH_HALF_Z + 3.5, PITCH_HALF_Z - 3.5);
            }

            const dx = tx - p.x;
            const dz = tz - p.z;
            const d = Math.hypot(dx, dz);
            const moveSpd = baseSpeed * skillPaceMult * (teamPossessing ? 0.94 : 0.9);
            if (d > 0.85) {
              p.vx = (dx / d) * moveSpd;
              p.vz = (dz / d) * moveSpd;
              p.targetYaw = Math.atan2(dx, dz);
            } else {
              p.vx = 0;
              p.vz = 0;
              p.targetYaw = Math.atan2(sim.ball.x - p.x, sim.ball.z - p.z);
            }

            // Off-ball teammates look at ball carrier and communicate with hand gestures!
            p.lookAtAngle = wrapPi(Math.atan2(sim.ball.x - p.x, sim.ball.z - p.z) - p.yaw);
            if (
              teamPossessing &&
              (p.role === 'FWD' || p.role === 'MID') &&
              (p.x - sim.ball.x) * attackSign > 5 &&
              !p.interaction &&
              sim.frameCounter % 90 === Math.floor(p.phaseOffset * 10) % 90
            ) {
              p.interaction = Math.random() < 0.65 ? 'call_pass' : 'point_space';
              p.interactionTimer = 1.05;
            }
          }
        }

        const prevYaw = p.yaw;
        const turnLambda =
          p.id === sim.activeUserId
            ? p.profileId === 'messi'
              ? 18
              : 14.5
            : 10.5;
        p.yaw = dampAngle(p.yaw, p.targetYaw, turnLambda, dt);
        p.turnRate = wrapPi(p.yaw - prevYaw) / Math.max(0.001, dt);

        p.x = clamp(p.x + p.vx * dt, -PITCH_HALF_X + 0.65, PITCH_HALF_X - 0.65);
        p.z = clamp(p.z + p.vz * dt, -PITCH_HALF_Z + 0.65, PITCH_HALF_Z - 0.65);
      }

      // Physical player-to-player collision separation
      for (let i = 0; i < sim.players.length; i++) {
        const a = sim.players[i];
        if (a.sentOff) continue;
        for (let j = i + 1; j < sim.players.length; j++) {
          const bPl = sim.players[j];
          if (bPl.sentOff) continue;
          const dx = bPl.x - a.x;
          const dz = bPl.z - a.z;
          const d = Math.hypot(dx, dz);
          const minSep = 0.78;
          if (d > 0.001 && d < minSep) {
            const push = (minSep - d) * 0.5;
            const nx = dx / d;
            const nz = dz / d;
            a.x -= nx * push;
            a.z -= nz * push;
            bPl.x += nx * push;
            bPl.z += nz * push;
          }
        }
      }

      // Referee positioning
      const refTargetX = clamp(sim.ball.x * 0.65, -46, 46);
      const refTargetZ = clamp(sim.ball.z * 0.55 - 10, -34, 34);
      const rdx = refTargetX - sim.referee.x;
      const rdz = refTargetZ - sim.referee.z;
      const rd = Math.hypot(rdx, rdz);
      if (rd > 1.2) {
        sim.referee.vx = (rdx / rd) * 5.2;
        sim.referee.vz = (rdz / rd) * 5.2;
        sim.referee.x += sim.referee.vx * dt;
        sim.referee.z += sim.referee.vz * dt;
        sim.referee.yaw = Math.atan2(sim.ball.x - sim.referee.x, sim.ball.z - sim.referee.z);
      } else {
        sim.referee.vx = 0;
        sim.referee.vz = 0;
      }

      // Ball 3D physics, foot-synced dribbling, skill displacement, tackles, cards & set pieces
      const b = sim.ball;
      if (b.ownerId) {
        const owner = sim.players.find((p) => p.id === b.ownerId);
        if (owner && !owner.sentOff) {
          const ownerSpd = Math.hypot(owner.vx, owner.vz);
          const isMessiOwner = owner.profileId === 'messi';
          const isRonaldoOwner = owner.profileId === 'ronaldo';
          const strideFreq = isMessiOwner ? 0.36 : 0.28;
          const stridePhase = sim.simTime * (strideFreq * 60) + owner.phaseOffset;
          const strideTap =
            ownerSpd > 0.45
              ? Math.abs(Math.sin(stridePhase)) * (isMessiOwner ? 0.14 : isRonaldoOwner ? 0.26 : 0.21)
              : 0;
          const footWeave =
            ownerSpd > 0.45
              ? Math.sin(stridePhase) * (isMessiOwner ? 0.18 : 0.14)
              : 0.1;
          const fwdX = Math.sin(owner.yaw);
          const fwdZ = Math.cos(owner.yaw);
          const rightX = Math.cos(owner.yaw);
          const rightZ = -Math.sin(owner.yaw);

          let skillFwdOffset = 0;
          let skillRightOffset = 0;
          let skillBallY = 0;
          if (owner.skillTimer > 0) {
            const sp = clamp(1 - owner.skillTimer / Math.max(0.1, owner.skillDuration), 0, 1);
            if (owner.skillStyle === 'ball_roll' || owner.skillStyle === 'ronaldo_chop') {
              skillRightOffset = Math.sin(sp * Math.PI) * 0.72;
              skillFwdOffset = sp > 0.5 ? (sp - 0.5) * 0.65 : 0;
            } else if (owner.skillStyle === 'drag_back') {
              skillFwdOffset = -Math.sin(sp * Math.PI) * 0.55;
            } else if (owner.skillStyle === 'elastico') {
              skillRightOffset = Math.sin(sp * Math.PI * 2) * 0.58;
            } else if (owner.skillStyle === 'heel_flick') {
              skillBallY = Math.sin(sp * Math.PI) * 0.42;
              skillFwdOffset = sp * 0.55;
            } else if (owner.skillStyle === 'body_feint') {
              skillRightOffset = -Math.sin(sp * Math.PI) * 0.4;
            }
          }

          const baseTether = isMessiOwner ? 0.68 : 0.76;
          b.x = owner.x + fwdX * (baseTether + strideTap + skillFwdOffset) + rightX * (footWeave + skillRightOffset);
          b.z = owner.z + fwdZ * (baseTether + strideTap + skillFwdOffset) + rightZ * (footWeave + skillRightOffset);
          b.y = skillBallY;
          b.vx = owner.vx;
          b.vz = owner.vz;
          b.vy = 0;
          b.knuckleDip = 0;
          b.curveSpin = 0;
          if (owner.team === 'user') sim.stats.userPossessionTicks += 1;
          else sim.stats.aiPossessionTicks += 1;

          for (const opp of sim.players) {
            if (opp.team !== owner.team && !opp.sentOff && opp.stunTimer <= 0) {
              const distToBall = distXZ(opp.x, opp.z, b.x, b.z);
              const distToOwner = distXZ(opp.x, opp.z, owner.x, owner.z);

              // Active skill beats nearby defender (wrong-foots defender + boosts crowd & attacker exit sprint!)
              if (owner.skillTimer > 0 && distToOwner < 2.35 && opp.wrongFootTimer <= 0) {
                opp.wrongFootTimer = 0.78;
                owner.skillExitBoost = 0.55;
                sim.crowdExcitement = Math.min(1, sim.crowdExcitement + 0.22);
                if (distToOwner < 1.35) {
                  owner.skillStyle = 'nutmeg';
                  opp.stunTimer = 0.55;
                  if (owner.team === 'user') {
                    triggerSignatureToast('NUTMEG!');
                  }
                }
                break;
              }
              if (owner.skillTimer > 0) continue;

              // Foul detection: reckless tackle hits player body directly before ball -> Yellow/Red Card + Free Kick/Penalty
              if (opp.tackleTimer > 0.14 && !opp.standingTackle && distToOwner < 0.88 && distToBall > 1.15) {
                if (opp.team === 'user') sim.stats.userFouls += 1;
                else sim.stats.aiFouls += 1;
                sim.stoppageEvents += 1;
                opp.tackleTimer = 0;
                opp.stunTimer = 0.95;

                // Teammate runs to help fouled player up + medical check if injured
                const helper = sim.players.find(
                  (m) => m.team === owner.team && m.id !== owner.id && m.role !== 'GK' && !m.sentOff
                );
                if (helper) {
                  helper.interaction = 'help_up';
                  helper.interactionTimer = 1.6;
                }

                // Occasional minor injury check on heavy reckless slide
                if (Math.random() < 0.25) {
                  owner.injuredTimer = 2.6;
                  sim.cutawayMode = 'INJURY_CHECK';
                  sim.cutawayTimer = 2.2;
                  sim.cutawayActorId = owner.id;
                  sim.pendingMedicalAlert = { x: owner.x, z: owner.z };
                  setCutawayTag({
                    title: `MEDICAL CHECK · #${owner.number} ${owner.shortName}`,
                    subtitle: 'Medical staff & captain attend on touchline',
                  });
                }

                const attackerIsUser = owner.team === 'user';
                const inOpponentBox = attackerIsUser
                  ? owner.x > PITCH_HALF_X - 16.5 && Math.abs(owner.z) < 20.16
                  : owner.x < -PITCH_HALF_X + 16.5 && Math.abs(owner.z) < 20.16;

                let cardLabel = 'FOUL';
                const shouldConfront = inOpponentBox || opp.yellowCount > 0 || Math.random() < 0.35;
                if (inOpponentBox || opp.yellowCount > 0 || Math.random() < 0.55) {
                  opp.yellowCount += 1;
                  if (opp.yellowCount >= 2) {
                    opp.sentOff = true;
                    if (opp.team === 'user') {
                      sim.stats.userRedCards += 1;
                      if (opp.id === sim.activeUserId) {
                        const fallback = sim.players.find((p) => p.team === 'user' && !p.sentOff && p.role !== 'GK');
                        if (fallback) sim.activeUserId = fallback.id;
                      }
                    } else {
                      sim.stats.aiRedCards += 1;
                    }
                    sim.refSignal = 'red_card';
                    sim.refSignalTimer = 2.6;
                    cardLabel = `RED CARD — #${opp.number} ${opp.shortName.toUpperCase()} SENT OFF`;
                    sim.cutawayMode = 'CONFRONTATION';
                    sim.cutawayTimer = 2.8;
                    sim.cutawayActorId = opp.id;
                    sim.confrontationRivalId = owner.id;
                    setCutawayTag({
                      title: cardLabel,
                      subtitle: `Heated clash! Teammates separate players as referee sends #${opp.number} off`,
                    });
                  } else {
                    if (opp.team === 'user') sim.stats.userYellowCards += 1;
                    else sim.stats.aiYellowCards += 1;
                    sim.refSignal = 'yellow_card';
                    sim.refSignalTimer = 2.0;
                    cardLabel = `YELLOW CARD — #${opp.number} ${opp.shortName.toUpperCase()}`;
                    sim.cutawayMode = shouldConfront ? 'CONFRONTATION' : 'REF_ARGUE';
                    sim.cutawayTimer = shouldConfront ? 2.4 : 1.9;
                    sim.cutawayActorId = opp.id;
                    sim.confrontationRivalId = owner.id;
                    setCutawayTag({
                      title: cardLabel,
                      subtitle: shouldConfront
                        ? `Rivalry tension! ${owner.shortName} & ${opp.shortName} square up — referee steps in`
                        : `${opp.shortName} protests referee decision (stays on pitch)`,
                    });
                  }
                  soundFx.playCardWhistle();
                } else {
                  sim.refSignal = 'whistle';
                  sim.refSignalTimer = 1.4;
                  soundFx.playWhistle(true);
                }
                setStats({ ...sim.stats });

                const spType: 'FREE_KICK' | 'PENALTY' = inOpponentBox ? 'PENALTY' : 'FREE_KICK';
                const spotX = inOpponentBox
                  ? attackerIsUser
                    ? PITCH_HALF_X - 11
                    : -PITCH_HALF_X + 11
                  : clamp(owner.x, -PITCH_HALF_X + 4, PITCH_HALF_X - 4);
                const spotZ = inOpponentBox ? 0 : clamp(owner.z, -PITCH_HALF_Z + 4, PITCH_HALF_Z - 4);

                const preferredTaker =
                  sim.players.find(
                    (p) =>
                      p.team === owner.team &&
                      !p.sentOff &&
                      (p.profileId === 'ronaldo' || p.profileId === 'messi')
                  ) ?? owner;

                if (owner.team === 'user') {
                  sim.activeUserId = preferredTaker.id;
                }

                const goalX = attackerIsUser ? PITCH_HALF_X : -PITCH_HALF_X;
                const aimYaw = Math.atan2(goalX - spotX, -spotZ);
                preferredTaker.x = spotX - Math.sin(aimYaw) * 1.1;
                preferredTaker.z = spotZ - Math.cos(aimYaw) * 1.1;
                preferredTaker.vx = 0;
                preferredTaker.vz = 0;
                preferredTaker.yaw = aimYaw;
                preferredTaker.targetYaw = aimYaw;

                sim.ball.ownerId = null;
                sim.ball.x = spotX;
                sim.ball.z = spotZ;
                sim.ball.y = 0;
                sim.ball.vx = 0;
                sim.ball.vy = 0;
                sim.ball.vz = 0;

                const defenders = sim.players.filter((p) => p.team !== owner.team && p.role !== 'GK' && !p.sentOff);
                defenders.forEach((d, idx) => {
                  if (spType === 'PENALTY') {
                    d.x = attackerIsUser ? PITCH_HALF_X - 19 : -PITCH_HALF_X + 19;
                    d.z = (idx - 2) * 3.0;
                  } else if (idx < 3) {
                    const wallDist = Math.min(9.15, distXZ(spotX, spotZ, goalX, 0) * 0.45);
                    d.x = spotX + Math.sin(aimYaw) * wallDist + (idx - 1) * 0.35;
                    d.z = spotZ + Math.cos(aimYaw) * wallDist + (idx - 1) * 0.85;
                  }
                  d.vx = 0;
                  d.vz = 0;
                });

                const oppGk = sim.players.find((p) => p.team !== owner.team && p.role === 'GK');
                if (oppGk) {
                  oppGk.x = attackerIsUser ? PITCH_HALF_X - 1.2 : -PITCH_HALF_X + 1.2;
                  oppGk.z = 0;
                  oppGk.vx = 0;
                  oppGk.vz = 0;
                }

                sim.setPiece = {
                  type: spType,
                  team: owner.team,
                  takerId: preferredTaker.id,
                  spotX,
                  spotZ,
                  aiTimer: 1.2,
                };
                sim.phase = 'SET_PIECE';
                setPhase('SET_PIECE');
                setBannerText({
                  title: spType === 'PENALTY' ? `PENALTY · ${cardLabel}` : `FREE KICK · ${cardLabel}`,
                  subtitle: preferredTaker.shortName,
                  tone: 'red',
                });
                break;
              }

              const stealRadius = opp.tackleTimer > 0 ? 1.85 : 1.05;
              if (distToBall < stealRadius && b.pickupCooldown <= 0) {
                b.pickupCooldown = 0.25;
                owner.stunTimer = 0.35;
                if (opp.tackleTimer > 0) {
                  opp.interaction = 'tackle_celebrate';
                  opp.interactionTimer = 0.95;
                  const supporter = sim.players.find(
                    (m) =>
                      m.team === opp.team &&
                      m.id !== opp.id &&
                      !m.sentOff &&
                      distXZ(m.x, m.z, opp.x, opp.z) < 14 &&
                      !m.interaction
                  );
                  if (supporter) {
                    supporter.interaction = 'encourage';
                    supporter.interactionTimer = 0.95;
                  }
                }
                assignBallPossession(opp, true);
                soundFx.playKick(0.35);
                break;
              }
            }
          }
        } else {
          b.ownerId = null;
        }
      } else {
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.y = Math.max(0, b.y + b.vy * dt);
        if (b.y > 0) {
          // Magnus lateral curve + knuckleball S-swerve in flight
          const spdXZ = Math.hypot(b.vx, b.vz);
          if (spdXZ > 2) {
            const perpX = -b.vz / spdXZ;
            const perpZ = b.vx / spdXZ;
            if (Math.abs(b.curveSpin) > 0.05) {
              b.vx += perpX * b.curveSpin * dt;
              b.vz += perpZ * b.curveSpin * dt;
            }
            if (b.knuckleDip > 0.5) {
              const swerve = Math.sin(sim.simTime * 19.2) * 3.8;
              b.vx += perpX * swerve * dt;
              b.vz += perpZ * swerve * dt;
            }
          }

          b.vy -= (21 + b.knuckleDip) * dt;
          if (b.y <= 0) {
            b.y = 0;
            b.knuckleDip = 0;
            b.curveSpin = 0;
            if (Math.abs(b.vy) > 2.4) {
              soundFx.playBallBounce(clamp(Math.abs(b.vy) / 10, 0.2, 1.0));
              b.vy = -b.vy * 0.45;
            } else {
              b.vy = 0;
            }
          }
        }

        const effectiveFriction =
          activeWeather === 'rain_night'
            ? 0.991
            : activeWeather === 'crisp_evening'
            ? 0.988
            : stadium.ballFriction;
        const frictionPerFrame = Math.pow(effectiveFriction, dt * 60);
        b.vx *= frictionPerFrame;
        b.vz *= frictionPerFrame;

        // Shot-blocking & interception deflection physics on fast incoming drives
        const ballSpdXZ = Math.hypot(b.vx, b.vz);
        if (ballSpdXZ > 13.5 && b.y < 2.1 && b.pickupCooldown <= 0) {
          const shotBlocker = sim.players.find(
            (p) =>
              p.team !== b.lastTouchTeam &&
              p.role !== 'GK' &&
              !p.sentOff &&
              distXZ(p.x, p.z, b.x, b.z) < 0.88
          );
          if (shotBlocker && Math.abs(shotBlocker.x) > 16) {
            b.vx = -b.vx * 0.34 + (Math.random() - 0.5) * 3.5;
            b.vz = -b.vz * 0.34 + (Math.random() - 0.5) * 4.5;
            b.vy = 2.2;
            b.isShot = false;
            b.pickupCooldown = 0.16;
            b.lastTouchTeam = shotBlocker.team;
            b.lastTouchPlayerId = shotBlocker.id;
            shotBlocker.interaction = 'tackle_celebrate';
            shotBlocker.interactionTimer = 0.85;
            soundFx.playKick(0.5);
          }
        }
        if (ballSpdXZ > 16 && b.y >= 0.85 && b.y <= 1.55 && b.pickupCooldown <= 0) {
          const hitDef = sim.players.find(
            (p) =>
              p.team !== b.lastTouchTeam &&
              p.role !== 'GK' &&
              !p.sentOff &&
              distXZ(p.x, p.z, b.x, b.z) < 0.72
          );
          if (hitDef && Math.random() < 0.14) {
            const attackingTeam = b.lastTouchTeam;
            const attackerIsUser = attackingTeam === 'user';
            const inBox = attackerIsUser
              ? hitDef.x > PITCH_HALF_X - 16.5 && Math.abs(hitDef.z) < 20.16
              : hitDef.x < -PITCH_HALF_X + 16.5 && Math.abs(hitDef.z) < 20.16;
            sim.stoppageEvents += 1;
            if (hitDef.team === 'user') sim.stats.userFouls += 1;
            else sim.stats.aiFouls += 1;
            setStats({ ...sim.stats });
            sim.refSignal = 'handball';
            sim.refSignalTimer = 1.9;
            soundFx.playWhistle(true);
            const taker =
              sim.players.find((p) => p.team === attackingTeam && (p.profileId === 'ronaldo' || p.profileId === 'messi') && !p.sentOff) ??
              sim.players.find((p) => p.team === attackingTeam && p.role !== 'GK' && !p.sentOff);
            if (taker) {
              const spotX = inBox ? (attackerIsUser ? PITCH_HALF_X - 11 : -PITCH_HALF_X + 11) : clamp(hitDef.x, -PITCH_HALF_X + 4, PITCH_HALF_X - 4);
              const spotZ = inBox ? 0 : clamp(hitDef.z, -PITCH_HALF_Z + 4, PITCH_HALF_Z - 4);
              const goalX = attackerIsUser ? PITCH_HALF_X : -PITCH_HALF_X;
              const aimYaw = Math.atan2(goalX - spotX, -spotZ);
              if (attackingTeam === 'user') sim.activeUserId = taker.id;
              taker.x = spotX - Math.sin(aimYaw) * 1.1;
              taker.z = spotZ - Math.cos(aimYaw) * 1.1;
              taker.yaw = aimYaw;
              taker.targetYaw = aimYaw;
              b.ownerId = null;
              b.x = spotX;
              b.z = spotZ;
              b.y = 0;
              b.vx = 0;
              b.vy = 0;
              b.vz = 0;
              sim.setPiece = {
                type: inBox ? 'PENALTY' : 'FREE_KICK',
                team: attackingTeam,
                takerId: taker.id,
                spotX,
                spotZ,
                aiTimer: 1.2,
              };
              sim.phase = 'SET_PIECE';
              setPhase('SET_PIECE');
              setBannerText({
                title: inBox ? 'HANDBALL IN THE BOX — PENALTY!' : 'HANDBALL — FREE KICK AWARDED',
                subtitle: `#${hitDef.number} ${hitDef.shortName}`,
                tone: 'red',
              });
              return;
            }
          }
        }

        // Authentic Throw-Ins when ball crosses sideline touchline (except Free Kick Challenge)
        if ((b.z < -PITCH_HALF_Z - 0.35 || b.z > PITCH_HALF_Z + 0.35) && gameMode !== 'free_kick_challenge') {
          const throwTeam: 'user' | 'ai' = b.lastTouchTeam === 'user' ? 'ai' : 'user';
          const sideZ = b.z < 0 ? -PITCH_HALF_Z + 0.15 : PITCH_HALF_Z - 0.15;
          const spotX = clamp(b.x, -PITCH_HALF_X + 3, PITCH_HALF_X - 3);
          const taker =
            sim.players.find((p) => p.team === throwTeam && p.role !== 'GK' && !p.sentOff) ??
            sim.players[0];
          if (taker) {
            if (throwTeam === 'user') sim.activeUserId = taker.id;
            taker.x = spotX;
            taker.z = b.z < 0 ? -PITCH_HALF_Z - 0.55 : PITCH_HALF_Z + 0.55;
            taker.vx = 0;
            taker.vz = 0;
            taker.yaw = b.z < 0 ? 0 : Math.PI;
            taker.targetYaw = taker.yaw;
            b.ownerId = null;
            b.x = spotX;
            b.z = sideZ;
            b.y = 0;
            b.vx = 0;
            b.vy = 0;
            b.vz = 0;
            sim.refSignal = 'throw_in';
            sim.refSignalTimer = 1.6;
            sim.stoppageEvents += 1;
            soundFx.playWhistle(false);
            sim.setPiece = {
              type: 'THROW_IN',
              team: throwTeam,
              takerId: taker.id,
              spotX,
              spotZ: sideZ,
              aiTimer: 0.95,
            };
            sim.phase = 'SET_PIECE';
            setPhase('SET_PIECE');
            setBannerText({
              title: 'THROW-IN',
              subtitle: `${throwTeam === 'user' ? userClub.shortCode : aiDisplayShort} · #${taker.number} ${taker.shortName}`,
              tone: throwTeam === 'user' ? 'blue' : 'gold',
            });
            return;
          }
        } else if (b.z < -PITCH_HALF_Z + BALL_RADIUS) {
          b.z = -PITCH_HALF_Z + BALL_RADIUS;
          b.vz = Math.abs(b.vz) * 0.72;
        } else if (b.z > PITCH_HALF_Z - BALL_RADIUS) {
          b.z = PITCH_HALF_Z - BALL_RADIUS;
          b.vz = -Math.abs(b.vz) * 0.72;
        }

        const inGoalZ = Math.abs(b.z) < GOAL_HALF_W - 0.16;
        const hitLeftPost =
          distXZ(b.x, b.z, -PITCH_HALF_X, -GOAL_HALF_W) < 0.36 ||
          distXZ(b.x, b.z, -PITCH_HALF_X, GOAL_HALF_W) < 0.36;
        const hitRightPost =
          distXZ(b.x, b.z, PITCH_HALF_X, -GOAL_HALF_W) < 0.36 ||
          distXZ(b.x, b.z, PITCH_HALF_X, GOAL_HALF_W) < 0.36;
        const hitCrossbar =
          (Math.abs(b.x - PITCH_HALF_X) < 0.4 || Math.abs(b.x + PITCH_HALF_X) < 0.4) &&
          inGoalZ &&
          Math.abs(b.y - GOAL_HEIGHT) < 0.25;

        const awardCornerOrGoalKick = (attackingTeam: 'user' | 'ai') => {
          if (gameMode === 'free_kick_challenge') {
            resetPositions('user');
            setupAttackingFreeKick();
            return;
          }
          const cornerSideZ = b.z >= 0 ? PITCH_HALF_Z - 0.7 : -PITCH_HALF_Z + 0.7;
          const cornerX = attackingTeam === 'user' ? PITCH_HALF_X - 0.7 : -PITCH_HALF_X + 0.7;
          if (b.lastTouchTeam !== attackingTeam) {
            // CORNER KICK
            if (attackingTeam === 'user') sim.stats.userCorners += 1;
            else sim.stats.aiCorners += 1;
            setStats({ ...sim.stats });

            const taker =
              sim.players.find((p) => p.team === attackingTeam && p.role === 'MID' && !p.sentOff) ??
              sim.players.find((p) => p.team === attackingTeam && p.role !== 'GK' && !p.sentOff);
            if (!taker) return;
            if (attackingTeam === 'user') sim.activeUserId = taker.id;

            const boxX = attackingTeam === 'user' ? PITCH_HALF_X - 9.5 : -PITCH_HALF_X + 9.5;
            taker.x = cornerX;
            taker.z = cornerSideZ + (b.z >= 0 ? 0.5 : -0.5);
            taker.vx = 0;
            taker.vz = 0;
            taker.yaw = Math.atan2(boxX - taker.x, -taker.z);
            taker.targetYaw = taker.yaw;

            sim.players.forEach((p, idx) => {
              if (p.id === taker.id || p.role === 'GK' || p.sentOff) return;
              if (p.team === attackingTeam) {
                p.x = boxX + (Math.random() - 0.5) * 4.5;
                p.z = ((idx % 4) - 1.5) * 3.2;
              } else {
                p.x = boxX + (attackingTeam === 'user' ? 1.8 : -1.8);
                p.z = ((idx % 4) - 1.5) * 2.8;
              }
              p.vx = 0;
              p.vz = 0;
            });

            b.ownerId = null;
            b.x = cornerX;
            b.z = cornerSideZ;
            b.y = 0;
            b.vx = 0;
            b.vy = 0;
            b.vz = 0;
            sim.setPiece = {
              type: 'CORNER_KICK',
              team: attackingTeam,
              takerId: taker.id,
              spotX: cornerX,
              spotZ: cornerSideZ,
              aiTimer: 1.0,
            };
            sim.phase = 'SET_PIECE';
            setPhase('SET_PIECE');
            soundFx.playWhistle(false);
            setBannerText({
              title: 'CORNER KICK',
              subtitle: taker.shortName,
              tone: attackingTeam === 'user' ? 'blue' : 'gold',
            });
          } else {
            // GOAL KICK (give to defending GK cleanly)
            const defTeam = attackingTeam === 'user' ? 'ai' : 'user';
            const gk = sim.players.find((p) => p.team === defTeam && p.role === 'GK');
            if (gk) {
              gk.x = defTeam === 'user' ? -PITCH_HALF_X + 3.2 : PITCH_HALF_X - 3.2;
              gk.z = 0;
              b.ownerId = gk.id;
              b.x = gk.x;
              b.z = 0;
              b.y = 0;
              b.vx = 0;
              b.vy = 0;
              b.vz = 0;
              b.pickupCooldown = 0.25;
              setBannerText({
                title: 'GOAL KICK',
                subtitle: gk.shortName,
                tone: 'blue',
              });
              window.setTimeout(() => setBannerText(null), 1300);
            }
          }
        };

        if (hitLeftPost || hitRightPost || hitCrossbar) {
          b.vx = -b.vx * 0.62;
          b.vz = (b.z < 0 ? -1 : 1) * Math.max(4, Math.abs(b.vz));
          soundFx.playPostHit();
          sim.crowdExcitement = Math.min(1, sim.crowdExcitement + 0.35);
          soundFx.playNearMissGasp();
          const shooter = sim.players.find((pl) => pl.id === b.lastTouchPlayerId);
          if (shooter) {
            shooter.interaction = 'miss_reaction';
            shooter.interactionTimer = 1.4;
          }
          sim.cutawayMode = 'COACH_TACTICS';
          sim.cutawayTimer = 2.0;
          stadiumHandle.triggerMissReaction(b.x > 0 ? 'user' : 'ai', 3.0);
          setCutawayTag({
            title: 'OFF THE WOODWORK!',
            subtitle: 'Manager reacts in technical area as supporters roar',
          });
        } else if (b.x > PITCH_HALF_X + 0.25) {
          if (inGoalZ && b.y < GOAL_HEIGHT) {
            triggerGoal('user');
            return;
          } else {
            if (Math.abs(b.z) < GOAL_HALF_W + 2.4 && b.y < GOAL_HEIGHT + 1.8) {
              soundFx.playNearMissGasp();
              sim.crowdExcitement = Math.min(1, sim.crowdExcitement + 0.28);
              const shooter = sim.players.find((pl) => pl.id === b.lastTouchPlayerId);
              if (shooter) {
                shooter.interaction = 'miss_reaction';
                shooter.interactionTimer = 1.35;
              }
              sim.cutawayMode = 'CROWD_CHEER';
              sim.cutawayTimer = 1.8;
              stadiumHandle.triggerMissReaction('user', 2.8);
              setCutawayTag({
                title: 'CLOSE CHANCE!',
                subtitle: 'Stands erupt as shot whistles past the post',
              });
            }
            awardCornerOrGoalKick('user');
            return;
          }
        } else if (b.x < -PITCH_HALF_X - 0.25) {
          if (inGoalZ && b.y < GOAL_HEIGHT) {
            triggerGoal('ai');
            return;
          } else {
            if (Math.abs(b.z) < GOAL_HALF_W + 2.4 && b.y < GOAL_HEIGHT + 1.8) {
              soundFx.playNearMissGasp();
              sim.crowdExcitement = Math.min(1, sim.crowdExcitement + 0.28);
              const shooter = sim.players.find((pl) => pl.id === b.lastTouchPlayerId);
              if (shooter) {
                shooter.interaction = 'miss_reaction';
                shooter.interactionTimer = 1.35;
              }
              sim.cutawayMode = 'CROWD_CHEER';
              sim.cutawayTimer = 1.8;
              stadiumHandle.triggerMissReaction('ai', 2.8);
              setCutawayTag({
                title: 'NARROW MISS!',
                subtitle: 'Goalkeeper organizes backline for Goal Kick',
              });
            }
            awardCornerOrGoalKick('ai');
            return;
          }
        }

        if (b.pickupCooldown <= 0 && b.y >= 1.25 && b.y <= 2.6) {
          for (const p of sim.players) {
            if (p.sentOff || p.stunTimer > 0 || p.headerTimer > 0 || p.role === 'GK') continue;
            if (distXZ(p.x, p.z, b.x, b.z) < 1.35) {
              const attackingGoal =
                (p.team === 'user' && p.x > 16) || (p.team === 'ai' && p.x < -16);
              if (executeHeader(p, attackingGoal, (Math.random() - 0.5) * 0.6)) {
                break;
              }
            }
          }
        }

        if (b.pickupCooldown <= 0 && b.y < 2.35) {
          for (const p of sim.players) {
            if (p.sentOff || p.stunTimer > 0) continue;
            const canReachHeight =
              p.role === 'GK'
                ? b.y < 1.35 || ((b.isShot || ballSpdXZ > 10.5) && b.y < 2.35)
                : b.y < 1.25;
            if (!canReachHeight) continue;
            const grabDist = p.role === 'GK' ? 2.15 : 1.18;
            if (distXZ(p.x, p.z, b.x, b.z) < grabDist) {
              if (matchSettingsRef.current.varEnabled && b.pendingOffsideReceiverId === p.id) {
                sim.stats.varChecks += 1;
                sim.phase = 'VAR_REVIEW';
                setPhase('VAR_REVIEW');
                sim.varCtx = {
                  verdict: 'OFFSIDE',
                  attackerX: b.pendingAttackerX,
                  defenderLineX: b.pendingOffsideLineX,
                  scorerName: p.shortName,
                  scorerTeam: p.team,
                  timer: 2.0,
                  decided: false,
                };
                setVarUi({ verdict: 'CHECKING', scorerName: p.shortName });
                soundFx.playVarAlert();
                return;
              }

              const wasOpponentShot = b.isShot && b.lastTouchTeam !== p.team;
              if (p.role === 'GK' && wasOpponentShot) {
                sim.crowdExcitement = Math.min(1, sim.crowdExcitement + 0.22);
                soundFx.playKick(0.45);
              }
              assignBallPossession(p, false);
              break;
            }
          }
        }
      }

      sim.frameCounter += 1;
      if (sim.frameCounter % 2 === 0) {
        sim.replayBuffer.push({
          ballX: b.x,
          ballY: b.y,
          ballZ: b.z,
          players: sim.players.map((pl) => ({
            id: pl.id,
            x: pl.x,
            z: pl.z,
            yaw: pl.yaw,
            speed: Math.hypot(pl.vx, pl.vz),
            kickTimer: pl.kickTimer,
            shotStyle: pl.shotStyle,
            lastKickWasPass: pl.lastKickWasPass,
            headerTimer: pl.headerTimer,
            diveDir: pl.diveDir,
            sentOff: pl.sentOff,
          })),
        });
        if (sim.replayBuffer.length > 130) {
          sim.replayBuffer.shift();
        }
      }
    };

    const applyPendingSubstitutions = () => {
      const sim = simRef.current;
      if (sim.subQueue.length === 0 || !cachedAssets) return;
      while (sim.subQueue.length > 0) {
        const req = sim.subQueue.shift()!;
        const target = sim.players.find((p) => p.id === req.pitchId);
        const profile = PLAYERS.find((pl) => pl.id === req.benchProfileId);
        if (!target || !profile) continue;

        const oldProfileId = target.profileId;
        target.profileId = profile.id;
        target.name = profile.name;
        target.shortName = profile.shortName;
        target.number = profile.number;
        target.role = profile.role;
        target.pac = profile.stats.pac;
        target.sho = profile.stats.sho;
        target.dri = profile.stats.dri;
        target.pas = profile.stats.pas;
        target.def = profile.stats.def;
        target.stamina = 100;
        target.signatureCelebration = profile.signatureCelebration;
        sim.usedSubIds.push(oldProfileId);

        const oldRig = playerRigMap.get(target.id);
        if (oldRig) {
          scene.remove(oldRig.root);
          oldRig.dispose();
        }
        const subClubId = target.team === 'user' ? selection.userClub : aiClubId;
        const subKitVariant = target.team === 'user' ? selection.homeKit : effectiveAwayKitVariant;
        const newRig = createFootballerRig(
          {
            playerId: target.profileId,
            shortName: target.shortName,
            number: target.number,
            clubId: subClubId,
            kitVariant: subKitVariant,
            isGk: target.role === 'GK',
            isCaptain: target.team === 'user' && target.profileId === selection.captainId,
          },
          cachedAssets,
          maxAnisotropy
        );
        newRig.root.position.set(target.x, 0, target.z);
        newRig.root.rotation.y = target.yaw;
        scene.add(newRig.root);
        playerRigMap.set(target.id, newRig);
      }
    };

    const syncVisualsAndCamera = (dt: number, elapsed: number) => {
      applyPendingSubstitutions();
      const sim = simRef.current;
      if (sim.pendingSubBoard) {
        stadiumHandle.showSubBoard(sim.pendingSubBoard.inNum, sim.pendingSubBoard.outNum);
        sim.pendingSubBoard = null;
      }
      if (sim.pendingMedicalAlert) {
        stadiumHandle.triggerMedicalStaff(sim.pendingMedicalAlert.x, sim.pendingMedicalAlert.z, 3.8);
        sim.pendingMedicalAlert = null;
      }
      if (sim.phase === 'SET_PIECE' && sim.setPiece?.type === 'THROW_IN') {
        stadiumHandle.triggerLinesmanFlag(sim.setPiece.spotZ < 0 ? 'north' : 'south', 0.4);
      }

      const isReplay = sim.phase === 'GOAL_REPLAY' && sim.replayBuffer.length > 0;
      const replayIdx = clamp(Math.floor(sim.replayPlaybackIdx), 0, Math.max(0, sim.replayBuffer.length - 1));
      const replayFrame = isReplay ? sim.replayBuffer[replayIdx] : null;

      if (sim.phase === 'VAR_REVIEW' && sim.varCtx) {
        stadiumHandle.varDefenderLine.visible = true;
        stadiumHandle.varAttackerLine.visible = true;
        stadiumHandle.varDefenderLine.position.x = sim.varCtx.defenderLineX;
        stadiumHandle.varAttackerLine.position.x = sim.varCtx.attackerX;
      } else {
        stadiumHandle.varDefenderLine.visible = false;
        stadiumHandle.varAttackerLine.visible = false;
      }

      const bx = replayFrame ? replayFrame.ballX : sim.ball.x;
      const by = replayFrame ? replayFrame.ballY : sim.ball.y;
      const bz = replayFrame ? replayFrame.ballZ : sim.ball.z;
      updateBallVisual(ballRig, bx, by, bz, sim.ball.vx, sim.ball.vz, isReplay ? dt * 0.35 : dt);

      if (sim.phase !== 'GOAL_CELEBRATION') {
        shirtCloth.deactivate();
      }

      const elapsedIntro = sim.phase === 'INTRO' ? 11.2 - Math.max(0, sim.phaseTimer) : 0;
      const userWonMatch = sim.stats.userScore > sim.stats.aiScore;
      const isDrawMatch = sim.stats.userScore === sim.stats.aiScore;

      // Toggle isolated off-pitch 3D presentation stages (zero overhead during live play)
      if (sim.phase === 'INTRO') {
        if (elapsedIntro >= 8.8) {
          presentationStages.setVisibleStage('coin');
          presentationStages.updateCoinToss(elapsedIntro - 8.8, sim.coinTossWinner === 'user');
        } else {
          presentationStages.setVisibleStage('none');
        }
      } else if (sim.phase === 'POSTMATCH_CEREMONY') {
        if (sim.postMatchTime < 3.4) {
          presentationStages.setVisibleStage('post_managers');
          presentationStages.updatePostMatchManagers(sim.postMatchTime, elapsed, userWonMatch, isDrawMatch);
        } else {
          presentationStages.setVisibleStage('none');
        }
      } else {
        presentationStages.setVisibleStage('none');
      }

      // Pre-compute team player arrays once per frame (avoids O(N^2) allocations inside forEach)
      const userTeamList =
        sim.phase === 'INTRO' || sim.phase === 'POSTMATCH_CEREMONY'
          ? sim.players.filter((pl) => pl.team === 'user')
          : null;
      const aiTeamList =
        sim.phase === 'INTRO' || sim.phase === 'POSTMATCH_CEREMONY'
          ? sim.players.filter((pl) => pl.team === 'ai')
          : null;

      sim.players.forEach((p, idx) => {
        const rig = playerRigMap.get(p.id);
        if (!rig) return;

        const rp = replayFrame ? replayFrame.players[idx] : null;
        const hiddenSentOff = rp ? rp.sentOff : p.sentOff;
        rig.root.visible = !hiddenSentOff;
        if (hiddenSentOff) return;

        let px = rp ? rp.x : p.x;
        let pz = rp ? rp.z : p.z;
        let pyaw = rp ? rp.yaw : p.yaw;
        let pspeed = rp ? rp.speed : Math.hypot(p.vx, p.vz);
        let overrideCeleb: CelebrationType | null = null;
        let introExpression: FacialExpression | null = null;

        if (sim.phase === 'INTRO') {
          const teamList = p.team === 'user' ? userTeamList! : aiTeamList!;
          const teamIdx = teamList.indexOf(p);
          const sideSign = p.team === 'user' ? -1 : 1;
          const isCap =
            (p.team === 'user' && p.profileId === selection.captainId) ||
            (p.team === 'ai' && (p.profileId === 'messi' || p.profileId === 'ronaldo' || teamIdx === 0));

          if (elapsedIntro < 3.2) {
            // Stage 1: Teams already in heroic lineup positions on illuminated pitch
            px = sideSign * (2.2 + teamIdx * 1.9);
            pz = -3.8;
            pyaw = 0;
            pspeed = 0;
            introExpression = 'intense';
          } else if (elapsedIntro < 6.0) {
            // Stage 2: Ronaldo & Messi hero spotlight stance facing the camera
            const isStar = p.profileId === 'ronaldo' || p.profileId === 'messi';
            if (isStar) {
              px = p.profileId === 'ronaldo' ? -1.8 : 1.8;
              pz = 0.2;
              pyaw = p.profileId === 'ronaldo' ? 0.14 : -0.14;
              pspeed = 0;
              overrideCeleb = p.profileId === 'ronaldo' ? 'arms_out' : 'fist_pump';
              introExpression = 'intense';
            } else {
              px = sideSign * (3.6 + teamIdx * 2.0);
              pz = -5.2;
              pyaw = 0;
              pspeed = 0;
              introExpression = 'neutral';
            }
          } else if (elapsedIntro < 8.8) {
            // Stage 3: Logo slam hold — full squads framed symmetrically under stadium lights
            px = sideSign * (2.4 + teamIdx * 1.95);
            pz = -4.0;
            pyaw = 0;
            pspeed = 0;
            introExpression = isCap ? 'smile' : 'intense';
          } else {
            // Stage 4: Captains step to center spot for quick Coin Toss
            if (isCap) {
              px = sideSign * 1.12;
              pz = 0;
              pyaw = sideSign < 0 ? Math.PI / 2 : -Math.PI / 2;
              pspeed = 0;
              overrideCeleb = elapsedIntro > 10.2 ? 'handshake' : null;
              introExpression = elapsedIntro > 10.2 ? 'smile' : 'intense';
            } else {
              px = sideSign * (3.5 + teamIdx * 2.0);
              pz = -4.2;
              pyaw = 0;
              pspeed = 0;
            }
          }
        } else if (sim.phase === 'POSTMATCH_CEREMONY') {
          const teamPlayers = p.team === 'user' ? userTeamList! : aiTeamList!;
          const teamIdx = teamPlayers.indexOf(p);
          const sideSign = p.team === 'user' ? -1 : 1;
          const tPost = sim.postMatchTime;
          if (tPost < 3.4) {
            // Post-match Handshake lines near center circle
            px = sideSign * (1.25 + Math.floor(teamIdx / 3) * 1.4);
            pz = -2.2 + (teamIdx % 3) * 2.1;
            pyaw = sideSign < 0 ? Math.PI / 2 : -Math.PI / 2;
            pspeed = 0;
            overrideCeleb = 'handshake';
            introExpression = 'smile';
          } else if (tPost < 6.2) {
            // Authentic Win / Loss / Draw player reactions
            const isWinner = (p.team === 'user' && userWonMatch) || (p.team === 'ai' && !userWonMatch && !isDrawMatch);
            px = sideSign * (2.6 + (teamIdx % 5) * 1.9);
            pz = -2.0 + Math.floor(teamIdx / 5) * 2.6;
            pyaw = 0;
            pspeed = 0;
            if (isDrawMatch) {
              overrideCeleb = 'clap_cheer';
              introExpression = 'neutral';
            } else if (isWinner) {
              overrideCeleb = teamIdx % 3 === 0 ? 'fist_pump' : teamIdx % 3 === 1 ? 'arms_out' : 'jump_wave';
              introExpression = 'roar';
            } else {
              overrideCeleb = 'dejected';
              introExpression = 'disappointed';
            }
          } else {
            // Spotlight on Player of the Match
            const isMotm = p.id === sim.motmPlayerId;
            if (isMotm) {
              px = 0;
              pz = 0;
              pyaw = 0;
              pspeed = 0;
              overrideCeleb = 'clap_cheer';
              introExpression = 'smile';
            } else {
              px = sideSign * (4.8 + teamIdx * 1.65);
              pz = -5.4;
              pyaw = 0;
              pspeed = 0;
              overrideCeleb = (p.team === 'user' && userWonMatch) || isDrawMatch ? 'clap_cheer' : null;
              introExpression = (p.team === 'user' && userWonMatch) || isDrawMatch ? 'smile' : 'neutral';
            }
          }
        }

        const safePx = Number.isFinite(px) ? px : Number.isFinite(p.x) ? p.x : 0;
        const safePz = Number.isFinite(pz) ? pz : Number.isFinite(p.z) ? p.z : 0;
        const safePyaw = Number.isFinite(pyaw) ? pyaw : 0;
        rig.modelGroup.visible = true;
        rig.root.position.set(safePx, 0, safePz);
        rig.root.rotation.y = safePyaw;

        const celebPlan = sim.phase === 'GOAL_CELEBRATION' ? sim.goalCelebrationPlan : null;
        const part = celebPlan ? celebPlan.participants.find((cp) => cp.playerId === p.id) : null;
        const isScorerCelebrating =
          (sim.phase === 'GOAL_CELEBRATION' || sim.phase === 'GOAL_REPLAY') &&
          p.id === sim.goalScorerId;

        let overrideInteraction: PlayerInteraction | null = !replayFrame ? p.interaction : null;
        let playerExpression: FacialExpression = 'neutral';
        let isShirtless = false;

        if (part && sim.phase === 'GOAL_CELEBRATION') {
          overrideCeleb = part.reaction;
          playerExpression = part.expression;
          if (part.role === 'scorer' && celebPlan?.isShirtOff) {
            isShirtless = sim.goalCelebrationTime >= celebPlan.shirtDropTime;
            if (sim.goalCelebrationTime < celebPlan.shirtDropTime) {
              playerExpression = 'intense';
            }
          }
          if ((part.role === 'captain' || part.role === 'hugger') && sim.goalCelebrationTime > 1.25 && pspeed < 1.3) {
            overrideInteraction = p.phaseOffset % 2 < 1 ? 'high_five' : 'shoulder_pat';
          }
        } else if (isScorerCelebrating && sim.phase === 'GOAL_REPLAY') {
          overrideCeleb = sim.goalCelebrationType === 'siuuu_shirt' ? 'siuuu' : sim.goalCelebrationType;
          playerExpression = p.profileId === 'messi' ? 'smile' : 'roar';
        } else if (sim.cutawayMode === 'REF_ARGUE' && p.id === sim.cutawayActorId) {
          overrideCeleb = 'argue';
          playerExpression = 'intense';
        } else if (
          sim.cutawayMode === 'CONFRONTATION' &&
          (p.id === sim.cutawayActorId || p.id === sim.confrontationRivalId)
        ) {
          // El Clásico-style heated rivalry confrontation pose (shirt-grab/push energy + furious expression)
          overrideCeleb = 'argue';
          playerExpression = p.id === sim.cutawayActorId ? 'roar' : 'intense';
        } else if (sim.cutawayMode === 'INJURY_CHECK' && p.profileId === selection.captainId) {
          overrideCeleb = 'motivate';
        }

        const skillProg =
          !replayFrame && p.skillTimer > 0
            ? clamp(1 - p.skillTimer / Math.max(0.1, p.skillDuration), 0, 1)
            : 0;

        if (introExpression) {
          playerExpression = introExpression;
        }
        if (
          sim.phase === 'LIVE' &&
          !replayFrame &&
          p.role === 'GK' &&
          !overrideInteraction &&
          ((p.team === 'user' && sim.ball.x > 6) || (p.team === 'ai' && sim.ball.x < -6)) &&
          Math.sin(elapsed * 0.75 + p.phaseOffset) > 0.72
        ) {
          overrideInteraction = 'point_space';
        }

        animatePlayerRig(rig, {
          playerId: p.profileId,
          isGk: p.role === 'GK',
          vx: rp ? 0 : p.vx,
          vz: rp ? 0 : p.vz,
          yaw: pyaw,
          turnRate: rp ? 0 : p.turnRate,
          dt: isReplay ? dt * 0.35 : dt,
          speed: pspeed,
          elapsed: isReplay ? elapsed * 0.35 : elapsed,
          phaseOffset: p.phaseOffset,
          isSprinting: p.id === sim.activeUserId && (sim.keys.has('ShiftLeft') || sim.touchSprint),
          isTackling: !replayFrame && p.tackleTimer > 0,
          isStandingTackle: !replayFrame && p.standingTackle,
          isInjured: !replayFrame && p.injuredTimer > 0,
          isSkill: !replayFrame && p.skillTimer > 0,
          skillStyle: p.skillStyle,
          skillProgress: skillProg,
          isDribbling: !replayFrame && sim.ball.ownerId === p.id,
          feintLean: !replayFrame ? p.feintLean : 0,
          kickTimer: rp ? rp.kickTimer : p.kickTimer,
          shotStyle: rp ? rp.shotStyle : p.shotStyle,
          isPassKick: rp ? rp.lastKickWasPass : p.lastKickWasPass,
          headerTimer: rp ? rp.headerTimer : p.headerTimer,
          diveDir: rp ? rp.diveDir : p.diveDir,
          celebration: overrideCeleb,
          celebrationTime: sim.goalCelebrationTime,
          shirtless: isShirtless,
          expression: playerExpression,
          interaction: overrideInteraction,
          interactionTime: elapsed,
          lookAtAngle: !replayFrame ? p.lookAtAngle : 0,
        });

        // Update Verlet cloth physics jersey held in Ronaldo's right hand during rare shirt-off celebration
        if (isShirtless && celebPlan?.isShirtOff && p.id === celebPlan.scorerId) {
          getRightHandWorldPos(rig, _handWorldPos);
          shirtCloth.update(dt, _handWorldPos, pyaw);
        }

        // Turf spray burst on slide tackles, powerful strikes, knee slides, and SIUUU landing stomp
        if (!replayFrame && !p.standingTackle && p.tackleTimer > 0.24 && sim.frameCounter % 2 === 0) {
          spawnTurfBurst(px, pz, -Math.sin(pyaw), -Math.cos(pyaw), 3, 0.75);
        } else if (!replayFrame && p.kickTimer > 0.29 && !p.lastKickWasPass && sim.frameCounter % 2 === 0) {
          spawnTurfBurst(px + Math.sin(pyaw) * 0.5, pz + Math.cos(pyaw) * 0.5, -Math.sin(pyaw), -Math.cos(pyaw), 5, 1.0);
        } else if (isScorerCelebrating && sim.goalCelebrationType === 'siuuu' && Math.abs(sim.goalCelebrationTime - 1.38) < 0.035) {
          spawnTurfBurst(px, pz, 0, 0, 14, 1.15);
        } else if (isScorerCelebrating && sim.goalCelebrationType === 'slide' && sim.goalCelebrationTime > 0.95 && sim.goalCelebrationTime < 1.8 && sim.frameCounter % 2 === 0) {
          spawnTurfBurst(px, pz, -Math.sin(pyaw), -Math.cos(pyaw), 4, 0.85);
        }
      });

      // Step 3D Turf Kickup Particles (skip GPU upload when idle)
      let anyTurfActive = false;
      for (let i = 0; i < TURF_POOL; i++) {
        const pt = turfParticles[i];
        if (pt.life > 0) {
          anyTurfActive = true;
          pt.life -= dt;
          pt.vy -= 14 * dt;
          pt.x += pt.vx * dt;
          pt.y = Math.max(0.02, pt.y + pt.vy * dt);
          pt.z += pt.vz * dt;
          pt.rot += dt * 11;
          turfDummy.position.set(pt.x, pt.y, pt.z);
          turfDummy.rotation.set(pt.rot, pt.rot * 0.7, 0);
          const sc = clamp(pt.life * 2.2, 0.1, 1.0);
          turfDummy.scale.setScalar(sc);
          turfDummy.updateMatrix();
          turfInst.setMatrixAt(i, turfDummy.matrix);
        } else if (pt.y > -5) {
          anyTurfActive = true;
          pt.y = -10;
          turfDummy.position.set(0, -10, 0);
          turfDummy.scale.setScalar(0.001);
          turfDummy.updateMatrix();
          turfInst.setMatrixAt(i, turfDummy.matrix);
        }
      }
      if (anyTurfActive) {
        turfInst.instanceMatrix.needsUpdate = true;
      }

      // Update smooth Active Player Indicator (RED pressing/defending, YELLOW active possession)
      const activeP = sim.players.find((p) => p.id === sim.activeUserId && !p.sentOff);
      const showIndicator =
        !isReplay &&
        (sim.phase === 'LIVE' || sim.phase === 'KICKOFF' || sim.phase === 'PAUSED' || sim.phase === 'SET_PIECE') &&
        !!activeP;
      if (activeP) {
        activeIndicator.setIndicatorTone(sim.ball.ownerId?.startsWith('user_') ? 'yellow' : 'red');
        activeIndicator.setPlayerLabel(activeP.number, activeP.shortName);
        activeIndicator.update(dt, elapsed, activeP.x, activeP.z, activeP.yaw, showIndicator);
      } else {
        activeIndicator.update(dt, elapsed, 0, 0, 0, false);
      }

      // Referee positioning
      if (refRig) {
        let refX = sim.referee.x;
        let refZ = sim.referee.z;
        let refYaw = sim.referee.yaw;
        let refSpeed = Math.hypot(sim.referee.vx, sim.referee.vz);
        if (sim.phase === 'INTRO') {
          if (elapsedIntro < 8.6) {
            refRig.root.visible = false;
          } else {
            refRig.root.visible = true;
            if (elapsedIntro < 13.5) {
              // Leading both teams out of the North Tunnel
              const walkProg = clamp((elapsedIntro - 8.6) / 4.2, 0, 1);
              refX = 0;
              refZ = -37 + walkProg * 26;
              refYaw = 0;
              refSpeed = walkProg > 0 && walkProg < 1 ? 3.2 : 0;
            } else if (elapsedIntro < 17.0) {
              refX = 0;
              refZ = -2.2;
              refYaw = 0;
              refSpeed = 0;
            } else if (elapsedIntro < 21.5) {
              refX = 0;
              refZ = -4.2;
              refYaw = 0;
              refSpeed = 0;
            } else {
              refX = 0;
              refZ = -1.65;
              refYaw = 0;
              refSpeed = 0;
            }
          }
        } else {
          refRig.root.visible = true;
        }
        refRig.modelGroup.visible = true;
        refRig.root.position.set(Number.isFinite(refX) ? refX : 0, 0, Number.isFinite(refZ) ? refZ : 0);
        refRig.root.rotation.y = Number.isFinite(refYaw) ? refYaw : 0;
        animatePlayerRig(refRig, {
          dt,
          speed: refSpeed,
          elapsed,
          phaseOffset: 2.3,
          isSprinting: false,
          isTackling: false,
          isSkill: false,
          kickTimer: 0,
          diveDir: 0,
          refSignal: sim.phase === 'VAR_REVIEW' ? 'var_box' : sim.refSignal,
        });
      }

      stadiumHandle.update(
        dt,
        elapsed,
        sim.netRipple.left,
        sim.netRipple.right,
        sim.crowdExcitement,
        bx,
        bz
      );

      // EA SPORTS FC-STYLE 10-MODE LIVE TV BROADCAST CAMERA & CINEMATIC CLOSE-UPS
      let targetFov = 34.0;
      if (sim.phase === 'INTRO') {
        if (elapsedIntro < 3.2) {
          // Stage 1: Fast aerial drone sweep across illuminated stadium bowl
          const p = elapsedIntro / 3.2;
          const ang = -0.7 + p * 1.4;
          _camTargetPos.set(Math.sin(ang) * 32, 16.5 - p * 8.5, Math.cos(ang) * 28);
          _camTargetLook.set(0, 1.4, -2.5);
          targetFov = 42.0 - p * 5.0;
        } else if (elapsedIntro < 6.0) {
          // Stage 2: Dramatic hero close-ups — Ronaldo then Messi
          const isMessi = elapsedIntro >= 4.6;
          const localP = isMessi ? (elapsedIntro - 4.6) / 1.4 : (elapsedIntro - 3.2) / 1.4;
          const focusX = isMessi ? 1.8 : -1.8;
          _camTargetPos.set(focusX + (isMessi ? 2.4 - localP * 1.2 : -2.4 + localP * 1.2), 1.62, 4.4 - localP * 0.7);
          _camTargetLook.set(focusX, 1.28, 0.2);
          targetFov = 28.0;
        } else if (elapsedIntro < 8.8) {
          // Stage 3: Explosive logo slam — wide dramatic floodlight orbit
          const p = (elapsedIntro - 6.0) / 2.8;
          _camTargetPos.set(-14 + p * 28, 6.2 - p * 1.5, 19.5 - p * 4.5);
          _camTargetLook.set(0, 1.5, -2.8);
          targetFov = 36.0;
        } else {
          // Stage 4: Captains Coin Toss & rapid drop into kickoff
          _camTargetPos.set(0, 2.05, 5.5);
          _camTargetLook.set(0, 1.22, -0.3);
          targetFov = 28.5;
        }
      } else if (sim.phase === 'POSTMATCH_CEREMONY') {
        const tPost = sim.postMatchTime;
        if (tPost < 3.4) {
          // Post-match Handshakes + Managers Greeting
          const p = tPost / 3.4;
          _camTargetPos.set(-5.8 + p * 11.6, 2.4, 3.2 - p * 1.4);
          _camTargetLook.set(0, 1.25, -3.6);
          targetFov = 34.0;
        } else if (tPost < 6.2) {
          // Win / Loss Emotional Team Reactions
          const p = (tPost - 3.4) / 2.8;
          const focusSide = userWonMatch ? -1 : isDrawMatch ? 0 : 1;
          _camTargetPos.set(focusSide * 4.2 - 3.0 + p * 6.0, 2.35, 8.8);
          _camTargetLook.set(focusSide * 4.5, 1.25, -1.6);
          targetFov = 31.5;
        } else {
          // Player of the Match Close-up Spotlight Orbit
          const p = (tPost - 6.2) / 2.7;
          const ang = -0.55 + p * 1.1;
          _camTargetPos.set(Math.sin(ang) * 3.8, 1.55, Math.cos(ang) * 3.8);
          _camTargetLook.set(0, 1.28, 0);
          targetFov = 27.5;
        }
      } else if (sim.phase === 'VAR_REVIEW' && sim.varCtx) {
        const midX = (sim.varCtx.attackerX + sim.varCtx.defenderLineX) / 2;
        _camTargetPos.set(midX - 5, 13.5, 20.5);
        _camTargetLook.set(midX, 0.7, 0);
        targetFov = 32.0;
      } else if (sim.phase === 'KICKOFF' && activeP && sim.phaseTimer > 0.35) {
        _camTargetPos.set(activeP.x - 3.6, 1.95, activeP.z + 6.4);
        _camTargetLook.set(activeP.x + 0.6, 1.25, activeP.z);
        targetFov = 28.5;
      } else if (sim.phase === 'GOAL_CELEBRATION') {
        const scorer = sim.players.find((p) => p.id === sim.goalScorerId);
        const sx = scorer ? scorer.x : bx;
        const sz = scorer ? scorer.z : bz;
        const faceYaw = scorer ? scorer.yaw : 0;
        const scoreDiff = Math.abs(sim.stats.userScore - sim.stats.aiScore);
        const halfDur = Math.max(1, matchSettingsRef.current.halfDurationSeconds);
        const liveMatchMin =
          (sim.half === 2 ? 45 : 0) + (sim.elapsedHalfSec / halfDur) * 45;
        const isLateDramaticGoal = liveMatchMin >= 80 && scoreDiff <= 1;
        if (isLateDramaticGoal) {
          // Dramatic Last-Minute Goal Camera: low sweeping hero orbit with emotional tension FOV punch
          const t = sim.goalCelebrationTime;
          const sweepAngle = faceYaw - 0.8 + t * 0.78;
          const rad = 2.65 + Math.sin(t * 1.1) * 0.55;
          _camTargetPos.set(sx + Math.sin(sweepAngle) * rad, 1.12 + t * 0.08, sz + Math.cos(sweepAngle) * rad);
          _camTargetLook.set(sx, 1.38, sz);
          targetFov = 24.5;
        } else if (sim.goalCelebrationPlan) {
          targetFov = computeCelebrationCamera(
            sim.goalCelebrationPlan,
            sx,
            sz,
            faceYaw,
            sim.goalCelebrationTime,
            _camTargetPos,
            _camTargetLook
          );
        } else {
          const sweepAngle = faceYaw + (sim.goalCelebrationTime - 1.1) * 0.52;
          _camTargetPos.set(sx + Math.sin(sweepAngle) * 3.1, 1.48, sz + Math.cos(sweepAngle) * 3.1);
          _camTargetLook.set(sx, 1.32, sz);
          targetFov = 27.5;
        }
      } else if (sim.phase === 'GOAL_REPLAY' && replayFrame) {
        const sideSign = sim.replayGoalTeam === 'user' ? 1 : -1;
        const spectacular =
          sim.lastGoalShotStyle === 'bicycle' ||
          sim.lastGoalShotStyle === 'scissor' ||
          sim.lastGoalShotStyle === 'knuckle';
        const scorerF = replayFrame.players.find((rp) => rp.id === sim.replayScorerId);
        const focusX = scorerF ? scorerF.x : replayFrame.ballX;
        const focusZ = scorerF ? scorerF.z : replayFrame.ballZ;
        if (sim.replayTimer > 3.9) {
          // Angle 1: Wide elevated stadium sweep
          _camTargetPos.set(
            replayFrame.ballX - sideSign * (spectacular ? 10.5 : 14.2),
            spectacular ? 4.4 : 6.4,
            replayFrame.ballZ + 14.6
          );
          _camTargetLook.set(replayFrame.ballX * 0.8 + focusX * 0.2, 1.15, replayFrame.ballZ);
          targetFov = 35.0;
        } else if (sim.replayTimer > 2.5) {
          // Angle 2: Smooth low pitchside close-up tracking strike & curve
          _camTargetPos.set(
            replayFrame.ballX - sideSign * 6.2,
            1.75,
            replayFrame.ballZ + 6.4
          );
          _camTargetLook.set(replayFrame.ballX, 1.05, replayFrame.ballZ);
          targetFov = 28.5;
        } else if (sim.replayTimer > 1.1) {
          // Angle 3: Goal-line / behind-the-net reverse broadcast angle
          _camTargetPos.set(
            sideSign * (PITCH_HALF_X + 5.6),
            2.35,
            replayFrame.ballZ > 0 ? -7.4 : 7.4
          );
          _camTargetLook.set(replayFrame.ballX, 1.18, replayFrame.ballZ * 0.45);
          targetFov = 34.5;
        } else {
          // Angle 4: Brief celebration glance on the scorer before kickoff
          _camTargetPos.set(focusX - sideSign * 3.8, 1.65, focusZ + 4.4);
          _camTargetLook.set(focusX, 1.25, focusZ);
          targetFov = 29.0;
        }
      } else if (sim.phase === 'SET_PIECE' && sim.setPiece) {
        const sp = sim.setPiece;
        const goalX = sp.team === 'user' ? PITCH_HALF_X : -PITCH_HALF_X;
        const aimAngle = Math.atan2(goalX - sp.spotX, -sp.spotZ);

        // Live Broadcast Sideline Cutaways during dead-ball stoppages (Sub Board / Injury Check / Ref Card)
        if (sim.cutawayTimer > 0.7 && sim.cutawayMode === 'SUB_BOARD') {
          _camTargetPos.set(3.2, 2.3, -(PITCH_HALF_Z - 4.2));
          _camTargetLook.set(0, 1.35, -(PITCH_HALF_Z + 2.2));
          targetFov = 28.0;
        } else if (sim.cutawayTimer > 0.7 && sim.cutawayMode === 'INJURY_CHECK') {
          const injP = sim.players.find((pl) => pl.id === sim.cutawayActorId);
          const ix = injP ? injP.x : sp.spotX;
          const iz = injP ? injP.z : sp.spotZ;
          _camTargetPos.set(ix - 3.8, 2.1, iz + 4.4);
          _camTargetLook.set(ix, 0.95, iz);
          targetFov = 29.0;
        } else if (sim.cutawayTimer > 0.7 && sim.cutawayMode === 'REF_ARGUE') {
          const argP = sim.players.find((pl) => pl.id === sim.cutawayActorId);
          const ax = argP ? argP.x : sim.referee.x;
          const az = argP ? argP.z : sim.referee.z;
          _camTargetPos.set(ax + 2.8, 1.9, az + 4.2);
          _camTargetLook.set(ax, 1.25, az);
          targetFov = 28.0;
        } else if (sim.cutawayTimer > 0.4 && sim.cutawayMode === 'CONFRONTATION') {
          const a = sim.players.find((pl) => pl.id === sim.cutawayActorId);
          const b = sim.players.find((pl) => pl.id === sim.confrontationRivalId);
          const mx = a && b ? (a.x + b.x) * 0.5 : a ? a.x : sim.referee.x;
          const mz = a && b ? (a.z + b.z) * 0.5 : a ? a.z : sim.referee.z;
          const orbit = sim.cutawayTimer * 0.65;
          _camTargetPos.set(mx + Math.sin(orbit) * 3.4, 1.52, mz + Math.cos(orbit) * 3.4);
          _camTargetLook.set(mx, 1.34, mz);
          targetFov = 25.5;
        } else if (sp.type === 'CORNER_KICK') {
          _camTargetPos.set(sp.spotX * 0.74, 10.2, sp.spotZ * 1.15);
          _camTargetLook.set(goalX - (sp.team === 'user' ? 8 : -8), 1.1, 0);
          targetFov = 38.0;
        } else if (sp.type === 'THROW_IN') {
          const zOut = sp.spotZ < 0 ? -PITCH_HALF_Z - 8.2 : PITCH_HALF_Z + 8.2;
          _camTargetPos.set(sp.spotX * 0.85, 5.2, zOut);
          _camTargetLook.set(sp.spotX, 1.1, sp.spotZ * 0.45);
          targetFov = 35.0;
        } else {
          _camTargetPos.set(
            sp.spotX - Math.sin(aimAngle) * 7.6,
            2.65,
            sp.spotZ - Math.cos(aimAngle) * 7.6
          );
          _camTargetLook.set(goalX, 1.15, 0);
          targetFov = 33.0;
        }
      } else {
        const focusX = activeP ? bx * 0.68 + activeP.x * 0.32 : bx;
        const focusZ = activeP ? bz * 0.7 + activeP.z * 0.3 : bz;
        const boxZoom = Math.max(0, (Math.abs(bx) - 22) / 42);
        const leadX = clamp(sim.ball.vx * 0.24, -4.5, 4.5);
        const leadZ = clamp(sim.ball.vz * 0.16, -2.4, 2.4);
        const ronaldoOnBall = activeP?.profileId === 'ronaldo' && sim.ball.ownerId === activeP.id;
        const shotDip = sim.shotCamTimer > 0 ? 1.8 : 0;
        const zoomMult =
          cameraDistanceRef.current === 'close'
            ? 0.84
            : cameraDistanceRef.current === 'wide'
            ? 1.18
            : 1.0;

        if (sim.cameraMode === 'BEHIND_PLAYER' && activeP) {
          const attackSign = activeP.team === 'user' ? 1 : -1;
          const dist = 7.4 * zoomMult;
          _camTargetPos.set(activeP.x - attackSign * dist, 3.2 * zoomMult, activeP.z * 0.88);
          _camTargetLook.set(activeP.x + attackSign * 14, 1.15, activeP.z * 0.55 + bz * 0.25);
          targetFov = 39.0;
        } else if (sim.cameraMode === 'CLOSE_UP' && activeP) {
          _camTargetPos.set(
            activeP.x * 0.92 + leadX * 0.3,
            3.8 * zoomMult,
            (activeP.z + 9.2) * zoomMult
          );
          _camTargetLook.set(activeP.x * 0.96 + bx * 0.04, 1.28, activeP.z * 0.9 + bz * 0.1);
          targetFov = 29.0;
        } else if (sim.cameraMode === 'TACTICAL_OVERHEAD') {
          _camTargetPos.set(focusX * 0.42, 34.5 * zoomMult, (37.5 + focusZ * 0.24) * zoomMult);
          _camTargetLook.set(focusX * 0.76, 0.4, focusZ * 0.48);
          targetFov = 40.5;
        } else if (sim.cameraMode === 'GOAL_AREA') {
          const attackSign = bx >= 0 ? 1 : -1;
          _camTargetPos.set(attackSign * (PITCH_HALF_X + 11.5), 8.6 * zoomMult, 14.0 * zoomMult);
          _camTargetLook.set(bx * 0.75 + attackSign * 8, 1.05, bz * 0.5);
          targetFov = 36.0;
        } else if (sim.cameraMode === 'TELE_WIDE') {
          _camTargetPos.set(
            focusX * 0.62 + leadX * 0.42,
            18.8 * zoomMult,
            (39.8 + focusZ * 0.34) * zoomMult
          );
          _camTargetLook.set(focusX * 0.9 + leadX * 0.6, 0.95, focusZ * 0.66 + leadZ * 0.5);
          targetFov = 37.5;
        } else if (sim.cameraMode === 'SIDELINE_LOW') {
          _camTargetPos.set(
            focusX * 0.85 + leadX * 0.45,
            (7.2 - boxZoom * 0.9) * zoomMult,
            (18.6 + focusZ * 0.54 - boxZoom * 1.6) * zoomMult
          );
          _camTargetLook.set(focusX * 0.98 + leadX * 0.65, 1.18, focusZ * 0.82 + leadZ * 0.5);
          targetFov = 32.0;
        } else {
          const heroBoost = ronaldoOnBall ? 1.0 : 0.0;
          _camTargetPos.set(
            focusX * 0.74 + leadX * 0.48,
            (13.2 - boxZoom * 1.5 - heroBoost * 1.6 - shotDip * 0.6) * zoomMult,
            (29.4 + focusZ * 0.44 - boxZoom * 2.4 - heroBoost * 2.8 - shotDip * 1.2) * zoomMult
          );
          _camTargetLook.set(
            focusX * (0.94 + heroBoost * 0.03) + leadX * 0.65,
            1.08,
            focusZ * (0.76 + heroBoost * 0.03) + leadZ * 0.5
          );
          targetFov = ronaldoOnBall || shotDip > 0 ? 32.2 : 34.8;
        }
      }

      // Keep pitch & players properly framed on both ultra-wide (20:9+) and narrower mobile landscape screens
      if (camera.aspect < 1.58) {
        targetFov += Math.min(5.5, (1.58 - camera.aspect) * 14);
      } else if (camera.aspect > 1.98) {
        targetFov += Math.min(3.5, (camera.aspect - 1.98) * 6.5);
      }

      if (Math.abs(camera.fov - targetFov) > 0.2) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4.5, dt);
        camera.updateProjectionMatrix();
      }

      const lambda = sim.phase === 'GOAL_REPLAY' ? 3.8 : sim.phase === 'GOAL_CELEBRATION' ? 4.8 : 6.2;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, lambda, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, lambda, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, lambda, dt);

      _camCurrentLook.x = THREE.MathUtils.damp(_camCurrentLook.x, _camTargetLook.x, lambda + 1.8, dt);
      _camCurrentLook.y = THREE.MathUtils.damp(_camCurrentLook.y, _camTargetLook.y, lambda + 1.8, dt);
      _camCurrentLook.z = THREE.MathUtils.damp(_camCurrentLook.z, _camTargetLook.z, lambda + 1.8, dt);
      camera.lookAt(_camCurrentLook);
    };

    let frameId = 0;
    const timers: number[] = [];
    const FIXED_DT = 1 / 60;
    const MAX_FRAME_DT = 0.06;
    const MAX_SUBSTEPS = 3;
    let lastNow = performance.now();
    let accumulator = 0;
    let visualElapsed = 0;
    let fpsSampleTime = 0;
    let fpsSampleFrames = 0;

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        lastNow = performance.now();
        accumulator = 0;
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const tick = () => {
      if (disposed) return;
      if (document.hidden) {
        lastNow = performance.now();
        frameId = requestAnimationFrame(tick);
        return;
      }
      const now = performance.now();
      const rawDt = Math.max(0, (now - lastNow) * 0.001);
      lastNow = now;

      if (!isSoftwareGl) {
        reportFrameDt(rawDt);
      }
      if (rawDt > 0 && rawDt < 0.5) {
        fpsSampleTime += rawDt;
        fpsSampleFrames += 1;
        if (fpsSampleTime >= 5.0) {
          playerTracker.reportFpsSample(fpsSampleFrames / fpsSampleTime);
          fpsSampleTime = 0;
          fpsSampleFrames = 0;
        }
      }

      const clampedDt = Math.min(rawDt, MAX_FRAME_DT);
      accumulator += clampedDt;
      visualElapsed += clampedDt;

      // Fixed-timestep simulation: guarantees exact 1.0x real-time match speed across 15/30/60/120/144 Hz
      let steps = 0;
      while (accumulator >= FIXED_DT && steps < MAX_SUBSTEPS) {
        stepSimulation(FIXED_DT);
        accumulator -= FIXED_DT;
        steps += 1;
      }
      if (steps >= MAX_SUBSTEPS) {
        accumulator = 0;
      }

      const syncDt = Math.max(0.001, clampedDt);
      syncVisualsAndCamera(syncDt, visualElapsed);
      renderFrame(scene, camera);

      if (isSoftwareGl) {
        afterSoftwareDraw(renderer, tick, (id) => timers.push(id));
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      renderFrame(scene, camera);
      afterSoftwareDraw(renderer, tick, (id) => timers.push(id));
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      timers.forEach((t) => clearTimeout(t));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (resizeTimeoutId !== null) window.clearTimeout(resizeTimeoutId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientationResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.screen?.orientation?.removeEventListener?.('change', handleOrientationResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      playerRigMap.forEach((rig) => {
        scene.remove(rig.root);
        rig.dispose();
      });
      scene.remove(activeIndicator.group);
      activeIndicator.dispose();
      shirtCloth.dispose();
      if (refRig) {
        scene.remove(refRig.root);
        refRig.dispose();
      }
      scene.remove(ballRig.group);
      ballRig.dispose();
      scene.remove(turfInst);
      turfGeo.dispose();
      turfMat.dispose();
      soundFx.stopReplayAnnouncer();
      musicEngine.stop();
      presentationStages.dispose();
      stadiumHandle.dispose();
      stadiumHandleRef.current = null;
      disposeEnvironment();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    activeWeather,
    aiClub,
    aiClubId,
    aiDisplayName,
    aiDisplayShort,
    executeHeader,
    executePass,
    executeShoot,
    executeSkillMove,
    executeTackle,
    gameMode,
    resetPositions,
    selection.captainId,
    selection.homeKit,
    selection.awayKit,
    selection.userClub,
    settings.graphicsQuality,
    setupAttackingFreeKick,
    stadium,
    triggerSignatureToast,
    userClub,
  ]);

  // Virtual Joystick Handlers
  const handleJoystickStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joystickCenterRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      maxR: Math.max(30, rect.width * 0.36),
    };
    simRef.current.joystick.active = true;
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const updateJoystickFromPoint = (clientX: number, clientY: number) => {
    const c = joystickCenterRef.current;
    if (!c) return;
    const maxR = c.maxR;
    const rawX = clientX - c.x;
    const rawY = clientY - c.y;
    const d = Math.hypot(rawX, rawY);
    const clampedD = Math.min(d, maxR);
    const ang = Math.atan2(rawY, rawX);
    const kx = d > 0 ? Math.cos(ang) * clampedD : 0;
    const ky = d > 0 ? Math.sin(ang) * clampedD : 0;
    setJoyKnob({ x: kx, y: ky });
    simRef.current.joystick.dx = kx / maxR;
    simRef.current.joystick.dz = ky / maxR;
  };

  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!simRef.current.joystick.active) return;
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const handleJoystickEnd = () => {
    simRef.current.joystick.active = false;
    simRef.current.joystick.dx = 0;
    simRef.current.joystick.dz = 0;
    setJoyKnob({ x: 0, y: 0 });
  };

  const totalPossTicks = Math.max(1, stats.userPossessionTicks + stats.aiPossessionTicks);
  const userPossPct = Math.round((stats.userPossessionTicks / totalPossTicks) * 100);
  const aiPossPct = 100 - userPossPct;

  return (
    <div className="relative h-[100dvh] w-screen max-w-full overflow-hidden bg-[#050A15] flex flex-col select-none">
      {/* FULLSCREEN 3D WEBGL VIEWPORT */}
      <div ref={mountRef} className="absolute inset-0 z-0 w-full h-full" />

      {webglLost && (
        <div className="absolute inset-0 z-50 bg-[#080E1D] flex flex-col items-center justify-center gap-3 p-6 text-center">
          <span className="font-display text-2xl uppercase text-electric-blue">3D Graphics Context Paused</span>
          <p className="font-body text-sm text-dark-on-surface-variant">
            Restoring stadium WebGL rendering pipeline...
          </p>
        </div>
      )}

      {/* MINIMAL FLOATING EA SPORTS FC BROADCAST SCOREBOARD (TOP-LEFT) */}
      <div className="pointer-events-none fixed top-[max(10px,env(safe-area-inset-top))] left-[max(12px,env(safe-area-inset-left))] z-30 flex items-center rounded-md overflow-hidden bg-[#080E1D]/88 border border-white/12 shadow-lg">
        <div className="flex items-center gap-1.5 pl-2 pr-2.5 py-1.5">
          <span
            className="w-1 h-4 rounded-full shrink-0"
            style={{ backgroundColor: userClub.colors.homePrimary }}
          />
          <span className="font-display text-xs sm:text-sm font-bold tracking-wider uppercase text-white">
            {userClub.shortCode}
          </span>
        </div>

        <div className="px-2.5 py-1.5 bg-white/10 font-mono text-xs sm:text-sm font-bold text-white tabular-nums tracking-tight">
          {stats.userScore} – {stats.aiScore}
        </div>

        <div className="flex items-center gap-1.5 pl-2.5 pr-2 py-1.5">
          <span className="font-display text-xs sm:text-sm font-bold tracking-wider uppercase text-white">
            {aiDisplayShort}
          </span>
          <span
            className="w-1 h-4 rounded-full shrink-0"
            style={{ backgroundColor: aiClub.colors.homePrimary }}
          />
        </div>

        <div className="px-2.5 py-1.5 border-l border-white/12 font-mono text-xs sm:text-sm font-semibold text-emerald-400 tabular-nums flex items-center gap-1">
          <span>{String(matchMinute).padStart(2, '0')}:00</span>
          {injuryAddedMin > 0 && (
            <span className="text-[10px] text-amber-300 font-bold">+{injuryAddedMin}&apos;</span>
          )}
        </div>
      </div>

      {/* SINGLE SEMI-TRANSPARENT SETTINGS ICON (TOP-RIGHT) */}
      <button
        type="button"
        onClick={handleOpenSettings}
        aria-label="Match Settings"
        className={`fixed top-[max(10px,env(safe-area-inset-top))] right-[max(12px,env(safe-area-inset-right))] z-30 w-11 h-11 rounded-full bg-[#080E1D]/60 hover:bg-[#080E1D]/88 border border-white/15 text-white/80 hover:text-white transition-all duration-200 flex items-center justify-center shadow-md active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue ${
          settingsOpen ? 'opacity-0 scale-90 pointer-events-none' : 'opacity-100 scale-100 pointer-events-auto'
        }`}
      >
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          settings
        </span>
      </button>

      {/* OVERLAY STAGE */}
      <div className="relative flex-1 w-full pointer-events-none">
        {/* PRE-MATCH 6-STAGE BROADCAST PRESENTATION */}
        {phase === 'INTRO' && (
          <div className="pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-between py-6 sm:py-8 px-4">
            {introStage !== 3 ? (
              <div className="rounded-lg bg-[#080E1D]/88 border border-amber-300/50 px-5 sm:px-7 py-2.5 sm:py-3 text-center shadow-2xl max-w-2xl">
                <div className="font-label text-[11px] sm:text-xs text-amber-300 uppercase tracking-[0.24em] font-bold">
                  {introStage === 1
                    ? `STADIUM FLYOVER • ${stadium.name}`
                    : introStage === 2
                    ? 'SUPERSTAR REVEAL • CR7 & LM10'
                    : 'CAPTAINS COIN TOSS'}
                </div>
                <div className="font-display text-xl sm:text-3xl italic uppercase text-white tracking-tight mt-0.5 flex items-center justify-center gap-3">
                  <span className="inline-block w-3 h-3 rounded-sm border border-white/50" style={{ backgroundColor: userClub.colors.homePrimary }} />
                  <span>{userClub.name}</span>
                  <span className="text-amber-300 text-base sm:text-xl not-italic">vs</span>
                  <span>{aiDisplayName}</span>
                  <span className="inline-block w-3 h-3 rounded-sm border border-white/50" style={{ backgroundColor: aiClub.colors.homePrimary }} />
                </div>
                <div className="font-label text-[10px] sm:text-[11px] text-metallic-silver uppercase tracking-wider mt-0.5">
                  {introStage === 1
                    ? 'Matchday Atmosphere · Floodlights Active'
                    : introStage === 2
                    ? `${userClub.manager} vs ${aiClub.manager}`
                    : coinTossWinner === 'user'
                    ? `${userClub.shortCode} Won The Toss — Choose Kickoff or Side`
                    : `${aiDisplayShort} Won The Toss`}
                </div>
              </div>
            ) : (
              <div aria-hidden="true" />
            )}

            {/* Stage 3 Explosive Official Brand Logo Reveal */}
            {introStage === 3 && (
              <div className="my-auto flex flex-col items-center justify-center text-center px-6 py-6 rounded-2xl bg-[#050914]/72 border border-amber-300/45 shadow-[0_24px_80px_rgba(0,0,0,0.85),0_0_55px_rgba(251,191,36,0.25)] max-w-3xl">
                <span className="font-label text-[11px] sm:text-xs font-bold tracking-[0.42em] text-amber-300 uppercase">
                  OFFICIAL MATCHDAY PRESENTATION
                </span>
                <h1 className="mt-1 font-display font-black italic uppercase tracking-tight leading-[0.94] text-[clamp(2.8rem,8.5vw,5.4rem)] text-transparent bg-clip-text bg-gradient-to-b from-white via-amber-100 to-amber-400 drop-shadow-[0_6px_28px_rgba(251,191,36,0.45)]">
                  IKFC 27
                </h1>
                <div className="my-2.5 w-36 h-[2px] bg-gradient-to-r from-transparent via-amber-300 to-transparent" />
                <p className="font-display text-sm sm:text-xl font-extrabold uppercase tracking-[0.26em] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
                  IBRAHIM KLASRA FOOTBALL CLUB
                </p>
                <p className="mt-1.5 font-label text-xs sm:text-sm font-bold uppercase tracking-[0.34em] text-electric-blue">
                  MADE BY IBRAHIM KLASRA
                </p>
              </div>
            )}

            {/* Stage 2 Ronaldo / Messi Superstar Close-Up Lower-Third */}
            {introStage === 2 && lineupFocus && (
              <div className="mt-auto mb-3 w-full max-w-md rounded-lg bg-[#080E1D]/92 border-l-4 border-amber-300 px-4 py-3 flex items-center justify-between gap-4 shadow-2xl">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-md border border-white/40 flex items-center justify-center font-mono font-bold text-lg shrink-0 shadow"
                    style={{
                      backgroundColor: lineupFocus.clubColor,
                      color: lineupFocus.clubColor === '#F8FAFC' || lineupFocus.clubColor === '#FFFFFF' ? '#0F172A' : '#FFFFFF',
                    }}
                  >
                    {lineupFocus.number}
                  </div>
                  <div className="min-w-0">
                    <div className="font-label text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
                      {lineupFocus.roleLabel} · {lineupFocus.clubName}
                    </div>
                    <div className="font-display text-lg sm:text-xl italic uppercase text-white truncate">
                      {lineupFocus.name}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-xl font-bold text-electric-blue tabular-nums">{lineupFocus.ovr}</div>
                  <div className="font-label text-[10px] text-metallic-silver uppercase">{lineupFocus.position}</div>
                </div>
              </div>
            )}

            {/* Stage 4 Interactive Coin Toss Choice when User Wins */}
            {introStage === 4 && coinTossWinner === 'user' && !coinTossChoice && (
              <div className="mt-auto mb-3 rounded-lg bg-[#080E1D]/92 border border-amber-300/65 px-5 py-3 flex flex-col items-center gap-2 shadow-2xl">
                <div className="font-label text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
                  You Won The Coin Toss!
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleCoinTossChoice('kickoff')}
                    className="px-5 py-2 rounded bg-amber-400 hover:bg-amber-300 text-[#090d16] font-display text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                  >
                    Kick Off
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCoinTossChoice('side')}
                    className="px-5 py-2 rounded bg-dark-surface-container-high border border-white/25 hover:border-amber-300 text-white font-display text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Pick Side
                  </button>
                </div>
              </div>
            )}

            {/* Fast 4-Chapter Progress + Skip Controls */}
            <div className="w-full max-w-2xl flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {['Stadium', 'Superstars', 'IKFC 27', 'Kickoff'].map((lbl, i) => (
                  <span
                    key={lbl}
                    className={`px-2.5 py-1 rounded text-[10px] font-label uppercase tracking-wider border ${
                      introStage === i + 1
                        ? 'bg-amber-400/20 border-amber-300 text-amber-200 font-bold'
                        : introStage > i + 1
                        ? 'bg-white/10 border-white/15 text-white/70'
                        : 'bg-black/40 border-white/10 text-slate-400'
                    }`}
                  >
                    <span className="hidden sm:inline">{lbl}</span>
                    <span className="sm:hidden">{i + 1}</span>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={jumpToNextIntroStage}
                  className="px-3.5 py-2 rounded-md bg-[#080E1D]/88 border border-amber-300/45 text-amber-200 font-label text-xs uppercase hover:border-amber-300 cursor-pointer shadow-lg"
                >
                  Next
                </button>
                <button
                  type="button"
                  onClick={() => skipIntroToKickoff()}
                  className="px-4 py-2 rounded-md bg-[#080E1D]/88 border border-white/25 text-white font-label text-xs uppercase hover:border-electric-blue cursor-pointer shadow-lg"
                >
                  Skip Intro
                </button>
              </div>
            </div>
          </div>
        )}

        {/* POST-MATCH CEREMONY OVERLAY (Handshakes, Managers Greeting, Win/Loss Reactions, MOTM) */}
        {phase === 'POSTMATCH_CEREMONY' && (
          <div className="pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-between py-6 sm:py-8 px-4">
            <div className="rounded-lg bg-[#080E1D]/88 border border-amber-300/50 px-6 py-2.5 text-center shadow-2xl">
              <div className="font-label text-[11px] text-amber-300 uppercase tracking-[0.26em] font-bold">
                {postMatchStage === 1
                  ? 'POST-MATCH HANDSHAKES & MANAGERS GREETING'
                  : postMatchStage === 2
                  ? stats.userScore === stats.aiScore
                    ? 'FULL TIME • RESPECTFUL DRAW'
                    : stats.userScore > stats.aiScore
                    ? `${userClub.name.toUpperCase()} VICTORY CELEBRATION`
                    : `${aiDisplayName.toUpperCase()} VICTORY CELEBRATION`
                  : 'OFFICIAL PLAYER OF THE MATCH'}
              </div>
              <div className="font-display text-2xl sm:text-3xl italic uppercase text-white tabular-nums mt-0.5">
                {userClub.shortCode} {stats.userScore} – {stats.aiScore} {aiDisplayShort}
              </div>
            </div>

            {postMatchStage === 3 && motmInfo && (
              <div className="mt-auto mb-3 w-full max-w-md rounded-xl bg-[#080E1D]/92 border-2 border-amber-300/75 px-5 py-3.5 flex items-center justify-between gap-4 shadow-2xl">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-12 h-12 rounded-lg border border-white/40 flex items-center justify-center font-mono font-bold text-xl shrink-0"
                    style={{
                      backgroundColor: motmInfo.clubColor,
                      color: motmInfo.clubColor === '#F8FAFC' || motmInfo.clubColor === '#FFFFFF' ? '#0F172A' : '#FFFFFF',
                    }}
                  >
                    {motmInfo.number}
                  </div>
                  <div className="min-w-0">
                    <div className="font-label text-[10px] font-bold uppercase tracking-[0.24em] text-amber-300">
                      PLAYER OF THE MATCH
                    </div>
                    <div className="font-display text-xl italic uppercase text-white truncate">
                      {motmInfo.name}
                    </div>
                    <div className="font-label text-[11px] text-metallic-silver uppercase">
                      {motmInfo.clubName} · {motmInfo.goals}G {motmInfo.assists}A
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums">{motmInfo.rating}</div>
                  <div className="font-label text-[10px] text-metallic-silver uppercase">Rating</div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={finishPostMatchCeremony}
              className="px-4 py-2 rounded-md bg-[#080E1D]/88 border border-white/25 text-white font-label text-xs uppercase hover:border-amber-300 cursor-pointer shadow-lg"
            >
              Skip to Stats
            </button>
          </div>
        )}

        {/* Minimal Shot Power Bar */}
        {shotCharge > 0 && (phase === 'LIVE' || phase === 'SET_PIECE') && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 w-32 h-2 rounded-full bg-[#080E1D]/88 border border-white/15 overflow-hidden shadow-md">
            <div
              className={`h-full transition-colors ${shotCharge > 0.78 ? 'bg-card-red' : 'bg-electric-blue'}`}
              style={{ width: `${shotCharge * 100}%` }}
            />
          </div>
        )}

        {/* Transient Signature Move Toast (Bicycle Kick / Knuckleball / Nutmeg / Chip / Volley) */}
        {shotStyleToast && phase === 'LIVE' && (
          <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-md bg-[#080E1D]/90 border border-electric-blue/70 font-display text-sm uppercase italic text-electric-blue shadow-lg">
            {shotStyleToast}
          </div>
        )}

        {/* Non-Intrusive Sideline / Confrontation / Card Cutaway Lower-Third (Skippable!) */}
        {cutawayTag && (phase === 'LIVE' || phase === 'SET_PIECE') && (
          <div className="pointer-events-auto fixed top-16 left-[max(12px,env(safe-area-inset-left))] z-30 max-w-sm rounded-lg bg-[#080E1D]/92 border-l-4 border-amber-400 px-3.5 py-2.5 shadow-2xl flex items-center gap-3">
            <div className="min-w-0">
              <div className="font-label text-[10px] font-bold uppercase text-amber-300 tracking-wider">
                {cutawayTag.title}
              </div>
              <div className="font-body text-xs text-white/90">{cutawayTag.subtitle}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                simRef.current.cutawayTimer = 0;
                simRef.current.cutawayMode = 'NONE';
                setCutawayTag(null);
              }}
              className="px-2.5 py-1 rounded border border-white/25 text-[10px] font-label uppercase text-white hover:border-amber-300 shrink-0 cursor-pointer"
            >
              Skip
            </button>
          </div>
        )}

        {/* VAR BROADCAST OVERLAY */}
        {phase === 'VAR_REVIEW' && varUi && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[86%] max-w-sm rounded-lg bg-[#080E1D]/92 border border-amber-400/70 px-5 py-3 flex flex-col items-center gap-1 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-300">
              <span className="material-symbols-outlined text-xl" aria-hidden="true">gavel</span>
              <span className="font-display text-base uppercase tracking-wider">VAR Review</span>
            </div>
            <div className="font-label text-xs uppercase tracking-wider text-white">
              {varUi.verdict === 'CHECKING'
                ? `Checking ${varUi.scorerName}...`
                : varUi.verdict === 'OFFSIDE'
                ? 'GOAL DISALLOWED — OFFSIDE'
                : 'GOAL CONFIRMED'}
            </div>
          </div>
        )}

        {/* SLOW-MO 3D GOAL REPLAY & CELEBRATION OVERLAY */}
        {(phase === 'GOAL_REPLAY' || phase === 'GOAL_CELEBRATION') && goalScorerOverlay && (
          <>
            <div className="pointer-events-auto fixed top-14 left-[max(12px,env(safe-area-inset-left))] z-30 flex items-center gap-2">
              {phase === 'GOAL_REPLAY' && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.stopReplayAnnouncer();
                    setReplayCaption(null);
                    simRef.current.replayTimer = 0;
                  }}
                  className="px-3 py-1.5 rounded-md bg-[#080E1D]/88 border border-white/15 text-white font-label text-xs uppercase hover:border-electric-blue cursor-pointer"
                >
                  Skip Replay
                </button>
              )}
              {phase === 'GOAL_CELEBRATION' && hasReplaySaved && (
                <button
                  type="button"
                  onClick={handleWatchInstantReplay}
                  className="px-3 py-1.5 rounded-md bg-[#080E1D]/88 border border-amber-400/60 text-amber-200 font-label text-xs uppercase hover:border-amber-300 cursor-pointer flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-sm" aria-hidden="true">replay</span>
                  <span>Watch Replay</span>
                </button>
              )}
            </div>

            <div className="absolute bottom-3 sm:bottom-6 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-lg rounded-lg bg-[#080E1D]/92 border border-electric-blue/70 px-4 sm:px-5 py-2.5 sm:py-3.5 flex items-center justify-between gap-4 shadow-2xl">
              <div>
                <div className="font-label text-[11px] text-amber-300 uppercase tracking-wider font-bold">
                  {phase === 'GOAL_REPLAY' && replayCaption
                    ? `${replayCaption.toUpperCase()} · REPLAY`
                    : `${GOAL_BANNER_PRIMARY} · ${GOAL_BANNER_SECONDARY}`}
                </div>
                <div className="font-display text-xl sm:text-2xl italic uppercase text-white">
                  #{goalScorerOverlay.number} {goalScorerOverlay.scorerName} ({goalScorerOverlay.minute}&apos;)
                </div>
                <div className="font-label text-[11px] text-metallic-silver uppercase">
                  {goalScorerOverlay.clubName} · {stats.userScore} – {stats.aiScore}
                </div>
              </div>
              <span className="font-display text-2xl sm:text-3xl italic text-electric-blue shrink-0">
                {phase === 'GOAL_REPLAY' ? 'REPLAY' : 'GOAL!'}
              </span>
            </div>
          </>
        )}

        {/* TRANSIENT REFEREE EVENT BANNER (HALFTIME / SET PIECE / OFFSIDE / CARDS / SUBS) */}
        {bannerText && phase !== 'GOAL_REPLAY' && phase !== 'GOAL_CELEBRATION' && phase !== 'VAR_REVIEW' && phase !== 'INTRO' && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 rounded-md bg-[#080E1D]/88 border border-white/15 px-5 py-2 text-center shadow-lg">
            <div className="font-display text-base sm:text-lg uppercase italic text-white">
              {bannerText.title}
            </div>
            <div className="font-label text-xs uppercase tracking-wider text-electric-blue">
              {bannerText.subtitle}
            </div>
          </div>
        )}

        {/* FULL TIME MATCH REPORT MODAL */}
        {phase === 'FULLTIME' && (
          <div className="pointer-events-auto absolute inset-0 z-40 bg-[#080E1D]/92 flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full max-w-xl rounded-xl bg-[#191F2F] border border-white/15 p-4 sm:p-6 flex flex-col gap-3 sm:gap-5 my-auto shadow-2xl">
              <div className="text-center flex flex-col gap-1">
                <span className="font-label text-xs text-electric-blue uppercase tracking-widest">
                  Full Time · {stadium.name} · IKFC 2027
                </span>
                <div className="flex items-center justify-center gap-6 py-2">
                  <div className="text-right">
                    <div className="font-display text-xl uppercase text-white">{userClub.name}</div>
                  </div>
                  <div className="px-5 py-2 rounded-lg bg-[#080E1D] border border-white/12 font-mono text-3xl text-electric-blue tabular-nums">
                    {stats.userScore} – {stats.aiScore}
                  </div>
                  <div className="text-left">
                    <div className="font-display text-xl uppercase text-white">{aiDisplayName}</div>
                  </div>
                </div>
              </div>

              {motmInfo && (
                <div className="rounded-lg bg-gradient-to-r from-amber-500/15 via-[#151B2B] to-amber-500/10 border border-amber-300/45 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-md border border-white/40 flex items-center justify-center font-mono font-bold text-base shrink-0"
                      style={{
                        backgroundColor: motmInfo.clubColor,
                        color: motmInfo.clubColor === '#F8FAFC' || motmInfo.clubColor === '#FFFFFF' ? '#0F172A' : '#FFFFFF',
                      }}
                    >
                      {motmInfo.number}
                    </div>
                    <div className="min-w-0">
                      <div className="font-label text-[10px] font-bold uppercase tracking-[0.22em] text-amber-300">
                        Player of the Match
                      </div>
                      <div className="font-display text-base sm:text-lg italic uppercase text-white truncate">
                        {motmInfo.name} · {motmInfo.goals}G {motmInfo.assists}A
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xl font-bold text-amber-300 tabular-nums">{motmInfo.rating}</div>
                    <div className="font-label text-[9px] text-metallic-silver uppercase">Rating</div>
                  </div>
                </div>
              )}

              <div className="rounded-lg bg-[#151B2B] border border-white/10 p-4 flex flex-col gap-2 text-sm">
                {[
                  { label: 'Possession', left: `${userPossPct}%`, right: `${aiPossPct}%` },
                  {
                    label: 'Shots (On Target)',
                    left: `${stats.userShots} (${stats.userOnTarget})`,
                    right: `${stats.aiShots} (${stats.aiOnTarget})`,
                  },
                  { label: 'Passes Completed', left: stats.userPasses, right: stats.aiPasses },
                  { label: 'Corners', left: stats.userCorners, right: stats.aiCorners },
                  { label: 'Tackles / Fouls', left: `${stats.userTackles} / ${stats.userFouls}`, right: `${stats.aiTackles} / ${stats.aiFouls}` },
                  { label: 'Cards (Yellow / Red)', left: `${stats.userYellowCards}Y / ${stats.userRedCards}R`, right: `${stats.aiYellowCards}Y / ${stats.aiRedCards}R` },
                  { label: 'VAR Checks / Offsides', left: stats.varChecks, right: stats.offsides },
                ].map((row) => (
                  <div key={row.label} className="grid grid-cols-3 items-center text-center">
                    <span className="font-mono text-white tabular-nums text-left">{row.left}</span>
                    <span className="font-label text-xs text-dark-on-surface-variant uppercase">{row.label}</span>
                    <span className="font-mono text-white tabular-nums text-right">{row.right}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleWatchCeremonyAgain}
                  className="px-4 py-3 rounded-lg bg-amber-500/15 border border-amber-300/55 text-amber-200 font-label text-xs uppercase hover:bg-amber-500/25 cursor-pointer flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-base" aria-hidden="true">emoji_events</span>
                  <span>Ceremony</span>
                </button>
                {hasReplaySaved && (
                  <button
                    type="button"
                    onClick={handleWatchInstantReplay}
                    className="px-4 py-3 rounded-lg bg-amber-500/20 border border-amber-400/60 text-amber-200 font-label text-xs uppercase hover:bg-amber-500/30 cursor-pointer flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-base" aria-hidden="true">replay</span>
                    <span>Watch Replay</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onExitToMenu}
                  className="px-5 py-3 rounded-lg bg-[#242A3A] border border-white/12 text-white font-label text-sm uppercase hover:border-electric-blue cursor-pointer"
                >
                  {selection.activeCareerFixtureId ? 'Career Hub' : 'Main Menu'}
                </button>
                {!selection.activeCareerFixtureId && (
                  <button
                    type="button"
                    onClick={initNewMatch}
                    className="flex-1 py-3 rounded-lg bg-electric-blue text-dark-on-primary-container font-headline text-sm uppercase hover:brightness-110 cursor-pointer"
                  >
                    Play Again
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* LANDSCAPE TWO-THUMB MOBILE CONTROLS OVERLAY */}
        {showTouchControls && !settingsOpen && (phase === 'LIVE' || phase === 'KICKOFF' || (phase === 'SET_PIECE' && simRef.current.setPiece?.team === 'user')) && (() => {
          const padScaleClass =
            settings.controlsScale === 'compact'
              ? 'scale-90'
              : settings.controlsScale === 'large'
              ? 'scale-105 sm:scale-110'
              : 'scale-100';
          return (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-end justify-between pl-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))] pb-[max(10px,env(safe-area-inset-bottom))] pt-2 touch-none select-none">
            {/* LEFT: Responsive Virtual Joystick */}
            <div
              onPointerDown={(e) => {
                e.preventDefault();
                handleJoystickStart(e);
              }}
              onPointerMove={handleJoystickMove}
              onPointerUp={handleJoystickEnd}
              onPointerCancel={handleJoystickEnd}
              aria-label="Virtual Movement Joystick"
              className={`pointer-events-auto relative w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 rounded-full bg-[#080E1D]/65 border-2 border-metallic-silver/55 flex items-center justify-center touch-none shadow-lg origin-bottom-left ${padScaleClass}`}
            >
              <div className="absolute inset-2.5 sm:inset-3 rounded-full border border-white/10 pointer-events-none" />
              <div
                style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
                className="w-11 h-11 sm:w-12 sm:h-12 md:w-14 md:h-14 rounded-full bg-electric-blue/90 border-2 border-white shadow-lg pointer-events-none"
              />
            </div>

            {/* RIGHT: 6-Button Football Control Cluster */}
            <div className={`pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2 md:gap-2.5 touch-none origin-bottom-right ${padScaleClass}`}>
              {/* Top Row: SKILL, SPRINT, dedicated PLAYER SWITCH */}
              <div className="flex items-center gap-1.5 sm:gap-2 md:gap-2.5">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    const p = simRef.current.players.find((pl) => pl.id === simRef.current.activeUserId);
                    if (p && simRef.current.phase === 'LIVE') executeSkillMove(p);
                  }}
                  className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full bg-[#191F2F]/85 border-2 border-metallic-silver/60 text-dark-on-surface font-label text-[10px] sm:text-xs font-bold uppercase active:scale-95 cursor-pointer flex items-center justify-center touch-none"
                >
                  Skill
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    simRef.current.touchSprint = true;
                  }}
                  onPointerUp={() => {
                    simRef.current.touchSprint = false;
                  }}
                  onPointerCancel={() => {
                    simRef.current.touchSprint = false;
                  }}
                  onPointerLeave={() => {
                    simRef.current.touchSprint = false;
                  }}
                  className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full bg-[#191F2F]/85 border-2 border-metallic-silver/60 text-dark-on-surface font-label text-[10px] sm:text-xs font-bold uppercase active:scale-95 cursor-pointer flex items-center justify-center touch-none"
                >
                  Sprint
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleManualPlayerSwitch();
                  }}
                  className="px-2.5 sm:px-3.5 md:px-4 h-12 sm:h-14 md:h-16 min-w-[78px] sm:min-w-[92px] md:min-w-[104px] rounded-full bg-[#080E1D]/90 border-2 border-electric-blue text-electric-blue font-label text-[10px] sm:text-xs font-bold uppercase active:scale-95 cursor-pointer flex flex-col items-center justify-center leading-tight shadow-lg touch-none"
                >
                  <span>Player</span>
                  <span>Switch</span>
                </button>
              </div>

              {/* Bottom Row: TACKLE, PASS, SHOOT */}
              <div className="flex items-center gap-1.5 sm:gap-2 md:gap-2.5">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    const p = simRef.current.players.find((pl) => pl.id === simRef.current.activeUserId);
                    if (p && simRef.current.phase === 'LIVE') executeTackle(p);
                  }}
                  className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full bg-[#191F2F]/85 border-2 border-card-yellow/85 text-card-yellow font-label text-[10px] sm:text-xs font-bold uppercase active:scale-95 cursor-pointer flex items-center justify-center touch-none"
                >
                  Tackle
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    const sim = simRef.current;
                    if (sim.phase === 'SET_PIECE' && sim.setPiece?.team === 'user') {
                      const taker = sim.players.find((pl) => pl.id === sim.setPiece?.takerId);
                      if (taker) {
                        sim.ball.ownerId = taker.id;
                        executePass(taker, 1, sim.joystick.dz);
                        sim.setPiece = null;
                        sim.phase = 'LIVE';
                        setPhase('LIVE');
                        setBannerText(null);
                      }
                      return;
                    }
                    const p = sim.players.find((pl) => pl.id === sim.activeUserId);
                    if (!p) return;
                    if (sim.ball.ownerId === p.id) {
                      executePass(p, sim.joystick.dx, sim.joystick.dz);
                    } else {
                      executeHeader(p, false, sim.joystick.dz);
                    }
                  }}
                  className="w-14 h-14 sm:w-16 sm:h-16 md:w-18 md:h-18 rounded-full bg-pitch-green/95 border-2 border-white text-dark-on-primary-container font-label text-xs sm:text-sm font-extrabold uppercase active:scale-95 cursor-pointer flex items-center justify-center shadow-lg touch-none"
                >
                  Pass
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    const sim = simRef.current;
                    if (sim.phase === 'SET_PIECE' && sim.setPiece?.team === 'user') {
                      sim.shootCharging = true;
                      sim.shootChargeVal = 0.42;
                      return;
                    }
                    const p = sim.players.find((pl) => pl.id === sim.activeUserId);
                    if (p && (sim.ball.ownerId === p.id || (!sim.ball.ownerId && sim.ball.y >= 0.25 && distXZ(p.x, p.z, sim.ball.x, sim.ball.z) < 2.65))) {
                      sim.shootCharging = true;
                      sim.shootChargeVal = 0.38;
                    } else if (p && !executeHeader(p, true, sim.joystick.dz)) {
                      executeTackle(p);
                    }
                  }}
                  onPointerUp={() => {
                    const sim = simRef.current;
                    if (sim.shootCharging) {
                      if (sim.phase === 'SET_PIECE' && sim.setPiece?.team === 'user') {
                        const taker = sim.players.find((pl) => pl.id === sim.setPiece?.takerId);
                        if (taker) {
                          sim.ball.ownerId = taker.id;
                          executeShoot(taker, clamp(sim.shootChargeVal, 0.35, 1.0), sim.joystick.dz, true);
                          sim.setPiece = null;
                          sim.phase = 'LIVE';
                          setPhase('LIVE');
                          setBannerText(null);
                        }
                      } else {
                        const p = sim.players.find((pl) => pl.id === sim.activeUserId);
                        if (p) {
                          executeShoot(p, sim.shootChargeVal, sim.joystick.dz);
                        }
                      }
                      sim.shootCharging = false;
                      sim.shootChargeVal = 0;
                      setShotCharge(0);
                    }
                  }}
                  onPointerCancel={() => {
                    simRef.current.shootCharging = false;
                    simRef.current.shootChargeVal = 0;
                    setShotCharge(0);
                  }}
                  className="w-14 h-14 sm:w-16 sm:h-16 md:w-18 md:h-18 rounded-full bg-electric-blue border-2 border-white text-dark-on-primary-container font-label text-xs sm:text-sm font-extrabold uppercase active:scale-95 cursor-pointer flex items-center justify-center shadow-lg touch-none"
                >
                  Shoot
                </button>
              </div>
            </div>
          </div>
          );
        })()}
      </div>

      {/* COMPACT ANIMATED SETTINGS PANEL (HIDDEN UNTIL SETTINGS ICON IS TAPPED) */}
      <MatchSettingsPanel
        open={settingsOpen}
        isPaused={manualPaused || phase === 'PAUSED'}
        settings={settings}
        cameraMode={cameraMode}
        weatherOverride={selection.weatherOverride ?? 'auto'}
        benchPlayers={benchPlayers}
        hasReplayAvailable={hasReplaySaved}
        onClose={handleCloseSettings}
        onPauseMatch={handlePauseMatch}
        onResumeMatch={handleResumeMatch}
        onWatchInstantReplay={handleWatchInstantReplay}
        onUpdateSettings={onUpdateSettings}
        onChangeCameraMode={setCameraMode}
        onChangeWeather={(weather) => onUpdateSelection({ weatherOverride: weather })}
        onMakeSubstitution={handleMakeSubstitution}
        onToggleSound={onToggleSound}
        onExitToMenu={onExitToMenu}
      />
    </div>
  );
};
