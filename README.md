# 射雕英雄传 · 2D 横版动作（网页）

线上：https://shediao-play.1234567ghostmoon.workers.dev/  （Cloudflare Worker `shediao-play`）

## 结构
- `engine.js`   纯逻辑引擎（Node/浏览器通用，全局 `SD`）：英雄/招式/敌人/BOSS/章节数据、战斗、存档（localStorage `shediao-v1`）
- `template.html` 画面（Canvas 水墨骨骼人物、背景、HUD、WebAudio 音效与配乐、键盘/触屏输入、菜单）
- `build.py`    内联 engine 进 template → `site/index.html`、`site/worker.js`、`deploy-code.txt`
- `bot.js`      自动玩家；`test-core.js` 单元测试；`test-sim.js` 全章节通关模拟；`test.js` 跑其中 6 个套件（全量见 `tools/runall.sh`）
- `tools/`      puppeteer 截图脚本（shots.js / interact.js / gallery.js / live.js）；截图在 `shots/`

## 常用
    cd tools && npm install && cd ..   # 装 puppeteer-core（截图类测试需要）
    bash tools/runall.sh    # 全部 15 个测试套件，要求 TOTAL_FAIL=0（node test.js 只跑其中 6 个）
    python3 build.py        # 生成 site/ 与 deploy-code.txt
    cd site && python3 -m http.server 18755   # 本地预览
    # 调试：?touch=1 强制触屏布局，?auto=1 + window.SDX.stage('boss',3) / SDX.auto()

## 部署
1. 先备份线上：`bash tools/backup-live.sh backup-live-before-<名字>`
2. `python3 build.py`
3. 用能调用 Cloudflare API 的工具执行 `deploy-code.txt`，它会更新 Worker `shediao-play`。
4. 美术分包（`site/fig/*.json`，放在 Workers KV `shediao-fig`）只有内容变了才需要上传对应的 `deploy-kv/<分包>.txt`。
5. 部署后校验：`bash tools/verify-live.sh`（要求 `VERIFY_OK`，线上与本地逐字节一致）。

开发约定、架构和硬性规则见 [AGENTS.md](AGENTS.md)；存档格式见 [docs/SAVE_FORMAT.md](docs/SAVE_FORMAT.md)；平衡见 [docs/BALANCE.md](docs/BALANCE.md)；美术流水线见 [docs/ART_PIPELINE.md](docs/ART_PIPELINE.md)；测试见 [docs/TESTING.md](docs/TESTING.md)；部署历史见 [CHANGELOG.md](CHANGELOG.md)。

## 近期新增（2026-12）
- **人物画风**：新版水墨（AI 精灵 + 逐帧动画）与旧版代码绘制可在标题页/暂停菜单切换，选择存在 `shediao-art`。
- **攻击中转向**：出招时可按方向转身。
- **绝招冷却与难度重调**：绝招 8 秒冷却、金龙命中不回内力；按回目调整敌人强度。
- **首领入场动画**：重要首领首次登场有约 2 秒过场，可跳过。
- **隐藏试炼 · 机关**：三个试炼先破机关（五味酒坛 / 八卦阵眼 / 逆练铜钟），再见首领。
- **多结局**：四个「放过 / 出手」选择点累计侠义值，通关后分好「侠之大者」、坏「风雪孤行」、普通「全书终」；三个隐藏试炼全胜且放过欧阳锋得隐藏「九阴归一」；标题页有「结局图鉴」。

以下是各版本的历史记录，其中的命令和数字以当时为准（例如第三版的修为公式，第四版已改为：终章首领 400、回中首领 200、精英 110、小兵按血量）。当前数值见 [docs/BALANCE.md](docs/BALANCE.md)。

## 人物美术（2026-12-06 升级）
- 改版前的完整备份：`backup-before-art/`
- 代码绘制人物：`template.html` 中 STYLES（外观数据）+ drawFigure/drawLeg/drawArm/headBack/headFront（分部件骨骼，头身比约 1:6.5）
  - 草稿源文件在 `art/styles.js`、`art/figure.js`
- 立绘：`art/src/*.jpg` 是生成的原图，运行 `python3 art/pack.py` 压成 `art/web/*.webp`（约 360KB）。build.py 把它们以 data URI 形式内嵌进页面。
  - 立绘用于：标题页 keyart、对话框头像、HUD 圆形头像、首领登场卡。
- 对比截图：`tools/artshots.js`（人物特写/首领阵列/动作帧）、`tools/artgame.js`（游戏内）、`tools/perf.js` + `tools/perf2.js`（性能）
  - 当时的对比页在 `cmp/`（只在开发机上，不在仓库里）。

## 成长系统、难度与重开（2026-12-06 第三版）
- **修为**：杀敌获得。小兵 = 血量×0.32+5，精英 170，首领 420；× (1+0.4×(回数−1)) × 难度系数（简单/正常 1，困难 1.25）× (1+0.5×周目)。召唤物 ×0.3；已通关章节的首领 ×0.5（可重打刷修为）。
- **境界**：在休息点（每回开头营地篝火、已点亮的土地庙）花修为突破，第 lv 级需 90+55(lv−1)+4(lv−1)²，上限 40。每级郭靖体力 +5、黄蓉 +4、伤害 +2%，并得 1 点悟性。
- **天赋**：郭靖 11 节点、黄蓉 12 节点，各三条支脉，有前置；悟性 = (境界−1) + 已得首领心法数；洗点免费。
- **心法**：首领/精英掉落共 16 本（原 10 + 新 6），装备格 2，境界 10 开第 3 格。
- **葫芦**：有限次数（简单 5 / 正常 3 / 困难 2，天赋可加），休息点补满。休息点同时是存档点与复活点。
- **死亡**：掉落未花修为的 50%，留在死亡地点，回去碰到即拾回；再死一次则旧的遗落作废。
- **难度**：默认「正常」（敌伤 ×1.4、首领伤 ×1.45、首领血 ×2.1×1.2、小兵血 ×1.25、无敌帧 ×0.2、首领连招率 55%、新增需闪避招式开启）。「简单」保留（敌伤 ×0.6、首领血 ×0.85×1.2、5 个葫芦、自动回血、可原地复活）。困难更狠。
- **旧存档迁移（shediao-v1 不换键）**：按已通关章节数给境界 [1,4,7,10,13,15]（低于实际无死亡通关所得），修为 0、天赋全空；只补已通关章节原有首领的心法；旧「简单」转为「正常」可在标题页改回。
- **重新开始**：标题页、暂停菜单都有，二次确认后只删除 localStorage 的 `shediao-v1`。暂停菜单还有「重打本章」「章节选择 / 隐藏试炼」。
- **二周目**：看完结局后可开，保留境界/修为/天赋/心法，敌人血量 ×(1+0.6×周目)、伤害 ×(1+0.35×周目)、修为 ×(1+0.5×周目)。
- **新首领**：侯通海（第一回精英）、彭连虎（第二回精英）、隐藏试炼：周伯通（通第三回）、丘处机·天罡北斗阵（通第四回）、洪七公（看完结局/二周目）、逆练欧阳锋（胜洪七公/二周目）。
- **扩展**：首领数据都在 engine.js 的 ENEMIES（招式表 A()）、MANUAL_OF（掉落）、TRIALS（试炼/联手 duo），章节在 CHAPTERS.segs；外观在 template.html STYLES + art/web/<skin>.webp。
- 测试：`node test.js`（当时；现在全量用 `bash tools/runall.sh`。test-prog.js 成长/难度/自动玩家对比，test-more.js 重开/二周目/试炼/新首领）。截图：`node tools/progshots.js`（需 site/ 在 18791 端口）。

## 第四版：28 位首领（2026-12-06）
- 每回多场首领战，按顺序出场，中间有土地庙；回中首领用 `elite:` 段，终章首领用 `boss:` 段（触发结局）。
- 段落字段：`with`（同时上场）、`pincer`（前后夹击）、`relay` + `relayLines`（车轮战）、`adds`（带随从）、`place`（固定站位）、`formation:{kind,n}`（天罡北斗阵，阵眼轮换）、`maze`（桃花阵，阵眼石未破时绕回、本体免伤）、`spar:'guo'` + `unlock`（单挑切磋，赢了学招，输了不算死）、`escort:'start'|'end'`（背着黄蓉，不能换人）、`optional` + `cave`（支线山洞，按 R / 「入」才进）、`narrow`（窄木桥场地）、`pre`/`post`/`lostPost` 对话。
- 敌人字段：`flee:{at,catchable,time,line}`、`blind`、`unflinch`、`slippery`、`static`、`mounted` + 阶段 `dismount`、阶段 `weapon`、招式 `seal`（点穴）/`slow`（药粉）、招式类型 `burrow`（钻土）。
- 修为：终章首领 400、回中首领 200、精英 110、小兵按血量，×(1+0.3×(回-1))；`SD.CH_HP / SD.CH_DMG` 给第四、五回首领加压。
- 存档 `lay`（布局版本 = `SD.LAYOUT`）：旧布局存档的回中进度从该回开头重来，遗落修为挪到开头附近。
- 测试：`node test.js`（当时 63 项，新增 `test-b28.js`；现在全量用 `bash tools/runall.sh`）；截图：`node tools/b28shots.js`，总览 `shots/b28-portraits.png`。
