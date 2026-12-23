import {normalizeSettings,type Settings} from "./settings.ts";
import type {SessionRecord} from "./session.ts";

export type SqlStore={
 execAsync(sql:string):Promise<void>;
 runAsync(sql:string,...params:(string|number|null)[]):Promise<unknown>;
 getFirstAsync<T>(sql:string,...params:(string|number|null)[]):Promise<T|null>;
 getAllAsync<T>(sql:string,...params:(string|number|null)[]):Promise<T[]>;
};
export interface Store {
 loadSettings():Promise<Settings>;
 saveSettings(settings:Settings):Promise<void>;
 loadHistory():Promise<SessionRecord[]>;
 saveSession(record:SessionRecord):Promise<void>;
}
export function parseRecord(value:unknown):SessionRecord|null {
 if(!value||typeof value!=="object")return null;
 const r=value as SessionRecord;
 if(typeof r.id!=="string"||typeof r.startedAt!=="string"||!Number.isFinite(Date.parse(r.startedAt))||
  !Array.isArray(r.logs)||!Number.isFinite(r.elapsedMs)||r.elapsedMs<0||!Number.isFinite(r.activeMs)||r.activeMs<0||
  !Number.isSafeInteger(r.completedRounds)||r.completedRounds<0||!Number.isSafeInteger(r.completedBreaths)||r.completedBreaths<0||!(r.reason==="completed"||r.reason==="stopped"))return null;
 const validPhases=new Set(["inhale","exhale","retention","recoveryInhale","recoveryHold","recoveryExhale","roundRest","paused"]);
 if(r.logs.some(x=>!x||!validPhases.has(x.phase)||!Number.isFinite(x.elapsedMs)||x.elapsedMs<0||!Number.isSafeInteger(x.round)||x.round<1||!Number.isSafeInteger(x.attempt)||x.attempt<1||!(x.breath===null||(Number.isSafeInteger(x.breath)&&x.breath>=1))||!(x.plannedMs===null||(Number.isFinite(x.plannedMs)&&x.plannedMs>=0))||(x.seriesSkipped!==undefined&&x.seriesSkipped!==true)||!["completed","endedEarly","interrupted","stopped","skipped"].includes(x.outcome)))return null;
 return {...r,config:normalizeSettings(r.config)};
}
export async function makeSqlStore(db:SqlStore):Promise<Store>{
 await db.execAsync(`
 CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,started_at TEXT NOT NULL,data_json TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS idx_sessions_started ON sessions(started_at DESC);
 `);
 let tail=Promise.resolve<unknown>(undefined);
 const queue=<T>(fn:()=>Promise<T>)=>{const result=tail.then(fn,fn);tail=result.catch(()=>undefined);return result};
 return {
   loadSettings:()=>queue(async()=>{const r=await db.getFirstAsync<{value:string}>("SELECT value FROM settings WHERE key=?","preferences");try{return normalizeSettings(r?JSON.parse(r.value):null)}catch{return normalizeSettings(null)}}),
   saveSettings:settings=>queue(async()=>{await db.runAsync("INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)","preferences",JSON.stringify(normalizeSettings(settings)))}),
   loadHistory:()=>queue(async()=>{const rows=await db.getAllAsync<{data_json:string}>("SELECT data_json FROM sessions ORDER BY started_at DESC, id DESC");return rows.flatMap(r=>{try{const p=parseRecord(JSON.parse(r.data_json));return p?[p]:[]}catch{return []}})}),
   saveSession:record=>queue(async()=>{if(!parseRecord(record))throw Error("Некорректная сессия");await db.runAsync("INSERT OR REPLACE INTO sessions(id,started_at,data_json) VALUES(?,?,?)",record.id,record.startedAt,JSON.stringify(record))})
 };
}
