import type { BattleSpeed, TowerEntityId } from '../state/BattleState';

export type BattleCommand =
  | {
      type: 'setBattleSpeed';
      speed: BattleSpeed;
    }
  | {
      type: 'spawnEnemy';
      enemyId: string;
      pathId: string;
    }
  | {
      type: 'selectBuildSpot';
      spotId: string;
    }
  | {
      type: 'selectTower';
      towerId: TowerEntityId;
    }
  | {
      type: 'dismissSelection';
    }
  | {
      type: 'buildTower';
      spotId: string;
      towerId: string;
    }
  | {
      type: 'sellTower';
      towerId: TowerEntityId;
    }
  | {
      type: 'moveTower';
      towerId: TowerEntityId;
      destinationSpotId: string;
    }
  | {
      type: 'chooseAffix';
      affixId: string;
    }
  | {
      type: 'restartBattle';
    };
