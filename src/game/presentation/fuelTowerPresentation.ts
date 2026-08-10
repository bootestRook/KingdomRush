import type { TowerDirectionalPresentation } from './TowerActor';

const FLAMESPITTER_ROOT = '/assets/sprites/towers/research/flamespitter-lvl1';
const FLAMESPITTER_BASE = `${FLAMESPITTER_ROOT}/dwarven_flamespitter_tower_lvl1_tower.png`;

function cannonFrame(frame: number): string {
  return `${FLAMESPITTER_ROOT}/dwarven_flamespitter_tower_lvl1_cannon_${String(frame).padStart(4, '0')}.png`;
}

function cannonFrames(from: number, to: number): readonly string[] {
  return Array.from({ length: to - from + 1 }, (_, index) =>
    cannonFrame(from + index),
  );
}

const SIDE_ACTION = cannonFrames(2, 46);
const DIAGONAL_DOWN_ACTION = cannonFrames(48, 92);
const DOWN_ACTION = cannonFrames(94, 138);
const UP_ACTION = cannonFrames(140, 184);
const DIAGONAL_UP_ACTION = cannonFrames(186, 230);

export const FLAMESPITTER_ACTION_DURATION_MS = 1500;

export const FLAMESPITTER_DIRECTIONAL_PRESENTATION = {
  baseTexture: FLAMESPITTER_BASE,
  scale: 1.35,
  directions: [
    {
      angleDeg: 0,
      idleTexture: cannonFrame(1),
      actionTextures: SIDE_ACTION,
      flipX: true,
    },
    {
      angleDeg: 45,
      idleTexture: cannonFrame(47),
      actionTextures: DIAGONAL_DOWN_ACTION,
      flipX: true,
    },
    {
      angleDeg: 90,
      idleTexture: cannonFrame(93),
      actionTextures: DOWN_ACTION,
    },
    {
      angleDeg: 135,
      idleTexture: cannonFrame(47),
      actionTextures: DIAGONAL_DOWN_ACTION,
    },
    {
      angleDeg: 180,
      idleTexture: cannonFrame(1),
      actionTextures: SIDE_ACTION,
    },
    {
      angleDeg: 225,
      idleTexture: cannonFrame(185),
      actionTextures: DIAGONAL_UP_ACTION,
      baseInFront: true,
    },
    {
      angleDeg: 270,
      idleTexture: cannonFrame(139),
      actionTextures: UP_ACTION,
      baseInFront: true,
    },
    {
      angleDeg: 315,
      idleTexture: cannonFrame(185),
      actionTextures: DIAGONAL_UP_ACTION,
      flipX: true,
      baseInFront: true,
    },
  ],
} satisfies TowerDirectionalPresentation;

export const FLAMESPITTER_TEXTURES = [
  FLAMESPITTER_BASE,
  ...new Set(
    FLAMESPITTER_DIRECTIONAL_PRESENTATION.directions.flatMap((direction) => [
      direction.idleTexture,
      ...direction.actionTextures,
    ]),
  ),
];
