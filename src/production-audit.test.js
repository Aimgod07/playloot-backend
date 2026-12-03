import test from 'node:test';
import assert from 'node:assert/strict';
import {authenticate} from './lib/auth.js';
import {sha256} from './lib/util.js';
import {recordAutomaticScore} from './routes/automatic-scores.js';
import {eventPublic} from './routes/events.js';

test('malformed session cookies do not throw or authenticate',async()=>{
 const session=await authenticate(new Request('https://api.test',{headers:{cookie:'pl_session=%ZZ'}}),{});
 assert.equal(session,null);
});
test('invalid session expiry fails closed',async()=>{
 const hash=await sha256('token');let removed=false;
 const DB={prepare(){return {bind(){return this},first:async()=>({token_hash:hash,expires_at:'invalid'}),run:async()=>{removed=true}}}};
 assert.equal(await authenticate(new Request('https://api.test',{headers:{authorization:'Bearer token'}}),{DB}),null);
 assert.equal(removed,true);
});
test('browser scores are recorded as pending rather than prize-eligible approved records',async()=>{
 let queries=[];let reads=0;
 const DB={prepare(sql){return {bind(){return this},first:async()=>++reads===1?null:{game_id:'courtside',session_id:'session',status:'pending'}}},batch:async rows=>rows};
 const original=DB.prepare;DB.prepare=sql=>{queries.push(sql);return original(sql)};
 const response=await recordAutomaticScore({DB},{id:'session',game_code:'courtside',started:1},'player',{score:123,runId:'run'},5);
 assert.equal(response.status,200);
 assert.match(queries.find(sql=>sql.includes('INSERT OR IGNORE')),/pending/);
 assert.doesNotMatch(queries.find(sql=>sql.includes('INSERT OR IGNORE')),/approved/);
});
test('score prizes cannot credit a wallet while results remain client supplied',async()=>{
 let batches=0;
 const DB={prepare(sql){return {bind(){return this},all:async()=>({results:[{id:'score',value:'true'}]}),first:async()=>sql.includes('live_events')?{id:'event',kind:'score',enabled:1,ends_at:1}:null}},batch:async()=>{batches++}};
 const response=await eventPublic(new Request('https://api.test/api/events/event/claim',{method:'POST'}),{DB},{user:{id:'player'}},'/api/events/event/claim');
 assert.equal(response.status,409);assert.equal(batches,0);
});
