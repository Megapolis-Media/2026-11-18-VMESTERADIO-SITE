import {readFile,writeFile,mkdir,rename,stat} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {hashPassword} from '../server/auth.mjs';
import {isOwnerCode} from '../server/owner-login.mjs';
const [action,emailArg]=process.argv.slice(2),email=emailArg?.trim().toLowerCase();
if(!['set','remove'].includes(action)||!email||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))throw Error('Usage: npm run account -- set|remove email@example.com');
const filename=resolve(process.env.ACCOUNTS_FILE||'./data/accounts.json');
const ownerCode=process.env.RADIO_OWNER_PASSWORD_ONLY==='1'&&email===process.env.RADIO_ADMIN_EMAIL?.split(',')[0].trim().toLowerCase();
await mkdir(dirname(filename),{recursive:true});
let accounts={};try{accounts=JSON.parse(await readFile(filename,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
const stamp=await stat(filename).then(x=>x.mtimeMs).catch(()=>0);
if(action==='remove')delete accounts[email];
else{
 if(!process.stdin.isTTY)throw Error('Run interactively in a terminal to enter the password.');
 async function password(label){
  process.stdout.write(label);process.stdin.setRawMode(true);process.stdin.resume();process.stdin.setEncoding('utf8');
  return new Promise((resolve,reject)=>{
   let value='';
   const input=chunk=>{
    for(const c of chunk){
     if(c==='\u0003'){finish();reject(Error('Cancelled'));return}
     if(c==='\r'||c==='\n'){finish();resolve(value);return}
     if(c==='\u007f'||c==='\b')value=value.slice(0,-1);else if(c>=' ')value+=c;
    }
   };
   function finish(){process.stdin.off('data',input);process.stdin.setRawMode(false);process.stdin.pause();process.stdout.write('\n')}
   process.stdin.on('data',input)
  })
 }
 const first=await password(ownerCode?'Owner password (6 printable ASCII characters): ':'Password (12+ characters): ');
 const second=await password('Repeat password: ');
 if(first!==second)throw Error('Passwords must match.');
 if(ownerCode?!isOwnerCode(first):first.length<12||first.length>500)
  throw Error(ownerCode?'Owner password must contain exactly 6 printable ASCII characters.':'Password must contain 12–500 characters.');
 accounts[email]=await hashPassword(first)
}
if(await stat(filename).then(x=>x.mtimeMs).catch(()=>0)!==stamp)throw Error('Accounts changed concurrently. Run again.');
const temp=filename+'.'+process.pid+'.tmp';await writeFile(temp,JSON.stringify(accounts,null,2)+'\n',{mode:0o600,flag:'wx'});await rename(temp,filename);
console.log('Account '+action+' completed for '+email);
