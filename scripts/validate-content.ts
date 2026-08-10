import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import type { ZodType } from 'zod';

import {
  AffixCatalogSchema,
  type AffixCatalog,
} from '../src/content/schemas/affixSchema';
import {
  BuffCatalogSchema,
  type BuffCatalog,
} from '../src/content/schemas/buffSchema';
import {
  EnemyCatalogSchema,
  type EnemyCatalog,
} from '../src/content/schemas/enemySchema';
import {
  MapDefinitionSchema,
  type MapDefinition,
} from '../src/content/schemas/mapSchema';
import {
  TowerCatalogSchema,
  type TowerCatalog,
} from '../src/content/schemas/towerSchema';
import {
  SkillCatalogSchema,
  type SkillCatalog,
} from '../src/content/schemas/combatSchema';
import { WaveSetSchema, type WaveSet } from '../src/content/schemas/waveSchema';
import {
  WeaponDefinitionSchema,
  type WeaponDefinition,
} from '../src/content/schemas/weaponSchema';
import {
  StatusCatalogSchema,
  type StatusCatalog,
} from '../src/content/schemas/statusSchema';

const CONTENT_ROOT = path.resolve('content');
const validators = new Map<string, ZodType>([
  ['enemies', EnemyCatalogSchema],
  ['maps', MapDefinitionSchema],
  ['weapons', WeaponDefinitionSchema],
  ['towers', TowerCatalogSchema],
  ['skills', SkillCatalogSchema],
  ['waves', WaveSetSchema],
  ['affixes', AffixCatalogSchema],
  ['buffs', BuffCatalogSchema],
  ['statuses', StatusCatalogSchema],
]);

let validatedFiles = 0;
const parsedContent = new Map<string, unknown[]>();

for (const [directory, schema] of validators) {
  const directoryPath = path.join(CONTENT_ROOT, directory);
  const entries = await readdir(directoryPath, { withFileTypes: true });

  for (const entry of entries) {
    if (!entry.isFile() || path.extname(entry.name) !== '.json') continue;

    const filePath = path.join(directoryPath, entry.name);
    const source = await readFile(filePath, 'utf8');
    const parsed = schema.parse(JSON.parse(source));
    const entriesForType = parsedContent.get(directory) ?? [];
    entriesForType.push(parsed);
    parsedContent.set(directory, entriesForType);
    validatedFiles += 1;
  }
}

const maps = (parsedContent.get('maps') ?? []) as MapDefinition[];
const enemyCatalogs = (parsedContent.get('enemies') ?? []) as EnemyCatalog[];
const weapons = (parsedContent.get('weapons') ?? []) as WeaponDefinition[];
const towerCatalogs = (parsedContent.get('towers') ?? []) as TowerCatalog[];
const skillCatalogs = (parsedContent.get('skills') ?? []) as SkillCatalog[];
const waveSets = (parsedContent.get('waves') ?? []) as WaveSet[];
const affixCatalogs = (parsedContent.get('affixes') ?? []) as AffixCatalog[];
const buffCatalogs = (parsedContent.get('buffs') ?? []) as BuffCatalog[];
const statusCatalogs = (parsedContent.get('statuses') ?? []) as StatusCatalog[];

const mapById = new Map(maps.map((definition) => [definition.id, definition]));
const enemyById = new Map(
  enemyCatalogs.flatMap((catalog) =>
    catalog.enemies.map((definition) => [definition.id, definition] as const),
  ),
);
const weaponById = new Map(
  weapons.map((definition) => [definition.id, definition]),
);
const towerCatalogById = new Map(
  towerCatalogs.map((catalog) => [catalog.id, catalog]),
);
const affixCatalogById = new Map(
  affixCatalogs.map((catalog) => [catalog.id, catalog]),
);
const towerById = new Map(
  towerCatalogs.flatMap((catalog) =>
    catalog.towers.map((definition) => [definition.id, definition] as const),
  ),
);
const skillById = new Map(
  skillCatalogs.flatMap((catalog) =>
    catalog.skills.map((definition) => [definition.id, definition] as const),
  ),
);
const affixById = new Map(
  affixCatalogs.flatMap((catalog) =>
    catalog.affixes.map((definition) => [definition.id, definition] as const),
  ),
);
const buffById = new Map(
  buffCatalogs.flatMap((catalog) =>
    catalog.buffs.map((definition) => [definition.id, definition] as const),
  ),
);
const statusById = new Map(
  statusCatalogs.flatMap((catalog) =>
    catalog.statuses.map((definition) => [definition.id, definition] as const),
  ),
);

for (const catalog of enemyCatalogs) {
  for (const enemy of catalog.enemies) {
    for (const buffId of enemy.buffIds) {
      if (!buffById.has(buffId)) {
        throw new Error(`敌人 ${enemy.id} 引用了未知 Buff ${buffId}`);
      }
    }
  }
}

for (const catalog of towerCatalogs) {
  for (const tower of catalog.towers) {
    for (const skillId of tower.skillIds) {
      const skill = skillById.get(skillId);
      if (!skill || skill.ownerKind !== 'tower') {
        throw new Error(`防御塔 ${tower.id} 引用了无效技能 ${skillId}`);
      }
    }
  }
}

for (const weapon of weapons) {
  for (const skillId of weapon.skillIds) {
    const skill = skillById.get(skillId);
    if (!skill || skill.ownerKind !== 'weapon') {
      throw new Error(`枪械 ${weapon.id} 引用了无效技能 ${skillId}`);
    }
  }
}

for (const catalog of affixCatalogs) {
  for (const affix of catalog.affixes) {
    const targetExists =
      affix.targetKind === 'weapon'
        ? weaponById.has(affix.targetId)
        : towerById.has(affix.targetId);
    if (!targetExists) {
      throw new Error(`词条 ${affix.id} 引用了未知目标 ${affix.targetId}`);
    }
    for (const requirement of affix.requirements) {
      if (!affixById.has(requirement.affixId)) {
        throw new Error(
          `词条 ${affix.id} 引用了未知前置词条 ${requirement.affixId}`,
        );
      }
    }
    for (const excludedId of affix.excludedAffixIds) {
      if (!affixById.has(excludedId)) {
        throw new Error(`词条 ${affix.id} 引用了未知互斥词条 ${excludedId}`);
      }
    }
    for (const effect of affix.effects) {
      if (effect.statusId && !statusById.has(effect.statusId)) {
        throw new Error(`词条 ${affix.id} 引用了未知状态 ${effect.statusId}`);
      }
    }
  }
}

for (const waveSet of waveSets) {
  const map = mapById.get(waveSet.mapId);
  const weapon = weaponById.get(waveSet.weaponId);
  if (!map)
    throw new Error(`波次表 ${waveSet.id} 引用了未知地图 ${waveSet.mapId}`);
  if (!weapon) {
    throw new Error(`波次表 ${waveSet.id} 引用了未知武器 ${waveSet.weaponId}`);
  }
  if (!towerCatalogById.has(waveSet.towerCatalogId)) {
    throw new Error(
      `波次表 ${waveSet.id} 引用了未知防御塔目录 ${waveSet.towerCatalogId}`,
    );
  }
  if (!affixCatalogById.has(waveSet.affixCatalogId)) {
    throw new Error(
      `波次表 ${waveSet.id} 引用了未知词条目录 ${waveSet.affixCatalogId}`,
    );
  }
  if (!map.anchors.some((anchor) => anchor.id === weapon.muzzleAnchorId)) {
    throw new Error(
      `武器 ${weapon.id} 引用了地图中不存在的枪口锚点 ${weapon.muzzleAnchorId}`,
    );
  }

  for (const wave of waveSet.waves) {
    let normalEnemyCount = 0;
    for (const spawn of wave.spawns) {
      const enemy = enemyById.get(spawn.enemyId);
      if (!enemy) {
        throw new Error(
          `第 ${wave.wave} 波刷怪组 ${spawn.id} 引用了未知敌人 ${spawn.enemyId}`,
        );
      }
      if (enemy.tier === 'normal') normalEnemyCount += spawn.count;
    }
    if (normalEnemyCount <= 0) {
      throw new Error(`第 ${wave.wave} 波没有可用于升级的普通怪`);
    }
  }
}

console.log(`内容校验通过：${validatedFiles} 个 JSON 文件`);
