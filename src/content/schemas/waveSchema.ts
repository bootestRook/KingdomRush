import { z } from 'zod';

export const SpawnPatternSchema = z.object({
  id: z.string().regex(/^spawn-pattern\.[a-z0-9.-]+$/),
  name: z.string().min(1),
  formation: z.enum(['line', 'squad', 'rush', 'pincer', 'escort', 'boss']),
  batchSize: z.number().int().positive(),
  unitIntervalSec: z.number().nonnegative(),
  batchIntervalSec: z.number().nonnegative(),
});

export const WaveSpawnDefinitionSchema = z.object({
  id: z.string().min(1),
  enemyId: z.string().regex(/^enemy\.[a-z0-9.-]+$/),
  count: z.number().int().positive(),
  patternId: z.string().regex(/^spawn-pattern\.[a-z0-9.-]+$/),
  triggerAtSec: z.number().nonnegative(),
  healthMultiplier: z.number().positive(),
  spawnGate: z.union([z.literal(1), z.literal(2)]),
  lanePolicy: z.enum(['rotate', 'random-seeded', 'center', 'outer-first']),
});

export const WaveDefinitionSchema = z
  .object({
    wave: z.number().int().min(1).max(20),
    startLevel: z.number().int().positive(),
    endLevel: z.number().int().positive(),
    attackMultiplier: z.number().positive(),
    speedMultiplier: z.number().positive(),
    eliteWave: z.boolean(),
    bossWave: z.boolean(),
    spawns: z.array(WaveSpawnDefinitionSchema).min(1),
  })
  .strict();

export const WaveSetSchema = z
  .object({
    id: z.string().regex(/^wave-set\.[a-z0-9.-]+$/),
    mapId: z.string().regex(/^map\.[a-z0-9.-]+$/),
    weaponId: z.string().regex(/^weapon\.[a-z0-9.-]+$/),
    towerCatalogId: z.string().regex(/^tower-catalog\.[a-z0-9.-]+$/),
    affixCatalogId: z.string().regex(/^affix-catalog\.[a-z0-9.-]+$/),
    completionPolicy: z.literal('all-spawned-and-defeated'),
    maxLivingEnemies: z.number().int().positive(),
    spawnPatterns: z.array(SpawnPatternSchema).min(1),
    waves: z.array(WaveDefinitionSchema).length(20),
  })
  .superRefine((waveSet, context) => {
    const patternIds = new Set(
      waveSet.spawnPatterns.map((pattern) => pattern.id),
    );
    waveSet.waves.forEach((wave, index) => {
      const expectedWave = index + 1;
      if (wave.wave !== expectedWave) {
        context.addIssue({
          code: 'custom',
          message: `波次必须连续，期望 ${expectedWave}，实际 ${wave.wave}`,
          path: ['waves', index, 'wave'],
        });
      }
      if (
        wave.startLevel !== wave.wave ||
        wave.endLevel !== Math.min(wave.startLevel + 1, 20)
      ) {
        context.addIssue({
          code: 'custom',
          message: `第 ${wave.wave} 波等级区间不正确，20 级后不再升到 21 级`,
          path: ['waves', index],
        });
      }
      wave.spawns.forEach((spawn, spawnIndex) => {
        if (!patternIds.has(spawn.patternId)) {
          context.addIssue({
            code: 'custom',
            message: `刷怪组引用未知阵列：${spawn.patternId}`,
            path: ['waves', index, 'spawns', spawnIndex, 'patternId'],
          });
        }
      });
    });
  });

export type WaveSet = z.infer<typeof WaveSetSchema>;
export type SpawnPattern = z.infer<typeof SpawnPatternSchema>;
export type WaveDefinition = z.infer<typeof WaveDefinitionSchema>;
export type SpawnGate = z.infer<typeof WaveSpawnDefinitionSchema>['spawnGate'];
