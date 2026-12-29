import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../logic.js';
import {cutScreenToUnit,cutUnitToScreen,clipCutStroke} from '../render3d.js';

const rngOf=seed=>G.mulberry32(seed);
const LINE={angle:Math.PI/2,offset:0};
function setup(seed=1,over={}){
  const state=G.freshState(),stone=Object.assign(G.generateStone(rngOf(seed)),{weightKg:5},over);
  state.money=1e6;state.market=[stone];
  assert.equal(G.buyStone(state,stone).ok,true);
  return {state,stone};
}
function opened(seed=1){
  const x=setup(seed);assert.equal(G.applyCut(x.state,x.stone,LINE).ok,true);return x;
}

test('全新狀態不需補欄位即可使用',()=>{
  const s=G.freshState();s.workshop.selectedId='abc';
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

test('收藏不會複製石頭，也不會重複加聲望',()=>{
  const {state,stone}=opened();
  assert.equal(G.collectStone(state,stone),true);
  const rep=state.rep;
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

test('雕刻加值會保留，且不能重複雕刻',()=>{
  const {state,stone}=opened();
  const product=G.CARVE_PRODUCTS[0],before=G.appraise(stone).total;
  const out=G.applyCarve(state,stone,product,()=>0.99);
  assert.equal(out.broke,false);
  assert.ok(Math.abs(G.appraise(stone).total-before*out.mult)<=1);
  assert.equal(G.applyCarve(state,stone,product,()=>0.99).ok,false);
  assert.equal(state.stats.carved,1);
});

test('雕刻實際扣款等於標示的工費加倉儲費',()=>{
  const {state,stone}=opened(),p=G.CARVE_PRODUCTS[0];
  const before=state.money,shown=G.carveFee(stone)+G.dayCost(state,p.days);
  assert.equal(G.applyCarve(state,stone,p,()=>0.99).ok,true);
  assert.equal(before-state.money,shown);
  const poor=opened();poor.state.money=G.carveFee(poor.stone)-1;
  assert.equal(G.applyCarve(poor.state,poor.stone,p,()=>0.99).ok,false);
  assert.equal(poor.state.money,G.carveFee(poor.stone)-1);
});

test('雕刻過日會重置每日挑戰',()=>{
  const {state,stone}=opened();
  state.stats.openedToday=3;state.stats.dailyClaimed=true;
  G.applyCarve(state,stone,G.CARVE_PRODUCTS[0],rngOf(1));
  assert.equal(state.day,3);assert.equal(state.stats.openedToday,0);
  assert.equal(state.stats.dailyClaimed,false);
});

test('已切開的石頭不能重切，也不會再扣款',()=>{
  const {state,stone}=opened();
  const money=state.money,mult=stone.cutMult;
  assert.equal(G.applyCut(state,stone,{angle:0,offset:0.2}).ok,false);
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

test('轉賣報價、買家出價與議價不能重抽',()=>{
  const rng=rngOf(3),{state,stone}=setup();
  assert.equal(G.resaleOffer(stone,rng),G.resaleOffer(stone,rng));
  assert.ok(G.resaleOffer(stone,rng)<stone.boughtFor);
  G.applyCut(state,stone,LINE);
  const a=G.currentOffers(state,stone,rng);
  assert.equal(G.negotiateOnce(a[0],rng).ok,true);
  const b=G.currentOffers(state,stone,rng);
  assert.equal(b,a);assert.equal(G.negotiateOnce(b[0],rng).ok,false);
});

test('每項設備升級都有實際效果',()=>{
  const {state,stone}=setup();
  stone.interior.crackLines=[{x1:-0.5,y1:0,x2:0.5,y2:0}];
  assert.ok(G.scoreCutLine(stone,LINE,3).mult>G.scoreCutLine(stone,LINE,0).mult);
  assert.ok(G.cutFee(3)<G.cutFee(0));
  assert.ok(G.polishOutcome(stone,3).fee<G.polishOutcome(stone,0).fee);
  assert.ok(G.observationByLight(stone,'自然光',2).notes.length>G.observationByLight(stone,'自然光',0).notes.length);
  const top=l=>G.buyerOffers(stone,1e6,()=>0.5,0,l)[0].offer;
  assert.ok(top(3)>top(0));
});

test('舊存檔修復：重複收藏、切割卡住、雕刻價值、階段不同步',()=>{
  const mk=(seed,o)=>Object.assign(G.generateStone(rngOf(seed)),{boughtFor:1000},o);
  const dup=mk(1,{state:'revealed',revealed:1});
  const stuck=mk(2);G.ensureWorkshopStone(stuck).stage='cutting';
  const carved=mk(3,{state:'carved',revealed:1,carvedAs:'吊墜'});
  carved.carvedValue=G.appraise(carved).total*2;
  const unsynced=mk(4);G.ensureWorkshopStone(unsynced);unsynced.state='revealed';
  const raw={money:1000,collection:[dup,dup],inventory:[stuck,carved,unsynced]};
  const s=G.normalizeState(JSON.parse(JSON.stringify(raw)));
  assert.equal(s.collection.length,1);
  assert.equal(s.money,4000);
  assert.equal(s.inventory[0].workshop.stage,'fixed');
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

test('工坊縮放以手指位置為準，且平移不會超出場景',()=>{
  const W=960,H=540,cam={zoom:1,panX:0,panY:0,yaw:0},p={x:190,y:270};
  const world=q=>(q.x-W/2-cam.panX)/cam.zoom;
  const x0=world(p);
  for(let i=0;i<8;i++)G.zoomCamera(cam,1.09,p,p,W,H);
  assert.ok(Math.abs(world(p)-x0)<1e-6);
  G.zoomCamera(cam,99,p,{x:5000,y:0},W,H);
  assert.equal(cam.zoom,2.4);assert.ok(Math.abs(cam.panX-W*0.7)<1e-6);
  G.zoomCamera(cam,1/2.4,p,p,W,H);
  assert.ok(Math.abs(cam.zoom-1)<1e-9);assert.ok(Math.abs(cam.panX)<1e-6);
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

test('3D 切線：從石頭外起筆或收筆，切線仍沿著筆畫方向',()=>{
  const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
  for(const [x,y] of [[-0.4,0.3],[0.2,-0.6]]){
    const s=cutUnitToScreen(x,y),u=cutScreenToUnit(s.sx,s.sy);
    close(u.x,x);close(u.y,y);assert.ok(s.front);
  }
  // 斜著穿過石頭：兩端落在輪廓上，且仍在原本那條線上
  const a={sx:-2,sy:-1.1},b={sx:2,sy:1.3};
  for(const p of clipCutStroke(a,b)){
    close(Math.hypot(p.sx,p.sy),1);
    close((p.sx-a.sx)*(b.sy-a.sy),(p.sy-a.sy)*(b.sx-a.sx));
  }
  // 全程在石頭上的筆畫不變
  const [c,d]=clipCutStroke({sx:0,sy:0.5},{sx:0.2,sy:-0.5});
  close(c.sy,0.5);close(d.sx,0.2);close(d.sy,-0.5);
});

test('平衡：盲買雕刻不會穩賺，明料不再明顯吃虧',()=>{
  const rng=rngOf(12345),t={};
  for(let i=0;i<20000;i++){
    const s=G.generateStone(rng),v=G.appraise(s).total;
    const x=t[s.lotType]??={cost:0,offer:0,carve:0};
    x.cost+=s.price;x.offer+=G.buyerOffers(s,v,rng,1)[0].offer;
    const p=G.CARVE_PRODUCTS.filter(p=>s.weightKg>=p.needKg).pop();
    x.carve+=v*G.carveOutcome(s,p,rng).mult;
  }
  for(const x of Object.values(t)){
    assert.ok(x.offer/x.cost>0.8&&x.offer/x.cost<1,`出售回收率 ${x.offer/x.cost}`);
    assert.ok(x.carve/x.cost<1.1,`雕刻回收率 ${x.carve/x.cost}`);
  }
});
