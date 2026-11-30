// Render the shipped GLBs at furniture scale; no alternate review geometry.
import {createServer} from 'vite'
import {chromium} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='review/arcade-coach-v1/throne';mkdirSync(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});await server.listen()
const browser=await chromium.launch({channel:process.platform==='win32'?'chrome':undefined,headless:true})
try{
 const page=await browser.newPage({viewport:{width:1000,height:1000}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/__throne',r=>r.fulfill({contentType:'text/html',body:'<html><body style="margin:0"></body></html>'}))
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__throne`)
 await page.evaluate(async()=>{
  const T=await import('/node_modules/three/build/three.module.js'),{loadTheater,theaterChunks,theaterPiece}=await import('/src/theater-browser.ts'),{blockoutGeometry,DEFAULT_BLOCKOUT}=await import('/src/blockout.ts')
  await loadTheater()
  const scene=new T.Scene();scene.background=new T.Color('#211c2a')
  for(const g of theaterChunks())scene.add(g)
  const control=blockoutGeometry(DEFAULT_BLOCKOUT).find(b=>b.name==='Enter throne'),deck=theaterPiece(control)
  deck.position.set(...control.p);deck.scale.set(...control.s);scene.add(deck)
  const light=new T.PointLight('#fff1dc',80,12,2);light.position.set(257,100,104);scene.add(light,new T.AmbientLight('#ffffff',1.2))
  const camera=new T.PerspectiveCamera(42,1,.01,30),renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(1000,1000);document.body.append(renderer.domElement)
  window.pose=(pos,target)=>{camera.position.set(...pos);camera.lookAt(...target);renderer.render(scene,camera)}
 })
 for(const [name,pos,target] of [
  ['front',[258.8,98.4,105.3],[256,97.35,101.55]],
  ['rear',[253.4,98.1,98],[256,97.2,101.4]],
  ['deck',[256.55,98.15,103.4],[256,97.08,102.6]],
  ['player',[256,98.15,101.3],[256,97.08,102.6]],
 ]){await page.evaluate(({pos,target})=>window.pose(pos,target),{pos,target});await page.screenshot({path:`${dir}/${name}.png`})}
 if(errors.length)throw Error(errors.join('\n'))
 writeFileSync(dir+'/review.json',JSON.stringify({kind:'Actual public GLBs rendered from front, rear and above controls; browser visual review, not native acceptance',errors},null,2)+'\n')
}finally{await browser.close();await server.close()}
