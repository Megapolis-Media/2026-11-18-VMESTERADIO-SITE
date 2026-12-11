CREATE TABLE radio_chat_likes (
 message_id TEXT NOT NULL REFERENCES radio_messages(id),
 browser TEXT NOT NULL,
 PRIMARY KEY (message_id, browser)
) WITHOUT ROWID;
