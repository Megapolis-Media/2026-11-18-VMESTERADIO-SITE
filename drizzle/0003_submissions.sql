CREATE TABLE radio_submissions(id TEXT PRIMARY KEY,browser TEXT NOT NULL,kind TEXT NOT NULL,payload TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'new',created INTEGER NOT NULL);
CREATE INDEX radio_submissions_queue ON radio_submissions(kind,created);
