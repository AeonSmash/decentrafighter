import {detailRegion,detailTexturePaths} from './roster-detail'
const images=new Map<string,HTMLImageElement>(),pending=new Map<string,Promise<void>>()
export function preloadDetailImages(paths:string[]){return Promise.all(detailTexturePaths(paths).filter(p=>p.startsWith('roster-detail-v1/')).map(path=>{
 if(!pending.has(path))pending.set(path,new Promise<void>((resolve,reject)=>{const im=new Image();im.onload=async()=>{try{await im.decode();images.set(path,im);resolve()}catch(e){reject(e)}};im.onerror=()=>reject(Error(path));im.src='/art/'+path}))
 return pending.get(path)!
}))}
/** Draw authored detail with the same logical destination and partial-layer crop. */
export function drawDetail(ctx:CanvasRenderingContext2D,im:HTMLImageElement,sx:number,sy:number,sw:number,sh:number,dx:number,dy:number,dw:number,dh:number){
 const path=new URL(im.src,location.href).pathname.replace(/^\/art\/(?:scene\/)?/,'')
 const r=detailRegion(path,{x:sx,y:sy,w:sw,h:sh})
 if(r?.empty)return
 const hd=r&&images.get(r.path)
 if(r&&hd){ctx.imageSmoothingEnabled=true;ctx.drawImage(hd,r.cell.x,r.cell.y,r.cell.w,r.cell.h,dx+r.dx*dw/sw,dy+r.dy*dh/sh,r.cell.w/2*dw/sw,r.cell.h/2*dh/sh)}
 else{ctx.drawImage(im,sx,sy,sw,sh,dx,dy,dw,dh);if(r)void preloadDetailImages([path]).catch(()=>{})}
}
