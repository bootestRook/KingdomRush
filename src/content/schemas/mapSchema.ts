import { z } from 'zod';

export const PointSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

export const PathDefinitionSchema = z.object({
  id: z.string().min(1),
  laneWidth: z.number().positive(),
  curveType: z.enum(['polyline', 'catmull-rom']).default('polyline'),
  laneOffsets: z.array(z.number().finite()).min(1).default([0]),
  points: z.array(PointSchema).min(2),
  tags: z.array(z.string()).default([]),
});

export const BuildSpotDefinitionSchema = z.object({
  id: z.string().min(1),
  x: z.number().finite(),
  y: z.number().finite(),
  radius: z.number().positive(),
  tags: z.array(z.string()).default([]),
});

export const MapAnchorDefinitionSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['enemy-gate', 'enemy-goal', 'wall', 'player', 'muzzle']),
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  asset: z.string().min(1).optional(),
  tags: z.array(z.string()).default([]),
});

export const MapDefinitionSchema = z
  .object({
    id: z.string().regex(/^map\.[a-z0-9.-]+$/),
    name: z.string().min(1).default('未命名地图'),
    designSize: z.object({
      width: z.literal(1080),
      height: z.literal(1920),
    }),
    backgroundAsset: z.string().min(1).optional(),
    paths: z.array(PathDefinitionSchema).min(1),
    buildSpots: z.array(BuildSpotDefinitionSchema),
    anchors: z.array(MapAnchorDefinitionSchema).default([]),
    tags: z.array(z.string()).default([]),
  })
  .superRefine((map, context) => {
    const ids = new Set<string>();

    for (const path of map.paths) {
      if (ids.has(path.id)) {
        context.addIssue({
          code: 'custom',
          message: `重复路径 ID：${path.id}`,
          path: ['paths'],
        });
      }
      ids.add(path.id);

      if (!path.laneOffsets.includes(0)) {
        context.addIssue({
          code: 'custom',
          message: `路径必须包含中心子路：${path.id}`,
          path: ['paths', path.id, 'laneOffsets'],
        });
      }

      path.points.forEach((point, pointIndex) => {
        if (
          point.x < 0 ||
          point.x > map.designSize.width ||
          point.y < 0 ||
          point.y > map.designSize.height
        ) {
          context.addIssue({
            code: 'custom',
            message: '路径点超出设计画布',
            path: ['paths', path.id, 'points', pointIndex],
          });
        }
      });
    }

    for (const spot of map.buildSpots) {
      if (ids.has(spot.id)) {
        context.addIssue({
          code: 'custom',
          message: `重复地图元素 ID：${spot.id}`,
          path: ['buildSpots'],
        });
      }
      ids.add(spot.id);

      if (
        spot.x - spot.radius < 0 ||
        spot.x + spot.radius > map.designSize.width ||
        spot.y - spot.radius < 0 ||
        spot.y + spot.radius > map.designSize.height
      ) {
        context.addIssue({
          code: 'custom',
          message: `建塔点超出设计画布：${spot.id}`,
          path: ['buildSpots', spot.id],
        });
      }
    }

    for (const anchor of map.anchors) {
      if (ids.has(anchor.id)) {
        context.addIssue({
          code: 'custom',
          message: `重复地图元素 ID：${anchor.id}`,
          path: ['anchors'],
        });
      }
      ids.add(anchor.id);

      if (
        anchor.x < 0 ||
        anchor.x > map.designSize.width ||
        anchor.y < 0 ||
        anchor.y > map.designSize.height
      ) {
        context.addIssue({
          code: 'custom',
          message: `地图锚点超出设计画布：${anchor.id}`,
          path: ['anchors', anchor.id],
        });
      }
    }
  });

export type Point = z.infer<typeof PointSchema>;
export type PathDefinition = z.infer<typeof PathDefinitionSchema>;
export type MapDefinition = z.infer<typeof MapDefinitionSchema>;
