import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function database(){let db=new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../drizzle/0000_supply.sql',import.meta.url),'utf8'));
const DB={prepare(s){return {bind(...p){return {first:async()=>db.prepare(s).get(...p)??null,all:async()=>({results:db.prepare(s).all(...p)}),run:async()=>db.prepare(s).run(...p)}}}},async batch(q){db.exec('BEGIN');try{let r=[];for(let s of q)r.push(await s.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
return DB;}
