// Offline registration, routing and RPC contract smoke test. Never contacts Supabase.
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
const app={innerHTML:'',querySelectorAll:()=>[]};
const nodes=new Map([['app',app]]);
function node(id){if(!nodes.has(id)) nodes.set(id,{hidden:true,innerHTML:'',value:'',querySelectorAll:()=>[],querySelector:()=>node('child'),scrollIntoView(){}});return nodes.get(id);}
const listeners={};const storage=new Map();
globalThis.document={getElementById:node,addEventListener:(name,fn)=>listeners[name]=fn};
globalThis.window={APP_CONFIG:{SUPABASE_URL:'https://mock.invalid',SUPABASE_ANON_KEY:'sb_publishable_mock'},addEventListener:(name,fn)=>listeners[name]=fn};
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
globalThis.location={hash:'#login'};
let calls=[];globalThis.fetch=async(url,opts)=>{calls.push({url,opts});return {ok:true,text:async()=>JSON.stringify(false)}};
const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');const files=[...source.matchAll(/import\s+\w+\s+from\s+['"](.+?)['"]/g)].map(x=>x[1]);const ctx=Object.create(null);
for(const f of files){const m=await import(new URL('../src/'+f.replace(/^\.\//,''),import.meta.url));m.default(ctx);}
assert.equal(files.length,23);await ctx.render();assert.match(app.innerHTML,/Production Chain/);assert.match(calls[0].url,/needs_setup$/);assert.equal(calls[0].opts.headers.apikey,'sb_publishable_mock');
const admin={id:1,name:'Test',role:'admin',stage_id:2};ctx.setSession({token:'mock-token',user:admin});assert.equal(ctx.T(),'mock-token');
const stages=['Order Received','Stock Picking','Model Verification','Cover Printing','Tempered Glass','Packing','Label Printing','Shipped'].map((name,i)=>({id:i+1,position:i+1,name,active:true,limit_hours:4}));
ctx.rpc=async(fn)=>{assert.equal(fn,'admin_data');return {stages,users:[]}};location.hash='#admin';await ctx.render();assert.match(app.innerHTML,/MASTER ADMIN/);assert.match(node('ab').innerHTML,/Production sequence/);assert.match(node('ab').innerHTML,/Tempered Glass/);
const views={scan:'viewScan',dash:'viewDash',search:'viewSearch',chain:'viewChain',employees:'viewEmployees',overview:'viewOverview',analytics:'viewAnalytics',admin:'viewAdmin'};
for(const [route,fn] of Object.entries(views)){ctx[fn]=()=>route;location.hash='#'+route;assert.equal(await ctx.render(),route);}
ctx.session.user.role='member';location.hash='#admin';assert.equal(await ctx.render(),'scan');ctx.installActions();assert.equal(typeof listeners.click,'function');
console.log('PASS: 23 modules registered; mocked login and stage UI; all 8 admin routes; member route restriction; RPC headers; action binding. No live requests.');
