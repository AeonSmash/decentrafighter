import manifest from './art/roster-detail.json'
import kicks from './art/shared-kicks.json'
import type {DuelEffect} from './duel-feedback'
import type {RiseSprite} from './ontherise-live'
type Rect={x:number;y:number;w:number;h:number}
type Detail=Rect&{path:string;ox:number;oy:number}
const frames={...manifest.frames,...kicks.details} as Record<string,Detail>
const key=(path:string,c:Rect)=>`${path}|${c.x}|${c.y}|${c.w}|${c.h}`
export const detailSheets={...manifest.sheets,...Object.fromEntries(kicks.sheets.map(path=>[path,{width:1024,height:1024}]))}
const banks=new Map<string,Set<string>>()
for(const [k,f] of Object.entries(frames)){
 const path=k.split('|')[0];if(!banks.has(path))banks.set(path,new Set());banks.get(path)!.add(f.path)
}
const complete=new Set([...(manifest as typeof manifest & {completePaths?:string[]}).completePaths??[],...kicks.completePaths])
/** Retain an old atlas only when it still contains an unmatched authored cell. */
export function detailTexturePaths(paths:string[]){return [...new Set(paths.flatMap(p=>[...(complete.has(p)?[]:[p]),...banks.get(p)??[]]))]}
export function detailRegion(path:string,c:Rect){
 let f=frames[key(path,c)],base=c
 if(!f){base={x:Math.floor(c.x/192)*192,y:Math.floor(c.y/192)*192,w:192,h:192};f=frames[key(path,base)]}
 if(!f)return
 const left=Math.max(c.x,base.x+f.ox),top=Math.max(c.y,base.y+f.oy)
 const right=Math.min(c.x+c.w,base.x+f.ox+f.w/2),bottom=Math.min(c.y+c.h,base.y+f.oy+f.h/2)
 if(right<=left||bottom<=top)return {empty:true as const}
 return {empty:false as const,path:f.path,cell:{x:f.x+(left-base.x-f.ox)*2,y:f.y+(top-base.y-f.oy)*2,w:(right-left)*2,h:(bottom-top)*2},dx:left-c.x,dy:top-c.y}
}
/** A crop changes the texture rectangle and pivot together, never anatomy/world scale. */
export function detailSprite(p:RiseSprite):RiseSprite{
 const r=detailRegion(p.path,p.cell)
 if(!r)return p
 if(r.empty)return {...p,opacity:0}
 return {...p,path:r.path,cell:{...p.cell,...r.cell},rootX:((p.rootX??96)-r.dx)*2,rootY:(p.rootY-r.dy)*2,pixelScale:(p.pixelScale??1)/2,width:1024,height:1024}
}

/** Effect quads are centered rather than foot-anchored; keep their world bounds. */
export function detailEffect(e:DuelEffect):DuelEffect{
 if(!e.cell)return e
 const r=detailRegion(e.path??'ember-dwarf-v1/'+e.cell.sheet,e.cell)
 if(!r)return e
 if(r.empty)return {...e,opacity:0}
 const dx=(r.dx+r.cell.w/4-e.cell.w/2)*e.w/e.cell.w*(e.flip?-1:1)
 const dy=(e.cell.h/2-r.dy-r.cell.h/4)*e.h/e.cell.h,c=Math.cos(e.angle),s=Math.sin(e.angle)
 return {...e,path:r.path,cell:{...e.cell,...r.cell},x:e.x+dx*c-dy*s,y:e.y+dx*s+dy*c,w:r.cell.w/2*e.w/e.cell.w,h:r.cell.h/2*e.h/e.cell.h}
}
