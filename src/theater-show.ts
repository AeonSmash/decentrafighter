import showAssets from './art/show-assets.json'
import {SELECT_FIGHTERS,FIGHTER_CARDS} from './fighter-select'
import {createThroneDuel,duelHero,duelRigger,type ThroneDuel} from './throne-duel'
import type {PlayableFighter} from './playable-fighter'

export const SHOW_VERSION=1,SHOW_INTERVAL=50,SHOW_TIMEOUT=8000,CHEER_COOLDOWN=5000
export type ShowSprite={id:number;path:string;uv:number[];p:number[];s:number[];q:number[];color:number[];box:boolean;smooth?:boolean;blend?:boolean}
export type ShowMoment='six'|'twelve'|'counter'|'ko'|'victory'|''
export type ShowFrame={preparing?:boolean;serial:number;run:number;fighter:PlayableFighter;phase:ThroneDuel['phase'];encounter:1|2|3;elapsed:number;opening:number;hp:number[];combo:number;punishes:number;blocks:number;reveal:number;finish:number;tick:number;paused:boolean;moment:ShowMoment;momentSerial:number;sprites:ShowSprite[];sounds:{serial:number;file:string;volume:number}[]}
type Control={ticket:number;run:number;owner:string;lease:number;since:number;started:number;ended:number;used:Record<string,number>}
export type ShowPeer={v:1;id:string;name:string;seq:number;request:number;cheer:number;fighter:PlayableFighter;control?:Control;frame?:ShowFrame}
export type ShowStatus={owner:string;name:string;mine:boolean;queued:number;queue:string[];ready:boolean;stale:boolean;audience:number;cheers:number;fighter:PlayableFighter;frame?:ShowFrame}
const finite=(n:unknown,lo=0,hi=Number.MAX_SAFE_INTEGER):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi
const vector=(v:unknown,n:number,lo:number,hi:number):v is number[]=>Array.isArray(v)&&v.length===n&&v.every(x=>finite(x,lo,hi))
const identifier=(s:unknown):s is string=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(s)
const showAssetSet=new Set(showAssets)
export function allowedShowAsset(path:string){return showAssetSet.has(path)&&/^(?:art\/[a-zA-Z0-9_/-]+\.png|audio\/(?:duel|selection)\/[a-zA-Z0-9_-]+\.(?:ogg|wav))$/.test(path)&&!path.includes('..')}
/** Treat transport payloads as untrusted data. No incoming data reaches combat. */
export function decodeShowPeer(raw:string):ShowPeer|null{
 if(raw.length>24000)return null
 try{
  const p=JSON.parse(raw) as ShowPeer
  if(p.v!==1||!identifier(p.id)||typeof p.name!=='string'||p.name.length>32||/[<>\x00-\x1f]/.test(p.name)||!finite(p.seq)||!finite(p.request)||!finite(p.cheer)||!SELECT_FIGHTERS.includes(p.fighter))return null
  if(p.control){const c=p.control;if((c.owner!==''&&!identifier(c.owner))||![c.lease,c.since,c.started,c.ended,c.ticket,c.run].every(x=>finite(x))||!c.used||Array.isArray(c.used)||Object.keys(c.used).length>128||!Object.entries(c.used).every(([k,n])=>identifier(k)&&finite(n)))return null}
  if(p.frame){const f=p.frame
   if((f.preparing!==undefined&&typeof f.preparing!=='boolean')||!SELECT_FIGHTERS.includes(f.fighter)||!['countdown','arrival','fighting','transition','reveal','finisher','victory','defeat'].includes(f.phase)||![1,2,3].includes(f.encounter)||![f.opening,f.run,f.serial,f.elapsed,f.combo,f.punishes,f.blocks,f.reveal,f.finish,f.tick,f.momentSerial].every(x=>finite(x))||!vector(f.hp,4,0,10000)||typeof f.paused!=='boolean'||!['','six','twelve','counter','ko','victory'].includes(f.moment)||!Array.isArray(f.sprites)||f.sprites.length>40||!Array.isArray(f.sounds)||f.sounds.length>12)return null
   for(const s of f.sprites)if(!finite(s.id,0,96)||!Number.isInteger(s.id)||typeof s.path!=='string'||(s.path!==''&&!allowedShowAsset(s.path))||!vector(s.uv,4,-1,2)||!vector(s.p,3,-1000,1000)||!vector(s.s,3,-500,500)||!vector(s.q,4,-1,1)||!vector(s.color,4,0,2)||typeof s.box!=='boolean'||(s.smooth!==undefined&&typeof s.smooth!=='boolean')||(s.blend!==undefined&&typeof s.blend!=='boolean'))return null
   for(const s of f.sounds)if(!finite(s.serial)||typeof s.file!=='string'||!allowedShowAsset(s.file)||!s.file.startsWith('audio/')||!finite(s.volume,0,1))return null
  }
  return p
 }catch{return null}
}
/** One elected peer grants renewable presence leases; a reservation is never a combat input. */
export class TheaterShow {
 readonly peers=new Map<string,{data:ShowPeer;seen:number}>()
 private expired=new Map<string,number>()
 readonly self:ShowPeer
 private joined:number;private sent=-Infinity;private lastCheer=-Infinity;private cheerSeen=new Map<string,number>();private applause:{at:number;id:string}[]=[]
 private control:Control={ticket:0,run:0,owner:'',lease:0,since:0,started:0,ended:0,used:{}}
 private leader='';private stableAt=0
 constructor(id:string,name:string,private publish:(raw:string)=>void,now=Date.now()){
  this.self={v:1,id,name:name.replace(/[<>\x00-\x1f]/g,'').slice(0,32)||'Challenger',seq:0,request:0,cheer:0,fighter:'tendai'};this.joined=now
  this.peers.set(id,{data:this.self,seen:now})
 }
 receive(raw:string,now=Date.now()){
  const p=decodeShowPeer(raw);if(!p||p.id===this.self.id)return false
  const old=this.peers.get(p.id);if((this.expired.get(p.id)??-1)>=p.seq||old&&old.data.seq>=p.seq)return false
  if(!old&&this.peers.size>=128)return false
  this.peers.set(p.id,{data:p,seen:now})
  if(!old)this.cheerSeen.set(p.id,p.cheer) // Late joins never replay old cheers.
  return true
 }
 request(now=Date.now()){if(!this.self.request)this.self.request=now;this.sent=-Infinity}
 cancel(){this.self.request=0;this.self.frame=undefined;this.sent=-Infinity}
 cheer(now=Date.now()){if(now-this.lastCheer<CHEER_COOLDOWN)return false;this.lastCheer=now;this.self.cheer++;this.sent=-Infinity;return true}
 cheerRemaining(now=Date.now()){return Math.max(0,Math.ceil((CHEER_COOLDOWN-now+this.lastCheer)/1000))}
 setFrame(frame:ShowFrame|undefined){this.self.frame=frame;if(frame)this.self.fighter=frame.fighter}
 tick(now=Date.now()){
  this.peers.get(this.self.id)!.seen=now
  for(const [id,p] of this.peers)if(id!==this.self.id&&now-p.seen>SHOW_TIMEOUT){this.expired.set(id,p.data.seq);this.peers.delete(id);this.cheerSeen.delete(id)}
  while(this.expired.size>512)this.expired.delete(this.expired.keys().next().value!)
  const leader=[...this.peers.keys()].sort()[0]
  if(this.control.lease===0){const existing=[...this.peers.values()].map(p=>p.data.control).filter((c):c is Control=>!!c&&!!c.owner&&this.peers.has(c.owner)).sort((a,b)=>b.lease-a.lease)[0];if(existing)this.control=JSON.parse(JSON.stringify(existing))}
  if(leader!==this.leader){
   // A newly arrived coordinator inherits the occupied throne before granting anything.
   const inherited=[...this.peers.values()].map(p=>p.data.control).filter((c):c is Control=>!!c&&!!c.owner&&this.peers.has(c.owner)).sort((a,b)=>b.lease-a.lease||a.since-b.since)[0]
   if(inherited&&inherited.lease>this.control.lease)this.control=JSON.parse(JSON.stringify(inherited))
   this.leader=leader;this.stableAt=now
  }
  const remote=this.peers.get(leader)!.data.control
  if(leader!==this.self.id&&remote&&remote.lease>=this.control.lease)this.control=JSON.parse(JSON.stringify(remote))
  const ready=now-this.joined>=1000&&now-this.stableAt>=600
  if(leader===this.self.id&&ready){
   const c=this.control,owner=this.peers.get(c.owner)?.data
   if(owner?.frame&&(!c.started||owner.frame.run!==c.run)){c.started=now;c.run=owner.frame.run;c.ended=0}
   if(owner?.frame&&['victory','defeat'].includes(owner.frame.phase)&&!c.ended)c.ended=now
   if(c.owner&&(!owner||owner.request===0||owner.request!==c.ticket||(!c.started&&now-c.since>45000)||(c.started&&now-c.started>330000)||(c.ended&&now-c.ended>10000))){
    if(owner)c.used[owner.id]=c.ticket
    c.owner='';c.started=0;c.ended=0;c.run=0
   }
   // Bound tombstones to current peers; disconnected peers have fresh session IDs.
   for(const id of Object.keys(c.used))if(!this.peers.has(id))delete c.used[id]
   if(!c.owner){const next=this.waiting()[0];if(next){c.owner=next.id;c.ticket=next.request;c.run=0;c.lease++;c.since=now;c.started=0;c.ended=0}}
   this.self.control=JSON.parse(JSON.stringify(c))
  }else this.self.control=this.control.owner?JSON.parse(JSON.stringify(this.control)):undefined
  if(this.control.owner!==this.self.id&&this.self.request&&this.control.used[this.self.id]===this.self.request){this.self.request=0;this.self.frame=undefined}
  for(const [id,p] of this.peers){const previous=this.cheerSeen.get(id)??0;if(p.data.cheer>previous){
   const last=[...this.applause].reverse().find(a=>a.id===id)
   if(!last||now-last.at>=CHEER_COOLDOWN)this.applause.push({at:now,id})
   this.cheerSeen.set(id,p.data.cheer)
  }}
  this.applause=this.applause.filter(a=>now-a.at<15000)
  if(now-this.sent>=(this.self.frame&&this.control.owner===this.self.id?SHOW_INTERVAL:500)){
   this.self.seq++;this.sent=now;const raw=JSON.stringify(this.self);if(raw.length<=24000)this.publish(raw)
  }
  return this.status(now)
 }
 private waiting(){return [...this.peers.values()].map(p=>p.data).filter(p=>p.request>0&&p.id!==this.control.owner&&this.control.used[p.id]!==p.request).sort((a,b)=>a.request-b.request||a.id.localeCompare(b.id))}
 status(now=Date.now()):ShowStatus{
  const owner=this.peers.get(this.control.owner),queue=this.waiting(),ready=now-this.joined>=1000&&now-this.stableAt>=600
  return {owner:owner?.data.id??'',name:owner?.data.name??'',mine:owner?.data.id===this.self.id&&this.control.lease>0&&this.self.request>0&&this.self.request===this.control.ticket,queued:queue.findIndex(p=>p.id===this.self.id)+1,queue:queue.map(p=>p.name),ready,stale:!!owner&&now-owner.seen>2000,audience:this.peers.size,cheers:Math.min(100,this.applause.length*20),fighter:owner?.data.fighter??SELECT_FIGHTERS[Math.floor(now/8000)%SELECT_FIGHTERS.length],frame:owner?.data.frame}
 }
}

export class ShowEvents {
 private run=0;private seq=0;private momentSerial=0;private moment:ShowMoment='';private until=0;private previousCombo=0;private previousPunishes=0;private previousKO=false;private previousPhase='';private duel:ThroneDuel|null=null
 frame(d:ThroneDuel,sprites:ShowSprite[],sounds:ShowFrame['sounds'],now=Date.now()):ShowFrame{
  if(this.duel!==d){this.run++;this.duel=d;this.previousCombo=0;this.previousPunishes=0;this.previousKO=false;this.previousPhase='';this.moment=''}
  const h=duelHero(d),r=duelRigger(d),combo=h.combo,ko=h.hp<=0||r.hp<=0
  let next:ShowMoment=''
  if(combo>=6&&this.previousCombo<6)next='six'
  if(combo>=12&&this.previousCombo<12)next='twelve'
  if(d.punishes>this.previousPunishes)next='counter'
  if(ko&&!this.previousKO)next='ko'
  if(d.phase==='victory'&&this.previousPhase!=='victory')next='victory'
  if(next){this.moment=next;this.until=now+(next==='victory'?10000:1300);this.momentSerial++}
  if(now>this.until)this.moment=''
  this.previousCombo=combo;this.previousPunishes=d.punishes;this.previousKO=ko;this.previousPhase=d.phase
  return {run:this.run,serial:++this.seq,fighter:d.fighter,phase:d.phase,encounter:d.encounter,elapsed:Math.round(d.elapsedSeconds*10)/10,opening:d.openingSeconds+3-(d.openingDuration??3),hp:[h.hp,h.maxHp,r.hp,r.maxHp],combo:d.bestCombo,punishes:d.punishes,blocks:d.blocks,reveal:d.revealTicks,finish:d.finishTicks,tick:d.combat.frame,paused:d.paused,moment:this.moment,momentSerial:this.momentSerial,sprites,sounds}
 }
}
/** Only scenery receives this reconstruction; never step it or use it for damage. */
export function showStage(f?:ShowFrame,previous?:ThroneDuel|null):ThroneDuel|null{
 if(!f)return null
 const d=previous?.fighter===f.fighter?previous:createThroneDuel(true,'run',0,f.fighter);d.phase=f.phase;d.encounter=f.encounter;d.revealTicks=f.reveal;d.finishTicks=f.finish;d.combat.frame=f.tick;return d
}
export function showRank(f:ShowFrame){if(f.phase!=='victory')return 'KEEP FIGHTING';const score=f.combo*3+f.punishes*4+f.blocks+Math.max(0,300-f.elapsed)/5;return score>=100?'S':score>=65?'A':score>=35?'B':'C'}
export const VICTORY_LINES:Record<PlayableFighter,string>={'empress-trash':"It's trash can, not can not.",tendai:'Bring the heat!','ember-dwarf':'Ha! My kind of fight!',ontherise:'The win is yours.','chrono-t':'Your time is up.'}
export function showCaption(s:ShowStatus){const f=s.frame;if(s.stale)return 'RECONNECTING · holding the last pose';if(f?.preparing)return 'PREPARING FIGHTERS';if(f?.phase==='victory')return `${VICTORY_LINES[f.fighter]}\n${f.elapsed.toFixed(1)}s  /  BEST ${f.combo}  /  RANK ${showRank(f)}`;if(f?.phase==='defeat')return `GREAT ATTEMPT · BEST ${f.combo}\nNEXT CHALLENGER, TAKE THE THRONE`;if(f)return `${s.name} · ${FIGHTER_CARDS[f.fighter].name}\n${f.paused?'PAUSED':`${Math.max(0,300-Math.floor(f.elapsed))}s LEFT`}  /  BEST ${f.combo}`;return s.owner?`${s.name} IS CHOOSING A FIGHTER`:'DEMO · FIVE FIGHTERS\nTAKE THE THRONE TO PLAY'}

export function showCountdown(f?:ShowFrame){return !f||f.preparing?null:f.phase==='countdown'?(f.opening<1?'3':f.opening<2?'2':'1'):f.phase==='fighting'&&f.encounter===1&&f.opening>=3&&f.opening<3.8?'fight':null}
