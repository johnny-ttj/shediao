# 美术流水线

游戏有两套人物画风，玩家可在标题页/暂停菜单切换，选择存在 localStorage 键 `shediao-art`（`ai` = 新版水墨，`classic` = 旧版代码绘制）。旧版和开关必须保留。

## 三层回退（新版画风下）
逐帧动画（`anim/frames`）→ 两姿势 AI 精灵（`aiart/web/<id>_idle/_atk.webp`）→ 旧版代码绘制。某个角色的帧没加载齐，就用下一层。

## 素材位置
| 目录 | 内容 |
|---|---|
| `art/src`、`art/web` | 立绘原图与压缩后的 webp（`python3 art/pack.py`）。用于标题页、对话头像、HUD、首领登场卡。 |
| `aiart/gen`、`aiart/src` | AI 生成的两姿势精灵原图。 |
| `aiart/sheets.json` | 每个精灵的来源图与翻转设置。 |
| `aiart/web/` | 切好的两姿势精灵 `<id>_idle.webp` / `<id>_atk.webp` 和 `meta.json`。 |
| `anim/sheets.json` | 逐帧动画：每个角色的 `upx`（源图像素→逻辑单位）和每张帧图对应的帧名。 |
| `anim/frames/<id>/` | 切好的帧 `<帧名>.webp`，加 `frames/meta.json`（每帧的尺寸、脚底/锚点）。 |
| `anim/anim.js` | 选帧逻辑（跑、跳、翻滚、受击、每招的预备/出手/收势）。 |

## 步骤
1. **两姿势精灵**：`cd aiart && python3 pipeline.py <id> ...`（灰底双姿势图 → 抠图 → 分左右 → 按 idle 高度归一 → 描边 → `web/`）。
2. **逐帧切图**：`cd anim && python3 cut.py`（按 `sheets.json` 输出 `frames/<id>/<帧名>.webp` 和 `meta.json`）。
3. **跑步帧后处理**：`python3 runfix.py [角色...]`（躯干锚点对齐、循环顺序、补帧）。之前出现过 `meta.json` 被写坏的事故，写文件要保持原子写。
4. **检查**：`python3 contact.py` 出接触表；`anim/rows.py`、`runstrip.py` 排帧对比；`capture.js`、`caprun.js` 等用 puppeteer 录制，`mkcmp.sh`、`mkrun.sh`、`sheet.sh` 合成对比片/对照图。原始帧和对比片不进仓库。
5. **同步逻辑**：改了 `anim/anim.js`，运行 `bash tools/sync-anim.sh`，把新版整段替换进 `template.html`（以 `anim/anim.prev.js` 为旧版，成功后更新 prev）。
6. `python3 build.py`：`aiart/chunkmap.js` 算出每个角色首次出场的回目，精灵进 `cN` 分包，逐帧帧进 `aN` 分包（`a0` = 郭靖、黄蓉）。分包名带内容哈希。
7. 测试 `bash tools/runall.sh`（含 `test-aiart.js`、`test-anim.js`、`test-art.js`），然后按 AGENTS.md 的部署步骤备份、部署、按需上传变化的分包、校验。

## 经验
- 跑步帧要用躯干（头+胸）做锚点，用双脚中点会让身体左右晃。
- 生成帧图时不要拿别的角色当姿势参考，容易串姿势。
- 帧未到或加载失败时自动回退，不能出现空白人物。
- 详细过程见 `progress/aiart-rollout.md`、`progress/anim-rollout.md`、`progress/anim-proto.md`。
