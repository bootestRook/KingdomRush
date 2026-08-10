import type { AffixEffect } from '../../../content/schemas/affixSchema';
import type { DamageType } from '../../../content/schemas/combatSchema';
import type { SystemContext } from './SystemContext';

export interface DamageStatusProc {
  readonly statusId: string;
  readonly chance: number;
  readonly durationMs: number | null;
  readonly triggerOn: 'damage' | 'periodic';
}

export interface ActivatedProjectileAugment {
  readonly count: number;
  readonly damageCoefficient: number;
  readonly damageType: DamageType;
  readonly speed: number;
  readonly range: number;
}

export interface SkillRuntimeProfile {
  readonly damageRate: number;
  readonly secondaryDamageRate: number;
  readonly periodicDamageRate: number;
  readonly cooldownRate: number;
  readonly cooldownRecoveryRate: number;
  readonly durationRate: number;
  readonly controlDurationMs: number;
  readonly rangeRate: number;
  readonly areaRadiusRate: number;
  readonly moveSpeedMultiplier: number | null;
  readonly penetration: number;
  readonly shotCount: number;
  readonly projectilesPerShot: number;
  readonly additionalCasts: number;
  readonly targetPolicy: 'different-first' | 'random-fallback' | null;
  readonly statusProcs: readonly DamageStatusProc[];
  readonly activatedProjectiles: readonly ActivatedProjectileAugment[];
  readonly impactArea: {
    readonly radius: number;
    readonly damageCoefficient: number;
    readonly damageType: DamageType;
  } | null;
  readonly impactSplit: {
    readonly count: number;
    readonly damageCoefficient: number;
    readonly damageType: DamageType;
  } | null;
  readonly controlPeriodicDamage: {
    readonly tickMs: number;
    readonly damageCoefficient: number;
    readonly damageType: DamageType;
  } | null;
  readonly controlReleaseAreaDamage: {
    readonly damageCoefficient: number;
    readonly damageType: DamageType;
    readonly radius: number | null;
  } | null;
  readonly killCooldownCreditMs: number;
  readonly killCooldownNextRound: boolean;
  readonly cooldownAuraRate: number;
  readonly cooldownAuraExcludeTargetKind: string | null;
}

const EMPTY_PROFILE: SkillRuntimeProfile = Object.freeze({
  damageRate: 0,
  secondaryDamageRate: 0,
  periodicDamageRate: 0,
  cooldownRate: 0,
  cooldownRecoveryRate: 0,
  durationRate: 0,
  controlDurationMs: 0,
  rangeRate: 0,
  areaRadiusRate: 0,
  moveSpeedMultiplier: null,
  penetration: 0,
  shotCount: 0,
  projectilesPerShot: 0,
  additionalCasts: 0,
  targetPolicy: null,
  statusProcs: [],
  activatedProjectiles: [],
  impactArea: null,
  impactSplit: null,
  controlPeriodicDamage: null,
  controlReleaseAreaDamage: null,
  killCooldownCreditMs: 0,
  killCooldownNextRound: false,
  cooldownAuraRate: 0,
  cooldownAuraExcludeTargetKind: null,
});

export function buildSkillRuntimeProfile(
  context: SystemContext,
  skillId: string,
  ownerId: 'weapon' | string,
): SkillRuntimeProfile {
  const campaign = context.state.campaign;
  const content = context.campaignContent;
  if (!campaign || !content) return EMPTY_PROFILE;

  const targetKind = ownerId === 'weapon' ? 'weapon' : 'tower';
  const targetId =
    ownerId === 'weapon'
      ? context.state.weapon?.definition.id
      : context.state.towers.get(ownerId as `entity.tower.${number}`)
          ?.definition.id;
  if (!targetId) return EMPTY_PROFILE;

  const profile = {
    damageRate: 0,
    secondaryDamageRate: 0,
    periodicDamageRate: 0,
    cooldownRate: 0,
    cooldownRecoveryRate: 0,
    durationRate: 0,
    controlDurationMs: 0,
    rangeRate: 0,
    areaRadiusRate: 0,
    moveSpeedMultiplier: null as number | null,
    penetration: 0,
    shotCount: 0,
    projectilesPerShot: 0,
    additionalCasts: 0,
    targetPolicy: null as SkillRuntimeProfile['targetPolicy'],
    statusProcs: [] as DamageStatusProc[],
    activatedProjectiles: [] as ActivatedProjectileAugment[],
    impactArea: null as SkillRuntimeProfile['impactArea'],
    impactSplit: null as SkillRuntimeProfile['impactSplit'],
    controlPeriodicDamage: null as SkillRuntimeProfile['controlPeriodicDamage'],
    controlReleaseAreaDamage:
      null as SkillRuntimeProfile['controlReleaseAreaDamage'],
    killCooldownCreditMs: 0,
    killCooldownNextRound: false,
    cooldownAuraRate: 0,
    cooldownAuraExcludeTargetKind: null as string | null,
  };

  for (const affix of content.affixes) {
    if (affix.targetKind !== targetKind || affix.targetId !== targetId)
      continue;
    const stacks = campaign.affixStacks.get(affix.id) ?? 0;
    if (stacks <= 0) continue;
    for (let stack = 0; stack < stacks; stack += 1) {
      for (const effect of affix.effects) {
        if (effect.skillId && effect.skillId !== skillId) continue;
        applyEffect(profile, effect);
      }
    }
  }
  return Object.freeze({
    ...profile,
    statusProcs: Object.freeze(profile.statusProcs),
    activatedProjectiles: Object.freeze(profile.activatedProjectiles),
  });
}

function applyEffect(
  profile: {
    damageRate: number;
    secondaryDamageRate: number;
    periodicDamageRate: number;
    cooldownRate: number;
    cooldownRecoveryRate: number;
    durationRate: number;
    controlDurationMs: number;
    rangeRate: number;
    areaRadiusRate: number;
    moveSpeedMultiplier: number | null;
    penetration: number;
    shotCount: number;
    projectilesPerShot: number;
    additionalCasts: number;
    targetPolicy: SkillRuntimeProfile['targetPolicy'];
    statusProcs: DamageStatusProc[];
    activatedProjectiles: ActivatedProjectileAugment[];
    impactArea: SkillRuntimeProfile['impactArea'];
    impactSplit: SkillRuntimeProfile['impactSplit'];
    controlPeriodicDamage: SkillRuntimeProfile['controlPeriodicDamage'];
    controlReleaseAreaDamage: SkillRuntimeProfile['controlReleaseAreaDamage'];
    killCooldownCreditMs: number;
    killCooldownNextRound: boolean;
    cooldownAuraRate: number;
    cooldownAuraExcludeTargetKind: string | null;
  },
  effect: AffixEffect,
): void {
  const rate = effect.rate ?? 0;
  const amount = effect.amount ?? 0;
  if (effect.kind === 'modify-skill-number') {
    switch (effect.field) {
      case 'damage':
        profile.damageRate += rate;
        break;
      case 'secondaryDamage':
        profile.secondaryDamageRate += rate;
        break;
      case 'periodicDamage':
        profile.periodicDamageRate += rate;
        break;
      case 'cooldownRate':
        profile.cooldownRate += rate;
        break;
      case 'cooldownRecoveryRate':
        profile.cooldownRecoveryRate += rate;
        break;
      case 'durationRate':
        profile.durationRate += rate;
        break;
      case 'controlDurationMs':
        profile.controlDurationMs += amount;
        break;
      case 'rangeRate':
        profile.rangeRate += rate;
        break;
      case 'areaRadiusRate':
        profile.areaRadiusRate += rate;
        break;
      case 'moveSpeedMultiplier':
        profile.moveSpeedMultiplier = effect.amount ?? 1;
        break;
      case 'penetration':
        profile.penetration += amount;
        break;
      case 'shotCount':
        profile.shotCount += amount;
        break;
      case 'projectilesPerShot':
        profile.projectilesPerShot += amount;
        break;
    }
  } else if (effect.kind === 'add-casts') {
    profile.additionalCasts += effect.count ?? 0;
    profile.targetPolicy = effect.targetPolicy ?? null;
  } else if (effect.kind === 'damage-status-proc' && effect.statusId) {
    profile.statusProcs.push({
      statusId: effect.statusId,
      chance: effect.chance ?? 1,
      durationMs: effect.durationMs ?? null,
      triggerOn: effect.triggerOn ?? 'damage',
    });
  } else if (effect.kind === 'skill-activated-projectiles') {
    if (
      effect.count &&
      effect.damageCoefficient !== undefined &&
      effect.damageType
    ) {
      profile.activatedProjectiles.push({
        count: effect.count,
        damageCoefficient: effect.damageCoefficient,
        damageType: effect.damageType,
        speed: effect.speed!,
        range: effect.range!,
      });
    }
  } else if (effect.kind === 'projectile-impact-area') {
    if (
      effect.radius &&
      effect.damageCoefficient !== undefined &&
      effect.damageType
    ) {
      profile.impactArea = {
        radius: effect.radius,
        damageCoefficient: effect.damageCoefficient,
        damageType: effect.damageType,
      };
    }
  } else if (effect.kind === 'projectile-impact-split') {
    if (
      effect.count &&
      effect.damageCoefficient !== undefined &&
      effect.damageType
    ) {
      profile.impactSplit = {
        count: effect.count,
        damageCoefficient: effect.damageCoefficient,
        damageType: effect.damageType,
      };
    }
  } else if (effect.kind === 'control-periodic-damage') {
    if (
      effect.tickMs &&
      effect.damageCoefficient !== undefined &&
      effect.damageType
    ) {
      profile.controlPeriodicDamage = {
        tickMs: effect.tickMs,
        damageCoefficient: effect.damageCoefficient,
        damageType: effect.damageType,
      };
    }
  } else if (effect.kind === 'control-release-area-damage') {
    if (effect.damageCoefficient !== undefined && effect.damageType) {
      profile.controlReleaseAreaDamage = {
        damageCoefficient: effect.damageCoefficient,
        damageType: effect.damageType,
        radius: effect.radius ?? null,
      };
    }
  } else if (effect.kind === 'kill-cooldown-credit') {
    profile.killCooldownCreditMs += effect.amount ?? 0;
    profile.killCooldownNextRound ||= effect.nextRound ?? false;
  } else if (effect.kind === 'cooldown-aura') {
    profile.cooldownAuraRate += effect.rate ?? 0;
    profile.cooldownAuraExcludeTargetKind = effect.excludeTargetKind ?? null;
  }
}

export function damageMultiplier(rate: number): number {
  return Math.max(0.05, 1 + rate);
}

export function cooldownMultiplier(profile: SkillRuntimeProfile): number {
  return (
    Math.max(0.05, 1 + profile.cooldownRate) /
    Math.max(0.05, 1 + profile.cooldownRecoveryRate)
  );
}
