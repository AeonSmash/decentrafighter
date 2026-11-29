/** Atlas texels are independent of gameplay units. Trimmed sprites keep the
 * same world pivot in either facing, including rotated airborne poses. */
export function spritePlane(p:{cell:{w:number;h:number};x:number;y:number;facing:1|-1;rootX?:number;rootY:number;pixelScale?:number;angle:number}){
 const k=p.pixelScale??1,w=p.cell.w*k,h=p.cell.h*k
 const dx=p.facing*(p.cell.w/2-(p.rootX??96))*k,dy=(p.rootY-p.cell.h/2)*k
 const c=Math.cos(p.angle),s=Math.sin(p.angle)
 return {x:p.x+dx*c-dy*s,y:p.y+dx*s+dy*c,w,h}
}
