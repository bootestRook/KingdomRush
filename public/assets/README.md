# Asset Layout

正式资源按逻辑 Key 组织到 `atlases/`、`maps/`、`audio/`、`fonts/` 与 `ui/`。业务代码不得写入具体文件路径；原始制作文件不放入生产发布目录。

`ui/build-wheel/` 存放塔基选择轮盘的运行时美术：边环、操作框、价格底框、手势和四个塔型图标，来源于 `F:\GameResearch\KingdomRushAlliance_Extracted` 的已转换 sprite，不包含原始图集或制作文件。

`ui/hud/` 存放主战斗 HUD 的正式图片资源：暂停/继续、倍速、统计、枪械、空防御塔槽位、城墙生命和经验条素材。HUD 图标不使用 CSS 或文字字符临时绘制。

`sprites/enemies/` 存放敌人运行时序列帧：`hog-invader/`（猪头兵）、`crystal-spider/`（腐晶幼蛛）、`bear-vanguard/`（熊先锋）、`caustic-drak/`（腐源魔龙）和 `golden-eyed-beast/`（避水金睛兽）。仅保留移动、攻击、死亡所需的原始 PNG 帧，来源同上。
