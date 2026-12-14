// 射雕英雄传 · 横版动作 —— 纯逻辑引擎（Node / 浏览器通用，全局 SD）
(function (root) {
'use strict';
const SD = {};
const DT = 1 / 60, GRAV = 2300, ARENA_W = 720, SAVE_KEY = 'shediao-v1';
SD.DT = DT; SD.GRAV = GRAV; SD.ARENA_W = ARENA_W; SD.SAVE_KEY = SAVE_KEY;

function mkRng(seed) { let a = (seed >>> 0) || 1; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sgn = v => v < 0 ? -1 : 1;
SD.mkRng = mkRng;

// ───────── 难度 ─────────
const DIFF = {
  // enemyDmg 全体敌人伤害；bossDmg 首领/精英额外倍率；bossHp 首领血量（另有固定 ×1.2）；minionHp 小兵血量；windup 前摇倍率（小=更快）
  // chickens 葫芦次数；tokens 同时出手的小兵数；aggr 出招间隔倍率（小=更凶）；chain 首领连招接续概率；nd 新增的“需闪避”招式是否出现
  easy: { key: 'easy', name: '简单', enemyDmg: 0.6, bossDmg: 1, playerDmg: 1.2, bossHp: 0.85, minionHp: 1, windup: 1.25, chickens: 5, tokens: 2, iframes: 0.8, regen: 4, revive: 25, aggr: 1.2, chain: 0, nd: false, xp: 1 },
  normal: { key: 'normal', name: '正常', enemyDmg: 1.4, bossDmg: 1.45, playerDmg: 1.0, bossHp: 2.1, minionHp: 1.25, windup: 0.95, chickens: 3, tokens: 3, iframes: 0.2, regen: 1.5, revive: 0, aggr: 0.6, chain: 0.55, nd: true, xp: 1 },
  hard: { key: 'hard', name: '困难', enemyDmg: 1.65, bossDmg: 1.55, playerDmg: 1.0, bossHp: 2.5, minionHp: 1.4, windup: 0.85, chickens: 2, tokens: 4, iframes: 0.15, regen: 1, revive: 0, aggr: 0.5, chain: 0.75, nd: true, xp: 1.25 }
};
SD.DIFF = DIFF;
SD.DIFF_ORDER = ['easy', 'normal', 'hard'];

// ───────── 武功 ─────────
const SKILLS = {
  kanglong: { name: '降龙十八掌·亢龙有悔', hero: 'guo', desc: '郭靖绝招。耗内力 50，推出一条金龙，贯穿面前所有敌人。' },
  dagou: { name: '打狗棒法·天下无狗', hero: 'huang', desc: '洪七公所传，黄蓉绝招。耗内力 40，棒影翻飞连击周身，施展时刀枪不入。' },
  feilong: { name: '降龙十八掌·飞龙在天', hero: 'guo', desc: '郭靖跳到空中按重击，凌空一掌劈落，落地震飞四周敌人。' },
  mantian: { name: '弹指神通·满天花雨', hero: 'huang', desc: '黄药师亲授。黄蓉重击一次弹出三枚石子，近处更狠；飞远了会乏力，并消耗内力。' },
  jiuyin: { name: '九阴真经·易筋锻骨', hero: 'both', desc: '二人所受伤害减少两成五，内力自行回复，体力上限提高。' },
  shuanglong: { name: '降龙十八掌·双龙取水', hero: 'guo', desc: '洪七公切磋所传。亢龙有悔一次推出两条金龙。' }
};
SD.SKILLS = SKILLS;

// ───────── 主角 ─────────
const HEROES = {
  guo: { key: 'guo', name: '郭靖', hp: 230, speed: 235, jump: 780, jumps: 1, w: 38, h: 78, dodge: { dur: 0.40, inv0: 0.02, inv1: 0.32, speed: 480 },
    light: 'g_l1', heavy: 'g_hv', air: 'g_air', skill: 'g_sk', skillCost: 50, skillReq: 'kanglong', enter: 'g_in' },
  huang: { key: 'huang', name: '黄蓉', hp: 170, speed: 290, jump: 820, jumps: 2, w: 30, h: 72, dodge: { dur: 0.34, inv0: 0.02, inv1: 0.30, speed: 570 },
    light: 'h_l1', heavy: 'h_hv', air: 'h_air', skill: 'h_sk', skillCost: 40, skillReq: 'dagou', enter: 'h_in' }
};
SD.HEROES = HEROES;
const PERFECT_WIN = 0.17;

const MOVES = {
  g_l1: { cat: 'light', pose: 'punch', dur: 0.30, cancel: 0.16, lunge: 150, next: 'g_l2', hits: [{ t: 0.09, x: 8, w: 64, y: 18, h: 50, dmg: 9, kb: 150, stun: 0.38 }], fx: 'jab' },
  g_l2: { cat: 'light', pose: 'punch2', dur: 0.32, cancel: 0.17, lunge: 150, next: 'g_l3', hits: [{ t: 0.10, x: 8, w: 66, y: 18, h: 50, dmg: 10, kb: 150, stun: 0.38 }], fx: 'jab' },
  g_l3: { cat: 'light', pose: 'gpalm3', dur: 0.52, cancel: 0.36, lunge: 260, hits: [{ t: 0.16, x: 4, w: 82, y: 10, h: 62, dmg: 17, kb: 420, kbY: 220, stun: 0.6, hs: 6, shake: 4, heavy: true, qi: 5 }], fx: 'palm' },
  g_hv: { cat: 'heavy', pose: 'gheavy', dur: 0.62, cancel: 0.48, lunge: 200, armor: true, hits: [{ t: 0.24, len: 0.08, x: 4, w: 92, y: 8, h: 66, dmg: 24, kb: 520, stun: 0.7, kd: true, hs: 7, shake: 6, heavy: true, qi: 6 }], fx: 'palmBig' },
  g_hv2: { cat: 'heavy', pose: 'gheavy2', dur: 0.70, cancel: 0.55, lunge: 260, armor: true, hits: [{ t: 0.16, len: 0.10, x: 0, w: 122, y: 0, h: 84, dmg: 42, kb: 700, kbY: 260, kd: true, hs: 10, shake: 10, heavy: true, qi: 8 }], spawn: [{ t: 0.18, proj: 'shock' }], fx: 'palmBig' },
  g_air: { cat: 'light', pose: 'airkick', air: true, dur: 0.34, cancel: 0.24, hits: [{ t: 0.08, x: 0, w: 62, y: -16, h: 62, dmg: 10, kb: 180, stun: 0.38 }], fx: 'kick' },
  g_land: { cat: 'heavy', pose: 'slam', dur: 0.48, cancel: 0.34, hits: [{ t: 0.0, len: 0.09, c: true, x: 0, w: 250, y: 0, h: 64, dmg: 30, kb: 480, kbY: 300, kd: true, hs: 8, shake: 12, heavy: true, qi: 6 }], fx: 'slam' },
  g_sk: { cat: 'skill', pose: 'dragon', dur: 0.85, inv: [0, 0.6], hits: [], spawn: [{ t: 0.30, proj: 'dragon' }], fx: 'dragon' },
  g_in: { cat: 'light', pose: 'palm', dur: 0.40, cancel: 0.26, lunge: 240, hits: [{ t: 0.10, x: 4, w: 80, y: 10, h: 60, dmg: 14, kb: 320, stun: 0.5, heavy: true }], fx: 'palm' },
  h_l1: { cat: 'light', pose: 'hpalm', dur: 0.22, cancel: 0.11, lunge: 170, next: 'h_l2', hits: [{ t: 0.06, x: 6, w: 60, y: 20, h: 48, dmg: 6, kb: 110, stun: 0.32 }], fx: 'petal' },
  h_l2: { cat: 'light', pose: 'hpalm2', dur: 0.22, cancel: 0.11, lunge: 170, next: 'h_l3', hits: [{ t: 0.06, x: 6, w: 60, y: 20, h: 48, dmg: 6, kb: 110, stun: 0.32 }], fx: 'petal' },
  h_l3: { cat: 'light', pose: 'hpalm3', dur: 0.24, cancel: 0.12, lunge: 170, next: 'h_l4', hits: [{ t: 0.07, x: 6, w: 62, y: 20, h: 48, dmg: 7, kb: 120, stun: 0.32 }], fx: 'petal' },
  h_l4: { cat: 'light', pose: 'spinkick', dur: 0.42, cancel: 0.30, lunge: 220, hits: [{ t: 0.12, x: -10, w: 84, y: 10, h: 58, dmg: 12, kb: 380, kbY: 180, stun: 0.55, hs: 5, shake: 3, qi: 4 }], fx: 'spin' },
  h_hv: { cat: 'heavy', pose: 'flick', dur: 0.52, cancel: 0.40, hits: [], spawn: [{ t: 0.12, proj: 'pellet' }], fx: 'flick' },
  h_air: { cat: 'light', pose: 'airkick', air: true, dur: 0.30, cancel: 0.20, hits: [{ t: 0.07, x: 0, w: 58, y: -12, h: 58, dmg: 8, kb: 160, stun: 0.32 }], fx: 'kick' },
  h_airhv: { cat: 'heavy', pose: 'flick', air: true, dur: 0.46, cancel: 0.36, hits: [], spawn: [{ t: 0.10, proj: 'pelletDown' }], fx: 'flick' },
  h_sk: { cat: 'skill', pose: 'staff', dur: 1.05, inv: [0, 1.05], lunge: 120, hits: [0, 1, 2, 3, 4, 5].map(k => ({ t: 0.1 + 0.15 * k, len: 0.06, c: true, x: 24, w: 180, y: 0, h: 84, dmg: k === 5 ? 16 : 9, kb: k === 5 ? 460 : 90, kbY: k === 5 ? 240 : 0, stun: 0.45, kd: k === 5, qi: 0, hs: k === 5 ? 7 : 2, shake: k === 5 ? 6 : 1, heavy: k === 5 })), fx: 'staff' },
  h_in: { cat: 'light', pose: 'spinkick', dur: 0.36, cancel: 0.24, lunge: 260, hits: [{ t: 0.10, x: -6, w: 72, y: 10, h: 56, dmg: 10, kb: 300, stun: 0.45 }], fx: 'spin' },
  item: { pose: 'eat', dur: 0.75, hits: [] },
  // —— 天赋招式 ——
  g_ctr: { cat: 'heavy', pose: 'gtail', dur: 0.62, cancel: 0.46, lunge: 340, inv: [0, 0.42], hits: [{ t: 0.14, len: 0.1, x: -10, w: 120, y: 0, h: 80, dmg: 40, kb: 620, kbY: 260, kd: true, hs: 10, shake: 9, heavy: true, qi: 10, poise: 70 }], fx: 'palmBig' },
  h_ctr: { cat: 'light', pose: 'staff', dur: 0.56, cancel: 0.4, lunge: 300, inv: [0, 0.42], hits: [{ t: 0.08, len: 0.06, c: true, x: 20, w: 150, y: 0, h: 80, dmg: 15, kb: 120, stun: 0.5, qi: 4, hs: 4 }, { t: 0.24, len: 0.07, c: true, x: 30, w: 170, y: 0, h: 84, dmg: 22, kb: 460, kbY: 220, kd: true, heavy: true, qi: 6, hs: 8, shake: 6, poise: 40 }], fx: 'staff' },
  h_l5: { cat: 'light', pose: 'staff', dur: 0.5, cancel: 0.34, lunge: 200, hits: [{ t: 0.08, len: 0.06, c: true, x: 22, w: 140, y: 0, h: 78, dmg: 8, kb: 100, stun: 0.45, qi: 3, hs: 3 }, { t: 0.22, len: 0.07, c: true, x: 28, w: 156, y: 0, h: 80, dmg: 14, kb: 420, kbY: 200, kd: true, heavy: true, qi: 5, hs: 6, shake: 4 }], fx: 'staff' }
};
SD.MOVES = MOVES;

const PROJ = {
  dragon: { team: 'p', cat: 'skill', kind: 'dragon', speed: 760, w: 130, h: 92, y: 6, dmg: 55, kb: 620, kbY: 260, kd: true, pierce: true, life: 0.95, heavy: true, hs: 6, shake: 8, poise: 70, qi: 0 }, // 绝招命中不回内力（原来按重击算每个敌人 +6，穿透打一群就回满，能无限连放）
  shock: { team: 'p', cat: 'heavy', kind: 'shock', speed: 620, w: 50, h: 54, y: 0, dmg: 18, kb: 400, pierce: true, life: 0.45, heavy: true },
  pellet: { team: 'p', cat: 'heavy', pelletP: true, kind: 'pellet', speed: 860, w: 18, h: 18, y: 44, dmg: 12, kb: 100, stun: 0.2, life: 0.48, qi: 3, hs: 1 },
  pelletDown: { team: 'p', cat: 'heavy', pelletP: true, kind: 'pellet', speed: 700, vy: -580, w: 18, h: 18, y: 0, dmg: 12, kb: 100, stun: 0.2, life: 0.5, qi: 3, hs: 1 },
  arrow: { team: 'e', kind: 'arrow', speed: 500, w: 32, h: 10, y: 46, dmg: 9, life: 1.8, kb: 160 },
  snake: { team: 'e', kind: 'snakep', speed: 290, w: 40, h: 22, y: 0, dmg: 9, life: 2.2, kb: 160 },
  palm: { team: 'e', kind: 'palmwind', speed: 470, w: 54, h: 56, y: 16, dmg: 12, life: 1.3, kb: 300 },
  stone: { team: 'e', kind: 'stone', speed: 460, w: 20, h: 20, y: 50, dmg: 8, life: 1.5, kb: 140 },
  needle: { team: 'e', kind: 'needle', speed: 620, w: 24, h: 8, y: 50, dmg: 8, life: 1.3, kb: 100 },
  tanzhi: { team: 'e', kind: 'epellet', speed: 700, w: 18, h: 18, y: 50, dmg: 11, life: 1.6, kb: 160 },
  fan: { team: 'e', kind: 'fan', speed: 520, w: 34, h: 26, y: 46, dmg: 11, life: 1.5, kb: 200 },
  wave: { team: 'e', kind: 'wave', speed: 400, w: 40, h: 50, y: 0, dmg: 12, life: 1.6, kb: 300 },
  ring: { team: 'e', kind: 'ring', speed: 290, w: 34, h: 160, y: 0, dmg: 12, life: 2.6, kb: 260 },
  edragon: { team: 'e', kind: 'dragon', speed: 560, w: 120, h: 84, y: 6, dmg: 22, life: 1.25, kb: 560, kd: true },
  toad: { team: 'e', kind: 'toad', speed: 300, w: 76, h: 76, y: 8, dmg: 20, life: 2.2, kb: 520, kd: true },
  powder: { team: 'e', kind: 'powder', speed: 420, w: 30, h: 30, y: 40, dmg: 6, life: 1.3, kb: 80, slow: 2.6 },
  fall: { team: 'e', kind: 'fall', speed: 0, vy: -720, w: 26, h: 26, y: 520, dmg: 11, life: 1.6, kb: 120 }
};
SD.PROJ = PROJ;

// ───────── 敌人 ─────────
// 招式类型：melee / flurry / dash / leap / proj / rain / wave / summon / blink
function A(o) { return Object.assign({ windup: 0.5, active: 0.15, recover: 0.5, cd: 1.2, weight: 1, range: [0, 70] }, o); }
const ENEMIES = {
  jinbing: { name: '金兵', hp: 42, speed: 105, w: 34, h: 72, skin: 'jin', weapon: 'saber', atks: [A({ type: 'melee', name: '劈砍', windup: 0.55, hit: { x: 4, w: 62, y: 10, h: 56 }, dmg: 10, kb: 220, lunge: 130, cd: 1.3 }),
    A({ type: 'melee', name: '力劈华山', nd: true, windup: 0.9, range: [0, 90], hit: { x: 0, w: 84, y: 0, h: 70 }, dmg: 17, kb: 420, kd: true, lunge: 190, recover: 0.9, cd: 2.2, weight: 0.6 })] },
  mazei: { name: '马贼', hp: 50, speed: 130, w: 34, h: 72, skin: 'bandit', weapon: 'saber', atks: [
    A({ type: 'melee', name: '弯刀', windup: 0.5, hit: { x: 4, w: 64, y: 10, h: 56 }, dmg: 10, kb: 220, lunge: 140 }),
    A({ type: 'dash', name: '冲撞', windup: 0.65, range: [130, 420], speed: 520, active: 0.55, dmg: 12, kb: 320, recover: 0.7, cd: 2.6, weight: 0.8 })] },
  archer: { name: '弓手', hp: 32, speed: 100, w: 32, h: 70, skin: 'jin', weapon: 'bow', keep: [210, 380], atks: [
    A({ type: 'proj', name: '放箭', windup: 0.8, range: [100, 560], proj: 'arrow', n: 1, recover: 0.6, cd: 1.9 }),
    A({ type: 'proj', name: '连珠箭', nd: true, windup: 1.0, range: [150, 560], proj: 'arrow', n: 3, spread: 0.07, aim: true, recover: 0.8, cd: 3.0, weight: 0.5 }),
    A({ type: 'melee', name: '踢', windup: 0.45, range: [0, 60], hit: { x: 0, w: 54, y: 0, h: 50 }, dmg: 7, kb: 260, lunge: 60, cd: 1.2, weight: 2 })] },
  spear: { name: '长枪兵', hp: 56, speed: 95, w: 34, h: 74, skin: 'guard', weapon: 'spear', reach: 100, atks: [A({ type: 'melee', name: '突刺', windup: 0.7, range: [0, 125], hit: { x: 10, w: 112, y: 26, h: 26 }, dmg: 13, kb: 300, lunge: 200, cd: 1.6 }),
    A({ type: 'dash', name: '回马枪', nd: true, windup: 0.85, range: [90, 360], speed: 560, active: 0.4, dmg: 16, kb: 380, kd: true, recover: 0.9, cd: 2.6, weight: 0.6 })] },
  shield: { name: '盾兵', hp: 72, speed: 80, w: 38, h: 74, skin: 'guard', weapon: 'shield', shield: true, atks: [A({ type: 'melee', name: '盾击', windup: 0.55, hit: { x: 4, w: 56, y: 6, h: 62 }, dmg: 11, kb: 340, lunge: 160, cd: 1.5 }),
    A({ type: 'dash', name: '盾冲', nd: true, windup: 0.8, range: [60, 300], speed: 480, active: 0.45, dmg: 14, kb: 420, kd: true, recover: 1.0, cd: 2.6, weight: 0.5 })] },
  wushi: { name: '王府武士', hp: 56, speed: 115, w: 34, h: 74, skin: 'palace', weapon: 'saber', atks: [A({ type: 'flurry', name: '连斩', windup: 0.55, n: 2, gap: 0.2, hit: { x: 4, w: 62, y: 10, h: 56 }, dmg: 8, kb: 160, lunge: 120, cd: 1.6 }),
    A({ type: 'dash', name: '拔刀斩', nd: true, windup: 0.8, range: [100, 380], speed: 640, active: 0.35, dmg: 17, kb: 380, kd: true, recover: 0.9, cd: 2.4, weight: 0.6 })] },
  yapu: { name: '哑仆', hp: 110, speed: 70, w: 44, h: 80, skin: 'mute', weapon: 'fist', armor: true, poise: 40, atks: [A({ type: 'melee', name: '重捶', windup: 0.85, range: [0, 90], hit: { x: 0, w: 92, y: 0, h: 70 }, dmg: 17, kb: 420, kd: true, lunge: 120, recover: 0.8, cd: 1.8 }),
    A({ type: 'leap', name: '泰山压顶', nd: true, windup: 0.95, range: [90, 300], active: 0.7, dmg: 19, aoe: 120, kb: 440, kd: true, recover: 1.0, cd: 2.8, weight: 0.5 })] },
  shenu: { name: '蛇奴', hp: 40, speed: 100, w: 32, h: 70, skin: 'snakeman', weapon: 'none', keep: [170, 330], atks: [
    A({ type: 'proj', name: '放蛇', windup: 0.75, range: [90, 520], proj: 'snake', n: 1, recover: 0.6, cd: 2.2 }),
    A({ type: 'melee', name: '推掌', windup: 0.45, range: [0, 60], hit: { x: 0, w: 56, y: 10, h: 50 }, dmg: 8, kb: 260, lunge: 80, cd: 1.2, weight: 2 })] },
  snake: { name: '毒蛇', hp: 18, speed: 160, w: 42, h: 22, skin: 'snake', weapon: 'none', small: true, atks: [A({ type: 'dash', name: '扑咬', windup: 0.4, range: [0, 110], speed: 400, active: 0.28, dmg: 7, kb: 120, recover: 0.5, cd: 1.2 })] },
  tiezhang: { name: '铁掌帮众', hp: 60, speed: 110, w: 36, h: 74, skin: 'iron', weapon: 'fist', atks: [
    A({ type: 'melee', name: '铁掌', windup: 0.55, hit: { x: 4, w: 60, y: 14, h: 52 }, dmg: 12, kb: 300, lunge: 150, cd: 1.4 }),
    A({ type: 'proj', name: '掌风', windup: 0.7, range: [140, 380], proj: 'palm', n: 1, recover: 0.6, cd: 2.4, weight: 0.6 }),
    A({ type: 'melee', name: '铁砂掌', nd: true, windup: 0.85, range: [0, 95], hit: { x: 0, w: 90, y: 6, h: 64 }, dmg: 18, kb: 440, kd: true, lunge: 200, recover: 0.9, cd: 2.2, weight: 0.6 })] },
  daoke: { name: '跳刀手', hp: 50, speed: 120, w: 34, h: 72, skin: 'iron2', weapon: 'saber', atks: [
    A({ type: 'leap', name: '跃斩', windup: 0.55, range: [100, 330], active: 0.62, dmg: 13, aoe: 90, kb: 300, cd: 2.0 }),
    A({ type: 'melee', name: '横刀', windup: 0.5, hit: { x: 4, w: 62, y: 10, h: 56 }, dmg: 10, kb: 220, lunge: 120 }),
    A({ type: 'flurry', name: '旋风刀', nd: true, windup: 0.75, n: 3, gap: 0.16, range: [0, 100], hit: { x: -10, w: 80, y: 10, h: 56 }, dmg: 9, kb: 200, kd: true, lunge: 200, recover: 0.8, cd: 2.2, weight: 0.6 })] },

  // —— 精英 ——
  chenxuanfeng: { name: '陈玄风', title: '黑风双煞 · 铜尸（打不断）', elite: true, unflinch: true, hp: 420, poise: 80, speed: 150, w: 42, h: 84, skin: 'chen', weapon: 'claw', scale: 1.12,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'flurry', name: '九阴白骨爪', windup: 0.6, n: 3, gap: 0.16, range: [0, 95], hit: { x: 4, w: 72, y: 16, h: 56 }, dmg: 9, kb: 160, lunge: 220, recover: 0.7, cd: 1.0, chain: '飞身扑击' }),
      A({ type: 'leap', name: '飞身扑击', windup: 0.55, range: [140, 520], active: 0.6, dmg: 14, aoe: 110, kb: 340, recover: 0.8, cd: 1.2 }),
      A({ type: 'dash', name: '铜尸冲撞', windup: 0.7, range: [120, 520], speed: 600, active: 0.5, dmg: 13, kb: 380, recover: 0.9, cd: 1.4, weight: 0.7 })] }] },
  shatongtian: { name: '沙通天', title: '鬼门龙王', elite: true, hp: 480, poise: 90, speed: 130, w: 46, h: 86, skin: 'sha', weapon: 'oar', scale: 1.15,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'melee', name: '铁桨横扫', windup: 0.75, range: [0, 150], hit: { x: -20, w: 170, y: 0, h: 70 }, dmg: 16, kb: 420, kd: true, lunge: 120, recover: 0.8, cd: 1.0, weight: 1.4, chain: '怒涛冲' }),
      A({ type: 'leap', name: '翻江倒海', windup: 0.65, range: [150, 520], active: 0.7, dmg: 15, aoe: 120, kb: 360, waves: { n: 1, h: 46, dmg: 10 }, recover: 0.9, cd: 1.3 }),
      A({ type: 'dash', name: '怒涛冲', windup: 0.7, range: [100, 520], speed: 560, active: 0.55, dmg: 13, kb: 380, recover: 0.8, cd: 1.4, weight: 0.6 }),
      A({ type: 'burrow', name: '钻土偷袭', super: true, windup: 0.75, range: [140, 720], active: 1.1, speed: 360, dmg: 16, aoe: 130, kb: 440, kd: true, recover: 0.9, cd: 1.6, weight: 0.8 })] }] },
  ouyangke: { name: '欧阳克', title: '白驼山少主（打到一半会逃）', elite: true, flee: { at: 0.5, line: '哈哈，黄姑娘，后会有期！' }, hp: 460, poise: 80, speed: 160, w: 38, h: 80, skin: 'oyk', weapon: 'fan', scale: 1.05,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'flurry', name: '折扇点穴', windup: 0.5, n: 3, gap: 0.14, range: [0, 90], hit: { x: 4, w: 64, y: 20, h: 50 }, dmg: 8, kb: 140, lunge: 200, recover: 0.6, cd: 1.0, chain: '神驼雪山掌' }),
      A({ type: 'melee', name: '神驼雪山掌', windup: 0.7, range: [0, 100], hit: { x: 4, w: 86, y: 6, h: 66 }, dmg: 15, kb: 420, kd: true, lunge: 220, recover: 0.8, cd: 1.1 }),
      A({ type: 'proj', name: '飞扇', windup: 0.6, range: [140, 560], proj: 'fan', n: 2, spread: 0.12, aim: true, recover: 0.6, cd: 1.2 }),
      A({ type: 'summon', name: '驱蛇', windup: 0.8, range: [0, 999], kind: 'snake', n: 2, recover: 0.6, cd: 2.0, weight: 0.5, max: 3 })] }] },
  qiuqianzhang: { name: '裘千丈', title: '“铁掌水上飘”（自称 · 会诈败逃跑，追上有赏）', elite: true, flee: { at: 0.25, catchable: true, time: 6, line: '哎哟喂，不打了不打了！（脚底抹油）' }, hp: 320, poise: 60, speed: 120, w: 40, h: 82, skin: 'qqz', weapon: 'fan', scale: 1.05,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'melee', name: '“铁掌开碑”', windup: 1.0, range: [0, 100], hit: { x: 4, w: 80, y: 10, h: 60 }, dmg: 10, kb: 300, lunge: 160, recover: 1.0, cd: 1.0 }),
      A({ type: 'proj', name: '飞石', windup: 0.6, range: [100, 560], proj: 'stone', n: 3, spread: 0.18, aim: true, recover: 0.7, cd: 1.2 }),
      A({ type: 'dash', name: '“水上飘”', windup: 0.7, range: [120, 520], speed: 480, active: 0.6, dmg: 9, kb: 260, recover: 1.0, cd: 1.5 })] },
      { at: 0.4, speed: 1.1, line: '别、别打了！我是他哥哥裘千丈，方才那些……都是装的！', atks: [
      A({ type: 'proj', name: '撒石灰', windup: 0.6, range: [0, 560], proj: 'stone', n: 4, spread: 0.22, aim: true, recover: 0.6, cd: 1.0 }),
      A({ type: 'summon', name: '喊帮众', windup: 0.8, range: [0, 999], kind: 'tiezhang', n: 1, recover: 0.6, cd: 2.0, max: 2 })] }] },
  lingzhi: { name: '灵智上人', title: '密宗 · 大手印', elite: true, hp: 520, poise: 100, speed: 110, w: 48, h: 88, skin: 'lama', weapon: 'fist', scale: 1.18,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'melee', name: '大手印', windup: 0.8, range: [0, 120], hit: { x: 0, w: 120, y: 0, h: 80 }, dmg: 17, kb: 460, kd: true, lunge: 180, recover: 0.8, cd: 1.0, weight: 1.3, chain: '金刚震' }),
      A({ type: 'wave', name: '金刚震', windup: 0.7, range: [0, 600], n: 2, gap: 0.5, h: 46, dmg: 11, speed: 380, recover: 0.7, cd: 1.3 }),
      A({ type: 'leap', name: '天王降魔', windup: 0.6, range: [140, 520], active: 0.7, dmg: 15, aoe: 130, kb: 380, recover: 0.9, cd: 1.3 }),
      A({ type: 'summon', name: '召喇嘛', windup: 0.8, range: [0, 999], kind: 'lamam', n: 2, recover: 0.6, cd: 2.6, weight: 0.5, max: 2 })] }] },

  // —— 首领 ——
  meichaofeng: { name: '梅超风', title: '黑风双煞 · 铁尸（目盲：你一跑动她就听见）', boss: true, blind: true, hp: 900, poise: 120, speed: 170, w: 38, h: 82, skin: 'mei', weapon: 'claw', scale: 1.1,
    phases: [
      { at: 1, speed: 1, atks: [
        A({ type: 'flurry', name: '九阴白骨爪', windup: 0.6, n: 3, gap: 0.14, range: [0, 100], hit: { x: 4, w: 74, y: 16, h: 56 }, dmg: 9, kb: 160, lunge: 240, recover: 0.7, cd: 0.9, weight: 1.3, chain: '白蟒鞭' }),
        A({ type: 'melee', name: '白蟒鞭', windup: 0.75, range: [60, 250], hit: { x: 10, w: 220, y: 22, h: 36 }, dmg: 13, kb: 300, lunge: 0, recover: 0.75, cd: 1.0 }),
        A({ type: 'leap', name: '飞扑', windup: 0.55, range: [160, 560], active: 0.6, dmg: 15, aoe: 110, kb: 340, recover: 0.8, cd: 1.1 })] },
      { at: 0.5, speed: 1.2, line: '九阴白骨爪下，从来不留活口！', atks: [
        A({ type: 'flurry', name: '九阴白骨爪·五连', windup: 0.6, n: 5, gap: 0.12, range: [0, 110], hit: { x: 4, w: 76, y: 16, h: 56 }, dmg: 8, kb: 140, lunge: 260, recover: 0.8, cd: 0.9, weight: 1.3, chain: '摧心掌' }),
        A({ type: 'flurry', name: '九阴白骨爪·摧心', nd: true, super: true, windup: 1.0, n: 7, gap: 0.1, range: [0, 130], hit: { x: 0, w: 86, y: 10, h: 62 }, dmg: 8, kb: 150, kd: true, lunge: 300, recover: 1.1, cd: 1.4, weight: 0.8 }),
        A({ type: 'melee', name: '白蟒鞭', windup: 0.7, range: [60, 260], hit: { x: 10, w: 230, y: 22, h: 36 }, dmg: 13, kb: 300, lunge: 0, recover: 0.7, cd: 1.0 }),
        A({ type: 'dash', name: '摧心掌', windup: 0.6, range: [120, 560], speed: 640, active: 0.5, dmg: 15, kb: 400, recover: 0.9, cd: 1.1 }),
        A({ type: 'leap', name: '飞扑', windup: 0.5, range: [160, 560], active: 0.6, dmg: 15, aoe: 120, kb: 340, recover: 0.8, cd: 1.1, weight: 0.7 })] }] },
  liangziweng: { name: '梁子翁', title: '参仙老怪', boss: true, hp: 1400, poise: 120, speed: 160, w: 38, h: 80, skin: 'liang', weapon: 'fist', scale: 1.08,
    phases: [
      { at: 1, speed: 1, atks: [
        A({ type: 'flurry', name: '连环飞腿', windup: 0.55, n: 4, gap: 0.13, range: [0, 100], hit: { x: 0, w: 70, y: 0, h: 58 }, dmg: 10, kb: 150, lunge: 220, recover: 0.7, cd: 0.9, weight: 1.3, chain: '透骨钉' }),
        A({ type: 'proj', name: '透骨钉', windup: 0.6, range: [120, 600], proj: 'needle', n: 3, spread: 0.14, aim: true, recover: 0.6, cd: 1.1 }),
        A({ type: 'proj', name: '撒药粉', windup: 0.6, range: [60, 520], proj: 'powder', n: 3, spread: 0.16, aim: true, recover: 0.6, cd: 1.3 }),
        A({ type: 'flurry', name: '罗汉拳', windup: 0.55, n: 4, gap: 0.13, range: [0, 100], hit: { x: 0, w: 72, y: 6, h: 60 }, dmg: 9, kb: 170, lunge: 200, recover: 0.7, cd: 0.9 }),
        A({ type: 'leap', name: '老怪扑食', windup: 0.55, range: [150, 560], active: 0.6, dmg: 17, aoe: 120, kb: 340, recover: 0.8, cd: 1.1 })] },
      { at: 0.5, speed: 1.15, line: '好小子！老夫的宝蛇血被你们糟蹋，今日要你们加倍偿还！', atks: [
        A({ type: 'flurry', name: '连环飞腿', windup: 0.5, n: 5, gap: 0.12, range: [0, 110], hit: { x: 0, w: 72, y: 0, h: 58 }, dmg: 10, kb: 150, lunge: 240, recover: 0.7, cd: 0.9, weight: 1.2, chain: '鹤唳冲' }),
        A({ type: 'proj', name: '透骨钉', windup: 0.55, range: [120, 600], proj: 'needle', n: 5, spread: 0.16, aim: true, recover: 0.6, cd: 1.0 }),
        A({ type: 'proj', name: '参仙药粉', windup: 0.55, range: [60, 520], proj: 'powder', n: 4, spread: 0.18, aim: true, recover: 0.6, cd: 1.2 }),
        A({ type: 'dash', name: '鹤唳冲', windup: 0.6, range: [120, 560], speed: 620, active: 0.5, dmg: 16, kb: 380, recover: 0.8, cd: 1.1 }),
        A({ type: 'rain', name: '参仙千钉', nd: true, super: true, windup: 1.0, range: [0, 999], n: 7, spacing: 80, dmg: 12, recover: 0.9, cd: 1.6, weight: 0.8 }),
        A({ type: 'summon', name: '召王府武士', windup: 0.8, range: [0, 999], kind: 'wushi', n: 2, recover: 0.6, cd: 2.0, weight: 0.5, max: 2 })] }] },
  huangyaoshi: { name: '黄药师', title: '东邪 · 桃花岛主', boss: true, hp: 1300, poise: 140, speed: 180, w: 38, h: 84, skin: 'hys', weapon: 'flute', scale: 1.1,
    phases: [
      { at: 1, speed: 1, atks: [
        A({ type: 'flurry', name: '落英神剑掌', windup: 0.55, n: 4, gap: 0.12, range: [0, 100], hit: { x: 4, w: 70, y: 16, h: 54 }, dmg: 8, kb: 150, lunge: 220, recover: 0.7, cd: 0.9, weight: 1.2, chain: '玉箫剑法' }),
        A({ type: 'proj', name: '弹指神通', windup: 0.6, range: [120, 620], proj: 'tanzhi', n: 1, aim: true, recover: 0.5, cd: 0.9 }),
        A({ type: 'melee', name: '玉箫剑法', windup: 0.7, range: [0, 160], hit: { x: 0, w: 160, y: 20, h: 40 }, dmg: 13, kb: 320, lunge: 260, recover: 0.7, cd: 1.0 })] },
      { at: 0.66, speed: 1.12, line: '有点意思。让你们见识见识桃花岛的身法。', atks: [
        A({ type: 'blink', name: '奇门遁甲', windup: 0.45, range: [0, 999], next: 'flurry', recover: 0.2, cd: 0.6, weight: 0.9 }),
        A({ type: 'flurry', name: '落英神剑掌', windup: 0.5, n: 5, gap: 0.11, range: [0, 100], hit: { x: 4, w: 72, y: 16, h: 54 }, dmg: 8, kb: 150, lunge: 220, recover: 0.7, cd: 0.9 }),
        A({ type: 'proj', name: '弹指神通', windup: 0.55, range: [120, 620], proj: 'tanzhi', n: 3, spread: 0.15, aim: true, recover: 0.6, cd: 1.0 }),
        A({ type: 'melee', name: '玉箫剑法', windup: 0.65, range: [0, 170], hit: { x: 0, w: 170, y: 20, h: 40 }, dmg: 13, kb: 320, lunge: 280, recover: 0.7, cd: 1.0 })] },
      { at: 0.33, speed: 1.15, line: '听好了——碧海潮生曲！', atks: [
        A({ type: 'wave', name: '碧海潮生·万籁', nd: true, super: true, windup: 1.1, range: [0, 999], proj: 'ring', n: 5, gap: 0.55, dmg: 12, recover: 1.0, cd: 1.6, weight: 0.7 }),
        A({ type: 'wave', name: '碧海潮生曲', windup: 0.9, range: [0, 999], proj: 'ring', n: 3, gap: 0.75, dmg: 12, recover: 0.9, cd: 1.2, weight: 1.2 }),
        A({ type: 'rain', name: '弹指如雨', windup: 0.8, range: [0, 999], n: 5, spacing: 90, dmg: 11, recover: 0.7, cd: 1.1 }),
        A({ type: 'blink', name: '奇门遁甲', windup: 0.4, range: [0, 999], next: 'flurry', recover: 0.2, cd: 0.6, weight: 0.8 }),
        A({ type: 'flurry', name: '落英神剑掌', windup: 0.5, n: 5, gap: 0.11, range: [0, 100], hit: { x: 4, w: 72, y: 16, h: 54 }, dmg: 8, kb: 150, lunge: 220, recover: 0.7, cd: 0.9 })] }] },
  qiuqianren: { name: '裘千仞', title: '铁掌水上飘', boss: true, hp: 1750, poise: 165, speed: 170, w: 42, h: 84, skin: 'qqr', weapon: 'fist', scale: 1.12,
    phases: [
      { at: 1, speed: 1, atks: [
        A({ type: 'melee', name: '铁掌开碑', windup: 0.75, range: [0, 110], hit: { x: 4, w: 96, y: 8, h: 66 }, dmg: 24, kb: 480, kd: true, lunge: 220, recover: 0.8, cd: 1.0, weight: 1.2, chain: '水上飘' }),
        A({ type: 'flurry', name: '铁掌连环', nd: true, windup: 0.6, n: 3, gap: 0.15, range: [0, 110], hit: { x: 4, w: 80, y: 10, h: 60 }, dmg: 10, kb: 220, lunge: 220, recover: 0.8, cd: 1.0, weight: 0.8, chain: '铁掌开碑' }),
        A({ type: 'dash', name: '水上飘', windup: 0.5, range: [120, 600], speed: 760, active: 0.45, dmg: 13, kb: 360, recover: 0.8, cd: 1.0 }),
        A({ type: 'proj', name: '铁掌掌风', windup: 0.65, range: [140, 600], proj: 'palm', n: 1, recover: 0.6, cd: 1.0 })] },
      { at: 0.5, speed: 1.15, line: '铁掌峰上，岂容外人撒野！接我这一掌！', atks: [
        A({ type: 'leap', name: '铁掌·排山倒海', nd: true, super: true, windup: 1.0, range: [0, 600], active: 0.75, dmg: 28, aoe: 170, kb: 520, kd: true, waves: { n: 1, h: 60, dmg: 16 }, recover: 1.0, cd: 1.6, weight: 0.8 }),
        A({ type: 'leap', name: '铁掌镇山', windup: 0.6, range: [0, 600], active: 0.7, dmg: 18, aoe: 130, kb: 420, kd: true, waves: { n: 1, h: 52, dmg: 12 }, recover: 0.9, cd: 1.1 }),
        A({ type: 'flurry', name: '连环铁掌', windup: 0.55, n: 3, gap: 0.16, range: [0, 110], hit: { x: 4, w: 80, y: 10, h: 60 }, dmg: 11, kb: 220, lunge: 220, recover: 0.8, cd: 0.9 }),
        A({ type: 'dash', name: '水上飘', windup: 0.45, range: [120, 600], speed: 800, active: 0.45, dmg: 13, kb: 360, recover: 0.7, cd: 1.0 }),
        A({ type: 'proj', name: '双掌掌风', windup: 0.6, range: [140, 600], proj: 'palm', n: 2, spread: 0.18, aim: true, recover: 0.6, cd: 1.0 })] }] },
  ouyangfeng: { name: '欧阳锋', title: '西毒 · 白驼山主（三阶段）', boss: true, hp: 2250, poise: 190, speed: 170, w: 44, h: 88, skin: 'oyf', weapon: 'snakestaff', scale: 1.16,
    phases: [
      { at: 1, speed: 1, atks: [
        A({ type: 'melee', name: '蛇杖横扫', windup: 0.7, range: [0, 170], hit: { x: -10, w: 180, y: 0, h: 66 }, dmg: 15, kb: 400, lunge: 140, recover: 0.8, cd: 1.0, weight: 1.3, chain: '杖点连环' }),
        A({ type: 'proj', name: '灵蛇出洞', windup: 0.6, range: [100, 620], proj: 'snake', n: 2, spread: 0, stagger: 0.25, recover: 0.6, cd: 1.0 }),
        A({ type: 'flurry', name: '杖点连环', windup: 0.55, n: 3, gap: 0.15, range: [0, 120], hit: { x: 10, w: 110, y: 26, h: 30 }, dmg: 9, kb: 160, lunge: 200, recover: 0.7, cd: 0.9 })] },
      { at: 0.66, speed: 1.1, line: '小子，尝尝我的蛤蟆功！咕——', atks: [
        A({ type: 'leap', name: '蛤蟆功·跃', windup: 0.8, range: [0, 600], active: 0.8, dmg: 18, aoe: 140, kb: 460, kd: true, waves: { n: 1, h: 56, dmg: 12 }, recover: 0.9, cd: 1.0, weight: 1.2 }),
        A({ type: 'proj', name: '蛤蟆功·排山', nd: true, super: true, windup: 1.1, range: [0, 620], proj: 'toad', n: 2, spread: 0, stagger: 0.3, dmg: 24, recover: 1.0, cd: 1.6, weight: 0.7 }),
        A({ type: 'proj', name: '蛤蟆功·气', windup: 0.9, range: [0, 620], proj: 'toad', n: 1, recover: 0.8, cd: 1.1 }),
        A({ type: 'melee', name: '蛇杖横扫', windup: 0.65, range: [0, 170], hit: { x: -10, w: 180, y: 0, h: 66 }, dmg: 15, kb: 400, lunge: 140, recover: 0.8, cd: 1.0 }),
        A({ type: 'summon', name: '万蛇阵', windup: 0.8, range: [0, 999], kind: 'snake', n: 3, recover: 0.6, cd: 2.0, weight: 0.5, max: 3 })] },
      { at: 0.33, speed: 1.25, line: '我是谁？我是谁！九阴真经……倒转经脉，天下无敌！', inverted: true, atks: [
        A({ type: 'flurry', name: '逆练九阴·乱击', windup: 0.5, n: 5, gap: 0.11, range: [0, 120], hit: { x: 0, w: 90, y: 0, h: 70 }, dmg: 9, kb: 160, lunge: 260, recover: 0.7, cd: 0.8, weight: 1.2, chain: '倒立疾冲' }),
        A({ type: 'blink', name: '颠倒乾坤', windup: 0.45, range: [0, 999], next: 'flurry', recover: 0.2, cd: 0.6, weight: 0.7 }),
        A({ type: 'rain', name: '蛇雨', windup: 0.8, range: [0, 999], n: 5, spacing: 95, dmg: 11, kindFx: 'snakefall', recover: 0.7, cd: 1.1 }),
        A({ type: 'dash', name: '倒立疾冲', windup: 0.55, range: [120, 620], speed: 700, active: 0.5, dmg: 14, kb: 380, recover: 0.8, cd: 1.0 }),
        A({ type: 'proj', name: '蛤蟆功·气', windup: 0.8, range: [0, 620], proj: 'toad', n: 1, recover: 0.7, cd: 1.1, weight: 0.6 })] }] },
  // —— 新头目（第三版） ——
  daoshi: { name: '全真道士', hp: 60, speed: 115, w: 34, h: 74, skin: 'daoshi', weapon: 'saber', atks: [
    A({ type: 'melee', name: '剑刺', windup: 0.55, range: [0, 80], hit: { x: 6, w: 76, y: 22, h: 34 }, dmg: 11, kb: 240, lunge: 160, cd: 1.4 }),
    A({ type: 'dash', name: '北斗步', nd: true, windup: 0.8, range: [100, 380], speed: 600, active: 0.4, dmg: 14, kb: 360, kd: true, recover: 0.9, cd: 2.6, weight: 0.6 })] },
  houtonghai: { name: '侯通海', title: '三头蛟', elite: true, hp: 440, poise: 85, speed: 150, w: 40, h: 82, skin: 'hou', weapon: 'fork', scale: 1.08,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'melee', name: '钢叉直刺', windup: 0.6, range: [0, 140], hit: { x: 10, w: 130, y: 24, h: 30 }, dmg: 12, kb: 300, lunge: 220, recover: 0.7, cd: 1.0, chain: '翻江叉' }),
      A({ type: 'flurry', name: '翻江叉', windup: 0.55, n: 3, gap: 0.15, range: [0, 120], hit: { x: 0, w: 110, y: 10, h: 56 }, dmg: 8, kb: 180, lunge: 180, recover: 0.7, cd: 1.0 }),
      A({ type: 'leap', name: '蛟龙出海', windup: 0.65, range: [140, 520], active: 0.65, dmg: 14, aoe: 110, kb: 340, kd: true, recover: 0.8, cd: 1.2 }),
      A({ type: 'dash', name: '三头蛟·横冲', nd: true, super: true, windup: 0.9, range: [100, 520], speed: 620, active: 0.5, dmg: 15, kb: 400, kd: true, recover: 0.9, cd: 1.6, weight: 0.6 })] }] },
  penglianhu: { name: '彭连虎', title: '千手人屠', elite: true, hp: 470, poise: 90, speed: 140, w: 44, h: 76, skin: 'peng', weapon: 'pens', scale: 1.06,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'flurry', name: '判官笔·点穴', windup: 0.55, n: 3, gap: 0.13, range: [0, 100], hit: { x: 4, w: 70, y: 22, h: 44 }, dmg: 7, kb: 120, lunge: 200, seal: 1.4, recover: 0.7, cd: 1.0, chain: '毒砂掌' }),
      A({ type: 'proj', name: '毒砂掌', windup: 0.6, range: [100, 560], proj: 'stone', n: 3, spread: 0.16, aim: true, dmg: 10, recover: 0.6, cd: 1.2 }),
      A({ type: 'melee', name: '毒砂掌·开碑', windup: 0.75, range: [0, 110], hit: { x: 0, w: 96, y: 6, h: 66 }, dmg: 16, kb: 440, kd: true, lunge: 220, recover: 0.8, cd: 1.1 }),
      A({ type: 'dash', name: '千手扑', nd: true, super: true, windup: 0.9, range: [100, 520], speed: 640, active: 0.45, dmg: 15, kb: 400, kd: true, recover: 0.9, cd: 1.6, weight: 0.6 })] }] },
  zhoubotong: { name: '周伯通', title: '老顽童 · 左右互搏', boss: true, hp: 1500, poise: 140, speed: 200, w: 38, h: 80, skin: 'zhou', weapon: 'fist', scale: 1.05,
    phases: [
      { at: 1, speed: 1, atks: [
        A({ type: 'flurry', name: '左右互搏', windup: 0.55, n: 6, gap: 0.1, range: [0, 110], hit: { x: 0, w: 78, y: 12, h: 56 }, dmg: 7, kb: 140, lunge: 240, recover: 0.7, cd: 0.9, weight: 1.3, chain: '空明拳' }),
        A({ type: 'proj', name: '空明拳', windup: 0.6, range: [120, 620], proj: 'palm', n: 2, spread: 0.15, aim: true, recover: 0.6, cd: 1.0 }),
        A({ type: 'dash', name: '老顽童乱跑', windup: 0.5, range: [120, 620], speed: 720, active: 0.5, dmg: 12, kb: 360, recover: 0.7, cd: 1.0 }),
        A({ type: 'blink', name: '捉迷藏', windup: 0.45, range: [0, 999], next: 'flurry', recover: 0.2, cd: 0.6, weight: 0.6 })] },
      { at: 0.5, speed: 1.15, line: '好玩好玩！左手画方，右手画圆——再来再来！', atks: [
        A({ type: 'flurry', name: '左右互搏·双手齐出', nd: true, super: true, windup: 0.9, n: 8, gap: 0.09, range: [0, 120], hit: { x: 0, w: 84, y: 10, h: 60 }, dmg: 7, kb: 150, kd: true, lunge: 300, recover: 1.0, cd: 1.3, weight: 0.9 }),
        A({ type: 'wave', name: '空明拳·气浪', windup: 0.7, range: [0, 999], n: 3, gap: 0.5, h: 46, dmg: 11, speed: 400, recover: 0.7, cd: 1.1 }),
        A({ type: 'rain', name: '玉蜂针', windup: 0.75, range: [0, 999], n: 6, spacing: 85, dmg: 10, recover: 0.7, cd: 1.1 }),
        A({ type: 'flurry', name: '左右互搏', windup: 0.5, n: 6, gap: 0.1, range: [0, 110], hit: { x: 0, w: 78, y: 12, h: 56 }, dmg: 7, kb: 140, lunge: 240, recover: 0.7, cd: 0.9, chain: '空明拳·气浪' }),
        A({ type: 'blink', name: '捉迷藏', windup: 0.4, range: [0, 999], next: 'flurry', recover: 0.2, cd: 0.6, weight: 0.6 })] }] },
  quanzhen: { name: '丘处机', title: '全真七子 · 天罡北斗阵', boss: true, hp: 1700, poise: 150, speed: 170, w: 40, h: 84, skin: 'qiu', weapon: 'sword', scale: 1.1,
    phases: [
      { at: 1, speed: 1, atks: [
        A({ type: 'flurry', name: '全真剑法', windup: 0.55, n: 4, gap: 0.13, range: [0, 120], hit: { x: 4, w: 96, y: 18, h: 44 }, dmg: 9, kb: 160, lunge: 220, recover: 0.7, cd: 0.9, weight: 1.2, chain: '同归剑法' }),
        A({ type: 'melee', name: '同归剑法', windup: 0.8, range: [0, 140], hit: { x: 0, w: 130, y: 10, h: 60 }, dmg: 18, kb: 460, kd: true, lunge: 260, recover: 0.8, cd: 1.0 }),
        A({ type: 'proj', name: '剑气', windup: 0.6, range: [140, 620], proj: 'palm', n: 1, recover: 0.6, cd: 1.0 })] },
      { at: 0.5, speed: 1.15, line: '天罡北斗阵——起！七星连环，生生不息！', atks: [
        A({ type: 'rain', name: '七星剑雨', nd: true, super: true, windup: 1.0, range: [0, 999], n: 7, spacing: 85, dmg: 12, recover: 0.9, cd: 1.5, weight: 0.8 }),
        A({ type: 'wave', name: '北斗七星阵', windup: 0.8, range: [0, 999], proj: 'ring', n: 3, gap: 0.6, dmg: 12, recover: 0.8, cd: 1.2 }),
        A({ type: 'flurry', name: '全真剑法', windup: 0.5, n: 5, gap: 0.12, range: [0, 120], hit: { x: 4, w: 96, y: 18, h: 44 }, dmg: 9, kb: 160, lunge: 240, recover: 0.7, cd: 0.9, chain: '同归剑法' }),
        A({ type: 'melee', name: '同归剑法', windup: 0.75, range: [0, 140], hit: { x: 0, w: 130, y: 10, h: 60 }, dmg: 18, kb: 460, kd: true, lunge: 260, recover: 0.8, cd: 1.0 })] }] },
  hongqigong: { name: '洪七公', title: '北丐 · 九指神丐', boss: true, hp: 2000, poise: 170, speed: 190, w: 40, h: 84, skin: 'hong', weapon: 'fist', scale: 1.1,
    phases: [
      { at: 1, speed: 1, atks: [
        A({ type: 'proj', name: '亢龙有悔', super: true, windup: 0.9, range: [0, 640], proj: 'edragon', n: 1, recover: 0.9, cd: 1.3, weight: 0.9 }),
        A({ type: 'melee', name: '见龙在田', windup: 0.7, range: [0, 120], hit: { x: 0, w: 108, y: 6, h: 70 }, dmg: 18, kb: 480, kd: true, lunge: 240, recover: 0.8, cd: 1.0, chain: '飞龙在天' }),
        A({ type: 'leap', name: '飞龙在天', windup: 0.65, range: [0, 600], active: 0.7, dmg: 18, aoe: 140, kb: 440, kd: true, waves: { n: 1, h: 52, dmg: 12 }, recover: 0.9, cd: 1.1 }),
        A({ type: 'flurry', name: '打狗棒·缠字诀', windup: 0.55, n: 5, gap: 0.11, range: [0, 120], hit: { x: 0, w: 96, y: 0, h: 50 }, dmg: 8, kb: 150, lunge: 220, recover: 0.7, cd: 0.9 })] },
      { at: 0.5, speed: 1.15, line: '好小子！老叫化今天就陪你们练到底！', atks: [
        A({ type: 'proj', name: '亢龙有悔·双龙', nd: true, super: true, windup: 1.0, range: [0, 640], proj: 'edragon', n: 2, spread: 0, stagger: 0.3, recover: 1.0, cd: 1.5, weight: 0.8 }),
        A({ type: 'dash', name: '神龙摆尾', windup: 0.55, range: [100, 620], speed: 760, active: 0.45, dmg: 16, kb: 440, kd: true, recover: 0.8, cd: 1.0 }),
        A({ type: 'rain', name: '天下无狗', windup: 0.8, range: [0, 999], n: 6, spacing: 90, dmg: 12, recover: 0.7, cd: 1.1 }),
        A({ type: 'flurry', name: '打狗棒·缠字诀', windup: 0.5, n: 6, gap: 0.1, range: [0, 120], hit: { x: 0, w: 96, y: 0, h: 50 }, dmg: 8, kb: 150, lunge: 240, recover: 0.7, cd: 0.9, chain: '神龙摆尾' })] }] },
  oyf_ni: { name: '欧阳锋', title: '逆练九阴 · 西毒（隐藏）', boss: true, hp: 2400, poise: 200, speed: 180, w: 44, h: 88, skin: 'oyf2', weapon: 'snakestaff', scale: 1.18,
    phases: [
      { at: 1, speed: 1.1, inverted: true, atks: [
        A({ type: 'flurry', name: '逆练九阴·乱击', windup: 0.5, n: 5, gap: 0.11, range: [0, 120], hit: { x: 0, w: 90, y: 0, h: 70 }, dmg: 9, kb: 160, lunge: 260, recover: 0.7, cd: 0.8, weight: 1.2, chain: '颠倒乾坤' }),
        A({ type: 'blink', name: '颠倒乾坤', windup: 0.45, range: [0, 999], next: 'flurry', recover: 0.2, cd: 0.6, weight: 0.7 }),
        A({ type: 'dash', name: '倒立疾冲', windup: 0.55, range: [120, 620], speed: 720, active: 0.5, dmg: 14, kb: 380, recover: 0.8, cd: 1.0 }),
        A({ type: 'proj', name: '蛤蟆功·气', windup: 0.8, range: [0, 620], proj: 'toad', n: 1, recover: 0.7, cd: 1.1, weight: 0.7 })] },
      { at: 0.5, speed: 1.25, inverted: true, line: '我是天下第一！九阴真经在我手里倒着练，也是天下第一！', atks: [
        A({ type: 'rain', name: '万蛇雨', nd: true, super: true, windup: 1.0, range: [0, 999], n: 7, spacing: 85, dmg: 12, kindFx: 'snakefall', recover: 0.9, cd: 1.4, weight: 0.8 }),
        A({ type: 'proj', name: '蛤蟆功·排山', super: true, windup: 1.0, range: [0, 620], proj: 'toad', n: 2, spread: 0, stagger: 0.3, dmg: 24, recover: 1.0, cd: 1.5, weight: 0.7 }),
        A({ type: 'flurry', name: '逆练九阴·乱击', windup: 0.45, n: 7, gap: 0.1, range: [0, 120], hit: { x: 0, w: 90, y: 0, h: 70 }, dmg: 9, kb: 160, lunge: 280, recover: 0.7, cd: 0.8, chain: '倒立疾冲' }),
        A({ type: 'dash', name: '倒立疾冲', windup: 0.5, range: [120, 620], speed: 760, active: 0.5, dmg: 14, kb: 380, recover: 0.8, cd: 1.0 }),
        A({ type: 'summon', name: '万蛇阵', windup: 0.8, range: [0, 999], kind: 'snake', n: 3, recover: 0.6, cd: 2.2, weight: 0.4, max: 3 })] }] },
  // —— 第四版：28 首领扩展 ——
  lamam: { name: '喇嘛', hp: 70, speed: 105, w: 36, h: 76, skin: 'lamam', weapon: 'fist', atks: [
    A({ type: 'melee', name: '金刚掌', windup: 0.6, hit: { x: 4, w: 64, y: 12, h: 54 }, dmg: 11, kb: 300, lunge: 140, cd: 1.5 }),
    A({ type: 'leap', name: '降魔跃', nd: true, windup: 0.85, range: [90, 300], active: 0.6, dmg: 15, aoe: 100, kb: 380, kd: true, recover: 0.9, cd: 2.6, weight: 0.5 })] },
  qinwei: { name: '王府亲卫', hp: 90, speed: 110, w: 36, h: 76, skin: 'qinwei', weapon: 'spear', reach: 100, atks: [
    A({ type: 'melee', name: '金枪突刺', windup: 0.65, range: [0, 125], hit: { x: 10, w: 112, y: 26, h: 26 }, dmg: 13, kb: 300, lunge: 200, cd: 1.6 }),
    A({ type: 'dash', name: '护驾冲锋', nd: true, windup: 0.85, range: [90, 360], speed: 560, active: 0.4, dmg: 15, kb: 380, kd: true, recover: 0.9, cd: 2.6, weight: 0.6 })] },
  huaying: { name: '花影', hp: 36, speed: 140, w: 32, h: 72, skin: 'huaying', weapon: 'none', atks: [
    A({ type: 'flurry', name: '落英掌', windup: 0.55, n: 2, gap: 0.16, hit: { x: 4, w: 60, y: 16, h: 50 }, dmg: 8, kb: 160, lunge: 160, cd: 1.5 })] },
  beidou: { name: '北斗道士', hp: 80, speed: 120, w: 34, h: 74, skin: 'daoshi', weapon: 'sword', atks: [
    A({ type: 'melee', name: '剑刺', windup: 0.55, range: [0, 85], hit: { x: 6, w: 80, y: 22, h: 34 }, dmg: 11, kb: 240, lunge: 160, cd: 1.5 }),
    A({ type: 'proj', name: '北斗剑气', windup: 0.7, range: [120, 520], proj: 'palm', n: 1, recover: 0.6, cd: 2.6, weight: 0.6 })] },
  mazeitou: { name: '马贼头领', title: '大漠马贼 · 沙里飞（看准马头一沉就闪避）', elite: true, mounted: true, hp: 380, poise: 70, speed: 150, w: 44, h: 84, skin: 'mzt', weapon: 'saber', scale: 1.1,
    phases: [
      { at: 1, speed: 1, atks: [
        A({ type: 'dash', name: '骑马冲锋', windup: 1.1, range: [120, 640], speed: 640, active: 0.7, dmg: 14, kb: 420, kd: true, recover: 1.1, cd: 1.2, weight: 1.4 }),
        A({ type: 'melee', name: '马上劈砍', windup: 0.75, range: [0, 130], hit: { x: 0, w: 120, y: 20, h: 60 }, dmg: 12, kb: 300, lunge: 160, recover: 0.8, cd: 1.0 }),
        A({ type: 'proj', name: '飞索', windup: 0.8, range: [150, 560], proj: 'stone', n: 1, aim: true, dmg: 9, recover: 0.7, cd: 1.4, weight: 0.6 })] },
      { at: 0.5, speed: 1.1, dismount: true, line: '马、我的马！……弟兄们，给我砍了他们！', atks: [
        A({ type: 'flurry', name: '弯刀连斩', windup: 0.6, n: 3, gap: 0.15, range: [0, 110], hit: { x: 4, w: 80, y: 10, h: 56 }, dmg: 9, kb: 180, lunge: 200, recover: 0.7, cd: 1.0, chain: '冲撞' }),
        A({ type: 'dash', name: '冲撞', windup: 0.7, range: [100, 480], speed: 560, active: 0.5, dmg: 12, kb: 360, recover: 0.8, cd: 1.2 }),
        A({ type: 'summon', name: '呼哨唤人', windup: 0.8, range: [0, 999], kind: 'mazei', n: 2, recover: 0.6, cd: 2.6, weight: 0.5, max: 2 }),
        A({ type: 'melee', name: '沙里飞·回旋斩', nd: true, super: true, windup: 1.0, range: [0, 140], hit: { x: -30, w: 170, y: 0, h: 70 }, dmg: 16, kb: 440, kd: true, lunge: 120, recover: 1.0, cd: 1.6, weight: 0.6 })] }] },
  sangkun: { name: '桑昆', title: '王罕之子 · 伏兵放箭', elite: true, hp: 420, poise: 80, speed: 145, w: 40, h: 82, skin: 'sangkun', weapon: 'bow', scale: 1.08, keep: [190, 380],
    phases: [
      { at: 1, speed: 1, atks: [
        A({ type: 'proj', name: '连珠箭', windup: 0.7, range: [120, 640], proj: 'arrow', n: 3, spread: 0.06, aim: true, dmg: 10, recover: 0.6, cd: 1.0, weight: 1.2 }),
        A({ type: 'melee', name: '弯刀近身', windup: 0.5, range: [0, 95], hit: { x: 4, w: 78, y: 10, h: 56 }, dmg: 11, kb: 340, lunge: 120, recover: 0.6, cd: 0.9, weight: 2 }),
        A({ type: 'summon', name: '伏兵放箭', windup: 0.8, range: [0, 999], kind: 'archer', n: 2, recover: 0.6, cd: 2.8, weight: 0.5, max: 3 })] },
      { at: 0.5, speed: 1.15, line: '一群废物！今天谁放走铁木真的义子，我砍了谁的头！', atks: [
        A({ type: 'rain', name: '号令·万箭齐发', nd: true, super: true, windup: 1.1, range: [0, 999], n: 7, spacing: 85, dmg: 12, recover: 0.9, cd: 1.6, weight: 0.8 }),
        A({ type: 'proj', name: '连珠箭', windup: 0.6, range: [120, 640], proj: 'arrow', n: 4, spread: 0.07, aim: true, dmg: 10, recover: 0.6, cd: 1.0 }),
        A({ type: 'dash', name: '纵马踏阵', windup: 0.7, range: [100, 600], speed: 640, active: 0.5, dmg: 14, kb: 400, kd: true, recover: 0.8, cd: 1.2 }),
        A({ type: 'melee', name: '弯刀近身', windup: 0.5, range: [0, 95], hit: { x: 4, w: 78, y: 10, h: 56 }, dmg: 11, kb: 340, lunge: 120, recover: 0.6, cd: 0.9, weight: 1.5 })] }] },
  wanyankang: { name: '完颜康', title: '小王爷 · 全真剑法／九阴白骨爪', boss: true, hp: 1300, poise: 130, speed: 175, w: 38, h: 82, skin: 'wyk', weapon: 'sword', scale: 1.06,
    phases: [
      { at: 1, speed: 1, atks: [
        A({ type: 'flurry', name: '全真剑法', windup: 0.55, n: 4, gap: 0.12, range: [0, 120], hit: { x: 4, w: 96, y: 18, h: 44 }, dmg: 9, kb: 160, lunge: 220, recover: 0.7, cd: 0.9, weight: 1.2, chain: '同归剑法' }),
        A({ type: 'melee', name: '同归剑法', windup: 0.8, range: [0, 140], hit: { x: 0, w: 130, y: 10, h: 60 }, dmg: 17, kb: 460, kd: true, lunge: 260, recover: 0.8, cd: 1.0 }),
        A({ type: 'proj', name: '剑气', windup: 0.6, range: [140, 620], proj: 'palm', n: 1, recover: 0.6, cd: 1.0 }),
        A({ type: 'dash', name: '金雁功', windup: 0.5, range: [120, 600], speed: 720, active: 0.45, dmg: 12, kb: 340, recover: 0.7, cd: 1.0 })] },
      { at: 0.5, speed: 1.2, weapon: 'claw', line: '全真剑法赢不了你？那就用梅师父教的爪！', atks: [
        A({ type: 'flurry', name: '九阴白骨爪', windup: 0.55, n: 5, gap: 0.11, range: [0, 110], hit: { x: 4, w: 76, y: 16, h: 56 }, dmg: 8, kb: 140, lunge: 260, recover: 0.7, cd: 0.9, weight: 1.3, chain: '摧心掌' }),
        A({ type: 'flurry', name: '白骨爪·夺命', nd: true, super: true, windup: 1.0, n: 7, gap: 0.1, range: [0, 130], hit: { x: 0, w: 86, y: 10, h: 62 }, dmg: 8, kb: 150, kd: true, lunge: 300, recover: 1.1, cd: 1.5, weight: 0.8 }),
        A({ type: 'dash', name: '摧心掌', windup: 0.6, range: [120, 560], speed: 660, active: 0.5, dmg: 15, kb: 400, recover: 0.9, cd: 1.1 }),
        A({ type: 'leap', name: '飞扑', windup: 0.55, range: [160, 560], active: 0.6, dmg: 15, aoe: 120, kb: 340, recover: 0.8, cd: 1.1, weight: 0.7 }),
        A({ type: 'summon', name: '王府护卫', windup: 0.8, range: [0, 999], kind: 'wushi', n: 2, recover: 0.6, cd: 2.4, weight: 0.4, max: 2 })] }] },
  yaputou: { name: '哑仆头领', title: '桃花岛 · 哑仆之首', elite: true, hp: 540, poise: 110, speed: 110, w: 50, h: 90, skin: 'ypt', weapon: 'fist', scale: 1.2,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'melee', name: '开山重捶', windup: 0.85, range: [0, 110], hit: { x: 0, w: 104, y: 0, h: 74 }, dmg: 17, kb: 460, kd: true, lunge: 140, recover: 0.8, cd: 1.0, weight: 1.3, chain: '泰山压顶' }),
      A({ type: 'leap', name: '泰山压顶', windup: 0.8, range: [120, 520], active: 0.7, dmg: 17, aoe: 140, kb: 440, kd: true, waves: { n: 1, h: 46, dmg: 10 }, recover: 0.9, cd: 1.2 }),
      A({ type: 'melee', name: '铁臂横扫', nd: true, super: true, windup: 1.0, range: [0, 170], hit: { x: -40, w: 210, y: 0, h: 74 }, dmg: 19, kb: 480, kd: true, lunge: 100, recover: 1.0, cd: 1.6, weight: 0.7 }),
      A({ type: 'summon', name: '无声召集', windup: 0.9, range: [0, 999], kind: 'yapu', n: 1, recover: 0.6, cd: 3.0, weight: 0.4, max: 1 })] }] },
  taohuazhen: { name: '桃花阵', title: '奇门五行 · 先打掉阵眼石（走错会绕回原地）', elite: true, static: true, hp: 380, poise: 99999, speed: 0, w: 60, h: 112, skin: 'taohua', weapon: 'none', scale: 1,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'rain', name: '落英缤纷', windup: 0.9, range: [0, 999], n: 6, spacing: 90, dmg: 11, kindFx: 'petal', recover: 0.8, cd: 1.6, weight: 1.2 }),
      A({ type: 'wave', name: '桃花瘴', windup: 0.9, range: [0, 999], proj: 'ring', n: 2, gap: 0.8, dmg: 11, recover: 0.8, cd: 1.8 }),
      A({ type: 'summon', name: '花影幻形', windup: 0.8, range: [0, 999], kind: 'huaying', n: 2, recover: 0.6, cd: 2.6, weight: 0.8, max: 3 }),
      A({ type: 'rain', name: '五行轮转', nd: true, super: true, windup: 1.2, range: [0, 999], n: 9, spacing: 70, dmg: 12, kindFx: 'petal', recover: 1.0, cd: 2.0, weight: 0.5 })] }] },
  zhenyan: { xp: 0.15, name: '阵眼石', title: '', elite: true, static: true, hp: 200, poise: 99999, speed: 0, w: 46, h: 82, skin: 'zhenyan', weapon: 'none', scale: 1,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'proj', name: '飞花', windup: 0.9, range: [0, 700], proj: 'tanzhi', n: 1, aim: true, recover: 0.6, cd: 2.4 }),
      A({ type: 'rain', name: '落英', windup: 1.0, range: [0, 999], n: 3, spacing: 90, dmg: 10, kindFx: 'petal', recover: 0.8, cd: 3.2, weight: 0.5 })] }] },
  oyk2: { name: '欧阳克', title: '白驼山少主 · 蛇阵（二战）', elite: true, hp: 560, poise: 90, speed: 165, w: 38, h: 80, skin: 'oyk', weapon: 'fan', scale: 1.05,
    phases: [
      { at: 1, speed: 1, atks: [
        A({ type: 'flurry', name: '折扇点穴', windup: 0.5, n: 3, gap: 0.14, range: [0, 90], hit: { x: 4, w: 64, y: 20, h: 50 }, dmg: 7, kb: 120, lunge: 200, seal: 0.7, recover: 0.6, cd: 1.0, chain: '神驼雪山掌' }),
        A({ type: 'melee', name: '神驼雪山掌', windup: 0.7, range: [0, 100], hit: { x: 4, w: 86, y: 6, h: 66 }, dmg: 15, kb: 420, kd: true, lunge: 220, recover: 0.8, cd: 1.1 }),
        A({ type: 'proj', name: '飞扇', windup: 0.6, range: [140, 560], proj: 'fan', n: 2, spread: 0.12, aim: true, recover: 0.6, cd: 1.2 }),
        A({ type: 'summon', name: '蛇阵', windup: 0.8, range: [0, 999], kind: 'snake', n: 3, recover: 0.6, cd: 2.2, weight: 0.6, max: 4 })] },
      { at: 0.5, speed: 1.15, line: '这一回我可不跑了！蛇阵——起！', atks: [
        A({ type: 'rain', name: '万蛇游走', nd: true, super: true, windup: 1.1, range: [0, 999], n: 7, spacing: 85, dmg: 12, kindFx: 'snakefall', recover: 0.9, cd: 1.6, weight: 0.8 }),
        A({ type: 'summon', name: '蛇阵', windup: 0.8, range: [0, 999], kind: 'snake', n: 4, recover: 0.6, cd: 2.4, weight: 0.6, max: 5 }),
        A({ type: 'flurry', name: '折扇点穴', windup: 0.5, n: 4, gap: 0.13, range: [0, 95], hit: { x: 4, w: 66, y: 20, h: 50 }, dmg: 7, kb: 120, lunge: 220, seal: 0.8, recover: 0.6, cd: 1.0 }),
        A({ type: 'dash', name: '白驼步', windup: 0.5, range: [120, 560], speed: 700, active: 0.45, dmg: 12, kb: 340, recover: 0.7, cd: 1.0 })] }] },
  hong_spar: { name: '洪七公', title: '切磋 · 只拼降龙十八掌（郭靖单挑，不能换人）', boss: true, hp: 760, poise: 130, speed: 185, w: 40, h: 84, skin: 'hong', weapon: 'fist', scale: 1.1,
    phases: [
      { at: 1, speed: 1, atks: [
        A({ type: 'proj', name: '亢龙有悔', super: true, windup: 0.95, range: [0, 640], proj: 'edragon', n: 1, recover: 0.9, cd: 1.3, weight: 0.9 }),
        A({ type: 'melee', name: '见龙在田', windup: 0.7, range: [0, 120], hit: { x: 0, w: 108, y: 6, h: 70 }, dmg: 17, kb: 480, kd: true, lunge: 240, recover: 0.8, cd: 1.0, chain: '飞龙在天' }),
        A({ type: 'leap', name: '飞龙在天', windup: 0.65, range: [0, 600], active: 0.7, dmg: 17, aoe: 140, kb: 440, kd: true, waves: { n: 1, h: 52, dmg: 11 }, recover: 0.9, cd: 1.1 }),
        A({ type: 'dash', name: '神龙摆尾', windup: 0.55, range: [100, 620], speed: 740, active: 0.45, dmg: 15, kb: 420, kd: true, recover: 0.8, cd: 1.0 })] },
      { at: 0.5, speed: 1.12, line: '好小子！再接老叫化一招——双龙取水！', atks: [
        A({ type: 'proj', name: '双龙取水', nd: true, super: true, windup: 1.0, range: [0, 640], proj: 'edragon', n: 2, spread: 0, stagger: 0.3, recover: 1.0, cd: 1.5, weight: 0.8 }),
        A({ type: 'wave', name: '震惊百里', windup: 0.8, range: [0, 999], n: 2, gap: 0.5, h: 50, dmg: 12, speed: 420, recover: 0.8, cd: 1.2 }),
        A({ type: 'melee', name: '见龙在田', windup: 0.65, range: [0, 120], hit: { x: 0, w: 108, y: 6, h: 70 }, dmg: 17, kb: 480, kd: true, lunge: 240, recover: 0.8, cd: 1.0 }),
        A({ type: 'flurry', name: '鸿渐于陆', windup: 0.55, n: 4, gap: 0.14, range: [0, 110], hit: { x: 0, w: 90, y: 6, h: 64 }, dmg: 9, kb: 200, lunge: 220, recover: 0.7, cd: 0.9, chain: '神龙摆尾' }),
        A({ type: 'dash', name: '神龙摆尾', windup: 0.5, range: [100, 620], speed: 760, active: 0.45, dmg: 15, kb: 420, kd: true, recover: 0.8, cd: 1.0 })] }] },
  xiangzhu: { name: '铁掌帮香主', title: '铁掌帮 · 守山香主（弓手护卫）', elite: true, hp: 430, poise: 80, speed: 140, w: 40, h: 82, skin: 'xz', weapon: 'fist', scale: 1.08,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'melee', name: '铁掌', windup: 0.6, range: [0, 100], hit: { x: 4, w: 84, y: 10, h: 60 }, dmg: 13, kb: 340, lunge: 180, recover: 0.7, cd: 1.0, chain: '掌风' }),
      A({ type: 'proj', name: '掌风', windup: 0.65, range: [120, 560], proj: 'palm', n: 2, spread: 0.16, aim: true, recover: 0.6, cd: 1.1 }),
      A({ type: 'melee', name: '铁砂掌·开山', nd: true, super: true, windup: 1.0, range: [0, 120], hit: { x: 0, w: 110, y: 0, h: 72 }, dmg: 19, kb: 480, kd: true, lunge: 240, recover: 1.0, cd: 1.6, weight: 0.6 }),
      A({ type: 'summon', name: '号令放箭', windup: 0.8, range: [0, 999], kind: 'archer', n: 2, recover: 0.6, cd: 2.8, weight: 0.5, max: 3 })] }] },
  elder_a: { name: '青袍长老', title: '铁掌帮长老 · 铁掌', elite: true, hp: 380, poise: 80, speed: 140, w: 40, h: 82, skin: 'elder1', weapon: 'fist', scale: 1.05,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'flurry', name: '铁掌连环', windup: 0.55, n: 3, gap: 0.15, range: [0, 105], hit: { x: 4, w: 80, y: 10, h: 60 }, dmg: 10, kb: 220, lunge: 220, recover: 0.8, cd: 1.0, chain: '铁掌开碑' }),
      A({ type: 'proj', name: '掌风', windup: 0.65, range: [140, 560], proj: 'palm', n: 1, recover: 0.6, cd: 1.1 }),
      A({ type: 'melee', name: '铁掌开碑', nd: true, super: true, windup: 0.95, range: [0, 115], hit: { x: 4, w: 100, y: 8, h: 66 }, dmg: 19, kb: 480, kd: true, lunge: 220, recover: 0.9, cd: 1.5, weight: 0.7 })] }] },
  elder_b: { name: '独眼长老', title: '铁掌帮长老 · 鬼头刀', elite: true, hp: 380, poise: 80, speed: 150, w: 42, h: 82, skin: 'elder2', weapon: 'saber', scale: 1.08,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'flurry', name: '旋风刀', windup: 0.6, n: 3, gap: 0.16, range: [0, 110], hit: { x: -10, w: 96, y: 10, h: 56 }, dmg: 10, kb: 200, lunge: 200, recover: 0.8, cd: 1.0 }),
      A({ type: 'leap', name: '跃斩', windup: 0.6, range: [120, 500], active: 0.62, dmg: 15, aoe: 110, kb: 340, kd: true, recover: 0.8, cd: 1.2 }),
      A({ type: 'dash', name: '拖刀斩', nd: true, super: true, windup: 0.9, range: [100, 520], speed: 640, active: 0.45, dmg: 16, kb: 420, kd: true, recover: 0.9, cd: 1.6, weight: 0.6 })] }] },
  elder_c: { name: '铁枪长老', title: '铁掌帮长老 · 铁枪', elite: true, hp: 380, poise: 80, speed: 135, w: 40, h: 84, skin: 'elder3', weapon: 'spear', reach: 110, scale: 1.08,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'melee', name: '铁枪突刺', windup: 0.65, range: [0, 150], hit: { x: 10, w: 140, y: 26, h: 28 }, dmg: 13, kb: 320, lunge: 220, recover: 0.7, cd: 1.0, chain: '横扫千军' }),
      A({ type: 'melee', name: '横扫千军', windup: 0.75, range: [0, 160], hit: { x: -30, w: 190, y: 0, h: 60 }, dmg: 14, kb: 400, kd: true, lunge: 100, recover: 0.8, cd: 1.1 }),
      A({ type: 'dash', name: '回马枪', nd: true, super: true, windup: 0.9, range: [100, 520], speed: 620, active: 0.45, dmg: 16, kb: 420, kd: true, recover: 0.9, cd: 1.6, weight: 0.6 })] }] },
  elder_d: { name: '飞刀长老', title: '铁掌帮长老 · 飞刀', elite: true, hp: 340, poise: 70, speed: 150, w: 38, h: 80, skin: 'elder4', weapon: 'none', scale: 1.04, keep: [180, 340],
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'proj', name: '飞刀', windup: 0.6, range: [100, 620], proj: 'needle', n: 3, spread: 0.12, aim: true, dmg: 9, recover: 0.6, cd: 1.0, weight: 1.3 }),
      A({ type: 'rain', name: '飞刀雨', nd: true, super: true, windup: 1.0, range: [0, 999], n: 6, spacing: 90, dmg: 11, recover: 0.9, cd: 1.6, weight: 0.7 }),
      A({ type: 'melee', name: '鸳鸯腿', windup: 0.45, range: [0, 80], hit: { x: 0, w: 70, y: 0, h: 56 }, dmg: 10, kb: 320, lunge: 80, recover: 0.6, cd: 0.9, weight: 2 })] }] },
  yinggu: { name: '瑛姑', title: '神算子 · 泥鳅功（轻击常被滑开，用重击/绝招）', elite: true, slippery: 0.6, hp: 460, poise: 90, speed: 190, w: 36, h: 80, skin: 'yinggu', weapon: 'fist', scale: 1.02,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'dash', name: '泥鳅功·滑步', windup: 0.5, range: [100, 600], speed: 760, active: 0.45, dmg: 11, kb: 300, recover: 0.6, cd: 0.9 }),
      A({ type: 'flurry', name: '点穴手', windup: 0.5, n: 3, gap: 0.13, range: [0, 95], hit: { x: 4, w: 66, y: 18, h: 50 }, dmg: 7, kb: 120, lunge: 220, seal: 0.7, recover: 0.6, cd: 1.0, chain: '算筹飞射' }),
      A({ type: 'proj', name: '算筹飞射', windup: 0.6, range: [100, 620], proj: 'needle', n: 3, spread: 0.14, aim: true, recover: 0.6, cd: 1.0 }),
      A({ type: 'flurry', name: '泥鳅功·缠身', nd: true, super: true, windup: 0.95, n: 6, gap: 0.1, range: [0, 120], hit: { x: 0, w: 82, y: 6, h: 62 }, dmg: 7, kb: 150, kd: true, lunge: 300, recover: 1.0, cd: 1.5, weight: 0.7 }),
      A({ type: 'blink', name: '黑沼遁形', windup: 0.45, range: [0, 999], next: 'flurry', recover: 0.2, cd: 0.6, weight: 0.6 })] }] },
  yipin: { name: '一品堂统领', title: '西夏一品堂 · 栈道截杀（窄路难躲）', elite: true, hp: 520, poise: 100, speed: 150, w: 42, h: 86, skin: 'yipin', weapon: 'saber', scale: 1.12,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'flurry', name: '一品刀法', windup: 0.55, n: 3, gap: 0.15, range: [0, 115], hit: { x: 4, w: 96, y: 10, h: 58 }, dmg: 10, kb: 200, lunge: 200, recover: 0.7, cd: 0.9, chain: '劈山刀' }),
      A({ type: 'melee', name: '劈山刀', windup: 0.75, range: [0, 130], hit: { x: 0, w: 120, y: 0, h: 74 }, dmg: 16, kb: 440, kd: true, lunge: 200, recover: 0.8, cd: 1.0 }),
      A({ type: 'proj', name: '袖箭', windup: 0.6, range: [120, 600], proj: 'needle', n: 2, spread: 0.1, aim: true, recover: 0.6, cd: 1.1 }),
      A({ type: 'leap', name: '横刀断桥', nd: true, super: true, windup: 1.0, range: [0, 500], active: 0.75, dmg: 19, aoe: 160, kb: 480, kd: true, waves: { n: 1, h: 54, dmg: 12 }, recover: 1.0, cd: 1.6, weight: 0.7 })] }] },
  wanyanhonglie: { name: '完颜洪烈', title: '大金赵王 · 亲卫环伺（边打边召金兵）', elite: true, hp: 480, poise: 90, speed: 135, w: 40, h: 84, skin: 'wanyan', weapon: 'sword', scale: 1.06, keep: [120, 300],
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'melee', name: '王府剑法', windup: 0.6, range: [0, 110], hit: { x: 4, w: 96, y: 18, h: 44 }, dmg: 12, kb: 300, lunge: 200, recover: 0.7, cd: 1.0, weight: 1.4 }),
      A({ type: 'summon', name: '号令金兵', windup: 0.8, range: [0, 999], kind: 'jinbing', n: 2, recover: 0.6, cd: 2.2, weight: 0.9, max: 4 }),
      A({ type: 'rain', name: '金枪阵', nd: true, super: true, windup: 1.1, range: [0, 999], n: 7, spacing: 85, dmg: 12, recover: 0.9, cd: 1.7, weight: 0.7 }),
      A({ type: 'blink', name: '退入亲卫', windup: 0.5, range: [0, 120], next: 'melee', recover: 0.3, cd: 1.0, weight: 0.5 })] }] },
  mei2: { name: '梅超风', title: '黑风双煞 · 复仇（前后夹击）', elite: true, blind: true, hp: 620, poise: 110, speed: 180, w: 38, h: 82, skin: 'mei2', weapon: 'claw', scale: 1.12,
    phases: [{ at: 1, speed: 1.05, atks: [
      A({ type: 'flurry', name: '九阴白骨爪', windup: 0.55, n: 4, gap: 0.12, range: [0, 105], hit: { x: 4, w: 76, y: 16, h: 56 }, dmg: 9, kb: 150, lunge: 250, recover: 0.7, cd: 0.9, weight: 1.3, chain: '白蟒鞭' }),
      A({ type: 'melee', name: '白蟒鞭', windup: 0.7, range: [60, 270], hit: { x: 10, w: 240, y: 22, h: 36 }, dmg: 13, kb: 300, lunge: 0, recover: 0.7, cd: 1.0 }),
      A({ type: 'leap', name: '飞扑', windup: 0.55, range: [160, 560], active: 0.6, dmg: 15, aoe: 120, kb: 340, recover: 0.8, cd: 1.1 }),
      A({ type: 'flurry', name: '白骨爪·复仇', nd: true, super: true, windup: 1.0, n: 7, gap: 0.1, range: [0, 130], hit: { x: 0, w: 86, y: 10, h: 62 }, dmg: 8, kb: 150, kd: true, lunge: 300, recover: 1.1, cd: 1.5, weight: 0.7 })] }] },
  chen2: { name: '陈玄风', title: '黑风双煞 · 铜尸（打不断）', elite: true, unflinch: true, hp: 560, poise: 100, speed: 150, w: 42, h: 84, skin: 'chen2', weapon: 'claw', scale: 1.14,
    phases: [{ at: 1, speed: 1, atks: [
      A({ type: 'flurry', name: '九阴白骨爪', windup: 0.6, n: 3, gap: 0.16, range: [0, 100], hit: { x: 4, w: 74, y: 16, h: 56 }, dmg: 10, kb: 160, lunge: 220, recover: 0.7, cd: 1.0, chain: '铜尸冲撞' }),
      A({ type: 'dash', name: '铜尸冲撞', windup: 0.7, range: [120, 560], speed: 620, active: 0.5, dmg: 14, kb: 400, kd: true, recover: 0.9, cd: 1.3 }),
      A({ type: 'leap', name: '飞身扑击', windup: 0.6, range: [140, 520], active: 0.6, dmg: 15, aoe: 110, kb: 340, recover: 0.8, cd: 1.2 }),
      A({ type: 'melee', name: '铜尸·铁布衫', nd: true, super: true, windup: 1.0, range: [0, 120], hit: { x: -20, w: 150, y: 0, h: 74 }, dmg: 18, kb: 460, kd: true, lunge: 160, recover: 1.0, cd: 1.6, weight: 0.6 })] }] },
  qqr2: { name: '裘千仞', title: '铁掌水上飘 · 华山再战（新铁掌）', elite: true, hp: 900, poise: 140, speed: 175, w: 42, h: 84, skin: 'qqr', weapon: 'fist', scale: 1.14,
    phases: [
      { at: 1, speed: 1.05, atks: [
        A({ type: 'wave', name: '铁掌·掌刀', windup: 0.7, range: [0, 999], n: 2, gap: 0.45, h: 50, dmg: 12, speed: 440, recover: 0.7, cd: 1.0 }),
        A({ type: 'flurry', name: '铁掌连环', windup: 0.55, n: 4, gap: 0.14, range: [0, 110], hit: { x: 4, w: 82, y: 10, h: 60 }, dmg: 10, kb: 220, lunge: 230, recover: 0.8, cd: 0.9, chain: '铁掌开碑' }),
        A({ type: 'melee', name: '铁掌开碑', windup: 0.7, range: [0, 115], hit: { x: 4, w: 98, y: 8, h: 66 }, dmg: 19, kb: 480, kd: true, lunge: 220, recover: 0.8, cd: 1.0 }),
        A({ type: 'dash', name: '水上飘', windup: 0.45, range: [120, 620], speed: 820, active: 0.45, dmg: 13, kb: 360, recover: 0.7, cd: 0.9 })] },
      { at: 0.5, speed: 1.18, line: '华山之上，让你见识铁掌第十三掌——天罗地网！', atks: [
        A({ type: 'rain', name: '铁掌·天罗地网', nd: true, super: true, windup: 1.1, range: [0, 999], n: 8, spacing: 75, dmg: 13, recover: 0.9, cd: 1.6, weight: 0.8 }),
        A({ type: 'leap', name: '铁掌·排山倒海', nd: true, super: true, windup: 1.0, range: [0, 600], active: 0.75, dmg: 23, aoe: 170, kb: 520, kd: true, waves: { n: 1, h: 60, dmg: 15 }, recover: 1.0, cd: 1.6, weight: 0.7 }),
        A({ type: 'wave', name: '铁掌·掌刀', windup: 0.65, range: [0, 999], n: 3, gap: 0.4, h: 52, dmg: 12, speed: 460, recover: 0.7, cd: 1.0 }),
        A({ type: 'dash', name: '水上飘', windup: 0.42, range: [120, 620], speed: 840, active: 0.45, dmg: 13, kb: 360, recover: 0.7, cd: 0.9 }),
        A({ type: 'proj', name: '双掌掌风', windup: 0.55, range: [140, 620], proj: 'palm', n: 2, spread: 0.18, aim: true, recover: 0.6, cd: 1.0 })] }] }

};
SD.ENEMIES = ENEMIES;
// 首领入场动画：重要首领第一次登场时约 2 秒的小过场（称号 + 名字 + 一句小字）
const BOSS_INTRO = {
  chenxuanfeng: { epi: '黑风双煞', name: '陈玄风', sub: '铜尸铁骨，刀枪不入' },
  meichaofeng: { epi: '黑风双煞', name: '梅超风', sub: '目虽盲，耳却灵——九阴白骨爪' },
  shatongtian: { epi: '鬼门龙王', name: '沙通天', sub: '黄河帮主，水性了得' },
  ouyangke: { epi: '白驼山少主', name: '欧阳克', sub: '玉面蛇心，灵蛇随行' },
  wanyankang: { epi: '小王爷', name: '完颜康', sub: '全真剑法，九阴白骨爪' },
  oyk2: { epi: '白驼山少主', name: '欧阳克', sub: '蛇阵再临' },
  zhoubotong: { epi: '老顽童', name: '周伯通', sub: '左右互搏，童心未泯' },
  hong_spar: { epi: '北丐', name: '洪七公', sub: '降龙十八掌，切磋一番' },
  huangyaoshi: { epi: '东邪', name: '黄药师', sub: '桃花岛主，奇门遁甲' },
  yinggu: { epi: '神算子', name: '瑛姑', sub: '泥鳅功滑不留手' },
  qiuqianren: { epi: '铁掌水上飘', name: '裘千仞', sub: '铁掌帮帮主' },
  wanyanhonglie: { epi: '大金赵王', name: '完颜洪烈', sub: '亲卫环伺，金兵如潮' },
  mei2: { epi: '黑风双煞', name: '梅超风 · 陈玄风', sub: '前后夹击，复仇而来' },
  quanzhen: { epi: '全真七子', name: '丘处机', sub: '天罡北斗阵' },
  qqr2: { epi: '铁掌水上飘', name: '裘千仞', sub: '华山再战，新练铁掌' },
  ouyangfeng: { epi: '西毒', name: '欧阳锋', sub: '白驼山主，三番变化' },
  hongqigong: { epi: '北丐', name: '洪七公', sub: '降龙十八掌，全力出手' },
  oyf_ni: { epi: '逆练九阴', name: '欧阳锋', sub: '走火入魔的西毒' },
};
SD.BOSS_INTRO = BOSS_INTRO;
for (const k in ENEMIES) ENEMIES[k].key = k;

// ───────── 人物（对话） ─────────
SD.SPEAKERS = {
  narr: '旁白', guo: '郭靖', huang: '黄蓉', hong: '洪七公', chen: '陈玄风', mei: '梅超风', sha: '沙通天', liang: '梁子翁', wanyan: '完颜洪烈',
  ouyangke: '欧阳克', hys: '黄药师', zhou: '周伯通', qqz: '裘千丈', qqr: '裘千仞', lingzhi: '灵智上人', oyf: '欧阳锋', hou: '侯通海', peng: '彭连虎', qiu: '丘处机',
  sangkun: '桑昆', wyk: '完颜康', xz: '铁掌帮香主', yinggu: '瑛姑', yipin: '一品堂统领'
};

// ───────── 章节 ─────────
const W = (groups) => ({ wave: groups });
const CHAPTERS = [
  { id: 1, hui: '第一回', title: '大漠风沙', couplet: ['大漠少年逢侠女', '荒山月夜战双煞'], theme: 'desert', unlock: 'dagou',
    intro: [['narr', '蒙古大漠，朔风卷沙。江南七怪的弟子郭靖，奉师命南下中原。'], ['huang', '靖哥哥，前面有金兵和马贼拦路，看样子是冲着咱们来的。'], ['guo', '蓉儿别怕，我在前面挡着，你从旁边帮我！'], ['huang', '嘻嘻，到底谁帮谁还不一定呢。']],
    segs: [
      { at: 380, hint: 'move' },
      { at: 760, hint: 'attack', ...W([[['jinbing', 2, 'R']], [['jinbing', 1, 'L'], ['mazei', 1, 'R']]]) },
      { at: 1400, hint: 'dodge', elite: 'mazeitou', pre: [['narr', '一骑黄尘卷来，马贼头领挥刀直冲！'], ['huang', '靖哥哥，看他马头一沉、身子前倾，就是要冲过来了——那时按闪避（K / 闪）！'], ['guo', '好，我看准了再躲！']] },
      { at: 2000, cp: true },
      { at: 2600, ...W([[['mazei', 1, 'L'], ['archer', 1, 'R'], ['jinbing', 1, 'R']], [['archer', 2, 'R'], ['mazei', 1, 'L']]]) },
      { at: 3300, elite: 'sangkun', adds: [['archer', 2, 'R']], pre: [['narr', '山谷两侧忽然箭如雨下——桑昆的人马早已在此设伏。'], ['sangkun', '铁木真抢我克烈部的风头，他那义子今天就埋在这片沙里！放箭！'], ['guo', '桑昆！大汗待你父子不薄，你却暗算于他！'], ['huang', '先打掉他身边的弓手，再收拾这位王子。']] },
      { at: 3900, cp: true },
      { at: 4500, hint: 'skill', ...W([[['jinbing', 2, 'B'], ['mazei', 1, 'R']], [['archer', 1, 'L'], ['jinbing', 2, 'R']]]) },
      { at: 5200, elite: 'chenxuanfeng', pre: [['chen', '哪来的毛头小子？撞进我黑风双煞的地界，便别想出去了。'], ['guo', '你就是铜尸陈玄风？我七位师父找你们找了好多年！'], ['huang', '他练了一身横练功夫，打不断他的招，先躲开再还手！']], post: [['chen', '贼婆娘……快走……'], ['narr', '陈玄风重伤，借着夜色遁入荒山。']] },
      { at: 5800, cp: true },
      { choice: 'mei', at: 6400, boss: 'meichaofeng', pre: [['mei', '玄风……玄风！是谁伤了你？我要他拿命来抵！'], ['huang', '靖哥哥，她双目失明，全凭耳朵听——你一跑动她就知道你在哪；站住不动，她就只能乱抓！'], ['guo', '梅超风，你以活人练爪，今日我替师父们讨个公道！']] }
    ],
    outro: [['mei', '好……好俊的掌力，你日后……别落到我手里……'], ['narr', '梅超风借着夜色遁去。篝火旁，一位背着葫芦的老叫化闻香而来。'], ['hong', '好香的叫化鸡！小丫头，老叫化白吃你一只鸡，就教你几招棒法抵账。'], ['huang', '谢谢七公！靖哥哥，下一站是金国中都，听说赵王府里聚了一堆怪人呢。']] },
  { id: 2, hui: '第二回', title: '中都王府', couplet: ['中都夜探赵王府', '参仙怒失宝蛇血'], theme: 'palace', unlock: 'feilong',
    intro: [['narr', '金国中都，赵王完颜洪烈府中重金延揽天下高手。'], ['huang', '王府的武士越来越多啦。靖哥哥，咱们翻墙进去，别惊动太多人。'], ['guo', '嗯……可我总是翻不好墙。'], ['huang', '那就打进去好啦！']],
    segs: [
      { at: 760, ...W([[['wushi', 2, 'R']], [['spear', 1, 'R'], ['wushi', 1, 'L']]]) },
      { at: 1400, elite: 'houtonghai', pre: [['hou', '臭小子，在张家口就是你坏了我的事！今天我三头蛟要你好看！'], ['huang', '你头上这三个肉瘤，倒是比你的叉子还吓人。']] },
      { at: 2000, cp: true },
      { at: 2600, elite: 'penglianhu', pre: [['peng', '千手人屠彭连虎在此！被我判官笔点中，你就站着挨打吧！'], ['huang', '靖哥哥小心，被他的笔尖点中会动弹不得！']] },
      { at: 3300, ...W([[['shield', 1, 'R'], ['archer', 1, 'R']], [['wushi', 2, 'B'], ['spear', 1, 'L']]]) },
      { at: 4000, elite: 'shatongtian', pre: [['sha', '鬼门龙王沙通天在此！两个小娃娃，乖乖束手就擒！'], ['huang', '他会钻进土里偷袭，看到地面拱起来就快躲！']] },
      { at: 4600, cp: true },
      { at: 5200, elite: 'lingzhi', pre: [['lingzhi', '贫僧受赵王之托，取你二人性命。弟子们，布阵！'], ['guo', '这和尚还带了一群喇嘛！']] },
      { at: 5900, ...W([[['spear', 2, 'R'], ['archer', 1, 'L']], [['shield', 1, 'L'], ['wushi', 2, 'R']]]) },
      { at: 6600, elite: 'liangziweng', pre: [['liang', '老夫苦养二十年的宝蛇，血竟被你这傻小子喝了！'], ['guo', '那……那是你的蛇先咬我的。'], ['liang', '少废话！吃老夫一把药粉，看你还跑不跑得动！']] },
      { at: 7200, cp: true },
      { at: 7800, elite: 'ouyangke', pre: [['ouyangke', '黄姑娘，何必跟这傻小子在王府里乱闯？随我回白驼山吧。'], ['huang', '欧阳克，你那些蛇和扇子，吓不倒我！']], post: [['narr', '欧阳克摇着折扇，几个起落已上了屋檐。'], ['huang', '哼，跑得倒快，下回在桃花岛可没这么便宜！']] },
      { at: 8500, ...W([[['wushi', 2, 'B'], ['spear', 1, 'R']], [['shield', 1, 'R'], ['wushi', 1, 'L'], ['archer', 1, 'L']]]) },
      { at: 9100, cp: true },
      { choice: 'wyk', at: 9700, boss: 'wanyankang', pre: [['wyk', '你就是郭靖？哼，师父总拿你来教训我。'], ['guo', '杨兄弟！你本姓杨，为何要认贼作父？'], ['wyk', '住口！我是大金的小王爷！今日先用全真剑法会会你！']] }
    ],
    outro: [['liang', '可恶……老夫还会回来的！'], ['narr', '王府乱成一团。二人从后园脱身，洪七公早在墙头等候。'], ['hong', '傻小子，老叫化再传你一掌——飞龙在天！纵身而起，凌空劈下。'], ['guo', '多谢师父！'], ['huang', '靖哥哥，跟我回桃花岛见我爹爹吧。不过……他脾气可古怪了。']] },
  { id: 3, hui: '第三回', title: '桃花岛', couplet: ['桃花影落飞神剑', '碧海潮生按玉箫'], theme: 'peach', unlock: 'mantian',
    intro: [['narr', '东海桃花岛，落英缤纷，岛上道路依奇门五行而布。'], ['huang', '靖哥哥，跟紧我的脚步，走错一步就会被桃花阵困住。'], ['guo', '这些不说话的仆人怎么都朝我们来了？'], ['huang', '他们是爹爹的哑仆……看来爹爹想先试试你。']],
    segs: [
      { at: 760, ...W([[['yapu', 1, 'R'], ['shenu', 1, 'R']], [['snake', 3, 'B']]]) },
      { at: 1400, elite: 'yaputou', pre: [['narr', '一个铁塔般的哑仆挡在桥头，比划着不许外人上岛。'], ['huang', '他是哑仆的头领，力气大得吓人，别跟他硬碰！']] },
      { at: 2000, cp: true },
      { at: 2700, elite: 'taohuazhen', with: ['zhenyan', 'zhenyan'], place: [0, -200, 200], maze: true, pre: [['narr', '桃林忽然变得一模一样，怎么走都会绕回原处。'], ['huang', '这是爹爹的桃花阵！只要打碎那几块阵眼石，阵就破了。乱跑只会被绕回来！']], post: [['huang', '阵破了！靖哥哥，跟紧我。']] },
      { at: 3300, cp: true },
      { at: 3900, ...W([[['shenu', 2, 'R'], ['snake', 2, 'L']], [['yapu', 1, 'B'], ['snake', 2, 'R']]]) },
      { at: 4600, elite: 'oyk2', pre: [['ouyangke', '黄姑娘，我叔父已来提亲。这次我把整座蛇阵都带上岛了！'], ['huang', '在王府你就逃了，今天看你往哪儿逃！']] },
      { at: 5200, optional: true, cave: '山洞（支线：老顽童）', elite: 'zhoubotong', pre: [['zhou', '好呀好呀，有人进洞陪老顽童玩了！我一人左右互搏，正好打你们两个！'], ['huang', '周大哥，输了可不许耍赖。'], ['guo', '周大哥，请赐教！']], post: [['zhou', '好玩好玩！这「左右互搏」就教给你们啦，记得常来找我玩！']] },
      { at: 5800, cp: true },
      { at: 6400, elite: 'hong_spar', spar: 'guo', unlock: 'shuanglong', pre: [['hong', '傻小子，来来来，咱师徒俩只拼降龙十八掌！蓉儿在旁边看着，不许帮手。'], ['guo', '师父，弟子尽力而为！']], post: [['hong', '好！这一掌有模样了！老叫化传你「双龙取水」——亢龙有悔一次推出两条龙！'], ['guo', '多谢师父！']] },
      { at: 7000, cp: true },
      { at: 7600, boss: 'huangyaoshi', pre: [['hys', '蓉儿，你就为这傻小子不回家？'], ['huang', '爹爹！靖哥哥他人很好的！'], ['hys', '好不好，接得住我三招才算。小子，出手吧。'], ['guo', '晚辈得罪了！']] }
    ],
    outro: [['hys', '哼，掌力倒还扎实，心眼也实在。'], ['hys', '蓉儿，你的弹指神通只学了皮毛，爹爹再教你一手满天花雨。'], ['huang', '谢谢爹爹！'], ['narr', '离岛之时，二人听闻铁掌帮与金人勾结，盘踞湖南铁掌峰。']] },
  { id: 4, hui: '第四回', title: '铁掌峰', couplet: ['铁掌峰头云雾锁', '水上飘客现真形'], theme: 'iron', unlock: 'jiuyin',
    intro: [['narr', '湖南铁掌峰，五峰如五指插天，铁掌帮众把守山道。'], ['guo', '裘千仞勾结金国，害了好多百姓，我们得上山拦住他。'], ['huang', '听说他有个“铁掌水上飘”的名号，咱们倒要看看是真是假。']],
    segs: [
      { at: 760, ...W([[['tiezhang', 2, 'R']], [['daoke', 1, 'L'], ['tiezhang', 1, 'R']]]) },
      { at: 1400, elite: 'xiangzhu', adds: [['archer', 2, 'R']], pre: [['xz', '铁掌帮山路，外人一步也别想过！弓手，放箭！'], ['huang', '先把弓手打掉，不然一直挨箭。']] },
      { at: 2000, cp: true },
      { at: 2700, elite: 'qiuqianzhang', pre: [['qqz', '吾乃铁掌水上飘裘千仞！看我铁掌开碑，碎石如粉！'], ['huang', '咦，你手掌上怎么沾着石灰？他要是打不过就会跑——追上去还能讨点好处！'], ['qqz', '……少、少管闲事！看掌！']] },
      { at: 3300, ...W([[['daoke', 2, 'R'], ['archer', 1, 'L']], [['tiezhang', 2, 'B'], ['shield', 1, 'R']]]) },
      { at: 4000, elite: 'elder_a', relay: [['elder_a', 'elder_b'], ['elder_c', 'elder_d']], title: '铁掌帮四大长老 · 车轮战', pre: [['narr', '四名铁掌帮长老分作两拨，轮番上阵。'], ['guo', '一起来吧！']], relayLines: [[['narr', '另外两位长老一跃而下，接着打！']]] },
      { at: 4600, cp: true },
      { at: 5100, optional: true, cave: '黑沼茅屋（支线：瑛姑）', elite: 'yinggu', pre: [['yinggu', '谁闯我的黑沼？算得出我这道题，才准走。算不出，就留下性命！'], ['huang', '她的泥鳅功滑不留手，轻招十招有六招打不中，得用重招！']], post: [['yinggu', '……好孩子。这泥鳅功的诀窍，送给你们吧。']] },
      { at: 5700, escort: 'start', pre: [['narr', '一支铁掌帮的毒箭射中了黄蓉肩头。'], ['huang', '靖哥哥……我、我走不动了……'], ['guo', '蓉儿，我背你上山！谁也别想再伤你！'], ['narr', '（护送：郭靖背着黄蓉，不能换人，移动稍慢）']] },
      { at: 6300, ...W([[['tiezhang', 2, 'R'], ['archer', 1, 'R']], [['daoke', 2, 'L']]]) },
      { at: 7000, ...W([[['daoke', 1, 'L'], ['tiezhang', 1, 'R'], ['archer', 1, 'R']], [['shield', 1, 'R'], ['tiezhang', 2, 'B']]]) },
      { at: 7600, escort: 'end', cp: true, pre: [['huang', '靖哥哥，放我下来吧，九花玉露丸起效了，我又能打啦！'], ['guo', '太好了！']] },
      { at: 8300, boss: 'qiuqianren', pre: [['qqr', '我那不成器的兄长丢尽了脸。真正的铁掌，你们这就见识。'], ['guo', '你勾结金人，暗箭伤人，今日便在这峰顶了断！']] }
    ],
    outro: [['qqr', '这……这是什么内功？'], ['narr', '裘千仞跃下山崖遁去。二人在峰顶静坐，郭靖将周伯通所授的《九阴真经》经文与蓉儿一同参详。'], ['huang', '靖哥哥，照着经文运气，伤好得好快！'], ['guo', '嗯。华山论剑之期快到了，听说欧阳锋也要去。']] },
  { id: 5, hui: '第五回', title: '华山论剑', couplet: ['华山绝顶风雪紧', '西毒逆练九阴狂'], theme: 'huashan', unlock: null,
    intro: [['narr', '二十五年后，华山之巅再论剑。风雪漫山，东邪、北丐、西毒齐聚。'], ['hong', '傻小子，老毒物带了一群蛇奴上山，你们先替老叫化开开路。'], ['guo', '是，师父！'], ['huang', '蛇最怕什么？最怕我的打狗棒！']],
    segs: [
      { at: 760, ...W([[['shenu', 1, 'R'], ['snake', 2, 'R']], [['tiezhang', 1, 'L'], ['daoke', 1, 'R']]]) },
      { at: 1400, elite: 'yipin', narrow: 460, pre: [['narr', '华山长空栈道，木板只容两人并行，脚下便是万丈深渊。'], ['yipin', '西夏一品堂在此！这栈道就是你们的葬身之地！'], ['huang', '路窄，躲闪的余地小，看准了再闪！']] },
      { at: 2000, cp: true },
      { choice: 'honglie', at: 2700, elite: 'wanyanhonglie', adds: [['qinwei', 2, 'B']], pre: [['wanyan', '郭靖！你坏我大事一次又一次。亲卫，护驾！金兵，给我上！'], ['guo', '完颜洪烈！你害我杨叔叔一家，今天跑不了了！']] },
      { at: 3300, ...W([[['jinbing', 2, 'B'], ['spear', 1, 'R']], [['shenu', 1, 'L'], ['daoke', 1, 'R'], ['snake', 2, 'L']]]) },
      { at: 4000, elite: 'mei2', with: ['chen2'], pincer: true, pre: [['mei', '小贼，你在大漠伤了我玄风，这笔账今日一并清算！'], ['chen', '贼婆娘，你在前，我在后，一个也别放走！'], ['huang', '他们一前一后夹过来了！别被夹在中间！']] },
      { at: 4600, cp: true },
      { at: 5300, elite: 'quanzhen', formation: { kind: 'beidou', n: 6 }, title: '全真七子 · 天罡北斗阵（先破阵眼）', pre: [['qiu', '郭靖，华山论剑之前，先过我全真教的天罡北斗阵！'], ['huang', '靖哥哥，七人轮换站位，头上发光的那个是阵眼——先打掉阵眼，丘道长就没了阵势护体！'], ['guo', '丘道长，弟子得罪了！']], post: [['qiu', '好！江南七怪教出了好徒弟。']] },
      { at: 5900, cp: true },
      { at: 6500, elite: 'qqr2', pre: [['qqr', '上次是我大意。华山之上，让你见识新练成的铁掌！'], ['guo', '你还敢来！']] },
      { at: 7100, ...W([[['shenu', 2, 'B'], ['snake', 3, 'B']], [['daoke', 2, 'B'], ['tiezhang', 1, 'R']]]) },
      { at: 7700, cp: true },
      { choice: 'oyf', at: 8400, boss: 'ouyangfeng', pre: [['oyf', '九阴真经，天下第一……小子，你背的经文，原来都是假的？！'], ['huang', '是你自己练岔啦，老毒物。'], ['oyf', '少啰嗦！今日华山之上，我欧阳锋才是天下第一！'], ['guo', '蓉儿，我们一起上！']] }
    ],
    outro: [['oyf', '我……是谁？我是谁？……'], ['narr', '欧阳锋狂笑着奔下山去，风雪中只余回声。'], ['hong', '好！好小子！老叫化这辈子最得意的，就是收了你这徒儿。'], ['guo', '师父，我只盼天下太平，百姓不再受苦。'], ['hong', '嗯——侠之大者，为国为民。你记住这句话。'], ['huang', '靖哥哥，那我们以后去哪儿？'], ['guo', '你去哪儿，我便去哪儿。']] }
];
SD.CHAPTERS = CHAPTERS;
// 隐藏试炼（章节选择里解锁后可随时挑战，可反复刷修为）
const TRIALS = [
  { id: 'hongqigong', name: '洪七公·全力', sub: '二周目强化 · 北丐不留手', boss: 'hongqigong', ch: 5, puzzle: { type: 'order', pen: 'tiezhang' }, hp: 1.3, dmg: 1.15, needText: '看完结局（或二周目）', need: s => s.ending || s.ng > 0,
    pre: [['hong', '靖儿、蓉儿，师父手痒了！今天不许留手，把老叫化教的都使出来！'], ['huang', '七公，输了可得请我们吃叫化鸡！']], outro: [['hong', '哈哈哈，青出于蓝！这降龙十八掌的全本，传给你了。']] },
  { id: 'hys_ng', name: '黄药师·全力', sub: '二周目强化 · 东邪认真了', boss: 'huangyaoshi', ch: 3, puzzle: { type: 'step', pen: 'huaying' }, hp: 1.6, dmg: 1.2, needText: '看完结局（或二周目）', need: s => s.ending || s.ng > 0,
    pre: [['hys', '上回只用了三成功力。这回，我要看看你配不配得上蓉儿。'], ['guo', '岳父……黄岛主，请赐教！']], outro: [['hys', '嗯……不错。蓉儿，这小子我认了。']] },
  { id: 'oyf_ni', name: '逆练欧阳锋', sub: '最终隐藏 · 九阴倒转', boss: 'oyf_ni', ch: 5, puzzle: { type: 'bells', pen: 'snake' }, needText: '击败洪七公·全力（或二周目）', need: s => (s.trials || []).indexOf('hongqigong') >= 0 || s.ng > 0,
    pre: [['oyf', '嘿嘿……我练成了！倒过来练，九阴真经才是真的！'], ['huang', '老毒物，你连自己是谁都不记得了。'], ['guo', '蓉儿，这一战，我们一起！']], outro: [['narr', '欧阳锋倒立着狂笑远去，华山之巅，风雪渐歇。'], ['huang', '靖哥哥，这下天下第一是我们的啦。']] }
];
SD.TRIALS = TRIALS;
// ───────── 多结局：四个选择点 / 侠义值 / 结局 ─────────
// 首领战前对话最后问「放过 / 出手」。放过 = 不打这一场：没有这场的修为、心法（首领掉落）；章节通关本身的武功照给（那是进度，不是首领奖励）。
// 侠义值 = 各选择点之和；没记录的选择点一律按「出手」算（旧存档没有 choices → 恰好是 1 分 = 普通结局）。
const CHOICES = {
  mei: { ch: 1, spare: 1, fight: 0, final: true,
    prompt: [['narr', '梅超风双目已盲，又痛失丈夫，杀气里竟带着几分凄惶。放过她，还是出手？']],
    lines: [['guo', '梅超风，你已痛失丈夫，我不为难你。走吧，往后别再害人。'], ['mei', '……你为什么不杀我？'], ['narr', '梅超风怔了片刻，借着夜色遁去。篝火旁，一位背着葫芦的老叫化闻香而来。'], ['hong', '好香的叫化鸡！小丫头，老叫化白吃你一只鸡，就教你几招棒法抵账。'], ['huang', '谢谢七公！靖哥哥，下一站是金国中都，听说赵王府里聚了一堆怪人呢。']],
    costs: '不战 · 无这场的修为与心法' },
  wyk: { ch: 2, spare: 1, fight: 0, final: true,
    prompt: [['narr', '完颜康本姓杨，是郭靖结义的兄弟。放过他，还是出手？']],
    lines: [['guo', '杨兄弟，你本姓杨。今日我不对你出手，盼你回头。'], ['wyk', '……哼！谁要你可怜！'], ['narr', '完颜康转身没入夜色。王府乱成一团，二人从后园脱身，洪七公早在墙头等候。'], ['hong', '傻小子，老叫化再传你一掌——飞龙在天！纵身而起，凌空劈下。'], ['guo', '多谢师父！'], ['huang', '靖哥哥，跟我回桃花岛见我爹爹吧。不过……他脾气可古怪了。']],
    costs: '不战 · 无这场的修为与心法' },
  honglie: { ch: 5, spare: -2, fight: 1, final: false,
    prompt: [['narr', '完颜洪烈害死了郭啸天、杨铁心。放过他，还是出手？']],
    lines: [['guo', '……杀了你，杨叔叔一家也回不来。你走吧。'], ['wanyan', '哼，不识抬举！亲卫，撤！'], ['huang', '靖哥哥，放虎归山，只怕后患无穷……']],
    costs: '不战 · 无这场的修为' },
  oyf: { ch: 5, spare: 2, fight: 0, final: true,
    prompt: [['narr', '欧阳锋已疯，认不得自己是谁。放过他，还是出手？']],
    promptHidden: [['narr', '你心里默诵着九阴真经全本——或许，还有别的办法。']],
    lines: [['guo', '欧阳先生，你已走火入魔，我不与你动手。'], ['oyf', '我……是谁？我是谁？……'], ['narr', '欧阳锋狂笑着奔下山去，风雪中只余回声。'], ['hong', '好小子！这一手比打赢还难。老叫化这辈子最得意的，就是收了你这徒儿。'], ['guo', '师父，我只盼天下太平，百姓不再受苦。'], ['hong', '嗯——侠之大者，为国为民。你记住这句话。'], ['huang', '靖哥哥，那我们以后去哪儿？'], ['guo', '你去哪儿，我便去哪儿。']],
    linesHidden: [['guo', '欧阳前辈，你倒着练，经就是反的。晚辈把原文念给你听。'], ['narr', '郭靖盘膝而坐，一字一句念出九阴真经原文，掌心抵住欧阳锋后心，替他理顺逆行的经脉。'], ['oyf', '原来……经是这么念的。……小子，多谢。'], ['narr', '欧阳锋清醒了片刻，起身，一步步走下山去，再没回头。风雪尽头，东邪、北丐都在等他。'], ['hong', '老毒物，你也有今天。'], ['hys', '五绝一场，原来是比谁先放下。']],
    costs: '不战 · 无这场的修为与心法' }
};
SD.CHOICES = CHOICES;
const ENDINGS = {
  normal: { name: '全书终', poem: ['华山论剑定乾坤', '侠之大者为国为民', '大漠桃花皆往事', '一双人影入风尘'], cast: ['guo', 'huang', 'hong'], hint: '通关全部五回（侠义值 1～2）',
    story: ['华山论剑落幕，欧阳锋狂笑远去，风雪渐歇。', '洪七公：侠之大者，为国为民。你记住这句话。', '郭靖：蓉儿，你去哪儿，我便去哪儿。'] },
  good: { name: '侠之大者', poem: ['宅心仁厚放一线', '义薄云天自有天', '襄阳城头风烈烈', '侠之大者在人间'], cast: ['guo', 'huang', 'hong'], hint: '侠义值 3 以上：多放过值得放过的人，别放走完颜洪烈',
    story: ['欧阳锋狂笑远去，华山之巅，风雪渐歇。', '洪七公：好小子，老叫化这辈子最得意的，就是收了你这徒儿。', '郭靖：我只盼天下太平，百姓不再受苦。', '洪七公：侠之大者，为国为民。', '三人并肩立在山巅，身后是万里河山。'] },
  bad: { name: '风雪孤行', poem: ['一念之仁成大患', '放虎归山血染城', '华山风雪孤灯影', '此身此恨向谁倾'], cast: ['guo'], hint: '侠义值 0 以下：放走了完颜洪烈',
    story: ['华山论剑已散，山下却烽烟再起。', '放走的完颜洪烈带着金兵反扑，百姓流离。', '黄蓉：靖哥哥，你的手……为何在抖？', '郭靖独坐雪中，无人说话。'] },
  hidden: { name: '九阴归一', poem: ['九阴本是度人经', '倒练顺念皆归一', '五绝华山同立雪', '天下无争是真名'], cast: ['hys', 'oyf', 'hong', '南帝', '重阳'], hint: '打赢三个隐藏试炼，并在华山放过欧阳锋',
    story: ['五绝齐聚华山，欧阳锋倒练九阴，早已入魔。', '郭靖不杀他，用九阴真经原文替他理顺经脉。', '欧阳锋清醒了片刻，说了一句：「原来，经是这么念的。」', '东邪、西毒、南帝、北丐、中神通同立雪中，再无人出手。', '这一回，华山论剑，没有输家。'] }
};
SD.ENDINGS = ENDINGS;
SD.ENDING_IDS = ['normal', 'good', 'bad', 'hidden'];
SD.xiaScore = function (choices) { let n = 0; for (const k in CHOICES) { const C = CHOICES[k]; n += choices && choices[k] === 'spare' ? C.spare : C.fight; } return n; };
SD.hiddenReady = function (save) { const t = (save && save.trials) || []; return TRIALS.every(x => t.indexOf(x.id) >= 0); };
SD.endingOf = function (save) {
  const c = (save && save.choices) || {};
  if (c.oyf === 'spare' && SD.hiddenReady(save)) return 'hidden';
  const n = SD.xiaScore(c); return n >= 3 ? 'good' : n <= 0 ? 'bad' : 'normal';
};

SD.trialUnlocked = function (save, id) { const t = TRIALS.find(x => x.id === id); return !!(t && t.need(save)); };
SD.CHAPTER_COUNT = CHAPTERS.length;

// ───────── 存档 ─────────
// 存档键仍是 shediao-v1；v:2 起加入修为/境界/天赋/心法。旧（v1）存档迁移规则见 migrateV1。
SD.defaultSave = function () { return { v: 2, diff: 'normal', maxCh: 1, cleared: [], skills: ['kanglong'], cur: null, seenHelp: false, sound: true, ending: false,
  lv: 1, xp: 0, talents: {}, manuals: [], equip: [], drop: null, ng: 0, trials: [], lay: SD.LAYOUT }; };
// 关卡布局版本：第四版（28 首领）起每回分段变了，旧存档的「土地庙」序号失效 → 一律从该回开头重来；遗落修为移到该回开头附近，不丢也不多给
SD.LAYOUT = 4;
// 旧存档迁移：不送修为（xp=0）、不送已分配的天赋；按已通关章节数给境界（0→1 级，1→4，2→7，3→10，4→13，5→15；不超过正常不死通关所得），
// 并补发已通关章节里首领/精英本该掉落的心法（首领心法各带 1 点顿悟悟性）。旧「简单」默认难度改为新的「正常」，旧「困难」保持困难。
SD.migrateV1 = function (d, o) {
  d.lv = [1, 4, 7, 10, 13, 15][d.cleared.length] || 15; d.xp = 0; d.talents = {}; d.equip = []; d.drop = null;
  const ms = [];
  const V1 = { 1: ['baigu', 'jiuyin_c'], 2: ['guimen', 'shenxian'], 3: ['shentuo', 'tanzhi_m'], 4: ['shuishang', 'tiezhang_m'], 5: ['dashouyin', 'hama'] }; // 旧版各回的首领/精英心法
  d.cleared.forEach(n => (V1[n] || []).forEach(m => ms.push(m)));
  d.manuals = ms;
  d.diff = o.diff === 'hard' ? 'hard' : 'normal';
  d.migrated = 1;
  return d;
};
SD.parseSave = function (str) {
  const d = SD.defaultSave();
  if (!str || typeof str !== 'string') return d;
  let o; try { o = JSON.parse(str); } catch (e) { return d; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return d;
  if (DIFF[o.diff]) d.diff = o.diff;
  if (Number.isFinite(o.maxCh)) d.maxCh = clamp(Math.floor(o.maxCh), 1, CHAPTERS.length);
  if (Array.isArray(o.cleared)) d.cleared = o.cleared.filter(n => Number.isInteger(n) && n >= 1 && n <= CHAPTERS.length).filter((n, i, a) => a.indexOf(n) === i).sort();
  if (Array.isArray(o.skills)) { const s = o.skills.filter(k => typeof k === 'string' && SKILLS[k]); d.skills = Array.from(new Set(['kanglong'].concat(s))); }
  // 已通关章节对应的武功一定要有
  d.cleared.forEach(n => { const u = CHAPTERS[n - 1].unlock; if (u && d.skills.indexOf(u) < 0) d.skills.push(u); });
  if (d.cleared.length) d.maxCh = Math.max(d.maxCh, Math.min(CHAPTERS.length, Math.max.apply(null, d.cleared) + 1));
  if (o.cur && typeof o.cur === 'object' && Number.isInteger(o.cur.ch) && o.cur.ch >= 1 && o.cur.ch <= d.maxCh) {
    const segs = CHAPTERS[o.cur.ch - 1].segs; let cp = Number.isInteger(o.cur.cp) ? o.cur.cp : -1;
    if (cp >= 0 && !(segs[cp] && segs[cp].cp)) cp = -1;
    if (o.lay !== SD.LAYOUT) cp = -1;
    d.cur = { ch: o.cur.ch, cp: cp };
  }
  d.seenHelp = !!o.seenHelp; d.sound = o.sound !== false; d.ending = !!o.ending;
  if (o.v !== 2) return SD.migrateV1(d, o);
  if (o.migrated) d.migrated = 1;
  if (Number.isInteger(o.ng)) d.ng = clamp(o.ng, 0, 9);
  if (o.choices && typeof o.choices === 'object' && !Array.isArray(o.choices)) { d.choices = {}; for (const k in CHOICES) if (o.choices[k] === 'spare' || o.choices[k] === 'fight') d.choices[k] = o.choices[k]; }
  if (Array.isArray(o.endings)) d.endings = o.endings.filter(k => SD.ENDING_IDS.indexOf(k) >= 0).filter((k, i, a) => a.indexOf(k) === i);
  if (Array.isArray(o.puzzles)) d.puzzles = o.puzzles.filter(k => TRIALS.some(t => t.id === k)).filter((k, i, a) => a.indexOf(k) === i);
  if (Array.isArray(o.trials)) d.trials = o.trials.filter(k => TRIALS.some(t => t.id === k)).filter((k, i, a) => a.indexOf(k) === i);
  // —— v2 字段校验 ——
  if (Number.isFinite(o.lv)) d.lv = clamp(Math.floor(o.lv), 1, LV_MAX);
  if (Number.isFinite(o.xp)) d.xp = clamp(Math.floor(o.xp), 0, 9999999);
  if (Array.isArray(o.manuals)) d.manuals = o.manuals.filter(k => typeof k === 'string' && MANUALS[k]).filter((k, i, a) => a.indexOf(k) === i);
  if (Array.isArray(o.equip)) d.equip = o.equip.filter(k => d.manuals.indexOf(k) >= 0).filter((k, i, a) => a.indexOf(k) === i).slice(0, SD.manualSlots(d.lv));
  if (o.talents && typeof o.talents === 'object' && !Array.isArray(o.talents)) {
    const t = {};
    for (const id in o.talents) { const n = TALENT_BY_ID[id], r = o.talents[id]; if (n && Number.isInteger(r) && r > 0) t[id] = Math.min(n.max, r); }
    // 前置不满足的节点去掉（反复直到稳定）
    let changed = true; while (changed) { changed = false; for (const id in t) if ((TALENT_BY_ID[id].req || []).some(q => !t[q])) { delete t[id]; changed = true; } }
    d.talents = SD.spentPoints(t) <= SD.totalPoints(d) ? t : {};
  }
  if (o.drop && typeof o.drop === 'object' && Number.isInteger(o.drop.ch) && o.drop.ch >= 1 && o.drop.ch <= CHAPTERS.length && Number.isFinite(o.drop.x) && Number.isInteger(o.drop.amt) && o.drop.amt > 0)
    d.drop = { ch: o.drop.ch, x: o.lay === SD.LAYOUT ? Math.round(o.drop.x) : 300, amt: Math.min(o.drop.amt, 9999999) };
  return d;
};
// 重新开始：只删除本游戏的存档键，不碰其它 key
SD.clearSave = function (storage) { try { storage.removeItem(SAVE_KEY); } catch (e) {} return SD.defaultSave(); };
// 二周目：保留境界、修为、天赋、心法、试炼与武功；章节进度清零；敌人更强（血 ×(1+0.6×周目)、伤害 ×(1+0.35×周目)、修为 ×(1+0.5×周目)）
SD.startNewGamePlus = function (save) {
  const s = SD.parseSave(JSON.stringify(save));
  s.ng = Math.min(9, (s.ng || 0) + 1); s.cleared = []; s.maxCh = 1; s.cur = null; s.ending = false; s.drop = null; if (s.choices) s.choices = {};
  return s;
};
SD.NG = { hp: 0.6, dmg: 0.35, xp: 0.5 };
SD.loadSave = function (storage) { try { return SD.parseSave(storage.getItem(SAVE_KEY)); } catch (e) { return SD.defaultSave(); } };
SD.writeSave = function (storage, save) { try { storage.setItem(SAVE_KEY, JSON.stringify(save)); return true; } catch (e) { return false; } };
SD.applyClear = function (save, chNum) {
  const s = SD.parseSave(JSON.stringify(save));
  if (s.cleared.indexOf(chNum) < 0) s.cleared.push(chNum); s.cleared.sort();
  const u = CHAPTERS[chNum - 1].unlock; if (u && s.skills.indexOf(u) < 0) s.skills.push(u);
  s.maxCh = Math.max(s.maxCh, Math.min(CHAPTERS.length, chNum + 1));
  if (chNum === CHAPTERS.length) s.ending = true;
  s.cur = chNum < CHAPTERS.length ? { ch: chNum + 1, cp: -1 } : null;
  return s;
};
SD.chapterUnlocked = function (save, chNum) { return chNum >= 1 && chNum <= save.maxCh; };

// ───────── 修为 · 境界 · 天赋 · 心法 ─────────
// 修为：打怪所得，在休息点「突破」消耗修为升一级；每升一级得 1 点悟性，首次击败首领再「顿悟」得 1 点。
// 未用掉的修为在死亡时会遗落一半在倒下之处，回去拾取可全部找回；若再次倒下前没拾回，旧的那份就散了。
const LV_MAX = 40;
SD.LV_MAX = LV_MAX;
// 后几回首领精英的额外压力（第四版：升级后第五回不再偏简单）
SD.CH_HP = [1, 1, 1, 1, 1.45, 1.35];
SD.CH_DMG = [1, 1, 1, 1, 1.1, 1.38];
// 难度重调（2026-12-10）：按回目给全体敌人（小兵 + 精英/首领）的体力/伤害倍率，曲线平缓：第三回偏简单要加难，第四、五回偏难要放宽
SD.CH_EHP = [1, 1.24,1,1.12,0.9,0.66];
SD.CH_EDMG = [1, 1.24,1,1.12,0.9,0.66];
SD.levelCost = function (lv) { lv = Math.max(1, lv | 0); return Math.round(90 + 55 * (lv - 1) + 4 * (lv - 1) * (lv - 1)); };
SD.LV_HP = { guo: 5, huang: 4 }; // 每级体力
SD.LV_DMG = 0.02;                 // 每级伤害 +2%
// 敌人修为：小兵按血量，精英/首领固定；章节越后越多；召唤出来的小兵只给三成；已通关章节的首领只给一半
SD.isFinalBoss = function (k) { if (!SD._finals) { SD._finals = new Set(); CHAPTERS.forEach(c => c.segs.forEach(sg => { if (sg.boss) SD._finals.add(sg.boss); })); TRIALS.forEach(t => SD._finals.add(t.boss)); } return SD._finals.has(k); };
SD.xpReward = function (def, chNum, diffKey, o) {
  o = o || {};
  const chm = 1 + 0.3 * ((chNum || 1) - 1);
  // 第四版关卡更长、首领更多：终章首领 400，回中首领 200，精英 110，小兵按血量
  let base = def.boss ? (SD.isFinalBoss(def.key) ? 400 : 200) : def.elite ? 110 : Math.round(def.hp * 0.2) + 4;
  if (def.xp != null) base *= def.xp;
  if (o.summoned) base *= 0.3;
  if (def.boss && o.cleared) base *= 0.5;
  return Math.max(1, Math.round(base * chm * ((DIFF[diffKey] || DIFF.normal).xp || 1) * (1 + SD.NG.xp * (o.ng || 0))));
};

// 天赋树：每位主角三条支脉；req 为前置（每个都至少学 1 级）；eff 为每级效果
// 效果键：dmg/lightDmg/heavyDmg/skillDmg 伤害倍率；skillRange 绝招范围；hp 体力；dr 减伤；qiMax/qiStart/qiGain/qiRegen 内力（全队）；
// skillCost 绝招省内力；dodgeInv 闪避无敌帧；perfectWin 精准闪避判定；jumps 跳跃段数；reflect 软猬甲反伤；pelletDmg/pelletN 弹指；
// gourd/healPct 葫芦（全队）；counter 精准闪避后反击；lastStand 不屈；afterDodge 闪避后增伤；staffCombo 缠字诀；chargeFast 蓄力加快；poiseDmg 破架势；speed 移速
const TALENTS = {
  guo: [
    { id: 'g_zhangli', name: '掌力浑厚', br: 0, row: 0, max: 3, cost: 1, eff: { heavyDmg: 0.1, skillDmg: 0.08 }, desc: '降龙掌法：重击伤害 +10%，绝招伤害 +8%（每级）' },
    { id: 'g_zhanye', name: '龙战于野', br: 0, row: 1, max: 1, cost: 2, req: ['g_zhangli'], eff: { skillRange: 0.35, skillDmg: 0.2 }, desc: '亢龙有悔的金龙更大更猛：范围 +35%，伤害 +20%' },
    { id: 'g_jianlong', name: '见龙在田', br: 0, row: 1, col: 1, max: 1, cost: 2, req: ['g_zhangli'], eff: { chargeFast: 0.2, poiseDmg: 0.25 }, desc: '蓄力降龙掌更快蓄满（0.6→0.4 秒），破架势 +25%' },
    { id: 'g_baiwei', name: '神龙摆尾', br: 0, row: 2, max: 1, cost: 3, req: ['g_jianlong'], eff: { counter: 1 }, desc: '新招式：精准闪避后立刻按 轻击/重击，回身一掌「神龙摆尾」，无敌且重创敌人' },
    { id: 'g_qihai', name: '气沉丹田', br: 1, row: 0, max: 2, cost: 1, eff: { qiMax: 20, qiStart: 15 }, desc: '内力上限 +20，每次开打起手内力 +15（每级）' },
    { id: 'g_mianchang', name: '内息绵长', br: 1, row: 1, max: 2, cost: 1, req: ['g_qihai'], eff: { qiGain: 0.25 }, desc: '打中敌人回复的内力 +25%（每级）' },
    { id: 'g_shengqi', name: '亢龙有悔·省', br: 1, row: 2, max: 1, cost: 2, req: ['g_mianchang'], eff: { skillCost: 15 }, desc: '亢龙有悔少耗 15 内力' },
    { id: 'g_tongpi', name: '铜皮铁骨', br: 2, row: 0, max: 3, cost: 1, eff: { dr: 0.06 }, desc: '根骨：郭靖受到伤害 -6%（每级）' },
    { id: 'g_qixue', name: '气血充盈', br: 2, row: 1, max: 2, cost: 1, req: ['g_tongpi'], eff: { hp: 30 }, desc: '郭靖体力上限 +30（每级）' },
    { id: 'g_jiaohua', name: '叫化鸡管够', br: 2, row: 2, max: 1, cost: 2, req: ['g_qixue'], eff: { gourd: 1 }, desc: '师父多塞了一只：葫芦次数 +1' },
    { id: 'g_buqu', name: '百折不挠', br: 2, row: 2, col: 1, max: 1, cost: 3, req: ['g_qixue'], eff: { lastStand: 1 }, desc: '郭靖受到致命一击时留 1 点体力（每次休息后可再触发一次）' }
  ],
  huang: [
    { id: 'h_bangfa', name: '棒法精熟', br: 0, row: 0, max: 3, cost: 1, eff: { lightDmg: 0.1 }, desc: '打狗棒：轻击连招伤害 +10%（每级）' },
    { id: 'h_chan', name: '缠字诀', br: 0, row: 1, max: 1, cost: 2, req: ['h_bangfa'], eff: { staffCombo: 1 }, desc: '新招式：轻击第五段接「缠字诀」棒影横扫，打倒周身敌人' },
    { id: 'h_wugou', name: '天下无狗', br: 0, row: 1, col: 1, max: 1, cost: 2, req: ['h_bangfa'], eff: { skillDmg: 0.35 }, desc: '绝招「天下无狗」伤害 +35%' },
    { id: 'h_zhuan', name: '转字诀', br: 0, row: 2, max: 1, cost: 3, req: ['h_chan'], eff: { counter: 1 }, desc: '新招式：精准闪避后立刻按 轻击/重击，棒转如轮反击，无敌' },
    { id: 'h_xiaoyao', name: '逍遥游', br: 1, row: 0, max: 2, cost: 1, eff: { dodgeInv: 0.05 }, desc: '轻功：闪避无敌时间 +0.05 秒（每级）' },
    { id: 'h_lingxi', name: '灵犀一点', br: 1, row: 1, max: 1, cost: 2, req: ['h_xiaoyao'], eff: { perfectWin: 0.07 }, desc: '精准闪避判定更宽（+0.07 秒）' },
    { id: 'h_yanzi', name: '燕子三抄水', br: 1, row: 1, col: 1, max: 1, cost: 1, req: ['h_xiaoyao'], eff: { jumps: 1 }, desc: '黄蓉可以三段跳' },
    { id: 'h_taxue', name: '踏雪无痕', br: 1, row: 2, max: 1, cost: 2, req: ['h_lingxi'], eff: { afterDodge: 0.35 }, desc: '闪避后 0.8 秒内攻击伤害 +35%' },
    { id: 'h_ruanwei', name: '软猬甲', br: 2, row: 0, max: 2, cost: 1, eff: { reflect: 5, dr: 0.04 }, desc: '被近身打中时反伤 +5，受到伤害 -4%（每级）' },
    { id: 'h_tanzhi', name: '弹指精熟', br: 2, row: 1, max: 2, cost: 1, req: ['h_ruanwei'], eff: { pelletDmg: 0.2 }, desc: '弹指神通近处伤害 +20%（每级）；飞远了同样会减弱' },
    { id: 'h_mantian', name: '满天星', br: 2, row: 2, max: 1, cost: 2, req: ['h_tanzhi'], eff: { pelletN: 1 }, desc: '重击多弹出 1 枚石子（最多 4 枚）' },
    { id: 'h_yaoli', name: '九花玉露丸', br: 2, row: 2, col: 1, max: 1, cost: 2, req: ['h_tanzhi'], eff: { gourd: 1, healPct: 0.1 }, desc: '桃花岛灵药：葫芦次数 +1，每口多回 10% 体力' }
  ]
};
SD.TALENTS = TALENTS;
SD.BRANCHES = { guo: ['降龙', '内力', '根骨'], huang: ['打狗棒', '轻功', '暗器 · 软猬甲'] };
const TALENT_BY_ID = {};
['guo', 'huang'].forEach(k => TALENTS[k].forEach(n => { n.hero = k; TALENT_BY_ID[n.id] = n; }));
SD.TALENT_BY_ID = TALENT_BY_ID;
const TEAM_KEYS = { qiMax: 1, qiStart: 1, qiGain: 1, qiRegen: 1, gourd: 1, healPct: 1 };

// 心法：击败首领 / 精英首次掉落，休息时装备（2 格，境界 10 级再开 1 格）
const MANUALS = {
  baigu: { name: '白骨爪诀', from: 'chenxuanfeng', eff: { lightDmg: 0.12 }, desc: '二人轻击伤害 +12%' },
  jiuyin_c: { name: '九阴真经·残篇', from: 'meichaofeng', eff: { qiRegen: 1.5, dr: 0.08 }, desc: '内力每秒自行回复 1.5；受到伤害 -8%' },
  guimen: { name: '鬼门龙王桨法', from: 'shatongtian', eff: { poiseDmg: 0.3 }, desc: '削减首领架势 +30%' },
  shenxian: { name: '参仙秘方', from: 'liangziweng', eff: { gourd: 1, healPct: 0.1 }, desc: '葫芦次数 +1，每口多回 10%' },
  shentuo: { name: '神驼雪山掌', from: 'oyk2', eff: { perfectHeal: 0.06 }, desc: '精准闪避时回复 6% 体力' },
  tanzhi_m: { name: '弹指神通谱', from: 'huangyaoshi', eff: { pelletDmg: 0.3, perfectWin: 0.03 }, desc: '黄蓉石子近处伤害 +30%；精准闪避判定略宽（不再额外加石子）' },
  shuishang: { name: '“水上飘”心得', from: 'qiuqianzhang', eff: { speed: 0.1, dodgeInv: 0.03 }, desc: '移动 +10%，闪避无敌 +0.03 秒（裘千丈唯一的真本事）' },
  tiezhang_m: { name: '铁掌秘要', from: 'qiuqianren', eff: { heavyDmg: 0.2, poiseDmg: 0.3 }, desc: '重击伤害 +20%，破架势 +30%' },
  dashouyin: { name: '大手印', from: 'lingzhi', eff: { skillCost: 8, qiGain: 0.15 }, desc: '绝招少耗 8 内力，打中回内力 +15%' },
  hama: { name: '蛤蟆功', from: 'ouyangfeng', eff: { rage: 1 }, desc: '体力低于三成时伤害 +35%、受伤 -15%' },
  chafa: { name: '三头蛟叉法', from: 'houtonghai', eff: { lightDmg: 0.08, poiseDmg: 0.15 }, desc: '轻击伤害 +8%，破架势 +15%' },
  dusha: { name: '毒砂掌', from: 'penglianhu', eff: { heavyDmg: 0.12, reflect: 4 }, desc: '重击伤害 +12%；被近身打中时反伤 +4' },
  hubo: { name: '左右互搏', from: 'zhoubotong', eff: { lightDmg: 0.15, qiGain: 0.1 }, desc: '一心二用：轻击伤害 +15%，打中回内力 +10%' },
  quanzhen_xf: { name: '全真心法', from: 'quanzhen', eff: { qiRegen: 1, dr: 0.05 }, desc: '玄门正宗：内力每秒回复 1，受到伤害 -5%' },
  xianglong: { name: '降龙十八掌·全本', from: 'hongqigong', eff: { skillDmg: 0.3, skillCost: 5 }, desc: '绝招伤害 +30%，少耗 5 内力' },
  jiuyin_x: { name: '九阴真经·下卷', from: 'oyf_ni', eff: { dmg: 0.1, dr: 0.1 }, desc: '全部伤害 +10%，受到伤害 -10%' },
  quanzhen_jf: { name: '全真剑法心得', from: 'wanyankang', eff: { lightDmg: 0.08, heavyDmg: 0.08 }, desc: '轻击、重击伤害各 +8%' },
  qimen: { name: '奇门五行', from: 'taohuazhen', eff: { qiRegen: 1, perfectWin: 0.02 }, desc: '内力每秒回复 1；精准闪避判定略宽' },
  niqiu: { name: '泥鳅功', from: 'yinggu', eff: { dodgeInv: 0.05, speed: 0.06 }, desc: '闪避无敌 +0.05 秒，移动 +6%' }
};
SD.MANUALS = MANUALS;
const MANUAL_OF = {}; Object.keys(MANUALS).forEach(id => { MANUAL_OF[MANUALS[id].from] = id; });
SD.MANUAL_OF = MANUAL_OF;
SD.manualSlots = function (lv) { return lv >= 10 ? 3 : 2; };
SD.isBossManual = function (id) { const m = MANUALS[id]; return !!(m && ENEMIES[m.from] && ENEMIES[m.from].boss); };

SD.spentPoints = function (talents) { let n = 0; for (const id in talents || {}) { const t = TALENT_BY_ID[id]; if (t) n += t.cost * talents[id]; } return n; };
SD.totalPoints = function (save) { return (save.lv - 1) + (save.manuals || []).filter(SD.isBossManual).length; };
SD.freePoints = function (save) { return SD.totalPoints(save) - SD.spentPoints(save.talents); };
SD.canLearn = function (save, id) {
  const t = TALENT_BY_ID[id]; if (!t) return 'none';
  const r = (save.talents && save.talents[id]) || 0;
  if (r >= t.max) return 'max';
  if ((t.req || []).some(q => !(save.talents && save.talents[q] > 0))) return 'req';
  if (SD.freePoints(save) < t.cost) return 'pts';
  return 'ok';
};
SD.learn = function (save, id) {
  if (SD.canLearn(save, id) !== 'ok') return false;
  save.talents = Object.assign({}, save.talents); save.talents[id] = (save.talents[id] || 0) + 1; return true;
};
SD.respec = function (save) { save.talents = {}; return true; };
SD.canBreak = function (save) { return save.lv < LV_MAX && save.xp >= SD.levelCost(save.lv); };
SD.breakthrough = function (save) { if (!SD.canBreak(save)) return false; save.xp -= SD.levelCost(save.lv); save.lv++; return true; };
SD.equipManual = function (save, id) {
  if ((save.manuals || []).indexOf(id) < 0) return false;
  const eq = (save.equip || []).slice(); const i = eq.indexOf(id);
  if (i >= 0) { eq.splice(i, 1); save.equip = eq; return true; }
  if (eq.length >= SD.manualSlots(save.lv)) return false;
  eq.push(id); save.equip = eq; return true;
};
SD.gainXp = function (save, amt) { save.xp = Math.min(9999999, Math.max(0, (save.xp | 0) + Math.max(0, Math.round(amt || 0)))); return save; };
// 死亡：未用修为的一半遗落在 (ch, x)，另一半留在身上；之前没捡回的遗落作废
SD.applyDeath = function (save, ch, x) {
  const lost = Math.floor((save.xp | 0) * 0.5);
  save.xp = (save.xp | 0) - lost;
  save.drop = lost > 0 ? { ch: ch, x: Math.round(x), amt: lost } : null;
  return lost;
};
SD.pickupDrop = function (save) { const d = save.drop; if (!d) return 0; save.xp += d.amt; save.drop = null; return d.amt; };
SD.progOf = function (save) { return { lv: save.lv, talents: save.talents || {}, equip: save.equip || [], manuals: save.manuals || [] }; };

// 把境界、天赋、心法折算成数值加成
SD.computeMods = function (prog) {
  prog = prog || {};
  const lv = clamp((prog.lv | 0) || 1, 1, LV_MAX);
  const mk = () => ({ dmg: 0, lightDmg: 0, heavyDmg: 0, skillDmg: 0, skillRange: 0, hp: 0, dr: 0, skillCost: 0, dodgeInv: 0, perfectWin: 0, jumps: 0, reflect: 0, pelletDmg: 0, pelletN: 0,
    counter: 0, lastStand: 0, afterDodge: 0, staffCombo: 0, chargeFast: 0, poiseDmg: 0, perfectHeal: 0, speed: 0, rage: 0 });
  const M = { guo: mk(), huang: mk(), team: { qiMax: 0, qiStart: 0, qiGain: 0, qiRegen: 0, gourd: 0, healPct: 0 } };
  const add = (who, eff, n) => { for (const k in eff) { if (TEAM_KEYS[k]) M.team[k] += eff[k] * n; else who.forEach(w => { M[w][k] = (M[w][k] || 0) + eff[k] * n; }); } };
  ['guo', 'huang'].forEach(k => { M[k].hp += (lv - 1) * SD.LV_HP[k]; M[k].dmg += (lv - 1) * SD.LV_DMG; });
  const tl = prog.talents || {};
  for (const id in tl) { const t = TALENT_BY_ID[id]; if (t && tl[id] > 0) add([t.hero], t.eff, Math.min(t.max, tl[id])); }
  (prog.equip || []).forEach(id => { const m = MANUALS[id]; if (m) add(['guo', 'huang'], m.eff, 1); });
  ['guo', 'huang'].forEach(k => { M[k].dr = Math.min(0.5, M[k].dr); });
  return M;
};

// ───────── 游戏 ─────────
function Game(opts) {
  opts = opts || {};
  this.diffKey = DIFF[opts.diff] ? opts.diff : 'easy';
  this.D = DIFF[this.diffKey];
  this.prog = opts.prog || { lv: 1, talents: {}, equip: [], manuals: [] };
  this.M = SD.computeMods(this.prog);
  this.qiMax = 100 + this.M.team.qiMax;
  this.chCleared = !!opts.cleared;           // 本章已通关：首领修为减半
  this.owned = new Set(this.prog.manuals || []); // 已有心法：不重复掉落
  this.drop = opts.drop || null;             // 本章遗落的修为 {x, amt}
  this.xpRun = 0;
  this.ng = clamp((opts.ng | 0), 0, 9);
  this.puzzle = null; this.puzzleSolved = {}; this.choices = Object.assign({}, opts.choices || {}); this.hidden = !!opts.hidden; this.choiceSeg = null;
  this.trial = opts.trial ? TRIALS.find(t => t.id === opts.trial) || null : null;
  this.skills = new Set(['kanglong'].concat(opts.skills || []));
  this.rand = mkRng(opts.seed || 12345);
  this.events = [];
  this.introSeen = {}; this.cine = null;
  this.held = {}; this.buf = {};
  this.uid = 1;
  this.arenaW = clamp(opts.arenaW || ARENA_W, 480, 900);
  this.loadChapter(opts.chapter || 1, opts.cp == null ? -1 : opts.cp, opts.intro !== false);
}
SD.Game = Game;
const G = Game.prototype;

G.has = function (k) { return this.skills.has(k); };
G.emit = function (e) { this.events.push(e); if (this.events.length > 400) this.events.splice(0, 100); };
G.drain = function () { const e = this.events; this.events = []; return e; };

G.mkHero = function (key) {
  const d = HEROES[key], M = this.M[key];
  const mx = d.hp + (this.has('jiuyin') ? 30 : 0) + Math.round(M.hp);
  return { key, def: d, M, maxJumps: d.jumps + M.jumps, x: 120, y: 0, vx: 0, vy: 0, face: 1, hp: mx, maxHp: mx, state: 'idle', t: 0, move: null, moveKey: null, hitSets: null, spawned: null,
    combo: 0, comboT: 0, invuln: 0, slowT: 0, sealed: false, jumpsLeft: d.jumps + M.jumps, charge: 0, counterT: 0, dodgeBuffT: 0, lastStand: !!M.lastStand, perfect: false, reviveT: 0, flash: 0, airUsed: false };
};

G.loadChapter = function (chNum, cpIdx, showIntro) {
  if (this.trial) {
    const T = this.trial, base = CHAPTERS[T.ch - 1];
    this.chNum = T.ch;
    this.ch = { id: T.ch, hui: '隐藏试炼', title: T.name, couplet: [T.sub, ''], theme: base.theme, unlock: null, intro: null, outro: T.outro, trial: T.id,
      segs: [{ at: 420, puzzle: T.puzzle }, { at: 420, boss: T.boss, duo: T.duo, pre: T.pre }] };
    cpIdx = -1;
  } else {
  this.chNum = clamp(chNum | 0, 1, CHAPTERS.length);
  this.ch = CHAPTERS[this.chNum - 1];
  }
  if (cpIdx >= 0 && !(this.ch.segs[cpIdx] && this.ch.segs[cpIdx].cp)) cpIdx = -1;
  this.cpIdx = cpIdx;
  this.heroes = { guo: this.mkHero('guo'), huang: this.mkHero('huang') };
  this.activeKey = 'guo';
  this.qi = 40;
  this.restart(showIntro);
};

G.restart = function (showIntro) {
  const D = this.D;
  ['guo', 'huang'].forEach(k => { const h = this.heroes[k]; h.hp = h.maxHp; h.state = 'idle'; h.t = 0; h.move = null; h.invuln = 0; h.vx = h.vy = 0; h.y = 0; h.reviveT = 0; h.counterT = 0; h.dodgeBuffT = 0; h.skillCd = 0; h.lastStand = !!h.M.lastStand; });
  this.qi = Math.min(this.qiMax, Math.max(this.qi, 40 + this.M.team.qiStart));
  this.chickens = this.gourdMax();
  this.enemies = []; this.projs = [];
  this.segIdx = this.cpIdx + 1;
  const sx = this.cpIdx >= 0 ? this.ch.segs[this.cpIdx].at : 120;
  ['guo', 'huang'].forEach(k => { this.heroes[k].x = sx; this.heroes[k].face = 1; });
  this.arena = null; this.wave = null; this.boss = null; this.bossSeg = null; this.bossDeadT = -1; this.puzzle = null;
  this.spar = false; this.maze = false; this.form = null; this.relay = null; this.wrapT = 0;
  this.escort = false; for (let i = 0; i <= this.cpIdx; i++) { const sg = this.ch.segs[i]; if (sg && sg.escort) this.escort = sg.escort === 'start'; }
  if (this.escort) this.activeKey = 'guo';
  this.cine = null;
  this.mode = 'play'; this.time = 0; this.hitstop = 0; this.slowT = 0; this.slowScale = 1; this.acc = 0;
  this.swapCd = 0; this.deathT = -1; this.dlg = null; this.held = {}; this.buf = {};
  this.stats = this.stats || { deaths: 0, perfect: 0, time: 0 };
  this.emit({ t: 'restart', cp: this.cpIdx });
  if (showIntro && this.cpIdx < 0 && this.ch.intro) this.dialog(this.ch.intro, null, 'intro');
};

G.hero = function () { return this.heroes[this.activeKey]; };
G.gourdMax = function () { return this.D.chickens + Math.round(this.M.team.gourd); };
G.skillCost = function (h) { return Math.max(15, h.def.skillCost - Math.round(h.M.skillCost)); };
// 弹指：最多 4 枚；满天花雨起手 3 枚。飞出 160 以内满伤，400 以外只剩四成。一次消耗内力（1 枚 4，3 枚及以上 8）
SD.PELLET_MAX = 4;
SD.pelletCount = function (hasMantian, pelletN) { return Math.min(SD.PELLET_MAX, (hasMantian ? 3 : 1) + Math.round(pelletN || 0)); };
SD.pelletCost = function (n) { return n <= 1 ? 4 : 8; };
SD.pelletFalloff = function (dist) { if (dist <= 160) return 1; if (dist >= 400) return 0.4; return 1 - (dist - 160) / 240 * 0.6; };
G.pelletCount = function (h) { return SD.pelletCount(this.has('mantian'), h && h.M ? h.M.pelletN : 0); };
G.pelletCost = function (h) { return SD.pelletCost(this.pelletCount(h)); };
G.tryPellet = function (h) {
  if (h.key !== 'huang') return true;
  const cost = this.pelletCost(h);
  if (this.qi < cost) { this.emit({ t: 'deny', why: 'qi' }); return false; }
  this.qi -= cost; return true;
};
G.addQi = function (v) { this.qi = Math.min(this.qiMax, this.qi + v); };
// 休息点：章首营地（-1）与已点亮的土地庙；附近无敌人、未锁擂台时可打坐
G.restPoints = function () { const r = [{ cp: -1, x: 120 }]; this.ch.segs.forEach((sg, i) => { if (sg.cp && i < this.segIdx) r.push({ cp: i, x: sg.at }); }); return r; };
G.nearRest = function () {
  if (this.arena || this.wave || this.boss || this.aliveEnemies().length) return null;
  const h = this.hero(); if (h.state === 'dead') return null;
  for (const r of this.restPoints()) if (Math.abs(h.x - r.x) < 70) return r.cp;
  return null;
};
G.rest = function (cp) {
  if (cp == null) cp = this.nearRest(); if (cp == null) return false;
  this.cpIdx = cp; this.mode = 'rest';
  ['guo', 'huang'].forEach(k => { const o = this.heroes[k]; if (o.state === 'dead') { o.state = 'idle'; o.t = 0; } o.hp = o.maxHp; o.lastStand = !!o.M.lastStand; });
  this.chickens = this.gourdMax(); this.held = {}; this.buf = {};
  this.emit({ t: 'rest', ch: this.chNum, cp }); this.emit({ t: 'sfx', s: 'shrine' });
  return true;
};
G.endRest = function () { if (this.mode === 'rest') { this.mode = 'play'; this.held = {}; this.buf = {}; } };
G.other = function () { return this.heroes[this.activeKey === 'guo' ? 'huang' : 'guo']; };

// 输入：action ∈ left right up down jump light heavy dodge skill swap item
// 绝招按键预输入更长（0.6 秒）：在轻重击收招、蓄力、顿帧里按下也不会丢；正在放绝招时按则维持 0.2 秒，不会连放两次
const BUF_DEF = 0.2, BUF_SKILL = 0.6;
const ATK_KEYS = { light: 1, heavy: 1, skill: 1 };
const DIR_MEM = 0.15; // 快速点一下方向键（手机摇杆轻拨）后松开，这段时间内仍算按住那个方向
G.key = function (action, down) {
  if (down && !this.held[action]) {
    let t = BUF_DEF;
    if (action === 'skill') { const h = this.hero(); if (!(h && h.state === 'attack' && h.move && h.move.cat === 'skill')) t = BUF_SKILL; }
    this.buf[action] = t;
    if (ATK_KEYS[action]) this.atkPressDir = this.turnDir(); // 按下攻击那一刻按住的方向
  }
  this.held[action] = !!down;
  if (down && (action === 'left' || action === 'right')) { this.lastDir = action === 'right' ? 1 : -1; this.lastDirT = DIR_MEM; }
};

G.dialog = function (lines, then, tag, choice) { this.mode = 'dialog'; this.dlg = { lines, then, tag, choice: choice || null }; this.emit({ t: 'dialog', lines, tag: tag || '', choice: choice || null }); };
G.resume = function () {
  if (this.mode !== 'dialog') return;
  if (this.dlg && this.dlg.choice) { if (SD.autoChoice) this.choose(SD.autoChoice); return; } // 选择没做完不能关对话（否则场地锁着没有首领 → 卡死）；SD.autoChoice 只给测试/自动玩家用
  const d = this.dlg; this.dlg = null; this.mode = 'play'; this.held = {}; this.buf = {};
  if (d && d.then) d.then.call(this);
};

G.update = function (dt) {
  if (this.cine) { if (this.mode !== 'play') return 0; this.cine.t += Math.min(dt, 0.1); if (this.cine.t >= this.cine.dur) this.endCine(); return 0; }
  if (this.mode !== 'play') return 0;
  dt = Math.min(dt, 0.1);
  let scale = 1;
  if (this.slowT > 0) { this.slowT -= dt; scale = this.slowScale; }
  this.acc += dt * scale;
  let n = 0;
  while (this.acc >= DT && n < 8) { this.step(); this.acc -= DT; n++; if (this.mode !== 'play') { this.acc = 0; break; } }
  return n;
};

G.step = function () {
  this.time += DT; this.stats.time += DT;
  for (const k in this.buf) {
    if (k === 'skill' && this.hitstop > 0) continue; // 顿帧里不消耗绝招预输入
    this.buf[k] -= DT;
    if (this.buf[k] <= 0) { delete this.buf[k]; if (ATK_KEYS[k] && !(this.buf.light > 0 || this.buf.heavy > 0 || this.buf.skill > 0)) this.atkPressDir = 0; if (k === 'skill' && this.mode === 'play') { const hh = this.hero(); if (hh.state !== 'dead' && !(hh.state === 'attack' && hh.move && hh.move.cat === 'skill') && this.has(hh.def.skillReq) && this.qi >= this.skillCost(hh)) this.emit({ t: 'deny', why: 'busy' }); } }
  }
  if (this.lastDirT > 0) { this.lastDirT -= DT; if (this.lastDirT <= 0) this.lastDir = 0; }
  if (this.hitstop > 0) { this.hitstop--; return; }
  this.stepHero();
  this.stepPuzzle();
  this.stepInactive();
  for (let i = 0; i < this.enemies.length; i++) this.stepEnemy(this.enemies[i]);
  this.separate();
  this.stepProjs();
  this.enemies = this.enemies.filter(e => !(e.dead && e.t > 1.4));
  this.stepLevel();
  const regen = (this.has('jiuyin') ? 2 : 0) + this.M.team.qiRegen;
  if (regen > 0) this.addQi(regen * DT);
  // 拾回遗落的修为
  if (this.drop) { const h = this.hero(); if (h.state !== 'dead' && Math.abs(h.x - this.drop.x) < 40 && h.y < 80) { const amt = this.drop.amt; this.drop = null; this.emit({ t: 'pickup', amt, x: h.x, y: h.y }); this.emit({ t: 'sfx', s: 'perfect' }); } }
  if (this.consume('rest')) { const cv = this.nearCave(); if (cv) this.triggerSeg(cv); else if (this.nearRest() != null) this.rest(); }
};

G.bounds = function () {
  if (this.arena) return [this.arena.l + 18, this.arena.r - 18];
  return [30, 99999];
};

G.consume = function (a) { if (this.buf[a] > 0) { delete this.buf[a]; return true; } return false; };

G.startMove = function (h, key) {
  const m = MOVES[key];
  h.faceTurned = false;   // 每招最多在前摇里转一次身（防止两边来回抖）
  if (key !== 'item' && this.turnToAttack(h, true)) h.faceTurned = true; // 出招：按住的方向（或按下攻击时记下的方向）先转身；转了就算本招那一次
  h.state = 'attack'; h.move = m; h.moveKey = key; h.t = 0; h.spawn2 = false; h.hitSets = m.hits.map(() => new Set()); h.spawned = (m.spawn || []).map(() => false);
  if (m.lunge) h.vx = h.face * m.lunge;
  else if (!m.air) h.vx = 0;
  if (m.inv) h.invuln = Math.max(h.invuln, m.inv[1] - m.inv[0]);
  this.emit({ t: 'sfx', s: m.fx === 'dragon' ? 'dragon' : m.fx === 'staff' ? 'staff' : (m.hits.length && m.hits[0].heavy) ? 'whooshBig' : 'whoosh' });
};

G.nextOf = function (h) { const m = h.move; if (!m) return null; if (h.moveKey === 'h_l4' && h.M.staffCombo) return 'h_l5'; return m.next || null; };
G.inputDir = function () { return (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0); };
// 当前想面朝的方向：按住的方向优先；松开不久（DIR_MEM 内）沿用最后按的方向
G.turnDir = function () {
  const d = this.inputDir();
  if (d !== 0) return d;
  if (this.lastDirT > 0 && this.lastDir) return this.lastDir;
  return 0;
};
// 转身：前冲速度跟着翻转，免得人转过去了还往反方向冲
G.turnHero = function (h, dir) {
  if (!dir || dir === h.face) return false;
  if (h.state === 'attack' && h.faceTurned) return false; // 本招前摇里已经转过一次
  if (h.state === 'attack') h.faceTurned = true;
  h.face = dir;
  if (h.vx && Math.sign(h.vx) !== dir && (h.state === 'attack' || h.state === 'dive')) h.vx = -h.vx;
  return true;
};
// fromStart=true：出招瞬间，用按下攻击时记下的方向补上「点一下方向就松手」
G.turnToAttack = function (h, fromStart) {
  let dir = this.turnDir();
  if (!dir && fromStart && this.atkPressDir) dir = this.atkPressDir;
  if (fromStart) this.atkPressDir = 0;
  return this.turnHero(h, dir);
};
// 出招前摇：第一下判定/弹道出现之前都能转身
G.moveStartupEnd = function (m) {
  let t = Infinity;
  for (const hit of m.hits || []) t = Math.min(t, hit.t);
  for (const sp of m.spawn || []) t = Math.min(t, sp.t);
  return t;
};
G.tryActions = function (h, grounded, inAttack) {
  const d = h.def;
  if (h.counterT > 0 && h.M.counter && grounded && (this.buf.light || this.buf.heavy)) { this.consume('light'); this.consume('heavy'); h.counterT = 0; this.startMove(h, h.key === 'guo' ? 'g_ctr' : 'h_ctr'); this.emit({ t: 'counter', hero: h.key, x: h.x, y: h.y }); return true; }
  if (this.consume('swap') && this.doSwap()) return true;
  if (this.buf.dodge) { this.consume('dodge'); this.startDodge(h); return true; }
  if (this.buf.skill && this.castSkill(h, grounded)) return true;
  if (inAttack) return false; // 连招期间的轻重击由 attack 状态处理
  if (this.buf.item && grounded) {
    this.consume('item');
    if (this.chickens > 0 && h.hp < h.maxHp) { this.chickens--; this.startMove(h, 'item'); h.healed = false; return true; }
    this.emit({ t: 'deny', why: this.chickens > 0 ? 'full' : 'nochick' });
  }
  if (this.buf.heavy) {
    this.consume('heavy');
    if (!grounded) {
      if (h.key === 'guo' && this.has('feilong')) { this.turnToAttack(h, true); h.state = 'dive'; h.t = 0; h.vy = -1500; h.vx = h.face * 260; this.emit({ t: 'sfx', s: 'whooshBig' }); return true; }
      if (h.key === 'huang') { if (!this.tryPellet(h)) return true; this.startMove(h, 'h_airhv'); return true; }
      this.startMove(h, d.air); return true;
    }
    if (h.key === 'guo') { h.state = 'charge'; h.t = 0; h.charge = 0; h.vx = 0; return true; }
    if (!this.tryPellet(h)) return true;
    this.startMove(h, d.heavy); return true;
  }
  if (this.buf.light) {
    this.consume('light');
    if (!grounded) { if (!h.airUsed) { h.airUsed = true; this.startMove(h, d.air); return true; } return false; }
    this.startMove(h, h.comboT > 0 && h.nextCombo ? h.nextCombo : d.light); return true;
  }
  if (this.buf.jump && h.jumpsLeft > 0) {
    this.consume('jump'); h.vy = d.jump * (h.jumpsLeft < h.maxJumps ? 0.85 : 1); h.jumpsLeft--; h.airUsed = false; h.state = 'jump'; h.t = 0;
    this.emit({ t: 'sfx', s: 'jump' }); if (grounded) this.emit({ t: 'dust', x: h.x, y: 0 });
    return true;
  }
  return false;
};

const SKILL_CD = 8; // 绝招冷却（秒，从放出算起），两个角色各自计时：大招不能连放
// 放绝招：成功返回 true；内力不够/未习得则吃掉这次按键并提示，返回 false
G.castSkill = function (h, grounded) {
  const d = h.def, cost = this.skillCost(h);
  if (h.skillCd > 0 && this.has(d.skillReq)) { this.consume('skill'); this.emit({ t: 'deny', why: 'cd' }); return false; } // 绝招冷却中
  const ok = this.has(d.skillReq) && this.qi >= cost;
  this.consume('skill');
  if (ok) { h.skillCd = SKILL_CD; this.qi -= cost; h.vy = grounded ? 0 : Math.max(h.vy, 0); this.startMove(h, d.skill); this.emit({ t: 'skill', hero: h.key, name: SKILLS[d.skillReq].name }); return true; }
  this.emit({ t: 'deny', why: this.has(d.skillReq) ? 'qi' : 'lock' });
  return false;
};

G.startDodge = function (h) {
  const dir = this.inputDir();
  h.state = 'dodge'; h.t = 0; h.perfect = false;
  h.dodgeDir = dir !== 0 ? dir : -h.face;
  if (dir !== 0) h.face = dir;
  h.vx = h.dodgeDir * h.def.dodge.speed * (1 + h.M.speed * 0.5);
  h.invuln = Math.max(h.invuln, h.def.dodge.inv1 + h.M.dodgeInv);
  if (h.M.afterDodge) h.dodgeBuffT = h.def.dodge.dur + 0.8;
  if (h.y > 0) h.vy = Math.max(h.vy, 120);
  this.emit({ t: 'sfx', s: 'dodge' }); this.emit({ t: 'dust', x: h.x, y: h.y });
};

G.noSwap = function () { return this.escort || this.spar; };
G.doSwap = function () {
  if (this.noSwap()) { this.emit({ t: 'noswap', why: this.escort ? 'escort' : 'spar' }); return false; }
  const h = this.hero(), o = this.other();
  if (this.swapCd > 0 || o.state === 'dead' || h.state === 'dead' || (h.state === 'attack' && h.move && h.move.inv)) return false;
  o.x = h.x; o.y = h.y; o.vy = Math.min(h.vy, 0); o.face = h.face; o.vx = 0; o.combo = 0; o.comboT = 0; o.jumpsLeft = o.y > 0 ? 0 : o.maxJumps;
  if (h.state !== 'dead') { h.state = 'idle'; h.move = null; h.vx = 0; h.y = 0; }
  this.activeKey = o.key;
  this.swapCd = 1.6;
  if (o.y <= 0) this.startMove(o, o.def.enter); else { o.state = 'jump'; o.t = 0; }
  o.invuln = Math.max(o.invuln, 0.4);
  this.emit({ t: 'swap', to: o.key, x: o.x, y: o.y });
  return true;
};

G.stepHero = function () {
  const h = this.hero(), d = h.def, D = this.D;
  h.t += DT; if (h.invuln > 0) h.invuln -= DT; if (h.flash > 0) h.flash -= DT; if (h.counterT > 0) h.counterT -= DT; if (h.dodgeBuffT > 0) h.dodgeBuffT -= DT;
  if (h.slowT > 0) h.slowT -= DT; if (h.sealed && h.state !== 'hurt') h.sealed = false;
  if (this.swapCd > 0) this.swapCd -= DT;
  for (const k in this.heroes) if (this.heroes[k].skillCd > 0) this.heroes[k].skillCd -= DT;
  if (h.comboT > 0) h.comboT -= DT;
  let grounded = h.y <= 0 && h.vy <= 0;
  const dir = this.inputDir();
  switch (h.state) {
    case 'dead':
      h.vx *= 0.9;
      if (this.deathT >= 0) { this.deathT -= DT; if (this.deathT < 0) { this.mode = 'dead'; this.stats.deaths++; this.emit({ t: 'death', x: this.deathX == null ? h.x : this.deathX, ch: this.chNum }); } }
      break;
    case 'hurt':
      h.vx *= 0.88;
      if (h.sealed) h.vx = 0;
      if (h.t >= h.stunT) { h.state = grounded ? 'idle' : 'jump'; h.t = 0; h.sealed = false; }
      else if (!h.sealed && h.t > h.stunT * 0.5 && this.buf.dodge) { this.consume('dodge'); this.startDodge(h); }
      break;
    case 'down':
      h.vx *= 0.9;
      if (h.t >= 0.75) { h.state = 'idle'; h.t = 0; h.invuln = Math.max(h.invuln, 0.5); }
      else if (h.t > 0.35 && this.buf.dodge) { this.consume('dodge'); h.invuln = Math.max(h.invuln, 0.3); this.startDodge(h); }
      break;
    case 'dodge': {
      const dd = d.dodge;
      const k = 1 - h.t / dd.dur;
      h.vx = h.dodgeDir * dd.speed * (0.35 + 0.65 * k) * (h.slowT > 0 ? 0.7 : 1);
      if (h.counterT > 0 && h.M.counter && grounded && (this.buf.light || this.buf.heavy)) { h.state = 'idle'; h.t = 0; this.tryActions(h, grounded, false); break; }
      if (h.t >= dd.dur) { h.state = grounded ? 'idle' : 'jump'; h.t = 0; h.vx = 0; }
      else if (h.t > dd.dur * 0.6) { if (this.buf.light || this.buf.heavy || this.buf.skill || this.buf.swap) { h.state = 'idle'; h.t = 0; this.tryActions(h, grounded, false); } }
      break;
    }
    case 'charge': {
      h.charge = h.t;
      h.vx = 0;
      this.turnToAttack(h, false);
      if (this.buf.dodge) { this.consume('dodge'); this.startDodge(h); break; }
      if (this.buf.skill && this.castSkill(h, grounded)) { h.charge = 0; break; }
      if (!this.held.heavy || h.t >= 1.4) {
        if (h.charge >= 0.6 - h.M.chargeFast) { this.startMove(h, 'g_hv2'); this.emit({ t: 'sfx', s: 'boom' }); }
        else this.startMove(h, 'g_hv');
      }
      break;
    }
    case 'dive':
      this.turnToAttack(h, false);
      h.vy = -1500;
      if (h.y <= 0) { h.y = 0; h.vy = 0; h.vx = 0; this.startMove(h, 'g_land'); this.emit({ t: 'shake', a: 10 }); this.emit({ t: 'dust', x: h.x, y: 0, big: true }); }
      break;
    case 'attack': {
      const m = h.move;
      if (h.moveKey !== 'item' && h.t < this.moveStartupEnd(m)) this.turnToAttack(h, false); // 前摇内可转身；连招下一段的转身在出招瞬间（startMove）处理
      // 打击判定
      for (let i = 0; i < m.hits.length; i++) {
        const hit = m.hits[i];
        if (h.t >= hit.t && h.t < hit.t + (hit.len || 0.07)) {
          const box = this.heroBox(h, hit);
          for (const e of this.enemies) {
            if (e.dead || h.hitSets[i].has(e.id)) continue;
            if (overlap(box, this.eBox(e))) { h.hitSets[i].add(e.id); this.damageEnemy(e, hit, h.x, h, m.cat); }
          }
          if (this.puzzle) this.puzzleStrike(box);
        }
      }
      if (m.spawn) m.spawn.forEach((s, i) => { if (!h.spawned[i] && h.t >= s.t) { h.spawned[i] = true; this.spawnHeroProj(h, s.proj); } });
      if (h.moveKey === 'g_sk' && this.has('shuanglong') && !h.spawn2 && h.t >= 0.5) { h.spawn2 = true; this.spawnHeroProj(h, 'dragon'); }
      if (h.moveKey === 'item' && !h.healed && h.t >= 0.45) { h.healed = true; const amt = Math.round(h.maxHp * (0.45 + this.M.team.healPct)); h.hp = Math.min(h.maxHp, h.hp + amt); this.emit({ t: 'heal', x: h.x, y: h.y + 90, amt }); }
      h.vx *= m.air ? 0.98 : 0.86;
      if (m.inv && h.t < m.inv[1]) h.invuln = Math.max(h.invuln, DT * 2);
      if (h.t >= (m.cancel || m.dur)) {
        // 连招 / 取消
        const nx = this.nextOf(h);
        if (this.buf.light && nx && grounded) { this.consume('light'); this.startMove(h, nx); break; }
        if (this.tryActions(h, grounded, true)) break;
        if (this.buf.heavy || this.buf.jump || (this.buf.light && !m.air) || this.buf.item) {
          h.state = grounded ? 'idle' : 'jump'; h.move = null; h.nextCombo = null; h.t = 0;
          if (this.tryActions(h, grounded, false)) break;
        }
      } else if (this.buf.dodge && !m.inv && h.moveKey !== 'item' && h.t > 0.05) {
        this.consume('dodge'); this.startDodge(h); break;
      } else if (this.buf.swap && !m.inv && h.moveKey !== 'item') { if (this.consume('swap') && this.doSwap()) break; }
      if (h.state === 'attack' && h.t >= m.dur) {
        const nx2 = this.nextOf(h);
        if (nx2) { h.nextCombo = nx2; h.comboT = 0.35; } else { h.nextCombo = null; h.comboT = 0; }
        h.state = grounded ? 'idle' : 'jump'; h.move = null; h.t = 0;
      }
      break;
    }
    default: { // idle / run / jump
      if (this.tryActions(h, grounded, false)) break;
      const sp = d.speed * (1 + h.M.speed) * (h.slowT > 0 ? 0.55 : 1) * (this.escort ? 0.85 : 1);
      if (dir !== 0) { h.face = dir; }
      const target = dir * sp;
      h.vx += (target - h.vx) * (grounded ? 0.35 : 0.12);
      if (grounded) h.state = Math.abs(h.vx) > 30 ? 'run' : 'idle';
      else h.state = 'jump';
    }
  }
  // 物理
  if (h.state !== 'dive' && (h.y > 0 || h.vy > 0)) h.vy -= GRAV * DT * ((h.state === 'attack' && h.move && h.move.air) ? 0.55 : 1);
  if (h.state === 'attack' && h.moveKey === 'g_sk' && h.y > 0) h.vy = Math.max(h.vy, -60);
  h.y += h.vy * DT; h.x += h.vx * DT;
  if (h.y <= 0) {
    if (h.vy < -200 && h.state !== 'dive') this.emit({ t: 'dust', x: h.x, y: 0 });
    h.y = 0; if (h.vy < 0) h.vy = 0; h.jumpsLeft = h.maxJumps; h.airUsed = false;
    if (h.state === 'jump') { h.state = 'idle'; h.t = 0; }
    if (h.state === 'attack' && h.move && h.move.air) { h.state = 'idle'; h.move = null; h.t = 0; }
  }
  const b = this.bounds(); h.x = clamp(h.x, b[0], b[1]);
};

G.stepInactive = function () {
  const o = this.other(), D = this.D;
  if (o.state === 'dead') {
    if (D.revive > 0) { o.reviveT += DT; if (o.reviveT >= D.revive) { o.state = 'idle'; o.hp = Math.round(o.maxHp * 0.3); o.reviveT = 0; this.emit({ t: 'revive', hero: o.key }); } }
  } else if (o.hp < o.maxHp) o.hp = Math.min(o.maxHp, o.hp + D.regen * DT);
};

G.heroBox = function (h, hit) {
  let x1, x2;
  if (hit.c) { const cx = h.x + h.face * hit.x; x1 = cx - hit.w / 2; x2 = cx + hit.w / 2; }
  else if (h.face > 0) { x1 = h.x + hit.x; x2 = x1 + hit.w; } else { x2 = h.x - hit.x; x1 = x2 - hit.w; }
  return { x1, x2, y1: h.y + hit.y, y2: h.y + hit.y + hit.h };
};
G.hBox = function (h) { return { x1: h.x - h.def.w / 2, x2: h.x + h.def.w / 2, y1: h.y, y2: h.y + h.def.h }; };
G.eBox = function (e) { const s = e.scale; return { x1: e.x - e.w * s / 2, x2: e.x + e.w * s / 2, y1: e.y, y2: e.y + e.h * s }; };
function overlap(a, b) { return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1; }
SD.overlap = overlap;

G.spawnHeroProj = function (h, key) {
  const M = h.M;
  if (key === 'pellet' && h.key === 'huang') {
    const n = this.pelletCount(h);
    for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.12; this.addProj(PROJ.pellet, h.x + h.face * 20, h.y + PROJ.pellet.y, h.face, a, { dmg: this.has('mantian') ? 14 : 12, owner: h.key, originX: h.x }); }
  } else {
    const p = PROJ[key]; const over = { owner: h.key, originX: h.x };
    if (key === 'pelletDown' && this.has('mantian')) over.dmg = 14;
    if (key === 'dragon' && M.skillRange) { over.w = p.w * (1 + M.skillRange); over.h = p.h * (1 + M.skillRange); over.big = 1 + M.skillRange; }
    this.addProj(p, h.x + h.face * (key === 'dragon' ? 40 : 20), h.y + p.y, h.face, 0, over); // 龙战于野：金龙向上长大、底边不变（原来把底边压到地下 < -10，金龙一出生就被当成落地弹道删掉）
  }
  this.emit({ t: 'sfx', s: key === 'dragon' ? 'roar' : key === 'shock' ? 'boom' : 'flick' });
};

G.addProj = function (tpl, x, y, face, ang, over) {
  const sp = tpl.speed;
  const p = Object.assign({}, tpl, over || {});
  p.id = this.uid++; p.x = x; p.y = y; p.face = face;
  p.vx = Math.cos(ang) * sp * face; p.vy = (tpl.vy || 0) + Math.sin(ang) * sp; p.t = 0; p.hitSet = new Set();
  if (p.team === 'e' && this.curE && (this.curE.boss || this.curE.elite)) p.bigSrc = true;
  this.projs.push(p);
  return p;
};

G.pBox = function (p) { return { x1: p.x - p.w / 2, x2: p.x + p.w / 2, y1: p.y, y2: p.y + p.h }; };

G.stepProjs = function () {
  const h = this.hero();
  const out = [];
  for (const p of this.projs) {
    p.t += DT;
    p.x += p.vx * DT; p.y += p.vy * DT;
    if (p.kind === 'snakep' || p.kind === 'wave' || p.kind === 'ring' || p.kind === 'shock') p.y = 0;
    let alive = p.t < p.life;
    if (p.y < -10 && p.kind !== 'fall') alive = false;
    if (p.kind === 'fall' && p.y <= 0) { p.y = 0; if (!p.landed) { p.landed = true; p.t = p.life - 0.25; this.emit({ t: 'dust', x: p.x, y: 0 }); } }
    if (this.arena && (p.x < this.arena.l - 120 || p.x > this.arena.r + 120)) alive = false;
    if (alive && p.team === 'p') {
      const box = this.pBox(p);
      for (const e of this.enemies) {
        if (e.dead || p.hitSet.has(e.id)) continue;
        if (overlap(box, this.eBox(e))) {
          p.hitSet.add(e.id);
          const dist = p.originX != null ? Math.abs(p.x - p.originX) : 0;
          if (p.pelletP) p.fall = SD.pelletFalloff(dist);
          // 首领/精英对飞远的石子可拨开（越远越稳），近处弹指仍稳定打中
          if (p.pelletP && (e.boss || e.elite) && dist > 200 && e.state !== 'stagger' && e.state !== 'hurt' && e.state !== 'down') {
            const chance = Math.min(0.62, 0.28 + (dist - 200) / 320);
            if (this.rand() < chance) {
              e.vx += (e.x >= p.x ? 1 : -1) * 40;
              this.emit({ t: 'block', x: e.x - e.face * 16, y: e.y + 50 }); this.emit({ t: 'text', x: e.x, y: e.y + e.h * e.scale + 22, s: '拨开', c: '#e0d0b0' }); this.emit({ t: 'sfx', s: 'block' });
              if (!p.pierce) { alive = false; break; }
              continue;
            }
          }
          this.damageEnemy(e, p, p.x - p.face * 30, p.owner ? this.heroes[p.owner] : null, p.cat);
          if (!p.pierce) { alive = false; break; }
        }
      }
    } else if (alive && p.team === 'e' && !p.hitSet.has('hero') && !(p.kind === 'fall' && p.landed)) {
      if (overlap(this.pBox(p), this.hBox(h))) {
        p.hitSet.add('hero');
        const r = this.hitHero(p.dmg, p.x - sgn(p.vx || 1) * 40, { kb: p.kb, kd: p.kd, stun: 0.4, big: p.bigSrc, seal: p.seal, slow: p.slow }, null);
        if (r === 'hit' && p.kind !== 'ring' && p.kind !== 'wave' && p.kind !== 'toad') alive = false;
      }
    }
    if (alive) out.push(p);
  }
  this.projs = out;
};

// 主角伤害倍率：境界 + 天赋 + 心法 + 闪避后 + 蛤蟆功
G.heroDmgMul = function (h, cat, hit) {
  if (!h) return 1; const M = h.M;
  let k = 1 + M.dmg + (cat ? (M[cat + 'Dmg'] || 0) : 0);
  if (hit && hit.pelletP) k += M.pelletDmg;
  if (M.afterDodge && h.dodgeBuffT > 0) k += M.afterDodge;
  if (M.rage && h.hp < h.maxHp * 0.3) k += 0.35;
  return k;
};
G.damageEnemy = function (e, hit, srcX, h, cat) {
  if (e.dead || e.invuln > 0) return false;
  const D = this.D;
  const dir = e.x >= srcX ? 1 : -1;
  // 盾兵：正面格挡轻招
  if (e.def.shield && !hit.heavy && e.state !== 'hurt' && e.state !== 'down' && e.face === -dir && e.state !== 'active') {
    e.vx = dir * 120; e.guard = 0.25;
    this.emit({ t: 'block', x: e.x - dir * 16, y: e.y + 45 }); this.emit({ t: 'sfx', s: 'block' });
    this.hitstop = Math.max(this.hitstop, 2);
    return false;
  }
  const ct = cat || hit.cat;
  if (e.def.slippery && ct !== 'skill' && !hit.heavy && e.state !== 'stagger' && e.state !== 'recover' && this.rand() < e.def.slippery) {
    e.vx = dir * 280; this.emit({ t: 'text', x: e.x, y: e.y + e.h * e.scale + 20, s: '泥鳅功·滑开', c: '#9fe0c0' }); this.emit({ t: 'sfx', s: 'whoosh' });
    this.hitstop = Math.max(this.hitstop, 2); return false;
  }
  const hm = this.heroDmgMul(h, ct, hit);
  let dmg = hit.dmg * D.playerDmg * hm * (e.stagger > 0 ? 1.35 : 1) * (hit.fall != null ? hit.fall : 1);
  if (e === this.boss && this.maze && this.enemies.some(o => o.kind === 'zhenyan' && !o.dead)) { dmg *= 0.05; if (this.rand() < 0.35) this.emit({ t: 'text', x: e.x, y: e.y + e.h * e.scale + 24, s: '阵势未破 · 先打碎阵眼石', c: '#ffd0e0' }); }
  if (e === this.boss && this.formEye()) { dmg *= 0.2; if (this.rand() < 0.3) this.emit({ t: 'text', x: e.x, y: e.y + e.h * e.scale + 24, s: '阵势护体 · 先破阵眼', c: '#bfe6ff' }); }
  dmg = Math.max(1, Math.round(dmg));
  e.hp -= dmg; e.flash = 0.12; e.lastHitT = this.time;
  const big = e.boss || e.elite;
  if (big && (e.state === 'idle' || e.state === 'recover')) { e.pressure += 1; if (e.pressure >= 5) { e.pressure = 0; e.cd = 0; e.counter = true; if (e.state === 'recover') { e.state = 'idle'; e.t = 0; this.releaseToken(e); e.atk = null; } } }
  // 架势（韧性）
  const superArmor = (big && e.atk && e.atk.super && (e.state === 'windup' || e.state === 'active')) || !!e.def.unflinch || !!e.def.static || e.fleeing;
  if ((big || e.def.poise) && !superArmor) {
    e.poise -= (hit.poise ? hit.poise * hm : dmg) * (hit.heavy ? 1.4 : 1) * (1 + (h ? h.M.poiseDmg : 0));
    if (e.poise <= 0 && e.hp > 0) {
      e.poise = e.maxPoise;
      if (big) { e.state = 'stagger'; e.t = 0; e.stagger = 2.4; e.atk = null; this.emit({ t: 'stagger', x: e.x, y: e.y + 80 }); this.emit({ t: 'sfx', s: 'stagger' }); }
      else { e.armorBroken = 1.5; }
    }
  }
  const armored = (e.def.armor && (e.state === 'windup' || e.state === 'active') && !(e.armorBroken > 0));
  if (!big && !armored) {
    if (e.state === 'windup' || e.state === 'active') this.releaseToken(e);
    e.state = hit.kd ? 'down' : 'hurt'; e.t = 0; e.stun = hit.kd ? 0.9 : (hit.stun || 0.35); e.atk = null;
    e.vx = dir * (hit.kb || 100) * (e.def.armor ? 0.5 : 1);
    if (hit.kbY) e.vy = hit.kbY;
  } else {
    e.vx = dir * (hit.kb || 100) * 0.12;
  }
  if (superArmor && !e.def.static && !e.fleeing && this.rand() < 0.25) this.emit({ t: 'text', x: e.x, y: e.y + e.h * e.scale + 20, s: e.def.unflinch ? '铜尸 · 打不断' : '霸体', c: '#ff8a5a' });
  if (e.def.static) e.vx = 0;
  this.addQi((hit.qi != null ? hit.qi : (hit.heavy ? 6 : 3)) * (1 + this.M.team.qiGain));
  this.hitstop = Math.max(this.hitstop, hit.hs || 3);
  if (hit.shake) this.emit({ t: 'shake', a: hit.shake });
  this.emit({ t: 'hit', x: e.x - dir * 6, y: e.y + e.h * e.scale * 0.6, dmg, heavy: !!hit.heavy, kind: hit.kind || '', dir });
  this.emit({ t: 'sfx', s: hit.heavy ? 'hitHeavy' : 'hit' });
  if (e.hp <= 0) this.killEnemy(e, dir);
  else {
    if (e.def.flee && !e.fleeing && e.hp / e.maxHp <= e.def.flee.at) this.startFlee(e);
    else if (e.boss) this.checkPhase(e);
  }
  return true;
};

G.checkPhase = function (e) {
  const ph = e.def.phases; const nx = ph[e.phase + 1];
  if (nx && e.hp / e.maxHp <= nx.at) {
    e.phase++; e.state = 'phase'; e.t = 0; e.invuln = 1.7; e.atk = null; e.stagger = 0; e.marks = null; e.under = false;
    if (nx.weapon) e.wpn = nx.weapon;
    if (nx.dismount && e.mounted) { e.mounted = false; this.emit({ t: 'dismount', x: e.x, y: e.y }); }
    const h = this.hero(); h.vx = sgn(h.x - e.x) * 520; if (h.state !== 'dead' && h.state !== 'dodge') { h.state = 'hurt'; h.t = 0; h.stunT = 0.35; }
    this.emit({ t: 'phase', name: e.def.name, line: nx.line || '', phase: e.phase, x: e.x, y: e.y });
    this.emit({ t: 'shake', a: 12 }); this.emit({ t: 'sfx', s: 'roarBoss' });
  }
};

G.killEnemy = function (e, dir) {
  e.dead = true; e.hp = 0; e.state = 'dead'; e.t = 0; e.vx = dir * 260; e.vy = 240; this.releaseToken(e);
  this.emit({ t: 'kill', x: e.x, y: e.y + 40, boss: !!(e.boss || e.elite) });
  const xp = SD.xpReward(e.def, this.chNum, this.diffKey, { summoned: e.summoned, cleared: this.chCleared, ng: this.ng });
  this.xpRun += xp; this.emit({ t: 'xp', amt: xp, x: e.x, y: e.y + e.h * e.scale + 10, big: !!(e.boss || e.elite) });
  if (e.fleeing) { const bonus = Math.round(xp * 0.5); this.xpRun += bonus; this.chickens = Math.min(this.gourdMax(), this.chickens + 1); this.emit({ t: 'caught', name: e.def.name, x: e.x, y: e.y + 80, amt: bonus }); this.emit({ t: 'xp', amt: bonus, x: e.x, y: e.y + 140, big: true }); }
  const mid = MANUAL_OF[e.kind];
  if (mid && !this.owned.has(mid)) { this.owned.add(mid); this.emit({ t: 'manual', id: mid, x: e.x, y: e.y }); }
  if (e.eye && this.form) this.formEyeBroken(e);
  if (e.kind === 'zhenyan' && this.maze && !this.enemies.some(o => o.kind === 'zhenyan' && !o.dead)) { this.maze = false; const b = this.boss; this.emit({ t: 'eyebreak', x: b ? b.x : e.x, y: 60, all: true, maze: true }); if (b && !b.dead) { b.flash = 0.3; } }
  this.afterFoeGone(e);
};
// 敌人逃走：只给一半修为、不掉心法；追上打倒（可追型）另有奖励
G.startFlee = function (e) {
  const f = e.def.flee, h = this.hero();
  e.fleeing = true; e.state = 'flee'; e.t = 0; e.atk = null; e.under = false; this.releaseToken(e);
  e.fleeDir = sgn(e.x - h.x); e.invuln = f.catchable ? 0 : 99;
  this.emit({ t: 'flee', name: e.def.name, line: f.line || '', x: e.x, y: e.y + e.h * e.scale + 30, catchable: !!f.catchable });
};
G.removeFled = function (e) {
  e.dead = true; e.fled = true; e.state = 'dead'; e.t = 1.0; e.vx = 0; this.releaseToken(e);
  const xp = Math.round(SD.xpReward(e.def, this.chNum, this.diffKey, { cleared: this.chCleared, ng: this.ng }) * 0.5);
  this.xpRun += xp; this.emit({ t: 'xp', amt: xp, x: e.x, y: e.y + 100, big: true });
  this.emit({ t: 'fled', name: e.def.name, x: e.x });
  this.afterFoeGone(e);
};
G.afterFoeGone = function (e) {
  const mate = e === this.boss ? this.enemies.find(o => o.duo && !o.dead && o !== e) : null;
  if (mate) { this.boss = mate; mate.duo = false; mate.cd = Math.min(mate.cd, 0.4); this.emit({ t: 'boss', name: mate.def.name, title: '同伴倒下，' + mate.def.name + '暴怒！', skin: mate.def.skin, final: !!(this.bossSeg && this.bossSeg.boss), handoff: true }); this.emit({ t: 'shake', a: 10 }); return; }
  if (e === this.boss && this.relay && this.relay.idx < this.relay.groups.length - 1) {
    const R = this.relay; R.idx++; const ln = R.lines[R.idx - 1]; const seg = this.bossSeg;
    const go = function () { this.spawnFoes(R.groups[R.idx], seg); };
    if (ln) this.dialog(ln, go, 'elite'); else go.call(this);
    return;
  }
  if (e === this.boss) {
    this.bossDeadT = 0; this.slowT = 1.3; this.slowScale = 0.3; this.hitstop = 14;
    this.emit({ t: 'shake', a: 14 }); this.emit({ t: 'sfx', s: 'bossDown' });
    this.enemies.forEach(o => { if (o !== e && !o.dead) { if (o.fleeing) { o.dead = true; o.state = 'dead'; o.t = 1.0; } else this.killEnemy(o, sgn(o.x - e.x)); } });
    this.projs = this.projs.filter(p => p.team === 'p');
  }
};

G.hitHero = function (dmg, srcX, o, attacker) {
  const h = this.hero(); const D = this.D;
  if (h.state === 'dead' || this.mode !== 'play') return 'none';
  if (h.invuln > 0) {
    if (h.state === 'dodge' && h.t < PERFECT_WIN + 0.03 + h.M.perfectWin && !h.perfect) {
      h.perfect = true; this.addQi(15); h.counterT = 0.75; this.slowT = 0.5;
      if (h.M.perfectHeal) { const amt = Math.round(h.maxHp * h.M.perfectHeal); h.hp = Math.min(h.maxHp, h.hp + amt); this.emit({ t: 'heal', x: h.x, y: h.y + 90, amt }); } this.slowScale = 0.3; this.stats.perfect++;
      this.emit({ t: 'perfect', x: h.x, y: h.y + 60 }); this.emit({ t: 'sfx', s: 'perfect' });
    }
    return 'dodged';
  }
  const big = o.big || (attacker && (attacker.boss || attacker.elite));
  const M = h.M; let dr = M.dr + (M.rage && h.hp < h.maxHp * 0.3 ? 0.15 : 0);
  let d = dmg * D.enemyDmg * (1 + SD.NG.dmg * this.ng) * (big ? D.bossDmg : 1) * (big && this.trial && this.trial.dmg ? this.trial.dmg : 1) * (big && !this.trial ? SD.CH_DMG[this.chNum] || 1 : 1) * (SD.CH_EDMG[this.chNum] || 1) * (this.has('jiuyin') ? 0.75 : 1) * (1 - Math.min(0.6, dr));
  const armor = h.state === 'attack' && h.move && h.move.armor && !o.kd;
  const charging = h.state === 'charge' && h.t > 0.15 && !o.kd;
  if (armor || charging) d *= 0.6;
  d = Math.max(1, Math.round(d));
  h.hp -= d; h.flash = 0.2;
  this.emit({ t: 'hurt', x: h.x, y: h.y + 50, dmg: d }); this.emit({ t: 'shake', a: o.kd ? 8 : 4 }); this.emit({ t: 'sfx', s: 'hurt' });
  this.hitstop = Math.max(this.hitstop, o.kd ? 6 : 4);
  if (h.key === 'huang' && attacker && !attacker.dead && o.melee) {
    attacker.hp -= 4 + Math.round(M.reflect); attacker.flash = 0.1; this.emit({ t: 'text', x: attacker.x, y: attacker.y + 100, s: '软猬甲', c: '#c9a227' });
    if (attacker.hp <= 0) this.killEnemy(attacker, sgn(attacker.x - h.x));
  }
  if (h.hp <= 0 && h.lastStand) { h.hp = 1; h.lastStand = false; h.invuln = 1.2; this.emit({ t: 'text', x: h.x, y: h.y + 120, s: '百折不挠！', c: '#ffd36a' }); this.emit({ t: 'shake', a: 10 }); }
  if (h.hp <= 0) { this.heroDown(h); return 'hit'; }
  if (!(armor || charging)) {
    h.state = o.kd ? 'down' : 'hurt'; h.t = 0; h.stunT = o.stun || 0.35; h.move = null;
    h.vx = sgn(h.x - srcX) * (o.kb || 200); if (o.kd) h.vy = 300;
  }
  if (o.seal && h.y <= 0) { h.state = 'hurt'; h.t = 0; h.stunT = o.seal; h.sealed = true; h.move = null; h.vx = 0; this.emit({ t: 'seal', x: h.x, y: h.y + 100, dur: o.seal }); }
  if (o.slow) { h.slowT = Math.max(h.slowT, o.slow); this.emit({ t: 'slow', x: h.x, y: h.y + 100, dur: o.slow }); }
  h.invuln = D.iframes;
  return 'hit';
};

G.heroDown = function (h) {
  h.hp = 0; h.state = 'dead'; h.t = 0; h.move = null; h.reviveT = 0; h.vx = 0;
  const o = this.other();
  if (this.spar && this.boss && !this.boss.dead) {
    // 切磋输了不算死：师父收手，回血三成，继续赶路，但学不到新招
    h.hp = Math.round(h.maxHp * 0.3); h.state = 'idle'; h.invuln = 2;
    const seg = this.bossSeg; this.enemies.forEach(e => { if (!e.dead) { e.dead = true; e.state = 'dead'; e.t = 1.0; e.vx = 0; this.releaseToken(e); } });
    this.emit({ t: 'sparlost', name: this.boss.def.name });
    this.sparLost = true; this.bossDone(); this.sparLost = false;
    return;
  }
  this.emit({ t: 'down', hero: h.key });
  if (o.state !== 'dead' && !this.noSwap()) {
    o.x = h.x; o.y = 0; o.face = h.face; o.vx = 0; o.vy = 0;
    this.activeKey = o.key; o.state = 'idle'; o.t = 0; o.invuln = 1.6; this.swapCd = 1.0;
    this.emit({ t: 'swap', to: o.key, x: o.x, y: o.y, forced: true });
  } else {
    this.deathT = 1.3; this.deathX = h.x;
  }
};

// ───────── 敌人逻辑 ─────────
G.mkEnemy = function (kind, x, side) {
  const d = ENEMIES[kind];
  const big = d.boss || d.elite;
  const hpMul = (big ? this.D.bossHp * 1.2 : (this.D.minionHp || 1)) * (1 + SD.NG.hp * this.ng) * (big && this.trial && this.trial.hp ? this.trial.hp : 1) * (big && !this.trial ? SD.CH_HP[this.chNum] || 1 : 1) * (SD.CH_EHP[this.chNum] || 1); const poiseMul = big ? 2.2 : 1;
  const e = { id: this.uid++, kind, def: d, name: d.name, x, y: 0, vx: 0, vy: 0, face: side === 'L' ? 1 : -1, hp: Math.round(d.hp * hpMul), maxHp: Math.round(d.hp * hpMul),
    state: 'enter', t: 0, cd: 0.8 + this.rand() * 0.8, atk: null, hitHero: false, flash: 0, invuln: 0, scale: d.scale || 1, w: d.w, h: d.h,
    boss: !!d.boss, elite: !!d.elite, phase: 0, poise: (d.poise || 0) * poiseMul, maxPoise: (d.poise || 0) * poiseMul, lastHitT: 0, pressure: 0, stagger: 0, lastAtk: null, token: false, guard: 0, armorBroken: 0, anim: this.rand() * 10, mounted: !!d.mounted, wpn: d.weapon, heardX: x };
  return e;
};

G.spawnEnemy = function (kind, side) {
  const a = this.arena; const l = a ? a.l : this.hero().x - 360, r = a ? a.r : this.hero().x + 360;
  if (side === 'B') side = this.rand() < 0.5 ? 'L' : 'R';
  const x = side === 'L' ? l - 30 - this.rand() * 40 : r + 30 + this.rand() * 40;
  const e = this.mkEnemy(kind, x, side);
  this.enemies.push(e);
  return e;
};

G.atkList = function (e) { return e.def.phases ? e.def.phases[e.phase].atks : e.def.atks; };
G.speedMul = function (e) { return e.def.phases ? (e.def.phases[e.phase].speed || 1) : 1; };
G.tokensUsed = function () { let n = 0; for (const e of this.enemies) if (e.token) n++; return n; };
G.releaseToken = function (e) { e.token = false; };

G.chooseAtk = function (e, adx) {
  const list = this.atkList(e).filter(a => (!a.nd || this.D.nd) && adx >= a.range[0] && adx <= a.range[1] && !(a.type === 'summon' && this.enemies.filter(o => !o.dead && !o.boss && !o.elite).length >= (a.max || 2)));
  if (!list.length) return null;
  let pool = list.length > 1 && e.lastAtk ? list.filter(a => a !== e.lastAtk) : list;
  if (!pool.length) pool = list;
  const far = adx > 220 && (e.boss || e.elite);
  const wOf = a => a.weight * (far && (a.type === 'dash' || a.type === 'leap' || a.type === 'blink') ? 1.8 : 1);
  let tot = 0; pool.forEach(a => tot += wOf(a)); let r = this.rand() * tot;
  for (const a of pool) { r -= wOf(a); if (r <= 0) return a; }
  return pool[pool.length - 1];
};

G.startAtk = function (e, a, h, chained) {
  e.atk = a; e.state = 'windup'; e.t = 0; e.hitHero = false; e.lastAtk = a; e.hitIdx = -1; e.face = sgn(this.tgtX(e) - e.x) || e.face;
  e.wind = a.windup * this.D.windup / this.speedMul(e) * (e.counter ? 0.65 : 1) * (chained ? 0.7 : 1); e.counter = false; if (!chained) e.chained = false;
  if (!e.boss && !e.elite) e.token = true;
  if (a.type === 'rain') {
    const n = a.n, sp = a.spacing; const off = (this.rand() - 0.5) * sp; const tx0 = this.tgtX(e);
    e.marks = []; for (let i = 0; i < n; i++) e.marks.push(clamp(tx0 + off + (i - (n - 1) / 2) * sp, this.arena ? this.arena.l + 20 : -1e9, this.arena ? this.arena.r - 20 : 1e9));
  }
  if (e.boss || e.elite) this.emit({ t: 'tell', id: e.id, name: a.name, x: e.x, y: e.y + e.h * e.scale + 30, sup: !!a.super });
  this.emit({ t: 'sfx', s: e.boss || e.elite ? 'tellBig' : 'tell' });
};

G.enemyHitbox = function (e, hit) {
  const s = e.scale; let x1, x2;
  if (e.face > 0) { x1 = e.x + hit.x * s; x2 = x1 + hit.w * s; } else { x2 = e.x - hit.x * s; x1 = x2 - hit.w * s; }
  return { x1, x2, y1: e.y + hit.y * s, y2: e.y + (hit.y + hit.h) * s };
};

G.enemyTryHit = function (e, box, dmg, kb, kd, melee) {
  if (e.hitHero) return;
  const h = this.hero();
  if (overlap(box, this.hBox(h))) { e.hitHero = true; const a = e.atk; this.hitHero(dmg, e.x, { kb, kd, stun: kd ? 0.8 : 0.4, melee, seal: a && a.seal, slow: a && a.slow }, e); }
};

G.stepEnemy = function (e) {
  this.curE = e; this.stepEnemy0(e); this.curE = null;
};
G.stepEnemy0 = function (e) {
  const h = this.hero(), D = this.D;
  e.t += DT; if (e.cd > 0) e.cd -= DT; if (e.flash > 0) e.flash -= DT; if (e.invuln > 0) e.invuln -= DT; if (e.guard > 0) e.guard -= DT; if (e.armorBroken > 0) e.armorBroken -= DT;
  e.anim += DT;
  if (e.maxPoise && e.state !== 'stagger' && this.time - e.lastHitT > 1.5) e.poise = Math.min(e.maxPoise, e.poise + e.maxPoise * 0.12 * DT);
  if (e.pressure > 0) e.pressure = Math.max(0, e.pressure - DT * 1.2);
  const grounded = e.y <= 0;
  if (e.def.blind) {
    const noisy = (h.state === 'run' && Math.abs(h.vx) > 120) || h.state === 'attack' || h.state === 'charge' || h.state === 'dodge' || Math.abs(h.x - e.x) < 45;
    if (noisy) { if (Math.abs(e.heardX - h.x) > 40 && this.time - (e.heardEmit || 0) > 0.6) { e.heardEmit = this.time; this.emit({ t: 'heard', id: e.id, x: h.x }); } e.heardX = h.x; }
  }
  const dx = this.tgtX(e) - e.x, adx = Math.abs(dx);
  const sm = this.speedMul(e);
  const a = e.atk;
  const hdead = h.state === 'dead';
  switch (e.state) {
    case 'dead': e.vx *= 0.92; break;
    case 'enter': {
      const ar = this.arena;
      e.face = ar ? (e.x < ar.l + 40 ? 1 : e.x > ar.r - 40 ? -1 : sgn(dx)) : sgn(dx);
      e.vx = e.face * e.def.speed * 1.3;
      if (!ar || (e.x > ar.l + 40 && e.x < ar.r - 40)) { e.state = 'idle'; e.t = 0; }
      break;
    }
    case 'intro': e.vx = 0; e.face = sgn(dx); if (e.t > 1.2) { e.state = 'idle'; e.t = 0; e.cd = 0.6; } break;
    case 'phase': e.vx = 0; e.face = sgn(dx); if (e.t > 1.7) { e.state = 'idle'; e.t = 0; e.cd = 0.3; } break;
    case 'hurt': e.vx *= 0.86; if (e.t >= e.stun && grounded) { e.state = 'idle'; e.t = 0; e.cd = Math.max(e.cd, 0.35); } break;
    case 'down': e.vx *= 0.9; if (e.t >= e.stun + 0.4 && grounded) { e.state = 'idle'; e.t = 0; e.cd = Math.max(e.cd, 0.5); e.invuln = 0.3; } break;
    case 'stagger': e.vx *= 0.85; e.stagger -= DT; if (e.stagger <= 0) { e.stagger = 0; e.state = 'idle'; e.t = 0; e.cd = 0.4; } break;
    case 'flee': {
      const f = e.def.flee; e.face = e.fleeDir;
      e.vx = e.fleeDir * e.def.speed * (f.catchable ? 0.7 : (e.t < 0.5 ? 0 : 2.4));
      if (!f.catchable && e.t > 0.5 && e.t < 0.6) e.vy = 520;
      if (e.t > (f.catchable ? (f.time || 6) : 1.8)) this.removeFled(e);
      break;
    }
    case 'idle': {
      e.face = sgn(dx);
      const big = e.boss || e.elite;
      if (e.cd <= 0 && !hdead) {
        const can = big || this.tokensUsed() < D.tokens;
        if (can) { const at = this.chooseAtk(e, adx); if (at) { this.startAtk(e, at, h); e.vx = 0; break; } }
      }
      // 走位
      let want = 0;
      const keep = e.def.keep;
      const holdBack = !big && !keep && this.tokensUsed() >= D.tokens;
      if (hdead) want = 0;
      else if (keep) want = adx < keep[0] ? -1 : adx > keep[1] ? 1 : 0;
      else if (holdBack) want = adx < 130 ? -0.6 : adx > 220 ? 0.8 : 0;
      else want = adx > (e.def.reach || 58) * e.scale ? 1 : (adx < 30 ? -0.5 : 0);
      e.vx = sgn(dx) * want * e.def.speed * sm * (D.key === 'easy' && !big ? 0.9 : 1);
      if (keep && want < 0) e.face = sgn(dx); // 退步时仍面向
      break;
    }
    case 'windup': {
      e.vx *= 0.8;
      if (a.type !== 'dash' || e.t < e.wind * 0.7) e.face = sgn(dx);
      if (e.t >= e.wind) { e.state = 'active'; e.t = 0; this.beginActive(e, a, h); }
      break;
    }
    case 'active': this.stepActive(e, a, h); break;
    case 'recover': e.vx *= 0.85;
      if (a.chain && !e.chained && this.D.chain > 0 && !hdead && e.t >= a.recover / sm * 0.45) {
        const nx = this.atkList(e).find(o => o.name === a.chain && (!o.nd || this.D.nd));
        if (nx && this.rand() < this.D.chain) { e.chained = true; this.startAtk(e, nx, h, true); break; }
        e.chained = true;
      }
      if (e.t >= a.recover / sm) { e.chained = false; e.state = 'idle'; e.t = 0; e.cd = a.cd * D.aggr * (e.boss || e.elite ? (e.duo ? 1.7 : 1) : (0.8 + this.rand() * 0.5)); this.releaseToken(e); e.atk = null; } break;
  }
  if (e.y > 0 || e.vy > 0) e.vy -= GRAV * DT;
  e.y += e.vy * DT; e.x += e.vx * DT;
  if (e.y <= 0) {
    e.y = 0;
    if (e.vy < 0) e.vy = 0;
    if (e.state === 'active' && a && a.type === 'leap' && e.t > 0.1 && !e.landed) this.leapLand(e, a);
  }
  if (e.def.static) { e.vx = 0; e.vy = 0; e.y = 0; }
  if (this.arena && e.state !== 'enter' && !e.dead && !e.fleeing) e.x = clamp(e.x, this.arena.l + 16, this.arena.r - 16);
};
// 目盲的敌人只知道「最后听见」的位置
G.tgtX = function (e) { return e.def.blind ? e.heardX : this.hero().x; };

G.beginActive = function (e, a, h) {
  const s = e.scale;
  e.hitHero = false; e.landed = false;
  switch (a.type) {
    case 'melee': e.vx = e.face * (a.lunge || 0); break;
    case 'flurry': e.vx = e.face * (a.lunge || 0); e.hitIdx = -1; break;
    case 'dash': e.vx = e.face * a.speed; this.emit({ t: 'dust', x: e.x, y: 0 }); break;
    case 'leap': {
      const tx = this.arena ? clamp(this.tgtX(e), this.arena.l + 30, this.arena.r - 30) : this.tgtX(e);
      const dur = a.active;
      e.vx = (tx - e.x) / dur; e.vy = GRAV * dur / 2; e.face = sgn(tx - e.x);
      this.emit({ t: 'dust', x: e.x, y: 0 }); break;
    }
    case 'proj': {
      const n = a.n || 1, sp = a.spread || 0;
      for (let i = 0; i < n; i++) {
        const tpl = PROJ[a.proj];
        const off = n > 1 ? (i - (n - 1) / 2) * sp : 0;
        let ang = off;
        if (a.aim) { const ty = h.y + 40, sy = e.y + tpl.y * s; ang += Math.atan2(ty - sy, Math.max(60, Math.abs(h.x - e.x))); }
        const p = this.addProj(tpl, e.x + e.face * 24 * s, e.y + (tpl.kind === 'snakep' ? 0 : tpl.y * s), e.face, ang, a.dmg ? { dmg: a.dmg } : null);
        if (a.stagger) { p.x -= e.face * i * 60; }
      }
      this.emit({ t: 'sfx', s: a.proj === 'toad' ? 'toad' : a.proj === 'arrow' ? 'bow' : 'throw' });
      break;
    }
    case 'rain':
      (e.marks || []).forEach((mx, i) => { const p = this.addProj(PROJ.fall, mx, 520 + i * 30, 1, 0, { dmg: a.dmg, fx: a.kindFx || 'pellet' }); p.vx = 0; });
      this.emit({ t: 'sfx', s: 'throw' });
      break;
    case 'wave': e.waveN = 0; break;
    case 'burrow': e.under = true; e.erupted = false; e.invuln = a.active + 0.45; this.emit({ t: 'burrow', id: e.id, x: e.x }); this.emit({ t: 'dust', x: e.x, y: 0, big: true }); break;
    case 'summon': {
      for (let i = 0; i < a.n; i++) { const m = this.spawnEnemy(a.kind, i % 2 ? 'L' : 'R'); m.summoned = true; }
      this.emit({ t: 'summon', x: e.x, y: e.y + 60 }); break;
    }
    case 'blink': {
      const ar = this.arena; let tx = h.x - h.face * 80;
      if (ar && (tx < ar.l + 30 || tx > ar.r - 30)) tx = h.x + h.face * 80;
      if (ar) tx = clamp(tx, ar.l + 30, ar.r - 30);
      this.emit({ t: 'blink', x: e.x, y: e.y + 40, x2: tx });
      e.x = tx; e.y = 0; e.vy = 0; e.face = sgn(h.x - e.x);
      const nx = this.atkList(e).find(o => o.type === a.next);
      if (nx) { e.atk = nx; e.state = 'windup'; e.t = 0; e.wind = 0.32 * this.D.windup; e.hitHero = false; this.emit({ t: 'tell', id: e.id, name: nx.name, x: e.x, y: e.y + e.h * e.scale + 30 }); return; }
      break;
    }
  }
};

G.stepActive = function (e, a, h) {
  const s = e.scale;
  const done = () => { e.state = 'recover'; e.t = 0; };
  switch (a.type) {
    case 'melee':
      e.vx *= 0.85;
      if (e.t < a.active) this.enemyTryHit(e, this.enemyHitbox(e, a.hit), a.dmg, a.kb, a.kd, true);
      else done();
      break;
    case 'flurry': {
      const k = Math.floor(e.t / a.gap);
      if (k < a.n) {
        if (k !== e.hitIdx) { e.hitIdx = k; e.hitHero = false; e.vx = e.face * (a.lunge || 0) * 0.6; e.face = sgn(this.tgtX(e) - e.x) || e.face; this.emit({ t: 'sfx', s: 'swipe' }); }
        e.vx *= 0.85;
        if (e.t - k * a.gap < 0.07) this.enemyTryHit(e, this.enemyHitbox(e, a.hit), a.dmg, a.kb, a.kd && k === a.n - 1, true);
      } else { e.vx *= 0.8; if (e.t > a.n * a.gap + 0.1) done(); }
      break;
    }
    case 'dash': {
      e.vx = e.face * a.speed;
      const box = { x1: e.x - (e.w * s) / 2 - 10, x2: e.x + (e.w * s) / 2 + 10, y1: e.y, y2: e.y + e.h * s * 0.9 };
      this.enemyTryHit(e, box, a.dmg, a.kb, a.kd, true);
      const ar = this.arena;
      if (e.t >= a.active || (ar && (e.x <= ar.l + 18 || e.x >= ar.r - 18))) { e.vx = e.face * 80; done(); }
      break;
    }
    case 'leap':
      if (e.t > a.active + 0.5 && !e.landed) this.leapLand(e, a);
      if (e.landed) { e.vx *= 0.7; if (e.t > e.landT + 0.08) done(); }
      break;
    case 'proj': case 'rain': case 'summon': case 'blink':
      e.vx *= 0.8; if (e.t >= (a.active || 0.15)) done(); break;
    case 'burrow': {
      const ar = this.arena;
      if (e.t < a.active) { const tx = this.tgtX(e); e.vx = Math.abs(tx - e.x) > 12 ? sgn(tx - e.x) * (a.speed || 360) : 0; }
      else if (e.t < a.active + 0.4) { e.vx = 0; if (!e.rumble) { e.rumble = true; this.emit({ t: 'rumble', id: e.id, x: e.x }); this.emit({ t: 'shake', a: 3 }); } }
      else if (!e.erupted) {
        e.erupted = true; e.under = false; e.rumble = false; e.vx = 0; e.vy = 520;
        const w = (a.aoe || 120) * e.scale; this.enemyTryHit(e, { x1: e.x - w / 2, x2: e.x + w / 2, y1: 0, y2: 110 }, a.dmg, a.kb, a.kd, true);
        this.emit({ t: 'shake', a: 9 }); this.emit({ t: 'dust', x: e.x, y: 0, big: true }); this.emit({ t: 'sfx', s: 'boom' });
      } else if (e.t > a.active + 0.8) done();
      if (ar) e.x = clamp(e.x, ar.l + 20, ar.r - 20);
      break;
    }
    case 'wave': {
      const n = a.n || 1, gap = a.gap || 0.5;
      if (e.waveN < n && e.t >= e.waveN * gap) {
        e.waveN++;
        const tpl = a.proj ? PROJ[a.proj] : PROJ.wave;
        const over = { dmg: a.dmg || tpl.dmg }; if (a.h) over.h = a.h; if (a.speed) over.speed = a.speed;
        [1, -1].forEach(f => { const p = this.addProj(Object.assign({}, tpl, over), e.x + f * 30, 0, f, 0, null); p.vx = f * (over.speed || tpl.speed); });
        this.emit({ t: 'shake', a: 4 }); this.emit({ t: 'sfx', s: a.proj === 'ring' ? 'flute' : 'boom' });
      }
      if (e.t >= (n - 1) * gap + 0.3) done();
      break;
    }
  }
};

G.leapLand = function (e, a) {
  e.landed = true; e.landT = e.t; e.vx = 0; e.y = 0; e.vy = 0;
  const w = (a.aoe || 100) * e.scale;
  const box = { x1: e.x - w / 2, x2: e.x + w / 2, y1: 0, y2: 60 };
  this.enemyTryHit(e, box, a.dmg, a.kb, a.kd, true);
  this.emit({ t: 'shake', a: e.boss || e.elite ? 9 : 4 }); this.emit({ t: 'dust', x: e.x, y: 0, big: true }); this.emit({ t: 'sfx', s: 'boom' });
  if (a.waves) [1, -1].forEach(f => { const p = this.addProj(PROJ.wave, e.x + f * 40, 0, f, 0, { dmg: a.waves.dmg, h: a.waves.h }); p.vx = f * PROJ.wave.speed; });
};

G.separate = function () {
  const es = this.enemies.filter(e => !e.dead && !e.boss && !e.elite && e.state !== 'enter');
  for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
    const a = es[i], b = es[j]; const d = b.x - a.x;
    if (Math.abs(d) < 34) { const p = (34 - Math.abs(d)) * 0.5 * (d >= 0 ? 1 : -1); a.x -= p * 0.5; b.x += p * 0.5; }
  }
};

// ───────── 关卡流程 ─────────
G.aliveEnemies = function () { return this.enemies.filter(e => !e.dead); };

G.stepLevel = function () {
  const h = this.hero();
  if (this.wave) {
    const w = this.wave; const alive = this.aliveEnemies().length;
    if (w.gi < w.groups.length - 1 && alive <= 1 && this.time - w.lastSpawn > 1.0) { w.gi++; this.spawnGroup(w.groups[w.gi]); w.lastSpawn = this.time; }
    else if (w.gi >= w.groups.length - 1 && alive === 0) { this.wave = null; this.arena = null; this.emit({ t: 'go' }); this.emit({ t: 'sfx', s: 'clear' }); }
  }
  if (this.boss && this.bossDeadT >= 0) {
    this.bossDeadT += DT;
    if (this.bossDeadT > 1.6) this.bossDone();
  }
  if (!this.arena && !this.wave && !this.boss) {
    const seg = this.ch.segs[this.segIdx];
    if (seg && seg.optional) { if (h.x >= seg.at + 140) { this.segIdx++; this.emit({ t: 'skipside', name: seg.cave || '' }); } }
    else if (seg && h.x >= seg.at) this.triggerSeg(seg);
  }
  // 不能越过下一个未触发的战斗点太远（可选支线除外）
  if (!this.arena) { const seg = this.ch.segs[this.segIdx]; if (seg && !seg.optional && h.x > seg.at + 5) h.x = seg.at + 5; }
  // 桃花阵：阵眼未破时走到阵边会被绕回另一头
  if (this.maze && this.arena && this.boss && this.wrapT <= 0 && h.state !== 'dead') {
    const ar = this.arena;
    if (h.x >= ar.r - 19 && this.held.right) { h.x = ar.l + 40; this.wrapT = 0.6; this.emit({ t: 'wrap', x: h.x }); }
    else if (h.x <= ar.l + 19 && this.held.left) { h.x = ar.r - 40; this.wrapT = 0.6; this.emit({ t: 'wrap', x: h.x }); }
  }
  if (this.wrapT > 0) this.wrapT -= DT;
  this.stepFormation();
};

// ───────── 隐藏试炼·机关 ─────────
// 每个隐藏试炼先破机关、再见首领（见 TRIALS[].puzzle）。只用移动 / 攻击：
//   order 五味酒坛（击打）：按石碑口诀的顺序击打酒坛；  step 八卦阵眼（站位）：依石碑所云踏上卦位站定约半秒；
//   bells 逆练铜钟（记忆+击打）：钟声只响一遍，倒着敲回去。
// 敲错/踏错 → 本步清零重来，并放几个杂兵作惩罚（场上最多 3 个）；累计错 2 次出提示、4 次直接亮出答案；不会卡死。
// 解开后：机关消散 → 首领登场（含入场动画）。死在首领战里不需要重解（puzzleSolved 随 Game 保留，重开不清）。
const PZ_FOODS = [['梅', '酸'], ['蜜', '甜'], ['椒', '辣'], ['盐', '咸']];
const PZ_TRI = [['乾', '111', '天'], ['坤', '000', '地'], ['震', '001', '雷'], ['巽', '110', '风'], ['坎', '010', '水'], ['离', '101', '火'], ['艮', '100', '山'], ['兑', '011', '泽']]; // [卦名, 三爻（自上而下，1＝阳爻）, 象]
const PZ_BELLS = ['宫', '商', '角', '徵', '羽'];
function pzShuffle(rand, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
G.puzzleLayout = function (n) { const a = this.arena; const pad = 70, w = a.r - a.l - pad * 2; return Array.from({ length: n }, (_, i) => Math.round(a.l + pad + w * (n === 1 ? 0.5 : i / (n - 1)))); };
G.startPuzzle = function (seg) {
  const T = this.trial, P = seg.puzzle; this.lockArena(seg.at);
  const rand = this.rand; let pz;
  if (P.type === 'order') {
    const flav = ['酸', '甜', '苦', '辣', '咸'], xs = this.puzzleLayout(5), order = pzShuffle(rand, flav);
    const foods = pzShuffle(rand, PZ_FOODS).slice(0, 4);
    const nodes = order.map((f, i) => ({ x: xs[i], label: f, kind: 'strike', lit: 0, bad: 0, ok: false }));
    const seq = foods.map(fd => order.indexOf(fd[1]));
    pz = { title: '机关 · 五味酒坛', clue: '石碑：“老叫化尝酒有章法——先尝' + foods[0][0] + '，再尝' + foods[1][0] + '，继而' + foods[2][0] + '，终以' + foods[3][0] + '。”',
      how: '按口诀顺序，击打对应味道的酒坛', nodes, seq, hint1: '梅＝酸　蜜＝甜　椒＝辣　盐＝咸', hint2: '答案：' + foods.map(fd => fd[1]).join(' → ') };
  } else if (P.type === 'step') {
    const xs = this.puzzleLayout(8), order = pzShuffle(rand, PZ_TRI);
    const nodes = order.map((t, i) => ({ x: xs[i], label: t[0], bits: t[1], kind: 'step', lit: 0, bad: 0, ok: false, dwell: 0, armed: true }));
    const pick = pzShuffle(rand, PZ_TRI).slice(0, 3);
    const seq = pick.map(t => order.findIndex(o => o[0] === t[0]));
    pz = { title: '机关 · 八卦阵眼', clue: '石碑：“' + pick[0][2] + '动于先，' + pick[1][2] + '随其后，' + pick[2][2] + '承其终。”',
      how: '依序踏上对应卦位，站定约半秒', nodes, seq, hint1: '天乾 地坤 雷震 风巽 水坎 火离 山艮 泽兑', hint2: '答案：' + pick.map(t => t[0]).join(' → ') };
  } else {
    const xs = this.puzzleLayout(5), nodes = PZ_BELLS.map((b, i) => ({ x: xs[i], label: b, kind: 'strike', lit: 0, bad: 0, ok: false }));
    const song = pzShuffle(rand, [0, 1, 2, 3, 4]).slice(0, 4), seq = song.slice().reverse();
    pz = { title: '机关 · 逆练九阴', clue: '石碑：“九阴本是倒着练。钟声只响一遍——倒着敲回去。”',
      how: '看钟亮起的次序，之后从最后一口敲回第一口', nodes, seq, song, hint1: '最后亮起的钟最先敲，第一口亮的钟最后敲', hint2: '答案：' + seq.map(i => PZ_BELLS[i]).join(' → ') };
  }
  Object.assign(pz, { id: T.id, type: P.type, step: 0, fails: 0, t: 0, cd: 0, state: 'play', hintLv: 0, doneT: 0, pen: P.pen || 'jinbing', show: null });
  if (P.type === 'bells') { pz.state = 'show'; pz.show = { i: -1, t: -1.2 }; }
  this.puzzle = pz;
  this.emit({ t: 'puzzle', ev: 'start', title: pz.title, clue: pz.clue, how: pz.how }); this.emit({ t: 'sfx', s: 'shrine' });
};
G.puzzleNode = function (i) {
  const pz = this.puzzle; if (!pz || pz.state !== 'play' || pz.cd > 0) return;
  const nd = pz.nodes[i]; pz.cd = 0.3;
  if (i === pz.seq[pz.step]) {
    nd.ok = true; nd.lit = 1; pz.step++;
    this.emit({ t: 'puzzle', ev: 'ok', i, x: nd.x, n: pz.step, of: pz.seq.length }); this.emit({ t: 'sfx', s: 'perfect' });
    if (pz.step >= pz.seq.length) { pz.state = 'solved'; pz.doneT = 0; this.emit({ t: 'puzzle', ev: 'solved', id: pz.id }); this.emit({ t: 'sfx', s: 'gong' }); }
  } else if (!nd.ok) {
    pz.fails++; pz.step = 0; pz.nodes.forEach(o => { o.ok = false; o.lit = 0; }); nd.bad = 0.7;
    const lv = pz.fails >= 4 ? 2 : pz.fails >= 2 ? 1 : 0; const newHint = lv > pz.hintLv; pz.hintLv = lv;
    this.emit({ t: 'puzzle', ev: 'bad', i, x: nd.x, fails: pz.fails, hint: lv, newHint }); this.emit({ t: 'sfx', s: 'deny' });
    const alive = this.aliveEnemies().length;
    for (let k = 0; k < 2 && alive + k < 3; k++) this.spawnEnemy(pz.pen, 'B');
    if (pz.type === 'bells') { pz.state = 'show'; pz.show = { i: -1, t: -1.6 }; }
  }
};
// 击打判定：同一击若同时碰到几个机关，只算离英雄最近的一个
G.puzzleStrike = function (box) {
  const pz = this.puzzle; if (!pz || pz.state !== 'play' || pz.cd > 0) return;
  const h = this.hero(); let best = -1, bd = 1e9;
  pz.nodes.forEach((n, i) => { if (n.kind !== 'strike') return; if (overlap(box, { x1: n.x - 24, x2: n.x + 24, y1: 0, y2: 90 })) { const d = Math.abs(n.x - h.x); if (d < bd) { bd = d; best = i; } } });
  if (best >= 0) this.puzzleNode(best);
};
G.stepPuzzle = function () {
  const pz = this.puzzle; if (!pz) return;
  pz.t += DT; if (pz.cd > 0) pz.cd -= DT;
  for (const n of pz.nodes) { if (n.bad > 0) n.bad -= DT; if (n.lit > 0 && n.lit < 50 && !n.ok) n.lit -= DT * 1.4; }
  if (pz.state === 'show') {
    const s = pz.show; s.t += DT;
    if (s.t >= 0.9) { s.i++; s.t = 0; if (s.i >= pz.song.length) { pz.state = 'play'; pz.show = null; pz.cd = 0.1; this.emit({ t: 'puzzle', ev: 'go' }); } else { pz.nodes[pz.song[s.i]].lit = 1; this.emit({ t: 'puzzle', ev: 'note', i: pz.song[s.i], x: pz.nodes[pz.song[s.i]].x }); this.emit({ t: 'sfx', s: 'ui' }); } }
    return;
  }
  const h = this.hero();
  if (pz.state === 'play') {
    // 弹指石子也能敲
    for (const p of this.projs) if (p.team === 'p' && p.owner && !p.hitPz) { const b = this.pBox(p); const before = pz.cd; this.puzzleStrike(b); if (pz.cd > before) { p.hitPz = true; if (!p.pierce && p.kind !== 'dragon') p.t = p.life; } }
    // 站位机关
    pz.nodes.forEach((n, i) => {
      if (n.kind !== 'step') return;
      const near = h.state !== 'dead' && h.y < 6 && Math.abs(h.x - n.x) < 22;
      if (!near) { n.dwell = 0; if (Math.abs(h.x - n.x) > 40) n.armed = true; return; }
      if (!n.armed) return;
      n.dwell += DT; n.lit = Math.max(n.lit, Math.min(0.6, n.dwell));
      if (n.dwell >= 0.5) { n.dwell = 0; n.armed = false; this.puzzleNode(i); }
    });
  } else if (pz.state === 'solved') {
    pz.doneT += DT;
    if (pz.doneT > 1.4) {
      this.puzzleSolved[pz.id] = true; this.puzzle = null; this.arena = null; this.projs = [];
      this.enemies.forEach(e => { if (!e.dead && !e.boss && !e.elite) { e.dead = true; e.t = 9; e.hp = 0; } });
      this.enemies = this.enemies.filter(e => !e.dead);
      const seg = this.ch.segs[this.segIdx]; this.emit({ t: 'puzzle', ev: 'open' });
      if (seg) this.triggerSeg(seg);
    }
  }
};

// 选择点：对话最后一问「放过 / 出手」
G.askChoice = function (seg) {
  const C = CHOICES[seg.choice]; this.choiceSeg = seg;
  const lines = C.prompt.concat(seg.choice === 'oyf' && this.hidden && C.promptHidden ? C.promptHidden : []);
  this.dialog(lines, null, 'choice', { key: seg.choice, costs: C.costs });
};
G.choose = function (v) {
  if (this.mode !== 'dialog' || !this.dlg || !this.dlg.choice || (v !== 'spare' && v !== 'fight')) return false;
  const key = this.dlg.choice.key, seg = this.choiceSeg, C = CHOICES[key];
  this.dlg = null; this.mode = 'play'; this.held = {}; this.buf = {}; this.choiceSeg = null;
  this.choices[key] = v; this.emit({ t: 'choice', key, v });
  if (v === 'fight') { this.spawnBoss(seg); return true; }
  this.arena = null; this.boss = null; this.bossSeg = null;
  const lines = key === 'oyf' && this.hidden ? C.linesHidden : C.lines;
  if (C.final) this.dialog(lines, function () { this.mode = 'clear'; this.emit({ t: 'clear', ch: this.chNum, unlock: this.ch.unlock, trial: null, spared: key }); }, 'outro');
  else this.dialog(lines, function () { this.emit({ t: 'go' }); this.emit({ t: 'sfx', s: 'clear' }); }, 'post');
  return true;
};
G.lockArena = function (at, w) { const W = w || this.arenaW; this.arena = { l: at - W / 2, r: at + W / 2, at, narrow: !!w }; this.emit({ t: 'lock', l: this.arena.l, r: this.arena.r, narrow: !!w }); };
// 可选支线（山洞/茅屋）：走到门口按「交互」（R / 歇）才进去，直接走过就跳过
G.nearCave = function () {
  if (this.arena || this.wave || this.boss) return null;
  const seg = this.ch.segs[this.segIdx], h = this.hero();
  return seg && seg.optional && h.state !== 'dead' && Math.abs(h.x - seg.at) < 80 ? seg : null;
};
// 天罡北斗阵：阵眼（发光的道士）活着时首领只受两成伤害；每 8 秒轮换站位；打掉阵眼首领破绽 2.6 秒
G.formEye = function () { const f = this.form; if (!f || f.broken) return null; return this.enemies.find(o => o.eye && !o.dead) || null; };
G.formEyeBroken = function (e) {
  const f = this.form; e.eye = false; f.nextEye = this.time + 5;
  const b = this.boss; if (b && !b.dead) { b.state = 'stagger'; b.t = 0; b.stagger = 2.6; b.atk = null; this.releaseToken(b); }
  this.emit({ t: 'eyebreak', x: e.x, y: e.y + 60 }); this.emit({ t: 'shake', a: 8 });
};
G.stepFormation = function () {
  const f = this.form; if (!f || f.broken || !this.boss || this.boss.dead) return;
  const alive = this.enemies.filter(o => !o.dead && o.kind === f.kind);
  if (!alive.length) { f.broken = true; this.emit({ t: 'eyebreak', x: this.boss.x, y: this.boss.y + 60, all: true }); const b = this.boss; b.state = 'stagger'; b.t = 0; b.stagger = 3; b.atk = null; return; }
  const eye = alive.find(o => o.eye);
  if ((!eye && this.time >= f.nextEye) || (eye && this.time - f.t > 8)) {
    f.t = this.time; alive.forEach(o => o.eye = false);
    const ar = this.arena, n = alive.length, xs = alive.map((o, i) => ar.l + 60 + (ar.r - ar.l - 120) * (n > 1 ? i / (n - 1) : 0.5));
    for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); const t = xs[i]; xs[i] = xs[j]; xs[j] = t; }
    alive.forEach((o, i) => { if (o.state === 'idle' || o.state === 'recover' || o.state === 'enter') { this.emit({ t: 'blink', x: o.x, y: o.y + 40, x2: xs[i] }); o.x = xs[i]; o.state = 'idle'; o.t = 0; } });
    const ne = alive[Math.floor(this.rand() * alive.length)]; ne.eye = true;
    this.emit({ t: 'eye', id: ne.id, x: ne.x, y: ne.y + 100 });
  }
};

G.spawnGroup = function (group) { group.forEach(([kind, n, side]) => { for (let i = 0; i < n; i++) this.spawnEnemy(kind, side === 'B' ? (i % 2 ? 'L' : 'R') : side); }); };

G.triggerSeg = function (seg) {
  const idx = this.segIdx; this.segIdx++;
  if (seg.puzzle) { if (!this.puzzleSolved[this.trial && this.trial.id]) this.startPuzzle(seg); return; }
  if (seg.hint) this.emit({ t: 'hint', key: seg.hint });
  if (seg.cp) {
    this.cpIdx = idx;
    ['guo', 'huang'].forEach(k => { const o = this.heroes[k]; if (o.state === 'dead') { o.state = 'idle'; o.t = 0; } o.hp = o.maxHp; });
    this.chickens = Math.max(this.chickens, this.gourdMax());
    this.emit({ t: 'cp', ch: this.chNum, cp: idx }); this.emit({ t: 'sfx', s: 'shrine' });
  }
  if (seg.escort) {
    this.escort = seg.escort === 'start';
    if (this.escort && this.activeKey !== 'guo') { const o = this.heroes.guo, h0 = this.hero(); o.x = h0.x; o.y = 0; o.face = h0.face; o.state = 'idle'; if (o.hp <= 0) o.hp = Math.round(o.maxHp * 0.5); h0.state = h0.state === 'dead' ? 'dead' : 'idle'; this.activeKey = 'guo'; }
    this.emit({ t: 'escort', on: this.escort });
  }
  if (seg.wave) { this.lockArena(seg.at); this.wave = { groups: seg.wave, gi: 0, lastSpawn: this.time }; this.spawnGroup(seg.wave[0]); }
  if (seg.boss || seg.elite) {
    this.lockArena(seg.at, seg.narrow); this.bossSeg = seg;
    const go = function () { if (seg.choice && !this.trial) this.askChoice(seg); else this.spawnBoss(seg); };
    if (seg.pre) this.dialog(seg.pre, go, seg.boss ? 'boss' : 'elite'); else go.call(this);
  } else if (seg.pre) this.dialog(seg.pre, null, 'story');
};

// 首领段：单人 / 多人同时上场（with）/ 前后夹击（pincer）/ 车轮战（relay）/ 带随从（adds）/ 阵法（formation）/ 迷阵（maze）/ 单挑（spar）
G.spawnBoss = function (seg) {
  this.relay = seg.relay ? { groups: seg.relay, idx: 0, lines: seg.relayLines || [] } : null;
  const list = seg.relay ? seg.relay[0] : [seg.boss || seg.elite].concat(seg.with || (seg.duo ? [seg.duo] : []));
  if (seg.spar) {
    this.spar = true;
    if (this.activeKey !== seg.spar) { const o = this.heroes[seg.spar], h0 = this.hero(); o.x = h0.x; o.y = 0; o.face = h0.face; o.state = 'idle'; if (o.hp <= 0) o.hp = Math.round(o.maxHp * 0.5); if (h0.state !== 'dead') h0.state = 'idle'; this.activeKey = seg.spar; }
  }
  this.maze = !!seg.maze;
  this.spawnFoes(list, seg);
  if (seg.adds) this.spawnGroup(seg.adds);
  if (seg.formation) {
    const F = seg.formation, ar = this.arena;
    for (let i = 0; i < F.n; i++) { const x = ar.l + 60 + (ar.r - ar.l - 120) * (i / Math.max(1, F.n - 1)); const m = this.mkEnemy(F.kind, x, x > this.hero().x ? 'R' : 'L'); m.state = 'intro'; m.t = 0; m.cd = 1 + this.rand(); this.enemies.push(m); }
    this.form = { kind: F.kind, t: -99, nextEye: 0, broken: false };
  }
};
G.spawnFoes = function (list, seg) {
  const h = this.hero(), ar = this.arena;
  const mainX = h.x <= ar.at + 2 ? ar.r - 90 : ar.l + 90;
  let main = null;
  list.forEach((kind, i) => {
    let x = mainX;
    if (seg.place && seg.place[i] != null) x = ar.at + seg.place[i];
    else if (i > 0) x = (list.length === 2 || seg.pincer) ? (mainX > ar.at ? ar.l + 90 : ar.r - 90) : clamp(mainX + (mainX > ar.at ? -1 : 1) * 120 * i, ar.l + 60, ar.r - 60);
    const e = this.mkEnemy(kind, x, x > h.x ? 'R' : 'L');
    e.state = 'intro'; e.t = 0; e.invuln = 1.2;
    if (i === 0) main = e; else { e.duo = true; e.boss = true; }
    this.enemies.push(e);
  });
  this.boss = main; this.bossDeadT = -1;
  const names = list.map(k => ENEMIES[k].name);
  const cineKey = [seg.boss || seg.elite].concat(seg.with || []).find(k => BOSS_INTRO[k]);
  const info = cineKey && BOSS_INTRO[cineKey];
  const again = !!(info && this.introSeen[cineKey]);
  if (info) this.introSeen[cineKey] = true;
  this.emit({ t: 'boss', name: list.length > 1 ? names.join(' · ') : main.def.name, title: seg.title || main.def.title, skin: main.def.skin, final: !!seg.boss, kinds: list.slice(), cine: !!info, flash: again });
  if (info) this.startCine(info, main, again);
  this.emit({ t: 'sfx', s: 'gong' });
};
// 入场过场：整场战斗暂停（不推进任何逻辑：敌人/主角不动、不受伤，绝招冷却与内力也不变）；再战（死亡重来后再遇）只闪 0.5 秒名字
G.startCine = function (info, boss, again) {
  this.cine = { info, boss, t: 0, dur: again ? 0.5 : 2.2, flash: !!again };
  this.held = {}; this.buf = {}; this.atkPressDir = 0;
};
G.skipCine = function () { if (this.cine) this.endCine(); };
G.endCine = function () { if (!this.cine) return; this.cine = null; this.held = {}; this.buf = {}; this.atkPressDir = 0; this.acc = 0; };

G.bossDone = function () {
  const seg = this.bossSeg; this.boss = null; this.bossSeg = null; this.bossDeadT = -1;
  this.enemies = this.enemies.filter(e => !e.dead || e.t < 1.4);
  this.spar = false; this.maze = false; this.form = null; this.relay = null;
  if (seg && seg.unlock && !this.sparLost && !this.skills.has(seg.unlock)) { this.skills.add(seg.unlock); this.emit({ t: 'unlock', skill: seg.unlock, name: SKILLS[seg.unlock].name }); }
  if (seg && seg.boss) {
    this.arena = null;
    this.dialog(this.ch.outro, function () { this.mode = 'clear'; this.emit({ t: 'clear', ch: this.chNum, unlock: this.ch.unlock, trial: this.ch.trial || null }); }, 'outro');
  } else {
    this.arena = null;
    const fin = function () { this.emit({ t: 'go' }); this.emit({ t: 'sfx', s: 'clear' }); };
    const post = this.sparLost ? (seg.lostPost || [['hong', '哈哈，火候还差些！先去罢，下回再来找老叫化讨教。']]) : seg.post;
    if (seg && post) this.dialog(post, fin, 'post'); else fin.call(this);
  }
};

G.checkpointX = function () { return this.cpIdx >= 0 ? this.ch.segs[this.cpIdx].at : 120; };
G.bossSegIndex = function () { return this.ch.segs.findIndex(s => s.boss); };
G.lastCpBefore = function (idx) { let c = -1; for (let i = 0; i < idx; i++) if (this.ch.segs[i].cp) c = i; return c; };

if (typeof module !== 'undefined' && module.exports) module.exports = SD;
root.SD = SD;
})(typeof window !== 'undefined' ? window : globalThis);
