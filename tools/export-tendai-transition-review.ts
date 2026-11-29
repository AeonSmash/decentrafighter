import {mkdirSync,writeFileSync} from 'node:fs'
import {tendaiFlow} from '../src/tendai-flow-review'
import type {MoveId} from '../vendor/ruwa/src/combat/runtime'
const dir='review/tendai-transitions-v2';mkdirSync(dir,{recursive:true})
const name=process.argv[2]??'after'
const records=['lp','hp','lk','hk'].flatMap(move=>[1,-1].map(facing=>({move,facing,frames:tendaiFlow(move as MoveId,facing as 1|-1)})))
writeFileSync(`${dir}/${name}.json`,JSON.stringify(records,null,2)+'\n')
