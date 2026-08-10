import Phaser from 'phaser';

import type { TowerLabBridge } from '../bridge/TowerLabBridge';
import {
  TOWER_LAB_HEIGHT,
  TOWER_LAB_BRIDGE_KEY,
  TOWER_LAB_WIDTH,
  TowerLabScene,
} from '../scenes/TowerLabScene';

export function createTowerLabConfig(
  parent: HTMLElement,
  bridge: TowerLabBridge,
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    width: TOWER_LAB_WIDTH,
    height: TOWER_LAB_HEIGHT,
    backgroundColor: '#0b1d19',
    scene: [TowerLabScene],
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    render: {
      antialias: true,
      pixelArt: false,
      roundPixels: false,
      powerPreference: 'high-performance',
    },
    fps: {
      target: 60,
      forceSetTimeOut: false,
    },
    callbacks: {
      preBoot: (game) => {
        game.registry.set(TOWER_LAB_BRIDGE_KEY, bridge);
      },
    },
  };
}
