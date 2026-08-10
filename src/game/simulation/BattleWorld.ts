import type { BattleContent } from '../../content/loadBattleContent';
import type { EnemyDefinition } from '../../content/schemas/enemySchema';
import type { MapDefinition, Point } from '../../content/schemas/mapSchema';
import type { BattleCommand } from './commands/BattleCommand';
import type { DomainEvent } from './events/DomainEvent';
import { SeededRandom } from './random/SeededRandom';
import { RouteSampler } from './routes/RouteSampler';
import { getLevelProgress } from './progression';
import { getTowerBuildLimit } from './towerBuildLimit';
import type {
  BattleSnapshot,
  BattleSummary,
  MutableBattleState,
  TowerRuntimeStats,
  WeaponRuntimeStats,
} from './state/BattleState';
import { CleanupSystem } from './systems/CleanupSystem';
import { BuffSystem } from './systems/BuffSystem';
import { SkillSystem } from './systems/SkillSystem';
import {
  CommandSystem,
  createSkillRuntimeStates,
  createTowerRuntimeStats,
} from './systems/CommandSystem';
import { RouteMovementSystem } from './systems/RouteMovementSystem';
import type { SystemContext } from './systems/SystemContext';
import { WaveSystem } from './systems/WaveSystem';
import {
  buildSkillRuntimeProfile,
  cooldownMultiplier,
} from './systems/SkillRuntimeProfile';

export type BattleWorldOptions =
  | {
      seed: number;
      content: BattleContent;
    }
  | {
      seed: number;
      map: Readonly<MapDefinition>;
      enemies: readonly Readonly<EnemyDefinition>[];
    };

export class BattleWorld {
  private readonly state: MutableBattleState;
  private readonly commandQueue: BattleCommand[] = [];
  private readonly eventQueue: DomainEvent[] = [];
  private readonly commandSystem = new CommandSystem();
  private readonly waveSystem = new WaveSystem();
  private readonly movementSystem = new RouteMovementSystem();
  private readonly skillSystem = new SkillSystem();
  private readonly cleanupSystem = new CleanupSystem();
  private readonly buffSystem = new BuffSystem();
  private readonly context: SystemContext;
  private snapshot: Readonly<BattleSnapshot>;

  constructor(options: BattleWorldOptions) {
    let content: BattleContent | null;
    let map: Readonly<MapDefinition>;
    let enemies: readonly Readonly<EnemyDefinition>[];
    if ('content' in options) {
      content = options.content;
      map = content.map;
      enemies = content.enemies;
    } else {
      content = null;
      map = options.map;
      enemies = options.enemies;
    }
    const campaign = content
      ? {
          waveIndex: 0,
          timelineStartedAtMs: null,
          waveStartedAtMs: null,
          scheduledSpawns: [],
          startedWaveIndexes: new Set<number>(),
          completedWaveIndexes: new Set<number>(),
          spawnOrdinal: 0,
          waveProgressByIndex: new Map(),
          levelProgressWaveIndex: 0,
          allWavesSpawned: false,
          playerLevel: 1,
          wallHp: 1000,
          wallMaxHp: 1000,
          killCount: 0,
          normalKillCount: 0,
          pendingAffixIds: [],
          speedBeforeAffix: null,
          affixStacks: new Map<string, number>(),
          unlockedTowerIds: new Set<string>(),
          selectedBuildSpotId: null,
          selectedTowerId: null,
        }
      : null;

    this.state = {
      tick: 0,
      timeMs: 0,
      speed: 1,
      logicStepRemainder: 0,
      seed: options.seed,
      phase: content ? 'countdown' : 'active',
      nextEntitySerial: 1,
      nextHitSerial: 1,
      nextCastSerial: 1,
      nextAreaSerial: 1,
      enemies: new Map(),
      towers: new Map(),
      buildSpots: new Map(
        map.buildSpots.map((spot) => [
          spot.id,
          { id: spot.id, towerId: null, blockedUntilMs: 0 },
        ]),
      ),
      weapon: content ? this.createWeaponState(content) : null,
      towerStatsById: content
        ? new Map(
            content.towers.map((tower) => [
              tower.id,
              createTowerRuntimeStats(tower),
            ]),
          )
        : new Map<string, TowerRuntimeStats>(),
      skillCasts: new Map(),
      campaign,
      pendingHits: [],
      areas: new Map(),
      damageQueue: [],
      damageTotals: { weapon: 0, towersByType: new Map() },
      pendingRemoval: new Set(),
    };

    const enemyDefinitions = new Map<string, Readonly<EnemyDefinition>>(
      enemies.map((definition) => [definition.id, definition]),
    );
    const routes = new Map<string, RouteSampler>(
      map.paths.map((path) => [path.id, new RouteSampler(path)]),
    );
    const routeLanes = new Map<string, readonly number[]>(
      map.paths.map((path) => [path.id, path.laneOffsets]),
    );
    const muzzle = map.anchors.find((anchor) => anchor.kind === 'muzzle');
    const wall = map.anchors.find((anchor) => anchor.kind === 'wall');

    this.context = {
      state: this.state,
      commands: this.commandQueue,
      enemyDefinitions,
      routes,
      routeLanes,
      campaignContent: content,
      playerMuzzle: muzzle ? toPoint(muzzle.x, muzzle.y) : null,
      wallAnchor: wall ? toPoint(wall.x, wall.y) : null,
      random: new SeededRandom(options.seed),
      emit: (event) => this.eventQueue.push(event),
    };
    this.snapshot = this.createSnapshot();
  }

  enqueueCommand(command: BattleCommand): void {
    this.commandQueue.push(command);
  }

  advanceFixedFrame(deltaMs: number): void {
    this.commandSystem.update(this.context);
    this.state.logicStepRemainder += this.state.speed;
    const logicSteps = Math.floor(this.state.logicStepRemainder);
    this.state.logicStepRemainder -= logicSteps;

    for (let step = 0; step < logicSteps; step += 1) {
      this.state.tick += 1;
      this.state.timeMs += deltaMs;

      if (this.state.campaign) {
        this.waveSystem.update(this.context);
        if (this.state.phase === 'active') {
          this.movementSystem.update(this.context, deltaMs);
          this.skillSystem.update(this.context, deltaMs);
          this.buffSystem.update(this.context);
          this.waveSystem.update(this.context);
        }
      } else {
        this.movementSystem.update(this.context, deltaMs);
      }
      this.cleanupSystem.update(this.context);
    }

    this.snapshot = this.createSnapshot();
  }

  getSnapshot(): Readonly<BattleSnapshot> {
    return this.snapshot;
  }

  getSummary(): Readonly<BattleSummary> {
    const campaign = this.state.campaign;
    const weapon = this.state.weapon;
    const content = this.context.campaignContent;
    const selectedBuildSpot = campaign?.selectedBuildSpotId
      ? content?.map.buildSpots.find(
          (spot) => spot.id === campaign.selectedBuildSpotId,
        )
      : null;
    const selectedTower = campaign?.selectedTowerId
      ? this.state.towers.get(campaign.selectedTowerId)
      : null;
    const reloadProgress =
      weapon && weapon.reloadUntilMs > this.state.timeMs
        ? 1 -
          (weapon.reloadUntilMs - this.state.timeMs) /
            (weapon.stats.reloadDurationSec * 1000)
        : 0;
    const levelChoices =
      campaign && content
        ? campaign.pendingAffixIds.flatMap((affixId) => {
            const affix = content.affixById.get(affixId);
            return affix
              ? [
                  Object.freeze({
                    id: affix.id,
                    sourceId: affix.sourceId,
                    name: affix.name,
                    rarity: affix.rarity,
                    description: affix.description,
                    targetKind: affix.targetKind,
                    targetId: affix.targetId,
                  }),
                ]
              : [];
          })
        : [];
    const levelProgress =
      campaign && content
        ? getLevelProgress(
            campaign,
            content.waves.waves,
            this.context.enemyDefinitions,
          )
        : { current: 0, required: 0 };
    const towerDamageByType = Object.freeze(
      Object.fromEntries(this.state.damageTotals.towersByType.entries()),
    );
    const towerDamage = Object.values(towerDamageByType).reduce(
      (total, damage) => total + damage,
      0,
    );
    const weaponLevel = content
      ? getBdLevel(
          content.affixes,
          campaign?.affixStacks,
          'weapon',
          content.weapon.id,
        )
      : 1;
    const weaponSkill = content
      ? content.weapon.skillIds
          .map((skillId) => content.skillById.get(skillId))
          .find((skill) => skill?.ownerKind === 'weapon')
      : undefined;
    const weaponProfile = weaponSkill
      ? buildSkillRuntimeProfile(this.context, weaponSkill.id, 'weapon')
      : null;
    const weaponRange = weaponSkill
      ? typeof weaponSkill.targeting.range === 'number'
        ? weaponSkill.targeting.range *
          Math.max(0.05, 1 + (weaponProfile?.rangeRate ?? 0))
        : weaponSkill.targeting.range
      : 0;
    const playerMapAnchor = content?.map.anchors.find(
      (anchor) => anchor.kind === 'player',
    );
    const towerLevels = Object.freeze(
      Object.fromEntries(
        (content?.towers ?? []).map((tower) => [
          tower.id,
          getBdLevel(
            content?.affixes ?? [],
            campaign?.affixStacks,
            'tower',
            tower.id,
          ),
        ]),
      ),
    );

    return Object.freeze({
      tick: this.state.tick,
      timeMs: this.state.timeMs,
      speed: this.state.speed,
      phase: this.state.phase,
      enemyCount: this.state.enemies.size,
      wave: campaign
        ? Math.min(campaign.waveIndex + 1, content?.waves.waves.length ?? 1)
        : 0,
      totalWaves: content?.waves.waves.length ?? 0,
      wallHp: campaign?.wallHp ?? 0,
      wallMaxHp: campaign?.wallMaxHp ?? 0,
      playerLevel: campaign?.playerLevel ?? 1,
      levelXp: levelProgress.current,
      xpRequired: levelProgress.required,
      kills: campaign?.killCount ?? 0,
      normalKills: campaign?.normalKillCount ?? 0,
      ammo: weapon?.ammo ?? 0,
      magazine: weapon?.stats.magazine ?? 0,
      weaponLevel,
      weaponRange,
      playerAnchor: playerMapAnchor
        ? Object.freeze({ x: playerMapAnchor.x, y: playerMapAnchor.y })
        : null,
      towerLevels,
      reloadProgress: Math.max(0, Math.min(reloadProgress, 1)),
      weaponDamage: this.state.damageTotals.weapon,
      towerDamage,
      towerDamageByType,
      builtTowerCount: this.state.towers.size,
      towerBuildLimit: campaign
        ? getTowerBuildLimit(
            campaign.playerLevel,
            content?.map.buildSpots.length ?? 0,
          )
        : 0,
      unlockedTowerIds: Object.freeze([
        ...(campaign?.unlockedTowerIds ?? new Set<string>()),
      ]),
      selectedBuildSpotId: campaign?.selectedBuildSpotId ?? null,
      selectedBuildSpotAnchor: selectedBuildSpot
        ? Object.freeze({ x: selectedBuildSpot.x, y: selectedBuildSpot.y })
        : null,
      selectedTowerId: campaign?.selectedTowerId ?? null,
      selectedTowerAnchor: selectedTower
        ? Object.freeze({
            x: selectedTower.position.x,
            y: selectedTower.position.y,
          })
        : null,
      levelChoices: Object.freeze(levelChoices),
    });
  }

  drainEvents(): readonly DomainEvent[] {
    return this.eventQueue.splice(0);
  }

  private createWeaponState(content: BattleContent) {
    const stats = createWeaponRuntimeStats(content.weapon);
    return {
      definition: content.weapon,
      stats,
      ammo: stats.magazine,
      lastShotAtMs: Number.NEGATIVE_INFINITY,
      reloadUntilMs: 0,
      skillStates: createSkillRuntimeStates(
        content.weapon.skillIds,
        content.skillById,
        0,
      ),
    };
  }

  private createSnapshot(): Readonly<BattleSnapshot> {
    return Object.freeze({
      tick: this.state.tick,
      timeMs: this.state.timeMs,
      speed: this.state.speed,
      phase: this.state.phase,
      wallHp: this.state.campaign?.wallHp ?? 0,
      wallMaxHp: this.state.campaign?.wallMaxHp ?? 0,
      enemies: Object.freeze(
        Array.from(this.state.enemies.values(), (enemy) =>
          Object.freeze({
            id: enemy.id,
            definitionId: enemy.definition.id,
            x: enemy.position.x,
            y: enemy.position.y,
            radius: enemy.definition.radius,
            color: enemy.definition.color,
            routeDistance: enemy.routeDistance,
            hp: enemy.hp,
            maxHp: enemy.maxHp,
            tier: enemy.definition.tier,
            reachedGoal: enemy.reachedGoal,
          }),
        ),
      ),
      towers: Object.freeze(
        Array.from(this.state.towers.values(), (tower) =>
          Object.freeze({
            id: tower.id,
            definitionId: tower.definition.id,
            spotId: tower.spotId,
            x: tower.position.x,
            y: tower.position.y,
            range: this.getTowerRange(tower),
            cooldownProgress: this.getTowerCooldownProgress(tower),
            moveReadyAtMs: tower.moveReadyAtMs,
          }),
        ),
      ),
      buildSpots: Object.freeze(
        Array.from(this.state.buildSpots.values(), (spot) =>
          Object.freeze({
            id: spot.id,
            towerId: spot.towerId,
            blockedUntilMs: spot.blockedUntilMs,
          }),
        ),
      ),
      selectedTowerId: this.state.campaign?.selectedTowerId ?? null,
    });
  }

  private getTowerRange(
    tower: MutableBattleState['towers'] extends Map<string, infer T>
      ? T
      : never,
  ): number {
    const skill = tower.skillStates.values().next().value as
      import('./state/BattleState').SkillRuntimeState | undefined;
    if (!skill || !this.context.campaignContent) return 0;
    const profile = buildSkillRuntimeProfile(
      this.context,
      skill.definition.id,
      tower.id,
    );
    return typeof skill.definition.targeting.range === 'number'
      ? skill.definition.targeting.range * Math.max(0.05, 1 + profile.rangeRate)
      : 0;
  }

  private getTowerCooldownProgress(
    tower: MutableBattleState['towers'] extends Map<string, infer T>
      ? T
      : never,
  ): number {
    const runtime = tower.skillStates.values().next().value as
      import('./state/BattleState').SkillRuntimeState | undefined;
    if (!runtime) return 1;
    if (
      runtime.activeCastId !== null &&
      !Number.isFinite(runtime.nextReadyAtMs)
    ) {
      return 0;
    }
    if (runtime.nextReadyAtMs <= this.state.timeMs) return 1;

    const profile = buildSkillRuntimeProfile(
      this.context,
      runtime.definition.id,
      tower.id,
    );
    const cooldownMs =
      runtime.nextReadyAtMs > runtime.initialReadyAtMs
        ? runtime.definition.activation.cooldownMs * cooldownMultiplier(profile)
        : runtime.definition.activation.initialCooldownMs;
    if (cooldownMs <= 0) return 1;
    const startedAtMs = runtime.nextReadyAtMs - cooldownMs;
    return Math.max(
      0,
      Math.min(1, (this.state.timeMs - startedAtMs) / cooldownMs),
    );
  }
}

function createWeaponRuntimeStats(
  weapon: BattleContent['weapon'],
): WeaponRuntimeStats {
  return {
    attackPower: weapon.attackPower,
    magazine: weapon.magazine,
    reloadDurationSec: weapon.reloadDurationSec,
  };
}

function toPoint(x: number, y: number): Point {
  return { x, y };
}

function getBdLevel(
  affixes: BattleContent['affixes'],
  affixStacks: ReadonlyMap<string, number> | undefined,
  targetKind: 'weapon' | 'tower',
  targetId: string,
): number {
  const upgradeStacks = affixes
    .filter(
      (affix) => affix.targetKind === targetKind && affix.targetId === targetId,
    )
    .reduce((total, affix) => total + (affixStacks?.get(affix.id) ?? 0), 0);
  return 1 + upgradeStacks;
}
