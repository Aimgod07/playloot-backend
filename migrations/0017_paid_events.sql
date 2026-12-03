
ALTER TABLE live_events ADD COLUMN entry_diamonds INTEGER NOT NULL DEFAULT 0 CHECK(entry_diamonds BETWEEN 0 AND 1000000);
CREATE TABLE event_entries(event_id TEXT NOT NULL REFERENCES live_events(id),player_id TEXT NOT NULL REFERENCES users(id),fee INTEGER NOT NULL CHECK(typeof(fee)='integer' AND fee>=0),joined_at INTEGER NOT NULL DEFAULT(unixepoch()),PRIMARY KEY(event_id,player_id));
CREATE TRIGGER event_entry_settle AFTER INSERT ON event_entries BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM live_events WHERE id=NEW.event_id AND enabled=1 AND starts_at<=unixepoch() AND ends_at>unixepoch() AND entry_diamonds=NEW.fee) THEN RAISE(ABORT,'Event entry is closed') END;
 UPDATE wallets SET diamonds=diamonds-NEW.fee,updated_at=datetime('now') WHERE user_id=NEW.player_id AND diamonds>=NEW.fee;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'Insufficient diamonds') END;
 INSERT INTO transaction_log(user_id,asset,amount,balance_before,balance_after,event,reference_id) SELECT NEW.player_id,'diamonds',0,diamonds,diamonds,'event_entry',NEW.event_id FROM wallets WHERE user_id=NEW.player_id;
END;
CREATE TRIGGER event_entry_no_update BEFORE UPDATE ON event_entries BEGIN SELECT RAISE(ABORT,'Entry is immutable'); END;
CREATE TRIGGER event_entry_no_delete BEFORE DELETE ON event_entries BEGIN SELECT RAISE(ABORT,'Entry is immutable'); END;
CREATE TRIGGER event_entry_fee_locked BEFORE UPDATE OF entry_diamonds ON live_events WHEN NEW.entry_diamonds!=OLD.entry_diamonds AND (OLD.starts_at<=unixepoch() OR EXISTS(SELECT 1 FROM event_entries WHERE event_id=OLD.id)) BEGIN SELECT RAISE(ABORT,'Entry fee is locked'); END;
