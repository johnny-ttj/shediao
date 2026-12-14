#!/bin/bash
# 线上校验：/healthz、首页与本地 site/index.html 逐字节一致、每个分包 fig/*.json 逐字节一致
cd /workspace/shediao; U=https://shediao-play.1234567ghostmoon.workers.dev; ok=1
h=$(curl -s "$U/healthz"); echo "healthz: $h"; [ "$h" = ok ] || ok=0
curl -s -o /tmp/live-v.html "$U/?v=$(date +%s)"
if cmp -s /tmp/live-v.html site/index.html; then echo "index.html: byte-identical ($(wc -c < site/index.html) B, sha256 $(sha256sum site/index.html | cut -c1-16))"; else echo "index.html: MISMATCH"; ok=0; fi
for f in site/fig/*.json; do n=$(basename $f); curl -s -o /tmp/live-f.json "$U/fig/$n"; if cmp -s /tmp/live-f.json $f; then echo "fig/$n: byte-identical ($(wc -c < $f) B)"; else echo "fig/$n: MISMATCH"; ok=0; fi; done
c=$(curl -s -o /dev/null -w '%{http_code}' "$U/fig/nosuch.json"); echo "unknown chunk -> $c"
[ $ok = 1 ] && echo VERIFY_OK || echo VERIFY_FAIL
