export const INITIAL_TOWER_BUILD_LIMIT = 2;

export const getTowerBuildLimit = (
  playerLevel: number,
  maximumBuildableTowers: number,
): number =>
  Math.min(
    Math.max(0, maximumBuildableTowers),
    INITIAL_TOWER_BUILD_LIMIT + Math.max(0, playerLevel - 1),
  );
