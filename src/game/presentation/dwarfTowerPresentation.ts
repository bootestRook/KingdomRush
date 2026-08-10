import type { TowerDirectionalPresentation } from './TowerActor';

const DWARF_ROOT = '/assets/sprites/towers/research/dwarf-lvl1';

function dwarfFrame(direction: string, frame: number): string {
  return `${DWARF_ROOT}/body-${direction}-${String(frame).padStart(4, '0')}.png`;
}

function dwarfFrames(direction: string): readonly string[] {
  return Array.from({ length: 45 }, (_, index) =>
    dwarfFrame(direction, index + 1),
  );
}

export const DWARF_ACTION_DURATION_MS = 1500;

export const DWARF_DIRECTIONAL_PRESENTATION = {
  baseTexture: `${DWARF_ROOT}/base.png`,
  scale: 1.35,
  directions: [
    'east',
    'southeast',
    'south',
    'southwest',
    'west',
    'northwest',
    'north',
    'northeast',
  ].map((direction, index) => ({
    angleDeg: index * 45,
    idleTexture: `${DWARF_ROOT}/idle-${direction}.png`,
    actionTextures: dwarfFrames(direction),
  })),
} satisfies TowerDirectionalPresentation;

export const DWARF_TEXTURES = [
  DWARF_DIRECTIONAL_PRESENTATION.baseTexture,
  ...DWARF_DIRECTIONAL_PRESENTATION.directions.flatMap((direction) => [
    direction.idleTexture,
    ...direction.actionTextures,
  ]),
];
