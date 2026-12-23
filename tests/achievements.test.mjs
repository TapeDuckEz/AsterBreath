import {test} from 'node:test';
import assert from 'node:assert/strict';
import {achievementProgress,newlyUnlocked} from '../src/achievements.ts';
import {DEFAULT_SETTINGS} from '../src/settings.ts';
function record(id,date,patch={},breaths=1){
 return {id,startedAt:date,config:{...DEFAULT_SETTINGS,...patch},completedRounds:0,completedBreaths:breaths,elapsedMs:5000,activeMs:5000,reason:'stopped',logs:[{phase:'inhale',round:1,attempt:1,breath:1,elapsedMs:3000,plannedMs:3000,outcome:'completed'}]};
}
const unlocked=h=>achievementProgress(h).filter(a=>a.unlocked).map(a=>a.id);
test('all 12 achievements are locked on a fresh install',()=>{assert.equal(achievementProgress([]).length,12);assert.deepEqual(unlocked([]),[])});
test('existing history opens badges and new badges unlock once',()=>{
 const first=record('a','2026-12-01T10:00:00Z'),second=record('b','2026-12-02T10:00:00Z');
 assert.deepEqual(unlocked([first,second]),['first','journal','orbit']);
 assert.deepEqual(newlyUnlocked([first],[second,first]).map(a=>a.id),['journal']);
 assert.deepEqual(newlyUnlocked([first,second],[first,second]),[]);
 assert.deepEqual(unlocked([first,first]),['first','orbit']);
});
test('day, theme and animation achievements use distinct actual values and allow safe stopping',()=>{
 const a=record('a','2026-12-01T10:00:00Z'),
 b=record('b','2026-12-03T10:00:00Z',{theme:'nebula',animation:'nebula',pace:'slow'}),
 c=record('c','2026-12-04T10:00:00Z',{theme:'constellation',animation:'constellation'});
 assert.deepEqual(unlocked([a,b,c]),['first','three','rhythm','journal','return','explore','orbit','nebula','constellation','allThemes']);
 const many=Array.from({length:10},(_,i)=>record('day'+i,new Date(Date.UTC(2026,11,i+1)).toISOString()));
 assert.ok(unlocked(many).includes('days5'));assert.ok(unlocked(many).includes('days10'));
});
test('no badges depend on maximizing a breath hold, and empty records do not earn practice',()=>{
 const r=record('empty','2026-12-01T10:00:00Z',{},0);r.elapsedMs=600000;r.logs=[];
 assert.deepEqual(unlocked([r]),[]);
});

test('calendar badges count dates in the local time zone rather than UTC',()=>{
 const old=process.env.TZ;
 try{
  process.env.TZ='Asia/Yekaterinburg';
  const progress=(records,id='days5')=>achievementProgress(records).find(x=>x.id===id).progress;
  // Both practices are on December 2 locally, although their UTC dates differ.
  assert.equal(progress([record('a','2026-12-01T22:00:00Z'),record('b','2026-12-02T02:00:00Z')]),1);
  // Dec 1 and Dec 2 locally, although the UTC date is the same.
  assert.equal(progress([record('c','2026-12-01T17:00:00Z'),record('d','2026-12-01T20:00:00Z')]),2);
  assert.equal(progress([record('e','2026-12-01T18:30:00Z'),record('f','2026-12-02T20:30:00Z')],'return'),1);
  process.env.TZ='America/New_York';
  // This interval contains a 23-hour DST day but not a missed calendar day.
  assert.equal(progress([record('g','2026-03-08T05:30:00Z'),record('h','2026-03-09T04:30:00Z')],'return'),0);
 }finally{
  if(old===undefined)delete process.env.TZ;else process.env.TZ=old;
 }
});
