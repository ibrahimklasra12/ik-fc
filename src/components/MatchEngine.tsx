import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CLUBS, PLAYERS, STADIUMS } from '../data/gameData';
import { BallRig, BALL_RADIUS, createMatchBall, updateBallVisual } from '../three/ballModel';
import { loadPlayerAssets } from '../three/playerAssetLoader';
import {
  ActiveIndicatorHandle,
  animatePlayerRig,
  createActivePlayerIndicator,
  createFootballerRig,
  createRefereeRig,
  PlayerRig,
} from '../three/playerModel';
import { afterSoftwareDraw, createStadiumRenderer } from '../three/rendererSetup';
import {
  buildStadium3D,
  GOAL_HALF_W,
  GOAL_HEIGHT,
  PITCH_HALF_X,
  PITCH_HALF_Z,
  StadiumHandle,
} from '../three/stadiumBuilder';
import { GameSettings, MatchSelection, PlayerProfile } from '../types/game';
import { requestLandscapeOrientation } from '../hooks/useLandscapeOrientation';
import { soundFx } from '../utils/soundFx';
import { MatchCameraMode, MatchSettingsPanel } from './MatchSettingsPanel';

interface MatchEngineProps {
  selection: MatchSelection;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onExitToMenu: () => void;
  onToggleSound: () => void;
}

type MatchPhase =
  | 'KICKOFF'
  | 'LIVE'
  | 'SET_PIECE'
  | 'PAUSED'
  | 'VAR_REVIEW'
  | 'GOAL_CELEBRATION'
  | 'GOAL_REPLAY'
  | 'HALFTIME'
  | 'FULLTIME';

type CameraMode = MatchCameraMode;

interface SetPieceState {
  type: 'FREE_KICK' | 'PENALTY';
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
  tackleTimer: number;
  stunTimer: number;
  kickTimer: number;
  lastKickWasPass: boolean;
  headerTimer: number;
  diveDir: number;
  diveTimer: number;
  phaseOffset: number;
  signatureCelebration: string;
}

interface ReplayFrame {
  ballX: number;
  ballY: number;
  ballZ: number;
  players: {
    x: number;
    z: number;
    yaw: number;
    speed: number;
    kickTimer: number;
    lastKickWasPass: boolean;
    headerTimer: number;
    diveDir: number;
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
  userPossessionTicks: number;
  aiPossessionTicks: number;
  varChecks: number;
  offsides: number;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3();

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

function buildTeamEntities(
  clubId: 'real_madrid' | 'fc_barcelona',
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
      tackleTimer: 0,
      stunTimer: 0,
      kickTimer: 0,
      lastKickWasPass: true,
      headerTimer: 0,
      diveDir: 0,
      diveTimer: 0,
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

  const userClub = CLUBS[selection.userClub];
  const aiClubId = selection.userClub === 'real_madrid' ? 'fc_barcelona' : 'real_madrid';
  const aiClub = CLUBS[aiClubId];
  const stadium = STADIUMS.find((s) => s.id === selection.stadiumId) ?? STADIUMS[0];

  const [phase, setPhase] = useState<MatchPhase>('KICKOFF');
  const [cameraMode, setCameraMode] = useState<CameraMode>('TV_BROADCAST');
  const [matchMinute, setMatchMinute] = useState<number>(0);
  const [shotCharge, setShotCharge] = useState<number>(0);
  const [webglLost, setWebglLost] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [manualPaused, setManualPaused] = useState<boolean>(false);
  const preSettingsPhaseRef = useRef<MatchPhase>('LIVE');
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
    phase: 'KICKOFF' as MatchPhase,
    cameraMode: 'TV_BROADCAST' as CameraMode,
    half: 1 as 1 | 2,
    elapsedHalfSec: 0,
    phaseTimer: 1.35,
    players: [] as SimPlayer[],
    activeUserId: '',
    lastSwitchPressTime: 0,
    switchCycleIndex: 0,
    referee: { x: 0, z: -12, vx: 0, vz: 0, yaw: 0 },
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
    goalScorerId: '' as string,
    goalCelebrationType: 'slide' as 'siuuu' | 'skyward' | 'slide',
    goalCelebrationTime: 0,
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
      userPossessionTicks: 1,
      aiPossessionTicks: 1,
      varChecks: 0,
      offsides: 0,
    } as MatchStats,
    aiDecisionCooldown: 0.25,
    userMateDecisionCooldown: 0.35,
    frameCounter: 0,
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
  }, []);

  useEffect(() => {
    simRef.current.cameraMode = cameraMode;
  }, [cameraMode]);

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

      const starter =
        sim.players.find((p) => p.team === 'user' && p.profileId === selection.captainId) ??
        sim.players.find((p) => p.team === 'user' && p.profileId === 'ronaldo') ??
        userPlayers[userPlayers.length - 1];
      sim.activeUserId = starter.id;
      sim.switchCycleIndex = 0;
    },
    [aiClubId, selection.captainId, selection.formation, selection.userClub]
  );

  const initNewMatch = useCallback(() => {
    const sim = simRef.current;
    sim.half = 1;
    sim.elapsedHalfSec = 0;
    sim.phase = 'KICKOFF';
    sim.phaseTimer = 1.35;
    sim.replayBuffer = [];
    sim.varCtx = null;
    sim.crowdExcitement = 0;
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
      userPossessionTicks: 1,
      aiPossessionTicks: 1,
      varChecks: 0,
      offsides: 0,
    };
    resetPositions('user');
    setStats({ ...sim.stats });
    setMatchMinute(0);
    setPhase('KICKOFF');
    setManualPaused(false);
    setSettingsOpen(false);
    setVarUi(null);
    setGoalScorerOverlay(null);
    setBannerText(null);
    soundFx.playWhistle(true);
  }, [resetPositions]);

  useEffect(() => {
    initNewMatch();
  }, [initNewMatch]);

  // STRICT MANUAL PLAYER SWITCHING — ONLY called when user presses PLAYER SWITCH button or Q key
  const handleManualPlayerSwitch = useCallback(() => {
    const sim = simRef.current;
    const outfield = sim.players.filter((p) => p.team === 'user' && p.role !== 'GK');
    if (outfield.length === 0) return;

    const now = performance.now();
    // Rank candidates by suitability:
    // 1. User teammate currently carrying the ball (if not already controlled)
    // 2. Proximity to the ball
    const candidates = [...outfield].sort((a, b) => {
      const aHasBall = sim.ball.ownerId === a.id ? -1000 : 0;
      const bHasBall = sim.ball.ownerId === b.id ? -1000 : 0;
      if (aHasBall !== bHasBall) return aHasBall - bHasBall;
      return distXZ(a.x, a.z, sim.ball.x, sim.ball.z) - distXZ(b.x, b.z, sim.ball.x, sim.ball.z);
    });

    // Exclude currently active player so every press ALWAYS switches to another suitable teammate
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
    sim.shootCharging = false;
    sim.shootChargeVal = 0;
    setShotCharge(0);
    soundFx.playClick();
  }, []);

  const executePass = useCallback((actor: SimPlayer, inputDx: number, inputDz: number) => {
    const sim = simRef.current;
    if (sim.ball.ownerId !== actor.id) return;

    const teammates = sim.players.filter((p) => p.team === actor.team && p.id !== actor.id);
    const aimX = Math.hypot(inputDx, inputDz) > 0.2 ? inputDx : Math.sin(actor.yaw);
    const aimZ = Math.hypot(inputDx, inputDz) > 0.2 ? inputDz : Math.cos(actor.yaw);
    const aimYaw = Math.atan2(aimX, aimZ);

    let bestTarget: SimPlayer | null = null;
    let bestScore = -Infinity;

    for (const mate of teammates) {
      const d = distXZ(actor.x, actor.z, mate.x, mate.z);
      if (d < 3.5) continue;
      const ang = Math.atan2(mate.x - actor.x, mate.z - actor.z);
      let diff = Math.abs(ang - aimYaw);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      const score = (Math.PI - diff) * 14 - d * 0.24 + (mate.role === 'GK' ? -12 : 3);
      if (score > bestScore) {
        bestScore = score;
        bestTarget = mate;
      }
    }

    const oppDefs = sim.players
      .filter((p) => p.team !== actor.team)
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

    const tx = bestTarget ? bestTarget.x + bestTarget.vx * 0.28 : actor.x + aimX * 18;
    const tz = bestTarget ? bestTarget.z + bestTarget.vz * 0.28 : actor.z + aimZ * 18;
    const passDist = distXZ(actor.x, actor.z, tx, tz);
    const speed = clamp(16 + passDist * 0.68, 17, 32);
    const dirX = (tx - actor.x) / Math.max(0.1, passDist);
    const dirZ = (tz - actor.z) / Math.max(0.1, passDist);

    actor.yaw = Math.atan2(dirX, dirZ);
    actor.targetYaw = actor.yaw;
    actor.kickTimer = 0.32;
    actor.lastKickWasPass = true;

    sim.ball.ownerId = null;
    sim.ball.pickupCooldown = 0.18;
    sim.ball.vx = dirX * speed;
    sim.ball.vz = dirZ * speed;
    sim.ball.vy = passDist > 24 ? 5.2 : 1.1;
    sim.ball.lastTouchTeam = actor.team;
    sim.ball.lastTouchPlayerId = actor.id;

    // IMPORTANT: Never auto-switch activeUserId on pass! Player keeps controlling their selected footballer.
    if (actor.team === 'user') {
      sim.stats.userPasses += 1;
    } else {
      sim.stats.aiPasses += 1;
    }

    soundFx.playKick(0.45);
  }, []);

  const executeShoot = useCallback((actor: SimPlayer, power: number, aimDz: number) => {
    const sim = simRef.current;
    if (sim.ball.ownerId !== actor.id) return;

    const isRonaldo = actor.profileId === 'ronaldo';
    const targetGoalX = actor.team === 'user' ? PITCH_HALF_X + 1.2 : -PITCH_HALF_X - 1.2;
    const aimOffset = clamp(aimDz, -1, 1) * (GOAL_HALF_W - 0.32);
    const jitter = (Math.random() - 0.5) * (1 - actor.sho / 118) * (isRonaldo ? 2.1 : 3.3);
    const targetZ = clamp(aimOffset + jitter, -GOAL_HALF_W - 1.0, GOAL_HALF_W + 1.0);

    const dx = targetGoalX - actor.x;
    const dz = targetZ - actor.z;
    const d = Math.hypot(dx, dz);
    const speed = (isRonaldo ? 27.5 : 24) + power * (isRonaldo ? 18.5 : 17) + (actor.sho - 75) * 0.16;

    actor.yaw = Math.atan2(dx, dz);
    actor.targetYaw = actor.yaw;
    actor.kickTimer = 0.36;
    actor.lastKickWasPass = false;

    sim.ball.ownerId = null;
    sim.ball.pickupCooldown = 0.22;
    sim.ball.pendingOffsideReceiverId = null;
    sim.ball.vx = (dx / d) * speed;
    sim.ball.vz = (dz / d) * speed;
    sim.ball.vy = (isRonaldo ? 3.2 : 2.6) + power * 4.5;
    sim.ball.knuckleDip = isRonaldo && power > 0.65 ? 9.5 * power : 0;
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
    if (oppGk && d < 32 && Math.abs(targetZ) <= GOAL_HALF_W + 1) {
      oppGk.diveDir = targetZ > oppGk.z ? 1 : -1;
      oppGk.diveTimer = 0.48;
    }

    soundFx.playKick(0.7 + power * 0.3);
  }, []);

  const executeHeader = useCallback((actor: SimPlayer, isShot: boolean, aimDz: number) => {
    const sim = simRef.current;
    if (actor.headerTimer > 0 || actor.stunTimer > 0) return false;
    const dBall = distXZ(actor.x, actor.z, sim.ball.x, sim.ball.z);
    if (sim.ball.ownerId || sim.ball.y < 0.78 || sim.ball.y > 2.85 || dBall > 2.6) {
      return false;
    }

    const isRonaldo = actor.profileId === 'ronaldo';
    actor.headerTimer = 0.46;
    sim.ball.ownerId = null;
    sim.ball.pickupCooldown = 0.24;
    sim.ball.pendingOffsideReceiverId = null;
    sim.ball.knuckleDip = 0;
    sim.ball.lastTouchTeam = actor.team;
    sim.ball.lastTouchPlayerId = actor.id;

    if (isShot) {
      const targetGoalX = actor.team === 'user' ? PITCH_HALF_X + 1.0 : -PITCH_HALF_X - 1.0;
      const targetZ = clamp(aimDz * (GOAL_HALF_W - 0.4), -GOAL_HALF_W + 0.3, GOAL_HALF_W - 0.3);
      const dx = targetGoalX - actor.x;
      const dz = targetZ - actor.z;
      const d = Math.max(0.1, Math.hypot(dx, dz));
      const spd = isRonaldo ? 26.5 : 22;
      actor.yaw = Math.atan2(dx, dz);
      actor.targetYaw = actor.yaw;
      sim.ball.vx = (dx / d) * spd;
      sim.ball.vz = (dz / d) * spd;
      sim.ball.vy = -1.4;
      if (actor.team === 'user') {
        sim.stats.userShots += 1;
        sim.stats.userOnTarget += 1;
      } else {
        sim.stats.aiShots += 1;
        sim.stats.aiOnTarget += 1;
      }
      const oppGk = sim.players.find((p) => p.team !== actor.team && p.role === 'GK');
      if (oppGk && d < 28) {
        oppGk.diveDir = targetZ > oppGk.z ? 1 : -1;
        oppGk.diveTimer = 0.48;
      }
    } else {
      const dirX = actor.team === 'user' ? 1 : -1;
      const dirZ = clamp(aimDz, -0.7, 0.7);
      const n = Math.hypot(dirX, dirZ);
      sim.ball.vx = (dirX / n) * 19;
      sim.ball.vz = (dirZ / n) * 19;
      sim.ball.vy = 1.6;
      if (actor.team === 'user') sim.stats.userPasses += 1;
      else sim.stats.aiPasses += 1;
    }

    soundFx.playHeaderThud();
    return true;
  }, []);

  const executeTackle = useCallback(
    (actor: SimPlayer) => {
      const sim = simRef.current;
      if (actor.tackleTimer > 0 || actor.stunTimer > 0) return;
      actor.tackleTimer = 0.34;
      const lungeSpeed = stadium.weather === 'rain_night' ? 14.5 : 12.2;
      actor.vx = Math.sin(actor.yaw) * lungeSpeed;
      actor.vz = Math.cos(actor.yaw) * lungeSpeed;
      if (actor.team === 'user') sim.stats.userTackles += 1;
      else sim.stats.aiTackles += 1;
      soundFx.playKick(0.32);
    },
    [stadium.weather]
  );

  const executeSkillMove = useCallback((actor: SimPlayer) => {
    if (actor.skillTimer > 0 || actor.stamina < 14) return;
    actor.skillTimer = 0.42;
    actor.stamina = Math.max(0, actor.stamina - 14);
    soundFx.playClick();
  }, []);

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
            ? 'TELE_WIDE'
            : prev === 'TELE_WIDE'
            ? 'SIDELINE_LOW'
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
        } else if (!executeHeader(activePlayer, true, dz)) {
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
            executeShoot(taker, clamp(sim.shootChargeVal, 0.55, 1.0), dz);
            sim.setPiece = null;
            sim.phase = 'LIVE';
            setPhase('LIVE');
            setBannerText(null);
          }
        } else {
          const activePlayer = sim.players.find((p) => p.id === sim.activeUserId);
          if (activePlayer && sim.ball.ownerId === activePlayer.id) {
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
      0.4,
      450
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
      stadium.weather,
      settings.graphicsQuality
    );
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const stadiumHandle: StadiumHandle = buildStadium3D(
      scene,
      stadium,
      maxAnisotropy,
      isSoftwareGl,
      settings.graphicsQuality
    );
    const ballRig: BallRig = createMatchBall(maxAnisotropy);
    scene.add(ballRig.group);

    // Active Player 3D Indicator (glowing overhead triangle + foot ring + floating nameplate)
    const activeIndicator: ActiveIndicatorHandle = createActivePlayerIndicator();
    scene.add(activeIndicator.group);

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

    loadPlayerAssets()
      .then((assets) => {
        if (disposed) return;
        cachedAssets = assets;
        for (const p of simRef.current.players) {
          const clubId = p.team === 'user' ? selection.userClub : aiClubId;
          const kitVariant = p.team === 'user' ? selection.homeKit : 'home';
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
          rig.root.position.set(p.x, 0, p.z);
          rig.root.rotation.y = p.yaw;
          scene.add(rig.root);
          playerRigMap.set(p.id, rig);
        }

        refRig = createRefereeRig(assets, maxAnisotropy);
        refRig.root.position.set(simRef.current.referee.x, 0, simRef.current.referee.z);
        scene.add(refRig.root);

        if (!isSoftwareGl) {
          renderer.compile(scene, camera);
        }
      })
      .catch((err) => {
        console.error('Failed to load 3D player GLB assets:', err);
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
        Math.round((sim.elapsedHalfSec / settings.halfDurationSeconds) * 45) + (sim.half === 2 ? 45 : 0),
        1,
        90
      );

      const shouldCheckVar = settings.varEnabled && Math.random() < 0.22;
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

      sim.goalScorerId = scorer.id;
      sim.goalCelebrationType =
        scorer.profileId === 'ronaldo'
          ? 'siuuu'
          : scorer.profileId === 'messi'
          ? 'skyward'
          : 'slide';
      sim.goalCelebrationTime = 0;
      sim.crowdExcitement = 1.0;

      const scoringClub = scoringTeam === 'user' ? userClub : aiClub;
      setGoalScorerOverlay({
        scorerName: scorer.name,
        number: scorer.number,
        celebration: scorer.signatureCelebration,
        clubName: scoringClub.name,
        minute,
      });
      setBannerText({
        title: scorer.profileId === 'ronaldo' ? 'GOAL! CRISTIANO RONALDO • SIUUU!' : `GOAL! ${scorer.shortName.toUpperCase()}`,
        subtitle: `${scorer.signatureCelebration} • ${minute}'`,
        tone: scoringTeam === 'user' ? 'blue' : 'gold',
      });
      soundFx.playGoalHorn();
      if (scorer.profileId === 'ronaldo') {
        soundFx.playSiuuuRoar();
      }

      const celebDur = scorer.profileId === 'ronaldo' ? 2.35 : 1.75;
      if (settings.slowMoReplayEnabled && sim.replayBuffer.length > 20) {
        sim.phase = 'GOAL_CELEBRATION';
        sim.phaseTimer = celebDur;
        sim.replayGoalTeam = scoringTeam;
        setPhase('GOAL_CELEBRATION');
      } else {
        sim.phase = 'GOAL_CELEBRATION';
        sim.phaseTimer = 2.6;
        sim.replayGoalTeam = scoringTeam;
        setPhase('GOAL_CELEBRATION');
      }
    };

    const stepSimulation = (dt: number) => {
      const sim = simRef.current;

      sim.netRipple.left = Math.max(0, sim.netRipple.left - dt * 1.4);
      sim.netRipple.right = Math.max(0, sim.netRipple.right - dt * 1.4);
      sim.crowdExcitement = Math.max(0, sim.crowdExcitement - dt * 0.28);

      if (sim.phase === 'PAUSED' || sim.phase === 'FULLTIME') return;

      if (sim.phase === 'KICKOFF' || sim.phase === 'HALFTIME') {
        sim.phaseTimer -= dt;
        if (sim.phaseTimer <= 0) {
          if (sim.phase === 'HALFTIME') {
            sim.half = 2;
            sim.elapsedHalfSec = 0;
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
            setStats({ ...sim.stats });
            const defTeam = ctx.scorerTeam === 'user' ? 'ai' : 'user';
            sim.ball.ownerId = null;
            sim.ball.vx = 0;
            sim.ball.vy = 0;
            sim.ball.vz = 0;
            sim.ball.x = clamp(ctx.defenderLineX, -PITCH_HALF_X + 12, PITCH_HALF_X - 12);
            sim.ball.z = 0;
            sim.ball.pendingOffsideReceiverId = null;
            const freeKickTaker = sim.players.find((p) => p.team === defTeam && p.role === 'DEF');
            if (freeKickTaker) {
              freeKickTaker.x = sim.ball.x;
              freeKickTaker.z = sim.ball.z;
              sim.ball.ownerId = freeKickTaker.id;
            }
            sim.phase = 'LIVE';
            setPhase('LIVE');
            setBannerText({ title: 'OFFSIDE — NO GOAL', subtitle: 'Free Kick Awarded', tone: 'red' });
            setTimeout(() => setBannerText(null), 1600);
          } else {
            const scorer =
              sim.players.find((p) => p.id === sim.ball.lastTouchPlayerId) ?? sim.players[0];
            const min = clamp(
              Math.round((sim.elapsedHalfSec / settings.halfDurationSeconds) * 45) + (sim.half === 2 ? 45 : 0),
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
        if (sim.phaseTimer <= 0) {
          if (settings.slowMoReplayEnabled && sim.replayBuffer.length > 20) {
            sim.phase = 'GOAL_REPLAY';
            sim.replayPlaybackIdx = Math.max(0, sim.replayBuffer.length - 88);
            sim.replayTimer = 3.6;
            setPhase('GOAL_REPLAY');
          } else {
            setGoalScorerOverlay(null);
            setBannerText(null);
            const kickoffTeam = sim.replayGoalTeam === 'user' ? 'ai' : 'user';
            resetPositions(kickoffTeam);
            sim.phase = 'KICKOFF';
            sim.phaseTimer = 0.9;
            setPhase('KICKOFF');
          }
        }
        return;
      }

      if (sim.phase === 'GOAL_REPLAY') {
        sim.replayTimer -= dt;
        sim.replayPlaybackIdx += dt * 15;
        sim.goalCelebrationTime += dt;
        if (sim.replayTimer <= 0 || sim.replayPlaybackIdx >= sim.replayBuffer.length - 1) {
          setGoalScorerOverlay(null);
          setBannerText(null);
          const kickoffTeam = sim.replayGoalTeam === 'user' ? 'ai' : 'user';
          resetPositions(kickoffTeam);
          sim.phase = 'KICKOFF';
          sim.phaseTimer = 0.9;
          setPhase('KICKOFF');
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
              executeShoot(taker, sp.type === 'PENALTY' ? 0.85 : 0.74, (Math.random() - 0.5) * 1.4);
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
      const computedMinute = clamp(
        Math.floor((sim.elapsedHalfSec / settings.halfDurationSeconds) * 45) + (sim.half === 2 ? 45 : 0),
        0,
        90
      );
      if (sim.frameCounter % 10 === 0) {
        setMatchMinute(computedMinute);
        setStats({ ...sim.stats });
      }

      if (sim.elapsedHalfSec >= settings.halfDurationSeconds) {
        if (sim.half === 1) {
          sim.phase = 'HALFTIME';
          sim.phaseTimer = 2.0;
          setPhase('HALFTIME');
          setBannerText({
            title: 'HALF TIME',
            subtitle: `${userClub.shortCode} ${sim.stats.userScore} – ${sim.stats.aiScore} ${aiClub.shortCode}`,
            tone: 'blue',
          });
          soundFx.playWhistle(true);
          return;
        } else {
          sim.phase = 'FULLTIME';
          setPhase('FULLTIME');
          setStats({ ...sim.stats });
          soundFx.playWhistle(true);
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
        settings.difficulty === 'legendary'
          ? 1.06
          : settings.difficulty === 'world_class'
          ? 0.96
          : 0.84;

      sim.ball.pickupCooldown = Math.max(0, sim.ball.pickupCooldown - dt);
      sim.aiDecisionCooldown = Math.max(0, sim.aiDecisionCooldown - dt);
      sim.userMateDecisionCooldown = Math.max(0, sim.userMateDecisionCooldown - dt);

      // AI closest chaser
      const aiOutfield = sim.players.filter((p) => p.team === 'ai' && p.role !== 'GK');
      let aiChaserId = '';
      let minAiDist = Infinity;
      for (const p of aiOutfield) {
        const d = distXZ(p.x, p.z, sim.ball.x, sim.ball.z);
        if (d < minAiDist) {
          minAiDist = d;
          aiChaserId = p.id;
        }
      }

      // NOTE: ZERO automatic player switching here! User's activeUserId remains fixed until PLAYER SWITCH / Q is pressed.

      // Update players
      for (const p of sim.players) {
        p.skillTimer = Math.max(0, p.skillTimer - dt);
        p.tackleTimer = Math.max(0, p.tackleTimer - dt);
        p.stunTimer = Math.max(0, p.stunTimer - dt);
        p.kickTimer = Math.max(0, p.kickTimer - dt);
        p.headerTimer = Math.max(0, p.headerTimer - dt);
        p.diveTimer = Math.max(0, p.diveTimer - dt);
        if (p.diveTimer <= 0) p.diveDir = 0;

        if (p.stunTimer > 0) {
          p.x = clamp(p.x + p.vx * dt, -PITCH_HALF_X + 0.6, PITCH_HALF_X - 0.6);
          p.z = clamp(p.z + p.vz * dt, -PITCH_HALF_Z + 0.6, PITCH_HALF_Z - 0.6);
          p.vx *= 0.88;
          p.vz *= 0.88;
          continue;
        }

        if (p.tackleTimer > 0) {
          p.x = clamp(p.x + p.vx * dt, -PITCH_HALF_X + 0.6, PITCH_HALF_X - 0.6);
          p.z = clamp(p.z + p.vz * dt, -PITCH_HALF_Z + 0.6, PITCH_HALF_Z - 0.6);
          p.vx *= 0.92;
          p.vz *= 0.92;
          continue;
        }

        const baseSpeed = 6.8 + (p.pac - 65) * 0.09;

        if (p.id === sim.activeUserId) {
          // User controlled footballer
          const sprintBoost = isSprinting && p.stamina > 5 ? 1.32 : 1.0;
          const skillBoost = p.skillTimer > 0 ? 1.36 : 1.0;
          if (isSprinting && inMag > 0.2) {
            p.stamina = Math.max(0, p.stamina - 20 * dt);
          } else {
            p.stamina = Math.min(100, p.stamina + 14 * dt);
          }
          const spd = baseSpeed * sprintBoost * skillBoost;
          p.vx = inX * spd;
          p.vz = inZ * spd;
          if (inMag > 0.12) {
            p.targetYaw = Math.atan2(inX, inZ);
          }
        } else if (p.role === 'GK') {
          const goalX = p.team === 'user' ? -PITCH_HALF_X + 1.8 : PITCH_HALF_X - 1.8;
          const targetZ = clamp(sim.ball.z, -GOAL_HALF_W + 0.5, GOAL_HALF_W - 0.5);
          const dx = goalX - p.x;
          const dz = targetZ - p.z;
          const d = Math.hypot(dx, dz);
          const gkSpeed = 8.4 * (p.team === 'ai' ? diffSpeedMult : 1);
          if (d > 0.25) {
            p.vx = (dx / d) * Math.min(gkSpeed, d * 5);
            p.vz = (dz / d) * Math.min(gkSpeed, d * 5);
            p.targetYaw = p.team === 'user' ? Math.PI / 2 : -Math.PI / 2;
          } else {
            p.vx = 0;
            p.vz = 0;
          }

          if (sim.ball.ownerId === p.id && sim.aiDecisionCooldown <= 0) {
            sim.aiDecisionCooldown = 0.45;
            executePass(p, p.team === 'user' ? 1 : -1, (Math.random() - 0.5) * 0.6);
          }
        } else if (p.team === 'user') {
          // User AI Teammate (when user is controlling someone else, e.g. Ronaldo after passing!)
          if (sim.ball.ownerId === p.id) {
            const goalDirX = PITCH_HALF_X - p.x;
            const goalDirZ = -p.z;
            const gDist = Math.hypot(goalDirX, goalDirZ);
            p.vx = (goalDirX / gDist) * baseSpeed * 0.78;
            p.vz = (goalDirZ / gDist) * baseSpeed * 0.78;
            p.targetYaw = Math.atan2(p.vx, p.vz);

            const nearestOpp = sim.players
              .filter((o) => o.team === 'ai')
              .reduce((minD, o) => Math.min(minD, distXZ(p.x, p.z, o.x, o.z)), Infinity);

            if (sim.userMateDecisionCooldown <= 0) {
              if (p.x > PITCH_HALF_X - 24 && Math.abs(p.z) < 15) {
                sim.userMateDecisionCooldown = 0.65;
                executeShoot(p, 0.62, (Math.random() - 0.5) * 0.6);
              } else if (nearestOpp < 4.5) {
                sim.userMateDecisionCooldown = 0.55;
                const activeP = sim.players.find((u) => u.id === sim.activeUserId);
                if (activeP) {
                  executePass(p, activeP.x - p.x, activeP.z - p.z);
                } else {
                  executePass(p, 1, 0);
                }
              }
            }
          } else {
            const ballRatioX = sim.ball.x / (PITCH_HALF_X * 2);
            const shiftX = ballRatioX * 16 + (sim.ball.ownerId?.startsWith('user') ? 7.5 : -4.5);
            const tx = clamp(p.baseX + shiftX, -PITCH_HALF_X + 4, PITCH_HALF_X - 6);
            const tz = clamp(p.baseZ + sim.ball.z * 0.25, -PITCH_HALF_Z + 2.5, PITCH_HALF_Z - 2.5);
            const dx = tx - p.x;
            const dz = tz - p.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.8) {
              p.vx = (dx / d) * baseSpeed * 0.85;
              p.vz = (dz / d) * baseSpeed * 0.85;
              p.targetYaw = Math.atan2(dx, dz);
            } else {
              p.vx = 0;
              p.vz = 0;
            }
          }
        } else {
          // AI Opponent
          const hasBall = sim.ball.ownerId === p.id;
          if (hasBall) {
            const goalDirX = -PITCH_HALF_X - p.x;
            const goalDirZ = -p.z;
            const gDist = Math.hypot(goalDirX, goalDirZ);
            const spd = baseSpeed * diffSpeedMult * 0.92;
            p.vx = (goalDirX / gDist) * spd;
            p.vz = (goalDirZ / gDist) * spd;
            p.targetYaw = Math.atan2(p.vx, p.vz);

            const nearestDef = sim.players
              .filter((u) => u.team === 'user')
              .reduce((minD, u) => Math.min(minD, distXZ(p.x, p.z, u.x, u.z)), Infinity);

            if (sim.aiDecisionCooldown <= 0) {
              if (p.x < -PITCH_HALF_X + 27 && Math.abs(p.z) < 16) {
                sim.aiDecisionCooldown = 0.6;
                executeShoot(p, 0.55 + Math.random() * 0.35, (Math.random() - 0.5) * 0.9);
              } else if (nearestDef < 5.5 || Math.random() < 0.024) {
                sim.aiDecisionCooldown = 0.48;
                executePass(p, -1, (Math.random() - 0.5) * 0.9);
              }
            }
          } else if (p.id === aiChaserId && (!sim.ball.ownerId || sim.ball.ownerId.startsWith('user'))) {
            const dx = sim.ball.x - p.x;
            const dz = sim.ball.z - p.z;
            const d = Math.hypot(dx, dz);
            const spd = baseSpeed * diffSpeedMult;
            if (d > 0.3) {
              p.vx = (dx / d) * spd;
              p.vz = (dz / d) * spd;
              p.targetYaw = Math.atan2(dx, dz);
            }
            if (
              d < 3.6 &&
              sim.ball.ownerId?.startsWith('user') &&
              sim.aiDecisionCooldown <= 0 &&
              Math.random() < (settings.difficulty === 'legendary' ? 0.14 : 0.07)
            ) {
              sim.aiDecisionCooldown = 0.9;
              executeTackle(p);
            }
          } else {
            const ballRatioX = sim.ball.x / (PITCH_HALF_X * 2);
            const shiftX = ballRatioX * 16 + (sim.ball.ownerId?.startsWith('ai') ? -7.5 : 4.5);
            const tx = clamp(p.baseX + shiftX, -PITCH_HALF_X + 6, PITCH_HALF_X - 4);
            const tz = clamp(p.baseZ + sim.ball.z * 0.28, -PITCH_HALF_Z + 2.5, PITCH_HALF_Z - 2.5);
            const dx = tx - p.x;
            const dz = tz - p.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.8) {
              p.vx = (dx / d) * baseSpeed * 0.85 * diffSpeedMult;
              p.vz = (dz / d) * baseSpeed * 0.85 * diffSpeedMult;
              p.targetYaw = Math.atan2(dx, dz);
            } else {
              p.vx = 0;
              p.vz = 0;
            }
          }
        }

        const prevYaw = p.yaw;
        p.yaw = dampAngle(p.yaw, p.targetYaw, p.id === sim.activeUserId ? 14 : 10, dt);
        p.turnRate = wrapPi(p.yaw - prevYaw) / Math.max(0.001, dt);

        p.x = clamp(p.x + p.vx * dt, -PITCH_HALF_X + 0.6, PITCH_HALF_X - 0.6);
        p.z = clamp(p.z + p.vz * dt, -PITCH_HALF_Z + 0.6, PITCH_HALF_Z - 0.6);
      }

      // Referee positioning
      const refTargetX = clamp(sim.ball.x * 0.65, -36, 36);
      const refTargetZ = clamp(sim.ball.z * 0.55 - 10, -28, 28);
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

      // Ball 3D physics, tackles & fouls
      const b = sim.ball;
      if (b.ownerId) {
        const owner = sim.players.find((p) => p.id === b.ownerId);
        if (owner) {
          const ownerSpd = Math.hypot(owner.vx, owner.vz);
          const stridePhase = sim.frameCounter * 0.28 + owner.phaseOffset;
          const strideTap = ownerSpd > 0.5 ? Math.abs(Math.sin(stridePhase)) * 0.22 : 0;
          const footWeave = ownerSpd > 0.5 ? Math.sin(stridePhase) * 0.14 : 0.1;
          const fwdX = Math.sin(owner.yaw);
          const fwdZ = Math.cos(owner.yaw);
          const rightX = Math.cos(owner.yaw);
          const rightZ = -Math.sin(owner.yaw);
          b.x = owner.x + fwdX * (0.76 + strideTap) + rightX * footWeave;
          b.z = owner.z + fwdZ * (0.76 + strideTap) + rightZ * footWeave;
          b.y = 0;
          b.vx = owner.vx;
          b.vz = owner.vz;
          b.vy = 0;
          b.knuckleDip = 0;
          if (owner.team === 'user') sim.stats.userPossessionTicks += 1;
          else sim.stats.aiPossessionTicks += 1;

          for (const opp of sim.players) {
            if (opp.team !== owner.team && opp.stunTimer <= 0 && owner.skillTimer <= 0) {
              const distToBall = distXZ(opp.x, opp.z, b.x, b.z);
              const distToOwner = distXZ(opp.x, opp.z, owner.x, owner.z);

              // Foul detection: reckless tackle hits player body directly before ball -> triggers Free Kick or Penalty
              if (opp.tackleTimer > 0.14 && distToOwner < 0.88 && distToBall > 1.15) {
                if (opp.team === 'user') sim.stats.userFouls += 1;
                else sim.stats.aiFouls += 1;
                setStats({ ...sim.stats });
                opp.tackleTimer = 0;
                opp.stunTimer = 0.95;

                const attackerIsUser = owner.team === 'user';
                const inOpponentBox = attackerIsUser
                  ? owner.x > PITCH_HALF_X - 16.5 && Math.abs(owner.z) < 20.16
                  : owner.x < -PITCH_HALF_X + 16.5 && Math.abs(owner.z) < 20.16;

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

                // Position defensive wall / clear penalty box
                const defenders = sim.players.filter((p) => p.team !== owner.team && p.role !== 'GK');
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
                soundFx.playWhistle(true);
                setBannerText({
                  title: spType === 'PENALTY' ? 'PENALTY' : 'FREE KICK',
                  subtitle: preferredTaker.shortName,
                  tone: 'red',
                });
                break;
              }

              const stealRadius = opp.tackleTimer > 0 ? 1.85 : 1.05;
              if (distToBall < stealRadius && b.pickupCooldown <= 0) {
                b.ownerId = opp.id;
                b.pickupCooldown = 0.25;
                b.lastTouchTeam = opp.team;
                b.lastTouchPlayerId = opp.id;
                owner.stunTimer = 0.35;
                soundFx.playKick(0.35);
                // Strictly NO automatic switching on steal!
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
          b.vy -= (21 + b.knuckleDip) * dt;
          if (b.y <= 0) {
            b.y = 0;
            b.knuckleDip = 0;
            b.vy = Math.abs(b.vy) > 2.8 ? -b.vy * 0.45 : 0;
          }
        }

        const frictionPerFrame = Math.pow(stadium.ballFriction, dt * 60);
        b.vx *= frictionPerFrame;
        b.vz *= frictionPerFrame;

        if (b.z < -PITCH_HALF_Z + BALL_RADIUS) {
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

        if (hitLeftPost || hitRightPost || hitCrossbar) {
          b.vx = -b.vx * 0.62;
          b.vz = (b.z < 0 ? -1 : 1) * Math.max(4, Math.abs(b.vz));
          soundFx.playPostHit();
        } else if (b.x > PITCH_HALF_X + 0.25) {
          if (inGoalZ && b.y < GOAL_HEIGHT) {
            triggerGoal('user');
            return;
          } else {
            b.x = PITCH_HALF_X - 0.3;
            b.vx = -Math.abs(b.vx) * 0.58;
          }
        } else if (b.x < -PITCH_HALF_X - 0.25) {
          if (inGoalZ && b.y < GOAL_HEIGHT) {
            triggerGoal('ai');
            return;
          } else {
            b.x = -PITCH_HALF_X + 0.3;
            b.vx = Math.abs(b.vx) * 0.58;
          }
        }

        if (b.pickupCooldown <= 0 && b.y >= 1.25 && b.y <= 2.6) {
          for (const p of sim.players) {
            if (p.stunTimer > 0 || p.headerTimer > 0 || p.role === 'GK') continue;
            if (distXZ(p.x, p.z, b.x, b.z) < 1.35) {
              const attackingGoal =
                (p.team === 'user' && p.x > 16) || (p.team === 'ai' && p.x < -16);
              if (executeHeader(p, attackingGoal, (Math.random() - 0.5) * 0.6)) {
                break;
              }
            }
          }
        }

        if (b.pickupCooldown <= 0 && b.y < 1.25) {
          for (const p of sim.players) {
            if (p.stunTimer > 0) continue;
            const grabDist = p.role === 'GK' ? 1.85 : 1.18;
            if (distXZ(p.x, p.z, b.x, b.z) < grabDist) {
              if (settings.varEnabled && b.pendingOffsideReceiverId === p.id) {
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

              b.ownerId = p.id;
              b.pendingOffsideReceiverId = null;
              b.lastTouchTeam = p.team;
              b.lastTouchPlayerId = p.id;
              b.y = 0;
              b.knuckleDip = 0;
              // Strictly NO automatic switching on loose ball pickup!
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
            x: pl.x,
            z: pl.z,
            yaw: pl.yaw,
            speed: Math.hypot(pl.vx, pl.vz),
            kickTimer: pl.kickTimer,
            lastKickWasPass: pl.lastKickWasPass,
            headerTimer: pl.headerTimer,
            diveDir: pl.diveDir,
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
        const newRig = createFootballerRig(
          {
            playerId: target.profileId,
            shortName: target.shortName,
            number: target.number,
            clubId: selection.userClub,
            kitVariant: selection.homeKit,
            isGk: target.role === 'GK',
            isCaptain: target.profileId === selection.captainId,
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

      sim.players.forEach((p, idx) => {
        const rig = playerRigMap.get(p.id);
        if (!rig) return;

        const rp = replayFrame ? replayFrame.players[idx] : null;
        const px = rp ? rp.x : p.x;
        const pz = rp ? rp.z : p.z;
        const pyaw = rp ? rp.yaw : p.yaw;
        const pspeed = rp ? rp.speed : Math.hypot(p.vx, p.vz);

        rig.root.position.set(px, 0, pz);
        rig.root.rotation.y = pyaw;

        const isCelebrating =
          (sim.phase === 'GOAL_CELEBRATION' || sim.phase === 'GOAL_REPLAY') &&
          p.id === sim.goalScorerId;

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
          isSkill: !replayFrame && p.skillTimer > 0,
          kickTimer: rp ? rp.kickTimer : p.kickTimer,
          isPassKick: rp ? rp.lastKickWasPass : p.lastKickWasPass,
          headerTimer: rp ? rp.headerTimer : p.headerTimer,
          diveDir: rp ? rp.diveDir : p.diveDir,
          celebration: isCelebrating ? sim.goalCelebrationType : null,
          celebrationTime: sim.goalCelebrationTime,
        });

        // Turf spray burst on slide tackles, powerful strikes, and SIUUU landing stomp
        if (!replayFrame && p.tackleTimer > 0.24 && sim.frameCounter % 2 === 0) {
          spawnTurfBurst(px, pz, -Math.sin(pyaw), -Math.cos(pyaw), 3, 0.75);
        } else if (!replayFrame && p.kickTimer > 0.29 && !p.lastKickWasPass && sim.frameCounter % 2 === 0) {
          spawnTurfBurst(px + Math.sin(pyaw) * 0.5, pz + Math.cos(pyaw) * 0.5, -Math.sin(pyaw), -Math.cos(pyaw), 5, 1.0);
        } else if (isCelebrating && sim.goalCelebrationType === 'siuuu' && Math.abs(sim.goalCelebrationTime - 0.88) < 0.035) {
          spawnTurfBurst(px, pz, 0, 0, 12, 1.1);
        }
      });

      // Step 3D Turf Kickup Particles
      for (let i = 0; i < TURF_POOL; i++) {
        const pt = turfParticles[i];
        if (pt.life > 0) {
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
        } else {
          turfDummy.position.set(0, -10, 0);
          turfDummy.scale.setScalar(0.001);
        }
        turfDummy.updateMatrix();
        turfInst.setMatrixAt(i, turfDummy.matrix);
      }
      turfInst.instanceMatrix.needsUpdate = true;

      // Update smooth Active Player Indicator (ring + overhead triangle + nameplate)
      const activeP = sim.players.find((p) => p.id === sim.activeUserId);
      const showIndicator =
        !isReplay &&
        (sim.phase === 'LIVE' || sim.phase === 'KICKOFF' || sim.phase === 'PAUSED') &&
        !!activeP;
      if (activeP) {
        activeIndicator.setPlayerLabel(activeP.number, activeP.shortName);
        activeIndicator.update(dt, elapsed, activeP.x, activeP.z, activeP.yaw, showIndicator);
      } else {
        activeIndicator.update(dt, elapsed, 0, 0, 0, false);
      }

      // Referee
      if (refRig) {
        refRig.root.position.set(sim.referee.x, 0, sim.referee.z);
        refRig.root.rotation.y = sim.referee.yaw;
        animatePlayerRig(refRig, {
          dt,
          speed: Math.hypot(sim.referee.vx, sim.referee.vz),
          elapsed,
          phaseOffset: 2.3,
          isSprinting: false,
          isTackling: false,
          isSkill: false,
          kickTimer: 0,
          diveDir: 0,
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

      // EA SPORTS FC-STYLE LIVE TV BROADCAST CAMERA & CINEMATIC CLOSE-UPS
      let targetFov = 34.0;
      if (sim.phase === 'VAR_REVIEW' && sim.varCtx) {
        const midX = (sim.varCtx.attackerX + sim.varCtx.defenderLineX) / 2;
        _camTargetPos.set(midX - 5, 13.5, 20.5);
        _camTargetLook.set(midX, 0.7, 0);
        targetFov = 32.0;
      } else if (sim.phase === 'KICKOFF' && activeP && sim.phaseTimer > 0.35) {
        // Dramatic pitchside kickoff star intro showing Ronaldo & match ball up close before broadcast pull-back
        _camTargetPos.set(activeP.x - 3.6, 1.95, activeP.z + 6.4);
        _camTargetLook.set(activeP.x + 0.6, 1.25, activeP.z);
        targetFov = 28.5;
      } else if (sim.phase === 'GOAL_CELEBRATION') {
        // Tight Steadicam close-up showcasing realistic face, hair, kit crest, and SIUUU / Skyward celebration
        const scorer = sim.players.find((p) => p.id === sim.goalScorerId);
        const sx = scorer ? scorer.x : bx;
        const sz = scorer ? scorer.z : bz;
        const faceYaw = scorer ? scorer.yaw : 0;
        const sweepAngle = faceYaw + (sim.goalCelebrationTime - 0.85) * 0.52;
        _camTargetPos.set(sx + Math.sin(sweepAngle) * 2.95, 1.48, sz + Math.cos(sweepAngle) * 2.95);
        _camTargetLook.set(sx, 1.32, sz);
        targetFov = 27.5;
      } else if (sim.phase === 'GOAL_REPLAY' && replayFrame) {
        // 3-Angle TV Broadcast Slow-Mo Replay: Wide Striker -> Low Boot-to-Ball Close-Up -> Behind-Net Goal Cam
        const sideSign = sim.replayGoalTeam === 'user' ? 1 : -1;
        if (sim.replayTimer > 2.4) {
          _camTargetPos.set(
            replayFrame.ballX - sideSign * 11.5,
            5.2,
            replayFrame.ballZ + 12.2
          );
          _camTargetLook.set(replayFrame.ballX, 1.05, replayFrame.ballZ);
          targetFov = 33.5;
        } else if (sim.replayTimer > 1.2) {
          _camTargetPos.set(
            replayFrame.ballX - sideSign * 4.8,
            1.65,
            replayFrame.ballZ + 5.6
          );
          _camTargetLook.set(replayFrame.ballX, 0.9, replayFrame.ballZ);
          targetFov = 30.0;
        } else {
          // Dramatic behind-goal net cam watching ball smash into rippling mesh
          _camTargetPos.set(
            sideSign * (PITCH_HALF_X + 5.2),
            2.45,
            replayFrame.ballZ > 0 ? -6.8 : 6.8
          );
          _camTargetLook.set(replayFrame.ballX, 1.12, replayFrame.ballZ * 0.45);
          targetFov = 36.0;
        }
      } else if (sim.phase === 'SET_PIECE' && sim.setPiece) {
        const sp = sim.setPiece;
        const goalX = sp.team === 'user' ? PITCH_HALF_X : -PITCH_HALF_X;
        const aimAngle = Math.atan2(goalX - sp.spotX, -sp.spotZ);
        _camTargetPos.set(
          sp.spotX - Math.sin(aimAngle) * 7.2,
          2.55,
          sp.spotZ - Math.cos(aimAngle) * 7.2
        );
        _camTargetLook.set(goalX, 1.15, 0);
        targetFov = 33.0;
      } else {
        // Elevated diagonal sideline TV broadcast camera framing LARGE, sharp footballers
        const focusX = activeP ? bx * 0.68 + activeP.x * 0.32 : bx;
        const focusZ = activeP ? bz * 0.7 + activeP.z * 0.3 : bz;
        const boxZoom = Math.max(0, (Math.abs(bx) - 18) / 34);
        const leadX = clamp(sim.ball.vx * 0.22, -4.0, 4.0);
        const leadZ = clamp(sim.ball.vz * 0.14, -2.0, 2.0);
        const ronaldoOnBall = activeP?.profileId === 'ronaldo' && sim.ball.ownerId === activeP.id;
        const zoomMult =
          cameraDistanceRef.current === 'close'
            ? 0.84
            : cameraDistanceRef.current === 'wide'
            ? 1.18
            : 1.0;

        if (sim.cameraMode === 'TELE_WIDE') {
          _camTargetPos.set(
            focusX * 0.58 + leadX * 0.4,
            16.2 * zoomMult,
            (34.4 + focusZ * 0.32) * zoomMult
          );
          _camTargetLook.set(focusX * 0.88 + leadX * 0.6, 0.95, focusZ * 0.62 + leadZ * 0.5);
          targetFov = 36.5;
        } else if (sim.cameraMode === 'SIDELINE_LOW') {
          // Pro Action Close-Up: players occupy ~22% of screen height showcasing every kit & facial detail!
          _camTargetPos.set(
            focusX * 0.85 + leadX * 0.45,
            (6.6 - boxZoom * 0.8) * zoomMult,
            (16.2 + focusZ * 0.52 - boxZoom * 1.4) * zoomMult
          );
          _camTargetLook.set(focusX * 0.98 + leadX * 0.65, 1.18, focusZ * 0.82 + leadZ * 0.5);
          targetFov = 31.5;
        } else {
          // Primary TV BROADCAST: ~2x larger players than before while keeping pitch, teammates & stands in view
          const heroBoost = ronaldoOnBall ? 1.0 : 0.0;
          _camTargetPos.set(
            focusX * 0.72 + leadX * 0.45,
            (11.4 - boxZoom * 1.3 - heroBoost * 1.5) * zoomMult,
            (25.2 + focusZ * 0.42 - boxZoom * 2.2 - heroBoost * 2.6) * zoomMult
          );
          _camTargetLook.set(
            focusX * (0.94 + heroBoost * 0.03) + leadX * 0.65,
            1.08,
            focusZ * (0.76 + heroBoost * 0.03) + leadZ * 0.5
          );
          targetFov = ronaldoOnBall ? 31.8 : 34.2;
        }
      }

      // Keep pitch & players properly framed on both ultra-wide (20:9+) and narrower mobile landscape screens
      if (camera.aspect < 1.58) {
        targetFov += Math.min(5.5, (1.58 - camera.aspect) * 14);
      } else if (camera.aspect > 1.98) {
        targetFov += Math.min(3.5, (camera.aspect - 1.98) * 6.5);
      }

      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4.5, dt);
        camera.updateProjectionMatrix();
      }

      const lambda = sim.phase === 'GOAL_REPLAY' || sim.phase === 'GOAL_CELEBRATION' ? 5.2 : 6.2;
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
    const clock = new THREE.Clock();

    const tick = () => {
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      if (!isSoftwareGl) {
        reportFrameDt(dt);
      }
      stepSimulation(dt);
      syncVisualsAndCamera(dt, elapsed);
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
      if (refRig) {
        scene.remove(refRig.root);
        refRig.dispose();
      }
      scene.remove(ballRig.group);
      ballRig.dispose();
      scene.remove(turfInst);
      turfGeo.dispose();
      turfMat.dispose();
      stadiumHandle.dispose();
      disposeEnvironment();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    aiClub,
    aiClubId,
    executeHeader,
    executePass,
    executeShoot,
    executeTackle,
    resetPositions,
    selection.captainId,
    selection.homeKit,
    selection.userClub,
    settings.difficulty,
    settings.graphicsQuality,
    settings.halfDurationSeconds,
    settings.slowMoReplayEnabled,
    settings.varEnabled,
    stadium,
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
      <div className="pointer-events-none fixed top-[max(10px,env(safe-area-inset-top))] left-[max(12px,env(safe-area-inset-left))] z-30 flex items-center rounded-md overflow-hidden bg-[#080E1D]/78 backdrop-blur-md border border-white/12 shadow-lg">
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
            {aiClub.shortCode}
          </span>
          <span
            className="w-1 h-4 rounded-full shrink-0"
            style={{ backgroundColor: aiClub.colors.homePrimary }}
          />
        </div>

        <div className="px-2.5 py-1.5 border-l border-white/12 font-mono text-xs sm:text-sm font-semibold text-emerald-400 tabular-nums">
          {String(matchMinute).padStart(2, '0')}:00
        </div>
      </div>

      {/* SINGLE SEMI-TRANSPARENT SETTINGS ICON (TOP-RIGHT) */}
      <button
        type="button"
        onClick={handleOpenSettings}
        aria-label="Match Settings"
        className={`fixed top-[max(10px,env(safe-area-inset-top))] right-[max(12px,env(safe-area-inset-right))] z-30 w-11 h-11 rounded-full bg-[#080E1D]/45 hover:bg-[#080E1D]/80 backdrop-blur-md border border-white/15 text-white/80 hover:text-white transition-all duration-200 flex items-center justify-center shadow-md active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue ${
          settingsOpen ? 'opacity-0 scale-90 pointer-events-none' : 'opacity-100 scale-100 pointer-events-auto'
        }`}
      >
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          settings
        </span>
      </button>

      {/* OVERLAY STAGE */}
      <div className="relative flex-1 w-full pointer-events-none">
        {/* Minimal Shot Power Bar */}
        {shotCharge > 0 && (phase === 'LIVE' || phase === 'SET_PIECE') && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 w-32 h-2 rounded-full bg-[#080E1D]/80 border border-white/15 overflow-hidden shadow-md">
            <div
              className={`h-full transition-colors ${shotCharge > 0.78 ? 'bg-card-red' : 'bg-electric-blue'}`}
              style={{ width: `${shotCharge * 100}%` }}
            />
          </div>
        )}

        {/* VAR BROADCAST OVERLAY */}
        {phase === 'VAR_REVIEW' && varUi && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[86%] max-w-sm rounded-lg bg-[#080E1D]/92 backdrop-blur-md border border-amber-400/70 px-5 py-3 flex flex-col items-center gap-1 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-300">
              <span className="material-symbols-outlined text-xl" aria-hidden="true">gavel</span>
              <span className="font-display text-base uppercase tracking-wider">VAR Review</span>
            </div>
            <div className="font-label text-xs uppercase tracking-wider text-white">
              {varUi.verdict === 'CHECKING'
                ? varUi.scorerName
                : varUi.verdict === 'OFFSIDE'
                ? 'No Goal — Offside'
                : 'Goal Stands'}
            </div>
          </div>
        )}

        {/* SLOW-MO 3D GOAL REPLAY & CELEBRATION OVERLAY */}
        {(phase === 'GOAL_REPLAY' || phase === 'GOAL_CELEBRATION') && goalScorerOverlay && (
          <>
            {phase === 'GOAL_REPLAY' && (
              <div className="pointer-events-auto fixed top-14 left-[max(12px,env(safe-area-inset-left))] z-30 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    simRef.current.replayTimer = 0;
                  }}
                  className="px-3 py-1.5 rounded-md bg-[#080E1D]/85 backdrop-blur-md border border-white/15 text-white font-label text-xs uppercase hover:border-electric-blue cursor-pointer"
                >
                  Skip Replay
                </button>
              </div>
            )}

            <div className="absolute bottom-3 sm:bottom-6 left-1/2 -translate-x-1/2 z-30 w-[90%] max-w-md rounded-lg bg-[#080E1D]/90 backdrop-blur-md border border-electric-blue/60 px-4 sm:px-5 py-2.5 sm:py-3.5 flex items-center justify-between gap-4 shadow-2xl">
              <div>
                <div className="font-label text-xs text-electric-blue uppercase tracking-wider">
                  {goalScorerOverlay.clubName} · {goalScorerOverlay.minute}&apos;
                </div>
                <div className="font-display text-xl sm:text-2xl italic uppercase text-white">
                  #{goalScorerOverlay.number} {goalScorerOverlay.scorerName}
                </div>
              </div>
              <span className="font-display text-2xl sm:text-3xl italic text-electric-blue">GOAL!</span>
            </div>
          </>
        )}

        {/* TRANSIENT REFEREE EVENT BANNER (HALFTIME / SET PIECE / OFFSIDE ONLY) */}
        {bannerText && phase !== 'GOAL_REPLAY' && phase !== 'GOAL_CELEBRATION' && phase !== 'VAR_REVIEW' && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 rounded-md bg-[#080E1D]/85 backdrop-blur-md border border-white/15 px-5 py-2 text-center shadow-lg">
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
          <div className="pointer-events-auto absolute inset-0 z-40 bg-[#080E1D]/90 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full max-w-xl rounded-xl bg-[#191F2F] border border-white/15 p-4 sm:p-6 flex flex-col gap-3 sm:gap-5 my-auto shadow-2xl">
              <div className="text-center flex flex-col gap-1">
                <span className="font-label text-xs text-electric-blue uppercase tracking-widest">
                  Full Time · {stadium.name}
                </span>
                <div className="flex items-center justify-center gap-6 py-2">
                  <div className="text-right">
                    <div className="font-display text-xl uppercase text-white">{userClub.name}</div>
                  </div>
                  <div className="px-5 py-2 rounded-lg bg-[#080E1D] border border-white/12 font-mono text-3xl text-electric-blue tabular-nums">
                    {stats.userScore} – {stats.aiScore}
                  </div>
                  <div className="text-left">
                    <div className="font-display text-xl uppercase text-white">{aiClub.name}</div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-[#151B2B] border border-white/10 p-4 flex flex-col gap-2.5 text-sm">
                {[
                  { label: 'Possession', left: `${userPossPct}%`, right: `${aiPossPct}%` },
                  {
                    label: 'Shots (On Target)',
                    left: `${stats.userShots} (${stats.userOnTarget})`,
                    right: `${stats.aiShots} (${stats.aiOnTarget})`,
                  },
                  { label: 'Passes Completed', left: stats.userPasses, right: stats.aiPasses },
                  { label: 'Tackles / Fouls', left: `${stats.userTackles} / ${stats.userFouls}`, right: `${stats.aiTackles} / ${stats.aiFouls}` },
                  { label: 'VAR Checks / Offsides', left: stats.varChecks, right: stats.offsides },
                ].map((row) => (
                  <div key={row.label} className="grid grid-cols-3 items-center text-center">
                    <span className="font-mono text-white tabular-nums text-left">{row.left}</span>
                    <span className="font-label text-xs text-dark-on-surface-variant uppercase">{row.label}</span>
                    <span className="font-mono text-white tabular-nums text-right">{row.right}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onExitToMenu}
                  className="px-5 py-3 rounded-lg bg-[#242A3A] border border-white/12 text-white font-label text-sm uppercase hover:border-electric-blue cursor-pointer"
                >
                  Main Menu
                </button>
                <button
                  type="button"
                  onClick={initNewMatch}
                  className="flex-1 py-3 rounded-lg bg-electric-blue text-dark-on-primary-container font-headline text-sm uppercase hover:brightness-110 cursor-pointer"
                >
                  Play Again
                </button>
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
                    if (p && sim.ball.ownerId === p.id) {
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
                          executeShoot(taker, clamp(sim.shootChargeVal, 0.55, 1.0), sim.joystick.dz);
                          sim.setPiece = null;
                          sim.phase = 'LIVE';
                          setPhase('LIVE');
                          setBannerText(null);
                        }
                      } else {
                        const p = sim.players.find((pl) => pl.id === sim.activeUserId);
                        if (p && sim.ball.ownerId === p.id) {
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
        onClose={handleCloseSettings}
        onPauseMatch={handlePauseMatch}
        onResumeMatch={handleResumeMatch}
        onUpdateSettings={onUpdateSettings}
        onChangeCameraMode={setCameraMode}
        onToggleSound={onToggleSound}
        onExitToMenu={onExitToMenu}
      />
    </div>
  );
};
