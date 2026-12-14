# 测试

## 运行
```bash
cd tools && npm install && cd ..   # puppeteer-core，截图类测试需要
bash tools/runall.sh              # 全部套件，最后一行须为 TOTAL_FAIL=0
```
- `tools/runall.sh` 写死了 `cd /workspace/shediao`，换目录检出时要改。
- `node test.js` 只跑 test-core、test-art、test-sim、test-prog、test-more、test-b28 六个套件，不是全量。
- 每个套件用 `✓` / `✗` 标记，runall 统计 `✗` 的个数。

## 套件
| 套件 | 覆盖 |
|---|---|
| test-core | 基础战斗、首领流程、存档读写 |
| test-art | 美术资源静态检查、存档键仍为 shediao-v1 |
| test-sim | 自动玩家全章节通关模拟 |
| test-prog | 修为、境界、天赋、心法、葫芦、死亡遗落、存档迁移、自动玩家对比 |
| test-more | 重新开始、章节重打、二周目、隐藏试炼、新首领 |
| test-b28 | 28 位首领、同回多首领、联手/车轮/夹击等 |
| test-skill | 绝招预输入、龙战于野 |
| test-tanzhi | 弹指神通距离衰减 |
| test-aiart | 画风切换、分包加载（puppeteer） |
| test-facing | 攻击中转向 |
| test-anim | 逐帧动画选帧与命中时机（puppeteer） |
| test-bossintro | 首领入场过场 |
| test-puzzle | 隐藏试炼机关 |
| test-endings | 多结局、选择点、存档字段 |

## 约定
- 每个新功能都要加测试，并把新套件加进 `tools/runall.sh`。
- 测试遇到「放过 / 出手」选择时，`testlib.js` 默认自动选「出手」（`SD.autoChoice`）；要自己选的套件把它设为 `null`。
- 不要为了通过而放宽断言；平衡阈值见 `docs/BALANCE.md`。
- 截图脚本在 `tools/`（puppeteer），截图放 `shots/`，不进仓库。
