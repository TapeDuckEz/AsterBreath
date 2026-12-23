import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SETTINGS,normalizeSettings,parseInteger,PACES} from '../src/settings.ts';
import {startSession,durationFor,tick,endHold,nextRound,pauseSession,resumeSession,stopSession,toRecord,clockText,breathMotionReduced,breathingScale,checkpointRecord,skipBreathingSeries,skippedSeriesCount,registerSeriesTap,ROUND_REST_MS} from '../src/session.ts';

const cfg={...DEFAULT_SETTINGS,rounds:2,breaths:2,pace:"standard"};
function start(p={}){return startSession({...cfg,...p},1000,"session-1","2026-12-22T19:00:00.000Z")}
function advance(s,delta=0){const duration=durationFor(s);assert.notEqual(duration,null);return tick(s,s.phaseStartedMs+duration+delta)}
function cycles(s,n=s.config.breaths){for(let i=0;i<n;i++){assert.equal(s.phase,"inhale");s=advance(s);assert.equal(s.phase,"exhale");s=advance(s)}return s;}
function finishRound(s){assert.equal(s.phase,"retention");s=endHold(s,s.phaseStartedMs+1300);assert.equal(s.phase,"recoveryInhale");s=advance(s);assert.equal(s.phase,"recoveryHold");s=endHold(s,s.phaseStartedMs+4000);assert.equal(s.phase,"recoveryExhale");return advance(s);}

test('manual retention waits for explicit end and records actual phase duration',()=>{
 let s=cycles(start());assert.equal(s.phase,"retention");
 assert.equal(tick(s,s.phaseStartedMs+20000),s);
 s=endHold(s,s.phaseStartedMs+13500);
 assert.equal(s.phase,"recoveryInhale");assert.equal(s.logs.at(-1).elapsedMs,13500);
 assert.equal(s.logs.at(-1).outcome,"endedEarly");
});
test('timed retention advances at upper boundary; early exit available',()=>{
 let s=cycles(start({holdMode:"timed",holdSeconds:20}));assert.equal(durationFor(s),20000);
 assert.equal(tick(s,s.phaseStartedMs+19999),s);
 let next=advance(s);assert.equal(next.phase,"recoveryInhale");assert.equal(next.logs.at(-1).elapsedMs,20000);
 let early=endHold(s,s.phaseStartedMs+2500);assert.equal(early.phase,"recoveryInhale");assert.equal(early.logs.at(-1).elapsedMs,2500);
});
test('two configured rounds advance after five seconds of rest',()=>{
 let s=finishRound(cycles(start()));assert.equal(s.phase,"roundRest");assert.equal(s.completedRounds,1);
 assert.equal(tick(s,s.phaseStartedMs+4999),s);
 s=tick(s,s.phaseStartedMs+ROUND_REST_MS);assert.equal(s.round,2);assert.equal(s.phase,"inhale");
 assert.equal(s.logs.at(-1).phase,"roundRest");
 s=finishRound(cycles(s));assert.equal(s.phase,"complete");assert.equal(s.completedRounds,2);
 const r=toRecord(s);assert.equal(r.completedBreaths,4);assert.equal(r.reason,"completed");
 assert.ok(r.elapsedMs>r.activeMs);assert.equal(r.logs.filter(x=>x.phase==="retention").length,2);
});
test('open-ended session does not automatically start another round',()=>{
 let s=finishRound(cycles(start({rounds:null})));assert.equal(s.phase,"roundRest");
 assert.equal(tick(s,s.phaseStartedMs+200000),s);
 s=stopSession(s,s.phaseStartedMs+4000);assert.equal(toRecord(s).reason,"stopped");
});
test('pause during retention logs interruption and never resumes a hold',()=>{
 let s=cycles(start({holdMode:"timed",holdSeconds:30}));s=pauseSession(s,s.phaseStartedMs+1200,"background");
 assert.equal(s.phase,"paused");assert.equal(s.logs.at(-1).phase,"retention");assert.equal(s.logs.at(-1).elapsedMs,1200);assert.equal(s.logs.at(-1).outcome,"interrupted");
 const paused=s;assert.equal(tick(s,s.phaseStartedMs+900000),paused);
 s=resumeSession(s,s.phaseStartedMs+12000);assert.equal(s.phase,"inhale");assert.equal(s.breath,1);assert.equal(s.attempt,2);assert.equal(s.logs.at(-1).phase,"paused");assert.equal(s.logs.at(-1).elapsedMs,12000);
 const r=toRecord(stopSession(s,s.phaseStartedMs+500));assert.equal(r.completedRounds,0);assert.ok(r.elapsedMs>r.activeMs);
});
test('background/JS timer stall cannot silently catch up through unpresented phases',()=>{
 let s=start();s=tick(s,s.phaseStartedMs+100000);assert.equal(s.phase,"paused");assert.equal(s.pauseReason,"delay");assert.equal(s.logs.length,1);
});
test('early stop in each active phase logs partial duration and is idempotent',()=>{
 for(const phase of ["inhale","exhale","retention","recoveryInhale","recoveryHold","recoveryExhale"]){
  let s=start({breaths:1});
  if(phase==="exhale")s=advance(s);
  if(["retention","recoveryInhale","recoveryHold","recoveryExhale"].includes(phase))s=cycles(s,1);
  if(["recoveryInhale","recoveryHold","recoveryExhale"].includes(phase))s=endHold(s,s.phaseStartedMs+500);
  if(["recoveryHold","recoveryExhale"].includes(phase))s=advance(s);
  if(phase==="recoveryExhale")s=endHold(s,s.phaseStartedMs+500);
  assert.equal(s.phase,phase);
  const end=stopSession(s,s.phaseStartedMs+500);assert.equal(end.phase,"complete");assert.equal(end.logs.at(-1).elapsedMs,500);assert.equal(end.logs.at(-1).outcome,"stopped");
  assert.equal(stopSession(end,end.endedMs+100),end);
 }
});
test('every configured tempo has the correct inhale/exhale schedule; no extra transition on early tick',()=>{
 for(const [pace,p] of Object.entries(PACES)){
  let s=start({pace});assert.equal(durationFor(s),p.inhaleMs);assert.equal(tick(s,s.phaseStartedMs+p.inhaleMs-1),s);
  s=advance(s);assert.equal(s.phase,"exhale");assert.equal(durationFor(s),p.exhaleMs);
 }
});
test('recovery delay is at most 15 seconds and the user may end it early',()=>{
 let s=cycles(start({breaths:1}),1);s=endHold(s,s.phaseStartedMs+400);s=advance(s);
 assert.equal(durationFor(s),15000);const end=advance(s);assert.equal(end.phase,"recoveryExhale");
 assert.equal(endHold(s,s.phaseStartedMs+600).logs.at(-1).elapsedMs,600);
});
test('preferences validate bounds, arbitrary round count, open-ended, independent animation/colors and toggles',()=>{
 assert.equal(parseInteger("12",1,99),12);assert.equal(parseInteger("0",1,99),null);assert.equal(parseInteger("3.5",1,99),null);assert.equal(parseInteger("",1,99),null);
 assert.deepEqual(normalizeSettings({theme:"nebula",animation:"constellation",pace:"slow",rounds:null,breaths:17,holdSeconds:12,holdMode:"timed",haptics:false,reduceMotion:true}),
 {theme:"nebula",animation:"constellation",pace:"slow",rounds:null,breaths:17,holdSeconds:12,holdMode:"timed",haptics:false});
 assert.deepEqual(normalizeSettings({theme:"bad",pace:"bad",rounds:-3,breaths:1000,holdSeconds:Infinity}),DEFAULT_SETTINGS);
 assert.equal(clockText(65000),"01:05");assert.equal(clockText(1001,true),"00:02");
});

test('history compares selected record to its actual predecessor, including older detail screens', async()=>{
 const {previousSession,comparing}=await import('../src/comparison.ts');
 const records=[3,2,1].map(n=>({...toRecord(stopSession(startSession(DEFAULT_SETTINGS,0,String(n),"2026-12-2"+n+"T00:00:00Z"),n*1000)),completedRounds:n,completedBreaths:n*5}));
 assert.equal(previousSession(records,records[0]).id,"2");
 assert.equal(previousSession(records,records[1]).id,"1");
 assert.equal(previousSession(records,records[2]),null);
 const c=comparing(records[1],records[2]);assert.deepEqual(c.rounds,{previous:1,current:2});assert.deepEqual(c.breaths,{previous:5,current:10});assert.deepEqual(c.elapsed,{previous:1000,current:2000});
 assert.equal(comparing(records[2],null),null);
});

test('all three tempos drive the same smooth scale as the phase countdown',()=>{
 for (const [pace, p] of Object.entries(PACES)) {
  let s=start({pace});
  const t=s.phaseStartedMs;
  assert.equal(breathingScale(s,t),.62);
  assert.ok(Math.abs(breathingScale(s,t+p.inhaleMs/2)-.81)<1e-10);
  assert.equal(breathingScale(s,t+p.inhaleMs),1);
  assert.equal(breathingScale(s,t+p.inhaleMs+100),1);
  assert.equal(breathingScale(s,t+p.inhaleMs/2,true),.82);
  s=advance(s);
  assert.equal(breathingScale(s,s.phaseStartedMs),1);
  assert.ok(Math.abs(breathingScale(s,s.phaseStartedMs+p.exhaleMs/2)-.81)<1e-10);
  assert.equal(breathingScale(s,s.phaseStartedMs+p.exhaleMs),.62);
  s=advance(s);
  assert.equal(breathingScale(s,s.phaseStartedMs),.62);
 }
 const t=1000+1000;
 assert.ok(breathingScale(start({pace:"fast"}),t)>breathingScale(start({pace:"standard"}),t));
 assert.ok(breathingScale(start({pace:"standard"}),t)>breathingScale(start({pace:"slow"}),t));
});
test('checkpoint only contains phases actually observed, not a fictitious zero-length stop',()=>{
 let s=start();
 assert.deepEqual(checkpointRecord(s,s.startedMs).logs,[]);
 s=advance(s);
 const saved=checkpointRecord(s,s.phaseStartedMs);
 assert.equal(saved.logs.length,1);
 assert.equal(saved.logs[0].phase,"inhale");
 assert.equal(saved.reason,"stopped");
 assert.equal(saved.activeMs,saved.elapsedMs);
});
test('hold button at or after timed expiry cannot falsely log an early finish',()=>{
 let s=cycles(start({holdMode:"timed",holdSeconds:2}));
 const exactly=endHold(s,s.phaseStartedMs+2000);
 assert.equal(exactly.logs.at(-1).outcome,"completed");
 const delayed=endHold(s,s.phaseStartedMs+4000);
 assert.equal(delayed.phase,"paused");
 assert.equal(delayed.logs.at(-1).outcome,"interrupted");
});
test('legacy motion toggle does not disable selected animation tempo',()=>{
 const settings=normalizeSettings({...DEFAULT_SETTINGS,pace:"fast",reduceMotion:true});
 assert.equal(settings.pace,"fast");
 assert.equal("reduceMotion" in settings,false);
});

test('pause during inhale or exhale preserves current cycle and does not double-count completed breaths',()=>{
 for(const phase of ["inhale","exhale"]){
  let s=cycles(start({breaths:4}),2);
  assert.equal(s.breath,3);
  if(phase==="exhale")s=advance(s);
  s=pauseSession(s,s.phaseStartedMs+300);
  s=resumeSession(s,s.phaseStartedMs+2000);
  assert.equal(s.phase,"inhale");assert.equal(s.breath,3);assert.equal(s.attempt,2);
  s=cycles(s,2);
  assert.equal(s.phase,"retention");
  const record=toRecord(stopSession(s,s.phaseStartedMs));
  assert.equal(record.completedBreaths,4);
 }
});

test('double tap recognizes one deliberate pair, not a single tap or separated taps',()=>{
 let tap=registerSeriesTap(null,1000);assert.deepEqual(tap,{lastTap:1000,skip:false});
 tap=registerSeriesTap(tap.lastTap,1150);assert.deepEqual(tap,{lastTap:null,skip:true});
 tap=registerSeriesTap(tap.lastTap,1160);assert.equal(tap.skip,false);
 tap=registerSeriesTap(tap.lastTap,1600);assert.equal(tap.skip,false);
 assert.equal(registerSeriesTap(tap.lastTap,1800).skip,true);
});
test('skip series on inhale permits final exhale before retention and preserves actual count',()=>{
 let s=cycles(start({breaths:5}),2);
 assert.equal(s.breath,3);
 s=skipBreathingSeries(s,s.phaseStartedMs+300);
 assert.equal(s.phase,"exhale");assert.equal(s.breath,3);
 assert.equal(s.logs.at(-1).outcome,"skipped");
 assert.equal(s.skipAfterExhale,true);
 const repeated=skipBreathingSeries(s,s.phaseStartedMs+50);
 assert.equal(repeated,s);
 s=advance(s);assert.equal(s.phase,"retention");assert.equal(s.skipAfterExhale,undefined);
 const r=toRecord(stopSession(s,s.phaseStartedMs+20));
 assert.equal(r.completedBreaths,2);assert.equal(skippedSeriesCount(r),1);
 assert.equal(r.logs.at(-2).seriesSkipped,true);
});
test('skip series on exhale finishes current cycle and does not jump to next round',()=>{
 let s=cycles(start({breaths:5}),2);s=advance(s);
 const began=s.phaseStartedMs;
 s=skipBreathingSeries(s,began+1200);
 assert.equal(s.phase,"exhale");assert.equal(s.phaseStartedMs,began);
 s=advance(s);assert.equal(s.phase,"retention");assert.equal(s.round,1);
 assert.equal(checkpointRecord(s,s.phaseStartedMs).completedBreaths,3);
 s=finishRound(s);assert.equal(s.phase,"roundRest");assert.equal(s.completedRounds,1);
 s=nextRound(s,s.phaseStartedMs+ROUND_REST_MS);assert.equal(s.round,2);assert.equal(s.breath,1);assert.equal(s.skipAfterExhale,undefined);
 s=cycles(s,1);assert.equal(s.phase,"inhale");assert.equal(s.breath,2);
});
test('skipping is unavailable on hold, pause or rest; ending a delayed stage pauses safely',()=>{
 let s=cycles(start({breaths:1}));assert.equal(skipBreathingSeries(s,s.phaseStartedMs+100),s);
 s=pauseSession(s,s.phaseStartedMs+100);assert.equal(skipBreathingSeries(s,s.phaseStartedMs+100),s);
 s=start();assert.equal(skipBreathingSeries(s,s.phaseStartedMs+100000).phase,"paused");
});
test('pause during selected final exhale keeps cycle index and skip intent',()=>{
 let s=cycles(start({breaths:5}),2);s=advance(s);s=skipBreathingSeries(s,s.phaseStartedMs+200);
 s=pauseSession(s,s.phaseStartedMs+300);s=resumeSession(s,s.phaseStartedMs+2000);
 assert.equal(s.breath,3); assert.equal(s.skipAfterExhale,true);
 s=advance(s);s=advance(s);assert.equal(s.phase,"retention");
 assert.equal(checkpointRecord(s,s.phaseStartedMs).completedBreaths,3);
});

test('fixed rounds rest exactly five seconds; pause, stop and late tick remain safe',()=>{
 const resting=finishRound(cycles(start({breaths:1})));
 assert.equal(durationFor(resting),5000);
 assert.equal(tick(resting,resting.phaseStartedMs+4999),resting);
 assert.equal(nextRound(resting,resting.phaseStartedMs+4999),resting);
 const next=tick(resting,resting.phaseStartedMs+5000);
 assert.equal(next.phase,"inhale");assert.equal(next.round,2);assert.equal(next.logs.at(-1).elapsedMs,5000);
 const old=tick(resting,resting.phaseStartedMs+30000);assert.equal(old.phase,"paused");
 const paused=pauseSession(resting,resting.phaseStartedMs+2000);
 assert.equal(tick(paused,paused.phaseStartedMs+90000),paused);
 const resumed=resumeSession(paused,paused.phaseStartedMs+10000);
 assert.equal(resumed.phase,"roundRest");assert.equal(tick(resumed,resumed.phaseStartedMs+4999),resumed);
 assert.equal(stopSession(resting,resting.phaseStartedMs+100).phase,"complete");
});
test('unlimited practice has five seconds rest then requires conscious continuation',()=>{
 const s=finishRound(cycles(start({rounds:null,breaths:1})));
 assert.equal(durationFor(s),5000);
 assert.equal(nextRound(s,s.phaseStartedMs+4999),s);
 assert.equal(tick(s,s.phaseStartedMs+5000),s);assert.equal(tick(s,s.phaseStartedMs+30000),s);
 assert.equal(nextRound(s,s.phaseStartedMs+5000).round,2);
});

test('fast cycle completes in four wall-clock seconds, preserving normal seconds and recovery timing',()=>{
 const s0=start({pace:"fast",rounds:1,breaths:30});
 assert.equal(durationFor(s0),1500);
 assert.equal(clockText(1000),"00:01");
 assert.equal(tick(s0,s0.startedMs+1499),s0);
 const exhale=tick(s0,s0.startedMs+1500);
 assert.equal(exhale.phase,"exhale");
 assert.equal(durationFor(exhale),2500);
 assert.equal(tick(exhale,s0.startedMs+3999),exhale);
 assert.equal(tick(exhale,s0.startedMs+4000).breath,2);
 let s=cycles(s0);
 assert.equal(s.phase,"retention");
 assert.equal(s.phaseStartedMs-s0.startedMs,120000);
 assert.equal(clockText(s.phaseStartedMs-s0.startedMs),"02:00");
 s=endHold(s,s.phaseStartedMs+3000);
 assert.equal(durationFor(s),2000);
 s=advance(s);assert.equal(durationFor(s),15000);
 s=endHold(s,s.phaseStartedMs+4000);
 assert.equal(durationFor(s),3000);
 s=advance(s);
 const record=toRecord(s);
 assert.equal(record.completedBreaths,30);
 assert.equal(record.elapsedMs,132000);
 assert.equal(record.activeMs,132000);
 assert.equal(record.logs[0].plannedMs,1500);
 assert.equal(record.logs[1].plannedMs,2500);
});
test('stored sessions from the earlier fast pace retain their original measured timing',async()=>{
 const {parseRecord}=await import('../src/repository.ts');
 const record=toRecord(stopSession(cycles(start({pace:"fast",breaths:1})),5000));
 const old={...record,elapsedMs:5000,activeMs:5000,logs:[
  {...record.logs[0],elapsedMs:2000,plannedMs:2000},
  {...record.logs[1],elapsedMs:3000,plannedMs:3000}
 ]};
 assert.deepEqual(parseRecord(old),old);
});

test('reduced motion is respected by default and only an explicit per-practice opt-in moves the breathing cue',()=>{
 const s=start(),t=s.phaseStartedMs,mid=t+durationFor(s)/2;
 assert.equal(breathMotionReduced(true,false),true);
 assert.equal(breathingScale(s,t,breathMotionReduced(true,false)),.82);
 assert.equal(breathingScale(s,mid,breathMotionReduced(true,false)),.82);
 assert.equal(breathMotionReduced(true,true),false);
 assert.equal(breathMotionReduced(false,false),false);
 assert.ok(breathingScale(s,mid,breathMotionReduced(true,true))>breathingScale(s,t,breathMotionReduced(true,true)));
 assert.equal(breathingScale(s,mid,breathMotionReduced(true,false)),.82);
});
