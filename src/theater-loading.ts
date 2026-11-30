/** Renderer-reported model readiness; elapsed time never counts as success. */
export type TheaterModelState='pending'|'ready'|'failed'
export type TheaterLoadSummary={total:number;ready:number;failed:number;pending:number;stalled:number;canRetry:boolean;label:string;detail:string}
export class TheaterLoadMonitor {
 private models=new Map<number,{path:string;state:TheaterModelState;since:number}>()
 update(rows:{id:number;path:string;state:TheaterModelState}[],now:number){
  const live=new Set(rows.map(r=>r.id))
  for(const id of this.models.keys())if(!live.has(id))this.models.delete(id)
  for(const row of rows){const old=this.models.get(row.id);this.models.set(row.id,{...row,since:old&&old.path===row.path&&old.state===row.state?old.since:now})}
 }
 reset(ids:Iterable<number>,now:number){for(const id of ids){const m=this.models.get(id);if(m){m.state='pending';m.since=now}}}
 summary(now:number):TheaterLoadSummary{
  const rows=[...this.models.values()],ready=rows.filter(m=>m.state==='ready').length,failed=rows.filter(m=>m.state==='failed').length
  const waiting=rows.filter(m=>m.state==='pending'),stalled=waiting.filter(m=>now-m.since>=45000).length
  const first=rows.find(m=>m.state==='failed')??waiting.find(m=>now-m.since>=45000)
  return {total:rows.length,ready,failed,pending:waiting.length,stalled,canRetry:failed+stalled>0,
   label:`THEATER ${ready}/${rows.length}${failed?` · ${failed} failed`:stalled?' · still loading':waiting.length?' · loading':''}`,
   detail:first?first.path.split('/').pop()!+(first.state==='failed'?' could not load.':' is taking longer than expected.'):'Model load status; visible rendering still needs a device check.'}
 }
}
