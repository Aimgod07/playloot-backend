import {json} from '../lib/util.js';
const check=async(id,name,fn)=>{const started=Date.now();try{const message=await fn();return{id,name,status:'online',ok:true,latencyMs:Date.now()-started,message:message||'Operational'}}catch(e){return{id,name,status:'offline',ok:false,latencyMs:Date.now()-started,message:String(e?.message||e).slice(0,180)}}};
const ping=async url=>{const r=await fetch(url,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(5000)});if(r.status>=500)throw new Error(`HTTP ${r.status}`);return `HTTP ${r.status}`};
export async function healthAdmin(env){
 const providers=await env.DB.prepare('SELECT id,name,endpoint FROM game_providers WHERE enabled=1').all();
 const services=await Promise.all([
  check('worker','API worker',async()=>'Serving this request'),check('database','D1 database',async()=>{await env.DB.prepare('SELECT 1 AS ok').first();return 'Queries working'}),
  check('media','R2 media storage',async()=>{await env.MEDIA.list({limit:1});return 'Bucket reachable'}),check('player-web','Player web app',()=>ping('https://playloot.pages.dev')),check('pms-web','PMS web app',()=>ping('https://playloot-pms.pages.dev')),
  check('catalog','Game catalog',async()=>{const r=await env.DB.prepare('SELECT COUNT(*) AS n FROM game_providers WHERE enabled=1').first();return `${r?.n||0} provider(s) enabled`}),
  {id:'web-push',name:'Web push',status:env.VAPID_PUBLIC_KEY&&env.VAPID_PRIVATE_KEY?'online':'degraded',ok:!!(env.VAPID_PUBLIC_KEY&&env.VAPID_PRIVATE_KEY),latencyMs:null,message:env.VAPID_PUBLIC_KEY&&env.VAPID_PRIVATE_KEY?'Configured':'VAPID keys not configured'},
  {id:'android-push',name:'Android push',status:env.FCM_SERVICE_ACCOUNT?'online':'degraded',ok:!!env.FCM_SERVICE_ACCOUNT,latencyMs:null,message:env.FCM_SERVICE_ACCOUNT?'Configured':'Firebase service account not configured'},
  check('payments','Payment processing',async()=>{const r=await env.DB.prepare('SELECT COUNT(*) AS n FROM payment_providers WHERE enabled=1').first();return `${r?.n||0} provider(s) enabled`}),
  ...providers.results.map(p=>check(`provider-${p.id}`,`${p.name} game provider`,()=>ping(p.endpoint)))
 ]);
 const offline=services.filter(s=>s.status==='offline').length,degraded=services.filter(s=>s.status==='degraded').length;
 return json({status:offline?'offline':degraded?'degraded':'online',checkedAt:new Date().toISOString(),services});
}
