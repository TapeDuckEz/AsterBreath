// Browser development uses localStorage; Android/iOS use their own SQLite database.
import {normalizeSettings} from "./settings.ts";
import {parseRecord,type Store} from "./repository.ts";
const base="breathflow.dev.";
function read(key:string):unknown{const raw=localStorage.getItem(base+key);try{return JSON.parse(raw??"null")}catch{return null}}
const store:Store={
 async loadSettings(){return normalizeSettings(read("settings"))},
 async saveSettings(s){localStorage.setItem(base+"settings",JSON.stringify(normalizeSettings(s)))},
 async loadHistory(){const r=read("history");return Array.isArray(r)?r.map(parseRecord).filter((x):x is NonNullable<typeof x>=>x!==null).sort((a,b)=>b.startedAt.localeCompare(a.startedAt)||b.id.localeCompare(a.id)):[]},
 async saveSession(record){if(!parseRecord(record))throw Error("Некорректная сессия");const raw=read("history");const list=Array.isArray(raw)?raw.map(parseRecord).filter((x):x is NonNullable<typeof x>=>x!==null):[];localStorage.setItem(base+"history",JSON.stringify([record,...list.filter(x=>x.id!==record.id)]))}
};
export async function getStore(){return store}
