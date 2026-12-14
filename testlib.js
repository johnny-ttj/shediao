try { require('./engine.js').autoChoice = 'fight'; } catch (e) {} // 测试里遇到「放过/出手」默认出手（test-endings 自己会清掉）
let pass = 0, failN = 0; const fails = [];
function test(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { failN++; fails.push(name); console.log('  ✗ ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n      ') : e)); }
}
function summary() { return { pass, failN, fails }; }
module.exports = { test, summary, assert: require('assert') };
