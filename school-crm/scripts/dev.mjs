/* Local fictional-data test adapter. Do not expose this server to a network. */
import http from 'node:http';
import {database} from '../tests/sqlite-d1.mjs';
import app from '../worker/index.js';
const db=database();
const argPort=process.argv.indexOf('--port');
const port=Number(argPort>=0?process.argv[argPort+1]:(process.env.PORT||4173));
http.createServer(async(req,res)=>{
 try{
  const chunks=[];for await(const c of req)chunks.push(c);
  const origin='http://'+req.headers.host;
  const headers=new Headers(req.headers);
  // This local fixture is not part of the deployed Worker.
  headers.set('oai-authenticated-user-id','local-demo-owner');
  headers.set('oai-authenticated-user-email','owner@example.test');
  const body=Buffer.concat(chunks);
  const r=await app.fetch(new Request(origin+req.url,{method:req.method,headers,...(['GET','HEAD'].includes(req.method)?{}:{body})}),{DB:db});
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 }catch(e){res.writeHead(500);res.end('Local preview error')}
}).listen(port,'127.0.0.1',()=>console.log('Fictional local preview at http://127.0.0.1:'+port));
