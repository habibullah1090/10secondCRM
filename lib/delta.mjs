import {empty,defaults} from './books.mjs'
export const kinds=Object.keys({...empty(),...defaults()})
export function diff(old,next){
 const changes=[]
 for(const k of kinds){
 const prior=new Map(old[k].map(x=>[x.id,x]))
 for(const x of next[k]){
 if(JSON.stringify(x)!==JSON.stringify(prior.get(x.id)))changes.push([k,x.id,x])
 prior.delete(x.id)
 }
 for(const id of prior.keys())changes.push([k,id,null])
 }
 return changes
}
export function apply(old,changes){
 const next={...old}
 for(const k of kinds){
 const index=new Map(old[k].map(x=>[x.id,x]))
 for(const [kind,id,v] of changes)if(kind===k){
 if(v===null)index.delete(id)
 else index.set(id,v)
 }
 next[k]=Array.from(index.values()).sort((a,b)=>a.id-b.id)
 }
 return next
}
