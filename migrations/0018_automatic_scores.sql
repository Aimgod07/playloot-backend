CREATE TABLE game_score_records (
 id TEXT PRIMARY KEY,
 session_id TEXT NOT NULL REFERENCES play_sessions(id),
 run_id TEXT NOT NULL,
 player_id TEXT NOT NULL REFERENCES users(id),
 game_id TEXT NOT NULL,
 score INTEGER NOT NULL CHECK(typeof(score)='integer' AND score BETWEEN 0 AND 1000000000),
 duration_seconds INTEGER NOT NULL CHECK(duration_seconds BETWEEN 0 AND 7200),
 submitted_at INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'approved' CHECK(status IN ('approved','pending','rejected')),
 UNIQUE(session_id,run_id)
);
CREATE INDEX score_records_game ON game_score_records(game_id,submitted_at,status);
CREATE INDEX score_records_player ON game_score_records(player_id,submitted_at);
INSERT INTO game_score_records
 SELECT 'legacy:'||s.session_id,s.session_id,'legacy',s.player_id,s.game_id,s.score,
 MIN(7200,MAX(0,s.submitted_at-CAST(strftime('%s',p.started_at) AS INTEGER))),
 s.submitted_at,s.status FROM event_scores s JOIN play_sessions p ON p.id=s.session_id;
CREATE TRIGGER score_records_no_update BEFORE UPDATE ON game_score_records
 BEGIN SELECT RAISE(ABORT,'Score records are read-only'); END;
CREATE TRIGGER score_records_no_delete BEFORE DELETE ON game_score_records
 BEGIN SELECT RAISE(ABORT,'Score records are read-only'); END;
INSERT INTO event_settings(id,value) VALUES('score_automation','true')
 ON CONFLICT(id) DO UPDATE SET value='true';
