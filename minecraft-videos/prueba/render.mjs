// PRUEBA desechable. Uso: node render.mjs CARPETA_TEXTURAS CARPETA_SALIDA [segundo,segundo]  (con segundos: solo capturas)
import http from 'node:http'; import {readFile} from 'node:fs/promises'; import {spawn} from 'node:child_process'; import {once} from 'node:events'; import {createRequire} from 'node:module'; import path from 'node:path'
const {chromium}=createRequire('/')('playwright'),[,,mc,out,caps]=process.argv,l='es',FPS=30,N=caps?1:2
const tipo={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.json':'application/json','.woff2':'font/woff2'}
const srv=http.createServer(async(q,s)=>{const u=new URL(q.url,'http://x').pathname;try{const f=u.startsWith('/salida/')?path.join(out,path.basename(u)):u.startsWith('/mc/')?path.join(mc,path.normalize(u.slice(3))):path.join(import.meta.dirname,u);s.setHeader('content-type',tipo[path.extname(f)]??'application/octet-stream');s.end(await readFile(f))}catch{if(u!='/favicon.ico')console.error('falta',u);s.statusCode=404;s.end()}}).listen(0,'127.0.0.1');await once(srv,'listening')
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const abrir=async()=>{const p=await b.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>{console.error(e);process.exit(1)});p.on('console',m=>['error','warning'].includes(m.type())&&console.error(m.text()));await p.goto(`http://127.0.0.1:${srv.address().port}/escena.html`);await p.waitForFunction('window.listo',null,{timeout:20000});return p}
const ps=await Promise.all(Array.from({length:N},abrir)),t0=Date.now(),foto=async(p,t,o)=>{await p.evaluate(t=>pinta(t),t);return p.screenshot(o)}
if(caps)for(const t of caps.split(','))await foto(ps[0],+t,{path:`${out}/${l}-${t}.png`})
else{const n=Math.floor(await ps[0].evaluate('total')*FPS)
 const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-r',FPS,'-i','-','-i',`${out}/${l}.wav`,'-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-af','loudnorm=I=-14:TP=-1.5','-ar','48000','-movflags','+faststart','-shortest',`${out}/prueba-${l}.mp4`],{stdio:['pipe','inherit','inherit']})
 for(let i=0;i<n;i+=N)for(const f of await Promise.all(ps.slice(0,n-i).map((p,j)=>foto(p,(i+j)/FPS,{type:'jpeg',quality:93}))))if(!ff.stdin.write(f))await once(ff.stdin,'drain')
 ff.stdin.end();const[c]=await once(ff,'close');if(c)process.exit(c)}
console.log(l,'listo en',(Date.now()-t0)/1000,'s');await b.close();srv.close()
