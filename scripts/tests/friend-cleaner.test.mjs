// Friend List Cleaner: who is removed, search and list order.
// Usage: node --test scripts/tests/friend-cleaner.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
const load=async entry=>{const out=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'neutral',write:false,logLevel:'silent'});return import('data:text/javascript,'+encodeURIComponent(out.outputFiles[0].text));};
const {toRemove,matches,visible,REMOVE_GAP_MS}=await load('src/renderer/plugins/friendCleaner/plan.ts');
const friends=[{id:'1',name:'Zeynep',username:'zey'},{id:'2',name:'Ali',username:'ali.k'},{id:'3',name:'Çağrı',username:'cagri'}];

test('everyone not kept is removed, and keeping nobody removes everyone',()=>{
  assert.deepEqual(toRemove(friends,new Set(['2'])),['1','3']);
  assert.deepEqual(toRemove(friends,new Set()),['1','2','3']);
  assert.deepEqual(toRemove(friends,new Set(['1','2','3'])),[]);
  assert.ok(REMOVE_GAP_MS>=1000,'removals are spaced out');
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
