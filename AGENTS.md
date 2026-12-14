# AGENTS.md · 射雕英雄传（网页 2D 横版动作）

给在本仓库工作的编码代理（Codex / Cursor / Kiro 等）看的说明。先读这里，再改代码。

## 项目是什么
- 《射雕英雄传》题材的 2D 横版动作网页游戏：郭靖、黄蓉双人，五回剧情 + 隐藏试炼。纯前端 Canvas，无后端数据库，存档在浏览器 localStorage。
- 线上：https://shediao-play.1234567ghostmoon.workers.dev/ （Cloudflare Worker `shediao-play`）
- 界面与注释是中文；面向玩家的文字用简体中文。

## 文件与架构
| 路径 | 作用 |
|---|---|
| `engine.js` | 纯逻辑引擎，Node 与浏览器通用，导出全局 `SD`。章节 `CHAPTERS`、敌人/首领 `ENEMIES`、招式、难度 `DIFF`、成长、存档、隐藏试炼 `TRIALS`、机关、选择点/结局。固定步长 60Hz（`G.step`），事件用 `emit` / `drain` 传给界面。 |
| `template.html` | 画面与界面：Canvas 绘制、HUD、对话、菜单、音效、键盘/触屏输入、结局页与结局图鉴。`/*__ENGINE__*/`、`/*__ART__*/{}`、`/*__FIG__*/…` 是构建时的插入点。调试钩子 `window.SDX`（截图/自动化用）。 |
| `build.py` | 把 engine 内嵌进 template，立绘 `art/web/*.webp` 以 data URI 内嵌；生成 `site/index.html`、`site/worker.js`、`site/fig/*.json`、`deploy-code.txt`、`deploy-kv/*.txt`。 |
| `site/` | 构建产物（不进仓库）。本地预览用。 |
| `aiart/` | 新版水墨人物精灵（`aiart/web/`、`sheets.json`、切图脚本、`chunkmap.js` 决定角色属于哪一回分包）。 |
| `anim/` | 逐帧动画：`anim/frames/<角色>/`、`anim/anim.js`（帧选择逻辑）。改 `anim/anim.js` 后用 `bash tools/sync-anim.sh` 同步进 `template.html`（依赖 `anim/anim.prev.js`，两者要一起维护）。 |
| `art/` | 立绘原图与 `art/web/` 压缩结果、旧版代码绘制草稿。 |
| `test*.js` / `testlib.js` | 测试。`bot.js` 自动玩家，`balance.js` 平衡测量。 |
| `tools/` | 测试总控、备份/校验、截图脚本。 |
| `progress/` | 开发日志与设计记录（见文末）。 |
| `kv-ns.txt` | KV 命名空间 id（构建时写入部署脚本）。 |

**美术分包（KV）**：首屏只内嵌郭靖、黄蓉和第一回角色；其余按回目切成 `site/fig/` 下的分包：`c2..c5.<hash>.json`（AI 精灵）和 `a0..a5.<hash>.json`（逐帧动画，a0 = 主角）。文件名带内容哈希，内容变了名字就变。线上这些分包放在 Workers KV 命名空间 `shediao-fig`，由 worker 的 `/fig/<name>` 路由提供；只有分包名单里的名字能取到，其余 404。

## 构建、测试、本地预览
```bash
cd tools && npm install && cd ..      # 装 puppeteer-core（截图类测试 test-aiart / test-anim 需要）
python3 build.py                     # 生成 site/ 等
bash tools/runall.sh                 # 跑全部 15 个套件，最后一行必须是 TOTAL_FAIL=0
cd site && python3 -m http.server 18755   # 本地预览 http://127.0.0.1:18755/index.html
```
- `tools/runall.sh` 里写死了 `cd /workspace/shediao`；在别的目录检出时，先改这一行或用等价命令逐个跑 `node test-*.js`。
- `node test.js` 只跑其中 6 个套件，**不等于全量**，以 `runall.sh` 为准。
- 套件：test.js、test-core、test-more、test-prog、test-b28、test-sim、test-art、test-skill、test-tanzhi、test-aiart、test-facing、test-anim、test-bossintro、test-puzzle、test-endings。
- 调试：`?touch=1` 强制触屏布局；`window.SDX` 提供 `start / seg / stage / auto / evalIn`。
- 新功能要加对应的 `test-xxx.js`，并把它加进 `tools/runall.sh` 的套件列表。

## 部署（概要）
1. **先备份线上**：`bash tools/backup-live.sh backup-live-before-<名字>`（存线上 index、线上分包和当前源码）。
2. `python3 build.py`。
3. 部署 Worker：用能调用 Cloudflare API 的工具执行 `deploy-code.txt`（它会 PUT worker `shediao-play` 并开启 workers.dev）。凭据由部署环境提供，不要写进仓库。
4. **只有分包内容（哈希名）变了**，才需要把对应的 `deploy-kv/<分包名>.txt` 上传到 KV `shediao-fig`；没变就不用传。
5. **部署后校验**：`bash tools/verify-live.sh`，要求 healthz 为 ok、线上 index 与 `site/index.html` 逐字节一致、每个 `site/fig/*.json` 逐字节一致、未知分包返回 404，最后输出 `VERIFY_OK`。
6. 在 `progress/` 记一笔：部署 id、测试结果、备份目录。

## 硬性规则
1. **绝不清空或弄坏 `shediao-v1` 存档。** 存档键不能改名；不要 `localStorage.clear()`；「重新开始」只能删这一个键。
2. **新增存档字段必须是可选的，并有安全默认值**：在 `SD.parseSave` 里校验类型、过滤非法值；旧存档没有该字段时行为不变。**迁移和新增字段都不能白送资源**（修为、心法、境界、武功等）。
3. **保留旧版画风和 `shediao-art` 开关。** 画风选择存在独立的 localStorage 键 `shediao-art`，不写进存档；标题页/暂停菜单的「人物画风」按钮要继续可用；没有新版素材的角色回退到旧版绘制。
4. **每次部署前备份线上，部署后逐字节校验**（见上）。
5. **每个功能都要有测试**，全量 `TOTAL_FAIL=0` 才能部署。
6. 不提交构建产物（`site/`、`deploy-code.txt`、`deploy-kv/`）、备份、截图。
7. 推送到 GitHub、部署上线这类对外动作，先得到用户同意。

## 关键游戏系统（简述，细节以代码为准）
- **章节**：`CHAPTERS` 共 5 回，每回由 `segs` 组成（小兵波 `wave`、回中首领 `elite`、终章首领 `boss`、土地庙存档点 `cp`、支线 `optional` 等）。`boss:` 段被击败即通关本回。
- **首领**：数据在 `ENEMIES`（招式表 `A()`），掉落心法在 `MANUAL_OF`。难度 `DIFF`：easy / normal / hard。
- **绝招冷却与平衡**：绝招冷却 `SKILL_CD = 8`（秒，郭靖、黄蓉各自计时），金龙命中不回内力，防止无限连放。按回目的全体敌人倍率 `SD.CH_EHP` / `SD.CH_EDMG` = `[1, 1.24, 1, 1.12, 0.9, 0.66]`（下标 1..5 对应回目）；另有 `SD.CH_HP` / `SD.CH_DMG`（第四、五回首领）。二周目倍率 `SD.NG`。调平衡后用 `balance.js` / `test-prog.js` 看自动玩家胜率。
- **隐藏试炼**：`TRIALS` 三个：`hongqigong`（洪七公·全力）、`hys_ng`（黄药师·全力）、`oyf_ni`（逆练欧阳锋）。通关记入 `save.trials`。
- **机关**：每个试炼先破机关，首领才出现。`order` 五味酒坛（按石碑口诀击打酒坛）、`step` 八卦阵眼（按石碑卦象站上卦位）、`bells` 逆练铜钟（看一遍钟序，倒着敲回）。只用移动/攻击；做错只清零当前步骤并刷少量杂兵，错 2 次出提示、错 4 次给答案，不会卡死。解开后播首领入场动画。首领战中死亡重开不用再解（`puzzleSolved` 随 Game 保留）。已破机关记入可选字段 `save.puzzles`。
- **首领入场动画**：`SD.BOSS_INTRO` 表（18 项）。首次登场约 2.2 秒过场，死亡重来后再遇只闪 0.5 秒名字；任意键/点击跳过。
- **多结局与侠义**：四个选择点，战前对话最后选「放过 / 出手」：`mei` 梅超风（第一回末，放过 +1）、`wyk` 完颜康（第二回末，放过 +1）、`honglie` 完颜洪烈（第五回中段，放过 −2、出手 +1）、`oyf` 欧阳锋（第五回末，放过 +2）。没记录的选择点按「出手」算。放过 = 不打这一场，拿不到这场的修为和心法。第五回结束后按 `SD.endingOf(save)` 判定：隐藏「九阴归一」（三个试炼全胜且放过欧阳锋）优先；否则侠义 ≥3 好「侠之大者」，≤0 坏「风雪孤行」，1～2 普通「全书终」。看过的结局记入 `save.endings`，标题页「结局图鉴」可重看；重打相应回目改选即可换结局。二周目清空 `choices`，保留 `endings`。
- **`SD.autoChoice`**：只给测试和自动玩家用。设置后，遇到「放过 / 出手」对话时 `resume()` 会自动选它（`testlib.js` 和 `bot.js` 默认 `'fight'`）。`test-endings.js` 会把它清成 `null` 自己做选择。游戏本身不设置它。

## 设计与进度记录
- `progress/facing.md`：转向、难度重调、首领入场、机关、多结局的部署记录与设计稿。
- `progress/anim-rollout.md`、`progress/anim-proto.md`：逐帧动画推进记录。
- `progress/aiart-rollout.md`：新版水墨画风铺开记录。
- 存档格式：`docs/SAVE_FORMAT.md`；平衡数值：`docs/BALANCE.md`；美术流水线：`docs/ART_PIPELINE.md`；测试：`docs/TESTING.md`；部署历史：`CHANGELOG.md`。
- 改完功能后，在对应的 progress 文件追加一行（日期、做了什么、部署 id、测试结果）。
