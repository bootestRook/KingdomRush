import Phaser from 'phaser';

import type { GameBridge } from '../bridge/GameBridge';
import { createGameConfig } from './gameConfig';

export function createGame(
  parent: HTMLElement,
  bridge: GameBridge,
): Phaser.Game {
  return new Phaser.Game(createGameConfig(parent, bridge));
}
