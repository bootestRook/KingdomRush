# 绿境壁垒重建需求索引

本目录把 `F:\testProject` 的原型拆成可执行开发需求。实现以当前项目的 React + Phaser 4 + TypeScript + 固定 Tick Simulation + Zod JSON 内容管线为准，不移植原型的 Three.js 单文件结构。

## 文档

- [范围与技术架构](01-scope-and-architecture.md)
- [战斗、波次与成长](02-battle-and-progression.md)
- [内容数据契约](03-content-contracts.md)
- [UI 与表现需求](04-ui-and-presentation.md)
- [验收与交付阶段](05-acceptance-and-delivery.md)
- [Kingdom Rush Alliance 技术参考留档](../research/kingdom-rush-alliance-reference.md)

## 数据

运行时以 `content` 下通过 Zod 校验的 JSON 为准。XLSX 是方便策划批量修改的可编辑镜像，不允许游戏运行时直接读取。

| 数据域         | 运行时 JSON                                    | XLSX 镜像                |
| -------------- | ---------------------------------------------- | ------------------------ |
| 地图/塔基/锚点 | `content/maps/emerald-bastion.json`            | `01_关卡地图与塔基.xlsx` |
| 20 波与刷怪组  | `content/waves/emerald-bastion-20-waves.json`  | `02_关卡波次.xlsx`       |
| 敌人基础配置   | `content/enemies/emerald-bastion-enemies.json` | `03_怪物配置.xlsx`       |
| 玩家枪械       | `content/weapons/player-rifle.json`            | `04_玩家枪械.xlsx`       |
| 技能目录       | `content/skills/emerald-bastion-skills.json`   | `05_技能配置.xlsx`       |
| 防御塔         | `content/towers/emerald-bastion-towers.json`   | `06_防御塔配置.xlsx`     |
| 局内词条库     | `content/affixes/emerald-bastion-affixes.json` | `06_局内词条库.xlsx`     |
| Buff 配置      | `content/buffs/emerald-bastion-buffs.json`     | `07_Buff配置.xlsx`       |

XLSX 输出目录为 `artifacts/outputs/019fcf86-55cb-7042-a6e4-b8c219777a89/`。
