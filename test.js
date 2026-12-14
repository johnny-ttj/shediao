// 运行全部测试：node test.js
const { summary } = require('./testlib.js');
require('./test-core.js');
require('./test-art.js');
require('./test-sim.js');
require('./test-prog.js');
require('./test-more.js');
require('./test-b28.js');
const r = summary();
console.log('\n通过 ' + r.pass + ' 项，失败 ' + r.failN + ' 项');
if (r.failN) { console.log('失败：\n - ' + r.fails.join('\n - ')); process.exit(1); }
