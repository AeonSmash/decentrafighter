/** Per-entity component cache. Hidden sprite layers retain their own bindings,
 * so re-entering a grab never inherits the foreground layer's texture state. */
export class RenderCache<Key=number> {
 private entries=new Map<Key,Map<string,string>>()
 changed(entity:Key,property:string,value:string){
  let entry=this.entries.get(entity)
  if(!entry){entry=new Map();this.entries.set(entity,entry)}
  if(entry.get(property)===value)return false
  entry.set(property,value);return true
 }
 delete(entity:Key){this.entries.delete(entity)}
 clear(){this.entries.clear()}
}
