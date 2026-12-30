// 開玉石 Jade Rough — 瀏覽器介面。遊戲規則在 logic.js。
import {
  hashSeed,mulberry32,clamp,fmt$,escapeHtml,SPECIES,COLORS,ensureInterior,translucencyAt,
  WINDOW_AREA_CAP,WINDOW_SPAN,strokePath,skinPath,skinAngle,skinCell,windowFee,windowEffect,splitRatio,appraise,tapReading,
  CARVE_PRODUCTS,carveRisk,QUESTS,score100,GLOSSARY,levelFromRep,levelTitle,
  observationNotes,judgePrediction,clueReview,collectionSummary,sortStones,
  WORKSHOP_ZONES,CAMERA_VIEWS,EQUIPMENT,ensureWorkshopState,upgradeCost,applyUpgrade,
  ensureWorkshopStone,advanceWorkshop,polishOutcome,workshopReport,observationByLight,
  freshState,normalizeState,refreshMarket,advanceDays,buyStone,sellStone,collectStone,
  inCollection,resaleOffer,currentOffers,haggle,haggleRange,haggleOpen,HAGGLE_TONES,HAGGLE_ROUNDS,cutFee,cutBlocked,applyCut,
  polishBlocked,applyPolish,carveBlocked,applyCarve,MARKET_FLASH_FEE,payMarketFlash,dayCost,
  createFeed,feedStep,feedQuality,feedVerdict,FEED_ZONE_LABELS,
  FLASH_METHODS,flashReading,skinCracks,qualityProfile,panLimit,zoomCamera,carveFee,
  rolledCutLine,canLoan,applyLoan,applyRepay,LOAN_AMOUNT,LOAN_DEBT,grantDivineStones,
} from './logic.js?v=23';

const $=s=>document.querySelector(s);
const esc=escapeHtml;
const SAVE_KEY='jade-game-v2'; // V11 全員重置：舊存檔鍵直接廢棄，所有人從初始狀態開始
try{localStorage.removeItem('jade-game-v1');}catch(e){}
let rng=mulberry32(hashSeed('jade'+Date.now()));
let audioCtx=null,muted=false,masterGain=null,noiseBuf=null;
try{muted=localStorage.getItem('jade-game-muted')==='1';}catch(e){}
// 所有音效走同一個 master gain：音量克制、靜音一處控制。
function ensureAudio(){
  if(muted)return null;
  try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
    if(!masterGain){masterGain=audioCtx.createGain();masterGain.gain.value=0.85;
      masterGain.connect(audioCtx.destination);}
    if(audioCtx.state==='suspended')audioCtx.resume();
    return audioCtx;}catch(e){return null;}
}
function beep(freq,dur=0.15,type='sine',gain=0.12,when=0){
  const ctx=ensureAudio();if(!ctx)return;
  try{const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+when;
  o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(gain,t);
  g.gain.exponentialRampToValueAtTime(0.001,t+dur);o.connect(g).connect(masterGain);
  o.start(t);o.stop(t+dur);}catch(e){}
}
function getNoiseBuf(ctx){
  if(!noiseBuf){const len=ctx.sampleRate*1.2;
    noiseBuf=ctx.createBuffer(1,len,ctx.sampleRate);
    const d=noiseBuf.getChannelData(0);
    for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*0.6;}
  return noiseBuf;
}
// 短噪聲爆發：敲擊、成交、鋸停水滴等質感層。
function noiseBurst(dur=0.08,type='bandpass',freq=1800,gain=0.05,when=0,q=0.8){
  const ctx=ensureAudio();if(!ctx)return;
  try{const t=ctx.currentTime+when,src=ctx.createBufferSource();
  src.buffer=getNoiseBuf(ctx);src.loop=true;
  const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;
  const g=ctx.createGain();g.gain.setValueAtTime(gain,t);
  g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  src.connect(f).connect(g).connect(masterGain);src.start(t);src.stop(t+dur+0.02);}catch(e){}
}
const sfx={
  click:()=>noiseBurst(0.035,'bandpass',2400,0.018,0,1.2),
  switch:()=>{beep(660,0.07,'sine',0.035);beep(880,0.09,'sine',0.03,0.05);},
  tap:p=>{beep(p,0.35,'triangle',0.16);noiseBurst(0.05,'bandpass',Math.min(3400,p*2.2),0.045,0,2);},
  cut:()=>{beep(96,0.42,'sine',0.14);noiseBurst(0.3,'lowpass',420,0.07);
    [0.16,0.3,0.47].forEach((w,i)=>beep(1500-i*260,0.09,'sine',0.028,w));},
  sparkle:()=>{[1320,1760,2217,2637].forEach((f,i)=>beep(f,0.25,'sine',0.09,i*0.09))},
  coin:()=>{beep(988,0.12,'square',0.07);beep(1319,0.3,'square',0.07,0.1);
    noiseBurst(0.06,'highpass',5200,0.02,0.02);},
  done:()=>{[784,1047,1319].forEach((f,i)=>beep(f,0.22,'triangle',0.07,i*0.08))},
  upgrade:()=>{[523,784,1047].forEach((f,i)=>beep(f,0.18,'triangle',0.08,i*0.07));
    noiseBurst(0.12,'bandpass',900,0.03,0,1);},
  bad:()=>beep(196,0.5,'sawtooth',0.06),
};

function loadState(){
  try{return normalizeState(JSON.parse(localStorage.getItem(SAVE_KEY)));}
  catch(e){console.error('存檔讀取失敗，改用新進度',e);return freshState();}
}
let S=loadState();
if(!S.market.length)refreshMarket(S,rng,true);
let saveFailed=false;
function save(){
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(S));saveFailed=false;}
  catch(e){
    // 空間不足：抽稀擦窗筆跡、裁紀錄後重試一次，保住進度。
    for(const st of [...S.inventory,...S.collection])
      if(st.windowStrokes&&st.windowStrokes.length>60)
        st.windowStrokes=st.windowStrokes.filter((_,i)=>i%4===0);
    S.log=S.log.slice(0,10);S.records=S.records.slice(0,20);
    try{localStorage.setItem(SAVE_KEY,JSON.stringify(S));saveFailed=false;
      toast('存檔空間不足，已自動精簡筆跡紀錄');}
    catch(e2){if(!saveFailed){saveFailed=true;
      toast('⚠ 存檔失敗：瀏覽器空間不足或禁止儲存，目前進度不會保留');}}
  }
}
function log(msg){S.log.unshift(`第${S.day}天：${msg}`);S.log=S.log.slice(0,30)}
// 切割、拋光進行中鎖住操作，避免重複扣款或切換到其他石頭。
// V20 手動進給時傳 inert=false：把手要能拖，改由各路徑停用周邊按鈕＋busy 守衛。
let busy=false;
function setBusy(on,inert=true){busy=on;document.body.classList.toggle('is-busy',on);
  ['.tabs','#main','#modal'].forEach(s=>{$(s).inert=on&&inert;});}
function animate(interval,step,onFrame,onDone){
  let p=0;const timer=setInterval(()=>{p=Math.min(1,p+step);onFrame(p);
    if(p>=1){clearInterval(timer);onDone();}},interval);
}

// Procedural stone rendering v2: irregular shape, grainy skin, songhua/mangdai/xian,
// jade interior with color band, window mask, flashlight, magnifier, cut split.
// V10 真實色調：啞光去飽和土色系（與 render3d SKIN_3D 同步）
const SKIN_PALETTES={
 '黑烏沙皮':[35,12,12],'蠟皮':[42,22,20],'紅沙皮':[14,30,24],'水翻沙皮':[26,22,28],
 '黃白皮':[44,24,42],'白鹽沙皮':[48,14,46],'黃梨皮':[40,34,33],'黃沙皮':[38,30,31],'灰綠皮':[95,10,27]};
// 油漆編號（與 render3d.paintMark 同 seed 同號）
function paintMark2D(stone){
  const r=mulberry32(((stone.shapeSeed||0)^0x9a17)>>>0);
  const num=1+Math.floor(r()*240);
  const chars=['土','木','水','山','玉','場','口','老','新','坑'];
  return {num,label:chars[Math.floor(r()*chars.length)]+chars[Math.floor(r()*chars.length)],
    color:r()<0.72?'#f2ede2':'#e8c33c',u:0.3+r()*0.4,v:0.55+r()*0.3,rot:(r()-0.5)*0.7};
}
function stoneGeometry(cv,stone,angle=0){
  const W=cv.width,H=cv.height,cx=W/2,cy=H/2,rad=Math.min(W,H)*0.37;
  const squash=1-Math.abs(Math.sin(angle))*0.16;
  const asp=stone.aspect||1.05;return {W,H,cx,cy,rad,rx:rad*1.18*asp*squash,ry:rad*0.92/Math.sqrt(asp),angle,
    texOff:Math.sin(angle)*0.22};
}
function shapePoints(stone,geo){
  const r=mulberry32(stone.shapeSeed),pts=[];
  const bumps=Array.from({length:18},()=>0.8+r()*0.34);
  for(let i=0;i<18;i++){const a=i/18*Math.PI*2;
    // smooth-ish irregularity: blend neighbor bumps
    const d=(bumps[i]*2+bumps[(i+1)%18]+bumps[(i+17)%18])/4;
    pts.push([geo.cx+Math.cos(a)*geo.rx*d,geo.cy+Math.sin(a)*geo.ry*d]);}
  return pts;
}
function traceShape(ctx,pts){
  ctx.beginPath();
  const n=pts.length;
  let mx=(pts[0][0]+pts[n-1][0])/2,my=(pts[0][1]+pts[n-1][1])/2;
  ctx.moveTo(mx,my);
  for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n];
    ctx.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2);}
  ctx.closePath();
}
function toPx(geo,x,y){return [geo.cx+x*geo.rx,geo.cy+y*geo.ry];}
function drawInterior(ctx,stone,geo){
  ensureInterior(stone);
  const {band,crackLines}=stone.interior;
  const r=mulberry32(stone.shapeSeed^0x51ab);
  const L=16+stone.water*36;
  const g=ctx.createRadialGradient(geo.cx-geo.rx*0.3,geo.cy-geo.ry*0.4,8,geo.cx,geo.cy,geo.rx*1.35);
  if(stone.divineKind==='rainbow'){
    [0,40,60,130,210,260,300].forEach((h,i,a)=>g.addColorStop(i/(a.length-1),`hsl(${h},92%,${L+16}%)`));
  }else if(stone.divine){
    g.addColorStop(0,`hsl(150,90%,${L+24}%)`);g.addColorStop(0.55,`hsl(160,80%,${L+10}%)`);
    g.addColorStop(1,`hsl(275,55%,${L+6}%)`);
  }else{
    g.addColorStop(0,`hsl(${stone.hue},${Math.max(6,stone.sat*0.55)}%,${L+26}%)`);
    g.addColorStop(0.55,`hsl(${stone.hue},${Math.max(5,stone.sat*0.7)}%,${L+8}%)`);
    g.addColorStop(1,`hsl(${stone.hue},${Math.max(4,stone.sat*0.45)}%,${Math.max(7,L-12)}%)`);
  }
  ctx.fillStyle=g;ctx.fillRect(0,0,geo.W,geo.H);
  // color band: layered soft strokes along band direction
  const [bx,by]=toPx(geo,band.cx,band.cy);
  const dirx=Math.cos(band.angle),diry=Math.sin(band.angle);
  ctx.save();ctx.lineCap='round';
  for(let layer=5;layer>=1;layer--){
    ctx.strokeStyle=`hsla(${stone.hue},${stone.sat}%,${L+18-layer*2}%,${0.1+band.strength*0.13})`;
    ctx.lineWidth=band.width*geo.ry*2*(layer/3.2);
    ctx.beginPath();
    ctx.moveTo(bx-dirx*geo.rx*1.15,by-diry*geo.ry*1.15);
    ctx.quadraticCurveTo(bx+ (r()-0.5)*30,by+(r()-0.5)*24,bx+dirx*geo.rx*1.15,by+diry*geo.ry*1.15);
    ctx.stroke();
  }
  // 靠皮綠色斑：皮下薄綠，擦窗露出時濃豔，切開也只是局部一塊
  const patch=stone.interior.skinPatch;
  if(patch){
    const [px,py]=toPx(geo,patch.cx,patch.cy);
    const pg=ctx.createRadialGradient(px,py,2,px,py,patch.radius*geo.rx*1.6);
    pg.addColorStop(0,`hsla(142,82%,${L+22}%,${0.75*patch.strength})`);
    pg.addColorStop(0.6,`hsla(140,74%,${L+12}%,${0.45*patch.strength})`);
    pg.addColorStop(1,'transparent');
    ctx.fillStyle=pg;ctx.beginPath();
    ctx.ellipse(px,py,patch.radius*geo.rx*1.6,patch.radius*geo.ry*1.6,0,0,7);ctx.fill();
  }
  // color root: densest core
  const core=ctx.createRadialGradient(bx,by,2,bx,by,band.width*geo.rx*1.5);
  core.addColorStop(0,`hsla(${stone.hue},${Math.min(95,stone.sat+15)}%,${L+24}%,${0.5*band.strength})`);
  core.addColorStop(1,'transparent');ctx.fillStyle=core;
  ctx.beginPath();ctx.arc(bx,by,band.width*geo.rx*1.5,0,7);ctx.fill();
  ctx.restore();
  // jade veins
  for(let i=0;i<34;i++){ctx.strokeStyle=`hsla(${stone.divineKind==='rainbow'?(i*47)%360:stone.hue},${stone.sat}%,${L+34}%,.28)`;
    ctx.lineWidth=0.7+r()*2.4;ctx.beginPath();
    let x=geo.cx-geo.rx+r()*geo.rx*2,y=geo.cy-geo.ry+r()*geo.ry*2;
    ctx.moveTo(x,y);ctx.bezierCurveTo(x+34-r()*68,y+18,x-34+r()*68,y+46,x+22-r()*44,y+76);ctx.stroke();}
  // cotton flocs
  const cr=mulberry32(stone.interior.cottonSeed);
  for(let i=0;i<stone.cotton*30;i++){
    const x=geo.cx-geo.rx*0.9+cr()*geo.rx*1.8,y=geo.cy-geo.ry*0.8+cr()*geo.ry*1.6;
    const fg=ctx.createRadialGradient(x,y,1,x,y,5+cr()*13);
    fg.addColorStop(0,'rgba(255,255,255,.4)');fg.addColorStop(1,'transparent');
    ctx.fillStyle=fg;ctx.beginPath();ctx.arc(x,y,5+cr()*13,0,7);ctx.fill();}
  for(let i=0;i<stone.blackSpots*9;i++){ctx.fillStyle='rgba(12,12,12,.85)';
    ctx.beginPath();ctx.arc(geo.cx-geo.rx*0.85+r()*geo.rx*1.7,geo.cy-geo.ry*0.75+r()*geo.ry*1.5,1.4+r()*3.4,0,7);ctx.fill();}
  // cracks from interior layout
  ctx.strokeStyle='rgba(18,22,20,.8)';ctx.lineWidth=1.7;ctx.lineCap='round';
  for(const c of crackLines){const [x1,y1]=toPx(geo,c.x1,c.y1),[x2,y2]=toPx(geo,c.x2,c.y2);
    ctx.beginPath();ctx.moveTo(x1,y1);
    const seg=5;for(let k=1;k<seg;k++){const t=k/seg;
      ctx.lineTo(x1+(x2-x1)*t+(r()-0.5)*12,y1+(y2-y1)*t+(r()-0.5)*12);}
    ctx.lineTo(x2,y2);ctx.stroke();}
  // 晶體閃點 + 棉絮拉絲（濕潤玉肉）
  for(let i=0;i<900-stone.water*520;i++){
    const x=geo.cx-geo.rx+r()*geo.rx*2,y=geo.cy-geo.ry+r()*geo.ry*2;
    ctx.fillStyle=r()<0.55?`rgba(255,255,255,${0.1+r()*0.4})`:
      `hsla(${stone.hue},${stone.sat}%,${L+32+r()*24}%,${0.14+r()*0.38})`;
    ctx.fillRect(x,y,1+r()*1.8,1+r()*1.8);}
  ctx.lineCap='round';
  for(let i=0;i<stone.cotton*18;i++){
    const x=geo.cx-geo.rx*0.9+r()*geo.rx*1.8,y=geo.cy-geo.ry*0.8+r()*geo.ry*1.6;
    const a=r()*Math.PI,len=12+r()*40;
    ctx.strokeStyle=`rgba(255,255,255,${0.1+r()*0.24})`;ctx.lineWidth=1+r()*2.6;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x+Math.cos(a)*len*0.5,y+Math.sin(a)*len*0.5+(r()-0.5)*12,
      x+Math.cos(a)*len,y+Math.sin(a)*len);ctx.stroke();}
  // translucency sheen
  const sheen=ctx.createRadialGradient(geo.cx-geo.rx*0.45,geo.cy-geo.ry*0.55,4,geo.cx,geo.cy,geo.rx*1.3);
  sheen.addColorStop(0,`rgba(255,255,255,${0.1+stone.water*0.3})`);
  sheen.addColorStop(0.45,'rgba(255,255,255,0)');
  ctx.fillStyle=sheen;ctx.fillRect(0,0,geo.W,geo.H);
}
function drawSkin(ctx,stone,geo){
  ensureInterior(stone);
  const [h,sat,li]=SKIN_PALETTES[stone.skin]||[42,32,36];
  const r=mulberry32(stone.shapeSeed^0x77cd);
  const g=ctx.createRadialGradient(geo.cx-geo.rx*0.42,geo.cy-geo.ry*0.55,10,geo.cx,geo.cy,geo.rx*1.45);
  g.addColorStop(0,`hsl(${h},${sat}%,${li+11}%)`);
  g.addColorStop(0.55,`hsl(${h},${sat}%,${li}%)`);
  g.addColorStop(1,`hsl(${h},${Math.max(8,sat-8)}%,${Math.max(9,li-17)}%)`);
  ctx.fillStyle=g;ctx.fillRect(0,0,geo.W,geo.H);
  const off=geo.texOff;
  // sand grain: thousands of speckles + bumps (翻沙)
  for(let i=0;i<2600;i++){
    const x=geo.cx-geo.rx*1.15+((r()*2.3+off)%2.3)*geo.rx;
    const y=geo.cy-geo.ry*1.1+r()*geo.ry*2.2;
    ctx.fillStyle=`hsla(${h+r()*26-13},${sat}%,${li-16+r()*46}%,${0.35+r()*0.4})`;
    ctx.fillRect(x,y,1.6+r()*1.8,1.6+r()*1.8);}
  for(let i=0;i<130;i++){
    const x=geo.cx-geo.rx*1.1+((r()*2.2+off)%2.2)*geo.rx,y=geo.cy-geo.ry+r()*geo.ry*2;
    const bg=ctx.createRadialGradient(x-1,y-1,0.5,x,y,3+r()*5);
    bg.addColorStop(0,`hsla(${h},${sat}%,${li+26}%,.8)`);
    bg.addColorStop(1,`hsla(${h},${sat}%,${li-14}%,0)`);
    ctx.fillStyle=bg;ctx.beginPath();ctx.arc(x,y,3+r()*5,0,7);ctx.fill();}
  const {band}=stone.interior;
  // 松花: green flecks clustered near band surface projection
  const nSong=Math.round(stone.hints.songHua*46);
  for(let i=0;i<nSong;i++){
    const t=(r()-0.5)*1.7;
    const px=band.cx+Math.cos(band.angle)*t+(r()-0.5)*band.width*2.4+off*0.5;
    const py=band.cy+Math.sin(band.angle)*t*0.8+(r()-0.5)*band.width*2;
    const [x,y]=toPx(geo,clamp(px,-1,1),clamp(py,-0.85,0.85));
    ctx.fillStyle=`hsla(142,72%,${26+r()*16}%,${0.35+r()*0.45})`;
    ctx.beginPath();ctx.ellipse(x,y,2.5+r()*7,2+r()*5,r()*3,0,7);ctx.fill();}
  // 蟒帶: raised rope-like band following color band
  if(stone.hints.mangDai>0.22){
    const [bx,by]=toPx(geo,band.cx+off*0.4,band.cy);
    ctx.save();ctx.lineCap='round';
    for(let layer=3;layer>=1;layer--){
      ctx.strokeStyle=`hsla(${h+8},${sat+14}%,${li+16-layer*5}%,${stone.hints.mangDai*(0.32+layer*0.16)})`;
      ctx.lineWidth=(4+stone.hints.mangDai*9)*layer/2.2;
      ctx.beginPath();
      ctx.moveTo(bx-Math.cos(band.angle)*geo.rx*1.05,by-Math.sin(band.angle)*geo.ry*1.05);
      ctx.quadraticCurveTo(bx+(r()-0.5)*36,by+(r()-0.5)*28,
        bx+Math.cos(band.angle)*geo.rx*1.05,by+Math.sin(band.angle)*geo.ry*1.05);
      ctx.stroke();}
    ctx.restore();}
  // 癬: dark blotches
  for(let i=0;i<stone.hints.xian*20;i++){
    const x=geo.cx-geo.rx*0.95+((r()*1.9+off)%1.9)*geo.rx,y=geo.cy-geo.ry*0.85+r()*geo.ry*1.7;
    const xg=ctx.createRadialGradient(x,y,1,x,y,5+r()*13);
    xg.addColorStop(0,'rgba(22,18,13,.82)');xg.addColorStop(1,'rgba(22,18,13,0)');
    ctx.fillStyle=xg;ctx.beginPath();ctx.arc(x,y,5+r()*13,0,7);ctx.fill();}
  // 皮上的裂痕：石頭內部真正的裂（內綹不顯），切線避開它就不會切到
  {const cr=mulberry32((stone.shapeSeed^0x6c1d)>>>0);
   ctx.save();ctx.lineCap=ctx.lineJoin='round';
   for(const {type,line:c} of skinCracks(stone)){
     const w=type==='大裂'?2.6:type==='夾皮綹'?2:1.5,pts=[];
     for(let k=0;k<=8;k++){const t=k/8,on=k%8?1:0;
       const [x,y]=toPx(geo,c.x1+(c.x2-c.x1)*t+off*0.5,c.y1+(c.y2-c.y1)*t);
       pts.push([x+(cr()-0.5)*7*on,y+(cr()-0.5)*7*on]);}
     for(const [width,style,d] of [[w*2.6,type==='夾皮綹'?'rgba(128,72,32,.5)':'rgba(214,202,176,.3)',w*0.4],[w,'rgba(10,7,5,.92)',0]]){
       ctx.lineWidth=width;ctx.strokeStyle=style;ctx.beginPath();
       pts.forEach(([x,y],k)=>k?ctx.lineTo(x+d,y+d):ctx.moveTo(x+d,y+d));ctx.stroke();}}
   ctx.restore();}  // 坑洞、刮痕、礦物殘留、油漆編號（真實風化殼）
  for(let i=0;i<150;i++){
    const x=geo.cx-geo.rx*1.05+((r()*2.1+off)%2.1)*geo.rx,y=geo.cy-geo.ry+r()*geo.ry*2;
    ctx.fillStyle=`rgba(12,9,6,${0.35+r()*0.45})`;
    ctx.beginPath();ctx.ellipse(x,y,1.5+r()*4,1+r()*2.6,r()*3,0,7);ctx.fill();}
  ctx.lineCap='round';
  for(let i=0;i<22;i++){
    const x=geo.cx-geo.rx+((r()*2+off)%2)*geo.rx,y=geo.cy-geo.ry*0.9+r()*geo.ry*1.8;
    const a=r()*Math.PI,len=10+r()*44;
    ctx.strokeStyle=r()<0.5?`rgba(235,228,212,${0.14+r()*0.28})`:`rgba(16,12,8,${0.2+r()*0.32})`;
    ctx.lineWidth=0.7+r()*1.2;ctx.beginPath();ctx.moveTo(x,y);
    ctx.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len);ctx.stroke();}
  {const mk=paintMark2D(stone);
   const mx=geo.cx+(mk.u*2-1)*geo.rx*0.72+off*geo.rx*0.3;
   const my=geo.cy-(mk.v*2-1)*geo.ry*0.66,fs=Math.max(11,geo.rad*0.17);
   ctx.save();ctx.translate(mx,my);ctx.rotate(mk.rot);
   ctx.strokeStyle=mk.color;ctx.fillStyle=mk.color;ctx.globalAlpha=0.88;
   ctx.lineWidth=fs*0.13;ctx.beginPath();ctx.arc(0,-fs*0.72,fs*0.62,0,7);ctx.stroke();
   ctx.font=`700 ${fs}px sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText(String(mk.num),0,-fs*0.7);
   ctx.font=`700 ${fs*1.18}px sans-serif`;ctx.fillText(mk.label,0,fs*0.72);
   ctx.globalCompositeOperation='destination-out';
   for(let i=0;i<130;i++){ctx.globalAlpha=0.25+r()*0.6;
     ctx.fillRect((r()-0.5)*fs*3.4,-fs*1.5+r()*fs*3,1+r()*2,1+r()*2);}
   ctx.restore();ctx.globalAlpha=1;}
  // rim light + specular for 3D feel
  const rim=ctx.createRadialGradient(geo.cx-geo.rx*0.5,geo.cy-geo.ry*0.62,6,geo.cx,geo.cy,geo.rx*1.35);
  rim.addColorStop(0,'rgba(255,255,255,.13)');rim.addColorStop(0.4,'rgba(255,255,255,0)');
  rim.addColorStop(1,'rgba(0,0,0,.42)');
  ctx.fillStyle=rim;ctx.fillRect(0,0,geo.W,geo.H);
}
function drawStone(cv,stone,opts={}){
  const {revealed=0,split=0,angle=0,flash=null,magnifier=null,cutLine=null,saw=null,roll=0}=opts;
  ensureInterior(stone);
  const ctx=cv.getContext('2d'),geo=stoneGeometry(cv,stone,angle);
  ctx.clearRect(0,0,geo.W,geo.H);
  // ground shadow
  ctx.fillStyle='rgba(0,0,0,.5)';ctx.beginPath();
  ctx.ellipse(geo.cx,geo.cy+geo.ry*1.08,geo.rx*1.02,geo.ry*0.24,0,0,7);ctx.fill();
  ctx.save();                                     // roll：玉石（連同切線）順時針轉
  ctx.translate(geo.cx,geo.cy);ctx.rotate(roll);ctx.translate(-geo.cx,-geo.cy);
  const pts=shapePoints(stone,geo);
  const mkLayer=drawFn=>{const c=document.createElement('canvas');
    c.width=geo.W;c.height=geo.H;const x=c.getContext('2d');
    x.save();traceShape(x,pts);x.clip();drawFn(x);x.restore();
    traceShape(x,pts);x.strokeStyle='rgba(0,0,0,.55)';x.lineWidth=2;x.stroke();
    return c;};
  const interiorLayer=mkLayer(x=>drawInterior(x,stone,geo));
  let topLayer=null;
  if(revealed<1){
    topLayer=mkLayer(x=>drawSkin(x,stone,geo));
    // erase rubbed window strokes from skin layer
    const strokes=stone.windowStrokes||[];
    if(strokes.length){const x=topLayer.getContext('2d');
      x.save();x.globalCompositeOperation='destination-out';
      for(const p of strokes){const [px,py]=toPx(geo,p.x,p.y);
        const rr=(p.r||0.055)*geo.rx;
        const eg=x.createRadialGradient(px,py,rr*0.35,px,py,rr);
        eg.addColorStop(0,'rgba(0,0,0,1)');eg.addColorStop(0.8,'rgba(0,0,0,.92)');
        eg.addColorStop(1,'rgba(0,0,0,0)');
        x.fillStyle=eg;x.beginPath();x.arc(px,py,rr,0,7);x.fill();}
      x.restore();
      // polished window rim highlight
      x.save();x.globalCompositeOperation='source-atop';
      x.strokeStyle='rgba(255,255,255,.25)';
      for(const p of strokes){const [px,py]=toPx(geo,p.x,p.y);
        x.beginPath();x.arc(px,py,(p.r||0.055)*geo.rx,0,7);x.stroke();}
      x.restore();}
  }
  const drawComposite=(dx,dy,clipFn)=>{
    ctx.save();
    if(clipFn){ctx.beginPath();clipFn();ctx.clip();}
    ctx.translate(dx,dy);
    ctx.drawImage(interiorLayer,0,0);
    if(topLayer&&revealed<1)ctx.drawImage(topLayer,0,0);
    ctx.restore();};
  if(split>0){
    const line=cutLine||{angle:Math.PI/2,offset:0};
    const nx=-Math.sin(line.angle),ny=Math.cos(line.angle);
    const sep=split*geo.rad*0.5;
    const half=(side)=>{
      const [lx,ly]=toPx(geo,nx*line.offset,ny*line.offset);
      const dx=Math.cos(line.angle)*geo.rx/geo.rad,dy=Math.sin(line.angle)*geo.ry/geo.rad;
      const big=geo.W+geo.H;
      ctx.beginPath();
      ctx.moveTo(lx-dx*big,ly-dy*big);ctx.lineTo(lx+dx*big,ly+dy*big);
      ctx.lineTo(lx+dx*big+nx*big*side,ly+dy*big+ny*big*side);
      ctx.lineTo(lx-dx*big+nx*big*side,ly-dy*big+ny*big*side);
      ctx.closePath();};
    // interior faces shown on split halves
    const savedTop=topLayer;topLayer=null;
    drawComposite(-nx*sep,-ny*sep,()=>half(-1));
    drawComposite(nx*sep,ny*sep,()=>half(1));
    topLayer=savedTop;
  }else drawComposite(0,0,null);
  if(flash){
    const [fx,fy]=toPx(geo,flash.x,flash.y);
    const t=flashReading(stone,flash.x,flash.y,flash.method||'press');
    const R=geo.rad*((t.radius||0.34)+t.intensity*0.22);
    // darken surroundings, glow through stone
    const dark=ctx.createRadialGradient(fx,fy,R*0.25,fx,fy,R*2.5);
    dark.addColorStop(0,'rgba(0,0,0,0)');dark.addColorStop(1,'rgba(0,0,0,.55)');
    ctx.fillStyle=dark;ctx.fillRect(0,0,geo.W,geo.H);
    const glow=ctx.createRadialGradient(fx,fy,2,fx,fy,R);
    glow.addColorStop(0,`hsla(${t.hue},${t.sat}%,${58+t.intensity*30}%,${0.18+t.intensity*0.72})`);
    glow.addColorStop(0.55,`hsla(${t.hue},${t.sat}%,${44+t.intensity*24}%,${t.intensity*0.45})`);
    glow.addColorStop(1,'transparent');
    ctx.save();traceShape(ctx,pts);ctx.clip();
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(fx,fy,R,0,7);ctx.fill();
    // hot core where torch touches
    const core=ctx.createRadialGradient(fx,fy,1,fx,fy,R*0.32);
    core.addColorStop(0,`rgba(255,255,240,${0.35+t.intensity*0.4})`);core.addColorStop(1,'transparent');
    ctx.fillStyle=core;ctx.beginPath();ctx.arc(fx,fy,R*0.32,0,7);ctx.fill();
    ctx.restore();
    ctx.strokeStyle='rgba(255,240,200,.75)';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(fx,fy,R*0.32,0,7);ctx.stroke();
  }
  if(magnifier){
    const [mx,my]=toPx(geo,magnifier.x,magnifier.y),R=geo.rad*0.42;
    ctx.save();ctx.beginPath();ctx.arc(mx,my,R,0,7);ctx.clip();
    ctx.translate(mx,my);ctx.scale(1.9,1.9);ctx.translate(-mx,-my);
    ctx.drawImage(interiorLayer,0,0);
    if(topLayer)ctx.drawImage(topLayer,0,0);
    ctx.restore();
    ctx.strokeStyle='#d8b25c';ctx.lineWidth=5;
    ctx.beginPath();ctx.arc(mx,my,R,0,7);ctx.stroke();
    ctx.strokeStyle='#8a6a2a';ctx.lineWidth=9;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(mx+R*0.72,my+R*0.72);ctx.lineTo(mx+R*1.25,my+R*1.25);ctx.stroke();
  }
  if(cutLine&&split===0){
    const nx=-Math.sin(cutLine.angle),ny=Math.cos(cutLine.angle);
    const [lx,ly]=toPx(geo,nx*cutLine.offset,ny*cutLine.offset);
    const dx=Math.cos(cutLine.angle),dy=Math.sin(cutLine.angle);
    // 紅色雷射：裁到石頭輪廓內，沒碰到玉石的部分不畫
    ctx.save();traceShape(ctx,pts);ctx.clip();ctx.lineCap='butt';
    ctx.beginPath();ctx.moveTo(lx-dx*geo.rx*2.5,ly-dy*geo.ry*2.5);
    ctx.lineTo(lx+dx*geo.rx*2.5,ly+dy*geo.ry*2.5);
    for(const [w,c] of [[15,'rgba(255,30,20,.16)'],[8,'rgba(255,30,20,.32)'],[3.4,'#ff2a1f'],[1.2,'#ffd0c8']]){
      ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke();}
    ctx.restore();
  }
  if(saw){
    const nx=-Math.sin(saw.angle),ny=Math.cos(saw.angle);
    const [lx,ly]=toPx(geo,nx*saw.offset,ny*saw.offset);
    const dx=Math.cos(saw.angle),dy=Math.sin(saw.angle);
    const t=(saw.t-0.5)*2.1;
    const sx=lx+dx*geo.rx*t,sy=ly+dy*geo.ry*t;
    ctx.save();ctx.translate(sx,sy);ctx.rotate(saw.t*22);
    ctx.fillStyle='#c9d4d8';ctx.strokeStyle='#5b6b70';ctx.lineWidth=2;
    ctx.beginPath();
    for(let i=0;i<24;i++){const a=i/24*Math.PI*2,rr=i%2?geo.rad*0.3:geo.rad*0.36;
      i?ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);}
    ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#37474c';ctx.beginPath();ctx.arc(0,0,geo.rad*0.09,0,7);ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function windowLabel(stone){
  if(!(stone.windowArea>0.008))return '未開窗・自己看皮判斷';
  const we=windowEffect(stone);
  const pct=Math.round((we.premium-1)*100);
  return `已擦窗 ${(stone.windowArea*100).toFixed(1)}%・窗口表現：${we.grade}`+
    (pct>0?`・溢價約 +${pct}%`:pct<0?`・折價約 ${pct}%`:'')+'（只代表局部）';
}
let tab='market',lastRenderedTab=null;
function render(){
  if(tab!=='workshop')wsAmbientSound(false);
  $('#money').textContent=fmt$(S.money);
  $('#rep').textContent=`${levelTitle(S.rep)}｜聲望 ${S.rep}｜Lv.${levelFromRep(S.rep)}`;
  $('#day').textContent=`第 ${S.day} 天`;
  $('#event').textContent=`市場：${S.event}（行情 ×${S.marketMult}）`;
  document.querySelectorAll('.tab').forEach(t=>{const on=t.dataset.tab===tab;
    t.classList.toggle('on',on);t.setAttribute('aria-pressed',on);});
  const main=$('#main');main.innerHTML='';
  if(tab==='market')renderMarket(main);
  if(tab==='inventory')renderInventory(main);
  if(tab==='workshop')renderWorkshop(main);
  if(tab==='collection')renderCollection(main);
  if(tab==='quests')renderQuests(main);
  if(tab==='glossary')renderGlossary(main);
  if(tab==='stats')renderStats(main);
  if(lastRenderedTab!==tab){lastRenderedTab=tab;
    main.classList.remove('tab-enter');void main.offsetWidth;main.classList.add('tab-enter');}
  save();
}
function stoneCard(stone,actions){
  const el=document.createElement('article');el.className='card';
  el.innerHTML=`<div class="stage"><canvas width="300" height="220"></canvas>
    <span class="lot-badge">${esc(stone.lotType||'蒙頭料')}</span>
    <span class="tier-badge">${esc(stone.priceTier||'')}</span></div>
    <h3>${esc(stone.origin)}・${esc(stone.skin)}${stone.carvedAs?'・'+esc(stone.carvedAs):''}</h3>
    <p class="feature">${esc(stone.originFeature||'')}</p>
    <p>${stone.weightKg} kg｜${esc(stone.risk)}｜約 ${fmt$(Math.round((stone.price||0)/stone.weightKg))}/kg</p>
    <p class="judge">${esc(windowLabel(stone))}</p>
    <p class="price">${stone.state==='rough'?fmt$(stone.price):''}</p><div class="row"></div>`;
  drawStone(el.querySelector('canvas'),stone,{revealed:stone.revealed});
  const row=el.querySelector('.row');
  actions.forEach(([label,fn,cls])=>{const b=document.createElement('button');
    b.type='button';b.textContent=label;if(cls)b.className=cls;b.onclick=fn;row.appendChild(b);});
  return el;
}
let marketFilter='全部',marketSort='default';
function renderMarket(main){
  const head=document.createElement('div');head.className='head';
  head.innerHTML=`<h2>原石市場</h2><button id="nextDay">過一天（攤位倉儲 ${fmt$(dayCost(S,1))}，刷新市場）</button>`;
  main.appendChild(head);
  head.querySelector('#nextDay').onclick=()=>{const c=advanceDays(S,1,rng);log(`過一天，攤位倉儲 ${fmt$(c)}`);checkQuests();render();};
  const bar=document.createElement('div');bar.className='filterbar';
  const filters=['全部','蒙頭料','半明料','明料','入門','進階','高級','傳奇'];
  bar.innerHTML=filters.map(f=>`<button class="chip${marketFilter===f?' on':''}" aria-pressed="${marketFilter===f}" data-f="${esc(f)}">${esc(f)}</button>`).join('')
    +`<select id="mSort" aria-label="排序">
       <option value="default">預設排序</option><option value="priceAsc">價格低→高</option>
       <option value="priceDesc">價格高→低</option><option value="weight">重量大→小</option></select>`;
  main.appendChild(bar);
  bar.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{sfx.click();marketFilter=c.dataset.f;render();});
  const sel=bar.querySelector('#mSort');sel.value=marketSort;
  sel.onchange=()=>{marketSort=sel.value;render();};
  let list=S.market.filter(st=>marketFilter==='全部'||st.lotType===marketFilter||st.priceTier===marketFilter);
  if(marketSort==='priceAsc')list=[...list].sort((a,b)=>a.price-b.price);
  if(marketSort==='priceDesc')list=[...list].sort((a,b)=>b.price-a.price);
  if(marketSort==='weight')list=[...list].sort((a,b)=>b.weightKg-a.weightKg);
  const grid=document.createElement('div');grid.className='grid';main.appendChild(grid);
  if(!list.length)grid.innerHTML='<p class="empty">此分類目前無貨，過一天刷新市場。</p>';
  list.forEach(st=>grid.appendChild(stoneCard(st,[
    ['鑑定',()=>openInspect(st)],
    ['買下 '+fmt$(st.price),()=>buy(st),'primary'],
  ])));
}
function buy(st){
  const r=buyStone(S,st);if(!r.ok){toast(r.reason);sfx.bad();return;}
  log(`買入 ${st.origin} ${st.weightKg}kg，${fmt$(st.price)}`);
  sfx.coin();toast('已買入，到「我的原石」開石');checkQuests();tab='inventory';render();
}
function renderInventory(main){
  main.innerHTML='<h2>我的原石</h2>';
  if(!S.inventory.length){main.innerHTML+='<p class="empty">還沒有原石，先去市場挑一塊。</p>';return;}
  const grid=document.createElement('div');grid.className='grid';main.appendChild(grid);
  S.inventory.forEach(st=>{
    const acts=[['鑑定/操作',()=>openInspect(st,true)],
      ['送解石工坊',()=>{ensureWorkshopState(S).selectedId=st.id;tab='workshop';render();}]];
    if(st.state==='rough'){
      acts.push(['自己擦窗',()=>openWorkbench(st,true,'window')]);
      acts.push(['自己定切線解石',()=>openCutSlider(st),'primary']);
      acts.push(['轉賣原石',()=>resell(st)]);
    }else{
      acts.push(['看估價/出售',()=>openReveal(st),'primary']);
      acts.push(['收藏',()=>collect(st)]);
      if(!carveBlocked(S,st))acts.push(['雕刻',()=>openCarve(st)]);
    }
    grid.appendChild(stoneCard(st,acts));
  });
}
function resell(st){
  const offer=resaleOffer(st,rng);save();
  const we=windowEffect(st);
  const winTxt=st.windowArea>0.008
    ?`窗口表現${we.grade}，溢價約 ${we.premium>=1?'+':''}${Math.round((we.premium-1)*100)}%（買家只認八成半，窗口只代表局部，神仙難斷寸玉）。`:'';
  if(confirm(`${winTxt}有買家願以 ${fmt$(offer)} 收購這塊未開原石，賣嗎？`)&&sellStone(S,st,offer)){
    S.stats.totalProfit+=offer-st.boughtFor;
    log(`轉賣原石 ${fmt$(offer)}`);sfx.coin();checkQuests();render();}
}
function collect(st){
  if(!collectStone(S,st)){toast('已經在收藏櫃裡了');return;}
  log(`收藏 ${st.species}${st.color}`);toast('已放入收藏櫃');checkQuests();render();
}
let collSort='value',collFilter='全部';
function renderCollection(main){
  main.innerHTML='<h2>收藏櫃</h2>';
  if(!S.collection.length){main.innerHTML+='<p class="empty">收藏櫃是空的。開出好玉就收藏起來吧。</p>';return;}
  const sum=collectionSummary(S.collection,S.marketMult);
  const info=document.createElement('div');info.className='summary';
  info.innerHTML=`<span>共 <b>${sum.count}</b> 件</span><span>總估值 <b>${fmt$(sum.total)}</b></span>
   <span>平均 <b>${fmt$(sum.avg)}</b></span>
   <span>鎮櫃之寶 <b>${sum.best?esc(sum.best.species)+'・'+esc(sum.best.color):''}</b> ${Number.isFinite(sum.bestVal)?fmt$(sum.bestVal):'無價'}</span>${sum.pricelessCount?`<span>無價神石 <b>${sum.pricelessCount}</b> 顆</span>`:''}`;
  main.appendChild(info);
  const bar=document.createElement('div');bar.className='filterbar';
  const speciesOpts=['全部',...new Set(S.collection.map(x=>x.species))];
  bar.innerHTML=speciesOpts.map(f=>`<button class="chip${collFilter===f?' on':''}" aria-pressed="${collFilter===f}" data-f="${esc(f)}">${esc(f)}</button>`).join('')
    +`<select id="cSort" aria-label="收藏排序"><option value="value">價值高→低</option>
      <option value="score">評分高→低</option><option value="weight">重量大→小</option></select>`;
  main.appendChild(bar);
  bar.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{sfx.click();collFilter=c.dataset.f;render();});
  const sel=bar.querySelector('#cSort');sel.value=collSort;
  sel.onchange=()=>{collSort=sel.value;render();};
  const grid=document.createElement('div');grid.className='grid';main.appendChild(grid);
  sortStones(S.collection.filter(st=>collFilter==='全部'||st.species===collFilter),collSort,S.marketMult)
   .forEach(st=>grid.appendChild(stoneCard(st,[
    [st.divine?'無價之寶':'估價 '+fmt$(appraise(st,S.marketMult).total),()=>openReveal(st)],
    [st.divine?'查看神石':'出售',()=>openReveal(st)],
  ])));
}
function renderQuests(main){
  main.innerHTML='<h2>任務與成就</h2>';
  QUESTS.forEach(q=>{const done=S.doneQuests.includes(q.id);
    const el=document.createElement('div');el.className='quest'+(done?' done':'');
    el.innerHTML=`<b>[${q.cat}] ${q.name}</b><span>${q.desc}</span><em>${done?'已完成':'獎勵 '+fmt$(q.reward)}</em>`;
    main.appendChild(el);});
  const d=document.createElement('div');d.className='quest'+(S.stats.dailyClaimed?' done':'');
  const prog=Math.min(3,S.stats.openedToday||0);
  d.innerHTML=`<b>每日挑戰</b><span>今天開石 3 塊（目前 ${prog}/3）</span>
   <em>${S.stats.dailyClaimed?'已領取':'獎勵 NT$3,000'}</em>`;
  if(prog>=3&&!S.stats.dailyClaimed){
    const b=document.createElement('button');b.textContent='領取獎勵';b.className='primary';
    b.onclick=()=>{S.stats.dailyClaimed=true;S.money+=3000;sfx.coin();
      toast('每日挑戰獎勵 NT$3,000 入帳');render();};
    d.appendChild(b);}
  main.appendChild(d);
}
function renderGlossary(main){
  main.innerHTML='<h2>翡翠術語庫</h2><div class="glossary">'+
   GLOSSARY.map(([t,d])=>`<div><b>${t}</b><p>${d}</p></div>`).join('')+'</div>';
}
function renderStats(main){
  const st=S.stats;
  main.innerHTML=`<h2>統計</h2><div class="stats">
   <div>開石數<b>${st.opened}</b></div><div>大漲次數<b>${st.bigWin}</b></div>
   <div>大垮次數<b>${st.bigLoss}</b></div><div>最高單塊獲利<b>${fmt$(st.bestProfit)}</b></div>
   <div>雕刻完成<b>${st.carved}</b></div><div>累計損益<b>${fmt$(st.totalProfit)}</b></div>
   <div>判斷準確度<b>${st.judgeTotal?Math.round(st.judgeScore/st.judgeTotal)+'/100（'+st.judgeTotal+' 次預判）':'尚未預判'}</b></div>
   <div>圖鑑收集<b>種 ${S.discovered.species.length}/${SPECIES.length}｜色 ${S.discovered.colors.length}/${COLORS.length}</b></div>
   <div>稱號<b>${levelTitle(S.rep)}</b></div>
   <div>收藏總值<b>${fmt$(collectionSummary(S.collection,S.marketMult).total)}</b></div></div>
   <h3>鑑定紀錄</h3><ul class="log">${S.records.slice(0,12).map(r=>`<li>${esc(typeof r==='string'?r:JSON.stringify(r))}</li>`).join('')||'<li>解石後在此對照預判與實際</li>'}</ul>
   <h3>紀錄</h3><ul class="log">${S.log.map(l=>`<li>${esc(l)}</li>`).join('')||'<li>尚無紀錄</li>'}</ul>
   <div class="row"><button id="loan">${S.debt>0?`償還貸款（尚欠 ${fmt$(S.debt)}）`:`救援貸款 NT$50,000（欠 NT$55,000，聲望 -10）`}</button>
   <button id="reset">重置遊戲</button>
   <button id="devtest" style="opacity:.55">內部測試</button></div>`;
  main.querySelector('#loan').onclick=()=>{
    if(S.debt>0){const r=applyRepay(S);
      if(!r.ok){toast(r.reason);return;}
      log(`償還貸款 ${fmt$(r.paid)}`);toast(r.remaining>0?`已還 ${fmt$(r.paid)}，尚欠 ${fmt$(r.remaining)}`:'貸款全數還清！');}
    else{const r=applyLoan(S);
      if(!r.ok){toast(r.reason);return;}
      log('申請救援貸款');toast('貸款入帳，東山再起！記得還款');}
    render();};
  // 內部測試入口：密碼只存 SHA-256 雜湊，不寫明文。
  main.querySelector('#devtest').onclick=async()=>{
    const pw=prompt('輸入內部測試密碼');if(pw===null)return;
    try{
      const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(pw));
      const hex=[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
      if(hex==='a0eda07c62c9f669d7215fe604da786cac90337bf1d5cd0b8792a4ae541ce52d'){
        const added=grantDivineStones(S,rng);S.money=999999999;S.debt=0;log('內部測試：資金補滿，神石入庫');toast(added?'內部測試模式：資金補滿，神石已放入收藏庫':'內部測試模式：資金補滿');render();
      }else toast('密碼錯誤');
    }catch(e){toast('此瀏覽器不支援密碼驗證');}};
  main.querySelector('#reset').onclick=()=>{if(confirm('確定重置所有進度？')){
    S=freshState();refreshMarket(S,rng,true);render();}};
}
function checkQuests(){
  QUESTS.forEach(q=>{if(!S.doneQuests.includes(q.id)&&q.check(S)){
    S.doneQuests.push(q.id);S.money+=q.reward;S.rep+=10;
    toast(`任務完成：${q.name}，獎勵 ${fmt$(q.reward)}`);sfx.sparkle();}});
}
let toastTimer=null;
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2600);}
let active3D=null;
function dispose3D(){if(active3D){try{active3D.dispose();}catch(e){}active3D=null;}}
// 3D 鑑定台：動態載入 render3d（Three.js CDN）；失敗回傳 null，維持 2D。
async function tryMount3D(container,stone,opts,onReady){
  try{
    const mod=await import('./render3d.js?v=23');
    if(!container.isConnected)return null;
    const ctl=await mod.mountStone3D(container,stone,opts);
    if(!ctl||!container.isConnected){if(ctl)ctl.dispose();return null;}
    active3D=ctl;if(onReady)onReady(ctl);return ctl;
  }catch(e){console.warn('3D 載入失敗，降級 2D',e);return null;}
}
function openModal(html){dispose3D();const card=$('#modalBody');card.innerHTML=html;
  const m=$('#modal');m.classList.add('open');m.setAttribute('aria-hidden','false');
  card.classList.remove('modal-enter');void card.offsetWidth;card.classList.add('modal-enter');}
function closeModal(){dispose3D();const m=$('#modal');
  m.classList.remove('open');m.setAttribute('aria-hidden','true');}

// ---- v2 interactive workbench: rotate / flashlight / magnifier / tap / window / cut ----
let noiseNode=null;
// 設備聲分層（克制音量）：切割＝鋸片帶通＋冷卻水高頻＋馬達低頻；
// 拋光＝柔和摩擦＋低鳴；擦窗＝磨頭摩擦（帶緩慢起伏）。
function startNoise(kind,intensity=1){
  if(muted||noiseNode)return;
  const ctx=ensureAudio();if(!ctx)return;
  try{
    const layers={
      saw:[['bandpass',850,0.042,2.2],['highpass',3800,0.016,0.7],['lowpass',240,0.03,0.6]],
      polish:[['bandpass',2300,0.015,1],['highpass',5400,0.007,0.7]],
      rub:[['bandpass',1500,0.026,0.8],['highpass',4200,0.006,0.7]],
    }[kind]||[['bandpass',1500,0.026,0.8]];
    const out=ctx.createGain();out.gain.setValueAtTime(0.0001,ctx.currentTime);
    out.gain.exponentialRampToValueAtTime(Math.max(0.05,intensity),ctx.currentTime+0.09);
    out.connect(masterGain);
    const nodes=[];
    for(const [type,freq,gain,q] of layers){
      const src=ctx.createBufferSource();src.buffer=getNoiseBuf(ctx);src.loop=true;
      src.playbackRate.value=0.92+Math.random()*0.16;
      const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;
      const g=ctx.createGain();g.gain.value=gain;
      src.connect(f).connect(g).connect(out);src.start();nodes.push(src);
      if(kind!=='saw'){ // 摩擦聲自然起伏，避免死板的白噪
        const lfo=ctx.createOscillator(),depth=ctx.createGain();
        lfo.frequency.value=kind==='polish'?5.5:8;depth.gain.value=gain*0.35;
        lfo.connect(depth).connect(g.gain);lfo.start();nodes.push(lfo);}
    }
    if(kind==='saw'||kind==='polish'){ // 馬達低鳴
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.type=kind==='saw'?'sawtooth':'sine';
      o.frequency.value=kind==='saw'?74:176;g.gain.value=kind==='saw'?0.011:0.005;
      o.connect(g).connect(out);o.start();nodes.push(o);}
    noiseNode={nodes,out};
  }catch(e){}
}
function stopNoise(){
  if(!noiseNode)return;const {nodes,out}=noiseNode;noiseNode=null;
  try{const t=audioCtx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(Math.max(out.gain.value,0.0001),t);
    out.gain.exponentialRampToValueAtTime(0.0001,t+0.14);
    setTimeout(()=>nodes.forEach(n=>{try{n.stop();}catch(e){}}),180);
  }catch(e){nodes.forEach(n=>{try{n.stop();}catch(e2){}});}
}

// V20：進給速度即時調整機床聲強弱（慢速輕、危險吵）。
function setNoiseIntensity(v){
  if(!noiseNode||!audioCtx)return;
  try{noiseNode.out.gain.setTargetAtTime(Math.max(0.05,v),audioCtx.currentTime,0.05);}catch(e){}
}
const FEED_NOISE={idle:0.4,slow:0.55,steady:0.85,fast:1.15,danger:1.5};
// ---- V20 共用手動進給機床面板 ----
// 按住把手向右拖曳推進（pointer events，手機觸控＋滑鼠），放開停住、可多次拖曳累積。
// 進給規則全在 logic.js（createFeed/feedStep）；本元件只管輸入、回饋與完成/取消通知。
// 取消不扣款不套用（扣款只發生在呼叫端 onComplete 後的 applyCut/applyPolish）。
function mountManualFeed(container,{kind='cut',title,hint,onProgress,onComplete,onCancel}){
  const feed=createFeed(kind);
  const el=document.createElement('div');
  el.className='feed-panel zone-idle';
  el.innerHTML=`
   <div class="feed-head"><b>${esc(title)}</b>
     <span class="feed-zone" role="status" aria-live="polite">待進給</span></div>
   <p class="feed-hint">${esc(hint)}</p>
   <div class="feed-track" aria-label="進給軌道">
     <i class="feed-fill"></i>
     <div class="feed-handle" tabindex="0" role="slider" aria-label="進給把手，按住向右拖曳推進"
       aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span>⇥</span></div>
   </div>
   <div class="feed-meta">
     <span class="feed-pct">進度 0%</span>
     <span class="feed-speed">速度 0 px/s</span>
     <span class="feed-risk">崩口風險 <i><b></b></i></span>
   </div>
   <div class="row"><button type="button" class="feed-cancel">取消（未扣款）</button></div>`;
  container.appendChild(el);
  const track=el.querySelector('.feed-track'),handle=el.querySelector('.feed-handle');
  const zoneEl=el.querySelector('.feed-zone'),fill=el.querySelector('.feed-fill');
  const pctEl=el.querySelector('.feed-pct'),speedEl=el.querySelector('.feed-speed');
  const riskBar=el.querySelector('.feed-risk b');
  let activePointer=null,lastX=0,lastT=0,pendingDx=0,pendingSince=0,finished=false,lastVibrate=0;
  function paint(zone){
    const pct=Math.round(feed.progress*100);
    el.className='feed-panel zone-'+zone+(activePointer!==null?' dragging':'');
    zoneEl.textContent=FEED_ZONE_LABELS[zone];
    fill.style.width=pct+'%';
    handle.style.left=pct+'%';
    handle.setAttribute('aria-valuenow',pct);
    pctEl.textContent='進度 '+pct+'%';
    speedEl.textContent='速度 '+(zone==='idle'?0:feed.speed)+' px/s';
    riskBar.style.width=Math.round(feed.risk*100)+'%';
  }
  function advance(dx,dt){
    if(finished||dx<=0)return;
    feedStep(feed,dx,dt);
    paint(feed.zone);
    setNoiseIntensity(FEED_NOISE[feed.zone]);
    if(feed.zone==='danger'&&navigator.vibrate&&Date.now()-lastVibrate>180){
      lastVibrate=Date.now();navigator.vibrate(18);}
    if(onProgress)onProgress(feed);
    if(feed.done&&!finished){
      finished=true;activePointer=null;stopNoise();
      paint('steady');zoneEl.textContent='進給完成';
      el.querySelector('.feed-cancel').disabled=true;
      if(onComplete)onComplete({quality:feedQuality(feed),verdict:feedVerdict(feed),
        risk:Math.round(feed.risk*1000)/1000,feed});
    }
  }
  function flush(now,force=false){
    if(pendingDx<=0)return;
    const dt=now-pendingSince;
    if(!force&&dt<40)return; // 聚合約 40ms 再算速度，避免瞬時尖峰誤判危險
    const dx=pendingDx;pendingDx=0;pendingSince=now;
    advance(dx,Math.max(16,dt));
  }
  track.addEventListener('pointerdown',e=>{
    if(finished||activePointer!==null)return;
    e.preventDefault();
    activePointer=e.pointerId;lastX=e.clientX;lastT=performance.now();
    pendingDx=0;pendingSince=lastT;
    try{track.setPointerCapture(e.pointerId);}catch(err){}
    startNoise(kind==='cut'?'saw':'polish',0.5);
    paint(feed.zone==='idle'?'slow':feed.zone);
  });
  track.addEventListener('pointermove',e=>{
    if(e.pointerId!==activePointer)return;
    const now=performance.now(),dx=e.clientX-lastX;
    lastX=e.clientX;lastT=now;
    if(dx>0)pendingDx+=dx; // 倒拖不退鋸，也不累積
    flush(now);
  });
  const endDrag=e=>{
    if(e.pointerId!==activePointer)return;
    flush(performance.now(),true);
    activePointer=null;stopNoise();
    if(!finished)paint('idle');
  };
  track.addEventListener('pointerup',endDrag);
  track.addEventListener('pointercancel',endDrag);
  track.addEventListener('lostpointercapture',endDrag);
  // 鍵盤替代：→ 穩速推進一步（約 280 px/s），供無拖曳裝置使用。
  handle.addEventListener('keydown',e=>{
    if(e.key!=='ArrowRight'&&e.key!==' ')return;
    e.preventDefault();
    startNoise(kind==='cut'?'saw':'polish',0.85);
    advance(28,100);
    if(!feed.done)setTimeout(()=>{if(activePointer===null)stopNoise();},160);
  });
  el.querySelector('.feed-cancel').onclick=()=>{
    if(finished)return;
    finished=true;activePointer=null;stopNoise();
    if(onCancel)onCancel(feed);
  };
  paint('idle');
  return {feed,el,
    cancel(){if(!finished){finished=true;activePointer=null;stopNoise();}},
    destroy(){el.remove();}};
}

function openWorkbench(st,owned=false,initialMode='rotate'){
  ensureInterior(st);
  let mode=initialMode,angle=0,flashPos=null,magPos=null,flashMethod='press',ctl3d=null,winRefreshT=0;
  let cutRoll=0,cutPos=0,feedCtl=null;              // 玉石轉了多少、切線左右位置、V20 進給面板
  let particles=[],raf=null,activePointer=null,lastPt=null,brushR=0.055,warning='';
  const cellOf=p=>ctl3d?skinCell(p):Math.round(p.x*40)+':'+Math.round(p.y*40);
  let areaCells=new Set((st.windowStrokes||[]).map(cellOf));
  const canOperate=owned&&st.state==='rough';
  openModal(`<h2>${esc(st.origin)}・${esc(st.skin)} <small>${st.weightKg} kg</small></h2>
   <div class="wb-wrap"><div id="wb3d" class="wb-3d" aria-label="3D 鑑定台，可拖曳旋轉、打燈、擦窗"></div>
   <canvas id="wbCv" width="540" height="410"></canvas>
   <canvas id="wbFx" width="540" height="410"></canvas></div>
   <div id="wbStatus" class="wb-status" role="status" aria-live="polite" hidden>
     <span class="wb-status-dot"></span><span class="wb-status-label"></span>
     <span class="wb-status-track"><i></i></span><span class="wb-status-pct"></span></div>
   <div class="row flash-methods" id="flashMethods" hidden>
     ${FLASH_METHODS.map(m=>`<button class="chip" data-flash="${m.id}" title="${m.desc}">${m.name}</button>`).join('')}
     <span class="note">壓燈看深度・遠射防騙光・側光看砂裂</span></div>
   <div class="row tools" role="group" aria-label="工具">
     <button data-mode="rotate" class="tool">旋轉看皮</button>
     <button data-mode="flash" class="tool">手電筒自己照</button>
     <button data-mode="mag" class="tool">放大鏡</button>
     <button data-mode="tap" class="tool">敲擊聽聲</button>
     ${canOperate?'<button data-mode="window" class="tool">自己擦窗</button><button data-mode="cut" class="tool">自己定切線</button>':''}
   </div>
   <div id="wbPanel"></div>
   <p id="wbNote" class="note"></p>
   <div class="row">
     ${owned?'':'<button id="buyBtn" class="primary">買下 '+fmt$(st.price)+'</button>'}
     <button id="closeBtn">關閉</button></div>`);
  const cv=$('#wbCv'),fx=$('#wbFx'),panel=$('#wbPanel'),note=$('#wbNote');
  const notes={
    rotate:'拖曳左右旋轉原石，自己看皮殼、松花、蟒帶、癬。系統不替你下結論。',
    flash:'打燈三法自己切換：壓燈貼面看透射深度與裂影、遠射光暈大但霧層騙光色顯豔、側光看砂感與綹裂起伏。燈下不觀色。市場未購石每顆每天收鑑定費 NT$600。',
    mag:'拖曳放大鏡看皮殼顆粒與翻沙：晶體細不細，自己看。',
    tap:'點石頭敲擊：聲音清脆或沉悶，自己聽裂。',
    window:'按住拖曳磨擦石面，自己擦出窗口。擦多少收多少（上限面積 18%），窗口會留在石頭上，買家看得到——窗口越好看轉賣價越高，但只代表局部。',
    cut:'拖曳玉石以中心旋轉，上下左右不限角度；紅色雷射是切割面，固定不動，只有拉桿能左右移動它。皮上的裂痕就是裂的走向，轉個角度避開它。預覽只給兩半比例，玉質好壞切開才知道。按下解石後自己拖曳把手進給：穩速切面平整，推太快易崩口。',
  };
  const viewAngle=()=>mode==='cut'?0:angle;
  function geo(){return stoneGeometry(cv,st,viewAngle());}
  function currentCut(){
    if(ctl3d)return ctl3d.cutLineOnSkin();
    const g=geo();return rolledCutLine(cutRoll,cutPos,g.rx,g.ry);
  }
  function redraw(extra={}){
    if(ctl3d){
      const fr=mode==='flash'&&flashPos?flashReading(st,flashPos.x,flashPos.y,flashMethod,Boolean(ctl3d)):null;
      ctl3d.setState({mode,revealed:extra.revealed??st.revealed,
        split:extra.split||0,cutLine:extra.cutLine||st.cutLine||null,cutPos,locked:busy,
        flashMethod,flashPos:mode==='flash'?flashPos:null,
        flashIntensity:fr?fr.intensity:0,flashHue:fr?fr.hue:st.hue,
        magnifier:mode==='mag'?magPos:null});
      const fn=panel.querySelector('#flashNote');
      if(fn&&fr)fn.textContent=fr.note;
      return;
    }
    drawStone(cv,st,{revealed:st.revealed,angle:viewAngle(),roll:mode==='cut'?cutRoll:0,
      flash:mode==='flash'&&flashPos?{...flashPos,method:flashMethod}:null,
      magnifier:mode==='mag'?magPos:null,
      cutLine:mode==='cut'?currentCut():null,...extra});
  }
  function drawFx(){
    const x=fx.getContext('2d');x.clearRect(0,0,fx.width,fx.height);
    for(const p of particles){
      x.fillStyle=p.mist?`rgba(205,232,238,${p.life*0.16})`
        :p.wet?`rgba(205,232,238,${p.life*0.85})`:`rgba(214,206,188,${p.life})`;
      x.beginPath();x.arc(p.x,p.y,p.r,0,7);x.fill();}
  }
  function spawnDust(px,py,n=6,spread=2.2){
    for(let i=0;i<n;i++)particles.push({x:px,y:py,
      vx:(Math.random()-0.5)*spread,vy:-Math.random()*1.6-0.3,
      r:1+Math.random()*2.6,life:0.85});
    if(!raf)tickFx();
  }
  // 冷卻水花：鋸切時沿切線噴濺的細水霧（真實水切）
  function spawnSpray(px,py,dx,dy,n=10){
    for(let i=0;i<n;i++){const sp=1.2+Math.random()*3.2,side=(Math.random()-0.5)*1.6;
      particles.push({x:px,y:py,wet:true,
        vx:dx*sp-dy*side,vy:dy*sp+dx*side-0.8,
        r:0.7+Math.random()*1.7,life:0.75});}
    if(!raf)tickFx();
  }
  // 水霧：大而淡、緩慢擴散，與水花/粉塵分開
  function spawnMist(px,py,n=3){
    for(let i=0;i<n;i++)particles.push({x:px+(Math.random()-0.5)*36,
      y:py+(Math.random()-0.5)*22,mist:true,
      vx:(Math.random()-0.5)*0.5,vy:-0.25-Math.random()*0.35,
      r:9+Math.random()*15,life:0.55});
    if(!raf)tickFx();
  }
  function setWbStatus(label,pct=null,done=false){
    const el=$('#wbStatus');if(!el)return;
    el.hidden=false;el.classList.toggle('done',done);
    el.querySelector('.wb-status-label').textContent=label;
    el.querySelector('.wb-status-track i').style.width=
      (pct===null?0:Math.round(pct*100))+'%';
    el.querySelector('.wb-status-pct').textContent=
      pct===null?'':Math.round(pct*100)+'%';
  }
  function tickFx(){
    raf=requestAnimationFrame(()=>{
      particles=particles.filter(p=>p.life>0.03);
      for(const p of particles){p.x+=p.vx;p.y+=p.vy;
        if(p.mist){p.r+=0.4;p.life*=0.962;}
        else{p.vy+=p.wet?0.16:0.05;p.life*=p.wet?0.9:0.94;}}
      drawFx();
      raf=particles.length?requestAnimationFrame(tickFx):null;
      if(raf===null)drawFx();
    });
  }
  function renderPanel(){
    document.querySelectorAll('.tool').forEach(b=>{const on=b.dataset.mode===mode;
      b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
    note.textContent=warning||notes[mode];
    $('#flashMethods').hidden=mode!=='flash';
    document.querySelectorAll('[data-flash]').forEach(b=>{const on=b.dataset.flash===flashMethod;
      b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
    if(mode==='flash'){
      const fr=flashPos?flashReading(st,flashPos.x,flashPos.y,flashMethod,Boolean(ctl3d)):null;
      panel.innerHTML=`<p id="flashNote">${fr?esc(fr.note):'按住石面拖曳打燈，三法對照：壓燈看深度、遠射防霧層騙光、側光看砂感綹裂。'}</p>
       <ul class="observe">${observationNotes(st).map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`;
    }else if(mode==='window'){
      const fee=windowFee(st.windowArea,st.weightKg);
      const we=windowEffect(st);
      panel.innerHTML=`<label>磨頭大小 <input type="range" id="brush" min="30" max="90" value="${brushR*1000}"></label>
       <p>已擦面積約 <b>${(st.windowArea*100).toFixed(1)}%</b>｜累計擦窗費 <b>${fmt$(fee)}</b>（上限 18%）</p>
       ${st.windowArea>0.008?`<p>窗口表現：<b>${esc(we.grade)}</b>｜預估窗口溢價 <b>${we.premium>=1?'+':''}${Math.round((we.premium-1)*100)}%</b>（轉賣買家只認八成半）</p>
       <p class="note">窗口只代表局部：靠皮綠、色根淺的石頭窗口驚艷、切開普通；神仙難斷寸玉。</p>`:''}`;
      panel.querySelector('#brush').oninput=e=>brushR=e.target.value/1000;
    }else if(mode==='cut'){
      panel.innerHTML=`<label>切線位置（左右） <input type="range" id="cutOff" min="-85" max="85" value="${Math.round(cutPos*100)}"></label>
       <p id="cutRatio"></p>
       <div class="row"><button id="confirmCut" class="primary">沿此線手動進給解石（${fmt$(cutFee(ensureWorkshopState(S).equipment.cutter))}）</button></div>`;
      panel.querySelector('#cutOff').oninput=e=>{if(busy)return;cutPos=e.target.value/100;redraw();updateCutText();};
      panel.querySelector('#confirmCut').onclick=confirmCut;updateCutText();
    }else if(mode==='rotate'||mode==='mag'){
      const p=st.prediction;
      panel.innerHTML=`<ul class="observe">${observationNotes(st).map(n=>`<li>${esc(n)}</li>`).join('')}</ul>
       ${canOperate?`<div class="predict"><span>我的預判：</span>
        <select id="predSpecies" aria-label="預判種">${SPECIES.map(x=>`<option${p&&p.species===x.name?' selected':''}>${x.name}</option>`).join('')}</select>
        <select id="predColor" aria-label="預判色">${COLORS.map(x=>`<option${p&&p.color===x.name?' selected':''}>${x.name}</option>`).join('')}</select>
        <button id="predSave">${p?'更新預判':'記下預判'}</button>
        ${p?'<span class="note">已記：'+esc(p.species)+'・'+esc(p.color)+'，解石後對照</span>':''}</div>`:''}`;
      const ps=panel.querySelector('#predSave');
      if(ps)ps.onclick=()=>{st.prediction={species:panel.querySelector('#predSpecies').value,
        color:panel.querySelector('#predColor').value};save();toast('預判已記下，解石後對照');renderPanel();};
    }else panel.innerHTML='';
  }
  function updateCutText(){
    const el=panel.querySelector('#cutRatio');if(!el)return;
    const ratio=ctl3d?ctl3d.cutShare():splitRatio(currentCut().pos),left=Math.round(ratio*100);
    el.innerHTML=`左右兩半約 <b>${left}% / ${100-left}%</b>｜較小一側可用料約 ${Math.round(Math.min(ratio,1-ratio)*st.weightKg*10)/10} kg`;
  }
  let panelTimer=null;
  function renderPanelSoft(){clearTimeout(panelTimer);panelTimer=setTimeout(renderPanel,120);}
  function toUnit(e){
    const rect=cv.getBoundingClientRect(),g=geo();
    const px=(e.clientX-rect.left)*cv.width/rect.width;
    const py=(e.clientY-rect.top)*cv.height/rect.height;
    return {px,py,x:(px-g.cx)/g.rx,y:(py-g.cy)/g.ry};
  }
  function warn(msg){warning=msg;note.textContent=msg;stopNoise();return false;}
  function rubWindow(from,pt){
    let hit=false;
    for(const p of ctl3d?skinPath(from,pt):strokePath(from,pt)){
      if(!ctl3d&&p.x*p.x+p.y*p.y>1.05)continue;
      if(!rubPoint(p))break;
      hit=true;
    }
    if(!hit)return;
    startNoise('rub');
    const we=windowEffect(st);st.windowMult=we.mult;st.windowPremium=we.premium;save();
    spawnDust(pt.px,pt.py,5);
    if(ctl3d&&Date.now()-winRefreshT>60){winRefreshT=Date.now();ctl3d.refreshWindow();}
    redraw();renderPanelSoft();
  }
  function rubPoint(pt){
    const key=cellOf(pt);
    const isNew=!areaCells.has(key);
    if(isNew){
      if(st.windowArea>=WINDOW_AREA_CAP)return warn('擦窗面積已達上限，再擦就成明料了。');
      const newArea=Math.min(WINDOW_AREA_CAP,st.windowArea+0.0016);
      const feeDelta=windowFee(newArea,st.weightKg)-windowFee(st.windowArea,st.weightKg);
      if(S.money<feeDelta)return warn('現金不足支付擦窗費。');
      S.money-=feeDelta;st.windowArea=newArea;areaCells.add(key);
      $('#money').textContent=fmt$(S.money);
    }
    const last=st.windowStrokes[st.windowStrokes.length-1];
    if(!last||(ctl3d?skinAngle(pt,last)/WINDOW_SPAN:Math.hypot(pt.x-last.x,pt.y-last.y))>brushR*0.45)
      st.windowStrokes.push({x:Math.round(pt.x*1000)/1000,y:Math.round(pt.y*1000)/1000,r:brushR});
    return true;
  }
  // V20 手動進給切割：按住把手拖曳推進鋸片，進度驅動既有 saw/split/水霧。
  // 完成進給才走既有揭曉流程並扣款；取消/關閉不扣款、不套用。
  function confirmCut(){
    if(busy)return;
    const why=cutBlocked(S,st);if(why){toast(why);sfx.bad();return;}
    const line=currentCut();setBusy(true,false);
    panel.querySelector('#cutOff').disabled=true;
    const cb=panel.querySelector('#confirmCut');if(cb)cb.disabled=true;
    document.querySelectorAll('.tool').forEach(b=>b.disabled=true);
    setWbStatus('手動進給切割・按住把手向右拖',0);
    note.textContent='穩速（120–420 px/s）切面最平整；推太快阻力大、易崩口。放開把手鋸片停住，可分多次拖。';
    const sprayN={slow:3,steady:8,fast:13,danger:19};
    feedCtl=mountManualFeed(panel,{kind:'cut',title:'切割機・手動進給',
      hint:'按住把手向右拖曳推進鋸片（約需累積 1400px）。穩速綠、偏快黃、危險紅。',
      onProgress(feed){
        const t=feed.progress;
        const te=t<0.12?t*t/0.12:0.12+(t-0.12)*0.97; // 鋸片入石慢、行進穩
        // 鋸程尾段兩半微微張開，切面開始顯露，不等到最後才跳出
        const earlySplit=t>0.86?(t-0.86)/0.14*0.14:0;
        redraw({saw:{...line,t:te},split:earlySplit,cutLine:earlySplit>0?line:null});
        const g=geo(),p=ctl3d&&ctl3d.cutPoint(te);
        const tall=Math.hypot(Math.sin(cutRoll)*g.rx,Math.cos(cutRoll)*g.ry);
        const sx=p?p.x*cv.width:g.cx+cutPos*Math.min(g.rx,g.ry),sy=p?p.y*cv.height:g.cy+tall*(2*te-1);
        const n=sprayN[feed.zone]||8; // 粒子量依速度區：越快水花粉塵越多
        spawnSpray(sx,sy,1,0,n);spawnDust(sx,sy,Math.ceil(n/3),2.2);
        if(Math.random()<(feed.zone==='danger'?0.95:0.75))spawnMist(sx,sy,feed.zone==='danger'?3:2);
        setWbStatus('手動進給切割・冷卻水噴灑',t);
      },
      onComplete(result){
        feedCtl=null;
        const closeBtn=$('#closeBtn');if(closeBtn)closeBtn.disabled=true; // 揭曉中不可關閉
        stopNoise();note.textContent='鋸停了，水霧散去……屏息，揭曉切面。';sfx.cut();
        setWbStatus('鋸停・水霧散去',1);
        setTimeout(()=>animate(60,0.045,s=>{
          const e=s*s*(3-2*s); // 切面逐漸顯露：由微張到完全分開
          redraw({split:0.14+e*0.86,cutLine:line});
          setWbStatus('切面逐漸顯露',s);
        },()=>{
          setWbStatus('解石完成',1,true);sfx.done();
          setBusy(false);applyCut(S,st,line,result);finishReveal(st);}),900);
      },
      onCancel(){
        feedCtl=null;setBusy(false);
        document.querySelectorAll('.tool').forEach(b=>b.disabled=false);
        $('#wbStatus').hidden=true;
        renderPanel();redraw();
        toast('已取消切割，未扣款');
      }});
  }
  // 指標決策共用：2D canvas 與 3D 鑑定台都回報 unit 座標，規則只寫一份。
  function handlePointer(phase,pt,from3d=false){
    if(mode==='window'&&phase!=='up'&&pt.hit===false){lastPt=null;return;}   // 手指不在石頭上：不擦、不收費
    if(phase==='down'){
      lastPt=pt;
      if(warning){warning='';note.textContent=notes[mode];}
      if(mode==='flash'){flashPos={x:pt.x,y:pt.y};redraw();}
      if(mode==='mag'){magPos={x:pt.x,y:pt.y};redraw();}
      if(mode==='tap'){const t=tapReading(st,rng);sfx.tap(t.pitch);
        spawnDust(pt.px,pt.py,3,1.2);}
      if(mode==='window')rubWindow(null,pt);
    }else if(phase==='move'){
      if(mode==='rotate'&&!from3d){angle+=(pt.px-lastPt.px)*0.012;redraw();}
      if(mode==='flash'){flashPos={x:pt.x,y:pt.y};redraw();}
      if(mode==='mag'){magPos={x:pt.x,y:pt.y};redraw();}
      if(mode==='window')rubWindow(lastPt,pt);
      if(mode==='cut'&&!busy){
        if(!from3d){cutRoll+=(pt.px-lastPt.px)*0.008;redraw();}   // 3D 由鑑定台自己轉
        updateCutText();
      }
      lastPt=pt;
    }else if(phase==='up'){
      stopNoise();
      if(mode==='window'){if(ctl3d)ctl3d.refreshWindow();renderPanel();save();}
    }
  }
  cv.addEventListener('pointerdown',e=>{
    if(activePointer!==null)return;
    activePointer=e.pointerId;cv.setPointerCapture(e.pointerId);
    handlePointer('down',toUnit(e));});
  cv.addEventListener('pointermove',e=>{
    if(e.pointerId!==activePointer)return;
    handlePointer('move',toUnit(e));});
  const endDrag=e=>{if(e.pointerId!==activePointer)return;
    activePointer=null;handlePointer('up',toUnit(e));};
  cv.addEventListener('pointerup',endDrag);
  cv.addEventListener('pointercancel',endDrag);
  cv.addEventListener('lostpointercapture',endDrag);
  document.querySelectorAll('[data-flash]').forEach(b=>b.onclick=()=>{
    sfx.click();flashMethod=b.dataset.flash;renderPanel();redraw();});
  document.querySelectorAll('.tool').forEach(b=>b.onclick=()=>{
    if(b.dataset.mode==='flash'&&!owned){
      const r=payMarketFlash(S,st);
      if(!r.ok){toast(r.reason);sfx.bad();return;}
      if(r.fee){toast(`市場打燈鑑定費 ${fmt$(r.fee)}（今日此石免費再照）`);
        $('#money').textContent=fmt$(S.money);save();}
    }
    sfx.switch();mode=b.dataset.mode;warning='';flashPos=null;magPos=null;renderPanel();redraw();});
  const bb=$('#buyBtn');if(bb)bb.onclick=()=>{closeModal();buy(st);};
  $('#closeBtn').onclick=()=>{if(feedCtl){feedCtl.cancel();feedCtl=null;setBusy(false);}
    stopNoise();closeModal();render();};
  renderPanel();redraw();
  // 3D 鑑定台掛載成功才隱藏 2D；CDN/WebGL 失敗自動降級 2D，功能不缺。
  tryMount3D($('#wb3d'),st,{mode,revealed:st.revealed,flashMethod,
    onPointer:(phase,pt)=>{
      const rect=fx.getBoundingClientRect();        // cv 在 3D 模式下是隱藏的，量不到寬度
      handlePointer(phase,{...pt,
        px:pt.px*cv.width/Math.max(1,rect.width),
        py:pt.py*cv.height/Math.max(1,rect.height)},true);}},
    ctl=>{ctl3d=ctl;areaCells=new Set((st.windowStrokes||[]).map(cellOf));cv.style.display='none';redraw();updateCutText();});
}
function openInspect(st,owned=false){openWorkbench(st,owned,'rotate');}
function openCutSlider(st){openWorkbench(st,true,'cut');}

function countReveal(st){
  const value=appraise(st,S.marketMult).total;
  const profit=value-st.boughtFor;
  if(!st.counted){st.counted=true;S.stats.opened++;S.stats.openedToday=(S.stats.openedToday||0)+1;
    S.stats.totalProfit+=profit;
    if(profit>st.boughtFor)S.stats.bigWin++;
    if(profit<-st.boughtFor*0.6)S.stats.bigLoss++;
    S.stats.bestProfit=Math.max(S.stats.bestProfit,profit);
    S.rep+=profit>0?8:2;
    log(`開石 ${st.species}${st.color}，估價 ${fmt$(value)}（${profit>=0?'賺':'賠'} ${fmt$(Math.abs(profit))}）`);
    if(!S.discovered.species.includes(st.species))S.discovered.species.push(st.species);
    if(!S.discovered.colors.includes(st.color))S.discovered.colors.push(st.color);
    const jp=judgePrediction(st);
    if(jp){S.stats.judgeTotal++;S.stats.judgeScore+=jp.total;
      S.records.unshift(`第${S.day}天 預判 ${jp.predSpecies}・${jp.predColor} → 實際 ${jp.actualSpecies}・${jp.actualColor}（${jp.total}/100）`);}
    else S.records.unshift(`第${S.day}天 開出 ${st.species}・${st.color}，估價 ${fmt$(value)}`);
    S.records=S.records.slice(0,40);
  }
  if(profit>0)sfx.sparkle();else sfx.bad();
  checkQuests();return value;
}
function finishReveal(st){countReveal(st);openReveal(st);render();}
function openReveal(st){
  const ap=appraise(st,S.marketMult);
  const offers=currentOffers(S,st,rng);save();
  const qp=qualityProfile(st);
  openModal(`<h2>${esc(qp.zhong)}・${esc(st.color)}</h2>
   <div class="wb-wrap"><div id="rv3d" class="wb-3d"></div>
   <canvas id="rvCv" width="420" height="320"></canvas></div>
   <p>種 <b>${esc(qp.zhong)}</b>｜水 <b>${esc(qp.waterLabel)}</b>｜色 正${qp.color.zheng} 濃${qp.color.nong} 陽${qp.color.yang} 勻${qp.color.yun}（${esc(qp.color.note)}）｜工 ${qp.gong}/100</p>
   <p class="note">${esc(qp.fogColor)}霧・${esc(qp.sandType)}${qp.crackTypes.length?'・'+esc([...new Set(qp.crackTypes)].join('、')):''}</p>
   ${(st.cutNotes&&st.cutNotes.length)?'<p class="cutnotes">'+st.cutNotes.map(esc).join('；')+'</p>':''}
   ${st.windowArea>0.008?'<p>'+esc(windowLabel(st))+'</p>':''}
   <p>水頭 ${(st.water*10).toFixed(1)}/10｜裂 ${st.cracks}｜棉 ${Math.round(st.cotton*100)}%｜黑點 ${st.blackSpots}｜雕刻潛力 ${Math.round(st.carvePotential*100)}%</p>
   <h3>品質分析 ${score100(st).total}/100</h3>
   ${score100(st).parts.map(x=>`<div class="hint"><span>${x.label}</span><div class="bar"><i style="width:${Math.round(x.value/x.max*100)}%"></i></div><b>${x.value}/${x.max}</b></div>`).join('')}
   ${st.treated?'<p class="warn">鑑定警示：此料經酸洗注膠處理（B貨），非天然A貨，價值已大幅扣減。</p>':''}
   ${(()=>{const jp=judgePrediction(st);return jp?`<h3>預判對照 ${jp.total}/100</h3>
     <p>你預判 ${esc(jp.predSpecies)}・${esc(jp.predColor)}，實際 ${esc(jp.actualSpecies)}・${esc(jp.actualColor)}
     （種 ${jp.speciesHit?'命中':'未中'}／色 ${jp.colorHit?'命中':'未中'}）</p>`:'';})()}
   <h3>線索回顧</h3><ul class="observe">${clueReview(st).map(n=>`<li>${esc(n)}</li>`).join('')}</ul>
   <h3>${st.divine?'估價：無價（神石，不可出售/切割/雕刻）':`估價 ${fmt$(ap.total)}（買入 ${fmt$(st.boughtFor)}）`}</h3>
   <table class="breakdown">${ap.breakdown.map(b=>`<tr><td>${esc(b.label)}</td><td>${Number.isFinite(b.value)?(b.value>=0?'+':'−')+fmt$(Math.abs(b.value)):'無價'}</td></tr>`).join('')}</table>
   <h3>買家出價</h3>${st.divine?'<p class="note">無價之寶，無人敢出價。</p>':''}<div id="offers"></div>
   <div class="row">${inCollection(S,st)?'':'<button id="collectBtn">收藏</button>'}
   ${carveBlocked(S,st)?'':'<button id="carveBtn">送雕刻</button>'}
   <button id="closeBtn">先留著</button></div>`);
  drawStone($('#rvCv'),st,{revealed:1,split:0.7,cutLine:st.cutLine||null});
  tryMount3D($('#rv3d'),st,{mode:'rotate',revealed:1,split:1,
    cutLine:st.cutLine||null,polish:st.workshop&&st.workshop.polish?st.workshop.polish.gloss:0},
    ()=>{$('#rvCv').style.display='none';});
  const box=$('#offers');
  offers.forEach(o=>{
    const row=document.createElement('div');row.className='offer';
    row.innerHTML=`<div><b>${esc(o.buyer)}</b><small>${esc(o.style)}「${esc(o.line||'')}」</small></div>
      <b class="amt">${fmt$(o.offer)}</b>`;
    const neg=document.createElement('button');neg.textContent='議價';
    const sell=document.createElement('button');sell.textContent='賣給他';sell.className='primary';
    const refresh=()=>{
      row.querySelector('.amt').textContent=o.left?'已離開':fmt$(o.offer);
      neg.disabled=!haggleOpen(o);sell.disabled=!!o.left;row.classList.toggle('gone',!!o.left);
      neg.textContent=o.negotiated&&!o.left?'已談定':'議價';
      if(o.left)row.querySelector('small').textContent='被惹惱了，今天不收這塊料。';};
    const deal=()=>{if(o.left||!sellStone(S,st,o.offer))return false;
      S.rep+=3;log(`以 ${fmt$(o.offer)} 賣給 ${o.buyer}`);sfx.coin();
      toast('成交！');closeModal();checkQuests();render();return true;};
    neg.onclick=()=>{sfx.click();openHaggle(st,o,{deal,onClose:()=>{refresh();(neg.disabled?sell:neg).focus();}});};
    sell.onclick=deal;refresh();
    row.append(neg,sell);box.appendChild(row);
  });
  const cb=$('#collectBtn');if(cb)cb.onclick=()=>{closeModal();collect(st);};
  const kb=$('#carveBtn');if(kb)kb.onclick=()=>openCarve(st);
  $('#closeBtn').onclick=()=>{closeModal();render();};
}
// 議價對話框：自己開價、選一種說法，買家隔一下才回話。結果在說出口時就定了並存檔，重新整理不能重來。
function openHaggle(st,o,{deal,onClose}){
  const box=document.createElement('div');box.id='haggle';
  box.innerHTML=`<div class="haggle-card" role="dialog" aria-modal="true" aria-labelledby="hgName" tabindex="-1">
    <h3 id="hgName">${esc(o.buyer)}<small>${esc(o.style)}</small></h3>
    <div class="haggle-log" role="log" aria-live="polite"></div>
    <div class="haggle-ask"><p class="haggle-now"></p>
      <label for="hgPrice">我開價 <b id="hgVal"></b></label><input type="range" id="hgPrice">
      <div class="haggle-tones">${HAGGLE_TONES.map(t=>`<button data-tone="${t.id}"><b>${t.name}</b><small>${t.hint}</small></button>`).join('')}</div></div>
    <div class="row"><button id="hgDeal" class="primary"></button><button id="hgClose">先不賣</button></div></div>`;
  document.body.appendChild(box);
  const q=s=>box.querySelector(s),talk=q('.haggle-log'),price=q('#hgPrice');
  let waiting=false,want=(o.base||o.offer)*1.08;
  const say=(who,text,cls='')=>{const p=document.createElement('p');p.className=`bubble ${who} ${cls}`;
    p.textContent=text;talk.appendChild(p);talk.scrollTop=talk.scrollHeight;return p;};
  const label=()=>{const {base}=haggleRange(o),v=+price.value;
    q('#hgVal').textContent=`${fmt$(v)}（比原出價 +${Math.round((v/base-1)*100)}%）`;};
  function update(){
    const open=haggleOpen(o),{min,max,step}=haggleRange(o);
    q('.haggle-ask').hidden=!open;
    if(open){price.min=min;price.max=max;price.step=step;price.value=want;label();
      q('.haggle-now').textContent=`目前出價 ${fmt$(o.offer)}・還能談 ${HAGGLE_ROUNDS-(o.rounds||0)} 回`;}
    box.querySelectorAll('button,input').forEach(b=>{b.disabled=waiting;});
    q('#hgDeal').hidden=!!o.left;q('#hgDeal').textContent=`成交 ${fmt$(o.offer)}`;
    q('#hgClose').textContent=o.left?'離開':'先不賣';
  }
  const close=()=>{if(waiting)return;box.remove();document.removeEventListener('keydown',onKey);onClose();};
  const onKey=e=>{if(e.key==='Escape')close();};
  document.addEventListener('keydown',onKey);
  box.addEventListener('click',e=>{if(e.target===box)close();});
  price.oninput=()=>{want=+price.value;label();};
  box.querySelectorAll('[data-tone]').forEach(b=>b.onclick=()=>{
    if(waiting)return;
    const r=haggle(o,st,{tone:b.dataset.tone,price:+price.value},rng,S.marketMult);
    if(!r.ok){toast(r.reason);update();return;}
    save();sfx.click();say('me',r.say);waiting=true;
    box.querySelectorAll('button,input').forEach(x=>{x.disabled=true;});
    const dots=say('them','……');
    setTimeout(()=>{waiting=false;dots.remove();say('them',r.reply,r.result);
      if(r.result==='accept')sfx.sparkle();else if(r.result==='angry')sfx.bad();
      if(r.result==='angry')say('sys',`${o.buyer}拂袖而去，今天不會再收這塊料。`);
      update();talk.scrollTop=talk.scrollHeight;q('.haggle-card').focus({preventScroll:true});},750);
  });
  q('#hgDeal').onclick=()=>{if(waiting)return;box.remove();document.removeEventListener('keydown',onKey);if(!deal())onClose();};
  q('#hgClose').onclick=close;
  say('them',`${o.line||''}我出 ${fmt$(o.offer)}。`);
  update();q('.haggle-card').focus({preventScroll:true});
}
function openCarve(st){
  const why=carveBlocked(S,st);if(why){toast(why);return;}
  const value=appraise(st,S.marketMult).total;
  openModal(`<h2>雕刻工坊</h2><p>玉料估價 ${fmt$(value)}。雕刻需時，好料能大幅加值，裂多則容易崩口；每塊只能雕刻一次。</p>
   <p>雕刻工費 <b>${fmt$(carveFee(st))}</b>，另收雕刻期間的攤位倉儲費；崩口也不退費。</p>
   <div id="carveList"></div><div class="row"><button id="closeBtn">取消</button></div>`);
  const list=$('#carveList');
  CARVE_PRODUCTS.forEach(p=>{
    const row=document.createElement('div');row.className='offer';
    const ok=!carveBlocked(S,st,p);
    row.innerHTML=`<div><b>${p.name}</b><small>${p.days} 天｜價值倍率約 ×${p.mult}｜這塊崩口風險 ${Math.round(carveRisk(st,p)*100)}%｜共 ${fmt$(carveFee(st)+dayCost(S,p.days))}（工費 ${fmt$(carveFee(st))}＋倉儲 ${fmt$(dayCost(S,p.days))}）${ok?'':'｜重量不足'}</small></div>`;
    const b=document.createElement('button');b.textContent='雕刻';b.disabled=!ok;b.className='primary';
    b.onclick=()=>{const out=applyCarve(S,st,p,rng);
      if(!out.ok){toast(out.reason);return;}
      const kept=inCollection(S,st);
      log(`雕刻${p.name}：${out.note}，成品估價 ${fmt$(out.value)}`);
      openModal(`<h2>${p.name}完成</h2><canvas id="rvCv" width="420" height="320"></canvas>
       <p>${esc(out.note)}</p><p>成品估價 <b>${fmt$(out.value)}</b>（今日行情 ×${S.marketMult}）</p>
       <div class="row"><button id="sellCarved" class="primary">看買家出價</button>
       <button id="collectBtn">${kept?'留在收藏櫃':'收藏'}</button></div>`);
      drawStone($('#rvCv'),st,{revealed:1});
      if(!out.broke)sfx.sparkle();else sfx.bad();
      $('#sellCarved').onclick=()=>openReveal(st);
      $('#collectBtn').onclick=()=>{closeModal();if(kept)render();else collect(st);};
      checkQuests();render();};
    row.appendChild(b);list.appendChild(row);
  });
  $('#closeBtn').onclick=closeModal;
}

// ---- v4 Workshop UI: 2.5D scene, five zones, camera, machines ----
let wsAngle=0,wsRoll=0,wsPos=0,wsAnim=null,wsHitBoxes=[];
let wsAmbient=null,wsFlash=''; // wsFlash：加工剛完成的狀態提示，下一次切換區域/選石時清除
function wsStone(){const w=ensureWorkshopState(S);
  return S.inventory.find(s=>s.id===w.selectedId)||null;}
function wsAmbientSound(on){
  if(on&&!muted&&!wsAmbient){
    const ctx=ensureAudio();if(!ctx)return;
    try{const out=ctx.createGain();out.gain.setValueAtTime(0.0001,ctx.currentTime);
      out.gain.exponentialRampToValueAtTime(1,ctx.currentTime+0.6);
      out.connect(masterGain);
      const o=ctx.createOscillator(),g=ctx.createGain(); // 遠處馬達低鳴
      o.type='sine';o.frequency.value=56;g.gain.value=0.01;
      o.connect(g).connect(out);o.start();
      const src=ctx.createBufferSource();src.buffer=getNoiseBuf(ctx);src.loop=true;
      const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=320;
      const ng=ctx.createGain();ng.gain.value=0.005; // 工坊空氣/水流底噪，極低
      src.connect(f).connect(ng).connect(out);src.start();
      wsAmbient={nodes:[o,src],out};}catch(e){}}
  if(!on&&wsAmbient){const {nodes,out}=wsAmbient;wsAmbient=null;
    try{const t=audioCtx.currentTime;out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(Math.max(out.gain.value,0.0001),t);
      out.gain.exponentialRampToValueAtTime(0.0001,t+0.35);
      setTimeout(()=>nodes.forEach(n=>{try{n.stop();}catch(e){}}),420);
    }catch(e){nodes.forEach(n=>{try{n.stop();}catch(e2){}});}}
}
// 工坊設備狀態：待機 / 操作中 / 完成（或待前置步驟），銜接既有 stage 與 zone。
function wsStatusInfo(st){
  const w=ensureWorkshopState(S);
  if(wsAnim)return {state:'running',
    label:wsAnim.type==='cut'?'切割機操作中':'拋光機操作中',
    detail:wsAnim.type==='cut'?'手動進給中・冷卻水霧噴灑，穩速切面最平整':'手動進給中・穩速拋光光澤最均勻',
    progress:wsAnim.progress};
  if(!st)return {state:'idle',label:'設備待機',detail:'從左側選擇原石上工作台後即可加工',progress:null};
  const wst=ensureWorkshopStone(st);
  if(wsFlash)return {state:'done',label:wsFlash,
    detail:{polish:'下一步：開始拋光，或直接送成品鑑定',
      appraise:'下一步：完成鑑定、收藏或看買家出價'}[w.zone]||'加工完成',progress:1};
  const byZone={
    prepare:['idle','工作台待機','原石已上台，確認資料後送往觀察鑑定區'],
    observe:['idle','觀察設備待機','切換燈光、旋轉原石，自己判讀線索'],
    cut:st.state!=='rough'?['done','切割完成','切面已揭曉，可送往拋光區']
      :wst.stage==='fixed'?['idle','切割機待機','原石已固定，定好切線即可啟動']
      :['blocked','待固定原石','先固定原石，才能啟動切割機'],
    polish:wst.polish.done?['done','拋光完成',`光澤 ${(wst.polish.gloss*100).toFixed(0)}%，可送成品鑑定`]
      :st.state==='rough'?['blocked','拋光機待機','須先解石才能拋光']
      :['idle','拋光機待機','待拋光，只提升表面光澤'],
    appraise:st.state==='rough'?['blocked','鑑定設備待機','尚未解石，無成品可鑑定']
      :wst.stage==='appraised'?['done','鑑定完成','報告已生成，可收藏或出售']
      :['idle','鑑定設備待機','報告已生成，確認後完成鑑定'],
  }[w.zone]||['idle','設備待機',''];
  return {state:byZone[0],label:byZone[1],detail:byZone[2],
    progress:byZone[0]==='done'?1:null};
}
function wsStatusHtml(st){
  const i=wsStatusInfo(st);
  return `<div id="wsStatus" class="ws-status ${i.state}" role="status" aria-live="polite">
    <span class="ws-status-dot"></span>
    <span class="ws-status-text"><b>${esc(i.label)}</b><small>${esc(i.detail)}</small></span>
    ${i.progress!==null?`<span class="ws-status-track"><i style="width:${Math.round(i.progress*100)}%"></i></span>
    <span class="ws-status-pct">${Math.round(i.progress*100)}%</span>`:''}</div>`;
}
function eqState(id,st){
  if(wsAnim&&((id==='cutter'&&wsAnim.type==='cut')||(id==='polisher'&&wsAnim.type==='polish')))
    return ['running','操作中'];
  if(!st)return ['idle','待機'];
  const wst=ensureWorkshopStone(st);
  const done={bench:['fixed','cut-done','polished','appraised'].includes(wst.stage),
    observe:wst.stage!=='prepare',cutter:st.state!=='rough',
    polisher:!!wst.polish.done,appraiser:wst.stage==='appraised'}[id];
  return done?['done','完成']:['idle','待機'];
}
function drawWorkshopScene(cv){
  const w=ensureWorkshopState(S),ctx=cv.getContext('2d');
  const W=cv.width,H=cv.height,cam=w.camera;
  ctx.clearRect(0,0,W,H);
  ctx.save();
  ctx.translate(W/2+cam.panX,H/2+cam.panY);ctx.scale(cam.zoom,cam.zoom);ctx.translate(-W/2,-H/2);
  const yaw=cam.yaw;
  // wall + floor (perspective)
  const wall=ctx.createLinearGradient(0,0,0,H*0.62);
  wall.addColorStop(0,'#0d1f18');wall.addColorStop(1,'#16302a');
  ctx.fillStyle=wall;ctx.fillRect(-W,-H,W*3,H*1.62);
  const floor=ctx.createLinearGradient(0,H*0.6,0,H);
  floor.addColorStop(0,'#23282a');floor.addColorStop(1,'#11151a');
  ctx.fillStyle=floor;ctx.beginPath();
  ctx.moveTo(-W,H);ctx.lineTo(W*0.08+yaw*60,H*0.6);ctx.lineTo(W*0.92+yaw*60,H*0.6);ctx.lineTo(W*2,H);
  ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.06)';ctx.lineWidth=1;
  for(let i=0;i<=10;i++){ctx.beginPath();
    ctx.moveTo(W*0.08+yaw*60+i*W*0.084,H*0.6);ctx.lineTo(-W*0.4+i*W*0.24,H);ctx.stroke();}
  for(let i=1;i<5;i++){const y=H*0.6+Math.pow(i/5,1.7)*H*0.4;
    ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
  // ceiling lamps + light cones
  for(let i=0;i<3;i++){const lx=W*(0.22+i*0.28)+yaw*30;
    ctx.strokeStyle='#3a4348';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(lx,0);ctx.lineTo(lx,H*0.09);ctx.stroke();
    ctx.fillStyle='#1c2422';ctx.beginPath();
    ctx.moveTo(lx-34,H*0.15);ctx.lineTo(lx+34,H*0.15);ctx.lineTo(lx+16,H*0.09);ctx.lineTo(lx-16,H*0.09);
    ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(201,168,106,.7)';ctx.lineWidth=1.5;ctx.stroke();
    const cone=ctx.createLinearGradient(0,H*0.15,0,H*0.72);
    cone.addColorStop(0,'rgba(255,238,190,.20)');cone.addColorStop(1,'rgba(255,238,190,0)');
    ctx.fillStyle=cone;ctx.beginPath();
    ctx.moveTo(lx-30,H*0.15);ctx.lineTo(lx+30,H*0.15);
    ctx.lineTo(lx+150,H*0.74);ctx.lineTo(lx-150,H*0.74);ctx.closePath();ctx.fill();}
  // back shelf with rough stones
  const shelfX=W*0.04+yaw*18;
  ctx.fillStyle='#1a2226';ctx.fillRect(shelfX,H*0.2,W*0.2,H*0.4);
  ctx.strokeStyle='rgba(201,168,106,.45)';ctx.strokeRect(shelfX,H*0.2,W*0.2,H*0.4);
  for(let rI=0;rI<3;rI++){ctx.fillStyle='#2b3438';
    ctx.fillRect(shelfX+6,H*(0.31+rI*0.12),W*0.2-12,5);
    for(let i=0;i<4;i++){const sx=shelfX+24+i*W*0.045,sy=H*(0.285+rI*0.12);
      ctx.fillStyle=['#4a4238','#3c4a42','#57493a','#333d3a'][(i+rI)%4];
      ctx.beginPath();ctx.ellipse(sx,sy,15,11,(i%3)*0.4,0,7);ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.18)';
      ctx.beginPath();ctx.ellipse(sx-5,sy-4,6,3.4,-0.5,0,7);ctx.fill();}}
  ctx.fillStyle='#c9a86a';ctx.font='600 13px serif';ctx.textAlign='center';
  ctx.fillText('原石存放架',shelfX+W*0.1,H*0.185);
  // tool wall
  const toolX=W*0.79+yaw*18;
  ctx.fillStyle='#182126';ctx.fillRect(toolX,H*0.2,W*0.17,H*0.34);
  ctx.strokeStyle='rgba(201,168,106,.4)';ctx.strokeRect(toolX,H*0.2,W*0.17,H*0.34);
  ctx.fillStyle='#c9a86a';ctx.fillText('工具收納區',toolX+W*0.085,H*0.185);
  ctx.strokeStyle='#9fb4ba';ctx.lineWidth=3;ctx.lineCap='round';
  for(let i=0;i<4;i++){const tx=toolX+22+i*W*0.038;
    ctx.beginPath();ctx.moveTo(tx,H*0.25);ctx.lineTo(tx,H*0.4);ctx.stroke();
    ctx.beginPath();ctx.arc(tx,H*0.44,6,0,7);ctx.stroke();}
  // zones: benches + machines
  wsHitBoxes=[];
  const zoneX={prepare:0.16,observe:0.36,cut:0.56,polish:0.74,appraise:0.9};
  const st=wsStone();
  const activeZone=w.zone;
  for(const z of WORKSHOP_ZONES){
    const zx=W*zoneX[z.id]+yaw*(z.id==='cut'?10:26);
    const scale=z.id===activeZone?1.14:0.92;
    const bw=W*0.155*scale,bh=H*0.2*scale,by=H*0.78-bh;
    wsHitBoxes.push({id:z.id,x:zx-bw/2,y:by-H*0.16,w:bw,h:bh+H*0.2});
    // shadow
    ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();
    ctx.ellipse(zx,H*0.8,bw*0.56,H*0.022,0,0,7);ctx.fill();
    // bench body (metal)
    const metal=ctx.createLinearGradient(zx-bw/2,by,zx+bw/2,by);
    metal.addColorStop(0,'#222a2e');metal.addColorStop(0.45,'#3d4a4f');
    metal.addColorStop(0.55,'#57666c');metal.addColorStop(1,'#1d2529');
    ctx.fillStyle=metal;ctx.fillRect(zx-bw/2,by,bw,bh);
    ctx.fillStyle='#151d1a';ctx.fillRect(zx-bw/2-5,by-8,bw+10,10);
    ctx.strokeStyle=z.id===activeZone?'#c9a86a':'rgba(201,168,106,.35)';
    ctx.lineWidth=z.id===activeZone?2.5:1.2;
    ctx.strokeRect(zx-bw/2,by,bw,bh);
    ctx.fillStyle=z.id===activeZone?'#e8d9ae':'#b9c4bd';
    ctx.font=`600 ${Math.round(14*scale)}px serif`;
    ctx.fillText(z.name,zx,by+bh+H*0.045);
    const topY=by-8;
    if(z.id==='cut'){
      // cutter: body, guard, blade, panel, lamp, coolant
      ctx.fillStyle='#2c3a3e';ctx.fillRect(zx-bw*0.34,topY-H*0.17,bw*0.68,H*0.17);
      ctx.strokeStyle='rgba(201,168,106,.6)';ctx.strokeRect(zx-bw*0.34,topY-H*0.17,bw*0.68,H*0.17);
      const bladeR=bw*0.3,bladeY=topY-H*0.1;
      const spinning=wsAnim&&wsAnim.type==='cut';
      ctx.save();ctx.translate(zx,bladeY);ctx.rotate(spinning?wsAnim.progress*40:0.4);
      ctx.fillStyle='#c7d3d8';ctx.strokeStyle='#5b6b70';ctx.lineWidth=2;
      ctx.beginPath();
      for(let i=0;i<28;i++){const a=i/28*Math.PI*2,rr=i%2?bladeR*0.88:bladeR;
        i?ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);}
      ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#37474c';ctx.beginPath();ctx.arc(0,0,bladeR*0.18,0,7);ctx.fill();
      ctx.restore();
      ctx.fillStyle='rgba(120,190,210,.28)';
      ctx.beginPath();ctx.arc(zx,bladeY,bladeR*1.04,Math.PI,0);ctx.fill();
      ctx.strokeStyle='rgba(160,220,235,.65)';ctx.stroke();
      // status lamp + panel
      ctx.fillStyle=spinning?'#57c98f':'#c9a86a';
      ctx.beginPath();ctx.arc(zx+bw*0.26,topY-H*0.145,5,0,7);ctx.fill();
      ctx.fillStyle='#10181a';ctx.fillRect(zx+bw*0.14,topY-H*0.06,bw*0.26,H*0.045);
      ctx.fillStyle='#57c98f';ctx.font='11px monospace';
      ctx.fillText(spinning?Math.round(wsAnim.progress*100)+'%':'READY',zx+bw*0.27,topY-H*0.028);
      if(spinning){ctx.strokeStyle='rgba(150,215,235,.75)';ctx.lineWidth=2;
        for(let i=0;i<7;i++){const cx2=zx+(Math.random()-0.5)*bw*0.4;
          ctx.beginPath();ctx.moveTo(cx2,bladeY-bladeR*0.5);
          ctx.lineTo(cx2+(Math.random()-0.5)*14,topY);ctx.stroke();}}
    }else if(z.id==='polish'){
      const spinning=wsAnim&&wsAnim.type==='polish';
      ctx.fillStyle='#2c3a3e';ctx.fillRect(zx-bw*0.3,topY-H*0.1,bw*0.6,H*0.1);
      ctx.save();ctx.translate(zx,topY-H*0.12);ctx.rotate(spinning?wsAnim.progress*30:0);
      ctx.fillStyle='#8d9aa0';ctx.beginPath();ctx.arc(0,0,bw*0.2,0,7);ctx.fill();
      ctx.strokeStyle='#e8d9ae';ctx.lineWidth=3;
      for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(0,0,bw*(0.07+i*0.04),i,i+3.6);ctx.stroke();}
      ctx.restore();
      ctx.fillStyle=spinning?'#57c98f':'#c9a86a';
      ctx.beginPath();ctx.arc(zx+bw*0.24,topY-H*0.07,5,0,7);ctx.fill();
    }else if(z.id==='observe'){
      // lamp arm + magnifier
      ctx.strokeStyle='#9fb4ba';ctx.lineWidth=4;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(zx-bw*0.3,topY);ctx.lineTo(zx-bw*0.12,topY-H*0.16);
      ctx.lineTo(zx+bw*0.14,topY-H*0.13);ctx.stroke();
      ctx.fillStyle='#ffeec2';ctx.beginPath();ctx.arc(zx+bw*0.18,topY-H*0.12,9,0,7);ctx.fill();
      const lg=ctx.createRadialGradient(zx+bw*0.18,topY-H*0.12,2,zx,topY,bw*0.55);
      lg.addColorStop(0,'rgba(255,238,190,.4)');lg.addColorStop(1,'transparent');
      ctx.fillStyle=lg;ctx.beginPath();ctx.arc(zx,topY-H*0.05,bw*0.55,0,7);ctx.fill();
      ctx.strokeStyle='#d8b25c';ctx.lineWidth=4;
      ctx.beginPath();ctx.arc(zx+bw*0.28,topY-H*0.05,bw*0.13,0,7);ctx.stroke();
    }else if(z.id==='appraise'){
      ctx.fillStyle='#10181a';ctx.fillRect(zx-bw*0.3,topY-H*0.15,bw*0.6,H*0.13);
      ctx.strokeStyle='rgba(87,201,143,.8)';ctx.strokeRect(zx-bw*0.3,topY-H*0.15,bw*0.6,H*0.13);
      ctx.fillStyle='#57c98f';ctx.font='12px monospace';
      ctx.fillText(st&&ensureWorkshopStone(st).stage==='appraised'?'REPORT':'鑑定',zx,topY-H*0.075);
      ctx.fillStyle='#e8d9ae';ctx.fillRect(zx-bw*0.2,topY-H*0.045,bw*0.4,3);
    }else{
      // prepare: scale + tray
      ctx.fillStyle='#10181a';ctx.fillRect(zx-bw*0.28,topY-H*0.035,bw*0.56,H*0.03);
      ctx.fillStyle='#57c98f';ctx.font='12px monospace';
      ctx.fillText(st?st.weightKg+' kg':'秤重',zx,topY-H*0.012);
    }
    // selected stone on active bench
    if(st&&z.id===activeZone){
      const off=document.createElement('canvas');off.width=360;off.height=280;
      const wst=ensureWorkshopStone(st);
      const revealed=st.state==='rough'?st.revealed:1;
      let split=0;
      if(wsAnim&&wsAnim.type==='cut'){const p=clamp((wsAnim.progress-0.68)/0.32,0,1);
        split=0.75*(p*p*(3-2*p));} // 切面逐漸顯露，停在完成後的張開幅度
      else if(wst.stage==='cut-done'||wst.stage==='polished'||wst.stage==='appraised')split=0.75;
      const cutting=z.id==='cut'&&st.state==='rough';
      drawStone(off,st,{revealed,angle:cutting?0:wsAngle,split,roll:cutting?wsRoll:0,
        cutLine:cutting?wsCutLine(st):(st.cutLine||null),
        saw:(wsAnim&&wsAnim.type==='cut')?{...wsCutLine(st),t:wsAnim.progress}:null});
      const sw=bw*1.05*(w.view==='原石特寫'?1.5:1),sh=sw*280/360;
      ctx.drawImage(off,zx-sw/2,topY-sh*0.92,sw,sh);
      if(wst.polish.done||(wsAnim&&wsAnim.type==='polish')){
        const gloss=wst.polish.gloss||0.4;
        const gg=ctx.createRadialGradient(zx-sw*0.18,topY-sh*0.72,4,zx,topY-sh*0.4,sw*0.55);
        gg.addColorStop(0,`rgba(255,255,255,${0.12+gloss*0.4})`);gg.addColorStop(1,'transparent');
        ctx.fillStyle=gg;ctx.beginPath();ctx.ellipse(zx,topY-sh*0.42,sw*0.42,sh*0.36,0,0,7);ctx.fill();}
      if(wsAnim&&wsAnim.type==='cut'){ // 水霧＋水花＋粉塵（場景層），量依進給速度區
        const mistN={idle:2,slow:4,steady:9,fast:14,danger:20}[wsAnim.zone]||9;
        for(let i=0;i<mistN;i++){const mx=zx+(Math.random()-0.5)*sw*0.55,
            my=topY-sh*(0.35+Math.random()*0.45),mr=12+Math.random()*26;
          const mg=ctx.createRadialGradient(mx,my,1,mx,my,mr);
          mg.addColorStop(0,'rgba(205,232,238,.16)');mg.addColorStop(1,'rgba(205,232,238,0)');
          ctx.fillStyle=mg;ctx.beginPath();ctx.arc(mx,my,mr,0,7);ctx.fill();}
        ctx.fillStyle='rgba(214,206,188,.55)';
        for(let i=0;i<mistN+5;i++){ctx.beginPath();
          ctx.arc(zx+(Math.random()-0.5)*sw*0.5,topY-sh*Math.random()*0.7,
            0.8+Math.random()*1.6,0,7);ctx.fill();}}
      if(wsAnim&&wsAnim.type==='polish'){ // 拋光閃點隨進度繞行
        ctx.strokeStyle='rgba(255,244,205,.85)';ctx.lineWidth=1.6;ctx.lineCap='round';
        for(let i=0;i<5;i++){const a=wsAnim.progress*9+i*1.26,
            px=zx+Math.cos(a)*sw*0.3,py=topY-sh*0.48+Math.sin(a)*sh*0.26,r=4+((i*7)%5);
          ctx.beginPath();ctx.moveTo(px-r,py);ctx.lineTo(px+r,py);
          ctx.moveTo(px,py-r);ctx.lineTo(px,py+r);ctx.stroke();}}
      ctx.fillStyle='#e8d9ae';ctx.font='600 12px serif';
      ctx.fillText('#'+st.id,zx,topY+16);
    }
  }
  ctx.restore();
  // vignette
  const vg=ctx.createRadialGradient(W/2,H/2,H*0.35,W/2,H/2,W*0.72);
  vg.addColorStop(0,'transparent');vg.addColorStop(1,'rgba(0,0,0,.5)');
  ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
}
// 工坊切割區：切線固定垂直，轉的是玉石。
function wsCutLine(st){
  const g=stoneGeometry({width:360,height:280},st);return rolledCutLine(wsRoll,wsPos,g.rx,g.ry);
}
function renderWorkshop(main){
  const w=ensureWorkshopState(S);
  const st=wsStone();
  if(st)ensureWorkshopStone(st);
  main.innerHTML=`<div class="ws-layout" data-zone="${esc(w.zone)}">
   <aside class="ws-left">
     <h2>翡翠解石工坊</h2>
     <div class="ws-zones">${WORKSHOP_ZONES.map(z=>
       `<button class="ws-zone${w.zone===z.id?' on':''}" aria-pressed="${w.zone===z.id}" data-zone="${z.id}">
        <b>${z.name}</b><small>${z.desc}</small></button>`).join('')}</div>
     <h3>原石庫存</h3>
     <div class="ws-inv">${S.inventory.length?S.inventory.map(s=>
       `<button class="ws-stone${st&&st.id===s.id?' on':''}" aria-pressed="${!!(st&&st.id===s.id)}" data-stone="${esc(s.id)}">
        #${esc(s.id)} ${esc(s.origin)} ${s.weightKg}kg<small>${s.state==='rough'?'未解石':'已解石'}｜買入 ${fmt$(s.boughtFor||s.price)}</small></button>`).join('')
       :'<p class="empty">庫存無原石，先去市場買一塊。</p>'}</div>
     <h3>設備升級</h3>
     <div class="ws-equip">${EQUIPMENT.map(e=>{const lv=w.equipment[e.id];
       const cost=upgradeCost(e.id,lv);
       const [eqCls,eqLabel]=eqState(e.id,st);
       return `<div class="ws-eq"><div><b>${e.name} Lv.${lv}</b>
        <span class="eq-state ${eqCls}" data-eq-state="${e.id}"><i></i>${eqLabel}</span>
        <small>${e.desc}</small></div>
        <button data-up="${e.id}" ${cost===null?'disabled':''}>${cost===null?'最高級':'升級 '+fmt$(cost)}</button></div>`;}).join('')}</div>
   </aside>
   <section class="ws-center">
     <div class="ws-views">${CAMERA_VIEWS.map(v=>
       `<button class="chip${w.view===v?' on':''}" aria-pressed="${w.view===v}" data-view="${v}">${v}</button>`).join('')}
       <button class="chip" id="wsResetCam">一鍵回全景</button></div>
     ${wsStatusHtml(st)}
     <canvas id="wsCv" width="960" height="540" aria-label="工坊場景，可拖曳旋轉視角、滾輪縮放、點擊設備"></canvas>
     <div id="wsCutCtl"></div>
     <p class="note">拖曳旋轉視角｜滾輪／雙指縮放｜放大後雙指拖曳平移｜點擊設備進入區域｜原石特寫、切割區拖曳旋轉原石</p>
     <div class="ws-steps">${['選石','觀察','固定','切割','拋光','鑑定'].map((s,i)=>{
       const stage=st?ensureWorkshopStone(st).stage:'prepare';
       const idx={'prepare':0,'observe':1,'fixed':2,'cut-done':3,'polished':4,'appraised':5}[stage]??0;
       return `<span class="${i<=idx?'done':''}">${i+1}. ${s}</span>`;}).join('')}</div>
     <div class="row" id="wsActions"></div>
   </section>
   <aside class="ws-right" id="wsPanel"></aside>
  </div>`;
  const cv=main.querySelector('#wsCv');
  const draw=()=>drawWorkshopScene(cv);
  draw();wsAmbientSound(true);
  // camera + zone click + pinch
  const pointers=new Map();let moved=0,multi=false;
  const toCanvas=(x,y)=>{const r=cv.getBoundingClientRect();
    return {x:(x-r.left)*cv.width/r.width,y:(y-r.top)*cv.height/r.height};};
  const pinchState=()=>{const [a,b]=[...pointers.values()];
    return {dist:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),mid:toCanvas((a.x+b.x)/2,(a.y+b.y)/2)};};
  cv.addEventListener('pointerdown',e=>{
    if(busy)return;                            // V20 手動進給中，場景不可操作
    if(pointers.size>=2)return;               // 第三指或手掌誤觸不處理
    if(!pointers.size){moved=0;multi=false;}else multi=true;
    cv.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});});
  cv.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    const prev=pointers.get(e.pointerId);
    const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
    const before=pointers.size===2?pinchState():null;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    moved+=Math.abs(dx)+Math.abs(dy);
    if(before){
      const now=pinchState();
      zoomCamera(w.camera,now.dist/before.dist,before.mid,now.mid,cv.width,cv.height);
      draw();return;}
    if(st&&w.zone==='cut'&&st.state==='rough'){
      if(busy)return;
      wsRoll+=dx*0.014;
      const el=main.querySelector('#wsRatio');if(el)el.textContent=wsRatioText();}
    else if(w.view==='原石特寫'){wsAngle+=dx*0.014;}
    else{w.camera.yaw=clamp(w.camera.yaw+dx*0.004,-1,1);
      const lim=panLimit(w.camera.zoom,cv.width,cv.height).y;
      w.camera.panY=clamp(w.camera.panY+dy*0.4,-lim,lim);}
    draw();});
  const endPointer=e=>{
    if(!pointers.delete(e.pointerId))return;
    const wasClick=e.type==='pointerup'&&moved<7&&!multi;
    if(wasClick){
      // 點擊座標要還原鏡頭平移與縮放，才對得上場景中的設備。
      const W=cv.width,H=cv.height,cam=w.camera,at=toCanvas(e.clientX,e.clientY);
      const px=(at.x-W/2-cam.panX)/cam.zoom+W/2;
      const py=(at.y-H/2-cam.panY)/cam.zoom+H/2;
      const hit=wsHitBoxes.find(b=>px>=b.x&&px<=b.x+b.w&&py>=b.y&&py<=b.y+b.h);
      if(hit){sfx.switch();wsFlash='';w.zone=hit.id;save();render();}
    }
    save();};
  cv.addEventListener('pointerup',endPointer);
  cv.addEventListener('pointercancel',endPointer);
  cv.addEventListener('lostpointercapture',endPointer);
  cv.addEventListener('wheel',e=>{e.preventDefault();
    const at=toCanvas(e.clientX,e.clientY);
    zoomCamera(w.camera,e.deltaY<0?1.09:0.92,at,at,cv.width,cv.height);draw();save();},
    {passive:false});
  // 注意：.ws-layout 本身也有 data-zone，必須限定 button，否則點擊冒泡會把區域改回去。
  main.querySelectorAll('button[data-zone]').forEach(b=>b.onclick=()=>{if(busy)return;sfx.switch();wsFlash='';w.zone=b.dataset.zone;save();render();});
  main.querySelectorAll('[data-stone]').forEach(b=>b.onclick=()=>{
    if(busy)return;sfx.click();wsFlash='';w.selectedId=b.dataset.stone;wsAngle=0;wsRoll=0;wsPos=0;
    save();render();});
  main.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
    if(busy)return;sfx.click();w.view=b.dataset.view;
    const presets={'全景':{yaw:0,zoom:1,panX:0,panY:0},
      '工作台':{yaw:0.25,zoom:1.45,panX:0,panY:26},
      '機具':{yaw:-0.3,zoom:1.7,panX:-90,panY:20},
      '原石特寫':{yaw:0,zoom:1.9,panX:0,panY:36},
      '成品展示':{yaw:0.15,zoom:1.5,panX:70,panY:22}};
    Object.assign(w.camera,presets[w.view]);save();render();});
  main.querySelector('#wsResetCam').onclick=()=>{
    if(busy)return;sfx.click();w.view='全景';w.camera={yaw:0,zoom:1,panX:0,panY:0};save();render();};
  main.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{
    if(busy)return;const r=applyUpgrade(S,b.dataset.up);
    if(r.ok){sfx.upgrade();toast(`設備升級至 Lv.${r.level}`);log(`工坊設備升級 ${b.dataset.up} Lv.${r.level}`);}
    else{sfx.bad();toast(r.reason+(r.cost?'（需 '+fmt$(r.cost)+'）':''));}
    save();render();});
  renderWorkshopPanel(main,st,draw);
}
function wsRatioText(){
  const left=Math.round(splitRatio(wsCutLine(wsStone()).pos)*100);
  return `左右兩半約 ${left}% / ${100-left}%`;
}
function renderWorkshopPanel(main,st,draw){
  const w=ensureWorkshopState(S),panel=main.querySelector('#wsPanel'),
    actions=main.querySelector('#wsActions');
  if(!st){panel.innerHTML=`<h3>工坊資訊</h3><p class="empty">先從左側庫存選擇一顆原石上工作台。沒有原石就去市場買一塊。</p>
    <p>設備等級：${EQUIPMENT.map(e=>e.name+' Lv.'+w.equipment[e.id]).join('｜')}</p>`;
    actions.innerHTML='<button id="wsGoMarket" class="primary">去原石市場</button>';
    actions.querySelector('#wsGoMarket').onclick=()=>{tab='market';render();};
    return;}
  const wst=ensureWorkshopStone(st);
  const stageNames={'prepare':'準備','observe':'觀察中','fixed':'已固定',
    'cut-done':'已解石','polished':'已拋光','appraised':'已鑑定'};
  let html=`<h3>原石 #${esc(st.id)}</h3>
   <p>${esc(st.origin)}・${esc(st.skin)}｜${st.weightKg} kg｜${esc(st.lotType)}</p>
   <p>買入 ${fmt$(st.boughtFor||st.price)}｜階段 <b>${stageNames[wst.stage]}</b></p>
   <p class="feature">${esc(st.originFeature||'')}</p>
   <p>已知特徵：${observationNotes(st).slice(0,3).map(esc).join('；')}</p>
   ${st.prediction?`<p>先前鑑定紀錄：預判 ${esc(st.prediction.species)}・${esc(st.prediction.color)}</p>`:''}
   ${wst.prediction?`<p>工坊預判：${esc(wst.prediction.species)}・${esc(wst.prediction.color)}・裂 ${wst.prediction.cracks}・品質 ${wst.prediction.quality}</p>`:''}
   ${(()=>{const i=wsStatusInfo(st);
     return `<p class="ws-panel-status ${i.state}"><i></i><b>${esc(i.label)}</b>・${esc(i.detail)}</p>`;})()}`;
  const btns=[];
  const rerender=()=>{save();render();};
  // 動畫跑完才扣款並套用結果，中途離開等於沒做。
  // V20 手動進給：拖曳把手推進，進度驅動工坊場景（鋸片/水霧/拋光閃點）。
  // 完成進給才扣款套用；取消不扣款，設備回待機。
  const runMachine=(type,onDone)=>{
    setBusy(true,false);wsAnim={type,progress:0,zone:'idle'};wsFlash='';
    const statusEl=main.querySelector('#wsStatus');
    if(statusEl)statusEl.outerHTML=wsStatusHtml(st);
    const eqEl=main.querySelector(`[data-eq-state="${type==='cut'?'cutter':'polisher'}"]`);
    if(eqEl){eqEl.className='eq-state running';eqEl.innerHTML='<i></i>操作中';}
    renderWorkshopPanel(main,st,draw);
    const host=main.querySelector('#wsCutCtl');
    mountManualFeed(host,{kind:type,
      title:type==='cut'?'切割機・手動進給':'拋光機・手動進給',
      hint:type==='cut'
        ?'按住把手向右拖曳推進鋸片（約需累積 1400px）。穩速（120–420 px/s）切面最平整，推太快阻力大、易崩口；放開停住，可分多次拖。'
        :'按住把手向右拖曳拋光（約需累積 1400px）。穩速（120–420 px/s）光澤最均勻，推太快邊緣發霧；放開停住，可分多次拖。',
      onProgress(feed){
        wsAnim.progress=feed.progress;wsAnim.zone=feed.zone;draw();
        const fill=main.querySelector('#wsStatus .ws-status-track i');
        const pct=main.querySelector('#wsStatus .ws-status-pct');
        if(fill)fill.style.width=Math.round(feed.progress*100)+'%';
        if(pct)pct.textContent=Math.round(feed.progress*100)+'%';
      },
      onComplete(result){
        stopNoise();wsAnim=null;setBusy(false);
        wsFlash=type==='cut'?'切割完成・切面已揭曉':'拋光完成';
        if(type==='cut')sfx.cut();else sfx.done();
        onDone(result);render();
      },
      onCancel(){
        stopNoise();wsAnim=null;setBusy(false);
        toast(type==='cut'?'已取消切割，未扣款':'已取消拋光，未扣款');
        render();
      }});
    host.scrollIntoView({block:'nearest',behavior:'smooth'});
  };
  if(w.zone==='prepare'){
    html+=`<h3>A 原石準備區</h3><p>原石已上工作台，資料與庫存綁定，不會重新生成。</p>`;
    btns.push(['送往觀察鑑定區',()=>{if(wst.stage==='prepare')advanceWorkshop(st,'observe');
      w.zone='observe';rerender();},'primary']);
  }
  if(w.zone==='observe'){
    const lights=['自然光','壓燈','遠射','側光','放大'];
    html+=`<h3>B 觀察鑑定區</h3>
     <div class="row">${lights.map(l=>`<button class="chip${wst.light===l?' on':''}" data-light="${l}">${l}</button>`).join('')}</div>
     <ul class="observe">${observationByLight(st,wst.light,w.equipment.observe).notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>
     <label>旋轉原石 <input type="range" id="wsAngle" min="-180" max="180" value="${Math.round(wsAngle*57)}"></label>
     ${st.state==='rough'?`<div class="predict"><span>預判</span>
      <select id="wsPredSpecies">${SPECIES.map(x=>`<option>${x.name}</option>`).join('')}</select>
      <select id="wsPredColor">${COLORS.map(x=>`<option>${x.name}</option>`).join('')}</select>
      <label>裂 <input type="number" id="wsPredCracks" min="0" max="4" value="1"></label>
      <label>品質 <input type="number" id="wsPredQuality" min="0" max="100" value="55"></label>
      <button id="wsPredSave">記錄預判</button></div>`:'<p>已解石，不能再更改預判。</p>'}
     <p class="note">外觀只是線索，不能保證內部品質。神仙難斷寸玉。</p>`;
    btns.push(['自己打燈/擦窗（工作台）',()=>openWorkbench(st,true,'flash')]);
    btns.push([st.state==='rough'?'送往切割區固定':'前往切割區',()=>{if(wst.stage==='prepare')advanceWorkshop(st,'observe');
      if(wst.stage==='observe')advanceWorkshop(st,'fixed');
      w.zone='cut';rerender();},'primary']);
  }
  if(w.zone==='cut'){
    const fee=cutFee(w.equipment.cutter);
    html+=`<h3>C 切割加工區</h3>
     ${wst.cutRecord?`<p>切面：${esc(wst.cutRecord.face.faceNote)}｜色覆蓋 ${wst.cutRecord.face.colorCoverage}%｜穿裂 ${wst.cutRecord.face.crackHits}</p>`:''}`;
    if(wst.stage==='prepare'||wst.stage==='observe')
      btns.push(['固定原石',()=>{if(wst.stage==='prepare')advanceWorkshop(st,'observe');
        advanceWorkshop(st,'fixed');rerender();},'primary']);
    if(wst.stage==='fixed')
      btns.push([`啟動切割機・手動進給（${fmt$(fee)}）`,()=>{
        if(busy)return;
        const why=cutBlocked(S,st);if(why){toast(why);sfx.bad();return;}
        const line=wsCutLine(st);
        runMachine('cut',result=>{
          const {face}=applyCut(S,st,line,result);
          countReveal(st);wsRoll=0;wsPos=0;
          log(`工坊解石 #${st.id}：${st.species}・${st.color}，${face.faceNote}`);
          w.zone='polish';});
      },'primary']);
    if(wst.stage==='cut-done'||wst.stage==='polished'||wst.stage==='appraised')
      btns.push(['送往拋光區',()=>{w.zone='polish';rerender();},'primary']);
  }
  if(w.zone==='polish'){
    const out=polishOutcome(st,w.equipment.polisher);
    html+=`<h3>D 拋光處理區</h3>
     <p>${wst.polish.done?`已拋光，光澤 ${(wst.polish.gloss*100).toFixed(0)}%`:
       st.state==='rough'?'須先解石才能拋光':'待拋光，預估光澤 '+(out.gloss*100).toFixed(0)+'%'}</p>
     <p class="note">拋光只提升表面光澤，不會把低品質材料變成高品質翡翠。</p>`;
    if(st.state!=='rough'&&!wst.polish.done)
      btns.push([`開始拋光・手動進給（${fmt$(out.fee)}）`,()=>{
        if(busy)return;
        const why=polishBlocked(S,st);if(why){toast(why);sfx.bad();return;}
        runMachine('polish',result=>{
          const r=applyPolish(S,st,result);
          sfx.sparkle();log(`工坊拋光 #${st.id}，光澤 ${(r.gloss*100).toFixed(0)}%`);
          w.zone='appraise';});
      },'primary']);
    if(wst.polish.done)btns.push(['送往成品鑑定',()=>{w.zone='appraise';rerender();},'primary']);
  }
  if(w.zone==='appraise'){
    if(st.state==='rough'){html+=`<h3>E 成品檢查區</h3><p class="empty">尚未解石，無成品可鑑定。</p>`;}
    else{
      const r=workshopReport(st,S.marketMult);wst.report=r;
      html+=`<h3>E 成品鑑定報告</h3>
       <table class="breakdown">
        <tr><td>原石編號</td><td>#${esc(r.id)}</td></tr>
        <tr><td>原始／加工後重量</td><td>${r.originalWeight} / ${r.processedWeight} kg</td></tr>
        <tr><td>種質／透明度</td><td>${esc(r.species)}／${r.transparency}%</td></tr>
        <tr><td>種／水</td><td>${esc(r.quality.zhong)}／${esc(r.quality.waterLabel)}</td></tr>
        <tr><td>色正濃陽勻</td><td>正${r.quality.color.zheng} 濃${r.quality.color.nong} 陽${r.quality.color.yang} 勻${r.quality.color.yun}</td></tr>
        <tr><td>霧／砂／綹裂</td><td>${esc(r.quality.fogColor)}霧／${esc(r.quality.sandType)}／${esc([...new Set(r.quality.crackTypes)].join('、')||'無')}</td></tr>
        <tr><td>顏色／分布</td><td>${esc(r.color)}／${esc(r.colorDistribution)}</td></tr>
        <tr><td>裂／棉／雜質</td><td>${r.cracks}／${r.cotton}%／${r.impurities}</td></tr>
        <tr><td>加工完整度</td><td>${r.completeness}%</td></tr>
        <tr><td>品質評級</td><td>${esc(r.grade)}（${r.score}/100）</td></tr>
        ${r.treated?'<tr><td>警示</td><td>B貨酸洗注膠，非天然A貨</td></tr>':''}
        ${r.prediction?`<tr><td>預測準確率</td><td>${r.prediction.total}/100</td></tr>`:''}
        <tr><td>收藏價值評估</td><td>${fmt$(r.value)}</td></tr></table>`;
      if(wst.stage==='cut-done'||wst.stage==='polished')
        btns.push(['完成鑑定',()=>{advanceWorkshop(st,'appraised');
          S.rep+=3;log(`工坊鑑定 #${st.id}：${r.grade}`);rerender();},'primary']);
      btns.push(['放入收藏櫃',()=>collect(st)]);
      btns.push(['看買家出價/出售',()=>openReveal(st)]);
      if(!carveBlocked(S,st))btns.push(['送雕刻',()=>openCarve(st)]);
    }
  }
  panel.innerHTML=html;
  const cutCtl=main.querySelector('#wsCutCtl');     // 拉桿緊貼畫面下方，手機上才能邊拉邊看切線
  cutCtl.innerHTML=w.zone==='cut'&&st.state==='rough'?`<label>切線位置（左右） <input type="range" id="wsCutOff"${wsAnim?' disabled':''} min="-85" max="85" value="${Math.round(wsPos*100)}"></label>
     <p id="wsRatio">${wsRatioText()}</p>
     <p class="note">在工坊畫面左右拖曳，玉石以中心旋轉；紅色雷射是切割面，固定不動，只有拉桿能左右移動它。</p>`:'';
  actions.innerHTML='';
  btns.forEach(([label,fn,cls])=>{const b=document.createElement('button');
    b.textContent=label;if(cls)b.className=cls;b.onclick=fn;
    if(wsAnim)b.disabled=true; // 手動進給中鎖住其他加工按鈕
    actions.appendChild(b);});
  const back=document.createElement('button');back.textContent='返回市場';
  if(wsAnim)back.disabled=true;
  back.onclick=()=>{if(busy)return;tab='market';render();};
  actions.appendChild(back);
  panel.querySelectorAll('[data-light]').forEach(b=>b.onclick=()=>{
    if(busy)return;sfx.click();wst.light=b.dataset.light;save();render();});
  const ang=panel.querySelector('#wsAngle');
  if(ang)ang.oninput=e=>{wsAngle=e.target.value/57;draw();};
  const ps=panel.querySelector('#wsPredSave');
  if(ps)ps.onclick=()=>{
    wst.prediction={species:panel.querySelector('#wsPredSpecies').value,
      color:panel.querySelector('#wsPredColor').value,
      cracks:clamp(parseInt(panel.querySelector('#wsPredCracks').value)||0,0,4),
      quality:clamp(parseInt(panel.querySelector('#wsPredQuality').value)||0,0,100)};
    st.prediction={species:wst.prediction.species,color:wst.prediction.color};
    save();toast('預判已記錄，解石後對照');render();};
  const co=cutCtl.querySelector('#wsCutOff');
  if(co)co.oninput=e=>{if(busy)return;wsPos=e.target.value/100;draw();
    cutCtl.querySelector('#wsRatio').textContent=wsRatioText();};
  draw();
}

// Tutorial + wiring
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{
  if(busy||tab===t.dataset.tab)return;sfx.switch();wsFlash='';tab=t.dataset.tab;render();});
function syncMuteBtn(){const b=$('#muteBtn');
  b.textContent=muted?'音效：關':'音效：開';b.setAttribute('aria-pressed',muted);}
syncMuteBtn();
$('#muteBtn').onclick=()=>{muted=!muted;syncMuteBtn();
  try{localStorage.setItem('jade-game-muted',muted?'1':'0');}catch(e){}
  if(muted){stopNoise();wsAmbientSound(false);}
  else{sfx.click();wsAmbientSound(tab==='workshop');}};
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal'&&!busy){closeModal();render();}});
if(!S.seenTutorial){
  const lessons=[
    ['老周（玉商）','歡迎來到翡翠原石市場。你有 NT$100,000 本金，記住：毛料的品質在生成時就定了，開窗、切石只是逐步揭露，不會重隨機。'],
    ['老周','先看皮殼：緊湊翻沙均勻，種通常老；皮鬆粗糙，多半種嫩。'],
    ['老周','松花是皮上的綠斑，暗示有色；蟒帶隆起，下方常有色根；癬是黑斑，要防吃色與黑點。'],
    ['吳師傅（雕刻師）','手電筒要自己拿著照：貼著石面慢慢移，透綠的位置多半近色帶，透光越強水頭越好。系統不給答案，自己判斷。'],
    ['吳師傅','敲擊聽聲：清脆如磬多半完整，沉悶恐有大裂。裂多，取料就難。'],
    ['老周','擦窗要自己磨：擦多少收多少，窗口留著買家看得到。切石自己轉石頭、定切線：切中色帶大漲，切進裂紋傷料。'],
    ['吳師傅','開出玉肉後看六項：種、水、色、底、裂、可用料，滿分 100。好料送雕刻能大幅加值，但每塊只能雕一次；裂多的料容易崩口，不如直接賣。'],
    ['老周','買家各有偏好：我看種水、林小姐愛色、陳先生收精品、吳師傅看取料、阿凱壓價但給現金。議價可以談三回：開價別太離譜，說中他在意的才有用，惹火了人家當天就不收了。祝你大漲！'],
  ];
  let step=0;
  const showLesson=()=>{
    const [who,text]=lessons[step];
    openModal(`<h2>新手教學 ${step+1}/8</h2><p><b>${who}</b></p><p>${text}</p>
     <p class="note">娛樂遊戲，非真實賭石投資建議。真實賭石風險極高，請勿沉迷。</p>
     <div class="row">${step>0?'<button id="prevBtn">上一段</button>':''}
     <button id="nextBtn" class="primary">${step===7?'開始遊戲':'下一段'}</button>
     <button id="skipBtn">跳過教學</button></div>`);
    const prev=$('#prevBtn');if(prev)prev.onclick=()=>{step--;showLesson();};
    $('#nextBtn').onclick=()=>{if(step===7){S.seenTutorial=true;closeModal();render();}
      else{step++;showLesson();}};
    $('#skipBtn').onclick=()=>{S.seenTutorial=true;closeModal();render();};
  };
  showLesson();
}
render();
