import type {grappleEscapePrompt} from './grapple-presentation'
import {createArcadeBadge} from './arcade-hud-browser'

/** Shared by live throne and paired rehearsal; never intercepts game input. */
export function createGrappleCue(parent:HTMLElement){
 const box=document.createElement('div');box.id='grapple-escape';box.setAttribute('role','status')
 box.style.cssText='position:absolute;left:50%;top:18%;transform:translateX(-50%);width:min(570px,90%);box-sizing:border-box;padding:12px 16px;z-index:12;pointer-events:none;border:3px solid #f6d35c;border-radius:6px;box-shadow:0 5px 20px #0009;font-family:system-ui;text-align:center;display:none'
 box.innerHTML='<div style="display:flex;align-items:center;justify-content:center;gap:14px"><strong data-title style="font-size:clamp(18px,2.5vw,29px)"></strong><kbd style="font:bold 29px system-ui;background:#171320;color:#fff8e9;padding:5px 12px;border:2px solid #fff8e9;border-radius:5px"></kbd></div><div data-detail style="font-size:clamp(15px,2vw,22px);margin:6px 0"></div><div data-track style="height:9px;background:#b19745"><div data-fill style="height:100%;background:#171320"></div></div>'
 const badge=createArcadeBadge('escape');badge.hidden=true;box.firstElementChild!.prepend(badge)
 parent.append(box)
 return (prompt:(NonNullable<ReturnType<typeof grappleEscapePrompt>>&{emphasis?:'descent'})|null)=>{
  box.style.display=prompt?'block':'none';if(!prompt)return
  box.dataset.mode=prompt.mode
  const showBadge=prompt.title==='BREAK FREE!'&&prompt.mode==='open'
  badge.hidden=!showBadge;box.querySelector<HTMLElement>('[data-title]')!.hidden=showBadge
  const large=prompt.emphasis==='descent'
  const dwarf=prompt.title==='CASKBREAKER TOSS!'||prompt.title==='GRIP CAUGHT'
  box.style.top=dwarf?'3%':'18%'
  box.style.width=large?'min(800px,90%)':'min(570px,90%)'
  box.querySelector<HTMLElement>('[data-title]')!.style.fontSize=large?'clamp(20px,3vw,34px)':'clamp(18px,2.5vw,29px)'
  box.style.background=prompt.mode==='open'?'#f6d35c':prompt.mode==='success'?'#17554d':'#191523'
  box.style.color=prompt.mode==='open'?'#171320':'#fff8e9'
  box.querySelector('[data-title]')!.textContent=prompt.title
  box.querySelector('[data-detail]')!.textContent=prompt.detail
  const key=box.querySelector('kbd')!;key.textContent=prompt.key==='SPACE / Q'?'Q':prompt.key;key.hidden=!prompt.key
  key.style.fontSize=large?'46px':'29px';key.style.padding=large?'12px 28px':'5px 12px'
  const track=box.querySelector<HTMLElement>('[data-track]')!;track.hidden=prompt.mode!=='open'
  track.style.height=large?'16px':'9px'
  box.querySelector<HTMLElement>('[data-fill]')!.style.width=`${prompt.progress*100}%`
 }
}
