export const TOWER_VFX = {
  gatling: {
    projectile: [
      '/assets/vfx/towers/official/gatling/processed/gatling-tracer-1.png',
      '/assets/vfx/towers/official/gatling/processed/gatling-tracer-2.png',
      '/assets/vfx/towers/official/gatling/processed/gatling-tracer-3.png',
      '/assets/vfx/towers/official/gatling/processed/gatling-tracer-4.png',
    ],
    impact: [
      '/assets/vfx/towers/official/gatling/impact/gatling-impact-1.png',
      '/assets/vfx/towers/official/gatling/impact/gatling-impact-2.png',
      '/assets/vfx/towers/official/gatling/impact/gatling-impact-3.png',
      '/assets/vfx/towers/official/gatling/impact/gatling-impact-4.png',
    ],
  },
  fuel: {
    projectile: [
      '/assets/vfx/towers/official/fuel/projectile/fuel-shell-1.png',
      '/assets/vfx/towers/official/fuel/projectile/fuel-shell-2.png',
      '/assets/vfx/towers/official/fuel/projectile/fuel-shell-3.png',
      '/assets/vfx/towers/official/fuel/projectile/fuel-shell-4.png',
    ],
    groundFire: [
      '/assets/vfx/towers/official/fuel/ground-fire/fuel-fire-1.png',
      '/assets/vfx/towers/official/fuel/ground-fire/fuel-fire-2.png',
      '/assets/vfx/towers/official/fuel/ground-fire/fuel-fire-3.png',
      '/assets/vfx/towers/official/fuel/ground-fire/fuel-fire-4.png',
      '/assets/vfx/towers/official/fuel/ground-fire/fuel-fire-5.png',
      '/assets/vfx/towers/official/fuel/ground-fire/fuel-fire-6.png',
    ],
    impact: [
      '/assets/vfx/towers/official/fuel/impact/fuel-impact-1.png',
      '/assets/vfx/towers/official/fuel/impact/fuel-impact-2.png',
      '/assets/vfx/towers/official/fuel/impact/fuel-impact-3.png',
      '/assets/vfx/towers/official/fuel/impact/fuel-impact-4.png',
    ],
  },
  ice: {
    area: [
      '/assets/vfx/towers/official/ice/area/ice-area-1.png',
      '/assets/vfx/towers/official/ice/area/ice-area-2.png',
      '/assets/vfx/towers/official/ice/area/ice-area-3.png',
      '/assets/vfx/towers/official/ice/area/ice-area-4.png',
    ],
  },
  lightning: {
    warningRing: [
      '/assets/vfx/towers/official/lightning/warning-ring-blue/processed/lightning-warning-ring-blue-1.png',
    ],
    warningFill: [
      '/assets/vfx/towers/official/lightning/warning-fill-blue/processed/lightning-warning-fill-blue-1.png',
    ],
    warning: [
      '/assets/vfx/towers/official/lightning/warning/lightning-warning-1.png',
      '/assets/vfx/towers/official/lightning/warning/lightning-warning-2.png',
      '/assets/vfx/towers/official/lightning/warning/lightning-warning-3.png',
      '/assets/vfx/towers/official/lightning/warning/lightning-warning-4.png',
    ],
    bolt: [
      '/assets/vfx/towers/official/lightning/bolt/lightning-bolt-1.png',
      '/assets/vfx/towers/official/lightning/bolt/lightning-bolt-2.png',
      '/assets/vfx/towers/official/lightning/bolt/lightning-bolt-3.png',
      '/assets/vfx/towers/official/lightning/bolt/lightning-bolt-4.png',
    ],
  },
  quantum: {
    field: [
      '/assets/vfx/towers/official/quantum/field/quantum-field-1.png',
      '/assets/vfx/towers/official/quantum/field/quantum-field-2.png',
      '/assets/vfx/towers/official/quantum/field/quantum-field-3.png',
      '/assets/vfx/towers/official/quantum/field/quantum-field-4.png',
    ],
    tether: [
      '/assets/vfx/towers/official/quantum/tether/quantum-tether-1.png',
      '/assets/vfx/towers/official/quantum/tether/quantum-tether-2.png',
      '/assets/vfx/towers/official/quantum/tether/quantum-tether-3.png',
      '/assets/vfx/towers/official/quantum/tether/quantum-tether-4.png',
    ],
  },
} as const;

export const TOWER_VFX_TEXTURES = Object.values(TOWER_VFX).flatMap((group) =>
  Object.values(group).flat(),
);

export type TowerVfxFrames = readonly string[];
