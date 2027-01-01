// Loopback-only simulation. The viewer has no access to the project DB or any real Telegram credentials.
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApp } from '../../financial-literacy-backend/server.mjs';

const publicDir = fileURLToPath(new URL('../public/',import.meta.url));
let message = '';
let clear;
const app = createApp(':memory:', {
  publicDir,
  telegram: {ownerId:'preview', matchesUsername:name=>name==='preview', async sendCode(value) {
    clearTimeout(clear);
    message = value;
    clear = setTimeout(()=>{message='';},300000);
  }},
});

app.on('request',(req,res)=>{
  if (req.method==='POST' && req.url==='/api/session') {
    res.on('finish',()=>{ if (res.statusCode===200) message=''; });
  }
});

const viewer = createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('X-Content-Type-Options','nosniff');
  if (req.method!=='GET' || req.headers.host!=='127.0.0.1:3012') {
    res.writeHead(403).end();
    return;
  }
  if (req.url==='/inbox') {
    res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'}).end(message);
    return;
  }
  if (req.url!=='/') return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
  res.end(`<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Проверка входа · Мои финансы</title>
<style>
*{box-sizing:border-box}
body{margin:0;display:grid;grid-template-rows:auto minmax(0,1fr);height:100dvh;color:#f5f7ff;background:#17213b;font:15px/1.4 system-ui,sans-serif}
header{margin:auto;display:flex;align-items:center;justify-content:space-between;width:min(1140px,100%);gap:10px;padding:12px 20px}
p{margin:0;font-size:13px;color:#c5d0ee}
output{font-size:20px;letter-spacing:.1em;white-space:nowrap;font-variant-numeric:tabular-nums}
button{color:#17213b;background:white;font:inherit;border:none;border-radius:10px;padding:9px 14px;cursor:pointer}
aside{display:flex;align-items:center;gap:12px}
iframe{display:block;width:100%;height:100%;border:0;background:#f4f6fb}
@media(max-width:640px){header{flex-wrap:wrap;padding:9px 16px}aside{width:100%;justify-content:space-between}}
</style></head>
<body><header><div><strong>Локальная проверка входа</strong>
<p>Введите @preview. Здесь появится тестовый код вместо сообщения в Telegram.</p></div>
<aside><output aria-label="Тестовый код">— — — — — —</output><button hidden>Скопировать</button></aside></header>
<iframe title="Мои финансы" src="http://127.0.0.1:3013/"></iframe>
<script>
const output=document.querySelector('output'),copy=document.querySelector('button');
let latest='';
async function read(){
  try {
    const next=await (await fetch('/inbox')).text();
    if (next!==latest) {
      latest=next;
      output.textContent=next || '— — — — — —';
      copy.hidden=!next;
      copy.textContent='Скопировать';
    }
  } finally {setTimeout(read,1500)}
}
copy.onclick=async()=>{try{await navigator.clipboard.writeText(latest);copy.textContent='Скопировано'}catch{copy.textContent='Выделите код вручную'}};
read();
</script></body></html>`);
});

app.listen(3013,'127.0.0.1',()=>viewer.listen(3012,'127.0.0.1',()=>{
  console.log('http://127.0.0.1:3012/');
}));
