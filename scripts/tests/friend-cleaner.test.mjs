// Friend List Cleaner: who is removed, search, list order and the removal loop.
// Usage: node --test scripts/tests/friend-cleaner.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
const load=async entry=>{const out=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'neutral',write:false,logLevel:'silent'});return import('data:text/javascript,'+encodeURIComponent(out.outputFiles[0].text));};
const {toRemove,matches,visible,removeAll,NO_HINT_MS}=await load('src/renderer/plugins/friendCleaner/plan.ts');
const friends=[{id:'1',name:'Zeynep',username:'zey'},{id:'2',name:'Ali',username:'ali.k'},{id:'3',name:'Çağrı',username:'cagri'}];

test('everyone not kept is removed, and keeping nobody removes everyone',()=>{
  assert.deepEqual(toRemove(friends,new Set(['2'])),['1','3']);
  assert.deepEqual(toRemove(friends,new Set()),['1','2','3']);
  assert.deepEqual(toRemove(friends,new Set(['1','2','3'])),[]);
});

test('search ignores case and accents on name and username',()=>{
  assert.ok(matches(friends[2],'cag'));
  assert.ok(matches(friends[1],'ALI.K'));
  assert.ok(!matches(friends[0],'ali'));
  assert.ok(matches(friends[0],'  '));
});

test('kept friends stay on top even when the search hides them',()=>{
  assert.deepEqual(visible(friends,new Set(['1']),'ali',10).map(f=>f.id),['1','2']);
  assert.deepEqual(visible(friends,new Set(),'',2).map(f=>f.id),['2','3']);
});

// A fake Discord: `limits` maps an id to the 429 errors its first attempts get.
const port=(limits={},{stuck=new Set()}={})=>{
  const friendsLeft=new Set(['1','2','3']),calls=[],sleeps=[];
  return {calls,sleeps,friendsLeft,
    async remove(id){calls.push(id);const next=limits[id]?.shift();if(next)throw next;if(id==='bad')throw {status:403,body:{message:'no'}};if(!stuck.has(id))friendsLeft.delete(id);},
    isFriend:id=>friendsLeft.has(id),
    async sleep(ms,signal){sleeps.push(ms);if(signal.aborted)throw new Error('Stopped');}};
};

test('no rate limit: every friend is removed back to back, with no wait at all',async()=>{
  const p=port();const seen=[];
  const result=await removeAll(['1','2','3'],p,new AbortController().signal,x=>seen.push(x));
  assert.deepEqual(p.calls,['1','2','3']);
  assert.deepEqual(p.sleeps,[],'no fixed gap and no settle wait');
  assert.deepEqual({ok:result.ok,failed:result.failed,done:result.done,stopped:result.stopped},{ok:3,failed:0,done:3,stopped:false});
  assert.deepEqual(seen.map(x=>x.done),[1,2,3,3]);
});

test('429 waits exactly retry_after, then retries the same friend and carries on',async()=>{
  const p=port({'2':[{status:429,body:{retry_after:2.5}}],'3':[{status:429,retryAfter:0.75}]});const seen=[];
  const result=await removeAll(['1','2','3'],p,new AbortController().signal,x=>seen.push(x));
  assert.deepEqual(p.calls,['1','2','2','3','3']);
  assert.deepEqual(p.sleeps,[2500,750]);
  assert.ok(seen.some(x=>x.waitMs===2500),'the wait is shown');
  assert.equal(result.ok,3);assert.equal(result.failed,0);assert.equal(result.waitMs,0);
});

test('a 429 with no retry time still pauses briefly before retrying',async()=>{
  const p=port({'1':[{status:429}]});
  await removeAll(['1'],p,new AbortController().signal,()=>{});
  assert.deepEqual(p.sleeps,[NO_HINT_MS]);assert.deepEqual(p.calls,['1','1']);
});

test('other errors and friends the store still lists are counted as failed',async()=>{
  const p=port({},{stuck:new Set(['3'])});
  const result=await removeAll(['1','bad','3'],p,new AbortController().signal,()=>{});
  assert.deepEqual(p.calls,['1','bad','3']);
  assert.equal(result.ok,1);assert.equal(result.failed,2);
  assert.ok(p.sleeps.length>0&&p.sleeps.every(ms=>ms===250),'only a short settle wait for the lagging store');
});

test('Stop ends the loop after the request in flight, and at once during a rate-limit wait',async()=>{
  const stop=new AbortController();const p=port();const remove=p.remove;
  p.remove=async id=>{await remove(id);if(id==='1')stop.abort();};
  const result=await removeAll(['1','2','3'],p,stop.signal,()=>{});
  assert.deepEqual(p.calls,['1']);assert.equal(result.ok,1);assert.equal(result.stopped,true);
  const wait=new AbortController();const q=port({'1':[{status:429,body:{retry_after:60}}]});
  q.sleep=async(ms,signal)=>{q.sleeps.push(ms);wait.abort();if(signal.aborted)throw new Error('Stopped');};
  const halted=await removeAll(['1','2'],q,wait.signal,()=>{});
  assert.deepEqual(q.calls,['1']);assert.deepEqual(q.sleeps,[60000]);
  assert.deepEqual({ok:halted.ok,failed:halted.failed,stopped:halted.stopped},{ok:0,failed:0,stopped:true});
});
