import type {SessionRecord} from "./session.ts";

// Keep final records authoritative for this app run even if a disk load returns
// an older checkpoint. Failed writes remain retryable without trapping navigation.
export function createFinalHistoryBuffer(){
 const final=new Map<string,SessionRecord>();
 const pending=new Map<string,SessionRecord>();
 return {
  stage(record:SessionRecord){final.set(record.id,record);pending.set(record.id,record)},
  saved(record:SessionRecord){if(pending.get(record.id)===record)pending.delete(record.id)},
  hasPending(id?:string){return id===undefined?pending.size>0:pending.has(id)},
  unsaved(){return [...pending.values()]},
  merge(history:readonly SessionRecord[]){
   const byId=new Map(history.map(r=>[r.id,r]));
   for(const [id,record] of final)byId.set(id,record);
   return [...byId.values()].sort((a,b)=>b.startedAt.localeCompare(a.startedAt)||b.id.localeCompare(a.id));
  }
 };
}
