# 逐帧动画（B）正式铺开 —— 2026-12-08 14:35 起
主公选定 B（逐帧手绘）替换新版水墨的两姿势精灵。规则：不碰 shediao-v1 存档；画风开关与旧版保持可用；每批：备份→全测（已知平衡警告保持）→部署→/healthz + 页面与全部分包逐字节校验。
目录：anim/（gen 生成图、frames 切帧、clips 对比）；工具 anim/*.py；进度写本文件。

## 计划
1. 郭靖、黄蓉：跑 8 帧、跳（起/顶/落）、翻滚 3、受击/倒地/起身、每招 预备/出手/收势；补间（挤压、微位移）；描墨边；随转身翻转；与命中时机对齐
2. 打包：按回目分包（首屏 = 郭黄 + 第一回角色）；帧未到/失败 → 两姿势精灵 → 旧版
3. 先发郭黄一批；再按回目铺开首领/精英/杂兵（杂兵一套+换色；首领至少 idle/run/attack/hit-knockdown）

## 日志
- 14:40 生成图已存 anim/gen/：guo-run8(b版)、huang-run8、guo-move、huang-move、guo-hit；huang-hit 被内容策略拦，改写重试
- 14:42 郭黄 12 张帧图齐：{guo,huang}-{run8,move,hit,atk1,atk2,atk3}.jpg
- 14:49 渲染接入 template.html（drawAnimFigure，回退：逐帧→两姿势→旧版）；build.py 逐帧帧进 fig/aN 分包（a1 页面一开就拉）；index 1,334,152 B，a1 533,301 B；本地录制 anim/clips/raw/b1-*
- 14:53 **第 1 批（郭靖、黄蓉）已部署**：deployment cf4582bbf6a74e14974feda581b71495；VERIFY_OK（healthz ok；index 1,334,152 B 与 a1 533,301 B、c2–c5 逐字节一致）
  - 帧数：郭靖 35（177,684 B webp），黄蓉 38（220,026 B webp）；BODYH 230，q70/alpha55
  - 对比：anim/clips/batch1-guo-huang_old-vs-new.mp4
  - 测试：runall 全过（test-prog 已知警告保留）；新增 test-anim.js（12 项）；test-aiart.js 适配 aN 分包（正则/等待时长/排除 @ 帧，断言未放宽）
  - 备份：backup-before-anim/（源码+site），backup-live-before-anim1/（线上 index + c2–c5）
## 第 2 步：按回目铺开敌人（下一步）
- 14:56 第一回敌人帧图：jinbing-g、chen-a/b、mei-a/b、mzt-a/b、sangkun-a/b 可用；archer/mazei 跑步行不像跑 → 以 jinbing-g 为姿势参考重生成
- 15:04 **第 2 批（第一回：金兵、马贼、弓手、陈玄风、梅超风、马贼头领、桑昆）已部署**：deployment c86209c0c03d474d92bf4a41e1065446；VERIFY_OK
  - 分包改为 a0 = 郭黄（533,301 B，页面一开就拉），a1 = 第一回角色（794,075 B）；index 1,342,869 B
  - 杂兵一张 8 帧（跑 4、预备、出手、受击、躺），站立沿用两姿势 idle；首领两张 16 帧（跑 6、站、跳、预备/出手/收势、施放、受击、飞出/躺/起身）
  - 对比：anim/clips/batch2-ch1-cast_old-vs-new.mp4；测试 runall 全过（test-anim 13 项）
  - 备份：backup-live-before-anim2/
- 15:08 第二回素材：lamam-g/shield-g（只用本人参考重画，v1 串了马贼的受击姿势弃用）、spear-g+spear-h、wushi-g+wushi-h、hou-a/b/c 已存 anim/gen；教训：不要用别人的图做姿势参考，会串人
- 15:09 已存 lama-a/b、liang-a/b、oyk-a/b（lama-a 第 3 格是趴地，弃用为 null）
- 15:11 第二回 11 个角色素材齐，sheets.json 已加
- 15:12 第二回 11 角色已切帧（hou16 lama15 lamam8 liang16 oyk16 peng16 sha15 shield8 spear8 wushi8 wyk16），build 完成
- 15:16 第 3 批（第二回）runall 全过 TOTAL_FAIL=0；对比片 anim/clips/batch3-ch2-cast_old-vs-new.mp4；备份 backup-live-before-anim3/；a2 1,263,993 B；worker 原始 5.15MB/gzip 3.68MB（超过免费档 3MB，看部署是否被拒）
- 15:17 部署方式改：MCP 单次请求上限 4MB 被拒（第 3 批 5.2MB）→ 分包改放 Workers KV（namespace shediao-fig = 99fe398c82ce4b2d86e54f3b40debc53，kv-ns.txt），build.py 生成 deploy-kv/<chunk>.txt 逐个上传，worker 只带页面+名单（deploy-code 1.43MB）。7 个分包已上传 KV；c3 回读 sha 校验一致。旧 build.py 存 backup-live-before-anim3/build.py.pre-kv
- 15:18 **第 3 批（第二回 11 角色）已部署**：deployment 47b6e69c949e45e9bc95b3bdd20e5a2e（07:17:58Z = 15:17 UTC+8）；VERIFY_OK（index 1,356,401 B，a0/a1/a2/c2-c5 逐字节一致，未知分包 404）；部署后 runall 复跑 TOTAL_FAIL=0。下一步：第三回 hong huaying hys shenu yapu ypt zhou
- 15:20 第三回素材：huaying-g shenu-g yapu-g hong-a/b ypt-a 已存
- 15:21 第三回素材齐：ypt-b zhou-a/b hys-a/b 已存
- 15:22 第三回 7 角色已切帧（hong14 huaying8 hys15 shenu8 yapu8 ypt16 zhou15），build 完成
- 15:25 **第 4 批（第三回 7 角色）已部署**：deployment a84a7262d5a34c179083eb1f606fb2f3（07:25:08Z = 15:25 UTC+8）；a3 779,260 B 先进 KV；runall TOTAL_FAIL=0；对比片 anim/clips/batch4-ch3-cast_old-vs-new.mp4；备份 backup-live-before-anim4/。下一步第四回 daoke elder1-4 qqr qqz tiezhang xz yinggu
- 15:26 第四回小批（杂兵）：daoke-g、tiezhang-g 已存并切帧（各 8 帧）
- 15:28 **第 5 批（第四回杂兵 daoke/tiezhang）已部署**：deployment dc623be6f22643b48a12d40c66f59454（07:28:09Z = 15:28 UTC+8）；a4 123,121 B 进 KV；runall TOTAL_FAIL=0；对比片 anim/clips/batch5-ch4-grunts_old-vs-new.mp4；备份 backup-live-before-anim5/。剩：第四回 elder1-4 qqr qqz xz yinggu；第五回全部
- - 15:32 第 6 批素材：elder1（青袍长老） a/b 已存
- 15:32 第 6 批素材：elder2（独眼长老） a/b 已存
- 15:32 第 6 批素材：elder3（铁枪长老） a/b 已存
- 15:32 第 6 批素材：elder4（飞刀长老） a/b 已存
- 15:32 第 6 批素材：qqr（裘千仞） a/b 已存
- 15:32 第 6 批素材：qqz（裘千丈） a/b 已存
- 15:33 第 6 批素材：xz（香主）a/b 已存
- 15:33 第 6 批素材：yinggu（瑛姑）a/b 已存
- 15:34 第 6 批 8 角色已切帧（各 16 帧；elder2-b 首版两格粘连，重画一张，旧版存 elder2-b-v1）
- 15:37 **第 6 批（第四回精英/首领 8 个）已部署**：deployment fe19901b64f740d19701e310ca82d720（07:37:23Z = 15:37 UTC+8）；a4 → a4.cb9638f321.json 1,171,005 B；runall TOTAL_FAIL=0；对比片 anim/clips/batch6-ch4-elites-bosses_old-vs-new.mp4；备份 backup-live-before-anim6/
- 15:39 第 7 批素材：qinwei（禁卫）-g 已存
- 15:39 第 7 批素材：daoshi（北斗道士）-g 已存
- 15:39 第 7 批素材：oyf（欧阳锋）a/b 已存
- 15:39 第 7 批素材：chen2（陈玄风二战）a/b 已存
- 15:41 第 7 批素材：mei2（梅超风二战） a/b 已存
- 15:41 第 7 批素材：qiu（丘处机） a/b 已存
- 15:41 第 7 批素材：wanyan（完颜洪烈） a/b 已存
- 15:41 第 7 批素材：yipin（一品堂）a/b 已存；第五回素材齐
- 15:42 第 7 批 9 套已切帧（chen2 16、mei2 15、oyf 15、oyf2 15 = oyf 同套帧压暗偏灰紫、qiu 16、wanyan 16、yipin 16、qinwei 8、daoshi 8）
- 15:45 **第 7 批（第五回 9 套）已部署**：deployment 0a57a4c6a1ac4f59b74302aca7a32d50（07:45:31Z = 15:45 UTC+8）；a5.9236ffa404.json 1,078,830 B；runall TOTAL_FAIL=0；对比片 anim/clips/batch7-ch5-cast_old-vs-new.mp4；备份 backup-live-before-anim7/。杂兵站立帧：未做（每种需单独生成，不算便宜），站立仍用两姿势
- 15:47 [跑步跳帧反馈] 开始诊断
- [15:53] runfix.py 写好(躯干锚点/排序/光流补帧/mismatch 守卫 QMAX=.10);guo/huang 已处理(16/14 帧),frames-raw 存原图。事故:json dump 崩溃清空 frames/meta.json,已从 backup-before-anim7 恢复(已改成原子写)。下一步引擎 animPh/rc/b
- [15:59] 引擎改完(R.animD 距离驱动/rc/bob/起跑归零/跑↔站淡入淡出/无 idle_0 回退);clip: anim/clips/runfix-batchA-guo-huang_old-vs-new.mp4。下一步:测试、备份、上传、部署 A 批
- [16:01] **跑步修复 A 批(郭靖/黄蓉+距离驱动引擎)已部署**:deployment 3185953fc54b4cc891698563106471d1(08:01:06Z=16:01 UTC+8);a0 → a0.f04f75939c.json 620,251 B(原 533,301);index 1,394,214 B;VERIFY_OK;runall TOTAL_FAIL=0(test-anim 14 项);对比片 anim/clips/runfix-batchA-guo-huang_old-vs-new.mp4;备份 backup-live-before-anim8/。下一步:全角色 runfix。
- [16:07] 全角色 runfix 完成(hong 重生成 hong-run8.jpg;剔除蹲伏/飞扑异类帧),runall TOTAL_FAIL=0,准备上传 a1-a5 + 部署;clip runfix-batchB-enemies_old-vs-new.mp4;备份 backup-live-before-anim9
- [16:07] **跑步修复 B 批(全角色)已部署**:deployment e230711f705c4810838e8b3d01392092(08:07:32Z=16:07 UTC+8);a1 999,x B→998,567/a2 1,555,547/a3 970,558/a4 1,459,502/a5 1,331,206;index 见 verify;runall TOTAL_FAIL=0。备份 backup-live-before-anim9/。
- [22:30] **龙战于野大招修复已部署**:deployment 1270ab6de17c46fab20ffd74068c84e5(14:28:47Z=22:28 UTC+8)。根因:龙战于野放大金龙时把底边下移到 y<-10,stepProjs 当成落地弹道删掉。修复:底边不变、向上长大,绘制按 p.big 放大;deny 提示改 2.5s+底衬。runall TOTAL_FAIL=0;备份 backup-live-before-skillfix2/
