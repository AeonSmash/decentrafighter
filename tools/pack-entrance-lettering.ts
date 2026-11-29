/** Render repo-native SVG typography. Existing portrait pixels are never edited. */
import fs from 'node:fs'
import {chromium} from '@playwright/test'
import {FIGHTER_GALLERY} from '../src/theater-entrance'
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;')
const tiles=FIGHTER_GALLERY.map((f,i)=>{
 const x=i%2*512,y=Math.floor(i/2)*128
 return `<g transform="translate(${x} ${y})"><rect x="5" y="5" width="502" height="118" rx="8" fill="#171222" stroke="#8f6940" stroke-width="3"/><path d="M24 28H82 M430 28H488 M24 100H488" stroke="#d7ad5c" stroke-width="2"/><text x="256" y="58" text-anchor="middle" font-size="${f.id==='ontherise'?32:38}" class="title">${escape(f.name)}</text><text x="256" y="90" text-anchor="middle" font-size="${f.id==='empress-trash'?15:19}" fill="#f5ddae" font-family="Arial" font-weight="bold">${escape(f.signature)}</text></g>`
}).join('')
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs><linearGradient id="gold" x2="0" y2="1"><stop stop-color="#fff6c4"/><stop offset=".4" stop-color="#f6cc63"/><stop offset=".55" stop-color="#b7802c"/><stop offset="1" stop-color="#ffde8c"/></linearGradient></defs><style>.title{font-family:'Arial Black',Arial,sans-serif;font-weight:900;font-style:italic;fill:url(#gold);paint-order:stroke fill;stroke:#6b281d;stroke-width:3}</style><rect width="1024" height="1024" fill="#171222"/>${tiles}<g transform="translate(0 512)"><path d="M12 12H1012V116H12Z" fill="#211528" stroke="#d6ac59" stroke-width="3"/><path d="M20 22H1004 M20 106H1004" stroke="#7f5033" stroke-width="2"/><text x="512" y="88" text-anchor="middle" font-size="76" class="title">DECENTRA FIGHTER</text></g><g transform="translate(0 640)"><path d="M32 10H992 M32 118H992" stroke="#e1bb75" stroke-width="3"/><text x="512" y="62" text-anchor="middle" font-size="48" class="title">THE LAST STAND</text><text x="512" y="99" text-anchor="middle" font-family="Arial" font-size="23" font-weight="bold" fill="#fff1cf">CHOOSE YOUR FIGHTER  /  TAKE THE THRONE</text></g></svg>`
fs.mkdirSync('assets/environment/entrance-v1',{recursive:true});fs.writeFileSync('assets/environment/entrance-v1/lettering.svg',svg+'\n')
const browser=await chromium.launch({channel:process.platform==='win32'?'chrome':undefined})
try{
 const page=await browser.newPage()
 const data=await page.evaluate(async svg=>{
  const image=new Image();image.src='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(svg)));await image.decode()
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;canvas.getContext('2d')!.drawImage(image,0,0);return canvas.toDataURL('image/png').split(',')[1]
 },svg)
 for(const dir of ['public/theater-v1','scene/assets/theater-v1'])fs.writeFileSync(dir+'/entrance-lettering.png',Buffer.from(data,'base64'))
 const portraits=['ontherise','empress-trash'].map(name=>fs.readFileSync('public/art/fighter-select-v1/'+name+'.png').toString('base64'))
 const gallery=await page.evaluate(async inputs=>{
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;const ctx=canvas.getContext('2d')!
  for(const [i,base64] of inputs.entries()){const image=new Image();image.src='data:image/png;base64,'+base64;await image.decode();ctx.drawImage(image,i*512,0)}
  return canvas.toDataURL('image/png').split(',')[1]
 },portraits)
 for(const dir of ['public/theater-v1','scene/assets/theater-v1'])fs.writeFileSync(dir+'/gallery-partners.png',Buffer.from(gallery,'base64'))
 console.log('Exported five labels and lossless portrait atlas; portrait pixels and theater surface budget preserved.')
}finally{await browser.close()}
