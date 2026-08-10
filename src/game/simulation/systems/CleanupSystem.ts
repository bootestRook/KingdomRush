import type { SystemContext } from './SystemContext';

export class CleanupSystem {
  update(context: SystemContext): void {
    for (const entityId of context.state.pendingRemoval) {
      context.state.enemies.delete(entityId);
    }
    context.state.pendingRemoval.clear();
  }
}
