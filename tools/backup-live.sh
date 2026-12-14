#!/bin/bash
# 用法：tools/backup-live.sh <dir>  —— 备份线上页面 + 当前源码
set -e; cd /workspace/shediao; D=$1; mkdir -p $D
U=https://shediao-play.1234567ghostmoon.workers.dev
curl -sf -o $D/live-index.html "$U/?b=$(date +%s)"; echo "live index $(wc -c < $D/live-index.html) B"
cp engine.js template.html build.py test-*.js $D/; [ -d anim ] && mkdir -p $D/anim && cp -r anim/frames anim/sheets.json anim/cut.py anim/anim.js $D/anim/ 2>/dev/null; mkdir -p $D/aiart && cp -r aiart/web aiart/sheets.json aiart/pipeline.py aiart/cutgray.py aiart/chunkmap.js $D/aiart/
# 线上分包也存一份
mkdir -p $D/live-fig; for n in $(grep -o '"[ca][0-9]\.[0-9a-f]\{10\}\.json"' $D/live-index.html | tr -d '"' | sort -u); do curl -sf -o $D/live-fig/$n "$U/fig/$n" && echo "live fig/$n $(wc -c < $D/live-fig/$n) B"; done
