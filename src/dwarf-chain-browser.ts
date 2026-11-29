import type {ThroneDuel} from './throne-duel'
import {dwarfChainCue} from './dwarf-chain-presentation'
import './arcade-hud.css'
export function createDwarfChainHud(parent:HTMLElement){
 const box=document.createElement('div');box.id='dwarf-chain-cue';box.hidden=true;box.setAttribute('role','status');box.style.cssText='position:absolute;right:24px;top:25%;width:210px;text-align:center;pointer-events:none;z-index:14;color:#fff5d2;font:700 16px system-ui;text-shadow:2px 2px #15111b';
 box.innerHTML='<img width="165" height="165" alt=""><strong style="display:block"></strong><kbd hidden style="display:block;border:3px solid #ffe069;border-bottom-width:7px;border-radius:8px;background:#181321;color:#fff5d2;font:900 26px system-ui;padding:9px 6px;margin:9px 0;box-shadow:0 0 18px #ffe06966"></kbd><span style="display:block;font-size:14px"></span><div style="height:12px;background:#473449;margin:8px"><div data-chain-time style="height:100%;background:#ffe069"></div></div>';parent.append(box)
 let last=0
 return (d:ThroneDuel|null)=>{
  const p=d?dwarfChainCue(d,false):null;box.hidden=!p;if(!p)return
  const image=box.querySelector('img')!;image.hidden=p.count<1;if(p.count>0&&last!==p.count){image.src=`/art/chain-counter/${p.count}.png`;last=p.count}image.alt=`${p.count} hits`;image.style.transform=`scale(${p.scale})`
  box.querySelector('strong')!.textContent=p.title;box.querySelector('span')!.textContent=p.detail
  const key=box.querySelector('kbd')!;key.style.display=p.open?'block':'none';key.hidden=!p.open;key.textContent=p.key
  ;(box.querySelector('[data-chain-time]') as HTMLElement).style.width=`${p.remaining*100}%`
 }
}
