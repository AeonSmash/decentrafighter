import {test} from 'node:test'
import assert from 'node:assert/strict'
import measured from '../src/art/tendai-transition-anchors.json'
import {tendaiIdleOffset} from '../src/tendai-idle-registration'

test('arrival idle holds the support boot across both sheet rows, loop seam and facings',()=>{
 const rest=measured.feet.guard[4].rear!
 for(const facing of [-1,1])for(const frame of [0,1,2,3,4,5,6,7,8,9,0]){
  const sole=measured.feet.idle[frame].rear!,offset=tendaiIdleOffset(frame)
  assert.equal(facing*(sole.x+offset.x),facing*rest.x)
  assert.equal(sole.y-offset.y,0)
 }
})
