import type { BuffDefinition } from '../../../content/schemas/buffSchema';
import type {
  ActiveBuffState,
  EnemyEntityId,
  EnemyState,
} from '../state/BattleState';
import type { SystemContext } from './SystemContext';

export type BuffAttribute =
  'moveSpeedMultiplier' | 'attackDamageMultiplier' | 'damageTakenMultiplier';

export class BuffSystem {
  update(context: SystemContext): void {
    for (const enemy of context.state.enemies.values()) {
      this.removeExpiredBuffs(context, enemy);
      this.triggerEnemyBuffs(context, enemy, enemy);
    }
  }

  applyEnemyBuff(
    context: SystemContext,
    buff: Readonly<BuffDefinition>,
    caster: EnemyState,
    recipient: EnemyState,
  ): boolean {
    const target = buff.target === 'caster' ? caster : recipient;
    const existing = target.activeBuffs.get(buff.id);
    const expiresAtMs =
      buff.durationSec > 0
        ? context.state.timeMs + buff.durationSec * 1000
        : null;

    if (existing) {
      if (buff.stackPolicy === 'stack' && existing.stacks < buff.maxStacks) {
        existing.stacks += 1;
      }
      existing.expiresAtMs = expiresAtMs;
      return false;
    }

    const activeBuff: ActiveBuffState = {
      id: buff.id,
      casterId: caster.id,
      stacks: 1,
      appliedAtMs: context.state.timeMs,
      expiresAtMs,
      modifiers: buff.modifiers,
    };
    target.activeBuffs.set(buff.id, activeBuff);
    context.emit({
      type: 'buffApplied',
      buffId: buff.id,
      casterId: caster.id,
      targetId: target.id,
      stacks: activeBuff.stacks,
    });
    return true;
  }

  private triggerEnemyBuffs(
    context: SystemContext,
    caster: EnemyState,
    recipient: EnemyState,
  ): void {
    for (const buffId of caster.definition.buffIds) {
      const buff = context.campaignContent?.buffById.get(buffId);
      if (!buff) continue;
      if (buff.trigger.once && caster.triggeredBuffIds.has(buff.id)) continue;
      if (!this.isTriggered(buff, caster)) continue;

      if (this.applyEnemyBuff(context, buff, caster, recipient)) {
        caster.triggeredBuffIds.add(buff.id);
      }
    }
  }

  private isTriggered(
    buff: Readonly<BuffDefinition>,
    caster: Readonly<EnemyState>,
  ): boolean {
    if (buff.trigger.type !== 'self-hp-ratio-at-or-below') return false;
    return caster.hp / caster.maxHp <= buff.trigger.threshold;
  }

  private removeExpiredBuffs(context: SystemContext, enemy: EnemyState): void {
    for (const [buffId, activeBuff] of enemy.activeBuffs) {
      if (
        activeBuff.expiresAtMs === null ||
        activeBuff.expiresAtMs > context.state.timeMs
      ) {
        continue;
      }
      enemy.activeBuffs.delete(buffId);
      context.emit({ type: 'buffExpired', buffId, targetId: enemy.id });
    }
  }
}

export function getBuffAttributeMultiplier(
  enemy: Readonly<EnemyState>,
  attribute: BuffAttribute,
): number {
  let multiplier = 1;
  for (const buff of enemy.activeBuffs.values()) {
    for (const modifier of buff.modifiers) {
      if (modifier.attribute !== attribute) continue;
      if (modifier.operator === 'add') {
        multiplier += modifier.value * buff.stacks;
      } else {
        multiplier *= modifier.value ** buff.stacks;
      }
    }
  }
  return multiplier;
}

export function applyBuffToEnemyRecipient(
  system: BuffSystem,
  context: SystemContext,
  buff: Readonly<BuffDefinition>,
  caster: EnemyState,
  recipientId: EnemyEntityId,
): boolean {
  const recipient = context.state.enemies.get(recipientId);
  return recipient
    ? system.applyEnemyBuff(context, buff, caster, recipient)
    : false;
}
