import { describe, expect, it } from 'vitest';

import { EnemyDefinitionSchema } from '../../src/content/schemas/enemySchema';
import { MapDefinitionSchema } from '../../src/content/schemas/mapSchema';
import { BattleWorld } from '../../src/game/simulation/BattleWorld';
import { FIXED_DELTA_MS } from '../../src/game/simulation/BattleRunner';

const map = MapDefinitionSchema.parse({
  id: 'map.test.framework',
  designSize: { width: 1080, height: 1920 },
  paths: [
    {
      id: 'route.test',
      laneWidth: 100,
      points: [
        { x: 100, y: 100 },
        { x: 100, y: 1000 },
      ],
      tags: [],
    },
  ],
  buildSpots: [],
});
const enemy = EnemyDefinitionSchema.parse({
  id: 'enemy.test.framework',
  moveSpeed: 90,
  radius: 20,
  color: '#ffffff',
  tags: [],
});

function createWorld(seed = 42): BattleWorld {
  return new BattleWorld({ seed, map, enemies: [enemy] });
}

describe('BattleWorld', () => {
  it('只通过 Command 生成敌人并在固定 Tick 中推进路径', () => {
    const world = createWorld();
    world.enqueueCommand({
      type: 'spawnEnemy',
      enemyId: enemy.id,
      pathId: 'route.test',
    });

    world.advanceFixedFrame(FIXED_DELTA_MS);

    const snapshot = world.getSnapshot();
    expect(snapshot.tick).toBe(1);
    expect(snapshot.enemies).toHaveLength(1);
    expect(snapshot.enemies[0]?.routeDistance).toBeCloseTo(
      enemy.moveSpeed / 30,
    );
    expect(world.drainEvents().map((event) => event.type)).toContain(
      'enemySpawned',
    );
  });

  it('暂停仍消费恢复命令，三倍速每帧推进三个逻辑 Tick', () => {
    const world = createWorld();
    world.enqueueCommand({ type: 'setBattleSpeed', speed: 0 });
    world.advanceFixedFrame(FIXED_DELTA_MS);
    expect(world.getSnapshot().tick).toBe(0);
    expect(world.getSnapshot().speed).toBe(0);

    world.enqueueCommand({ type: 'setBattleSpeed', speed: 3 });
    world.advanceFixedFrame(FIXED_DELTA_MS);
    expect(world.getSnapshot().tick).toBe(3);
    expect(world.getSnapshot().speed).toBe(3);
  });

  it('1.5 倍速按固定 Tick 交替推进 1/2 个逻辑步', () => {
    const world = createWorld();
    world.enqueueCommand({ type: 'setBattleSpeed', speed: 1.5 });

    world.advanceFixedFrame(FIXED_DELTA_MS);
    expect(world.getSnapshot().tick).toBe(1);

    world.advanceFixedFrame(FIXED_DELTA_MS);
    expect(world.getSnapshot().tick).toBe(3);
  });

  it('相同 seed 与 Command 序列得到相同快照', () => {
    const first = createWorld(20260805);
    const second = createWorld(20260805);

    for (const world of [first, second]) {
      world.enqueueCommand({
        type: 'spawnEnemy',
        enemyId: enemy.id,
        pathId: 'route.test',
      });
      world.advanceFixedFrame(FIXED_DELTA_MS);
    }

    expect(first.getSnapshot()).toEqual(second.getSnapshot());
    expect(first.drainEvents()).toEqual(second.drainEvents());
  });

  it('拒绝未知内容引用且不生成悬空实体', () => {
    const world = createWorld();
    world.enqueueCommand({
      type: 'spawnEnemy',
      enemyId: 'enemy.missing',
      pathId: 'route.test',
    });
    world.advanceFixedFrame(FIXED_DELTA_MS);

    expect(world.getSummary().enemyCount).toBe(0);
    expect(world.drainEvents()).toContainEqual(
      expect.objectContaining({
        type: 'commandRejected',
        commandType: 'spawnEnemy',
      }),
    );
  });
});
