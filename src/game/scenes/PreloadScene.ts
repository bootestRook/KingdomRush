import Phaser from 'phaser';

import { loadEmeraldBastionContent } from '../../content/loadBattleContent';
import {
  preloadEnemyAnimations,
  registerEnemyAnimations,
} from '../presentation/enemyAnimations';
import { DWARF_TEXTURES } from '../presentation/dwarfTowerPresentation';
import { FLAMESPITTER_TEXTURES } from '../presentation/fuelTowerPresentation';
import { TOWER_VFX_TEXTURES } from '../presentation/towerVfxAssets';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  preload(): void {
    const content = loadEmeraldBastionContent();
    this.load.image(
      'map.emerald-bastion',
      content.map.backgroundAsset ?? '/assets/map/desert-loop-base.png',
    );
    this.load.image(
      'sprite.build-spot-platform',
      '/assets/map/build-spot-platform-v1.png',
    );
    this.load.image(
      'sprite.wall-fortress',
      '/assets/sprites/wall-fortress/wall.png',
    );
    this.load.image(
      'sprite.player-gunner',
      '/assets/sprites/player-gunner/final/clean.png',
    );
    this.load.svg(
      'ui.hud.wall-health-track',
      '/assets/ui/hud/wall-health-track.svg',
      { width: 1000, height: 36 },
    );
    this.load.svg(
      'ui.hud.wall-health-fill',
      '/assets/ui/hud/wall-health-fill.svg',
      { width: 1000, height: 36 },
    );
    const towerPresentationTextures = new Set([
      ...DWARF_TEXTURES,
      ...FLAMESPITTER_TEXTURES,
      ...content.towers.flatMap((tower) => [
        tower.presentation.texture,
        ...tower.presentation.actionTextures,
      ]),
    ]);
    for (const texture of towerPresentationTextures) {
      this.load.image(texture, texture);
    }
    const projectileTextures = new Set(
      content.skills
        .map((skill) => skill.presentation.projectileKey)
        .filter((key): key is string => Boolean(key?.startsWith('/assets/'))),
    );
    for (const texture of projectileTextures) {
      this.load.image(texture, texture);
    }
    for (const texture of TOWER_VFX_TEXTURES) {
      this.load.image(texture, texture);
    }
    preloadEnemyAnimations(this);
  }

  create(): void {
    registerEnemyAnimations(this);
    this.scene.start('BattleScene');
  }
}
