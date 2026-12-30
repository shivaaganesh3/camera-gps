/* Loopback-only, synthetic identity, test data discarded on exit. Not for production. */
import http from 'node:http';
import {database} from '../tests/sqlite-d1.mjs';
import app from '../worker/index.js';
const db=database();
let port=Number(process.env.PORT||4173);
const arg=process.argv.indexOf('--port');if(arg>=0)port=Number(process.argv[arg+1]);for(const a of process.argv)if(a.startsWith('--port='))port=Number(a.split('=')[1]);
http.createServer(async(req,res)=>{
 try{
  const chunks=[];let length=0;
  for await(const c of req){length+=c.length;if(length>16000){res.writeHead(413);res.end('Too large');return}chunks.push(c)}
  const origin='http://'+req.headers.host,headers=new Headers(req.headers);
  headers.set('oai-authenticated-user-id','local-demo-owner');
  headers.set('oai-authenticated-user-email','owner@example.invalid');
  const body=Buffer.concat(chunks);
  const r=await app.fetch(new Request(origin+req.url,{method:req.method,headers,...(['GET','HEAD'].includes(req.method)?{}:{body})}),{DB:db});
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 }catch(e){res.writeHead(500);res.end('Local preview error')}
}).listen(port,'127.0.0.1',()=>console.log('Fictional local preview at http://127.0.0.1:'+port));
