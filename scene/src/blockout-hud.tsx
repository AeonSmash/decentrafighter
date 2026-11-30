import {fightTip} from '../../src/fight-coach'
import {FightCoachHud} from './fight-coach-hud'
import type {TheaterLoadSummary} from '../../src/theater-loading'
import {createTheaterMenuHud} from './theater-menu-hud'
import {isMobile} from '@dcl/sdk/platform'
import {createMobileHud} from './mobile-hud'
import type {ShowStatus} from '../../src/theater-show'
import {fightAnnouncement} from '../../src/arcade-hud'
import {ArcadeBadgeArt,hudTexture} from './arcade-hud'
import type {DiscoveryId} from '../../src/theater-discoveries'
import {FighterSelectHud} from './fighter-select-hud'
import type {FightMusic} from '../../src/fighter-select'
import {fighterName,type PlayableFighter} from '../../src/playable-fighter'
import {quickGuide} from '../../src/first-run'
import {dwarfChainCue} from '../../src/dwarf-chain-presentation'
import {descentPrompt} from '../../src/descent-art'
import {grappleEscapePrompt} from '../../src/grapple-presentation'
import {openingCoach,type CoachFocus} from '../../src/opening-coach'
import ReactEcs,{UiEntity,Label,ReactEcsRenderer} from '@dcl/sdk/react-ecs'
import {engine,UiCanvasInformation} from '@dcl/sdk/ecs'
import {Color4} from '@dcl/sdk/math'
import {hypeLabel} from '../../src/hype'
import type {BlockoutSettings,Viewpoint} from '../../src/blockout'
import {duelHero,duelRigger,duelEnemyName,duelCue,duelTimeLabel,countdownCue,type ThroneDuel} from '../../src/throne-duel'
export type HudState={theaterLoad?:TheaterLoadSummary;artStatus:string;show?:ShowStatus;cheerCooldown:number;discoveryCount:number;discoveryTitle?:string;discoveryDetail?:string;discoveryAction?:string;rideNearby?:'throne'|'stage';rideBusy:boolean;rideMessage:string;lights:boolean;music:FightMusic;musicPlaying:boolean;musicVolume:number;fighter:PlayableFighter;welcomeSeconds:number;config:BlockoutSettings;view:Viewpoint;seated:boolean;clip:string;motion:boolean;passageOpen:boolean;travelError:string;duel:ThroneDuel|null;muted:boolean;inputSuspended:boolean}
export type HudActions={retryTheater:()=>void;joinShow:()=>void;cancelShow:()=>void;cheerShow:()=>void;inspectDiscovery:()=>void;visitDiscovery:(id:DiscoveryId)=>void;boardRide:()=>void;cancelRide:()=>void;toggleLights:()=>void;selectionKeyboard:()=>void;selectMusic:(m:FightMusic)=>void;previewMusic:()=>void;changeMusicVolume:(n:number)=>void;selectFighter:(f:PlayableFighter)=>void;toggleSound:()=>void;startFight:()=>void;pauseFight:()=>void;enter:()=>void;leave:()=>void;visit:(v:Viewpoint)=>void;reset:()=>void;view:(v:Viewpoint)=>void;clip:(name:string)=>void;toggleMotion:()=>void;}
export function installBlockoutHud(read:()=>HudState,a:HudActions){
 const mobile=createMobileHud(),theaterMenu=createTheaterMenuHud()
 let help=false,helpPage=0,uiScale=1
 const button=(text:string,fn:()=>void,width=110)=><UiEntity uiTransform={{width:width*uiScale,height:36*uiScale,margin:2*uiScale,pointerFilter:'block'}} uiBackground={hudTexture('button')} onMouseDown={fn}><Label value={text} fontSize={18*uiScale} uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}/></UiEntity>
 ReactEcsRenderer.setUiRenderer(()=>{
  const s=read();uiScale=Math.min(1.8,Math.max(.8,(UiCanvasInformation.getOrNull(engine.RootEntity)?.height||1080)/1080))
  if(isMobile()){const c=UiCanvasInformation.getOrNull(engine.RootEntity);return mobile(s,a,c?.width||800,c?.height||400,c?.screenInsetArea)}
  if(s.rideBusy){theaterMenu(s,a,0,0,1,0)}
  if(s.rideBusy)return <UiEntity uiTransform={{positionType:'absolute',position:{bottom:40,left:'30%'},width:'40%',height:110*uiScale,padding:10*uiScale,flexDirection:'column'}} uiBackground={hudTexture('panel')}><Label value={s.rideMessage} fontSize={22*uiScale} uiTransform={{height:44*uiScale}}/>{button('Stop ride · return to boarding landing',a.cancelRide,330)}</UiEntity>
  const canvas=UiCanvasInformation.getOrNull(engine.RootEntity)
  const w=canvas?.width||1920,hgt=canvas?.height||1080,scale=Math.min(1.8,Math.max(.8,hgt/1080))
  const inset=canvas?.screenInsetArea,area=canvas?.interactableArea
  // Keep Explorer's location card / chat rail and local debug tools outside our panels.
  const safeLeft=Math.max(inset?.left||0,area?.left||0,Math.min(620*scale,w*.32))
  const safeRight=Math.max(inset?.right||0,area?.right||0,100*scale)
  const width=Math.min(1160*scale,w-safeLeft-safeRight-24),left=safeLeft+(w-safeLeft-safeRight-width)/2
  const top=Math.max(inset?.top||0,area?.top||0,24*scale),bottom=Math.max(inset?.bottom||0,area?.bottom||0,24*scale)
  const arrivalMenu=theaterMenu(s,a,w,hgt,scale,bottom)
  if(s.duel){const d=s.duel,h=duelHero(d),r=duelRigger(d),px=(n:number)=>Math.round(n*scale)
   const inner=width-px(24),timerWidth=px(140),barWidth=(inner-timerWidth)/2
   const gold=Color4.fromHexString('#f6d35c'),white=Color4.fromHexString('#fff8e9')
   const health=(name:string,hp:number,max:number,right=false)=><UiEntity uiTransform={{width:barWidth,flexDirection:'column',padding:px(6)}}>
    <UiEntity uiTransform={{width:'100%',height:px(34),padding:px(3)}} uiBackground={hudTexture('panel')}>
     <UiEntity uiTransform={{width:'100%',height:'100%',justifyContent:right?'flex-end':'flex-start',flexDirection:'row'}} uiBackground={{color:Color4.fromHexString('#662d42')}}>
      <UiEntity uiTransform={{width:`${Math.max(0,Math.min(1,hp/max))*100}%`,height:'100%'}} uiBackground={{color:hp/max<=.25?Color4.fromHexString('#ff825d'):gold}}/>
     </UiEntity>
    </UiEntity>
    <Label value={name} fontSize={px(25)} color={white} textAlign={right?'middle-right':'middle-left'} uiTransform={{width:'100%',height:px(32)}}/>
    <Label value={`${Math.ceil(hp)} / ${max}`} fontSize={px(18)} color={white} textAlign={right?'middle-right':'middle-left'} uiTransform={{width:'100%',height:px(24)}}/>
   </UiEntity>
   const action=(text:string,fn:()=>void,primary=false)=><UiEntity uiTransform={{width:'19%',height:px(46),pointerFilter:'block'}} uiBackground={hudTexture(primary?'button-active':'button')} onMouseDown={fn}><Label value={text} fontSize={px(18)} color={primary?Color4.fromHexString('#171320'):white} uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}/></UiEntity>
   const focus=openingCoach(d,'native')?.focus
   const chain=s.inputSuspended?null:dwarfChainCue(d,true)
   const guide=quickGuide(true,s.fighter).slice(1),guideRows=Math.max(2,Math.floor((hgt-top-bottom-px(172+150))/px(43))),guidePages=Math.ceil(guide.length/guideRows)
   helpPage=Math.min(helpPage,guidePages-1)
   const guideLines=guide.slice(helpPage*guideRows,(helpPage+1)*guideRows)
   const descent=descentPrompt(d,s.inputSuspended,true)
   const escape=descent??grappleEscapePrompt(d,s.inputSuspended),escapeWidth=Math.min(width,px(descent?800:570))
   const hint=(key:string,name:string,use:string,id:CoachFocus)=><UiEntity uiTransform={{width:'24%',height:px(92),flexDirection:'column',padding:px(6)}} uiBackground={{...hudTexture('panel'),color:focus===id?Color4.fromHexString('#fff0c0'):Color4.White()}}><Label value={`${focus===id?'→ ':''}${key}${(d.fighter==='empress-trash'||d.fighter==='ontherise'||d.fighter==='chrono-t')?'\n':'  '}${name}`} fontSize={px((d.fighter==='empress-trash'||d.fighter==='ontherise'||d.fighter==='chrono-t')?19:23)} color={gold} uiTransform={{width:'100%',height:px((d.fighter==='empress-trash'||d.fighter==='ontherise'||d.fighter==='chrono-t')?54:38)}}/><Label value={use} fontSize={px((d.fighter==='empress-trash'||d.fighter==='ontherise'||d.fighter==='chrono-t')?16:19)} color={white} uiTransform={{width:'100%',height:px((d.fighter==='empress-trash'||d.fighter==='ontherise'||d.fighter==='chrono-t')?26:38)}}/></UiEntity>
   const announcement=fightAnnouncement(d),bannerWidth=Math.min(width,px(360))
   const opening=s.artStatus?null:countdownCue(d),openingWidth=Math.min(w*.48,px(opening==='fight'?600:300)),openingHeight=openingWidth/(opening==='fight'?2:1)
   const cue=s.artStatus||duelCue(d,'native')
   return <UiEntity uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}>
    {announcement?<UiEntity uiTransform={{positionType:'absolute',position:{top:top+px(170),left:left+(width-bannerWidth)/2},width:bannerWidth,height:bannerWidth/2+px(80),flexDirection:'column',alignItems:'center',pointerFilter:'none'}}>
     <ArcadeBadgeArt badge={announcement.badge} width={bannerWidth}/>
     <UiEntity uiTransform={{width:'100%',height:px(80),padding:px(6),pointerFilter:'none'}} uiBackground={hudTexture('panel')}><Label value={announcement.detail+(d.phase==='victory'?`\n${d.completedRiggers} riggers + Marionette · ${Math.floor(Math.ceil(d.elapsedSeconds)/60)}:${String(Math.ceil(d.elapsedSeconds)%60).padStart(2,'0')} · Retry / Leave`:'')} fontSize={px(18)} color={white} uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}/></UiEntity>
    </UiEntity>:null}
    {escape?<UiEntity uiTransform={{positionType:'absolute',position:{top:top+px(170),left:left+(width-escapeWidth)/2},width:escapeWidth,height:px(descent?160:escape.title==='BREAK FREE!'?192:114),padding:px(8),flexDirection:'column',pointerFilter:'none'}} uiBackground={{color:escape.mode==='open'?gold:Color4.fromHexString(escape.mode==='success'?'#17554d':'#191523')}}>
     <UiEntity uiTransform={{width:'100%',height:px(descent?88:escape.title==='BREAK FREE!'?129:51),flexDirection:'row',justifyContent:'center',alignItems:'center',pointerFilter:'none'}}>
      {!descent&&escape.title==='BREAK FREE!'&&escape.mode==='open'?<ArcadeBadgeArt badge='escape' width={px(250)}/>:<Label value={escape.title} fontSize={px(descent?34:29)} color={escape.mode==='open'?Color4.fromHexString('#171320'):white} uiTransform={{height:'100%',flexGrow:1,pointerFilter:'none'}}/>}
      {escape.key?<UiEntity uiTransform={{width:px(descent?210:112),height:px(descent?80:45),pointerFilter:'none'}} uiBackground={hudTexture('key')}><Label value={escape.key==='SPACE / Q'?'SPACE':escape.key} fontSize={px(descent?46:29)} color={white} uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}/></UiEntity>:null}
     </UiEntity>
     <Label value={escape.detail} fontSize={px(22)} color={escape.mode==='open'?Color4.fromHexString('#171320'):white} uiTransform={{width:'100%',height:px(31),pointerFilter:'none'}}/>
     {escape.mode==='open'?<UiEntity uiTransform={{width:'100%',height:px(descent?16:9),pointerFilter:'none'}} uiBackground={{color:Color4.fromHexString('#b19745')}}><UiEntity uiTransform={{width:`${escape.progress*100}%`,height:'100%',pointerFilter:'none'}} uiBackground={{color:Color4.fromHexString('#171320')}}/></UiEntity>:null}
    </UiEntity>:null}
     {opening?<UiEntity uiTransform={{positionType:'absolute',position:{left:(w-openingWidth)/2,top:(hgt-openingHeight)/2},width:openingWidth,height:openingHeight,pointerFilter:'none'}} uiBackground={{textureMode:'stretch',texture:{src:`assets/art/countdown/${opening}.png`,filterMode:'bi-linear'}}}/>:null}
    <UiEntity uiTransform={{positionType:'absolute',position:{top,left},width,height:px(164),flexDirection:'column',padding:px(12)}} uiBackground={hudTexture('panel')}>
     <UiEntity uiTransform={{flexDirection:'row',width:inner,height:px(104)}}>
      {health(fighterName(d.fighter),h.hp,h.maxHp)}
      <UiEntity uiTransform={{width:timerWidth,flexDirection:'column'}} uiBackground={hudTexture('key')}>
       <Label value={d.phase==='victory'?'CLEAR':d.phase==='defeat'?'K.O.':d.phase==='finisher'?'FINISH':'TIME'} fontSize={px(19)} color={gold} uiTransform={{width:'100%',height:px(26)}}/>
       <Label value={duelTimeLabel(d)} fontSize={px(43)} color={d.elapsedSeconds>=262?Color4.fromHexString('#ff825d'):white} font='sans-serif' uiTransform={{width:'100%',height:px(56)}}/>
      </UiEntity>
      {health(duelEnemyName(d),r.hp,r.maxHp,true)}
     </UiEntity>
     <Label value={cue} fontSize={px(22)} color={white} uiTransform={{width:'100%',height:px(36)}}/>
    </UiEntity>
    {d.fighter==='tendai'&&d.hype.pips>0&&d.phase==='fighting'&&!d.paused?<UiEntity uiTransform={{positionType:'absolute',position:{bottom:bottom+px(300),left},width:px(210),height:px(105),pointerFilter:'none'}}><ArcadeBadgeArt badge='hype' width={px(210)}/></UiEntity>:null}
    <UiEntity uiTransform={{positionType:'absolute',position:{right:safeRight,bottom},width:px(300),flexDirection:'column',alignItems:'center',pointerFilter:'none'}}>
     {fightTip(d)?<FightCoachHud tip={fightTip(d)!} width={px(300)} tick={d.ticks}/>:null}
     <UiEntity uiTransform={{width:'100%',height:px(50),flexDirection:'row',justifyContent:'space-between',pointerFilter:'none'}}>
      <UiEntity uiTransform={{width:'62%',height:px(46),flexDirection:'column',pointerFilter:'block'}} uiBackground={hudTexture('button-active')} onMouseDown={()=>{help=false;a.pauseFight()}}><Label value={d.paused?'▶ RESUME':'Ⅱ PAUSE'} color={Color4.fromHexString('#171320')} fontSize={px(21)} uiTransform={{width:'100%',height:px(27),pointerFilter:'none'}}/><Label value={d.paused?'Continue fighting':'Esc: free mouse cursor'} color={Color4.fromHexString('#171320')} fontSize={px(12)} uiTransform={{width:'100%',height:px(17),pointerFilter:'none'}}/></UiEntity>
      <UiEntity uiTransform={{width:'35%',height:px(46),pointerFilter:'block'}} uiBackground={hudTexture('button')} onMouseDown={()=>{help=!help;helpPage=0;if(help&&!d.paused)a.pauseFight()}}><Label value="KEYS" fontSize={px(20)} uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}/></UiEntity>
     </UiEntity>
     {d.paused||d.phase==='victory'||d.phase==='defeat'?<UiEntity uiTransform={{width:'100%',flexDirection:'column',pointerFilter:'none'}}>
      {button('RETRY',a.startFight,300)}{button(s.muted?'SOUND OFF':'SOUND ON',a.toggleSound,300)}{button('LEAVE THRONE',a.leave,300)}
     </UiEntity>:null}
    </UiEntity>
    {help?<UiEntity uiTransform={{positionType:'absolute',position:{top:top+px(172),left},width,height:px(guideLines.length*43+110),padding:px(12),flexDirection:'column'}} uiBackground={hudTexture('panel')}>
     <Label value={`KEY GUIDE ${helpPage+1}/${guidePages} · Fight paused; run clock continues`} fontSize={px(23)} color={gold} uiTransform={{height:px(32)}}/>
     {guideLines.map(line=><Label value={line} fontSize={px(18)} color={white} textAlign='middle-left' uiTransform={{height:px(43),width:'100%'}}/>)}
     <UiEntity uiTransform={{flexDirection:'row',justifyContent:'space-between',height:px(46)}}>{action('PREVIOUS',()=>{helpPage=(helpPage+guidePages-1)%guidePages})}{action('NEXT',()=>{helpPage=(helpPage+1)%guidePages})}{action('CLOSE',()=>{help=false},true)}</UiEntity>
    </UiEntity>:null}
   </UiEntity>
  }
  // Character selection is a centered modal, independent of the combat HUD's
  // asymmetric Explorer/chat clearance. Keep the same scale on both axes.
  const menuWidth=Math.min(1220*scale,w-48*scale)
  if(s.seated)return <FighterSelectHud left={(w-menuWidth)/2} top={24*scale} width={menuWidth} height={hgt-48*scale} fighter={s.fighter} music={s.music} volume={s.musicVolume} playing={s.musicPlaying} seconds={s.welcomeSeconds} keyboard={a.selectionKeyboard} select={a.selectFighter} selectMusic={a.selectMusic} preview={a.previewMusic} changeVolume={a.changeMusicVolume} start={a.startFight} leave={a.leave}/>
  return arrivalMenu
 // This HUD already scales against UiCanvasInformation and applies safe insets.
 // SDK 7.32 defaults to another virtual-canvas scale; disable that second scale.
 },{virtualWidth:0,virtualHeight:0,screenInset:'none'})
}
