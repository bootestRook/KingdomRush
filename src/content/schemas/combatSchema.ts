import { z } from 'zod';

export const DamageTypeSchema = z.enum([
  'physical',
  'frost',
  'fire',
  'lightning',
  'energy',
  'true',
]);

export const TargetLayerSchema = z.enum(['ground', 'air']);

export const TargetingSpecSchema = z.object({
  origin: z.enum(['owner', 'muzzle']),
  range: z.union([z.literal('global'), z.number().positive()]),
  allowedLayers: z.array(TargetLayerSchema).min(1),
  maxTargets: z.number().int().positive(),
  priority: z.enum([
    'frontmost',
    'nearest',
    'nearest-wall',
    'highest-hp',
    'lowest-hp',
  ]),
  lockMode: z.enum(['entity', 'position', 'none']),
  refresh: z.enum(['once', 'per-shot']),
  excludeStatusTags: z.array(z.string().min(1)).default([]),
});

export const OriginOffsetSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('fixed'), x: z.number(), y: z.number() }),
  z.object({
    mode: z.literal('alternate-horizontal'),
    maxX: z.number().nonnegative(),
  }),
  z.object({
    mode: z.literal('seeded-jitter'),
    maxX: z.number().nonnegative(),
    maxY: z.number().nonnegative(),
  }),
]);

const SequenceCommonSchema = z.object({
  projectilesPerShot: z.number().int().positive(),
  shotIntervalMs: z.number().int().nonnegative(),
  spreadDeg: z.number().nonnegative().max(180),
  originOffset: OriginOffsetSchema,
  refreshTargetPerShot: z.boolean(),
});

export const SequenceSpecSchema = z.discriminatedUnion('mode', [
  SequenceCommonSchema.extend({
    mode: z.literal('single'),
    shotCount: z.number().int().positive(),
  }),
  SequenceCommonSchema.extend({
    mode: z.literal('duration'),
    durationMs: z.number().int().positive(),
    fireAtStart: z.boolean(),
  }),
]);

export const DeliverySpecSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('instant') }),
  z.object({
    kind: z.literal('projectile'),
    trajectory: z.enum(['straight', 'ballistic']),
    speed: z.number().nonnegative(),
    impactPolicy: z.enum([
      'target-current',
      'locked-position',
      'cancel-if-dead',
    ]),
  }),
  z.object({
    kind: z.literal('delayed-position'),
    delayMs: z.number().int().nonnegative(),
  }),
]);

export const AreaSpecSchema = z.object({
  center: z.enum(['owner', 'target', 'locked-position', 'impact-position']),
  radius: z.number().positive(),
  allowedLayers: z.array(TargetLayerSchema).min(1),
  includePrimaryTarget: z.boolean(),
  maxTargets: z.number().int().positive().optional(),
  priority: z
    .enum(['frontmost', 'nearest', 'nearest-wall', 'highest-hp', 'lowest-hp'])
    .optional(),
});

export const DamageEffectSchema = z.object({
  kind: z.literal('damage'),
  id: z.string().min(1),
  damageType: DamageTypeSchema,
  coefficient: z.number().nonnegative(),
  flatDamage: z.number().nonnegative().default(0),
  penetration: z.number().nonnegative().default(0),
  applyTo: z.enum(['primary', 'area']),
});

export const SlowEffectSchema = z.object({
  kind: z.literal('slow'),
  id: z.string().min(1),
  moveSpeedMultiplier: z.number().min(0).max(1),
  durationMs: z.number().int().positive(),
  applyTo: z.enum(['primary', 'area']),
});

export const PeriodicAreaEffectSchema = z.object({
  kind: z.literal('periodic-area'),
  id: z.string().min(1),
  durationMs: z.number().int().positive(),
  tickIntervalMs: z.number().int().positive(),
  tickAtStart: z.boolean(),
  area: AreaSpecSchema,
  damage: DamageEffectSchema,
});

export const CaptureControlEffectSchema = z.object({
  kind: z.literal('capture-control'),
  id: z.string().min(1),
  durationMs: z.number().int().positive(),
  transitionMs: z.number().int().nonnegative(),
  anchor: z.literal('owner'),
  movement: z.literal('disabled'),
  visibilityDuringHold: z.literal('hidden'),
  targetableDuringHold: z.boolean(),
  saveAndRestore: z.literal(true),
  releaseDamage: DamageEffectSchema.optional(),
});

export const SkillEffectSchema = z.discriminatedUnion('kind', [
  DamageEffectSchema,
  SlowEffectSchema,
  PeriodicAreaEffectSchema,
  CaptureControlEffectSchema,
]);

export const SkillDefinitionSchema = z
  .object({
    id: z.string().regex(/^skill\.[a-z0-9.-]+$/),
    name: z.string().min(1),
    ownerKind: z.enum(['weapon', 'tower']),
    activation: z.object({
      initialCooldownMs: z.number().int().nonnegative(),
      cooldownMs: z.number().int().nonnegative(),
      cooldownStartsAt: z.enum([
        'activation',
        'sequence-end',
        'impact',
        'effect-end',
      ]),
      requiresTarget: z.boolean(),
      maxConcurrentCasts: z.number().int().positive().default(1),
    }),
    targeting: TargetingSpecSchema,
    sequence: SequenceSpecSchema,
    delivery: DeliverySpecSchema,
    area: AreaSpecSchema.optional(),
    effects: z.array(SkillEffectSchema).min(1),
    presentation: z.object({
      effectKey: z.string().min(1),
      projectileKey: z.string().min(1).optional(),
    }),
    tags: z.array(z.string()).default([]),
  })
  .superRefine((skill, context) => {
    if (
      skill.targeting.lockMode === 'position' &&
      skill.delivery.kind !== 'delayed-position'
    ) {
      context.addIssue({
        code: 'custom',
        path: ['delivery'],
        message: '位置锁定技能必须使用延迟定点传递',
      });
    }
    if (
      skill.delivery.kind === 'delayed-position' &&
      skill.targeting.lockMode !== 'position'
    ) {
      context.addIssue({
        code: 'custom',
        path: ['targeting', 'lockMode'],
        message: '延迟定点技能必须锁定位置',
      });
    }
    if (
      skill.area &&
      !skill.effects.some(
        (effect) => effect.kind === 'damage' || effect.kind === 'slow',
      )
    ) {
      context.addIssue({
        code: 'custom',
        path: ['area'],
        message: '范围模块必须至少有伤害或减速效果',
      });
    }
  });

export const SkillCatalogSchema = z
  .object({
    id: z.string().regex(/^skill-catalog\.[a-z0-9.-]+$/),
    skills: z.array(SkillDefinitionSchema).min(1),
  })
  .superRefine((catalog, context) => {
    const ids = new Set<string>();
    catalog.skills.forEach((skill, index) => {
      if (ids.has(skill.id)) {
        context.addIssue({
          code: 'custom',
          path: ['skills', index, 'id'],
          message: `重复技能 ID：${skill.id}`,
        });
      }
      ids.add(skill.id);
    });
  });

export type DamageType = z.infer<typeof DamageTypeSchema>;
export type TargetLayer = z.infer<typeof TargetLayerSchema>;
export type AreaSpec = z.infer<typeof AreaSpecSchema>;
export type SkillDefinition = z.infer<typeof SkillDefinitionSchema>;
export type SkillCatalog = z.infer<typeof SkillCatalogSchema>;
export type SkillEffect = z.infer<typeof SkillEffectSchema>;
export type DamageEffect = z.infer<typeof DamageEffectSchema>;
