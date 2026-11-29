import test from 'node:test'
import assert from 'node:assert/strict'
import {DEFAULT_BLOCKOUT} from '../src/blockout'
import {discoveryStops,TheaterDiscoveries,miniatureRigPose,discoveryFixtures} from '../src/theater-discoveries'
import {galleries} from '../src/theater'
test('discoveries require proximity, reject repeated inputs and stop for combat',()=>{
 const stops=discoveryStops(DEFAULT_BLOCKOUT),s=new TheaterDiscoveries(stops),d=stops[1]
 assert.equal(s.activate('rig',[0,0,0]),false);assert.equal(s.activate('rig',d.floor,false),false)
 assert.equal(s.activate('rig',d.floor),true);assert.equal(s.activate('rig',d.floor),false)
 s.update(1.5);assert.ok(miniatureRigPose(s.rigProgress).lift>0)
 s.update(.1,false);assert.equal(s.active,null);assert.deepEqual(miniatureRigPose(s.rigProgress),{lift:0,turn:0,bow:0})
 assert.equal(s.visited.size,1);assert.equal(s.activate('rig',d.floor),true);assert.equal(s.visited.size,1)
 s.update(9);assert.equal(s.active,null);assert.equal(s.remaining,0)
})
test('display footprints and viewing positions sit on reachable gallery floors',()=>{
 const stops=discoveryStops(DEFAULT_BLOCKOUT),spots=galleries(DEFAULT_BLOCKOUT)
 for(const d of stops){const g=spots.find(g=>g.id===d.view)!;assert.ok(Math.abs(d.floor[1]-g.floor[1])<.01)
  for(const dz of [-3,0])assert.ok(Math.abs(d.floor[0]-g.floor[0])<g.width/2&&Math.abs(d.floor[2]+dz-g.floor[2])<g.depth/2)
 }
 assert.equal(discoveryFixtures(DEFAULT_BLOCKOUT).filter(b=>b.solid).length,3)
 for(const t of [0,1,2])assert.deepEqual(miniatureRigPose(t),{lift:0,turn:0,bow:0})
})
