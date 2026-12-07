import {readFile,writeFile,mkdir,rename,stat} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {hashPassword,verifyPassword} from '../server/auth.mjs';
import {isRolePassword,passwordLoginEnabled,roleAccounts} from '../server/password-login.mjs';
const [action,accountArg]=process.argv.slice(2),identifier=accountArg?.trim().toLowerCase();
const roles=passwordLoginEnabled()?roleAccounts(process.env.RADIO_ADMIN_EMAIL):null;
const email=roles&&Object.hasOwn(roles,identifier)?roles[identifier]:identifier;
if(!['set','remove'].includes(action)||!email||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))throw Error('Usage: npm run account -- set|remove owner|moderator|operator (or an email for legacy sign-in)');
if(roles&&!Object.values(roles).includes(email))throw Error('Choose owner, moderator or operator.');
const filename=resolve(process.env.ACCOUNTS_FILE||'./data/accounts.json');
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
 const first=await password(roles?'Role password (6 printable ASCII characters): ':'Password (12+ characters): ');
 const second=await password('Repeat password: ');
 if(first!==second)throw Error('Passwords must match.');
 if(roles?!isRolePassword(first):first.length<12||first.length>500)
  throw Error(roles?'Role password must contain exactly 6 printable ASCII characters.':'Password must contain 12–500 characters.');
 if(roles){
  const others=Object.values(roles).filter(address=>address!==email&&accounts[address]);
  const matches=await Promise.all(others.map(address=>verifyPassword(first,accounts[address])));
  if(matches.some(Boolean))throw Error('Each role must have a different password.');
 }
 accounts[email]=await hashPassword(first)
}
if(await stat(filename).then(x=>x.mtimeMs).catch(()=>0)!==stamp)throw Error('Accounts changed concurrently. Run again.');
const temp=filename+'.'+process.pid+'.tmp';await writeFile(temp,JSON.stringify(accounts,null,2)+'\n',{mode:0o600,flag:'wx'});await rename(temp,filename);
console.log('Account '+action+' completed for '+email);
