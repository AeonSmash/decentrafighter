/** Bounded asset work with explicit failure, retry and stale-completion guards. */
export type AssetState='queued'|'loading'|'ready'|'failed'
type Entry<T>={state:AssetState;priority:number;order:number;attempt:number;generation:number;started:number;available:number;value?:T;cancel?:()=>void}
export class AssetReadiness<T=void>{
 private entries=new Map<string,Entry<T>>();private order=0;private serial=0
 constructor(private start:(path:string,finish:(ok:boolean,value?:T)=>void)=>(()=>void),private options={concurrency:6,timeoutMs:30000,retries:1,backoffMs:750},private now=()=>Date.now()){}
 ensure(path:string,priority=0){let e=this.entries.get(path);if(!e){e={state:'queued',priority,order:this.order++,attempt:0,generation:0,started:0,available:0};this.entries.set(path,e)}e.priority=Math.max(e.priority,priority);return e.state==='ready'}
 status(path:string){return this.entries.get(path)?.state}
 value(path:string){return this.entries.get(path)?.value}
 forget(path:string){const e=this.entries.get(path);this.entries.delete(path);e?.cancel?.()}
 retry(paths:Iterable<string>){for(const path of paths){const e=this.entries.get(path);if(e?.state==='failed'){e.state='queued';e.attempt=0;e.available=0}}}
 update(now:number){
  for(const [path,e] of this.entries)if(e.state==='loading'&&now-e.started>=this.options.timeoutMs)this.finish(path,e.generation,false,now)
  let active=[...this.entries.values()].filter(e=>e.state==='loading').length
  const queued=[...this.entries].filter(([,e])=>e.state==='queued'&&e.available<=now).sort((a,b)=>b[1].priority-a[1].priority||a[1].order-b[1].order)
  for(const [path,e] of queued){
   if(active>=this.options.concurrency)break
   e.state='loading';e.started=now;e.attempt++;const generation=e.generation=++this.serial;active++
   try{const cancel=this.start(path,(ok,value)=>this.finish(path,generation,ok,this.now(),value));if(e.state==='loading'&&e.generation===generation)e.cancel=cancel;else cancel()}
   catch{this.finish(path,generation,false,now)}
  }
 }
 private finish(path:string,generation:number,ok:boolean,now:number,value?:T){
  const e=this.entries.get(path);if(!e||e.state!=='loading'||e.generation!==generation)return
  e.cancel?.();e.cancel=undefined
  e.state=ok?'ready':e.attempt<=this.options.retries?'queued':'failed';e.value=ok?value:undefined;e.available=now+this.options.backoffMs*e.attempt
 }
 snapshot(){const states=[...this.entries.values()];return {total:states.length,queued:states.filter(e=>e.state==='queued').length,loading:states.filter(e=>e.state==='loading').length,ready:states.filter(e=>e.state==='ready').length,failed:states.filter(e=>e.state==='failed').length}}
}
