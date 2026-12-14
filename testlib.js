let pass = 0, failN = 0; const fails = [];
function test(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { failN++; fails.push(name); console.log('  ✗ ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n      ') : e)); }
}
function summary() { return { pass, failN, fails }; }
module.exports = { test, summary, assert: require('assert') };
