import ReactEcs,{UiEntity,Label} from '@dcl/sdk/react-ecs'
import {Color4} from '@dcl/sdk/math'
import type {ScreenInsets} from '../../src/mobile-controls'

/** Arrival notice uses solid UI colors so it never waits for another PNG. */
export function ArrivalAssetNotice({seconds,width,height,mobile,insets={},fighting=false}:{seconds:number;width:number;height:number;mobile:boolean;insets?:ScreenInsets;fighting?:boolean}){
 if(seconds<0||seconds>=30)return null
 const safeWidth=Math.max(1,width-(insets.left||0)-(insets.right||0)-24)
 const scale=Math.min(mobile?1:1.4,Math.max(.7,height/1080),safeWidth/600)
 const w=600*scale,h=90*scale,left=(insets.left||0)+(safeWidth+24-w)/2
 const top=Math.max(insets.top||0,mobile&&width<600?70:12)+(fighting?(mobile?76:180*Math.min(1.8,Math.max(.8,height/1080))):0)
 const bright=seconds%1.4<.9,gold=Color4.fromHexString(bright?'#ffe078':'#a98c54'),plum=Color4.fromHexString('#171021'),cyan=Color4.fromHexString('#74dbff')
 return <UiEntity key="arrival-assets" uiTransform={{positionType:'absolute',position:{top,left},width:w,height:h,padding:2*scale,pointerFilter:'none'}} uiBackground={{color:gold}}>
  <UiEntity uiTransform={{width:'100%',height:'100%',flexDirection:'column',alignItems:'center',padding:4*scale,pointerFilter:'none'}} uiBackground={{color:plum}}>
   <Label value="CHARACTER ASSETS LOADING" fontSize={27*scale} font="sans-serif" color={gold} uiTransform={{width:'100%',height:34*scale,pointerFilter:'none'}}/>
   <Label value="Character textures may briefly flash white while loading." fontSize={17*scale} color={Color4.fromHexString('#fff3de')} uiTransform={{width:'100%',height:28*scale,pointerFilter:'none'}}/>
   <UiEntity uiTransform={{width:'90%',height:9*scale,flexDirection:'row',justifyContent:'space-between',pointerFilter:'none'}}>
    {Array.from({length:12},(_,i)=><UiEntity key={`arrival-light-${i}`} uiTransform={{width:'7%',height:'100%',pointerFilter:'none'}} uiBackground={{color:i===Math.floor(seconds*5)%12?cyan:Color4.fromHexString('#6e344f')}}/>)}
   </UiEntity>
  </UiEntity>
 </UiEntity>
}
