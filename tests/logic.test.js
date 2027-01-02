import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../logic.js';
import * as LINES from '../haggle-lines.js';
import {createSaves,syncPlan,sumOf,GUEST_KEY} from '../saves.js';
import {fitCutLine,splitMesh,volumeShare} from '../render3d.js';

const rngOf=seed=>G.mulberry32(seed);
const LINE={angle:Math.PI/2,offset:0};
function setup(seed=1,over={}){
  const state=G.freshState(),stone=Object.assign(G.generateStone(rngOf(seed)),{weightKg:5},over);
  state.money=1e6;state.market=[stone];
  assert.equal(G.buyStone(state,stone).ok,true);
  return {state,stone};
}
function opened(seed=1){
  const x=setup(seed);assert.equal(G.applyMasterCut(x.state,x.stone).ok,true);return x;
}

test('全新狀態不需補欄位即可使用',()=>{
  const s=G.freshState();s.workshop.equipment.bench=2;
  assert.deepEqual(G.normalizeState(JSON.parse(JSON.stringify(s))),s);
  assert.deepEqual(s.discovered,{species:[],colors:[]});
  assert.deepEqual(s.records,[]);
});

test('損壞或殘缺的存檔會補齊',()=>{
  for(const raw of [null,[],{},{stats:null,market:'x',workshop:{}}]){
    const s=G.normalizeState(raw);
    assert.equal(s.stats.opened,0);assert.ok(Array.isArray(s.market));
    assert.equal(s.workshop.equipment.bench,0);
  }
});

test('估價明細加總等於總價',()=>{
  const rng=rngOf(7);
  for(let i=0;i<500;i++){
    const st=G.generateStone(rng);
    Object.assign(st,{cutMult:0.93,polishMult:1.08,carveMult:i%2?1.7:1,treated:i%5===0});
    const a=G.appraise(st,1.22);
    assert.equal(a.breakdown.reduce((x,b)=>x+b.value,0),a.total);
  }
});

test('市場行情會反映在買價',()=>{
  const p=m=>G.generateStone(rngOf(5),{marketMult:m}).price;
  assert.ok(Math.abs(p(1.3)/p(1)-1.3)<0.05);
});

test('收藏不會複製石頭，解石和收藏都不加聲望',()=>{
  const {state,stone}=opened(),rep=0;
  assert.equal(G.collectStone(state,stone),true);
  assert.equal(G.collectStone(state,stone),false);
  assert.equal(state.collection.length,1);assert.equal(state.inventory.length,0);
  assert.equal(state.rep,rep);
});

test('同一顆石頭只能賣一次，從收藏櫃賣出也會移除',()=>{
  const {state,stone}=opened();G.collectStone(state,stone);
  const before=state.money;
  assert.equal(G.sellStone(state,stone,500),true);
  assert.equal(G.sellStone(state,stone,500),false);
  assert.equal(state.money,before+500);assert.equal(state.collection.length,0);
});

// 在第一面自動找空位排幾件；specs 是 [款式, 大小]
const layout=(stone,specs,faces=G.carveFaces(stone))=>{const items=[];
  for(const [style,size] of specs){const at=G.carveSpot(faces[0],{style,size,face:faces[0].key},items);assert.ok(at,`${style} 放不下`);items.push(at);}
  return {faces,items};};
const SURE=()=>0.99,DOOM=()=>0;

test('雕刻：一塊玉石雕出好幾件，扣款＝逐件工費，邊料兌現',()=>{
  const {state,stone}=opened(),plan=layout(stone,[['平安扣',1],['吊墜',0]]),before=state.money,whole=G.appraise(stone).total;
  const cost=G.carveCost(plan.items);
  assert.equal(cost.total,800+500);
  const out=G.applyCarve(state,stone,plan,SURE);
  assert.equal(out.ok,true);assert.equal(out.made.length,2);
  assert.equal(before-cost.total+out.scrap,state.money);
  assert.ok(out.scrap>0&&out.scrap<whole*0.9);
  assert.deepEqual(state.inventory.map(x=>x.carvedAs),['平安扣','吊墜']);
  assert.ok(!state.inventory.includes(stone));assert.equal(state.stats.carved,1);assert.equal(state.rep,0);assert.equal(state.day,1);
  assert.equal(G.applyCarve(state,stone,plan,SURE).ok,false);
  for(const x of out.made){
    assert.ok(G.carveBlocked(state,x));assert.ok(G.polishBlocked(state,x));assert.ok(G.reportBlocked(state,x));
    const ap=G.appraise(x,1.2);assert.equal(ap.total,Math.round(x.carved.base*x.carved.quote*1.2));
    assert.equal(ap.breakdown.reduce((s,r)=>s+r.value,0),ap.total);}
  assert.equal(G.dayCost(state,1),G.DAY_COST_BASE+120);               // 同一塊雕出的成品只占一格倉儲
  const poor=opened(),p2=layout(poor.stone,[['平安扣',0]]);poor.state.money=G.carveCost(p2.items).total-1;
  const left=poor.state.money;assert.equal(G.applyCarve(poor.state,poor.stone,p2,SURE).ok,false);assert.equal(poor.state.money,left);
});
test('雕刻：崩口當邊料，全崩就沒有成品，也不算完成雕刻',()=>{
  const {state,stone}=opened(),plan=layout(stone,[['擺件',2]]),whole=G.appraise(stone).total,out=G.applyCarve(state,stone,plan,DOOM);
  assert.equal(out.made.length,0);assert.equal(state.inventory.length,0);assert.equal(state.stats.carved,0);
  assert.equal(out.scrap,Math.round(whole*G.scrapRate([{share:plan.faces[0].share*0.34}])));assert.ok(out.scrap<whole*0.9);
});
test('排圖案：不能超出玉肉、不能重疊，手鐲圈內可以放小件，每面最多六件',()=>{
  const {stone}=opened(),{faces:[f],items:[ring]}=layout(stone,[['手鐲',2]]);
  assert.equal(G.carveClash(f,{...ring,x:f.c[0]+f.polar[0]},[]),'超出玉肉');
  assert.equal(G.carveClash(f,{style:'平安扣',size:1,x:ring.x+0.1,y:ring.y,rot:0},[ring]),'和別件重疊');
  assert.equal(G.carveClash(f,{style:'平安扣',size:0,x:ring.x,y:ring.y,rot:0},[ring]),null);
  const small={style:'平安扣',size:0,x:0,y:0,rot:0,face:f.key};
  assert.match(G.carvePlanBlocked(stone,[f],Array(7).fill(small)),/最多 6 件/);
  assert.ok(G.carvePlanBlocked(stone,[f],[]));
  assert.ok(G.carvePlanBlocked(stone,[f],[{...small,x:NaN}]));
});
test('排圖案：疊在一起一律違規，只有邊線交叉、轉角都在外面也算',async()=>{
  const {placed,tooClose,onJade}=await import('../carve-art.js'),rng=rngOf(5),names=G.CARVE_PRODUCTS.map(p=>p.name);
  const card={style:'玉牌',x:0,y:0,rot:0,k:0.01};assert.ok(tooClose(placed(card),placed({...card,y:0.35,rot:Math.PI/2}),0));
  let over=0,apart=0;
  for(let i=0;i<900;i++){
    const one=()=>placed({style:names[Math.floor(rng()*7)],x:rng()*1.2,y:rng()*1.2,rot:rng()*6.28,k:0.004+rng()*0.007}),a=one(),b=one();
    // 撒點獨立驗算：同一點同時在兩件的料上，就是疊到
    let hit=false;for(let x=a.x-a.reach;x<a.x+a.reach&&!hit;x+=0.05)for(let y=a.y-a.reach;y<a.y+a.reach&&!hit;y+=0.05)hit=onJade([x,y],a)&&onJade([x,y],b);
    if(hit){over++;assert.ok(tooClose(a,b,0),`第 ${i} 組疊到卻沒擋下`);}else if(!tooClose(a,b,0))apart++;
  }
  assert.ok(over>200&&apart>100,`${over} ${apart}`);
});
test('雕刻：成品正面只有切面上看得到的裂，藏在底下的不會冒出來',()=>{
  let shown=0,hidden=0;
  for(let seed=1;seed<80;seed++){
    const {state,stone}=setup(seed,{cracks:2,weightKg:12,price:1000});G.applySlice(state,stone,PLANE([0,0,1],0.2));G.applySettle(state,stone);
    const model=G.interior3D(stone,stone.piece.round),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
    for(const f of G.carveFaces(stone)){const front=G.frontCracks(model,f),face=G.faceCracks(model,{n:f.into,d:dot(f.into,f.o)}).map(c=>c.poly);
      assert.deepEqual([...front],face);shown+=front.size;hidden+=model.cracks.length-front.size;}
  }
  assert.ok(shown>5&&hidden>5,`${shown} ${hidden}`);
});
test('排圖案的提示只看切面：切面上沒裂就不提示崩口，內部怎麼變提示都一樣',()=>{
  let warned=0,secret=0;
  for(let seed=1;seed<60;seed++){
    const {state,stone}=setup(seed,{cracks:2,weightKg:12,price:1000});G.applySlice(state,stone,PLANE([0,0,1],0.2));G.applySettle(state,stone);
    const faces=G.carveFaces(stone),model=G.interior3D(stone,stone.piece.round),rng=rngOf(seed);
    for(let k=0;k<6;k++){const f=faces[0],a=rng()*6.28,d=Math.sqrt(rng())*f.polar[0]*0.7,it={style:k%2?'玉牌':'貔貅',size:1,face:f.key,x:f.c[0]+d*Math.cos(a),y:f.c[1]+d*Math.sin(a),rot:0};
      if(G.carveClash(f,it,[]))continue;const r=G.carveReadings(stone,faces,[it])[0];
      if(!G.frontCracks(model,f).size)assert.equal(r.look.crack,false);
      if(r.look.crack){warned++;assert.ok(r.crack>0&&r.own.cracks.length>0);}else if(r.crack>0)secret++;
      // 只改內部的讀數，提示不變
      assert.equal(G.carveGrade({...r,loc:0.6,crack:1,tidy:0.5}),G.carveGrade(r));}
  }
  assert.ok(warned>3&&secret>3,`${warned} ${secret}`);
});
test('切塊只能雕一面，整顆切開的兩半都能雕',()=>{
  const a=opened(),both=f=>f.map(x=>({...G.carveSpot(x,{style:'吊墜',size:0,face:x.key},[])}));
  const fa=G.carveFaces(a.stone);assert.equal(fa.length,2);assert.ok(Math.abs(fa[0].share+fa[1].share-1)<1e-9);
  assert.equal(G.carvePlanBlocked(a.stone,fa,both(fa)),null);
  const {state,stone}=setup(4,{weightKg:12});G.applySlice(state,stone,PLANE([1,0,0],0.1));G.applySlice(state,stone,PLANE([0,1,0],0.05));
  G.applySettle(state,stone);const fb=G.carveFaces(stone);assert.equal(fb.length,2);
  assert.match(G.carvePlanBlocked(stone,fb,both(fb)),/一個切面/);
});
test('雕刻：裂在件上才算，落在平安扣的孔裡不算；裂越多風險越高',()=>{
  let seen=0;
  for(let seed=1;seed<400&&seen<5;seed++){
    const {state,stone}=setup(seed,{cracks:2,weightKg:12});G.applySlice(state,stone,PLANE([0,0,1],0.2));G.applySettle(state,stone);
    const faces=G.carveFaces(stone),f=faces[0],n=f.into,dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
    const lines=G.faceCracks(G.interior3D(stone,stone.piece.round),{n,d:dot(n,f.o)});if(lines.length!==1)continue;
    const flat=p=>[f.x,f.y].map(u=>dot(p.map((v,i)=>v-f.o[i]),u)),[a,b]=[flat(lines[0].a),flat(lines[0].b)];
    if(Math.hypot(a[0]-b[0],a[1]-b[1])>0.5)continue;seen++;
    const mid={face:f.key,x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,rot:0,size:2},hits=x=>G.carveReadings(stone,faces,[{...mid,...x}])[0];
    assert.ok(hits({style:'玉牌'}).hits===1&&hits({style:'玉牌'}).crack>0.01,JSON.stringify([seed,hits({style:'玉牌'})]));
    assert.equal(hits({style:'手鐲'}).hits,0);                       // 裂整條在手鐲圈內
    assert.ok(hits({style:'手鐲'}).crack<hits({style:'玉牌'}).crack);
    assert.equal(hits({style:'玉牌',x:mid.x+9}).hits,0);
  }
  assert.equal(seen,5);
  assert.equal(G.carveRisk('平安扣',0),0.04);assert.ok(G.carveRisk('平安扣',0.5)>0.28);assert.equal(G.carveRisk('擺件',9),0.85);
});
test('款式行情：每天在固定範圍內變動，成品跟著走',()=>{
  for(const p of G.CARVE_PRODUCTS){const seen=Array.from({length:200},(_,d)=>G.carveQuote(p.name,d));
    assert.ok(Math.min(...seen)>=p.lo&&Math.max(...seen)<=p.hi);assert.ok(new Set(seen).size>8);
    assert.ok(Math.max(...seen)-Math.min(...seen)>(p.hi-p.lo)*0.7);}
  const {state,stone}=opened(),[x]=G.applyCarve(state,stone,layout(stone,[['觀音牌',2]]),SURE).made;
  const seen=new Set();for(let i=0;i<6;i++){G.advanceDays(state,1,rngOf(i));assert.equal(x.carved.quote,G.carveQuote('觀音牌',state.day));seen.add(G.appraise(x).total);
    const top=Math.max(...G.currentOffers(state,x,rngOf(i)).map(o=>o.offer));assert.ok(top<G.appraise(x,state.marketMult).total*1.6);}
  assert.ok(seen.size>1);
});
test('成品存檔讀回不變，竄改的欄位會被修正',()=>{
  const {state,stone}=opened(),[x]=G.applyCarve(state,stone,layout(stone,[['貔貅',1]]),SURE).made;
  const load=()=>G.normalizeState(JSON.parse(JSON.stringify(state)));
  const y=load().inventory[0];assert.deepEqual(y.carved,x.carved);assert.equal(y.weightKg,x.weightKg);assert.equal(G.appraise(y).total,G.appraise(x).total);
  x.carved.rep=1e9;x.carved.quote=99;x.carved.tint=null;const z=load().inventory[0];
  assert.equal(z.carved.rep,40);assert.equal(z.carved.quote,G.carveQuote('貔貅',state.day));assert.equal(z.carved.tint.length,25);
  x.carved={style:'沒這款'};assert.equal(load().inventory[0].carved,undefined);
  assert.equal(G.receiveMarketItem(G.freshState(),x).item.carved,undefined);   // 別的玩家傳來的壞資料不會當掉
});

test('已切開的石頭不能重切，也不會再扣款',()=>{
  const {state,stone}=opened();
  const money=state.money,mult=stone.cutMult;
  assert.equal(G.applySlice(state,stone,{angle:0,offset:0.2}).ok,false);
  assert.equal(G.applyMasterCut(state,stone).ok,false);
  assert.equal(state.money,money);assert.equal(stone.cutMult,mult);
  assert.equal(stone.workshop.stage,'cut-done');
});

test('拋光只扣一次款',()=>{
  const {state,stone}=opened();
  assert.equal(G.applyPolish(state,stone).ok,true);
  const money=state.money;
  assert.equal(G.applyPolish(state,stone).ok,false);
  assert.equal(state.money,money);assert.equal(stone.workshop.stage,'polished');
});

test('轉賣報價與買家出價不能重抽',()=>{
  const rng=rngOf(3),{state,stone}=setup();
  assert.equal(G.resaleOffer(stone,rng),G.resaleOffer(stone,rng));
  assert.ok(G.resaleOffer(stone,rng)<stone.boughtFor);
  G.applyMasterCut(state,stone);
  const a=G.currentOffers(state,stone,rng);
  assert.equal(G.currentOffers(state,stone,rng),a);
});

test('議價對話：同意、還價、拒絕、翻臉都會發生，翻臉極少且當天不回來',()=>{
  const rng=rngOf(21),count={accept:0,counter:0,refuse:0,angry:0};
  const {state,stone}=setup();G.applyMasterCut(state,stone);
  for(let i=0;i<4000;i++){
    delete stone.offers;
    const o=G.currentOffers(state,stone,rng)[i%5],base=o.offer,tone=G.HAGGLE_TONES[i%3].id;
    let turns=0;const said=new Set();
    while(G.haggleOpen(o)){
      const before=o.offer,r=G.haggle(o,stone,{tone,price:base*1.1},rng,state.marketMult,state.haggleSaid);
      assert.ok(r.ok&&r.say&&r.reply&&!/[{}]|undefined|NaN/.test(r.say+r.reply));
      count[r.result]++;turns++;
      if(tone==='polite'){assert.ok(!said.has(r.say)&&!said.has(r.reply));said.add(r.say).add(r.reply);}
      assert.ok(o.offer>=before&&o.offer<=G.haggleRange(o).max);
      if(r.result==='accept')assert.equal(o.offer,r.ask);
      if(r.result==='refuse'||r.result==='angry')assert.equal(o.offer,before);
    }
    assert.ok(turns<=G.HAGGLE_ROUNDS);
    assert.equal(G.haggle(o,stone,{tone,price:base*1.1},rng).ok,false);
  }
  const all=Object.values(count).reduce((a,b)=>a+b,0);
  assert.ok(Object.values(count).every(n=>n>0));
  assert.ok(count.angry/all<0.015,`${count.angry}/${all}`);
  // 離譜的開價會被限制在三成內；翻臉的買家同一天換估價也不回來，隔天才回來
  delete stone.offers;
  const o=G.currentOffers(state,stone,rng)[0],base=o.offer,cap=G.haggleRange(o).max;
  assert.ok(G.haggle(o,stone,{tone:'firm',price:base*50},rng).ask<=cap);
  assert.equal(G.haggle({...o,negotiated:false,left:false},stone,{price:NaN},rng).ok,false);
  o.left=true;stone.polishMult=1.1;
  assert.equal(G.currentOffers(state,stone,rng).find(x=>x.buyer===o.buyer).left,true);
  state.day++;
  assert.ok(G.currentOffers(state,stone,rng).every(x=>!x.left));
});

test('議價台詞：標籤與空格都認得，每位買家每種反應都夠多句',()=>{
  const known=new Set('first later open down same up high low fit weak carved raw green purple pale crack clean cotton big small hot cold'.split(' '));
  const all=[];const walk=v=>Array.isArray(v)?all.push(...v):Object.values(v).forEach(walk);walk({...LINES});
  assert.equal(new Set(all).size,all.length);                       // 沒有兩句完全相同
  for(const l of all){const at=l.indexOf('|');
    if(at>=0)for(const t of l.slice(0,at).split('+'))assert.ok(known.has(t),l);
    assert.ok(!/[{}]/.test(l.replace(/\{[pqo物件色種地]\}/g,'')),l);}
  const plain=list=>list.filter(l=>!l.includes('|')).length;
  for(const b of G.BUYERS){const w=LINES.BUYER_LINES[b.name];
    assert.ok(plain(w.refuse)>=7&&plain(w.counter)>=7&&plain(w.accept)>=7&&plain(w.greet)>=5,b.name);
    for(const l of w.accept)assert.ok(l.includes('{p}'),l);
    for(const l of w.counter)assert.ok(l.includes('{q}'),l);
    for(const l of w.last)assert.ok(l.includes('{o}'),l);
    for(const l of LINES.REASON_LINES[b.name])assert.ok(l.includes('{p}'),l);}
});

test('議價台詞：沒說過的先說，說完一輪才從最久沒說的挑起，存檔壞掉也不當機',()=>{
  const rng=rngOf(8),said={},lines=[...'甲乙丙丁戊己庚辛壬'],seq=[];
  for(let i=0;i<900;i++)seq.push(G.pickLine(said,'x',lines,new Set(),rng));
  assert.equal(new Set(seq.slice(0,9)).size,9);
  seq.forEach((l,i)=>{const next=seq.indexOf(l,i+1);assert.ok(next<0||next-i>=6);});
  const s=G.normalizeState({haggleSaid:{a:'x',b:[1,2],c:[null]}});
  assert.deepEqual(s.haggleSaid,{b:[1,2]});
  assert.deepEqual(G.normalizeState({haggleSaid:[1]}).haggleSaid,{});
});

test('每項設備升級都有實際效果',()=>{
  const {state,stone}=setup();
  stone.interior.crackLines=[{x1:-0.5,y1:0,x2:0.5,y2:0}];
  assert.ok(G.scoreCutLine(stone,LINE,3).mult>G.scoreCutLine(stone,LINE,0).mult);
  assert.ok(G.cutFee(stone,3)<G.cutFee(stone,0));
  assert.ok(G.polishOutcome(stone,3).fee<G.polishOutcome(stone,0).fee);
  const read=G.flashReading(stone,0,0,'press',true);
  assert.deepEqual([0,1,2,3].map(l=>G.lampDetail(read,l).length),[0,1,2,3]);
  const top=l=>G.buyerOffers(stone,1e6,()=>0.5,0,l)[0].offer;
  assert.ok(top(3)>top(0));
});

test('舊存檔修復：重複收藏、切割卡住、雕刻價值、階段不同步',()=>{
  const mk=(seed,o)=>Object.assign(G.generateStone(rngOf(seed)),{boughtFor:1000},o);
  const dup=mk(1,{state:'revealed',revealed:1});
  const stuck=mk(2);G.ensureWorkshopStone(stuck).stage='cutting';
  const carved=mk(3,{state:'carved',revealed:1,carvedAs:'吊墜'});      // 舊版成品只求讀得進來
  carved.carvedValue=G.appraise(carved).total*2;
  const unsynced=mk(4);G.ensureWorkshopStone(unsynced);unsynced.state='revealed';
  const raw={money:1000,collection:[dup,dup],inventory:[stuck,carved,unsynced]};
  const s=G.normalizeState(JSON.parse(JSON.stringify(raw)));
  assert.equal(s.collection.length,1);
  assert.equal(s.money,4000);
  assert.equal(s.inventory[0].workshop.stage,'prepare');
  assert.ok(Math.abs(G.appraise(s.inventory[1]).total/carved.carvedValue-1)<0.01);
  assert.equal(s.inventory[2].workshop.stage,'cut-done');
});

test('重新載入會保留鑑定紀錄，舊版已切開的石頭不會變回未切',()=>{
  const s=G.freshState();s.records=['第2天 B','第1天 A'];
  s.inventory=[Object.assign(G.generateStone(rngOf(3)),{state:'cut',revealed:1,boughtFor:1000})];
  const n=G.normalizeState(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(n.records,['第2天 B','第1天 A']);
  assert.equal(n.inventory[0].state,'revealed');assert.equal(n.inventory[0].revealed,1);
});

test('舊解石工坊的存檔：場景資料清掉，器材等級與預判保留',()=>{
  const s=G.freshState(),st=Object.assign(G.generateStone(rngOf(6)),{boughtFor:1000});
  G.ensureWorkshopStone(st);
  st.prediction={species:st.species,color:st.color};
  Object.assign(st.workshop,{stage:'fixed',light:'壓燈',prediction:{...st.prediction,cracks:st.cracks,quality:60}});
  s.inventory=[st];
  Object.assign(s.workshop,{zone:'cut',selectedId:st.id,view:'機具',camera:{zoom:9},machines:{bench:{status:'operating'}}});
  s.workshop.equipment.cutter=2;
  const n=G.normalizeState(JSON.parse(JSON.stringify(s))),x=n.inventory[0];
  assert.deepEqual(Object.keys(n.workshop),['equipment']);assert.equal(n.workshop.equipment.cutter,2);
  assert.equal(x.workshop.stage,'prepare');assert.equal(x.workshop.prediction,undefined);
  assert.equal(x.prediction.cracks,st.cracks);assert.equal(x.prediction.quality,60);
});

test('預判：全中一百分，只猜種色的舊紀錄照舊計分',()=>{
  const st=G.generateStone(rngOf(4)),base={species:st.species,color:st.color};
  st.prediction={...base};assert.equal(G.judgePrediction(st).total,100);
  st.prediction={...base,cracks:st.cracks,quality:G.score100(st).total};
  assert.equal(G.judgePrediction(st).total,100);
  st.prediction.cracks=st.cracks+1;assert.equal(G.judgePrediction(st).total,91);
});

test('解石檔口：扣檔口費、結果固定、不受器材影響，錢不夠或已切開都不能切',()=>{
  const a=setup(9),b=setup(9);b.state.workshop.equipment.bench=3;b.state.workshop.equipment.cutter=3;
  const before=a.state.money,fee=G.masterFee(a.stone);
  assert.ok(fee>G.cutFee(a.stone,0));
  const out=G.applyMasterCut(a.state,a.stone);
  assert.equal(out.ok,true);assert.equal(before-a.state.money,fee);
  assert.equal(a.stone.state,'revealed');assert.equal(a.stone.workshop.cutRecord.by,'master');
  G.applyMasterCut(b.state,b.stone);assert.equal(b.stone.cutMult,a.stone.cutMult);
  assert.equal(G.applyMasterCut(a.state,a.stone).ok,false);assert.equal(before-a.state.money,fee);
  const poor=setup(9);poor.state.money=fee-1;
  assert.equal(G.applyMasterCut(poor.state,poor.stone).ok,false);assert.equal(poor.state.money,fee-1);
  assert.equal(poor.stone.state,'rough');
});

test('鑑定書：切開後才能領，付一次費，不影響估價與出價',()=>{
  const {state,stone}=setup();
  assert.equal(G.applyAppraise(state,stone).ok,false);
  G.applyMasterCut(state,stone);const rep=state.rep,value=G.appraise(stone).total;
  const offers=()=>JSON.stringify(G.buyerOffers(stone,G.appraise(stone).total,()=>0.5,0,0));const before=offers();
  state.money=G.REPORT_FEE-1;assert.equal(G.applyAppraise(state,stone).ok,false);assert.equal(state.money,G.REPORT_FEE-1);
  state.money=G.REPORT_FEE;assert.equal(G.applyAppraise(state,stone).ok,true);assert.equal(state.money,0);
  state.money=G.REPORT_FEE;assert.equal(G.applyAppraise(state,stone).ok,false);assert.equal(state.money,G.REPORT_FEE);
  assert.equal(state.rep,rep);assert.equal(G.appraise(stone).total,value);assert.equal(offers(),before);
});
const PLANE=(n,d)=>{const l=Math.hypot(...n);return {plane:{n:n.map(v=>v/l),d}};};
test('逐刀切：大塊留在臺上、小塊入庫，重量與成本分攤後不變',()=>{
  const {state,stone}=setup(3),kg=stone.weightKg,paid=stone.boughtFor,before=state.money,id=stone.id;
  const r=G.applySlice(state,stone,PLANE([1,0.2,0],0.3));
  assert.equal(r.ok,true);assert.equal(r.big,stone);assert.equal(stone.id,id);
  assert.equal(before-state.money,r.fee);assert.equal(r.fee,G.cutFee({weightKg:kg},0));assert.equal(state.inventory.length,2);
  assert.ok(r.big.weightKg>r.small.weightKg);assert.ok(r.small.id!==id);
  assert.ok(Math.abs(r.big.weightKg+r.small.weightKg-kg)<0.011);assert.equal(r.big.boughtFor+r.small.boughtFor,paid);
  assert.equal(stone.state,'part');
  // 沒收刀不能拋光、雕刻、鑑定；師傅不收切塊
  assert.ok(G.polishBlocked(state,stone));assert.ok(G.carveBlocked(state,stone));assert.equal(G.applyAppraise(state,stone).ok,false);
  assert.ok(G.masterBlocked(state,stone));
  assert.equal(G.rootOpen(state,r.small),true);
  assert.equal(G.applySettle(state,stone),true);assert.equal(G.applySettle(state,stone),false);
  assert.equal(stone.state,'revealed');assert.equal(G.cutsLeft(stone),0);
  assert.equal(G.applySlice(state,stone,PLANE([0,1,0],0)).ok,false);
  assert.equal(G.polishBlocked(state,stone),null);assert.equal(G.carveBlocked(state,stone),null);
});
test('逐刀切：刀數看重量，每刀用掉一次，整顆最多三刀',()=>{
  assert.deepEqual([0.2,0.3,0.99,1,2.99,3,30].map(G.cutsByWeight),[0,1,1,2,2,3,3]);
  const {state,stone}=setup(5,{weightKg:20});assert.equal(G.cutsLeft(stone),3);
  const seen=[];
  for(let d=0;d<3;d++){assert.equal(G.applySlice(state,stone,PLANE([d===0,d===1,d===2].map(Number),0.05)).ok,true);seen.push(G.cutsLeft(stone));}
  assert.deepEqual(seen,[2,1,0]);assert.equal(stone.state,'revealed');
  assert.ok(state.inventory.every(s=>s.piece.cuts.length+G.cutsLeft(s)<=3));
  assert.equal(new Set(state.inventory.map(s=>s.id)).size,state.inventory.length);
  const light=setup(5,{weightKg:0.5});G.applySlice(light.state,light.stone,PLANE([1,0,0],0));
  assert.ok(light.state.inventory.every(s=>s.state==='revealed'));
  const tiny=setup(5,{weightKg:0.2});assert.equal(G.cutsLeft(tiny.stone),1,'完整的原石至少一刀');
});
test('逐刀切：切得太薄或錢不夠都不切也不扣款',()=>{
  const {state,stone}=setup(5),m=state.money;
  assert.equal(G.applySlice(state,stone,PLANE([1,0,0],0.93)).ok,false);
  assert.equal(G.applySlice(state,stone,{...PLANE([1,0,0],0),ratio:0.02}).ok,false);
  assert.equal(state.money,m);assert.equal(stone.state,'rough');assert.equal(stone.piece,undefined);
  state.money=100;assert.equal(G.applySlice(state,stone,PLANE([1,0,0],0)).ok,false);assert.equal(state.money,100);
});
test('逐刀切計價：色平均時切開不會變貴，把色和裂分出去才會漲',()=>{
  let gain=0,flat=0,n=0;
  for(let i=1;i<=80;i++){
    const {state,stone}=setup(i,{weightKg:8,price:20000});if(stone.colorMult<2)continue;n++;
    const m=G.interior3D(stone,true),whole=G.appraise(stone).total,copy=JSON.parse(JSON.stringify(stone));
    const total=s=>s.inventory.reduce((a,x)=>a+G.appraise(x).total,0);
    // 沿色層旁邊切＝分色；垂直穿過色根中心對半切＝沒分
    const side=m.dist>0?-1:1;G.applySlice(state,stone,PLANE(m.normal,m.dist+side*(m.width+0.1)));gain+=total(state)/whole;
    const a=Math.abs(m.normal[1])<0.9?[0,1,0]:[1,0,0],k=a.reduce((t,v,j)=>t+v*m.normal[j],0),across=a.map((v,j)=>v-k*m.normal[j]);
    const b=setup(i,{weightKg:8,price:20000});assert.equal(copy.shapeSeed,b.stone.shapeSeed);
    G.applySlice(b.state,b.stone,PLANE(across,0));flat+=total(b.state)/whole;
  }
  assert.ok(n>10);assert.ok(gain/n>1.03,`分色 ${gain/n}`);assert.ok(flat/n<1.02&&flat/n<gain/n,`對半 ${flat/n}`);
  // 完全沒有色帶差異、沒有瑕疵的料：各塊相加＝原石扣掉鋸路
  const {state,stone}=setup(2,{cracks:0,cotton:0,blackSpots:0,colorMult:1,weightKg:9});stone.interior.crackLines=[];
  const whole=G.appraise(stone).total;G.applySlice(state,stone,PLANE([1,1,0],0.2));
  const sum=state.inventory.reduce((a,x)=>a+G.appraise(x).total,0);
  assert.ok(Math.abs(sum/whole-(1-G.SLICE_LOSS))<0.002,`${sum/whole}`);
});
test('逐刀切：裂、黑點分到各塊後總數不變，預判仍對照整顆原石',()=>{
  const {state,stone}=setup(11,{weightKg:12});
  stone.interior.crackLines=[{x1:-0.5,y1:0.1,x2:0.5,y2:0.1},{x1:0.2,y1:-0.4,x2:0.5,y2:-0.1}];stone.cracks=2;stone.traits.crackTypes=['大裂','小綹'];
  stone.prediction={species:stone.species,color:stone.color,cracks:2,quality:G.score100(stone).total};
  for(const n of [[1,0,0],[0,1,0]])G.applySlice(state,stone,PLANE(n,0.1));
  for(const i of [0,1])assert.ok(Math.abs(state.inventory.reduce((a,x)=>a+x.piece.cracks[i],0)-1)<1e-9);
  assert.equal(G.judgePrediction(stone).total,100);
  // 同一塊每次讀檔都一樣，壞掉的切塊資料會退回可用的狀態
  const s=G.normalizeState(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(s.inventory.map(x=>[x.state,G.appraise(x).total]),state.inventory.map(x=>[x.state,G.appraise(x).total]));
  const raw=JSON.parse(JSON.stringify(state));raw.inventory[0].piece={cuts:'x'};raw.inventory[1].piece.left=99;
  const bad=G.normalizeState(raw);assert.equal(bad.inventory[0].piece,undefined);assert.ok(G.cutsLeft(bad.inventory[1])<=2);
  assert.ok(Number.isFinite(G.appraise(bad.inventory[0]).total));
});
test('兩種解石方式都有用處：不看料的人找師傅較好，看得懂色帶的人自己切較好',()=>{
  const rng=rngOf(31);let blind=0,skilled=0,master=0,n=0,worth=0;
  const total=s=>s.inventory.reduce((a,x)=>a+G.appraise(x).total,0);
  for(let i=1;n<250;i++){
    const s=G.generateStone(rng,{tier:2});if(s.price<30000)continue;n++;worth+=G.appraise(s).total;
    const run=cut=>{const st=G.freshState();st.money=1e7;const x=JSON.parse(JSON.stringify(s));x.boughtFor=s.price;st.inventory=[x];
      cut(st,x);return total(st)-1e7+st.money;};
    const m=G.interior3D(s,true);
    blind+=run((st,x)=>{const z=rng()*2-1,a=rng()*7,h=Math.sqrt(1-z*z);G.applySlice(st,x,PLANE([h*Math.cos(a),h*Math.sin(a),z],(rng()-0.5)*0.8));});
    skilled+=run((st,x)=>{const o=v=>v+(rng()-0.5)*0.4;G.applySlice(st,x,PLANE(m.normal.map(o),m.dist+(m.dist>0?-1:1)*(m.width*1.1+0.05)));});
    master+=run((st,x)=>G.applyMasterCut(st,x));
  }
  assert.ok(blind<master&&master<skilled,`盲切 ${blind/worth}、師傅 ${master/worth}、會看 ${skilled/worth}`);
});
test('檔口聲望：總體評分÷10 加品相獎勵，鑑定過加倍，轉賣原石不算',()=>{
  const best={species:'玻璃種',speciesMult:14,colorMult:9,water:1,cracks:0,cotton:0,weightKg:10,price:20000};
  const poor={speciesMult:0.12,colorMult:0.55,water:0.1,cracks:4,cotton:0.9,weightKg:0.5,price:1000};
  for(const [over,want] of [[best,12],[poor,2]]){
    const sell=prep=>{const {state,stone}=setup(4,over);G.applyMasterCut(state,stone);prep(state,stone);
      const r=G.sellToBuyer(state,stone,100);assert.equal(r.ok,true);assert.equal(state.rep,r.rep);
      assert.equal(G.sellToBuyer(state,stone,100).ok,false);assert.equal(state.rep,r.rep);return r.rep;};
    assert.equal(sell(()=>{}),want);
    assert.equal(sell((s,x)=>assert.equal(G.applyAppraise(s,x).ok,true)),want*2);
  }
  assert.equal(G.score100(setup(4,best).stone).total,100);
  // 總體評分不看大小；獎勵門檻是 60、80 分
  assert.equal(G.score100(setup(4,{...best,weightKg:0.5}).stone).total,100);
  const at=over=>{const {state,stone}=setup(4,{...best,...over});return [G.score100(stone).total,G.saleRepParts(state,stone).bonus];};
  assert.deepEqual([{speciesMult:0,water:1/3},{speciesMult:0,water:4/15},{speciesMult:14/9,cracks:0},{speciesMult:14/9,water:14/15}].map(at),[[60,1],[59,0],[80,2],[79,1]]);
  const {state,stone}=setup();G.sellStone(state,stone,1);assert.equal(state.rep,0);
});
test('工作臺聲望：看個別評分，基本聲望按比例分攤；同一顆原石每件都算，沒有件數上限；鑑定費隨塊數提高',()=>{
  const pieces=()=>{const {state,stone}=setup(5,{weightKg:20});
    for(const n of [[1,0,0],[0,1,0]])for(const y of state.inventory.filter(y=>G.cutsLeft(y)))assert.equal(G.applySlice(state,y,PLANE(n,0.05)).ok,true);
    state.inventory.slice().forEach(y=>G.applySettle(state,y));assert.equal(state.inventory.length,4);return state;};
  let s=pieces();s.inventory.forEach(x=>{x.repSold=3;});      // 舊存檔已達上限也照算
  const got=[],want=s.inventory.map(x=>{const {total,quality,share}=G.pieceScore(x);
    assert.ok(Math.abs(total-quality-40*share)<1e-9);
    return Math.max(1,Math.round(quality/60*10*share))+(total>=65?2:total>=50?1:0);});
  while(s.inventory.length){got.push(G.sellToBuyer(s,s.inventory[0],1).rep);s=G.normalizeState(JSON.parse(JSON.stringify(s)));}
  assert.deepEqual(got,want);assert.equal(s.rep,want.reduce((a,b)=>a+b,0));assert.equal(got.length,4);
  // 每塊各有自己的評分
  const p=pieces();assert.ok(new Set(p.inventory.map(x=>G.pieceScore(x).total)).size>1);
  // 鑑定費：4 塊＝5000＋3×2000，之後每塊都加倍，先賣掉一塊也不影響其他塊
  const fee=G.REPORT_FEE+3*G.REPORT_FEE_EXTRA;assert.equal(G.reportFee(p,p.inventory[0]),fee);
  p.money=fee-1;assert.equal(G.applyAppraise(p,p.inventory[0]).ok,false);
  p.money=fee;assert.equal(G.applyAppraise(p,p.inventory[0]).fee,fee);assert.equal(p.money,0);assert.equal(p.rep,0);
  while(p.inventory.length>1){const x=p.inventory[0],{base,bonus}=G.saleRepParts(p,x),r=G.sellToBuyer(p,x,1);assert.equal(r.doubled,true);assert.equal(r.rep,2*(base+bonus));}
  // 先賣一塊再繼續切，新切出的石塊照樣有聲望
  const c=setup(5,{weightKg:20}),r=G.applySlice(c.state,c.stone,PLANE([1,0,0],0.2));G.applySettle(c.state,r.small);
  G.sellToBuyer(c.state,r.small,1);G.applySlice(c.state,c.stone,PLANE([0,1,0],0));
  c.state.inventory.slice().forEach(y=>G.applySettle(c.state,y));
  while(c.state.inventory.length)assert.ok(G.sellToBuyer(c.state,c.state.inventory[0],1).rep>=1);
  // 種水色裂底一樣時，大小只影響品相獎勵
  const top={speciesMult:14,colorMult:9,water:1,cracks:0,cotton:0},piece=share=>({...top,piece:{share,cracks:[],black:[],cotton:1,color:1}});
  const none={inventory:[],collection:[]},rep=x=>{const {base,bonus,rep}=G.saleRepParts(none,x);return [base,bonus,rep];};
  assert.deepEqual(rep(piece(0.6)),[6,2,8]);assert.deepEqual(rep(piece(0.1)),[1,1,2]);
  const junk={...piece(0.1),speciesMult:0,colorMult:0,water:0};assert.deepEqual(rep(junk),[1,0,1]);
});
test('雕刻聲望：雕好時定下，依用料、位置的色、適配分配；雕壞歸零，鑑定過加倍',()=>{
  const run=(rng,report)=>{const {state,stone}=opened(4),faces=G.carveFaces(stone),items=[];
    for(const f of faces)for(const size of [2,0,0]){const at=G.carveSpot(f,{style:'平安扣',size,face:f.key},items.filter(x=>x.face===f.key));if(at)items.push(at);}
    if(report)G.applyAppraise(state,stone);const base=G.saleRepParts(state,stone),read=G.carveReadings(stone,faces,items);
    const {base:b,bonus}=G.saleRepParts(state,stone,true),want=read.reduce((s,r)=>s+(b+bonus)*r.share/G.CARVE_FAME*r.loc*r.fit,0);
    return {state,base,want,out:G.applyCarve(state,stone,{faces,items},rng)};};
  const a=run(SURE),sum=a.out.made.reduce((s,x)=>s+x.carved.rep,0);assert.equal(sum,Math.round(a.want));
  let got=0;for(const x of a.out.made)got+=G.sellToBuyer(a.state,x,1).rep;assert.equal(got,sum);assert.equal(a.state.rep,sum);
  const b=run(SURE,true);for(const x of b.out.made)assert.equal(G.sellToBuyer(b.state,x,1).rep,x.carved.rep*2);
  let n=0;const half=run(()=>n++?0.99:0);
  assert.deepEqual(half.out.made.map(x=>x.carved.rep),a.out.made.slice(1).map(x=>x.carved.rep));   // 雕壞的那份不轉給別件
});
test('逐刀切：夾具減少穿裂損失；鑑定書要整顆齊全才能申請',()=>{
  const cut=level=>{const {state,stone}=setup(7,{weightKg:10});state.workshop.equipment.bench=level;
    stone.interior.crackLines=[{x1:-0.5,y1:0.1,x2:0.5,y2:0.1}];stone.cracks=1;stone.traits.crackTypes=['大裂'];
    const r=G.applySlice(state,stone,PLANE(G.interior3D(stone,true).frame.tx,0));assert.equal(r.face.crackTypes.length,1);return {state,...r};};
  const a=cut(0),b=cut(3);assert.ok(b.big.cutMult>a.big.cutMult);
  for(const x of [a.big,a.small])G.applySettle(a.state,x);
  // 鑑定書：全部收刀才能申請，一顆原石一份，之後賣掉一塊也還看得到
  G.applySettle(b.state,b.big);
  assert.ok(/沒收刀/.test(G.reportBlocked(b.state,b.big)));assert.equal(G.applyAppraise(b.state,b.big).ok,false);
  G.applySettle(b.state,b.small);G.collectStone(b.state,b.small);   // 放在收藏櫃也算齊全
  const got=G.applyAppraise(b.state,b.big);assert.equal(got.ok,true);assert.equal(got.score,G.score100(G.wholeStone(b.big)).total);
  assert.equal(b.state.rep,0);assert.equal(G.applyAppraise(b.state,b.small).ok,false);
  G.sellStone(b.state,b.big,1);assert.equal(G.hasReport(b.state,b.small),true);
  // 先賣掉一塊就不能申請
  const c=cut(0);for(const x of [c.big,c.small])G.applySettle(c.state,x);G.sellStone(c.state,c.small,1);
  assert.ok(/不完整/.test(G.reportBlocked(c.state,c.big)));const cash=c.state.money;
  assert.equal(G.applyAppraise(c.state,c.big).ok,false);assert.equal(c.state.money,cash);

});
test('切面打燈：看得到底下的色與暗裂，和下一刀切開的內容一致',()=>{
  let rich=0,poor=0,n=0;const dot=(a,b)=>a.reduce((t,v,i)=>t+v*b[i],0);
  for(let i=1;i<=60;i++){
    const {state,stone}=setup(i,{weightKg:10,water:0.8,price:20000}),m=G.interior3D(stone,true),side=m.dist>0?-1:1;
    // 沿色層旁邊切：留著色帶的那塊，燈下底部要比另一塊濃
    if(!G.applySlice(state,stone,PLANE(m.normal,m.dist+side*(m.width+0.12))).ok)continue;n++;
    for(const x of state.inventory){const c=x.piece.cuts[0],p=c.n.map((v,k)=>v*c.d+(m.core[k]-dot(c.n,m.core)*c.n[k]));
      const r=G.faceReading(x,0,p);assert.ok(r.intensity>=0&&r.intensity<=1);
      if(G.inPiece(x.piece.cuts,m.core)){rich+=r.deep;}else poor+=r.deep;}
  }
  assert.ok(n>30&&rich>poor*2,`${n} ${rich} ${poor}`);
  // 裂藏在切面底下：壓燈有暗影，側光看不到
  const {state,stone}=setup(7,{weightKg:10,water:0.9,price:20000});
  stone.interior.crackLines=[{x1:-0.5,y1:0.1,x2:0.5,y2:0.1}];stone.cracks=1;stone.traits.crackTypes=['大裂'];
  const [a,b]=G.interior3D(stone,true).cracks[0].poly,arc=G.interior3D(stone,true).cracks[0].poly[7];
  const u=(v=>v.map(t=>t/Math.hypot(...v)))([0,1,2].map(k=>(b[(k+1)%3]*arc[(k+2)%3]-b[(k+2)%3]*arc[(k+1)%3])));
  assert.equal(G.applySlice(state,stone,PLANE(u,0.2)).ok,true);
  const holder=state.inventory.find(x=>x.piece.cuts[0].side<0),p=arc.map((v,k)=>v*0.6+u[k]*0.2);
  const press=G.faceReading(holder,0,p),slant=G.faceReading(holder,0,p,'side');
  assert.ok(press.crackShadow>0.3&&/暗影/.test(press.note),press.note);assert.ok(slant.crackShadow<0.1);
  const other=state.inventory.find(x=>x!==holder);assert.ok(G.faceReading(other,0,p).crackShadow<0.1);
});
test('擦窗路徑不受手速影響',()=>{
  const cells=n=>{const s=new Set();let from=null;
    for(let i=0;i<=n;i++){const to={x:-0.6+1.2*i/n,y:0.1};
      for(const p of G.strokePath(from,to)){
        if(from)assert.ok(Math.hypot(p.x-from.x,p.y-from.y)<1.3);
        s.add(Math.round(p.x*40)+':'+Math.round(p.y*40));}
      from=to;}
    return s.size;};
  assert.ok(Math.abs(cells(3)-cells(80))<=1);
  const path=G.strokePath({x:0,y:0},{x:0.5,y:0});
  path.forEach((p,i)=>assert.ok(p.x-(i?path[i-1].x:0)<=0.0201));
  assert.equal(path[path.length-1].x,0.5);
});

test('玉石怎麼轉，切線都垂直且留在原位',()=>{
  const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
  const rx=1.3,ry=0.9;
  for(const roll of [0,0.5,-1.2,Math.PI/2,2.8,Math.PI])for(const pos of [-0.85,0,0.4]){
    const l=G.rolledCutLine(roll,pos,rx,ry);
    assert.ok(l.angle>=0&&l.angle<Math.PI);
    // 切線上任一點轉回畫面後，水平位置只由拉桿決定，與角度無關
    for(const t of [-0.7,0,0.7]){
      const x=(-Math.sin(l.angle)*l.offset+Math.cos(l.angle)*t)*rx;
      const y=(Math.cos(l.angle)*l.offset+Math.sin(l.angle)*t)*ry;
      close(x*Math.cos(roll)-y*Math.sin(roll),pos*Math.min(rx,ry));
    }
  }
  close(G.rolledCutLine(0,0,rx,ry).angle,Math.PI/2);
});

test('3D 切線：由皮殼上經過的點還原直線，跨接縫也正確',()=>{
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
  const v=fitCutLine([{x:0.2,y:0.8},{x:0.2,y:0},{x:0.2,y:-0.8}],0.4);
  near(v.angle,Math.PI/2);near(v.offset,-0.2);assert.equal(v.pos,0.4);
  const h=fitCutLine([{x:0.8,y:0.3},{x:0.95,y:0.3},{x:-0.9,y:0.3},{x:-0.75,y:0.3}]);
  near(Math.abs(Math.sin(h.angle)),0);near(Math.abs(h.offset),0.3);
  assert.deepEqual(fitCutLine([]),{angle:Math.PI/2,offset:0,pos:0});
});

test('沿平面切開：兩塊各自封閉，體積相加等於原石',()=>{
  // 2×1×1 的方塊，在 x=0.5 切開（左 1.5、右 0.5）
  const c=[],q=(a,b,d,e)=>c.push(a,b,d,a,d,e);
  const P=(x,y,z)=>[x?1:-1,y?0.5:-0.5,z?0.5:-0.5];
  q(P(0,0,0),P(0,0,1),P(0,1,1),P(0,1,0));q(P(1,0,0),P(1,1,0),P(1,1,1),P(1,0,1));
  q(P(0,0,0),P(1,0,0),P(1,0,1),P(0,0,1));q(P(0,1,0),P(0,1,1),P(1,1,1),P(1,1,0));
  q(P(0,0,0),P(0,1,0),P(1,1,0),P(1,0,0));q(P(0,0,1),P(1,0,1),P(1,1,1),P(0,1,1));
  const pos=c.flat(),vol=a=>{let v=0;for(let i=0;i<a.length;i+=9){
    const [x1,y1,z1,x2,y2,z2,x3,y3,z3]=a.slice(i,i+9);
    v+=(x1*(y2*z3-z2*y3)-y1*(x2*z3-z2*x3)+z1*(x2*y3-y2*x3))/6;}return v;};
  assert.ok(Math.abs(vol(pos)-2)<1e-9);
  const [l,r]=splitMesh(pos,pos.map(()=>0),new Array(pos.length/3*2).fill(0),0.5);
  const size=h=>vol([...h.skin.pos,...h.face.pos]);
  assert.ok(Math.abs(size(l)-1.5)<1e-9,`左 ${size(l)}`);
  assert.ok(Math.abs(size(r)-0.5)<1e-9,`右 ${size(r)}`);
  assert.ok(l.skin.pos.every((x,i)=>i%3||x<=0.5)&&r.skin.pos.every((x,i)=>i%3||x>=0.5));
});

test('左右比例＝真實體積：與實際切開的兩塊一致',()=>{
  // 凹凸不平、中心偏移的石頭
  const N=24,at=(i,j)=>{const u=j%N/N*Math.PI*2,v=i/N*Math.PI;
    const r=1+0.2*Math.sin(3*u)*Math.sin(v)**3+0.15*Math.cos(4*v);
    return [1.5*r*Math.sin(v)*Math.cos(u)+0.3,r*Math.cos(v)-0.2,0.8*r*Math.sin(v)*Math.sin(u)+0.1];};
  const pos=[];
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){
    const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1);
    if(i<N-1)pos.push(...a,...c,...b);
    if(i>0)pos.push(...a,...d,...c);}
  const vol=a=>{let v=0;for(let i=0;i<a.length;i+=9){
    const [x1,y1,z1,x2,y2,z2,x3,y3,z3]=a.slice(i,i+9);
    v+=(x1*(y2*z3-z2*y3)-y1*(x2*z3-z2*x3)+z1*(x2*y3-y2*x3))/6;}return v;};
  for(const [t,d] of [[0,0],[0.7,0.5],[2.1,-0.6],[4,0.9],[5.3,-0.2]]){
    // 繞 z 軸轉 -t，讓方向 m 對到 x 軸後實際切開
    const c=Math.cos(t),s=Math.sin(t),turned=[];
    for(let i=0;i<pos.length;i+=3)turned.push(pos[i]*c+pos[i+1]*s,-pos[i]*s+pos[i+1]*c,pos[i+2]);
    const [l,r]=splitMesh(turned,turned.map(()=>0),new Array(pos.length/3*2).fill(0),d)
      .map(h=>vol([...h.skin.pos,...h.face.pos]));
    assert.ok(vol(pos)>0&&Math.abs(l+r-vol(pos))<1e-6,'兩塊相加等於原石');
    const got=volumeShare(pos,[c,s,0],d);
    assert.ok(Math.abs(got-l/(l+r))<1e-6,`${got} != ${l/(l+r)}`);
    const o=[0.3,-0.2,0.1];
    assert.ok(Math.abs(volumeShare(pos,[c,s,0],d-(c*o[0]+s*o[1]),o)-got)<1e-9);
  }
});

test('結算採用量到的體積；沒有模型時當橢球計算',()=>{
  const s=G.generateStone(rngOf(7));
  assert.equal(G.scoreCutLine(s,{angle:1,offset:0,pos:0,ratio:0.812}).ratio,0.812);
  assert.equal(G.scoreCutLine(s,{angle:1,offset:0,pos:0.5}).ratio,0.844);
  assert.deepEqual([-1,0,1].map(G.splitRatio),[0,0.5,1]);
});

test('切面花紋：順著色層切滿色，垂直或切偏就變少',()=>{
  let ordered=0;
  for(let i=1;i<=60;i++){
    const s=G.generateStone(rngOf(i)),m=G.interior3D(s);
    const along={n:m.normal,d:m.dist},off={n:m.normal,d:m.dist>0?m.dist-0.6:m.dist+0.6};
    const a=Math.abs(m.normal[1])<0.9?[0,1,0]:[1,0,0],k=a.reduce((t,v,j)=>t+v*m.normal[j],0);
    const c=a.map((v,j)=>v-k*m.normal[j]),l=Math.hypot(...c),n=c.map(v=>v/l);
    const across={n,d:n.reduce((t,v,j)=>t+v*m.core[j],0)};
    const [x,y,z]=[along,across,off].map(p=>G.faceColor(m,p));
    if(x>y&&y>z)ordered++;
    // 沿皮上色帶走向畫線，等於順著色層切
    const b=s.interior.band,line={angle:b.angle,offset:-Math.sin(b.angle)*b.cx+Math.cos(b.angle)*b.cy};
    assert.ok(G.scoreCutLine(s,line).bandScore>G.scoreCutLine(s,{plane:off}).bandScore);
  }
  assert.equal(ordered,60);
});

test('切面花紋：裂紋只在切割面真的穿過裂面時出現',()=>{
  const s=G.generateStone(rngOf(7));
  s.interior.crackLines=[{x1:-0.5,y1:0.1,x2:0.5,y2:0.1}];s.traits.crackTypes=['大裂'];
  const m=G.interior3D(s),{tx,s:front}=m.frame;
  const hit=G.faceCracks(m,{n:tx,d:0});
  assert.equal(hit.length,1);
  for(const p of [hit[0].a,hit[0].b])
    assert.ok(Math.abs(p.reduce((t,v,i)=>t+v*tx[i],0))<1e-9&&Math.hypot(...p)<=1);
  assert.equal(G.faceCracks(m,{n:tx,d:0.7}).length,0);
  assert.equal(G.faceCracks(m,{n:front,d:-0.9}).length,0);
  assert.deepEqual(G.scoreCutLine(s,{angle:Math.PI/2,offset:0}).crackTypesHit,['大裂']);
});

test('皮上裂痕＝真裂：切過痕跡就切到，內綹不顯，燈下暗影同位置',()=>{
  const dirOf=({x,y})=>{const a=Math.PI*x,l=y/0.85*Math.PI/2;
    return [-Math.cos(a)*Math.cos(l),Math.sin(l),Math.sin(a)*Math.cos(l)];};
  let seen=0;
  for(let i=1;i<=150;i++){
    const s=G.generateStone(rngOf(i)),types=s.traits.crackTypes,shown=G.skinCracks(s);
    assert.deepEqual(shown.map(c=>c.type),types.filter(t=>t!=='內綹'));
    for(const c of shown){seen++;
      const n=c.path.length-1,mid=c.path[n/2],[a,m,b]=[c.path[0],mid,c.path[n]].map(dirOf);
      // 垂直切過裂痕中點
      const v=b.map((x,k)=>x-a[k]),l=Math.hypot(...v),nor=v.map(x=>x/l);
      const plane={n:nor,d:nor.reduce((t,x,k)=>t+x*m[k],0)};
      assert.ok(G.scoreCutLine(s,{plane}).crackTypesHit.includes(c.type));
      const x=(mid.x+3)%2-1;
      assert.ok(G.flashReading(s,x,mid.y,'press',true).crackShadow>0.9);
    }
  }
  assert.ok(seen>50);
});

test('3D 打燈讀數取自切面同一份立體內部，好壞料分得開',()=>{
  const rng=rngOf(77);let good=0,bad=0,deep=0,all=0;
  for(let i=0;i<40;i++){
    const s=G.generateStone(rng);if(s.divine)continue;
    const inside=G.lightInside(s),m=G.interior3D(s,true);
    for(let k=0;k<30;k++){
      const x=rng()*2-1,y=(rng()*2-1)*0.8,layers=[];
      const t=inside.at(x,y,null,(p,c,w)=>layers.push([p,c,w]));
      assert.equal(layers.length,G.LIGHT_STEPS);
      assert.ok(Math.abs(layers.reduce((a,l)=>a+l[2],0)-1)<1e-9);
      assert.deepEqual(layers[4][1],G.colorAt(m,layers[4][0]));
      assert.equal(G.flashReading(s,x,y,'press',true).bandFactor,t.bandFactor);
      assert.ok(t.intensity>=0&&t.intensity<=1);
      all++;if(/透射深/.test(G.flashReading(s,x,y,'press',true).note))deep++;
    }
    const best=structuredClone(s),worst=structuredClone(s);
    Object.assign(best,{water:1});best.interior.fog=0;best.interior.band.strength=1;
    Object.assign(worst,{water:0.05});worst.interior.fog=1;worst.interior.band.strength=0;
    good+=G.flashReading(best,0.1,0.1,'press',true).intensity;bad+=G.flashReading(worst,0.1,0.1,'press',true).intensity;
  }
  assert.ok(good>bad*2);assert.ok(deep/all>0.04&&deep/all<0.4,`${deep}/${all}`);
});

test('打燈的裂影在裂上最深、離開就消失',()=>{
  const rng=rngOf(5);let seen=0;
  for(let i=0;i<200;i++){const s=G.generateStone(rng),m=G.interior3D(s,true);
    for(const c of m.cracks){const mid=c.poly[7],l=Math.hypot(...mid),n=mid.map(v=>v/l);seen++;
      assert.ok(G.crackShade(m,n)>(c.type==='內綹'?0.55:0.85));
      if(m.cracks.length===1)assert.ok(G.crackShade(m,n.map(v=>-v))<0.01);}}
  assert.ok(seen>50);
});

test('3D 擦窗沿石頭表面走：跨接縫不橫掃、各處收費相近、跳太遠不連線',()=>{
  const seam=G.skinPath({x:0.99,y:0.1},{x:-0.99,y:0.1});
  assert.ok(seam.length<=3&&seam.every(p=>Math.abs(p.x)>0.98));
  assert.equal(G.skinPath({x:0,y:0},{x:0.9,y:0}).length,1);
  assert.equal(G.skinPath(null,{x:0.9,y:0.6}).length,1);
  // 同樣長度的一筆，在赤道與高緯度擦出的格數相近
  const cells=(y,w)=>new Set(G.skinPath({x:-w/2,y},{x:w/2,y},0.01).map(G.skinCell)).size;
  const low=cells(0,0.2),high=cells(0.57,0.2/Math.cos(0.57/0.85*Math.PI/2));
  assert.ok(high/low>0.6&&high/low<1.7,`${low} ${high}`);
});

test('切割面資料損壞時改用角度與位置',()=>{
  const s=G.generateStone(rngOf(7)),line={angle:1,offset:0.2};
  const want=G.scoreCutLine(s,line);
  for(const plane of [null,{},{n:[0,0,0],d:0},{n:[1,NaN,0],d:0},{n:[1,0],d:0}])
    assert.deepEqual(G.scoreCutLine(s,{...line,plane}),want);
});

test('切面照輪廓填滿：凹形與分開的兩塊都不會多補',()=>{
  // 沿 x 方向的柱體，截面為給定輪廓（y,z）；側面從 x=-1 到 1
  const tube=(...outlines)=>{const pos=[];
    for(const o of outlines)o.forEach((a,i)=>{const b=o[(i+1)%o.length];
      pos.push(-1,...a,1,...a,1,...b,-1,...a,1,...b,-1,...b);});return pos;};
  const area=f=>{let s=0;for(let i=0;i<f.length;i+=9){
    const [,y1,z1,,y2,z2,,y3,z3]=f.slice(i,i+9);s+=Math.abs((y2-y1)*(z3-z1)-(z2-z1)*(y3-y1))/2;}return s;};
  const cut=pos=>splitMesh(pos,pos.map(()=>0),new Array(pos.length/3*2).fill(0),0.3);
  const U=[[0,0],[0,3],[3,3],[3,2],[1,2],[1,1],[3,1],[3,0]];
  for(const h of cut(tube(U)))assert.ok(Math.abs(area(h.face.pos)-7)<1e-9,`凹形 ${area(h.face.pos)}`);
  const box=y=>[[y,0],[y,1],[y+1,1],[y+1,0]];
  for(const h of cut(tube(box(0),box(5))))assert.ok(Math.abs(area(h.face.pos)-2)<1e-9);
});
test('兩半比例看畫面位置，左右對稱',()=>{
  const s=G.generateStone(rngOf(7));
  const r=pos=>G.scoreCutLine(s,{angle:1,offset:0.1,pos}).ratio;
  assert.ok(Math.abs(r(0.6)+r(-0.6)-1)<0.02);
  assert.ok(r(0.85)>0.9);
});
test('雕刻：黑點、棉算蓋住的面積，正反面都算；大的比小的傷，紋路多的款式影響減半',()=>{
  let seen=0,usual=0,milk=0,milkUsual=0,back=0,n=0;
  for(let i=0;i<40;i++){
    const {stone}=opened(300+i),faces=G.carveFaces(stone),rng=rngOf(i+1);
    for(let k=0;k<12;k++){const f=faces[k%faces.length],a=rng()*6.28,d=Math.sqrt(rng())*f.polar[0],it={style:'平安扣',size:1,face:f.key,x:f.c[0]+d*Math.cos(a),y:f.c[1]+d*Math.sin(a),rot:0};
      if(G.carveClash(f,it,[]))continue;const r=G.carveReadings(stone,faces,[it])[0];n++;
      seen+=r.dark.all;usual+=r.dark.usual;milk+=r.milk.all;milkUsual+=r.milk.usual;back+=r.dark.back>0;
      assert.ok(Math.abs(r.dark.all-(r.dark.front+r.dark.back)/2)<1e-9);assert.ok(r.tidy>=0.5&&r.tidy<=1.15);
      assert.equal(r.own.black>0,r.dark.all>0);if(!stone.blackSpots)assert.equal(r.dark.all,0);}
  }
  assert.ok(n>100&&back>10,`${n} 件，${back} 件背面有黑點`);
  assert.ok(seen/usual>0.6&&seen/usual<1.5&&milk/milkUsual>0.7&&milk/milkUsual<1.3,`${seen/usual} ${milk/milkUsual}`);   // 平均不賺不賠，不會把整塊的瑕疵再扣一次
  // 同一個位置，大團比小團蓋得多、扣得多
  const {stone}=opened(7);stone.blackSpots=1;const faces=G.carveFaces(stone),f=faces[0],it=G.carveSpot(f,{style:'平安扣',size:2,face:f.key},[]),read=r=>{
    const x=JSON.parse(JSON.stringify(stone)),m=G.interior3D(x,G.hasPlane(x.cutLine)).frame,base=G.carveReadings(x,faces,[it])[0].from,p=base.o.map((v,i)=>v+(it.x+32*base.at[3])*base.x[i]+it.y*base.y[i]+0.05*base.z[i]),on=u=>p.reduce((s,v,i)=>s+v*u[i],0);
    x.interior.structure.blackSpotClusters=[{cx:on(m.tx),cy:on(m.ty),cz:on(m.s),radius:r,density:0.9}];return G.carveReadings(x,faces,[it])[0];};
  const small=read(0.05),large=read(0.2);assert.ok(large.dark.all>small.dark.all*2,`${large.dark.all} ${small.dark.all}`);assert.ok(large.tidy<small.tidy);
  assert.ok(G.carveStyle('貔貅').show===0.5&&G.carveStyle('手鐲').show===1);
});
test('平衡：出售不會穩賺；雕刻看取料好壞，不看雕幾件',()=>{
  const rng=rngOf(12345),t={};
  for(let i=0;i<50000;i++){
    const s=G.generateStone(rng),v=G.appraise(s).total,x=t[s.lotType]??={cost:0,offer:0};
    x.cost+=s.price;x.offer+=G.buyerOffers(s,v,rng,1)[0].offer;
  }
  for(const x of Object.values(t))assert.ok(x.offer/x.cost>0.8&&x.offer/x.cost<1,`出售回收率 ${x.offer/x.cost}`);
  // 隨手：款式和位置都亂挑；用心：挑對味的款式，在幾個位置裡選取料最好的。[一件中, 排滿]
  const plans=[[1],[2,0,0]],sum=[[0,0],[0,0]],win=[0,0];let n=0;
  for(let i=0;i<10;i++){
    const {stone}=opened(100+i),faces=G.carveFaces(stone),v=G.appraise(stone).total,pick=rngOf(i+1);n++;
    const mid=p=>G.carveFitOf(stone,p.name)*(p.lo+p.hi)/2*(1-p.risk),best=[...G.CARVE_PRODUCTS].sort((a,b)=>mid(b)-mid(a))[0];
    const value=items=>{const reads=G.carveReadings(stone,faces,items);let left=1,got=0;
      const each=reads.map((r,k)=>{const p=G.carveStyle(items[k].style),ok=1-G.carveRisk(p.name,r.crack),w=G.carveWorth(v,r,items[k]).worth*(p.lo+p.hi)/2*ok;left-=r.used*ok;got+=w-p.fees[items[k].size];return w;});
      return {each,total:(got+v*left*G.scrapRate(reads))/v};};
    for(const care of [0,1])plans.forEach((sizes,k)=>{const items=[];
      for(const f of sizes.length===1?faces.slice(0,1):faces)for(const size of sizes){const here=items.filter(x=>x.face===f.key),opts=[],p=care?best:G.CARVE_PRODUCTS[Math.floor(pick()*7)],R=Math.max(...f.polar);
        const at=G.carveSpot(f,{style:p.name,size,face:f.key},here);if(at)opts.push(at);
        if(care)for(let t=0;t<4;t++){const a=pick()*6.28,d=Math.sqrt(pick())*R*0.6,it={style:p.name,size,face:f.key,x:f.c[0]+d*Math.cos(a),y:f.c[1]+d*Math.sin(a),rot:pick()*6.28};if(!G.carveClash(f,it,here))opts.push(it);}
        if(opts.length){const e=opts.length>1?value(opts).each:[0];items.push(opts[e.indexOf(Math.max(...e))]);}}
      const got=items.length?value(items).total:1;sum[care][k]+=Math.min(got,3);if(care&&got>1)win[k]++;});
  }
  const [[lazy1,lazyAll],[care1,careAll]]=sum.map(a=>a.map(x=>x/n)),msg=JSON.stringify({lazy1,lazyAll,care1,careAll,win});
  assert.ok(lazy1>0.7&&lazy1<1,msg);assert.ok(lazyAll<1.1,msg);            // 隨手雕：小虧，不會血本無歸
  assert.ok(care1>1&&care1<1.35,msg);assert.ok(careAll>lazyAll+0.15&&careAll<1.8,msg);   // 用心雕：只雕一件也有賺，雕滿賺更多
  if(process.env.SHOW)console.log(msg);
});
test('雕刻模型：七款都是封閉的立體，外形和規則用的輪廓一致',async()=>{
  const {carveModel,carveMesh,carveKit}=await import('../carve-model.js'),{CARVE_ART,polyArea}=await import('../carve-art.js');
  for(const {name} of G.CARVE_PRODUCTS){
    const m=carveModel(name);
    assert.ok(carveKit(name,40).normals.every(n=>n.every(v=>v<=0x3c00)));
    assert.ok(m.front.every(Number.isFinite)&&m.back.every(v=>v>=0));
    const art=CARVE_ART[name],hole=art.ring?Math.PI*art.ring[1]**2:0,area=m.inside.reduce((s,v)=>s+v,0)/16;
    assert.ok(Math.abs(area/(polyArea(art.outline)-hole)-1)<0.03,`${name} 面積 ${area}`);
    // 封閉：每條邊正好被兩個三角形共用
    const edges=new Map(),key=(p,i)=>[p[i],p[i+1],p[i+2]].map(v=>Math.round(v*1e4)).join();
    for(const {pos} of carveMesh(name,60))for(let i=0;i<pos.length;i+=9){const v=[0,3,6].map(k=>key(pos,i+k));
      if(new Set(v).size<3)continue;for(let e=0;e<3;e++){const k=[v[e],v[(e+1)%3]].sort().join('|');edges.set(k,(edges.get(k)||0)+1);}}
    const open=[...edges.values()].filter(n=>n%2).length;assert.ok(open/edges.size<0.005,`${name} 有 ${open} 條破邊`);
  }
});
test('雕刻模型的法線貼圖：長度為一，背面朝向相反',async()=>{
  const {carveKit,MODEL_SIZE:N}=await import('../carve-model.js'),read=h=>h>>10?2**((h>>10)-15)*(1+(h&1023)/1024):0;
  for(const name of ['貔貅','觀音牌']){const {normals:[f,b],alpha}=carveKit(name,40);
    for(let y=0;y<N;y+=3)for(let x=0;x<N;x+=3){if(!alpha[y*N+x])continue;const k=((N-1-y)*N+x)*4,at=t=>[0,1,2].map(j=>read(t[k+j])*2-1),p=at(f),q=at(b);
      assert.ok(Math.abs(Math.hypot(...p)-1)<0.01&&Math.abs(Math.hypot(...q)-1)<0.01);assert.ok(p[2]>=-0.001&&q[2]<=0.001);}}
});
test('雕刻用料：身形表和 3D 模型一致，成品重量＝模型體積，坯料不會超過整塊玉石',async()=>{
  const {measureModel}=await import('../carve-model.js'),{CARVE_BODY}=await import('../carve-body.js'),{CARVE_ART}=await import('../carve-art.js');
  for(const {name} of G.CARVE_PRODUCTS)assert.deepEqual(CARVE_BODY[name],measureModel(name),`${name} 的身形表過期，要重量`);
  const {state,stone}=opened(4,{weightKg:12}),faces=G.carveFaces(stone),item=G.carveSpot(faces[0],{style:'手鐲',size:1,face:0},[]),z=G.carveSize(stone,faces[0],item);
  // 切面座標一單位有幾公分，由重量與密度反推；直徑、厚度、重量都要對得上
  const cm=Math.cbrt(stone.weightKg*1000/3.33/(Math.PI*4/3)),k=G.carveScale(faces[0],item)*cm,b=CARVE_BODY['手鐲'];
  assert.ok(Math.abs(z.size[0]-94*k)<0.06&&Math.abs(z.size[2]-(b.front+b.back)*k)<0.06);
  assert.ok(Math.abs(z.net-b.volume*k**3*3.33/1000)<1e-9&&z.net<z.block&&z.block<stone.weightKg);
  const out=G.applyCarve(state,stone,{faces,items:[item]},SURE),[x]=out.made;
  assert.ok(Math.abs(x.weightKg-z.net)<1e-4);assert.deepEqual(x.carved.size3,z.size);assert.ok(x.carved.from.at[3]>0);
});
test('雕刻：底下玉肉不夠厚就不能雕，薄的款式還可以；壞掉的出處不會留在存檔',()=>{
  const {state,stone}=setup(4,{weightKg:12});G.applySlice(state,stone,PLANE([1,0,0],0));const slab=state.inventory[0];
  G.applySlice(state,slab,PLANE([1,0,0],slab.piece.cuts[0].side<0?-0.16:0.16));
  const thin=state.inventory.find(x=>x.piece&&x.piece.cuts.length===2&&x.piece.cuts[0].side!==x.piece.cuts[1].side);assert.ok(thin);
  G.applySettle(state,thin);const f=G.carveFaces(thin)[0],at=style=>G.carveClash(f,{style,size:2,x:f.c[0],y:f.c[1],rot:0},[]);
  assert.equal(at('吊墜'),'底下玉肉不夠厚');assert.equal(at('平安扣'),null);
  const a=opened(),[x]=G.applyCarve(a.state,a.stone,layout(a.stone,[['平安扣',0]]),SURE).made;x.carved.from.z=[NaN,0,0];
  const y=G.normalizeState(JSON.parse(JSON.stringify(a.state))).inventory[0];assert.equal(y.carved.from,undefined);assert.equal(y.carved.style,'平安扣');
});

function fakeStore(limit=Infinity){
  const m=new Map();
  return {m,getItem:k=>m.has(k)?m.get(k):null,removeItem:k=>{m.delete(k);},
    setItem(k,v){let n=0;for(const [a,b] of m)if(a!==k)n+=b.length;if(n+v.length>limit)throw new Error('quota');m.set(k,String(v));}};
}
test('存檔歸屬：訪客註冊後變成帳號，登出換新訪客，再登入換回帳號',()=>{
  const st=fakeStore(),s=createSaves(st);
  assert.ok(s.neverSet());s.setWho('');
  s.write('','訪客甲');const id=s.guestId();
  s.claim('u1','訪客甲');
  assert.equal(s.who(),'u1');assert.equal(s.raw('u1'),'訪客甲');assert.equal(s.raw(''),null);
  s.setMeta('u1','t1','訪客甲');s.leave('u1');
  assert.equal(s.who(),'');assert.equal(s.raw('u1'),null,'已在雲端，這台不留');
  assert.deepEqual(JSON.parse(s.raw('')),{seenTutorial:true});assert.ok(s.guestId());assert.ok(id);
  s.write('','新訪客');const g=s.guestId();
  s.adopt('u1','帳號進度','t2');
  assert.equal(s.who(),'u1');assert.equal(s.raw('u1'),'帳號進度');assert.equal(s.raw(''),'新訪客');
  s.leave('u1');assert.equal(s.raw(''),'新訪客');assert.equal(s.guestId(),g,'登出後回到同一個訪客');
});
test('存檔歸屬：沒存到雲端的進度登出後留在這台',()=>{
  const s=createSaves(fakeStore());
  s.adopt('u1','A','t1');s.write('u1','B');s.leave('u1');
  assert.equal(s.raw('u1'),'B');assert.equal(syncPlan(s.raw('u1'),s.meta('u1'),'t1'),'upload');
});
test('存檔歸屬：瀏覽器空間不足時整個退回，不弄丟訪客或帳號的進度',()=>{
  const st=fakeStore(200),s=createSaves(st);s.setWho('');s.write('','g'.repeat(100));
  assert.throws(()=>s.adopt('u1','c'.repeat(150),'t1'));
  assert.equal(s.who(),'');assert.equal(s.raw('').length,100);assert.equal(s.raw('u1'),null);
  assert.throws(()=>s.claim('u1','c'.repeat(300)));
  assert.equal(s.who(),'');assert.equal(s.raw('').length,100);assert.equal(s.raw('u1'),null);
});
test('雲端同步：雲端有更新的進度時，一律以帳號為準',()=>{
  const m={at:'t1',sum:sumOf('A')};
  assert.equal(syncPlan('A',m,'t1'),'same');assert.equal(syncPlan('B',m,'t1'),'upload');
  assert.equal(syncPlan('A',m,'t2'),'adopt');assert.equal(syncPlan('B',m,'t2'),'adopt');
  assert.equal(syncPlan('B',null,'t1'),'adopt');assert.equal(syncPlan(null,null,'t1'),'adopt');
  assert.equal(syncPlan('A',null,null),'upload');assert.equal(GUEST_KEY,'jade-game-v2','沿用舊存檔');
});
