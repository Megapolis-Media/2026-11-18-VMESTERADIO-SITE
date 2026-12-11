CREATE TABLE support_settings (
 id INTEGER PRIMARY KEY CHECK(id=1), automatic INTEGER NOT NULL DEFAULT 0
);
INSERT INTO support_settings(id) VALUES(1);
CREATE TABLE support_tickets (
 number INTEGER PRIMARY KEY,
 request_id TEXT NOT NULL UNIQUE,
 browser TEXT NOT NULL,
 created INTEGER NOT NULL,
 name TEXT NOT NULL,
 contact TEXT NOT NULL,
 category TEXT NOT NULL,
 problem TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'new',
 delivery TEXT NOT NULL DEFAULT 'local',
 attempts INTEGER NOT NULL DEFAULT 0,
 next_attempt INTEGER NOT NULL DEFAULT 0,
 last_error TEXT NOT NULL DEFAULT ''
);
CREATE INDEX support_sender ON support_tickets(browser,created);
CREATE INDEX support_queue ON support_tickets(delivery,next_attempt);
