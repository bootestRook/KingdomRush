import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';

import {
  TowerLabBridge,
  type TowerLabEffect,
  type TowerLabSnapshot,
  type TowerLabTowerId,
} from '../game/bridge/TowerLabBridge';
import { createTowerLab } from '../game/bootstrap/createTowerLab';

const TOWER_INFO: Record<
  TowerLabTowerId,
  { name: string; icon: string; color: string }
> = {
  'tower.gatling': {
    name: '矮人炮塔',
    icon: '/assets/sprites/towers/research/dwarf-lvl1/icon.png',
    color: '#ffd37b',
  },
  'tower.fuel': {
    name: '燃油塔',
    icon: '/assets/ui/build-wheel/official/fuel/single-1.png',
    color: '#ff9b52',
  },
  'tower.ice': {
    name: '冰封塔',
    icon: '/assets/sprites/towers/research/stargazer-lvl1/icon.png',
    color: '#7edbff',
  },
  'tower.lightning': {
    name: '引雷塔',
    icon: '/assets/sprites/towers/research/arcane-lvl1/icon.png',
    color: '#d18cff',
  },
  'tower.quantum': {
    name: '量子塔',
    icon: '/assets/sprites/towers/research/channeler-lvl1/icon.png',
    color: '#56f0e4',
  },
};

const TOWER_IDS = Object.keys(TOWER_INFO) as TowerLabTowerId[];
const EFFECTS: readonly { id: TowerLabEffect; label: string }[] = [
  { id: 'full', label: '完整动作' },
  { id: 'projectile', label: '弹道' },
  { id: 'area', label: '范围' },
];

export function TowerLabApp() {
  const gameRootRef = useRef<HTMLDivElement>(null);
  const bridge = useMemo(() => new TowerLabBridge(), []);
  const [snapshot, setSnapshot] = useState<Readonly<TowerLabSnapshot> | null>(
    null,
  );

  useEffect(() => {
    const gameRoot = gameRootRef.current;
    if (!gameRoot) return;
    const game = createTowerLab(gameRoot, bridge);
    const unsubscribe = bridge.subscribeSnapshot(setSnapshot);
    return () => {
      unsubscribe();
      game.destroy(true);
    };
  }, [bridge]);

  const selectedTowerId = snapshot?.selectedTowerId ?? 'tower.gatling';
  const selectedInfo = TOWER_INFO[selectedTowerId];
  const canTrackTarget =
    selectedTowerId === 'tower.gatling' || selectedTowerId === 'tower.fuel';

  return (
    <main className="tower-lab-shell">
      <section className="tower-lab-stage" aria-label="防御塔动作实验舞台">
        <div
          id="tower-lab-game"
          ref={gameRootRef}
          aria-label="防御塔动作实验画布"
        />
        {!snapshot ? (
          <div className="tower-lab-loading" role="status">
            正在加载五塔表现资源…
          </div>
        ) : null}
      </section>
      <aside className="tower-lab-panel" aria-label="防御塔动作调试面板">
        <header className="tower-lab-header">
          <div>
            <span className="eyebrow">PORTRAIT TOWER DEFENSE</span>
            <h1>防御塔动作实验室</h1>
            <p>逐帧检查转向、攻击动作和特效表现</p>
          </div>
          <a className="back-link" href="/" aria-label="返回正式战场">
            返回战场
          </a>
        </header>

        <section className="tower-picker" aria-label="选择防御塔">
          {TOWER_IDS.map((towerId) => {
            const info = TOWER_INFO[towerId];
            return (
              <button
                className={`tower-picker-button ${towerId === selectedTowerId ? 'active' : ''}`}
                key={towerId}
                type="button"
                disabled={!snapshot}
                style={{ '--tower-color': info.color } as CSSProperties}
                onClick={() => bridge.send({ type: 'selectTower', towerId })}
                aria-label={`选择${info.name}`}
              >
                <img src={info.icon} alt="" />
                <span>{info.name.replace('塔', '')}</span>
              </button>
            );
          })}
        </section>

        {snapshot ? (
          <>
            <section className="lab-status-card" aria-label="当前表现状态">
              <div className="status-title-row">
                <div>
                  <span className="eyebrow">LIVE INSPECTOR</span>
                  <h2 style={{ color: selectedInfo.color }}>
                    {snapshot.towerName}
                  </h2>
                </div>
                <span className="effect-count">
                  特效 {snapshot.effectCount}
                </span>
              </div>
              <div className="status-grid">
                <span>当前角度</span>
                <strong>{Math.round(snapshot.angleDeg)}°</strong>
                <span>目标角度</span>
                <strong>{Math.round(snapshot.targetAngleDeg)}°</strong>
                <span>动作帧</span>
                <strong>
                  {snapshot.frame + 1} / {snapshot.frameCount}
                </strong>
                <span>最后事件</span>
                <strong>{snapshot.lastEvent}</strong>
              </div>
            </section>

            <section className="lab-control-section">
              <div className="section-heading">
                <h2>转向</h2>
                <span>Yaw</span>
              </div>
              <label className="range-row">
                <input
                  type="range"
                  min="0"
                  max="360"
                  value={Math.round(snapshot.angleDeg)}
                  onChange={(event) =>
                    bridge.send({
                      type: 'setAngle',
                      angleDeg: Number(event.target.value),
                    })
                  }
                  disabled={!canTrackTarget}
                  aria-label="防御塔角度"
                />
                <output>{Math.round(snapshot.angleDeg)}°</output>
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={snapshot.trackTarget}
                  disabled={!canTrackTarget}
                  onChange={(event) =>
                    bridge.send({
                      type: 'setTrackTarget',
                      track: event.target.checked,
                    })
                  }
                />
                <span>拖动目标时自动跟踪</span>
              </label>
              <p className="asset-note">{snapshot.assetNote}</p>
            </section>

            <section className="lab-control-section">
              <div className="section-heading">
                <h2>动作帧</h2>
                <span>Frames</span>
              </div>
              <label className="range-row frame-row">
                <input
                  type="range"
                  min="0"
                  max={snapshot.frameCount - 1}
                  value={snapshot.frame}
                  onChange={(event) =>
                    bridge.send({
                      type: 'setFrame',
                      frame: Number(event.target.value),
                    })
                  }
                  aria-label="动作帧"
                />
                <output>F{snapshot.frame + 1}</output>
              </label>
              <div className="button-row">
                <button
                  type="button"
                  className={snapshot.action === 'idle' ? 'selected' : ''}
                  onClick={() =>
                    bridge.send({ type: 'setAction', action: 'idle' })
                  }
                >
                  待机
                </button>
                <button
                  type="button"
                  className={snapshot.action === 'attack' ? 'selected' : ''}
                  onClick={() =>
                    bridge.send({ type: 'setAction', action: 'attack' })
                  }
                >
                  播放攻击
                </button>
                <button
                  type="button"
                  className={snapshot.loop ? 'selected' : ''}
                  onClick={() =>
                    bridge.send({ type: 'setLoop', loop: !snapshot.loop })
                  }
                >
                  循环
                </button>
              </div>
              <div className="speed-row" aria-label="播放速度">
                {[0.25, 0.5, 1, 2].map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    className={snapshot.playback === speed ? 'selected' : ''}
                    onClick={() =>
                      bridge.send({ type: 'setPlayback', playback: speed })
                    }
                  >
                    {speed}x
                  </button>
                ))}
              </div>
            </section>

            <section className="lab-control-section">
              <div className="section-heading">
                <h2>特效触发</h2>
                <span>VFX</span>
              </div>
              <div className="effect-grid">
                {EFFECTS.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={snapshot.effect === entry.id ? 'selected' : ''}
                    onClick={() =>
                      bridge.send({ type: 'setEffect', effect: entry.id })
                    }
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
              <button
                className="trigger-button"
                type="button"
                onClick={() =>
                  bridge.send({
                    type: 'triggerEffect',
                    effect: snapshot.effect,
                  })
                }
              >
                触发{' '}
                {snapshot.effect === 'none'
                  ? '特效'
                  : EFFECTS.find((entry) => entry.id === snapshot.effect)
                      ?.label}
              </button>
            </section>

            <button
              className="reset-button"
              type="button"
              onClick={() => bridge.send({ type: 'reset' })}
            >
              重置当前实验
            </button>
          </>
        ) : null}
      </aside>
    </main>
  );
}
