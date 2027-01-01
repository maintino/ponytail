// Números de la hoja Resumen del archivo de ejemplo (plantillas/ventas-inventario/resumen.png)
window.escenas=()=>{
 const caja=(t,f)=>`<div class="h"><div class="b">${t}</div>${f}</div>`, entero=n=>'$'+Math.round(n).toLocaleString('es-MX')
 const aviso=si=>`<span class="p ${si?'pc':'ok'}">${si?'Hay que pedir':'Bien'}</span>`
 return [
  t=>caja('Hay que pedir',[['Termo 500 ml',13],['Galletas de nuez',20],['Té de manzanilla',23]].map(([a,n],i)=>`<div style="opacity:${i?ent(t,i*.3):1}">${fila(a,'Quedan '+n)}</div>`).join('')),
  (t,d)=>caja('Ventas',[['Producto','Galletas de nuez'],['Cantidad','1']].map(([a,b],i)=>fila(a,b.slice(0,Math.round(b.length*ent(t,.5+i*d*.25,.5)))||'&nbsp;','am')).join(''))+'<div style="height:40px"></div>'+caja('Productos',fila('Galletas de nuez','Quedan '+(t>d*.7?20:21),'t')),
  (t,d)=>caja('Galletas de nuez',fila('Quedan',t>d*.55?20:21)+fila('Tu mínimo',20,'am')+fila('Estado',aviso(t>d*.55))),
  (t,d)=>caja('Diciembre 2026',fila('Ventas del mes',entero(7465*ent(t,0,.9)))+fila('Ganancia estimada',entero(3322*ent(t,d*.25,.9))))+'<div style="height:40px"></div>'+`<div style="opacity:${ent(t,d*.6)}">`+caja('Lo más vendido',[['Café molido 500 g',2430],['Galletas de avena',1575],['Café en grano 1 kg',1494]].map(([a,n])=>fila(a,entero(n))).join(''))+'</div>',
  cierre('Plantilla de ventas e inventario','Con tus productos ya cargados')]
}
