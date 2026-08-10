import type { AffixDefinition } from '../../../content/schemas/affixSchema';
import type { BuffModifier } from '../../../content/schemas/buffSchema';
import type {
  DamageEffect,
  SkillDefinition,
  SkillEffect,
  TargetLayer,
} from '../../../content/schemas/combatSchema';
import type { EnemyDefinition } from '../../../content/schemas/enemySchema';
import type { Point } from '../../../content/schemas/mapSchema';
import type { TowerDefinition } from '../../../content/schemas/towerSchema';
import type { WeaponDefinition } from '../../../content/schemas/weaponSchema';
import type { SpawnGate } from '../../../content/schemas/waveSchema';
import type { SkillRuntimeProfile } from '../systems/SkillRuntimeProfile';

export type BattleSpeed = 0 | 1 | 1.5 | 2 | 3;
export type BattlePhase = 'countdown' | 'active' | 'victory' | 'defeat';
export type EnemyEntityId = `entity.enemy.${number}`;
export type TowerEntityId = `entity.tower.${number}`;
export type EntityId = EnemyEntityId | TowerEntityId;
export type SkillOwnerId = 'weapon' | TowerEntityId;
export type DamageCategory = 'weapon' | TowerDefinition['id'];

export interface ActiveBuffState {
  id: string;
  casterId: EnemyEntityId;
  stacks: number;
  appliedAtMs: number;
  expiresAtMs: number | null;
  modifiers: readonly BuffModifier[];
}

export interface ActiveStatusState {
  id: string;
  source: SkillOwnerId;
  skillId: string;
  ownerAttackPower: number;
  appliedAtMs: number;
  expiresAtMs: number;
  nextTickAtMs: number;
  profile: SkillRuntimeProfile;
}

export interface ControlState {
  skillId: string;
  casterId: TowerEntityId;
  startedAtMs: number;
  endsAtMs: number;
  transitionMs: number;
  transitionEndsAtMs: number;
  transitioned: boolean;
  anchorPosition: Point;
  targetableDuringHold: boolean;
  savedPathId: string;
  savedRouteDistance: number;
  savedLaneOffset: number;
  savedPosition: Point;
  releaseDamage: DamageEffect | null;
  ownerAttackPower: number;
  profile: SkillRuntimeProfile;
  nextPeriodicDamageAtMs: number;
}

export interface EnemyState {
  id: EnemyEntityId;
  definition: Readonly<EnemyDefinition>;
  pathId: string;
  routeDistance: number;
  laneOffset: number;
  position: Point;
  hp: number;
  maxHp: number;
  speedMultiplier: number;
  attackMultiplier: number;
  slowFactor: number;
  slowUntilMs: number;
  lastWallAttackMs: number;
  reachedGoal: boolean;
  waveIndex: number | null;
  targetLayer?: TargetLayer;
  statusTags?: Set<string>;
  controlState?: ControlState | null;
  activeBuffs: Map<string, ActiveBuffState>;
  activeStatuses?: Map<string, ActiveStatusState>;
  triggeredBuffIds: Set<string>;
}

export interface SkillRuntimeState {
  definition: Readonly<SkillDefinition>;
  nextReadyAtMs: number;
  initialReadyAtMs: number;
  activeCastId: number | null;
  cooldownCreditMs: number;
}

export interface TowerRuntimeStats {
  attackPower: number;
}

export interface TowerState {
  id: TowerEntityId;
  definition: Readonly<TowerDefinition>;
  spotId: string;
  position: Point;
  moveReadyAtMs: number;
  skillStates: Map<string, SkillRuntimeState>;
}

export interface BuildSpotState {
  id: string;
  towerId: TowerEntityId | null;
  blockedUntilMs: number;
}

export interface WeaponRuntimeStats {
  attackPower: number;
  magazine: number;
  reloadDurationSec: number;
}

export interface PlayerWeaponState {
  definition: Readonly<WeaponDefinition>;
  stats: WeaponRuntimeStats;
  ammo: number;
  lastShotAtMs: number;
  reloadUntilMs: number;
  skillStates: Map<string, SkillRuntimeState>;
}

export interface ScheduledSpawnState {
  id: string;
  waveIndex: number;
  enemyId: string;
  count: number;
  spawned: number;
  patternId: string;
  healthMultiplier: number;
  nextSpawnAtMs: number;
  spawnGate: SpawnGate;
  lanePolicy: 'rotate' | 'random-seeded' | 'center' | 'outer-first';
}

export interface WaveProgressState {
  finishedSpawning: boolean;
}

export interface CampaignState {
  waveIndex: number;
  timelineStartedAtMs: number | null;
  waveStartedAtMs: number | null;
  scheduledSpawns: ScheduledSpawnState[];
  startedWaveIndexes: Set<number>;
  completedWaveIndexes: Set<number>;
  spawnOrdinal: number;
  waveProgressByIndex: Map<number, WaveProgressState>;
  levelProgressWaveIndex: number;
  allWavesSpawned: boolean;
  playerLevel: number;
  wallHp: number;
  wallMaxHp: number;
  killCount: number;
  normalKillCount: number;
  pendingAffixIds: string[];
  speedBeforeAffix: BattleSpeed | null;
  affixStacks: Map<string, number>;
  unlockedTowerIds: Set<string>;
  selectedBuildSpotId: string | null;
  selectedTowerId: TowerEntityId | null;
}

export interface SkillCastState {
  id: number;
  ownerId: SkillOwnerId;
  skill: Readonly<SkillDefinition>;
  ownerAttackPower: number;
  origin: Point;
  targetIds: readonly EnemyEntityId[];
  lockedPosition: Point | null;
  nextShotAtMs: number;
  shotIndex: number;
  endsAtMs: number;
  profile: SkillRuntimeProfile;
  projectileRole: 'primary' | 'secondary' | 'activated';
}

export interface PendingHitState {
  id: number;
  source: SkillOwnerId;
  damageCategory: DamageCategory;
  skill: Readonly<SkillDefinition>;
  ownerAttackPower: number;
  targetId: EnemyEntityId | null;
  impactAtMs: number;
  origin: Point;
  lockedPosition: Point | null;
  presentationKey: string;
  projectileKey: string | null;
  profile: SkillRuntimeProfile;
  projectileRole: 'primary' | 'secondary' | 'activated';
  penetrationRemaining: number;
  hitEnemyIds: readonly EnemyEntityId[];
  penetrationDirection: Point | null;
}

export interface AreaState {
  id: number;
  source: SkillOwnerId;
  damageCategory: DamageCategory;
  skill: Readonly<SkillDefinition>;
  ownerAttackPower: number;
  center: Point;
  endAtMs: number;
  nextTickAtMs: number;
  primaryTargetId: EnemyEntityId | null;
  profile: SkillRuntimeProfile;
}

export interface DamageIntent {
  source: SkillOwnerId;
  damageCategory: DamageCategory;
  skillId: string;
  targetId: EnemyEntityId;
  amount: number;
  slowFactor: number;
  slowDurationSec: number;
  profile: SkillRuntimeProfile;
  damageRole: 'primary' | 'secondary' | 'periodic' | 'activated';
  ownerAttackPower: number;
  castId?: number;
  effectId?: string;
}

export interface MutableBattleState {
  tick: number;
  timeMs: number;
  speed: BattleSpeed;
  logicStepRemainder: number;
  seed: number;
  phase: BattlePhase;
  nextEntitySerial: number;
  nextHitSerial: number;
  nextCastSerial: number;
  nextAreaSerial: number;
  enemies: Map<EnemyEntityId, EnemyState>;
  towers: Map<TowerEntityId, TowerState>;
  buildSpots: Map<string, BuildSpotState>;
  weapon: PlayerWeaponState | null;
  towerStatsById: Map<string, TowerRuntimeStats>;
  skillCasts: Map<number, SkillCastState>;
  pendingHits: PendingHitState[];
  areas: Map<number, AreaState>;
  damageQueue: DamageIntent[];
  damageTotals: {
    weapon: number;
    towersByType: Map<TowerDefinition['id'], number>;
  };
  pendingRemoval: Set<EnemyEntityId>;
  campaign: CampaignState | null;
}

export interface EnemySnapshot {
  id: EnemyEntityId;
  definitionId: string;
  x: number;
  y: number;
  radius: number;
  color: string;
  routeDistance: number;
  hp: number;
  maxHp: number;
  tier: 'normal' | 'elite' | 'boss';
  reachedGoal: boolean;
}

export interface TowerSnapshot {
  id: TowerEntityId;
  definitionId: string;
  spotId: string;
  x: number;
  y: number;
  range: number;
  cooldownProgress: number;
  moveReadyAtMs: number;
}

export interface BuildSpotSnapshot {
  id: string;
  towerId: TowerEntityId | null;
  blockedUntilMs: number;
}

export interface BattleSnapshot {
  tick: number;
  timeMs: number;
  speed: BattleSpeed;
  phase: BattlePhase;
  wallHp: number;
  wallMaxHp: number;
  enemies: readonly Readonly<EnemySnapshot>[];
  towers: readonly Readonly<TowerSnapshot>[];
  buildSpots: readonly Readonly<BuildSpotSnapshot>[];
  selectedTowerId: TowerEntityId | null;
}

export interface AffixChoiceSummary {
  id: string;
  sourceId: string;
  name: string;
  rarity: AffixDefinition['rarity'];
  description: string;
  targetKind: AffixDefinition['targetKind'];
  targetId: string;
}

export interface BattleSummary {
  tick: number;
  timeMs: number;
  speed: BattleSpeed;
  phase: BattlePhase;
  enemyCount: number;
  wave: number;
  totalWaves: number;
  wallHp: number;
  wallMaxHp: number;
  playerLevel: number;
  levelXp: number;
  xpRequired: number;
  kills: number;
  normalKills: number;
  ammo: number;
  magazine: number;
  weaponLevel: number;
  weaponRange: number | 'global';
  playerAnchor: Readonly<Point> | null;
  towerLevels: Readonly<Record<string, number>>;
  reloadProgress: number;
  weaponDamage: number;
  towerDamage: number;
  towerDamageByType: Readonly<Record<string, number>>;
  builtTowerCount: number;
  towerBuildLimit: number;
  unlockedTowerIds: readonly string[];
  selectedBuildSpotId: string | null;
  selectedBuildSpotAnchor: Readonly<Point> | null;
  selectedTowerId: TowerEntityId | null;
  selectedTowerAnchor: Readonly<Point> | null;
  levelChoices: readonly Readonly<AffixChoiceSummary>[];
}

export type SkillEffectRuntime = SkillEffect;
