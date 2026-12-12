const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const files = {'/astrofox.plugin.json':['astrofox.plugin.json','application/json; charset=utf-8'],'/index.js':['index.js','text/javascript; charset=utf-8']};
const server=http.createServer((req,res)=>{
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, HEAD, OPTIONS','Access-Control-Allow-Headers':'*','Access-Control-Allow-Private-Network':'true','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 if(req.method==='OPTIONS'){res.writeHead(204,headers);return res.end();}
 const f=files[(req.url||'').split('?')[0]];
 if(!f||!['GET','HEAD'].includes(req.method)){res.writeHead(404,headers);return res.end('Not found');}
 fs.readFile(path.join(__dirname,f[0]),(err,data)=>{if(err){res.writeHead(500,headers);return res.end('Read error');}res.writeHead(200,{...headers,'Content-Type':f[1],'Content-Length':data.length});res.end(req.method==='HEAD'?undefined:data);});
});
server.on('error',e=>{console.error(e.message);process.exitCode=1;});
server.listen(8765,'localhost',()=>console.log('Raymedia Pulse: http://localhost:8765/astrofox.plugin.json\nKeep this window open while testing. Ctrl+C to stop.'));
