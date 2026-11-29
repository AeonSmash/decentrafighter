import {ARCADE_ATLAS,ARCADE_BADGES,arcadePosition,type ArcadeBadge} from './arcade-hud'
import './arcade-hud.css'

/** Keep readable text available to accessibility tools, with a single atlas request. */
export function createArcadeBadge(badge:ArcadeBadge){
 const el=document.createElement('span');el.className='arcade-badge';el.setAttribute('role','img')
 el.style.backgroundImage=`url('/${ARCADE_ATLAS}')`;setArcadeBadge(el,badge);return el
}
export function setArcadeBadge(el:HTMLElement,badge:ArcadeBadge){
 if(el.dataset.badge===badge)return
 el.dataset.badge=badge;el.setAttribute('aria-label',ARCADE_BADGES[badge].label);el.style.backgroundPosition=arcadePosition(badge)
}
