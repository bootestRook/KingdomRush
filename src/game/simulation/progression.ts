import type { EnemyDefinition } from '../../content/schemas/enemySchema';
import type { WaveDefinition, WaveSet } from '../../content/schemas/waveSchema';
import type { CampaignState } from './state/BattleState';

export const MAX_PLAYER_LEVEL = 20;

export function getWaveNormalEnemyCount(
  wave: Readonly<WaveDefinition>,
  enemyDefinitions: ReadonlyMap<string, Readonly<EnemyDefinition>>,
): number {
  return wave.spawns.reduce((total, spawn) => {
    return enemyDefinitions.get(spawn.enemyId)?.tier === 'normal'
      ? total + spawn.count
      : total;
  }, 0);
}

export function getCumulativeNormalEnemyCount(
  waves: Readonly<WaveSet>['waves'],
  enemyDefinitions: ReadonlyMap<string, Readonly<EnemyDefinition>>,
  endExclusive: number,
): number {
  return waves
    .slice(0, endExclusive)
    .reduce(
      (total, wave) => total + getWaveNormalEnemyCount(wave, enemyDefinitions),
      0,
    );
}

export function getLevelProgress(
  campaign: Readonly<CampaignState>,
  waves: Readonly<WaveSet>['waves'],
  enemyDefinitions: ReadonlyMap<string, Readonly<EnemyDefinition>>,
): { current: number; required: number } {
  const wave = waves[campaign.levelProgressWaveIndex];
  if (!wave) return { current: 0, required: 0 };

  const required = getWaveNormalEnemyCount(wave, enemyDefinitions);
  const levelStartKills = getCumulativeNormalEnemyCount(
    waves,
    enemyDefinitions,
    campaign.levelProgressWaveIndex,
  );
  return {
    current: Math.max(
      0,
      Math.min(required, campaign.normalKillCount - levelStartKills),
    ),
    required,
  };
}

export function getLevelThreshold(
  campaign: Readonly<CampaignState>,
  waves: Readonly<WaveSet>['waves'],
  enemyDefinitions: ReadonlyMap<string, Readonly<EnemyDefinition>>,
): number {
  const wave = waves[campaign.levelProgressWaveIndex];
  if (!wave) return Number.POSITIVE_INFINITY;
  return (
    getCumulativeNormalEnemyCount(
      waves,
      enemyDefinitions,
      campaign.levelProgressWaveIndex,
    ) + getWaveNormalEnemyCount(wave, enemyDefinitions)
  );
}
