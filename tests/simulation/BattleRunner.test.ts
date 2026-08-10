import { describe, expect, it, vi } from 'vitest';

import { EnemyDefinitionSchema } from '../../src/content/schemas/enemySchema';
import { MapDefinitionSchema } from '../../src/content/schemas/mapSchema';
import {
  BattleRunner,
  FIXED_DELTA_MS,
  type SnapshotPresenter,
} from '../../src/game/simulation/BattleRunner';
import { BattleWorld } from '../../src/game/simulation/BattleWorld';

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

function createWorld(): BattleWorld {
  return new BattleWorld({ seed: 7, map, enemies: [enemy] });
}

describe('BattleRunner', () => {
  it('只在推进固定帧后渲染，避免重复同步未变化快照', () => {
    const world = createWorld();
    const presenter: SnapshotPresenter = { render: vi.fn() };
    const runner = new BattleRunner(world, presenter);

    runner.update(FIXED_DELTA_MS / 2);
    expect(world.getSnapshot().tick).toBe(0);
    expect(presenter.render).not.toHaveBeenCalled();

    runner.update(FIXED_DELTA_MS / 2);
    expect(world.getSnapshot().tick).toBe(1);
    expect(presenter.render).toHaveBeenCalledOnce();
  });

  it('长帧最多追赶八个固定帧', () => {
    const world = createWorld();
    const runner = new BattleRunner(world, { render: vi.fn() });

    runner.update(10_000);
    expect(world.getSnapshot().tick).toBe(7);
  });
});
