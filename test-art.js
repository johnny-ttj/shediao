// 美术资源静态检查：人物外观覆盖、立绘体积、存档键不变、构建产物完整
const fs = require('fs'), path = require('path');
const SD = require('./engine.js');
const { test, assert } = require('./testlib.js');
console.log('【人物美术】');
const tpl = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const styleKeys = new Set([...tpl.slice(tpl.indexOf('const STYLES = {'), tpl.indexOf('const SPEAKER_SKIN')).matchAll(/^  (\w+): \{/gm)].map(m => m[1]));

test('每个敌人/首领/说话人都有专属外观，主角与 32 种首领精英外观各不相同（同一人物二战可沿用）', () => {
  Object.values(SD.ENEMIES).forEach(d => { if (d.skin !== 'snake') assert.ok(styleKeys.has(d.skin), '缺少外观 ' + d.skin); });
  ['guo', 'huang'].forEach(k => assert.ok(styleKeys.has(k)));
  // 同一人物（如二战的欧阳克、裘千仞）可沿用外观；不同人物外观各不相同
  const owner = {}; Object.values(SD.ENEMIES).filter(d => d.boss || d.elite).forEach(d => { const nm = d.name.replace(/[·（(].*$/, ''); if (owner[d.skin]) assert.strictEqual(owner[d.skin], nm, '外观重复 ' + d.skin); owner[d.skin] = nm; });
  assert.ok(Object.keys(owner).length >= 32, Object.keys(owner).length);
  const sk = tpl.match(/const SPEAKER_SKIN = (\{[^}]*\})/)[1]; Object.values(eval('(' + sk + ')')).forEach(s => assert.ok(styleKeys.has(s), s));
});

test('立绘：webp 总量 < 1.5MB，覆盖两位主角与全部首领精英（含 11 张新立绘），构建已内嵌', () => {
  const dir = path.join(__dirname, 'art', 'web'); const files = fs.readdirSync(dir).filter(f => f.endsWith('.webp'));
  const total = files.reduce((s, f) => s + fs.statSync(path.join(dir, f)).size, 0);
  assert.ok(total < 1.5 * 1024 * 1024, 'art total ' + total);
  const names = new Set(files.map(f => f.slice(0, -5)));
  const alias = eval('(' + tpl.match(/const ART_ALIAS = (\{[^}]*\})/)[1] + ')');
  ['guo', 'huang', 'keyart'].concat(Object.values(SD.ENEMIES).filter(d => d.boss || d.elite).map(d => d.skin)).forEach(n => assert.ok(names.has(alias[n] || n), '缺少立绘 ' + n));
  const face = tpl.slice(tpl.indexOf('const ART_FACE = {'), tpl.indexOf('const ART_ALIAS')); Object.values(SD.ENEMIES).filter(d => d.boss || d.elite).forEach(d => assert.ok(face.includes(' ' + d.skin + ':'), '立绘缺少脸部裁切 ' + d.skin));
  assert.ok(files.length >= 31, files.length);
  const site = path.join(__dirname, 'site', 'index.html');
  if (fs.existsSync(site)) { const html = fs.readFileSync(site, 'utf8'); assert.ok(html.includes('data:image/webp;base64,')); assert.ok(!html.includes('/*__ART__*/')); assert.ok(html.length < 2.5 * 1024 * 1024); }
});

test('存档键仍为 shediao-v1，旧存档可直接读取', () => {
  assert.strictEqual(SD.SAVE_KEY || 'shediao-v1', 'shediao-v1');
  assert.ok(tpl.includes('shediao-v1') || fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8').includes("'shediao-v1'"));
  const old = JSON.stringify(Object.assign(SD.defaultSave(), { maxCh: 3, skills: ['kanglong', 'dagou', 'feilong'], diff: 'hard' }));
  const store = { m: { 'shediao-v1': old }, getItem(k) { return this.m[k] || null; }, setItem(k, v) { this.m[k] = v; } };
  const s = SD.loadSave(store); assert.strictEqual(s.maxCh, 3); assert.strictEqual(s.diff, 'hard'); assert.ok(s.skills.includes('feilong'));
});
