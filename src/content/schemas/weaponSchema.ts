import { z } from 'zod';

export const WeaponDefinitionSchema = z
  .object({
    id: z.string().regex(/^weapon\.[a-z0-9.-]+$/),
    name: z.string().min(1),
    attackPower: z.number().positive(),
    skillIds: z.array(z.string().regex(/^skill\.[a-z0-9.-]+$/)).min(1),
    magazine: z.number().int().positive(),
    reloadDurationSec: z.number().positive(),
    muzzleAnchorId: z.string().min(1),
    presentation: z.object({
      texture: z.string().min(1),
      projectileColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      projectileSize: z.number().positive(),
    }),
    tags: z.array(z.string()).default([]),
  })
  .strict();

export type WeaponDefinition = z.infer<typeof WeaponDefinitionSchema>;
