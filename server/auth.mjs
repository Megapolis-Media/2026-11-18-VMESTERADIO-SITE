import {readFile} from 'node:fs/promises';
import {scrypt,randomBytes,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
const options={N:32768,r:8,p:1,maxmem:64*1024*1024};
export async function hashPassword(password){
 const salt=randomBytes(32).toString('hex');
 const hash=await derive(password,salt,64,options);
 return {salt,hash:hash.toString('hex')}
}
export async function verifyPassword(password,user){
 const salt=user?.salt||'0'.repeat(64);
 const actual=await derive(password,salt,64,options);
 const expected=Buffer.from(user?.hash||'0'.repeat(128),'hex');
 return Boolean(user&&expected.length===actual.length&&timingSafeEqual(actual,expected))
}
export async function authenticate(header,filename){
 const match=/^Basic ([A-Za-z0-9+/=]+)$/.exec(header||'');if(!match)return null;
 const text=Buffer.from(match[1],'base64').toString('utf8'),colon=text.indexOf(':');
 if(colon<1||text.length>2048)return null;
 const email=text.slice(0,colon).trim().toLowerCase(),password=text.slice(colon+1);
 let users;try{users=JSON.parse(await readFile(filename,'utf8'))}catch{return null}
 return await verifyPassword(password,users?.[email])?email:null
}
