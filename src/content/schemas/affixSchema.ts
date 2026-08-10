import { z } from 'zod';

const AffixEffectKindSchema = z.enum([
  'unlock-tower',
  'modify-skill-number',
  'add-casts',
  'projectile-impact-area',
  'projectile-impact-split',
  'damage-status-proc',
  'skill-activated-projectiles',
  'control-periodic-damage',
  'control-release-area-damage',
  'kill-cooldown-credit',
  'cooldown-aura',
]);

export const AffixEffectSchema = z
  .object({
    kind: AffixEffectKindSchema,
    skillId: z.string().min(1).optional(),
    field: z
      .enum([
        'damage',
        'secondaryDamage',
        'cooldownRate',
        'cooldownRecoveryRate',
        'durationRate',
        'rangeRate',
        'areaRadiusRate',
        'moveSpeedMultiplier',
        'penetration',
        'projectilesPerShot',
        'shotCount',
        'periodicDamage',
        'controlDurationMs',
      ])
      .optional(),
    rate: z.number().optional(),
    amount: z.number().optional(),
    count: z.number().int().positive().optional(),
    radius: z.number().positive().optional(),
    speed: z.number().positive().optional(),
    range: z.number().positive().optional(),
    damageCoefficient: z.number().nonnegative().optional(),
    damageType: z
      .enum(['physical', 'frost', 'fire', 'lightning', 'energy', 'true'])
      .optional(),
    statusId: z.string().min(1).optional(),
    chance: z.number().min(0).max(1).optional(),
    triggerOn: z.enum(['damage', 'periodic']).optional(),
    durationMs: z.number().positive().optional(),
    tickMs: z.number().positive().optional(),
    targetPolicy: z.enum(['different-first', 'random-fallback']).optional(),
    nextRound: z.boolean().optional(),
    excludeTargetKind: z.string().optional(),
  })
  .strict()
  .superRefine((effect, context) => {
    if (effect.kind === 'modify-skill-number' && !effect.field) {
      context.addIssue({
        code: 'custom',
        message: '数值修改词条必须声明 field',
      });
    }
    if (
      effect.kind === 'damage-status-proc' &&
      (!effect.statusId || effect.chance === undefined)
    ) {
      context.addIssue({
        code: 'custom',
        message: '状态触发词条必须声明 statusId 和 chance',
      });
    }
    if (
      effect.kind === 'skill-activated-projectiles' &&
      (!effect.speed || !effect.range)
    ) {
      context.addIssue({
        code: 'custom',
        message: '激活投射物词条必须声明 speed 和 range',
      });
    }
  });

export const AffixRequirementSchema = z.object({
  affixId: z.string().min(1),
  minStacks: z.number().int().positive(),
});

export const AffixDefinitionSchema = z.object({
  id: z.string().regex(/^affix\.[a-z0-9.-]+$/),
  sourceGroupId: z.string().min(1),
  sourceId: z.string().min(1),
  name: z.string().min(1),
  poolId: z.string().regex(/^affix-pool\.[a-z0-9.-]+$/),
  category: z.string().min(1),
  targetKind: z.enum(['weapon', 'tower', 'tower-unlock']),
  targetId: z.string().min(1),
  rarity: z.enum(['common', 'rare', 'epic']),
  weight: z.number().positive(),
  maxStacks: z.number().int().positive(),
  minPlayerLevel: z.number().int().positive(),
  requirements: z.array(AffixRequirementSchema).default([]),
  excludedAffixIds: z.array(z.string()).default([]),
  effects: z.array(AffixEffectSchema).min(1),
  description: z.string().min(1),
  tags: z.array(z.string()).default([]),
});

export const AffixCatalogSchema = z
  .object({
    id: z.string().regex(/^affix-catalog\.[a-z0-9.-]+$/),
    choiceRules: z.object({
      choicesPerLevel: z.literal(3),
      levelUpTiming: z.literal('wave-end'),
      randomSource: z.literal('seeded'),
      noDuplicatesInChoice: z.boolean(),
      excludeCappedAffixes: z.boolean(),
      guaranteeWeaponChoice: z.boolean(),
      guaranteeTowerUnlockUntilAllUnlocked: z.boolean(),
    }),
    pools: z.array(
      z.object({
        id: z.string().regex(/^affix-pool\.[a-z0-9.-]+$/),
        name: z.string().min(1),
        targetId: z.string().min(1),
      }),
    ),
    affixes: z.array(AffixDefinitionSchema).min(1),
  })
  .superRefine((catalog, context) => {
    const poolIds = new Set(catalog.pools.map((pool) => pool.id));
    const affixIds = new Set<string>();
    const sourceIds = new Set<string>();

    catalog.affixes.forEach((affix, index) => {
      if (!poolIds.has(affix.poolId)) {
        context.addIssue({
          code: 'custom',
          message: `词条引用未知词条池：${affix.poolId}`,
          path: ['affixes', index, 'poolId'],
        });
      }
      if (affixIds.has(affix.id)) {
        context.addIssue({
          code: 'custom',
          message: `重复词条 ID：${affix.id}`,
          path: ['affixes', index, 'id'],
        });
      }
      if (sourceIds.has(affix.sourceId)) {
        context.addIssue({
          code: 'custom',
          message: `重复表格词条 ID：${affix.sourceId}`,
          path: ['affixes', index, 'sourceId'],
        });
      }
      affixIds.add(affix.id);
      sourceIds.add(affix.sourceId);
    });

    catalog.affixes.forEach((affix, index) => {
      for (const requirement of affix.requirements) {
        if (!affixIds.has(requirement.affixId)) {
          context.addIssue({
            code: 'custom',
            message: `词条引用未知前置：${requirement.affixId}`,
            path: ['affixes', index, 'requirements'],
          });
        }
      }
      for (const excludedId of affix.excludedAffixIds) {
        if (!affixIds.has(excludedId)) {
          context.addIssue({
            code: 'custom',
            message: `词条引用未知互斥词条：${excludedId}`,
            path: ['affixes', index, 'excludedAffixIds'],
          });
        }
      }
    });
  });

export type AffixCatalog = z.infer<typeof AffixCatalogSchema>;
export type AffixEffect = z.infer<typeof AffixEffectSchema>;
export type AffixDefinition = z.infer<typeof AffixDefinitionSchema>;
export type AffixRequirement = z.infer<typeof AffixRequirementSchema>;
