import type {Block,BlockoutSettings} from './blockout'
import {DEFAULT_BLOCKOUT} from './blockout'

export const THEATER_TEXTURES=['stone','timber','trim','velvet','ornament'] as const
export const THEATER_IMAGE_URIS={stone:'stone.png',timber:'timber.png',trim:'trim.png',velvet:'velvet.png',ornament:'ornament.png',
 'gallery-portraits':'gallery-portraits.png','gallery-rise':'gallery-partners.png','gallery-chrono':'gallery-chrono.png','gallery-lettering':'entrance-lettering.png'} as const
// Older mobile importers do not normalize ../ before looking up content hashes.
// Same bytes/CIDs as the originals: keep dependencies beside the GLBs.
export const THEATER_TEXTURE_ALIASES={'gallery-portraits.png':'../art/fighter-select-v1/portraits.png','gallery-chrono.png':'../art/fighter-select-v1/chrono-t.png'} as const
export type TheaterSurface=keyof typeof THEATER_IMAGE_URIS|'plain'|'glow'|'ivory'|'dark'|'arcade-red'|'arcade-blue'|'arcade-yellow'
/** Shared PBR factors, not vertex painting (unsupported by the native importer). */
export const THEATER_TINTS:Record<TheaterSurface,string>={stone:'#8c7b91',timber:'#b59a85',trim:'#dcc394',velvet:'#94788c',ornament:'#d8c6ad',plain:'#69717b',glow:'#fff0d4',ivory:'#ead8ba',dark:'#271c2c','arcade-red':'#e63c53','arcade-blue':'#408be9','arcade-yellow':'#f4c83f','gallery-portraits':'#ffffff','gallery-rise':'#ffffff','gallery-chrono':'#ffffff','gallery-lettering':'#ffffff'}
/** Texture-multiplied fill keeps details readable when native scene lights are disabled. */
export const THEATER_FILL={textured:.12,plain:.008}
/** Finished moving models inherit the original block's root/scale and choreography. */
export function theaterModel(b:Block){
 if(b.name==='Enter throne')return 'throne-controls.glb'
 if(b.name==='Gondola carriage')return 'gondola.glb'
 if(b.name==='Opaque rear curtain')return 'curtain.glb'
 if(b.name==='Closed mask half')return b.p[0]<256?'mask-left.glb':'mask-right.glb'
 if(/^Rigger (-1|1) torso$/.test(b.name))return b.p[0]<256?'rigger-left.glb':'rigger-right.glb'
 return undefined
}
export function theaterVisible(b:Block){return !/^(Mask (eye|cheek|mouth)|Rigger (-1|1) (head|leg|arm)|Rigger control)$/.test(b.name)}
/** Keep articulated, reveal and interactive pieces outside static mesh groups. */
export function theaterDynamic(b:Block){
 return !!b.motion||!!b.interaction||b.name==='Enter throne'||/^(Open|Closed) service gate$/.test(b.name)||
  /^(Rigger |Anchor cable|Closed mask|Mask eye|Mask cheek|Mask mouth|Opaque rear curtain)/.test(b.name)
}
export function theaterSurface(b:Block):TheaterSurface{
 if(b.name==='Navigation glow')return 'glow'
 if(b.name==='Navigation arrow')return 'trim'
 if(b.name==='Discovery walnut plinth')return 'timber'
 if(/visitor|scale marker|Rigger |Mask |Closed mask|Enter throne|latch/i.test(b.name))return 'plain'
 if(/lantern/.test(b.name)&&!b.name.includes('cable'))return 'glow'
 if(/curtain|apron|gate|Throne back|toolbox/.test(b.name))return 'velvet'
 if(/rail|post|gold|collar|lip|bracket|cable|Throne arm|Throne seat|rig control|jamb|lintel|rib|mark|track/i.test(b.name))return 'trim'
 if(/beam|brace|girder|deck|floor|platform/i.test(b.name))return 'timber'
 return 'stone'
}
export function authoredTheaterSettings(c:BlockoutSettings){return Object.keys(DEFAULT_BLOCKOUT).every(k=>c[k as keyof BlockoutSettings]===DEFAULT_BLOCKOUT[k as keyof BlockoutSettings])}
/** Gather the stage drape upward, keeping its original top inside the hall. */
export function gatheredCurtain(height:number,lift:number,fighterHeight:number){
 const progress=Math.max(0,Math.min(1,lift/(fighterHeight*2.5))),scaleY=1-.94*progress
 return {scaleY,lift:height*(1-scaleY)/2}
}
