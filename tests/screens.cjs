const {chromium}=require('playwright'),fs=require('fs');
(async()=>{const b=await chromium.launch();
for(const url of ['http://game.test/','https://hinarueki.github.io/Initiation/']){const ctx=await b.newContext({viewport:{width:390,height:750},serviceWorkers:'block'}),p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
await ctx.route('**/*',r=>r.request().url().includes('workers.dev')?r.abort():r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(__dirname+'/../index.html','utf8').replace('new Date(2027,0,7)','new Date(2020,0,7)')}));
await p.goto(url);const bad=[];
const states={island:{area:0},boss:{area:2,grade:1,tab:'hunt',boss:{hp:1e9,full:1e9,time:30}},world:{area:5,grade:3,tab:'hunt',wb:{day:1,time:30,full:1e15,hp:1e15,used:-1,c:3,q:5}},free:{area:5,grade:3},god:{area:5,grade:8},dung:{area:4,grade:2,tab:'hunt',delve:null}};
for(const [n,st] of Object.entries(states))for(const tab of ['island','hunt','gather','bounty','gear','hero','journal']){
 await p.evaluate(([st,tab])=>{const d=Object.assign(fresh(),{name:'Tester',style:'Melee',t:Date.now()-5000,tab},st);if(st.wb||st.boss)d.tab=tab;const v=JSON.stringify(d);localStorage.setItem(KEY,v);window.addEventListener('pagehide',()=>localStorage.setItem(KEY,v));window.onbeforeunload=null;Storage.prototype.setItem=((o)=>function(k,x){if(k!==KEY||x===v)return o.call(this,k,x)})(Storage.prototype.setItem)},[st,tab]);
 errs.length=0;await p.reload();await p.waitForTimeout(250);const ok=await p.evaluate(()=>!!S.name&&document.querySelectorAll('#tabs button').length>0);if(errs.length||!ok)bad.push(n+'/'+tab+' '+errs[0])}
console.log(url,'broken:',bad.length,bad.slice(0,4));await ctx.close()}
await b.close()})();
