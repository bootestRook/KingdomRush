import Phaser from 'phaser';

import type { BattleContent } from '../../content/loadBattleContent';
import type { Point } from '../../content/schemas/mapSchema';
import type { DomainEvent } from '../simulation/events/DomainEvent';
import type {
  BattleSpeed,
  BattleSnapshot,
  EnemySnapshot,
  TowerSnapshot,
} from '../simulation/state/BattleState';
import type { SnapshotPresenter } from '../simulation/BattleRunner';
import {
  getEnemyAnimationKey,
  getEnemyAnimationSet,
  getEnemyFrameTextureKey,
  type EnemyAnimationSet,
  type EnemyAnimationState,
} from './enemyAnimations';
import { TowerActor } from './TowerActor';
import {
  DWARF_ACTION_DURATION_MS,
  DWARF_DIRECTIONAL_PRESENTATION,
} from './dwarfTowerPresentation';
import { FLAMESPITTER_DIRECTIONAL_PRESENTATION } from './fuelTowerPresentation';
import { TOWER_VFX } from './towerVfxAssets';
import {
  LOWER_BATTLEFIELD_Y_OFFSET,
  PLAYER_ADDITIONAL_Y_OFFSET,
} from './battleLayout';

interface BattlePresenterOptions {
  scene: Phaser.Scene;
  content: BattleContent;
  onBuildSpotSelected: (spotId: string) => void;
  onTowerSelected: (towerId: TowerSnapshot['id']) => void;
  onSelectionDismissed: () => void;
  onBattleSpeedChange: (speed: BattleSpeed) => void;
  onTowerMove: (
    towerId: TowerSnapshot['id'],
    destinationSpotId: string,
  ) => void;
}

interface EnemyView {
  body: Phaser.GameObjects.Sprite;
  healthBack: Phaser.GameObjects.Rectangle;
  healthFill: Phaser.GameObjects.Rectangle;
  healthOffset: number;
  healthWidth: number;
  showHealthBar: boolean;
  tierDepth: number;
  animationSet: EnemyAnimationSet;
  currentAnimation: EnemyAnimationState;
  lastX: number;
  lastY: number;
  missingFrames: number;
  isDying: boolean;
  hiddenByControl: boolean;
}

interface QuantumField {
  field: AnimatedVfx;
  tether: AnimatedVfx | null;
}

interface AnimatedVfx {
  image: Phaser.GameObjects.Image;
  tween: Phaser.Tweens.Tween;
}

interface LightningWarning {
  ring: Phaser.GameObjects.Image;
  fill: Phaser.GameObjects.Image;
  fillTween: Phaser.Tweens.Tween;
}

type TowerView = TowerActor;

interface TowerCooldownBar {
  track: Phaser.GameObjects.Rectangle;
  fill: Phaser.GameObjects.Rectangle;
}

interface TowerDrag {
  towerId: TowerSnapshot['id'];
  pointerId: number;
  originSpotId: string;
  originX: number;
  originY: number;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  pointerOffsetX: number;
  pointerOffsetY: number;
  range: number;
  resumeSpeed: BattleSpeed;
  pressTimer: Phaser.Time.TimerEvent | null;
  phase: TowerPressPhase;
}

type TowerPressPhase = 'pending' | 'dragging' | 'blocked';

const ENEMY_TIER_DEPTH: Readonly<Record<'normal' | 'elite' | 'boss', number>> =
  {
    normal: 0,
    elite: 120,
    boss: 240,
  };

const WALL_HEALTH_WIDTH = 520;
const WALL_HEALTH_HEIGHT = 14;
const WALL_HEALTH_DEPTH = 50;
const TOWER_COOLDOWN_WIDTH = 72;
const TOWER_COOLDOWN_HEIGHT = 7;
const TOWER_COOLDOWN_Y_OFFSET = 56;
const LONG_PRESS_DURATION_MS = 220;
const POINTER_DRAG_THRESHOLD = 22;

export class BattlePresenter implements SnapshotPresenter {
  private readonly enemyViews = new Map<EnemySnapshot['id'], EnemyView>();
  private readonly towerViews = new Map<TowerSnapshot['id'], TowerView>();
  private readonly towerCooldownBars = new Map<
    TowerSnapshot['id'],
    TowerCooldownBar
  >();
  private readonly towerActionTimers = new Map<
    TowerSnapshot['id'],
    Phaser.Time.TimerEvent
  >();
  private readonly towerBySpotId = new Map<string, TowerSnapshot['id']>();
  private readonly areaEffects = new Map<number, AnimatedVfx>();
  private readonly lightningWarnings = new Map<number, LightningWarning>();
  private readonly effectTweens = new Set<Phaser.Tweens.Tween>();
  private readonly quantumFields = new Map<EnemySnapshot['id'], QuantumField>();
  private readonly spotRings = new Map<string, Phaser.GameObjects.Arc>();
  private readonly staticObjects: Phaser.GameObjects.GameObject[] = [];
  private readonly wall: Phaser.GameObjects.Image;
  private readonly wallBaseX: number;
  private readonly wallHealthTrack: Phaser.GameObjects.Image;
  private readonly wallHealthFill: Phaser.GameObjects.Image;
  private readonly wallHealthWidth: number;
  private readonly wallHealthY: number;
  private towerRangeRing: Phaser.GameObjects.Arc | null = null;
  private towerRangeGlow: Phaser.GameObjects.Arc | null = null;
  private towerRangeHalo: Phaser.GameObjects.Arc | null = null;
  private towerDragRange: Phaser.GameObjects.Arc | null = null;
  private towerDragRangeGlow: Phaser.GameObjects.Arc | null = null;
  private currentSnapshot: Readonly<BattleSnapshot> | null = null;
  private currentSpeed: BattleSpeed = 1;
  private drag: TowerDrag | null = null;
  private dragGhost: TowerView | null = null;

  constructor(private readonly options: BattlePresenterOptions) {
    const { scene, content } = options;
    const background = scene.add
      .image(540, 960, 'map.emerald-bastion')
      .setDisplaySize(1080, 1920)
      .setDepth(0);
    this.staticObjects.push(background);

    const wallAnchor = content.map.anchors.find(
      (anchor) => anchor.kind === 'wall',
    );
    this.wallBaseX = wallAnchor?.x ?? 540;
    const wallY = (wallAnchor?.y ?? 1655) + LOWER_BATTLEFIELD_Y_OFFSET;
    this.wall = scene.add
      .image(this.wallBaseX, wallY, 'sprite.wall-fortress')
      .setDisplaySize(wallAnchor?.width ?? 1080, wallAnchor?.height ?? 292)
      .setDepth(60);
    this.staticObjects.push(this.wall);
    this.wallHealthWidth = WALL_HEALTH_WIDTH;
    this.wallHealthY = wallY + (wallAnchor?.height ?? 292) / 2 + 22;
    this.wallHealthTrack = scene.add
      .image(this.wallBaseX, this.wallHealthY, 'ui.hud.wall-health-track')
      .setDisplaySize(this.wallHealthWidth, WALL_HEALTH_HEIGHT)
      .setDepth(WALL_HEALTH_DEPTH);
    this.wallHealthFill = scene.add
      .image(
        this.wallBaseX - this.wallHealthWidth / 2,
        this.wallHealthY,
        'ui.hud.wall-health-fill',
      )
      .setOrigin(0, 0.5)
      .setDisplaySize(this.wallHealthWidth, WALL_HEALTH_HEIGHT)
      .setDepth(WALL_HEALTH_DEPTH + 1);
    this.staticObjects.push(this.wallHealthTrack, this.wallHealthFill);
    this.createPlayerMarker();

    for (const spot of content.map.buildSpots) {
      const platform = scene.add
        .image(spot.x, spot.y, 'sprite.build-spot-platform')
        .setDisplaySize(118, 74)
        .setDepth(8);
      this.staticObjects.push(platform);
      const ring = scene.add
        .circle(spot.x, spot.y, spot.radius)
        .setVisible(false)
        .setDepth(12);
      this.spotRings.set(spot.id, ring);
    }

    scene.input.on('pointerdown', this.onPointerDown, this);
    scene.input.on('pointermove', this.onPointerMove, this);
    scene.input.on('pointerup', this.onPointerUp, this);
    scene.input.on('pointerupoutside', this.onPointerUpOutside, this);
  }

  render(snapshot: Readonly<BattleSnapshot>): void {
    this.currentSnapshot = snapshot;
    this.currentSpeed = snapshot.speed;
    this.syncWallHealth(snapshot);
    this.syncBuildSpots(snapshot);
    this.syncEnemies(snapshot.enemies);
    this.syncTowers(snapshot.towers);
    this.syncTowerRange(snapshot);
  }

  consumeEvents(events: readonly DomainEvent[]): void {
    for (const event of events) {
      if (event.type === 'projectileLaunched') this.showProjectile(event);
      if (event.type === 'delayedPositionLocked') {
        this.showDelayedPositionWarning(event);
      }
      if (event.type === 'projectileImpact') this.showProjectileImpact(event);
      if (event.type === 'skillActivated' && event.source !== 'weapon') {
        this.playTowerAttack(
          event.source,
          event.presentationKey,
          event.targetId,
          event.durationMs,
        );
      }
      if (event.type === 'damageApplied') this.showDamage(event);
      if (event.type === 'areaCreated') this.showAreaCreated(event);
      if (event.type === 'areaTicked') this.showAreaTick(event);
      if (event.type === 'instantAreaImpacted') this.showInstantArea(event);
      if (event.type === 'statusApplied') this.showStatusApplied(event);
      if (event.type === 'statusExpired') this.showStatusExpired(event);
      if (event.type === 'areaExpired') this.removeAreaEffect(event.areaId);
      if (event.type === 'controlStarted') this.showQuantumCapture(event);
      if (event.type === 'controlTransitioned') {
        this.setEnemyHidden(event.targetId, event.hidden ?? true);
        this.showQuantumHold(event);
      }
      if (event.type === 'controlEnded') {
        this.setEnemyHidden(event.targetId, false);
        this.showQuantumRelease(event);
      }
      if (event.type === 'wallDamaged') this.shakeWall();
      if (event.type === 'enemyDefeated') this.playEnemyDeath(event.entityId);
    }
  }

  destroy(): void {
    const { scene } = this.options;
    scene.input.off('pointerdown', this.onPointerDown, this);
    scene.input.off('pointermove', this.onPointerMove, this);
    scene.input.off('pointerup', this.onPointerUp, this);
    scene.input.off('pointerupoutside', this.onPointerUpOutside, this);
    for (const ring of this.spotRings.values()) ring.destroy();
    this.drag?.pressTimer?.remove(false);
    this.dragGhost?.destroy();
    for (const [id, view] of this.enemyViews) this.destroyEnemyView(id, view);
    for (const view of this.towerViews.values()) view.root.destroy(true);
    for (const timer of this.towerActionTimers.values()) timer.remove(false);
    for (const warning of this.lightningWarnings.values()) {
      this.destroyLightningWarning(warning);
    }
    for (const bar of this.towerCooldownBars.values()) {
      bar.track.destroy();
      bar.fill.destroy();
    }
    this.towerRangeRing?.destroy();
    this.towerRangeGlow?.destroy();
    this.towerRangeHalo?.destroy();
    this.towerDragRange?.destroy();
    this.towerDragRangeGlow?.destroy();
    for (const effect of this.areaEffects.values()) {
      this.destroyAnimatedVfx(effect);
    }
    for (const enemyId of this.quantumFields.keys()) {
      this.destroyQuantumField(enemyId);
    }
    for (const tween of this.effectTweens) tween.stop();
    for (const object of this.staticObjects) object.destroy();
    this.spotRings.clear();
    this.enemyViews.clear();
    this.towerViews.clear();
    this.towerCooldownBars.clear();
    this.towerActionTimers.clear();
    this.towerBySpotId.clear();
    this.towerRangeRing = null;
    this.towerRangeGlow = null;
    this.towerRangeHalo = null;
    this.towerDragRange = null;
    this.towerDragRangeGlow = null;
    this.currentSnapshot = null;
    this.drag = null;
    this.dragGhost = null;
    this.areaEffects.clear();
    this.lightningWarnings.clear();
    this.quantumFields.clear();
    this.effectTweens.clear();
  }

  private createPlayerMarker(): void {
    const anchor = this.options.content.map.anchors.find(
      (entry) => entry.kind === 'player',
    );
    const x = anchor?.x ?? 540;
    const y =
      (anchor?.y ?? 1800) +
      LOWER_BATTLEFIELD_Y_OFFSET +
      PLAYER_ADDITIONAL_Y_OFFSET;
    const player = this.options.scene.add
      .image(x, y, 'sprite.player-gunner')
      .setDisplaySize(117, 174)
      .setDepth(70);
    player.setData('presentation-only', true);
    this.staticObjects.push(player);
  }

  private syncBuildSpots(snapshot: Readonly<BattleSnapshot>): void {
    this.towerBySpotId.clear();
    for (const spot of snapshot.buildSpots) {
      if (spot.towerId) this.towerBySpotId.set(spot.id, spot.towerId);
      const ring = this.spotRings.get(spot.id);
      if (!ring) continue;
      if (this.drag?.phase === 'dragging') {
        const mapSpot = this.options.content.map.buildSpots.find(
          (entry) => entry.id === spot.id,
        );
        if (!mapSpot) continue;
        const isOrigin = spot.id === this.drag.originSpotId;
        const isLegal =
          !isOrigin && !spot.towerId && spot.blockedUntilMs <= snapshot.timeMs;
        const isHovered =
          isLegal &&
          Math.hypot(
            mapSpot.x - this.drag.currentX,
            mapSpot.y - this.drag.currentY,
          ) <= mapSpot.radius;
        const fillColor = isOrigin ? 0x77e58d : isLegal ? 0x63dfff : 0x6c3030;
        const fillAlpha = isOrigin ? 0.36 : isLegal ? 0.24 : 0.34;
        const strokeColor = isOrigin ? 0xb8ffc2 : isLegal ? 0x79e8ff : 0xff6b6b;
        ring
          .setVisible(true)
          .setPosition(mapSpot.x, mapSpot.y)
          .setDepth(mapSpot.y + 22)
          .setAlpha(1)
          .setFillStyle(fillColor, fillAlpha)
          .setStrokeStyle(
            isOrigin || isHovered ? 5 : 3,
            strokeColor,
            isOrigin || isHovered ? 0.98 : 0.84,
          );
      } else {
        ring.setVisible(false);
      }
    }
  }

  private syncWallHealth(snapshot: Readonly<BattleSnapshot>): void {
    const ratio =
      snapshot.wallMaxHp > 0
        ? Math.max(0, Math.min(snapshot.wallHp / snapshot.wallMaxHp, 1))
        : 0;
    this.wallHealthFill
      .setPosition(
        this.wallHealthTrack.x - this.wallHealthWidth / 2,
        this.wallHealthY,
      )
      .setDisplaySize(
        Math.max(1, this.wallHealthWidth * ratio),
        WALL_HEALTH_HEIGHT,
      )
      .setVisible(ratio > 0);
  }

  private syncEnemies(enemies: readonly Readonly<EnemySnapshot>[]): void {
    const visibleIds = new Set<EnemySnapshot['id']>(
      enemies.map((enemy) => enemy.id),
    );
    for (const [id, view] of this.enemyViews) {
      if (visibleIds.has(id)) continue;
      if (view.isDying) continue;
      view.missingFrames += 1;
      view.healthBack.setVisible(false);
      view.healthFill.setVisible(false);
      if (view.missingFrames > 1) this.destroyEnemyView(id, view);
    }

    for (const enemy of enemies) {
      let view = this.enemyViews.get(enemy.id);
      if (!view) {
        view = this.createEnemyView(enemy);
        this.enemyViews.set(enemy.id, view);
      }
      view.missingFrames = 0;
      const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);
      const enemyDepth = enemy.y + 20 + view.tierDepth;
      view.body.setPosition(enemy.x, enemy.y).setDepth(enemyDepth);
      view.body.setVisible(!view.hiddenByControl);
      if (view.showHealthBar) {
        view.healthBack.setVisible(!view.hiddenByControl);
        view.healthFill.setVisible(!view.hiddenByControl);
        view.healthBack
          .setPosition(enemy.x, enemy.y - view.healthOffset)
          .setDepth(enemyDepth + 1);
        view.healthFill
          .setPosition(
            enemy.x - ((view.healthWidth - 4) * (1 - hpRatio)) / 2,
            enemy.y - view.healthOffset,
          )
          .setDisplaySize((view.healthWidth - 4) * hpRatio, 5)
          .setDepth(enemyDepth + 2);
      }
      this.updateEnemyAnimation(enemy, view);
    }
  }

  private createEnemyView(enemy: Readonly<EnemySnapshot>): EnemyView {
    const definition = this.options.content.enemyById.get(enemy.definitionId);
    if (!definition) {
      throw new Error(`未知敌人表现配置：${enemy.definitionId}`);
    }
    const animationSet = getEnemyAnimationSet(
      definition.presentation.animationSet,
    );
    const body = this.options.scene.add
      .sprite(
        enemy.x,
        enemy.y,
        getEnemyFrameTextureKey(
          animationSet,
          animationSet.frames['move-front'][0],
        ),
      )
      .setOrigin(0.5, animationSet.originY)
      .setDisplaySize(
        (animationSet.canvasWidth / animationSet.canvasHeight) *
          animationSet.displayHeight,
        animationSet.displayHeight,
      );
    const healthBack = this.options.scene.add.rectangle(
      enemy.x,
      enemy.y - animationSet.healthOffset,
      animationSet.healthWidth,
      7,
      0x1b1616,
      0.9,
    );
    const healthFill = this.options.scene.add.rectangle(
      enemy.x,
      enemy.y - animationSet.healthOffset,
      animationSet.healthWidth - 4,
      5,
      0x9bea70,
      1,
    );
    const view: EnemyView = {
      body,
      healthBack,
      healthFill,
      healthOffset: animationSet.healthOffset,
      healthWidth: animationSet.healthWidth,
      showHealthBar: definition.tier !== 'normal',
      tierDepth: ENEMY_TIER_DEPTH[definition.tier],
      animationSet,
      currentAnimation: 'move-front',
      lastX: enemy.x,
      lastY: enemy.y,
      missingFrames: 0,
      isDying: false,
      hiddenByControl: false,
    };
    this.playEnemyAnimation(view, 'move-front');
    return view;
  }

  private updateEnemyAnimation(
    enemy: Readonly<EnemySnapshot>,
    view: EnemyView,
  ): void {
    if (view.isDying) return;
    if (enemy.reachedGoal) {
      this.playEnemyAnimation(view, 'attack');
      return;
    }

    const deltaX = enemy.x - view.lastX;
    const deltaY = enemy.y - view.lastY;
    if (Math.hypot(deltaX, deltaY) > 0.01) {
      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        view.body.setFlipX(deltaX < 0);
        this.playEnemyAnimation(view, 'move-side');
      } else {
        view.body.setFlipX(false);
        this.playEnemyAnimation(view, deltaY < 0 ? 'move-back' : 'move-front');
      }
    }
    view.lastX = enemy.x;
    view.lastY = enemy.y;
  }

  private playEnemyAnimation(
    view: EnemyView,
    state: EnemyAnimationState,
  ): void {
    if (view.currentAnimation === state && view.body.anims.isPlaying) return;
    view.currentAnimation = state;
    view.body.play(getEnemyAnimationKey(view.animationSet, state), true);
  }

  private playEnemyDeath(enemyId: EnemySnapshot['id']): void {
    const view = this.enemyViews.get(enemyId);
    if (!view || view.isDying) return;
    view.isDying = true;
    view.healthBack.setVisible(false);
    view.healthFill.setVisible(false);
    this.playEnemyAnimation(view, 'death');
    view.body.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      this.destroyEnemyView(enemyId, view);
    });
  }

  private destroyEnemyView(
    enemyId: EnemySnapshot['id'],
    view: EnemyView,
  ): void {
    if (this.enemyViews.get(enemyId) !== view) return;
    this.destroyQuantumField(enemyId);
    view.body.destroy();
    view.healthBack.destroy();
    view.healthFill.destroy();
    this.enemyViews.delete(enemyId);
  }

  private setEnemyHidden(enemyId: EnemySnapshot['id'], hidden: boolean): void {
    const view = this.enemyViews.get(enemyId);
    if (!view) return;
    view.hiddenByControl = hidden;
    view.body.setVisible(!hidden);
    view.healthBack.setVisible(!hidden && view.showHealthBar);
    view.healthFill.setVisible(!hidden && view.showHealthBar);
  }

  private showQuantumCapture(
    event: Extract<DomainEvent, { type: 'controlStarted' }>,
  ): void {
    const view = this.enemyViews.get(event.targetId);
    if (!view) return;
    this.destroyQuantumField(event.targetId);
    const from = event.from ?? { x: view.body.x, y: view.body.y };
    const field = this.createAnimatedVfx(
      from.x,
      from.y,
      TOWER_VFX.quantum.field,
      145,
      145,
      Math.max(from.y, event.y) + 82,
      true,
    );
    const tether = this.createTetherVfx(
      from,
      { x: event.x, y: event.y },
      Math.max(from.y, event.y) + 80,
    );
    this.quantumFields.set(event.targetId, { field, tether });
    this.options.scene.tweens.add({
      targets: field.image,
      x: event.x,
      y: event.y,
      duration: Math.max(1, event.transitionMs ?? 0),
      ease: 'Cubic.easeIn',
    });
  }

  private showQuantumHold(
    event: Extract<DomainEvent, { type: 'controlTransitioned' }>,
  ): void {
    const field = this.quantumFields.get(event.targetId);
    if (!field) return;
    field.field.image.setPosition(event.x, event.y).setDisplaySize(190, 190);
    if (field.tether) {
      this.destroyAnimatedVfx(field.tether);
      field.tether = null;
    }
  }

  private showQuantumRelease(
    event: Extract<DomainEvent, { type: 'controlEnded' }>,
  ): void {
    this.destroyQuantumField(event.targetId);
    const release = this.createAnimatedVfx(
      event.x,
      event.y,
      TOWER_VFX.quantum.field,
      220,
      220,
      event.y + 84,
      false,
    );
    this.options.scene.tweens.add({
      targets: release.image,
      scale: 1.35,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => this.destroyAnimatedVfx(release),
    });
  }

  private destroyQuantumField(enemyId: EnemySnapshot['id']): void {
    const field = this.quantumFields.get(enemyId);
    if (!field) return;
    this.destroyAnimatedVfx(field.field);
    if (field.tether) this.destroyAnimatedVfx(field.tether);
    this.quantumFields.delete(enemyId);
  }

  private createAnimatedVfx(
    x: number,
    y: number,
    frames: readonly string[],
    width: number,
    height: number,
    depth: number,
    loop: boolean,
  ): AnimatedVfx {
    const image = this.options.scene.add
      .image(x, y, frames[0])
      .setDisplaySize(width, height)
      .setDepth(depth);
    const tween = this.animateFrames(image, frames, 120, loop);
    return { image, tween };
  }

  private createTetherVfx(
    from: { x: number; y: number },
    to: { x: number; y: number },
    depth: number,
  ): AnimatedVfx {
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const tether = this.options.scene.add
      .image(
        (from.x + to.x) / 2,
        (from.y + to.y) / 2,
        TOWER_VFX.quantum.tether[0],
      )
      .setDisplaySize(distance, 72)
      .setRotation(Math.atan2(to.y - from.y, to.x - from.x))
      .setDepth(depth);
    const tween = this.animateFrames(
      tether,
      TOWER_VFX.quantum.tether,
      100,
      true,
    );
    return { image: tether, tween };
  }

  private animateFrames(
    image: Phaser.GameObjects.Image,
    frames: readonly string[],
    frameDuration: number,
    loop: boolean,
    onComplete?: () => void,
  ): Phaser.Tweens.Tween {
    let frameIndex = 0;
    const tween = this.options.scene.tweens.addCounter({
      from: 0,
      to: Math.max(0, frames.length - 0.001),
      duration: Math.max(30, frameDuration * frames.length),
      repeat: loop ? -1 : 0,
      ease: 'Linear',
      onUpdate: (current) => {
        if (!image.active) {
          tween.stop();
          return;
        }
        const nextFrame = Math.min(
          frames.length - 1,
          Math.floor(current.getValue() ?? 0),
        );
        if (nextFrame === frameIndex) return;
        frameIndex = nextFrame;
        image.setTexture(frames[frameIndex]);
      },
      onComplete: () => {
        this.effectTweens.delete(tween);
        onComplete?.();
      },
    });
    this.effectTweens.add(tween);
    return tween;
  }

  private destroyAnimatedVfx(vfx: AnimatedVfx): void {
    this.options.scene.tweens.killTweensOf(vfx.image);
    vfx.tween.stop();
    this.effectTweens.delete(vfx.tween);
    vfx.image.destroy();
  }

  private syncTowers(towers: readonly Readonly<TowerSnapshot>[]): void {
    const visibleIds = new Set<TowerSnapshot['id']>(
      towers.map((tower) => tower.id),
    );
    for (const [id, view] of this.towerViews) {
      if (visibleIds.has(id)) continue;
      view.root.destroy(true);
      this.towerActionTimers.get(id)?.remove(false);
      this.towerActionTimers.delete(id);
      const bar = this.towerCooldownBars.get(id);
      bar?.track.destroy();
      bar?.fill.destroy();
      this.towerCooldownBars.delete(id);
      this.towerViews.delete(id);
    }

    for (const tower of towers) {
      let view = this.towerViews.get(tower.id);
      if (!view) {
        view = this.createTowerView(tower);
        this.towerViews.set(tower.id, view);
      }
      const isDragged =
        this.drag?.phase === 'dragging' && this.drag.towerId === tower.id
          ? this.drag
          : null;
      const displayX = isDragged ? isDragged.currentX : tower.x;
      const displayY = isDragged ? isDragged.currentY : tower.y;
      view.root.setPosition(displayX, displayY).setDepth(displayY + 30);
      const cooldownBar = this.towerCooldownBars.get(tower.id);
      if (cooldownBar) {
        this.updateTowerCooldownBar(tower, cooldownBar, displayX, displayY);
      }
    }
  }

  private createTowerView(tower: Readonly<TowerSnapshot>): TowerView {
    const view = this.createTowerActor(tower);
    this.towerCooldownBars.set(tower.id, this.createTowerCooldownBar(tower));
    return view;
  }

  private createTowerActor(
    tower: Readonly<TowerSnapshot>,
    x = tower.x,
    y = tower.y,
  ): TowerView {
    const definition = this.options.content.towerById.get(tower.definitionId);
    if (!definition) {
      throw new Error(`未知防御塔表现配置：${tower.definitionId}`);
    }
    const view = new TowerActor({
      scene: this.options.scene,
      definition,
      x,
      y,
      directionalPresentation:
        tower.definitionId === 'tower.fuel'
          ? FLAMESPITTER_DIRECTIONAL_PRESENTATION
          : tower.definitionId === 'tower.gatling'
            ? DWARF_DIRECTIONAL_PRESENTATION
            : undefined,
    });
    return view;
  }

  private createTowerCooldownBar(
    tower: Readonly<TowerSnapshot>,
  ): TowerCooldownBar {
    const scene = this.options.scene;
    const track = scene.add
      .rectangle(
        tower.x,
        tower.y + TOWER_COOLDOWN_Y_OFFSET,
        TOWER_COOLDOWN_WIDTH,
        TOWER_COOLDOWN_HEIGHT,
        0x17201d,
        0.92,
      )
      .setStrokeStyle(1, 0xe8d27a, 0.78)
      .setDepth(tower.y + 24);
    const fill = scene.add
      .rectangle(
        tower.x - TOWER_COOLDOWN_WIDTH / 2 + 2,
        tower.y + TOWER_COOLDOWN_Y_OFFSET,
        1,
        TOWER_COOLDOWN_HEIGHT - 3,
        0xff7b24,
        1,
      )
      .setOrigin(0, 0.5)
      .setDepth(tower.y + 25);
    const bar = { track, fill };
    this.updateTowerCooldownBar(tower, bar);
    return bar;
  }

  private updateTowerCooldownBar(
    tower: Readonly<TowerSnapshot>,
    bar: TowerCooldownBar,
    x = tower.x,
    y = tower.y,
  ): void {
    const barY = y + TOWER_COOLDOWN_Y_OFFSET;
    const progress = Math.max(0, Math.min(1, tower.cooldownProgress));
    const fillWidth = Math.max(1, (TOWER_COOLDOWN_WIDTH - 4) * progress);
    bar.track.setPosition(x, barY).setDepth(y + 24);
    bar.fill
      .setPosition(x - TOWER_COOLDOWN_WIDTH / 2 + 2, barY)
      .setDisplaySize(fillWidth, TOWER_COOLDOWN_HEIGHT - 3)
      .setFillStyle(progress >= 1 ? 0xffd85f : 0xff7b24, 1)
      .setDepth(y + 25);
  }

  private syncTowerRange(snapshot: Readonly<BattleSnapshot>): void {
    const selected = snapshot.selectedTowerId
      ? snapshot.towers.find((tower) => tower.id === snapshot.selectedTowerId)
      : undefined;
    const dragging = this.drag?.phase === 'dragging' ? this.drag : null;
    const range = selected?.range ?? dragging?.range ?? 0;
    if (range <= 0) {
      this.towerRangeRing?.setVisible(false);
      this.towerRangeGlow?.setVisible(false);
      this.towerRangeHalo?.setVisible(false);
      this.towerDragRange?.setVisible(false);
      this.towerDragRangeGlow?.setVisible(false);
      return;
    }
    const x = dragging?.currentX ?? selected?.x ?? 0;
    const y = dragging?.currentY ?? selected?.y ?? 0;
    if (dragging) {
      this.towerRangeRing?.setVisible(false);
      this.towerRangeGlow?.setVisible(false);
      this.towerRangeHalo?.setVisible(false);
      if (!this.towerDragRange || !this.towerDragRangeGlow) {
        this.towerDragRangeGlow = this.options.scene.add
          .circle(x, y, range, 0x63dfff, 0)
          .setStrokeStyle(16, 0x63dfff, 0.14);
        this.towerDragRange = this.options.scene.add
          .circle(x, y, range, 0x63dfff, 0.1)
          .setStrokeStyle(4, 0x79e8ff, 0.9);
      }
      this.towerDragRangeGlow
        .setPosition(x, y)
        .setRadius(range)
        .setDepth(y + 13)
        .setVisible(true);
      this.towerDragRange
        .setPosition(x, y)
        .setRadius(range)
        .setDepth(y + 14)
        .setVisible(true);
      return;
    }
    this.towerDragRange?.setVisible(false);
    this.towerDragRangeGlow?.setVisible(false);
    if (!this.towerRangeHalo || !this.towerRangeGlow || !this.towerRangeRing) {
      this.towerRangeHalo = this.options.scene.add
        .circle(x, y, range, 0xffffff, 0)
        .setStrokeStyle(28, 0xffffff, 0.08);
      this.towerRangeGlow = this.options.scene.add
        .circle(x, y, range, 0xffffff, 0)
        .setStrokeStyle(14, 0xffffff, 0.2);
      this.towerRangeRing = this.options.scene.add
        .circle(x, y, range, 0xffffff, 0)
        .setStrokeStyle(6, 0xffffff, 0.96);
    }
    const halo = this.towerRangeHalo;
    const glow = this.towerRangeGlow;
    const ring = this.towerRangeRing;
    halo
      .setPosition(x, y)
      .setRadius(range)
      .setDepth(y + 16)
      .setVisible(true);
    glow
      .setPosition(x, y)
      .setRadius(range)
      .setDepth(y + 17)
      .setVisible(true);
    ring
      .setPosition(x, y)
      .setRadius(range)
      .setDepth(y + 18)
      .setVisible(true);
  }

  private playTowerAttack(
    towerId: TowerSnapshot['id'],
    presentationKey: string,
    targetId: EnemySnapshot['id'] | null,
    durationMs: number,
  ): void {
    const view = this.towerViews.get(towerId);
    if (!view || view.actionTextures.length < 2) return;
    const target = targetId ? this.enemyViews.get(targetId) : null;
    if (view.isDirectional && target) {
      view.setAimAngle(
        Math.atan2(target.body.y - view.root.y, target.body.x - view.root.x),
      );
    }
    if (presentationKey === 'tower-gatling') {
      this.towerActionTimers.get(towerId)?.remove(false);
      const attackDurationMs =
        durationMs > 0 ? durationMs : DWARF_ACTION_DURATION_MS;
      view.playAction({
        durationMs: DWARF_ACTION_DURATION_MS / 2,
        loop: true,
      });
      const timer = this.options.scene.time.delayedCall(
        attackDurationMs,
        () => {
          this.towerActionTimers.delete(towerId);
          if (view.root.active) view.setIdleFrame();
        },
      );
      this.towerActionTimers.set(towerId, timer);
    } else {
      view.playAction({ durationMs: 360 });
    }
    if (presentationKey !== 'tower-quantum') {
      this.showTowerSkillPulse(towerId, presentationKey);
    }
  }

  private showTowerSkillPulse(
    towerId: TowerSnapshot['id'],
    presentationKey: string,
  ): void {
    const view = this.towerViews.get(towerId);
    if (!view) return;
    const frames = this.activationFrames(presentationKey);
    if (!frames) return;
    const size = presentationKey === 'tower-ice' ? 210 * 2.4 : 150;
    const pulse = this.createAnimatedVfx(
      view.root.x,
      view.root.y,
      frames,
      size,
      size,
      view.root.y + 80,
      false,
    );
    pulse.image.setScale(0.45);
    this.options.scene.tweens.add({
      targets: pulse.image,
      scale: 1,
      alpha: 0,
      duration: presentationKey === 'tower-lightning' ? 520 : 360,
      ease: 'Cubic.easeOut',
      onComplete: () => this.destroyAnimatedVfx(pulse),
    });
  }

  private showAreaCreated(
    event: Extract<DomainEvent, { type: 'areaCreated' }>,
  ): void {
    if (event.presentationKey !== 'tower-fuel') return;
    const area = this.createAnimatedVfx(
      event.x,
      event.y,
      TOWER_VFX.fuel.groundFire,
      event.radius * 2.4,
      event.radius * 2.4,
      event.y + 55,
      true,
    );
    this.areaEffects.set(event.areaId, area);
  }

  private showAreaTick(
    event: Extract<DomainEvent, { type: 'areaTicked' }>,
  ): void {
    const area = this.areaEffects.get(event.areaId);
    if (!area) return;
    area.image.setPosition(event.x, event.y);
    area.image.setDisplaySize(event.radius * 2.4, event.radius * 2.4);
  }

  private removeAreaEffect(areaId: number): void {
    const area = this.areaEffects.get(areaId);
    if (!area) return;
    this.destroyAnimatedVfx(area);
    this.areaEffects.delete(areaId);
  }

  private showInstantArea(
    event: Extract<DomainEvent, { type: 'instantAreaImpacted' }>,
  ): void {
    if (event.presentationKey !== 'tower-ice') return;
    const area = this.createAnimatedVfx(
      event.x,
      event.y,
      TOWER_VFX.ice.area,
      event.radius * 2.4,
      event.radius * 2.4,
      event.y + 58,
      false,
    );
    this.options.scene.tweens.add({
      targets: area.image,
      scale: 1.12,
      alpha: 0,
      duration: 520,
      ease: 'Cubic.easeOut',
      onComplete: () => this.destroyAnimatedVfx(area),
    });
  }

  private showStatusApplied(
    event: Extract<DomainEvent, { type: 'statusApplied' }>,
  ): void {
    const view = this.enemyViews.get(event.targetId);
    if (!view) return;
    if (event.statusId === 'status.freeze') view.body.setTint(0x9fe8ff);
    if (event.statusId === 'status.paralysis') view.body.setTint(0xd18cff);
  }

  private showStatusExpired(
    event: Extract<DomainEvent, { type: 'statusExpired' }>,
  ): void {
    const view = this.enemyViews.get(event.targetId);
    if (!view) return;
    if (
      event.statusId === 'status.freeze' ||
      event.statusId === 'status.paralysis'
    ) {
      view.body.clearTint();
    }
  }

  private showDamage(
    event: Extract<DomainEvent, { type: 'damageApplied' }>,
  ): void {
    const view = this.enemyViews.get(event.targetId);
    if (!view) return;
    view.body.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.options.scene.time.delayedCall(90, () => {
      if (view.body.active) view.body.clearTint();
    });
    const damageText = this.options.scene.add
      .text(view.body.x, view.body.y - 48, `-${Math.round(event.amount)}`, {
        color: event.source === 'weapon' ? '#8fe8ff' : '#fff1a8',
        fontFamily: 'Arial, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        stroke: '#2b1b11',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(view.body.depth + 30);
    this.options.scene.tweens.add({
      targets: damageText,
      y: damageText.y - 32,
      alpha: 0,
      duration: 520,
      ease: 'Cubic.easeOut',
      onComplete: () => damageText.destroy(),
    });
  }

  private activationFrames(
    presentationKey: string,
  ): readonly string[] | undefined {
    if (presentationKey === 'tower-fuel') return TOWER_VFX.fuel.impact;
    if (presentationKey === 'tower-ice') return TOWER_VFX.ice.area;
    if (presentationKey === 'tower-lightning') return undefined;
    if (presentationKey === 'tower-quantum') return TOWER_VFX.quantum.field;
    if (presentationKey === 'tower-gatling') return TOWER_VFX.gatling.impact;
    return undefined;
  }

  private projectileFrames(
    presentationKey: string,
  ): readonly string[] | undefined {
    if (presentationKey === 'tower-fuel') return TOWER_VFX.fuel.projectile;
    if (presentationKey === 'tower-gatling') {
      return TOWER_VFX.gatling.projectile;
    }
    return undefined;
  }

  private impactFrames(presentationKey: string): readonly string[] | undefined {
    if (presentationKey === 'tower-fuel') return TOWER_VFX.fuel.impact;
    if (presentationKey === 'tower-gatling') return TOWER_VFX.gatling.impact;
    return undefined;
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    const drag = this.drag;
    if (!drag) return;
    if (pointer.id !== drag.pointerId) return;
    const position = this.getPointerPosition(pointer);
    if (drag.phase === 'pending') {
      if (
        Math.hypot(position.x - drag.startX, position.y - drag.startY) >
        POINTER_DRAG_THRESHOLD
      ) {
        drag.pressTimer?.remove(false);
        drag.pressTimer = null;
        if (!this.beginTowerDrag(drag)) return;
        drag.currentX = position.x + drag.pointerOffsetX;
        drag.currentY = position.y + drag.pointerOffsetY;
        this.updateDraggedView(drag);
      }
      return;
    }
    if (drag.phase !== 'dragging') return;
    drag.currentX = position.x + drag.pointerOffsetX;
    drag.currentY = position.y + drag.pointerOffsetY;
    this.updateDraggedView(drag);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.drag) return;
    if (pointer.button !== 0) return;
    const position = this.getPointerPosition(pointer);
    const spot = this.options.content.map.buildSpots.find(
      (entry) =>
        Math.hypot(entry.x - position.x, entry.y - position.y) <= entry.radius,
    );
    if (spot) {
      const towerId = this.towerBySpotId.get(spot.id);
      if (towerId && this.towerViews.has(towerId)) {
        this.startTowerPress(towerId, pointer.id, position);
        return;
      }
      this.options.onBuildSpotSelected(spot.id);
      return;
    }
    const tower = this.findTowerAt(position);
    if (tower) {
      this.startTowerPress(tower[0], pointer.id, position);
      return;
    }
    this.options.onSelectionDismissed();
  }

  private startTowerPress(
    towerId: TowerSnapshot['id'],
    pointerId: number,
    position: Point,
  ): void {
    const tower = this.currentSnapshot?.towers.find(
      (entry) => entry.id === towerId,
    );
    if (!tower) return;
    const drag: TowerDrag = {
      towerId,
      pointerId,
      originSpotId: tower.spotId,
      originX: tower.x,
      originY: tower.y,
      startX: position.x,
      startY: position.y,
      currentX: tower.x,
      currentY: tower.y,
      pointerOffsetX: tower.x - position.x,
      pointerOffsetY: tower.y - position.y,
      range: tower.range,
      resumeSpeed: this.currentSpeed,
      pressTimer: null,
      phase: 'pending',
    };
    drag.pressTimer = this.options.scene.time.delayedCall(
      LONG_PRESS_DURATION_MS,
      () => this.beginTowerDrag(drag),
    );
    this.drag = drag;
  }

  private beginTowerDrag(drag: TowerDrag): boolean {
    if (this.drag !== drag || drag.phase !== 'pending') return false;
    drag.pressTimer = null;
    const snapshot = this.currentSnapshot;
    const tower = snapshot?.towers.find((entry) => entry.id === drag.towerId);
    if (!snapshot || !tower) return false;
    if (tower.moveReadyAtMs > snapshot.timeMs) {
      drag.phase = 'blocked';
      this.showFloatingNotice('迁移冷却中', tower.x, tower.y - 88);
      return false;
    }

    drag.phase = 'dragging';
    drag.originX = tower.x;
    drag.originY = tower.y;
    drag.currentX = tower.x;
    drag.currentY = tower.y;
    this.dragGhost = this.createTowerActor(tower, tower.x, tower.y);
    this.dragGhost.root.setAlpha(0.3).setDepth(tower.y + 29);
    this.options.onSelectionDismissed();
    this.currentSpeed = 0;
    this.options.onBattleSpeedChange(0);
    this.syncBuildSpots(snapshot);
    this.syncTowerRange(snapshot);
    return true;
  }

  private updateDraggedView(drag: TowerDrag): void {
    const view = this.towerViews.get(drag.towerId);
    if (!view) return;
    view.root
      .setPosition(drag.currentX, drag.currentY)
      .setDepth(drag.currentY + 30);
    const tower = this.currentSnapshot?.towers.find(
      (entry) => entry.id === drag.towerId,
    );
    const bar = this.towerCooldownBars.get(drag.towerId);
    if (tower && bar) {
      this.updateTowerCooldownBar(tower, bar, drag.currentX, drag.currentY);
    }
    if (this.currentSnapshot) {
      this.syncBuildSpots(this.currentSnapshot);
      this.syncTowerRange(this.currentSnapshot);
    }
  }

  private isLegalDestination(
    drag: TowerDrag,
    destination:
      | Readonly<{
          id: string;
          towerId: TowerSnapshot['id'] | null;
          blockedUntilMs: number;
        }>
      | undefined,
  ): boolean {
    return Boolean(
      destination &&
      destination.id !== drag.originSpotId &&
      !destination.towerId &&
      (this.currentSnapshot?.timeMs ?? 0) >= destination.blockedUntilMs,
    );
  }

  private showFloatingNotice(text: string, x: number, y: number): void {
    const notice = this.options.scene.add
      .text(x, y, text, {
        color: '#fff3a1',
        fontFamily: 'Microsoft YaHei, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
        stroke: '#3a1d0b',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(y + 90);
    this.options.scene.tweens.add({
      targets: notice,
      y: y - 44,
      alpha: 0,
      duration: 900,
      ease: 'Cubic.easeOut',
      onComplete: () => notice.destroy(),
    });
  }

  private findTowerAt(
    position: Point,
  ): [TowerSnapshot['id'], TowerView] | undefined {
    return [...this.towerViews.entries()]
      .filter(([, view]) => {
        const bounds = view.body.getBounds();
        return (
          bounds.contains(position.x, position.y) ||
          Math.hypot(view.root.x - position.x, view.root.y - position.y) <= 42
        );
      })
      .sort(
        ([, left], [, right]) =>
          Math.hypot(left.root.x - position.x, left.root.y - position.y) -
          Math.hypot(right.root.x - position.x, right.root.y - position.y),
      )[0];
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    const drag = this.drag;
    if (!drag || pointer.id !== drag.pointerId) return;
    this.drag = null;
    drag.pressTimer?.remove(false);
    drag.pressTimer = null;
    if (drag.phase === 'pending') {
      this.options.onTowerSelected(drag.towerId);
      return;
    }
    if (drag.phase !== 'dragging') return;

    const position = this.getPointerPosition(pointer);
    drag.currentX = position.x + drag.pointerOffsetX;
    drag.currentY = position.y + drag.pointerOffsetY;
    const destination = this.options.content.map.buildSpots.find(
      (spot) =>
        Math.hypot(spot.x - position.x, spot.y - position.y) <= spot.radius,
    );
    const destinationState = destination
      ? this.currentSnapshot?.buildSpots.find(
          (spot) => spot.id === destination.id,
        )
      : undefined;
    const isLegal = this.isLegalDestination(drag, destinationState);
    const view = this.towerViews.get(drag.towerId);
    if (view) {
      view.root
        .setPosition(
          isLegal && destination ? destination.x : drag.originX,
          isLegal && destination ? destination.y : drag.originY,
        )
        .setDepth((isLegal && destination ? destination.y : drag.originY) + 30);
    }
    const tower = this.currentSnapshot?.towers.find(
      (entry) => entry.id === drag.towerId,
    );
    const bar = this.towerCooldownBars.get(drag.towerId);
    if (tower && bar) {
      this.updateTowerCooldownBar(
        tower,
        bar,
        isLegal && destination ? destination.x : drag.originX,
        isLegal && destination ? destination.y : drag.originY,
      );
    }
    this.dragGhost?.destroy();
    this.dragGhost = null;
    for (const ring of this.spotRings.values()) ring.setVisible(false);
    if (isLegal && destination) {
      this.options.onTowerMove(drag.towerId, destination.id);
    }
    this.currentSpeed = drag.resumeSpeed;
    this.options.onBattleSpeedChange(drag.resumeSpeed);
  }

  private onPointerUpOutside(pointer: Phaser.Input.Pointer): void {
    const drag = this.drag;
    if (!drag || pointer.id !== drag.pointerId) return;
    if (drag.phase !== 'dragging') {
      drag.pressTimer?.remove(false);
      this.drag = null;
      return;
    }
    this.onPointerUp(pointer);
  }

  private showProjectile(
    event: Extract<DomainEvent, { type: 'projectileLaunched' }>,
  ): void {
    if (!event.targetId) return;
    const target = this.enemyViews.get(event.targetId)?.body;
    if (!target) return;
    const baseTargetX = target.x;
    const baseTargetY = target.y;
    const originY =
      event.origin.y +
      (event.source === 'weapon'
        ? LOWER_BATTLEFIELD_Y_OFFSET + PLAYER_ADDITIONAL_Y_OFFSET
        : 0);
    const baseAngle = Math.atan2(
      baseTargetY - originY,
      baseTargetX - event.origin.x,
    );
    const projectileCount = Math.max(1, event.projectileCount ?? 1);
    const projectileIndex = Math.min(
      projectileCount - 1,
      Math.max(0, event.projectileIndex ?? 0),
    );
    const spreadAngle =
      ((projectileIndex - (projectileCount - 1) / 2) *
        (event.spreadDeg ?? 0) *
        Math.PI) /
      180;
    const projectileAngle = baseAngle + spreadAngle;
    const targetDistance = Math.hypot(
      baseTargetX - event.origin.x,
      baseTargetY - originY,
    );
    const targetX = event.origin.x + Math.cos(projectileAngle) * targetDistance;
    const targetY = originY + Math.sin(projectileAngle) * targetDistance;
    const towerFrames = this.projectileFrames(event.presentationKey);
    const projectileTexture =
      towerFrames?.[0] ??
      (event.projectileKey?.startsWith('/assets/')
        ? event.projectileKey
        : null);
    const projectile = projectileTexture
      ? this.options.scene.add
          .image(event.origin.x, originY, projectileTexture)
          .setDisplaySize(
            event.source === 'weapon' ? 84 : 72,
            event.source === 'weapon' ? 48 : 24,
          )
          .setRotation(Math.atan2(targetY - originY, targetX - event.origin.x))
          .setDepth(1800)
      : this.options.scene.add
          .ellipse(
            event.origin.x,
            originY,
            8,
            18,
            Number.parseInt(event.color.slice(1), 16),
            1,
          )
          .setStrokeStyle(2, 0xfff6c1, 0.9)
          .setRotation(
            Math.atan2(targetY - originY, targetX - event.origin.x) +
              Math.PI / 2,
          )
          .setDepth(1800);
    const projectileAnimation = towerFrames
      ? {
          image: projectile as Phaser.GameObjects.Image,
          tween: this.animateFrames(
            projectile as Phaser.GameObjects.Image,
            towerFrames,
            80,
            true,
          ),
        }
      : null;
    const duration = Math.max(70, Math.min(event.travelMs, 900));
    if (event.trajectory === 'ballistic') {
      this.options.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration,
        ease: 'Linear',
        onUpdate: (tween) => {
          const progress = tween.getValue() ?? 0;
          const arc = Math.sin(progress * Math.PI) * 70;
          projectile.setPosition(
            event.origin.x + (targetX - event.origin.x) * progress,
            originY + (targetY - originY) * progress - arc,
          );
        },
        onComplete: () => {
          if (projectileAnimation) this.destroyAnimatedVfx(projectileAnimation);
          else projectile.destroy();
        },
      });
      return;
    }
    this.options.scene.tweens.add({
      targets: projectile,
      x: targetX,
      y: targetY,
      duration,
      ease: 'Linear',
      onComplete: () => {
        if (projectileAnimation) this.destroyAnimatedVfx(projectileAnimation);
        else projectile.destroy();
      },
    });
  }

  private showProjectileImpact(
    event: Extract<DomainEvent, { type: 'projectileImpact' }>,
  ): void {
    if (event.presentationKey === 'tower-lightning') {
      const warningId = event.projectileId ?? event.castId;
      if (warningId !== undefined) {
        const warning = this.lightningWarnings.get(warningId);
        if (warning) {
          this.destroyLightningWarning(warning);
          this.lightningWarnings.delete(warningId);
        }
      }
      const bolt = this.createAnimatedVfx(
        event.x,
        (60 + event.y) / 2,
        TOWER_VFX.lightning.bolt,
        150,
        Math.max(120, event.y - 60),
        event.y + 90,
        false,
      );
      this.options.scene.tweens.add({
        targets: bolt.image,
        alpha: 0,
        duration: 360,
        onComplete: () => this.destroyAnimatedVfx(bolt),
      });
      return;
    }

    const frames = this.impactFrames(event.presentationKey);
    if (!frames) return;
    const impact = this.createAnimatedVfx(
      event.x,
      event.y,
      frames,
      event.presentationKey === 'tower-fuel' ? 250 : 150,
      event.presentationKey === 'tower-fuel' ? 250 : 150,
      event.y + 91,
      false,
    );
    this.options.scene.tweens.add({
      targets: impact.image,
      alpha: 0,
      duration: event.presentationKey === 'tower-fuel' ? 420 : 300,
      onComplete: () => this.destroyAnimatedVfx(impact),
    });
  }

  private showDelayedPositionWarning(
    event: Extract<DomainEvent, { type: 'delayedPositionLocked' }>,
  ): void {
    if (event.presentationKey !== 'tower-lightning') return;
    const warningId = event.projectileId ?? event.castId;
    if (warningId === undefined) return;

    const previous = this.lightningWarnings.get(warningId);
    if (previous) this.destroyLightningWarning(previous);
    const skill = this.options.content.skillById.get(event.skillId);
    const radius = skill?.area?.radius ?? 180;
    const baseDepth = Math.max(1, event.y - 80);
    const ring = this.options.scene.add
      .image(event.x, event.y, TOWER_VFX.lightning.warningRing[0])
      .setDisplaySize(radius * 2, radius * 2)
      .setDepth(baseDepth + 1);
    const fill = this.options.scene.add
      .image(event.x, event.y, TOWER_VFX.lightning.warningFill[0])
      .setDisplaySize(radius * 2, radius * 2)
      .setScale(0.02)
      .setDepth(baseDepth);
    const fillTween = this.options.scene.tweens.add({
      targets: fill,
      scale: 1,
      duration: Math.max(1, event.delayMs / Math.max(0.05, this.currentSpeed)),
      ease: 'Linear',
    });
    this.effectTweens.add(fillTween);
    const warning: LightningWarning = {
      ring,
      fill,
      fillTween,
    };
    this.lightningWarnings.set(warningId, warning);
  }

  private destroyLightningWarning(warning: LightningWarning): void {
    this.options.scene.tweens.killTweensOf(warning.ring);
    this.options.scene.tweens.killTweensOf(warning.fill);
    warning.fillTween.stop();
    this.effectTweens.delete(warning.fillTween);
    warning.ring.destroy();
    warning.fill.destroy();
  }

  private shakeWall(): void {
    const { scene } = this.options;
    scene.tweens.killTweensOf(this.wall);
    this.wall.setX(this.wallBaseX);
    scene.tweens.add({
      targets: this.wall,
      x: this.wallBaseX + 10,
      duration: 45,
      yoyo: true,
      repeat: 1,
      onComplete: () => this.wall.setX(this.wallBaseX),
    });
  }

  private getPointerPosition(pointer: Phaser.Input.Pointer): Point {
    pointer.updateWorldPoint(pointer.camera ?? this.options.scene.cameras.main);
    return {
      x: pointer.worldX,
      y: pointer.worldY,
    };
  }
}
