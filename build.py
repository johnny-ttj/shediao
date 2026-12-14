#!/usr/bin/env python3
"""把 engine.js 内嵌进 template.html，输出 site/index.html，并生成 site/worker.js 与 deploy-code.txt"""
import os, json
here = os.path.dirname(os.path.abspath(__file__))
eng = open(os.path.join(here, 'engine.js'), encoding='utf-8').read()
tpl = open(os.path.join(here, 'template.html'), encoding='utf-8').read()
assert '/*__ENGINE__*/' in tpl
html = tpl.replace('/*__ENGINE__*/', eng.replace('</script>', '<\\/script>'))
# 立绘：art/web/*.webp 以 data URI 内嵌
import base64
artdir = os.path.join(here, 'art', 'web'); art = {}
if os.path.isdir(artdir):
    for f in sorted(os.listdir(artdir)):
        if f.endswith('.webp'): art[f[:-5]] = 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(artdir, f), 'rb').read()).decode()
assert '/*__ART__*/{}' in html
html = html.replace('/*__ART__*/{}', json.dumps(art))
# 新版画风：AI 水墨人物精灵 aiart/web/*.webp + meta.json，按回目分包
#   首屏内嵌：郭靖、黄蓉 + 第一回出场角色；第 2~5 回各一个 fig/cN.<hash>.json，由 worker 提供、页面后台预取
import subprocess, hashlib
figdir = os.path.join(here, 'aiart', 'web')
first = json.loads(subprocess.check_output(['node', os.path.join(here, 'aiart', 'chunkmap.js')], cwd=here).decode())
meta = json.load(open(os.path.join(figdir, 'meta.json'), encoding='utf-8')) if os.path.exists(os.path.join(figdir, 'meta.json')) else {}
chunks = {}
for f in sorted(os.listdir(figdir)) if os.path.isdir(figdir) else []:
    if not f.endswith('.webp'): continue
    key = f[:-5]; sid = key.rsplit('_', 1)[0]
    ch = first.get(sid, 5)
    chunks.setdefault(ch, {})[key] = 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(figdir, f), 'rb').read()).decode()
# 逐帧动画帧：anim/frames/<id>/<帧名>.webp → key '<id>@<帧名>'，跟该角色同一个回目分包
animdir = os.path.join(here, 'anim', 'frames')
if os.path.isdir(animdir):
    am = os.path.join(animdir, 'meta.json')
    if os.path.exists(am): meta.update(json.load(open(am, encoding='utf-8')))
    for sid in sorted(os.listdir(animdir)):
        d = os.path.join(animdir, sid)
        if not os.path.isdir(d): continue
        ch = 0 if sid in ('guo', 'huang') else first.get(sid, 5)  # a0 = 主角（页面一开就拉），aN = 第 N 回出场角色
        for f in sorted(os.listdir(d)):
            if f.endswith('.webp'):
                chunks.setdefault('a%d' % ch, {})[sid + '@' + f[:-5]] = 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(d, f), 'rb').read()).decode()
core = chunks.pop(1, {})
figfiles = {}; chunk_names = {}
for ch in sorted(chunks, key=str):
    body = json.dumps({'img': chunks[ch]}, separators=(',', ':'))
    name = '%s.%s.json' % (ch if isinstance(ch, str) else 'c%d' % ch, hashlib.sha256(body.encode()).hexdigest()[:10])
    figfiles[name] = body; chunk_names[ch] = name
fig = {'img': core, 'meta': meta, 'chunks': chunk_names}
assert '/*__FIG__*/{"img":{},"meta":{}}' in html
html = html.replace('/*__FIG__*/{"img":{},"meta":{}}', json.dumps(fig))
out = os.path.join(here, 'site'); os.makedirs(out, exist_ok=True)
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)
import shutil
fd = os.path.join(out, 'fig'); shutil.rmtree(fd, ignore_errors=True); os.makedirs(fd)
for name, body in figfiles.items(): open(os.path.join(fd, name), 'w', encoding='utf-8').write(body)
# 分包放 Workers KV（shediao-fig）：MCP 单次请求上限 4MB，worker 只带页面 + 分包名单
KV_NS = open(os.path.join(here, 'kv-ns.txt')).read().strip()
worker = """const HTML = %s;
const FIG_NAMES = new Set(%s);
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/healthz') return new Response('ok');
    if (url.pathname.startsWith('/fig/')) {
      const name = url.pathname.slice(5);
      const body = FIG_NAMES.has(name) ? await env.FIG.get(name) : null;
      if (body === null) return new Response('not found', { status: 404 });
      return new Response(body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=31536000, immutable', 'access-control-allow-origin': '*' } });
    }
    return new Response(HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
  }
};
""" % (json.dumps(html, ensure_ascii=False), json.dumps(sorted(figfiles)))
kd = os.path.join(here, 'deploy-kv'); shutil.rmtree(kd, ignore_errors=True); os.makedirs(kd)
for name, body in figfiles.items():
    open(os.path.join(kd, name + '.txt'), 'w', encoding='utf-8').write("""async () => {
  const name = %s, body = %s;
  const form = new FormData();
  form.append("value", new Blob([body], { type: "application/json" }));
  form.append("metadata", "{}");
  const r = await cloudflare.request({ method: "PUT", path: `/accounts/${accountId}/storage/kv/namespaces/%s/values/${name}`, body: form });
  return { name, bytes: body.length, success: r.success, errors: r.errors };
}
""" % (json.dumps(name), json.dumps(body), KV_NS))
open(os.path.join(out, 'worker.js'), 'w', encoding='utf-8').write(worker)
deploy = """async () => {
  const code = %s;
  const metadata = { main_module: "worker.js", compatibility_date: "2024-11-01", bindings: [{ type: "kv_namespace", name: "FIG", namespace_id: "%s" }] };
  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  form.append("worker.js", new Blob([code], { type: "application/javascript+module" }), "worker.js");
  const upload = await cloudflare.request({ method: "PUT", path: `/accounts/${accountId}/workers/scripts/shediao-play`, body: form });
  const subdomain = await cloudflare.request({ method: "POST", path: `/accounts/${accountId}/workers/scripts/shediao-play/subdomain`, body: { enabled: true } });
  const r = upload.result || {};
  return { success: upload.success, errors: upload.errors, id: r.id, etag: r.etag, deployment_id: r.deployment_id, modified_on: r.modified_on, subdomain: subdomain.result || subdomain };
}
""" % (json.dumps(worker), KV_NS)
open(os.path.join(here, 'deploy-code.txt'), 'w', encoding='utf-8').write(deploy)
print('built', len(html), 'bytes html;', len(worker), 'bytes worker; chunks', {k: len(v) for k, v in figfiles.items()}, 'core sprites', sorted(core))
