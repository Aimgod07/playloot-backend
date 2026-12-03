import test from 'node:test';
import assert from 'node:assert/strict';
import { claimPlayRoute } from './routes/rewards.js';

test('a claimed duration cannot bypass the server minimum', async () => {
  let writes = 0;
  const env = {
    MIN_CLAIM_SECONDS: '120',
    DB: { prepare(sql) { return {
      bind() { return this; },
      async first() {
        if (sql.includes('FROM play_sessions')) return {
          id: 'play-1', claimed: 0, gameCode: 'game-1', title: 'Game', elapsedSeconds: 30,
        };
        return null;
      },
      async run() { writes += 1; },
    }; } },
  };

  const response = await claimPlayRoute({ user: { id: 'user-1' } }, env, {
    sessionId: 'play-1', seconds: 7200,
  });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error.code, 'too_soon');
  assert.equal(writes, 0);
});

for (const [elapsedSeconds, expectedCoins] of [[120, 0], [179, 0], [180, 10], [240, 20]]) {
  test(`play awards ${expectedCoins} coins after ${elapsedSeconds} server seconds`, async () => {
    const play = { id: 'play-1', claimed: 0, gameCode: 'game-1', title: 'Game', elapsedSeconds };
    const wallet = { coins: 50, diamonds: 0 };
    const ledger = [];
    const prepare = (sql) => ({
      sql,
      bind(...args) { this.args = args; return this; },
      async first() {
        if (sql.includes('FROM play_sessions')) return play;
        if (sql.includes('FROM wallets')) return wallet;
        if (sql.includes('FROM users')) return null;
        return null;
      },
      async run() {
        if (sql.includes('UPDATE play_sessions')) {
          if (play.claimed) return { meta: { changes: 0 } };
          play.claimed = 1;
          play.seconds = this.args[0];
          play.coinsAwarded = this.args[1];
        }
        if (sql.includes('UPDATE wallets')) wallet.coins += this.args[0];
        if (sql.includes('INSERT INTO reward_ledger')) ledger.push(this.args);
        return { meta: { changes: 1 } };
      },
    });
    const env = { MIN_CLAIM_SECONDS: '120', DB: {
      prepare,
      async batch(statements) { return Promise.all(statements.map((statement) => statement.run())); },
    } };

    // The submitted timer is intentionally false; only the server duration counts.
    const result = await claimPlayRoute({ user: { id: 'user-1' } }, env, {
      sessionId: 'play-1', seconds: 7200,
    });
    assert.equal(result.coinsAwarded, expectedCoins);
    assert.equal(result.coins, 50 + expectedCoins);
    assert.equal(play.coinsAwarded, expectedCoins);
    assert.equal(ledger.length, expectedCoins ? 1 : 0);

    play.coinsAwarded = expectedCoins;
    const duplicate = await claimPlayRoute({ user: { id: 'user-1' } }, env, { sessionId: 'play-1' });
    assert.equal(duplicate.alreadyClaimed, true);
    assert.equal(duplicate.coinsAwarded, expectedCoins);
    assert.equal(wallet.coins, 50 + expectedCoins);
  });
}
