import { describe, expect, it } from 'vitest';

import map from '../../content/maps/emerald-bastion.json';
import waves from '../../content/waves/emerald-bastion-20-waves.json';

describe('敌人道路横向分布', () => {
  it('两条路线使用五条横向位置，给出怪与导航留出偏移空间', () => {
    expect(map.paths.map((path) => path.laneOffsets)).toEqual([
      [-48, -24, 0, 24, 48],
      [-48, -24, 0, 24, 48],
    ]);
  });

  it('所有刷怪使用可复现的随机车道，不再固定中心线', () => {
    const nonCenterSpawns = waves.waves.flatMap((wave) =>
      wave.spawns.filter((spawn) => spawn.lanePolicy !== 'center'),
    );
    expect(nonCenterSpawns).not.toHaveLength(0);
    expect(
      waves.waves.flatMap((wave) =>
        wave.spawns.filter((spawn) => spawn.lanePolicy === 'center'),
      ),
    ).toHaveLength(0);
    expect(
      nonCenterSpawns.every((spawn) => spawn.lanePolicy === 'random-seeded'),
    ).toBe(true);
  });

  it('波次刷怪组显式绑定出怪口，当前全部走出怪口 1', () => {
    const spawns = waves.waves.flatMap((wave) => wave.spawns);
    expect(spawns).toHaveLength(56);
    expect(spawns.every((spawn) => spawn.spawnGate === 1)).toBe(true);
  });
});
