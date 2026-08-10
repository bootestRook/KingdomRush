import { z } from 'zod';
import { TargetLayerSchema } from './combatSchema';

export const EnemyDefinitionSchema = z
  .object({
    id: z.string().regex(/^enemy\.[a-z0-9.-]+$/),
    name: z.string().min(1).default('未命名敌人'),
    role: z.enum(['melee', 'runner', 'tank', 'elite', 'boss']).default('melee'),
    tier: z.enum(['normal', 'elite', 'boss']).default('normal'),
    targetLayer: TargetLayerSchema.default('ground'),
    maxHp: z.number().positive().default(1),
    moveSpeed: z.number().positive(),
    radius: z.number().positive().max(100),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    statusResistance: z.number().min(0).max(0.95).default(0),
    maxBlockers: z.number().int().min(0).max(3).default(0),
    livesCost: z.number().int().positive().default(1),
    xp: z.number().int().nonnegative().default(0),
    healthScaling: z.enum(['wave', 'fixed']).default('wave'),
    buffIds: z.array(z.string().regex(/^buff\.[a-z0-9.-]+$/)).default([]),
    attack: z
      .object({
        damage: z.number().nonnegative(),
        coefficient: z.number().positive(),
        intervalSec: z.number().positive(),
        range: z.number().nonnegative(),
        damageType: z.enum([
          'physical',
          'frost',
          'fire',
          'lightning',
          'energy',
          'true',
        ]),
        target: z.enum(['wall', 'blocker']),
      })
      .default({
        damage: 0,
        coefficient: 1,
        intervalSec: 1,
        range: 0,
        damageType: 'physical',
        target: 'wall',
      }),
    presentation: z
      .object({
        texture: z.string().min(1),
        scale: z.number().positive(),
        tint: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        animationSet: z
          .enum([
            'hog-invader',
            'crystal-spider',
            'bear-vanguard',
            'caustic-drak',
            'golden-eyed-beast',
          ])
          .default('hog-invader'),
      })
      .default({
        texture: '/assets/placeholder.png',
        scale: 1,
        tint: '#ffffff',
        animationSet: 'hog-invader',
      }),
    abilities: z.array(z.string()).default([]),
    tags: z.array(z.string()).default([]),
  })
  .strict();

export type EnemyDefinition = z.infer<typeof EnemyDefinitionSchema>;

export const EnemyCatalogSchema = z
  .object({
    id: z.string().regex(/^enemy-catalog\.[a-z0-9.-]+$/),
    enemies: z.array(EnemyDefinitionSchema).min(1),
  })
  .superRefine((catalog, context) => {
    const ids = new Set<string>();
    catalog.enemies.forEach((enemy, index) => {
      if (ids.has(enemy.id)) {
        context.addIssue({
          code: 'custom',
          message: `重复敌人 ID：${enemy.id}`,
          path: ['enemies', index, 'id'],
        });
      }
      ids.add(enemy.id);
    });
  });

export type EnemyCatalog = z.infer<typeof EnemyCatalogSchema>;
