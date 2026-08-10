import { z } from 'zod';

export const BuffModifierSchema = z
  .object({
    attribute: z.enum([
      'moveSpeedMultiplier',
      'attackDamageMultiplier',
      'damageTakenMultiplier',
    ]),
    operator: z.enum(['add', 'multiply']),
    value: z.number().positive(),
  })
  .strict();

export const BuffDefinitionSchema = z
  .object({
    id: z.string().regex(/^buff\.[a-z0-9.-]+$/),
    name: z.string().min(1),
    trigger: z
      .object({
        type: z.literal('self-hp-ratio-at-or-below'),
        threshold: z.number().gt(0).lte(1),
        once: z.boolean(),
      })
      .strict(),
    target: z.enum(['caster', 'recipient']),
    durationSec: z.number().nonnegative(),
    stackPolicy: z.enum(['refresh', 'stack']),
    maxStacks: z.number().int().positive(),
    modifiers: z.array(BuffModifierSchema).min(1),
  })
  .strict();

export const BuffCatalogSchema = z
  .object({
    id: z.string().regex(/^buff-catalog\.[a-z0-9.-]+$/),
    buffs: z.array(BuffDefinitionSchema).min(1),
  })
  .superRefine((catalog, context) => {
    const ids = new Set<string>();
    catalog.buffs.forEach((buff, index) => {
      if (ids.has(buff.id)) {
        context.addIssue({
          code: 'custom',
          message: `重复 Buff ID：${buff.id}`,
          path: ['buffs', index, 'id'],
        });
      }
      ids.add(buff.id);
    });
  });

export type BuffModifier = z.infer<typeof BuffModifierSchema>;
export type BuffDefinition = z.infer<typeof BuffDefinitionSchema>;
export type BuffCatalog = z.infer<typeof BuffCatalogSchema>;
