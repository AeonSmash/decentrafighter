import {mkdirSync,writeFileSync} from 'node:fs'
import {FighterArt} from '../src/art'
import {createCombat,stepCombat,NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
const directory='review/tendai-control-flow-v1';mkdirSync(directory,{recursive:true})
const sequences=([1,-1] as const).map(facing=>{
 const s=createCombat([{id:0,character:'tendai',team:0,x:500},{id:1,character:'tendai',team:1,x:500+facing*350}],{width:1000,inputBufferTicks:6}),f=s.fighters[0],art=new FighterArt()
 f.artProfile='adult-tendai-v1';f.artRevision='unified-v1';f.facing=facing
 const frames=[]
 for(let tick=0;tick<100;tick++){
  const input={...NO_INPUT,x:(tick<2?0:tick<12?1:tick<22?-1:tick<29?0:tick<73?0:-1)*facing,hk:tick===29}
  stepCombat(s,{0:input,1:NO_INPUT})
  frames.push({tick,x:f.x,y:f.y,facing:f.facing,input,attack:f.attack?{...f.attack}:null,guarding:f.guarding,selection:art.sample(f,s.frame,s.hitStop>0)})
 }
 return {facing,frames,events:s.events}
})
writeFileSync(directory+'/movement.json',JSON.stringify({fps:60,scope:'Actual deterministic combat simulation with an idle distant opponent; not a native or human playtest.',sequences},null,2)+'\n')
