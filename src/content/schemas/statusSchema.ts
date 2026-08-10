import { z } from 'zod';

export const StatusEffectSchema = z.object({
  kind: z.enum([
    'damage-taken-rate',
    'damage-over-time',
    'movement-disabled',
    'attack-disabled',
  ]),
  rate: z.number().optional(),
  damageCoefficient: z.number().nonnegative().optional(),
  damageType: z
    .enum(['physical', 'frost', 'fire', 'lightning', 'energy', 'true'])
    .optional(),
  tickMs: z.number().positive().optional(),
});

export const StatusDefinitionSchema = z.object({
  id: z.string().regex(/^status\.[a-z0-9.-]+$/),
  name: z.string().min(1),
  durationMs: z.number().positive(),
  reapplyPolicy: z.enum(['ignore', 'refresh']),
  effects: z.array(StatusEffectSchema).min(1),
  tags: z.array(z.string()).default([]),
});

export const StatusCatalogSchema = z
  .object({
    id: z.string().regex(/^status-catalog\.[a-z0-9.-]+$/),
    statuses: z.array(StatusDefinitionSchema).min(1),
  })
  .superRefine((catalog, context) => {
    const ids = new Set<string>();
    catalog.statuses.forEach((status, index) => {
      if (ids.has(status.id)) {
        context.addIssue({
          code: 'custom',
          message: `重复状态 ID：${status.id}`,
          path: ['statuses', index, 'id'],
        });
      }
      ids.add(status.id);
    });
  });

export type StatusCatalog = z.infer<typeof StatusCatalogSchema>;
export type StatusDefinition = z.infer<typeof StatusDefinitionSchema>;
export type StatusEffect = z.infer<typeof StatusEffectSchema>;
