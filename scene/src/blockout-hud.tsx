import {TheaterShowHud} from './theater-show-hud'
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
import {ARRIVAL_STEPS,ARRIVAL_BUDGET} from '../../src/player-onboarding'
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
export type HudState={artStatus:string;show?:ShowStatus;cheerCooldown:number;discoveryCount:number;discoveryTitle?:string;discoveryDetail?:string;discoveryAction?:string;rideNearby?:'throne'|'stage';rideBusy:boolean;rideMessage:string;lights:boolean;music:FightMusic;musicPlaying:boolean;musicVolume:number;fighter:PlayableFighter;welcomeSeconds:number;config:BlockoutSettings;view:Viewpoint;seated:boolean;clip:string;motion:boolean;passageOpen:boolean;travelError:string;duel:ThroneDuel|null;muted:boolean;inputSuspended:boolean}
export type HudActions={joinShow:()=>void;cancelShow:()=>void;cheerShow:()=>void;inspectDiscovery:()=>void;visitDiscovery:(id:DiscoveryId)=>void;boardRide:()=>void;cancelRide:()=>void;toggleLights:()=>void;selectionKeyboard:()=>void;selectMusic:(m:FightMusic)=>void;previewMusic:()=>void;changeMusicVolume:(n:number)=>void;selectFighter:(f:PlayableFighter)=>void;toggleSound:()=>void;startFight:()=>void;pauseFight:()=>void;enter:()=>void;leave:()=>void;visit:(v:Viewpoint)=>void;reset:()=>void;view:(v:Viewpoint)=>void;clip:(name:string)=>void;toggleMotion:()=>void;}
export function installBlockoutHud(read:()=>HudState,a:HudActions){
 const mobile=createMobileHud()
 let help=false,helpPage=0,tools=false,uiScale=1
 const button=(text:string,fn:()=>void,width=110)=><UiEntity uiTransform={{width:width*uiScale,height:36*uiScale,margin:2*uiScale,pointerFilter:'block'}} uiBackground={hudTexture('button')} onMouseDown={fn}><Label value={text} fontSize={18*uiScale} uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}/></UiEntity>
 ReactEcsRenderer.setUiRenderer(()=>{
  const s=read();uiScale=Math.min(1.8,Math.max(.8,(UiCanvasInformation.getOrNull(engine.RootEntity)?.height||1080)/1080))
  if(isMobile()){const c=UiCanvasInformation.getOrNull(engine.RootEntity);return mobile(s,a,c?.width||800,c?.height||400,c?.screenInsetArea)}
  if(s.rideBusy)return <UiEntity uiTransform={{positionType:'absolute',position:{bottom:40,left:'30%'},width:'40%',height:110*uiScale,padding:10*uiScale,flexDirection:'column'}} uiBackground={hudTexture('panel')}><Label value={s.rideMessage} fontSize={22*uiScale} uiTransform={{height:44*uiScale}}/>{button('Stop ride · return to boarding landing',a.cancelRide,330)}</UiEntity>
  const canvas=UiCanvasInformation.getOrNull(engine.RootEntity)
  const w=canvas?.width||1920,hgt=canvas?.height||1080,scale=Math.min(1.8,Math.max(.8,hgt/1080))
  const inset=canvas?.screenInsetArea,area=canvas?.interactableArea
  // Keep Explorer's location card / chat rail and local debug tools outside our panels.
  const safeLeft=Math.max(inset?.left||0,area?.left||0,Math.min(620*scale,w*.32))
  const safeRight=Math.max(inset?.right||0,area?.right||0,100*scale)
  const width=Math.min(1160*scale,w-safeLeft-safeRight-24),left=safeLeft+(w-safeLeft-safeRight-width)/2
  const top=Math.max(inset?.top||0,area?.top||0,24*scale),bottom=Math.max(inset?.bottom||0,area?.bottom||0,24*scale)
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
   const guide=quickGuide(true,s.fighter).slice(1),guideRows=Math.max(2,Math.floor((hgt-top-bottom-px(172+296+110))/px(43))),guidePages=Math.ceil(guide.length/guideRows)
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
    {chain&&!escape?<UiEntity uiTransform={{positionType:'absolute',position:{top:top+px(180),left:left+width-px(240)},width:px(230),height:px(325),flexDirection:'column',alignItems:'center',pointerFilter:'none'}}>
      {chain.count>0?<UiEntity uiTransform={{width:px(160*chain.scale),height:px(160*chain.scale),pointerFilter:'none'}} uiBackground={{textureMode:'stretch',texture:{src:`assets/art/chain-counter/${chain.count}.png`,filterMode:'bi-linear'}}}/>:null}
      <Label value={chain.title} fontSize={px(18)} color={gold} uiTransform={{width:'100%',height:px(44),pointerFilter:'none'}}/>
      {chain.open?<UiEntity uiTransform={{width:'100%',height:px(48),pointerFilter:'none'}} uiBackground={hudTexture('key')}><Label value={chain.key} fontSize={px(27)} color={white} uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}/></UiEntity>:null}
      <Label value={chain.detail} fontSize={px(16)} color={white} uiTransform={{width:'100%',height:px(44),pointerFilter:'none'}}/>
      <UiEntity uiTransform={{width:`${chain.remaining*100}%`,height:px(8),pointerFilter:'none'}} uiBackground={{color:gold}}/>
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
    <UiEntity uiTransform={{positionType:'absolute',position:{bottom,left},width,height:px(296),flexDirection:'column',padding:px(12)}} uiBackground={hudTexture('panel')}>
     <UiEntity uiTransform={{flexDirection:'row',justifyContent:'space-between',height:px(96)}}>
      {d.fighter==='empress-trash'?<UiEntity uiTransform={{width:'100%',flexDirection:'row',justifyContent:'space-between'}}>{hint('SPACE','BLACK HEART','Tap cues · up to 12','uppercut')}{hint('S + SPACE','RACCOON ROYALTY','Three hits · retreat','fireball')}{hint('SHIFT','ROYAL DISPOSAL','Catch → dumpster slam','palm')}{hint('FORWARD / BACK + SPACE','RIOT / GLITCH','Glitch: tap COUNTER','low')}</UiEntity>:d.fighter==='chrono-t'?<UiEntity uiTransform={{width:'100%',flexDirection:'row',justifyContent:'space-between'}}>{hint('SPACE','CASCADE','Tap cues · up to 12','uppercut')}{hint('S + SPACE','METEOR','Throw · grows in flight','palm')}{hint('FORWARD + SPACE','WARP','Blink → side kick','fireball')}{hint('BACK + SPACE','TIME STOP','Brief freeze · then strike','low')}</UiEntity>:d.fighter==='ontherise'?<UiEntity uiTransform={{width:'100%',flexDirection:'row',justifyContent:'space-between'}}>{hint('SPACE','TWIN TEMPEST','Tap each cue · up to 12','uppercut')}{hint('S + SPACE','DOUBLE TROUBLE','Four partner hits','palm')}{hint('FORWARD + SPACE','PRISM RUSH','Palm → Ganana knockback','fireball')}{hint('BACK + SPACE','HYPNOSIS','Daze · then strike','low')}</UiEntity>:<UiEntity uiTransform={{width:'100%',flexDirection:'row',justifyContent:'space-between'}}>{hint(d.fighter==='ember-dwarf'?'E':'S + E','LOW KICK','Catch high guard','low')}{hint('S + SPACE',d.fighter==='ember-dwarf'?'POCKET FURNACE':'UPPERCUT',d.fighter==='ember-dwarf'?'Plant + kick · close range':'Air cue → tap SPACE','uppercut')}{hint('4',d.fighter==='ember-dwarf'?'MOLOTOV':'PALM',d.fighter==='ember-dwarf'?'Arc + knockdown':'Punish the recovery','palm')}{hint('3',d.fighter==='ember-dwarf'?'SMOKE':'FIREBALL',d.fighter==='ember-dwarf'?'Close stun · 3s cooldown':'Control distance','fireball')}</UiEntity>}
     </UiEntity>
     <Label value={d.fighter==='empress-trash'?`BLACK HEART ${h.blackHeartCooldown?Math.ceil(h.blackHeartCooldown/60)+'s':'READY'} · RACCOON ROYALTY ${h.royaltyCooldown?Math.ceil(h.royaltyCooldown/60)+'s':'READY'} · RIOT ${h.rainbowCooldown?Math.ceil(h.rainbowCooldown/60)+'s':'READY'} · GLITCH ${h.glitchCooldown?Math.ceil(h.glitchCooldown/60)+'s':'READY'}`:d.fighter==='chrono-t'?`CASCADE ${Math.ceil((h.chronoCooldowns?.['chrono-chain']??0)/60)}s · WARP ${Math.ceil((h.chronoCooldowns?.['chrono-warp']??0)/60)}s · TIME STOP ${Math.ceil((h.chronoCooldowns?.['chrono-stop']??0)/60)}s · 3: WONDER WALL`:d.fighter==='ontherise'?`TWIN TEMPEST · ${h.twinCooldown?Math.ceil(h.twinCooldown/60)+'s recharge':'READY'} · RUSH ${h.rushCooldown?Math.ceil(h.rushCooldown/60)+'s':'READY'} · HYPNOSIS ${h.hypnosisCooldown?Math.ceil(h.hypnosisCooldown/60)+'s':'READY'}`:d.fighter==='ember-dwarf'?`SPACE Chain ${Math.ceil((h.chainCooldown??0)/60)}s · Forward+SPACE Ram ${Math.ceil((h.ramCooldown??0)/60)}s · Back+SPACE Breath ${Math.ceil((h.breathCooldown??0)/60)}s`:hypeLabel(d.hype)+(d.hype.pips?' · Next special is powered':'')} fontSize={px(18)} color={gold} uiTransform={{height:px(30)}}/>
     <UiEntity uiTransform={{width:'100%',height:px(8),margin:{bottom:px(6)},flexDirection:'row',justifyContent:'space-between'}} uiBackground={{color:Color4.fromHexString('#514052')}}>
      {d.hype.pips?[0,1,2].map(i=><UiEntity uiTransform={{width:'32%',height:'100%'}} uiBackground={{color:Color4.fromHexString(i<d.hype.pips?'#ffb84f':'#302636')}}/>):<UiEntity uiTransform={{width:`${d.hype.meter}%`,height:'100%'}} uiBackground={{color:Color4.fromHexString('#ffb84f')}}/>}
     </UiEntity>
     <Label value="A/D move · Away: guard · S + away: low guard · W/Up: jump" fontSize={px(20)} color={white} uiTransform={{height:px(27)}}/>
     <Label value="Click/1: light punch · 2: heavy punch · E: light kick · F: heavy kick" fontSize={px(20)} color={white} uiTransform={{height:px(27)}}/>
     <Label value={d.fighter==='empress-trash'?'SHIFT close: Royal Disposal · SHIFT at BREAK FREE: escape':d.fighter==='ontherise'?'Grab: 1 / 2 partner strikes · Release, then A/D: throw · SHIFT: break free':d.fighter==='ember-dwarf'?'SPACE: chain · Hit 6: SPACE to chase · Tap punches to 12 · SHIFT: grab / escape':'Walk close: grab · S+punch: body · W+punch: head · Release, then A/D: throw'} fontSize={px(19)} color={white} uiTransform={{height:px(27)}}/>
     <UiEntity uiTransform={{flexDirection:'row',justifyContent:'space-between',height:px(46)}}>{action('RETRY',a.startFight,true)}{action(d.paused?'RESUME':'PAUSE',a.pauseFight)}{action(s.muted?'SOUND: OFF':'SOUND: ON',a.toggleSound)}{action('MOVES',()=>{help=!help;helpPage=0})}{action('LEAVE',a.leave)}</UiEntity>
    </UiEntity>
    {help?<UiEntity uiTransform={{positionType:'absolute',position:{top:top+px(172),left},width,height:px(guideLines.length*43+110),padding:px(12),flexDirection:'column'}} uiBackground={hudTexture('panel')}>
     <Label value={`MOVE GUIDE ${helpPage+1}/${guidePages} · Time keeps running`} fontSize={px(23)} color={gold} uiTransform={{height:px(32)}}/>
     {guideLines.map(line=><Label value={line} fontSize={px(18)} color={white} textAlign='middle-left' uiTransform={{height:px(43),width:'100%'}}/>)}
     <UiEntity uiTransform={{flexDirection:'row',justifyContent:'space-between',height:px(46)}}>{action('PREVIOUS',()=>{helpPage=(helpPage+guidePages-1)%guidePages})}{action('NEXT',()=>{helpPage=(helpPage+1)%guidePages})}{action('CLOSE',()=>{help=false},true)}</UiEntity>
    </UiEntity>:null}
   </UiEntity>
  }
  // Character selection is a centered modal, independent of the combat HUD's
  // asymmetric Explorer/chat clearance. Keep the same scale on both axes.
  const menuWidth=Math.min(1220*scale,w-48*scale)
  if(s.seated&&!tools)return <FighterSelectHud left={(w-menuWidth)/2} top={24*scale} width={menuWidth} height={hgt-48*scale} fighter={s.fighter} music={s.music} volume={s.musicVolume} playing={s.musicPlaying} seconds={s.welcomeSeconds} keyboard={a.selectionKeyboard} select={a.selectFighter} selectMusic={a.selectMusic} preview={a.previewMusic} changeVolume={a.changeMusicVolume} start={a.startFight} leave={a.leave}/>
  if(!tools)return <UiEntity uiTransform={{width:"100%",height:"100%",pointerFilter:"none"}}><TheaterShowHud status={s.show} cooldown={s.cheerCooldown} join={a.joinShow} cancel={a.cancelShow} cheer={a.cheerShow}/><UiEntity uiTransform={{positionType:'absolute',position:{top,left},width,height:(s.discoveryAction||s.discoveryDetail?310:210)*scale,padding:16*scale,flexDirection:'column'}} uiBackground={{textureMode:'stretch',texture:{src:'assets/art/fighter-select-v1/panel.png'}}}>
   <Label value='DECENTRA FIGHTER / THE LAST STAND' fontSize={24*scale} color={Color4.fromHexString('#f6d35c')} uiTransform={{height:40*scale}}/>
   <Label value={s.rideMessage||ARRIVAL_STEPS} fontSize={18*scale} uiTransform={{height:44*scale}}/>
   <Label value={ARRIVAL_BUDGET} fontSize={17*scale} color={Color4.fromHexString('#f6d35c')} uiTransform={{height:48*scale}}/>
   <UiEntity uiTransform={{flexDirection:'row',height:42*scale}}><UiEntity uiTransform={{width:'70%',height:'100%',pointerFilter:'block'}} uiBackground={{textureMode:'stretch',texture:{src:'assets/art/fighter-select-v1/button-active.png'}}} onMouseDown={a.enter}><Label value='TAKE THE THRONE' fontSize={23*scale} color={Color4.fromHexString('#171320')} uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}/></UiEntity>{button('Explore / views',()=>{tools=true},170)}</UiEntity>
   {s.discoveryAction?button(s.discoveryAction,a.inspectDiscovery,300):null}
   {s.discoveryDetail?<Label value={`DISCOVERED ${s.discoveryCount} / 3 · ${s.discoveryTitle}\n${s.discoveryDetail}`} fontSize={18*scale} uiTransform={{height:65*scale}}/>:null}
  </UiEntity></UiEntity>

  return <UiEntity uiTransform={{positionType:'absolute',position:{top:s.seated?top:Math.max(top,170*scale),left:s.seated?safeLeft:Math.max(safeLeft,w-safeRight-564*scale)},width:540*scale,height:(s.seated?640:580)*scale,flexDirection:'column',padding:8}} uiBackground={hudTexture('panel')}>
   {['3','2','1','fight'].map(cue=><UiEntity uiTransform={{positionType:'absolute',width:1,height:1,pointerFilter:'none'}} uiBackground={{color:Color4.create(1,1,1,0),textureMode:'stretch',texture:{src:`assets/art/countdown/${cue}.png`}}}/>)}
   <UiEntity uiTransform={{flexDirection:'row'}}>{button('Start first fight',a.startFight,165)}{s.rideNearby?button(s.rideNearby==='throne'?'Ride to stage':'Ride to throne',a.boardRide,180):null}</UiEntity>
   <UiEntity uiTransform={{flexDirection:'row'}}>{button(s.lights?'Spotlights: on':'Spotlights: off',a.toggleLights,165)}{button(s.muted?'Sound: off':'Sound: on',a.toggleSound,135)}</UiEntity><Label value="MIDNIGHT THEATRE · VIEWING TOOLS" fontSize={16} uiTransform={{height:26}}/>
   {!s.seated?<UiEntity uiTransform={{flexDirection:'column'}}><UiEntity uiTransform={{flexDirection:'row'}}>{button('Throne view',a.enter)}{button('Return to throne',()=>a.visit('throne'),165)}</UiEntity><UiEntity uiTransform={{flexDirection:'row'}}>{button('Gondola dock',()=>a.visit('transit'),110)}{button('Walk on stage',()=>a.visit('stage'),110)}{button('Fly gallery',()=>a.visit('loft'),110)}</UiEntity><UiEntity uiTransform={{flexDirection:'row'}}>{button('Entrance',()=>a.visit('entrance'),120)}{button('Fighter gallery',()=>a.visit('fighters'),150)}</UiEntity><UiEntity uiTransform={{flexDirection:'row'}}>{button('Maskmaker',()=>a.visitDiscovery('masks'),145)}{button('Little Rigger',()=>a.visitDiscovery('rig'),145)}</UiEntity><Label value={`DISCOVERIES ${s.discoveryCount} / 3${s.discoveryTitle?' · '+s.discoveryTitle:''}`} fontSize={18*scale} color={Color4.fromHexString('#f9d174')} uiTransform={{height:34*scale}}/>{s.discoveryAction?button(s.discoveryAction,a.inspectDiscovery,300):null}<Label value={s.discoveryDetail||s.travelError||s.rideMessage||'Explore behind the throne: gondola to the right, ramps to the stage, or climb to the fly gallery.'} fontSize={18*scale} uiTransform={{height:110*scale}}/></UiEntity>:<UiEntity uiTransform={{flexDirection:'column'}}>
    <UiEntity uiTransform={{flexDirection:'row'}}>{(['throne','spectator','overview'] as Viewpoint[]).map(view=>button(view===s.view?'• '+view:view,()=>a.view(view)))}</UiEntity>
    <UiEntity uiTransform={{flexDirection:'row'}}>{(['west','east','upper','lower','stage','loft'] as Viewpoint[]).map(view=>button(view===s.view?'• '+view:view,()=>a.view(view),80))}</UiEntity>
    <UiEntity uiTransform={{flexDirection:'row'}}>{button('Walk here',()=>a.visit(s.view==='overview'?'throne':s.view),165)}{s.passageOpen?button('Front promenade',()=>a.view('backstage'),165):<Label value="Service route: undiscovered" fontSize={11}/>}</UiEntity>
    <Label value={`512 × 512 m theater · ${s.config.stageWidth} m stage\n${s.config.distance} m from throne to stage`} fontSize={12} uiTransform={{height:48}}/>
    <UiEntity uiTransform={{flexDirection:'row'}}>{['idle','walk','jab','strong-kick'].map(name=>button(name,()=>a.clip(name),80))}</UiEntity>
    <UiEntity uiTransform={{flexDirection:'row'}}>{button(s.motion?'Pause rig':'Move rig',a.toggleMotion)}{button('Reset',a.reset)}{button('Leave · 4',a.leave)}</UiEntity>
    <Label value={s.clip==='idle'?'Idle depth study · other moves stay flat':'Flat sprite move · select idle to inspect depth'} fontSize={12} uiTransform={{height:44}}/>
   </UiEntity>}
  </UiEntity>
 // This HUD already scales against UiCanvasInformation and applies safe insets.
 // SDK 7.32 defaults to another virtual-canvas scale; disable that second scale.
 },{virtualWidth:0,virtualHeight:0,screenInset:'none'})
}
