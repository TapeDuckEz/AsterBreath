import type {Settings} from "./settings.ts";

/** Retain only the newest unsaved preference while storage is unavailable.
 * A delayed older save/read must never roll back a newer user choice.
 */
export function createSettingsRetryBuffer(){
 let pending:Settings|null=null;
 let revision=0;
 return {
  stage(value:Settings){pending=value;revision++},
  pending(){return pending},
  revision(){return revision},
  saved(value:Settings){
   if(pending!==value)return false;
   pending=null;return true;
  },
  canApplyLoaded(readRevision:number){return pending===null&&revision===readRevision;}
 };
}
