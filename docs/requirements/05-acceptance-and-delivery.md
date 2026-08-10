# 验收与交付阶段

## 阶段

1. 内容底座：Schema、JSON、交叉引用校验和 XLSX 镜像。
2. Simulation：波次、敌人、攻击、经验、升级、胜负。
3. Phaser：资源加载、地图、实体和战斗表现。
4. React/Bridge：HUD、建造、词条、暂停和结算。
5. 综合验收：确定性、内容、E2E、性能和截图。

## Simulation 验收

- 相同 seed、内容和 Command 序列得到相同 Snapshot/Event。
- 20 波连续；每波只提升一级；第 20 波 Boss 完成后胜利。
- 同屏上限只暂停生成，不跳过刷怪项。
- 索敌优先级、弹药、换弹、范围、连锁、集束、溅射、减速正确。
- 建造、售卖、迁移和冷却全部由 Command 驱动。
- 暂停不推进逻辑，但仍能消费恢复/重开命令。

## 数据验收

- 五类怪物与 Buff JSON 全部通过 Zod。
- 跨表 ID、塔核心技能、枪口锚点和波次经验通过校验。
- XLSX 与 JSON 的 ID、行数、关键数值一致。
- XLSX 无公式错误、无截断列和不可读工作表。

## E2E 验收

- 四个竖屏视口加载成功，无 console/page error 和资源 404。
- 可暂停/恢复、打开建造轮盘、解锁并建塔、拖塔、售卖、完成三选一。
- 失败、胜利和重新开始可复现。
- 检查竖屏截图，HUD 不遮挡主要战斗区域。

## 命令

```powershell
npm run validate:data
npm run test -- tests/content/contentSchemas.test.ts
npm run check
$env:PLAYWRIGHT_USE_SYSTEM_CHROME='1'
npm run test:e2e
```
