import Phaser from 'phaser';

import {
  loadTowerLabContent,
  type TowerLabContent,
} from '../../content/loadTowerLabContent';
import {
  TowerLabBridge,
  type TowerLabAction,
  type TowerLabCommand,
  type TowerLabEffect,
  type TowerLabSnapshot,
  type TowerLabTowerId,
} from '../bridge/TowerLabBridge';
import {
  TowerActor,
  type TowerDirectionalPresentation,
} from '../presentation/TowerActor';
import {
  ARCANE_ACTION_DURATION_MS,
  ARCANE_DIRECTIONAL_PRESENTATION,
  CHANNELER_ACTION_DURATION_MS,
  CHANNELER_DIRECTIONAL_PRESENTATION,
  DWARF_ACTION_DURATION_MS,
  DWARF_DIRECTIONAL_PRESENTATION,
  FLAMESPITTER_ACTION_DURATION_MS,
  FLAMESPITTER_DIRECTIONAL_PRESENTATION,
  FLAMESPITTER_TEXTURES,
  RESEARCH_DIRECTIONAL_TEXTURES,
  STARGAZER_ACTION_DURATION_MS,
  STARGAZER_DIRECTIONAL_PRESENTATION,
} from './towerLabResearchAssets';
import { TOWER_VFX, TOWER_VFX_TEXTURES } from '../presentation/towerVfxAssets';

export const TOWER_LAB_BRIDGE_KEY = 'tower-lab-bridge';
export const TOWER_LAB_WIDTH = 960;
export const TOWER_LAB_HEIGHT = 720;

const TOWER_POSITION = { x: 350, y: 385 };
const TARGET_START = { x: 690, y: 385 };
const STAGE_PADDING = 64;
const AIM_TOWER_IDS = new Set<TowerLabTowerId>([
  'tower.gatling',
  'tower.fuel',
]);

type Position = { x: number; y: number };
type MotionObject = Phaser.GameObjects.Image;

export class TowerLabScene extends Phaser.Scene {
  private bridge: TowerLabBridge | null = null;
  private content: TowerLabContent | null = null;
  private actor: TowerActor | null = null;
  private targetHit: Phaser.GameObjects.Arc | null = null;
  private targetRing: Phaser.GameObjects.Arc | null = null;
  private targetLine: Phaser.GameObjects.Graphics | null = null;
  private rangeRing: Phaser.GameObjects.Arc | null = null;
  private statusText: Phaser.GameObjects.Text | null = null;
  private selectedTowerId: TowerLabTowerId = 'tower.gatling';
  private action: TowerLabAction = 'idle';
  private loop = false;
  private playback = 1;
  private effect: TowerLabEffect = 'none';
  private angleDeg = 0;
  private targetAngleDeg = 0;
  private trackTarget = true;
  private lastEvent = '就绪';
  private readonly effectObjects = new Set<Phaser.GameObjects.GameObject>();
  private readonly effectTweens = new Set<Phaser.Tweens.Tween>();
  private readonly effectTimers = new Set<Phaser.Time.TimerEvent>();
  private nextPublishAt = 0;

  constructor() {
    super('TowerLabScene');
  }

  preload(): void {
    this.content = loadTowerLabContent();
    const textureKeys = new Set<string>([
      ...FLAMESPITTER_TEXTURES,
      ...RESEARCH_DIRECTIONAL_TEXTURES,
    ]);
    for (const tower of this.content.towers) {
      textureKeys.add(tower.presentation.texture);
      for (const texture of tower.presentation.actionTextures) {
        textureKeys.add(texture);
      }
    }
    for (const skill of this.content.skills) {
      if (skill.presentation.projectileKey?.startsWith('/assets/')) {
        textureKeys.add(skill.presentation.projectileKey);
      }
    }
    for (const texture of TOWER_VFX_TEXTURES) textureKeys.add(texture);
    for (const texture of textureKeys) this.load.image(texture, texture);
  }

  create(): void {
    this.bridge = this.registry.get(TOWER_LAB_BRIDGE_KEY) as TowerLabBridge;
    if (!this.content || !this.bridge) {
      throw new Error('塔动作实验室缺少内容或 Bridge');
    }
    this.createStage();
    this.createTarget();
    this.loadTower(this.selectedTowerId);
    this.bridge.bindCommandSink((command) => this.handleCommand(command));
    this.publishSnapshot(true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
  }

  update(time: number): void {
    if (!this.actor || !this.bridge) return;
    this.updateTargetLine();
    if (time >= this.nextPublishAt) {
      this.publishSnapshot(false);
      this.nextPublishAt = time + 100;
    }
  }

  private createStage(): void {
    const background = this.add.graphics().setDepth(0);
    background.fillStyle(0x0b1d19, 1);
    background.fillRect(0, 0, TOWER_LAB_WIDTH, TOWER_LAB_HEIGHT);
    background.fillStyle(0x102b24, 1);
    background.fillRect(32, 32, TOWER_LAB_WIDTH - 64, TOWER_LAB_HEIGHT - 64);
    background.lineStyle(1, 0x2c5c4d, 0.35);
    for (let x = STAGE_PADDING; x <= TOWER_LAB_WIDTH - STAGE_PADDING; x += 48) {
      background.lineBetween(
        x,
        STAGE_PADDING,
        x,
        TOWER_LAB_HEIGHT - STAGE_PADDING,
      );
    }
    for (
      let y = STAGE_PADDING;
      y <= TOWER_LAB_HEIGHT - STAGE_PADDING;
      y += 48
    ) {
      background.lineBetween(
        STAGE_PADDING,
        y,
        TOWER_LAB_WIDTH - STAGE_PADDING,
        y,
      );
    }
    background.lineStyle(2, 0xa6ce83, 0.3);
    background.strokeRect(32, 32, TOWER_LAB_WIDTH - 64, TOWER_LAB_HEIGHT - 64);

    this.add
      .text(62, 55, 'TOWER MOTION LAB', {
        color: '#d9efbf',
        fontFamily: 'Microsoft YaHei, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
      })
      .setDepth(20);
    this.add
      .text(62, 81, '拖动红色目标点；舞台只显示表现，不运行战斗规则', {
        color: '#8fb6a2',
        fontFamily: 'Microsoft YaHei, sans-serif',
        fontSize: '12px',
      })
      .setDepth(20);
    this.statusText = this.add
      .text(62, TOWER_LAB_HEIGHT - 58, '', {
        color: '#f5df8b',
        fontFamily: 'Consolas, Microsoft YaHei, monospace',
        fontSize: '12px',
      })
      .setDepth(20);
  }

  private createTarget(): void {
    this.targetRing = this.add
      .circle(TARGET_START.x, TARGET_START.y, 38, 0x491f2c, 0.45)
      .setStrokeStyle(2, 0xff8e8e, 0.95)
      .setDepth(9);
    this.targetHit = this.add
      .circle(TARGET_START.x, TARGET_START.y, 22, 0xf66f7b, 0.85)
      .setStrokeStyle(3, 0xfff1c1, 0.95)
      .setDepth(10)
      .setInteractive({ draggable: true, useHandCursor: true });
    this.input.setDraggable(this.targetHit);
    this.targetHit.on(
      'drag',
      (_pointer: Phaser.Input.Pointer, x: number, y: number) => {
        if (!this.targetHit || !this.targetRing) return;
        const next = this.clampPosition({ x, y });
        this.targetHit.setPosition(next.x, next.y);
        this.targetRing.setPosition(next.x, next.y);
        this.updateTargetAngle();
        this.lastEvent = `目标移动到 ${Math.round(next.x)},${Math.round(next.y)}`;
      },
    );
    this.add
      .text(TARGET_START.x + 30, TARGET_START.y - 9, 'TARGET', {
        color: '#ffb2ad',
        fontFamily: 'Consolas, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
      })
      .setDepth(20);
  }

  private loadTower(towerId: TowerLabTowerId): void {
    if (!this.content) return;
    const definition = this.content.towerById.get(towerId);
    if (!definition) return;
    this.clearEffects();
    this.actor?.destroy();
    this.selectedTowerId = towerId;
    this.action = 'idle';
    this.trackTarget = this.usesTargetAim(towerId);
    this.angleDeg = 0;
    this.effect = 'none';
    const presentationByTowerId: Partial<
      Record<TowerLabTowerId, TowerDirectionalPresentation>
    > = {
      'tower.fuel': FLAMESPITTER_DIRECTIONAL_PRESENTATION,
      'tower.gatling': DWARF_DIRECTIONAL_PRESENTATION,
      'tower.ice': STARGAZER_DIRECTIONAL_PRESENTATION,
      'tower.lightning': ARCANE_DIRECTIONAL_PRESENTATION,
      'tower.quantum': CHANNELER_DIRECTIONAL_PRESENTATION,
    };
    this.actor = new TowerActor({
      scene: this,
      definition,
      x: TOWER_POSITION.x,
      y: TOWER_POSITION.y,
      directionalPresentation: presentationByTowerId[towerId],
    });
    this.actor.root.setDepth(12);
    this.rangeRing?.destroy();
    this.rangeRing = this.createRangeRing(definition);
    this.updateTargetAngle();
    this.lastEvent = `已载入 ${definition.name}`;
  }

  private createRangeRing(
    definition: TowerLabContent['towers'][number],
  ): Phaser.GameObjects.Arc {
    const skill = this.content?.skillById.get(definition.skillIds[0] ?? '');
    const configuredRange = skill?.targeting.range;
    const radius =
      typeof configuredRange === 'number'
        ? Math.min(300, Math.max(120, configuredRange * 0.65))
        : 280;
    return this.add
      .circle(TOWER_POSITION.x, TOWER_POSITION.y, radius, 0x8bd6aa, 0.04)
      .setStrokeStyle(1, 0x8bd6aa, 0.42)
      .setDepth(5);
  }

  private handleCommand(command: TowerLabCommand): void {
    switch (command.type) {
      case 'selectTower':
        this.loadTower(command.towerId);
        break;
      case 'setAngle':
        if (!this.usesTargetAim()) {
          this.trackTarget = false;
          this.angleDeg = 0;
          this.applyAim();
          this.lastEvent = '该塔固定方向，仅播放攻击动作';
          break;
        }
        this.trackTarget = false;
        this.angleDeg = this.normalizeDegrees(command.angleDeg);
        this.applyAim();
        this.lastEvent = `手动转向 ${Math.round(this.angleDeg)}°`;
        break;
      case 'setFrame':
        this.actor?.setFrame(command.frame);
        this.action = 'attack';
        this.loop = false;
        this.lastEvent = `定位动作帧 ${command.frame + 1}`;
        break;
      case 'setAction':
        this.action = command.action;
        if (command.action === 'attack') {
          this.actor?.playAction({
            durationMs: this.getActionDurationMs() / this.playback,
            loop: this.loop,
          });
        } else {
          this.actor?.setIdleFrame();
        }
        this.lastEvent =
          command.action === 'attack' ? '播放攻击动作' : '回到待机帧';
        break;
      case 'setLoop':
        this.loop = command.loop;
        if (this.action === 'attack') {
          this.actor?.playAction({
            durationMs: this.getActionDurationMs() / this.playback,
            loop: this.loop,
          });
        }
        this.lastEvent = this.loop ? '动作循环开启' : '动作循环关闭';
        break;
      case 'setPlayback':
        this.playback = Math.max(0.25, Math.min(2, command.playback));
        if (this.action === 'attack') {
          this.actor?.playAction({
            durationMs: this.getActionDurationMs() / this.playback,
            loop: this.loop,
          });
        }
        this.lastEvent = `播放速度 ${this.playback}x`;
        break;
      case 'setEffect':
        this.effect = command.effect;
        this.lastEvent = `选择特效：${this.effectLabel(command.effect)}`;
        break;
      case 'triggerEffect':
        this.triggerEffect(command.effect);
        break;
      case 'setTrackTarget':
        this.trackTarget = this.usesTargetAim() && command.track;
        if (this.trackTarget) this.applyAim();
        this.lastEvent = this.trackTarget ? '目标跟踪开启' : '目标跟踪关闭';
        break;
      case 'reset':
        this.resetLab();
        break;
    }
    this.publishSnapshot(true);
  }

  private triggerEffect(effect: TowerLabEffect): void {
    if (!this.actor || !this.content) return;
    const selectedEffect = effect === 'none' ? this.effect : effect;
    if (selectedEffect === 'none') return;
    if (selectedEffect === 'full') {
      this.action = 'attack';
      this.actor.playAction({
        durationMs: this.getActionDurationMs() / this.playback,
        loop: this.loop,
      });
      this.playTowerEffect();
    } else if (selectedEffect === 'projectile') {
      this.playProjectile();
    } else if (selectedEffect === 'area') {
      this.playAreaEffect();
    }
    this.effect = selectedEffect;
    this.lastEvent = `触发：${this.effectLabel(selectedEffect)}`;
  }

  private playTowerEffect(): void {
    const definition = this.content?.towerById.get(this.selectedTowerId);
    if (!definition) return;
    const tags = new Set(definition.tags);
    if (tags.has('projectile')) this.playProjectile();
    if (tags.has('instant')) this.playAreaEffect();
    if (tags.has('delayed')) this.playLightningEffect();
    if (tags.has('control')) this.playQuantumEffect();
  }

  private playProjectile(): void {
    const skill = this.getSelectedSkill();
    const target = this.getTargetPosition();
    const origin = this.getMuzzlePosition();
    const projectileFrames =
      this.selectedTowerId === 'tower.fuel'
        ? TOWER_VFX.fuel.projectile
        : TOWER_VFX.gatling.projectile;
    const projectile: MotionObject = this.add
      .image(origin.x, origin.y, projectileFrames[0])
      .setDisplaySize(68, 24);
    projectile.setRotation(
      Math.atan2(target.y - origin.y, target.x - origin.x),
    );
    projectile.setDepth(18);
    this.effectObjects.add(projectile);
    this.animateFrames(projectile, projectileFrames, 90 / this.playback, false);
    const start = { ...origin };
    const isBallistic = skill?.tags.includes('ballistic') ?? false;
    const duration = (isBallistic ? 850 : 520) / this.playback;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration,
      ease: 'Linear',
      onUpdate: (tween) => {
        const progress = tween.getValue() ?? 0;
        const arc = isBallistic ? Math.sin(progress * Math.PI) * 120 : 0;
        projectile.setPosition(
          start.x + (target.x - start.x) * progress,
          start.y + (target.y - start.y) * progress - arc,
        );
      },
      onComplete: () => {
        this.destroyEffect(projectile);
        if (this.getSelectedTower()?.tags.includes('area')) {
          this.playAreaEffect();
        }
        this.flashImpact(target);
      },
    });
  }

  private playAreaEffect(): void {
    const skill = this.getSelectedSkill();
    if (!skill?.area) return;
    const center = this.getSelectedTower()?.tags.includes('instant')
      ? TOWER_POSITION
      : this.getTargetPosition();
    const radius = skill.area.radius;
    const frames =
      this.selectedTowerId === 'tower.fuel'
        ? TOWER_VFX.fuel.groundFire
        : TOWER_VFX.ice.area;
    const area = this.add
      .image(center.x, center.y, frames[0])
      .setDisplaySize(radius * 2.4, radius * 2.4)
      .setDepth(7);
    this.effectObjects.add(area);
    const isGroundFire = this.selectedTowerId === 'tower.fuel';
    this.animateFrames(area, frames, 110 / this.playback, isGroundFire);
    if (isGroundFire) {
      const timer = this.time.delayedCall(3000 / this.playback, () => {
        this.effectTimers.delete(timer);
        this.destroyEffect(area);
      });
      this.effectTimers.add(timer);
    } else {
      const timer = this.time.delayedCall(560 / this.playback, () => {
        this.effectTimers.delete(timer);
        this.destroyEffect(area);
      });
      this.effectTimers.add(timer);
    }
  }

  private playLightningEffect(): void {
    const target = this.getTargetPosition();
    const skill = this.getSelectedSkill();
    if (!skill?.area || skill.delivery.kind !== 'delayed-position') return;
    const radius = skill.area.radius;
    const warningDuration = skill.delivery.delayMs / this.playback;
    const ring = this.add
      .image(target.x, target.y, TOWER_VFX.lightning.warningRing[0])
      .setDisplaySize(radius * 2, radius * 2)
      .setDepth(6);
    const fill = this.add
      .image(target.x, target.y, TOWER_VFX.lightning.warningFill[0])
      .setDisplaySize(radius * 2, radius * 2)
      .setScale(0.02)
      .setDepth(5);
    this.effectObjects.add(ring);
    this.effectObjects.add(fill);
    const fillTween = this.tweens.add({
      targets: fill,
      scale: 1,
      duration: warningDuration,
      ease: 'Linear',
    });
    this.effectTweens.add(fillTween);
    const timer = this.time.delayedCall(warningDuration, () => {
      this.effectTimers.delete(timer);
      this.effectTweens.delete(fillTween);
      fillTween.stop();
      this.destroyEffect(ring);
      this.destroyEffect(fill);
      this.playLightningStrike(target);
    });
    this.effectTimers.add(timer);
  }

  private playLightningStrike(target: Position): void {
    const bolt = this.add
      .image(target.x, (60 + target.y) / 2, TOWER_VFX.lightning.bolt[0])
      .setDisplaySize(150, Math.max(120, target.y - 60))
      .setDepth(19);
    this.effectObjects.add(bolt);
    this.animateFrames(
      bolt,
      TOWER_VFX.lightning.bolt,
      70 / this.playback,
      false,
      () => {
        this.destroyEffect(bolt);
      },
    );
  }

  private playQuantumEffect(): void {
    const target = this.getTargetPosition();
    const distance = Math.hypot(
      target.x - TOWER_POSITION.x,
      target.y - TOWER_POSITION.y,
    );
    const angle = Math.atan2(
      target.y - TOWER_POSITION.y,
      target.x - TOWER_POSITION.x,
    );
    const tether = this.add
      .image(
        (TOWER_POSITION.x + target.x) / 2,
        (TOWER_POSITION.y + target.y) / 2,
        TOWER_VFX.quantum.tether[0],
      )
      .setDisplaySize(distance, 72)
      .setRotation(angle)
      .setDepth(16);
    const field = this.add
      .image(TOWER_POSITION.x, TOWER_POSITION.y, TOWER_VFX.quantum.field[0])
      .setDisplaySize(360, 360)
      .setDepth(17);
    this.effectObjects.add(tether);
    this.effectObjects.add(field);
    this.animateFrames(tether, TOWER_VFX.quantum.tether, 110, true);
    this.animateFrames(field, TOWER_VFX.quantum.field, 150, true);
    const timer = this.time.delayedCall(5000 / this.playback, () => {
      this.effectTimers.delete(timer);
      this.destroyEffect(tether);
      this.destroyEffect(field);
    });
    this.effectTimers.add(timer);
  }

  private flashImpact(position: Position): void {
    const frames =
      this.selectedTowerId === 'tower.fuel'
        ? TOWER_VFX.fuel.impact
        : TOWER_VFX.gatling.impact;
    const impact = this.add
      .image(position.x, position.y, frames[0])
      .setDisplaySize(230, 230)
      .setDepth(20);
    this.effectObjects.add(impact);
    this.animateFrames(impact, frames, 55 / this.playback, false, () => {
      this.destroyEffect(impact);
    });
  }

  private updateTargetAngle(): void {
    if (!this.actor || !this.targetHit) return;
    const target = this.getTargetPosition();
    const radians = Math.atan2(
      target.y - this.actor.root.y,
      target.x - this.actor.root.x,
    );
    this.targetAngleDeg = this.normalizeDegrees((radians * 180) / Math.PI);
    if (this.trackTarget) {
      this.angleDeg = this.targetAngleDeg;
      this.applyAim();
    }
  }

  private applyAim(): void {
    if (!this.actor) return;
    this.actor.setAimAngle((this.angleDeg * Math.PI) / 180);
  }

  private updateTargetLine(): void {
    if (!this.actor || !this.targetHit) return;
    if (!this.targetLine) this.targetLine = this.add.graphics().setDepth(6);
    this.targetLine.clear();
    this.targetLine.lineStyle(2, 0xf08e8e, 0.46);
    this.targetLine.lineBetween(
      this.actor.root.x,
      this.actor.root.y,
      this.targetHit.x,
      this.targetHit.y,
    );
    this.updateTargetAngle();
  }

  private publishSnapshot(force: boolean): void {
    if (!this.bridge || !this.content || !this.actor) return;
    if (!force && this.time.now < this.nextPublishAt) return;
    const definition = this.getSelectedTower();
    if (!definition) return;
    const snapshot: TowerLabSnapshot = {
      selectedTowerId: this.selectedTowerId,
      towerName: definition.name,
      angleDeg: this.normalizeDegrees(
        (this.actor.aimAngleRadians * 180) / Math.PI,
      ),
      targetAngleDeg: this.targetAngleDeg,
      trackTarget: this.trackTarget,
      frame: this.actor.currentFrame,
      frameCount: this.actor.actionTextures.length,
      action: this.action,
      loop: this.loop,
      playback: this.playback,
      effect: this.effect,
      effectCount: this.effectObjects.size,
      assetNote: this.getAssetNote(definition),
      lastEvent: this.lastEvent,
    };
    this.statusText?.setText(
      `${definition.name}  angle ${Math.round(snapshot.angleDeg)}°  target ${Math.round(snapshot.targetAngleDeg)}°  frame ${snapshot.frame + 1}/${snapshot.frameCount}`,
    );
    this.bridge.publishSnapshot(snapshot);
  }

  private resetLab(): void {
    this.clearEffects();
    this.angleDeg = 0;
    this.action = 'idle';
    this.loop = false;
    this.playback = 1;
    this.effect = 'none';
    this.trackTarget = this.usesTargetAim();
    this.actor?.setAimAngle(0).setIdleFrame();
    this.targetHit?.setPosition(TARGET_START.x, TARGET_START.y);
    this.targetRing?.setPosition(TARGET_START.x, TARGET_START.y);
    this.updateTargetAngle();
    this.lastEvent = '实验室已重置';
  }

  private clearEffects(): void {
    for (const timer of this.effectTimers) timer.remove(false);
    for (const tween of this.effectTweens) tween.stop();
    this.effectTimers.clear();
    this.effectTweens.clear();
    for (const object of this.effectObjects) object.destroy();
    this.effectObjects.clear();
  }

  private destroyEffect(object: Phaser.GameObjects.GameObject): void {
    this.effectObjects.delete(object);
    this.tweens.killTweensOf(object);
    object.destroy();
  }

  private animateFrames(
    image: Phaser.GameObjects.Image,
    frames: readonly string[],
    frameDuration: number,
    loop: boolean,
    onComplete?: () => void,
  ): void {
    let frameIndex = 0;
    const tween = this.tweens.addCounter({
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
  }

  private getSelectedTower() {
    return this.content?.towerById.get(this.selectedTowerId);
  }

  private usesTargetAim(towerId = this.selectedTowerId): boolean {
    return AIM_TOWER_IDS.has(towerId);
  }

  private getSelectedSkill() {
    const tower = this.getSelectedTower();
    return tower
      ? this.content?.skillById.get(tower.skillIds[0] ?? '')
      : undefined;
  }

  private getTargetPosition(): Position {
    return {
      x: this.targetHit?.x ?? TARGET_START.x,
      y: this.targetHit?.y ?? TARGET_START.y,
    };
  }

  private getMuzzlePosition(): Position {
    const angle = (this.angleDeg * Math.PI) / 180;
    return {
      x: TOWER_POSITION.x + Math.cos(angle) * 72,
      y: TOWER_POSITION.y + Math.sin(angle) * 72,
    };
  }

  private getAssetNote(definition: TowerLabContent['towers'][number]): string {
    if (definition.id === 'tower.fuel') {
      return '研究样例：固定塔基 + 五方向炮台 + 45 帧原始攻击动作';
    }
    if (definition.id === 'tower.lightning') {
      return '研究样例：奥术法师塔基 + 五层施法动作；仅播放动作，不索敌转向';
    }
    if (definition.id === 'tower.gatling') {
      return '研究样例：矮人炮塔固定塔基 + 五方向炮台动作 + 八方向';
    }
    if (definition.id === 'tower.ice') {
      return '研究样例：精灵观星者塔基 + 正/背面施法动作；仅播放动作，不索敌转向';
    }
    if (definition.id === 'tower.quantum') {
      return '研究样例：诡术魔导师塔基 + 正/背面施法动作；仅播放动作，不索敌转向';
    }
    return definition.tags.includes('projectile')
      ? '方向资源待补：当前为整图旋转诊断'
      : '径向塔：无方向旋转需求';
  }

  private getActionDurationMs(): number {
    if (this.selectedTowerId === 'tower.fuel') {
      return FLAMESPITTER_ACTION_DURATION_MS;
    }
    const durationByTowerId: Record<TowerLabTowerId, number> = {
      'tower.gatling': DWARF_ACTION_DURATION_MS,
      'tower.fuel': FLAMESPITTER_ACTION_DURATION_MS,
      'tower.ice': STARGAZER_ACTION_DURATION_MS,
      'tower.lightning': ARCANE_ACTION_DURATION_MS,
      'tower.quantum': CHANNELER_ACTION_DURATION_MS,
    };
    return durationByTowerId[this.selectedTowerId];
  }

  private effectLabel(effect: TowerLabEffect): string {
    const labels: Record<TowerLabEffect, string> = {
      none: '无',
      full: '完整动作',
      projectile: '弹道',
      area: '范围',
    };
    return labels[effect];
  }

  private clampPosition(position: Position): Position {
    return {
      x: Math.max(
        STAGE_PADDING,
        Math.min(TOWER_LAB_WIDTH - STAGE_PADDING, position.x),
      ),
      y: Math.max(
        STAGE_PADDING,
        Math.min(TOWER_LAB_HEIGHT - STAGE_PADDING, position.y),
      ),
    };
  }

  private normalizeDegrees(degrees: number): number {
    const normalized = degrees % 360;
    return normalized < 0 ? normalized + 360 : normalized;
  }

  private shutdown(): void {
    this.bridge = null;
    this.actor?.destroy();
    this.actor = null;
    this.rangeRing?.destroy();
    this.rangeRing = null;
    this.clearEffects();
  }
}
