# AI 画风全量铺开进度（自动记录）
- [x] 2026-12-08 12:10 分包加载：build.py 按回目输出 site/fig/cN.<hash>.json，worker /fig/ 路由；首屏只内嵌郭靖黄蓉+第一回。test-aiart.js 9 项。
- [ ] 第一回精灵：jinbing archer mazei mzt(仅下马) sangkun chen mei
- [ ] 第二回 ... 第五回
旧版保留：骑马状态、桃花阵/阵眼石、毒蛇、背黄蓉段
- [x] 第一回 7 套精灵已生成（jinbing archer mazei mzt sangkun chen mei），流水线 aiart/pipeline.py + sheets.json
- [x] 12:20 批次1（分包加载 + 第一回）已部署 deployment d3972013b4b5439896506bf37a4e3331，verify OK。备份 backup-before-aiart-ch1/。对比图 shots/ch1/compare-ch1-classic-left_ai-right.jpg
  - 渲染修正：姿势硬切（不交叉淡化）、光晕改为彩色描边（不用 shadowBlur）、出招预警叠同色薄光
- [x] 12:29 批次2（第二回 11 套：wushi spear shield hou peng sha lama lamam liang oyk wyk）deployment e9467446878649a5afd9c3388d88d1c3 verify OK；备份 backup-before-aiart-ch2/；对比 shots/ch2/compare-ch2-classic-left_ai-right.jpg。另：归一化改按身体高度（忽略高举细兵器），受击闪白改半透明叠加
- [x] 12:36 批次3（第三回 6 套：yapu shenu ypt zhou hong huaying；hys 已有）deployment 715d0ef2c45b41e2ada0c0a5e0511078 verify OK；备份 backup-before-aiart-ch3/；对比 shots/ch3/compare-ch3-classic-left_ai-right.jpg
- [x] 12:46 批次4（第四回 10 套：tiezhang daoke xz qqz elder1-4 yinggu(重生成) qqr）deployment 11a5565e2816407a8bcdabb610131ba8 verify OK；备份 backup-before-aiart-ch4/；对比 shots/ch4/compare-ch4-classic-left_ai-right.jpg（含 kindshots.js 补拍的瑛姑、后两长老）；pipeline 增加分割残片清除
- [x] 12:53 批次5（第五回 8 套：yipin wanyan qinwei mei2 chen2 qiu daoshi(北斗道士共用) oyf2）deployment 0d053178736a4eb6ab9ff275d20e2346 verify OK；备份 backup-before-aiart-ch5/；对比 shots/ch5/compare-ch5-classic-left_ai-right.jpg。全部回目完成。
- [x] 12:57 第一回对比图用最终版本重拍（本地 18746，与线上逐字节一致）。全部完成，见最终汇报。
