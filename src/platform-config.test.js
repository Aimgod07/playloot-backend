import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pmsConfigRoute,savePmsConfigRoute} from './routes/pms.js';
test('publishing one platform preserves the other and legacy fallback',async()=>{
 const rows=new Map([['published',{branding:{appName:'Original'}}]]);
 const env={DB:{prepare(sql){let args=[];return {bind(...v){args=v;return this},async first(){const config=rows.get(args[0])||rows.get('published');return {configJson:JSON.stringify(config),updatedAt:'now'}},async run(){rows.set(args[1],JSON.parse(args[0]));return {success:true}}}}}};
 await savePmsConfigRoute(env,{platform:'web',config:{branding:{appName:'Web'}}});
 assert.equal((await pmsConfigRoute(env,'web')).config.branding.appName,'Web');
 assert.equal((await pmsConfigRoute(env,'apk')).config.branding.appName,'Original');
 await savePmsConfigRoute(env,{platform:'apk',config:{branding:{appName:'Android'}}});
 assert.equal((await pmsConfigRoute(env,'web')).config.branding.appName,'Web');
 assert.equal((await pmsConfigRoute(env,'apk')).config.branding.appName,'Android');
 assert.equal(rows.get('published').branding.appName,'Original');
});
