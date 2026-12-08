package main

import (
	"database/sql"
	"fmt"
	"os"
	"path/filepath"

	_ "modernc.org/sqlite"
)

const schema = `
CREATE TABLE IF NOT EXISTS users (
	id            TEXT PRIMARY KEY,
	email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
	password_hash TEXT NOT NULL,
	role          TEXT NOT NULL DEFAULT '',
	role_label    TEXT NOT NULL DEFAULT '',
	display_name  TEXT NOT NULL,
	sub           TEXT NOT NULL DEFAULT '',
	initials      TEXT NOT NULL DEFAULT '',
	headline      TEXT NOT NULL DEFAULT '',
	bio           TEXT NOT NULL DEFAULT '',
	location      TEXT NOT NULL DEFAULT '',
	company       TEXT NOT NULL DEFAULT '',
	website       TEXT NOT NULL DEFAULT '',
	created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
	token_hash TEXT PRIMARY KEY,
	user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS follows (
	follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	followee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	created_at  INTEGER NOT NULL,
	PRIMARY KEY (follower_id, followee_id),
	CHECK (follower_id <> followee_id)
);
CREATE INDEX IF NOT EXISTS follows_followee ON follows(followee_id);

CREATE TABLE IF NOT EXISTS media (
	id         TEXT PRIMARY KEY,
	user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	kind       TEXT NOT NULL,
	mime       TEXT NOT NULL,
	name       TEXT NOT NULL,
	path       TEXT NOT NULL,
	size       INTEGER NOT NULL,
	created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS stories (
	id          TEXT PRIMARY KEY,
	user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	kind        TEXT NOT NULL,
	caption     TEXT NOT NULL DEFAULT '',
	link        TEXT NOT NULL DEFAULT '',
	visibility  TEXT NOT NULL DEFAULT 'publico',
	media_id    TEXT REFERENCES media(id) ON DELETE SET NULL,
	background  TEXT NOT NULL DEFAULT '',
	text_color  TEXT NOT NULL DEFAULT '',
	color_a_hue INTEGER,
	color_a_sat INTEGER,
	color_b_hue INTEGER,
	color_b_sat INTEGER,
	text_hue    INTEGER,
	text_sat    INTEGER,
	font_style  TEXT NOT NULL DEFAULT 'display',
	created_at  INTEGER NOT NULL,
	expires_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS stories_feed ON stories(expires_at, created_at);
CREATE INDEX IF NOT EXISTS stories_user ON stories(user_id, created_at);

CREATE TABLE IF NOT EXISTS story_views (
	story_id  TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
	user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	viewed_at INTEGER NOT NULL,
	PRIMARY KEY (story_id, user_id)
);

CREATE TABLE IF NOT EXISTS conversations (
	id         TEXT PRIMARY KEY,
	created_at INTEGER NOT NULL,
	updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS conversations_updated ON conversations(updated_at DESC);

CREATE TABLE IF NOT EXISTS conversation_members (
	conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
	user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	last_read_at    INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX IF NOT EXISTS conversation_members_user ON conversation_members(user_id);

CREATE TABLE IF NOT EXISTS messages (
	id              TEXT PRIMARY KEY,
	conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
	sender_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	body            TEXT NOT NULL,
	created_at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_conversation ON messages(conversation_id, created_at);

CREATE TABLE IF NOT EXISTS events (
	id             TEXT PRIMARY KEY,
	owner_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	title          TEXT NOT NULL,
	summary        TEXT NOT NULL DEFAULT '',
	description    TEXT NOT NULL DEFAULT '',
	starts_at      INTEGER NOT NULL,
	ends_at        INTEGER NOT NULL,
	modality       TEXT NOT NULL CHECK (modality IN ('Presencial', 'Virtual', 'Híbrido')),
	location       TEXT NOT NULL DEFAULT '',
	address        TEXT NOT NULL DEFAULT '',
	landmark       TEXT NOT NULL DEFAULT '',
	capacity       INTEGER NOT NULL DEFAULT 0,
	attendees_base INTEGER NOT NULL DEFAULT 0,
	cover_index    INTEGER NOT NULL DEFAULT 0,
	status         TEXT NOT NULL DEFAULT 'activo',
	created_at     INTEGER NOT NULL,
	updated_at     INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS events_starts ON events(starts_at);
CREATE INDEX IF NOT EXISTS events_owner ON events(owner_id, starts_at);

CREATE TABLE IF NOT EXISTS event_agenda (
	id       TEXT PRIMARY KEY,
	event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
	position INTEGER NOT NULL,
	time     TEXT NOT NULL,
	title    TEXT NOT NULL,
	detail   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS event_agenda_event ON event_agenda(event_id, position);

CREATE TABLE IF NOT EXISTS event_sponsors (
	id       TEXT PRIMARY KEY,
	event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
	position INTEGER NOT NULL,
	name     TEXT NOT NULL,
	tier     TEXT NOT NULL,
	initials TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS event_sponsors_event ON event_sponsors(event_id, position);

CREATE TABLE IF NOT EXISTS event_participants (
	event_id   TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
	user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	created_at INTEGER NOT NULL,
	PRIMARY KEY (event_id, user_id)
);
CREATE INDEX IF NOT EXISTS event_participants_user ON event_participants(user_id);
`

func openDB(path string) (*sql.DB, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, fmt.Errorf("crear carpeta de datos: %w", err)
	}

	dsn := fmt.Sprintf(
		"file:%s?_pragma=busy_timeout(5000)&_pragma=journal_mode(WAL)&_pragma=foreign_keys(ON)&_pragma=synchronous(NORMAL)",
		filepath.ToSlash(path),
	)
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("abrir base de datos: %w", err)
	}
	db.SetMaxOpenConns(4)
	db.SetMaxIdleConns(4)

	if err := db.Ping(); err != nil {
		db.Close()
		return nil, fmt.Errorf("conectar base de datos: %w", err)
	}
	if _, err := db.Exec(schema); err != nil {
		db.Close()
		return nil, fmt.Errorf("migrar base de datos: %w", err)
	}
	return db, nil
}
