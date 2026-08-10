export type TowerLabTowerId =
  | 'tower.gatling'
  | 'tower.fuel'
  | 'tower.ice'
  | 'tower.lightning'
  | 'tower.quantum';

export type TowerLabAction = 'idle' | 'attack';
export type TowerLabEffect = 'none' | 'full' | 'projectile' | 'area';

export type TowerLabCommand =
  | { type: 'selectTower'; towerId: TowerLabTowerId }
  | { type: 'setAngle'; angleDeg: number }
  | { type: 'setFrame'; frame: number }
  | { type: 'setAction'; action: TowerLabAction }
  | { type: 'setLoop'; loop: boolean }
  | { type: 'setPlayback'; playback: number }
  | { type: 'setEffect'; effect: TowerLabEffect }
  | { type: 'triggerEffect'; effect: TowerLabEffect }
  | { type: 'setTrackTarget'; track: boolean }
  | { type: 'reset' };

export interface TowerLabSnapshot {
  selectedTowerId: TowerLabTowerId;
  towerName: string;
  angleDeg: number;
  targetAngleDeg: number;
  trackTarget: boolean;
  frame: number;
  frameCount: number;
  action: TowerLabAction;
  loop: boolean;
  playback: number;
  effect: TowerLabEffect;
  effectCount: number;
  assetNote: string;
  lastEvent: string;
}

type CommandSink = (command: TowerLabCommand) => void;
type SnapshotListener = (snapshot: Readonly<TowerLabSnapshot>) => void;

export class TowerLabBridge {
  private commandSink: CommandSink | null = null;
  private readonly snapshotListeners = new Set<SnapshotListener>();
  private latestSnapshot: Readonly<TowerLabSnapshot> | null = null;

  send(command: TowerLabCommand): void {
    this.commandSink?.(command);
  }

  bindCommandSink(sink: CommandSink): () => void {
    this.commandSink = sink;
    return () => {
      if (this.commandSink === sink) this.commandSink = null;
    };
  }

  publishSnapshot(snapshot: Readonly<TowerLabSnapshot>): void {
    this.latestSnapshot = snapshot;
    for (const listener of this.snapshotListeners) listener(snapshot);
  }

  subscribeSnapshot(listener: SnapshotListener): () => void {
    this.snapshotListeners.add(listener);
    if (this.latestSnapshot) listener(this.latestSnapshot);
    return () => this.snapshotListeners.delete(listener);
  }
}
