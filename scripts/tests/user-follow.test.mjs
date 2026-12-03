// User Follow: who is followed, when a move joins, and why a join is refused.
// Usage: node --test scripts/tests/user-follow.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
const out=await build({entryPoints:['src/renderer/plugins/userFollow/plan.ts'],bundle:true,format:'esm',platform:'neutral',write:false,logLevel:'silent'});
const m=await import('data:text/javascript,'+encodeURIComponent(out.outputFiles[0].text));
const A='111111111111111111',B='222222222222222222',ME='999999999999999999';

test('stored list is cleaned and toggling keeps one entry',()=>{
  assert.deepEqual(m.followedIds([A,A,'x',5,null,B]),[A,B]);
  assert.deepEqual(m.followedIds('nope'),[]);
  assert.deepEqual(m.toggled([A],A,true),[A]);
  assert.deepEqual(m.toggled([A,B],A,false),[B]);
});

test('joins only when a followed user arrives somewhere new',()=>{
  const base={userId:A,previous:null,next:'c1',me:ME,mine:null,followed:new Set([A])};
  assert.equal(m.shouldFollow(base),true,'joined voice');
  assert.equal(m.shouldFollow({...base,previous:'c0'}),true,'switched channel or server');
  assert.equal(m.shouldFollow({...base,previous:undefined}),true,'first sighting');
  assert.equal(m.shouldFollow({...base,previous:'c1'}),false,'mute/deafen update, same channel');
  assert.equal(m.shouldFollow({...base,next:null}),false,'a leave never moves me');
  assert.equal(m.shouldFollow({...base,mine:'c1'}),false,'already there');
  assert.equal(m.shouldFollow({...base,userId:B}),false,'not followed');
  assert.equal(m.shouldFollow({...base,userId:ME,followed:new Set([ME])}),false,'never myself');
});

test('refusal reasons in order: access, permission, full',()=>{
  const ok={known:true,canConnect:true,userLimit:0,occupants:9,canBypassLimit:false};
  assert.equal(m.blockReason(ok),undefined);
  assert.equal(m.blockReason({...ok,known:false,canConnect:false}),'noAccess');
  assert.equal(m.blockReason({...ok,canConnect:false}),'noPermission');
  assert.equal(m.blockReason({...ok,userLimit:9}),'full');
  assert.equal(m.blockReason({...ok,userLimit:9,canBypassLimit:true}),undefined,'Move Members joins a full channel');
  assert.equal(m.blockReason({...ok,userLimit:10}),undefined);
  assert.ok(m.VOICE_CHANNEL_TYPES.has(2)&&m.VOICE_CHANNEL_TYPES.has(13)&&!m.VOICE_CHANNEL_TYPES.has(1));
});

const C='333333333333333333';
const scene=(map,mine,leader)=>({order:[A,B,C],where:id=>map[id]??null,mine,leader});

test('conflict: priority keeps me with a higher-ranked user, not a lower one',()=>{
  assert.equal(m.heldBy('priority',B,scene({[A]:'c1',[B]:'c2'},'c1')),A,'A outranks B and I am with A');
  assert.equal(m.heldBy('priority',A,scene({[A]:'c1',[B]:'c2'},'c2')),undefined,'A outranks B, so A pulls me');
  assert.equal(m.heldBy('priority',B,scene({[A]:'c1',[B]:'c2'},'c3')),undefined,'left A by hand: B may pull me');
  assert.equal(m.heldBy('priority',B,scene({[B]:'c2'},null)),undefined,'not in voice');
});

test('conflict: stay keeps me with whoever brought me, latest never holds',()=>{
  assert.equal(m.heldBy('stay',A,scene({[B]:'c1',[A]:'c2'},'c1',B)),B,'B brought me and is still here');
  assert.equal(m.heldBy('stay',A,scene({[B]:'c9',[A]:'c2'},'c1',B)),undefined,'B moved away from me');
  assert.equal(m.heldBy('stay',A,scene({[B]:'c1'},'c1',undefined)),undefined,'nobody brought me');
  assert.equal(m.heldBy('latest',B,scene({[A]:'c1',[B]:'c2'},'c1',A)),undefined);
});

test('when the user I am with leaves voice',()=>{
  assert.deepEqual(m.afterLeave('stay',A,scene({[B]:'c2'},'c1')),{kind:'stay'});
  assert.deepEqual(m.afterLeave('leave',A,scene({[B]:'c2'},'c1')),{kind:'leave'});
  assert.deepEqual(m.afterLeave('next',A,scene({[C]:'c3',[B]:'c2'},'c1')),{kind:'join',userId:B,channelId:'c2'},'next by priority');
  assert.deepEqual(m.afterLeave('next',A,scene({},'c1')),{kind:'stay'},'nobody else in voice');
  assert.deepEqual(m.afterLeave('leave',A,scene({[C]:'c1'},'c1')),{kind:'stay'},'another followed user is still with me');
});

test('settings are clamped and the list reorders',()=>{
  assert.equal(m.conflictMode('nope'),'priority');
  assert.equal(m.leaveMode('next'),'next');
  assert.equal(m.joinDelayMs(-4),0);
  assert.equal(m.joinDelayMs(99),m.MAX_JOIN_DELAY_S*1000);
  assert.equal(m.joinDelayMs(2.4),2000);
  assert.deepEqual(m.moved([A,B,C],B,-1),[B,A,C]);
  assert.deepEqual(m.moved([A,B,C],C,1),[A,B,C]);
  assert.deepEqual(m.moved([A,B],'x',1),[A,B]);
});
