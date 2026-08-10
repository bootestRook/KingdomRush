import { describe, expect, it } from 'vitest';

import enemyCatalog from '../../content/enemies/emerald-bastion-enemies.json';
import { EnemyCatalogSchema } from '../../src/content/schemas/enemySchema';
import { loadEmeraldBastionContent } from '../../src/content/loadBattleContent';
import {
  getCumulativeNormalEnemyCount,
  getLevelProgress,
  getLevelThreshold,
  getWaveNormalEnemyCount,
} from '../../src/game/simulation/progression';
import type { CampaignState } from '../../src/game/simulation/state/BattleState';

describe('局内普通怪击杀经验', () => {
  it('按参考波次普通怪数量计算等级目标，排除精英和 BOSS', () => {
    const content = loadEmeraldBastionContent();
    const enemies = EnemyCatalogSchema.parse(enemyCatalog).enemies;
    const enemyDefinitions = new Map(
      enemies.map((enemy) => [enemy.id, enemy] as const),
    );
    const counts = content.waves.waves.map((wave) =>
      getWaveNormalEnemyCount(wave, enemyDefinitions),
    );

    expect(counts).toEqual([
      4, 6, 8, 10, 12, 18, 22, 26, 30, 34, 47, 53, 59, 65, 71, 83, 95, 107, 119,
      131,
    ]);
    expect(
      getCumulativeNormalEnemyCount(content.waves.waves, enemyDefinitions, 20),
    ).toBe(1000);
  });

  it('20 级前按累计普通击杀升级，20 级使用第20波填满经验条', () => {
    const content = loadEmeraldBastionContent();
    const enemyDefinitions = content.enemyById;
    const campaign = {
      levelProgressWaveIndex: 18,
      normalKillCount: 750,
    } as unknown as CampaignState;

    expect(
      getLevelThreshold(campaign, content.waves.waves, enemyDefinitions),
    ).toBe(869);
    expect(
      getLevelProgress(campaign, content.waves.waves, enemyDefinitions),
    ).toEqual({ current: 0, required: 119 });

    const level20 = {
      levelProgressWaveIndex: 19,
      normalKillCount: 869,
    } as unknown as CampaignState;
    expect(
      getLevelProgress(level20, content.waves.waves, enemyDefinitions),
    ).toEqual({ current: 0, required: 131 });

    level20.normalKillCount = 1000;
    expect(
      getLevelProgress(level20, content.waves.waves, enemyDefinitions),
    ).toEqual({ current: 131, required: 131 });
  });
});
