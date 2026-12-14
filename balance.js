const SD = require('./engine.js'); const B = require('./bot.js');
const ORDER = ['g_zhangli','h_bangfa','g_tongpi','h_xiaoyao','g_qihai','h_ruanwei','g_zhangli','h_bangfa','g_qixue','h_lingxi','g_jianlong','h_chan','g_tongpi','g_jiaohua','g_baiwei','h_zhuan','g_zhangli','h_bangfa','g_mianchang','h_yaoli','g_tongpi','g_qixue','g_zhanye','h_wugou','h_tanzhi','g_buqu','h_taxue','g_shengqi','h_mantian'];
function build(lv, ch) {
  const manuals = []; for (let c = 1; c < ch; c++) SD.CHAPTERS[c-1].segs.forEach(sg => { const k = sg.boss || sg.elite; if (k && SD.MANUAL_OF[k]) manuals.push(SD.MANUAL_OF[k]); });
  // 本章精英心法也已拿到
  SD.CHAPTERS[ch-1].segs.forEach(sg => { if (sg.elite && SD.MANUAL_OF[sg.elite]) manuals.push(SD.MANUAL_OF[sg.elite]); });
  const save = Object.assign(SD.defaultSave(), { lv, manuals, talents: {} });
  for (const id of ORDER) SD.learn(save, id);
  const pref = ['jiuyin_c','shenxian','tiezhang_m','hama','baigu','tanzhi_m','dashouyin','guimen','shentuo','shuishang'];
  save.equip = pref.filter(m => manuals.includes(m)).slice(0, SD.manualSlots(lv));
  return save;
}
const LV = [0, 4, 8, 10, 12, 15];
function boss(ch, diff, prog, skill, seeds) {
  const segs = SD.CHAPTERS[ch-1].segs; const bi = segs.findIndex(s => s.boss); let cp = -1; for (let i = 0; i < bi; i++) if (segs[i].cp) cp = i;
  const skills = ['kanglong','dagou','feilong','mantian','jiuyin'].slice(0, ch);
  let wins = 0, hp = 0, t = 0;
  for (const s of seeds) { const r = B.playChapter(ch, { diff, skill, seed: s, cp, prog, maxDeaths: 0, maxT: 400, skills }); if (r.clear) wins++; hp += r.bossHpLeft; t += r.bossTime; }
  return { wins, n: seeds.length, avgBossHpLeft: Math.round(hp / seeds.length), avgT: Math.round(t / seeds.length) };
}
module.exports = { build, boss, LV };
if (require.main === module) {
  const diff = process.argv[2] || 'normal'; const skill = parseFloat(process.argv[3] || '0.7'); const N = parseInt(process.argv[4] || '10');
  const seeds = Array.from({ length: N }, (_, i) => 1000 + i * 37);
  for (let ch = 1; ch <= 5; ch++) {
    const a = boss(ch, diff, null, skill, seeds);
    const sv = build(LV[ch], ch); const b = boss(ch, diff, SD.progOf(sv), skill, seeds);
    console.log('ch' + ch, 'lv1:', JSON.stringify(a), ' lv' + LV[ch] + ':', JSON.stringify(b), Object.keys(sv.talents).length + 'nodes', sv.equip.join(','));
  }
}
