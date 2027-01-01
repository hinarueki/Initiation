const {chromium}=require('playwright'),fs=require('fs'),{DatabaseSync}=require('node:sqlite');
(async()=>{const w=(await import('../worker/index.mjs')).default;
const sql=new DatabaseSync(':memory:'),stmt=(q,a=[])=>({bind:(...x)=>stmt(q,x),first:async()=>sql.prepare(q).get(...a)??null,all:async()=>({results:sql.prepare(q).all(...a)}),run:async()=>sql.prepare(q).run(...a)});
const env={DB:{prepare:q=>stmt(q),batch:async l=>{for(const s of l)await s.run()}}};
const b=await chromium.launch(),errs=[],shots=[],html=fs.readFileSync(__dirname+'/../index.html','utf8').replace('new Date(2027,0,7)','new Date(2020,0,7)').replace('if(festive())return null;const now','if(localStorage.season)return{k:localStorage.season,id:localStorage.season+"-t",end:Date.now()+9e7};return null;const now');
// one part of the game in a browser of its own. The parts do not depend on each other, so they run at the same time
const part=async(name,live,run)=>{const ctx=await b.newContext({viewport:{width:390,height:780},serviceWorkers:'block'}),p=await ctx.newPage(),lines=[],mine=[];p.on('pageerror',e=>errs.push(name+': '+e.message+' '+e.stack.split('\n').slice(1,5).join(' | ')));
await ctx.route(/^https:\/\/(hinarueki\.github\.io|preview\.test)\//,r=>r.fulfill({contentType:'text/html',body:html}));
await ctx.route('https://initiation.mmohinarueki.workers.dev/**',async r=>{if(!live)return r.abort();const q=r.request(),res=await w.fetch(new Request(q.url(),{method:q.method(),headers:{Origin:'https://hinarueki.github.io'},body:q.method()==='POST'?q.postData():undefined}),env);r.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()})});
const log=(...a)=>lines.push(a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ')),snap=async()=>{await p.waitForTimeout(400);mine.push((await p.screenshot({type:'jpeg'})).toString('base64'))};
// goes through one grade-up scene, taking the first choice each time
let risen=0;const inRise=()=>p.evaluate(()=>!!stageOff&&el('talk').classList.contains('asc'));
const ceremony=async()=>{for(let n=0;n<150&&await inRise();n++){await p.evaluate(()=>{const c=document.querySelector('#talk button.ascc'),b=document.querySelector('#talk.asc button.go');if(c&&b&&b.disabled)c.click();if(b&&!b.disabled)b.click();else el('room').querySelector('canvas').click()});await p.waitForTimeout(risen?60:200)}
 if(await inRise())throw Error('the grade-up scene did not end');if(!risen++)await snap();await p.waitForTimeout(700)};
// clicks through a story scene, taking the first answer when there is a choice, and says how many pages it had. After a guardian the grade-up scene comes first
const through=async(skip)=>{let n=0;await p.waitForSelector('#talk button',{state:'visible',timeout:9000});if(await inRise()){await ceremony();await p.waitForSelector('#talk button',{state:'visible',timeout:9000})}while(n<60&&await p.evaluate(()=>!el('room').hidden&&!el('room').classList.contains('out')&&!!document.querySelector('#talk button'))){const go=p.locator('#talk button.go');await (await go.count()?go.first():p.locator('#talk button').first()).click({timeout:400}).catch(()=>{});n++;await p.waitForTimeout(20)}if(skip){await p.waitForTimeout(1500);await p.click('#roomx',{timeout:5000})}await p.waitForFunction(()=>el('room').hidden,null,{timeout:9000});return n};
// every grade-up that is waiting
const grow=async()=>{for(let i=0;i<12&&await p.evaluate(()=>event());i++){if(!await inRise())await p.evaluate(()=>{draw(true);el('ev').querySelector('button.rise').click()});await ceremony();if(await p.evaluate(()=>!!stageOff))await through()}};
// a character who has just reached the given grade, away from the live site
const jump=g=>p.goto('https://preview.test/').then(()=>p.evaluate(g=>{midF();S.told=Object.fromEntries(TIPS.map(t=>[t[0],1]));S.tips=[];S.un=Object.fromEntries(STEPS.map(x=>[x[0],1]));Object.assign(S,{grade:g,zone:g,area:5,departed:true,tp:0,prof:'Smith',profv:1,path:'Slayer',evo:g-1,camp:1,campLv:1,hunting:false});while(race()<TH[g])levels(()=>{S.cx=Math.ceil(S.cx*1.05)+200;S.px=S.px*1.05+500});S.skillTaken=earnedPicks();S.result=null;draw(true)},g));
try{await run({p,log,snap,through,grow,jump})}catch(e){errs.push(name+' stopped: '+e.message.slice(0,400))}
await ctx.close();shots.push(...mine);console.log('== '+name+'\n'+lines.join('\n'))};
const island=async({p,log,snap,through,grow})=>{
await p.goto('https://hinarueki.github.io/Initiation/');await p.evaluate(()=>{localStorage.setItem('initiation9','{"name":"Old"}')});await p.reload();
log('start note',(await p.textContent('#ev')).includes('starts again'));
await p.click('#ev button');await p.click('#talk button');await p.fill('#talk input','Tester');await p.click('#talk button');await p.click('#talk button >> nth=0');await p.click('#talk button.go');await p.waitForTimeout(9000);
log('news popup',await p.locator('#news').isVisible(),await p.evaluate(()=>[S.tab,S.area,S.style]+''));await snap();await p.evaluate(()=>el('quest').scrollIntoView());await snap();
const done=await p.evaluate(()=>{const out=[];const strong=()=>{S.st.Damage=Math.max(S.st.Damage,4000*(S.grade+1));S.encT=1e9;S.lurkT=1e9};
 for(let a=0;a<5;a++){strong();let k=0;S.enc=null;

  while(!tasksDone()&&k++<5000){const t=AREAS[S.area].t.find(([,n],i)=>(S.prog[i]||0)<n)[0];
   if(t==='gather'){S.hunting=false;S.job={s:'mine',n:0};tick()}else if(t==='bounty'){S.bounty={tier:0,rar:0,type:'kill',n:1,have:1,rew:[]};claim()}
   else if(t==='dungeon'){if(!S.delve){addMat(1e7);S.keys=3;dfsel=0;enter(2)}if(S.delve.choice)delveChoose('rest');else{S.delve.hp=0;settle()}}else{S.job=null;S.hunting=true;if(!S.foe)spawn();S.foe.hp=0;levels(settle)}}
  out.push(a+' tasks '+tasksDone()+' grade '+S.grade+' race '+race()+'/'+cap());
  if(AREAS[a].up){let n=0;while(race()<cap()&&n++<3000){levels(()=>{S.cx=Math.ceil(S.cx*1.05)+200;S.px+=500})}}
  challenge();if(!S.boss){out.push('NO BOSS '+a);break}S.boss.hp=0;levels(settle);out.push('beat '+a+' -> area '+S.area+' grade '+S.grade)}
 return out});
done.forEach(x=>log(x));
await snap();log('farewell pages',await through());await p.evaluate(()=>{scrollTo(0,0);S.result=null;draw(true)});await snap();
log('shelves',await p.evaluate(()=>{const had=S.tp;S.tp=6e4;draw(true);const b=[...el('shop').querySelectorAll('.hist')].find(x=>x.textContent.includes('Endless whetstone')).querySelector('button');b.click();const ok=!!S.perks.whet&&S.tp===53000;S.tp=had;draw(true);return ok}));
await p.evaluate(()=>[...el('shop').querySelectorAll('button')].pop().click());await p.evaluate(()=>[...el('shop').querySelectorAll('button')].pop().click());log('goodbye pages',await through(true),'departed',await p.evaluate(()=>S.departed&&S.tp===0&&S.gold>0));
await grow();
// world boss
await p.evaluate(()=>{wbStart()});await p.waitForTimeout(700);await snap();await p.evaluate(()=>{for(let i=0;i<61;i++)tick();draw(true)});await p.waitForTimeout(900);
await p.evaluate(()=>{S.tab='island';S.result=null;draw(true);el('wboss').scrollIntoView()});await p.waitForTimeout(900);await snap();log('board',await p.textContent('#wboss'));
sql.prepare('UPDATE raid SET week=week-1').run();await p.evaluate(()=>wbSync());await p.waitForTimeout(500);await p.evaluate(()=>{for(let i=0;i<9&&el('campdlg').open;i++)el('campdlg').querySelector('button.go').click();S.tips=[];el('tip').hidden=true});await p.waitForTimeout(500);await p.click('#wboss button:has-text("Claim")',{timeout:5000});log('claimed',await p.evaluate(()=>S.result.label+' | '+S.result.got));
};
const worlds=(from,to,end)=>async o=>{const{p,log,snap,through,grow,jump}=o;await jump(from);await grow();
// the six worlds: every chapter, every choice, every guardian
for(let w=from;w<=to;w++){let pages=0;
 for(let c=0;c<4;c++){await p.evaluate(()=>{S.st.Damage=1e6;S.encT=S.lurkT=1e9;S.enc=S.lurk=S.result=null;S.tab='island';if(S.grade<8)while(race()<cap())levels(()=>{S.cx=Math.ceil(S.cx*1.05)+200;S.px=S.px*1.05+500});draw(true);talk()});pages+=await through();
  await p.evaluate(()=>{const q=tale(),ch=q.ch;for(const[k,n]of TALES[q.w].ch[ch][2])for(let i=0;i<n;i++)levels(()=>quest(k));draw(true)})}
 const won=await p.evaluate(w=>{const out=[taleDone()];if(S.grade<8){startWorld();for(let i=0;i<200&&S.world;i++)tick()}S.lurk=null;S.enc=null;challenge();if(!S.boss)return'NO GUARDIAN '+w;const b=S.boss,name=bossName();
  // it can be answered, it hurts when it is not, and it ends in a win
  let right=0,hurt=0;b.full=b.hp=1e30;for(let i=0;i<50&&S.boss;i++){tick();if(b.mv&&b.mv.t<3){if(right<2){respond(answerFor(b,b.mv.k));right++}else{const l=b.life;bossLand(b);if(b.life<l)hurt++;b.life=100}}}
  if(!S.boss)return'LOST '+name;b.hp=0;levels(settle);out.push(name,right,hurt,S.grade,S.wc[w]);FX.finale=0;return out},w);
 await p.evaluate(()=>{FX.finale=0;draw(true)});log('world',w,'pages',pages,JSON.stringify(won),'ending',await through());await grow()}
if(end)await end(o)};
const god=async({p,log,through})=>{
log('talents and marks',await p.evaluate(()=>[Object.keys(S.tal).length,Object.keys(S.mk).length,S.ult,S.evo]+''),'won',await p.evaluate(()=>S.won));
// every tab, rarities, save round trip, rebirth
log(await p.evaluate(()=>{for(const sl of SLOTS){const i=makeGear(sl,'hunter',5+Math.floor(Math.random()*3));addGear(i)}const c=[0,0,0,0,0,0,0,0];for(let i=0;i<300000;i++)c[rollOdds(GEAR_ODDS).q]++;
 for(const t of['island','hunt','gather','bounty','gear','hero','journal']){S.tab=t;draw(true)}S.tab='gear';S.gview='craft';draw(true);for(let q=5;q<8;q++){S.zone=S.grade;S.hunting=true;spawn(0);S.foe.q=q;S.tab='hunt';draw(true)}
 S.pick=null;S.skillTaken=0;draw(true);const n=readCode(saveCode()),before=[S.inv.arms,S.town].join();return{before,rarity:c.map(x=>(x/3000).toFixed(3)).join(),import:!!n}}));
// the tower, a night away, a season, and a new life through the Warden's door
log('tower',await p.evaluate(()=>{S.auto=true;S.pick=null;S.boons=0;S.st.Damage=3e8;for(const k of['whirl','quake'])S.skills[k]=3;climbOn();const from=S.climb.n;let i=0;while(S.climb&&i++<4000){tick();S.tips=[]}return[from,S.twb,parOf(race()),i+'s',S.titles.includes('Stairclimber')]}));
log('away',await p.evaluate(()=>{S.boss=S.enc=S.lurk=S.result=null;S.scenes=[];S.hunting=true;document.querySelectorAll('dialog[open]').forEach(d=>d.close());S.t-=8*36e5;catchUp();showAway();const t=el('awaybox').innerText.replace(/\n+/g,' / ');el('awaydlg').close();return[!!awayRep,t]}));
await p.evaluate(()=>{localStorage.season='sun';festAt=0;festIs=null;S.scenes=[];S.camp=1;S.tab='island';S.enc=S.result=null;S.tips=[];S.ek=0;fest();draw(true)});log('season scene',await through());
log('season',await p.evaluate(()=>{const n0=S.fest.n;for(let i=0;i<600;i++)tick();const a=S.fest.n-n0;S.fest.n=99999;let n=0;while(festReady()&&n++<9)levels(festClaim);draw(true);const o=[S.fest.k,a,n,S.kw,S.keeps,S.titles.includes('Child of Midsummer')];localStorage.season='';festAt=0;festIs=null;S.scenes=[];draw(true);return o.concat(el('fest').hidden)}));
await p.evaluate(()=>{S.sp=40;for(const b in TREE)for(const[k]of TREE[b][2].slice(0,2))S.tree[k]=1;S.tree.odd=S.tree.heir=1;S.equip.Necklace=makeGear('Necklace','hunter',6);S.wear='Godslayer';S.earned=[{k:'bd',q:5}];S.wear=TITLES.bd[5];addMat(4000);S.boss=S.enc=S.result=null;S.scenes=[];S.tips=[];S.tab='hero';window.was={arms:S.inv.arms,town:S.town,mat:material(),sp:S.sp,wear:S.wear,style:S.style};draw(true);newLife()});
log('new life pages',await through());
log(await p.evaluate(()=>{setStyle(was.style);draw(true);const o={kept:was.arms===S.inv.arms&&was.town===S.town,fresh:!S.wq&&!Object.keys(S.tal).length&&!Object.keys(S.mk).length&&!S.ult,rebirth:[S.grade,S.area,S.lives,S.sp-was.sp,!!TWISTS[S.twist]].join(),half:Math.abs(material()/was.mat-.5)<.05,title:wearing()===was.wear,recalled:Object.keys(S.skills).length>=2,heirloom:!!S.equip.Necklace&&S.equip.Necklace.g===0,points:S.free>=60};for(const t of TAB_ORDER){S.tab=t;draw(true)}for(let i=0;i<600;i++)tick();o.alive=S.kills>0;return o}));
};
const camp=async({p,log,snap,through,grow,jump})=>{await jump(5);await grow();await snap();
// the camp grows, people arrive, and Wren has things to say
const met=[];for(let l=2;l<=10;l++){await p.evaluate(l=>{S.campLv=l;S.tab='gather';S.result=null;draw(true)},l);for(let i=0;i<4&&await p.evaluate(()=>campCalls());i++){await p.evaluate(()=>[...el('campbox').querySelectorAll('button.go')][0].click());met.push(await through())}}
log('camp scenes',met.length,await p.evaluate(()=>[Object.keys(S.folk).length,S.wren,S.town]+''));await snap();
log('gold shop',await p.evaluate(()=>{S.gold=1e12;let n=0;for(const[id,,,price,buy,out]of SHOP().flatMap(x=>x[1]))if(!(out&&out())){levels(buy);n++}for(const d of DEALS)if(!(d[5]&&d[5]())){levels(d[4]);n++}S.tab='island';draw(true);return n}));
};
// chests one by one and all at once, each god, a journey, the hill, and salvaging uniques
const treasure=async({p,log,snap,grow,jump,through})=>{await jump(4);await grow();
const need=(ok,what)=>{if(!ok)throw Error(what)},press=async text=>{await p.locator('#talk button:visible',{hasText:text}).first().click({timeout:9000})},quiet=()=>p.evaluate(()=>{S.tips=[];el('tip').hidden=true;S.boss=S.enc=S.result=S.lurk=null;S.scenes=[];S.encT=S.lurkT=1e9;S.hunting=true;draw(true)});
await quiet();await p.evaluate(()=>{S.chest=[];S.found={};S.chu=[];for(const q of[1,2,3,4,5,6,PICKONE])addChest(q);S.tab='hunt';draw(true)});await p.click('#chestb');await press(/^Open$/);await p.waitForSelector('#talk .loots',{timeout:9000});await p.waitForTimeout(900);await snap();need(await p.evaluate(()=>S.chest.length===6&&S.chn===1),'the first chest');
await press('Open all');await p.waitForTimeout(1600);need(await p.evaluate(()=>S.chest.join()===String(PICKONE)),'opening all leaves the one with a choice');await press('Open the next');await press(/^Open$/);await p.waitForSelector('#talk .upick',{timeout:9000});await p.waitForTimeout(500);const had=await p.evaluate(()=>Object.keys(S.found).length);await p.locator('#talk .upick').nth(1).click();await p.waitForTimeout(500);need(await p.evaluate(n=>Object.keys(S.found).length===n+1&&!S.chest.length,had),'choosing a unique');await press('Done');await p.waitForFunction(()=>!stageOff,null,{timeout:5000});log('chests',await p.evaluate(()=>[S.chn,Object.keys(S.found).length]));
for(let g=0;g<5;g++){await quiet();const gift=g===2,n=await p.evaluate(()=>S.boons);await p.evaluate(g=>{S.enc={r:true,god:true,i:g};S.tab='hunt';draw(true)},g);await p.waitForFunction(()=>!!stageOff,null,{timeout:9000});for(let i=0;i<40&&await p.evaluate(()=>!!stageOff);i++){await p.evaluate(gift=>{const B=[...document.querySelectorAll('#talk button')],b=gift&&B.find(x=>/gift/i.test(x.textContent))||B[0];if(b&&!b.disabled)b.click();else el('room').querySelector('canvas').click()},gift);await p.waitForTimeout(150)}need(await p.evaluate(()=>!S.enc&&!stageOff),'god '+g+' did not end');if(gift)need(await p.evaluate(n=>S.boons>=n+3,n),'the gift')}
log('gods',await p.evaluate(()=>Object.keys(godsOf())));
await quiet();await p.evaluate(()=>{Object.assign(S,{campLv:10,wren:6,town:'Stay',folk:{guard:2,hone:2,study:2,scout:1,trade:1},tab:'gather'});STAYS.trip=true;S.chest=[];addMat(9e8);for(const k in JOBS)S.res[k]=[9e5,0,0,0,0,0,0];cpsig='';draw(true)});await p.locator('.roadf .best').first().click();need(await p.evaluate(()=>S.trips.length===1&&!!tripOf(S.trips[0].k)),'somebody sets out');
need(await p.evaluate(()=>{const k=S.trips[0].k;setFolk(k);for(let i=0;i<9*3600&&S.trips[0].t>0;i++)tick();cpsig='';S.enc=S.boss=S.lurk=S.result=null;S.scenes=[];S.tab='gather';draw(true);return S.folk[k]===1&&S.trips[0].t<=0}),'and is back in time');await quiet();await p.evaluate(()=>{S.chest=[];cpsig='';draw(true)});await p.locator('#campbox button',{hasText:'Welcome'}).click();await through();need(await p.evaluate(()=>!S.trips.length&&S.chest.length>0&&!!S.result),'what they brought');
log('journey',await p.evaluate(()=>S.result.got));await quiet();log('hill',await p.evaluate(()=>{let n=0;for(let i=0;i<40;i++)for(const k in HILL){if(hillCan(k)){hillUp(k);n++}addMat(9e9);S.res[HILL[k][1]][0]+=9e5}campView=1;cpsig='';draw(true);return[n,hillN(),tripMax(),dur(100)>=130]}));need(await p.evaluate(()=>hillN()===18&&hl('inn')===3&&!hillCan('inn')),'the hill is finished');await p.waitForTimeout(300);await snap();
await quiet();const sal=await p.evaluate(()=>{const U=Object.keys(UNI).filter(uplain).slice(0,3);S.spare=[];S.ucopy=false;for(const u of U)for(const q of[2,3,4])makeUnique(u,q);const a=uniCopies().length,best=S.spare.concat(Object.values(S.equip)).filter(x=>x.u).length-a;S.ucopy=true;const n=S.spare.length;makeUnique(U[0],1);S.tab='gear';draw(true);return[a,best>=3,S.spare.length===n]});need(sal[0]>=5&&sal[1]&&sal[2],'copies of uniques '+sal);log('salvage',sal)};
await Promise.all([part('island',true,island),part('treasure',false,treasure),part('worlds 3 to 5',false,worlds(3,5)),part('worlds 6 to 8',false,worlds(6,8,god)),part('camp and shop',false,camp)]);
console.log('errors',[...new Set(errs)]);
const q=await b.newPage({viewport:{width:1600,height:1580}});await q.setContent('<body style="margin:0;display:flex;flex-wrap:wrap;gap:10px">'+shots.map(s=>`<img width=390 src="data:image/jpeg;base64,${s}">`).join('')+'</body>');await q.screenshot({path:require('os').tmpdir()+'/playthrough.png'});await b.close()})();
