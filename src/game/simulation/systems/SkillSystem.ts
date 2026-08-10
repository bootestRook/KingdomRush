import type {
  AreaSpec,
  DamageEffect,
  SkillDefinition,
  SkillEffect,
} from '../../../content/schemas/combatSchema';
import type { Point } from '../../../content/schemas/mapSchema';
import type {
  AreaState,
  EnemyEntityId,
  EnemyState,
  PendingHitState,
  SkillCastState,
  SkillOwnerId,
  SkillRuntimeState,
  TowerEntityId,
} from '../state/BattleState';
import type { SystemContext } from './SystemContext';
import { getBuffAttributeMultiplier } from './BuffSystem';
import {
  buildSkillRuntimeProfile,
  cooldownMultiplier,
  damageMultiplier,
  type SkillRuntimeProfile,
} from './SkillRuntimeProfile';

const MS_PER_SECOND = 1000;

export class SkillSystem {
  private readonly activeAuraTargets = new Map<TowerEntityId, TowerEntityId>();

  update(context: SystemContext, deltaMs = 0): void {
    if (context.state.phase !== 'active') return;
    this.advanceCooldownAuras(context, deltaMs);
    this.advanceControlTransitions(context);
    this.resolveControlPeriodicDamage(context);
    this.resolveControlEnds(context);
    this.resolveStatuses(context);
    this.resolvePendingHits(context);
    this.resolveAreas(context);
    this.updateWeapon(context);
    this.updateTowers(context);
    this.resolveDamage(context);
  }

  private resolveControlPeriodicDamage(context: SystemContext): void {
    for (const enemy of context.state.enemies.values()) {
      const control = enemy.controlState;
      const periodic = control?.profile.controlPeriodicDamage;
      if (!control || !periodic) continue;
      let guard = 0;
      while (
        context.state.timeMs >= control.nextPeriodicDamageAtMs &&
        control.nextPeriodicDamageAtMs <= control.endsAtMs &&
        guard < 16
      ) {
        guard += 1;
        context.state.damageQueue.push({
          source: control.casterId,
          damageCategory: this.getTowerCategory(context, control.casterId),
          skillId: control.skillId,
          targetId: enemy.id,
          amount: control.ownerAttackPower * periodic.damageCoefficient,
          slowFactor: 1,
          slowDurationSec: 0,
          profile: control.profile,
          damageRole: 'periodic',
          ownerAttackPower: control.ownerAttackPower,
        });
        control.nextPeriodicDamageAtMs += periodic.tickMs;
      }
    }
  }

  private advanceControlTransitions(context: SystemContext): void {
    for (const enemy of context.state.enemies.values()) {
      const control = enemy.controlState;
      if (!control || control.transitioned) continue;

      if (
        context.state.timeMs < control.transitionEndsAtMs &&
        context.state.timeMs < control.endsAtMs
      ) {
        const progress = Math.max(
          0,
          Math.min(
            1,
            (context.state.timeMs - control.startedAtMs) /
              Math.max(1, control.transitionMs),
          ),
        );
        enemy.position = {
          x:
            control.savedPosition.x +
            (control.anchorPosition.x - control.savedPosition.x) * progress,
          y:
            control.savedPosition.y +
            (control.anchorPosition.y - control.savedPosition.y) * progress,
        };
        continue;
      }

      enemy.position = { ...control.anchorPosition };
      control.transitioned = true;
      context.emit({
        type: 'controlTransitioned',
        source: control.casterId,
        skillId: control.skillId,
        targetId: enemy.id,
        x: control.anchorPosition.x,
        y: control.anchorPosition.y,
        hidden: true,
      });
    }
  }

  private resolveStatuses(context: SystemContext): void {
    const content = context.campaignContent;
    if (!content) return;
    for (const enemy of context.state.enemies.values()) {
      for (const [statusId, status] of enemy.activeStatuses ?? []) {
        const definition = content.statusById.get(statusId);
        const dot = definition?.effects.find(
          (effect) => effect.kind === 'damage-over-time',
        );
        if (dot && dot.tickMs && dot.damageCoefficient !== undefined) {
          let guard = 0;
          while (
            context.state.timeMs >= status.nextTickAtMs &&
            status.nextTickAtMs <= status.expiresAtMs &&
            guard < 16
          ) {
            guard += 1;
            const amount = status.ownerAttackPower * dot.damageCoefficient;
            context.state.damageQueue.push({
              source: status.source,
              damageCategory:
                status.source === 'weapon'
                  ? 'weapon'
                  : this.getTowerCategory(context, status.source),
              skillId: status.skillId,
              targetId: enemy.id,
              amount,
              slowFactor: 1,
              slowDurationSec: 0,
              profile: status.profile,
              damageRole: 'periodic',
              ownerAttackPower: status.ownerAttackPower,
            });
            context.emit({
              type: 'statusTicked',
              source: status.source,
              skillId: status.skillId,
              targetId: enemy.id,
              statusId,
              amount,
            });
            status.nextTickAtMs += dot.tickMs;
          }
        }
        if (context.state.timeMs >= status.expiresAtMs) {
          enemy.activeStatuses?.delete(statusId);
          enemy.statusTags?.delete(statusId);
          context.emit({ type: 'statusExpired', targetId: enemy.id, statusId });
        }
      }
    }
  }

  private updateWeapon(context: SystemContext): void {
    const weapon = context.state.weapon;
    if (!weapon) return;
    if (weapon.reloadUntilMs > 0) {
      if (context.state.timeMs < weapon.reloadUntilMs) return;
      weapon.ammo = weapon.stats.magazine;
      weapon.reloadUntilMs = 0;
    }
    for (const runtime of weapon.skillStates.values()) {
      this.updateSkill(context, 'weapon', runtime, weapon.stats.attackPower);
    }
  }

  private updateTowers(context: SystemContext): void {
    for (const tower of context.state.towers.values()) {
      const stats = context.state.towerStatsById.get(tower.definition.id);
      if (!stats || tower.moveReadyAtMs > context.state.timeMs) continue;
      for (const runtime of tower.skillStates.values()) {
        this.updateSkill(context, tower.id, runtime, stats.attackPower);
      }
    }
  }

  private updateSkill(
    context: SystemContext,
    ownerId: SkillOwnerId,
    runtime: SkillRuntimeState,
    ownerAttackPower: number,
  ): void {
    const castId = runtime.activeCastId;
    if (castId !== null) {
      const cast = context.state.skillCasts.get(castId);
      if (cast) this.advanceCast(context, runtime, cast);
      return;
    }
    const profile = buildSkillRuntimeProfile(
      context,
      runtime.definition.id,
      ownerId,
    );
    if (context.state.timeMs < runtime.nextReadyAtMs) return;
    if (ownerId === 'weapon' && this.weaponOutOfAmmo(context)) return;

    const origin = this.getOwnerPosition(context, ownerId, runtime.definition);
    if (!origin) return;
    const targetIds = this.selectTargets(
      context,
      origin,
      runtime.definition,
      profile,
    );
    if (
      runtime.definition.activation.requiresTarget &&
      targetIds.length === 0
    ) {
      return;
    }
    const primary = targetIds[0]
      ? context.state.enemies.get(targetIds[0])
      : null;
    const lockedPosition =
      runtime.definition.targeting.lockMode === 'position' && primary
        ? { ...primary.position }
        : null;
    const sequence = runtime.definition.sequence;
    const endsAtMs =
      sequence.mode === 'duration'
        ? context.state.timeMs +
          sequence.durationMs * Math.max(0.05, 1 + profile.durationRate)
        : context.state.timeMs +
          Math.max(0, sequence.shotCount + profile.shotCount - 1) *
            sequence.shotIntervalMs;
    const cast: SkillCastState = {
      id: context.state.nextCastSerial,
      ownerId,
      skill: runtime.definition,
      ownerAttackPower,
      origin,
      targetIds,
      lockedPosition,
      nextShotAtMs:
        sequence.mode === 'duration' && !sequence.fireAtStart
          ? context.state.timeMs + sequence.shotIntervalMs
          : context.state.timeMs,
      shotIndex: 0,
      endsAtMs,
      profile,
      projectileRole: 'primary',
    };
    context.state.nextCastSerial += 1;
    context.state.skillCasts.set(cast.id, cast);
    runtime.activeCastId = cast.id;
    if (runtime.definition.activation.cooldownStartsAt === 'activation') {
      runtime.nextReadyAtMs =
        context.state.timeMs +
        this.cooldownMs(runtime.definition, profile, context, ownerId);
    } else if (
      runtime.definition.activation.cooldownStartsAt === 'impact' ||
      runtime.definition.activation.cooldownStartsAt === 'effect-end'
    ) {
      runtime.nextReadyAtMs = Number.POSITIVE_INFINITY;
    }
    context.emit({
      type: 'skillActivated',
      source: ownerId,
      skillId: runtime.definition.id,
      castId: cast.id,
      targetId: targetIds[0] ?? null,
      presentationKey: runtime.definition.presentation.effectKey,
      durationMs: Math.max(0, cast.endsAtMs - context.state.timeMs),
    });
    this.resolveActivatedProjectiles(context, cast);
    this.advanceCast(context, runtime, cast);
  }

  private advanceCast(
    context: SystemContext,
    runtime: SkillRuntimeState,
    cast: SkillCastState,
  ): void {
    const sequence = cast.skill.sequence;
    const shotCount =
      sequence.mode === 'single'
        ? Math.max(1, sequence.shotCount + cast.profile.shotCount)
        : null;
    let guard = 0;
    while (context.state.timeMs >= cast.nextShotAtMs && guard < 64) {
      guard += 1;
      if (sequence.mode === 'duration' && cast.nextShotAtMs >= cast.endsAtMs) {
        this.finishCast(context, runtime, cast);
        return;
      }
      if (sequence.mode === 'single' && shotCount !== null && cast.shotIndex >= shotCount) {
        this.finishCast(context, runtime, cast);
        return;
      }
      this.fireShot(context, cast);
      cast.shotIndex += 1;
      cast.nextShotAtMs += sequence.shotIntervalMs;
      if (sequence.mode === 'single' && sequence.shotIntervalMs === 0) {
        this.finishCast(context, runtime, cast);
        return;
      }
    }
    if (
      (sequence.mode === 'duration' && context.state.timeMs >= cast.endsAtMs) ||
      (sequence.mode === 'single' && shotCount !== null && cast.shotIndex >= shotCount)
    ) {
      this.finishCast(context, runtime, cast);
    }
  }

  private finishCast(
    context: SystemContext,
    runtime: SkillRuntimeState,
    cast: SkillCastState,
  ): void {
    context.state.skillCasts.delete(cast.id);
    runtime.activeCastId = null;
    if (runtime.definition.activation.cooldownStartsAt === 'sequence-end') {
      runtime.nextReadyAtMs =
        context.state.timeMs +
        this.cooldownMs(
          runtime.definition,
          cast.profile,
          context,
          cast.ownerId,
        );
    }
  }

  private fireShot(context: SystemContext, cast: SkillCastState): void {
    const sequence = cast.skill.sequence;
    const targets = sequence.refreshTargetPerShot
      ? this.selectTargets(context, cast.origin, cast.skill, cast.profile)
      : [...cast.targetIds];
    if (cast.skill.activation.requiresTarget && targets.length === 0) return;

    const origin = this.getShotOrigin(
      context,
      cast.origin,
      sequence.originOffset,
      cast.shotIndex,
    );
    const targetIds = targets.length > 0 ? targets : [null];
    const projectileCount = Math.max(
      1,
      sequence.projectilesPerShot + cast.profile.projectilesPerShot,
    );
    if (cast.ownerId === 'weapon')
      this.consumeWeaponAmmo(context, projectileCount);
    const deliveries = Math.max(1, 1 + cast.profile.additionalCasts);
    const selectedTargetIds: EnemyEntityId[] = targetIds
      .slice(0, cast.skill.targeting.maxTargets)
      .filter((targetId): targetId is EnemyEntityId => targetId !== null);
    for (const targetId of targetIds.slice(
      0,
      cast.skill.targeting.maxTargets,
    )) {
      for (
        let projectileIndex = 0;
        projectileIndex < projectileCount;
        projectileIndex += 1
      ) {
        this.createDelivery(
          context,
          cast,
          origin,
          targetId,
          projectileIndex,
          projectileCount,
        );
      }
    }
    for (
      let deliveryIndex = 1;
      deliveryIndex < deliveries;
      deliveryIndex += 1
    ) {
      const targetId = this.selectDeliveryTarget(
        context,
        cast,
        targetIds,
        selectedTargetIds,
      );
      if (targetId) selectedTargetIds.push(targetId);
      for (
        let projectileIndex = 0;
        projectileIndex < projectileCount;
        projectileIndex += 1
      ) {
        this.createDelivery(
          context,
          cast,
          origin,
          targetId,
          projectileIndex,
          projectileCount,
        );
      }
    }
  }

  private selectDeliveryTarget(
    context: SystemContext,
    cast: SkillCastState,
    targets: readonly (EnemyEntityId | null)[],
    selectedTargetIds: readonly EnemyEntityId[],
  ): EnemyEntityId | null {
    if (
      cast.profile.targetPolicy !== 'different-first' ||
      selectedTargetIds.length === 0
    ) {
      return targets[0] ?? null;
    }
    const alternatives = this.selectTargets(
      context,
      cast.origin,
      cast.skill,
      cast.profile,
      Number.MAX_SAFE_INTEGER,
    ).filter((targetId) => !selectedTargetIds.includes(targetId));
    return alternatives[0] ?? targets[0] ?? null;
  }

  private createDelivery(
    context: SystemContext,
    cast: SkillCastState,
    origin: Point,
    targetId: EnemyEntityId | null,
    projectileIndex: number,
    projectileCount: number,
  ): void {
    const delivery = cast.skill.delivery;
    const target = targetId ? context.state.enemies.get(targetId) : null;
    const targetPosition = target ? target.position : cast.lockedPosition;
    if (delivery.kind === 'instant') {
      const impactPosition = targetPosition ?? origin;
      if (cast.skill.area) {
        const areaCenter = this.resolveAreaCenter(
          cast.skill.area,
          cast,
          targetId,
          impactPosition,
          origin,
        );
        context.emit({
          type: 'instantAreaImpacted',
          source: cast.ownerId,
          skillId: cast.skill.id,
          x: areaCenter.x,
          y: areaCenter.y,
          radius: this.scaleArea(cast.skill.area, cast.profile).radius,
          presentationKey: cast.skill.presentation.effectKey,
        });
      }
      this.resolveImpact(
        context,
        cast,
        targetId,
        origin,
        impactPosition,
      );
      return;
    }
    if (!targetPosition) return;
    const distance = this.distance(origin, targetPosition);
    const travelMs =
      delivery.kind === 'delayed-position'
        ? delivery.delayMs
        : delivery.speed > 0
          ? (distance / delivery.speed) * MS_PER_SECOND
          : 0;
    const hit: PendingHitState = {
      id: context.state.nextHitSerial,
      source: cast.ownerId,
      damageCategory:
        cast.ownerId === 'weapon'
          ? 'weapon'
          : this.getTowerCategory(context, cast.ownerId),
      skill: cast.skill,
      ownerAttackPower: cast.ownerAttackPower,
      targetId,
      impactAtMs: context.state.timeMs + travelMs,
      origin: { ...origin },
      lockedPosition:
        delivery.kind === 'delayed-position' ? { ...targetPosition } : null,
      presentationKey: cast.skill.presentation.effectKey,
      projectileKey: cast.skill.presentation.projectileKey ?? null,
      profile: cast.profile,
      projectileRole: 'primary',
      penetrationRemaining: this.getPenetration(cast),
      hitEnemyIds: targetId ? [targetId] : [],
      penetrationDirection: targetPosition
        ? this.getDirection(origin, targetPosition)
        : null,
    };
    context.state.nextHitSerial += 1;
    context.state.pendingHits.push(hit);
    if (delivery.kind === 'projectile') {
      context.emit({
        type: 'projectileLaunched',
        source: cast.ownerId,
        skillId: cast.skill.id,
        targetId,
        origin: { ...origin },
        travelMs,
        trajectory: delivery.trajectory,
        color: this.getProjectileColor(context, cast.ownerId),
        presentationKey: cast.skill.presentation.effectKey,
        projectileKey: cast.skill.presentation.projectileKey ?? null,
        castId: cast.id,
        projectileId: hit.id,
        projectileRole: hit.projectileRole,
        projectileIndex,
        projectileCount,
        spreadDeg: cast.skill.sequence.spreadDeg,
      });
    } else {
      context.emit({
        type: 'delayedPositionLocked',
        source: cast.ownerId,
        skillId: cast.skill.id,
        targetId,
        x: targetPosition.x,
        y: targetPosition.y,
        delayMs: delivery.delayMs,
        presentationKey: cast.skill.presentation.effectKey,
        castId: cast.id,
        projectileId: hit.id,
      });
    }
  }

  private resolvePendingHits(context: SystemContext): void {
    const pending: PendingHitState[] = [];
    for (const hit of context.state.pendingHits) {
      if (hit.impactAtMs > context.state.timeMs) {
        pending.push(hit);
        continue;
      }
      if (
        hit.skill.delivery.kind === 'delayed-position' &&
        hit.lockedPosition &&
        typeof hit.skill.targeting.range === 'number'
      ) {
        const liveProfile = buildSkillRuntimeProfile(
          context,
          hit.skill.id,
          hit.source,
        );
        const liveRange =
          hit.skill.targeting.range *
          Math.max(0.05, 1 + liveProfile.rangeRate);
        if (this.distance(hit.origin, hit.lockedPosition) > liveRange) {
          this.setNextReady(
            context,
            hit.source,
            hit.skill.id,
            context.state.timeMs +
              this.cooldownMs(hit.skill, liveProfile, context, hit.source),
          );
          continue;
        }
      }
      const target = hit.targetId
        ? context.state.enemies.get(hit.targetId)
        : null;
      if (
        hit.skill.delivery.kind === 'projectile' &&
        (!target || context.state.pendingRemoval.has(target.id))
      ) {
        continue;
      }
      const impactPosition =
        hit.lockedPosition ?? target?.position ?? hit.origin;
      context.emit({
        type: 'projectileImpact',
        source: hit.source,
        skillId: hit.skill.id,
        targetId: hit.targetId,
        x: impactPosition.x,
        y: impactPosition.y,
        color: this.getProjectileColor(context, hit.source),
        presentationKey: hit.presentationKey,
        castId: hit.id,
        projectileId: hit.id,
        projectileRole: hit.projectileRole,
      });
      const cast = this.createImpactCast(hit, impactPosition);
      if (hit.projectileRole === 'activated' && hit.targetId) {
        const activated = hit.profile.activatedProjectiles[0];
        if (activated) {
          this.queueProfileDamage(
            context,
            cast,
            hit.targetId,
            activated.damageCoefficient,
            'activated',
          );
        }
      } else {
        this.resolveImpact(
          context,
          cast,
          hit.targetId,
          hit.origin,
          impactPosition,
        );
      }
      this.queuePenetration(context, hit, impactPosition);
      if (hit.skill.activation.cooldownStartsAt === 'impact') {
        this.setNextReady(
          context,
          hit.source,
          hit.skill.id,
          context.state.timeMs +
            this.cooldownMs(hit.skill, hit.profile, context, hit.source),
        );
      }
    }
    context.state.pendingHits = pending;
  }

  private createImpactCast(
    hit: PendingHitState,
    position: Point,
  ): SkillCastState {
    return {
      id: hit.id,
      ownerId: hit.source,
      skill: hit.skill,
      ownerAttackPower: hit.ownerAttackPower,
      origin: hit.origin,
      targetIds: hit.targetId ? [hit.targetId] : [],
      lockedPosition: position,
      nextShotAtMs: 0,
      shotIndex: 0,
      endsAtMs: 0,
      profile: hit.profile,
      projectileRole: hit.projectileRole,
    };
  }

  private resolveImpact(
    context: SystemContext,
    cast: SkillCastState,
    primaryTargetId: EnemyEntityId | null,
    origin: Point,
    impactPosition: Point,
  ): void {
    const skill = cast.skill;
    const areaCenter = this.resolveAreaCenter(
      skill.area,
      cast,
      primaryTargetId,
      impactPosition,
      origin,
    );
    const areaTargets = skill.area
      ? this.targetsInArea(
          context,
          areaCenter,
          this.scaleArea(skill.area, cast.profile),
          primaryTargetId,
        )
      : primaryTargetId
        ? [primaryTargetId]
        : [];
    for (const effect of skill.effects) {
      if (effect.kind === 'damage') {
        const targetIds =
          effect.applyTo === 'area'
            ? areaTargets
            : primaryTargetId
              ? [primaryTargetId]
              : [];
        for (const targetId of targetIds)
          this.queueDamage(context, cast, effect, targetId);
      } else if (effect.kind === 'slow') {
        const targetIds =
          effect.applyTo === 'area'
            ? areaTargets
            : primaryTargetId
              ? [primaryTargetId]
              : [];
        for (const targetId of targetIds)
          this.queueSlow(context, cast, effect, targetId);
      } else if (effect.kind === 'periodic-area') {
        const areaId = context.state.nextAreaSerial;
        context.state.nextAreaSerial += 1;
        context.state.areas.set(areaId, {
          id: areaId,
          source: cast.ownerId,
          damageCategory:
            cast.ownerId === 'weapon'
              ? 'weapon'
              : this.getTowerCategory(context, cast.ownerId),
          skill,
          ownerAttackPower: cast.ownerAttackPower,
          center: areaCenter,
          endAtMs: context.state.timeMs + effect.durationMs,
          nextTickAtMs:
            context.state.timeMs +
            (effect.tickAtStart ? 0 : effect.tickIntervalMs),
          primaryTargetId,
          profile: cast.profile,
        });
        context.emit({
          type: 'areaCreated',
          source: cast.ownerId,
          skillId: skill.id,
          areaId,
          x: areaCenter.x,
          y: areaCenter.y,
          radius: this.scaleArea(effect.area, cast.profile).radius,
          presentationKey: skill.presentation.effectKey,
        });
      } else if (effect.kind === 'capture-control') {
        const targetIds = primaryTargetId ? [primaryTargetId] : cast.targetIds;
        for (const targetId of targetIds) {
          this.applyControl(context, cast, effect, targetId);
        }
      }
    }
    this.resolveProjectileAugments(
      context,
      cast,
      primaryTargetId,
      impactPosition,
    );
  }

  private resolveProjectileAugments(
    context: SystemContext,
    cast: SkillCastState,
    primaryTargetId: EnemyEntityId | null,
    impactPosition: Point,
  ): void {
    if (cast.projectileRole === 'primary') {
      const explosion = cast.profile.impactArea;
      if (explosion) {
        const radius =
          explosion.radius * Math.max(0.05, 1 + cast.profile.areaRadiusRate);
        context.emit({
          type: 'instantAreaImpacted',
          source: cast.ownerId,
          skillId: cast.skill.id,
          x: impactPosition.x,
          y: impactPosition.y,
          radius,
          presentationKey: cast.skill.presentation.effectKey,
        });
        for (const enemy of context.state.enemies.values()) {
          if (context.state.pendingRemoval.has(enemy.id)) continue;
          if (this.distance(impactPosition, enemy.position) > radius) continue;
          this.queueProfileDamage(
            context,
            cast,
            enemy.id,
            explosion.damageCoefficient,
            'secondary',
          );
        }
      }
      const split = cast.profile.impactSplit;
      if (split && primaryTargetId) {
        const candidates = [...context.state.enemies.values()]
          .filter(
            (enemy) =>
              !context.state.pendingRemoval.has(enemy.id) &&
              enemy.id !== primaryTargetId &&
              this.distance(impactPosition, enemy.position) <= 320,
          )
          .sort(
            (left, right) =>
              this.distance(impactPosition, left.position) -
                this.distance(impactPosition, right.position) ||
              this.entityNumber(left.id) - this.entityNumber(right.id),
          );
        for (const enemy of candidates.slice(0, split.count)) {
          const delivery = cast.skill.delivery;
          const speed = delivery.kind === 'projectile' ? delivery.speed : 0;
          const travelMs =
            speed > 0
              ? (this.distance(impactPosition, enemy.position) / speed) *
                MS_PER_SECOND
              : 0;
          context.state.pendingHits.push({
            id: context.state.nextHitSerial,
            source: cast.ownerId,
            damageCategory:
              cast.ownerId === 'weapon'
                ? 'weapon'
                : this.getTowerCategory(context, cast.ownerId),
            skill: cast.skill,
            ownerAttackPower: cast.ownerAttackPower,
            targetId: enemy.id,
            impactAtMs: context.state.timeMs + travelMs,
            origin: { ...impactPosition },
            lockedPosition: null,
            presentationKey: cast.skill.presentation.effectKey,
            projectileKey: cast.skill.presentation.projectileKey ?? null,
            profile: cast.profile,
            projectileRole: 'secondary',
            penetrationRemaining: 0,
            hitEnemyIds: [enemy.id],
            penetrationDirection: null,
          });
          context.state.nextHitSerial += 1;
          context.emit({
            type: 'projectileLaunched',
            source: cast.ownerId,
            skillId: cast.skill.id,
            targetId: enemy.id,
            origin: { ...impactPosition },
            travelMs,
            trajectory: this.getProjectileTrajectory(cast.skill),
            color: this.getProjectileColor(context, cast.ownerId),
            presentationKey: cast.skill.presentation.effectKey,
            projectileKey: cast.skill.presentation.projectileKey ?? null,
          });
        }
      }
    }
  }

  private resolveActivatedProjectiles(
    context: SystemContext,
    cast: SkillCastState,
  ): void {
    const activated = cast.profile.activatedProjectiles[0];
    if (!activated) return;
    const targets = this.selectTargetsInRadius(
      context,
      cast.origin,
      cast.skill,
      activated.range,
    );
    if (targets.length === 0) return;
    for (let index = 0; index < activated.count; index += 1) {
      const targetId = targets[index % targets.length]!;
      const target = context.state.enemies.get(targetId);
      const travelMs = target
        ? (this.distance(cast.origin, target.position) / activated.speed) *
          MS_PER_SECOND
        : 0;
      context.state.pendingHits.push({
        id: context.state.nextHitSerial,
        source: cast.ownerId,
        damageCategory:
          cast.ownerId === 'weapon'
            ? 'weapon'
            : this.getTowerCategory(context, cast.ownerId),
        skill: cast.skill,
        ownerAttackPower: cast.ownerAttackPower,
        targetId,
        impactAtMs: context.state.timeMs + travelMs,
        origin: { ...cast.origin },
        lockedPosition: null,
        presentationKey: cast.skill.presentation.effectKey,
        projectileKey: cast.skill.presentation.projectileKey ?? null,
        profile: cast.profile,
        projectileRole: 'activated',
        penetrationRemaining: 0,
        hitEnemyIds: [targetId],
        penetrationDirection: null,
      });
      context.state.nextHitSerial += 1;
      context.emit({
        type: 'projectileLaunched',
        source: cast.ownerId,
        skillId: cast.skill.id,
        targetId,
        origin: { ...cast.origin },
        travelMs,
        trajectory: this.getProjectileTrajectory(cast.skill),
        color: this.getProjectileColor(context, cast.ownerId),
        presentationKey: cast.skill.presentation.effectKey,
        projectileKey: cast.skill.presentation.projectileKey ?? null,
        castId: cast.id,
        projectileId: context.state.nextHitSerial - 1,
        projectileRole: 'activated',
      });
    }
  }

  private selectTargetsInRadius(
    context: SystemContext,
    origin: Point,
    skill: Readonly<SkillDefinition>,
    radius: number,
  ): EnemyEntityId[] {
    return [...context.state.enemies.values()]
      .filter((enemy) => {
        if (
          context.state.pendingRemoval.has(enemy.id) ||
          (enemy.controlState && !enemy.controlState.targetableDuringHold)
        )
          return false;
        if (
          !skill.targeting.allowedLayers.includes(enemy.targetLayer ?? 'ground')
        )
          return false;
        if (
          skill.targeting.excludeStatusTags.some((tag) =>
            enemy.statusTags?.has(tag),
          )
        )
          return false;
        return this.distance(origin, enemy.position) <= radius;
      })
      .sort(
        (left, right) =>
          this.distance(origin, left.position) -
            this.distance(origin, right.position) ||
          this.entityNumber(left.id) - this.entityNumber(right.id),
      )
      .map((enemy) => enemy.id);
  }

  private queuePenetration(
    context: SystemContext,
    hit: PendingHitState,
    impactPosition: Point,
  ): void {
    if (hit.penetrationRemaining <= 0 || !hit.penetrationDirection) return;
    const nextTarget = [...context.state.enemies.values()]
      .map((enemy) => {
        const offset = {
          x: enemy.position.x - impactPosition.x,
          y: enemy.position.y - impactPosition.y,
        };
        return {
          enemy,
          forwardDistance: this.dot(offset, hit.penetrationDirection!),
          lateralDistance: Math.abs(
            this.cross(offset, hit.penetrationDirection!),
          ),
        };
      })
      .filter(({ enemy, forwardDistance, lateralDistance }) => {
        if (
          context.state.pendingRemoval.has(enemy.id) ||
          hit.hitEnemyIds.includes(enemy.id) ||
          forwardDistance <= 0 ||
          lateralDistance > enemy.definition.radius ||
          !hit.skill.targeting.allowedLayers.includes(
            enemy.targetLayer ?? 'ground',
          ) ||
          (enemy.controlState && !enemy.controlState.targetableDuringHold)
        )
          return false;
        return !hit.skill.targeting.excludeStatusTags.some((tag) =>
          enemy.statusTags?.has(tag),
        );
      })
      .sort(
        (left, right) =>
          left.forwardDistance - right.forwardDistance ||
          this.entityNumber(left.enemy.id) - this.entityNumber(right.enemy.id),
      )[0]?.enemy;
    if (!nextTarget) return;
    const delivery = hit.skill.delivery;
    const speed = delivery.kind === 'projectile' ? delivery.speed : 0;
    const travelMs =
      speed > 0
        ? (this.distance(impactPosition, nextTarget.position) / speed) *
          MS_PER_SECOND
        : 0;
    context.state.pendingHits.push({
      ...hit,
      id: context.state.nextHitSerial,
      targetId: nextTarget.id,
      impactAtMs: context.state.timeMs + travelMs,
      origin: { ...impactPosition },
      lockedPosition: null,
      penetrationRemaining: hit.penetrationRemaining - 1,
      hitEnemyIds: [...hit.hitEnemyIds, nextTarget.id],
    });
    context.state.nextHitSerial += 1;
    context.emit({
      type: 'projectileLaunched',
      source: hit.source,
      skillId: hit.skill.id,
      targetId: nextTarget.id,
      origin: { ...impactPosition },
      travelMs,
      trajectory: this.getProjectileTrajectory(hit.skill),
      color: this.getProjectileColor(context, hit.source),
      presentationKey: hit.presentationKey,
      projectileKey: hit.projectileKey,
    });
  }

  private queueProfileDamage(
    context: SystemContext,
    cast: SkillCastState,
    targetId: EnemyEntityId,
    coefficient: number,
    damageRole: 'secondary' | 'activated',
  ): void {
    context.state.damageQueue.push({
      source: cast.ownerId,
      damageCategory:
        cast.ownerId === 'weapon'
          ? 'weapon'
          : this.getTowerCategory(context, cast.ownerId),
      skillId: cast.skill.id,
      targetId,
      amount:
        cast.ownerAttackPower *
        coefficient *
        damageMultiplier(
          damageRole === 'secondary'
            ? cast.profile.secondaryDamageRate
            : cast.profile.damageRate,
        ),
      slowFactor: 1,
      slowDurationSec: 0,
      profile: cast.profile,
      damageRole,
      ownerAttackPower: cast.ownerAttackPower,
      castId: cast.id,
    });
  }

  private resolveAreas(context: SystemContext): void {
    for (const [areaId, area] of context.state.areas) {
      const effect = area.skill.effects.find(
        (
          candidate,
        ): candidate is Extract<SkillEffect, { kind: 'periodic-area' }> =>
          candidate.kind === 'periodic-area',
      );
      if (!effect) {
        context.state.areas.delete(areaId);
        continue;
      }
      if (context.state.timeMs > area.endAtMs) {
        context.state.areas.delete(areaId);
        context.emit({
          type: 'areaExpired',
          source: area.source,
          skillId: area.skill.id,
          areaId,
          x: area.center.x,
          y: area.center.y,
          radius: this.scaleArea(effect.area, area.profile).radius,
          presentationKey: area.skill.presentation.effectKey,
        });
        continue;
      }
      let guard = 0;
      while (
        context.state.timeMs >= area.nextTickAtMs &&
        area.nextTickAtMs <= area.endAtMs &&
        guard < 16
      ) {
        guard += 1;
        const targets = this.targetsInArea(
          context,
          area.center,
          this.scaleArea(effect.area, area.profile),
          area.primaryTargetId,
        );
        const cast = this.createAreaCast(area);
        for (const targetId of targets)
          this.queueDamage(context, cast, effect.damage, targetId, 'periodic');
        context.emit({
          type: 'areaTicked',
          source: area.source,
          skillId: area.skill.id,
          areaId,
          x: area.center.x,
          y: area.center.y,
          radius: this.scaleArea(effect.area, area.profile).radius,
          presentationKey: area.skill.presentation.effectKey,
        });
        area.nextTickAtMs += effect.tickIntervalMs;
      }
    }
  }

  private createAreaCast(area: AreaState): SkillCastState {
    return {
      id: area.id,
      ownerId: area.source,
      skill: area.skill,
      ownerAttackPower: area.ownerAttackPower,
      origin: area.center,
      targetIds: area.primaryTargetId ? [area.primaryTargetId] : [],
      lockedPosition: area.center,
      nextShotAtMs: 0,
      shotIndex: 0,
      endsAtMs: 0,
      profile: area.profile,
      projectileRole: 'primary',
    };
  }

  private applyControl(
    context: SystemContext,
    cast: SkillCastState,
    effect: Extract<SkillEffect, { kind: 'capture-control' }>,
    targetId: EnemyEntityId,
  ): void {
    const enemy = context.state.enemies.get(targetId);
    if (
      !enemy ||
      enemy.controlState ||
      context.state.pendingRemoval.has(targetId)
    )
      return;
    const caster =
      cast.ownerId === 'weapon' ? null : context.state.towers.get(cast.ownerId);
    if (!caster) return;
    const savedPosition = { ...enemy.position };
    const anchorPosition = { ...caster.position };
    const startedAtMs = context.state.timeMs;
    enemy.controlState = {
      skillId: cast.skill.id,
      casterId: caster.id,
      startedAtMs,
      endsAtMs:
        startedAtMs + effect.durationMs + cast.profile.controlDurationMs,
      transitionMs: effect.transitionMs,
      transitionEndsAtMs: startedAtMs + effect.transitionMs,
      transitioned: effect.transitionMs === 0,
      anchorPosition,
      targetableDuringHold: effect.targetableDuringHold,
      savedPathId: enemy.pathId,
      savedRouteDistance: enemy.routeDistance,
      savedLaneOffset: enemy.laneOffset,
      savedPosition,
      releaseDamage: effect.releaseDamage ?? null,
      ownerAttackPower: cast.ownerAttackPower,
      profile: cast.profile,
      nextPeriodicDamageAtMs:
        context.state.timeMs +
        (cast.profile.controlPeriodicDamage?.tickMs ??
          Number.POSITIVE_INFINITY),
    };
    (enemy.statusTags ??= new Set()).add('quantum-captured');
    if (effect.transitionMs === 0) enemy.position = { ...anchorPosition };
    context.emit({
      type: 'controlStarted',
      source: cast.ownerId,
      skillId: cast.skill.id,
      targetId,
      x: anchorPosition.x,
      y: anchorPosition.y,
      durationMs: effect.durationMs + cast.profile.controlDurationMs,
      transitionMs: effect.transitionMs,
      hidden: false,
      from: savedPosition,
      to: anchorPosition,
    });
    if (effect.transitionMs === 0) {
      context.emit({
        type: 'controlTransitioned',
        source: cast.ownerId,
        skillId: cast.skill.id,
        targetId,
        x: anchorPosition.x,
        y: anchorPosition.y,
        hidden: true,
      });
    }
  }

  private resolveControlEnds(context: SystemContext): void {
    for (const enemy of context.state.enemies.values()) {
      const control = enemy.controlState;
      if (!control || context.state.timeMs < control.endsAtMs) continue;
      enemy.controlState = null;
      enemy.statusTags?.delete('quantum-captured');
      if (!context.state.pendingRemoval.has(enemy.id)) {
        enemy.pathId = control.savedPathId;
        enemy.routeDistance = control.savedRouteDistance;
        enemy.laneOffset = control.savedLaneOffset;
        enemy.position = { ...control.savedPosition };
        if (control.releaseDamage) {
          const source = control.casterId;
          const cast: SkillCastState = {
            id: 0,
            ownerId: source,
            skill: this.getSkill(context, source, control.skillId),
            ownerAttackPower: control.ownerAttackPower,
            origin: enemy.position,
            targetIds: [enemy.id],
            lockedPosition: null,
            nextShotAtMs: 0,
            shotIndex: 0,
            endsAtMs: 0,
            profile: control.profile,
            projectileRole: 'primary',
          };
          this.queueDamage(context, cast, control.releaseDamage, enemy.id);
          const releaseArea = control.profile.controlReleaseAreaDamage;
          if (releaseArea?.radius !== null && releaseArea) {
            context.emit({
              type: 'instantAreaImpacted',
              source,
              skillId: control.skillId,
              x: enemy.position.x,
              y: enemy.position.y,
              radius: releaseArea.radius,
              presentationKey: cast.skill.presentation.effectKey,
            });
            for (const candidate of context.state.enemies.values()) {
              if (context.state.pendingRemoval.has(candidate.id)) continue;
              if (
                this.distance(enemy.position, candidate.position) >
                releaseArea.radius
              )
                continue;
              this.queueProfileDamage(
                context,
                cast,
                candidate.id,
                releaseArea.damageCoefficient,
                'secondary',
              );
            }
          }
        }
      }
      context.emit({
        type: 'controlEnded',
        source: control.casterId,
        skillId: control.skillId,
        targetId: enemy.id,
        x: enemy.position.x,
        y: enemy.position.y,
      });
      this.setNextReady(
        context,
        control.casterId,
        control.skillId,
        context.state.timeMs +
          this.cooldownMs(
            this.getSkill(context, control.casterId, control.skillId),
            control.profile,
            context,
            control.casterId,
          ),
      );
    }
  }

  private resolveDamage(context: SystemContext): void {
    const damageQueue = context.state.damageQueue.splice(0);
    for (const damage of damageQueue) {
      const enemy = context.state.enemies.get(damage.targetId);
      if (!enemy || context.state.pendingRemoval.has(enemy.id)) continue;
      const dealt =
        damage.amount *
        getBuffAttributeMultiplier(enemy, 'damageTakenMultiplier') *
        this.getStatusDamageMultiplier(context, enemy);
      const recordedDamage = Math.min(enemy.hp, dealt);
      enemy.hp -= dealt;
      if (recordedDamage > 0) {
        context.emit({
          type: 'damageApplied',
          source: damage.source,
          skillId: damage.skillId,
          targetId: enemy.id,
          x: enemy.position.x,
          y: enemy.position.y,
          amount: recordedDamage,
          castId: damage.castId,
          effectId: damage.effectId,
          projectileRole:
            damage.damageRole === 'activated' ||
            damage.damageRole === 'secondary'
              ? damage.damageRole
              : 'primary',
        });
      }
      this.applyDamageStatuses(context, enemy, damage);
      if (damage.damageCategory === 'weapon') {
        context.state.damageTotals.weapon += recordedDamage;
      } else {
        const current =
          context.state.damageTotals.towersByType.get(damage.damageCategory) ??
          0;
        context.state.damageTotals.towersByType.set(
          damage.damageCategory,
          current + recordedDamage,
        );
      }
      this.applySlow(context, enemy, damage.slowFactor, damage.slowDurationSec);
      if (enemy.hp > 0) continue;
      enemy.hp = 0;
      context.state.pendingRemoval.add(enemy.id);
      const campaign = context.state.campaign;
      if (campaign) {
        campaign.killCount += 1;
        if (enemy.definition.tier === 'normal') campaign.normalKillCount += 1;
      }
      const runtime = this.getRuntime(context, damage.source, damage.skillId);
      if (runtime && damage.profile.killCooldownCreditMs > 0) {
        runtime.cooldownCreditMs += damage.profile.killCooldownCreditMs;
      }
      context.emit({
        type: 'enemyDefeated',
        entityId: enemy.id,
        enemyId: enemy.definition.id,
        x: enemy.position.x,
        y: enemy.position.y,
      });
    }
  }

  private getStatusDamageMultiplier(
    context: SystemContext,
    enemy: EnemyState,
  ): number {
    const content = context.campaignContent;
    if (!content) return 1;
    let multiplier = 1;
    for (const statusId of enemy.activeStatuses?.keys() ?? []) {
      const definition = content.statusById.get(statusId);
      for (const effect of definition?.effects ?? []) {
        if (effect.kind === 'damage-taken-rate')
          multiplier *= 1 + (effect.rate ?? 0);
      }
    }
    return multiplier;
  }

  private applyDamageStatuses(
    context: SystemContext,
    enemy: EnemyState,
    damage: {
      source: SkillOwnerId;
      skillId: string;
      ownerAttackPower: number;
      profile: SkillRuntimeProfile;
      amount: number;
      damageRole: 'primary' | 'secondary' | 'periodic' | 'activated';
    },
  ): void {
    if (damage.amount <= 0) return;
    for (const proc of damage.profile.statusProcs) {
      if (proc.triggerOn === 'periodic' && damage.damageRole !== 'periodic') {
        continue;
      }
      if (context.random.nextFloat() > proc.chance) continue;
      this.applyStatus(
        context,
        enemy,
        damage.source,
        damage.skillId,
        proc.statusId,
        proc.durationMs,
        damage.profile,
        damage.ownerAttackPower,
      );
    }
  }

  private applyStatus(
    context: SystemContext,
    enemy: EnemyState,
    source: SkillOwnerId,
    skillId: string,
    statusId: string,
    durationOverride: number | null,
    profile: SkillRuntimeProfile,
    ownerAttackPower: number,
  ): void {
    const definition = context.campaignContent?.statusById.get(statusId);
    if (!definition) return;
    const current = enemy.activeStatuses?.get(statusId);
    if (current && definition.reapplyPolicy === 'ignore') return;
    const expiresAtMs =
      context.state.timeMs + (durationOverride ?? definition.durationMs);
    if (current) {
      current.expiresAtMs = expiresAtMs;
      current.nextTickAtMs = Math.min(
        current.nextTickAtMs,
        context.state.timeMs + 1000,
      );
      context.emit({
        type: 'statusApplied',
        source,
        skillId,
        targetId: enemy.id,
        statusId,
        expiresAtMs,
      });
      return;
    }
    (enemy.activeStatuses ??= new Map()).set(statusId, {
      id: statusId,
      source,
      skillId,
      ownerAttackPower,
      appliedAtMs: context.state.timeMs,
      expiresAtMs,
      nextTickAtMs: context.state.timeMs + 1000,
      profile,
    });
    (enemy.statusTags ??= new Set()).add(statusId);
    context.emit({
      type: 'statusApplied',
      source,
      skillId,
      targetId: enemy.id,
      statusId,
      expiresAtMs,
    });
  }

  private queueDamage(
    context: SystemContext,
    cast: SkillCastState,
    effect: DamageEffect,
    targetId: EnemyEntityId,
    damageRole: 'primary' | 'secondary' | 'periodic' | 'activated' = 'primary',
  ): void {
    const rate =
      damageRole === 'secondary'
        ? cast.profile.secondaryDamageRate
        : damageRole === 'periodic'
          ? cast.profile.periodicDamageRate
          : cast.profile.damageRate;
    context.state.damageQueue.push({
      source: cast.ownerId,
      damageCategory:
        cast.ownerId === 'weapon'
          ? 'weapon'
          : this.getTowerCategory(context, cast.ownerId),
      skillId: cast.skill.id,
      targetId,
      amount: Math.max(
        0,
        cast.ownerAttackPower * effect.coefficient * damageMultiplier(rate) +
          effect.flatDamage,
      ),
      slowFactor: 1,
      slowDurationSec: 0,
      profile: cast.profile,
      damageRole,
      ownerAttackPower: cast.ownerAttackPower,
      castId: cast.id,
      effectId: effect.id,
    });
  }

  private queueSlow(
    context: SystemContext,
    cast: SkillCastState,
    effect: Extract<SkillEffect, { kind: 'slow' }>,
    targetId: EnemyEntityId,
  ): void {
    context.state.damageQueue.push({
      source: cast.ownerId,
      damageCategory:
        cast.ownerId === 'weapon'
          ? 'weapon'
          : this.getTowerCategory(context, cast.ownerId),
      skillId: cast.skill.id,
      targetId,
      amount: 0,
      slowFactor:
        cast.profile.moveSpeedMultiplier ?? effect.moveSpeedMultiplier,
      slowDurationSec: effect.durationMs / MS_PER_SECOND,
      profile: cast.profile,
      damageRole: 'primary',
      ownerAttackPower: cast.ownerAttackPower,
      castId: cast.id,
      effectId: effect.id,
    });
  }

  private applySlow(
    context: SystemContext,
    enemy: EnemyState,
    slowFactor: number,
    durationSec: number,
  ): void {
    if (slowFactor >= 1 || durationSec <= 0) return;
    const resistance = enemy.definition.statusResistance;
    const effectiveSlowFactor = 1 - (1 - slowFactor) * (1 - resistance);
    enemy.slowFactor = Math.min(enemy.slowFactor, effectiveSlowFactor);
    enemy.slowUntilMs = Math.max(
      enemy.slowUntilMs,
      context.state.timeMs + durationSec * (1 - resistance) * MS_PER_SECOND,
    );
  }

  private selectTargets(
    context: SystemContext,
    origin: Point,
    skill: Readonly<SkillDefinition>,
    profile?: SkillRuntimeProfile,
    maxTargets = skill.targeting.maxTargets,
  ): EnemyEntityId[] {
    const range =
      typeof skill.targeting.range === 'number' && profile
        ? skill.targeting.range * Math.max(0.05, 1 + profile.rangeRate)
        : skill.targeting.range;
    const candidates = [...context.state.enemies.values()].filter((enemy) => {
      if (context.state.pendingRemoval.has(enemy.id)) return false;
      if (
        !skill.targeting.allowedLayers.includes(enemy.targetLayer ?? 'ground')
      )
        return false;
      if (
        skill.targeting.excludeStatusTags.some((tag) =>
          enemy.statusTags?.has(tag),
        )
      )
        return false;
        if (enemy.controlState && !enemy.controlState.targetableDuringHold)
          return false;
      return (
        range === 'global' || this.distance(origin, enemy.position) <= range
      );
    });
    candidates.sort((left, right) => {
      const priority = skill.targeting.priority;
      const diff =
        priority === 'nearest'
          ? this.distance(origin, left.position) -
            this.distance(origin, right.position)
          : priority === 'nearest-wall'
            ? this.distanceToWall(context, left.position) -
              this.distanceToWall(context, right.position)
            : priority === 'highest-hp'
              ? right.hp - left.hp
              : priority === 'lowest-hp'
                ? left.hp - right.hp
                : right.routeDistance - left.routeDistance;
      return diff || this.entityNumber(left.id) - this.entityNumber(right.id);
    });
    return candidates.slice(0, maxTargets).map((enemy) => enemy.id);
  }

  private targetsInArea(
    context: SystemContext,
    center: Point,
    area: AreaSpec,
    primaryTargetId: EnemyEntityId | null,
  ): EnemyEntityId[] {
    const candidates = [...context.state.enemies.values()].filter((enemy) => {
      if (context.state.pendingRemoval.has(enemy.id)) return false;
      if (!area.allowedLayers.includes(enemy.targetLayer ?? 'ground'))
        return false;
      if (
        enemy.controlState &&
        !enemy.controlState.targetableDuringHold &&
        enemy.id !== primaryTargetId
      )
        return false;
      return (
        this.distance(center, enemy.position) <= area.radius &&
        (area.includePrimaryTarget || enemy.id !== primaryTargetId)
      );
    });
    if (!area.maxTargets)
      return candidates
        .sort((a, b) => this.entityNumber(a.id) - this.entityNumber(b.id))
        .map((enemy) => enemy.id);
    const priority = area.priority ?? 'frontmost';
    candidates.sort((left, right) => {
      const diff =
        priority === 'nearest'
          ? this.distance(center, left.position) -
            this.distance(center, right.position)
          : priority === 'nearest-wall'
            ? this.distanceToWall(context, left.position) -
              this.distanceToWall(context, right.position)
            : priority === 'highest-hp'
              ? right.hp - left.hp
              : priority === 'lowest-hp'
                ? left.hp - right.hp
                : right.routeDistance - left.routeDistance;
      return diff || this.entityNumber(left.id) - this.entityNumber(right.id);
    });
    return candidates.slice(0, area.maxTargets).map((enemy) => enemy.id);
  }

  private scaleArea(area: AreaSpec, profile: SkillRuntimeProfile): AreaSpec {
    return {
      ...area,
      radius: area.radius * Math.max(0.05, 1 + profile.areaRadiusRate),
    };
  }

  private distanceToWall(context: SystemContext, position: Point): number {
    return Math.abs(position.y - (context.wallAnchor?.y ?? 0));
  }

  private resolveAreaCenter(
    area: AreaSpec | undefined,
    cast: SkillCastState,
    targetId: EnemyEntityId | null,
    impactPosition: Point,
    origin: Point,
  ): Point {
    if (!area) return targetId ? impactPosition : origin;
    if (area.center === 'owner') return origin;
    if (area.center === 'locked-position')
      return cast.lockedPosition ?? impactPosition;
    return impactPosition;
  }

  private getOwnerPosition(
    context: SystemContext,
    ownerId: SkillOwnerId,
    skill: Readonly<SkillDefinition>,
  ): Point | null {
    if (ownerId === 'weapon')
      return skill.targeting.origin === 'muzzle'
        ? context.playerMuzzle
        : context.playerMuzzle;
    return context.state.towers.get(ownerId)?.position ?? null;
  }

  private getShotOrigin(
    context: SystemContext,
    origin: Point,
    offset: Readonly<{
      mode: string;
      x?: number;
      y?: number;
      maxX?: number;
      maxY?: number;
    }>,
    shotIndex: number,
  ): Point {
    if (offset.mode === 'alternate-horizontal') {
      const maxX = offset.maxX ?? 0;
      return {
        x: origin.x + (shotIndex % 2 === 0 ? maxX : -maxX),
        y: origin.y,
      };
    }
    if (offset.mode === 'seeded-jitter') {
      const maxX = offset.maxX ?? 0;
      const maxY = offset.maxY ?? 0;
      return {
        x: origin.x + context.random.nextFloat() * maxX * 2 - maxX,
        y: origin.y + context.random.nextFloat() * maxY * 2 - maxY,
      };
    }
    return { x: origin.x + (offset.x ?? 0), y: origin.y + (offset.y ?? 0) };
  }

  private weaponOutOfAmmo(context: SystemContext): boolean {
    const weapon = context.state.weapon;
    return Boolean(
      weapon && weapon.ammo <= 0 && weapon.reloadUntilMs > context.state.timeMs,
    );
  }

  private getPenetration(cast: SkillCastState): number {
    const base = cast.skill.effects.reduce(
      (maximum, effect) =>
        effect.kind === 'damage'
          ? Math.max(maximum, effect.penetration)
          : maximum,
      0,
    );
    return Math.max(0, base + cast.profile.penetration);
  }

  private consumeWeaponAmmo(context: SystemContext, amount: number): void {
    const weapon = context.state.weapon;
    if (!weapon) return;
    weapon.ammo = Math.max(0, weapon.ammo - amount);
    weapon.lastShotAtMs = context.state.timeMs;
    if (weapon.ammo === 0)
      weapon.reloadUntilMs =
        context.state.timeMs + weapon.stats.reloadDurationSec * MS_PER_SECOND;
  }

  private setNextReady(
    context: SystemContext,
    ownerId: SkillOwnerId,
    skillId: string,
    readyAtMs: number,
  ): void {
    const runtime = this.getRuntime(context, ownerId, skillId);
    if (runtime) runtime.nextReadyAtMs = readyAtMs;
  }

  private cooldownMs(
    skill: Readonly<SkillDefinition>,
    profile: SkillRuntimeProfile,
    context: SystemContext,
    ownerId: SkillOwnerId,
  ): number {
    const runtime = this.getRuntime(context, ownerId, skill.id);
    const credit = runtime?.cooldownCreditMs ?? 0;
    if (runtime) runtime.cooldownCreditMs = 0;
    return Math.max(
      0,
      skill.activation.cooldownMs * cooldownMultiplier(profile) - credit,
    );
  }

  private advanceCooldownAuras(context: SystemContext, deltaMs: number): void {
    if (deltaMs <= 0) return;
    const bestAuraByTarget = new Map<
      TowerEntityId,
      { source: TowerEntityId; rate: number }
    >();
    for (const source of context.state.towers.values()) {
      for (const sourceRuntime of source.skillStates.values()) {
        if (sourceRuntime.nextReadyAtMs <= context.state.timeMs) continue;
        const profile = buildSkillRuntimeProfile(
          context,
          sourceRuntime.definition.id,
          source.id,
        );
        if (profile.cooldownAuraRate <= 0) continue;
        const range = sourceRuntime.definition.targeting.range;
        for (const target of context.state.towers.values()) {
          if (
            target.id === source.id ||
            target.definition.id === profile.cooldownAuraExcludeTargetKind
          )
            continue;
          if (
            range !== 'global' &&
            this.distance(source.position, target.position) > range
          )
            continue;
          const current = bestAuraByTarget.get(target.id);
          if (!current || profile.cooldownAuraRate > current.rate) {
            bestAuraByTarget.set(target.id, {
              source: source.id,
              rate: profile.cooldownAuraRate,
            });
          }
        }
      }
    }
    for (const [targetId, aura] of bestAuraByTarget) {
      const target = context.state.towers.get(targetId);
      if (!target) continue;
      for (const runtime of target.skillStates.values()) {
        if (runtime.nextReadyAtMs <= context.state.timeMs) continue;
        const previousReadyAtMs = runtime.nextReadyAtMs;
        runtime.nextReadyAtMs = Math.max(
          context.state.timeMs,
          runtime.nextReadyAtMs - deltaMs * aura.rate,
        );
        if (runtime.nextReadyAtMs !== previousReadyAtMs) {
          context.emit({
            type: 'towerCooldownAuraChanged',
            source: aura.source,
            target: target.id,
            rate: aura.rate,
            active: true,
          });
        }
      }
    }
    for (const [targetId, sourceId] of this.activeAuraTargets) {
      if (bestAuraByTarget.has(targetId)) continue;
      const target = context.state.towers.get(targetId);
      if (!target) continue;
      context.emit({
        type: 'towerCooldownAuraChanged',
        source: sourceId,
        target: target.id,
        rate: 0,
        active: false,
      });
    }
    this.activeAuraTargets.clear();
    for (const [targetId, aura] of bestAuraByTarget) {
      this.activeAuraTargets.set(targetId, aura.source);
    }
  }

  private getRuntime(
    context: SystemContext,
    ownerId: SkillOwnerId,
    skillId: string,
  ): SkillRuntimeState | null {
    if (ownerId === 'weapon')
      return context.state.weapon?.skillStates.get(skillId) ?? null;
    return context.state.towers.get(ownerId)?.skillStates.get(skillId) ?? null;
  }

  private getSkill(
    context: SystemContext,
    ownerId: TowerEntityId,
    skillId: string,
  ): Readonly<SkillDefinition> {
    return (
      context.state.towers.get(ownerId)?.skillStates.get(skillId)?.definition ??
      context.campaignContent?.skillById.get(skillId) ??
      (() => {
        throw new Error(`未知技能：${skillId}`);
      })()
    );
  }

  private getTowerCategory(
    context: SystemContext,
    ownerId: SkillOwnerId,
  ): string {
    return ownerId === 'weapon'
      ? 'weapon'
      : (context.state.towers.get(ownerId)?.definition.id ?? ownerId);
  }

  private getProjectileColor(
    context: SystemContext,
    ownerId: SkillOwnerId,
  ): string {
    if (ownerId === 'weapon')
      return (
        context.state.weapon?.definition.presentation.projectileColor ??
        '#ffffff'
      );
    return '#ffffff';
  }

  private getProjectileTrajectory(
    skill: Readonly<SkillDefinition>,
  ): 'straight' | 'ballistic' {
    return skill.delivery.kind === 'projectile'
      ? skill.delivery.trajectory
      : 'straight';
  }

  private distance(first: Point, second: Point): number {
    return Math.hypot(first.x - second.x, first.y - second.y);
  }

  private getDirection(from: Point, to: Point): Point | null {
    const length = this.distance(from, to);
    if (length <= 0) return null;
    return {
      x: (to.x - from.x) / length,
      y: (to.y - from.y) / length,
    };
  }

  private dot(first: Point, second: Point): number {
    return first.x * second.x + first.y * second.y;
  }

  private cross(first: Point, second: Point): number {
    return first.x * second.y - first.y * second.x;
  }

  private entityNumber(id: string): number {
    const value = Number(id.split('.').pop());
    return Number.isFinite(value) ? value : 0;
  }
}
