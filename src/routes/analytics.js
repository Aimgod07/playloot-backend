import {json,fail,randomId,readJsonStrict,sha256} from '../lib/util.js';
import {processBroadcasts} from './broadcasts.js';
const clean=(v,n=160)=>typeof v==='string'?v.trim().slice(0,n):'';
const offsetOf=url=>Math.max(0,Math.min(1e7,Number.parseInt(url.searchParams.get('offset')||'0',10)||0));
async function queueBlockNotice(env,userId,reason,ctx){
 const id=`block_${crypto.randomUUID().replaceAll('-','')}`,title='Your Playloot account was blocked',body=`Reason: ${reason}`,path='/Profile',now=Math.floor(Date.now()/1000);
 const hash=await sha256(JSON.stringify([title,body,path,userId]));
 const statements=[
  env.DB.prepare(`INSERT INTO notification_broadcasts(id,payload_hash,title,body,path,status,created_at,inbox_count) VALUES(?,?,?,?,?,'queued',?,1)`).bind(id,hash,title,body,path,now),
  env.DB.prepare('INSERT INTO notifications(id,user_id,text,path) VALUES(?,?,?,?)').bind(`${id}:${userId}`,userId,`${title} — ${body}`,path)
 ];
 if(env.VAPID_PUBLIC_KEY&&env.VAPID_PRIVATE_KEY)statements.push(env.DB.prepare(`INSERT OR IGNORE INTO broadcast_deliveries(broadcast_id,channel,target,user_id,next_at) SELECT ?,'web',endpoint,user_id,? FROM push_subscriptions WHERE user_id=?`).bind(id,now,userId));
 if(env.FCM_SERVICE_ACCOUNT)statements.push(env.DB.prepare(`INSERT OR IGNORE INTO broadcast_deliveries(broadcast_id,channel,target,user_id,next_at) SELECT ?,'android',token,user_id,? FROM native_push_devices WHERE user_id=?`).bind(id,now,userId));
 await env.DB.batch(statements);ctx?.waitUntil(processBroadcasts(env));return id;
}
export async function analyticsAdmin(request,env,path,ctx){
 const url=new URL(request.url),method=request.method;
 if(path==='/api/pms/analytics/summary'&&method==='GET'){
  return json(await env.DB.prepare(`SELECT (SELECT COUNT(*) FROM users) AS users,(SELECT COUNT(*) FROM users WHERE banned=1) AS blockedUsers,
   (SELECT COUNT(*) FROM grogame_sessions) AS sessions,(SELECT IFNULL(SUM(coins_collected),0) FROM grogame_sessions) AS coins,
   (SELECT IFNULL(SUM(active_seconds),0) FROM grogame_sessions) AS seconds,
   (SELECT COUNT(*) FROM grogame_sessions WHERE started_at>=datetime('now','-24 hours')) AS sessionsToday`).first());
 }
 if(path==='/api/pms/analytics/users'&&method==='GET'){
  const q=clean(url.searchParams.get('q'),80),offset=offsetOf(url);
  const rows=await env.DB.prepare(`SELECT u.id,u.name,u.handle,u.email,u.banned,u.created_at,a.last_login_at,
   COUNT(g.session_id) AS sessions,IFNULL(SUM(g.coins_collected),0) AS coins,IFNULL(SUM(g.active_seconds),0) AS seconds,
   MAX(g.started_at) AS lastPlayed,(SELECT reason FROM user_blocks b WHERE b.user_id=u.id AND b.unblocked_at IS NULL ORDER BY b.blocked_at DESC LIMIT 1) AS blockReason
   FROM users u LEFT JOIN user_authentication a ON a.user_id=u.id LEFT JOIN grogame_sessions g ON g.user_id=u.id
   WHERE (?1='' OR instr(lower(u.name||' '||u.handle||' '||u.email),lower(?1))>0)
   GROUP BY u.id ORDER BY COALESCE(lastPlayed,a.last_login_at,u.created_at) DESC LIMIT 51 OFFSET ?2`).bind(q,offset).all();
  return json({rows:rows.results.slice(0,50),hasMore:rows.results.length>50,offset});
 }
 const detail=path.match(/^\/api\/pms\/analytics\/users\/([^/]+)$/);
 if(detail&&method==='GET'){
  const userId=decodeURIComponent(detail[1]),offset=offsetOf(url);
  const user=await env.DB.prepare(`SELECT u.id,u.name,u.handle,u.email,u.banned,u.created_at,a.last_login_at,a.login_count,
   (SELECT reason FROM user_blocks b WHERE b.user_id=u.id AND b.unblocked_at IS NULL ORDER BY b.blocked_at DESC LIMIT 1) AS blockReason
   FROM users u LEFT JOIN user_authentication a ON a.user_id=u.id WHERE u.id=?`).bind(userId).first();
  if(!user)return fail('User not found',404);
  const sessions=await env.DB.prepare(`SELECT session_id AS sessionId,game_id AS gameId,game_title AS gameTitle,score,score_reported AS scoreReported,
   coins_collected AS coins,active_seconds AS seconds,started_at AS startedAt,ended_at AS endedAt,last_seen_at AS lastSeenAt
   FROM grogame_sessions WHERE user_id=? ORDER BY started_at DESC LIMIT 101 OFFSET ?`).bind(userId,offset).all();
  return json({user,sessions:sessions.results.slice(0,100),hasMore:sessions.results.length>100,offset});
 }
 const action=path.match(/^\/api\/pms\/analytics\/users\/([^/]+)\/(block|unblock)$/);
 if(action&&method==='POST'){
  const userId=decodeURIComponent(action[1]),kind=action[2],user=await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(userId).first();
  if(!user)return fail('User not found',404);
  if(kind==='block'){
   const {data,error}=await readJsonStrict(request);if(error)return error;
   const reason=clean(data?.reason,500);if(reason.length<5)return fail('Enter a clear blocking reason (at least 5 characters)',400,'reason_required');
   const blockId=randomId('blk');
   await env.DB.batch([env.DB.prepare('UPDATE users SET banned=1 WHERE id=?').bind(userId),env.DB.prepare('INSERT INTO user_blocks(id,user_id,reason) VALUES(?,?,?)').bind(blockId,userId,reason),env.DB.prepare(`INSERT INTO security_events(user_id,event,details) VALUES(?,'admin_block',?)`).bind(userId,JSON.stringify({blockId,reason,actor:'pms-admin'})),env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(userId)]);
   return json({ok:true,blocked:true,notificationId:await queueBlockNotice(env,userId,reason,ctx)});
  }
  await env.DB.batch([env.DB.prepare('UPDATE users SET banned=0 WHERE id=?').bind(userId),env.DB.prepare("UPDATE user_blocks SET unblocked_at=datetime('now') WHERE user_id=? AND unblocked_at IS NULL").bind(userId),env.DB.prepare(`INSERT INTO security_events(user_id,event,details) VALUES(?,'admin_unblock','{"actor":"pms-admin"}')`).bind(userId)]);
  return json({ok:true,blocked:false});
 }
 return fail('Analytics route not found',404,'not_found');
}
