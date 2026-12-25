// Piezas reutilizables: texturas del juego, bloques, personaje y planeta
import * as T from 'three'
import { feature } from 'topojson-client'
import { geoEquirectangular, geoPath } from 'd3-geo'
export { T }
let semilla = 7
export const R = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const ease = x => 1 - (1 - cl(x)) ** 3
export const suave = x => (x = cl(x)) * x * (3 - 2 * x)
export const mezcla = (a, b, k) => a + (b - a) * k

const imagen = async u => { const i = new Image(); i.src = u; await i.decode(); return i }
const bloque = u => imagen(`/mc/block/${u}.png`)
const textura = c => { const t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter; t.colorSpace = T.SRGBColorSpace; return t }
const PASTO = '#91bd59'
async function lienzo(u, tinte, encima) {
  const c = document.createElement('canvas'); c.width = c.height = 16
  const g = c.getContext('2d')
  for (const [n, color] of encima ? [[u, tinte], [encima, PASTO]] : [[u, tinte]]) {
    const i = await bloque(n), k = document.createElement('canvas'); k.width = k.height = 16
    const h = k.getContext('2d'); h.drawImage(i, 0, 0, 16, 16, 0, 0, 16, 16)
    if (color) {
      h.globalCompositeOperation = 'multiply'; h.fillStyle = color; h.fillRect(0, 0, 16, 16)
      h.globalCompositeOperation = 'destination-in'; h.drawImage(i, 0, 0, 16, 16, 0, 0, 16, 16)
    }
    g.drawImage(k, 0, 0)
  }
  return textura(c)
}
const LISTA = {
  lado: ['grass_block_side', 0, 'grass_block_side_overlay'], cima: ['grass_block_top', PASTO], tierra: ['dirt'], roca: ['stone'], honda: ['deepslate'],
  carbon: ['coal_ore'], hierro: ['iron_ore'], oro: ['gold_ore'], diamante: ['deepslate_diamond_ore'], rubi: ['deepslate_redstone_ore'],
  tronco: ['oak_log'], hoja: ['oak_leaves', '#77ab2f'], tabla: ['oak_planks'], hierba: ['short_grass', PASTO], flor: ['poppy'], antorcha: ['torch'], riel: ['rail'],
  agua: ['water_still', '#3f76e4'], nieve: ['snow'], nether: ['netherrack'], luz: ['glowstone'], acero: ['iron_block'], dorado: ['gold_block'],
  piston: ['piston_top'], pistonLado: ['piston_side'],
}
export const tx = Object.fromEntries(await Promise.all(Object.entries(LISTA).map(async ([k, a]) => [k, await lienzo(...a)])))
export const grietas = await Promise.all([...Array(10).keys()].map(i => lienzo('destroy_stage_' + i)))
// texturas animadas del juego: tiras verticales de cuadros de 16x16
const animadas = []
for (const [k, u, seg] of [['lava', 'lava_still', .1], ['magma', 'magma', .4]]) {
  const i = await bloque(u), n = i.height / 16, t = textura(i); t.repeat.set(1, 1 / n); t.generateMipmaps = false; t.minFilter = T.LinearFilter
  tx[k] = t; animadas.push(s => t.offset.set(0, 1 - ((Math.floor(s / seg) % n) + 1) / n))
}
export const animar = s => animadas.forEach(f => f(s))

const L = (m, o) => new T.MeshLambertMaterial({ map: m, ...o }), B = (m, o) => new T.MeshBasicMaterial({ map: m, ...o })
export const mat = {}
for (const k in tx) mat[k] = ['lava', 'magma', 'luz'].includes(k) ? B(tx[k]) : L(tx[k])
mat.pasto = [L(tx.lado), L(tx.lado), mat.cima, mat.tierra, L(tx.lado), L(tx.lado)]
mat.hoja = L(tx.hoja, { alphaTest: .5, side: T.DoubleSide })
export const cubo = new T.BoxGeometry(1, 1, 1)
const aux = new T.Object3D()
export function colocar(m, i, x, y, z, s = 1) { aux.position.set(x, y, z); aux.scale.setScalar(s); aux.updateMatrix(); m.setMatrixAt(i, aux.matrix) }
/** Dibuja {tipo: [[x,y,z],...]} con una sola malla por tipo */
export function bloques(padre, lista, sombra = true) {
  return Object.fromEntries(Object.entries(lista).map(([k, ps]) => {
    const m = new T.InstancedMesh(cubo, mat[k], ps.length)
    ps.forEach((p, i) => colocar(m, i, ...p)); m.castShadow = m.receiveShadow = sombra; m.frustumCulled = false; padre.add(m)
    return [k, m]
  }))
}
export function caja(padre, w, h, d, material, x, y, z) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), typeof material == 'string' ? new T.MeshBasicMaterial({ color: material }) : material)
  m.position.set(x, y, z); padre.add(m); return m
}
export function planta(padre, k, x, y, z) {
  const m = L(tx[k], { alphaTest: .5, side: T.DoubleSide, emissive: k == 'antorcha' ? '#776655' : '#223311' })
  for (const a of [1, -1]) { const p = new T.Mesh(new T.PlaneGeometry(1, 1), m); p.position.set(x, y, z); p.rotation.y = a * Math.PI / 4; padre.add(p) }
}
export function escena(fondo, cielo = 2, sol = 2.6, dir = [-7, 14, 12]) {
  const e = new T.Scene(); e.background = new T.Color(fondo)
  e.luz = new T.HemisphereLight('#eaf2ff', '#8c7760', cielo); e.add(e.luz)
  const s = e.sol = new T.DirectionalLight('#fff0cf', sol); s.position.set(...dir); s.castShadow = true; s.shadow.mapSize.set(2048, 2048)
  Object.assign(s.shadow.camera, { left: -12, right: 12, top: 14, bottom: -14 }); s.shadow.bias = -.0006; e.add(s, s.target)
  return e
}
export const camara = (fov = 45) => new T.PerspectiveCamera(fov, 1080 / 1920, .1, 500)

// ---- personaje: modelo del juego, brazos finos, 1 píxel = 1/16 de bloque
const piel = textura(await imagen('/skin.png')), pielB = L(piel), pielC = L(piel, { alphaTest: .5, side: T.DoubleSide })
const itemPico = await (async () => {
  const c = document.createElement('canvas'); c.width = c.height = 16
  const g = c.getContext('2d'); g.drawImage(await imagen('/mc/item/diamond_pickaxe.png'), 0, 0); return g.getImageData(0, 0, 16, 16).data
})()
export function jugador(padre, conPico = true) {
  const g = new T.Group(); g.scale.setScalar(.9375 / 16); padre.add(g)
  const pieza = (o, w, h, d, u, v, infla, cy) => {
    const geo = new T.BoxGeometry(w + infla, h + infla, d + infla), uv = geo.attributes.uv
    ;[[u + d + w, v + d, d, h], [u, v + d, d, h], [u + d, v, w, d], [u + d + w, v, w, d], [u + d, v + d, w, h], [u + 2 * d + w, v + d, w, h]].forEach(([a, b, c, e], f) =>
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([p, q], i) => uv.setXY(f * 4 + i, (a + p * c) / 64, 1 - (b + q * e) / 64)))
    const m = new T.Mesh(geo, infla ? pielC : pielB); m.position.y = cy; m.castShadow = m.receiveShadow = true; o.add(m)
  }
  const parte = (x, y, cy, w, h, d, u, v, u2, v2) => { const o = new T.Group(); o.position.set(x, y, 0); g.add(o); pieza(o, w, h, d, u, v, 0, cy); pieza(o, w, h, d, u2, v2, .5, cy); return o }
  const j = {
    g, cab: parte(0, 24, 4, 8, 8, 8, 0, 0, 32, 0), cuerpo: parte(0, 24, -6, 8, 12, 4, 16, 16, 16, 32),
    bd: parte(-5.5, 22, -4, 3, 12, 4, 40, 16, 40, 32), bi: parte(5.5, 22, -4, 3, 12, 4, 32, 48, 48, 48),
    pd: parte(-2, 12, -6, 4, 12, 4, 0, 16, 0, 32), pi: parte(2, 12, -6, 4, 12, 4, 16, 48, 0, 48),
  }
  if (conPico) {
    const p = j.pico = new T.Group(); p.position.set(0, -9, 1); p.rotation.x = .35; j.bd.add(p)
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const i = (y * 16 + x) * 4; if (itemPico[i + 3] < 99) continue
      const m = new T.Mesh(cubo, new T.MeshLambertMaterial({ color: new T.Color().setRGB(itemPico[i] / 255, itemPico[i + 1] / 255, itemPico[i + 2] / 255, T.SRGBColorSpace) }))
      m.position.set(0, (12 - y) * .95, (x - 3) * .95); m.scale.setScalar(.95); m.castShadow = true; p.add(m)
    }
  }
  /** golpe: 0 a 1 entre un golpe de pico y el siguiente */
  j.cavar = (t, golpe) => {
    j.bd.rotation.set(-2.5 * Math.sin((1 - golpe) * Math.PI / 1.15) - .55, 0, -.22); j.bi.rotation.set(Math.sin(t * 14) * .35, 0, .05)
    j.pd.rotation.x = -.12; j.pi.rotation.x = .12; j.cab.rotation.set(.3, Math.sin(t * 2.4) * .2 - .15, 0); g.rotation.set(0, .42 + Math.sin(t * 3) * .08, 0)
  }
  j.quieto = t => {
    j.bd.rotation.set(-.25 + Math.sin(t * 2) * .05, 0, -.08); j.bi.rotation.set(.05 - Math.sin(t * 2) * .05, 0, .08)
    j.pd.rotation.x = j.pi.rotation.x = 0; j.cab.rotation.set(.05, Math.sin(t * 1.7) * .45, 0); g.rotation.set(0, .3, 0)
  }
  j.caer = (t, v = 1) => {
    j.bd.rotation.set(-2.7 + Math.sin(t * 17) * .25 * v, 0, -.5); j.bi.rotation.set(-2.7 - Math.sin(t * 15) * .25 * v, 0, .5)
    j.pd.rotation.x = Math.sin(t * 12) * .5 * v; j.pi.rotation.x = -j.pd.rotation.x; j.cab.rotation.set(-.2, 0, 0)
  }
  return j
}

// ---- planeta de bloques; RR = radio, dentro(x,y,z) decide qué parte se conserva
const mapa = await (async () => {
  const c = document.createElement('canvas'); c.width = 180; c.height = 90
  const g = c.getContext('2d', { willReadFrequently: true }), d = await (await fetch('/node_modules/world-atlas/land-110m.json')).json()
  geoPath(geoEquirectangular().scale(180 / (2 * Math.PI)).translate([90, 45]), g)(feature(d, d.objects.land)); g.fill()
  return g.getImageData(0, 0, 180, 90).data
})()
export function planeta(padre, RR, queda = () => true) {
  const f = RR / 15, dentro = (x, y, z) => x * x + y * y + z * z <= (RR + .3) ** 2 && queda(x, y, z), lista = {}
  for (let x = -RR; x <= RR; x++) for (let y = -RR; y <= RR; y++) for (let z = -RR; z <= RR; z++) {
    if (!dentro(x, y, z) || [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(d => dentro(x + d[0], y + d[1], z + d[2]))) continue
    const q = Math.hypot(x, y, z); let k
    if (q > RR - .75) {
      const la = Math.asin(cl(y / q, -1, 1)) * 180 / Math.PI, lo = ((Math.atan2(x, z) * 180 / Math.PI + 930) % 360) - 180
      k = Math.abs(la) > 76 ? 'nieve' : mapa[(Math.min(89, (90 - la) / 2 | 0) * 180 + Math.min(179, (lo + 180) / 2 | 0)) * 4 + 3] > 100 ? 'cima' : 'agua'
    } else k = q > RR - 1.8 ? 'roca' : q > 8.2 * f ? 'nether' : q > 2.9 * f ? 'lava' : 'acero'   // radios reales: 6371, 3480 y 1220 km
    ;(lista[k] ??= []).push([x, y, z])
  }
  const g = new T.Group(); padre.add(g); bloques(g, lista, false); return g
}
export function estrellas(e) {
  for (let i = 0; i < 260; i++) { const s = .15 + R() * .4; caja(e, s, s, s, R() < .2 ? '#ffd98a' : '#ffffff', (R() - .5) * 120, (R() - .5) * 190, -55 - R() * 20) }
}
