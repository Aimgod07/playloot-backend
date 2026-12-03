import {json,fail,randomId} from '../lib/util.js';

export async function recordAutomaticScore(env,play,userId,payload,time) {
  if(typeof payload.score!=='number'||!Number.isSafeInteger(payload.score)||payload.score<0||payload.score>1000000000)
    return fail('Score must be a non-negative integer');
  const runId=payload.runId??'legacy';
  if(typeof runId!=='string'||!/^[a-zA-Z0-9:_-]{1,120}$/.test(runId))return fail('Invalid run ID');
  const existing=await env.DB.prepare('SELECT * FROM game_score_records WHERE session_id=? AND run_id=?').bind(play.id,runId).first();
  if(existing)return json({...existing,gameId:existing.game_id,sessionId:existing.session_id});
  if(play.claimed||play.closed_at||time-play.started>7200)return fail('Active game session required',409);
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO game_score_records(id,session_id,run_id,player_id,game_id,score,duration_seconds,submitted_at,status)
      SELECT ?,?,?,?,?,?,MIN(7200,MAX(0,?-COALESCE((SELECT MAX(submitted_at) FROM game_score_records WHERE session_id=?),?))),?,'pending'`)
      .bind(randomId('score'),play.id,runId,userId,play.game_code,payload.score,time,play.id,play.started,time),
    env.DB.prepare(`UPDATE grogame_sessions SET score=MAX(score,(SELECT MAX(score) FROM game_score_records WHERE session_id=?)),score_reported=1,last_seen_at=datetime('now')
      WHERE session_id=? AND user_id=?`).bind(play.id,play.id,userId)
  ]);
  const saved=await env.DB.prepare('SELECT * FROM game_score_records WHERE session_id=? AND run_id=?').bind(play.id,runId).first();
  return json({...saved,gameId:saved.game_id,sessionId:saved.session_id});
}

export async function scoreRecords(request,env) {
  const url=new URL(request.url);
  const offset=Math.max(0,Math.min(10000000,parseInt(url.searchParams.get('offset')||'0',10)||0));
  const player=url.searchParams.get('playerId')||'',game=url.searchParams.get('gameId')||'';
  const result=await env.DB.prepare(`SELECT s.*,u.name,u.handle FROM game_score_records s JOIN users u ON u.id=s.player_id
    WHERE (?1='' OR s.player_id=?1) AND (?2='' OR s.game_id=?2)
    ORDER BY s.submitted_at DESC,s.id DESC LIMIT 101 OFFSET ?3`).bind(player,game,offset).all();
  return json({records:result.results.slice(0,100),hasMore:result.results.length>100,offset});
}
