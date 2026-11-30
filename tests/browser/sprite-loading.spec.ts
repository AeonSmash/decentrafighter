import {test,expect} from '@playwright/test'

test('spectator sprites never paint an unready or failed atlas, including swaps and both facings',async({page})=>{
 await page.route('**/sprite-loading-check',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
 let release!:()=>void
 const delayed=new Promise<void>(resolve=>release=resolve)
 await page.route('**/art/chrono-t-v1/chrono-unified-1.png',async route=>{await delayed;await route.continue()})
 await page.route('**/art/missing-polish.png',route=>route.abort())
 await page.goto('/sprite-loading-check')
 await page.evaluate(async()=>{
  const module='/src/show-sprites-browser.ts',three='/node_modules/three/build/three.module.js'
  const {BrowserShowSprites}=await import(module),T=await import(three)
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10),renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
  renderer.setSize(128,128);renderer.setClearColor('#241c35');camera.position.z=2;document.body.append(renderer.domElement)
  const show=new BrowserShowSprites(scene),sprite={id:0,path:'art/chrono-t-v1/chrono-unified-1.png',uv:[0,0,1,1],p:[0,0,0],s:[1.8,1.8,1],q:[0,0,0,1],color:[1,1,1,1],box:false,blend:false,smooth:true}
  ;(window as any).probe={show,sprite,draw:()=>{show.update([sprite],0,1/60,false);renderer.render(scene,camera);const pixels=new Uint8Array(128*128*4),gl=renderer.getContext();gl.readPixels(0,0,128,128,gl.RGBA,gl.UNSIGNED_BYTE,pixels);let changed=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]!==36||pixels[i+1]!==28||pixels[i+2]!==53)changed++;return {visible:show.group.children.filter((m:any)=>m.visible).length,changed}}}
 })
 const draw=()=>page.evaluate(()=>(window as any).probe.draw())
 expect(await draw()).toEqual({visible:0,changed:0})
 release()
 await expect.poll(async()=>(await draw()).visible).toBe(1)
 expect((await draw()).changed).toBeGreaterThan(100)
 for(const uv of [[1,0,0,1],[0,0,1,1]]){
  await page.evaluate(uv=>{(window as any).probe.sprite.uv=uv},uv)
  expect((await draw()).visible).toBe(1)
 }
 await page.evaluate(()=>{(window as any).probe.sprite.path='art/missing-polish.png'})
 const retained=await draw();expect(retained.visible).toBe(1);expect(retained.changed).toBeGreaterThan(100)
 await page.waitForTimeout(200)
 expect(await draw()).toEqual(retained)
 await page.evaluate(()=>{(window as any).probe.sprite.path='art/chrono-t-v1/chrono-unified-1.png'})
 expect((await draw()).visible).toBe(1)
})
