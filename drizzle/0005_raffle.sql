CREATE VIEW prize_registrations AS
SELECT id, created, status, payload, CASE WHEN length(digits) IN (10,11)
 THEN substr(digits,-10) ELSE digits END AS participant
FROM (SELECT *,replace(replace(replace(replace(replace(json_extract(payload,'$.phone'),'+',''),' ',''),'-',''),'(',''),')','') AS digits
 FROM radio_submissions WHERE kind='prize');
CREATE TABLE prize_rounds (
 round INTEGER PRIMARY KEY, request TEXT NOT NULL UNIQUE, created INTEGER NOT NULL
);
CREATE TABLE prize_winners (
 participant TEXT PRIMARY KEY, submission TEXT NOT NULL UNIQUE, round INTEGER NOT NULL REFERENCES prize_rounds(round)
);
CREATE VIEW prize_candidates AS
SELECT participant, id FROM (
 SELECT participant,id,row_number() OVER (PARTITION BY participant ORDER BY created,id) AS position
 FROM prize_registrations WHERE status!='archived' AND participant!=''
 AND participant NOT IN (SELECT participant FROM prize_winners)
) WHERE position=1;
UPDATE radio_settings SET revision=revision+1,value=json_set(value,
 '$.forms.prizeOpen',json(CASE WHEN coalesce(json_extract(value,'$.editor.documents.rules'),'')!='' AND coalesce(json_extract(value,'$.editor.documents.policy'),'')!='' AND coalesce(json_extract(value,'$.editor.documents.consent'),'')!='' THEN 'true' ELSE 'false' END),'$.forms.requestsOpen',json('true'),
 '$.mode',CASE WHEN json_extract(value,'$.mode')='auto' THEN
 CASE WHEN julianday('now')<julianday(json_extract(value,'$.start')) THEN 'before'
 WHEN julianday('now')<julianday(json_extract(value,'$.end')) THEN 'live' ELSE 'after' END
 ELSE json_extract(value,'$.mode') END);
