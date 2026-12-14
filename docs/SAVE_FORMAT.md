# 存档格式 · localStorage 键 `shediao-v1`

实现：`engine.js` 的 `SD.defaultSave` / `SD.parseSave` / `SD.migrateV1` / `SD.loadSave` / `SD.writeSave`。
读取时一律经过 `parseSave`：坏 JSON、非对象、字段类型不对，都安全回落到默认值，不会抛错。

## 硬规则
- 键名 `shediao-v1` 永远不变。新增内容只能加**可选字段**，旧存档没有它时行为不变。
- 迁移和新增字段不白送资源。
- 「重新开始」（`SD.clearSave`）只删除这一个键。
- 画风选择在另一个键 `shediao-art`（值 `ai` / `classic`），不属于存档。

## 字段
| 字段 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `v` | 数字 | 2 | 存档版本。`v !== 2` 视为旧版（v1），走 `migrateV1`。 |
| `diff` | `'easy'`/`'normal'`/`'hard'` | `'normal'` | 难度。 |
| `maxCh` | 整数 1..5 | 1 | 已解锁到的回目。读档时至少为「最大已通关回 + 1」。 |
| `cleared` | 整数数组 | `[]` | 已通关回目，去重、排序。 |
| `skills` | 字符串数组 | `['kanglong']` | 已学武功；只保留 `SKILLS` 里存在的；必含 `kanglong`；已通关回目对应的武功会补上。 |
| `cur` | `{ch, cp}` 或 null | null | 继续游戏的位置：回目与土地庙序号（-1 = 回目开头）。`cp` 不是有效土地庙时归 -1；`lay` 不等于当前 `SD.LAYOUT`（=4）时也归 -1。 |
| `seenHelp` | 布尔 | false | 是否看过操作说明。 |
| `sound` | 布尔 | true | 声音开关（只有显式 `false` 才关）。 |
| `ending` | 布尔 | false | 是否看过结局（用于解锁隐藏试炼等）。 |
| `lv` | 整数 1..40 | 1 | 境界。 |
| `xp` | 整数 0..9999999 | 0 | 修为。 |
| `talents` | `{天赋id: 等级}` | `{}` | 已点天赋；非法 id、超上限、前置不满足会被去掉；花费超过可用悟性则整体清空。 |
| `manuals` | 字符串数组 | `[]` | 已得心法（`MANUALS` 中存在的）。 |
| `equip` | 字符串数组 | `[]` | 已装备心法，必须是已得的；数量受格子数限制（境界 10 前 2 格，之后 3 格）。 |
| `drop` | `{ch, x, amt}` 或 null | null | 死亡遗落的修为。 |
| `ng` | 整数 0..9 | 0 | 周目数（0 = 一周目）。 |
| `trials` | 字符串数组 | `[]` | 已打赢的隐藏试炼 id：`hongqigong`、`hys_ng`、`oyf_ni`。 |
| `lay` | 数字 | 4 | 关卡布局版本（`SD.LAYOUT`）。**读档结果里总是当前值**；旧布局只影响 `cur.cp` 与遗落修为的位置。 |
| `migrated` | 1 | 无 | 由 v1 迁移而来的标记。 |
| `puzzles` | 字符串数组 | 无（可选） | 已解开过机关的试炼 id。只作记录。 |
| `choices` | `{选择点: 'spare'\|'fight'}` | 无（可选） | 多结局的选择。选择点：`mei`、`wyk`、`honglie`、`oyf`。没记录的按 `fight` 算。 |
| `endings` | 字符串数组 | 无（可选） | 已看过的结局：`normal`、`good`、`bad`、`hidden`（结局图鉴用）。 |

注意：`puzzles`、`choices`、`endings` 不在 `defaultSave()` 里，只有存档里出现过才会出现在解析结果中；读的时候要用 `(save.xxx || …)`。

## 旧存档（v1）迁移 `migrateV1`
- 修为 0、天赋空、装备空、遗落清空。
- 境界按已通关回数：`[1, 4, 7, 10, 13, 15]`（0～5 回）。
- 补发已通关回目原有首领/精英的心法（各回固定表 `V1`）。
- 旧「简单」默认难度改为「正常」；旧「困难」保持。
- 标记 `migrated = 1`。

## 二周目 `SD.startNewGamePlus`
保留境界、修为、天赋、心法、试炼、武功、`endings`；清空 `cleared`、`cur`、`ending`、`drop`、`choices`（重新选择结局）；`ng + 1`（上限 9）。

## 加新字段的步骤
1. 在 `parseSave` 里加校验（类型、取值范围、去重），非法就忽略。
2. 不要在默认值里塞会变成资源的东西。
3. 在测试里验证：旧档（无该字段）、坏值、v1 档都能正常读，且修为/心法/境界不变。参考 `test-endings.js`、`test-puzzle.js`、`test-prog.js` 里的存档用例。
