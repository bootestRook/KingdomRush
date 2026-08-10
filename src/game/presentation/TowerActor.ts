import Phaser from 'phaser';

import type { TowerDefinition } from '../../content/schemas/towerSchema';

export interface TowerActorOptions {
  scene: Phaser.Scene;
  definition: Readonly<TowerDefinition>;
  x: number;
  y: number;
  directionalPresentation?: TowerDirectionalPresentation;
  textureOverride?: string;
  actionTexturesOverride?: readonly string[];
  displaySize?: { width: number; height: number };
  origin?: { x: number; y: number };
  onPointerDown?: (pointer: Phaser.Input.Pointer) => void;
}

export interface TowerActionOptions {
  durationMs?: number;
  loop?: boolean;
}

export interface TowerDirectionFrames {
  angleDeg: number;
  idleTexture: string;
  actionTextures: readonly string[];
  flipX?: boolean;
  baseInFront?: boolean;
}

export interface TowerDirectionalPresentation {
  baseTexture: string;
  directions: readonly TowerDirectionFrames[];
  scale?: number;
}

/**
 * 只负责塔的视觉对象、动作帧和展示用转向。
 * 不读取战斗状态，也不决定索敌、伤害或冷却。
 */
export class TowerActor {
  readonly isDirectional: boolean;
  readonly root: Phaser.GameObjects.Container;
  readonly body: Phaser.GameObjects.Image;

  private readonly defaultActionTextures: readonly string[];
  private readonly directionalPresentation: TowerDirectionalPresentation | null;
  private readonly baseLayer: Phaser.GameObjects.Image | null;
  private readonly frontBaseLayer: Phaser.GameObjects.Image | null;
  private readonly baseScale: number;
  private activeDirection: TowerDirectionFrames | null = null;
  private frameTween: Phaser.Tweens.Tween | null = null;
  private currentFrameIndex = 0;
  private displayingAction = false;
  private aimAngle = 0;

  constructor(private readonly options: TowerActorOptions) {
    const {
      scene,
      definition,
      directionalPresentation,
      textureOverride,
      actionTexturesOverride,
      displaySize,
      origin,
      x,
      y,
    } = options;
    this.directionalPresentation = directionalPresentation ?? null;
    this.defaultActionTextures =
      actionTexturesOverride ?? definition.presentation.actionTextures;
    this.isDirectional = Boolean(
      directionalPresentation ?? definition.tags.includes('projectile'),
    );
    this.root = scene.add.container(x, y);

    if (directionalPresentation) {
      const initialDirection = directionalPresentation.directions[0];
      if (!initialDirection) {
        throw new Error('方向塔表现至少需要一个方向');
      }
      this.baseScale = directionalPresentation.scale ?? 1;
      this.activeDirection = initialDirection;
      this.baseLayer = scene.add
        .image(0, 0, directionalPresentation.baseTexture)
        .setOrigin(0.5);
      this.body = scene.add
        .image(0, 0, initialDirection.idleTexture)
        .setOrigin(0.5);
      this.frontBaseLayer = scene.add
        .image(0, 0, directionalPresentation.baseTexture)
        .setOrigin(0.5)
        .setVisible(false);
      this.root.add([this.baseLayer, this.body, this.frontBaseLayer]);
      this.root.setScale(this.baseScale);
      this.applyDirection(initialDirection);
    } else {
      this.baseScale = 1;
      this.baseLayer = null;
      this.frontBaseLayer = null;
      this.body = scene.add
        .image(
          0,
          0,
          textureOverride ??
            this.defaultActionTextures[0] ??
            definition.presentation.texture,
        )
        .setOrigin(origin?.x ?? 0.5, origin?.y ?? 0.76)
        .setDisplaySize(
          displaySize?.width ?? 148 * definition.presentation.scale,
          displaySize?.height ?? 148 * definition.presentation.scale,
        );
      this.root.add(this.body);
    }

    if (options.onPointerDown) {
      this.body
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', options.onPointerDown);
    }
  }

  get currentFrame(): number {
    return this.currentFrameIndex;
  }

  get actionTextures(): readonly string[] {
    return this.activeDirection?.actionTextures ?? this.defaultActionTextures;
  }

  get aimAngleRadians(): number {
    return this.aimAngle;
  }

  setPosition(x: number, y: number): this {
    this.root.setPosition(x, y);
    return this;
  }

  setAimAngle(angleRadians: number): this {
    this.aimAngle = angleRadians;
    if (!this.directionalPresentation) {
      this.root.setRotation(angleRadians);
      return this;
    }

    this.root.setRotation(0);
    const angleDeg = this.normalizeDegrees((angleRadians * 180) / Math.PI);
    const direction = this.directionalPresentation.directions.reduce(
      (closest, candidate) =>
        this.angleDistance(angleDeg, candidate.angleDeg) <
        this.angleDistance(angleDeg, closest.angleDeg)
          ? candidate
          : closest,
    );
    if (direction !== this.activeDirection) this.applyDirection(direction);
    return this;
  }

  setIdleFrame(): this {
    this.stopAction();
    this.displayingAction = false;
    this.currentFrameIndex = 0;
    this.body.setTexture(
      this.activeDirection?.idleTexture ??
        this.options.textureOverride ??
        this.defaultActionTextures[0] ??
        this.options.definition.presentation.texture,
    );
    return this;
  }

  setFrame(frame: number): this {
    this.stopAction();
    this.displayingAction = true;
    const frameIndex = Math.max(
      0,
      Math.min(this.actionTextures.length - 1, Math.round(frame)),
    );
    this.currentFrameIndex = frameIndex;
    this.body.setTexture(
      this.actionTextures[frameIndex] ??
        this.options.definition.presentation.texture,
    );
    return this;
  }

  playAction(options: TowerActionOptions = {}): this {
    this.stopAction();
    if (this.actionTextures.length < 2) return this;

    this.displayingAction = true;
    this.currentFrameIndex = 0;
    this.body.setTexture(this.actionTextures[0]!);
    const durationMs = Math.max(1, options.durationMs ?? 360);
    this.frameTween = this.options.scene.tweens.addCounter({
      from: 0,
      to: this.actionTextures.length - 1,
      duration: durationMs,
      ease: 'Linear',
      repeat: options.loop ? -1 : 0,
      onUpdate: (tween) => {
        const frame = Math.min(
          this.actionTextures.length - 1,
          Math.round(tween.getValue() ?? 0),
        );
        this.currentFrameIndex = frame;
        this.body.setTexture(this.actionTextures[frame]!);
      },
      onComplete: () => {
        this.frameTween = null;
        this.setIdleFrame();
      },
    });
    if (!this.directionalPresentation) {
      this.options.scene.tweens.add({
        targets: this.root,
        scaleX: this.baseScale * 1.08,
        scaleY: this.baseScale * 0.94,
        duration: Math.max(1, durationMs / this.actionTextures.length),
        yoyo: true,
        repeat: options.loop ? -1 : 1,
        ease: 'Sine.easeOut',
      });
    }
    return this;
  }

  stopAction(): this {
    if (this.frameTween) {
      this.frameTween.stop();
      this.frameTween = null;
    }
    this.options.scene.tweens.killTweensOf(this.body);
    this.options.scene.tweens.killTweensOf(this.root);
    this.root.setScale(this.baseScale);
    return this;
  }

  destroy(): void {
    this.stopAction();
    this.root.destroy(true);
  }

  private applyDirection(direction: TowerDirectionFrames): void {
    this.activeDirection = direction;
    this.body.setFlipX(direction.flipX ?? false);
    this.baseLayer?.setVisible(!direction.baseInFront);
    this.frontBaseLayer?.setVisible(direction.baseInFront ?? false);
    if (this.displayingAction) {
      const frameIndex = Math.min(
        this.actionTextures.length - 1,
        this.currentFrameIndex,
      );
      this.currentFrameIndex = Math.max(0, frameIndex);
      this.body.setTexture(
        this.actionTextures[this.currentFrameIndex] ?? direction.idleTexture,
      );
    } else {
      this.body.setTexture(direction.idleTexture);
    }
  }

  private angleDistance(left: number, right: number): number {
    const delta = Math.abs(left - right) % 360;
    return Math.min(delta, 360 - delta);
  }

  private normalizeDegrees(degrees: number): number {
    return ((degrees % 360) + 360) % 360;
  }
}
