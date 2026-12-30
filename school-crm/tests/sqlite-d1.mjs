import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
export function database(){
 const conn=new DatabaseSync(':memory:');conn.exec('PRAGMA foreign_keys = ON');
 const sql=fs.readFileSync(new URL('../drizzle/0000_school.sql',import.meta.url),'utf8');
 for(const part of sql.split('--> statement-breakpoint'))if(part.trim())conn.exec(part);
 const prepare=(sql)=>{ const prepared=conn.prepare(sql);const bind=(...params)=>({
   all:async()=>({results:prepared.all(...params)}),first:async()=>prepared.get(...params)||null,
   run:async()=>prepared.run(...params)
 });return {bind};};
 return {prepare,batch:async qs=>{conn.exec('BEGIN');try{const out=[];for(const q of qs)out.push(await q.run());conn.exec('COMMIT');return out;}catch(e){conn.exec('ROLLBACK');throw e;}},conn};
}
