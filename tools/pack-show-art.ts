/** Original vector artwork; one shared 1024-square atlas for all show signage. */
import fs from 'node:fs'
import {chromium} from '@playwright/test'
import {SHOW_TILES} from '../src/theater-show-art'
const stars='<path d="M0 -22L6 -7L22 -7L10 3L14 20L0 11L-14 20L-10 3L-22 -7L-6 -7Z"/>'
const tiles=SHOW_TILES.map((label,i)=>`<g transform="translate(${i%2*512} ${Math.floor(i/2)*128})">
 <path d="M22 8H490L504 22V106L490 120H22L8 106V22Z" fill="#130f24" stroke="url(#gold)" stroke-width="4"/>
 <path d="M32 16H480L496 30V98L480 112H32L16 98V30Z" fill="#241731" stroke="#76522d" stroke-width="2"/>
 <path d="M20 98L124 22H175L68 112H20Z M380 16H413L310 112H278Z" fill="#54203f" opacity=".6"/>
 <g transform="translate(48 62)" fill="url(#gold)">${i>=8?`<circle r="29" fill="#171222" stroke="#b78c45"/><text y="8" text-anchor="middle" fill="#ffe09a" font-family="Arial" font-size="24">${String(i-7).padStart(2,'0')}</text>`:stars}</g>
 <text x="286" y="76" text-anchor="middle" textLength="${i>=8?375:388}" lengthAdjust="spacingAndGlyphs" font-family="Arial Black,Arial" font-weight="900" font-style="italic" font-size="${i===5?48:42}" stroke="#08070c" stroke-width="7" paint-order="stroke" fill="url(#gold)">${i>=8?label.slice(5):label}</text>
 <path d="M100 96H470" stroke="#f58dcc" stroke-width="2"/><circle cx="485" cy="62" r="4" fill="#fff2c4"/></g>`).join('')
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><defs><linearGradient id="gold" x2="0" y2="1"><stop stop-color="#fff7ce"/><stop offset=".4" stop-color="#ffdb82"/><stop offset=".52" stop-color="#bf8032"/><stop offset="1" stop-color="#fff0aa"/></linearGradient></defs>${tiles}</svg>`
fs.mkdirSync('assets/ui/theater-show-v1',{recursive:true});fs.writeFileSync('assets/ui/theater-show-v1/arcade.svg',svg)
const browser=await chromium.launch({channel:process.platform==='win32'?'chrome':undefined})
try{const page=await browser.newPage();const data=await page.evaluate(async svg=>{const i=new Image();i.src='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(svg)));await i.decode();const c=document.createElement('canvas');c.width=c.height=1024;c.getContext('2d')!.drawImage(i,0,0);return c.toDataURL().split(',')[1]},svg);for(const dir of ['public/art/theater-show-v1','scene/assets/art/theater-show-v1']){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/arcade.png',Buffer.from(data,'base64'))}}finally{await browser.close()}
console.log('16 original arcade badges, one 1024 RGBA atlas; existing portraits unchanged.')
