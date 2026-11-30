import {version as buildVersion} from '../../package.json'
import {fightTip} from '../../src/fight-coach'
import ReactEcs,{UiEntity,Label} from '@dcl/sdk/react-ecs'
import {inputSystem} from '@dcl/sdk/ecs'
import {Color4} from '@dcl/sdk/math'
import {mobileLayout,touchCopy,touchKey,type ScreenInsets} from '../../src/mobile-controls'
import {nativeFightActions} from './fight-input-actions'
import {SELECT_FIGHTERS,FIGHTER_CARDS,MUSIC_CHOICES,portraitFile,portraitUvs} from '../../src/fighter-select'
import {fighterName} from '../../src/playable-fighter'
import {quickGuide} from '../../src/first-run'
import {duelHero,duelRigger,duelEnemyName,duelTimeLabel,duelCue,countdownCue} from '../../src/throne-duel'
import {dwarfChainCue} from '../../src/dwarf-chain-presentation'
import {descentPrompt} from '../../src/descent-art'
import {grappleEscapePrompt} from '../../src/grapple-presentation'
import {fightAnnouncement} from '../../src/arcade-hud'
import {ArcadeBadgeArt,hudTexture} from './arcade-hud'
import type {HudState,HudActions} from './blockout-hud'

const gold=Color4.fromHexString('#f6d35c'),white=Color4.fromHexString('#fff8e9')
/** Separate phone composition: desktop proportions and bindings remain intact. */
export function createMobileHud(){
 let menuOpen=false,views=false,page=0,help=false
 return (s:HudState,a:HudActions,width:number,height:number,insets:ScreenInsets={})=>{
  const l=mobileLayout(width,height,insets),box=(x:number,y:number,w:number,h:number)=>({positionType:'absolute' as const,position:{left:x,top:y},width:w,height:h})
  const text=(value:string,w:number,h=24,size=14)=><Label value={value} fontSize={size} color={white} uiTransform={{width:w,height:h,pointerFilter:'none',flexShrink:0}}/>
  const button=(value:string,fn:()=>void,w:number,active=false)=><UiEntity uiTransform={{width:w,height:44,pointerFilter:'block',flexShrink:0}} uiBackground={hudTexture(active?'button-active':'button')} onMouseDown={fn}>{text(value,w,44,13)}</UiEntity>
  // A new viewport replaces the bindings, which makes the native renderer release
  // their held actions even when a phone rotates without another pointer event.
  const root=(children:any)=><UiEntity key={`mobile-${width}-${height}-${JSON.stringify(insets)}`} uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}>{children}</UiEntity>
  const panel=(children:any)=><UiEntity uiTransform={{...box(l.left,l.top,l.w,l.h),padding:8,flexDirection:'column',alignItems:'center',justifyContent:'center',pointerFilter:'block'}} uiBackground={hudTexture('panel')}>{children}</UiEntity>
  const collapse=()=>{menuOpen=false;views=false}
  const thenCollapse=(fn:()=>void)=>()=>{collapse();fn()}
  if(s.rideBusy||s.duel||s.seated)collapse()
  if(s.rideBusy)return root(<UiEntity uiTransform={{...box(l.left,l.top,l.w,106),padding:8,flexDirection:'column',alignItems:'center'}} uiBackground={hudTexture('panel')}>{text(s.rideMessage,l.w-16,42)}{button('STOP RIDE',a.cancelRide,160)}</UiEntity>)
  if(s.duel){
   const d=s.duel,h=duelHero(d),r=duelRigger(d),ended=d.phase==='victory'||d.phase==='defeat'
   if(!l.playable)return root(panel(<UiEntity uiTransform={{flexDirection:'column',alignItems:'center'}}>{text('Turn your phone for room to fight.',l.w-16,54,17)}{button('LEAVE THRONE',a.leave,180)}</UiEntity>))
   if(d.paused||ended){
    const guide=[
     'Hold arrows to move. JUMP leaps; DUCK crouches. Hold away to guard; down + away guards low.',
     'JAB / CROSS: light / heavy punch. KICK / HEAVY: light / heavy kick. Hold DUCK for crouching attacks.',
     'SPECIAL = Space. S1 = 3. S2 = 4. GRAB = Shift. Tap again at gold cues; holding never chains automatically.',
     ...quickGuide(false,s.fighter).slice(3).map(touchCopy),
    ]
    page=Math.max(0,Math.min(page,guide.length-1))
    const ann=fightAnnouncement(d),bw=Math.min(240,l.w-16,(l.h-130)*1.5)
    return root(panel(<UiEntity uiTransform={{width:'100%',height:'100%',flexDirection:'column',alignItems:'center',justifyContent:'space-around'}}>
     {ended&&ann?<ArcadeBadgeArt badge={ann.badge} width={bw}/>:text(help?'MOVE GUIDE':'PAUSED',l.w-16,32,21)}
     {text(ended?(ann?.detail??duelCue(d,'native')):help?guide[page]:'Combat paused. The five-minute run clock continues.',l.w-32,help?Math.min(128,l.h-160):48,16)}
     {help&&!ended?<UiEntity uiTransform={{width:l.w-16,flexDirection:'row',justifyContent:'space-between'}}>{button('← BACK',()=>page=(page+guide.length-1)%guide.length,92)}{text(`${page+1} / ${guide.length}`,64,44)}{button('NEXT →',()=>page=(page+1)%guide.length,92)}</UiEntity>:null}
     <UiEntity uiTransform={{width:l.w-16,flexDirection:'row',justifyContent:'space-between'}}>{button(ended?'RETRY':'RESUME',()=>{help=false;ended?a.startFight():a.pauseFight()},(l.w-26)/2,true)}{button('LEAVE',a.leave,(l.w-26)/2)}</UiEntity>
     {!ended?<UiEntity uiTransform={{width:l.w-16,flexDirection:'row',justifyContent:'space-between'}}>{button(s.artStatus?'RETRY ART':help?'CLOSE GUIDE':'MOVES',()=>{if(s.artStatus)a.startFight();else help=!help},(l.w-26)/2)}{button(s.muted?'SOUND OFF':'SOUND ON',a.toggleSound,(l.w-26)/2)}</UiEntity>:null}
    </UiEntity>))
   }
   const bar=(name:string,hp:number,max:number,w:number)=><UiEntity uiTransform={{width:w,flexDirection:'column',pointerFilter:'none'}}>{text(name,w,22,13)}<UiEntity uiTransform={{width:w,height:10,pointerFilter:'none'}} uiBackground={{color:Color4.fromHexString('#662d42')}}><UiEntity uiTransform={{width:`${Math.max(0,Math.min(100,hp/max*100))}%`,height:10,pointerFilter:'none'}} uiBackground={{color:hp/max<.25?Color4.fromHexString('#ff825d'):gold}}/></UiEntity></UiEntity>
   const opening=s.artStatus?null:countdownCue(d),cue=s.artStatus||touchCopy(duelCue(d,'native'))
   const chain=dwarfChainCue(d,true),escape=descentPrompt(d,s.inputSuspended,true)??grappleEscapePrompt(d,s.inputSuspended)
   const tip=fightTip(d)
   const prompt=escape?`${escape.title} ${escape.key?touchKey(escape.key):''}`:chain?.open?`TAP ${touchKey(chain.key)} · ${chain.count} HITS`:tip?`${tip.keys.map(touchKey).join(' + ')} · ${tip.title}`:''
   const controls=!s.artStatus&&!s.inputSuspended&&d.phase!=='countdown'
   const openingW=Math.min(l.w*.5,(l.controlsTop-l.top-64)*(opening==='fight'?2:1),300)
   return root(<UiEntity uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}>
    <UiEntity uiTransform={{...box(l.left,l.top,l.w,72),padding:5,flexDirection:'column',pointerFilter:'none'}} uiBackground={hudTexture('panel')}>
     <UiEntity uiTransform={{width:'100%',height:40,flexDirection:'row',justifyContent:'space-between',pointerFilter:'none'}}>
      {bar(fighterName(d.fighter),h.hp,h.maxHp,(l.w-140)/2)}{text(duelTimeLabel(d),52,38,20)}{bar(duelEnemyName(d),r.hp,r.maxHp,(l.w-140)/2)}
      {button('PAUSE',()=>{help=false;a.pauseFight()},64)}
     </UiEntity>{text(prompt||cue,l.w-10,24,13)}
    </UiEntity>
    {opening?<UiEntity uiTransform={{...box((width-openingW)/2,l.top+80,openingW,openingW/(opening==='fight'?2:1)),pointerFilter:'none'}} uiBackground={{textureMode:'stretch',texture:{src:`assets/art/countdown/${opening}.png`,filterMode:'bi-linear'}}}/>:null}
    {s.artStatus?<UiEntity uiTransform={{...box(l.left+(l.w-Math.min(l.w,360))/2,l.top+86,Math.min(l.w,360),110),padding:6,flexDirection:'column',alignItems:'center'}} uiBackground={hudTexture('panel')}>
     {text(s.artStatus,Math.min(l.w,360)-12,50,14)}
     <UiEntity uiTransform={{width:'100%',flexDirection:'row',justifyContent:'space-around'}}>{s.artStatus.includes('could not')?button('RETRY ART',a.startFight,132):null}{button('LEAVE',a.leave,132)}</UiEntity>
    </UiEntity>:null}
    {controls?l.buttons.map(b=>{
     const actions=b.keys.map(k=>nativeFightActions[k]),held=actions.every(k=>inputSystem.isPressed(k))
     return <UiEntity key={b.id} uiTransform={{...box(b.x,b.y,b.w,b.h),pointerFilter:'block'}} uiInputBinding={{actions}} uiBackground={hudTexture(held?'button-active':b.id==='uppercut'?'key':'button')}>
      {text(b.label,b.w,b.h,b.label.length>6?11:b.label.length>3?12:19)}
     </UiEntity>
    }):null}
    {controls?<UiEntity uiTransform={{...box(l.left+l.cell+5,l.controlsTop+l.cell+5,l.cell,l.cell),pointerFilter:'none'}}>{text('AWAY\nGUARDS',l.cell,l.cell,10)}</UiEntity>:null}
   </UiEntity>)
  }
  if(s.seated){
   const cardW=(l.w-36)/5,compact=l.h<310,portrait=Math.min(compact?54:78,cardW),card=FIGHTER_CARDS[s.fighter]
   return root(panel(<UiEntity uiTransform={{width:'100%',height:'100%',flexDirection:'column',alignItems:'center',justifyContent:'space-around'}}>
    {text('CHOOSE YOUR FIGHTER',l.w-16,28,19)}
    <UiEntity uiTransform={{width:l.w-16,flexDirection:'row',justifyContent:'space-between'}}>{SELECT_FIGHTERS.map(f=><UiEntity key={f} uiTransform={{width:cardW,height:portrait+44,flexDirection:'column',alignItems:'center',pointerFilter:'block'}} uiBackground={hudTexture(s.fighter===f?'button-active':'button')} onMouseDown={()=>a.selectFighter(f)}><UiEntity uiTransform={{width:portrait,height:portrait,pointerFilter:'none'}} uiBackground={{textureMode:'stretch',texture:{src:`assets/art/fighter-select-v1/${portraitFile(f)}.png`,filterMode:'bi-linear'},uvs:portraitUvs(f)}}/>{text(f==='empress-trash'?'EMPRESS\nTRASH':f==='ember-dwarf'?'EMBER\nDWARF':f==='ontherise'?'ON THE\nRISE':fighterName(f),cardW,44,11)}</UiEntity>)}</UiEntity>
    {text(card.name+' · '+card.tag,l.w-20,compact?30:38,14)}
    <UiEntity uiTransform={{width:l.w-16,flexDirection:'row',justifyContent:'space-between'}}>{MUSIC_CHOICES.map(m=>button(m==='neon-rush'?'NEON':m==='rigger-strings'?'STRINGS':'NO MUSIC',()=>a.selectMusic(m),(l.w-26)/3,s.music===m))}</UiEntity>
    {!compact?text('Touch controls · Move + SPECIAL for directional moves',l.w-16,30,12):null}
    <UiEntity uiTransform={{width:l.w-16,flexDirection:'row',justifyContent:'space-between'}}>{button('FIGHT!',a.startFight,(l.w-26)*.66,true)}{button('LEAVE',a.leave,(l.w-26)*.32)}</UiEntity>
   </UiEntity>))
  }
  const show=s.show,panelW=Math.min(l.w,360),left=l.left+(l.w-panelW)/2,dockW=Math.min(l.w,160),dockY=height-l.bottom-44
  const info=s.travelError||s.discoveryAction,title=l.h>=330,retry=!!s.theaterLoad?.canRetry
  const panelH=12+(title?20:0)+44+(info?24:0)+(s.theaterLoad?20:0)+(retry?44+(!views?24:0):0)+(views?88:0)
  // Keep the resting HUD between the native joystick and action buttons. Only
  // the visible panel/tab captures touch; the remaining world stays interactive.
  return root(<UiEntity uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}>
   <UiEntity uiTransform={{...box(l.left+(l.w-dockW)/2,dockY,dockW,44),pointerFilter:'none'}}>
    {button(menuOpen?'HIDE ▼':show?.queued?`QUEUE #${show.queued} ▲`:retry||s.travelError?'THEATER ! ▲':'THEATER ▲',()=>{if(menuOpen)collapse();else menuOpen=true},dockW,menuOpen)}
   </UiEntity>
   {menuOpen?<UiEntity uiTransform={{...box(left,dockY-6-panelH,panelW,panelH),padding:6,flexDirection:'column',alignItems:'center',pointerFilter:'block'}} uiBackground={hudTexture('panel')}>
   {title?text(show?.queued?`YOUR PLACE: ${show.queued}`:show?.owner?`${show.name} · ${fighterName(show.fighter)}`:'FIVE FIGHTERS · ONE THRONE',panelW-12,20,12):null}
   <UiEntity uiTransform={{width:panelW-12,flexDirection:'row',justifyContent:'space-between'}}>
    {button(show?.queued?'CANCEL':show?.mine?'TAKE SEAT':'PLAY / QUEUE',thenCollapse(show?.queued?a.cancelShow:a.joinShow),(panelW-24)*.42)}
    {button(s.cheerCooldown?`CHEER ${s.cheerCooldown}`:'CHEER!',a.cheerShow,(panelW-24)*.28)}
    {button(views?'BACK':'VIEWS',()=>{views=!views},(panelW-24)*.28)}
   </UiEntity>
   {info?text(info,panelW-12,24,12):null}
   {s.theaterLoad?text(s.theaterLoad.label+' · v'+buildVersion,panelW-12,20,12):null}
   {s.theaterLoad?.canRetry?<UiEntity uiTransform={{width:panelW-12,flexDirection:'column',alignItems:'center'}}>{!views?text(s.theaterLoad.detail,panelW-12,24,12):null}{button('RETRY THEATER',a.retryTheater,180)}</UiEntity>:null}
   {views?<UiEntity uiTransform={{width:panelW-12,flexDirection:'column'}}>
    <UiEntity uiTransform={{width:'100%',flexDirection:'row',justifyContent:'space-between'}}>{button('THRONE',thenCollapse(()=>a.visit('throne')),(panelW-22)/3)}{button('STAGE',thenCollapse(()=>a.visit('backstage')),(panelW-22)/3)}{button('GALLERY',thenCollapse(()=>a.visit('upper')),(panelW-22)/3)}</UiEntity>
    <UiEntity uiTransform={{width:'100%',flexDirection:'row',justifyContent:'space-between'}}>{button('FIGHTERS',thenCollapse(()=>a.visit('fighters')),(panelW-22)/3)}{button(s.rideNearby?'RIDE':'ENTRANCE',thenCollapse(s.rideNearby?a.boardRide:()=>a.visit('entrance')),(panelW-22)/3)}{button(s.discoveryAction?'DISCOVER':s.muted?'SOUND OFF':'SOUND ON',s.discoveryAction?thenCollapse(a.inspectDiscovery):a.toggleSound,(panelW-22)/3)}</UiEntity>
   </UiEntity>:null}
  </UiEntity>:null}</UiEntity>)
 }
}
