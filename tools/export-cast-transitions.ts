import {mkdirSync,writeFileSync} from 'node:fs'
import {transitionReview} from '../src/cast-transition-review'
mkdirSync('review/cast-transitions-v1',{recursive:true})
writeFileSync('review/cast-transitions-v1/samples.json',JSON.stringify({fps:60,scripted:true,samples:transitionReview},null,2)+'\n')
console.log(`Exported ${transitionReview.length} scripted transition ticks.`)
