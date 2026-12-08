export async function raffle(req, {db,method,input,requireValue,uuid,now}) {
 const reply = value => Response.json(value,{headers:{'Cache-Control':'private, no-store'}});
 if(method==='POST'){
  const {id,count}=await input(req,500);
  requireValue(uuid(id)&&Number.isSafeInteger(count)&&count>=1&&count<=2,'Выберите одного или двух победителей.');
  // The two writes share one transaction. changes() gates the second write on a newly inserted round.
  const [, ,round]=await db.batch([
   db.prepare('INSERT OR IGNORE INTO prize_rounds(request,created) SELECT ?,? WHERE (SELECT count(*) FROM prize_candidates)>=?').bind(id,now(),count),
   db.prepare('INSERT INTO prize_winners(participant,submission,round) SELECT participant,id,(SELECT round FROM prize_rounds WHERE request=?) FROM prize_candidates WHERE changes()=1 ORDER BY random() LIMIT ?').bind(id,count),
   db.prepare('SELECT round FROM prize_rounds WHERE request=?').bind(id)
  ]);
  requireValue(round.results.length,'Недостаточно участников для этого раунда.',409);
  return reply(round.results[0]);
 }
 requireValue(method==='GET','Метод не поддерживается.',405);
 const [entries,eligible]=await db.batch([
  db.prepare('SELECT r.id,r.created,r.status,r.payload,w.round,p.created AS drawn FROM prize_registrations r LEFT JOIN prize_winners w ON w.submission=r.id LEFT JOIN prize_rounds p ON p.round=w.round ORDER BY r.created DESC,r.id'),
  db.prepare('SELECT count(*) AS total FROM prize_candidates')
 ]);
 return reply({eligible:eligible.results[0].total,entries:entries.results.map(({payload,...entry})=>{
  const {firstName,lastName,phone,division,city}=JSON.parse(payload);
  return {...entry,firstName,lastName,phone,division,city};
 })});
}
