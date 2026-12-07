export function paperWhiteByte(value){
 const x=Math.max(0,Math.min(255,value));
 return Math.min(255,x+Math.max(0,x-244)*3/8);
}
export function filmPaperWhiteByte(value){
 const x=Math.max(0,Math.min(255,value));
 return Math.min(255,x+Math.max(0,x-230)*1.2);
}
export const filmPaperWhiteTable=Array.from({length:256},(_,i)=>(filmPaperWhiteByte(i)/255).toFixed(7)).join(' ');
export const paperWhiteTable=Array.from({length:256},(_,i)=>(paperWhiteByte(i)/255).toFixed(7)).join(' ');
export function installPaperWhite(){
 if(document.getElementById('paper-white-defs'))return;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.id='paper-white-defs';svg.setAttribute('aria-hidden','true');svg.setAttribute('width','0');svg.setAttribute('height','0');
 svg.style.position='absolute';svg.style.pointerEvents='none';
 const filter=(id,table)=>`<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feComponentTransfer>${['R','G','B'].map(c=>`<feFunc${c} type="table" tableValues="${table}"/>`).join('')}<feFuncA type="identity"/></feComponentTransfer></filter>`;
 svg.innerHTML=`<defs>${filter('paper-white',paperWhiteTable)}${filter('film-paper-white',filmPaperWhiteTable)}</defs>`;
 document.body.prepend(svg);
}
