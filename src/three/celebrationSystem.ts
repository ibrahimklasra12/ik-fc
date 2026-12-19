import * as THREE from 'three';
import { PITCH_HALF_X, PITCH_HALF_Z } from './stadiumBuilder';
import type { ShotStyle } from './playerModel';

export type CelebrationType =
  | 'siuuu'
  | 'siuuu_shirt'
  | 'skyward'
  | 'slide'
  | 'fist_pump'
  | 'arms_out'
  | 'jump_wave'
  | 'captain_hug'
  | 'hug'
  | 'clap_cheer'
  | 'point_scorer'
  | 'dejected'
  | 'motivate'
  | 'argue'
  | 'handshake';

export type FacialExpression = 'neutral' | 'roar' | 'smile' | 'intense' | 'disappointed';

export interface CelebrationParticipant {
  playerId: string;
  role: 'scorer' | 'captain' | 'hugger' | 'ring' | 'opponent';
  reaction: CelebrationType;
  targetAngle: number;
  targetRadius: number;
  speedMult: number;
  delaySec: number;
  expression: FacialExpression;
}

export interface CelebrationPlan {
  scoringTeam: 'user' | 'ai';
  scorerId: string;
  scorerProfileId: string;
  type: CelebrationType;
  isShirtOff: boolean;
  isImportantGoal: boolean;
  runTargetX: number;
  runTargetZ: number;
  faceCrowdYaw: number;
  duration: number;
  includeBenchShot: boolean;
  participants: CelebrationParticipant[];
  shirtOffTriggered: boolean;
  shirtDropTime: number;
  shirtWhipPlayed: boolean;
  bookingRecommended: boolean;
}

export interface GoalPlanInput {
  scoringTeam: 'user' | 'ai';
  scorerId: string;
  scorerProfileId: string;
  scorerX: number;
  scorerZ: number;
  scorerGoalsToday: number;
  scorerYellowCards: number;
  minute: number;
  userScore: number;
  aiScore: number;
  shotStyle: ShotStyle;
  captainProfileId: string;
  teammates: Array<{
    id: string;
    profileId: string;
    x: number;
    z: number;
    role: string;
    sentOff: boolean;
  }>;
  opponents: Array<{
    id: string;
    profileId: string;
    x: number;
    z: number;
    role: string;
    sentOff: boolean;
  }>;
}

const OTHER_CELEB_POOL: CelebrationType[] = ['slide', 'fist_pump', 'arms_out', 'jump_wave'];
const RING_REACTION_POOL: CelebrationType[] = [
  'jump_wave',
  'arms_out',
  'fist_pump',
  'clap_cheer',
  'point_scorer',
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Selects an authentic, non-repetitive goal celebration plan involving scorer,
 * captain, teammates, opponents, substitutes, and manager.
 */
export function buildCelebrationPlan(input: GoalPlanInput): CelebrationPlan {
  const {
    scoringTeam,
    scorerId,
    scorerProfileId,
    scorerX,
    scorerZ,
    scorerGoalsToday,
    scorerYellowCards,
    minute,
    userScore,
    aiScore,
    shotStyle,
    captainProfileId,
    teammates,
    opponents,
  } = input;

  const isUser = scoringTeam === 'user';
  const scoreDiffAfter = isUser ? userScore - aiScore : aiScore - userScore;
  const isWonderGoal =
    shotStyle === 'bicycle' || shotStyle === 'scissor' || shotStyle === 'knuckle';
  const isLateDrama = minute >= 78 && Math.abs(scoreDiffAfter) <= 1;
  const isHatTrickOrBrace = scorerGoalsToday >= 2;
  const isImportantGoal = isLateDrama || isWonderGoal || isHatTrickOrBrace || scorerGoalsToday === 1 && minute >= 65 && scoreDiffAfter === 1;

  // Pick individual celebration type
  let type: CelebrationType;
  let isShirtOff = false;

  if (scorerProfileId === 'ronaldo') {
    // Allow Ronaldo's iconic shirt-removal ONLY when genuinely appropriate & rare
    // (never if already on a yellow card so he doesn't get sent off for celebrating!)
    const eligibleForShirtOff =
      scorerYellowCards === 0 &&
      (isLateDrama || isHatTrickOrBrace || isWonderGoal || Math.random() < 0.14);
    if (eligibleForShirtOff && (isLateDrama || isWonderGoal || Math.random() < 0.36)) {
      type = 'siuuu_shirt';
      isShirtOff = true;
    } else {
      type = 'siuuu';
    }
  } else if (scorerProfileId === 'messi') {
    type = 'skyward';
  } else {
    const seed = hashString(scorerProfileId) + scorerGoalsToday * 17 + minute;
    if (isWonderGoal) {
      type = 'slide';
    } else {
      type = OTHER_CELEB_POOL[seed % OTHER_CELEB_POOL.length];
    }
  }

  // Decide run destination: touchline (north dugout/technical area side) for Ronaldo/important goals,
  // or closest touchline/corner flag so every celebration runs cleanly toward the crowd!
  const goalDir = isUser ? 1 : -1;
  const goToNorthTouchline =
    type === 'siuuu_shirt' ||
    (scorerProfileId === 'ronaldo' && scorerZ < 14) ||
    (isImportantGoal && Math.abs(scorerZ) < 26);

  let runTargetX: number;
  let runTargetZ: number;
  let faceCrowdYaw: number;

  if (goToNorthTouchline) {
    // Sprint straight to North touchline near technical area / team bench!
    const benchX = scoringTeam === 'user' ? -15.5 : 15.5;
    const blendX = isImportantGoal ? THREE.MathUtils.lerp(scorerX, benchX, 0.35) : scorerX;
    runTargetX = THREE.MathUtils.clamp(blendX, -PITCH_HALF_X + 9, PITCH_HALF_X - 9);
    runTargetZ = -PITCH_HALF_Z + 3.2;
    faceCrowdYaw = Math.PI; // Facing North crowd stands
  } else {
    // Sprint to nearest attacking corner flag facing the cheering stands
    runTargetX = goalDir * (PITCH_HALF_X - 5.2);
    runTargetZ = scorerZ >= 0 ? PITCH_HALF_Z - 4.4 : -PITCH_HALF_Z + 4.4;
    faceCrowdYaw = Math.atan2(goalDir * 0.65, scorerZ >= 0 ? 1 : -1);
  }

  // Build ordered team participation list:
  // 1) Captain approaches FIRST (if not the scorer)
  // 2) Next 2 closest teammates become primary huggers
  // 3) Remaining outfield teammates form an energetic varied reaction ring
  const eligibleMates = teammates
    .filter((p) => p.id !== scorerId && p.role !== 'GK' && !p.sentOff)
    .sort((a, b) => Math.hypot(a.x - scorerX, a.z - scorerZ) - Math.hypot(b.x - scorerX, b.z - scorerZ));

  const captainIdx = eligibleMates.findIndex((p) => p.profileId === captainProfileId);
  const orderedMates = [...eligibleMates];
  if (captainIdx > 0) {
    const [cap] = orderedMates.splice(captainIdx, 1);
    orderedMates.unshift(cap);
  }

  const participants: CelebrationParticipant[] = [];

  // Scorer entry
  participants.push({
    playerId: scorerId,
    role: 'scorer',
    reaction: type,
    targetAngle: 0,
    targetRadius: 0,
    speedMult: 1,
    delaySec: 0,
    expression: type === 'skyward' ? 'smile' : 'roar',
  });

  // Teammate entries with distinct individual reactions & staggered timing
  const maxActiveCelebrators = Math.min(orderedMates.length, isImportantGoal ? 7 : 5);
  for (let i = 0; i < maxActiveCelebrators; i++) {
    const mate = orderedMates[i];
    const isCaptain = mate.profileId === captainProfileId || (i === 0 && captainIdx < 0);
    const seed = hashString(mate.profileId) + minute + i * 13;

    if (i === 0) {
      participants.push({
        playerId: mate.id,
        role: isCaptain ? 'captain' : 'hugger',
        reaction: isCaptain ? 'captain_hug' : 'hug',
        targetAngle: faceCrowdYaw + Math.PI * 0.62,
        targetRadius: 1.05,
        speedMult: 1.12,
        delaySec: 0.08,
        expression: 'roar',
      });
    } else if (i <= 2) {
      const side = i === 1 ? -0.68 : 0.92;
      participants.push({
        playerId: mate.id,
        role: 'hugger',
        reaction: i === 1 ? 'hug' : 'jump_wave',
        targetAngle: faceCrowdYaw + Math.PI * side,
        targetRadius: 1.38 + i * 0.14,
        speedMult: 1.02 - i * 0.04,
        delaySec: 0.16 + i * 0.12,
        expression: i % 2 === 0 ? 'roar' : 'smile',
      });
    } else {
      const spread = (i - 2) / Math.max(1, maxActiveCelebrators - 2);
      const angle = faceCrowdYaw + Math.PI * (0.35 + spread * 1.3);
      const reaction = RING_REACTION_POOL[seed % RING_REACTION_POOL.length];
      participants.push({
        playerId: mate.id,
        role: 'ring',
        reaction,
        targetAngle: angle,
        targetRadius: 2.35 + (i % 2) * 0.55,
        speedMult: 0.88 + (seed % 5) * 0.04,
        delaySec: 0.28 + i * 0.1,
        expression: reaction === 'point_scorer' || reaction === 'clap_cheer' ? 'smile' : 'roar',
      });
    }
  }

  // Up to 3 nearby opponents show realistic dejection instead of freezing
  const nearOpps = opponents
    .filter((p) => p.role !== 'GK' && !p.sentOff)
    .sort((a, b) => Math.hypot(a.x - scorerX, a.z - scorerZ) - Math.hypot(b.x - scorerX, b.z - scorerZ))
    .slice(0, 3);
  nearOpps.forEach((opp, idx) => {
    participants.push({
      playerId: opp.id,
      role: 'opponent',
      reaction: 'dejected',
      targetAngle: idx * 2.1,
      targetRadius: 8,
      speedMult: 0.4,
      delaySec: 0.2,
      expression: 'disappointed',
    });
  });

  const includeBenchShot = isImportantGoal || isShirtOff || scorerProfileId === 'ronaldo';
  const duration = isShirtOff
    ? 5.2
    : scorerProfileId === 'ronaldo'
    ? 4.6
    : includeBenchShot
    ? 4.4
    : 3.6;

  return {
    scoringTeam,
    scorerId,
    scorerProfileId,
    type,
    isShirtOff,
    isImportantGoal,
    runTargetX,
    runTargetZ,
    faceCrowdYaw,
    duration,
    includeBenchShot,
    participants,
    shirtOffTriggered: false,
    shirtDropTime: 1.18,
    shirtWhipPlayed: false,
    bookingRecommended: isShirtOff,
  };
}

export interface MovablePlayerLike {
  id: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  sentOff: boolean;
}

/**
 * Updates interactive celebration movement with smooth arrival damping and
 * natural collision avoidance so teammates surround the scorer without clipping.
 */
export function updateCelebrationChoreography(
  plan: CelebrationPlan,
  players: MovablePlayerLike[],
  ct: number,
  dt: number
): { scorerX: number; scorerZ: number; scorerYaw: number; scorerArrived: boolean } {
  const scorer = players.find((p) => p.id === plan.scorerId);
  if (!scorer) {
    return { scorerX: plan.runTargetX, scorerZ: plan.runTargetZ, scorerYaw: plan.faceCrowdYaw, scorerArrived: true };
  }

  // Phase 1: Scorer sprints to touchline / corner flag
  const runCutoff = plan.isShirtOff ? 0.85 : plan.type === 'siuuu' ? 0.78 : 0.95;
  const dxS = plan.runTargetX - scorer.x;
  const dzS = plan.runTargetZ - scorer.z;
  const distS = Math.hypot(dxS, dzS);
  let scorerArrived = distS <= 1.25 || ct >= runCutoff;

  if (ct < runCutoff && distS > 1.25) {
    const sprintSpeed = plan.type === 'slide' ? 8.8 : 8.2;
    const step = Math.min(sprintSpeed, distS * 3.8);
    scorer.vx = (dxS / distS) * step;
    scorer.vz = (dzS / distS) * step;
    scorer.x = THREE.MathUtils.clamp(scorer.x + scorer.vx * dt, -PITCH_HALF_X + 1.8, PITCH_HALF_X - 1.8);
    scorer.z = THREE.MathUtils.clamp(scorer.z + scorer.vz * dt, -PITCH_HALF_Z + 1.8, PITCH_HALF_Z - 1.8);
    const targetYaw = Math.atan2(dxS, dzS);
    scorer.yaw = dampAngle(scorer.yaw, targetYaw, 10, dt);
    scorerArrived = false;
  } else if (plan.type === 'slide' && ct < 1.85) {
    // Knee slide momentum glides forward smoothly & slows to a stop
    const glide = Math.max(0, 1 - (ct - runCutoff) / 0.9);
    const speed = 5.4 * glide * glide;
    scorer.vx = Math.sin(scorer.yaw) * speed;
    scorer.vz = Math.cos(scorer.yaw) * speed;
    scorer.x = THREE.MathUtils.clamp(scorer.x + scorer.vx * dt, -PITCH_HALF_X + 1.8, PITCH_HALF_X - 1.8);
    scorer.z = THREE.MathUtils.clamp(scorer.z + scorer.vz * dt, -PITCH_HALF_Z + 1.8, PITCH_HALF_Z - 1.8);
    scorerArrived = true;
  } else {
    scorer.vx = 0;
    scorer.vz = 0;
    // Turn proudly toward the cheering crowd / camera
    scorer.yaw = dampAngle(scorer.yaw, plan.faceCrowdYaw, 6.5, dt);
    scorerArrived = true;
  }

  // Gather active celebrators for collision avoidance
  const activeActors: MovablePlayerLike[] = [scorer];
  for (let i = 0; i < plan.participants.length; i++) {
    const part = plan.participants[i];
    if (part.role === 'scorer') continue;
    const p = players.find((pl) => pl.id === part.playerId && !pl.sentOff);
    if (!p) continue;
    if (part.role === 'opponent') {
      // Opponents slowly jog back looking deflated
      const retreatDir = plan.scoringTeam === 'user' ? 1 : -1;
      const targetX = p.x + retreatDir * -2.2;
      const rx = targetX - p.x;
      const rz = -p.z * 0.08;
      p.vx = rx * 0.65;
      p.vz = rz * 0.65;
      p.x = THREE.MathUtils.clamp(p.x + p.vx * dt, -PITCH_HALF_X + 2.5, PITCH_HALF_X - 2.5);
      p.z = THREE.MathUtils.clamp(p.z + p.vz * dt, -PITCH_HALF_Z + 2.5, PITCH_HALF_Z - 2.5);
      p.yaw = dampAngle(p.yaw, Math.atan2(scorer.x - p.x, scorer.z - p.z), 2.5, dt);
      continue;
    }
    activeActors.push(p);

    if (ct < part.delaySec) {
      p.vx *= Math.pow(0.86, dt * 60);
      p.vz *= Math.pow(0.86, dt * 60);
      continue;
    }

    // Wait slightly wider during Ronaldo's SIUUU mid-air jump so nobody collides with him mid-air!
    const jumpSafetyRadius =
      (plan.type === 'siuuu' || plan.type === 'siuuu_shirt') && ct < 1.65 ? 1.45 : 0;
    const rad = part.targetRadius + jumpSafetyRadius;
    const tx = THREE.MathUtils.clamp(
      scorer.x + Math.sin(part.targetAngle) * rad,
      -PITCH_HALF_X + 1.8,
      PITCH_HALF_X - 1.8
    );
    const tz = THREE.MathUtils.clamp(
      scorer.z + Math.cos(part.targetAngle) * rad,
      -PITCH_HALF_Z + 1.8,
      PITCH_HALF_Z - 1.8
    );

    const dx = tx - p.x;
    const dz = tz - p.z;
    const d = Math.hypot(dx, dz);

    if (d > 0.48) {
      const spd = Math.min(8.1 * part.speedMult, 3.2 + d * 1.45);
      p.vx = (dx / d) * spd;
      p.vz = (dz / d) * spd;
      p.x = THREE.MathUtils.clamp(p.x + p.vx * dt, -PITCH_HALF_X + 1.5, PITCH_HALF_X - 1.5);
      p.z = THREE.MathUtils.clamp(p.z + p.vz * dt, -PITCH_HALF_Z + 1.5, PITCH_HALF_Z - 1.5);
      p.yaw = dampAngle(p.yaw, Math.atan2(dx, dz), 9, dt);
    } else {
      p.vx = 0;
      p.vz = 0;
      // Face the goalscorer organically
      p.yaw = dampAngle(p.yaw, Math.atan2(scorer.x - p.x, scorer.z - p.z), 8, dt);
    }
  }

  // Pairwise collision avoidance (separation steering) so nobody clips/merges!
  for (let i = 1; i < activeActors.length; i++) {
    const a = activeActors[i];
    for (let j = 0; j < activeActors.length; j++) {
      if (i === j) continue;
      const b = activeActors[j];
      const minSep = j === 0 ? 0.92 : 0.88;
      const sx = a.x - b.x;
      const sz = a.z - b.z;
      const dist = Math.hypot(sx, sz);
      if (dist > 0.001 && dist < minSep) {
        const push = (minSep - dist) * 0.52;
        const nx = sx / dist;
        const nz = sz / dist;
        a.x = THREE.MathUtils.clamp(a.x + nx * push, -PITCH_HALF_X + 1.4, PITCH_HALF_X - 1.4);
        a.z = THREE.MathUtils.clamp(a.z + nz * push, -PITCH_HALF_Z + 1.4, PITCH_HALF_Z - 1.4);
      }
    }
  }

  return { scorerX: scorer.x, scorerZ: scorer.z, scorerYaw: scorer.yaw, scorerArrived };
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export function computeCelebrationCamera(
  plan: CelebrationPlan,
  scorerX: number,
  scorerZ: number,
  scorerYaw: number,
  ct: number,
  outPos: THREE.Vector3,
  outLook: THREE.Vector3
): number {
  const sinY = Math.sin(scorerYaw);
  const cosY = Math.cos(scorerYaw);
  const rightX = cosY;
  const rightZ = -sinY;

  // Shot 1: Low dynamic tracking shot chasing scorer sprint (0.0 -> 0.85s)
  if (ct < 0.85) {
    const p = ct / 0.85;
    outPos.set(
      scorerX + rightX * (4.2 - p * 1.1) + sinY * 2.2,
      1.32 + (1 - p) * 0.35,
      scorerZ + rightZ * (4.2 - p * 1.1) + cosY * 2.2
    );
    outLook.set(scorerX, 1.24, scorerZ);
    return 33.5;
  }

  // Shot 2: Dramatic Low-Angle Hero Orbit for SIUUU spin / Shirt-Pull Reveal / Skyward / Slide (0.85 -> 2.0s)
  if (ct < 2.0) {
    const p = (ct - 0.85) / 1.15;
    const orbit = scorerYaw + (p - 0.5) * 0.95;
    const dist = plan.isShirtOff ? 3.15 : 3.45;
    const height = plan.type === 'siuuu' || plan.type === 'siuuu_shirt' ? 1.18 + Math.sin(p * Math.PI) * 0.32 : 1.38;
    outPos.set(
      scorerX + Math.sin(orbit) * dist,
      height,
      scorerZ + Math.cos(orbit) * dist
    );
    outLook.set(
      scorerX,
      plan.type === 'slide' ? 0.92 : plan.type === 'siuuu' && ct < 1.55 ? 1.72 : 1.38,
      scorerZ
    );
    return plan.isShirtOff ? 27.5 : 29.0;
  }

  // Shot 3: Tight Broadcast Close-Up on Facial Expression & Captain Arriving (2.0 -> 2.85s)
  if (ct < 2.85) {
    const p = (ct - 2.0) / 0.85;
    const angle = scorerYaw + (plan.isShirtOff ? -0.22 + p * 0.44 : 0.18 - p * 0.36);
    const dist = 2.05;
    outPos.set(
      scorerX + Math.sin(angle) * dist,
      1.66,
      scorerZ + Math.cos(angle) * dist
    );
    outLook.set(scorerX, 1.56, scorerZ);
    return 23.0;
  }

  // Shot 4: Teammates Surrounding, Hugging & Jumping (2.85 -> benchCutStart)
  const benchCutStart = plan.includeBenchShot ? plan.duration - 1.15 : plan.duration + 1;
  if (ct < benchCutStart) {
    const p = (ct - 2.85) / Math.max(0.5, Math.min(plan.duration, benchCutStart) - 2.85);
    const orbit = scorerYaw + 0.65 + p * 1.15;
    outPos.set(
      scorerX + Math.sin(orbit) * 5.2,
      2.15 + Math.sin(p * Math.PI) * 0.45,
      scorerZ + Math.cos(orbit) * 5.2
    );
    outLook.set(scorerX, 1.25, scorerZ);
    return 32.0;
  }

  // Shot 5: Manager & Technical Area / Substitutes Bench Reaction!
  const benchX = plan.scoringTeam === 'user' ? -15.5 : 15.5;
  const p = THREE.MathUtils.clamp((ct - benchCutStart) / Math.max(0.4, plan.duration - benchCutStart), 0, 1);
  outPos.set(benchX + (plan.scoringTeam === 'user' ? 4.8 : -4.8) - p * 1.2, 2.05, -(PITCH_HALF_Z - 5.2));
  outLook.set(benchX + (plan.scoringTeam === 'user' ? 1.5 : -1.5), 1.25, -(PITCH_HALF_Z + 2.8));
  return 28.0;
}

/**
 * Lightweight Verlet Cloth Simulation (8x6 = 48 particles) for Ronaldo's
 * rare shirt-removal celebration. Pre-allocated scratch buffers = zero GC per frame.
 */
export class ShirtClothSim {
  readonly cols = 8;
  readonly rows = 6;
  readonly count = 48;
  readonly mesh: THREE.Mesh;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly pos: Float32Array;
  private readonly prev: Float32Array;
  private readonly restW = 0.62;
  private readonly restH = 0.72;
  private readonly stepX: number;
  private readonly stepY: number;
  private readonly diag: number;
  private active = false;
  private age = 0;

  constructor(scene: THREE.Scene) {
    this.stepX = this.restW / (this.cols - 1);
    this.stepY = this.restH / (this.rows - 1);
    this.diag = Math.hypot(this.stepX, this.stepY);
    this.pos = new Float32Array(this.count * 3);
    this.prev = new Float32Array(this.count * 3);

    const uvs = new Float32Array(this.count * 2);
    const indices: number[] = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const i = r * this.cols + c;
        uvs[i * 2] = c / (this.cols - 1);
        uvs[i * 2 + 1] = 1 - r / (this.rows - 1);
        if (r < this.rows - 1 && c < this.cols - 1) {
          const a = i;
          const b = i + 1;
          const d = i + this.cols;
          const e = i + this.cols + 1;
          indices.push(a, d, b, b, d, e);
        }
      }
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geometry.setIndex(indices);

    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.62,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.visible = false;
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  activate(handWorldPos: THREE.Vector3, shirtColorHex: string, shirtTexture?: THREE.Texture | null) {
    this.active = true;
    this.age = 0;
    this.mesh.visible = true;
    if (shirtTexture) {
      this.material.map = shirtTexture;
      this.material.color.setHex(0xffffff);
    } else {
      this.material.map = null;
      this.material.color.set(shirtColorHex);
    }
    this.material.needsUpdate = true;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const i = (r * this.cols + c) * 3;
        const px = handWorldPos.x + (c - (this.cols - 1) * 0.5) * this.stepX;
        const py = handWorldPos.y - r * this.stepY;
        const pz = handWorldPos.z + (r * 0.02);
        this.pos[i] = px;
        this.pos[i + 1] = py;
        this.pos[i + 2] = pz;
        this.prev[i] = px;
        this.prev[i + 1] = py;
        this.prev[i + 2] = pz;
      }
    }
    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  deactivate() {
    this.active = false;
    this.mesh.visible = false;
  }

  update(dt: number, handWorldPos: THREE.Vector3, yaw: number) {
    if (!this.active) return;
    const stepDt = Math.min(0.033, Math.max(0.004, dt));
    const dtSq = stepDt * stepDt;
    this.age += stepDt;

    // Swirling overhead wave + stadium breeze
    const windX = Math.cos(this.age * 9.5 + yaw) * 14.0 + Math.sin(yaw) * 6.5;
    const windZ = Math.sin(this.age * 9.5 + yaw) * 14.0 + Math.cos(yaw) * 6.5;
    const windY = Math.sin(this.age * 11.0) * 5.0 - 9.81;

    // Verlet integration
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const idx = (r * this.cols + c) * 3;
        // Top-center gripped tightly in scorer's right hand
        if (r === 0 && (c === 2 || c === 3 || c === 4 || c === 5)) {
          const off = (c - 3.5) * this.stepX * 0.42;
          const ox = Math.cos(yaw) * off;
          const oz = -Math.sin(yaw) * off;
          this.pos[idx] = handWorldPos.x + ox;
          this.pos[idx + 1] = handWorldPos.y;
          this.pos[idx + 2] = handWorldPos.z + oz;
          this.prev[idx] = this.pos[idx];
          this.prev[idx + 1] = this.pos[idx + 1];
          this.prev[idx + 2] = this.pos[idx + 2];
          continue;
        }
        const vx = (this.pos[idx] - this.prev[idx]) * 0.94;
        const vy = (this.pos[idx + 1] - this.prev[idx + 1]) * 0.94;
        const vz = (this.pos[idx + 2] - this.prev[idx + 2]) * 0.94;
        this.prev[idx] = this.pos[idx];
        this.prev[idx + 1] = this.pos[idx + 1];
        this.prev[idx + 2] = this.pos[idx + 2];

        const gust = 0.65 + 0.55 * Math.sin(this.age * 14 + c * 0.7 + r * 0.9);
        this.pos[idx] += vx + windX * gust * dtSq;
        this.pos[idx + 1] += vy + windY * dtSq;
        this.pos[idx + 2] += vz + windZ * gust * dtSq;
      }
    }

    // 3-pass stick distance constraint solver
    for (let iter = 0; iter < 3; iter++) {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const a = r * this.cols + c;
          if (c < this.cols - 1) this.solveLink(a, a + 1, this.stepX, r === 0 && (c >= 2 && c <= 5));
          if (r < this.rows - 1) this.solveLink(a, a + this.cols, this.stepY, r === 0 && (c >= 2 && c <= 5));
          if (r < this.rows - 1 && c < this.cols - 1) {
            this.solveLink(a, a + this.cols + 1, this.diag, r === 0 && (c >= 2 && c <= 5));
          }
          // Floor bounce clamp
          const ai = a * 3;
          if (this.pos[ai + 1] < 0.08) this.pos[ai + 1] = 0.08;
        }
      }
    }

    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  private solveLink(a: number, b: number, rest: number, aPinned: boolean) {
    const ai = a * 3;
    const bi = b * 3;
    const dx = this.pos[bi] - this.pos[ai];
    const dy = this.pos[bi + 1] - this.pos[ai + 1];
    const dz = this.pos[bi + 2] - this.pos[ai + 2];
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.0001) return;
    const diff = (dist - rest) / dist;
    if (aPinned) {
      this.pos[bi] -= dx * diff;
      this.pos[bi + 1] -= dy * diff;
      this.pos[bi + 2] -= dz * diff;
    } else {
      const half = diff * 0.5;
      this.pos[ai] += dx * half;
      this.pos[ai + 1] += dy * half;
      this.pos[ai + 2] += dz * half;
      this.pos[bi] -= dx * half;
      this.pos[bi + 1] -= dy * half;
      this.pos[bi + 2] -= dz * half;
    }
  }

  dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}
