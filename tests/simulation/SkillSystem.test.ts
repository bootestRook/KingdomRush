import { describe, expect, it } from 'vitest';

import { loadEmeraldBastionContent } from '../../src/content/loadBattleContent';
import { SeededRandom } from '../../src/game/simulation/random/SeededRandom';
import type { DomainEvent } from '../../src/game/simulation/events/DomainEvent';
import type {
  CampaignState,
  EnemyEntityId,
  EnemyState,
  MutableBattleState,
  TowerEntityId,
} from '../../src/game/simulation/state/BattleState';
import {
  createSkillRuntimeStates,
  createTowerRuntimeStats,
} from '../../src/game/simulation/systems/CommandSystem';
import { SkillSystem } from '../../src/game/simulation/systems/SkillSystem';
import type { RandomSource } from '../../src/game/simulation/random/RandomSource';
import type { SystemContext } from '../../src/game/simulation/systems/SystemContext';
import { RouteSampler } from '../../src/game/simulation/routes/RouteSampler';

function createContext(
  skillId: string,
  enemyPositions: readonly number[],
  enemyYPositions: readonly number[] = [],
  affixIds: readonly string[] = [],
  random: RandomSource = new SeededRandom(7),
): SystemContext & { events: DomainEvent[] } {
  const content = loadEmeraldBastionContent();
  const isWeaponSkill = skillId === 'skill.weapon.rifle';
  const tower =
    content.towers.find((candidate) => candidate.skillIds.includes(skillId)) ??
    content.towerById.get('tower.quantum')!;
  const enemies = new Map<EnemyEntityId, EnemyState>();
  enemyPositions.forEach((x, index) => {
    const definition = content.enemyById.get('enemy.raider')!;
    const id = `entity.enemy.${index + 10}` as EnemyEntityId;
    enemies.set(id, {
      id,
      definition,
      pathId: 'route.left',
      routeDistance: 100 + index,
      laneOffset: 0,
      position: { x, y: enemyYPositions[index] ?? 0 },
      hp: definition.maxHp,
      maxHp: definition.maxHp,
      speedMultiplier: 1,
      attackMultiplier: 1,
      slowFactor: 1,
      slowUntilMs: 0,
      lastWallAttackMs: Number.NEGATIVE_INFINITY,
      reachedGoal: false,
      waveIndex: null,
      targetLayer: 'ground',
      statusTags: new Set(),
      controlState: null,
      activeBuffs: new Map(),
      triggeredBuffIds: new Set(),
    });
  });
  const towerId = 'entity.tower.1' as TowerEntityId;
  const state: MutableBattleState = {
    tick: 0,
    timeMs: 0,
    speed: 1,
    logicStepRemainder: 0,
    seed: 7,
    phase: 'active',
    nextEntitySerial: 30,
    nextHitSerial: 1,
    nextCastSerial: 1,
    nextAreaSerial: 1,
    enemies,
    towers: new Map([
      [
        towerId,
        {
          id: towerId,
          definition: tower,
          spotId: 'build-spot.01',
          position: { x: 0, y: 0 },
          moveReadyAtMs: 0,
          skillStates: createSkillRuntimeStates(
            isWeaponSkill ? [] : [skillId],
            content.skillById,
            0,
          ),
        },
      ],
    ]),
    buildSpots: new Map(),
    weapon: isWeaponSkill
      ? {
          definition: content.weapon,
          stats: {
            attackPower: content.weapon.attackPower,
            magazine: content.weapon.magazine,
            reloadDurationSec: content.weapon.reloadDurationSec,
          },
          ammo: content.weapon.magazine,
          lastShotAtMs: Number.NEGATIVE_INFINITY,
          reloadUntilMs: 0,
          skillStates: createSkillRuntimeStates(
            content.weapon.skillIds,
            content.skillById,
            0,
          ),
        }
      : null,
    towerStatsById: new Map([[tower.id, createTowerRuntimeStats(tower)]]),
    skillCasts: new Map(),
    pendingHits: [],
    areas: new Map(),
    damageQueue: [],
    damageTotals: { weapon: 0, towersByType: new Map() },
    pendingRemoval: new Set(),
    campaign:
      affixIds.length > 0
        ? ({
            waveIndex: 0,
            timelineStartedAtMs: null,
            waveStartedAtMs: null,
            scheduledSpawns: [],
            startedWaveIndexes: new Set(),
            completedWaveIndexes: new Set(),
            spawnOrdinal: 0,
            waveProgressByIndex: new Map(),
            levelProgressWaveIndex: 0,
            allWavesSpawned: false,
            playerLevel: 2,
            wallHp: 1000,
            wallMaxHp: 1000,
            killCount: 0,
            normalKillCount: 0,
            pendingAffixIds: [],
            speedBeforeAffix: null,
            affixStacks: new Map(affixIds.map((id) => [id, 1] as const)),
            unlockedTowerIds: new Set([tower.id]),
            selectedBuildSpotId: null,
            selectedTowerId: null,
          } satisfies CampaignState)
        : null,
  };
  for (const runtime of state.towers.get(towerId)!.skillStates.values()) {
    runtime.nextReadyAtMs = 0;
  }
  for (const runtime of state.weapon?.skillStates.values() ?? []) {
    runtime.nextReadyAtMs = 0;
  }
  const events: DomainEvent[] = [];
  return Object.assign(
    {
      state,
      commands: [],
      enemyDefinitions: new Map(
        content.enemies.map((enemy) => [enemy.id, enemy] as const),
      ),
      routes: new Map(
        content.map.paths.map(
          (path) => [path.id, new RouteSampler(path)] as const,
        ),
      ),
      routeLanes: new Map(
        content.map.paths.map((path) => [path.id, path.laneOffsets] as const),
      ),
      campaignContent: content,
      playerMuzzle: { x: 0, y: 0 },
      wallAnchor: { x: 540, y: 200 },
      random,
      emit: (event: DomainEvent) => events.push(event),
    },
    { events },
  );
}

describe('模块化技能运行时', () => {
  it('连发词条会按增加后的发数继续推进同一轮射击', () => {
    const context = createContext(
      'skill.weapon.rifle',
      [100],
      [],
      ['affix.rifle.burst'],
    );
    const system = new SkillSystem();

    system.update(context);
    context.state.timeMs = 100;
    system.update(context);

    expect(
      context.events.filter(
        (event) =>
          event.type === 'projectileLaunched' && event.source === 'weapon',
      ),
    ).toHaveLength(2);
  });

  it('齐射词条会生成多枚伤害与带对称散射信息的子弹', () => {
    const context = createContext(
      'skill.weapon.rifle',
      [100],
      [],
      ['affix.rifle.volley'],
    );
    const system = new SkillSystem();

    system.update(context);
    const launches = context.events.filter(
      (event): event is Extract<DomainEvent, { type: 'projectileLaunched' }> =>
        event.type === 'projectileLaunched' && event.source === 'weapon',
    );

    expect(launches).toHaveLength(2);
    expect(launches.map((event) => event.projectileIndex)).toEqual([0, 1]);
    expect(launches.map((event) => event.projectileCount)).toEqual([2, 2]);
    expect(launches.map((event) => event.spreadDeg)).toEqual([5, 5]);
    expect(context.state.pendingHits).toHaveLength(2);

    context.state.timeMs = 100;
    system.update(context);
    expect(
      context.events.filter(
        (event) => event.type === 'damageApplied' && event.source === 'weapon',
      ),
    ).toHaveLength(2);
  });

  it('额外释放词条可以选到基础索敌上限之外的不同目标', () => {
    const context = createContext(
      'skill.tower.fuel',
      [100, 120],
      [],
      ['affix.fuel.multi-release'],
    );

    new SkillSystem().update(context);

    const targets = context.events
      .filter(
        (event): event is Extract<DomainEvent, { type: 'projectileLaunched' }> =>
          event.type === 'projectileLaunched' &&
          event.source === 'entity.tower.1',
      )
      .map((event) => event.targetId);
    expect(targets).toHaveLength(2);
    expect(new Set(targets).size).toBe(2);
  });

  it('穿透词条沿首发方向命中射线上的下一个目标，不会弹射到侧面目标', () => {
    const context = createContext(
      'skill.weapon.rifle',
      [100, 300, 110],
      [0, 0, -100],
      ['affix.rifle.penetration'],
    );
    const system = new SkillSystem();

    system.update(context);
    context.state.timeMs = 100;
    system.update(context);

    expect(context.state.pendingHits[0]?.targetId).toBe('entity.enemy.11');
    expect(
      context.events.filter(
        (event) =>
          event.type === 'projectileLaunched' && event.source === 'weapon',
      ),
    ).toHaveLength(2);
  });

  it('冰封塔复用范围伤害与减速模块', () => {
    const context = createContext('skill.tower.ice', [100]);
    const enemy = [...context.state.enemies.values()][0]!;

    new SkillSystem().update(context);

    expect(enemy.hp).toBe(160);
    expect(enemy.slowFactor).toBe(0.7);
    expect(enemy.slowUntilMs).toBe(2000);
    expect(
      context.events.filter((event) => event.type === 'instantAreaImpacted'),
    ).toContainEqual(
      expect.objectContaining({
        presentationKey: 'tower-ice',
        radius: 210,
      }),
    );
  });

  it('冰封冻结只按实际伤害判定，不被减速事件重复触发', () => {
    let randomCalls = 0;
    const random: RandomSource = {
      nextFloat: () => {
        randomCalls += 1;
        return randomCalls === 1 ? 0.8 : 0.2;
      },
      nextInt: () => 0,
      pick: <T>(items: readonly T[]) => items[0]!,
    };
    const context = createContext(
      'skill.tower.ice',
      [100],
      [],
      [
        'affix.unlock.ice',
        'affix.ice.damage',
        'affix.ice.slow',
        'affix.ice.freeze',
      ],
      random,
    );
    const enemy = [...context.state.enemies.values()][0]!;

    new SkillSystem().update(context);

    expect(enemy.activeStatuses?.has('status.freeze') ?? false).toBe(false);
    expect(randomCalls).toBe(1);
  });

  it('量子塔一次控制最多三个目标并在五秒后回位结算伤害', () => {
    const context = createContext('skill.tower.quantum', [100, 110, 120, 130]);
    const enemies = [...context.state.enemies.values()];
    const original = enemies.map((enemy) => ({ ...enemy.position }));

    new SkillSystem().update(context);
    const controlled = enemies.filter((enemy) => enemy.controlState);
    expect(controlled).toHaveLength(3);
    expect(enemies.filter((enemy) => !enemy.controlState)).toHaveLength(1);
    expect(controlled.every((enemy) => enemy.position.x !== 0)).toBe(true);
    expect(
      context.events.filter((event) => event.type === 'controlStarted'),
    ).toHaveLength(3);
    expect(
      context.events.filter((event) => event.type === 'controlTransitioned'),
    ).toHaveLength(0);

    context.state.timeMs = 3000;
    new SkillSystem().update(context);

    expect(
      context.events.filter((event) => event.type === 'controlTransitioned'),
    ).toHaveLength(3);
    expect(controlled.every((enemy) => enemy.position.x === 0)).toBe(true);

    context.state.timeMs = 5000;
    new SkillSystem().update(context);

    expect(enemies.every((enemy) => enemy.controlState === null)).toBe(true);
    expect(controlled.map((enemy) => enemy.position)).toEqual(
      controlled.map((enemy) => original[enemies.indexOf(enemy)]),
    );
    expect(controlled.every((enemy) => enemy.hp === 120)).toBe(true);
  });

  it('量子塔完整控制与回位结束后才开始冷却', () => {
    const context = createContext('skill.tower.quantum', [100]);
    const runtime = context.state.towers
      .get('entity.tower.1')!
      .skillStates.get('skill.tower.quantum')!;
    const system = new SkillSystem();

    system.update(context);
    expect(runtime.nextReadyAtMs).toBe(Number.POSITIVE_INFINITY);

    context.state.timeMs = 4999;
    system.update(context);
    expect(runtime.nextReadyAtMs).toBe(Number.POSITIVE_INFINITY);

    context.state.timeMs = 5000;
    system.update(context);
    expect(runtime.nextReadyAtMs).toBe(17000);
  });

  it('引雷塔锁定位置延迟三秒，落雷前不会重复施放', () => {
    const context = createContext('skill.tower.lightning', [100]);
    const enemy = [...context.state.enemies.values()][0]!;
    const system = new SkillSystem();

    system.update(context);
    expect(context.state.pendingHits).toHaveLength(1);
    expect(
      context.events.filter((event) => event.type === 'projectileLaunched'),
    ).toHaveLength(0);
    expect(context.events).toContainEqual(
      expect.objectContaining({
        type: 'delayedPositionLocked',
        x: 100,
        y: 0,
        delayMs: 3000,
      }),
    );
    context.state.timeMs = 1000;
    system.update(context);
    expect(context.state.pendingHits).toHaveLength(1);

    context.state.timeMs = 3000;
    system.update(context);
    expect(context.state.pendingHits).toHaveLength(0);
    expect(enemy.hp).toBe(0);
    expect(
      context.events.filter((event) => event.type === 'projectileImpact'),
    ).toHaveLength(1);
  });

  it('引雷塔范围词条同时约束实际索敌范围', () => {
    const context = createContext(
      'skill.tower.lightning',
      [300, 500],
      [],
      ['affix.unlock.lightning', 'affix.lightning.focus'],
    );

    new SkillSystem().update(context);

    expect(context.state.pendingHits[0]?.targetId).toBe(
      'entity.enemy.10',
    );
    expect(context.state.pendingHits[0]?.lockedPosition).toEqual({
      x: 300,
      y: 0,
    });
  });

  it('引雷塔已锁定的范围外落雷在范围词条生效后不会结算', () => {
    const context = createContext(
      'skill.tower.lightning',
      [500],
      [],
      ['affix.unlock.lightning'],
    );
    const enemy = [...context.state.enemies.values()][0]!;
    const system = new SkillSystem();

    system.update(context);
    expect(context.state.pendingHits).toHaveLength(1);

    context.state.campaign!.affixStacks.set('affix.lightning.focus', 1);
    context.state.timeMs = 3000;
    system.update(context);

    expect(context.state.pendingHits).toHaveLength(0);
    expect(enemy.hp).toBe(enemy.maxHp);
  });

  it('索敌优先选择范围内距离城墙最近的单位', () => {
    const context = createContext('skill.tower.gatling', [0, 0], [10, 150]);
    const enemies = [...context.state.enemies.values()];

    new SkillSystem().update(context);

    expect(context.state.pendingHits[0]?.targetId).toBe(enemies[1]?.id);
  });

  it('燃油塔抛射命中后创建持续火区并按周期伤害', () => {
    const context = createContext('skill.tower.fuel', [100]);
    const enemy = [...context.state.enemies.values()][0]!;
    const system = new SkillSystem();

    system.update(context);
    expect(context.state.pendingHits).toHaveLength(1);
    const projectiles = context.events.filter(
      (event) => event.type === 'projectileLaunched',
    );
    expect(projectiles).toHaveLength(1);
    expect(projectiles[0]?.trajectory).toBe('ballistic');

    context.state.timeMs = 200;
    system.update(context);
    expect(context.state.pendingHits).toHaveLength(0);
    expect(context.state.areas).toHaveLength(1);
    expect(enemy.hp).toBe(60);

    context.state.timeMs = 1200;
    system.update(context);
    expect(enemy.hp).toBe(20);
    expect(
      context.events.filter((event) => event.type === 'areaTicked'),
    ).toHaveLength(1);
  });

  it('燃油灼烧只在地面火区伤害上触发', () => {
    const context = createContext(
      'skill.tower.fuel',
      [100],
      [],
      ['affix.unlock.fuel', 'affix.fuel.refined', 'affix.fuel.burning'],
    );
    const enemy = [...context.state.enemies.values()][0]!;
    const system = new SkillSystem();

    system.update(context);
    context.state.timeMs = 200;
    system.update(context);
    expect(enemy.activeStatuses?.has('status.burn') ?? false).toBe(false);
    expect(
      context.events.filter((event) => event.type === 'statusApplied'),
    ).toHaveLength(0);

    context.state.timeMs = 1200;
    system.update(context);
    expect(enemy.activeStatuses?.has('status.burn')).toBe(true);
  });

  it('加特林持续时间词条通过施法事件传递调整后的持续时间', () => {
    const context = createContext(
      'skill.tower.gatling',
      [100],
      [],
      [
        'affix.unlock.gatling',
        'affix.gatling.damage',
        'affix.gatling.long-burst',
      ],
    );

    new SkillSystem().update(context);

    expect(context.events).toContainEqual(
      expect.objectContaining({
        type: 'skillActivated',
        durationMs: 15000,
      }),
    );
  });
});
