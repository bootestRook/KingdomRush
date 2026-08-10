import skillSource from '../../content/skills/emerald-bastion-skills.json';
import towerSource from '../../content/towers/emerald-bastion-towers.json';

import {
  SkillCatalogSchema,
  type SkillDefinition,
} from './schemas/combatSchema';
import {
  TowerCatalogSchema,
  type TowerDefinition,
} from './schemas/towerSchema';

export interface TowerLabContent {
  towers: readonly Readonly<TowerDefinition>[];
  towerById: ReadonlyMap<string, Readonly<TowerDefinition>>;
  skills: readonly Readonly<SkillDefinition>[];
  skillById: ReadonlyMap<string, Readonly<SkillDefinition>>;
}

/**
 * 动作实验室只依赖塔和技能表现目录，避免调试页启动整套战斗内容。
 * 目录仍复用正式 Zod Schema，实验输入不会绕过内容校验。
 */
export function loadTowerLabContent(): TowerLabContent {
  const towers = TowerCatalogSchema.parse(towerSource);
  const skills = SkillCatalogSchema.parse(skillSource);
  const towerList = Object.freeze(towers.towers);
  const skillList = Object.freeze(skills.skills);
  const skillById = new Map(
    skillList.map((skill) => [skill.id, skill] as const),
  );
  for (const tower of towerList) {
    for (const skillId of tower.skillIds) {
      const skill = skillById.get(skillId);
      if (!skill || skill.ownerKind !== 'tower') {
        throw new Error(`防御塔 ${tower.id} 引用了无效技能 ${skillId}`);
      }
    }
  }
  return Object.freeze({
    towers: towerList,
    towerById: new Map(towerList.map((tower) => [tower.id, tower] as const)),
    skills: skillList,
    skillById,
  });
}
