// 存檔歸屬：這台裝置上，訪客和每個登入過的帳號各有一份存檔。
// 這裡只管「存在哪、該用哪一份」，連線和畫面在 app.js。
export const GUEST_KEY='jade-game-v2';
const WHO='jade-game-who',GUEST_ID='jade-game-guest';
const slot=uid=>uid?`${GUEST_KEY}@${uid}`:GUEST_KEY,metaKey=uid=>`jade-game-sync@${uid}`;

// 存檔內容的指紋：用來判斷上次存到雲端之後有沒有再變動
export function sumOf(text){
  let a=0xdeadbeef,b=0x41c6ce57;
  for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}
  return `${text.length}-${(a>>>0).toString(36)}-${(b>>>0).toString(36)}`;
}
// raw：這台的存檔文字；meta：上次同步時的雲端時間和指紋；cloudAt：雲端存檔目前的時間（沒有就是 null）
export function syncPlan(raw,meta,cloudAt){
  if(!cloudAt)return raw?'upload':'fresh';
  if(!raw)return 'adopt';
  const clean=!!meta&&meta.sum===sumOf(raw);
  if(meta&&meta.at===cloudAt)return clean?'same':'upload';
  return 'adopt';                                    // 雲端有更新的：一律以帳號為準
}
export function createSaves(store){
  const get=k=>{try{return store.getItem(k);}catch(e){return null;}};
  const json=k=>{try{return JSON.parse(get(k));}catch(e){return null;}};
  const api={
    who:()=>get(WHO)||'',
    neverSet:()=>get(WHO)===null,                    // V39 以前的存檔，還沒分過訪客和帳號
    isWhoKey:k=>k===WHO,isSlot:(k,uid)=>k===slot(uid),
    setWho(uid){store.setItem(WHO,uid||'');},
    raw:uid=>get(slot(uid)),
    write(uid,text){store.setItem(slot(uid),text);},
    meta:uid=>json(metaKey(uid)),
    setMeta(uid,at,text){store.setItem(metaKey(uid),JSON.stringify({at,sum:sumOf(text)}));},
    clean(uid){const raw=get(slot(uid)),m=json(metaKey(uid));return !raw||!!m&&m.sum===sumOf(raw);},
    guestId(){let id=get(GUEST_ID);
      if(!id){id=String(1000+Math.floor(Math.random()*9000));try{store.setItem(GUEST_ID,id);}catch(e){}}
      return id;},
    // 註冊：訪客的存檔變成帳號的存檔，訪客從此是空的。空間不夠時整個退回
    claim(uid,text){
      const old=get(GUEST_KEY);
      try{store.removeItem(GUEST_KEY);store.removeItem(metaKey(uid));store.setItem(slot(uid),text);store.setItem(WHO,uid);store.removeItem(GUEST_ID);}
      catch(e){store.removeItem(slot(uid));if(old!==null)store.setItem(GUEST_KEY,old);store.setItem(WHO,'');throw e;}
    },
    // 登入：換成帳號在雲端的存檔，訪客那份原封不動留著
    adopt(uid,text,at){
      const old=get(slot(uid)),oldMeta=get(metaKey(uid)),who=get(WHO);
      try{store.setItem(slot(uid),text);api.setMeta(uid,at,text);store.setItem(WHO,uid);}
      catch(e){
        for(const [k,v] of [[slot(uid),old],[metaKey(uid),oldMeta],[WHO,who]]){if(v===null)store.removeItem(k);else store.setItem(k,v);}
        throw e;}
    },
    // 登出：換回訪客。帳號的存檔確定在雲端了才從這台移除；沒有訪客存檔就給一份新的
    leave(uid){
      if(uid&&api.clean(uid)){store.removeItem(slot(uid));store.removeItem(metaKey(uid));}
      store.setItem(WHO,'');
      if(get(GUEST_KEY)===null)store.setItem(GUEST_KEY,JSON.stringify({seenTutorial:true}));
    },
  };
  return api;
}
