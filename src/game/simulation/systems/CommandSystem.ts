import type { Point } from '../../../content/schemas/mapSchema';
import { applyAffixChoice } from './AffixSystem';
import type { BattleCommand } from '../commands/BattleCommand';
import { getTowerBuildLimit } from '../towerBuildLimit';
import type {
  BattleSpeed,
  EnemyEntityId,
  EnemyState,
  SkillRuntimeState,
  TowerEntityId,
  TowerRuntimeStats,
} from '../state/BattleState';
import type { SkillDefinition } from '../../../content/schemas/combatSchema';
import type { SystemContext } from './SystemContext';

export class CommandSystem {
  update(context: SystemContext): void {
    let command: BattleCommand | undefined;

    while ((command = context.commands.shift())) {
      switch (command.type) {
        case 'setBattleSpeed':
          this.setSpeed(context, command.speed);
          break;
        case 'spawnEnemy':
          spawnEnemy(context, command.enemyId, command.pathId);
          break;
        case 'selectBuildSpot':
          this.selectBuildSpot(context, command.spotId);
          break;
        case 'selectTower':
          this.selectTower(context, command.towerId);
          break;
        case 'dismissSelection':
          this.dismissSelection(context);
          break;
        case 'buildTower':
          this.buildTower(context, command.spotId, command.towerId);
          break;
        case 'sellTower':
          this.sellTower(context, command.towerId);
          break;
        case 'moveTower':
          this.moveTower(context, command.towerId, command.destinationSpotId);
          break;
        case 'chooseAffix':
          if (!applyAffixChoice(context, command.affixId)) {
            this.reject(context, command, '当前没有可选择的对应词条');
          }
          break;
        case 'restartBattle':
          context.emit({ type: 'restartRequested' });
          break;
      }
    }
  }

  private setSpeed(context: SystemContext, speed: BattleSpeed): void {
    const campaign = context.state.campaign;
    if (
      campaign &&
      (context.state.phase === 'victory' || context.state.phase === 'defeat')
    ) {
      this.reject(
        context,
        { type: 'setBattleSpeed', speed },
        '当前阶段不可调整倍速',
      );
      return;
    }
    if (campaign?.pendingAffixIds.length) {
      if (context.state.speed !== speed) {
        this.reject(context, { type: 'setBattleSpeed', speed }, '请先选择词条');
      }
      return;
    }
    if (context.state.speed === speed) return;
    context.state.speed = speed;
    context.emit({ type: 'battleSpeedChanged', speed });
  }

  private selectBuildSpot(context: SystemContext, spotId: string): void {
    const campaign = context.state.campaign;
    const spot = context.state.buildSpots.get(spotId);
    if (!campaign || !spot) {
      this.reject(context, { type: 'selectBuildSpot', spotId }, '未知塔基');
      return;
    }
    if (spot.towerId || spot.blockedUntilMs > context.state.timeMs) {
      this.reject(
        context,
        { type: 'selectBuildSpot', spotId },
        '塔基当前不可建造',
      );
      return;
    }
    campaign.selectedBuildSpotId = spotId;
    campaign.selectedTowerId = null;
  }

  private selectTower(context: SystemContext, towerId: TowerEntityId): void {
    const campaign = context.state.campaign;
    if (!campaign || !context.state.towers.has(towerId)) {
      this.reject(context, { type: 'selectTower', towerId }, '未知防御塔');
      return;
    }
    campaign.selectedBuildSpotId = null;
    campaign.selectedTowerId = towerId;
  }

  private dismissSelection(context: SystemContext): void {
    const campaign = context.state.campaign;
    if (!campaign) return;
    campaign.selectedBuildSpotId = null;
    campaign.selectedTowerId = null;
  }

  private buildTower(
    context: SystemContext,
    spotId: string,
    towerDefinitionId: string,
  ): void {
    const campaign = context.state.campaign;
    const content = context.campaignContent;
    const spot = context.state.buildSpots.get(spotId);
    const definition = content?.towerById.get(towerDefinitionId);
    const mapSpot = content?.map.buildSpots.find(
      (entry) => entry.id === spotId,
    );
    if (!campaign || !content || !spot || !definition || !mapSpot) {
      this.reject(
        context,
        { type: 'buildTower', spotId, towerId: towerDefinitionId },
        '塔基或防御塔不存在',
      );
      return;
    }
    if (!campaign.unlockedTowerIds.has(definition.id)) {
      this.reject(
        context,
        { type: 'buildTower', spotId, towerId: towerDefinitionId },
        '防御塔尚未解锁',
      );
      return;
    }
    if (
      context.state.towers.size >=
      getTowerBuildLimit(campaign.playerLevel, content.map.buildSpots.length)
    ) {
      this.reject(
        context,
        { type: 'buildTower', spotId, towerId: towerDefinitionId },
        '防御塔数量已达上限',
      );
      return;
    }
    if (spot.towerId || spot.blockedUntilMs > context.state.timeMs) {
      this.reject(
        context,
        { type: 'buildTower', spotId, towerId: towerDefinitionId },
        '塔基当前不可建造',
      );
      return;
    }

    const towerId =
      `entity.tower.${context.state.nextEntitySerial}` as TowerEntityId;
    context.state.nextEntitySerial += 1;
    const skillStates = createSkillRuntimeStates(
      definition.skillIds,
      content.skillById,
      context.state.timeMs,
    );
    for (const runtime of skillStates.values()) {
      runtime.nextReadyAtMs = context.state.timeMs;
      runtime.initialReadyAtMs = context.state.timeMs;
    }
    context.state.towers.set(towerId, {
      id: towerId,
      definition,
      spotId,
      position: { x: mapSpot.x, y: mapSpot.y },
      moveReadyAtMs: 0,
      skillStates,
    });
    spot.towerId = towerId;
    campaign.selectedBuildSpotId = null;
    campaign.selectedTowerId = towerId;
    context.emit({
      type: 'towerBuilt',
      towerId,
      definitionId: definition.id,
      spotId,
    });
  }

  private sellTower(context: SystemContext, towerId: TowerEntityId): void {
    const campaign = context.state.campaign;
    const tower = context.state.towers.get(towerId);
    const spot = tower ? context.state.buildSpots.get(tower.spotId) : null;
    if (!campaign || !tower || !spot) {
      this.reject(context, { type: 'sellTower', towerId }, '未知防御塔');
      return;
    }
    context.state.towers.delete(towerId);
    spot.towerId = null;
    spot.blockedUntilMs =
      context.state.timeMs + tower.definition.sellBlockSec * 1000;
    campaign.selectedTowerId = null;
    context.emit({ type: 'towerSold', towerId, spotId: spot.id });
  }

  private moveTower(
    context: SystemContext,
    towerId: TowerEntityId,
    destinationSpotId: string,
  ): void {
    const campaign = context.state.campaign;
    const content = context.campaignContent;
    const tower = context.state.towers.get(towerId);
    const destination = context.state.buildSpots.get(destinationSpotId);
    const destinationDefinition = content?.map.buildSpots.find(
      (spot) => spot.id === destinationSpotId,
    );
    const origin = tower ? context.state.buildSpots.get(tower.spotId) : null;
    if (
      !campaign ||
      !tower ||
      !origin ||
      !destination ||
      !destinationDefinition
    ) {
      this.reject(
        context,
        { type: 'moveTower', towerId, destinationSpotId },
        '防御塔或目标塔基不存在',
      );
      return;
    }
    if (tower.moveReadyAtMs > context.state.timeMs) {
      this.reject(
        context,
        { type: 'moveTower', towerId, destinationSpotId },
        '防御塔仍在迁移冷却',
      );
      return;
    }
    if (
      destination.towerId ||
      destination.blockedUntilMs > context.state.timeMs
    ) {
      this.reject(
        context,
        { type: 'moveTower', towerId, destinationSpotId },
        '目标塔基不可用',
      );
      return;
    }

    const fromSpotId = tower.spotId;
    origin.towerId = null;
    destination.towerId = towerId;
    tower.spotId = destinationSpotId;
    tower.position = toPoint(destinationDefinition.x, destinationDefinition.y);
    tower.moveReadyAtMs =
      context.state.timeMs + tower.definition.moveCooldownSec * 1000;
    campaign.selectedTowerId = towerId;
    context.emit({
      type: 'towerMoved',
      towerId,
      fromSpotId,
      toSpotId: destinationSpotId,
    });
  }

  private reject(
    context: SystemContext,
    command: BattleCommand,
    reason: string,
  ): void {
    context.emit({
      type: 'commandRejected',
      commandType: command.type,
      reason,
    });
  }
}

export function spawnEnemy(
  context: SystemContext,
  enemyId: string,
  pathId: string,
  options: {
    laneOffset?: number;
    routeDistance?: number;
    hpMultiplier?: number;
    eventHpMultiplier?: number;
    speedMultiplier?: number;
    attackMultiplier?: number;
    waveIndex?: number;
  } = {},
): EnemyEntityId | null {
  const definition = context.enemyDefinitions.get(enemyId);
  const route = context.routes.get(pathId);

  if (!definition || !route) {
    context.emit({
      type: 'commandRejected',
      commandType: 'spawnEnemy',
      reason: !definition ? `未知敌人定义：${enemyId}` : `未知路径：${pathId}`,
    });
    return null;
  }

  const entityId =
    `entity.enemy.${context.state.nextEntitySerial}` as EnemyEntityId;
  context.state.nextEntitySerial += 1;
  const laneOffset = options.laneOffset ?? context.random.nextInt(-24, 24);
  const hpMultiplier =
    definition.healthScaling === 'wave'
      ? (options.eventHpMultiplier ?? options.hpMultiplier ?? 1)
      : 1;
  const enemy: EnemyState = {
    id: entityId,
    definition,
    pathId,
    routeDistance: Math.min(
      Math.max(options.routeDistance ?? 0, 0),
      route.totalLength,
    ),
    laneOffset,
    position: route.sample(0, laneOffset),
    hp: definition.maxHp * hpMultiplier,
    maxHp: definition.maxHp * hpMultiplier,
    speedMultiplier: options.speedMultiplier ?? 1,
    attackMultiplier: options.attackMultiplier ?? 1,
    slowFactor: 1,
    slowUntilMs: 0,
    lastWallAttackMs: Number.NEGATIVE_INFINITY,
    reachedGoal: false,
    waveIndex: options.waveIndex ?? null,
    targetLayer: definition.targetLayer,
    statusTags: new Set(),
    controlState: null,
    activeBuffs: new Map(),
    activeStatuses: new Map(),
    triggeredBuffIds: new Set(),
  };

  context.state.enemies.set(entityId, enemy);
  context.emit({ type: 'enemySpawned', entityId, enemyId, pathId });
  return entityId;
}

export function createTowerRuntimeStats(
  definition: Readonly<{ attackPower: number }>,
): TowerRuntimeStats {
  return { attackPower: definition.attackPower };
}

export function createSkillRuntimeStates(
  skillIds: readonly string[],
  skillById: ReadonlyMap<string, Readonly<SkillDefinition>>,
  nowMs: number,
): Map<string, SkillRuntimeState> {
  const states = new Map<string, SkillRuntimeState>();
  for (const skillId of skillIds) {
    const definition = skillById.get(skillId);
    if (!definition) continue;
    const readyAt = nowMs + definition.activation.initialCooldownMs;
    states.set(skillId, {
      definition,
      nextReadyAtMs: readyAt,
      initialReadyAtMs: readyAt,
      activeCastId: null,
      cooldownCreditMs: 0,
    });
  }
  return states;
}

function toPoint(x: number, y: number): Point {
  return { x, y };
}
