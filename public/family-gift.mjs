const trigger=document.querySelector('#family-gift-open');
const dialog=document.querySelector('#family-gift-dialog');
trigger.addEventListener('click',()=>dialog.showModal());
dialog.querySelector('.family-dialog-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{
 if(event.target!==dialog)return;
 const r=dialog.getBoundingClientRect();
 if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
});
dialog.addEventListener('close',()=>trigger.focus({preventScroll:true}));
