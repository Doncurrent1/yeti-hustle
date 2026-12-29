CREATE TABLE IF NOT EXISTS events (
 id TEXT PRIMARY KEY,
 day TEXT NOT NULL,
 browser TEXT NOT NULL,
 session TEXT NOT NULL,
 type TEXT NOT NULL,
 device TEXT NOT NULL,
 minute INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS event_day ON events(day,type);
CREATE INDEX IF NOT EXISTS event_session ON events(day,session,type,minute);
CREATE INDEX IF NOT EXISTS event_browser ON events(day,browser);

CREATE TABLE IF NOT EXISTS aggregate_counts (day TEXT PRIMARY KEY, visits INTEGER NOT NULL DEFAULT 0 CHECK(visits>=0), launches INTEGER NOT NULL DEFAULT 0 CHECK(launches>=0));
