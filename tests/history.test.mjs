import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFinalHistoryBuffer} from '../src/history.ts';
import {startSession,checkpointRecord,stopSession,toRecord} from '../src/session.ts';
import {DEFAULT_SETTINGS} from '../src/settings.ts';
const start=(id,date)=>startSession(DEFAULT_SETTINGS,0,id,date);
test('a failed final write cannot be replaced by an older checkpoint during navigation',()=>{
 const s=start('a','2026-12-01T10:00:00Z'),checkpoint=checkpointRecord(s,0),final=toRecord(stopSession(s,500));
 const buf=createFinalHistoryBuffer();
 buf.stage(final);
 assert.deepEqual(buf.merge([checkpoint]),[final]);
 assert.deepEqual(buf.unsaved(),[final]);
 buf.saved(final);
 assert.equal(buf.hasPending(),false);
 // A stale load resolving after success still cannot downgrade the record.
 assert.deepEqual(buf.merge([checkpoint]),[final]);
});
test('failed finals remain independently retryable after later sessions',()=>{
 const a=toRecord(stopSession(start('a','2026-12-01T10:00:00Z'),500));
 const b=toRecord(stopSession(start('b','2026-12-02T10:00:00Z'),1000));
 const buf=createFinalHistoryBuffer();buf.stage(a);buf.stage(b);buf.saved(b);
 assert.deepEqual(buf.unsaved(),[a]);
 assert.deepEqual(buf.merge([b]),[b,a]);
 assert.equal(buf.hasPending('a'),true);assert.equal(buf.hasPending('b'),false);
});
