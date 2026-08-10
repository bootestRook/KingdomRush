import type { TowerDirectionalPresentation } from '../presentation/TowerActor';
import { DWARF_DIRECTIONAL_PRESENTATION } from '../presentation/dwarfTowerPresentation';

export {
  DWARF_ACTION_DURATION_MS,
  DWARF_DIRECTIONAL_PRESENTATION,
  DWARF_TEXTURES,
} from '../presentation/dwarfTowerPresentation';

export {
  FLAMESPITTER_ACTION_DURATION_MS,
  FLAMESPITTER_DIRECTIONAL_PRESENTATION,
  FLAMESPITTER_TEXTURES,
} from '../presentation/fuelTowerPresentation';

const RESEARCH_DIRECTIONS = [
  ['east', 0],
  ['southeast', 45],
  ['south', 90],
  ['southwest', 135],
  ['west', 180],
  ['northwest', 225],
  ['north', 270],
  ['northeast', 315],
] as const;

function researchDirectionalPresentation(
  slug: string,
  baseTexture: string,
  frameCount: number,
  scale: number,
  cacheKey?: string,
  baseInFrontDirections: readonly number[] = [],
): TowerDirectionalPresentation {
  const cacheSuffix = cacheKey ? `?${cacheKey}` : '';
  const frameTexture = (direction: string, frame: number): string =>
    `/assets/sprites/towers/research/${slug}/body-${direction}-${String(frame).padStart(4, '0')}.png${cacheSuffix}`;
  return {
    baseTexture: `${baseTexture}${cacheSuffix}`,
    scale,
    directions: RESEARCH_DIRECTIONS.map(([direction, angleDeg]) => ({
      angleDeg,
      idleTexture: frameTexture(direction, 1),
      actionTextures: Array.from({ length: frameCount }, (_, index) =>
        frameTexture(direction, index + 1),
      ),
      baseInFront: baseInFrontDirections.includes(angleDeg),
    })),
  };
}

export const STARGAZER_ACTION_DURATION_MS = 1500;
export const ARCANE_ACTION_DURATION_MS = 1500;
export const CHANNELER_ACTION_DURATION_MS = 1500;

export const STARGAZER_DIRECTIONAL_PRESENTATION =
  researchDirectionalPresentation(
    'stargazer-lvl1',
    '/assets/sprites/towers/research/stargazer-lvl1/base.png',
    45,
    1.15,
  );
export const ARCANE_DIRECTIONAL_PRESENTATION = researchDirectionalPresentation(
  'arcane-lvl1',
  '/assets/sprites/towers/research/arcane-lvl1/base.png',
  45,
  1.15,
);
export const CHANNELER_DIRECTIONAL_PRESENTATION =
  researchDirectionalPresentation(
    'channeler-lvl1',
    '/assets/sprites/towers/research/channeler-lvl1/base.png',
    45,
    1.15,
  );

export const RESEARCH_DIRECTIONAL_TEXTURES = [
  DWARF_DIRECTIONAL_PRESENTATION,
  STARGAZER_DIRECTIONAL_PRESENTATION,
  ARCANE_DIRECTIONAL_PRESENTATION,
  CHANNELER_DIRECTIONAL_PRESENTATION,
].flatMap((presentation) => [
  presentation.baseTexture,
  ...presentation.directions.flatMap((direction) => [
    direction.idleTexture,
    ...direction.actionTextures,
  ]),
]);
