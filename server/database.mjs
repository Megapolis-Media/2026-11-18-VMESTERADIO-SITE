import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function openDatabase(filename=':memory:'){
 const sql=new DatabaseSync(filename);sql.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL');
 sql.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)');
 for(const entry of JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url))).entries){
 if(sql.prepare('SELECT name FROM schema_migrations WHERE name=?').get(entry.tag))continue;
 sql.exec('BEGIN');try{sql.exec(readFileSync(new URL('../drizzle/'+entry.tag+'.sql',import.meta.url),'utf8'));sql.prepare('INSERT INTO schema_migrations VALUES(?)').run(entry.tag);sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}}
 function prepare(query,args=[]){const stmt=sql.prepare(query);return {bind:(...values)=>prepare(query,values),first:async()=>stmt.get(...args),all:async()=>({results:stmt.all(...args)}),run:async()=>({meta:stmt.run(...args)}),execute:()=>stmt.columns().length?{results:stmt.all(...args)}:{meta:stmt.run(...args)}}}
 return {close:()=>sql.close(),prepare,async batch(queries){sql.exec('BEGIN');try{const rows=queries.map(q=>q.execute());sql.exec('COMMIT');return rows}catch(e){sql.exec('ROLLBACK');throw e}}}
}
