import type { BattleWorld } from './BattleWorld';
import type { BattleSnapshot } from './state/BattleState';

export const FIXED_DELTA_MS = 1000 / 30;
const MAX_FRAME_DELTA_MS = 250;
const MAX_CATCH_UP_STEPS = 8;

export interface SnapshotPresenter {
  render(snapshot: Readonly<BattleSnapshot>, alpha: number): void;
}

export class BattleRunner {
  private accumulatorMs = 0;

  constructor(
    private readonly world: BattleWorld,
    private readonly presenter: SnapshotPresenter,
  ) {}

  update(realDeltaMs: number): void {
    this.accumulatorMs += Math.min(realDeltaMs, MAX_FRAME_DELTA_MS);

    let steps = 0;
    let advanced = false;
    while (this.accumulatorMs >= FIXED_DELTA_MS && steps < MAX_CATCH_UP_STEPS) {
      this.world.advanceFixedFrame(FIXED_DELTA_MS);
      this.accumulatorMs -= FIXED_DELTA_MS;
      steps += 1;
      advanced = true;
    }

    if (advanced) {
      this.presenter.render(
        this.world.getSnapshot(),
        this.accumulatorMs / FIXED_DELTA_MS,
      );
    }
  }
}
