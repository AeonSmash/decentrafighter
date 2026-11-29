import {writeFileSync} from 'node:fs'
import {tendaiFlow} from '../src/tendai-flow-review'
writeFileSync('review/tendai-head-kicks-v2/flow.json',JSON.stringify({light:tendaiFlow('lk',1),heavy:tendaiFlow('hk',-1)},null,2))
