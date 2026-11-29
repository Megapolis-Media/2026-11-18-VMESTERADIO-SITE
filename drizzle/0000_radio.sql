CREATE TABLE radio_settings (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, value TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE radio_events (id TEXT PRIMARY KEY, browser TEXT NOT NULL, kind TEXT NOT NULL, subject TEXT NOT NULL, quantity INTEGER NOT NULL, happened INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX radio_events_period ON radio_events(happened,kind);
--> statement-breakpoint
CREATE TABLE radio_messages (id TEXT PRIMARY KEY, browser TEXT NOT NULL, author TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, changed INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX radio_moderation_queue ON radio_messages(status,created);
--> statement-breakpoint
CREATE INDEX radio_chat_sender ON radio_messages(browser,created);
