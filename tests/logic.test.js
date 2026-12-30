import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../logic.js';
import * as LINES from '../haggle-lines.js';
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

test('轉賣報價與買家出價不能重抽',()=>{
  const rng=rngOf(3),{state,stone}=setup();
  assert.equal(G.resaleOffer(stone,rng),G.resaleOffer(stone,rng));
  assert.ok(G.resaleOffer(stone,rng)<stone.boughtFor);
  G.applyCut(state,stone,LINE);
  const a=G.currentOffers(state,stone,rng);
  assert.equal(G.currentOffers(state,stone,rng),a);
});

test('議價對話：同意、還價、拒絕、翻臉都會發生，翻臉極少且當天不回來',()=>{
  const rng=rngOf(21),count={accept:0,counter:0,refuse:0,angry:0};
  const {state,stone}=setup();G.applyCut(state,stone,LINE);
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
