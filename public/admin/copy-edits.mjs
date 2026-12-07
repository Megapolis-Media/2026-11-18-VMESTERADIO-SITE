// Apply only fields edited in this session. A simultaneous change to the same field needs review.
export function mergeCopy(base,draft,current){
 const updated={...current};
 for(const key of new Set([...Object.keys(base),...Object.keys(draft)])){
  if(base[key]===draft[key])continue;
  if(current[key]!==base[key]&&current[key]!==draft[key])throw Error('Этот текст уже изменён другим редактором. Обновите страницу и проверьте правку.');
  if(Object.hasOwn(draft,key))updated[key]=draft[key];else delete updated[key];
 }
 return updated
}
