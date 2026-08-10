import { describe, expect, it } from 'vitest';

import {
  getTowerBuildLimit,
  INITIAL_TOWER_BUILD_LIMIT,
} from '../../src/game/simulation/towerBuildLimit';

describe('防御塔建造上限', () => {
  it('初始为 2，每次升级增加 1，最多为地图可建造塔基数', () => {
    expect(INITIAL_TOWER_BUILD_LIMIT).toBe(2);
    expect(getTowerBuildLimit(1, 12)).toBe(2);
    expect(getTowerBuildLimit(2, 12)).toBe(3);
    expect(getTowerBuildLimit(11, 12)).toBe(12);
    expect(getTowerBuildLimit(99, 12)).toBe(12);
  });
});
