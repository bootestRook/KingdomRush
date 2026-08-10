import { type PointerEvent, useEffect, useMemo, useRef, useState } from 'react';

import { GameBridge } from '../game/bridge/GameBridge';
import { createGame } from '../game/bootstrap/createGame';
import type {
  AffixChoiceSummary,
  BattleSpeed,
  BattleSummary,
  TowerEntityId,
} from '../game/simulation/state/BattleState';
import {
  LOWER_BATTLEFIELD_Y_OFFSET,
  PLAYER_ADDITIONAL_Y_OFFSET,
} from '../game/presentation/battleLayout';

const DESIGN_WIDTH = 1080;
const DESIGN_HEIGHT = 1920;
const STAGE_TITLE = '1-1 埃拉西亚荒漠';
const WEAPON_RANGE_HOLD_MS = 450;

const TOWER_INFO: Record<string, { name: string; icon: string }> = {
  'tower.gatling': {
    name: '矮人炮塔',
    icon: '/assets/sprites/towers/research/dwarf-lvl1/icon.png',
  },
  'tower.fuel': {
    name: '燃油塔',
    icon: '/assets/ui/build-wheel/official/fuel/single-1.png',
  },
  'tower.ice': {
    name: '冰封塔',
    icon: '/assets/ui/build-wheel/official/ice/single-1.png',
  },
  'tower.lightning': {
    name: '引雷塔',
    icon: '/assets/ui/build-wheel/official/lightning/single-1.png',
  },
  'tower.quantum': {
    name: '量子塔',
    icon: '/assets/ui/build-wheel/official/quantum/single-1.png',
  },
};

const TOWER_IDS = Object.keys(TOWER_INFO);

export function App() {
  const gameRootRef = useRef<HTMLDivElement>(null);
  const bridge = useMemo(() => new GameBridge(), []);
  const [summary, setSummary] = useState<Readonly<BattleSummary> | null>(null);

  useEffect(() => {
    const gameRoot = gameRootRef.current;
    if (!gameRoot) return;

    const game = createGame(gameRoot, bridge);
    const unsubscribe = bridge.subscribeSummary(setSummary);
    const pauseOnBackground = () => {
      if (document.hidden) bridge.send({ type: 'setBattleSpeed', speed: 0 });
    };
    document.addEventListener('visibilitychange', pauseOnBackground);

    return () => {
      document.removeEventListener('visibilitychange', pauseOnBackground);
      unsubscribe();
      game.destroy(true);
    };
  }, [bridge]);

  return (
    <main id="app-shell">
      <section id="game-frame" aria-label="绿境壁垒游戏区域">
        <div
          id="game-root"
          ref={gameRootRef}
          aria-label="绿境壁垒竖屏塔防战场"
        />
        {summary ? (
          <BattleHud bridge={bridge} summary={summary} />
        ) : (
          <Loading />
        )}
      </section>
    </main>
  );
}

function Loading() {
  return (
    <div className="loading-screen" aria-live="polite">
      <div className="loader-rune" aria-hidden="true">
        ✦
      </div>
      <strong>正在展开战场</strong>
    </div>
  );
}

function BattleHud({
  bridge,
  summary,
}: {
  bridge: GameBridge;
  summary: Readonly<BattleSummary>;
}) {
  const [pauseMenuOpen, setPauseMenuOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [introVisible, setIntroVisible] = useState(true);
  const [sellTowerId, setSellTowerId] = useState<TowerEntityId | null>(null);
  const [weaponRangeVisible, setWeaponRangeVisible] = useState(false);
  const weaponRangePressTimer = useRef<number | null>(null);
  const resumeSpeedRef = useRef<BattleSpeed>(1);
  const waveProgress =
    summary.xpRequired > 0 ? summary.levelXp / summary.xpRequired : 0;
  const manuallyPaused = summary.speed === 0;
  const speedBoostActive = summary.speed === 1.5;
  const selectedBuildSpot = summary.selectedBuildSpotAnchor;
  const selectedTower = summary.selectedTowerAnchor;
  const hasTowerCapacity = summary.builtTowerCount < summary.towerBuildLimit;
  const canBuild = summary.unlockedTowerIds.length > 0 && hasTowerCapacity;
  const towerSlotIds = [
    ...summary.unlockedTowerIds.filter((towerId) => towerId in TOWER_INFO),
    ...TOWER_IDS.filter(
      (towerId) => !summary.unlockedTowerIds.includes(towerId),
    ),
  ].slice(0, 4);
  const unlockedTowers = summary.unlockedTowerIds
    .map((towerId) => {
      const tower = TOWER_INFO[towerId];
      return tower ? { id: towerId, ...tower } : null;
    })
    .filter((tower): tower is { id: string; name: string; icon: string } =>
      Boolean(tower),
    )
    .slice(0, 5);

  useEffect(() => {
    const timer = window.setTimeout(() => setIntroVisible(false), 2_600);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (weaponRangePressTimer.current !== null) {
        window.clearTimeout(weaponRangePressTimer.current);
      }
    };
  }, []);

  const clearWeaponRangeTimer = () => {
    if (weaponRangePressTimer.current === null) return;
    window.clearTimeout(weaponRangePressTimer.current);
    weaponRangePressTimer.current = null;
  };
  const beginWeaponRangePress = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    clearWeaponRangeTimer();
    setWeaponRangeVisible(false);
    event.currentTarget.setPointerCapture(event.pointerId);
    weaponRangePressTimer.current = window.setTimeout(() => {
      setWeaponRangeVisible(true);
      weaponRangePressTimer.current = null;
    }, WEAPON_RANGE_HOLD_MS);
  };
  const endWeaponRangePress = (event: PointerEvent<HTMLDivElement>) => {
    clearWeaponRangeTimer();
    setWeaponRangeVisible(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const resumeBattle = () => {
    bridge.send({ type: 'setBattleSpeed', speed: resumeSpeedRef.current });
    setPauseMenuOpen(false);
  };
  const togglePause = () => {
    if (manuallyPaused) {
      resumeBattle();
      return;
    }
    resumeSpeedRef.current = summary.speed;
    bridge.send({ type: 'setBattleSpeed', speed: 0 });
    setPauseMenuOpen(true);
  };

  const toggleSpeedBoost = () => {
    if (summary.speed === 0 || summary.phase !== 'active') return;
    bridge.send({
      type: 'setBattleSpeed',
      speed: speedBoostActive ? 1 : 1.5,
    });
  };

  return (
    <section id="battle-hud" aria-live="polite">
      {weaponRangeVisible ? <WeaponRangeDisplay summary={summary} /> : null}
      <header className="battle-top-hud">
        <div className="battle-top-left">
          <button
            id="pause-button"
            className="hud-image-button"
            type="button"
            aria-label={manuallyPaused ? '继续战斗' : '暂停游戏'}
            onClick={togglePause}
          >
            <img
              src={
                manuallyPaused
                  ? '/assets/ui/hud/play.svg'
                  : '/assets/ui/hud/pause.svg'
              }
              alt=""
            />
          </button>
          <time
            className="battle-time"
            dateTime={formatBattleTime(summary.timeMs)}
          >
            {formatBattleTime(summary.timeMs)}
          </time>
        </div>
        <div className="stage-title" aria-label="当前关卡">
          {STAGE_TITLE}
        </div>
        <div className="wave-status" data-testid="wave-status">
          <span>波次:</span>
          <strong>
            {String(summary.wave).padStart(2, '0')} / {summary.totalWaves}
          </strong>
        </div>
      </header>

      <section className="experience-hud" aria-label="经验">
        <div className="experience-track">
          <i style={{ width: `${clampProgress(waveProgress)}%` }} />
          <span
            className="experience-level-label"
            data-testid="experience-level"
          >
            {summary.playerLevel}级
          </span>
        </div>
      </section>

      <aside className="left-battle-controls" aria-label="战斗控制">
        <button
          className={`speed-control ${speedBoostActive ? 'active' : ''}`}
          type="button"
          aria-pressed={speedBoostActive}
          aria-label={speedBoostActive ? '关闭1.5倍速' : '开启1.5倍速'}
          disabled={summary.speed === 0 || summary.phase !== 'active'}
          onClick={toggleSpeedBoost}
        >
          <img src="/assets/ui/hud/speed.svg" alt="" />
          <span>×1.5</span>
        </button>
        <button
          className="stats-control"
          type="button"
          aria-label="查看战斗统计"
          onClick={() => setStatsOpen(true)}
        >
          <img src="/assets/ui/hud/stats.svg" alt="" />
        </button>
      </aside>

      <aside className="bd-showcase" aria-label="防御塔BD展示">
        <div
          className="weapon-bd-status"
          data-testid="weapon-bd-status"
          aria-label="长按查看枪械索敌范围"
          onPointerDown={beginWeaponRangePress}
          onPointerUp={endWeaponRangePress}
          onPointerCancel={endWeaponRangePress}
          onContextMenu={(event) => event.preventDefault()}
        >
          <img src="/assets/ui/hud/weapon.svg" alt="枪械" />
          <div className="weapon-bd-copy">
            <strong>{summary.weaponLevel}级</strong>
            <span>
              {summary.ammo}/{summary.magazine}
            </span>
          </div>
        </div>
        <div className="bd-showcase-icons">
          {Array.from({ length: 4 }, (_, slotIndex) => {
            const tower = unlockedTowers[slotIndex];
            return (
              <div
                className="bd-slot"
                key={tower?.id ?? `empty-${slotIndex}`}
                aria-label={tower?.name ?? '空防御塔槽位'}
              >
                {tower ? <img src={tower.icon} alt={tower.name} /> : null}
                {tower ? (
                  <span className="bd-level-badge">
                    {summary.towerLevels[tower.id] ?? 1}级
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
        <span className="bd-capacity" data-testid="tower-capacity">
          塔位 {summary.builtTowerCount} / {summary.towerBuildLimit}
        </span>
      </aside>

      <section
        className="player-status-hud"
        data-testid="wall-status"
        aria-label="城墙生命"
      >
        <div className="player-stat-row">
          <img src="/assets/ui/hud/wall-heart.svg" alt="" />
          <strong>{Math.ceil(summary.wallHp)}</strong>
        </div>
      </section>

      {statsOpen ? (
        <DamageStatsDialog
          summary={summary}
          onClose={() => setStatsOpen(false)}
        />
      ) : null}

      {introVisible && !selectedBuildSpot && !selectedTower ? (
        <div className="toast show">点击石质塔基建造防御塔</div>
      ) : null}

      {selectedBuildSpot ? (
        <section className="build-overlay" aria-label="塔基建造">
          <div
            className="build-callout"
            style={toBuildCalloutStyle(selectedBuildSpot)}
          >
            <small>
              {hasTowerCapacity
                ? canBuild
                  ? '塔基就绪'
                  : '尚未解锁塔型'
                : '防御塔数量已达上限'}
            </small>
            <strong>
              {canBuild ? (
                <>
                  点击以建造
                  <br />
                  防御塔
                </>
              ) : hasTowerCapacity ? (
                '升级后选择“解锁防御塔”'
              ) : (
                '出售防御塔后可继续建造'
              )}
            </strong>
          </div>
          <div
            className="build-wheel-ui"
            style={toAnchorStyle(selectedBuildSpot)}
          >
            <div className="build-wheel-center">
              <img
                className="build-wheel-pointer"
                src="/assets/ui/build-wheel/pointer-hand.png"
                alt=""
              />
              <small>选择塔型</small>
            </div>
            <div className="build-slot-grid">
              {towerSlotIds.map((towerId, slotIndex) => {
                const tower = TOWER_INFO[towerId]!;
                const unlocked = summary.unlockedTowerIds.includes(towerId);
                const disabled = !unlocked || !hasTowerCapacity;
                return (
                  <button
                    key={towerId}
                    type="button"
                    className={`build-slot tower-option ${unlocked && hasTowerCapacity ? 'unlocked' : 'locked'}`}
                    data-slot-index={slotIndex + 1}
                    aria-label={
                      !unlocked
                        ? '未解锁塔型'
                        : hasTowerCapacity
                          ? `建造${tower.name}`
                          : '防御塔数量已达上限'
                    }
                    disabled={disabled}
                    onClick={() =>
                      bridge.send({
                        type: 'buildTower',
                        spotId: summary.selectedBuildSpotId ?? '',
                        towerId,
                      })
                    }
                  >
                    {unlocked ? (
                      <img className="slot-art" src={tower.icon} alt="" />
                    ) : (
                      <span className="slot-icon" aria-hidden="true">
                        🔒
                      </span>
                    )}
                    {unlocked ? (
                      <span className="slot-name">{tower.name}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {selectedTower ? (
        <section
          className="tower-action-panel"
          aria-label="防御塔操作"
          style={toTowerActionStyle(selectedTower)}
        >
          <button
            className="tower-action-option tower-upgrade-button"
            type="button"
            aria-label="升级（预留）"
            disabled
          >
            <img
              className="tower-action-art"
              src="/assets/ui/tower-actions/upgrade.png"
              alt=""
            />
          </button>
          <button
            className="tower-action-option tower-sell-button"
            type="button"
            aria-label="拆除"
            onClick={() => setSellTowerId(summary.selectedTowerId)}
          >
            <img
              className="tower-action-art"
              src="/assets/ui/tower-actions/demolish.png"
              alt=""
            />
          </button>
        </section>
      ) : null}

      {sellTowerId ? (
        <section
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="确认拆除防御塔"
        >
          <section className="pause-card tower-confirm-card">
            <small>防御塔操作</small>
            <h1>拆除防御塔？</h1>
            <p>拆除后将移除当前防御塔，是否继续？</p>
            <button
              className="primary-button"
              type="button"
              onClick={() => {
                bridge.send({ type: 'sellTower', towerId: sellTowerId });
                setSellTowerId(null);
              }}
            >
              确认拆除
            </button>
            <button
              className="ghost-button"
              type="button"
              onClick={() => setSellTowerId(null)}
            >
              取消
            </button>
          </section>
        </section>
      ) : null}

      {summary.levelChoices.length > 0 ? (
        <section
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="选择强化"
        >
          <section className="level-card">
            <div className="skill-banner" aria-hidden="true">
              选择新能力
            </div>
            <h1>选择新能力</h1>
            <div
              className="upgrade-tower-capacity"
              data-testid="upgrade-tower-capacity"
            >
              <span>防御塔</span>
              <strong>
                {summary.builtTowerCount} / {summary.towerBuildLimit}
              </strong>
            </div>
            <div className="upgrade-grid">
              {summary.levelChoices.map((choice) => {
                const presentation = affixPresentation(choice);
                return (
                  <button
                    key={choice.id}
                    type="button"
                    className={`affix-choice upgrade-option rarity-${choice.rarity} kind-${presentation.kind}`}
                    onClick={() =>
                      bridge.send({ type: 'chooseAffix', affixId: choice.id })
                    }
                  >
                    <span className="upgrade-card-head">
                      {presentation.title}
                    </span>
                    <span className="upgrade-icon">
                      {presentation.icon ? (
                        <img src={presentation.icon} alt="" />
                      ) : (
                        <img src="/assets/ui/hud/weapon.svg" alt="" />
                      )}
                    </span>
                    <span className="upgrade-copy">
                      <strong>
                        {choice.targetKind === 'tower-unlock'
                          ? `解锁·${choice.name}`
                          : choice.name}
                      </strong>
                      <small>{choice.description}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </section>
      ) : null}

      {pauseMenuOpen ? (
        <section
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="战斗暂停"
        >
          <section className="pause-card">
            <small>战斗暂停</small>
            <h1>绿境壁垒</h1>
            <p>城墙正在等待你的号令。</p>
            <button
              className="primary-button"
              type="button"
              onClick={resumeBattle}
            >
              继续战斗
            </button>
            <button
              className="ghost-button"
              type="button"
              onClick={() => {
                setPauseMenuOpen(false);
                bridge.send({ type: 'restartBattle' });
              }}
            >
              重新开始
            </button>
          </section>
        </section>
      ) : null}

      {summary.phase === 'victory' || summary.phase === 'defeat' ? (
        <section
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="战斗结算"
        >
          <section
            className={`pause-card ${summary.phase === 'defeat' ? 'danger-card' : ''}`}
          >
            <small>
              {summary.phase === 'victory' ? '战役胜利' : '防线失守'}
            </small>
            <h1>
              {summary.phase === 'victory' ? '壁垒守住了' : '城墙已被攻破'}
            </h1>
            <p>
              抵御至第 {summary.wave} 波 · 击败 {summary.kills} 名敌人
            </p>
            <button
              className="primary-button"
              type="button"
              onClick={() => {
                setPauseMenuOpen(false);
                bridge.send({ type: 'restartBattle' });
              }}
            >
              再次迎战
            </button>
          </section>
        </section>
      ) : null}
    </section>
  );
}

function WeaponRangeDisplay({ summary }: { summary: Readonly<BattleSummary> }) {
  if (!summary.playerAnchor) return null;
  if (summary.weaponRange === 'global') {
    return (
      <div
        className="weapon-range-display"
        data-testid="weapon-range-display"
        aria-label="枪械索敌范围：全图"
      >
        <span className="weapon-range-global-label">枪械索敌：全图</span>
      </div>
    );
  }

  return (
    <div
      className="weapon-range-display"
      data-testid="weapon-range-display"
      aria-label={`枪械索敌范围：${Math.round(summary.weaponRange)}`}
    >
      <div
        className="weapon-range-circle"
        style={toWeaponRangeStyle(summary.playerAnchor, summary.weaponRange)}
      >
        <span className="weapon-range-label">
          枪械索敌 {Math.round(summary.weaponRange)}
        </span>
      </div>
    </div>
  );
}

function DamageStatsDialog({
  summary,
  onClose,
}: {
  summary: Readonly<BattleSummary>;
  onClose: () => void;
}) {
  const damageRows = [
    {
      id: 'weapon',
      label: '枪械总伤害',
      icon: '/assets/ui/hud/weapon.svg',
      value: summary.weaponDamage,
    },
    ...Object.entries(summary.towerDamageByType)
      .filter(([, value]) => value > 0)
      .map(([towerId, value]) => ({
        id: towerId,
        label: `${TOWER_INFO[towerId]?.name ?? towerId}总伤害`,
        icon: TOWER_INFO[towerId]?.icon ?? TOWER_INFO['tower.gatling'].icon,
        value,
      })),
  ].sort((left, right) => right.value - left.value);
  const totalDamage = damageRows.reduce((total, row) => total + row.value, 0);

  return (
    <section
      className="stats-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="战斗统计"
    >
      <section className="stats-card">
        <header className="stats-card-header">
          <h2>战斗统计</h2>
          <button
            type="button"
            className="stats-close"
            aria-label="关闭战斗统计"
            onClick={onClose}
          >
            <img src="/assets/ui/hud/close.svg" alt="" />
          </button>
        </header>
        {damageRows.length > 0 ? (
          damageRows.map((row) => (
            <DamageStatRow
              key={row.id}
              label={row.label}
              icon={row.icon}
              value={row.value}
              share={totalDamage > 0 ? row.value / totalDamage : 0}
            />
          ))
        ) : (
          <p className="damage-stat-empty">暂无伤害</p>
        )}
      </section>
    </section>
  );
}

function DamageStatRow({
  label,
  icon,
  value,
  share,
}: {
  label: string;
  icon: string;
  value: number;
  share: number;
}) {
  return (
    <div className="damage-stat-row">
      <div className="damage-stat-heading">
        <span>
          <img src={icon} alt="" />
          {label}
        </span>
        <strong>
          {Math.round(value)}
          <small className="damage-stat-percentage">
            {Math.round(share * 100)}%
          </small>
        </strong>
      </div>
      <div className="damage-stat-track">
        <i style={{ width: `${clampProgress(share)}%` }} />
      </div>
    </div>
  );
}

function formatBattleTime(timeMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(timeMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function toAnchorStyle(anchor: Readonly<{ x: number; y: number }>) {
  return {
    left: `${(anchor.x / DESIGN_WIDTH) * 100}%`,
    top: `${(anchor.y / DESIGN_HEIGHT) * 100}%`,
  };
}

function toTowerActionStyle(anchor: Readonly<{ x: number; y: number }>) {
  const placeBelow = anchor.y < DESIGN_HEIGHT / 2;
  const y = anchor.y + (placeBelow ? 132 : -132);

  return {
    left: `${(anchor.x / DESIGN_WIDTH) * 100}%`,
    top: `${(y / DESIGN_HEIGHT) * 100}%`,
  };
}

function toWeaponRangeStyle(
  anchor: Readonly<{ x: number; y: number }>,
  range: number,
) {
  const playerDisplayY =
    anchor.y + LOWER_BATTLEFIELD_Y_OFFSET + PLAYER_ADDITIONAL_Y_OFFSET;
  return {
    left: `${(anchor.x / DESIGN_WIDTH) * 100}%`,
    top: `${(playerDisplayY / DESIGN_HEIGHT) * 100}%`,
    width: `${(range * 2 * 100) / DESIGN_WIDTH}%`,
    height: `${(range * 2 * 100) / DESIGN_HEIGHT}%`,
  };
}

function toBuildCalloutStyle(anchor: Readonly<{ x: number; y: number }>) {
  const placeBelow = anchor.y < DESIGN_HEIGHT / 2;
  const y = anchor.y + (placeBelow ? 195 : -195);

  return {
    left: `${(anchor.x / DESIGN_WIDTH) * 100}%`,
    top: `${(y / DESIGN_HEIGHT) * 100}%`,
    transform: placeBelow ? 'translateX(-50%)' : 'translate(-50%, -100%)',
  };
}

function clampUnit(value: number): number {
  return Math.max(0, Math.min(value, 1));
}

function clampProgress(value: number): number {
  return clampUnit(value) * 100;
}

function affixPresentation(choice: Readonly<AffixChoiceSummary>) {
  const towerId =
    choice.targetKind === 'tower' || choice.targetKind === 'tower-unlock'
      ? choice.targetId
      : undefined;
  if (choice.targetKind === 'tower-unlock') {
    return {
      kind: 'tower',
      title: '获得新建筑',
      icon: towerId ? TOWER_INFO[towerId]?.icon : undefined,
    };
  }
  if (choice.targetKind === 'weapon') {
    return { kind: 'weapon', title: '枪械技能', icon: undefined };
  }
  return {
    kind: 'tower',
    title: towerId ? (TOWER_INFO[towerId]?.name ?? '防御塔') : '防御塔',
    icon: towerId ? TOWER_INFO[towerId]?.icon : undefined,
  };
}
