#!/bin/bash
# 跑全部测试，输出每个套件的通过/失败数
cd /workspace/shediao
tot_f=0
for f in test.js test-core.js test-more.js test-prog.js test-b28.js test-sim.js test-art.js test-skill.js test-tanzhi.js test-aiart.js test-facing.js test-anim.js test-bossintro.js test-puzzle.js test-endings.js; do
  o=$(timeout 400 node $f 2>&1); p=$(echo "$o" | grep -c '✓'); x=$(echo "$o" | grep -c '✗'); tot_f=$((tot_f+x)); echo "$f pass=$p fail=$x"
done
echo "TOTAL_FAIL=$tot_f"
