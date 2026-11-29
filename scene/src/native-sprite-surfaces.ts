import {engine,Transform,VisibilityComponent,type Entity} from '@dcl/sdk/ecs'
import {Vector3} from '@dcl/sdk/math'
import {SpriteBindings} from '../../src/sprite-bindings'

/** A newly instantiated Explorer primitive starts with its default material.
 * Visibility alone is not a safe preparation barrier: renderer instantiation
 * enables pooled meshes. Zero area also keeps that intermediate plane hidden.
 * The short submission barrier lets a cached texture attach; selected fighter
 * surfaces additionally prepare throughout asset loading and the countdown. */
export function nativeSpriteSurfaces(remove:(e:Entity)=>void){
 const sizes=new Map<Entity,{x:number;y:number;z:number}>()
 return new SpriteBindings<Entity>(
  ()=>{const e=engine.addEntity();Transform.create(e,{scale:Vector3.Zero()});return e},
  e=>{const t=Transform.getMutable(e);if(t.scale.x||t.scale.y||t.scale.z)sizes.set(e,{...t.scale});t.scale=Vector3.Zero();VisibilityComponent.createOrReplace(e,{visible:false})},
  e=>{sizes.delete(e);remove(e)},192,
  e=>{const t=Transform.getMutable(e);if(!t.scale.x&&!t.scale.y&&!t.scale.z){const s=sizes.get(e);if(s)t.scale=Vector3.create(s.x,s.y,s.z)}VisibilityComponent.createOrReplace(e,{visible:true})},
  2)
}
