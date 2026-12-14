#!/bin/bash
# 用法：tools/sync-anim.sh  —— 把 anim/anim.js 同步进 template.html（以 anim/anim.prev.js 为旧版整段替换），成功后更新 prev
cd "$(dirname "$0")/.." && python3 - <<'PY'
t=open('template.html').read(); old=open('anim/anim.prev.js').read(); new=open('anim/anim.js').read()
assert t.count(old)==1, 'prev 不在 template 中恰好一份'
open('template.html','w').write(t.replace(old,new)); open('anim/anim.prev.js','w').write(new); print('synced')
PY
