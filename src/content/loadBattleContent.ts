import affixSource from '../../content/affixes/emerald-bastion-affixes.json';
import buffSource from '../../content/buffs/emerald-bastion-buffs.json';
import enemySource from '../../content/enemies/emerald-bastion-enemies.json';
import mapSource from '../../content/maps/emerald-bastion.json';
import towerSource from '../../content/towers/emerald-bastion-towers.json';
import waveSource from '../../content/waves/emerald-bastion-20-waves.json';
import weaponSource from '../../content/weapons/player-rifle.json';
import skillSource from '../../content/skills/emerald-bastion-skills.json';
import statusSource from '../../content/statuses/emerald-bastion-statuses.json';

import {
  AffixCatalogSchema,
  type AffixCatalog,
  type AffixDefinition,
} from './schemas/affixSchema';
import {
  BuffCatalogSchema,
  type BuffCatalog,
  type BuffDefinition,
} from './schemas/buffSchema';
import {
  EnemyCatalogSchema,
  type EnemyCatalog,
  type EnemyDefinition,
} from './schemas/enemySchema';
import { MapDefinitionSchema, type MapDefinition } from './schemas/mapSchema';
import {
  TowerCatalogSchema,
  type TowerCatalog,
  type TowerDefinition,
} from './schemas/towerSchema';
import {
  SkillCatalogSchema,
  type SkillCatalog,
  type SkillDefinition,
} from './schemas/combatSchema';
import { WaveSetSchema, type WaveSet } from './schemas/waveSchema';
import {
  StatusCatalogSchema,
  type StatusCatalog,
  type StatusDefinition,
} from './schemas/statusSchema';
import {
  WeaponDefinitionSchema,
  type WeaponDefinition,
} from './schemas/weaponSchema';

export interface BattleContent {
  map: Readonly<MapDefinition>;
  enemies: readonly Readonly<EnemyDefinition>[];
  enemyById: ReadonlyMap<string, Readonly<EnemyDefinition>>;
  weapon: Readonly<WeaponDefinition>;
  skills: readonly Readonly<SkillDefinition>[];
  skillById: ReadonlyMap<string, Readonly<SkillDefinition>>;
  towers: readonly Readonly<TowerDefinition>[];
  towerById: ReadonlyMap<string, Readonly<TowerDefinition>>;
  waves: Readonly<WaveSet>;
  affixes: readonly Readonly<AffixDefinition>[];
  affixById: ReadonlyMap<string, Readonly<AffixDefinition>>;
  buffs: readonly Readonly<BuffDefinition>[];
  buffById: ReadonlyMap<string, Readonly<BuffDefinition>>;
  statuses: readonly Readonly<StatusDefinition>[];
  statusById: ReadonlyMap<string, Readonly<StatusDefinition>>;
}

function freezeCatalog<T extends object>(catalog: T): Readonly<T> {
  return Object.freeze(catalog);
}

export function loadEmeraldBastionContent(): BattleContent {
  const map = freezeCatalog(MapDefinitionSchema.parse(mapSource));
  const enemyCatalog = freezeCatalog(EnemyCatalogSchema.parse(enemySource));
  const weapon = freezeCatalog(WeaponDefinitionSchema.parse(weaponSource));
  const towerCatalog = freezeCatalog(TowerCatalogSchema.parse(towerSource));
  const skillCatalog = freezeCatalog(SkillCatalogSchema.parse(skillSource));
  const waves = freezeCatalog(WaveSetSchema.parse(waveSource));
  const affixCatalog = freezeCatalog(AffixCatalogSchema.parse(affixSource));
  const buffCatalog = freezeCatalog(BuffCatalogSchema.parse(buffSource));
  const statusCatalog = freezeCatalog(StatusCatalogSchema.parse(statusSource));

  validateReferences(
    map,
    enemyCatalog,
    weapon,
    towerCatalog,
    skillCatalog,
    waves,
    affixCatalog,
    buffCatalog,
    statusCatalog,
  );

  return Object.freeze({
    map,
    enemies: Object.freeze(enemyCatalog.enemies),
    enemyById: new Map(
      enemyCatalog.enemies.map((enemy) => [enemy.id, enemy] as const),
    ),
    weapon,
    skills: Object.freeze(skillCatalog.skills),
    skillById: new Map(
      skillCatalog.skills.map((skill) => [skill.id, skill] as const),
    ),
    towers: Object.freeze(towerCatalog.towers),
    towerById: new Map(
      towerCatalog.towers.map((tower) => [tower.id, tower] as const),
    ),
    waves,
    affixes: Object.freeze(affixCatalog.affixes),
    affixById: new Map(
      affixCatalog.affixes.map((affix) => [affix.id, affix] as const),
    ),
    buffs: Object.freeze(buffCatalog.buffs),
    buffById: new Map(
      buffCatalog.buffs.map((buff) => [buff.id, buff] as const),
    ),
    statuses: Object.freeze(statusCatalog.statuses),
    statusById: new Map(
      statusCatalog.statuses.map((status) => [status.id, status] as const),
    ),
  });
}

function validateReferences(
  map: Readonly<MapDefinition>,
  enemies: Readonly<EnemyCatalog>,
  weapon: Readonly<WeaponDefinition>,
  towers: Readonly<TowerCatalog>,
  skills: Readonly<SkillCatalog>,
  waves: Readonly<WaveSet>,
  affixes: Readonly<AffixCatalog>,
  buffs: Readonly<BuffCatalog>,
  statuses: Readonly<StatusCatalog>,
): void {
  if (waves.mapId !== map.id || waves.weaponId !== weapon.id) {
    throw new Error('战斗内容引用的地图或玩家枪械不匹配');
  }

  if (
    waves.towerCatalogId !== towers.id ||
    waves.affixCatalogId !== affixes.id
  ) {
    throw new Error('战斗内容引用的防御塔或词条目录不匹配');
  }

  if (!map.anchors.some((anchor) => anchor.id === weapon.muzzleAnchorId)) {
    throw new Error(`枪械 ${weapon.id} 引用了不存在的枪口锚点`);
  }

  const enemyIds = new Set(enemies.enemies.map((enemy) => enemy.id));
  const skillById = new Map(
    skills.skills.map((skill) => [skill.id, skill] as const),
  );
  for (const skillId of weapon.skillIds) {
    const skill = skillById.get(skillId);
    if (!skill || skill.ownerKind !== 'weapon') {
      throw new Error(`枪械 ${weapon.id} 引用了无效技能 ${skillId}`);
    }
  }
  for (const tower of towers.towers) {
    for (const skillId of tower.skillIds) {
      const skill = skillById.get(skillId);
      if (!skill || skill.ownerKind !== 'tower') {
        throw new Error(`防御塔 ${tower.id} 引用了无效技能 ${skillId}`);
      }
    }
  }
  const buffIds = new Set(buffs.buffs.map((buff) => buff.id));
  const statusIds = new Set(statuses.statuses.map((status) => status.id));
  for (const enemy of enemies.enemies) {
    for (const buffId of enemy.buffIds) {
      if (!buffIds.has(buffId)) {
        throw new Error(`敌人 ${enemy.id} 引用了不存在的 Buff ${buffId}`);
      }
    }
  }
  for (const affix of affixes.affixes) {
    for (const effect of affix.effects) {
      if (effect.statusId && !statusIds.has(effect.statusId)) {
        throw new Error(
          `词条 ${affix.id} 引用了不存在的状态 ${effect.statusId}`,
        );
      }
    }
  }
  for (const wave of waves.waves) {
    for (const spawn of wave.spawns) {
      if (!enemyIds.has(spawn.enemyId)) {
        throw new Error(
          `波次 ${wave.wave} 引用了不存在的敌人 ${spawn.enemyId}`,
        );
      }
    }
  }
}
