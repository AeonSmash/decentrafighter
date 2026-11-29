import type {BlockoutSettings,Point} from './blockout'
import type {TheaterCue} from './theater-cues'
import {nearStop,otherStop,transitStops,TRANSIT_SECONDS,TRANSIT_TIMEOUT,TRANSIT_LIFT,type TransitStop} from './theater-transit'
export interface RidePort {
 position():Point|undefined
 move(p:Point,seconds?:number):Promise<boolean>
 lock(active:boolean):void
 cue?(kind:TheaterCue):void
}
/** Bounded recovery even if the renderer never resolves an interrupted move. */
export class TheaterRide {
 busy=false;elapsed=0;origin:TransitStop='throne';message='';private serial=0
 private returning:Point|undefined;private returnRetried=false
 constructor(private config:BlockoutSettings,private port:RidePort){}
 async board(from:TransitStop){
  if(this.busy||!nearStop(this.port.position(),transitStops(this.config)[from].floor))return false
  this.busy=true;this.elapsed=0;this.origin=from;this.message='Boarding gondola…';const token=++this.serial
  const stops=transitStops(this.config),end=stops[otherStop(from)],raised=(p:Point):Point=>[p[0],p[1]+.12,p[2]]
  this.port.lock(true)
  this.port.cue?.('board')
  try{
   if(!await this.port.move(raised(stops[from].floor),.5))throw new Error('boarding failed')
   if(token!==this.serial)return false
   this.message='GONDOLA → '+end.label.toUpperCase()
   this.port.cue?.('depart')
   const a=stops[from].floor,b=end.floor,altitude=Math.max(a[1],b[1])+TRANSIT_LIFT+.12
   const legs:{point:Point;seconds:number}[]=[{point:[a[0],altitude,a[2]],seconds:1.5},{point:[b[0],altitude,b[2]],seconds:TRANSIT_SECONDS-3},{point:raised(b),seconds:1.5}]
   for(const leg of legs){
    if(!await this.port.move(leg.point,leg.seconds))throw new Error('trip interrupted')
    if(token!==this.serial)return false
   }
   if(!nearStop(this.port.position(),end.floor,2))throw new Error('arrival not confirmed')
   this.message='Arriving · step onto the landing'
   if(!await this.port.move([end.floor[0]-2.8,end.floor[1]+.12,end.floor[2]],.5))throw new Error('landing failed')
   if(token!==this.serial)return false
   this.busy=false;this.port.lock(false);this.port.cue?.('arrive');this.message='Arrived at '+end.label+'. Walk freely.';return true
  }catch{
   if(token===this.serial)this.cancel('Ride interrupted. Returning to the boarding landing.')
   return false
  }
 }
 update(dt:number){
  if(!this.busy)return;this.elapsed+=Math.max(0,dt)
  if(this.returning){
   if(this.elapsed>.7&&nearStop(this.port.position(),this.returning,.6)){this.finishReturn();return}
   if(this.elapsed>2&&!this.returnRetried){this.returnRetried=true;void this.port.move(this.returning,.6).catch(()=>{})}
   if(this.elapsed>5){this.message='Ride stopped. Use Return to throne if needed.';this.finishReturn()}
  }else if(this.elapsed>TRANSIT_TIMEOUT)this.cancel('Ride timed out. Returning to the boarding landing.')
 }
 private finishReturn(){this.returning=undefined;this.busy=false;this.message=this.message.replace('Returning to','Returned to');this.port.lock(false)}
 cancel(message='Returning to the boarding landing.'){
  if(!this.busy||this.returning)return
  ++this.serial;this.elapsed=0;this.returnRetried=false;this.message=message
  this.port.cue?.('cancel')
  const p=transitStops(this.config)[this.origin].floor
  this.returning=[p[0]-2.8,p[1]+.12,p[2]]
  // A second interpolated move replaces the current renderer motion. An instant
  // teleport can be overwritten by the old interpolation on the following frame.
  void this.port.move(this.returning,.6).catch(()=>{})
 }
}
