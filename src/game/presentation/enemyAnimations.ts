import type Phaser from 'phaser';

export type EnemyAnimationSetId =
  | 'hog-invader'
  | 'crystal-spider'
  | 'bear-vanguard'
  | 'caustic-drak'
  | 'golden-eyed-beast';

export type EnemyAnimationState =
  'move-side' | 'move-front' | 'move-back' | 'attack' | 'death';

type EnemyAnimationFrames = Record<EnemyAnimationState, readonly number[]>;

export interface EnemyAnimationSet {
  readonly id: string;
  readonly assetDirectory: string;
  readonly sourcePrefix: string;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly displayHeight: number;
  readonly originY: number;
  readonly healthOffset: number;
  readonly healthWidth: number;
  readonly frameRates: Record<EnemyAnimationState, number>;
  readonly frames: EnemyAnimationFrames;
}

const frameRange = (first: number, last: number): readonly number[] =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index);

export const enemyAnimationSets = {
  'hog-invader': {
    id: 'hog-invader',
    assetDirectory: 'hog-invader',
    sourcePrefix: 'hog_invader',
    canvasWidth: 220,
    canvasHeight: 200,
    displayHeight: 230,
    originY: 0.525,
    healthOffset: 80,
    healthWidth: 36,
    frameRates: {
      'move-side': 14,
      'move-front': 14,
      'move-back': 14,
      attack: 16,
      death: 14,
    },
    frames: {
      'move-side': frameRange(2, 21),
      'move-front': frameRange(22, 41),
      'move-back': frameRange(42, 61),
      attack: frameRange(62, 85),
      death: frameRange(86, 104),
    },
  },
  'crystal-spider': {
    id: 'crystal-spider',
    assetDirectory: 'crystal-spider',
    sourcePrefix: 'spider',
    canvasWidth: 124,
    canvasHeight: 116,
    displayHeight: 150,
    originY: 0.56,
    healthOffset: 58,
    healthWidth: 30,
    frameRates: {
      'move-side': 16,
      'move-front': 16,
      'move-back': 16,
      attack: 16,
      death: 14,
    },
    frames: {
      'move-side': frameRange(2, 10),
      'move-front': frameRange(11, 19),
      'move-back': frameRange(20, 28),
      attack: frameRange(47, 61),
      death: frameRange(62, 73),
    },
  },
  'bear-vanguard': {
    id: 'bear-vanguard',
    assetDirectory: 'bear-vanguard',
    sourcePrefix: 'bear_vanguard',
    canvasWidth: 300,
    canvasHeight: 300,
    displayHeight: 225,
    originY: 0.52,
    healthOffset: 79,
    healthWidth: 33,
    frameRates: {
      'move-side': 12,
      'move-front': 12,
      'move-back': 12,
      attack: 14,
      death: 12,
    },
    frames: {
      'move-side': frameRange(2, 25),
      'move-front': frameRange(26, 49),
      'move-back': frameRange(50, 73),
      attack: frameRange(74, 101),
      death: frameRange(131, 158),
    },
  },
  'caustic-drak': {
    id: 'caustic-drak',
    assetDirectory: 'caustic-drak',
    sourcePrefix: 'alpha_acid_creep',
    canvasWidth: 256,
    canvasHeight: 412,
    displayHeight: 540,
    originY: 0.51,
    healthOffset: 165,
    healthWidth: 66,
    frameRates: {
      'move-side': 14,
      'move-front': 14,
      'move-back': 14,
      attack: 15,
      death: 13,
    },
    frames: {
      'move-side': frameRange(28, 54),
      'move-front': frameRange(55, 81),
      'move-back': frameRange(82, 106),
      attack: frameRange(107, 134),
      death: frameRange(181, 228),
    },
  },
  'golden-eyed-beast': {
    id: 'golden-eyed-beast',
    assetDirectory: 'golden-eyed-beast',
    sourcePrefix: 'goldeneye_beast_creep',
    canvasWidth: 632,
    canvasHeight: 568,
    displayHeight: 756,
    originY: 0.516,
    healthOffset: 248,
    healthWidth: 84,
    frameRates: {
      'move-side': 13,
      'move-front': 13,
      'move-back': 13,
      attack: 15,
      death: 12,
    },
    frames: {
      'move-side': frameRange(39, 62),
      'move-front': frameRange(63, 86),
      'move-back': frameRange(87, 110),
      attack: frameRange(111, 162),
      death: frameRange(213, 248),
    },
  },
} satisfies Record<EnemyAnimationSetId, EnemyAnimationSet>;

export const getEnemyAnimationSet = (
  id: EnemyAnimationSetId,
): EnemyAnimationSet => enemyAnimationSets[id];

export const getEnemyFrameTextureKey = (
  set: EnemyAnimationSet,
  frame: number,
): string => `enemy-animation.${set.id}.${frame}`;

export const getEnemyAnimationKey = (
  set: EnemyAnimationSet,
  state: EnemyAnimationState,
): string => `enemy-animation.${set.id}.${state}`;

export const preloadEnemyAnimations = (scene: Phaser.Scene): void => {
  for (const set of Object.values(enemyAnimationSets)) {
    const frameNumbers = new Set(Object.values(set.frames).flat());
    for (const frame of frameNumbers) {
      const textureKey = getEnemyFrameTextureKey(set, frame);
      if (scene.textures.exists(textureKey)) continue;
      const sourceFrame = `${set.sourcePrefix}_${String(frame).padStart(4, '0')}.png`;
      scene.load.image(
        textureKey,
        `/assets/sprites/enemies/${set.assetDirectory}/${sourceFrame}`,
      );
    }
  }
};

export const registerEnemyAnimations = (scene: Phaser.Scene): void => {
  for (const set of Object.values(enemyAnimationSets)) {
    for (const [state, frames] of Object.entries(set.frames) as Array<
      [EnemyAnimationState, readonly number[]]
    >) {
      const key = getEnemyAnimationKey(set, state);
      if (scene.anims.exists(key)) continue;
      scene.anims.create({
        key,
        frames: frames.map((frame) => ({
          key: getEnemyFrameTextureKey(set, frame),
        })),
        frameRate: set.frameRates[state],
        repeat: state === 'death' ? 0 : -1,
      });
    }
  }
};
