import Phaser from 'phaser';

import type { GameBridge } from '../bridge/GameBridge';
import { BattleScene } from '../scenes/BattleScene';
import { BootScene } from '../scenes/BootScene';
import { PreloadScene } from '../scenes/PreloadScene';

export const DESIGN_WIDTH = 1080;
export const DESIGN_HEIGHT = 1920;
export const GAME_BRIDGE_KEY = 'game-bridge';

export function createGameConfig(
  parent: HTMLElement,
  bridge: GameBridge,
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    width: DESIGN_WIDTH,
    height: DESIGN_HEIGHT,
    backgroundColor: '#111318',
    scene: [BootScene, PreloadScene, BattleScene],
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
        game.registry.set(GAME_BRIDGE_KEY, bridge);
      },
    },
  };
}
