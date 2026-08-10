import { describe, expect, it } from 'vitest';

import enemyCatalog from '../../content/enemies/emerald-bastion-enemies.json';
import {
  enemyAnimationSets,
  getEnemyAnimationKey,
  getEnemyFrameTextureKey,
} from '../../src/game/presentation/enemyAnimations';

describe('敌人序列帧表现资源', () => {
  it('五种资源分别含有完整移动、攻击和死亡帧段', () => {
    const requiredFrames = {
      'hog-invader': {
        'move-side': [2, 3, 4],
        'move-front': [22, 23, 24],
        'move-back': [42, 43, 44],
        attack: [62, 63, 64],
        death: [86, 87, 88],
        deathLast: 104,
      },
      'crystal-spider': {
        'move-side': [2, 3, 4],
        'move-front': [11, 12, 13],
        'move-back': [20, 21, 22],
        attack: [47, 48, 49],
        death: [62, 63, 64],
        deathLast: 73,
      },
      'bear-vanguard': {
        'move-side': [2, 3, 4],
        'move-front': [26, 27, 28],
        'move-back': [50, 51, 52],
        attack: [74, 75, 76],
        death: [131, 132, 133],
        deathLast: 158,
      },
      'caustic-drak': {
        'move-side': [28, 29, 30],
        'move-front': [55, 56, 57],
        'move-back': [82, 83, 84],
        attack: [107, 108, 109],
        death: [181, 182, 183],
        deathLast: 228,
      },
      'golden-eyed-beast': {
        'move-side': [39, 40, 41],
        'move-front': [63, 64, 65],
        'move-back': [87, 88, 89],
        attack: [111, 112, 113],
        death: [213, 214, 215],
        deathLast: 248,
      },
    } as const;

    for (const [id, expected] of Object.entries(requiredFrames)) {
      const set = enemyAnimationSets[id as keyof typeof enemyAnimationSets];
      expect(set.id).toBe(id);
      expect(
        Object.fromEntries(
          Object.entries(set.frames).map(([state, frames]) => [
            state,
            frames.slice(0, 3),
          ]),
        ),
      ).toEqual({
        'move-side': expected['move-side'],
        'move-front': expected['move-front'],
        'move-back': expected['move-back'],
        attack: expected.attack,
        death: expected.death,
      });
      expect(set.frames.death.at(-1)).toBe(expected.deathLast);
    }
  });

  it('帧纹理 Key 与动作动画 Key 可稳定定位', () => {
    const set = enemyAnimationSets['caustic-drak'];
    expect(getEnemyFrameTextureKey(set, 107)).toBe(
      'enemy-animation.caustic-drak.107',
    );
    expect(getEnemyAnimationKey(set, 'attack')).toBe(
      'enemy-animation.caustic-drak.attack',
    );
  });

  it('同一资源组使用固定显示高度，精英与 BOSS 放大且血条随比例对齐', () => {
    expect(enemyAnimationSets['hog-invader'].displayHeight).toBe(230);
    expect(enemyAnimationSets['crystal-spider'].displayHeight).toBe(150);
    expect(enemyAnimationSets['bear-vanguard']).toMatchObject({
      displayHeight: 225,
      healthOffset: 79,
      healthWidth: 33,
    });
    expect(enemyAnimationSets['caustic-drak']).toMatchObject({
      displayHeight: 540,
      healthOffset: 165,
      healthWidth: 66,
    });
    expect(enemyAnimationSets['golden-eyed-beast']).toMatchObject({
      displayHeight: 756,
      healthOffset: 248,
      healthWidth: 84,
    });
  });

  it('敌人目录按普通、精英和 BOSS 明确引用对应序列帧组', () => {
    expect(
      enemyCatalog.enemies
        .filter((enemy) => enemy.tier === 'normal')
        .map((enemy) => enemy.presentation.animationSet),
    ).toEqual(['crystal-spider', 'hog-invader', 'bear-vanguard']);
    expect(
      enemyCatalog.enemies
        .filter((enemy) => enemy.tier === 'elite')
        .map((enemy) => enemy.presentation.animationSet),
    ).toEqual(['caustic-drak']);
    expect(
      enemyCatalog.enemies.find((enemy) => enemy.tier === 'boss')?.presentation
        .animationSet,
    ).toBe('golden-eyed-beast');
  });
});
