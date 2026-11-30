/** SDK planes are viewed from -Z in the theater; first vertex is screen-left.
 * Keep logical image-left there, matching Canvas/Three and spectator snapshots. */
export function nativePlaneUvs(left:number,bottom:number,right:number,top:number,flip=false):number[]{
 if(flip)[left,right]=[right,left]
 return [left,bottom,left,top,right,top,right,bottom,left,top,left,bottom,right,bottom,right,top]
}
