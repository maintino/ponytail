// Números de la hoja Resumen del archivo de ejemplo (plantillas/ventas-inventario/resumen.png)
window.escenas=()=>{
 const P='Galletas de nuez', barra=(x,c)=>`<div style="height:34px;border-radius:17px;background:${c};width:${x*100}%"></div>`
 return [
  {golpes:['Excel','dice','pedir'],ver:(t,g)=>caja('Hay que pedir',[['Termo 500 ml',13],[P,20],['Té de manzanilla',23]].map(([a,n],i)=>sale(t,i?g[i]-.1:-1,fila(a,`<span class="p pc" style="transform:rotate(${Math.sin(t*16+i)*3}deg)">Quedan ${n}</span>`))).join(''))},
  {golpes:['producto','cantidad','descuenta'],ver:(t,g)=>caja('Ventas',fila('Producto',gol(t,g[0],P)||'&nbsp;','am')+fila('Cantidad',gol(t,g[1],'1')||'&nbsp;','am'))+
   `<div style="position:relative">${caja('Productos',fila(P,t<g[2]?'21':gol(t,g[2],'20'),'t'))}<div style="position:absolute;z-index:2;right:150px;top:${150-ent(t,g[2],.8)*30}px;line-height:1;font-size:90px;font-weight:900;color:#dc2626;opacity:${t<g[2]?0:1-lim((t-g[2]-.4)/.5)}">−1</div></div>`},
  {golpes:['mínimo','llega','avisa'],ver:(t,g)=>{const n=t<g[1]?28-4*lim(t/g[1]):24-4*lim((t-g[1])/.5),bajo=n<=20
   return caja(P,`<div style="padding:60px 36px;position:relative"><div style="font-size:120px;font-weight:900;color:${bajo?'#b45309':'#14532d'}">Quedan ${Math.ceil(n)}</div><div style="background:#e3ebe5;border-radius:17px;margin-top:30px">${barra(n/30,bajo?'#f59e0b':'#2f855a')}</div><div style="opacity:${lim((t-g[0])/.1)};position:absolute;left:calc(36px + (100% - 72px)*${20/30});bottom:36px;height:${90*rebote(t,g[0])}px;border-left:8px solid #1d3fbb"></div><div style="opacity:${lim((t-g[0])/.1)};font-size:38px;font-weight:800;color:#1d3fbb;margin-top:34px">Tu mínimo: 20</div></div>`)+
    sale(t,g[2],'<div class="c" style="background:#fdba3b;color:#4a2500;text-align:center">Hay que pedir</div>')}},
  {golpes:['vendiste','ganancia','vende'],ver:(t,g)=>caja('Diciembre 2026',fila('Ventas del mes',pesos(7465*ent(t,g[0]-.2,.7)))+fila('Ganancia estimada',pesos(3322*ent(t,g[1],.7))))+
   sale(t,g[2]-.35,caja('Lo más vendido',[['Café molido 500 g',2430],['Galletas de avena',1575],['Café en grano 1 kg',1494]].map(([a,n],i)=>`<div style="padding:18px 36px;font-size:36px;font-weight:700"><div style="display:flex;justify-content:space-between;margin-bottom:10px"><span>${a}</span><span>${pesos(n)}</span></div>${barra(n/2430*ent(t,g[2]-.3+i*.08,.5),'#2f855a')}</div>`).join('')))},
  cierre('Plantilla de ventas e inventario','Con tus productos ya cargados')]
}
