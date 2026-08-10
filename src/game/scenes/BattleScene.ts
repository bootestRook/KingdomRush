import Phaser from 'phaser';

import { loadEmeraldBastionContent } from '../../content/loadBattleContent';
import { GameBridge } from '../bridge/GameBridge';
import { GAME_BRIDGE_KEY } from '../bootstrap/gameConfig';
import { BattlePresenter } from '../presentation/BattlePresenter';
import { BattleRunner } from '../simulation/BattleRunner';
import { BattleWorld } from '../simulation/BattleWorld';

export class BattleScene extends Phaser.Scene {
  private bridge: GameBridge | null = null;
  private world: BattleWorld | null = null;
  private runner: BattleRunner | null = null;
  private presenter: BattlePresenter | null = null;
  private unbindCommandSink: (() => void) | null = null;
  private nextSummaryAtMs = 0;

  constructor() {
    super('BattleScene');
  }

  create(): void {
    this.bridge = this.registry.get(GAME_BRIDGE_KEY) as GameBridge;
    this.startBattle();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
  }

  update(time: number, delta: number): void {
    if (!this.world || !this.runner || !this.presenter || !this.bridge) return;
    this.runner.update(delta);
    const events = this.world.drainEvents();
    this.presenter.consumeEvents(events);
    if (events.some((event) => event.type === 'restartRequested')) {
      this.startBattle();
      return;
    }
    if (time >= this.nextSummaryAtMs || events.length > 0) {
      this.bridge.publishSummary(this.world.getSummary());
      this.nextSummaryAtMs = time + 100;
    }
  }

  private startBattle(): void {
    this.unbindCommandSink?.();
    this.presenter?.destroy();

    const content = loadEmeraldBastionContent();
    this.world = new BattleWorld({ seed: createRunSeed(), content });
    this.presenter = new BattlePresenter({
      scene: this,
      content,
      onBuildSpotSelected: (spotId) =>
        this.bridge?.send({ type: 'selectBuildSpot', spotId }),
      onTowerSelected: (towerId) =>
        this.bridge?.send({ type: 'selectTower', towerId }),
      onSelectionDismissed: () =>
        this.bridge?.send({ type: 'dismissSelection' }),
      onBattleSpeedChange: (speed) =>
        this.bridge?.send({ type: 'setBattleSpeed', speed }),
      onTowerMove: (towerId, destinationSpotId) =>
        this.bridge?.send({ type: 'moveTower', towerId, destinationSpotId }),
    });
    this.runner = new BattleRunner(this.world, this.presenter);
    this.unbindCommandSink =
      this.bridge?.bindCommandSink((command) =>
        this.world?.enqueueCommand(command),
      ) ?? null;
    this.nextSummaryAtMs = 0;
    this.bridge?.publishSummary(this.world.getSummary());
  }

  private shutdown(): void {
    this.unbindCommandSink?.();
    this.unbindCommandSink = null;
    this.presenter?.destroy();
    this.presenter = null;
    this.runner = null;
    this.world = null;
  }
}

function createRunSeed(): number {
  const values = new Uint32Array(1);
  globalThis.crypto.getRandomValues(values);
  return values[0] ?? 0;
}
