import {BrowserSpriteAssets} from './browser-sprite-assets'
import {detailSprite,detailTexturePaths} from './roster-detail'
import {spritePlane} from './sprite-plane'
import type {RiseSprite} from './ontherise-live'
import {throwTransform} from './paired-throw-art'
import * as THREE from 'three'
import {CurtainSpriteSelector,fightSpriteSheets} from './cast-sprites'
import {duelEnemyVisible,duelRigger,type ThroneDuel} from './throne-duel'
import {duelPosition,duelScale} from './duel-presentation'
import type {BlockoutSettings} from './blockout'

/** Same stage-facing plane, pixel sampling, and combat origin as Tendai. */
export class CurtainSprite {
 ready=false;error='';readonly kind='sprite';private selector=new CurtainSpriteSelector();private key=''
 private textures=new Map<string,THREE.Texture>()
 private material=new THREE.MeshBasicMaterial({transparent:true,alphaTest:.25,side:THREE.DoubleSide,toneMapped:false})
 private plane=new THREE.Mesh(new THREE.PlaneGeometry(1,1),this.material)
 constructor(parent:THREE.Group,private assets=new BrowserSpriteAssets()){
  this.plane.visible=false;parent.add(this.plane)
  this.textures=this.assets.textures
 }
 async prepare(){
  const sheets=detailTexturePaths(fightSpriteSheets().map(s=>'marionette-sprites/'+s))
  try{await this.assets.load(sheets);this.ready=true;this.error=''}catch(e){this.error=String(e);throw e}
 }

 tick(d:ThroneDuel){this.selector.sample(d)}
 update(d:ThroneDuel,c:BlockoutSettings,offset={x:0,y:0},override?:RiseSprite,depth?:number){
  if(!this.ready)return
  const frame=override?.cell??this.selector.sample(d).frame,placement=override??throwTransform(d.combat,duelRigger(d))
  const p=detailSprite(override??{path:'marionette-sprites/'+frame.sheet,cell:frame,x:placement.x+offset.x,y:placement.y+offset.y,facing:placement.facing,rootY:168,angle:'angle' in placement?placement.angle??0:0,depth:depth??placement.depth,width:1024,height:1024})
  const t=this.textures.get(p.path),cell=p.cell;if(!t){this.plane.visible=false;return}
  const l=(cell.x+(p.facing<0?cell.w:0))/p.width,r=(cell.x+(p.facing>0?cell.w:0))/p.width,top=1-cell.y/p.height,bottom=top-cell.h/p.height,uv=this.plane.geometry.attributes.uv
  uv.setXY(0,l,top);uv.setXY(1,r,top);uv.setXY(2,l,bottom);uv.setXY(3,r,bottom);uv.needsUpdate=true
  if(this.material.map!==t){this.material.map=t;this.material.needsUpdate=true}
  const plane=spritePlane(p);this.plane.visible=duelEnemyVisible(d);this.plane.position.set(...duelPosition(c,plane.x,plane.y));this.plane.position.z+=depth??p.depth;this.plane.scale.set(plane.w*duelScale(c),plane.h*duelScale(c),1);this.plane.rotation.z=p.angle

 }
}
