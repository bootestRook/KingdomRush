import { describe, expect, it } from 'vitest';

import {
  loadEmeraldBastionContent,
  type BattleContent,
} from '../../src/content/loadBattleContent';
import { FIXED_DELTA_MS } from '../../src/game/simulation/BattleRunner';
import { BattleWorld } from '../../src/game/simulation/BattleWorld';
import type { DomainEvent } from '../../src/game/simulation/events/DomainEvent';
import {
  getTowerBuildLimit,
  INITIAL_TOWER_BUILD_LIMIT,
} from '../../src/game/simulation/towerBuildLimit';
import { createLevelChoices } from '../../src/game/simulation/systems/AffixSystem';
import type { MutableBattleState } from '../../src/game/simulation/state/BattleState';
import type { SystemContext } from '../../src/game/simulation/systems/SystemContext';

function advanceUntil(
  world: BattleWorld,
  predicate: () => boolean,
  maxTicks = 3_000,
): void {
  for (let tick = 0; tick < maxTicks; tick += 1) {
    if (predicate()) return;
    world.advanceFixedFrame(FIXED_DELTA_MS);
  }
  throw new Error('在预期时间内未达到目标战斗状态');
}

describe('绿境壁垒 Campaign Simulation', () => {
  it('摘要提供枪械实际索敌范围与玩家中心锚点', () => {
    const summary = new BattleWorld({
      seed: 9,
      content: loadEmeraldBastionContent(),
    }).getSummary();

    expect(summary.weaponRange).toBe(1500);
    expect(summary.playerAnchor).toEqual({ x: 547.2, y: 1856.67 });
  });

  it('单列阵列按间隔逐个出怪，首波不会叠在同一逻辑 Tick', () => {
    const world = new BattleWorld({
      seed: 9,
      content: loadEmeraldBastionContent(),
    });

    advanceUntil(world, () => world.getSummary().phase === 'active');
    const firstSpawn = world
      .drainEvents()
      .filter((event) => event.type === 'enemySpawned');
    expect(firstSpawn).toHaveLength(1);

    for (let tick = 0; tick < 30; tick += 1) {
      world.advanceFixedFrame(FIXED_DELTA_MS);
    }
    expect(
      world.drainEvents().filter((event) => event.type === 'enemySpawned'),
    ).toHaveLength(0);

    world.advanceFixedFrame(FIXED_DELTA_MS);
    expect(
      world.drainEvents().filter((event) => event.type === 'enemySpawned'),
    ).toHaveLength(1);
  });

  it('按波次出怪口绑定路线，不再交替分流', () => {
    const world = new BattleWorld({
      seed: 9,
      content: loadEmeraldBastionContent(),
    });

    advanceUntil(world, () => world.getSummary().phase === 'active');
    const pathIds: string[] = [];
    for (let tick = 0; tick < 180 && pathIds.length < 4; tick += 1) {
      world.advanceFixedFrame(FIXED_DELTA_MS);
      for (const event of world.drainEvents()) {
        if (event.type === 'enemySpawned') pathIds.push(event.pathId);
      }
    }

    expect(pathIds).toHaveLength(4);
    expect(new Set(pathIds)).toEqual(new Set(['route.left']));
  });

  it('出怪起始点按全局序号确定性偏移，避免同一路线完全重叠', () => {
    const collectSpawnDistances = (seed: number): number[] => {
      const world = new BattleWorld({
        seed,
        content: loadEmeraldBastionContent(),
      });
      advanceUntil(world, () => world.getSummary().phase === 'active');
      const distances: number[] = [];
      for (let tick = 0; tick < 180 && distances.length < 4; tick += 1) {
        world.advanceFixedFrame(FIXED_DELTA_MS);
        for (const event of world.drainEvents()) {
          if (event.type !== 'enemySpawned') continue;
          const enemy = world
            .getSnapshot()
            .enemies.find((entry) => entry.id === event.entityId);
          if (enemy) distances.push(enemy.routeDistance);
        }
      }
      return distances;
    };

    const first = collectSpawnDistances(9);
    const second = collectSpawnDistances(9);
    expect(first).toHaveLength(4);
    expect(new Set(first.map((distance) => distance.toFixed(3))).size).toBe(4);
    expect(second).toEqual(first);
  });

  it('按全局时间轴跨波触发，并使用刷怪事件生命系数', () => {
    const world = new BattleWorld({
      seed: 9,
      content: loadEmeraldBastionContent(),
    });
    let startedWaveTwo = false;
    for (let tick = 0; tick < 420 && !startedWaveTwo; tick += 1) {
      world.advanceFixedFrame(FIXED_DELTA_MS);
      startedWaveTwo = world
        .drainEvents()
        .some((event) => event.type === 'waveStarted' && event.wave === 2);
    }

    expect(startedWaveTwo).toBe(true);
    expect(world.getSummary().timeMs).toBeGreaterThanOrEqual(12_500);
    for (let tick = 0; tick < 40; tick += 1) {
      world.advanceFixedFrame(FIXED_DELTA_MS);
      world.drainEvents();
    }
    expect(
      world
        .getSnapshot()
        .enemies.some(
          (enemy) =>
            enemy.definitionId === 'enemy.brute' &&
            Math.abs(enemy.maxHp - 576) < 0.001,
        ),
    ).toBe(true);
  });

  it('上一波敌人仍在场时，下一波按刷怪时间自动开始', () => {
    const world = new BattleWorld({
      seed: 9,
      content: loadEmeraldBastionContent(),
    });
    let startedWaveTwo = false;

    for (let tick = 0; tick < 600 && !startedWaveTwo; tick += 1) {
      world.advanceFixedFrame(FIXED_DELTA_MS);
      startedWaveTwo = world
        .drainEvents()
        .some((event) => event.type === 'waveStarted' && event.wave === 2);
    }

    expect(startedWaveTwo).toBe(true);
    expect(world.getSummary()).toMatchObject({
      phase: 'active',
      speed: 1,
      wave: 2,
    });
    expect(world.getSummary().enemyCount).toBeGreaterThan(0);
  });

  it('三选一暂停战斗，选择后恢复并可解锁、建造、迁移和拆除塔', () => {
    const content = loadEmeraldBastionContent();
    const first = new BattleWorld({ seed: 1688, content });
    const second = new BattleWorld({ seed: 1688, content });

    advanceUntil(first, () => first.getSummary().phase === 'active');
    first.enqueueCommand({ type: 'selectBuildSpot', spotId: 'build-spot.01' });
    first.advanceFixedFrame(FIXED_DELTA_MS);
    expect(first.getSummary().selectedBuildSpotId).toBe('build-spot.01');
    advanceUntil(first, () => first.getSummary().levelChoices.length === 3);
    advanceUntil(second, () => second.getSummary().levelChoices.length === 3);

    const firstSummary = first.getSummary();
    expect(firstSummary.playerLevel).toBe(2);
    expect(firstSummary.normalKills).toBe(4);
    expect(firstSummary.levelXp).toBe(0);
    expect(firstSummary.xpRequired).toBe(6);
    expect(firstSummary.levelChoices).toHaveLength(3);
    expect(firstSummary.levelChoices).toEqual(second.getSummary().levelChoices);
    expect(firstSummary.phase).toBe('active');
    expect(firstSummary.speed).toBe(0);
    expect(firstSummary.selectedBuildSpotId).toBeNull();
    expect(firstSummary.selectedBuildSpotAnchor).toBeNull();
    const pausedSnapshot = first.getSnapshot();
    for (let tick = 0; tick < 10; tick += 1) {
      first.advanceFixedFrame(FIXED_DELTA_MS);
    }
    expect(first.getSnapshot()).toMatchObject({
      timeMs: pausedSnapshot.timeMs,
      enemies: pausedSnapshot.enemies,
    });

    first.enqueueCommand({ type: 'setBattleSpeed', speed: 1 });
    first.advanceFixedFrame(FIXED_DELTA_MS);
    expect(first.getSummary().speed).toBe(0);

    const unlockChoice = firstSummary.levelChoices.find((choice) =>
      choice.id.startsWith('affix.unlock.'),
    );
    expect(unlockChoice).toBeDefined();
    first.enqueueCommand({ type: 'chooseAffix', affixId: unlockChoice!.id });
    first.advanceFixedFrame(FIXED_DELTA_MS);
    expect(first.getSummary().phase).toBe('active');
    expect(first.getSummary().speed).toBe(1);
    expect(first.getSummary().timeMs).toBeGreaterThan(pausedSnapshot.timeMs);

    const towerId = unlockChoice!.id.replace('affix.unlock.', 'tower.');
    first.enqueueCommand({ type: 'selectBuildSpot', spotId: 'build-spot.01' });
    first.advanceFixedFrame(FIXED_DELTA_MS);
    first.enqueueCommand({
      type: 'buildTower',
      spotId: 'build-spot.01',
      towerId,
    });
    first.advanceFixedFrame(FIXED_DELTA_MS);
    const builtTower = first.getSnapshot().towers[0];
    expect(builtTower?.spotId).toBe('build-spot.01');
    expect(builtTower?.cooldownProgress).toBeGreaterThanOrEqual(0);
    expect(builtTower?.cooldownProgress).toBeLessThanOrEqual(1);

    first.enqueueCommand({
      type: 'moveTower',
      towerId: builtTower!.id,
      destinationSpotId: 'build-spot.02',
    });
    first.advanceFixedFrame(FIXED_DELTA_MS);
    expect(first.getSnapshot().towers[0]?.spotId).toBe('build-spot.02');

    first.enqueueCommand({ type: 'sellTower', towerId: builtTower!.id });
    first.advanceFixedFrame(FIXED_DELTA_MS);
    expect(first.getSnapshot().towers).toHaveLength(0);
    expect(
      first.getSnapshot().buildSpots.find((spot) => spot.id === 'build-spot.02')
        ?.blockedUntilMs,
    ).toBeGreaterThan(first.getSnapshot().timeMs);
  });

  it('每局最多解锁四种塔，达到上限后不再提供解锁词条', () => {
    const content = loadEmeraldBastionContent();
    const world = new BattleWorld({ seed: 1688, content });
    const internal = world as unknown as {
      state: MutableBattleState;
      context: SystemContext;
    };
    const campaign = internal.state.campaign!;
    const unlockedTowerIds = content.towers
      .filter((tower) => tower.id !== 'tower.gatling')
      .map((tower) => tower.id);
    for (const towerId of unlockedTowerIds) {
      campaign.unlockedTowerIds.add(towerId);
      campaign.affixStacks.set(
        `affix.unlock.${towerId.replace('tower.', '')}`,
        1,
      );
    }
    campaign.playerLevel = 2;

    const choices = createLevelChoices(internal.context);

    expect(campaign.unlockedTowerIds).toHaveLength(4);
    expect(content.towerById.has('tower.gatling')).toBe(true);
    expect(
      choices.some(
        (affixId) =>
          content.affixById.get(affixId)?.targetKind === 'tower-unlock',
      ),
    ).toBe(false);
    expect(content.affixById.get('affix.unlock.gatling')?.name).toBe('加特林塔');
  });

  it('防御塔上限初始为 2，每次升级增加 1，且建造 Command 不可越过上限', () => {
    const content = loadEmeraldBastionContent();
    const maximumBuildableTowers = content.map.buildSpots.length;
    const world = new BattleWorld({ seed: 1688, content });

    expect(INITIAL_TOWER_BUILD_LIMIT).toBe(2);
    expect(getTowerBuildLimit(1, maximumBuildableTowers)).toBe(2);
    expect(getTowerBuildLimit(2, maximumBuildableTowers)).toBe(3);
    expect(getTowerBuildLimit(99, maximumBuildableTowers)).toBe(
      maximumBuildableTowers,
    );
    expect(world.getSummary()).toMatchObject({
      builtTowerCount: 0,
      towerBuildLimit: 2,
    });

    advanceUntil(world, () => world.getSummary().levelChoices.length === 3);
    const upgradeSummary = world.getSummary();
    expect(upgradeSummary).toMatchObject({
      playerLevel: 2,
      builtTowerCount: 0,
      towerBuildLimit: 3,
    });
    const unlockChoice = upgradeSummary.levelChoices.find((choice) =>
      choice.id.startsWith('affix.unlock.'),
    );
    expect(unlockChoice).toBeDefined();
    world.enqueueCommand({ type: 'chooseAffix', affixId: unlockChoice!.id });
    world.advanceFixedFrame(FIXED_DELTA_MS);

    const towerId = unlockChoice!.id.replace('affix.unlock.', 'tower.');
    for (const spotId of ['build-spot.01', 'build-spot.02', 'build-spot.03']) {
      world.enqueueCommand({ type: 'buildTower', spotId, towerId });
      world.advanceFixedFrame(FIXED_DELTA_MS);
    }
    expect(world.getSummary()).toMatchObject({
      builtTowerCount: 3,
      towerBuildLimit: 3,
    });

    world.drainEvents();
    world.enqueueCommand({
      type: 'buildTower',
      spotId: 'build-spot.04',
      towerId,
    });
    world.advanceFixedFrame(FIXED_DELTA_MS);

    expect(world.getSnapshot().towers).toHaveLength(3);
    expect(world.drainEvents()).toContainEqual(
      expect.objectContaining({
        type: 'commandRejected',
        commandType: 'buildTower',
        reason: '防御塔数量已达上限',
      }),
    );
  });

  it('达到同屏上限时保留未刷出的刷怪项，而不是跳过敌人', () => {
    const content = loadEmeraldBastionContent();
    const constrainedContent: BattleContent = {
      ...content,
      waves: { ...content.waves, maxLivingEnemies: 1 },
    };
    const world = new BattleWorld({ seed: 9, content: constrainedContent });

    advanceUntil(world, () => world.getSummary().phase === 'active');
    for (let tick = 0; tick < 120; tick += 1) {
      world.advanceFixedFrame(FIXED_DELTA_MS);
    }
    expect(world.getSummary().wave).toBe(1);
    expect(world.getSummary().enemyCount).toBe(1);
  });

  it('玩家投射物从地图枪口锚点发射，并携带表现层飞行时长', () => {
    const content = loadEmeraldBastionContent();
    const world = new BattleWorld({ seed: 9, content });
    let launched:
      Extract<DomainEvent, { type: 'projectileLaunched' }> | undefined;

    for (let tick = 0; tick < 60; tick += 1) {
      world.advanceFixedFrame(FIXED_DELTA_MS);
      launched = world
        .drainEvents()
        .find(
          (
            event,
          ): event is Extract<DomainEvent, { type: 'projectileLaunched' }> =>
            event.type === 'projectileLaunched' && event.source === 'weapon',
        );
    }
    expect(launched).toBeUndefined();

    for (let tick = 0; tick < 3_600 && !launched; tick += 1) {
      world.advanceFixedFrame(FIXED_DELTA_MS);
      launched = world
        .drainEvents()
        .find(
          (
            event,
          ): event is Extract<DomainEvent, { type: 'projectileLaunched' }> =>
            event.type === 'projectileLaunched' && event.source === 'weapon',
        );
    }

    expect(launched).toMatchObject({
      origin: { x: 550.1, y: 1804.56 },
    });
    expect(launched?.travelMs).toBeGreaterThan(0);
  });

  it('命中后发出伤害事件，表现层可据此闪白和飘字', () => {
    const world = new BattleWorld({
      seed: 9,
      content: loadEmeraldBastionContent(),
    });
    let damageEvent:
      Extract<DomainEvent, { type: 'damageApplied' }> | undefined;

    for (let tick = 0; tick < 3_600 && !damageEvent; tick += 1) {
      world.advanceFixedFrame(FIXED_DELTA_MS);
      damageEvent = world
        .drainEvents()
        .find(
          (event): event is Extract<DomainEvent, { type: 'damageApplied' }> =>
            event.type === 'damageApplied',
        );
    }

    expect(damageEvent).toMatchObject({
      source: 'weapon',
      amount: expect.any(Number),
      targetId: expect.stringMatching(/^entity\.enemy\./),
    });
    expect(damageEvent?.amount).toBeGreaterThan(0);
  });

  it('战斗摘要累计枪械与防御塔总伤害', () => {
    const world = new BattleWorld({
      seed: 9,
      content: loadEmeraldBastionContent(),
    });

    advanceUntil(world, () => world.getSummary().weaponDamage > 0, 6_000);

    expect(world.getSummary().weaponDamage).toBeGreaterThan(0);
    expect(world.getSummary().towerDamage).toBe(0);
    expect(world.getSummary().towerDamageByType).toEqual({});
  });

  it('按防御塔类型分别累计伤害', () => {
    const content = loadEmeraldBastionContent();
    const world = new BattleWorld({ seed: 1688, content });

    advanceUntil(world, () => world.getSummary().levelChoices.length === 3);
    const unlockChoice = world
      .getSummary()
      .levelChoices.find((choice) => choice.id.startsWith('affix.unlock.'));
    expect(unlockChoice).toBeDefined();
    const towerId = unlockChoice!.id.replace('affix.unlock.', 'tower.');

    world.enqueueCommand({ type: 'chooseAffix', affixId: unlockChoice!.id });
    world.advanceFixedFrame(FIXED_DELTA_MS);
    world.enqueueCommand({
      type: 'selectBuildSpot',
      spotId: 'build-spot.01',
    });
    world.advanceFixedFrame(FIXED_DELTA_MS);
    world.enqueueCommand({
      type: 'buildTower',
      spotId: 'build-spot.01',
      towerId,
    });
    world.advanceFixedFrame(FIXED_DELTA_MS);
    world.enqueueCommand({
      type: 'selectBuildSpot',
      spotId: 'build-spot.02',
    });
    world.advanceFixedFrame(FIXED_DELTA_MS);
    world.enqueueCommand({
      type: 'buildTower',
      spotId: 'build-spot.02',
      towerId,
    });
    world.advanceFixedFrame(FIXED_DELTA_MS);

    advanceUntil(
      world,
      () => (world.getSummary().towerDamageByType[towerId] ?? 0) > 0,
      6_000,
    );

    const summary = world.getSummary();
    expect(summary.towerDamageByType[towerId]).toBeGreaterThan(0);
    expect(summary.towerDamage).toBe(summary.towerDamageByType[towerId]);
  });

  it('固定 seed 下按可见选项构建和强化，可连续完成第 20 波', () => {
    const content = loadEmeraldBastionContent();
    const world = new BattleWorld({ seed: 20260805, content });
    const builtTowerIds = new Set<string>();
    const emptySpotIds = content.map.buildSpots.map((spot) => spot.id);

    world.enqueueCommand({ type: 'setBattleSpeed', speed: 3 });
    world.advanceFixedFrame(FIXED_DELTA_MS);

    for (let frame = 0; frame < 75_000; frame += 1) {
      const summary = world.getSummary();
      if (summary.phase === 'victory') break;
      if (summary.phase === 'defeat') {
        throw new Error(
          `固定策略在第 ${summary.wave} 波失败，击杀 ${summary.kills} 名敌人`,
        );
      }

      if (summary.levelChoices.length > 0) {
        expect(summary.speed).toBe(0);
        const choice =
          summary.levelChoices.find(
            (candidate) =>
              candidate.id.startsWith('affix.unlock.') &&
              !builtTowerIds.has(
                candidate.id.replace('affix.unlock.', 'tower.'),
              ),
          ) ??
          summary.levelChoices.find((candidate) =>
            candidate.id.endsWith('.damage'),
          ) ??
          summary.levelChoices[0];
        expect(choice).toBeDefined();
        world.enqueueCommand({ type: 'chooseAffix', affixId: choice!.id });
        world.advanceFixedFrame(FIXED_DELTA_MS);

        if (choice!.id.startsWith('affix.unlock.')) {
          const towerId = choice!.id.replace('affix.unlock.', 'tower.');
          const spotId = emptySpotIds.find(
            (candidate) =>
              !world
                .getSnapshot()
                .buildSpots.find((spot) => spot.id === candidate)?.towerId,
          );
          if (spotId) {
            world.enqueueCommand({ type: 'selectBuildSpot', spotId });
            world.advanceFixedFrame(FIXED_DELTA_MS);
            world.enqueueCommand({ type: 'buildTower', spotId, towerId });
            world.advanceFixedFrame(FIXED_DELTA_MS);
            builtTowerIds.add(towerId);
          }
        }
      } else {
        world.advanceFixedFrame(FIXED_DELTA_MS);
      }
      world.drainEvents();
    }

    expect(world.getSummary().phase).toBe('victory');
    expect(world.getSummary().wave).toBe(20);
    expect(world.getSummary()).toMatchObject({
      playerLevel: 20,
      normalKills: 1000,
      levelXp: 131,
      xpRequired: 131,
    });
  });
});
