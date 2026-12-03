
CREATE TABLE wallet_conversions(
 user_id TEXT NOT NULL REFERENCES users(id), request_id TEXT NOT NULL,
 target TEXT NOT NULL CHECK(target IN ('diamonds','cash_cents')),
 coins INTEGER NOT NULL CHECK(typeof(coins)='integer' AND coins BETWEEN 1 AND 1000000000),
 quantity INTEGER NOT NULL CHECK(typeof(quantity)='integer' AND quantity>0),
 created_at TEXT NOT NULL DEFAULT(datetime('now')), PRIMARY KEY(user_id,request_id),
 CHECK((target='diamonds' AND coins=quantity*10) OR (target='cash_cents' AND coins=quantity AND coins%1000=0))
);
CREATE TRIGGER conversion_settle AFTER INSERT ON wallet_conversions BEGIN
 UPDATE wallets SET coins=coins-NEW.coins,
 diamonds=diamonds+CASE WHEN NEW.target='diamonds' THEN NEW.quantity ELSE 0 END,
 cash_cents=cash_cents+CASE WHEN NEW.target='cash_cents' THEN NEW.quantity ELSE 0 END,
 updated_at=datetime('now')
 WHERE user_id=NEW.user_id AND coins>=NEW.coins AND (NEW.target!='cash_cents' OR currency='INR');
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'Insufficient coins or incompatible wallet currency') END;
 INSERT INTO transaction_log(user_id,asset,amount,balance_before,balance_after,event,reference_id)
 SELECT NEW.user_id,'coins',0,coins,coins,'conversion_'||NEW.target,NEW.request_id FROM wallets WHERE user_id=NEW.user_id;
END;
CREATE TRIGGER conversion_immutable_update BEFORE UPDATE ON wallet_conversions BEGIN SELECT RAISE(ABORT,'Conversions are immutable'); END;
CREATE TRIGGER conversion_immutable_delete BEFORE DELETE ON wallet_conversions BEGIN SELECT RAISE(ABORT,'Conversions are immutable'); END;
