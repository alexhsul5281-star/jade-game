// 開玉石 Jade Rough — 瀏覽器介面。遊戲規則在 logic.js。
import {
  hashSeed,mulberry32,clamp,fmt$,escapeHtml,SPECIES,COLORS,ensureInterior,translucencyAt,
  WINDOW_AREA_CAP,WINDOW_SPAN,strokePath,skinPath,skinAngle,skinCell,windowFee,windowEffect,appraise,tapReading,
  isRaw,cutsLeft,cutsByWeight,applySlice,sliceBlocked,sliceShare,applySettle,guessPiece,flatCuts,contents,colorFocus,rootOpen,rootId,THIN_SLICE,
  CARVE_PRODUCTS,CARVE_SIZES,CARVE_PER_FACE,carveStyle,carveQuote,carveFitLabel,carveFaces,carveScale,carveSize,carveClash,carveSpot,carveCost,carveReadings,carveGrade,QUESTS,score100,GLOSSARY,levelFromRep,levelTitle,
  observationNotes,judgePrediction,clueReview,collectionSummary,sortStones,
  EQUIPMENT,ensureWorkshopState,upgradeCost,applyUpgrade,
  ensureWorkshopStone,polishOutcome,workshopReport,applyAppraise,REPORT_FEE,REPORT_FEE_EXTRA,reportFee,sellToBuyer,hasReport,reportBlocked,wholeStone,lampDetail,masterFee,masterBlocked,applyMasterCut,
  freshState,normalizeState,refreshMarket,advanceDays,buyStone,sellStone,collectStone,
  inCollection,resaleOffer,currentOffers,haggle,haggleGreeting,buyerFarewell,haggleRange,haggleOpen,HAGGLE_TONES,HAGGLE_ROUNDS,cutFee,
  polishBlocked,applyPolish,carveBlocked,applyCarve,MARKET_FLASH_FEE,payMarketFlash,dayCost,
  FLASH_METHODS,flashReading,faceReading,skinCracks,qualityProfile,
  rolledCutLine,grantDivineStones,
  ensureBank,bankDeposit,bankWithdraw,bankFixedOpen,bankFixedClose,fixedEarlyFraction,
  creditLimit,bankCreditLoan,bankCollateralLoan,bankRepayLoan,loanOwed,bankValuation,
  collateralRatio,bankAssets,SAVINGS_RATE,FIXED_PLANS,LOAN_TERMS,
  UG_PLANS,UG_MISSIONS,ensureUnderground,undergroundUnlocked,ugUnsecuredLimit,
  ugCollateralRatio,ugOffsetRatio,ugDebtTotal,ugOwed,ugBorrow,ugRepay,ugOffsetStone,
  ugMissionProgress,ugClaimMission,ugRestructure,
  netWorthOf,buildListing,receiveMarketItem,syncRealTime,taipeiToday,
  sellableInventory,listingCategory,listingStatus,listingEstimate,
} from './logic.js?v=54';
import {createSaves,syncPlan} from './saves.js?v=54';
import {CARVE_ART} from './carve-art.js?v=54';
import {carvePicture,carvedColors,carveShape} from './carve3d.js?v=54';

const $=s=>document.querySelector(s);
const esc=escapeHtml;
// 存檔歸屬：沒登入是這台裝置的訪客，登入後換成那個帳號自己的存檔（規則在 saves.js）
const SESSION_KEY='sb-fgozxzrokvinexvcsdap-auth-token',saves=createSaves(localStorage);
// 瀏覽器裡記著的登入：連線前先拿來認人、畫頭像，也用來決定要不要一進站就連線
function savedUser(){try{return JSON.parse(localStorage.getItem(SESSION_KEY))?.user||null;}catch(e){return null;}}
let owner=saves.who(),frozen=false,quiet=false,onSaved=()=>{};      // frozen：正要換存檔重新載入，不能再寫
if(owner&&!savedUser()){try{saves.leave(owner);}catch(e){}owner='';}   // 登入已經不在了，換回訪客
try{localStorage.removeItem('jade-game-v1');}catch(e){}
let rng=mulberry32(hashSeed('jade'+Date.now()));
let audioCtx=null,muted=false,masterGain=null,noiseBuf=null;
try{muted=localStorage.getItem('jade-game-muted')==='1';}catch(e){}
// 所有音效走同一個 master gain：音量克制、靜音一處控制。
function ensureAudio(ignoreMute=false){
  if(muted&&!ignoreMute)return null;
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

// ---- V24 背景音樂：真實音檔 bgm.mp3（AI 生成中式氛圍曲，授權見 MUSIC_LICENSE.md）----
// 不再程序合成。音檔已正規化至約 -23 LUFS，播放音量再壓低，寧小勿大。
const BGM_VOLUME=0.55;
let musicOn=true,bgm=null,bgmDuck=1,bgmFade=null;
try{musicOn=localStorage.getItem('jade-game-music')!=='0';}catch(e){}
function ensureBgm(){
  if(!bgm){bgm=new Audio('bgm.mp3?v=45');bgm.loop=true;bgm.preload='auto';bgm.volume=0;}
  return bgm;
}
function fadeBgmTo(target,ms=600){
  const a=ensureBgm();clearInterval(bgmFade);
  const from=a.volume,t0=Date.now();
  bgmFade=setInterval(()=>{const t=Math.min(1,(Date.now()-t0)/ms);
    a.volume=Math.max(0,Math.min(1,from+(target-from)*t));
    if(t>=1)clearInterval(bgmFade);},40);
}
function startMusic(){
  if(!musicOn||document.hidden)return;
  const a=ensureBgm();
  a.play().then(()=>fadeBgmTo(BGM_VOLUME*bgmDuck,900)).catch(()=>{});
}
function stopMusic(){if(bgm){fadeBgmTo(0,350);setTimeout(()=>{if(!musicOn&&bgm)bgm.pause();},400);}}
function duckMusic(kind){bgmDuck={saw:0.15,polish:0.3,rub:0.5}[kind]??1;
  if(bgm&&!bgm.paused)fadeBgmTo(BGM_VOLUME*bgmDuck,250);}
function unduckMusic(){bgmDuck=1;if(bgm&&!bgm.paused)fadeBgmTo(BGM_VOLUME,700);}
function musicFlourishPlay(){sfx.sparkle();}
// 首次點擊/觸控/按鍵後才啟動（瀏覽器 autoplay 政策），不報錯。
['pointerdown','touchstart','keydown'].forEach(ev=>
  window.addEventListener(ev,()=>startMusic(),{once:true,passive:true}));
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(bgm)bgm.pause();}
  else startMusic();
});

const bootClean=!!owner&&saves.clean(owner);let bootText='';   // 進站結算會改到存檔，那不算玩家玩過
function loadState(){
  try{return normalizeState(JSON.parse(saves.raw(owner)));}
  catch(e){console.error('存檔讀取失敗，改用新進度',e);return freshState();}
}
let S=loadState();
// V31 真實時間制：開啟遊戲先依現實日期補結算（跨日換市場、銀行/暗金會逐日結算）。
const bootSync=syncRealTime(S,rng);
if(!S.market.length)refreshMarket(S,rng,true);
let saveFailed=false;
function save(){
  if(frozen||quiet)return;
  try{saves.write(owner,JSON.stringify(S));saveFailed=false;onSaved();}
  catch(e){
    // 空間不足：抽稀擦窗筆跡、裁紀錄後重試一次，保住進度。
    for(const st of [...S.inventory,...S.collection])
      if(st.windowStrokes&&st.windowStrokes.length>60)
        st.windowStrokes=st.windowStrokes.filter((_,i)=>i%4===0);
    S.log=S.log.slice(0,10);S.records=S.records.slice(0,20);
    try{saves.write(owner,JSON.stringify(S));saveFailed=false;onSaved();
      toast('存檔空間不足，已自動精簡筆跡紀錄');}
    catch(e2){if(!saveFailed){saveFailed=true;
      toast('⚠ 存檔失敗：瀏覽器空間不足或禁止儲存，目前進度不會保留');}}
  }
}
function log(msg){S.log.unshift(`第${S.day}天：${msg}`);S.log=S.log.slice(0,30)}
// 切割、拋光動畫進行中鎖住操作，避免重複扣款或切換到其他石頭。
let busy=false;
function setBusy(on){busy=on;document.body.classList.toggle('is-busy',on);['.tabs','#subTabs','#setBtn','#account','#main','#modal'].forEach(s=>{$(s).inert=on;});}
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
  const {revealed=0,split=0,angle=0,flash=null,magnifier=null,cutLine=null,saw=null,roll=0,fit=true}=opts;
  ensureInterior(stone);
  const ctx=cv.getContext('2d'),geo=stoneGeometry(cv,stone,angle);
  ctx.clearRect(0,0,geo.W,geo.H);
  // ground shadow
  ctx.fillStyle='rgba(0,0,0,.5)';ctx.beginPath();
  ctx.ellipse(geo.cx,geo.cy+geo.ry*1.08,geo.rx*1.02,geo.ry*0.24,0,0,7);ctx.fill();
  ctx.save();                                     // roll：玉石（連同切線）順時針轉
  ctx.translate(geo.cx,geo.cy);ctx.rotate(roll);ctx.translate(-geo.cx,-geo.cy);
  const pts=shapePoints(stone,geo);
  // 切過的石塊：只留下沒被切掉的部分，fit 時移到中間並稍微放大
  const cuts=flatCuts(stone).map(c=>({...c,at:([x,y])=>(c.nx*(x-geo.cx)/geo.rx+c.ny*(y-geo.cy)/geo.ry-c.off)*c.side}));
  let left=pts;
  for(const c of cuts){const next=[];
    left.forEach((p,i)=>{const q=left[(i+1)%left.length],u=c.at(p),v=c.at(q);if(u>=0)next.push(p);
      if((u<0)!==(v<0)){const t=u/(u-v);next.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}});
    left=next;}
  ctx.save();
  if(cuts.length&&left.length>2){
    const xs=left.map(p=>p[0]),ys=left.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    if(fit){const k=Math.min(1.35,geo.rx*2/(x1-x0),geo.ry*2/(y1-y0));
      ctx.translate(geo.cx,geo.cy);ctx.scale(k,k);ctx.translate(-(x0+x1)/2,-(y0+y1)/2);}
    for(const c of cuts){const X=geo.cx+c.nx*c.off*geo.rx,Y=geo.cy+c.ny*c.off*geo.ry,big=geo.W+geo.H;
      let ex=-c.ny*geo.rx,ey=c.nx*geo.ry;const l=Math.hypot(ex,ey);ex/=l;ey/=l;   // 切邊方向
      const s=c.at([X-ey,Y+ex])>0?1:-1,ix=-ey*s,iy=ex*s;                          // 往石塊內的方向
      ctx.beginPath();ctx.moveTo(X-ex*big,Y-ey*big);ctx.lineTo(X+ex*big,Y+ey*big);
      ctx.lineTo(X+ex*big+ix*big,Y+ey*big+iy*big);ctx.lineTo(X-ex*big+ix*big,Y-ey*big+iy*big);ctx.closePath();ctx.clip();}
  }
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
  if(topLayer)for(const c of cuts){                // 皮殼還在：沿切邊露出一片斜看的切面
    const edge=left.filter(p=>Math.abs(c.at(p))<1e-6);if(edge.length<2)continue;
    const [a,b]=[edge[0],edge[edge.length-1]],len=Math.hypot(b[0]-a[0],b[1]-a[1])/2;
    ctx.save();traceShape(ctx,pts);ctx.clip();
    ctx.beginPath();ctx.ellipse((a[0]+b[0])/2,(a[1]+b[1])/2,len,len*0.3,Math.atan2(b[1]-a[1],b[0]-a[0]),0,7);
    ctx.save();ctx.clip();ctx.drawImage(interiorLayer,0,0);ctx.restore();
    ctx.strokeStyle='rgba(0,0,0,.45)';ctx.lineWidth=2;ctx.stroke();ctx.restore();}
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
  ctx.restore();
}

const pieceName=st=>st.piece?`${esc(st.origin)}・${esc(st.skin)}切塊`:`${esc(st.origin)}・${esc(st.skin)}`;
const guessText=st=>{const g=guessPiece(st,S.marketMult);return `${fmt$(g.low)}～${fmt$(g.high)}`;};
function windowLabel(stone){
  if(!(stone.windowArea>0.008))return '未開窗・自己看皮判斷';
  const we=windowEffect(stone);
  const pct=Math.round((we.premium-1)*100);
  return `已擦窗 ${(stone.windowArea*100).toFixed(1)}%・窗口表現：${we.grade}`+
    (pct>0?`・溢價約 +${pct}%`:pct<0?`・折價約 ${pct}%`:'')+'（只代表局部）';
}
// 五個大分頁，底下再分子分頁；tab 一律是子分頁的代號，從哪裡跳過去都會亮對位置
const GROUPS={market:[['market','原石市場']],stones:[['inventory','庫存'],['collection','收藏櫃']],workshop:[['bench','解石'],['craft','加工'],['gear','器材']],
  money:[['bank','銀行'],['underground','市場後巷']],more:[['quests','任務'],['glossary','術語庫'],['online','聯機'],['stats','統計']]};
const groupOf=id=>Object.keys(GROUPS).find(g=>GROUPS[g].some(x=>x[0]===id));
const lastSub={};                                // 每個大分頁上次停在哪個子分頁
const dailyReady=()=>(S.stats.openedToday||0)>=3&&!S.stats.dailyClaimed;
let tab='market',lastRenderedTab=null;
function goTab(id){if(busy||tab===id)return;sfx.switch();tab=id;render();}
function renderTabs(){
  const group=groupOf(tab),subs=GROUPS[group],bar=$('#subTabs'),ready=dailyReady();lastSub[group]=tab;
  document.querySelectorAll('.tab').forEach(t=>{const on=t.dataset.group===group;t.classList.toggle('on',on);
    if(on)t.setAttribute('aria-current','page');else t.removeAttribute('aria-current');t.classList.toggle('dot',t.dataset.group==='more'&&ready);});
  const count={inventory:S.inventory.length,collection:S.collection.length,bench:partStones().length+roughStones().length,craft:craftStones().length};
  bar.hidden=subs.length<2;
  bar.innerHTML=subs.length<2?'':subs.map(([id,name])=>`<button type="button" class="subtab${id===tab?' on':''}${id==='quests'&&ready?' dot':''}" aria-pressed="${id===tab}" data-tab="${id}">${name}${count[id]?` <small>${count[id]}</small>`:''}</button>`).join('');
  bar.querySelectorAll('button').forEach(b=>b.onclick=()=>goTab(b.dataset.tab));
  document.body.classList.toggle('has-subs',subs.length>1);
  $('#event').hidden=!['market','stones'].includes(group);      // 行情只在買賣的地方提
}
function render(){
  if(tab==='quests')checkQuests();               // 已經達標的先結算，不會卡在「7/7」
  $('#money').textContent=fmt$(S.money);
  $('#rep').innerHTML=`<i>${esc(levelTitle(S.rep))}｜</i>聲望 ${S.rep}<i>｜Lv.${levelFromRep(S.rep)}</i>`;
  $('#day').innerHTML=`第 ${S.day} 天<i>（${taipeiToday().slice(5).replace('-','/')}）</i>`;
  $('#event').textContent=`市場：${S.event}（行情 ×${S.marketMult}）`;
  renderTabs();
  const main=$('#main');main.innerHTML='';
  if(tab==='market')renderMarket(main);
  if(tab==='inventory')renderInventory(main);
  if(tab==='bench')renderBench(main);
  if(tab==='craft')renderCraft(main);
  if(tab==='gear')renderGear(main);
  if(tab==='collection')renderCollection(main);
  if(tab==='quests')renderQuests(main);
  if(tab==='glossary')renderGlossary(main);
  if(tab==='bank')renderBank(main);
  if(tab==='underground')renderUnderground(main);
  if(tab==='stats')renderStats(main);
  if(tab==='online')renderOnline(main);
  if(lastRenderedTab!==tab){if(lastRenderedTab)scrollTo({top:0,behavior:'instant'});lastRenderedTab=tab;
    main.classList.remove('tab-enter');void main.offsetWidth;main.classList.add('tab-enter');}
  save();
}
// 清單封面：用 3D 模型拍一張去背的圖。石頭的樣子沒變就沿用；快捲到畫面時才拍，一次一顆，
// 打開石頭時先讓路。不能用 3D 時改畫平面圖。
const COVER={w:480,h:352},covers=new Map(),lastCover=new Map(),coverJobs=new Map();
let coverBusy=false,coverFlat=Boolean(navigator.connection&&navigator.connection.saveData);
const coverKey=st=>JSON.stringify([st.id,st.shapeSeed,st.skin,st.aspect,st.state,st.revealed,st.piece,st.cutLine,st.windowStrokes,
  st.interior,st.hints,st.traits,st.form,st.hue,st.sat,st.water,st.cotton,st.blackSpots,st.carved&&[st.carved.style,st.carved.tint,st.carved.from],st.divine,st.divineKind,
  st.workshop&&st.workshop.polish&&st.workshop.polish.gloss]);
const coverEye=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(list=>{
  for(const e of list){const job=coverJobs.get(e.target);if(job)job.near=e.isIntersecting;}
  runCovers();},{rootMargin:'300px'});
function paintCover(cv,img){const g=cv.getContext('2d');g.clearRect(0,0,cv.width,cv.height);g.drawImage(img,0,0);}
function drawThumb(cv,st){
  cv.width=COVER.w;cv.height=COVER.h;ensureInterior(st);
  const key=coverKey(st),hit=covers.get(key);
  if(hit){paintCover(cv,hit);return;}
  if(coverFlat){drawFlat(cv,st);return;}
  const old=lastCover.get(st.id);if(old)paintCover(cv,old);      // 剛擦過窗或切過：新封面拍好前先用舊的
  coverJobs.set(cv,{st,key,near:!coverEye,fresh:!old});
  if(coverEye)coverEye.observe(cv);else setTimeout(runCovers,0);
}
function dropCoverJob(cv){coverJobs.delete(cv);if(coverEye)coverEye.unobserve(cv);}
function nextCover(){
  const modal=$('#modal'),open=modal.classList.contains('open');
  for(const cv of coverJobs.keys())if(!cv.isConnected)dropCoverJob(cv);
  if(mounting)return null;
  for(const [cv,job] of coverJobs)if(job.near&&(!open||modal.contains(cv)))return job;
  return null;
}
async function runCovers(){
  if(coverBusy)return;
  coverBusy=true;
  try{
    for(let job;(job=nextCover());){
      const {st,key}=job,id=mount3D;let img=null;
      try{
        const mod=await import('./render3d.js?v=54');
        if(!await mod.warmStage())coverFlat=true;
        else img=await mod.mountStone3D(null,st,{cover:COVER,mode:'rotate',revealed:st.piece?0:st.revealed,split:!st.piece&&st.revealed?1:0,
          cutLine:st.cutLine||null,polish:st.workshop&&st.workshop.polish?st.workshop.polish.gloss:0,wanted:()=>id===mount3D});
        if(!img&&!coverFlat&&id===mount3D)throw new Error('封面沒有拍成');
      }catch(e){if(id!==mount3D)continue;             // 有人打開或關上石頭，晚點再拍
        console.warn('3D 封面失敗，改用平面圖',e);img=document.createElement('canvas');img.width=COVER.w;img.height=COVER.h;
        drawFlat(img,st);}
      if(coverFlat){for(const [cv,j] of [...coverJobs]){drawFlat(cv,j.st);dropCoverJob(cv);}return;}
      if(!img)continue;
      covers.set(key,img);lastCover.delete(st.id);lastCover.set(st.id,img);
      for(const m of [covers,lastCover])while(m.size>60)m.delete(m.keys().next().value);
      for(const [cv,j] of [...coverJobs])if(j.key===key){paintCover(cv,img);if(j.fresh)cv.classList.add('cover-in');dropCoverJob(cv);}
    }
  }finally{coverBusy=false;}
}
const kgText=kg=>kg<1?`${Math.max(1,Math.round(kg*1000))} 克`:`${Math.round(kg*100)/100} kg`;
const coverText=v=>v<0.001?'不到 0.1%':`${(v*100).toFixed(1)}%`;   // 瑕疵佔成品表面多少
const cmText=size=>size.map(v=>v.toFixed(1)).join(' × ')+' 公分';
// 不能用 3D 時的圖：成品照樣由立體模型算出光影
function drawFlat(cv,st){
  if(!st.carved){drawStone(cv,st,{revealed:st.revealed});return;}
  carveShape(st.carved.style).then(shape=>{const g=cv.getContext('2d'),s=Math.min(cv.width,cv.height)*0.94;g.clearRect(0,0,cv.width,cv.height);
    g.drawImage(carvePicture(shape,carvedColors(st,shape)),(cv.width-s)/2,(cv.height-s)/2,s,s);});
}
// 市場的石頭卡。手機上只留場口、重量、價格，整張卡都是「鑑定」按鈕，進去才買
function stoneCard(stone){
  const el=document.createElement('article');el.className='card';
  el.innerHTML=`<div class="stage"><canvas width="300" height="220"></canvas>
    <span class="lot-badge">${esc(stone.lotType||'蒙頭料')}</span>
    <span class="tier-badge">${esc(stone.priceTier||'')}</span></div>
    <h3>${pieceName(stone)}</h3>
    <p class="feature">${esc(stone.originFeature||'')}</p>
    <p>${stone.weightKg} kg<span class="more">｜${esc(stone.risk)}｜約 ${fmt$(Math.round((stone.price||0)/stone.weightKg))}/kg</span></p>
    <p class="judge">${esc(windowLabel(stone))}</p>
    <p class="price">${fmt$(stone.price)}</p>
    <div class="row"><button type="button" class="look" aria-label="鑑定 ${pieceName(stone)}，${fmt$(stone.price)}">鑑定</button><button type="button" class="primary">買下 ${fmt$(stone.price)}</button></div>`;
  drawThumb(el.querySelector('canvas'),stone);
  el.querySelector('.look').onclick=()=>openInspect(stone);
  el.querySelector('.primary').onclick=()=>buy(stone);
  return el;
}
// 頁首：標題、一小段現況，長說明收在「？」裡
function pageHead(main,title,status,tip){
  const head=document.createElement('div');head.className='head';
  head.innerHTML=`<h2>${title}</h2><span class="day-note">${status}</span>
    <details class="tip"><summary aria-label="說明">？</summary><p>${tip}</p></details>`;
  main.appendChild(head);
}
document.addEventListener('click',e=>document.querySelectorAll('.tip[open]').forEach(d=>{if(!d.contains(e.target))d.open=false;}));
// 篩選和排序：手機上收成一個按鈕，選完自動收起來
let filterOpen=false;
function filterBar(main,{options,value,pick,sorts,sort,resort}){
  const bar=document.createElement('div');bar.className='filterbar'+(filterOpen?' open':'');
  bar.innerHTML=`<button type="button" class="filter-toggle${value!=='全部'?' on':''}" aria-expanded="${filterOpen}">篩選${value!=='全部'?'：'+esc(value):''}</button>
    <div class="chips">${options.map(f=>`<button type="button" class="chip${value===f?' on':''}" aria-pressed="${value===f}" data-f="${esc(f)}">${esc(f)}</button>`).join('')}</div>
    ${sorts?`<select aria-label="排序">${sorts.map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select>`:''}`;
  main.appendChild(bar);
  bar.querySelector('.filter-toggle').onclick=e=>{sfx.click();filterOpen=bar.classList.toggle('open');e.currentTarget.setAttribute('aria-expanded',filterOpen);};
  bar.querySelectorAll('.chip').forEach(x=>x.onclick=()=>{sfx.click();filterOpen=false;pick(x.dataset.f);render();});
  const sel=bar.querySelector('select');if(sel){sel.value=sort;sel.onchange=()=>{resort(sel.value);render();};}
}
let marketFilter='全部',marketSort='default';
function renderMarket(main){
  pageHead(main,'原石市場',`本批已售 ${9-S.market.length}/9`,
    `買到剩 2 顆就換新一批。天數跟現實走：明天 00:00 進入第 ${S.day+1} 天，市場換新一批，銀行和暗金會自動結算，倉儲費 ${fmt$(dayCost(S,1))}/日。`);
  filterBar(main,{options:['全部','蒙頭料','半明料','明料','入門','進階','高級','傳奇'],value:marketFilter,pick:f=>{marketFilter=f;},
    sorts:[['default','預設排序'],['priceAsc','價格低→高'],['priceDesc','價格高→低'],['weight','重量大→小']],sort:marketSort,resort:v=>{marketSort=v;}});
  let list=S.market.filter(st=>marketFilter==='全部'||st.lotType===marketFilter||st.priceTier===marketFilter);
  if(marketSort==='priceAsc')list=[...list].sort((a,b)=>a.price-b.price);
  if(marketSort==='priceDesc')list=[...list].sort((a,b)=>b.price-a.price);
  if(marketSort==='weight')list=[...list].sort((a,b)=>b.weightKg-a.weightKg);
  const grid=document.createElement('div');grid.className='grid market-grid';main.appendChild(grid);
  if(!list.length)grid.innerHTML='<p class="empty">此分類目前無貨，買完這批或明天換新一批。</p>';
  list.forEach(st=>grid.appendChild(stoneCard(st)));
}
function buy(st){
  const r=buyStone(S,st,rng);if(!r.ok){toast(r.reason);sfx.bad();return;}
  log(`買入 ${st.origin} ${st.weightKg}kg，${fmt$(st.price)}`);
  if(r.restocked)log('這批買得差不多了，市場換上新一批');
  sfx.coin();toast(r.restocked?'已買入，市場已換新一批':'已買入，到「庫存」點開它');
  checkQuests();tab='inventory';render();
}
// 庫存和收藏櫃共用的清單列：整列可點，打開後在同一頁處理
const zhongOf=st=>qualityProfile(st).zhong;               // 跟估價頁同一套種名
const kindOf=st=>st.state==='rough'?'未切':st.state==='part'?'切到一半':st.carved?'雕刻品':'玉料';
const pledgeTab=st=>String(st.pledged).startsWith('ug:')?'underground':'bank';
function openStone(st){
  if(st.pledged)goTab(pledgeTab(st));
  else if(st.state==='rough')openInspect(st,true);
  else if(st.state==='part')openWorkbench(st,true,'cut');
  else openReveal(st);
}
function stoneItem(st){
  const el=document.createElement('button');el.type='button';el.className='item';
  const raw=isRaw(st),name=st.carved?`${esc(st.carvedAs||'雕刻品')}・${esc(zhongOf(st))}`:pieceName(st);
  const info=st.state==='rough'?`${st.weightKg} kg・可切 ${cutsLeft(st)} 刀`:st.state==='part'?`${st.weightKg} kg・還能切 ${cutsLeft(st)} 刀`
    :st.carved?`${esc(st.color)}・${kgText(st.weightKg)}・今日行情 ×${st.carved.quote.toFixed(2)}`:`${esc(zhongOf(st))}・${esc(st.color)}・${st.weightKg} kg`;
  const worth=st.divine&&!raw?'無價':st.state==='rough'?`買入 ${fmt$(st.boughtFor||st.price)}`:st.state==='part'?`約 ${guessText(st)}`:`估價 ${fmt$(appraise(st,S.marketMult).total)}`;
  el.innerHTML=`<canvas width="300" height="220" aria-hidden="true"></canvas>
    <span class="item-text"><b>${name}</b><small><em>${st.pledged?(pledgeTab(st)==='bank'?'抵押中・銀行保管':'抵押中・暗金會保管'):kindOf(st)}</em>${info}</small><strong>${worth}</strong></span>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>`;
  drawThumb(el.querySelector('canvas'),st);
  el.onclick=()=>openStone(st);
  return el;
}
function itemList(main,stones){
  const list=document.createElement('div');list.className='item-list';stones.forEach(st=>list.appendChild(stoneItem(st)));main.appendChild(list);
}
let invFilter='全部';
function renderInventory(main){
  main.innerHTML='<h2>庫存</h2>';
  if(!S.inventory.length){main.innerHTML+='<p class="empty">還沒有原石，先去市場挑一塊。</p>';return;}
  const kinds=['未切','切到一半','玉料','雕刻品'].filter(k=>S.inventory.some(st=>kindOf(st)===k));
  if(!kinds.includes(invFilter))invFilter='全部';
  if(kinds.length>1)filterBar(main,{options:['全部',...kinds],value:invFilter,pick:f=>{invFilter=f;}});
  itemList(main,S.inventory.filter(st=>invFilter==='全部'||kindOf(st)===invFilter));
}
function resell(st){
  const offer=resaleOffer(st,rng);save();
  const we=windowEffect(st);
  const winTxt=st.windowArea>0.008
    ?`窗口表現${we.grade}，溢價約 ${we.premium>=1?'+':''}${Math.round((we.premium-1)*100)}%（買家只認八成半，窗口只代表局部，神仙難斷寸玉）。`:'';
  if(confirm(`${winTxt}有買家願以 ${fmt$(offer)} 收購這塊未開原石，賣嗎？`)&&sellStone(S,st,offer)){
    S.stats.totalProfit+=offer-st.boughtFor;
    log(`轉賣原石 ${fmt$(offer)}`);toast(`已轉賣，收入 ${fmt$(offer)}`);stopNoise();closeModal();sfx.coin();checkQuests();render();}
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
   <span>鎮櫃之寶 <b>${sum.best?esc(zhongOf(sum.best))+'・'+esc(sum.best.color):''}</b> ${Number.isFinite(sum.bestVal)?fmt$(sum.bestVal):'無價'}</span>${sum.pricelessCount?`<span>無價神石 <b>${sum.pricelessCount}</b> 顆</span>`:''}`;
  main.appendChild(info);
  const species=['全部',...new Set(S.collection.map(zhongOf))];
  if(!species.includes(collFilter))collFilter='全部';
  filterBar(main,{options:species,value:collFilter,pick:f=>{collFilter=f;},
    sorts:[['value','價值高→低'],['weight','重量大→小']],sort:collSort,resort:v=>{collSort=v;}});
  itemList(main,sortStones(S.collection.filter(st=>collFilter==='全部'||zhongOf(st)===collFilter),collSort,S.marketMult));
}
// 收合區塊：標題旁直接寫關鍵數字；開或關會記住，重畫時不變
const secOpen={};
const sec=(id,title,value='',open=false,cls='bank-sec')=>`<details class="${cls} sec" data-sec="${id}"${(secOpen[id]??open)?' open':''}><summary><h3>${title}</h3><span>${value}</span></summary>`;
const rule=text=>`<details class="rule"><summary>規則</summary><p>${text}</p></details>`;
function wireSecs(root){
  root.querySelectorAll('.sec>summary').forEach(s=>s.addEventListener('click',()=>{const d=s.parentElement;secOpen[d.dataset.sec]=!d.open;}));
}
function renderQuests(main){
  const now=q=>Math.max(0,Math.min(q.need,q.at(S))),num=(q,v)=>q.need>=10000?fmt$(v):v;
  const todo=QUESTS.filter(q=>!S.doneQuests.includes(q.id)).sort((a,b)=>now(b)/b.need-now(a)/a.need),done=QUESTS.filter(q=>S.doneQuests.includes(q.id));
  const bar=(v,max,text)=>`<div class="quest-bar"><div class="bar"><i style="width:${Math.round(v/max*100)}%"></i></div><small>${text}</small></div>`;
  const card=q=>`<div class="quest"><b>${q.name}</b><em>${fmt$(q.reward)}</em><span>${q.cat}・${q.desc}</span>
     ${bar(now(q),q.need,`${num(q,now(q))} / ${num(q,q.need)}`)}</div>`;
  const prog=Math.min(3,S.stats.openedToday||0),claimed=S.stats.dailyClaimed;
  pageHead(main,'任務',`已完成 ${done.length}/${QUESTS.length}`,'達成條件就自動完成，獎金直接入帳，另加聲望 10。每日挑戰要自己按「領取獎勵」，每天重新開始。');
  const box=document.createElement('div');
  box.innerHTML=`<div class="quest daily"><b>每日挑戰・今天開石 3 塊</b><em>${claimed?'已領取':'NT$3,000'}</em>
     ${dailyReady()?'<button type="button" id="claimDaily" class="primary">領取獎勵</button>':bar(prog,3,`${prog}/3`)}</div>
   <h3>最接近完成</h3><div class="quest-list">${todo.slice(0,6).map(card).join('')||'<p class="empty">全部完成了。</p>'}</div>
   ${todo.length>6?sec('questRest','其他任務',`${todo.length-6} 項`,false,'plain-sec')+`<div class="quest-list">${todo.slice(6).map(card).join('')}</div></details>`:''}
   ${done.length?sec('questDone','已完成',`${done.length} 項`,false,'plain-sec')+`<div class="quest-list">${done.map(q=>`<div class="quest done"><b>${q.name}</b><em>${fmt$(q.reward)}</em><span>${q.cat}・${q.desc}</span></div>`).join('')}</div></details>`:''}`;
  main.appendChild(box);wireSecs(box);
  const claim=box.querySelector('#claimDaily');
  if(claim)claim.onclick=()=>{S.stats.dailyClaimed=true;S.money+=3000;sfx.coin();toast('每日挑戰獎勵 NT$3,000 入帳');render();};
}
function renderGlossary(main){
  main.innerHTML=`<h2>翡翠術語庫</h2><input id="termFind" class="term-find" type="search" placeholder="搜尋術語，例如：裂、打燈" aria-label="搜尋術語"><div class="glossary"></div>`;
  const list=main.querySelector('.glossary'),find=main.querySelector('#termFind'),wide=matchMedia('(min-width:900px)').matches;
  const show=()=>{const key=find.value.trim(),hit=GLOSSARY.filter(([a,b])=>(a+b).includes(key)).sort((x,y)=>key?y[0].includes(key)-x[0].includes(key):0);
    list.innerHTML=hit.map(([a,b])=>`<details class="term"${key||wide?' open':''}><summary>${a}</summary><p>${b}</p></details>`).join('')||'<p class="empty">找不到這個術語，換個字試試。</p>';};
  find.oninput=show;show();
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
   ${sec('recReport','鑑定紀錄',`${Math.min(12,S.records.length)} 筆`,true,'plain-sec')}<ul class="log">${S.records.slice(0,12).map(r=>`<li>${esc(typeof r==='string'?r:JSON.stringify(r))}</li>`).join('')||'<li>解石後在此對照預判與實際</li>'}</ul></details>
   ${sec('recLog','買賣與操作紀錄',`${S.log.length} 筆`,false,'plain-sec')}<ul class="log">${S.log.map(l=>`<li>${esc(l)}</li>`).join('')||'<li>尚無紀錄</li>'}</ul></details>
   ${sec('reset','重置與測試','',false,'plain-sec')}<div class="row">
   <button id="reset">重置遊戲</button>
   <button id="devtest">內部測試</button></div></details>`;wireSecs(main);
  // 內部測試入口：密碼只存 SHA-256 雜湊，不寫明文。
  main.querySelector('#devtest').onclick=async()=>{
    const pw=prompt('輸入內部測試密碼');if(pw===null)return;
    try{
      const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(pw));
      const hex=[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
      if(hex==='a0eda07c62c9f669d7215fe604da786cac90337bf1d5cd0b8792a4ae541ce52d'){
        const added=grantDivineStones(S,rng);S.money=999999999;log('內部測試：資金補滿，神石入庫');
        toast(added?'內部測試模式：資金補滿，神石已放入收藏庫':'內部測試模式：資金補滿');
        if(confirm('內部測試：跳到下一天？（模擬跨現實日結算）')){
          const c=advanceDays(S,1,rng);log(`內部測試跳日，倉儲 ${fmt$(c)}`);
          (S.bankEvents||[]).forEach(e=>{log(e);toast(e);});checkQuests();}
        render();
      }else toast('密碼錯誤');
    }catch(e){toast('此瀏覽器不支援密碼驗證');}};
  main.querySelector('#reset').onclick=()=>{if(confirm(owner?'確定重置所有進度？雲端的存檔也會一起重置。':'確定重置所有進度？')){
    S=freshState();syncRealTime(S,rng);render();}};
}
function checkQuests(){
  QUESTS.forEach(q=>{if(!S.doneQuests.includes(q.id)&&q.check(S)){
    S.doneQuests.push(q.id);S.money+=q.reward;S.rep+=10;
    toast(`任務完成：${q.name}，獎勵 ${fmt$(q.reward)}`);sfx.sparkle();}});
}
let toastTimer=null;
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2600);}
let active3D=null,mount3D=0,mounting=0;
function dispose3D(){mount3D++;if(active3D){try{active3D.dispose();}catch(e){}active3D=null;}}
// 3D 鑑定台：動態載入 render3d（Three.js CDN）；失敗回傳 null，維持 2D。
async function tryMount3D(container,stone,opts,onReady){
  const id=mount3D,wanted=()=>id===mount3D&&container.isConnected;   // 版面關掉或換了一顆，做到一半的就停下
  mounting++;
  // 等 3D 的時候先擺封面那張圖；平面圖藏著，3D 真的不能用時才拿出來
  const wrap=container.parentElement,pic=covers.get(coverKey(stone))||lastCover.get(stone.id);
  if(!coverFlat){wrap.classList.add('loading3d');
    if(pic){const wait=document.createElement('canvas');wait.className='cover-wait';wait.width=COVER.w;wait.height=COVER.h;paintCover(wait,pic);container.appendChild(wait);}}
  const ready=()=>{wrap.classList.remove('loading3d');const w=container.querySelector('.cover-wait');if(w)w.remove();};
  try{
    const mod=await import('./render3d.js?v=54');
    if(!wanted())return null;
    const ctl=await mod.mountStone3D(container,stone,{...opts,wanted});
    if(!ctl)return null;
    if(!wanted()){ctl.dispose();return null;}
    active3D=ctl;if(onReady)onReady(ctl);ready();return ctl;
  }catch(e){console.warn('3D 載入失敗，降級 2D',e);return null;}
  finally{ready();mounting--;runCovers();}
}
// 玉石版面共用骨架：左邊看石頭和操作，右邊是資訊，底部固定放主要按鈕；手機依序往下排
const metaList=items=>items.filter(Boolean).map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
function openSheet({title,meta=[],left,side,actions='',cls=''}){
  openModal(`<header class="sheet-head"><h2>${title}</h2><dl class="meta">${metaList(meta)}</dl>
    <button type="button" id="closeBtn" class="sheet-close" aria-label="關閉"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
   <div class="sheet-body"><div class="sheet-left">${left}</div>
    <div class="sheet-side"><div class="sheet-scroll">${side}</div>${actions.trim()?`<div class="sheet-foot">${actions}</div>`:''}</div></div>`,'sheet '+cls);
}
const statusBar=id=>`<div id="${id}" class="wb-status" role="status" aria-live="polite" hidden>
     <span class="wb-status-dot"></span><span class="wb-status-label"></span>
     <span class="wb-status-track"><i></i></span><span class="wb-status-pct"></span></div>`;
function openModal(html,cls=''){dispose3D();const card=$('#modalBody');card.className=`modal-card ${cls}`.trim();card.innerHTML=html;
  const m=$('#modal');m.classList.add('open');m.setAttribute('aria-hidden','false');m.scrollTop=0;
  card.classList.remove('modal-enter');void card.offsetWidth;card.classList.add('modal-enter');}
function closeModal(){dispose3D();const m=$('#modal');
  m.classList.remove('open');m.setAttribute('aria-hidden','true');runCovers();}

// ---- v2 interactive workbench: rotate / flashlight / magnifier / tap / window / cut ----
let noiseNode=null;
// 設備聲分層（克制音量）：切割＝鋸片帶通＋冷卻水高頻＋馬達低頻；
// 拋光＝柔和摩擦＋低鳴；擦窗＝磨頭摩擦（帶緩慢起伏）。
function startNoise(kind){
  duckMusic(kind); // 機床聲響起，音樂自動壓低
  if(muted||noiseNode)return;
  const ctx=ensureAudio();if(!ctx)return;
  try{
    const layers={
      saw:[['bandpass',850,0.042,2.2],['highpass',3800,0.016,0.7],['lowpass',240,0.03,0.6]],
      polish:[['bandpass',2300,0.015,1],['highpass',5400,0.007,0.7]],
      rub:[['bandpass',1500,0.026,0.8],['highpass',4200,0.006,0.7]],
    }[kind]||[['bandpass',1500,0.026,0.8]];
    const out=ctx.createGain();out.gain.setValueAtTime(0.0001,ctx.currentTime);
    out.gain.exponentialRampToValueAtTime(1,ctx.currentTime+0.09);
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
  unduckMusic();
  if(!noiseNode)return;const {nodes,out}=noiseNode;noiseNode=null;
  try{const t=audioCtx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(Math.max(out.gain.value,0.0001),t);
    out.gain.exponentialRampToValueAtTime(0.0001,t+0.14);
    setTimeout(()=>nodes.forEach(n=>{try{n.stop();}catch(e){}}),180);
  }catch(e){nodes.forEach(n=>{try{n.stop();}catch(e2){}});}
}

function openWorkbench(st,owned=false,initialMode='rotate'){
  ensureInterior(st);
  let mode=initialMode,angle=0,flashPos=null,magPos=null,flashMethod='press',ctl3d=null,winRefreshT=0;
  let cutRoll=0,cutPos=0;                         // 玉石轉了多少、切線左右位置
  let particles=[],raf=null,activePointer=null,lastPt=null,brushR=0.055,warning='';
  const cellOf=p=>ctl3d?skinCell(p):Math.round(p.x*40)+':'+Math.round(p.y*40);
  let areaCells=new Set((st.windowStrokes||[]).map(cellOf));
  const canOperate=owned&&st.state==='rough',canCut=owned&&!st.divine&&cutsLeft(st)>0,opened=!isRaw(st);
  const openMode=()=>opened&&!st.piece&&['rotate','polish','report'].includes(mode)?1:0;   // 切開的石頭攤開來看
  const shown=st.piece?0:st.revealed;             // 石塊本身就看得到切面，不必再剖開
  const gloss=()=>ensureWorkshopStone(st).polish.gloss||0;
  let equipOpen=false,statusTimer=0;
  const tool=(id,name)=>`<button type="button" data-mode="${id}" class="tool">${name}</button>`;
  const work=(canOperate?tool('window','擦窗'):'')+(canCut?tool('cut','切石'):'')
    +(owned&&opened&&!st.divine?tool('polish','拋光')+tool('report','鑑定書'):'');
  const icon=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`,arrow='M5 15.5 12 8l7 7.5';
  openSheet({cls:'sheet-bench',title:pieceName(st),
   meta:[['重量',`${st.weightKg} kg`],canCut&&['可切',`${cutsLeft(st)} 刀`],
     owned?st.boughtFor!==undefined&&[st.piece?'分攤成本':'買入',fmt$(st.boughtFor)]:['開價',fmt$(st.price)],
     !owned&&['每公斤',fmt$(Math.round(st.price/st.weightKg))]],
   left:`<div class="wb-wrap"><div id="wb3d" class="wb-3d" aria-label="3D 鑑定台，可拖曳旋轉、打燈、擦窗"></div>
   <canvas id="wbCv" width="540" height="410"></canvas>
   <canvas id="wbFx" width="540" height="410"></canvas>
   ${[['up','往上轉',arrow],['down','往下轉',arrow],['left','往左轉',arrow],['right','往右轉',arrow],
     ['ccw','平面左轉','M5 5v5h5M5.6 10a7.5 7.5 0 1 1-1 5'],['cw','平面右轉','M19 5v5h-5M18.4 10a7.5 7.5 0 1 0 1 5']].map(([k,name,d])=>
     `<button type="button" class="turn turn-${k}" data-turn="${k}" aria-label="${name}" title="${name}">${icon(d)}</button>`).join('')}
   ${statusBar('wbStatus')}</div>
   <div id="wbRail" class="wb-rail" hidden></div>
   <div class="tools">
     <div class="tool-group" role="group" aria-label="觀察"><span>觀察</span>
     ${tool('rotate',opened||st.piece?'看切面':'看皮殼')+tool('flash','打燈')+tool('mag','放大鏡')+tool('tap','敲擊')}</div>
     ${work?`<div class="tool-group" role="group" aria-label="加工"><span>加工</span>${work}</div>`:''}</div>`,
   side:`${owned?'':`<p class="lot-info">${esc(st.lotType||'蒙頭料')}・${esc(st.priceTier||'')}・${esc(st.risk)}<br>${esc(st.originFeature||'')}<br><em>${esc(windowLabel(st))}</em></p>`}
   <h3 id="wbMode"></h3>
   <div class="flash-methods" id="flashMethods" role="group" aria-label="打燈方式" hidden>
     ${FLASH_METHODS.map(m=>`<button type="button" class="chip" data-flash="${m.id}" title="${m.desc}">${m.name}</button>`).join('')}</div>
   <div id="wbPanel"></div>
   <p id="wbNote" class="note"></p>`,
   actions:`${owned?'':'<button id="buyBtn" class="primary">買下 '+fmt$(st.price)+'</button>'}
     ${canOperate?'<button id="toShop">師傅代切</button><button id="toResell">轉賣原石</button>':''}
     ${owned&&st.state==='part'?'<button id="toSettle">收刀看估價</button>':''}
     ${owned&&opened?'<button id="toReveal" class="primary">看估價/出售</button>':''}`});
  const cv=$('#wbCv'),fx=$('#wbFx'),panel=$('#wbPanel'),note=$('#wbNote'),rail=$('#wbRail');
  const modeTitle={rotate:opened||st.piece?'看切面':'看皮殼',flash:'打燈',mag:'放大鏡',tap:'敲擊聽聲',window:'擦窗',cut:'切石',polish:'拋光',report:'鑑定書'};
  const notes={
    rotate:'拖曳旋轉原石，箭頭與下方兩角的旋轉鈕用來微調，自己看皮殼、松花、蟒帶、癬。系統不替你下結論。',
    flash:'打燈三法自己切換：壓燈貼面看透射深度與裂影、遠射光暈大但霧層騙光色顯豔、側光看砂感與綹裂起伏。燈下不觀色。市場未購石每顆每天收鑑定費 NT$600。',
    mag:'拖曳放大鏡看皮殼顆粒與翻沙：晶體細不細，自己看。',
    tap:'點石頭敲擊：聲音清脆或沉悶，自己聽裂。',
    window:'按住拖曳磨擦石面，自己擦出窗口。擦多少收多少（上限面積 18%），窗口會留在石頭上，買家看得到——窗口越好看轉賣價越高，但只代表局部。',
    cut:'拖曳玉石大幅轉動，四邊箭頭與下方兩角的旋轉鈕用來微調：點一下 1 度，按住慢慢轉；紅色雷射是切割面，固定不動，只有拉桿能左右移動它。皮上的裂痕就是裂的走向，轉個角度避開它。切下後大塊留在臺上，小塊放進庫存；把有色的和沒色的、有裂的和乾淨的分開，總價才會變高。',
  };
  if(opened)notes.rotate='拖曳旋轉，把兩塊的切面和皮殼看個仔細。';
  if(st.piece)notes.rotate=opened?'拖曳旋轉，把切面和皮殼看個仔細。':'切面是真的，裡面還看不到：順著切面上的色帶和裂，想想下一刀要切哪裡。';
  if(st.piece&&!opened)notes.flash='切面沒有皮擋光，壓燈照切面最看得到裡面：色往裡吃還是變淡、底下有沒有暗裂。照皮殼的地方跟原石一樣，三種打法自己切換。';
  notes.polish='拋光只提升表面光澤，不會把低品質的料變成高品質翡翠。';
  notes.report='一顆原石只有一份鑑定書，評的是整顆，切出的每一塊都能看到這份鑑定書。鑑定書不會改變估價和買家出價，但鑑定過的賣給買家時聲望加倍。';
  const viewAngle=()=>mode==='cut'?0:angle;
  function geo(){return stoneGeometry(cv,st,viewAngle());}
  function currentCut(){
    if(ctl3d)return ctl3d.cutLineOnSkin();
    const g=geo();return rolledCutLine(cutRoll,cutPos,g.rx,g.ry);
  }
  // 燈照在切面上：沒有皮殼擋光，讀的是切面底下的料
  const readFlash=()=>flashPos.at?faceReading(st,flashPos.face,flashPos.at,flashMethod)
    :flashReading(st,flashPos.x,flashPos.y,flashMethod,Boolean(ctl3d));
  function redraw(extra={}){
    if(ctl3d){
      const fr=mode==='flash'&&flashPos?readFlash():null;
      ctl3d.setState({mode:openMode()?'rotate':mode,revealed:extra.revealed??shown,
        split:extra.split??openMode(),sawLine:extra.saw||null,cutLine:extra.cutLine||st.cutLine||null,cutPos,locked:busy,
        flashMethod,flashPos:mode==='flash'?flashPos:null,
        flashIntensity:fr?fr.intensity:0,flashHue:fr?fr.hue:st.hue,
        magnifier:mode==='mag'?magPos:null});
      showReading(fr);
      return;
    }
    if(mode==='flash'&&flashPos)showReading(readFlash());
    drawStone(cv,st,{revealed:st.revealed,fit:false,split:openMode()*0.7,angle:viewAngle(),roll:mode==='cut'?cutRoll:0,
      flash:mode==='flash'&&flashPos?{...flashPos,method:flashMethod}:null,
      magnifier:mode==='mag'?magPos:null,
      cutLine:mode==='cut'?currentCut():opened?st.cutLine||null:null,...extra});
  }
  const lampText=fr=>owned?lampDetail(fr,ensureWorkshopState(S).equipment.observe).join('｜'):'';
  function showReading(fr){
    const fn=panel.querySelector('#flashNote'),ld=panel.querySelector('#lampDetail');
    if(fn&&fr)fn.textContent=fr.note;
    if(ld&&fr)ld.textContent=lampText(fr);
  }
  // 器材放在用得到的地方，就地升級
  const equipBox=ids=>!owned?'':`<details class="equip-box"${equipOpen?' open':''}><summary>器材：${ids.map(id=>
    `${EQUIPMENT.find(e=>e.id===id).name} Lv.${ensureWorkshopState(S).equipment[id]}`).join('、')}</summary>${ids.map(equipRow).join('')}</details>`;
  function doPolish(){
    if(busy)return;
    const why=polishBlocked(S,st);if(why){toast(why);sfx.bad();return;}
    const to=polishOutcome(st,ensureWorkshopState(S).equipment.polisher).gloss;
    setBusy(true);startNoise('polish');
    if(ctl3d)ctl3d.setState({equipment:{polisher:'operating'}});
    animate(70,0.03,t=>{setWbStatus('拋光中・光澤逐漸提升',t);if(ctl3d)ctl3d.setPolish(to*t);},()=>{
      stopNoise();setBusy(false);
      const r=applyPolish(S,st);
      if(ctl3d){ctl3d.setState({equipment:null});ctl3d.setPolish(gloss());}
      if(!r.ok){toast(r.reason);return;}
      setWbStatus('拋光完成',1,true);sfx.sparkle();log(`拋光 ${st.species}・${st.color}，光澤 ${Math.round(r.gloss*100)}%`);
      $('#money').textContent=fmt$(S.money);save();renderPanel();redraw();});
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
    clearTimeout(statusTimer);if(done)statusTimer=setTimeout(()=>{el.hidden=true;},2600);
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
    note.textContent=warning||notes[mode];note.classList.toggle('warn',Boolean(warning));
    $('#wbMode').textContent=modeTitle[mode];
    rail.hidden=mode!=='cut'&&mode!=='window';
    showTurns();
    $('#flashMethods').hidden=mode!=='flash';
    document.querySelectorAll('[data-flash]').forEach(b=>{const on=b.dataset.flash===flashMethod;
      b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
    if(mode==='flash'){
      const fr=flashPos?readFlash():null;
      panel.innerHTML=`<p id="flashNote">${fr?esc(fr.note):'按住石面拖曳打燈。壓燈看深度、遠射防騙光、側光看砂感和裂。'}</p>
       ${owned?`<p id="lampDetail" class="lamp">${fr?esc(lampText(fr)):''}</p>`:''}
       <ul class="observe">${observationNotes(st).map(n=>`<li>${esc(n)}</li>`).join('')}</ul>${equipBox(['observe'])}`;
    }else if(mode==='window'){
      const fee=windowFee(st.windowArea,st.weightKg);
      const we=windowEffect(st);
      rail.innerHTML=`<label for="brush">磨頭大小</label><input type="range" id="brush" min="30" max="90" value="${brushR*1000}">`;
      panel.innerHTML=`<dl class="facts"><div><dt>已擦面積</dt><dd>${(st.windowArea*100).toFixed(1)}%<small>上限 18%</small></dd></div>
        <div><dt>累計擦窗費</dt><dd>${fmt$(fee)}</dd></div>
        ${st.windowArea>0.008?`<div><dt>窗口表現</dt><dd>${esc(we.grade)}</dd></div>
        <div><dt>預估溢價</dt><dd>${we.premium>=1?'+':''}${Math.round((we.premium-1)*100)}%<small>買家只認八成半</small></dd></div>`:''}</dl>
       ${st.windowArea>0.008?'<p class="note">靠皮綠、色根淺的石頭窗口驚艷、切開普通；神仙難斷寸玉。</p>':''}`;
      rail.querySelector('#brush').oninput=e=>brushR=e.target.value/1000;
    }else if(mode==='cut'){
      rail.innerHTML=`<label for="cutOff">切線位置</label><input type="range" id="cutOff" min="-85" max="85" value="${Math.round(cutPos*100)}">`;
      panel.innerHTML=`<div id="cutRatio"></div>
       <button id="confirmCut" class="primary wide">沿紅線下刀（${fmt$(cutFee(st,ensureWorkshopState(S).equipment.cutter))}）</button>${equipBox(['cutter','bench'])}`;
      rail.querySelector('#cutOff').oninput=e=>{if(busy)return;cutPos=e.target.value/100;redraw();updateCutText();};
      panel.querySelector('#confirmCut').onclick=confirmCut;updateCutText();
    }else if(mode==='polish'){
      const w=ensureWorkshopStone(st),next=polishOutcome(st,ensureWorkshopState(S).equipment.polisher);
      panel.innerHTML=(w.polish.done?`<dl class="facts"><div><dt>光澤</dt><dd>${Math.round(gloss()*100)}%<small>已拋光</small></dd></div></dl>`
        :`<dl class="facts"><div><dt>預估光澤</dt><dd>${Math.round(next.gloss*100)}%</dd></div>
          <div><dt>估價約</dt><dd>+${((next.mult-1)*100).toFixed(1)}%<small>每塊只能拋光一次</small></dd></div></dl>
       <button id="doPolish" class="primary wide">開始拋光（${fmt$(next.fee)}）</button>`)+equipBox(['polisher']);
      const go=panel.querySelector('#doPolish');if(go)go.onclick=doPolish;
    }else if(mode==='report'){
      const r=workshopReport(wholeStone(st),S.marketMult),q=r.quality,row=(k,v)=>`<tr><td>${k}</td><td>${v}</td></tr>`;
      const got=hasReport(S,st),why=reportBlocked(S,st),own=contents(st);
      panel.innerHTML=(got?`<div class="figure"><span>整顆原石評級</span><b>${esc(r.grade)}</b><small>${r.score}/100 分・賣出時聲望加倍</small></div>
       <table class="breakdown">
        ${st.piece?row('原石重量',`${r.originalWeight} kg`):row('原始／加工後重量',`${r.originalWeight} / ${r.processedWeight} kg`)}
        ${row('種／水',`${esc(q.zhong)}／${esc(q.waterLabel)}（${r.transparency}%）`)}
        ${row('色',`${esc(r.color)}・正${q.color.zheng} 濃${q.color.nong} 陽${q.color.yang} 勻${q.color.yun}`)}
        ${st.piece?'':row('切面',esc(r.colorDistribution))}
        ${row('裂／棉／雜質',`${r.cracks}／${r.cotton}%／${r.impurities}`)}
        ${row('加工完整度',r.completeness+'%')}
        ${r.treated?row('警示','B貨酸洗注膠，非天然A貨'):''}
        ${r.prediction?row('預判準確率',r.prediction.total+'/100'):''}
        ${st.piece?row('這一塊',`${st.weightKg} kg・${colorFocus(st)}・裂 ${own.cracks}`):''}
        ${row(st.piece?'這一塊估價':'估價',fmt$(appraise(st,S.marketMult).total))}</table>`:`<p>整顆原石一份，要全部切完、一塊都沒賣掉才能申請。領了就看得到整顆原石的評分，之後賣給買家的聲望加倍。</p>
       <p>鑑定費 ${fmt$(REPORT_FEE)}，每多切出一塊加 ${fmt$(REPORT_FEE_EXTRA)}。</p>
       ${why?`<p class="warn">${esc(why)}</p>`:''}
       <button id="getReport" class="primary wide"${why?' disabled':''}>申請鑑定書（${fmt$(reportFee(S,st))}）</button>`)+equipBox(['appraiser']);
      const go=panel.querySelector('#getReport');
      if(go)go.onclick=()=>{const a=applyAppraise(S,st);if(!a.ok){toast(a.reason);sfx.bad();return;}
        sfx.done();log(`鑑定 ${st.species}・${st.color}：${r.grade} ${a.score} 分（${fmt$(a.fee)}）`);toast(`鑑定評分 ${a.score} 分，賣出時聲望加倍`);
        checkQuests();save();render();renderPanel();};
    }else if(mode==='rotate'||mode==='mag'){
      const p=st.prediction;
      panel.innerHTML=`${st.piece?pieceFacts(st):''}<ul class="observe">${observationNotes(st).map(n=>`<li>${esc(n)}</li>`).join('')}</ul>
       ${canOperate?`<h4>我的預判</h4><div class="predict">
        <label>種 <select id="predSpecies">${SPECIES.map(x=>`<option${p&&p.species===x.name?' selected':''}>${x.name}</option>`).join('')}</select></label>
        <label>色 <select id="predColor">${COLORS.map(x=>`<option${p&&p.color===x.name?' selected':''}>${x.name}</option>`).join('')}</select></label>
        <label>裂 <select id="predCracks">${[0,1,2,3,4].map(n=>`<option${n===(p&&p.cracks!==undefined?p.cracks:1)?' selected':''}>${n}</option>`).join('')}</select></label>
        <label>品質 <input type="number" id="predQuality" inputmode="numeric" min="0" max="100" value="${p&&p.quality!==undefined?p.quality:55}"></label>
        <button id="predSave">${p?'更新預判':'記下預判'}</button></div>
        <p class="note">${p?'已記：'+esc(p.species)+'・'+esc(p.color)+'，解石後對照。':'解石後會對照你猜得準不準。'}</p>`:''}`;
      const ps=panel.querySelector('#predSave');
      if(ps)ps.onclick=()=>{st.prediction={species:panel.querySelector('#predSpecies').value,
        color:panel.querySelector('#predColor').value,cracks:+panel.querySelector('#predCracks').value,
        quality:clamp(Math.round(+panel.querySelector('#predQuality').value)||0,0,100)};save();toast('預判已記下，解石後對照');renderPanel();};
    }else panel.innerHTML='';
    const box=panel.querySelector('.equip-box');
    if(box){box.ontoggle=()=>{equipOpen=box.open;};wireEquip(box,()=>{$('#money').textContent=fmt$(S.money);renderPanel();redraw();});}
  }
  function updateCutText(){
    const el=panel.querySelector('#cutRatio');if(!el)return;
    const ratio=ctl3d?ctl3d.cutShare():sliceShare(st,currentCut()),left=Math.round(ratio*100),k=Math.min(ratio,1-ratio);
    const part=(name,share)=>{const kg=st.weightKg*share,n=Math.min(cutsLeft(st)-1,cutsByWeight(kg));
      return `<div><dt>${name}（${Math.round(share*100)}%）</dt><dd>${kg.toFixed(2)} kg<small>${n?`還能切 ${n} 刀`:'不能再切'}</small></dd></div>`;};
    el.innerHTML=k<THIN_SLICE?'<p class="warn">這樣切太薄，留不住料，往中間移一點。</p>':
      `<div class="cut-split" aria-hidden="true"><i style="width:${left}%"></i></div>
       <dl class="facts">${part('大塊・留臺上',1-k)+part('小塊・進庫存',k)}</dl>`;
  }
  let panelTimer=null;
  function renderPanelSoft(){clearTimeout(panelTimer);panelTimer=setTimeout(renderPanel,120);}
  function toUnit(e){
    const rect=cv.getBoundingClientRect(),g=geo();
    const px=(e.clientX-rect.left)*cv.width/rect.width;
    const py=(e.clientY-rect.top)*cv.height/rect.height;
    return {px,py,x:(px-g.cx)/g.rx,y:(py-g.cy)/g.ry};
  }
  function warn(msg){warning=msg;note.textContent=msg;note.classList.add('warn');stopNoise();return false;}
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
  function confirmCut(){
    if(busy)return;
    const line=currentCut(),why=sliceBlocked(S,st,line);if(why){toast(why);sfx.bad();return;}
    setBusy(true);rail.querySelector('#cutOff').disabled=true;
    const cb=panel.querySelector('#confirmCut');if(cb)cb.disabled=true;
    startNoise('saw');setWbStatus('切割中・冷卻水噴灑',0);
    animate(50,0.032,t=>{
      const te=t<0.12?t*t/0.12:0.12+(t-0.12)*0.97; // 鋸片入石慢、行進穩
      // 鋸程尾段兩半微微張開，切面開始顯露，不等到最後才跳出
      const earlySplit=t>0.86?(t-0.86)/0.14*0.14:0;
      redraw({saw:{...line,t:te},split:earlySplit,cutLine:earlySplit>0?line:null});
      const g=geo(),p=ctl3d&&ctl3d.cutPoint(te);
      const tall=Math.hypot(Math.sin(cutRoll)*g.rx,Math.cos(cutRoll)*g.ry);
      const sx=p?p.x*cv.width:g.cx+cutPos*Math.min(g.rx,g.ry),sy=p?p.y*cv.height:g.cy+tall*(2*te-1);
      spawnSpray(sx,sy,1,0,9);spawnDust(sx,sy,3,2.2);
      if(Math.random()<0.75)spawnMist(sx,sy,2);
      setWbStatus('切割中・冷卻水噴灑',t);
    },()=>{
      stopNoise();note.textContent='鋸停了，水霧散去……屏息，揭曉切面。';sfx.cut();
      setWbStatus('鋸停・水霧散去',1);
      setTimeout(()=>animate(60,0.045,s=>{
        const e=s*s*(3-2*s); // 切面逐漸顯露：由微張到完全分開
        redraw({split:0.14+e*0.86,cutLine:line});
        setWbStatus('切面逐漸顯露',s);
      },()=>{
        setWbStatus('這一刀切好了',1,true);sfx.done();
        const r=applySlice(S,st,line);
        if(r.ok){noteOpened([r.big,r.small]);r.settled.forEach(countPiece);checkQuests();save();}
        setTimeout(()=>{setBusy(false);if(!r.ok){toast(r.reason);return;}openSlice(r);render();},700);}),900);
    });
  }
  // 指標決策共用：2D canvas 與 3D 鑑定台都回報 unit 座標，規則只寫一份。
  function handlePointer(phase,pt,from3d=false){
    if((mode==='window'||mode==='flash')&&phase!=='up'&&pt.hit===false){lastPt=null;return;}   // 手指不在石頭上：不擦、不收費、不亂給讀數
    if(phase==='down'){
      lastPt=pt;
      if(warning){warning='';note.textContent=notes[mode];note.classList.remove('warn');}
      if(mode==='flash'){flashPos={x:pt.x,y:pt.y,face:pt.face,at:pt.at};redraw();}
      if(mode==='mag'){magPos={x:pt.x,y:pt.y};redraw();}
      if(mode==='tap'){const t=tapReading(st,rng);sfx.tap(t.pitch);
        spawnDust(pt.px,pt.py,3,1.2);}
      if(mode==='window')rubWindow(null,pt);
    }else if(phase==='move'){
      if(mode==='rotate'&&!from3d){angle+=(pt.px-lastPt.px)*0.012;redraw();}
      if(mode==='flash'){flashPos={x:pt.x,y:pt.y,face:pt.face,at:pt.at};redraw();}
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
  // 微調鈕：點一下轉 1 度，按住 0.3 秒後慢慢連續轉；大幅度轉動用拖曳
  const TURNS={up:[0,-1,0],down:[0,1,0],left:[-1,0,0],right:[1,0,0],ccw:[0,0,-1],cw:[0,0,1]};
  function showTurns(){const c=$('.modal-card').classList;c.toggle('wb-flat',!ctl3d);c.toggle('wb-roll',Boolean(ctl3d)||mode==='cut');}
  function turnStone(k,deg){
    const [dx,dy,roll]=TURNS[k],a=deg*Math.PI/180;
    if(ctl3d)ctl3d.turn(dx*a,dy*a,roll*a);
    else{if(mode==='cut')cutRoll+=(roll||dx)*a;else angle+=dx*a;redraw();}   // 平面圖只能左右轉
    if(mode==='cut')updateCutText();
  }
  document.querySelectorAll('[data-turn]').forEach(b=>{
    const k=b.dataset.turn;let timer=null;
    const stop=()=>{clearInterval(timer);timer=null;};
    b.addEventListener('pointerdown',e=>{
      if(busy||timer||e.button>0)return;
      try{b.setPointerCapture(e.pointerId);}catch(err){}
      turnStone(k,1);
      const from=performance.now();let last=from;
      timer=setInterval(()=>{
        if(busy||!b.isConnected)return stop();
        const now=performance.now(),held=now-from-300,dt=Math.min(100,now-last);last=now;
        if(held>0)turnStone(k,Math.min(24,8+held*0.008)*dt/1000);
      },16);
    });
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,stop);
    b.addEventListener('contextmenu',e=>e.preventDefault());   // 手機長按不要跳選單
    b.onclick=e=>{if(!busy&&e.detail===0)turnStone(k,1);};     // 鍵盤操作
  });
  document.querySelectorAll('[data-flash]').forEach(b=>b.onclick=()=>{
    sfx.click();flashMethod=b.dataset.flash;renderPanel();redraw();});
  document.querySelectorAll('.tool').forEach(b=>b.onclick=()=>{
    if(b.dataset.mode==='flash'&&!owned){
      const r=payMarketFlash(S,st);
      if(!r.ok){toast(r.reason);sfx.bad();return;}
      if(r.fee){toast(`市場打燈鑑定費 ${fmt$(r.fee)}（今日此石免費再照）`);
        $('#money').textContent=fmt$(S.money);save();}
    }
    $('#wbStatus').hidden=true;
    sfx.switch();mode=b.dataset.mode;warning='';flashPos=null;magPos=null;renderPanel();redraw();});
  const se=$('#toSettle');if(se)se.onclick=()=>{if(busy)return;stopNoise();settleStone(st);};
  const tl=$('#toResell');if(tl)tl.onclick=()=>{if(!busy)resell(st);};
  const ts=$('#toShop');if(ts)ts.onclick=()=>{stopNoise();openShop(st);};
  const tr=$('#toReveal');if(tr)tr.onclick=()=>{stopNoise();openReveal(st);render();};
  const bb=$('#buyBtn');if(bb)bb.onclick=()=>{closeModal();buy(st);};
  $('#closeBtn').onclick=()=>{clearTimeout(statusTimer);stopNoise();closeModal();render();};
  renderPanel();redraw();
  // 3D 鑑定台掛載成功才隱藏 2D；CDN/WebGL 失敗自動降級 2D，功能不缺。
  tryMount3D($('#wb3d'),st,{mode:openMode()?'rotate':mode,revealed:shown,flashMethod,
    split:openMode(),cutLine:st.cutLine||null,polish:gloss(),
    onPointer:(phase,pt)=>{
      const rect=fx.getBoundingClientRect();        // cv 在 3D 模式下是隱藏的，量不到寬度
      handlePointer(phase,{...pt,
        px:pt.px*cv.width/Math.max(1,rect.width),
        py:pt.py*cv.height/Math.max(1,rect.height)},true);}},
    ctl=>{ctl3d=ctl;areaCells=new Set((st.windowStrokes||[]).map(cellOf));cv.style.display='none';showTurns();redraw();updateCutText();});
}
function openInspect(st,owned=false){openWorkbench(st,owned,'rotate');}


// 第一刀下去就算開了一顆；同一顆原石切出的石塊只算一次
function noteOpened(stones){
  const st=stones[0];if(st.counted)return;
  stones.forEach(x=>{x.counted=true;});S.stats.opened++;S.stats.openedToday=(S.stats.openedToday||0)+1;
  if(!S.discovered.species.includes(st.species))S.discovered.species.push(st.species);
  if(!S.discovered.colors.includes(st.color))S.discovered.colors.push(st.color);
}
// 石塊收刀時結算這一塊的賺賠；大漲同一顆原石只算一次
function countPiece(st){
  if(st.tallied)return;st.tallied=true;
  const value=appraise(st,S.marketMult).total,profit=value-st.boughtFor,share=st.piece.share;
  const family=[...S.inventory,...S.collection].filter(x=>rootId(x)===rootId(st));
  S.stats.totalProfit+=profit;S.stats.bestProfit=Math.max(S.stats.bestProfit,profit);

  if(share>=0.2&&profit>st.boughtFor&&!st.won){musicFlourishPlay();S.stats.bigWin++;family.forEach(x=>{x.won=true;});}
  if(share>=0.5&&profit<-st.boughtFor*0.6)S.stats.bigLoss++;
  log(`收刀 ${st.species}${st.color} ${st.weightKg}kg，估價 ${fmt$(value)}（${profit>=0?'賺':'賠'} ${fmt$(Math.abs(profit))}）`);
  S.records.unshift(`第${S.day}天 切塊 ${st.species}・${st.color} ${st.weightKg}kg，估價 ${fmt$(value)}`);
  const jp=!rootOpen(S,st)&&!st.judged&&judgePrediction(st);
  if(jp){family.forEach(x=>{x.judged=true;});S.stats.judgeTotal++;S.stats.judgeScore+=jp.total;
    S.records.unshift(`第${S.day}天 預判 ${jp.predSpecies}・${jp.predColor} → 實際 ${jp.actualSpecies}・${jp.actualColor}（${jp.total}/100）`);}
  S.records=S.records.slice(0,40);
}
function settleStone(st){
  if(!confirm(`收刀後就看得到整塊的估價，但不能再切（還剩 ${cutsLeft(st)} 刀）。要收刀嗎？`)||!applySettle(S,st))return;
  countPiece(st);checkQuests();sfx.done();openReveal(st);render();
}
function pieceFacts(st){
  const f=st.piece.face;
  return `<div class="figure">${st.state==='part'?`<span>看切面約值</span><b>${guessText(st)}</b><small>裡面要收刀才看得清楚</small>`:`<span>估價</span><b>${fmt$(appraise(st,S.marketMult).total)}</b><small>${colorFocus(st)}</small>`}</div>
    ${f.notes.length?`<p class="cutnotes">最近一刀：${f.notes.map(esc).join('；')}</p>`:''}`;
}
// 切完一刀：兩塊並列，決定接下來怎麼做
function openSlice({big,small,face}){
  openSheet({title:'切下來了',meta:[['種色',`${esc(qualityProfile(big).zhong)}・${esc(big.color)}`]],
   left:'<div class="wb-wrap"><div id="sl3d" class="wb-3d"></div><canvas id="slCv" width="540" height="410"></canvas></div>',
   side:`<h3>這一刀</h3><p class="cutnotes">${face.notes.map(esc).join('；')}</p>
   <p class="note">${big.state==='part'?'切面看得到，裡面還看不到。先放著也可以，之後從工作臺繼續。':'刀數用完了，自動收刀。'}</p>
   <div id="slList" class="stone-list"></div>`});
  const info=st=>`${st.weightKg} kg｜${st.state==='part'?`還能切 ${cutsLeft(st)} 刀<br>看切面約值 ${guessText(st)}`:`刀數用完，已收刀<br>估價 ${fmt$(appraise(st,S.marketMult).total)}（${colorFocus(st)}・裂 ${contents(st).cracks}）`}`;
  for(const [name,st] of [['大塊・留在臺上',big],['小塊・已放進庫存',small]])
    $('#slList').appendChild(stoneRow(st,info(st),st.state==='part'?[['繼續切',()=>openWorkbench(st,true,'cut'),st===big?'primary':''],['收刀看估價',()=>settleStone(st)]]
      :[['看估價/出售',()=>openReveal(st)]],name));
  drawStone($('#slCv'),big,{revealed:big.revealed});
  tryMount3D($('#sl3d'),big,{mode:'rotate',revealed:0},()=>{$('#slCv').style.display='none';});
  $('#closeBtn').onclick=()=>{closeModal();render();};
}
function countReveal(st){
  const value=appraise(st,S.marketMult).total;
  const profit=value-st.boughtFor;
  if(!st.counted){st.counted=true;S.stats.opened++;S.stats.openedToday=(S.stats.openedToday||0)+1;
    S.stats.totalProfit+=profit;
    if(profit>st.boughtFor)S.stats.bigWin++;
    if(profit<-st.boughtFor*0.6)S.stats.bigLoss++;
    S.stats.bestProfit=Math.max(S.stats.bestProfit,profit);

    log(`開石 ${st.species}${st.color}，估價 ${fmt$(value)}（${profit>=0?'賺':'賠'} ${fmt$(Math.abs(profit))}）`);
    if(!S.discovered.species.includes(st.species))S.discovered.species.push(st.species);
    if(!S.discovered.colors.includes(st.color))S.discovered.colors.push(st.color);
    const jp=judgePrediction(st);
    if(jp){S.stats.judgeTotal++;S.stats.judgeScore+=jp.total;
      S.records.unshift(`第${S.day}天 預判 ${jp.predSpecies}・${jp.predColor} → 實際 ${jp.actualSpecies}・${jp.actualColor}（${jp.total}/100）`);}
    else S.records.unshift(`第${S.day}天 開出 ${st.species}・${st.color}，估價 ${fmt$(value)}`);
    S.records=S.records.slice(0,40);
  }
  if(profit>st.boughtFor)musicFlourishPlay();
  if(profit>0)sfx.sparkle();else sfx.bad();
  checkQuests();return value;
}
function finishReveal(st){countReveal(st);openReveal(st);render();}
function openReveal(st){
  const ap=appraise(st,S.marketMult);
  const offers=currentOffers(S,st,rng);save();
  const qp=qualityProfile(st),own=contents(st),guess=st.piece&&rootOpen(S,st)?null:judgePrediction(st);
  const got=hasReport(S,st),gap=ap.total-st.boughtFor,fact=(k,v,sub='')=>`<div><dt>${k}</dt><dd>${v}${sub?`<small>${sub}</small>`:''}</dd></div>`;
  const crackKinds=st.carved&&!st.cracks?'':[...new Set(qp.crackTypes)].join('、');
  const quality=`<section class="quality"><h3>玉質</h3><dl class="facts">
     ${fact('種',esc(qp.zhong))}${fact('水',`${(st.water*10).toFixed(1)}/10`,esc(qp.waterLabel))}${fact('色',esc(st.color),st.piece?colorFocus(st):'')}
     ${fact('裂',own.cracks,esc(crackKinds))}${fact('棉',Math.round(own.cotton*100)+'%')}${fact(st.carved?'表面黑點':'黑點',own.blackSpots,own.dark?`佔 ${coverText(own.dark)}`:'')}
     ${st.carved?'':fact('雕刻潛力',Math.round(st.carvePotential*100)+'%')+fact('取料',qp.gong+'/100')+fact('皮殼',esc(qp.sandType),esc(qp.fogColor.replace(/霧$/,''))+'霧')}</dl>
   <p class="note">色：正 ${qp.color.zheng}・濃 ${qp.color.nong}・陽 ${qp.color.yang}・勻 ${qp.color.yun}。${esc(qp.color.note)}</p>
   ${(st.cutNotes&&st.cutNotes.length)?'<p class="cutnotes">'+st.cutNotes.map(esc).join('；')+'</p>':''}
   ${st.windowArea>0.008?'<p class="note">'+esc(windowLabel(st))+'</p>':''}</section>`;
  openSheet({cls:'sheet-value'+(st.carved?' sheet-piece':''),title:`${esc(qp.zhong)}・${esc(st.color)}${st.carvedAs?'・'+esc(st.carvedAs):''}`,
   meta:[[st.piece?'切塊':'重量',st.carved?kgText(st.weightKg):`${st.weightKg} kg`],...(st.carved&&st.carved.size3?[['尺寸',cmText(st.carved.size3)]]:[]),['場口',esc(st.origin)]],
   left:`<div class="wb-wrap"><div id="rv3d" class="wb-3d"></div>
   <canvas id="rvCv" width="420" height="320"></canvas></div>
${st.carved?'':quality}`,
   side:`<div class="figure price-figure"><span>${st.divine?'神石，不可出售、切割、雕刻':'估價'}</span><b>${st.divine?'無價':fmt$(ap.total)}</b>
     ${st.divine?'':`<small>${st.carved?`今日${esc(st.carved.style)}行情 ×${st.carved.quote.toFixed(2)}，每天變動<br>`:''}${st.piece||st.carved?'分攤成本':'買入'} ${fmt$(st.boughtFor)}，<em class="${gap>=0?'gain':'loss'}">${gap>=0?'高出':'低於成本'} ${fmt$(Math.abs(gap))}</em></small>`}</div>
   ${st.treated?'<p class="warn">鑑定警示：此料經酸洗注膠處理（B貨），非天然A貨，價值已大幅扣減。</p>':''}
   <section class="sell"><h3>買家出價</h3>${st.divine?'<p class="note">無價之寶，無人敢出價。</p>':''}
   ${st.piece&&!got?`<p class="note">${S.inventory.concat(S.collection).filter(x=>rootId(x)===rootId(st)).reduce((a,x)=>a+(x.piece?x.piece.share:0),0)>1-1e-6
     ?'賣掉或雕刻任何一塊，這顆原石就不完整，不能再申請鑑定書。':'這顆原石已經賣掉或雕刻部分石塊，不能申請鑑定書。'}</p>`:''}
   <div id="offers"></div></section>
   ${st.carved?quality:''}
   ${st.divine?'':`<details class="fold"><summary>估價怎麼算</summary>
   <table class="breakdown">${ap.breakdown.map(b=>`<tr><td>${esc(b.label)}</td><td>${(b.value>=0?'+':'−')+fmt$(Math.abs(b.value))}</td></tr>`).join('')}</table></details>
   ${got&&!st.carved?`<details class="fold" open><summary>${st.piece?'整顆原石':''}鑑定評分 ${score100(wholeStone(st)).total}/100</summary>
     ${score100(wholeStone(st)).parts.map(x=>`<div class="hint"><span>${x.label}</span><div class="bar"><i style="width:${Math.round(x.value/x.max*100)}%"></i></div><b>${x.value}/${x.max}</b></div>`).join('')}</details>`:''}`}
   ${guess?`<details class="fold" open><summary>預判對照 ${guess.total}/100</summary><table class="breakdown compare">
     <tr><th></th><th>你猜</th><th>實際</th></tr>
     <tr><td>種</td><td>${esc(guess.predSpecies)}</td><td class="${guess.speciesHit?'hit':''}">${esc(guess.actualSpecies)}</td></tr>
     <tr><td>色</td><td>${esc(guess.predColor)}</td><td class="${guess.colorHit?'hit':''}">${esc(guess.actualColor)}</td></tr>
     ${guess.full?`<tr><td>裂</td><td>${guess.predCracks}</td><td class="${guess.predCracks===guess.actualCracks?'hit':''}">${guess.actualCracks}</td></tr>
     <tr><td>品質</td><td>${guess.predQuality}</td><td>${got?guess.actualQuality:Math.abs(guess.predQuality-guess.actualQuality)<=10?'很接近':guess.predQuality>guess.actualQuality?'猜得太高':'猜得太低'}</td></tr>`:''}</table></details>`
     :st.prediction?'<p class="note">同一顆原石還有石塊沒收刀，全部收刀後才對照預判。</p>':''}
   <details class="fold"><summary>線索回顧</summary><ul class="observe">${clueReview(st).map(n=>`<li>${esc(n)}</li>`).join('')}</ul></details>`,
   actions:`${inCollection(S,st)?'':'<button id="collectBtn">收藏</button>'}
   ${st.divine||st.carved?'':ensureWorkshopStone(st).polish.done?'<button id="benchBtn">上工作臺</button>':'<button id="polishBtn">去拋光</button>'}
   ${carveBlocked(S,st)?'':'<button id="carveBtn">送雕刻</button>'}
   ${st.divine||st.carved||got?'':'<button id="reportBtn">鑑定書</button>'}`});
  if(st.carved)drawFlat($('#rvCv'),st);
  else drawStone($('#rvCv'),st,{revealed:1,split:0.7,cutLine:st.cutLine||null});
  if(st.piece)drawStone($('#rvCv'),st,{revealed:1});
  tryMount3D($('#rv3d'),st,{mode:'rotate',revealed:st.piece?0:1,split:st.piece?0:1,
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
    const deal=()=>{if(o.left)return false;
      const sold=sellToBuyer(S,st,o.offer);if(!sold.ok)return false;
      log(`以 ${fmt$(o.offer)} 賣給 ${o.buyer}`);sfx.coin();
      toast('成交！'+buyerFarewell(o,rng,S.haggleSaid));closeModal();checkQuests();render();return true;};
    neg.onclick=()=>{sfx.click();openHaggle(st,o,{deal,onClose:()=>{refresh();(neg.disabled?sell:neg).focus();}});};
    sell.onclick=deal;refresh();
    row.append(neg,sell);box.appendChild(row);
  });
  const cb=$('#collectBtn');if(cb)cb.onclick=()=>{closeModal();collect(st);};
  const pb=$('#polishBtn');if(pb)pb.onclick=()=>openWorkbench(st,true,'polish');
  const wb=$('#benchBtn');if(wb)wb.onclick=()=>openInspect(st,true);
  const rb=$('#reportBtn');if(rb)rb.onclick=()=>openWorkbench(st,true,'report');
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
    const r=haggle(o,st,{tone:b.dataset.tone,price:+price.value},rng,S.marketMult,S.haggleSaid);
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
  say('them',haggleGreeting(o,st,rng,S.marketMult,S.haggleSaid));save();
  update();q('.haggle-card').focus({preventScroll:true});
}
// ---- 雕刻：選切面 → 排圖案 → 雕刻，全程在 3D 玉石的切面上，鏡頭固定正對切面 ----
// 上面疊一層透明的 SVG 負責外框、拖曳和鍵盤；不能用 3D 時，SVG 自己畫出切面和圖案。
const facePath=f=>'M'+f.polar.map((r,i)=>{const a=i*Math.PI*2/f.polar.length;return `${((f.c[0]+r*Math.cos(a))*100).toFixed(1)},${((f.c[1]+r*Math.sin(a))*100).toFixed(1)}`;}).join('L')+'Z';
const faceBox=f=>{let a=9,b=9,c=-9,d=-9;f.polar.forEach((r,i)=>{const w=i*Math.PI*2/f.polar.length,x=f.c[0]+r*Math.cos(w),y=f.c[1]+r*Math.sin(w);
  a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y);});return [a*100-8,b*100-8,(c-a)*100+16,(d-b)*100+16];};
const flatFace=(st,f)=>`<path d="${facePath(f)}" class="cv-rim"/><path d="${facePath(f)}" fill="hsl(${st.hue},${Math.round(st.sat*0.6)}%,${Math.round(36+st.water*26)}%)"/>`;
// 款式圖示：由立體模型算出來的小圖，一款一款補上，不擋畫面
const artIcon=name=>`<canvas class="cv-icon" width="160" height="160" data-art="${name}" aria-hidden="true"></canvas>`,artPics={};
async function fillIcons(){
  for(const cv of document.querySelectorAll('canvas[data-art]')){
    const name=cv.dataset.art;if(!artPics[name]){artPics[name]=carvePicture(await carveShape(name));}
    const g=cv.getContext('2d');g.imageSmoothingQuality='high';g.clearRect(0,0,160,160);g.drawImage(artPics[name],0,0,160,160);}
}
async function openCarve(st){
  const why=carveBlocked(S,st);if(why){toast(why);return;}
  const duo=!st.piece;                             // 整顆切成的兩半一起擺出來；切塊只能選一面
  let faces=carveFaces(st),face=faces[0],ctl=null,view=null,step='wait',items=[],active=null,size=1,count=0,spots=faces.map(()=>[0,0]);     // spots：每一面在畫面上挪開多少（切面座標＋它＝SVG 座標）；active：編輯中的那件，只有按「固定」或刪除才結束編輯
  openSheet({cls:'sheet-carve',title:'雕刻工坊',meta:[['玉料',`${esc(qualityProfile(st).zhong)}・${esc(st.color)}`],['重量',`${st.weightKg} kg`],['估價',fmt$(appraise(st,S.marketMult).total)]],
    left:`<div class="cv-tabs" role="group" aria-label="切面"></div>
      <div class="wb-wrap cv-view${duo?' duo':''}"><div id="cv3d" class="wb-3d"></div><svg class="cv-face" role="group" aria-label="切面" preserveAspectRatio="xMidYMid meet"></svg>${statusBar('cvStatus')}</div>
      <div class="cv-edit" id="cvEdit"></div>`,
    side:'<p class="note" role="status">正在把石頭架上雕刻檯…</p>',actions:'<span></span>'});
  const tabs=$('.cv-tabs'),svg=$('.cv-face'),edit=$('#cvEdit'),side=$('.sheet-scroll'),foot=$('.sheet-foot'),head=$('.sheet-head h2'),stage=$('.cv-view');
  foot.hidden=true;for(const p of CARVE_PRODUCTS)carveShape(p.name);     // 先在背景算好七款模型
  $('#closeBtn').onclick=()=>{if(step==='carve'&&ctl){ctl.skip();return;}
    if(step==='lay'&&items.length&&!confirm('還沒雕刻，排好的圖案不會保留，要離開嗎？'))return;stopNoise();closeModal();render();};
  ctl=await tryMount3D($('#cv3d'),st,{mode:'rotate',revealed:st.piece?0:1,split:st.piece?0:1,cutLine:st.cutLine||null,
    polish:st.workshop&&st.workshop.polish?st.workshop.polish.gloss:0,
    bench:real=>(faces=faces.map((f,i)=>({...f,...real[i]}))),onView:v=>{view=v;fitView();},onTurned:()=>{svg.classList.remove('turning');}});
  if(!stage.isConnected)return;
  face=faces[0];stage.classList.toggle('on3d',Boolean(ctl));
  const layTabs=()=>{tabs.innerHTML=faces.length<2||(step==='lay'&&st.piece)?'':faces.map(f=>{const n=items.filter(x=>x.face===f.key).length;
      return `<button type="button" class="chip${f===face?' on':''}" aria-pressed="${f===face}" data-half="${f.key}">${f.name}${n?`（${n} 件${items.some(x=>x.face===f.key&&clash(x))?'・違規':''}）`:''}</button>`;}).join('');
    tabs.querySelectorAll('button').forEach(b=>b.onclick=()=>{const next=faces.find(f=>f.key===Number(b.dataset.half));if(next===face)return;
      if(editing())return;face=next;sfx.click();if(ctl){svg.classList.add('turning');ctl.show(face.key);if(!ctl.moving())svg.classList.remove('turning');}paint();});};
  const spotOf=x=>spots[faces.findIndex(f=>f.key===x.face)],full=f=>items.filter(x=>x.face===f.key).length>=CARVE_PER_FACE;
  function fitView(){
    if(view){spots=view.at;svg.setAttribute('viewBox',`${view.x*100} ${view.y*100} ${view.w*100} ${view.h*100}`);}
    else if(duo){const [a,b]=faces.map(faceBox),wide=svg.clientWidth>=svg.clientHeight;      // 平面圖：同樣左右或上下排
      spots=[[-a[0]/100,-a[1]/100],wide?[(a[2]-b[0])/100,-b[1]/100]:[-b[0]/100,(a[3]-b[1])/100]];
      svg.setAttribute('viewBox',wide?`0 0 ${a[2]+b[2]} ${Math.max(a[3],b[3])}`:`0 0 ${Math.max(a[2],b[2])} ${a[3]+b[3]}`);}
    else svg.setAttribute('viewBox',faceBox(face).join(' '));
    svg.querySelectorAll('.cv-side').forEach(g=>{const [x,y]=spots[faces.findIndex(f=>f.key===Number(g.dataset.side))];g.setAttribute('transform',`translate(${x*100} ${y*100})`);});}
  const pickHalf=f=>{face=f;svg.querySelectorAll('.cv-side').forEach(g=>g.classList.toggle('on',Number(g.dataset.side)===f.key));if(ctl)ctl.show(f.key);};
  // 違規的位置照樣可以放，標成紅色，改好之前不能開始雕刻
  const faceOf=x=>faces.find(f=>f.key===x.face),clash=x=>carveClash(faceOf(x),x,items.filter(y=>y!==x&&y.face===x.face));
  const editing=()=>{if(!active)return false;toast(`先按「固定」，再做別的`);sfx.bad();return true;};
  const sizeOf=x=>carveSize(st,faceOf(x),x);
  // sx、sy 是 SVG 座標。拖到另一半那邊就換成排在那一半；不讓圖案整個拖到畫面外
  const moveTo=(x,sx,sy)=>{
    if(duo){const away=f=>{const [a,b]=spotOf({face:f.key});return Math.hypot(sx-a-f.c[0],sy-b-f.c[1]);},near=faces.find(f=>f!==face&&away(f)<away(face));
      if(near&&!full(near)){const g=svg.querySelector('.cv-item.on');x.face=near.key;pickHalf(near);if(g)svg.querySelector(`[data-side="${near.key}"]`).append(g);}}
    const r=Math.max(...face.polar)+(duo?0.15:0),[a,b]=spotOf(x);x.x=clamp(sx-a,face.c[0]-r,face.c[0]+r);x.y=clamp(sy-b,face.c[1]-r,face.c[1]+r);};
  const place=(g,x)=>g.setAttribute('transform',`translate(${x.x*100} ${x.y*100}) rotate(${x.rot*180/Math.PI}) scale(${carveScale(faceOf(x),x)*100})`);
  const show3D=()=>{if(ctl)ctl.lay(items.map(x=>({...x,k:carveScale(faceOf(x),x),lift:x===active,look:clash(x)?'bad':x===active?'on':'rest'})));};
  function paint(){
    layTabs();
    svg.innerHTML=(duo?faces:[face]).map(f=>`<g class="cv-side${f===face?' on':''}" data-side="${f.key}">${duo?`<path class="cv-half" d="${facePath(f)}"/>`:''}${ctl?'':flatFace(st,f)}`+items.map((x,i)=>x.face!==f.key?'':`<g class="cv-item${x===active?' on':''}" data-i="${i}" tabindex="0" role="button" aria-pressed="${x===active}" aria-label="${CARVE_SIZES[x.size]}${x.style}${x===active?'，編輯中，方向鍵移動，Enter 固定':'，按下可修改'}">
      <path class="cv-hit" d="M${CARVE_ART[x.style].outline.map(p=>p.map(v=>v.toFixed(1)).join(',')).join('L')}Z"/><path class="cv-body" d="${CARVE_ART[x.style].body}" fill-rule="evenodd"/>${ctl?'':`<path class="cv-line" d="${CARVE_ART[x.style].line}"/>`}</g>`).join('')+'</g>').join('');
    fitView();svg.querySelectorAll('.cv-item').forEach(g=>place(g,items[g.dataset.i]));
    const top=svg.querySelector('.cv-item.on');if(top)top.parentNode.append(top);       // 疊在一起時，編輯中的那件要點得到
    if(step==='lay'){mark();panel();}
  }
  function mark(){const bad=active&&clash(active);svg.querySelectorAll('.cv-item').forEach(g=>g.classList.toggle('bad',!!clash(items[g.dataset.i])));show3D();total();
    const note=$('#cvNote');if(note&&active){const z=sizeOf(active);$('#cvReal').textContent=`實際 ${cmText(z.size)}，成品約 ${kgText(z.net)}，要挖掉 ${kgText(z.block)}玉料`;
      note.textContent=bad?`${bad}，改好才能雕刻`:'拖曳移動，排好後按「固定」';note.classList.toggle('loss',!!bad);}}
  // 取料好壞：擺定才算，拖曳中不算
  function grade(){const e=$('#cvGrade');if(!e||!active)return;if(clash(active)){e.textContent='';return;}
    const r=carveReadings(st,faces,[active])[0],g=carveGrade(r);e.textContent=`取料${g}${r.look.crack?'・容易崩口':''}`;e.classList.toggle('loss',g==='差');}
  if(faces.length>1&&!duo)pickFace();else layOut();

  function pickFace(){
    step='pick';items=[];active=null;head.textContent='選擇切面';edit.innerHTML='';foot.hidden=false;
    side.innerHTML=`<h3>從哪一面下手</h3><p>這塊料每一面底下是同一份玉肉，只能選一面來雕。挑色好、裂少的那一面。</p>
      <p>用石頭上方的按鈕換面看，決定好再按下一步。</p><p class="note">黑線是裂，雕在裂上容易崩口，成品也會打折。</p>`;
    foot.innerHTML='<button type="button" id="cvNext" class="primary">下一步</button>';
    $('#cvNext').onclick=()=>{sfx.click();layOut();};paint();
  }
  function layOut(){
    step='lay';head.textContent='排圖案';foot.hidden=false;
    side.innerHTML=`<div class="cv-size" role="group" aria-label="新圖案的大小"><span>大小</span>${CARVE_SIZES.map((n,i)=>`<button type="button" data-size="${i}">${n}</button>`).join('')}</div>
      <div id="cvStyles">${CARVE_PRODUCTS.map(p=>`<button type="button" class="cv-style" data-style="${p.name}">${artIcon(p.name)}
        <span><b>${p.name}</b><small>${carveFitLabel(st,p.name)}・風險${p.level}・${p.wants==='不挑料'?p.wants:'看重'+p.wants}</small>
        <small>今日行情 ×${carveQuote(p.name,S.day).toFixed(2)}</small></span><em></em></button>`).join('')}</div>
      <p class="note">行情每天變動，雕好可以等好價再賣。沒用到的料和崩口的那件當邊料直接兌現，剩下的越完整越值錢。值不值錢主要看取料：落在好色上、避開裂、棉和黑點，款式對味，不一定要雕滿。平安扣、手鐲素面，瑕疵藏不住；貔貅、擺件紋路多，影響減半。</p>`;
    foot.innerHTML=`<div class="cv-sum" id="cvSum" role="status"></div>${st.piece&&faces.length>1?'<button type="button" id="cvBack">換切面</button>':''}<button type="button" id="cvGo" class="primary">雕刻</button>`;
    fillIcons();
    const back=$('#cvBack');if(back)back.onclick=()=>{if(!items.length||confirm('換切面會清掉排好的圖案，要換嗎？')){active=null;pickFace();show3D();}};
    document.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>{size=Number(b.dataset.size);sfx.click();panel();});
    document.querySelectorAll('[data-style]').forEach(b=>b.onclick=()=>{
      if(editing())return;
      // 先找選中的那一半，放不下就找另一半；兩半都沒有空位就先放中間
      const open=[face,...(duo?faces.filter(f=>f!==face):[])].filter(f=>!full(f));
      if(!open.length){toast(`每一面最多 ${CARVE_PER_FACE} 件`);sfx.bad();paint();return;}
      const want={style:b.dataset.style,size};let at=null;
      for(const f of open){at=carveSpot(f,{...want,face:f.key},items.filter(x=>x.face===f.key));if(at)break;}
      at||={...want,face:open[0].key,x:open[0].c[0],y:open[0].c[1],rot:0};pickHalf(faceOf(at));
      at.id=++count;items.push(at);active=at;sfx.click();paint();});
    $('#cvGo').onclick=start;
    paint();
  }
  function panel(){
    edit.innerHTML=active?`<span id="cvNote" role="status"></span><span id="cvGrade"></span><span class="cv-real" id="cvReal"></span><label>角度<input type="range" id="cvRot" min="-180" max="180" step="5" value="${Math.round(active.rot*180/Math.PI)}"></label>
      <div class="cv-size" role="group" aria-label="這一件的大小">${CARVE_SIZES.map((n,i)=>`<button type="button" data-resize="${i}" class="${active.size===i?'on':''}" aria-pressed="${active.size===i}">${n}</button>`).join('')}</div>
      <button type="button" id="cvDel">刪除</button><button type="button" id="cvFix" class="primary">固定</button>`
      :`<span>${items.some(x=>duo||x.face===face.key)?'點一下圖案可以移動、旋轉、換大小或刪除。':'從清單選款式，圖案會浮現在切面上。'}${duo?'新圖案會放在亮框的那一半，點石頭可以換。':''}</span>`;
    if(active){mark();grade();
      $('#cvRot').oninput=e=>{active.rot=e.target.value*Math.PI/180;place(svg.querySelector('.cv-item.on'),active);mark();};$('#cvRot').onchange=grade;
      $('#cvFix').onclick=()=>{sfx.click();active=null;paint();};
      $('#cvDel').onclick=()=>{sfx.click();items=items.filter(x=>x!==active);active=null;paint();};
      edit.querySelectorAll('[data-resize]').forEach(b=>b.onclick=()=>{
        active.size=Number(b.dataset.resize);sfx.click();paint();});}
    document.querySelectorAll('[data-size]').forEach(b=>{const on=Number(b.dataset.size)===size;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
    document.querySelectorAll('.cv-style em').forEach((e,i)=>{e.textContent=fmt$(CARVE_PRODUCTS[i].fees[size]);});
    total();
  }
  function total(){
    const used=items.reduce((s,x)=>s+sizeOf(x).block,0),c=carveCost(items),go=$('#cvGo'),wrong=items.map(x=>[x,clash(x)]).filter(x=>x[1]);if(!go)return;
    go.disabled=!items.length||c.total>S.money||wrong.length>0||Boolean(active);
    $('#cvSum').innerHTML=(items.length?`<b>${items.length} 件・工費 ${fmt$(c.total)}</b>${c.total>S.money?'<small class="loss">現金不足</small>':''}<small>用料 ${kgText(used)}，佔這塊玉石 ${(used/st.weightKg*100).toFixed(1)}%，其餘當邊料</small>`:'<small>還沒排圖案</small>')
      +(wrong.length?`<small class="loss">不能雕刻：${wrong.map(([x,why])=>`${faces.length>1&&!st.piece?faceOf(x).name:''}${CARVE_SIZES[x.size]}${x.style}${why}`).join('、')}</small>`:active?'<small>按「固定」後才能雕刻</small>':'');
  }
  // 拖曳：只有編輯中的那件會動，放開後仍在編輯；沒有編輯中的圖案時，點一件就開始編輯
  let drag=null;
  const point=e=>{const m=svg.getScreenCTM(),p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());return [p.x/100,p.y/100];};
  svg.onpointerdown=e=>{if(step!=='lay')return;const g=e.target.closest('.cv-item'),x=g?items[g.dataset.i]:null;
    if(x&&x===active){const [px,py]=point(e);const [a,b]=spotOf(x);drag={dx:x.x+a-px,dy:x.y+b-py,moved:false,id:e.pointerId};svg.setPointerCapture(e.pointerId);e.preventDefault();}
    else drag={tap:x,sx:e.clientX,sy:e.clientY,id:e.pointerId};};
  svg.onpointermove=e=>{if(!drag||drag.id!==e.pointerId||'tap' in drag)return;
    const [px,py]=point(e),nx=px+drag.dx,ny=py+drag.dy;const [a,b]=spotOf(active);if(!drag.moved&&Math.hypot(nx-a-active.x,ny-b-active.y)<0.015)return;
    drag.moved=true;moveTo(active,nx,ny);place(svg.querySelector('.cv-item.on'),active);mark();};
  svg.onpointerup=e=>{const d=drag;drag=null;if(!d)return;
    if('tap' in d){if(Math.hypot(e.clientX-d.sx,e.clientY-d.sy)>10)return;
      if(!d.tap){const g=duo&&!active&&e.target.closest?document.elementsFromPoint(e.clientX,e.clientY).find(q=>q.classList.contains('cv-half')):null,f=g&&faces.find(f=>f.key===Number(g.parentNode.dataset.side));
        if(f&&f!==face){face=f;sfx.click();paint();}return;}
      if(editing())return;face=faceOf(d.tap);active=d.tap;sfx.click();paint();return;}
    if(d.moved){sfx.click();layTabs();grade();}};
  svg.onpointercancel=()=>{drag=null;};
  svg.onkeydown=e=>{const g=e.target.closest('.cv-item');if(!g||step!=='lay')return;const x=items[g.dataset.i],move={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    const refocus=()=>{const n=svg.querySelector(`[data-i="${items.indexOf(x)}"]`);if(n)n.focus();};
    if(e.key==='Enter'||e.key===' '){e.preventDefault();if(x===active)active=null;else if(editing())return;else{active=x;face=faceOf(x);}paint();refocus();}
    else if(move&&x===active){e.preventDefault();const [a,b]=spotOf(x),was=x.face;moveTo(x,x.x+a+move[0]*0.03,x.y+b+move[1]*0.03);place(g,x);mark();grade();layTabs();if(x.face!==was)refocus();}
    else if(e.key==='Delete'&&x===active){items=items.filter(y=>y!==x);active=null;paint();}};
  async function start(){
    if(active||items.some(clash))return;const c=carveCost(items);
    if(!confirm(`確定雕刻 ${items.length} 件？\n${items.map(x=>`${CARVE_SIZES[x.size]}${x.style} ${fmt$(carveStyle(x.style).fees[x.size])}`).join('、')}\n工費合計 ${fmt$(c.total)}\n這塊玉石會全部用掉，開始後不能取消。${hasReport(S,st)?'':'\n還沒領鑑定書，雕刻後就不能再申請。'}`))return;
    const out=applyCarve(S,st,{faces,items},rng);
    if(!out.ok){toast(out.reason);sfx.bad();return;}
    log(`雕刻 ${out.results.length} 件，完成 ${out.made.length} 件${out.scrap?`，邊料兌現 ${fmt$(out.scrap)}`:''}`);
    save();step='carve';
    // 結果已經存檔，接下來只是演出：中途關掉或跳過都不影響
    if(ctl){
      const box=$('#cvStatus'),say=(text,k)=>{box.querySelector('.wb-status-label').textContent=text;box.querySelector('.wb-status-track i').style.width=`${Math.round(k*100)}%`;box.querySelector('.wb-status-pct').textContent='';};
      head.textContent='雕刻中';stage.classList.add('carving');tabs.innerHTML='';edit.innerHTML='';box.hidden=false;
      side.innerHTML=`<h3>師傅下刀了</h3><ol class="cv-list">${items.map((x,i)=>`<li data-n="${i}">${CARVE_SIZES[x.size]}${x.style}</li>`).join('')}</ol>`;
      foot.innerHTML=`${items.length>1?'<button type="button" id="cvNextOne">跳過這件</button>':''}<button type="button" id="cvSkip">全部跳過</button>`;$('#cvSkip').onclick=()=>ctl.skip();
      const one=$('#cvNextOne');if(one)one.onclick=()=>ctl.skipOne();
      const at=x=>items.findIndex(y=>y.id===x.id);
      say('石頭架穩，準備下刀',0);
      let sound='';const hum=kind=>{if(kind===sound)return;sound=kind;stopNoise();if(kind)startNoise(kind);};
      await ctl.carve(items.map((x,i)=>({...x,k:carveScale(faces.find(f=>f.key===x.face),x),broke:out.results[i].broke})),{
        onStep:(x,stage,done)=>{hum({切胚:'saw',粗雕:'polish',細雕:'rub',拋光:'polish'}[stage]||'');
          if(!x){say('取下成品',done);side.querySelectorAll('.now').forEach(l=>l.classList.remove('now'));return;}
          say(`${stage}・${CARVE_SIZES[x.size]}${x.style}`,done);side.querySelectorAll('li').forEach(l=>l.classList.toggle('now',Number(l.dataset.n)===at(x)));},
        onBreak:x=>{sfx.bad();const l=side.querySelector(`[data-n="${at(x)}"]`);if(l)l.classList.add('loss');}});
      stopNoise();
      if(!stage.isConnected){checkQuests();return;}
    }
    // 邊料的樣子：有 3D 就拍下挖空的石頭，沒有就畫出切面上的洞
    let left=[];try{if(ctl)left=await ctl.leftover({w:720,h:528});}catch(e){console.warn('邊料照片拍不出來',e);}
    out.left=faces.filter(f=>items.some(x=>x.face===f.key)).map(f=>{const here=items.map((x,i)=>({...x,broke:out.results[i].broke})).filter(x=>x.face===f.key),took=here.filter(x=>!x.broke).length;
      const scar=x=>{const a=CARVE_ART[x.style];return `<g transform="translate(${x.x*100} ${x.y*100}) rotate(${x.rot*180/Math.PI}) scale(${carveScale(f,x)*100})"><path d="${a.body}" fill-rule="evenodd" fill="rgba(0,16,8,${x.broke?0.35:0.72})" stroke="rgba(240,250,238,.6)" stroke-width="1.2"/>${x.broke?`<path class="cv-line" d="${a.line}"/><path d="M-6-46 4-20-8 2 6 24-2 46" fill="none" stroke="#0c0e0a" stroke-width="2"/>`:''}</g>`;};
      return {name:faces.length>1&&!st.piece?`邊料・${f.name}`:'邊料',note:[took?`挖走 ${took} 件`:'',took<here.length?`${here.length-took} 件崩口留在上面`:''].filter(Boolean).join('，'),
        shot:(left.find(s=>s.key===f.key)||{}).shot,flat:`<svg viewBox="${faceBox(f).join(' ')}" aria-hidden="true">${flatFace(st,f)}${here.map(scar).join('')}</svg>`};});
    checkQuests();render();showCarved(out);
  }
}
function showCarved(out){
  const total=out.made.reduce((s,x)=>s+appraise(x,S.marketMult).total,0),broken=out.results.length-out.made.length;
  openSheet({cls:'sheet-carve',title:'雕刻完成',meta:[['完成',`${out.made.length} 件`],...(broken?[['崩口',`${broken} 件`]]:[])],
    left:`<div class="cv-made">${out.results.map((r,i)=>`<figure class="${r.broke?'broke':''}">${r.broke?artIcon(r.style):`<canvas data-made="${i}"></canvas>`}
      <figcaption><b>${CARVE_SIZES[r.size]}${r.style}</b><small>${r.broke?`${r.crack?'沿裂':''}崩口，併入邊料`:`${kgText(r.stone.weightKg)}・${fmt$(appraise(r.stone,S.marketMult).total)}`}</small></figcaption></figure>`).join('')}<div class="cv-rest">${(out.left||[]).map((l,i)=>`<figure class="cv-left"><div data-left="${i}">${l.shot?'':l.flat}</div><figcaption><b>${l.name}</b><small>${l.note}</small></figcaption></figure>`).join('')}</div></div>`,
    side:`<div class="figure price-figure"><span>成品估價合計</span><b>${fmt$(total)}</b><small>今天的行情，之後每天變動</small></div>
      <dl class="facts"><div><dt>邊料兌現（${kgText(out.scrapKg)}）</dt><dd>+${fmt$(out.scrap)}</dd></div><div><dt>花費</dt><dd>−${fmt$(out.total)}</dd></div></dl>
      <p>${out.made.length?'成品已放進「庫存」，可以收藏、看買家出價，或等行情好再賣。':'這次全都崩口了，料已當邊料兌現。'}</p>`,
    actions:'<button type="button" id="cvDone" class="primary">完成</button>'});
  (out.left||[]).forEach((l,i)=>{if(l.shot)$(`[data-left="${i}"]`).append(l.shot);});
  fillIcons();document.querySelectorAll('[data-made]').forEach(cv=>{drawThumb(cv,out.results[cv.dataset.made].stone);cv.onclick=()=>openReveal(out.results[cv.dataset.made].stone);});
  if(out.made.length)sfx.sparkle();else sfx.bad();
  $('#closeBtn').onclick=$('#cvDone').onclick=()=>{closeModal();tab='inventory';render();};
}

// ---- 工作臺（自己動手）與解石檔口（師傅代切）----
function equipRow(id){
  const e=EQUIPMENT.find(x=>x.id===id),lv=ensureWorkshopState(S).equipment[id],cost=upgradeCost(id,lv);
  return `<div class="equip-row"><div><b>${e.name} Lv.${lv}</b><small>${e.desc}</small></div>
    <button data-up="${id}" ${cost===null?'disabled':''}>${cost===null?'最高級':'升級 '+fmt$(cost)}</button></div>`;
}
function wireEquip(root,after){
  root.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{
    if(busy)return;
    const r=applyUpgrade(S,b.dataset.up),name=EQUIPMENT.find(e=>e.id===b.dataset.up).name;
    if(r.ok){sfx.upgrade();toast(`${name}升級至 Lv.${r.level}`);log(`${name}升級 Lv.${r.level}，${fmt$(r.cost)}`);save();}
    else{sfx.bad();toast(r.reason+(r.cost?'（需 '+fmt$(r.cost)+'）':''));}
    after();});
}
function stoneRow(st,info,buttons,name=pieceName(st)){
  const el=document.createElement('article');el.className='stone-row';
  el.innerHTML=`<canvas width="300" height="220" aria-hidden="true"></canvas>
    <div><b>${name}</b><small>${info}</small></div><div class="row"></div>`;
  drawThumb(el.querySelector('canvas'),st);
  for(const [label,fn,cls] of buttons){const b=document.createElement('button');b.type='button';
    b.textContent=label;if(cls)b.className=cls;b.onclick=fn;el.querySelector('.row').appendChild(b);}
  return el;
}
function stoneList(main,title,stones,empty,row){
  const box=document.createElement('section');box.innerHTML=`<h3>${title}${stones.length?`（${stones.length}）`:''}</h3>`;
  if(stones.length){const list=document.createElement('div');list.className='stone-list';
    stones.forEach(st=>list.appendChild(row(st)));box.appendChild(list);}
  else box.insertAdjacentHTML('beforeend',`<p class="note">${empty}</p>`);
  main.appendChild(box);
}
const roughStones=()=>S.inventory.filter(s=>s.state==='rough'&&!s.divine&&!s.pledged);
const roughInfo=st=>`${st.weightKg} kg・可切 ${cutsLeft(st)} 刀<br>買入 ${fmt$(st.boughtFor||st.price)}<br>${esc(windowLabel(st))}`;
const partStones=()=>S.inventory.filter(s=>s.state==='part'&&!s.pledged);
const craftStones=()=>S.inventory.filter(s=>!isRaw(s)&&!s.carved&&!s.divine&&!s.pledged);
function renderBench(main){
  const parts=partStones(),rough=roughStones();
  pageHead(main,'解石',parts.length+rough.length?'自己切，或交給師傅':'',
    '自己切：一刀一刀來，越大的石頭能切越多刀，整顆原石最多 3 刀。每切一刀，大塊留在臺上，小塊變成獨立的石頭放進庫存；隨時可以收刀，看估價、拋光、雕刻或賣掉。<br>師傅切：一次付清、一次切好，會盡量避開裂紋，但不保證切在顏色最好的位置；用的是檔口的器材，跟你的器材等級無關。');
  if(parts.length)stoneList(main,'切到一半',parts,'',st=>stoneRow(st,`${st.weightKg} kg・還能切 ${cutsLeft(st)} 刀<br>分攤成本 ${fmt$(st.boughtFor)}<br>約值 ${guessText(st)}`,
    [['繼續切',()=>openWorkbench(st,true,'cut'),'primary'],['收刀看估價',()=>settleStone(st)]]));
  if(rough.length||!parts.length)stoneList(main,'待解石',rough,'沒有未切開的原石，先去市場挑一塊。',
    st=>stoneRow(st,roughInfo(st),[['自己切',()=>openWorkbench(st,true,'cut'),'primary'],[`師傅切 ${fmt$(masterFee(st))}`,()=>openShop(st)]]));
}
function renderCraft(main){
  const list=craftStones();
  pageHead(main,'加工',list.length?'拋光、雕刻、鑑定':'','拋光提升表面光澤，估價會跟著好一點。雕刻要自己排圖案，成品放進庫存。鑑定書評的是整顆原石，鑑定過的賣給買家時聲望加倍。');
  stoneList(main,'玉料',list,'切開的玉料會出現在這裡，可以拋光、雕刻、鑑定。',st=>{
    const w=ensureWorkshopStone(st),polished=w.polish.done,done=hasReport(S,st),acts=[];
    if(!polished)acts.push(['拋光',()=>openWorkbench(st,true,'polish'),'primary']);
    if(!carveBlocked(S,st))acts.push(['雕刻',()=>openCarve(st),polished?'primary':'']);
    acts.push(['鑑定書',()=>openWorkbench(st,true,'report')]);
    return stoneRow(st,`${esc(zhongOf(st))}・${esc(st.color)}・${st.weightKg} kg<br>估價 ${fmt$(appraise(st,S.marketMult).total)}<br>${polished?`已拋光 ${Math.round(w.polish.gloss*100)}%`:'未拋光'}・${done?'已鑑定':'未鑑定'}`,acts);});
}
function renderGear(main){
  main.innerHTML=`<h2>器材升級</h2><div class="equip-list">${EQUIPMENT.map(e=>equipRow(e.id)).join('')}</div>`;
  wireEquip(main,render);
}
function openShop(st){
  const fee=masterFee(st);
  openSheet({title:'解石檔口',meta:[['原石',`${esc(st.origin)}・${esc(st.skin)}`],['重量',`${st.weightKg} kg`],['買入',fmt$(st.boughtFor||st.price)]],
   left:`<div class="wb-wrap"><div id="sh3d" class="wb-3d"></div><canvas id="shCv" width="540" height="410"></canvas>${statusBar('shStatus')}</div>`,
   side:`<div class="figure"><span>師傅代切費</span><b>${fmt$(fee)}</b><small>自己切第一刀 ${fmt$(cutFee(st,ensureWorkshopState(S).equipment.cutter))}</small></div>
   <p>師傅先避裂、求穩，一次切好；不保證切在顏色最好的位置。</p><p class="note">交出去就不能反悔。</p>`,
   actions:`<button id="shSelf">我自己切</button><button id="shGo" class="primary">交給師傅（${fmt$(fee)}）</button>`});
  drawStone($('#shCv'),st,{revealed:0});
  let ctl=null;
  tryMount3D($('#sh3d'),st,{mode:'rotate',revealed:0,sign:'解 石 檔 口'},c=>{ctl=c;$('#shCv').style.display='none';});
  $('#closeBtn').onclick=()=>{closeModal();render();};
  $('#shSelf').onclick=()=>openWorkbench(st,true,'cut');
  $('#shGo').onclick=()=>{
    if(busy)return;
    const why=masterBlocked(S,st);if(why){toast(why);sfx.bad();return;}
    const box=$('#shStatus'),steps=['師傅繞著石頭看了一圈','畫好線，準備下刀','切割中・冷卻水噴灑','收鋸，沖水看切面'];
    box.hidden=false;setBusy(true);let at=-1;
    // 動畫跑完才扣款並套用結果，中途離開等於沒切。
    animate(50,0.017,t=>{
      const i=t<0.18?0:t<0.32?1:t<0.88?2:3;
      if(i!==at){at=i;box.querySelector('.wb-status-label').textContent=steps[i];
        if(i===2){startNoise('saw');if(ctl)ctl.setState({equipment:{cutter:'operating'}});}
        if(i===3){stopNoise();sfx.cut();if(ctl)ctl.setState({equipment:null});}}
      box.querySelector('i').style.width=Math.round(t*100)+'%';
    },()=>{
      stopNoise();setBusy(false);
      const r=applyMasterCut(S,st);if(!r.ok){toast(r.reason);return;}
      log(`解石檔口代切 ${st.origin} ${st.weightKg}kg，${fmt$(r.fee)}`);finishReveal(st);});
  };
}

// ---- V26 銀行分頁：翡翠商業銀行（活期/定存/信用貸款/抵押/信用）----
function renderBank(main){
  const b=ensureBank(S),cl=creditLimit(S),a=cl.assets;
  const fixedTotal=b.fixed.reduce((s,d)=>s+d.principal,0);
  const loanTotal=b.loans.reduce((s,l)=>s+loanOwed(l),0);
  const pct=r=>(r*100).toFixed(3)+'%';
  const termOpts=sel=>LOAN_TERMS.map(d=>`<option value="${d}"${d===sel?' selected':''}>${d} 日</option>`).join('');
  const late=b.loans.some(l=>l.overdueDays>0);
  pageHead(main,'翡翠商業銀行',`信用 ${b.creditScore}・第 ${S.day} 天`,'存款利率永遠低於貸款利率，借錢存錢不會賺。抵押品由銀行保管鎖定，還清歸還；逾期超過補救期就會被拍賣。');
  const box=document.createElement('div');main.appendChild(box);
  box.innerHTML=`
  <div class="bank-grid">
   <div>現金<b>${fmt$(S.money)}</b></div><div>存款<b>${fmt$(b.savings+fixedTotal)}</b></div>
   <div>未償貸款<b>${fmt$(loanTotal)}</b></div><div>可貸額度<b>${fmt$(cl.limit)}</b></div>
  </div>
  <div class="secs">
  ${b.loans.length?`${sec('bkOwe','我的貸款',late?'<b class="danger">已逾期</b>':fmt$(loanTotal),true)}
   <div id="bkLoanList">${b.loans.map(l=>`<div class="bank-item${l.overdueDays>0?' overdue':''}">
     <span>${l.kind==='collateral'?'抵押貸款':'信用貸款'}${l.collateralName?'・'+esc(l.collateralName):''}<br>尚欠 <b>${fmt$(loanOwed(l))}</b>（本金 ${fmt$(Math.round(l.remaining))}＋利息 ${fmt$(Math.round(l.interestDue))}${l.lateFees>0?'＋逾期費 '+fmt$(Math.round(l.lateFees)):''}）<br>日利率 ${pct(l.rate)}｜第 ${l.dueDay} 天到期${l.overdueDays>0?`｜<b class="danger">已逾期 ${l.overdueDays} 日${l.kind==='collateral'?'，補救期剩 '+Math.max(0,7-l.overdueDays)+' 日，期滿拍賣抵押品':'，銀行催收中'}</b>`:''}</span>
     <span class="bank-row"><input type="number" inputmode="numeric" min="0" step="1000" placeholder="還款金額" data-repayamt="${esc(l.id)}" aria-label="還款金額">
     <button data-repay="${esc(l.id)}">還款</button><button data-repayall="${esc(l.id)}" class="primary">全額還清</button></span></div>`).join('')}</div>
  </details>`:''}
  ${sec('bkSave','活期存款',fmt$(b.savings),!b.loans.length)}
   <p>日利率 ${pct(SAVINGS_RATE)}，當日存入隔日計息，最低存入 NT$1,000。</p>
   <div class="bank-row"><input id="bkAmt" type="number" inputmode="numeric" min="0" step="1000" placeholder="金額" aria-label="活期金額">
   <button id="bkDep" class="primary">存入</button><button id="bkWd">提款</button>
   <button id="bkDepAll">現金全存</button><button id="bkWdAll">全部提出</button></div>
  </details>
  ${sec('bkFixed','定期存款',b.fixed.length?fmt$(fixedTotal):'尚無')}
   <p>最低 NT$10,000，可開多筆，到期本息轉入活期。</p>
   <div class="bank-row"><input id="bkFxAmt" type="number" inputmode="numeric" min="0" step="1000" placeholder="金額" aria-label="定存金額">
   <select id="bkFxDays" aria-label="定存期限">${FIXED_PLANS.map(p=>`<option value="${p.days}">${p.days} 日・日利率 ${pct(p.rate)}</option>`).join('')}</select>
   <button id="bkFxOpen" class="primary">開定存</button></div>
   ${rule('提前解約依存放進度給 0／10／30／50% 的利息，不扣本金。')}
   <div id="bkFxList">${b.fixed.length?b.fixed.map(d=>`<div class="bank-item">
     <span>${d.days} 日定存 <b>${fmt$(d.principal)}</b><br>已累積利息約 ${fmt$(Math.round(d.accrued))}<br>第 ${d.maturityDay} 天到期（剩 ${Math.max(0,d.maturityDay-S.day)} 天）｜提前解約利息 ${Math.round(fixedEarlyFraction(d,S.day)*100)}%</span>
     <button data-fxclose="${esc(d.id)}">提前解約</button></div>`).join(''):'<p class="empty">尚無定期存款。</p>'}</div>
  </details>
  ${sec('bkLoan','信用貸款',`可貸 ${fmt$(cl.limit)}`)}
   <p>日利率 ${pct(cl.rate)}，到期一次還本付息，可提前還款。逾期會扣信用並加收逾期費。${cl.floorLimit>0?`<br><b>破產保護最低額度 ${fmt$(cl.floorLimit)} 已啟用</b>（流動資產與可售玉石估值皆低於 NT$1,000；未還清前不可重複申請）`:''}</p>
   <div class="bank-row"><input id="bkLoanAmt" type="number" inputmode="numeric" min="0" step="1000" placeholder="借款金額" aria-label="貸款金額">
   <select id="bkLoanDays" aria-label="貸款期限">${termOpts(30)}</select>
   <button id="bkLoanGo" class="primary">申請貸款</button></div>
   ${rule(`可貸額度＝淨資產 ${fmt$(a.net)} × 信用係數 ${cl.coeff} × 聲望係數 ${cl.repCoeff}－已用 ${fmt$(cl.used)}。按時還清信用 +8。`)}
  </details>
  ${sec('bkCol','原石抵押融資',`可抵押 ${[...S.inventory,...S.collection].filter(st=>!st.divine&&!st.pledged).length} 件`)}
   <p>抵押期間不能賣、切或雕，還清歸還；逾期 7 日會被拍賣。</p>
   ${rule('銀行自己估值，未切開的只認保守估值。可貸比例：未開窗 35%、開窗 45%、已切 55%、雕刻 50–65%、收藏 70%。神石不可抵押。')}
   <div class="bank-row"><label>抵押期限 <select id="bkColDays" aria-label="抵押期限">${termOpts(30)}</select></label></div>
   <div id="bkColList"></div>
  </details>
  ${sec('bkCredit','信用中心',`${b.creditScore} / 1000`)}
   <table class="breakdown">${[['信用係數',cl.coeff],[`聲望係數（${esc(levelTitle(S.rep))}）`,cl.repCoeff],['按時還清',b.history.onTime+' 次'],['逾期還清',b.history.late+' 次'],['違約拍賣',b.history.defaults+' 次'],
     ['累計借款',fmt$(b.history.totalBorrowed)],['累計還款',fmt$(b.history.totalRepaid)],['現金',fmt$(a.cash)],['活期',fmt$(a.savings)],['定存',fmt$(a.fixed)],['翡翠估值',fmt$(a.stones)],['負債','−'+fmt$(a.debt)],['淨資產（銀行認列）',`<b>${fmt$(a.net)}</b>`]]
     .map(([k,v])=>`<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
  </details>
  ${sec('bkLog','交易紀錄',`${Math.min(15,b.transactions.length)} 筆`)}
   <ul class="log">${b.transactions.slice(0,15).map(t=>`<li>第 ${t.day} 天｜${esc(t.type)} ${t.amount>=0?'+':'−'}${fmt$(Math.abs(t.amount))}｜${esc(t.note)}</li>`).join('')||'<li>尚無銀行交易</li>'}</ul>
  </details>
  </div>`;wireSecs(box);
  const numOf=id=>Math.floor(Number(main.querySelector(id).value)||0);
  const act=r=>{if(!r.ok){toast(r.reason);sfx.bad();return false;}sfx.coin();render();return true;};
  main.querySelector('#bkDep').onclick=()=>{if(act(bankDeposit(S,numOf('#bkAmt'))))toast('已存入活期');};
  main.querySelector('#bkWd').onclick=()=>{if(act(bankWithdraw(S,numOf('#bkAmt'))))toast('已提款');};
  main.querySelector('#bkDepAll').onclick=()=>{if(act(bankDeposit(S,S.money)))toast('現金已全數存入活期');};
  main.querySelector('#bkWdAll').onclick=()=>{if(act(bankWithdraw(S,b.savings)))toast('活期已全部提出');};
  main.querySelector('#bkFxOpen').onclick=()=>{
    if(act(bankFixedOpen(S,numOf('#bkFxAmt'),Number(main.querySelector('#bkFxDays').value))))toast('定存已開立');};
  main.querySelectorAll('[data-fxclose]').forEach(btn=>btn.onclick=()=>{
    const r=bankFixedClose(S,btn.dataset.fxclose);
    if(r.ok){log(`定存提前解約，取回 ${fmt$(r.total)}`);toast(`已解約，取回 ${fmt$(r.total)}（利息 ${fmt$(r.interest)}）`);sfx.coin();render();}
    else{toast(r.reason);sfx.bad();}});
  main.querySelector('#bkLoanGo').onclick=()=>{
    const r=bankCreditLoan(S,numOf('#bkLoanAmt'),Number(main.querySelector('#bkLoanDays').value));
    if(r.ok){log(`信用貸款 ${fmt$(r.loan.principal)}，第 ${r.loan.dueDay} 天到期`);toast('貸款已入帳，記得到期還款');sfx.coin();render();}
    else{toast(r.reason);sfx.bad();}};
  main.querySelectorAll('[data-repay]').forEach(btn=>btn.onclick=()=>{
    const inp=main.querySelector(`[data-repayamt="${btn.dataset.repay}"]`);
    const r=bankRepayLoan(S,btn.dataset.repay,Math.floor(Number(inp.value)||0));
    if(r.ok){log(`銀行貸款還款 ${fmt$(r.paid)}`);toast(r.remaining>0?`已還 ${fmt$(r.paid)}，尚欠 ${fmt$(r.remaining)}`:`貸款還清！信用 +${r.creditDelta}${r.released?'，抵押品已歸還':''}`);sfx.coin();render();}
    else{toast(r.reason);sfx.bad();}});
  main.querySelectorAll('[data-repayall]').forEach(btn=>btn.onclick=()=>{
    const r=bankRepayLoan(S,btn.dataset.repayall);
    if(r.ok){log(`銀行貸款還清 ${fmt$(r.paid)}`);toast(`貸款還清！信用 +${r.creditDelta}${r.released?'，抵押品已歸還':''}`);sfx.coin();render();}
    else{toast(r.reason);sfx.bad();}});
  const colList=main.querySelector('#bkColList');
  const eligible=[...S.inventory,...S.collection].filter(st=>!st.divine);
  if(!eligible.length)colList.innerHTML='<p class="empty">沒有可抵押的原石/收藏品，先去市場買一塊。</p>';
  eligible.forEach(st=>{
    const val=bankValuation(S,st),ratio=collateralRatio(S,st),max=Math.floor(val*ratio);
    const row=document.createElement('div');row.className='bank-item';
    row.innerHTML=`<span><b>${esc(st.origin)}・${esc(st.skin)}${st.carvedAs?'・'+esc(st.carvedAs):''}</b> ${st.weightKg} kg<br>${st.pledged?(String(st.pledged).startsWith('ug:')?'抵押中（暗金會保管）':'抵押中（銀行保管）'):`銀行估值 ${fmt$(val)} × ${Math.round(ratio*100)}%＝最高可貸 ${fmt$(max)}`}</span>`;
    if(!st.pledged&&max>=1000){
      const wrap=document.createElement('span');wrap.className='bank-row';
      wrap.innerHTML=`<input type="number" inputmode="numeric" min="0" step="1000" value="${max}" aria-label="抵押借款金額">
        <button class="primary">抵押借款</button>`;
      wrap.querySelector('button').onclick=()=>{
        const r=bankCollateralLoan(S,st,Math.floor(Number(wrap.querySelector('input').value)||0),
          Number(main.querySelector('#bkColDays').value));
        if(r.ok){log(`抵押 ${st.origin}・${st.skin}，借款 ${fmt$(r.loan.principal)}`);
          toast('抵押完成，借款入帳；物品由銀行保管');sfx.coin();render();}
        else{toast(r.reason);sfx.bad();}};
      row.appendChild(wrap);
    }
    colList.appendChild(row);
  });
}

// ---- V27 地下錢莊：暗金會（黑金昏暗風，與銀行對比）----
function renderUnderground(main){
  const unlock=undergroundUnlocked(S),u=ensureUnderground(S);
  const pct=r=>(r*100).toFixed(2)+'%';
  if(!unlock.unlocked){
    main.innerHTML=`<div class="ug-wrap"><h2>市場後巷</h2>
    <p class="ug-note">巷子深處有扇黑金色的門，門縫透出昏黃的光。門口的人打量你一眼，搖搖頭：「還不是時候。」</p>
    <section class="ug-sec"><h3>還差什麼</h3>
    <p>${unlock.missing.map(m=>esc(m)).join('<br>')}</p>
    <p class="ug-note">解鎖條件：第 5 天・聲望 80・完成交易 3 次。先在市場站穩腳步，再來談錢。</p></section></div>`;
    return;
  }
  const ev=u.event&&S.day<=u.event.untilDay?u.event:null;
  const crashF=ev&&ev.type==='crash'?0.8:1;
  const planOpts=sel=>UG_PLANS.map(p=>`<option value="${p.id}"${p.id===sel?' selected':''}>${p.name}｜${fmt$(p.min)}–${fmt$(p.max)}｜${p.days} 日｜日息 ${pct(p.rate)}</option>`).join('');
  const debt=ugDebtTotal(S),limit=ugUnsecuredLimit(S);
  const lateUg=u.loans.some(l=>l.overdueDays>0),s=(id,title,value,open)=>sec(id,title,value,open,'ug-sec');
  main.innerHTML=`<div class="ug-wrap"><h2>暗金會</h2>
  <p class="ug-note">日息是銀行的數倍；逾期會催收、強制拍賣、重創聲望。借之前先看清楚總成本。</p>
  ${ev?`<p class="ug-event">⚠ ${esc(ev.name)}：${esc(ev.note)}（至第 ${ev.untilDay} 天）</p>`:''}
  <div class="bank-grid ug-grid">
   <div>現金<b>${fmt$(S.money)}</b></div><div>暗金會總欠款<b>${fmt$(debt)}</b></div>
   <div>無抵押額度<b>${fmt$(limit)}</b></div><div>嚴重違約<b>${u.defaultCount||0} 次</b></div>
  </div>
  <div class="secs">
  ${s('ugDebt','我的債務',lateUg?'<b class="danger">已逾期</b>':u.loans.length?`${u.loans.length} 筆・${fmt$(debt)}`:'無',u.loans.length>0)}<div id="ugLoanList"></div></details>
  ${s('ugBorrow','無抵押借款',`額度 ${fmt$(limit)}`,!u.loans.length)}
   <p>不審信用、立即入帳，同時最多 2 筆。不能拿新借款還舊的暗金會借款。</p>
   <div class="bank-row"><select id="ugPlan" aria-label="借款方案">${planOpts('merchant')}</select>
   <input id="ugAmt" type="number" inputmode="numeric" min="0" step="1000" placeholder="借款金額" aria-label="借款金額">
   <button id="ugBorrowGo" class="primary">確認借款</button></div>
   <p id="ugCost" class="ug-cost"></p>
  </details>
  ${s('ugCol','抵押借款',`可抵押 ${[...S.inventory,...S.collection].filter(st=>!st.divine&&!st.pledged).length} 件`)}
   <p>抵押期間不能賣、切或雕，還清歸還；逾期 6–7 日強制拍賣。同時最多 3 筆。</p>
   ${rule('可貸比例：未開窗 20%、開窗 28%、已切 35%、雕刻 30–40%、收藏 45%。神石不可抵押。')}
   <div class="bank-row"><label>方案 <select id="ugColPlan" aria-label="抵押借款方案">${planOpts('merchant')}</select></label></div>
   <div id="ugColList"></div>
  </details>
  ${s('ugJob','特殊委託',u.loans.length?'跑腿減息':'暫無')}
   <p>每筆借款最多領 2 個，減息上限為原始利息 40%，不免本金。借款後完成的才算。</p>
   <div id="ugMissionList"></div>
  </details>
  ${s('ugInfo','逾期後果與情報',ev?esc(ev.name):'')}
   <p>${ev?`目前事件：<b>${esc(ev.name)}</b>，${esc(ev.note)}，至第 ${ev.untilDay} 天。`:'後巷最近風平浪靜。'}</p>
   <p>逾期 1 日：提醒<br>2–3 日：信用 -10，停止新借<br>4–5 日：銀行額度 -20%<br>6–7 日：抵押品強制拍賣<br>8 日以上：聲望 -100、信用 -80、停借<br>逾期費上限為本金 15%。</p>
   <p>正常還清銀行信用 +2；嚴重違約 -30；強制拍賣 -50。債務協商 30 日一次：延期 14 日，代價聲望 -30、信用 -20。還款保留基本現金 NT$5,000（全額還清除外）。</p>
   ${(u.transactions&&u.transactions.length)?`<ul class="log">${u.transactions.slice(0,12).map(t=>`<li>第 ${t.day} 天｜${esc(t.type)} ${t.amount>=0?'+':'−'}${fmt$(Math.abs(t.amount))}｜${esc(t.note)}</li>`).join('')}</ul>`:''}
  </details></div></div>`;wireSecs(main);
  const planOf=id=>UG_PLANS.find(p=>p.id===main.querySelector(id).value)||UG_PLANS[0];
  const costEl=main.querySelector('#ugCost'),amtEl=main.querySelector('#ugAmt');
  const showCost=()=>{const p=planOf('#ugPlan'),amt=Math.floor(Number(amtEl.value)||0);
    const interest=Math.round(amt*p.rate*p.days);
    costEl.innerHTML=amt>0?`完整成本：借 <b>${fmt$(amt)}</b>｜日息 ${pct(p.rate)} × ${p.days} 日｜利息約 <b>${fmt$(interest)}</b>｜到期應還 <b>${fmt$(amt+interest)}</b>（第 ${S.day+p.days} 天）｜逾期另收逾期費（上限本金 15%）並扣信用/聲望`
      :`方案範圍 ${fmt$(p.min)}–${fmt$(Math.min(p.max,limit))}（受無抵押額度限制）｜輸入後顯示完整成本`;};
  main.querySelector('#ugPlan').onchange=showCost;amtEl.oninput=showCost;showCost();
  main.querySelector('#ugBorrowGo').onclick=()=>{
    const p=planOf('#ugPlan'),amt=Math.floor(Number(amtEl.value)||0);
    const interest=Math.round(amt*p.rate*p.days);
    if(!confirm(`向暗金會借 ${fmt$(amt)}？\n日息 ${pct(p.rate)}，${p.days} 日到期應還約 ${fmt$(amt+interest)}。逾期會催收、扣信用與聲望。`))return;
    const r=ugBorrow(S,p.id,amt);
    if(r.ok){log(`暗金會借款 ${fmt$(amt)}，第 ${r.loan.dueDay} 天到期`);toast('錢到手了。記住到期日，後巷的人不喜歡等。');sfx.coin();render();}
    else{toast(r.reason);sfx.bad();}};
  // 抵押清單
  const colList=main.querySelector('#ugColList');
  const eligible=[...S.inventory,...S.collection].filter(st=>!st.divine);
  if(!eligible.length)colList.innerHTML='<p class="empty">沒有可抵押的原石/收藏品。</p>';
  eligible.forEach(st=>{
    const val=Math.floor(bankValuation(S,st)*crashF),ratio=ugCollateralRatio(S,st),max=Math.floor(val*ratio);
    const row=document.createElement('div');row.className='bank-item ug-item';
    row.innerHTML=`<span><b>${esc(st.origin)}・${esc(st.skin)}${st.carvedAs?'・'+esc(st.carvedAs):''}</b> ${st.weightKg} kg<br>${st.pledged?(String(st.pledged).startsWith('ug:')?'抵押中（暗金會保管）':'抵押中（銀行保管）'):`估值 ${fmt$(val)} × ${Math.round(ratio*100)}%＝最高可貸 ${fmt$(max)}`}</span>`;
    if(!st.pledged&&max>=1000){
      const wrap=document.createElement('span');wrap.className='bank-row';
      wrap.innerHTML=`<input type="number" inputmode="numeric" min="0" step="1000" value="${max}" aria-label="抵押借款金額"><button class="primary">抵押借款</button>`;
      wrap.querySelector('button').onclick=()=>{
        const p=planOf('#ugColPlan'),amt=Math.floor(Number(wrap.querySelector('input').value)||0);
        const interest=Math.round(amt*p.rate*p.days);
        if(!confirm(`抵押這件向暗金會借 ${fmt$(amt)}？\n日息 ${pct(p.rate)}，${p.days} 日到期應還約 ${fmt$(amt+interest)}。逾期 6–7 日抵押品將被強制拍賣。`))return;
        const r=ugBorrow(S,p.id,amt,st);
        if(r.ok){log(`暗金會抵押借款 ${fmt$(amt)}`);toast('抵押完成，借款入帳；東西留在後巷保管。');sfx.coin();render();}
        else{toast(r.reason);sfx.bad();}};
      row.appendChild(wrap);
    }
    colList.appendChild(row);
  });
  // 我的債務
  const loanList=main.querySelector('#ugLoanList');
  if(!u.loans.length)loanList.innerHTML='<p class="empty">目前沒有暗金會債務。後巷的人對你還算客氣。</p>';
  u.loans.forEach(l=>{
    const owed=ugOwed(l);
    const row=document.createElement('div');row.className='bank-item ug-item'+(l.overdueDays>0?' overdue':'');
    const offsetOpts=[...S.inventory,...S.collection].filter(st=>!st.divine&&(!st.pledged||st.id===l.collateralId))
      .map(st=>`<option value="${esc(st.id)}">${esc(st.origin)}・${esc(st.skin)}${st.carvedAs?'・'+esc(st.carvedAs):''}（抵債認列 ${fmt$(Math.floor(bankValuation(S,st)*crashF*ugOffsetRatio(S,st)))}）</option>`).join('');
    row.innerHTML=`<span>${esc(l.planName||'借款')}${l.collateralName?'・抵押 '+esc(l.collateralName):'・無抵押'}<br>尚欠 <b>${fmt$(owed)}</b>（本金 ${fmt$(Math.round(l.remaining))}＋利息 ${fmt$(Math.round(l.interestDue))}${l.lateFees>0?'＋逾期費 '+fmt$(Math.round(l.lateFees)):''}）<br>日息 ${pct(l.rate)}｜第 ${l.dueDay} 天到期${l.overdueDays>0?`｜<b class="danger">已逾期 ${l.overdueDays} 日</b>`:''}</span>
    <span class="bank-row"><input type="number" inputmode="numeric" min="0" step="1000" placeholder="還款金額" aria-label="還款金額">
    <button data-ugrepay>還款</button><button data-ugrepayall class="primary">全額還清</button>
    <button data-ugrestructure>債務協商</button></span>
    ${offsetOpts?`<span class="bank-row"><select data-ugoffsetsel aria-label="以石抵債物品">${offsetOpts}</select><button data-ugoffset>以石抵債</button></span>`:''}`;
    const inp=row.querySelector('input');
    row.querySelector('[data-ugrepay]').onclick=()=>{
      const r=ugRepay(S,l.id,Math.floor(Number(inp.value)||0));
      if(r.ok){log(`暗金會還款 ${fmt$(r.paid)}`);toast(r.remaining>0?`已還 ${fmt$(r.paid)}，尚欠 ${fmt$(r.remaining)}`:'債務清了，後巷的門為你留著。');sfx.coin();render();}
      else{toast(r.reason);sfx.bad();}};
    row.querySelector('[data-ugrepayall]').onclick=()=>{
      const r=ugRepay(S,l.id);
      if(r.ok){log(`暗金會債務還清 ${fmt$(r.paid)}`);toast(`債務清了${r.creditDelta>0?'，銀行信用 +'+r.creditDelta:''}${r.released?'，抵押品已歸還':''}`);sfx.coin();render();}
      else{toast(r.reason);sfx.bad();}};
    row.querySelector('[data-ugrestructure]').onclick=()=>{
      if(!confirm('申請債務協商？延期 14 日，代價聲望 -30、銀行信用 -20，30 日內只能一次。'))return;
      const r=ugRestructure(S,l.id);
      if(r.ok){log('暗金會債務協商，延期 14 日');toast('協商成立，期限延後 14 日。');render();}
      else{toast(r.reason);sfx.bad();}};
    const offBtn=row.querySelector('[data-ugoffset]');
    if(offBtn)offBtn.onclick=()=>{
      const sel=row.querySelector('[data-ugoffsetsel]');
      const st=[...S.inventory,...S.collection].find(x=>x.id===sel.value);if(!st)return;
      const credited=Math.floor(bankValuation(S,st)*crashF*ugOffsetRatio(S,st));
      if(!confirm(`以這件抵債？暗金會認列 ${fmt$(credited)}（估值 ${fmt$(bankValuation(S,st))} × ${Math.round(ugOffsetRatio(S,st)*100)}%），物品將被收走。`))return;
      const r=ugOffsetStone(S,l.id,st);
      if(r.ok){log(`以石抵債認列 ${fmt$(r.credited)}`);toast(r.remaining>0?`已抵 ${fmt$(r.credited)}，尚欠 ${fmt$(r.remaining)}`:`債務清了${r.refund>0?'，退還差額 '+fmt$(r.refund):''}`);sfx.coin();render();}
      else{toast(r.reason);sfx.bad();}};
    loanList.appendChild(row);
  });
  // 特殊委託
  const mList=main.querySelector('#ugMissionList');
  if(!u.loans.length)mList.innerHTML='<p class="empty">沒有進行中借款，暗金會暫時沒有委託給你。</p>';
  u.loans.forEach(l=>{
    const head=document.createElement('p');
    head.innerHTML=`<b>${esc(l.planName||'借款')}</b>（尚欠 ${fmt$(ugOwed(l))}）｜已領委託 ${(l.missionsDone||[]).length}/2`;
    mList.appendChild(head);
    ugMissionProgress(S,l).forEach(m=>{
      const row=document.createElement('div');row.className='bank-item ug-item';
      row.innerHTML=`<span><b>${esc(m.name)}</b><br>${esc(m.desc)}<br>進度 ${Math.min(m.progress,m.need)}/${m.need}｜減息 ${fmt$(m.reward)}${m.done?'｜已領取':''}</span>`;
      if(m.claimable){
        const b=document.createElement('button');b.className='primary';b.textContent='領取減息';
        b.onclick=()=>{const r=ugClaimMission(S,l.id,m.id);
          if(r.ok){log(`暗金會委託完成，減息 ${fmt$(r.reduced)}`);toast(`委託完成，利息減 ${fmt$(r.reduced)}`);sfx.coin();render();}
          else{toast(r.reason);sfx.bad();}};
        row.appendChild(b);
      }
      mList.appendChild(row);
    });
  });
}

// ============ V29 聯機：Supabase（Google 登入/雲存檔/排行榜/玩家市場）============
// publishable key 為公開設計，靠 RLS 保護；CDN 載入失敗時聯機頁顯示離線，單機不受影響。
const SUPABASE_URL='https://fgozxzrokvinexvcsdap.supabase.co';
const SUPABASE_KEY='sb_publishable_8q_SSpUfjWK2mfEEtxlStw_pO-VzEKJ';
let sbSynced=false,sbClient=null,sbUser=null,sbProfile=null,sbLoadFailed=false,sbInitPromise=null;
function initSupabase(){
  if(sbInitPromise)return sbInitPromise;
  sbInitPromise=(async()=>{
    try{
      if(!window.supabase)await new Promise((res,rej)=>{
        const sc=document.createElement('script');
        sc.src='supabase-js.min.js?v=45';sc.onload=res;sc.onerror=rej;
        document.head.appendChild(sc);});
      // V37 登入保持：session 存 localStorage 並自動續期，登入一次長期保持，
      // 少觸發 Google 重新驗證（兩步驟是 Google 帳號安全設定，遊戲端改不了）。
      sbClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{
        persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,
        flowType:'pkce',storage:window.localStorage}});
      const {data}=await sbClient.auth.getSession();
      sbUser=data.session?.user||null;
      sbClient.auth.onAuthStateChange((_e,session)=>{
        const was=sbUser?.id;sbUser=session?.user||null;
        if(sbUser?.id===was)return;                 // 自動續期、切回視窗也會通知，換人或登出才要重畫
        sbProfile=null;sbSynced=false;renderAccount();
        setTimeout(()=>{
          if(sbUser){loadProfile().catch(()=>{});linkSave();}
          else if(owner&&!savedUser()&&!leavingNote)leaveAccount('這個帳號已登出，換回訪客帳號');
          if(tab==='online')render();},0);
      });
      if(sbUser)await loadProfile().catch(()=>{});
    }catch(e){sbLoadFailed=true;console.warn('Supabase 載入失敗',e);}
    renderAccount();
    return sbClient;
  })();
  return sbInitPromise;
}
// 只讀回自己的暱稱，不上傳成績：進站就會執行，不能拿這台的存檔蓋掉線上紀錄
async function loadProfile(){
  if(!sbClient||!sbUser||sbProfile)return sbProfile;
  const id=sbUser.id,{data,error}=await sbClient.from('profiles').select().eq('id',id).maybeSingle();
  if(error)throw error;
  if(sbUser?.id===id){sbProfile=data;renderAccount();}
  return data;
}
async function syncOnlineProfile(){
  if(!sbClient||!sbUser)return null;
  if(!linked)throw new Error('帳號的存檔還沒準備好，請稍後再試');   // 不能拿訪客或舊的進度蓋掉帳號的成績
  await loadProfile();                              // 先讀回取過的暱稱，才不會被帳號本名蓋掉
  const name=sbProfile?.display_name
    ||sbUser.user_metadata?.full_name||sbUser.user_metadata?.name||'玉石商人';
  const row={id:sbUser.id,display_name:name,reputation:S.rep,
    net_worth:netWorthOf(S),cash:S.money,updated_at:new Date().toISOString()};
  const {data,error}=await sbClient.from('profiles').upsert(row).select().single();
  if(error)throw error;
  sbProfile=data;renderAccount();return data;
}
function onlineErr(e){
  const m=String(e?.message||e||'');
  if(/provider is not enabled|Unsupported provider/i.test(m))
    return 'Google 登入尚未在後台啟用，請稍後再試（管理員設定中）。';
  if(/relation .* does not exist|Could not find the table/i.test(m))
    return '聯機資料表尚未建立（管理員設定中），單機可正常遊玩。';
  if(/Failed to fetch|NetworkError/i.test(m))return '連不上聯機伺服器，請檢查網路後再試。';
  return m||'聯機發生錯誤';
}
// ============ 帳號的存檔：登入時接上、之後自動存到雲端 ============
// linked：這台正在玩的就是這個帳號的存檔，而且和雲端對過了。沒對好之前什麼都不上傳
let misses=0,leavingNote='',linked=false,linking=null,pushing=null,pushTimer=0,firstWait=0,checkedAt=0,syncState='wait';
const cloudTable=()=>sbClient.from('cloud_saves');
function setSync(v){syncState=v;const el=$('#syncNote');if(el)el.textContent=syncText();}
const syncText=()=>({ok:'已同步',busy:'正在同步…',wait:'還沒同步，連上網路後會自動同步'})[syncState];
async function readCloud(full=true){
  const {data,error}=await cloudTable().select(full?'save_json,updated_at':'updated_at').eq('user_id',sbUser.id).maybeSingle();
  if(error)throw error;
  if(full&&data&&(!data.save_json||typeof data.save_json!=='object'))throw new Error('雲端存檔讀不出來，先不動它');
  return data&&{at:data.updated_at,text:full?JSON.stringify(data.save_json):''};
}
const modalOpen=()=>$('#modal').classList.contains('open');
// strict：等玩家關掉所有視窗（登入時要換存檔用）；平常只等動畫、議價和帳號視窗結束
async function whenIdle(strict){
  while(busy||$('#haggle')||modalOpen()&&(strict||$('#modalBody').classList.contains('login-card')))await new Promise(r=>setTimeout(r,200));}
// 不重新載入，直接換成帳號最新的進度
function applyCloud(cloud){
  const lost=!saves.clean(owner)&&!(bootClean&&saves.raw(owner)===bootText),inPiece=modalOpen();
  try{saves.adopt(owner,cloud.text,cloud.at);}catch(e){throw new Error('瀏覽器空間不足，沒辦法載入帳號的存檔');}
  clearTimeout(pushTimer);firstWait=0;
  if(inPiece)closeModal();
  S=normalizeState(JSON.parse(cloud.text));linked=true;render();
  saves.setMeta(owner,cloud.at,saves.raw(owner));setSync('ok');   // 讀檔時的整理不算新進度，不然兩台會互相一直存
  const r=syncRealTime(S,rng);if(r.migrated||r.advanced)render();
  if(lost||inPiece)toast('已換成帳號在其他裝置的最新進度');
}
function reloadWith(note){
  frozen=true;clearTimeout(pushTimer);
  try{sessionStorage.setItem('jade-note',note);sessionStorage.setItem('jade-login-tab',tab);}catch(e){}
  location.reload();
}
// 換成雲端那一份再重新載入，所有畫面都從新存檔開始
function takeCloud(cloud,note){
  const was=frozen;frozen=true;
  try{saves.adopt(sbUser.id,cloud.text,cloud.at);}
  catch(e){frozen=was;throw new Error('瀏覽器空間不足，沒辦法載入帳號的存檔');}
  reloadWith(note);
}
function saveBrief(text){
  const s=normalizeState(JSON.parse(text));
  return `淨資產 ${fmt$(netWorthOf(s))}<br>聲望 ${s.rep}<br>第 ${s.day} 天`;
}
// 兩份進度不同時讓玩家選；一定要選一個，或登出
function askSave({title,text,mine,cloud,mineName}){
  return new Promise(done=>{
    openModal(`<h2>${title}</h2><p>${text}</p><div class="pick-save">
      <button type="button" data-pick="mine"><b>${mineName}</b><span>${saveBrief(mine)}</span></button>
      ${cloud?`<button type="button" data-pick="cloud"><b>雲端的進度</b><span>${saveBrief(cloud.text)}<br>${new Date(cloud.at).toLocaleString('zh-TW')}</span></button>`:''}</div>
      <div class="row"><button type="button" data-pick="out">先登出，晚點再決定</button></div>`,'login-card must');
    document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{closeModal();done(b.dataset.pick);});
  });
}
// 登入後、每次進站、切回視窗時：決定這個帳號要用哪一份存檔
let retryTimer=0;
function retryLater(){clearTimeout(retryTimer);retryTimer=setTimeout(()=>{if(linked)pushSave();else linkSave();},30000);}
function linkSave(){
  if(linking)return linking;
  const run=()=>linkNow().catch(e=>{console.warn('存檔同步失敗',e);setSync('wait');retryLater();
    if(/空間不足|準備好/.test(e.message))toast(e.message);});
  linking=(navigator.locks?navigator.locks.request('jade-link',run):run()).finally(()=>{linking=null;});
  return linking;
}
async function linkNow(){
  const uid=sbUser?.id;if(!uid||frozen)return;
  if(owner&&owner!==uid){leaveAccount('');return;}
  if(!owner&&saves.who()===uid){reloadWith('');return;}       // 別的分頁已經接好了
  const name=()=>accountInfo()?.name||'';
  if(owner){                                                // 已經在玩這個帳號的存檔，和雲端對一下
    const head=await readCloud(false);if(!head)saves.setMeta(uid,null,'');
    const plan=syncPlan(saves.raw(uid),saves.meta(uid),head?.at||null);
    if(plan==='same'||plan==='upload'){linked=true;if(plan==='same')setSync('ok');else await pushSave();return;}
    linked=false;setSync('busy');await whenIdle();
    const cloud=await readCloud();if(!cloud)throw new Error('雲端存檔剛被移除，稍後再試');
    applyCloud(cloud);return;
  }
  // 目前是訪客：剛登入或剛註冊
  const old=saves.neverSet(),cloud=await readCloud(),kept=saves.raw(uid);
  await whenIdle(true);save();
  const mine=JSON.stringify(S);
  const claim=note=>{saves.claim(uid,mine);owner=uid;if(cloud)saves.setMeta(uid,cloud.at,'');
    linked=true;renderAccount();if(note)toast(note);if(tab==='online')render();return pushSave();};
  if(kept){                                                 // 上次登出時沒存完、留在這台的進度
    const plan=syncPlan(kept,saves.meta(uid),cloud?.at||null);
    if(plan==='adopt'){takeCloud(cloud,`已換成 ${name()} 的進度`);return;}
    saves.setWho(uid);reloadWith(`已換成 ${name()} 的進度`);return;   // 重新載入後再和雲端對一次
  }
  if(cloud&&!old){takeCloud(cloud,`已換成 ${name()} 的進度`);return;}
  if(!cloud){
    if(old)return claim('');                                // 改版前就登入著：這台的進度本來就是這個帳號的
    const {data,error}=await sbClient.from('profiles').select('id,net_worth,reputation').eq('id',uid).maybeSingle();
    if(error)throw error;
    if(!data)return claim(`註冊完成，訪客的進度已經變成 ${name()} 的進度`);
    const pick=await askSave({title:'雲端沒有這個帳號的存檔',mineName:'用這台訪客的進度',mine,
      text:`這個帳號玩過，上次的成績是淨資產 ${fmt$(data.net_worth)}、聲望 ${data.reputation}，但進度還沒存到雲端。如果進度在別的裝置，請先登出，到那台裝置打開遊戲，進度就會自動存上來。`});
    if(pick==='out'){await signOutNow('local');return;}
    return claim('已經用訪客的進度繼續');
  }
  const pick=await askSave({title:'選擇這個帳號的進度',mineName:'這台裝置的進度',mine,cloud,
    text:'以後這個帳號的進度會在所有裝置同步，只需要選這一次：選這台的，雲端那份會被覆蓋；選雲端的，這台的會留給訪客帳號。'});
  if(pick==='out'){saves.setWho('');await signOutNow('local');return;}
  if(pick==='cloud'){takeCloud(cloud,`已換成 ${name()} 的進度`);return;}
  return claim('');
}
// 上傳：只在雲端還是上次看到的那一份時才蓋過去，別的裝置先存了就回頭重新比對
function pushSave(){
  clearTimeout(pushTimer);firstWait=0;
  if(pushing)return pushing.then(()=>linked&&!saves.clean(owner)?pushSave():undefined);
  if(!linked||frozen||!sbUser||owner!==sbUser.id)return Promise.resolve();
  const uid=owner,text=saves.raw(uid),meta=saves.meta(uid);
  if(!text)return Promise.resolve();
  if(saves.clean(uid)){setSync('ok');return Promise.resolve();}
  setSync('busy');
  pushing=(async()=>{
    const row={save_json:JSON.parse(text),updated_at:new Date().toISOString()};
    const {data,error}=await (meta?.at?cloudTable().update(row).eq('user_id',uid).eq('updated_at',meta.at)
      :cloudTable().insert({user_id:uid,...row})).select('updated_at').maybeSingle();
    if(error&&error.code!=='23505')throw error;
    if(!data){linked=false;setSync('wait');if(misses++<2)setTimeout(linkSave,0);else retryLater();return;}
    misses=0;
    saves.setMeta(uid,data.updated_at,text);setSync(saves.clean(uid)?'ok':'busy');tell('save',data.updated_at);scoreSoon();
  })().catch(e=>{setSync('wait');retryLater();console.warn('雲端存檔失敗',e);}).finally(()=>{pushing=null;});
  return pushing;
}
onSaved=()=>{
  if(!linked||!owner||saves.clean(owner))return;
  setSync('busy');firstWait||=Date.now();clearTimeout(pushTimer);
  pushTimer=setTimeout(pushSave,Math.max(0,Math.min(400,firstWait+2000-Date.now())));   // 馬上存；連續動作合併成一次，最慢 2 秒
};
// 排行榜成績跟著帳號的進度走
let scoreTimer=0;
function scoreSoon(){
  if(scoreTimer)return;
  scoreTimer=setTimeout(()=>{scoreTimer=0;if(linked&&!frozen)syncOnlineProfile().catch(e=>console.warn('成績同步失敗',e));},3000);
}
// 裝置之間的即時通知：只說「有更新」，內容一律自己去雲端讀，別人假冒也拿不到、改不了東西
let channel=null,channelFor='',channelOk=false;
function listen(){
  const uid=linked&&sbUser?.id||'';if(!uid||channelFor===uid)return;
  if(channel)sbClient.removeChannel(channel);
  channelFor=uid;channel=sbClient.channel(`account-${uid}`)
    .on('broadcast',{event:'save'},m=>{if(m.payload?.at!==saves.meta(owner)?.at)heard(linkSave);})
    .on('broadcast',{event:'out'},()=>heard(checkAccount));
  channel.subscribe(s=>{channelOk=s==='SUBSCRIBED';});
}
let heardAt=0,heardTimer=0;
function heard(run){clearTimeout(heardTimer);heardTimer=setTimeout(()=>{heardAt=Date.now();Promise.resolve(run()).catch(()=>{});},Math.max(0,heardAt+800-Date.now()));}
function tell(event,at=''){if(channelOk)return channel.send({type:'broadcast',event,payload:{at}}).catch(()=>{});}
// 通知斷了也不會漏：看得到畫面時定時問一次雲端
let askedAt=0;
setInterval(()=>{
  if(document.hidden||frozen||!sbUser||!owner||linking||pushing||Date.now()-askedAt<(channelOk?30000:6000))return;
  askedAt=Date.now();checkAccount().catch(()=>{});
},2000);
// 進站和切回視窗時：確認沒有被別的裝置登出，再看雲端有沒有更新的進度
async function checkAccount(){
  if(!sbClient||!sbUser||frozen)return;
  checkedAt=Date.now();
  const {error}=await sbClient.auth.getUser();
  if(error&&[401,403].includes(error.status)){
    await sbClient.auth.signOut({scope:'local'}).catch(()=>{});leaveAccount('這個帳號已登出，換回訪客帳號');return;}
  await linkSave();listen();
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(linked)pushSave();}
  else if(Date.now()-checkedAt>2000)checkAccount().catch(()=>{});
});
addEventListener('online',()=>{checkAccount().catch(()=>{});});
// 別的分頁登入或登出了：這個分頁也要換存檔，不能繼續寫舊的那份
addEventListener('storage',async e=>{
  if(frozen)return;
  if(saves.isWhoKey(e.key)){if((e.newValue||'')!==owner)reloadWith('');return;}
  if(!saves.isSlot(e.key,owner)||!e.newValue)return;
  await whenIdle();const raw=saves.raw(owner);           // 同一個瀏覽器的另一個分頁玩過了，這頁跟上，不寫回去
  if(frozen||!raw||raw===JSON.stringify(S))return;
  quiet=true;try{if(modalOpen())closeModal();S=normalizeState(JSON.parse(raw));render();}catch(err){console.warn(err);}finally{quiet=false;}
});
function leaveAccount(note){
  if(frozen)return;
  frozen=true;try{if(owner||!saves.neverSet())saves.leave(owner);}catch(e){console.warn(e);}
  reloadWith(leavingNote||note);
}
async function signOutNow(scope){
  if(scope==='global'){                              // 斷線時別台登不掉，不能說已經登出
    const {error}=await sbClient.auth.getUser();
    if(error&&![401,403].includes(error.status))throw new Error('現在連不上，沒辦法登出其他裝置。請連上網路後再試，或先登出此裝置。');}
  leavingNote=scope==='global'?'所有裝置都已登出，這台換回訪客帳號':'已登出，這台換回訪客帳號';
  const {error}=await sbClient.auth.signOut({scope});
  if(!error&&scope==='global')await Promise.race([tell('out'),new Promise(r=>setTimeout(r,1000))]);
  if(error&&savedUser()){leavingNote='';throw error;}
  leaveAccount('');
}
function askSignOut(scope){
  const all=scope==='global';
  openModal(`<h2>${all?'登出所有裝置':'登出此裝置'}</h2><p>${all?'所有登入這個帳號的裝置都會登出。開著遊戲的裝置會馬上登出，其他的下次打開時登出。':'只登出這台，其他裝置不受影響。'}</p>
    <p>${esc(accountInfo().name)} 的進度會留在雲端，這台換回訪客帳號。</p>
    <p class="note">下次登入時，Google 可能會要求驗證。</p>
    <div class="row"><button id="outGo" type="button" class="primary">登出</button><button id="outNo" type="button">取消</button></div>`,'login-card');
  const go=$('#outGo');$('#outNo').onclick=()=>{closeModal();render();};
  go.onclick=async()=>{
    go.disabled=true;go.textContent='正在同步…';
    try{
      if(linked){save();await pushSave();}
      if(owner&&!saves.clean(owner)&&!confirm('最後的進度還沒存到雲端，會先留在這台裝置，下次用這台登入時接回來。仍然要登出嗎？')){closeModal();render();return;}
      await signOutNow(scope);
    }catch(e){go.disabled=false;go.textContent='登出';toast(onlineErr(e));}
  };
}

// ============ 右上角帳號：未登入是「註冊/登入」，登入後是頭像和選單 ============
// 登入方式清單：後台開通新的方式後，在這裡加一行就會出現在選擇視窗
const LOGIN_WAYS=[{id:'google',name:'Google',options:{queryParams:{prompt:'select_account'}},   // 只選帳號，不強制重新驗證
  icon:'<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.2z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41.1 15.5 46 24 46z"/><path fill="#FBBC05" d="M11.8 28.3a13.2 13.2 0 0 1 0-8.5v-5.7H4.5a22 22 0 0 0 0 19.8z"/><path fill="#EA4335" d="M24 10.7c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.1 29.9 2 24 2 15.5 2 8.1 6.9 4.5 14.1l7.3 5.7c1.7-5.2 6.5-9.1 12.2-9.1z"/></svg>'}];
// 從登入頁跳回來：網址帶 code 是成功、帶 error 是取消或失敗。失敗的說明看完就從網址清掉
const loginBack=(()=>{
  const q=new URLSearchParams(location.search),h=new URLSearchParams(location.hash.slice(1)),code=q.get('error')||h.get('error');
  if(!code)return q.has('code')?{ok:true}:null;
  history.replaceState(null,'',location.pathname);
  return {ok:false,text:code==='access_denied'?'已取消登入':'登入沒有完成，請再試一次'};})();
let accountReady=false;
function accountInfo(){
  const user=sbUser||(accountReady?null:savedUser());if(!user)return null;
  const meta=user.user_metadata||{},pic=String(meta.avatar_url||meta.picture||'');
  return {name:sbProfile?.display_name||meta.full_name||meta.name||user.email||'玉石商人',email:user.email||'',
    pic:pic.startsWith('https://')?pic:''};
}
function fillAvatar(el,info){
  el.textContent=[...info.name.trim()][0]?.toUpperCase()||'玉';
  if(!info.pic)return;
  const img=new Image();img.alt='';img.referrerPolicy='no-referrer';
  img.onload=()=>el.replaceChildren(img);img.src=info.pic;   // 圖片載不到就留著名字的第一個字
}
function renderAccount(){
  const box=$('#account'),info=accountInfo(),key=info?`${info.name}|${info.pic}`:'-';
  if(box.dataset.key===key)return;
  box.dataset.key=key;closeMenu();
  box.innerHTML=info?'<button id="avatarBtn" type="button" aria-haspopup="menu" aria-expanded="false"><b class="avatar"></b></button>'
    :'<button id="loginBtn" type="button">註冊/登入</button>';
  if(info){const b=$('#avatarBtn');b.title=info.name;b.setAttribute('aria-label',`${info.name}的帳號選單`);
    fillAvatar(b.firstChild,info);b.onclick=()=>{if($('#accountMenu'))closeMenu();else openMenu();};}
  else $('#loginBtn').onclick=openLogin;
}
function openLogin(){
  if(busy)return;sfx.click();
  openModal(`<h2>註冊/登入</h2><p>這台裝置目前是<b>訪客 ${saves.guestId()}</b>。</p>
    <ul class="plain"><li>第一次登入：自動註冊，訪客的進度變成你的帳號進度。</li><li>已經有帳號：換成帳號的進度，訪客的進度留在這台裝置。</li></ul>
    <div class="login-ways">${LOGIN_WAYS.map(w=>`<button type="button" data-way="${w.id}">${w.icon}<span>使用 ${w.name} 繼續</span></button>`).join('')}</div>
    <p class="note">登入一次就會保持登入。<a href="privacy.html">隱私權政策</a></p>
    <div class="row"><button id="loginClose" type="button">先不登入</button></div>`,'login-card');
  $('#loginClose').onclick=()=>{closeModal();render();};
  const btns=[...document.querySelectorAll('[data-way]')],lock=on=>btns.forEach(b=>{b.disabled=on;});
  btns.forEach(b=>b.onclick=async()=>{
    lock(true);await initSupabase();
    if(!sbClient){lock(false);toast('連不上聯機伺服器，請檢查網路後重新整理');return;}
    try{sessionStorage.setItem('jade-login-tab',tab);}catch(e){}
    const way=LOGIN_WAYS.find(w=>w.id===b.dataset.way);
    try{const {error}=await sbClient.auth.signInWithOAuth({provider:way.id,
        options:{redirectTo:location.origin+location.pathname,...way.options}});
      if(error)throw error;
      setTimeout(()=>lock(false),4000);}            // 按上一頁回來時，按鈕還能再按
    catch(e){lock(false);toast(onlineErr(e));}
  });
}
function menuAway(e){if(!e.target.closest?.('#account'))closeMenu();}
function menuKey(e){
  if(e.key==='Escape'){closeMenu();$('#avatarBtn')?.focus();return;}
  if(e.key==='Tab'){closeMenu();return;}
  const step={ArrowDown:1,ArrowUp:-1}[e.key];if(!step)return;
  e.preventDefault();const list=[...document.querySelectorAll('#accountMenu button')],i=list.indexOf(document.activeElement);
  list[i<0?(step>0?0:list.length-1):(i+step+list.length)%list.length].focus();
}
function closeMenu(){
  const m=$('#accountMenu');if(!m)return;
  m.remove();$('#avatarBtn')?.setAttribute('aria-expanded','false');
  document.removeEventListener('pointerdown',menuAway);document.removeEventListener('keydown',menuKey);
}
function openMenu(){
  const info=accountInfo();if(busy||!info)return;sfx.click();
  const m=document.createElement('div');m.id='accountMenu';
  m.innerHTML=`<div class="who"><b class="avatar"></b><p><strong>${esc(info.name)}</strong><small>${esc(info.email)}</small><small id="syncNote">${syncText()}</small></p></div>
    <div role="menu" aria-label="帳號選單">
    <button type="button" role="menuitem" data-do="name">修改暱稱</button>
    <button type="button" role="menuitem" data-do="hall">排行榜與玩家市場</button>
    <button type="button" role="menuitem" data-do="out" class="out">登出此裝置</button>
    <button type="button" role="menuitem" data-do="outAll">登出所有裝置</button></div>`;
  fillAvatar(m.querySelector('.avatar'),info);
  m.onclick=async e=>{
    const act=e.target.closest('button')?.dataset.do;if(!act)return;
    closeMenu();
    if(act==='hall'){goTab('online');return;}
    await initSupabase();
    if(!sbClient||!sbUser){toast(sbLoadFailed?'連不上聯機伺服器，請檢查網路後重新整理':'登入已過期，請重新登入');return;}
    ACCOUNT_ACTIONS[act]().catch(err=>toast(onlineErr(err)));
  };
  $('#account').appendChild(m);$('#avatarBtn').setAttribute('aria-expanded','true');
  document.addEventListener('pointerdown',menuAway);document.addEventListener('keydown',menuKey);
}
const ACCOUNT_ACTIONS={
  async name(){
    openModal(`<h2>修改暱稱</h2><p>排行榜和玩家市場會顯示這個名字。</p><form id="nickForm"><input id="nickInput" maxlength="40" aria-label="暱稱" value="${esc(accountInfo().name)}">
      <div class="row"><button type="submit" class="primary">儲存</button><button id="nickClose" type="button">取消</button></div></form>`,'login-card');
    $('#nickClose').onclick=()=>{closeModal();render();};
    $('#nickForm').onsubmit=async e=>{e.preventDefault();
      const name=$('#nickInput').value.trim().slice(0,40);if(!name){toast('暱稱不可空白');return;}
      try{
        await loadProfile();
        if(sbProfile){                              // 只改名字，不順便上傳成績
          const {data,error}=await sbClient.from('profiles').update({display_name:name}).eq('id',sbUser.id).select().single();
          if(error)throw error;sbProfile=data;renderAccount();
        }else{sbProfile={display_name:name};
          try{await syncOnlineProfile();}catch(err){sbProfile=null;throw err;}}
        toast('暱稱已儲存');closeModal();render();
      }catch(err){toast(onlineErr(err));}};
  },
  async out(){askSignOut('local');},
  async outAll(){askSignOut('global');},
};
// 進站：有登入紀錄或剛從登入頁回來才連線，沒登入的人不用多載東西
function startAccount(){
  const back=!!loginBack?.ok,go=back||!!savedUser();
  if(!go)accountReady=true;
  if((!go||back)&&saves.neverSet())try{saves.setWho('');}catch(e){}
  renderAccount();
  if(loginBack){
    let from='';try{from=sessionStorage.getItem('jade-login-tab')||'';sessionStorage.removeItem('jade-login-tab');}catch(e){}
    if(groupOf(from))goTab(from);
    if(!back)toast(loginBack.text);
  }else try{                                       // 剛換過存檔：回到原本那一頁，說明換成誰
    const note=sessionStorage.getItem('jade-note');
    if(note!==null){const from=sessionStorage.getItem('jade-login-tab')||'';
      sessionStorage.removeItem('jade-note');sessionStorage.removeItem('jade-login-tab');
      if(groupOf(from))goTab(from);if(note)toast(note);}
  }catch(e){}
  if(go)initSupabase().then(()=>{
    if(!sbLoadFailed)accountReady=true;             // 連不上時保留頭像，不要看起來像被登出
    renderAccount();
    if(back&&new URLSearchParams(location.search).has('code'))history.replaceState(null,'',location.pathname);   // 沒用掉的登入代碼不留在網址
    if(owner&&!sbUser&&!sbLoadFailed&&!savedUser()){leaveAccount('登入已過期，換回訪客帳號');return;}
    if(sbUser)checkAccount().catch(()=>{});
    if(back&&!sbUser)toast(sbLoadFailed?'連不上聯機伺服器，請檢查網路後重新整理':'登入沒有完成，請再試一次');
  });
}
function renderOnline(main){
  const wrap=document.createElement('div');wrap.className='online-wrap';
  pageHead(main,'聯機大廳',sbUser?'已登入':'未登入也能看排行榜和市場','從右上角登入後，進度會自動存到雲端，還可以上排行榜、到玩家市場買賣原石。排行榜依各帳號的進度自動更新。');
  wrap.innerHTML='<div id="onlineBody"><p class="empty">連線中…</p></div>';
  main.appendChild(wrap);
  const body=wrap.querySelector('#onlineBody');
  initSupabase().then(async()=>{
    if(tab!=='online')return;
    if(sbLoadFailed||!sbClient){
      body.innerHTML='<p class="empty">⚠ 聯機服務暫時離線（網路或 CDN 問題），單機遊玩不受影響，稍後再回來看看。</p>';
      return;
    }
    if(sbUser&&linked&&!sbSynced){sbSynced=true;await syncOnlineProfile().catch(()=>{});}
    try{await renderOnlineBody(body);}
    catch(e){body.innerHTML=`<p class="empty">⚠ ${esc(onlineErr(e))}</p>`;}
  });
}
// V36 上架看圖選石：我的庫存圖片格子，點卡選中→定價→上架；已上架/神石/抵押中灰掉標原因。
let sellFilter='全部',sellSelId=null,sellPriceDraft='';
function drawThumbSafe(cv,item){
  // item_json 可能來自其他玩家：欄位不全或繪製失敗就留空白圖，不弄壞整頁
  if(!cv||!item||typeof item!=='object'||!Number.isFinite(Number(item.weightKg))){cv?.classList.add('noimg');return;}
  try{drawThumb(cv,item);}catch(e){console.warn('商品圖繪製失敗',e);cv.classList.add('noimg');return;}
  if(item.carved)setTimeout(()=>{   // 成品 3D 封面沒拍成時，用成品平面圖補上，不能沒圖
    if(!cv.isConnected)return;
    try{const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
      for(let i=3;i<d.length;i+=64)if(d[i])return;   // 已有圖
      drawFlat(cv,item);
    }catch(e){console.warn('成品圖補繪失敗',e);}
  },1500);
}
const sellName=st=>st.carved?`${esc(st.carvedAs||'雕刻品')}・${esc(zhongOf(st))}`:pieceName(st);
function sellEstimateText(entry){
  const {item,estimate}=entry;
  if(item.divine)return '無價';
  if(estimate==null)return '估價 —';
  if(item.state==='rough')return `買入 ${fmt$(estimate)}`;
  if(item.state==='part')return `推估約 ${fmt$(estimate)}`;
  return `估價 ${fmt$(estimate)}`;
}
async function delistListing(l){
  try{const {data:full,error:e1}=await sbClient.from('listings')
      .select('item_json').eq('id',l.id).single();
    if(e1)throw e1;
    const {error:e2}=await sbClient.from('listings')
      .update({status:'cancelled'}).eq('id',l.id);
    if(e2)throw e2;
    receiveMarketItem(S,full.item_json);
    toast('已下架，物品回到庫存');render();}
  catch(e){toast(onlineErr(e));}
}
function renderSellGrid(body,myListings){
  const wrap=body.querySelector('#sellWrap');if(!wrap)return;
  const listedIds=myListings.map(l=>l.item_json?.id).filter(Boolean);
  const entries=sellableInventory(S,listedIds,S.marketMult);
  const listed=myListings.map(l=>({listing:l,item:l.item_json||{},
    category:listingCategory(l.item_json),status:listingStatus(l.item_json),
    blockReason:'已上架',estimate:listingEstimate(l.item_json,S.marketMult),source:'listed'}));
  const all=[...entries,...listed];
  if(sellSelId&&!entries.some(e=>e.item.id===sellSelId&&!e.blockReason))sellSelId=null;
  const counts={全部:all.length,原石:all.filter(e=>e.category==='raw').length,
    成品:all.filter(e=>e.category==='finished').length};
  if(!counts[sellFilter])sellFilter='全部';
  const shown=all.filter(e=>sellFilter==='全部'
    ||(sellFilter==='原石'?e.category==='raw':e.category==='finished'));
  wrap.innerHTML=`
    <div class="chips sell-chips">${['全部','原石','成品'].map(f=>
      `<button type="button" class="chip${sellFilter===f?' on':''}" aria-pressed="${sellFilter===f}" data-f="${f}">${f} ${counts[f]}</button>`).join('')}</div>
    <div class="sell-grid"></div>
    <div class="sell-bar" hidden>
      <span class="sell-picked"></span>
      <label>售價 NT$ <input id="sellPrice" type="number" min="1" inputmode="numeric" placeholder="售價"></label>
      <button id="sellBtn" type="button" class="primary">上架（成交收 3% 手續費）</button>
    </div>`;
  const grid=wrap.querySelector('.sell-grid');
  if(!all.length){
    grid.innerHTML=`<p class="empty">庫存和收藏櫃都是空的，沒有東西可上架。先去原石市場買一塊、開出來，再回來賣。</p>
      <button type="button" class="primary sell-go">去原石市場挑石頭</button>`;
    grid.querySelector('.sell-go').onclick=()=>goTab('market');
  }else if(!shown.length){
    grid.innerHTML=`<p class="empty">這一類目前沒有物品，換個分類看看。</p>`;
  }
  shown.forEach(entry=>{
    const {item,blockReason}=entry;
    const card=document.createElement('button');card.type='button';
    card.className='sell-card'+(blockReason?' blocked':'')+(item.id===sellSelId?' sel':'');
    card.dataset.id=item.id||'';
    card.setAttribute('aria-pressed',item.id===sellSelId);
    if(blockReason)card.setAttribute('aria-disabled','true');
    const where=entry.source==='collection'?'收藏櫃':entry.source==='listed'?'玩家市場':'庫存';
    card.innerHTML=`<canvas width="300" height="220" aria-hidden="true"></canvas>
      <span class="sell-check" aria-hidden="true">✓</span>
      ${blockReason?`<span class="sell-tag">${esc(blockReason.startsWith('神石')?'神石不可上架':blockReason.startsWith('抵押')?'抵押中':blockReason)}</span>`:''}
      <b>${entry.listing?esc(entry.listing.item_name):sellName(item)}</b>
      <small>${esc(entry.status)}・${kgText(Number(item.weightKg)||0)}・${where}</small>
      <strong>${entry.listing?`售價 ${fmt$(entry.listing.price)}`:sellEstimateText(entry)}</strong>`;
    drawThumbSafe(card.querySelector('canvas'),item);
    card.onclick=()=>{
      if(blockReason){toast(blockReason);sfx.bad();return;}
      sfx.click();
      sellSelId=item.id===sellSelId?null:item.id;
      sellPriceDraft=sellSelId&&entry.estimate?String(entry.estimate):'';
      paintSellSelection(wrap,entries);
    };
    const cell=document.createElement('div');cell.className='sell-cell';
    cell.appendChild(card);grid.appendChild(cell);
    if(entry.listing){
      const b=document.createElement('button');b.type='button';b.className='sell-delist';
      b.textContent='下架取回';
      b.onclick=()=>delistListing(entry.listing);
      cell.appendChild(b);
    }
  });
  wrap.querySelectorAll('.sell-chips .chip').forEach(c=>c.onclick=()=>{
    sfx.click();sellFilter=c.dataset.f;renderSellGrid(body,myListings);});
  const priceInput=wrap.querySelector('#sellPrice');
  priceInput.value=sellPriceDraft;
  priceInput.oninput=()=>{sellPriceDraft=priceInput.value;};
  wrap.querySelector('#sellBtn').onclick=async()=>{
    const id=sellSelId,price=Number(priceInput.value);
    const built=buildListing(S,id,price,sbProfile?.display_name,listedIds);
    if(!built.ok){toast(built.error);return;}
    if(!confirm(`上架「${built.listing.item_name}」售價 ${fmt$(built.listing.price)}？上架後物品移出你的庫存，成交扣 3% 手續費。`))return;
    try{const {error}=await sbClient.from('listings')
        .insert({seller_id:sbUser.id,...built.listing});
      if(error)throw error;
      S.inventory=S.inventory.filter(st=>st.id!==id);
      S.collection=S.collection.filter(st=>st.id!==id);
      sellSelId=null;sellPriceDraft='';
      log(`玩家市場上架 ${built.listing.item_name} ${fmt$(built.listing.price)}`);
      toast('已上架到玩家市場');sfx.coin();render();}
    catch(e){toast(onlineErr(e));}};
  paintSellSelection(wrap,entries);
}
function paintSellSelection(wrap,entries){
  wrap.querySelectorAll('.sell-card').forEach(c=>{
    const on=c.dataset.id&&c.dataset.id===sellSelId;
    c.classList.toggle('sel',Boolean(on));c.setAttribute('aria-pressed',Boolean(on));});
  const bar=wrap.querySelector('.sell-bar');
  const entry=entries.find(e=>e.item.id===sellSelId);
  bar.hidden=!entry;
  if(entry){
    bar.querySelector('.sell-picked').innerHTML=
      `已選 <b>${sellName(entry.item)}</b>（${esc(entry.status)}・${sellEstimateText(entry)}）`;
    const input=bar.querySelector('#sellPrice');
    if(document.activeElement!==input)input.value=sellPriceDraft;
  }
}
async function renderOnlineBody(body){
  const user=sbUser;
  let html='<section class="bank-sec"><h3>我的成績</h3>';
  if(user){
    html+=`<p><b>${esc(accountInfo().name)}</b>
      ｜聯機錢包 ${fmt$(sbProfile?.cash??S.money)}｜淨資產 ${fmt$(netWorthOf(S))}｜聲望 ${S.rep}</p>
      <p class="sell-hint">進度和排行榜成績會自動同步。</p>`;
  }else html+=`<p><b>訪客 ${saves.guestId()}</b>｜淨資產 ${fmt$(netWorthOf(S))}｜聲望 ${S.rep}</p><p class="sell-hint">登入後可以上排行榜、買賣原石。</p>`+'<div class="row"><button id="hallLogin" class="primary">註冊/登入</button></div>';
  html+='</section><section class="bank-sec"><h3>排行榜（淨資產）</h3><div id="lbList">載入中…</div></section>';
  html+='<section class="bank-sec"><h3>玩家市場</h3><div id="mktList">載入中…</div></section>';
  if(user){
    html+=`<section class="bank-sec"><h3>上架我的物品</h3>
      <p class="sell-hint">點一張卡選要賣的，定價後按上架。成交收 3% 手續費，上架後物品移出庫存。</p>
      <div id="sellWrap"><p class="empty">整理庫存中…</p></div></section>`;
  }
  body.innerHTML=html;

  const hallLogin=body.querySelector('#hallLogin');if(hallLogin)hallLogin.onclick=openLogin;
  if(user)renderSellGrid(body,[]);   // 先畫庫存格子，我的上架狀態等市場資料回來再補

  // 排行榜（未登入可看）
  try{
    const {data,error}=await sbClient.from('profiles')
      .select('display_name,reputation,net_worth')
      .order('net_worth',{ascending:false}).limit(50);
    if(error)throw error;
    body.querySelector('#lbList').innerHTML=data.length
      ?[data.slice(0,10),data.slice(10)].map((part,k)=>part.length?(k?`<details class="rule"><summary>第 11 名以後</summary>`:'')
         +'<ol class="lb">'+part.map((p,i)=>`<li><i>${i+1+k*10}</i><b>${esc(p.display_name)}</b><span>${fmt$(p.net_worth)}<small>聲望 ${p.reputation}</small></span></li>`).join('')+'</ol>'+(k?'</details>':''):'').join('')
      :'<p class="empty">還沒有玩家上榜，登入同步成績當第一名。</p>';
  }catch(e){body.querySelector('#lbList').innerHTML=`<p class="empty">${esc(onlineErr(e))}</p>`;}

  // 玩家市場（未登入可看）：商品帶圖，由 item_json 石頭參數重繪封面
  try{
    const {data,error}=await sbClient.from('listings')
      .select('id,seller_id,seller_name,item_name,item_desc,price,created_at,item_json')
      .eq('status','active').order('created_at',{ascending:false}).limit(100);
    if(error)throw error;
    const list=body.querySelector('#mktList');
    if(!data.length){list.innerHTML='<p class="empty">市場目前沒有商品，登入上架第一件吧。</p>';}
    else{
      list.innerHTML='';
      const grid=document.createElement('div');grid.className='mkt-grid';list.appendChild(grid);
      data.forEach(l=>{
        const mine=sbUser&&l.seller_id===sbUser.id;
        const row=document.createElement('article');row.className='mkt-card';
        row.innerHTML=`<canvas width="300" height="220" aria-hidden="true"></canvas>
          <div class="mkt-info"><b>${esc(l.item_name)}</b>
          <small>${esc(l.item_desc)}｜賣家 ${esc(l.seller_name)}${mine?'（我的上架）':''}</small>
          <strong>${fmt$(l.price)}</strong></div>`;
        drawThumbSafe(row.querySelector('canvas'),l.item_json);
        if(mine){
          const b=document.createElement('button');b.type='button';b.textContent='下架取回';
          b.onclick=()=>delistListing(l);row.appendChild(b);
        }else if(sbUser){
          const b=document.createElement('button');b.type='button';b.className='primary';b.textContent='購買';
          b.onclick=async()=>{
            if(!confirm(`以 ${fmt$(l.price)} 購買「${l.item_name}」？`))return;
            try{await syncOnlineProfile();
              const {data:res,error}=await sbClient.rpc('buy_listing',{p_listing_id:l.id});
              if(error)throw error;
              S.money=Math.max(0,S.money-res.price);
              receiveMarketItem(S,res.item_json);
              log(`玩家市場購入 ${res.item_name} ${fmt$(res.price)}`);
              toast(`成交！${res.item_name} 已入庫`);sfx.coin();
              await syncOnlineProfile().catch(()=>{});render();}
            catch(e){toast(onlineErr(e));sfx.bad();}};
          row.appendChild(b);
        }
        grid.appendChild(row);
      });
    }
    if(user)renderSellGrid(body,data.filter(l=>l.seller_id===user.id));
  }catch(e){body.querySelector('#mktList').innerHTML=`<p class="empty">${esc(onlineErr(e))}</p>`;}
}

// Tutorial + wiring
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{const g=t.dataset.group;
  if(g===groupOf(tab))scrollTo({top:0});else goTab(lastSub[g]||GROUPS[g][0][0]);});
function syncMuteBtn(){const b=$('#muteBtn');if(!b)return;
  b.textContent=muted?'音效：關':'音效：開';b.setAttribute('aria-pressed',!muted);}
function syncMusicBtn(){const b=$('#musicBtn');if(!b)return;
  b.textContent=musicOn?'音樂：開':'音樂：關';b.setAttribute('aria-pressed',musicOn);}
$('#setBtn').onclick=()=>{if(busy)return;sfx.click();
  openModal(`<h2>設定</h2><div class="settings"><button id="musicBtn" type="button"></button><button id="muteBtn" type="button"></button></div>
   <p class="note">${owner?'進度自動保存在這個瀏覽器，也會存到雲端。':'進度自動保存在這個瀏覽器。'}</p><div class="row"><button id="setClose" type="button" class="primary">完成</button></div>`);
  syncMusicBtn();syncMuteBtn();$('#setClose').onclick=()=>{closeModal();render();};
  $('#musicBtn').onclick=()=>{musicOn=!musicOn;syncMusicBtn();
    try{localStorage.setItem('jade-game-music',musicOn?'1':'0');}catch(e){}
    if(musicOn)startMusic();else stopMusic();};
  $('#muteBtn').onclick=()=>{muted=!muted;syncMuteBtn();
    try{localStorage.setItem('jade-game-muted',muted?'1':'0');}catch(e){}
    if(muted)stopNoise();else sfx.click();};
};
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal'&&!busy&&!$('#modalBody').classList.contains('must')){closeModal();render();}});
if(!S.seenTutorial){
  const lessons=[
    ['老周（玉商）','歡迎來到翡翠原石市場。你有 NT$100,000 本金，記住：毛料的品質在生成時就定了，開窗、切石只是逐步揭露，不會重隨機。'],
    ['老周','先看皮殼：緊湊翻沙均勻，種通常老；皮鬆粗糙，多半種嫩。'],
    ['老周','松花是皮上的綠斑，暗示有色；蟒帶隆起，下方常有色根；癬是黑斑，要防吃色與黑點。'],
    ['吳師傅（雕刻師）','手電筒要自己拿著照：貼著石面慢慢移，透綠的位置多半近色帶，透光越強水頭越好。系統不給答案，自己判斷。'],
    ['吳師傅','敲擊聽聲：清脆如磬多半完整，沉悶恐有大裂。裂多，取料就難。'],
    ['老周','擦窗要自己磨：擦多少收多少，窗口留著買家看得到。切石可以上工作臺自己一刀一刀切：把有色的和沒色的分開就會漲，切進裂紋會傷料；沒把握就花錢交給解石檔口的師傅，穩當但不一定切得最漂亮。'],
    ['吳師傅','開出玉肉後看六項：種、水、色、底、裂、可用料，滿分 100。一塊玉石可以雕出好幾件：先選切面，再把圖案排在色好、裂少的位置，不必雕滿，位置挑得好才划算。料差就不如直接賣。'],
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
if(bootSync.migrated){log('真實時間制啟用：天數改跟現實日期走');
  toast('天數跟現實走，市場換新一批');save();}
else if(bootSync.advanced>0){
  log(`現實過了 ${bootSync.advanced} 天，補結算完成（倉儲 ${fmt$(bootSync.cost)}）`);
  bootSync.events.slice(0,3).forEach(e=>log(e));
  toast(`歡迎回來：現實過了 ${bootSync.advanced} 天，已補結算，市場換新一批`);
  checkQuests();render();}
bootText=saves.raw(owner);startAccount();
// 進站後趁空檔先把 3D 工坊備好，第一次打開石頭才不用等；開了省流量模式就等用到再載
if(!(navigator.connection&&navigator.connection.saveData))
  setTimeout(()=>import('./render3d.js?v=54').then(m=>m.warmStage()).catch(()=>{}),400);
