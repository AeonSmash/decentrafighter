import ReactEcs,{UiEntity} from '@dcl/sdk/react-ecs'
import {ARCADE_ATLAS,arcadeUvs,type ArcadeBadge} from '../../src/arcade-hud'

export const hudTexture=(name:'panel'|'button'|'button-active'|'key')=>({textureMode:'stretch' as const,texture:{src:`assets/art/fighter-select-v1/${name}.png`,filterMode:'bi-linear' as const}})
export function ArcadeBadgeArt({badge,width}:{badge:ArcadeBadge;width:number}){
 return <UiEntity uiTransform={{width,height:width/2,flexShrink:0,pointerFilter:'none'}} uiBackground={{textureMode:'stretch',texture:{src:'assets/'+ARCADE_ATLAS,filterMode:'bi-linear'},uvs:arcadeUvs(badge)}}/>
}
