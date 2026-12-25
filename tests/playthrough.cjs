const {chromium}=require('playwright'),fs=require('fs'),{DatabaseSync}=require('node:sqlite');
(async()=>{const w=(await import('../worker/index.mjs')).default;
const sql=new DatabaseSync(':memory:'),stmt=(q,a=[])=>({bind:(...x)=>stmt(q,x),first:async()=>sql.prepare(q).get(...a)??null,all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>sql.prepare(q).run(...a)});
const env={DB:{prepare:q=>stmt(q),batch:async l=>{for(const s of l)await s.run()}}};
const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:390,height:780},serviceWorkers:'block'}),p=await ctx.newPage(),errs=[],shots=[];p.on('pageerror',e=>errs.push(e.message+' '+e.stack.split('\n').slice(1,5).join(' | ')));
await ctx.route('https://hinarueki.github.io/**',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(__dirname+'/../index.html','utf8').replace('new Date(2027,0,7)','new Date(2020,0,7)')}));
await ctx.route('https://initiation.mmohinarueki.workers.dev/**',async r=>{const q=r.request(),res=await w.fetch(new Request(q.url(),{method:q.method(),headers:{Origin:'https://hinarueki.github.io'},body:q.method()==='POST'?q.postData():undefined}),env);r.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()})});
const snap=async()=>{await p.waitForTimeout(500);shots.push((await p.screenshot({type:'jpeg'})).toString('base64'))};
await p.goto('https://hinarueki.github.io/Initiation/');await p.evaluate(()=>{localStorage.setItem('initiation9','{"name":"Old"}')});await p.reload();
console.log('start note',(await p.textContent('#ev')).includes('starts again'));
await p.click('#ev button');await p.click('#talk button');await p.fill('#talk input','Tester');await p.click('#talk button');await p.click('#talk button >> nth=0');await p.click('#talk button.go');await p.waitForTimeout(9000);
console.log('news popup',await p.locator('#news').isVisible(),await p.evaluate(()=>[S.tab,S.area,S.style]+''));await snap();await p.evaluate(()=>el('quest').scrollIntoView());await snap();
const log=await p.evaluate(()=>{const out=[];const strong=()=>{S.st.Damage=Math.max(S.st.Damage,4000*(S.grade+1));S.encT=1e9;S.lurkT=1e9};
 for(let a=0;a<5;a++){strong();let k=0;S.enc=null;

  while(!tasksDone()&&k++<5000){const t=AREAS[S.area].t.find(([,n],i)=>(S.prog[i]||0)<n)[0];
   if(t==='gather'){S.hunting=false;S.job={s:'mine',n:0};tick()}else if(t==='bounty'){S.bounty={tier:0,rar:0,type:'kill',n:1,have:1,rew:[]};claim()}
   else if(t==='dungeon'){if(!S.delve){addMat(1e7);S.keys=3;dfsel=0;enter(2)}if(S.delve.choice)delveChoose('rest');else{S.delve.hp=0;settle()}}else{S.job=null;S.hunting=true;if(!S.foe)spawn();S.foe.hp=0;levels(settle)}}
  out.push(a+' tasks '+tasksDone()+' grade '+S.grade+' race '+race()+'/'+cap());
  if(AREAS[a].up){let n=0;while(race()<cap()&&n++<3000){levels(()=>{S.cx=Math.ceil(S.cx*1.05)+200;S.px+=500})}}
  challenge();if(!S.boss){out.push('NO BOSS '+a);break}S.boss.hp=0;levels(settle);out.push('beat '+a+' -> area '+S.area+' grade '+S.grade)}
 return out});
console.log(log);await p.waitForTimeout(1200);console.log('release shown',await p.locator('#freed').isVisible());await snap();await p.click('#freed button');await p.evaluate(()=>scrollTo(0,0));await p.evaluate(()=>el('map').scrollIntoView());await snap();
// world boss
await p.evaluate(()=>{wbStart()});await p.waitForTimeout(700);await snap();await p.evaluate(()=>{for(let i=0;i<61;i++)tick();draw(true)});await p.waitForTimeout(900);
await p.evaluate(()=>{S.tab='island';S.result=null;draw(true);el('wboss').scrollIntoView()});await p.waitForTimeout(900);await snap();console.log('board',await p.textContent('#wboss'));
sql.prepare('UPDATE raid SET week=week-1').run();await p.evaluate(()=>wbSync());await p.waitForTimeout(500);await p.click('#wboss button:has-text("Claim")');console.log('claimed',await p.evaluate(()=>S.result.label+' | '+S.result.got));
// every tab, rarities, save round trip, rebirth
console.log(await p.evaluate(()=>{for(const sl of SLOTS){const i=makeGear(sl,'hunter',5+Math.floor(Math.random()*3));addGear(i)}const c=[0,0,0,0,0,0,0,0];for(let i=0;i<300000;i++)c[rollOdds(GEAR_ODDS).q]++;
 for(const t of['island','hunt','gather','bounty','gear','hero','journal']){S.tab=t;draw(true)}S.tab='gear';S.gview='craft';draw(true);for(let q=5;q<8;q++){S.zone=S.grade;S.hunting=true;spawn(0);S.foe.q=q;S.tab='hunt';draw(true)}
 S.pick=null;S.skillTaken=0;draw(true);const n=readCode(saveCode());rebirth();return{rarity:c.map(x=>(x/3000).toFixed(3)).join(),import:!!n,rebirth:[S.grade,S.area,!!S.pid].join()}}));
await p.waitForTimeout(800);console.log('errors',[...new Set(errs)]);
const q=await b.newPage({viewport:{width:1600,height:1580}});await q.setContent('<body style="margin:0;display:flex;flex-wrap:wrap;gap:10px">'+shots.map(s=>`<img width=390 src="data:image/jpeg;base64,${s}">`).join('')+'</body>');await q.screenshot({path:require('os').tmpdir()+'/playthrough.png'});await b.close()})();
