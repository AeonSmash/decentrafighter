import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {curtainMotion,CAST_METRES_TO_COMBAT} from './cast-motion'
import {duelRigger,type ThroneDuel} from './throne-duel'
import {duelPosition,duelScale} from './duel-presentation'
import type {BlockoutSettings} from './blockout'

export class CurtainModel {
 ready=false;error='';private model:THREE.Group|null=null;private mixer:THREE.AnimationMixer|null=null;private clips=new Map<string,THREE.AnimationClip>();private action:THREE.AnimationAction|null=null
 constructor(private parent:THREE.Group){void new GLTFLoader().loadAsync('/models/cast/curtain-rigger.glb').then(g=>{this.model=g.scene;this.model.traverse(o=>{if(o instanceof THREE.Mesh)o.frustumCulled=false});parent.add(g.scene);this.mixer=new THREE.AnimationMixer(g.scene);for(const c of g.animations)this.clips.set(c.name,c);this.ready=true}).catch(e=>{this.error=String(e)})}
 update(d:ThroneDuel,c:BlockoutSettings){if(!this.model||!this.mixer)return;const pose=curtainMotion(d),clip=this.clips.get(pose.clip.startsWith('Hit_')?'Hit':pose.clip);if(!clip)return
  if(this.action?.getClip()!==clip){this.mixer.stopAllAction();this.action=this.mixer.clipAction(clip).reset().play()}
  const action=this.action!;action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.time=pose.loop?(pose.frame/60)%clip.duration:Math.min(clip.duration-.00001,pose.frame/60);this.mixer.update(0)
  const f=duelRigger(d);this.model.position.set(...duelPosition(c,f.x,f.y));this.model.scale.setScalar(duelScale(c)*CAST_METRES_TO_COMBAT);this.model.rotation.y=pose.facing*Math.PI/2
 }
}
