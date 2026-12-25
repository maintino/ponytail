// Dibuja el video. Uso: node render.mjs VIDEO TEXTURAS SKIN.png SALIDA [segundo,segundo]  (con segundos: solo capturas)
import http from 'node:http'
import { readFile, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import path from 'node:path'
const { chromium } = createRequire('/')('playwright'), [, , video, mc, skin, out, caps] = process.argv, FPS = 30, N = 4
const tipo = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' }
const raices = { '/video/': video, '/mc/': mc, '/salida/': out }
const srv = http.createServer(async (q, s) => {
  const u = path.posix.normalize(new URL(q.url, 'http://x').pathname), r = Object.keys(raices).find(k => u.startsWith(k))
  const f = u == '/skin.png' ? skin : r ? path.join(raices[r], u.slice(r.length)) : path.join(import.meta.dirname, u)
  try { const d = await readFile(f); s.setHeader('content-type', tipo[path.extname(f)] ?? 'application/octet-stream'); s.end(d) } catch { console.error('falta', u); s.statusCode = 404; s.end() }
}).listen(0, '127.0.0.1')
await once(srv, 'listening')
const abrir = async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1080, height: 1920 } })
  p.on('pageerror', e => { console.error(e); process.exit(1) }); p.on('console', m => m.type() == 'error' && console.error(m.text()))
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForFunction('window.listo', null, { timeout: 90000 }); return { b, p }
}
const ps = await Promise.all(Array.from({ length: caps ? 2 : N }, abrir)), t0 = Date.now()   // un navegador por trabajador: comparten mejor la CPU
const foto = async ({ p }, t, o) => { await p.evaluate(t => pinta(t), t); return p.screenshot(o) }
await writeFile(`${out}/sonidos.json`, JSON.stringify(await ps[0].p.evaluate('sonidos')))
if (caps) { const ts = caps.split(','); await Promise.all(ps.map(async (p, i) => { for (let k = i; k < ts.length; k += ps.length) await foto(p, +ts[k], { path: `${out}/c-${String(k).padStart(2, '0')}.png` }) })) }
else {
  const n = Math.floor(await ps[0].p.evaluate('total') * FPS)
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', FPS, '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', `${out}/mudo.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] })
  for (let i = 0; i < n; i += N) {
    for (const f of await Promise.all(ps.slice(0, n - i).map((p, j) => foto(p, (i + j) / FPS, { type: 'jpeg', quality: 93 })))) if (!ff.stdin.write(f)) await once(ff.stdin, 'drain')
    if (i % 300 == 0) console.log(`${i}/${n}`, Math.round((Date.now() - t0) / 1000) + ' s')
  }
  ff.stdin.end(); const [c] = await once(ff, 'close'); if (c) process.exit(c)
}
console.log('listo en', (Date.now() - t0) / 1000, 's'); await Promise.all(ps.map(({ b }) => b.close())); srv.close()
