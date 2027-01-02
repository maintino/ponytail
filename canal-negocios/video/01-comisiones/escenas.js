// golpes: palabras del guion en las que pasa algo; ver(t, g) recibe el segundo de la escena y el segundo de cada golpe
window.escenas=({vendedores:V,total,venta,pendiente,periodo})=>{
 const A=V[0], campo=(t,a,n,x)=>fila(n,gol(t,a,x)||'&nbsp;','am')
 return [
  {golpes:['toca','Excel','calculó'],ver:(t,g)=>caja('Total a pagar',V.map((v,i)=>fila(v.nombre,t<g[1]?`<span style="display:inline-block;color:#b45309;transform:rotate(${Math.sin(t*22+i)*9}deg)">$ ?</span>`:$(v.total*ent(t,g[1]+i*.07,.5)))).join('')+fila('Total',gol(t,g[2],$(total))||'&nbsp;','t'))},
  {golpes:['venta','quién','cuándo','pagaron'],ver:(t,g)=>caja('Ventas',campo(t,g[0],'Importe',$(venta.importe))+campo(t,g[1],'Vendedor',venta.vendedor)+campo(t,g[2],'Fecha de cobro',venta.cobro)+fila('Aviso',gol(t,g[3],'<span class="p ok">Cobrada</span>')||'&nbsp;','t'))},
  {golpes:['cobrado','porcentaje','bono','meta'],ver:(t,g)=>caja(A.nombre,fila('Cobró en el mes',gol(t,g[0],$(A.ventas)))+fila('Le toca',gol(t,g[1],`<span class="p ok">${(A.pct*100).toFixed(0)}%</span>`))+fila('Comisión',gol(t,g[1]+.3,$(A.comision)))+fila('Bono',gol(t,g[2],'+ '+$(A.bono)))+fila('Total a pagar',gol(t,g[3],$(A.total))||'&nbsp;','t'))},
  {golpes:['debe','cobrar'],ver:(t,g)=>caja('Ventas',pendiente.map(v=>{const p=v.aviso!='Cobrada',f=p?rebote(t,g[1]):ent(t,g[1])
   return `<div style="position:relative;z-index:${p?1:0};opacity:${p?1:1-.6*f};transform:scale(${p?1+.02*f:1}) translateX(${p&&t>g[0]?Math.sin((t-g[0])*45)*14*Math.exp(-(t-g[0])*5):0}px)">${fila(`${v.vendedor}<br><small>${$(v.importe)}</small>`,`<span class="p ${p?'pc':'ok'}">${v.aviso}</span>`)}</div>`}).join(''))},
  {golpes:['recibo','comisión','bono'],ver:(t,g)=>`<div style="clip-path:inset(0 -60px calc(${(1-ent(t,g[0]-.15,.8))*100}% - 100px) -60px)">`+caja('Recibo de comisión · '+periodo,fila('Vendedor',A.nombre)+fila('Ventas cobradas',$(A.ventas))+fila('Comisión',gol(t,g[1],$(A.comision)))+fila('Bono por meta',gol(t,g[2],$(A.bono)))+fila('Total a pagar',gol(t,g[2]+.3,$(A.total))||'&nbsp;','t'))+'</div>'},
  cierre('Plantilla de comisiones','Cuéntame tus reglas')]
}
