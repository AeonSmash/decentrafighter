import {chromium} from '@playwright/test'
import {writeFileSync,mkdirSync} from 'node:fs'
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({viewport:{width:1280,height:1000}})
page.on('pageerror',console.log)
await page.goto('http://127.0.0.1:8053/empress-trash.html')
await page.waitForFunction(()=>window.empressReview?.().ready)
await page.locator('#practice').selectOption('royalty')
await page.locator('#cast').click()
const frames=[]
mkdirSync('review/empress-royalty-v1/live',{recursive:true})
for(let i=0;i<40;i++){
 await page.waitForTimeout(70)
 const r=await page.evaluate(()=>window.empressReview());frames.push({i,tick:r.tick,hero:r.hero,view:r.view,enemy:r.enemy,events:r.events,hitStop:r.hitStop})
 await page.locator('#stage').screenshot({path:`review/empress-royalty-v1/live/${String(i).padStart(2,'0')}.png`})
}
writeFileSync('review/empress-royalty-v1/live.json',JSON.stringify(frames,null,2))
console.log(JSON.stringify(frames.at(-1)))
await browser.close()
