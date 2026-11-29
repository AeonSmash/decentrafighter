import {test,expect} from '@playwright/test'
import {mkdirSync} from 'node:fs'
test('escape banner teaches the key, displays remaining window, and confirms release',async({page})=>{
 const dir=process.env.GRAPPLE_REVIEW_DIR||'review/grapple-polish-v2';mkdirSync(dir,{recursive:true})
 await page.goto('/throws.html');await page.selectOption('#mode','grapple');await page.selectOption('#role','enemy')
 await page.waitForFunction(()=>(window as any).throwSnapshot().ready)
 const frame=async(age:number)=>{
  const i=await page.evaluate(age=>(window as any).throwSnapshot().frames.findIndex((f:any)=>f.grab?.frame===age),age)
  await page.locator('#scrub').fill(String(i))
 }
 await frame(10);await expect(page.locator('#grapple-escape')).toHaveAttribute('data-mode','prepare')
 await expect(page.locator('#grapple-escape')).toContainText('Release Shift')
 await frame(32);await expect(page.locator('#grapple-escape')).toHaveAttribute('data-mode','open')
 await expect(page.locator('#grapple-escape kbd')).toHaveText('SHIFT')
 await expect(page.locator('[data-fill]')).toHaveCSS('width',await page.locator('[data-track]').evaluate(el=>getComputedStyle(el).width))
 await page.locator('#review-stage').screenshot({path:`${dir}/escape-open.png`})
 await frame(60);const fill=await page.locator('[data-fill]').evaluate(el=>el.getBoundingClientRect().width)
 expect(fill).toBeLessThan(40)
 await frame(128);await expect(page.locator('#grapple-escape')).toBeHidden()
 await page.selectOption('#scenario','escape-first');await page.waitForFunction(()=>(window as any).throwSnapshot().ready)
 const success=await page.evaluate(()=>(window as any).throwSnapshot().frames.findIndex((f:any)=>f.escape?.mode==='success'))
 await page.locator('#scrub').fill(String(success));await expect(page.locator('#grapple-escape')).toContainText('GRIP BROKEN!')
 await page.locator('#review-stage').screenshot({path:`${dir}/escape-success.png`})
 // Clean contact view makes the actual artwork inspectable without spark occlusion.
 await page.selectOption('#scenario','hit');await page.locator('#effects').uncheck();await frame(76)
 await page.locator('canvas').screenshot({path:`${dir}/contact-without-effects.png`})
})
