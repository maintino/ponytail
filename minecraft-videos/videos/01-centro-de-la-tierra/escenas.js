import { T, R, cl, ease, suave, mezcla, tx, mat, grietas, cubo, colocar, bloques, caja, planta, escena, camara, jugador, planeta, estrellas } from '/motor.js'

const km = n => '↓ ' + (n < 100 ? n.toFixed(1) : Math.round(n).toLocaleString('en-US')) + ' km'
const CIELO = new T.Color('#8ab4ff'), CUEVA = new T.Color('#15131f')

export default D => {
  const B = Object.fromEntries(D.bloques.map(b => [b.id, b])), sonidos = [], son = (t, tipo) => sonidos.push({ t: +t.toFixed(3), tipo })
  for (const id of ['uno', 'manto', 'hierro', 'nucleo', 'centro', 'tunel']) son(B[id].t - .25, 'paso')

  // ================= pozo: superficie, mina y récord en un solo corte del suelo
  const S = escena(CIELO), cS = camara()
  // golpes: cada uno rompe una fila; al llegar a la galería el personaje cae 3 filas
  const golpes = [], fin1 = B.inicio.fin - 1.1, fin2 = B.pozo.frases[1] - .2
  let p = .15, fila = 0
  while (p < fin1) { golpes.push({ t: p, fila, cae: fila + 1 }); fila++; p += p < B.inicio.frases[1] ? .42 : Math.max(.17, .4 - (p - B.inicio.frases[1]) * .09) }
  const techo = fila; golpes.at(-1).cae = fila += 3
  p = B.pozo.t + .1
  while (p < fin2) { golpes.push({ t: p, fila, cae: fila + 1 }); fila++; p += Math.max(.1, .34 - (p - B.pozo.t) * .1) }
  golpes.forEach(g => son(g.t, 'pico')); son(golpes[techo - 1].t + .3, 'caida')
  for (let q = B.pozo.frases[1]; q < B.pozo.fin - .3; q += .45) son(q + .22, 'metal')
  const fondo = fila, N = fila + 16, lista = {}, poner = (k, ...q) => (lista[k] ??= []).push(q)
  const tipo = y => y == 0 ? 'pasto' : y > -4 ? 'tierra' : y > -(techo + 6) ? 'roca' : 'honda'
  for (let y = 0; y > -N; y--) for (let x = -8; x <= 8; x++) for (let z = -5; z <= 0; z++) {
    if (Math.abs(x) <= 1 && z > -2 && -y < fondo) continue
    if (z > -3 && -y >= techo && -y < techo + 3) continue                       // galería de la mina
    const q = R(), k = tipo(y)
    if (-y > fondo - 5 && q < .3) poner('magma', x, y, z)
    else poner(k == 'roca' ? (q < .045 ? 'carbon' : q < .08 ? 'hierro' : q < .11 ? 'oro' : k) : k == 'honda' ? (q < .045 ? 'rubi' : q < .085 ? 'diamante' : k) : k, x, y, z)
  }
  for (const [x, z] of [[-5, -3], [5, -4]]) {
    for (let y = 1; y < 5; y++) poner('tronco', x, y, z)
    for (let a = -2; a < 3; a++) for (let b = -1; b < 2; b++) for (let h = 5; h < 8; h++) if (Math.abs(a) + Math.abs(b) + h - 5 < 4) poner('hoja', x + a, h, z + b)
  }
  bloques(S, lista)
  for (let i = 0; i < 34; i++) { const x = (R() * 17 | 0) - 8, z = -(R() * 5 | 0) - 1; if (Math.abs(x) > 1 || z <= -3) planta(S, R() < .16 ? 'flor' : 'hierba', x, 1, z) }
  for (const [x, y, w] of [[-13, 15, 9], [9, 18, 12], [-3, 22, 10]]) caja(S, w, 1.2, 5, '#ffffff', x, y, -24)
  const piso = -(techo + 2)
  for (const x of [-6, -3, 3, 6]) { caja(S, .3, 3, .3, mat.tabla, x, piso + 1, -2.3); planta(S, 'antorcha', x + .5, piso + 1, -2.3) }
  caja(S, 17, .3, .4, mat.tabla, 0, piso + 2.35, -2.3)
  const riel = new T.MeshLambertMaterial({ map: tx.riel, alphaTest: .5 })
  for (let x = -8; x <= 8; x++) if (Math.abs(x) > 1) { const m = new T.Mesh(new T.PlaneGeometry(1, 1), riel); m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.set(x, piso - .48, -1); S.add(m) }
  const luzMina = new T.PointLight('#ffb45e', 40, 14, 1.4); luzMina.position.set(-3, piso + 1.5, .5); S.add(luzMina)
  const frente = new T.PointLight('#ffe3b8', 0, 13, 1.3); S.add(frente)
  golpes.forEach(g => {
    g.g = new T.Group(); S.add(g.g); g.trozos = []
    const k = tipo(-g.fila)
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 0; z++) { const m = new T.Mesh(cubo, mat[k]); m.position.set(x, -g.fila, z); m.castShadow = m.receiveShadow = true; g.g.add(m) }
    const mt = (k == 'pasto' ? mat.tierra : mat[k]).clone(); mt.map = mt.map.clone(); mt.map.repeat.set(.25, .25); mt.map.offset.set(.25, .5)
    for (let j = 0; j < 14; j++) { const m = new T.Mesh(cubo, mt); m.userData = { x: (R() - .5) * 2.6, vx: (R() - .5) * 7, vy: 3 + R() * 5, vz: R() * 4, s: .08 + R() * .13 }; S.add(m); g.trozos.push(m) }
  })
  const mg = new T.MeshBasicMaterial({ map: grietas[0], transparent: true, polygonOffset: true, polygonOffsetFactor: -1, blending: T.MultiplyBlending, premultipliedAlpha: true })
  const rotas = [-1, 0, 1].map(x => { const m = new T.Mesh(new T.BoxGeometry(1.004, 1.004, 1.004), mg); m.position.x = x; S.add(m); return m })
  const jS = jugador(S), chispa = new T.PointLight('#fff', 0, 5)
  S.add(chispa)
  const pozo = ({ t, f, b, df }) => {
    const n = golpes.filter(g => g.t <= t).length, g = golpes[n - 1], sig = golpes[n], antes = golpes[n - 2]?.cae ?? 0
    const alto = g ? g.cae - antes : 0, y = .5 - (g ? antes + alto * cl((t - g.t) / (alto > 1 ? .42 : .09)) ** 2 : 0)
    golpes.forEach(q => {
      const a = t - q.t; q.g.visible = a < 0
      q.trozos.forEach(m => { const u = m.userData; if (m.visible = a >= 0 && a < .55) { m.position.set(u.x + u.vx * a, -q.fila + u.vy * a - 11 * a * a, .4 + u.vz * a); m.rotation.set(a * 9, a * 7, 0); m.scale.setScalar(u.s * (1 - a / .6)) } })
    })
    const cavando = sig && sig.t - (g?.t ?? 0) < .6, atorado = b.id == 'pozo' && f == 1 && df > -.1
    jS.g.position.set(0, y, -.35)
    let av = 0
    if (atorado) { const c = (df % .45) / .45; jS.cavar(t, cl(c * 2 - .0)); av = .35 + .1 * Math.sin(df * 9) }
    else if (cavando) { const h = Math.min(.3, sig.t - (g?.t ?? 0)); jS.cavar(t, 1 - cl((sig.t - t) / h)); av = cl((t - (g?.t ?? 0)) / (sig.t - (g?.t ?? 0))) }
    else jS.quieto(t)
    mg.map = grietas[Math.min(9, av * 10 | 0)]; rotas.forEach(m => { m.visible = av > 0; m.position.y = -(sig?.fila ?? fondo) })
    const prof = cl(-y / 9), tiembla = atorado ? Math.sin(df * 60) * .05 * cl(1 - (df % .45) * 4) : g ? Math.exp(-(t - g.t) * 22) * .09 : 0
    S.background.lerpColors(CIELO, CUEVA, prof); S.luz.intensity = 2 - prof * 1.05; S.sol.intensity = 2.6 - prof * 1.6
    S.sol.position.set(-7, y + 13, 12); S.sol.target.position.set(0, y, 0); frente.intensity = prof * 30; frente.position.set(.4, y + 3, 2.6)
    const lejos = b.id == 'mina' ? 1.6 * suave(df / 1) : b.id == 'pozo' ? 1.6 * (1 - suave((t - b.t) / .8)) : 0
    cS.position.set(Math.sin(t * .7) * 1.4 + tiembla, y + 3 - prof * 1.1, 11.9 - ease(t / 1.6) * 1.5 + lejos); cS.lookAt(tiembla, y + 1.1 - prof * .35, 0)
    const meta = golpes[techo - 1].t, d = b.id == 'pozo' ? (f ? 12.2 : mezcla(3.9, 12.2, cl((t - b.t) / (fin2 - b.t)))) : 3.9 * cl(t / meta) ** 1.3
    const hud = t < B.inicio.frases[1] ? '' : km(d) + (b.id == 'mina' ? `<br><b>${Math.round(mezcla(15, 66, ease(df / 1.4)))} °C</b>` : atorado ? `<br><b>${Math.round(mezcla(66, 180, ease(df / 1.4)))} °C</b>` : '')
    const calor = atorado ? .16 + .08 * Math.sin(df * 7) : b.id == 'mina' ? .1 : 0
    return { e: S, c: cS, hud, velo: calor ? `radial-gradient(transparent 35%,rgba(255,60,20,${calor * 2.2}))` : '' }
  }

  // ================= la Tierra cortada: cuánto llevas
  const E = escena('#0d1030', 2.1, 2.4, [14, 22, 20]), cE = camara(40); estrellas(E)
  const PE = planeta(E, 15, (x, y, z) => !(x > 0 && z > 0)), marca = caja(PE, .7, .7, .7, '#ff4b3e', .7, 15.2, .7)
  const guia = [...Array(17).keys()].map(i => caja(PE, .35, .5, .35, '#ffffff', .9, 14 - i * .85, .9))
  const uno = ({ dt, u }) => {
    const e = suave(dt / 1.7)
    PE.rotation.y = -.3 - dt * .06; cE.position.set(mezcla(2, 0, e), 22 + 4 * (1 - e), mezcla(14, 88, e)); cE.lookAt(0, mezcla(14, 3, e), 0)
    marca.scale.setScalar(1 + Math.abs(Math.sin(dt * 6)) * .6); guia.forEach((m, i) => m.visible = dt > 1.8 + i * .05)
    return { e: E, c: cE, marcas: [[marca, 'Tú: 12 km', '#ff6b5e', 210, -95], dt > 2.6 && [guia[16], 'Centro: 6,371 km', '#ffd23f', 0, 45]] }
  }

  // ================= manto: primero lava (falso), después roca que fluye
  const M = escena('#2a0d0a', 1.7, 1.6), cM = camara(), AN = 15, AL = 26, celdas = []
  for (let x = 0; x < AN; x++) for (let y = 0; y < AL; y++) for (let z = 0; z < 3; z++) celdas.push([x - 7, y - AL / 2, -z])
  const capa = k => { const m = new T.InstancedMesh(cubo, mat[k], celdas.length); m.frustumCulled = false; m.receiveShadow = true; M.add(m); return m }
  const mLava = capa('lava'), mNether = capa('nether'), mMagma = capa('magma'), jM = jugador(M, false), luzM = new T.PointLight('#ffb070', 40, 16, 1.3); M.add(luzM)
  const azar = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }
  const manto = ({ t, dt, f, df }) => {
    const baja = dt * 5.5, fr = baja % 1, base = Math.floor(baja), falso = f == 0
    celdas.forEach(([x, y, z], i) => {
      const fil = y - base, hueco = Math.abs(x) <= 1 && z > -2, vaiven = falso ? 0 : Math.sin(x * .55 + t * 1.6) * .32, px = falso ? 0 : Math.cos(fil * .4 + t * 1.6) * .22
      const k = hueco ? null : falso ? mLava : azar(x + z * 31, fil) < .09 ? mMagma : mNether
      for (const m of [mLava, mNether, mMagma]) colocar(m, i, x + px, y + fr + vaiven, z, m == k ? 1 : 0)
    })
    for (const m of [mLava, mNether, mMagma]) m.instanceMatrix.needsUpdate = true
    jM.g.position.set(Math.sin(t * 2) * .2, Math.sin(t * 3) * .15 - 1, -.35); jM.caer(t); jM.g.rotation.set(-.15, .35 + Math.sin(t * 1.3) * .4, 0); luzM.position.set(0, 2, 4)
    cM.position.set(Math.sin(t * .6) * .8, .6, 11); cM.lookAt(0, -.4, 0)
    const golpe = falso ? 0 : Math.exp(-df * 6)
    return { e: M, c: cM, hud: km(mezcla(12, 2900, suave(dt / (B.manto.fin - B.manto.t)))), velo: golpe > .03 ? `rgba(255,255,255,${golpe * .7})` : '',
      marcas: falso && df > 2.2 ? [[new T.Vector3(0, -3.2, 1), '¡FALSO!', '#ffffff', 0, 0]] : [] }
  }
  son(B.manto.frases[1], 'golpe')

  // ================= núcleo externo: océano de hierro y escudo magnético
  const O = escena('#3a0f06', 1.5, 1.2), cO = camara(50), olas = []
  O.fog = new T.Fog('#7a2408', 16, 42)
  for (let x = -13; x <= 13; x++) for (let z = -32; z <= 8; z++) olas.push([x, z])
  const mar = new T.InstancedMesh(cubo, mat.lava, olas.length); mar.frustumCulled = false; O.add(mar)
  const techoO = {}; for (let x = -13; x <= 13; x++) for (let z = -32; z <= 0; z++) for (let h = 0; h < 1 + azar(x, z) * 4; h++) (techoO[azar(z, x + h) < .15 ? 'magma' : 'nether'] ??= []).push([x, 13 - h, z])
  bloques(O, techoO, false)
  const balsa = new T.Group(); O.add(balsa); for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) caja(balsa, 1, .5, 1, mat.acero, x, 0, z)
  const jO = jugador(balsa); jO.g.position.y = .25; const luzO = new T.PointLight('#ff9a40', 60, 20, 1.2); luzO.position.set(0, 1, 5); O.add(luzO)
  const ola = (x, z, t) => Math.sin(x * .5 + t * 2.1) * .45 + Math.sin(z * .45 - t * 1.6) * .5

  const F = escena('#0d1030', 2, 2.6, [-30, 10, 18]), cF = camara(40); estrellas(F)
  const PF = planeta(F, 9), sol = new T.Group(); F.add(sol); bloques(sol, { luz: [[0, 0, 0, 9]] }, false); sol.position.set(-19, 13, -14)
  const lineas = []
  for (const L of [15, 19, 23]) for (const lado of [0, 1, 2, 3]) for (let i = 0; i <= 34; i++) {
    const la = mezcla(-1.25, 1.25, i / 34), q = L * Math.cos(la) ** 2; if (q < 9.6) continue
    const an = lado * Math.PI / 2 + .5; lineas.push([caja(F, .55, .55, .55, '#5fd0ff', q * Math.cos(la) * Math.cos(an), q * Math.sin(la), q * Math.cos(la) * Math.sin(an)), i])
  }
  const viento = [...Array(70)].map(() => ({ m: caja(F, .8, .25, .25, '#ffd23f', 0, 0, 0), y: (R() - .5) * 26, z: (R() - .5) * 14 + 4, d: R() }))
  const hierro = ({ t, dt, f, df, uf }) => {
    if (!f) {
      olas.forEach(([x, z], i) => colocar(mar, i, x, ola(x, z, t) - 1.5, z)); mar.instanceMatrix.needsUpdate = true
      balsa.position.set(0, ola(0, 0, t) - .85, 0); balsa.rotation.set(Math.sin(t * 1.6) * .12, 0, Math.cos(t * 2.1) * .12); jO.quieto(t)
      cO.position.set(Math.sin(t * .5) * 2, 3.4 - ease(dt / 1.5) * .6, 10 - dt * .25); cO.lookAt(0, -.4, 0)
      return { e: O, c: cO, hud: km(mezcla(2900, 5150, suave((dt - 1.6) / 2.6))) }
    }
    PF.rotation.y = df * .35 - 1; sol.rotation.y = df * .2
    lineas.forEach(([m, i]) => { m.visible = df > .25 + i * .018; m.scale.setScalar(.75 + .45 * Math.sin(i * .6 - t * 7)) })
    viento.forEach(v => { const k = (v.d + t * .42) % 1, x = -30 + k * 50, r = Math.hypot(v.y, v.z), cerca = cl((x + 21) / 13), empuja = cerca * Math.max(0, 17 - r); v.m.position.set(x, v.y + Math.sign(v.y || 1) * empuja * .9, v.z); v.m.rotation.z = Math.sign(v.y) * cerca * .7; v.m.visible = k < .97 })
    cF.position.set(Math.sin(df * .15) * 6, 6, 84 - ease(df / 1.2) * 6); cF.lookAt(0, 1, 0)
    return { e: F, c: cF, marcas: [[sol, 'Sol', '#ffd23f', 0, 110], df > 1 && [new T.Vector3(0, -16, 0), 'Campo magnético', '#5fd0ff', 0, 0]] }
  }

  // ================= núcleo interno
  const Q = escena('#1b0805', 1.9, 2.4, [6, 14, 16]), cQ = camara(42), bola = (k, r) => {
    const g = new T.Group(), l = []; for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) { const d = Math.hypot(x, y, z); if (d <= r + .3 && d > r - 1.3) l.push([x, y, z]) }
    bloques(g, { [k]: l }, false); Q.add(g); return g
  }
  mat.ardiente = mat.acero.clone(); mat.ardiente.color.set('#ffb98a')
  const nuc = bola('ardiente', 6), solQ = bola('luz', 6), brillo = new T.PointLight('#ff7a30', 900, 60, 1.6); Q.add(brillo)
  const jQ = jugador(Q, false); jQ.g.scale.multiplyScalar(2)
  const pistones = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => {
    const g = new T.Group(); Q.add(g); caja(g, 5, 1.2, 5, mat.piston, 0, 0, 0); caja(g, 1.6, 5, 1.6, mat.tabla, 0, 3, 0); caja(g, 5, 5, 5, [mat.pistonLado, mat.pistonLado, mat.piston, mat.piston, mat.pistonLado, mat.pistonLado], 0, 8, 0)
    g.rotation.z = Math.atan2(-x, y); return { g, x, y }
  })
  for (let q = B.nucleo.frases[1] + .5; q < B.nucleo.fin - .4; q += .9) son(q, 'golpe')
  const nucleo = ({ t, f, df, uf }) => {
    const k = f ? 0 : suave((df - 3) / 1), ap = f ? Math.max(0, Math.cos((df - .5) / .9 * 2 * Math.PI)) ** 6 * cl((df - .1) * 3) : 0
    nuc.rotation.set(.2, t * .35, 0); solQ.rotation.set(.1, -t * .25, 0); solQ.visible = !f && k > 0
    nuc.position.set(f ? 0 : mezcla(0, -4.5, k), f ? 0 : mezcla(-3.5, 1.5, k), 0); solQ.position.set(mezcla(22, 4.5, k), 1.5, 0); nuc.scale.setScalar((f ? 1 : mezcla(1, .66, k)) * (1 - ap * .07)); solQ.scale.setScalar(.66)
    brillo.position.set(5, nuc.position.y + 4, 13); brillo.intensity = 700 + 250 * Math.sin(t * 5)
    jQ.g.visible = !f && k < .5; jQ.g.position.set(0, 2.8, 0); jQ.quieto(t)
    pistones.forEach(({ g, x, y }) => { g.visible = f == 1; const d = 7.1 + (1 - ap) * 2.2 + 10 * (1 - ease(df / .4)); g.position.set(x * d, y * d, 0) })
    const s = ap * Math.sin(t * 70) * .12
    cQ.position.set(Math.sin(t * .4) * 3 + s, 3 + s, f ? 48 : 43); cQ.lookAt(s, f ? -1 : 1, 0)
    return { e: Q, c: cQ, marcas: f ? [df > 2.2 && [new T.Vector3(0, 0, 7), 'x 3,000,000', '#ffd23f', 0, -40]] : k > .6 ? [[nuc, 'Núcleo: 5,200°', '#ffb98a', 0, 275], [solQ, 'Sol: 5,500°', '#ffd23f', 0, 275]] : [] }
  }

  // ================= centro: sin peso
  const Z = escena('#240c05', .75, .7, [3, 8, 12]), cZ = camara(), pared = {}
  for (let x = -9; x <= 9; x++) for (let y = -13; y <= 13; y++) for (let z = -8; z <= 2; z++) { const d = Math.hypot(x, y * .72, z); if (d > 6 && d < 8.6) (pared[azar(x + z * 17, y) < .16 ? 'luz' : azar(y, x + z * 7) < .12 ? 'dorado' : 'acero'] ??= []).push([x, y, z]) }
  bloques(Z, pared, false); const luzZ = new T.PointLight('#ff9a55', 22, 30, 1.2); luzZ.position.set(0, 1, 6); Z.add(luzZ)
  const jZ = jugador(Z); jZ.g.scale.multiplyScalar(1.5)
  const flota = ['tierra', 'roca', 'dorado', 'tronco', 'pasto', 'diamante', 'tabla', 'acero'].map((k, i) => { const m = new T.Mesh(cubo, mat[k]); m.scale.setScalar(.55); m.castShadow = true; Z.add(m); return { m, a: i * .785, r: 2.7 + (i % 3) * .7, v: .3 + (i % 4) * .1 } })
  const centro = ({ t, dt, u }) => {
    const frena = ease(dt / 1.6), giro = new T.Group()
    jZ.caer(t * .22, .7); jZ.g.rotation.set(Math.sin(dt * .9) * .3, Math.sin(dt * .6) * .6, dt * .5 - .4); const up = new T.Vector3(0, -1.5, 0).applyEuler(jZ.g.rotation); jZ.g.position.set(up.x, up.y + 7 * (1 - frena) + Math.sin(t * 1.3) * .2, 0)
    flota.forEach(o => { o.m.position.set(Math.cos(o.a + t * o.v) * o.r * .85, Math.sin(o.a + t * o.v) * o.r * 1.25, Math.sin(o.a * 3 + t * .4) * 1.3); o.m.rotation.set(t * o.v * 2, t * o.v * 1.4, 0) })
    cZ.position.set(Math.sin(t * .3) * 1.2, .4, 11.5); cZ.lookAt(0, 0, 0)
    return { e: Z, c: cZ, hud: km(6371) + `<br><b>${Math.round(60 * (1 - suave(dt / 3.2)))} kg</b>` }
  }

  // ================= túnel de lado a lado
  const H = escena('#0d1030', 2.2, 2.2, [10, 16, 24]), cH = camara(40); estrellas(H)
  planeta(H, 15, (x, y, z) => z <= 0 && !(Math.abs(x) <= 1 && z > -3)); const jH = jugador(H, false); jH.g.scale.multiplyScalar(1.7)
  const vuelta = B.tunel.fin - .55; son(vuelta, 'paso')
  const tunel = x => {
    const { t, dt, f, df } = x
    if (t > vuelta) return pozo({ ...x, t: (t - vuelta) * .2, b: B.inicio, f: 0, df: 0 })        // enlaza con el inicio para que se repita
    const dura = B.tunel.frases[1] - B.tunel.t - .2, fase = f ? Math.PI + (df + .2) * 3.1 : Math.PI * cl(dt / dura), y = Math.cos(fase) * 15.5
    jH.g.position.set(0, y - 1.5, -.6); jH.caer(t); jH.g.rotation.set(0, .3, Math.sin(fase) * .25)
    cH.position.set(Math.sin(t * .4) * 4, 3, 90 - ease(dt / 1.5) * 4); cH.lookAt(0, 3, 0)
    return { e: H, c: cH, marcas: f ? [] : [[new T.Vector3(0, -17.5, 0), `${Math.round(38 * cl(dt / dura))} min`, '#ffd23f', 0, 0]] }
  }
  return { inicio: pozo, mina: pozo, pozo, uno, manto, hierro, nucleo, centro, tunel, sonidos: sonidos.sort((a, b) => a.t - b.t) }
}
