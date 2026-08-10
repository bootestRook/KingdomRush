import { z } from 'zod';

export const TowerDefinitionSchema = z
  .object({
    id: z.string().regex(/^tower\.[a-z0-9.-]+$/),
    name: z.string().min(1),
    buildCost: z.number().int().nonnegative(),
    attackPower: z.number().positive(),
    skillIds: z.array(z.string().regex(/^skill\.[a-z0-9.-]+$/)).min(1),
    moveCooldownSec: z.number().nonnegative(),
    sellBlockSec: z.number().nonnegative(),
    presentation: z.object({
      texture: z.string().min(1),
      actionTextures: z.array(z.string().min(1)).length(4),
      icon: z.string().min(1),
      scale: z.number().positive(),
    }),
    tags: z.array(z.string()).default([]),
  })
  .strict();

export const TowerCatalogSchema = z
  .object({
    id: z.string().regex(/^tower-catalog\.[a-z0-9.-]+$/),
    towers: z.array(TowerDefinitionSchema).length(5),
  })
  .superRefine((catalog, context) => {
    const ids = new Set<string>();
    catalog.towers.forEach((tower, index) => {
      if (ids.has(tower.id)) {
        context.addIssue({
          code: 'custom',
          path: ['towers', index, 'id'],
          message: `重复防御塔 ID：${tower.id}`,
        });
      }
      ids.add(tower.id);
    });
  });

export type TowerDefinition = z.infer<typeof TowerDefinitionSchema>;
export type TowerCatalog = z.infer<typeof TowerCatalogSchema>;
