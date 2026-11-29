import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='review/character-polish-v1'
test('live opening retreat, spoken taunt, uninterrupted backward walk, fire hit and smoke',async({browser})=>{
 test.setTimeout(45000);mkdirSync(dir,{recursive:true})
 const context=await browser.newContext({viewport:{width:1440,height:1000},recordVideo:{dir:`${dir}/video`,size:{width:1440,height:1000}}})
 const page=await context.newPage(),errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html');await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 await page.waitForFunction(()=>{const d=(window as any).blockoutSnapshot().duel;return d.intro?.tauntTick>3})
 const taunt=await page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 expect(taunt.actors[1].x).toBeGreaterThan(250);expect(taunt.cue).toContain('Show me those hands')
 await page.screenshot({path:`${dir}/taunt.png`})
 await page.keyboard.down('a')
 const poses=await page.evaluate(async()=>{
  const poses:any[]=[]
  for(let i=0;i<20;i++){await new Promise(r=>setTimeout(r,25));const d=(window as any).blockoutSnapshot().duel;poses.push({sprite:d.heroSprite,actor:d.actors[0]})}
  return poses
 })
 await page.keyboard.up('a')
 expect(poses.every(p=>p.sprite.clip==='walk-back')).toBe(true)
 await page.screenshot({path:`${dir}/retreat.png`})
 await page.keyboard.press('e')
 await page.waitForFunction(()=>{const d=(window as any).blockoutSnapshot().duel;return d.burns?.some((b:any)=>b.smoke===null)},{},{timeout:15000})
 await page.screenshot({path:`${dir}/fire-hit.png`})
 await page.waitForFunction(()=>{const d=(window as any).blockoutSnapshot().duel;return d.burns?.some((b:any)=>b.smoke!==null)})
 await page.screenshot({path:`${dir}/smoke.png`})
 const end=await page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 expect(end.audio.error).toBe('');expect(errors).toEqual([])
 writeFileSync(`${dir}/live-opening.json`,JSON.stringify({taunt,poses,end,errors},null,2))
 await context.close()
})
