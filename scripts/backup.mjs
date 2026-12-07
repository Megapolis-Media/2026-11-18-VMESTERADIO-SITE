import {DatabaseSync,backup} from 'node:sqlite';
import {mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {dirname,resolve,join} from 'node:path';
const source=process.env.DATABASE_PATH||'./data/radio.sqlite';
if(process.argv.includes('--if-exists')&&!existsSync(source)){console.log('No existing database to back up.');process.exit(0)}
const destination=process.argv[2]||join(dirname(resolve(source)),'backups','radio-'+new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite');
await mkdir(dirname(resolve(destination)),{recursive:true});
const database=new DatabaseSync(source,{readOnly:true});
try{await backup(database,destination);console.log('Backup saved at '+destination)}finally{database.close()}
