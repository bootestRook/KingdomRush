import { describe, expect, it } from 'vitest';

import { BuffDefinitionSchema } from '../../src/content/schemas/buffSchema';
import { EnemyDefinitionSchema } from '../../src/content/schemas/enemySchema';
import {
  applyBuffToEnemyRecipient,
  BuffSystem,
  getBuffAttributeMultiplier,
} from '../../src/game/simulation/systems/BuffSystem';
import type { SystemContext } from '../../src/game/simulation/systems/SystemContext';
import type {
  EnemyEntityId,
  EnemyState,
  MutableBattleState,
} from '../../src/game/simulation/state/BattleState';

function createEnemy(serial: number, buffIds: string[] = []): EnemyState {
  const definition = EnemyDefinitionSchema.parse({
    id: `enemy.test.${serial}`,
    moveSpeed: 25,
    radius: 20,
    color: '#ffffff',
    buffIds,
    tags: [],
  });
  return {
    id: `entity.enemy.${serial}` as EnemyEntityId,
    definition,
    pathId: 'route.test',
    routeDistance: 0,
    laneOffset: 0,
    position: { x: 0, y: 0 },
    hp: 2200,
    maxHp: 2200,
    speedMultiplier: 1,
    attackMultiplier: 1,
    slowFactor: 1,
    slowUntilMs: 0,
    lastWallAttackMs: Number.NEGATIVE_INFINITY,
    reachedGoal: false,
    waveIndex: null,
    activeBuffs: new Map(),
    triggeredBuffIds: new Set(),
  };
}

function createContext(
  enemies: EnemyState[],
  buffs: readonly ReturnType<typeof BuffDefinitionSchema.parse>[],
): SystemContext {
  const state = {
    timeMs: 0,
    enemies: new Map(enemies.map((enemy) => [enemy.id, enemy])),
  } as MutableBattleState;
  return {
    state,
    campaignContent: {
      buffById: new Map(buffs.map((buff) => [buff.id, buff])),
    },
    emit: () => undefined,
  } as unknown as SystemContext;
}

describe('BuffSystem', () => {
  it('在血量低于阈值时一次性给施法者施加属性 Buff', () => {
    const buff = BuffDefinitionSchema.parse({
      id: 'buff.test.self-haste',
      name: '半血疾行',
      trigger: {
        type: 'self-hp-ratio-at-or-below',
        threshold: 0.5,
        once: true,
      },
      target: 'caster',
      durationSec: 0,
      stackPolicy: 'refresh',
      maxStacks: 1,
      modifiers: [
        {
          attribute: 'moveSpeedMultiplier',
          operator: 'multiply',
          value: 1.5,
        },
      ],
    });
    const caster = createEnemy(1, [buff.id]);
    const context = createContext([caster], [buff]);
    const system = new BuffSystem();

    system.update(context);
    expect(caster.activeBuffs).toHaveLength(0);

    caster.hp = 1100;
    system.update(context);
    expect(getBuffAttributeMultiplier(caster, 'moveSpeedMultiplier')).toBe(1.5);

    system.update(context);
    expect(caster.activeBuffs.get(buff.id)?.stacks).toBe(1);
  });

  it('可将 Buff 施加到接受者，并在到期后移除', () => {
    const buff = BuffDefinitionSchema.parse({
      id: 'buff.test.recipient-haste',
      name: '目标疾行',
      trigger: {
        type: 'self-hp-ratio-at-or-below',
        threshold: 0.5,
        once: true,
      },
      target: 'recipient',
      durationSec: 1,
      stackPolicy: 'refresh',
      maxStacks: 1,
      modifiers: [
        {
          attribute: 'moveSpeedMultiplier',
          operator: 'add',
          value: 0.5,
        },
      ],
    });
    const caster = createEnemy(1);
    const recipient = createEnemy(2);
    const context = createContext([caster, recipient], [buff]);
    const system = new BuffSystem();

    expect(
      applyBuffToEnemyRecipient(system, context, buff, caster, recipient.id),
    ).toBe(true);
    expect(getBuffAttributeMultiplier(caster, 'moveSpeedMultiplier')).toBe(1);
    expect(getBuffAttributeMultiplier(recipient, 'moveSpeedMultiplier')).toBe(
      1.5,
    );

    context.state.timeMs = 1_000;
    system.update(context);
    expect(getBuffAttributeMultiplier(recipient, 'moveSpeedMultiplier')).toBe(
      1,
    );
  });
});
