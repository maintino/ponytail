const { chromium } = require('playwright'), fs = require('fs'), path = require('path')
const sal = process.argv[2], { datos, bloques } = JSON.parse(fs.readFileSync(path.join(sal, 'datos.json')))
const total = Math.floor(bloques.at(-1).fin * 30), N = 4
;(async () => {
  for (const f of fs.readdirSync(sal)) if (/^f\d{5}\.jpg$/.test(f)) fs.unlinkSync(path.join(sal, f))
  const nav = await chromium.launch()
  await Promise.all([...Array(N)].map(async (_, k) => {
    const p = await nav.newPage({ viewport: { width: 1080, height: 1920 } })
    await p.goto('file://' + path.join(__dirname, 'index.html'))
    await p.addScriptTag({ path: path.join(process.argv[3], 'escenas.js') })
    p.on('pageerror', e => { throw e })
    const golpes = await p.evaluate(([d, b]) => preparar(d, b), [datos, bloques])
    if (!k) fs.writeFileSync(path.join(sal, 'golpes.json'), JSON.stringify(golpes))
    for (let i = k; i < total; i += N) {
      await p.evaluate(s => ir(s), i / 30)
      await p.screenshot({ path: path.join(sal, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 95 })
    }
  }))
  await nav.close()
})()
