// opens every tab in several states, on a test address and on the live address, and lists anything that breaks
const {chromium}=require('playwright'),fs=require('fs');
const html=fs.readFileSync(__dirname+'/../index.html','utf8').replace('new Date(2027,0,7)','new Date(2020,0,7)').replace('if(festive())return null;const now','if(localStorage.season)return{k:localStorage.season,id:localStorage.season+"-t",end:Date.now()+9e7};return null;const now');
const states={island:{area:0},boss:{area:2,grade:1,tab:'hunt',boss:{hp:1e9,full:1e9,time:30}},shelves:{area:5,grade:3,evo:3,tp:3e4},world:{area:5,grade:3,departed:true,tab:'hunt',wb:{day:1,time:30,full:1e15,hp:1e15,used:-1,c:3,q:5}},free:{area:5,grade:3,departed:true,gold:1e5,camp:1,campLv:7,folk:{guard:2,hone:1}},
 story:{area:5,grade:5,departed:true,gold:1e6,wq:{w:5,ch:2,st:1,p:[1,2]},wc:{3:0,4:1}},god:{area:5,grade:8,departed:true,camp:1,campLv:10,folk:{guard:2,hone:2,study:2,scout:1,trade:1},town:'Stay',won:1,souls:5,wq:{w:8,ch:4,st:0,p:[0,0]},wc:{3:0,4:1,5:0,6:1,7:0,8:1}},dung:{area:4,grade:2,tab:'hunt',delve:null},
 reborn:{area:5,grade:3,evo:3,departed:true,camp:1,campLv:10,mon:2,lives:2,souls:40,sp:20,twist:'glass',tree:{start:1,quick:1,lucky:1},open:{rebirth:1,tower:1},titles:['Who Came','Twice Born'],wear:'Who Came',keepsakes:['sun'],kw:'sun',twb:60,kills:5000},
 tower:{area:5,grade:4,evo:4,departed:true,tab:'hunt',open:{tower:1},climb:{n:30,from:26,top:29,life:60,dmg:1.5,hurt:1,haste:1,calm:2,s:9,xp:9,mat:9,more:[],full:1e15,hp:1e15,time:40,used:-1,choice:0,c:4,q:4,mods:['savage']}},
 landing:{area:5,grade:4,evo:4,departed:true,tab:'hunt',climb:{n:30,from:26,top:30,life:60,dmg:1,hurt:1,haste:0,calm:0,s:9,xp:9,mat:9,more:[],full:9,hp:0,time:9,used:-1,choice:20,opts:['edge','rest','pact'],c:4,q:4,mods:[]}},
 season:{area:5,grade:4,evo:4,departed:true,camp:1,campLv:5,fest:{id:'hollow-t',k:'hollow',n:600,got:1,s:0},keepsakes:['hollow'],kw:'hollow'}};
(async()=>{const b=await chromium.launch();
const check=async(url,names)=>{const ctx=await b.newContext({viewport:{width:390,height:750},serviceWorkers:'block'}),p=await ctx.newPage(),errs=[],bad=[];p.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/*',r=>r.request().url().includes('workers.dev')?r.abort():r.fulfill({contentType:'text/html; charset=utf-8',body:html}));
 await p.goto(url);
 for(const n of names)for(const tab of ['island','hunt','gather','bounty','gear','hero','journal']){const st=states[n];
  await p.evaluate(([st,tab])=>{const d=Object.assign(fresh(),{name:'Tester',style:'Melee',t:Date.now()-5000,tab},st);if(st.wb||st.boss||st.climb)d.tab=tab;localStorage.season=st.fest?st.fest.k:'';const v=JSON.stringify(d);localStorage.setItem(KEY,v);window.addEventListener('pagehide',()=>localStorage.setItem(KEY,v));window.onbeforeunload=null;Storage.prototype.setItem=((o)=>function(k,x){if(k!==KEY||x===v)return o.call(this,k,x)})(Storage.prototype.setItem)},[st,tab]);
  errs.length=0;await p.reload();await p.waitForTimeout(250);const ok=await p.evaluate(()=>!!S.name&&document.querySelectorAll('#tabs button').length>0);if(errs.length||!ok)bad.push(n+'/'+tab+' '+errs[0])}
 await ctx.close();return bad};
// four pages at a time, so the whole check stays short
const all=Object.keys(states),half=all.length/2;
for(const url of ['http://game.test/','https://hinarueki.github.io/Initiation/'])await(async()=>{const bad=(await Promise.all([all.slice(0,half/2),all.slice(half/2,half),all.slice(half,half*1.5),all.slice(half*1.5)].map(x=>check(url,x)))).flat();console.log(url,'broken:',bad.length,bad.slice(0,4))})();
await b.close()})();
