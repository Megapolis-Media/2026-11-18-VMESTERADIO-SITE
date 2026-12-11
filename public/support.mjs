const dialog=document.querySelector('#support-dialog');
const form=document.querySelector('#support-form');
const result=document.querySelector('#support-result');
let browser=crypto.randomUUID(),draft='',requestId='';
try{
 browser=JSON.parse(localStorage.getItem('vr-browser'))||browser;
 localStorage.setItem('vr-browser',JSON.stringify(browser));
}catch{}
document.querySelector('#open-support').onclick=()=>{
 if(form.hidden){form.hidden=false;result.textContent=''}
 dialog.showModal();
};
document.querySelector('#close-support').onclick=()=>dialog.close();
form.onsubmit=async event=>{
 event.preventDefault();
 const fields=Object.fromEntries(new FormData(form)),snapshot=JSON.stringify(fields);
 if(snapshot!==draft){draft=snapshot;requestId=crypto.randomUUID()}
 const button=form.querySelector('button');button.disabled=true;
 result.textContent='Отправляем…';
 try{
  const response=await fetch('/api/support',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({...fields,id:requestId,browser})});
  const ticket=await response.json();
  if(!response.ok)throw Error(ticket.error||'Попробуйте ещё раз.');
  form.reset();draft='';form.hidden=true;
  result.textContent='Обращение №'+ticket.number+' принято. Команда поддержки ответит по указанному контакту.';
  document.querySelector('#close-support').focus();
 }catch(error){result.textContent=error instanceof TypeError?'Нет связи с сайтом. Повторите отправку.':error.message}
 finally{button.disabled=false}
};
