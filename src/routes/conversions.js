import {json,fail} from '../lib/util.js';
export async function convertWallet(request,env,session){
 if(request.method!=='POST')return fail('Method not allowed',405);
 const p=await request.json().catch(()=>null);
 if(!p||!['diamonds','cash_cents'].includes(p.target)||!Number.isSafeInteger(p.coins)||p.coins<1||p.coins>1000000000||!/^[a-zA-Z0-9_-]{16,100}$/.test(p.requestId||''))return fail('Invalid conversion request');
 const step=p.target==='diamonds'?10:1000;
 if(p.coins%step!==0)return fail('Use multiples of '+step+' coins');
 const quantity=p.target==='diamonds'?p.coins/10:p.coins;
 try{
 await env.DB.prepare('INSERT INTO wallet_conversions(user_id,request_id,target,coins,quantity) VALUES(?,?,?,?,?) ON CONFLICT(user_id,request_id) DO NOTHING').bind(session.user.id,p.requestId,p.target,p.coins,quantity).run();
 }catch(error){if(String(error).includes('Insufficient'))return fail('Not enough coins or wallet currency is not INR',409);throw error;}
 const saved=await env.DB.prepare('SELECT target,coins,quantity FROM wallet_conversions WHERE user_id=? AND request_id=?').bind(session.user.id,p.requestId).first();
 if(saved.target!==p.target||saved.coins!==p.coins)return fail('This request ID was already used for another conversion',409);
 return json({...saved,wallet:await env.DB.prepare('SELECT * FROM wallets WHERE user_id=?').bind(session.user.id).first()});
}
