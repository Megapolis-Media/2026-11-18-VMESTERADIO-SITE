ALTER TABLE radio_messages ADD COLUMN image TEXT NOT NULL DEFAULT '';
ALTER TABLE radio_messages ADD COLUMN official INTEGER NOT NULL DEFAULT 0;
ALTER TABLE radio_messages ADD COLUMN reply_to TEXT NOT NULL DEFAULT '';
CREATE TABLE radio_chat_uploads (id TEXT PRIMARY KEY, browser TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX radio_upload_rate ON radio_chat_uploads(browser,created);
CREATE TABLE radio_runs (id TEXT PRIMARY KEY,browser TEXT NOT NULL,mode TEXT NOT NULL,score INTEGER NOT NULL DEFAULT 0,seconds INTEGER NOT NULL DEFAULT 0,distance INTEGER NOT NULL DEFAULT 0,started INTEGER NOT NULL,updated INTEGER NOT NULL,finished INTEGER NOT NULL DEFAULT 0);
CREATE INDEX radio_runs_period ON radio_runs(started,mode);
CREATE INDEX radio_runs_browser ON radio_runs(browser,started);
CREATE INDEX radio_events_block ON radio_events(kind,subject,happened);
