import {test} from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {makeSqlStore,parseRecord} from '../src/repository.ts';
import {DEFAULT_SETTINGS} from '../src/settings.ts';
import {startSession,stopSession,toRecord,skipBreathingSeries} from '../src/session.ts';
function adapter(db){return {
 execAsync:async sql=>db.exec(sql),
 runAsync:async(sql,...p)=>db.prepare(sql).run(...p),
 getFirstAsync:async(sql,...p)=>db.prepare(sql).get(...p)??null,
 getAllAsync:async(sql,...p)=>db.prepare(sql).all(...p)
}}
test('real SQLite settings and all recorded timings survive reopening',async()=>{
 const root=mkdtempSync(join(tmpdir(),"breathflow-test-")),path=join(root,"test.db");
 try{
  let db=new DatabaseSync(path),store=await makeSqlStore(adapter(db));
  assert.deepEqual(await store.loadSettings(),DEFAULT_SETTINGS);
  const settings={...DEFAULT_SETTINGS,theme:"nebula",animation:"constellation",haptics:false,rounds:7,holdMode:"timed",holdSeconds:25};await store.saveSettings(settings);
  const started=startSession(settings,10,"s1","2026-12-22T19:00:00.000Z");
  const early=toRecord(stopSession(started,1510));await store.saveSession(early);
  const latest=toRecord(stopSession(started,2510));await store.saveSession(latest);
  db.close();db=new DatabaseSync(path);store=await makeSqlStore(adapter(db));
  assert.deepEqual(await store.loadSettings(),settings);
  const h=await store.loadHistory();assert.equal(h.length,1);assert.equal(h[0].logs[0].elapsedMs,2500);assert.equal(h[0].elapsedMs,2500);
  db.close();
 }finally{rmSync(root,{recursive:true,force:true})}
});
test('rejects malformed or corrupted history records',()=>{
 assert.equal(parseRecord(null),null);assert.equal(parseRecord({id:"oops",logs:[]}),null);
 const r=toRecord(stopSession(startSession(DEFAULT_SETTINGS,0,"a","2026-12-22T00:00:00Z"),25));
 assert.ok(parseRecord(r));assert.equal(parseRecord({...r,logs:[{...r.logs[0],elapsedMs:-5}]}),null);
});

test('history retains more than 100 sessions in chronological order',async()=>{
 const db=new DatabaseSync(":memory:");try {
  const store=await makeSqlStore(adapter(db));
  for(let n=0;n<105;n++){
   const r=toRecord(stopSession(startSession(DEFAULT_SETTINGS,0,String(n),new Date(1700000000000+n*1000).toISOString()),100));
   await store.saveSession(r);
  }
  const h=await store.loadHistory();
  assert.equal(h.length,105);assert.equal(h[0].id,"104");assert.equal(h.at(-1).id,"0");
 }finally{db.close()}
});
test('web history retains all sessions and settings and reports unavailable storage',async()=>{
 const values=new Map();
 globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 try {
  const {getStore}=await import('../src/storage.web.ts');
  const store=await getStore();
  await store.saveSettings({...DEFAULT_SETTINGS,pace:"fast"});
  assert.equal((await store.loadSettings()).pace,"fast");
  for(let n=0;n<105;n++){
   const r=toRecord(stopSession(startSession(DEFAULT_SETTINGS,0,String(n),new Date(1700000000000+n*1000).toISOString()),100));
   await store.saveSession(r);
  }
  const history=await store.loadHistory();
  assert.equal(history.length,105);assert.equal(history[0].id,"104");assert.equal(history.at(-1).id,"0");
  globalThis.localStorage.getItem=()=>{throw Error("blocked")};
  await assert.rejects(store.loadSettings(),/blocked/);
 }finally{delete globalThis.localStorage}
});

test('shortened series markers survive SQLite save/reload and existing records remain valid',async()=>{
 const db=new DatabaseSync(":memory:");try {
  const store=await makeSqlStore(adapter(db));
  let s=startSession(DEFAULT_SETTINGS,0,"shortened","2026-12-22T00:00:00Z");
  s=skipBreathingSeries(s,500);
  const r=toRecord(stopSession(s,1000));await store.saveSession(r);
  const [stored]=await store.loadHistory();
  assert.equal(stored.logs[0].seriesSkipped,true);assert.equal(stored.logs[0].outcome,"skipped");assert.equal(stored.completedBreaths,0);
 }finally{db.close()}
});
