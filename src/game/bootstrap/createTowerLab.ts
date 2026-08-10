import Phaser from 'phaser';

import type { TowerLabBridge } from '../bridge/TowerLabBridge';
import { createTowerLabConfig } from './towerLabConfig';

export function createTowerLab(
  parent: HTMLElement,
  bridge: TowerLabBridge,
): Phaser.Game {
  return new Phaser.Game(createTowerLabConfig(parent, bridge));
}
