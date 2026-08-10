import type { BattleCommand } from '../commands/BattleCommand';
import type {
  BattlePhase,
  BattleSpeed,
  EnemyEntityId,
  EntityId,
  SkillOwnerId,
  TowerEntityId,
} from '../state/BattleState';

export type DomainEvent =
  | {
      type: 'battleSpeedChanged';
      speed: BattleSpeed;
    }
  | {
      type: 'battlePhaseChanged';
      phase: BattlePhase;
    }
  | {
      type: 'waveStarted';
      wave: number;
    }
  | {
      type: 'waveCompleted';
      wave: number;
    }
  | {
      type: 'enemySpawned';
      entityId: EnemyEntityId;
      enemyId: string;
      pathId: string;
    }
  | {
      type: 'enemyReachedGoal';
      entityId: EnemyEntityId;
      pathId: string;
    }
  | {
      type: 'enemyDefeated';
      entityId: EnemyEntityId;
      enemyId: string;
      x: number;
      y: number;
    }
  | {
      type: 'buffApplied';
      buffId: string;
      casterId: EnemyEntityId;
      targetId: EnemyEntityId;
      stacks: number;
    }
  | {
      type: 'buffExpired';
      buffId: string;
      targetId: EnemyEntityId;
    }
  | {
      type: 'wallDamaged';
      amount: number;
      wallHp: number;
    }
  | {
      type: 'projectileLaunched';
      source: SkillOwnerId;
      skillId: string;
      targetId: EnemyEntityId | null;
      origin: { x: number; y: number };
      travelMs: number;
      trajectory: 'straight' | 'ballistic';
      color: string;
      presentationKey: string;
      projectileKey: string | null;
      castId?: number;
      projectileId?: number;
      projectileRole?: 'primary' | 'secondary' | 'activated';
      projectileIndex?: number;
      projectileCount?: number;
      spreadDeg?: number;
    }
  | {
      type: 'projectileImpact';
      source: SkillOwnerId;
      skillId: string;
      targetId: EnemyEntityId | null;
      x: number;
      y: number;
      color: string;
      presentationKey: string;
      castId?: number;
      projectileId?: number;
      projectileRole?: 'primary' | 'secondary' | 'activated';
    }
  | {
      type: 'delayedPositionLocked';
      source: SkillOwnerId;
      skillId: string;
      targetId: EnemyEntityId | null;
      x: number;
      y: number;
      delayMs: number;
      presentationKey: string;
      castId?: number;
      projectileId?: number;
    }
  | {
      type: 'damageApplied';
      source: SkillOwnerId;
      skillId: string;
      targetId: EnemyEntityId;
      x: number;
      y: number;
      amount: number;
      castId?: number;
      effectId?: string;
      projectileRole?: 'primary' | 'secondary' | 'activated';
    }
  | {
      type: 'skillActivated';
      source: SkillOwnerId;
      skillId: string;
      castId: number;
      targetId: EnemyEntityId | null;
      presentationKey: string;
      durationMs: number;
      effectId?: string;
    }
  | {
      type: 'areaCreated';
      source: SkillOwnerId;
      skillId: string;
      areaId: number;
      x: number;
      y: number;
      radius: number;
      presentationKey: string;
    }
  | {
      type: 'areaTicked';
      source: SkillOwnerId;
      skillId: string;
      areaId: number;
      x: number;
      y: number;
      radius: number;
      presentationKey: string;
    }
  | {
      type: 'areaExpired';
      source: SkillOwnerId;
      skillId: string;
      areaId: number;
      x: number;
      y: number;
      radius: number;
      presentationKey: string;
    }
  | {
      type: 'instantAreaImpacted';
      source: SkillOwnerId;
      skillId: string;
      x: number;
      y: number;
      radius: number;
      presentationKey: string;
    }
  | {
      type: 'statusApplied';
      source: SkillOwnerId;
      skillId: string;
      targetId: EnemyEntityId;
      statusId: string;
      expiresAtMs: number;
    }
  | {
      type: 'statusExpired';
      targetId: EnemyEntityId;
      statusId: string;
    }
  | {
      type: 'statusTicked';
      source: SkillOwnerId;
      skillId: string;
      targetId: EnemyEntityId;
      statusId: string;
      amount: number;
    }
  | {
      type: 'towerCooldownAuraChanged';
      source: TowerEntityId;
      target: TowerEntityId;
      rate: number;
      active: boolean;
    }
  | {
      type: 'controlStarted';
      source: SkillOwnerId;
      skillId: string;
      targetId: EnemyEntityId;
      x: number;
      y: number;
      durationMs: number;
      transitionMs: number;
      hidden: boolean;
      from: { x: number; y: number };
      to: { x: number; y: number };
    }
  | {
      type: 'controlTransitioned';
      source: SkillOwnerId;
      skillId: string;
      targetId: EnemyEntityId;
      x: number;
      y: number;
      hidden: boolean;
    }
  | {
      type: 'controlEnded';
      source: SkillOwnerId;
      skillId: string;
      targetId: EnemyEntityId;
      x: number;
      y: number;
    }
  | {
      type: 'towerBuilt';
      towerId: TowerEntityId;
      definitionId: string;
      spotId: string;
    }
  | {
      type: 'towerSold';
      towerId: TowerEntityId;
      spotId: string;
    }
  | {
      type: 'towerMoved';
      towerId: TowerEntityId;
      fromSpotId: string;
      toSpotId: string;
    }
  | {
      type: 'affixApplied';
      affixId: string;
    }
  | {
      type: 'restartRequested';
    }
  | {
      type: 'commandRejected';
      commandType: BattleCommand['type'];
      reason: string;
      entityId?: EntityId;
    };
