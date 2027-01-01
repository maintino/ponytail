// cada escena recibe t (segundos desde su inicio) y d (su duración)
window.escenas=datos=>{
 const {vendedores:V,total,venta,pendiente}=datos,A=V[0]
 return [
  t=>`<div class="h"><div class="b">Total a pagar</div>${V.map((v,i)=>fila(v.nombre,$(v.total*ent(t,.1+i*.12,.7)))).join('')}${fila('Total',$(total*ent(t,.1,1.3)),'t')}</div>`,
  (t,d)=>{const c=[['Fecha de venta',venta.fecha],['Vendedor',venta.vendedor],['Importe',$(venta.importe)],['Fecha de cobro',venta.cobro]]
   return `<div class="h"><div class="b">Ventas</div>${c.map(([a,b],i)=>fila(a,b.slice(0,Math.round(b.length*ent(t,.3+i*d*.2,.5)))||'&nbsp;','am')).join('')}${fila('Aviso',t>d*.86?'<span class="p ok">Cobrada</span>':'')}</div>`},
  (t,d)=>{const r=[['Cobró en el mes',$(A.ventas)],['Le toca',(A.pct*100).toFixed(0)+'%'],['Comisión',$(A.comision)],[`Meta de ${$(A.meta)}`,'<span class="p ok">Llegó</span>'],['Bono',$(A.bono)]]
   return `<div class="h"><div class="b">${A.nombre}</div>${r.map(([a,b],i)=>fila(a,t>d*(.05+i*.17)?b:'')).join('')}${fila('Total a pagar',t>d*.9?$(A.total):'','t')}</div>`},
  t=>`<div class="h"><div class="b">Ventas</div>${pendiente.map(v=>fila(`${v.vendedor}<br><small style="color:#4b5d51">${$(v.importe)}</small>`,`<span class="p ${v.aviso=='Cobrada'?'ok':'pc'}" style="display:inline-block;transform:scale(${v.aviso=='Cobrada'?1:1+.12*Math.sin(Math.min(1,Math.max(0,t-1)/.6)*Math.PI)})">${v.aviso}</span>`)).join('')}</div>`,
  t=>`<div class="h" style="transform:translateY(${(1-ent(t,0,.7))*300}px)"><div class="b">Recibo de comisión · ${datos.periodo}</div>${[['Vendedor',A.nombre],['Ventas cobradas',$(A.ventas)],['% de comisión',(A.pct*100).toFixed(1)+'%'],['Comisión',$(A.comision)],['Bono por meta',$(A.bono)]].map(x=>fila(...x)).join('')}${fila('Total a pagar',$(A.total),'t')}</div>`,
  cierre('Plantilla de comisiones','Escríbeme y cuéntame tus reglas')]
}
