import type { SpawnPattern } from '../../../content/schemas/waveSchema';
import { getLevelThreshold, MAX_PLAYER_LEVEL } from '../progression';
import { createLevelChoices } from './AffixSystem';
import { spawnEnemy } from './CommandSystem';
import type { ScheduledSpawnState } from '../state/BattleState';
import type { SystemContext } from './SystemContext';

const INITIAL_TIMELINE_DELAY_MS = 500;

export class WaveSystem {
  update(context: SystemContext): void {
    const campaign = context.state.campaign;
    const content = context.campaignContent;
    if (!campaign || !content) return;

    if (context.state.phase === 'countdown') {
      if (context.state.timeMs < INITIAL_TIMELINE_DELAY_MS) return;
      this.startTimeline(context);
    }
    if (context.state.phase !== 'active') return;

    this.startDueWaves(context);
    this.spawnDueEnemies(context);
    this.finishSpawnedWaves(context);
    this.completeClearedWaves(context);
    this.processLevelProgress(context);
    this.finishBattleIfReady(context);
  }

  private startTimeline(context: SystemContext): void {
    const campaign = context.state.campaign;
    const content = context.campaignContent;
    if (!campaign || !content || campaign.timelineStartedAtMs !== null) return;

    campaign.timelineStartedAtMs = context.state.timeMs;
    campaign.scheduledSpawns = content.waves.waves.flatMap((wave, waveIndex) =>
      wave.spawns.map((spawn) => ({
        id: spawn.id,
        waveIndex,
        enemyId: spawn.enemyId,
        count: spawn.count,
        spawned: 0,
        patternId: spawn.patternId,
        healthMultiplier: spawn.healthMultiplier,
        nextSpawnAtMs:
          campaign.timelineStartedAtMs! + spawn.triggerAtSec * 1000,
        spawnGate: spawn.spawnGate,
        lanePolicy: spawn.lanePolicy,
      })),
    );
    context.state.phase = 'active';
    context.emit({ type: 'battlePhaseChanged', phase: 'active' });
  }

  private startDueWaves(context: SystemContext): void {
    const campaign = context.state.campaign;
    const content = context.campaignContent;
    if (!campaign || !content || campaign.timelineStartedAtMs === null) return;

    const elapsedMs = context.state.timeMs - campaign.timelineStartedAtMs;
    for (const [waveIndex, wave] of content.waves.waves.entries()) {
      if (campaign.startedWaveIndexes.has(waveIndex)) continue;
      const firstTriggerAtMs =
        Math.min(...wave.spawns.map((spawn) => spawn.triggerAtSec)) * 1000;
      if (elapsedMs < firstTriggerAtMs) continue;

      campaign.startedWaveIndexes.add(waveIndex);
      campaign.waveIndex = waveIndex;
      campaign.waveStartedAtMs =
        campaign.timelineStartedAtMs + firstTriggerAtMs;
      campaign.waveProgressByIndex.set(waveIndex, {
        finishedSpawning: false,
      });
      context.emit({ type: 'waveStarted', wave: wave.wave });
    }
  }

  private spawnDueEnemies(context: SystemContext): void {
    const campaign = context.state.campaign;
    const content = context.campaignContent;
    if (!campaign || !content) return;

    const patterns = new Map(
      content.waves.spawnPatterns.map((pattern) => [pattern.id, pattern]),
    );
    for (const spawn of campaign.scheduledSpawns) {
      const pattern = patterns.get(spawn.patternId);
      const wave = content.waves.waves[spawn.waveIndex];
      if (!pattern || !wave) continue;

      while (
        spawn.spawned < spawn.count &&
        context.state.timeMs >= spawn.nextSpawnAtMs &&
        context.state.enemies.size < content.waves.maxLivingEnemies
      ) {
        const pathId = this.resolvePath(context, spawn);
        const laneOffset = this.resolveLaneOffset(context, spawn, pathId);
        const routeDistance = this.resolveSpawnDistance(context);
        const entityId = spawnEnemy(context, spawn.enemyId, pathId, {
          laneOffset,
          routeDistance,
          eventHpMultiplier: spawn.healthMultiplier,
          speedMultiplier: wave.speedMultiplier,
          attackMultiplier: wave.attackMultiplier,
          waveIndex: spawn.waveIndex,
        });
        if (!entityId) return;

        spawn.spawned += 1;
        campaign.spawnOrdinal += 1;
        spawn.nextSpawnAtMs += this.getSpawnInterval(pattern, spawn);
      }
    }
  }

  private resolvePath(
    context: SystemContext,
    spawn: Readonly<ScheduledSpawnState>,
  ): string {
    const routeId = spawn.spawnGate === 1 ? 'route.left' : 'route.right';
    if (!context.routes.has(routeId)) {
      throw new Error(`出怪口 ${spawn.spawnGate} 没有绑定路径：${routeId}`);
    }
    return routeId;
  }

  private resolveLaneOffset(
    context: SystemContext,
    spawn: Readonly<ScheduledSpawnState>,
    pathId: string,
  ): number {
    const laneOffsets = context.routeLanes.get(pathId) ?? [0];
    if (spawn.lanePolicy === 'center') return laneOffsets.includes(0) ? 0 : 0;
    if (spawn.lanePolicy === 'random-seeded')
      return context.random.pick(laneOffsets);

    const campaign = context.state.campaign;
    const ordinal = campaign?.spawnOrdinal ?? 0;
    const ordered =
      spawn.lanePolicy === 'outer-first'
        ? [...laneOffsets].sort(
            (left, right) => Math.abs(right) - Math.abs(left),
          )
        : laneOffsets;
    return ordered[ordinal % ordered.length] ?? 0;
  }

  private resolveSpawnDistance(context: SystemContext): number {
    const ordinal = context.state.campaign?.spawnOrdinal ?? 0;
    return (ordinal % 5) * 12;
  }

  private getSpawnInterval(
    pattern: Readonly<SpawnPattern>,
    spawn: Readonly<ScheduledSpawnState>,
  ): number {
    const completesBatch = (spawn.spawned + 1) % pattern.batchSize === 0;
    return (
      (completesBatch ? pattern.batchIntervalSec : pattern.unitIntervalSec) *
      1000
    );
  }

  private finishSpawnedWaves(context: SystemContext): void {
    const campaign = context.state.campaign;
    const content = context.campaignContent;
    if (!campaign || !content) return;

    for (const [waveIndex] of content.waves.waves.entries()) {
      const progress = campaign.waveProgressByIndex.get(waveIndex);
      if (!progress || progress.finishedSpawning) continue;
      const waveSpawns = campaign.scheduledSpawns.filter(
        (spawn) => spawn.waveIndex === waveIndex,
      );
      if (waveSpawns.every((spawn) => spawn.spawned >= spawn.count)) {
        progress.finishedSpawning = true;
      }
    }
    campaign.allWavesSpawned = campaign.scheduledSpawns.every(
      (spawn) => spawn.spawned >= spawn.count,
    );
  }

  private completeClearedWaves(context: SystemContext): void {
    const campaign = context.state.campaign;
    const content = context.campaignContent;
    if (!campaign || !content) return;

    for (const [waveIndex, wave] of content.waves.waves.entries()) {
      const progress = campaign.waveProgressByIndex.get(waveIndex);
      if (
        !progress?.finishedSpawning ||
        campaign.completedWaveIndexes.has(waveIndex) ||
        this.hasLiveEnemiesFromWave(context, waveIndex)
      ) {
        continue;
      }

      campaign.completedWaveIndexes.add(waveIndex);
      context.emit({ type: 'waveCompleted', wave: wave.wave });
    }
  }

  private processLevelProgress(context: SystemContext): void {
    const campaign = context.state.campaign;
    const content = context.campaignContent;
    if (
      !campaign ||
      !content ||
      campaign.pendingAffixIds.length > 0 ||
      campaign.playerLevel >= MAX_PLAYER_LEVEL
    ) {
      return;
    }

    while (
      campaign.playerLevel < MAX_PLAYER_LEVEL &&
      campaign.normalKillCount >=
        getLevelThreshold(
          campaign,
          content.waves.waves,
          context.enemyDefinitions,
        )
    ) {
      campaign.playerLevel += 1;
      campaign.levelProgressWaveIndex += 1;
      campaign.selectedBuildSpotId = null;
      campaign.selectedTowerId = null;
      campaign.pendingAffixIds = createLevelChoices(context);
      if (campaign.pendingAffixIds.length === 0) continue;

      campaign.speedBeforeAffix = context.state.speed;
      context.state.speed = 0;
      context.emit({ type: 'battleSpeedChanged', speed: 0 });
      break;
    }
  }

  private hasLiveEnemiesFromWave(
    context: SystemContext,
    waveIndex: number,
  ): boolean {
    return [...context.state.enemies.values()].some(
      (enemy) => enemy.waveIndex === waveIndex,
    );
  }

  private finishBattleIfReady(context: SystemContext): void {
    const campaign = context.state.campaign;
    if (
      !campaign?.allWavesSpawned ||
      campaign.pendingAffixIds.length > 0 ||
      context.state.enemies.size > 0 ||
      context.state.pendingHits.length > 0 ||
      context.state.damageQueue.length > 0
    ) {
      return;
    }

    context.state.phase = 'victory';
    context.state.speed = 0;
    context.emit({ type: 'battlePhaseChanged', phase: 'victory' });
    context.emit({ type: 'battleSpeedChanged', speed: 0 });
  }
}
