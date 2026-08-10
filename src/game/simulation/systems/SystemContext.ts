import type { BattleContent } from '../../../content/loadBattleContent';
import type { EnemyDefinition } from '../../../content/schemas/enemySchema';
import type { Point } from '../../../content/schemas/mapSchema';
import type { BattleCommand } from '../commands/BattleCommand';
import type { DomainEvent } from '../events/DomainEvent';
import type { RandomSource } from '../random/RandomSource';
import type { RouteSampler } from '../routes/RouteSampler';
import type { MutableBattleState } from '../state/BattleState';

export interface SystemContext {
  state: MutableBattleState;
  commands: BattleCommand[];
  enemyDefinitions: ReadonlyMap<string, Readonly<EnemyDefinition>>;
  routes: ReadonlyMap<string, RouteSampler>;
  routeLanes: ReadonlyMap<string, readonly number[]>;
  campaignContent: BattleContent | null;
  playerMuzzle: Point | null;
  wallAnchor: Point | null;
  random: RandomSource;
  emit: (event: DomainEvent) => void;
}
