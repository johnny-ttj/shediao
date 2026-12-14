# 变更记录（按线上部署）

时间均为北京时间（UTC+8）。部署 id 和备份目录来自 `progress/` 的记录，没有记录的写「未记录」。
备份目录只在开发机上，不在仓库里。每次部署前用 `tools/backup-live.sh` 备份线上，部署后用 `tools/verify-live.sh` 逐字节校验。
回滚办法：把对应备份目录里的源码和分包放回，重新 build，再部署（并按需上传分包）。

| 日期时间 | 部署 id | 改动 | 上线前备份 |
|---|---|---|---|
| 2026-12-08 12:20 | d3972013b4b5439896506bf37a4e3331 | 新版水墨画风批次 1：美术分包加载 + 第一回精灵 | backup-before-aiart-ch1/ |
| 2026-12-08 12:29 | e9467446878649a5afd9c3388d88d1c3 | 画风批次 2：第二回 11 套精灵 | backup-before-aiart-ch2/ |
| 2026-12-08 12:36 | 715d0ef2c45b41e2ada0c0a5e0511078 | 画风批次 3：第三回 6 套 | backup-before-aiart-ch3/ |
| 2026-12-08 12:46 | 11a5565e2816407a8bcdabb610131ba8 | 画风批次 4：第四回 10 套 | backup-before-aiart-ch4/ |
| 2026-12-08 12:53 | 0d053178736a4eb6ab9ff275d20e2346 | 画风批次 5：第五回 8 套，全部回目完成 | backup-before-aiart-ch5/ |
| 2026-12-08 14:05 之后 | 05fd64fccb254a51a9a8e19f0f328c99 | 攻击中转向：出招时按方向转身 | backup-before-facing-deploy/ |
| 2026-12-08 14:53 | cf4582bbf6a74e14974feda581b71495 | 逐帧动画第 1 批：郭靖、黄蓉 | backup-live-before-anim1/（另有 backup-before-anim/） |
| 2026-12-08 15:04 | c86209c0c03d474d92bf4a41e1065446 | 逐帧动画第 2 批：第一回敌人；分包改为 a0 = 主角、a1 = 第一回 | backup-live-before-anim2/ |
| 2026-12-08 15:18 | 47b6e69c949e45e9bc95b3bdd20e5a2e | 逐帧动画第 3 批：第二回 11 角色；分包改为放 Workers KV `shediao-fig` | backup-live-before-anim3/ |
| 2026-12-08 15:25 | a84a7262d5a34c179083eb1f606fb2f3 | 逐帧动画第 4 批：第三回 7 角色 | backup-live-before-anim4/ |
| 2026-12-08 15:28 | dc623be6f22643b48a12d40c66f59454 | 逐帧动画第 5 批：第四回杂兵 | backup-live-before-anim5/ |
| 2026-12-08 15:37 | fe19901b64f740d19701e310ca82d720 | 逐帧动画第 6 批：第四回精英/首领 8 个 | backup-live-before-anim6/ |
| 2026-12-08 15:45 | 0a57a4c6a1ac4f59b74302aca7a32d50 | 逐帧动画第 7 批：第五回 9 套 | backup-live-before-anim7/ |
| 2026-12-08 16:01 | 3185953fc54b4cc891698563106471d1 | 跑步跳帧修复 A 批：郭靖、黄蓉 + 按距离驱动的跑步引擎 | 未记录（backup-live-before-anim8/ 存在，但记录里没写它对应哪次部署） |
| 2026-12-08 16:07 | e230711f705c4810838e8b3d01392092 | 跑步跳帧修复 B 批：全部角色 | backup-live-before-anim9/ |
| 2026-12-09 22:28 | 1270ab6de17c46fab20ffd74068c84e5 | 龙战于野大招修复：金龙放大时底边被压到地下，出生即被当作落地弹道删掉；改为底边不变、向上长大。拒绝提示改为 2.5 秒并加底衬 | backup-live-before-skillfix2/ |
| 2026-12-10 23:16 | 13d9159b66e145a6bf7ff8d8ad964581 | 难度重调 + 绝招连放修复：金龙命中不回内力，每人 8 秒冷却；按回目的敌人倍率 CH_EHP/CH_EDMG；test-prog 恢复原断言 | backup-live-before-hardmode/ |
| 2026-12-10 23:28 | b169b80350734773b0cfde22250d913e | 首领入场动画：17 个首领/重要精英，首次约 2.2 秒过场，重来后 0.5 秒名字闪现，可跳过 | backup-live-before-bossintro/ |
| 2026-12-10 23:40 | fd86cf244dfc49fcae336efcb8dced60 | 隐藏试炼·机关：三个试炼先破机关再见首领；可选存档字段 `puzzles`；补洪七公的入场动画 | backup-live-before-puzzle/ |
| 2026-12-14 16:06 | 74d2133cc21147d4b3838418f4a42e15 | 多结局：四个「放过/出手」选择点、侠义值、好/坏/普通/隐藏结局、结局图鉴；可选存档字段 `choices`、`endings` | backup-live-before-endings/ |

说明：
- 龙战于野修复的日期，日志只写了 22:28，按上下文推断为 12-09。
- 更早的版本（人物美术改版、成长系统、28 位首领等）没有记录部署 id，见 README 的历史小节。
- 之后的部署请在本表末尾追加一行，并同步写进 `progress/`。
