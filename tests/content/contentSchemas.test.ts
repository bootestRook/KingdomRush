import { describe, expect, it } from 'vitest';

import affixCatalog from '../../content/affixes/emerald-bastion-affixes.json';
import buffCatalog from '../../content/buffs/emerald-bastion-buffs.json';
import enemyCatalog from '../../content/enemies/emerald-bastion-enemies.json';
import mapDefinition from '../../content/maps/emerald-bastion.json';
import towerCatalog from '../../content/towers/emerald-bastion-towers.json';
import waveSetDefinition from '../../content/waves/emerald-bastion-20-waves.json';
import weaponDefinition from '../../content/weapons/player-rifle.json';
import skillCatalog from '../../content/skills/emerald-bastion-skills.json';
import statusCatalog from '../../content/statuses/emerald-bastion-statuses.json';
import { AffixCatalogSchema } from '../../src/content/schemas/affixSchema';
import {
  EnemyCatalogSchema,
  EnemyDefinitionSchema,
} from '../../src/content/schemas/enemySchema';
import { BuffCatalogSchema } from '../../src/content/schemas/buffSchema';
import { SkillCatalogSchema } from '../../src/content/schemas/combatSchema';
import { MapDefinitionSchema } from '../../src/content/schemas/mapSchema';
import { TowerCatalogSchema } from '../../src/content/schemas/towerSchema';
import { WaveSetSchema } from '../../src/content/schemas/waveSchema';
import { WeaponDefinitionSchema } from '../../src/content/schemas/weaponSchema';
import { StatusCatalogSchema } from '../../src/content/schemas/statusSchema';

describe('运行时内容 Schema', () => {
  it('接受符合框架契约的定义', () => {
    expect(
      MapDefinitionSchema.parse({
        id: 'map.test.framework',
        designSize: { width: 1080, height: 1920 },
        paths: [
          {
            id: 'route.test',
            laneWidth: 100,
            points: [
              { x: 0, y: 0 },
              { x: 1080, y: 1920 },
            ],
            tags: [],
          },
        ],
        buildSpots: [],
      }).id,
    ).toBe('map.test.framework');
    expect(
      EnemyDefinitionSchema.parse({
        id: 'enemy.test.framework',
        moveSpeed: 90,
        radius: 20,
        color: '#ffffff',
        tags: [],
      }).id,
    ).toBe('enemy.test.framework');
  });

  it('拒绝越界建塔点', () => {
    const result = MapDefinitionSchema.safeParse({
      id: 'map.test.invalid',
      designSize: { width: 1080, height: 1920 },
      paths: [
        {
          id: 'route.test',
          laneWidth: 100,
          points: [
            { x: 0, y: 0 },
            { x: 1080, y: 1920 },
          ],
          tags: [],
        },
      ],
      buildSpots: [{ id: 'spot.invalid', x: 10, y: 10, radius: 50 }],
    });

    expect(result.success).toBe(false);
  });

  it('接受绿境壁垒五类怪物与标准 Buff 内容', () => {
    expect(MapDefinitionSchema.parse(mapDefinition).paths).toHaveLength(2);
    const enemies = EnemyCatalogSchema.parse(enemyCatalog).enemies;
    expect(enemies).toHaveLength(5);
    expect(
      enemies
        .filter((enemy) => enemy.tier === 'normal')
        .map((enemy) => [enemy.maxHp, enemy.moveSpeed, enemy.healthScaling]),
    ).toEqual([
      [240, 34.5, 'wave'],
      [360, 25.875, 'wave'],
      [480, 17.25, 'wave'],
    ]);
    expect(enemies.find((enemy) => enemy.tier === 'elite')).toMatchObject({
      maxHp: 5280,
      moveSpeed: 14.375,
      healthScaling: 'fixed',
      buffIds: ['buff.elite-half-hp-haste'],
    });
    expect(enemies.find((enemy) => enemy.tier === 'boss')).toMatchObject({
      maxHp: 21840,
      moveSpeed: 14.375,
      healthScaling: 'fixed',
      buffIds: ['buff.boss-half-hp-haste'],
    });
    expect(BuffCatalogSchema.parse(buffCatalog).buffs).toHaveLength(2);
    expect(WeaponDefinitionSchema.parse(weaponDefinition).magazine).toBe(30);
    expect(TowerCatalogSchema.parse(towerCatalog).towers).toHaveLength(5);
    const skills = SkillCatalogSchema.parse(skillCatalog).skills;
    expect(skills).toHaveLength(6);
    expect(
      skills.find((skill) => skill.id === 'skill.weapon.rifle')?.targeting
        .range,
    ).toBe(1500);
    expect(WaveSetSchema.parse(waveSetDefinition).waves).toHaveLength(20);
    expect(
      new Set(waveSetDefinition.waves.map((wave) => wave.speedMultiplier)),
    ).toEqual(new Set([1]));
    const referenceTimeline = waveSetDefinition.waves.flatMap((wave) =>
      wave.spawns.map((spawn) => [
        wave.wave,
        spawn.triggerAtSec,
        spawn.enemyId,
        spawn.count,
        spawn.healthMultiplier,
      ]),
    );
    expect(referenceTimeline).toEqual([
      [1, 0, 'enemy.raider', 4, 1],
      [2, 12, 'enemy.raider', 4, 1.2],
      [2, 13, 'enemy.brute', 2, 1.2],
      [3, 25, 'enemy.raider', 4, 1.4],
      [3, 26, 'enemy.brute', 4, 1.4],
      [4, 34, 'enemy.raider', 4, 1.6],
      [4, 35, 'enemy.brute', 6, 1.6],
      [5, 44, 'enemy.raider', 10, 1.8],
      [5, 45, 'enemy.runner', 2, 1.8],
      [6, 57, 'enemy.raider', 10, 2],
      [6, 58, 'enemy.brute', 4, 2],
      [6, 59, 'enemy.runner', 4, 2],
      [7, 70, 'enemy.raider', 12, 2.2],
      [7, 71, 'enemy.brute', 5, 2.2],
      [7, 72, 'enemy.runner', 5, 2.2],
      [7, 73, 'enemy.fanatic-elite', 1, 2.2],
      [8, 83, 'enemy.raider', 10, 2.4],
      [8, 84, 'enemy.brute', 8, 2.4],
      [8, 85, 'enemy.runner', 8, 2.4],
      [9, 101, 'enemy.raider', 10, 2.6],
      [9, 102, 'enemy.brute', 10, 2.6],
      [9, 103, 'enemy.runner', 10, 2.6],
      [10, 121, 'enemy.raider', 10, 2.8],
      [10, 122, 'enemy.brute', 12, 2.8],
      [10, 123, 'enemy.runner', 12, 2.8],
      [11, 135, 'enemy.raider', 15, 3],
      [11, 136, 'enemy.brute', 19, 3],
      [11, 137, 'enemy.runner', 13, 3],
      [12, 153, 'enemy.raider', 17, 3.2],
      [12, 154, 'enemy.brute', 19, 3.2],
      [12, 155, 'enemy.runner', 17, 3.2],
      [13, 170, 'enemy.raider', 17, 3.4],
      [13, 171, 'enemy.brute', 19, 3.4],
      [13, 172, 'enemy.runner', 23, 3.4],
      [14, 191, 'enemy.raider', 19, 3.6],
      [14, 192, 'enemy.brute', 29, 3.6],
      [14, 193, 'enemy.runner', 17, 3.6],
      [15, 211, 'enemy.raider', 13, 3.8],
      [15, 212, 'enemy.brute', 33, 3.8],
      [15, 213, 'enemy.runner', 25, 3.8],
      [15, 214, 'enemy.desert-titan-boss', 1, 3.8],
      [16, 235, 'enemy.raider', 13, 4],
      [16, 236, 'enemy.brute', 37, 4],
      [16, 237, 'enemy.runner', 33, 4],
      [17, 262, 'enemy.raider', 17, 4.2],
      [17, 263, 'enemy.brute', 39, 4.2],
      [17, 264, 'enemy.runner', 39, 4.2],
      [18, 289, 'enemy.raider', 19, 4.4],
      [18, 290, 'enemy.brute', 45, 4.4],
      [18, 291, 'enemy.runner', 43, 4.4],
      [19, 311, 'enemy.raider', 19, 4.6],
      [19, 312, 'enemy.brute', 47, 4.6],
      [19, 313, 'enemy.runner', 53, 4.6],
      [20, 338, 'enemy.raider', 21, 4.8],
      [20, 339, 'enemy.brute', 53, 4.8],
      [20, 340, 'enemy.runner', 57, 4.8],
    ]);
    expect(waveSetDefinition.waves[6]?.spawns).toContainEqual(
      expect.objectContaining({
        enemyId: 'enemy.fanatic-elite',
        count: 1,
        triggerAtSec: 73,
        healthMultiplier: 2.2,
      }),
    );
    expect(waveSetDefinition.waves[14]?.spawns).toContainEqual(
      expect.objectContaining({
        enemyId: 'enemy.desert-titan-boss',
        count: 1,
        triggerAtSec: 214,
        healthMultiplier: 3.8,
      }),
    );
    expect(waveSetDefinition.waves.flatMap((wave) => wave.spawns)).toHaveLength(
      56,
    );
    expect(
      waveSetDefinition.waves.map((wave) =>
        wave.spawns.reduce(
          (total, spawn) =>
            ['enemy.raider', 'enemy.runner', 'enemy.brute'].includes(
              spawn.enemyId,
            )
              ? total + spawn.count
              : total,
          0,
        ),
      ),
    ).toEqual([
      4, 6, 8, 10, 12, 18, 22, 26, 30, 34, 47, 53, 59, 65, 71, 83, 95, 107, 119,
      131,
    ]);
    expect(waveSetDefinition.waves[19]?.endLevel).toBe(20);
    const parsedAffixes = AffixCatalogSchema.parse(affixCatalog).affixes;
    expect(parsedAffixes).toHaveLength(44);
    expect(
      parsedAffixes.find((affix) => affix.sourceId === '4005')?.requirements,
    ).toEqual([{ affixId: 'affix.lightning.damage', minStacks: 3 }]);
    expect(
      parsedAffixes.find((affix) => affix.sourceId === '300103')?.description,
    ).toBe('子弹伤害+60%');
    expect(
      parsedAffixes.find((affix) => affix.sourceId === '300104')?.description,
    ).toBe('射速+10%');
    expect(
      parsedAffixes.find((affix) => affix.sourceId === '300105')?.description,
    ).toBe('每次射击连发数+1，伤害-20%');
    expect(StatusCatalogSchema.parse(statusCatalog).statuses).toHaveLength(5);
    const legacyAffix = JSON.parse(JSON.stringify(affixCatalog)) as {
      affixes: Array<{ effects: Array<{ targetField: string }> }>;
    };
    legacyAffix.affixes[0]!.effects[0]!.targetField = 'attackProfile.damage';
    expect(AffixCatalogSchema.safeParse(legacyAffix).success).toBe(false);
  });

  it('拒绝重复敌人 ID 与超过 20 级的波次', () => {
    const enemy = EnemyDefinitionSchema.parse({
      id: 'enemy.test.duplicate',
      moveSpeed: 90,
      radius: 20,
      color: '#ffffff',
      tags: [],
    });
    expect(
      EnemyCatalogSchema.safeParse({
        id: 'enemy-catalog.test',
        enemies: [enemy, enemy],
      }).success,
    ).toBe(false);

    const waveSet = structuredClone(waveSetDefinition) as {
      waves: Array<{ endLevel: number }>;
    };
    waveSet.waves[19]!.endLevel = 21;
    expect(WaveSetSchema.safeParse(waveSet).success).toBe(false);
  });

  it('不接受已经移除的护甲字段', () => {
    expect(
      EnemyDefinitionSchema.safeParse({
        id: 'enemy.test.no-armor',
        moveSpeed: 90,
        radius: 20,
        color: '#ffffff',
        armor: 0.2,
        tags: [],
      }).success,
    ).toBe(false);
  });
});
