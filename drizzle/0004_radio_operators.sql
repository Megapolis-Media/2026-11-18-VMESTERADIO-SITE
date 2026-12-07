CREATE TABLE radio_operators (email TEXT PRIMARY KEY);
--> statement-breakpoint
CREATE INDEX radio_track_queue ON radio_submissions(kind,status,created,id);
