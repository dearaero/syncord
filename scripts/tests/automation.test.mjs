// Bulk Send selection, Dynamic Status schedule parsing and AFK Auto Reply decisions.
// Usage: node --test scripts/tests/automation.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
const load=async entry=>{const out=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'neutral',write:false,logLevel:'silent'});return import('data:text/javascript,'+encodeURIComponent(out.outputFiles[0].text));};
const {toggle,MAX_TARGETS}=await load('src/renderer/plugins/bulkSend/select.ts');
const {parseLines,parseRules,ruleAt}=await load('src/renderer/plugins/dynamicStatus/schedule.ts');
const {afkTarget}=await load('src/renderer/plugins/afkReply/decide.ts');

test('bulk send keeps the chosen order and stops at the limit',()=>{
  assert.deepEqual(toggle(['a'],'b'),['a','b']);
  assert.deepEqual(toggle(['a','b'],'a'),['b']);
  assert.deepEqual(toggle(['a','b'],'c',2),['a','b']);
  assert.equal(MAX_TARGETS,25);
});

test('dynamic status reads lines and time ranges',()=>{
  assert.deepEqual(parseLines(' bir \n\n iki\n'),['bir','iki']);
  assert.equal(parseLines('x'.repeat(300))[0].length,128);
  const rules=parseRules('00:00-08:00 Uyuyor 😴\n22:30-02:00 Gece\nbozuk satır\n25:00-26:00 yok\n09.00 - 18.00 Mesai');
  assert.deepEqual(rules.map(r=>r.text),['Uyuyor 😴','Gece','Mesai']);
  assert.equal(ruleAt(rules,7*60+59)?.text,'Uyuyor 😴');
  assert.equal(ruleAt(rules,8*60),undefined,'end is exclusive');
  assert.equal(ruleAt(rules,23*60)?.text,'Gece','range past midnight');
  assert.equal(ruleAt(rules,10*60)?.text,'Mesai');
  assert.equal(ruleAt(parseRules('12:00-12:00 Hep'),3)?.text,'Hep','equal ends mean all day');
});

test('afk answers DMs, and mentions only when asked to',()=>{
  const base={me:'1',authorId:'2',type:0,channelType:1,mentionIds:[],replyMentions:false};
  assert.equal(afkTarget(base),'dm');
  assert.equal(afkTarget({...base,authorId:'1'}),undefined,'own message');
  assert.equal(afkTarget({...base,bot:true}),undefined,'bots');
  assert.equal(afkTarget({...base,type:7}),undefined,'system message');
  const guild={...base,channelType:0,mentionIds:['1']};
  assert.equal(afkTarget(guild),undefined,'mentions off');
  assert.equal(afkTarget({...guild,replyMentions:true}),'mention');
  assert.equal(afkTarget({...guild,replyMentions:true,mentionIds:['3']}),undefined,'someone else mentioned');
  assert.equal(afkTarget({...base,channelType:3}),undefined,'group DM without a mention');
});
