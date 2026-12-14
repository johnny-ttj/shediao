# 动画原型（郭靖、黄蓉）—— 仅本地，不部署（2026-12-08 14:11 起）
目录：proto-anim/（gen 生成图、parts 部件、frames 逐帧、clips 视频、shots 截图）
原型构建输出 proto-anim/site-proto/index.html（不碰 site/、deploy-code.txt、template.html）
- [ ] A 部件骨骼：生成部件图 → 切件 → 原型页按代码骨骼驱动
- [ ] B 逐帧：跑步 6 帧 + 跳/闪/受击/倒地/攻击帧
- [ ] 录制片段 + 对比（剪纸版 / A / B）
- [ ] 体积、工时估算
- [x] 14:20 生成图 9 张已存 proto-anim/gen/（guo/huang parts、run6、act5、atk5；huang-torso 无臂躯干补生成）
- [x] 14:35 A 部件已切：proto-anim/parts.py → parts/{guo,huang}/*.webp + parts/rig.json（webp：郭靖 8.9 KB，黄蓉 10.5 KB）
- [x] 14:37 B 逐帧已切：proto-anim/frames.py → frames/{guo,huang}/{run,atk,act}_N.webp（32 帧；webp：郭靖 152 KB，黄蓉 181 KB）
- 下一步：proto-anim/proto-build.py + template-proto.html（drawRig / drawFrames），录屏脚本 capture.js

## 14:25 原型页与录制
- proto.js（A 部件骨骼 protoRigDraw + B 逐帧 protoFrameKey）、proto-build.py → proto-anim/site-proto/index.html（本地 127.0.0.1:18747，不碰 site/ 与 deploy-code.txt）
- A：两片衣摆各随同侧大腿×0.6 + 弹簧摆，整体离屏后描墨边；郭靖 rig 录制正常
- capture.js：手动 rAF 30fps；截图须 captureBeyondViewport:false（否则 resize 清屏成黑帧）

## 14:31 完成（未部署）
- 片段：proto-anim/clips/{guo,huang}-{paper,rig,frames}.mp4/.gif；并排对比 compare-{guo,huang}.mp4/.gif、compare-both.mp4
- 关键帧对照：proto-anim/shots/compare-{guo,huang}-rows_paper-rig-frames.png（行：现行/A/B；列：跑×2、跳、翻滚、连击×4、重击、受击、倒地）
- 体积：现行 guo 27.3KB/huang 24.2KB；A guo 8.9KB/huang 10.0KB；B guo 151.7KB/huang 181.3KB
- 修正：黄蓉躯干去掉误留的木杆；手臂长度上限 16/14.5；逐帧模式倒地不再二次旋转；rig 放大到 /78
- template.html / site/ / deploy-code.txt 未改动
