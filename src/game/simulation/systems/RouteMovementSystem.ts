import type { SystemContext } from './SystemContext';
import { getBuffAttributeMultiplier } from './BuffSystem';

export class RouteMovementSystem {
  update(context: SystemContext, deltaMs: number): void {
    for (const enemy of context.state.enemies.values()) {
      const route = context.routes.get(enemy.pathId);
      if (!route) {
        throw new Error(`实体 ${enemy.id} 引用了未知路径 ${enemy.pathId}`);
      }

      const disabled =
        enemy.statusTags?.has('status.freeze') ||
        enemy.statusTags?.has('status.paralysis');
      if (!enemy.reachedGoal && !enemy.controlState && !disabled) {
        const slowFactor =
          enemy.slowUntilMs > context.state.timeMs ? enemy.slowFactor : 1;
        enemy.routeDistance +=
          enemy.definition.moveSpeed *
          enemy.speedMultiplier *
          getBuffAttributeMultiplier(enemy, 'moveSpeedMultiplier') *
          slowFactor *
          (deltaMs / 1000);
        enemy.position = route.sample(enemy.routeDistance, enemy.laneOffset);

        if (enemy.routeDistance >= route.totalLength) {
          enemy.routeDistance = route.totalLength;
          enemy.position = route.sample(route.totalLength, enemy.laneOffset);
          enemy.reachedGoal = true;
          context.emit({
            type: 'enemyReachedGoal',
            entityId: enemy.id,
            pathId: enemy.pathId,
          });

          if (!context.state.campaign) {
            context.state.pendingRemoval.add(enemy.id);
          }
        }
      }

      const campaign = context.state.campaign;
      if (
        campaign &&
        enemy.reachedGoal &&
        !disabled &&
        context.state.timeMs - enemy.lastWallAttackMs >=
          enemy.definition.attack.intervalSec * 1000
      ) {
        enemy.lastWallAttackMs = context.state.timeMs;
        const amount =
          enemy.definition.attack.damage *
          enemy.definition.attack.coefficient *
          enemy.attackMultiplier *
          getBuffAttributeMultiplier(enemy, 'attackDamageMultiplier');
        campaign.wallHp = Math.max(0, campaign.wallHp - amount);
        context.emit({ type: 'wallDamaged', amount, wallHp: campaign.wallHp });

        if (campaign.wallHp === 0) {
          context.state.phase = 'defeat';
          context.state.speed = 0;
          context.emit({ type: 'battlePhaseChanged', phase: 'defeat' });
          context.emit({ type: 'battleSpeedChanged', speed: 0 });
          return;
        }
      }
    }
  }
}
