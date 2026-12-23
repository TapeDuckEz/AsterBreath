import type {SessionRecord} from "./session.ts";
/** Compare only sessions that precede the selected record, never the record itself. */
export function previousSession(history:readonly SessionRecord[],current:SessionRecord):SessionRecord|null{
 const index=history.findIndex(record=>record.id===current.id);
 if(index>=0)return history.slice(index+1).find(record=>record.id!==current.id)??null;
 const time=Date.parse(current.startedAt);
 return [...history].filter(record=>record.id!==current.id&&Date.parse(record.startedAt)<=time)
   .sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt))[0]??null;
}
export function comparing(current:SessionRecord,previous:SessionRecord|null){
 if(!previous)return null;
 return {
  previousDate:previous.startedAt,
  rounds:{previous:previous.completedRounds,current:current.completedRounds},
  breaths:{previous:previous.completedBreaths,current:current.completedBreaths},
  elapsed:{previous:previous.elapsedMs,current:current.elapsedMs},
 };
}
