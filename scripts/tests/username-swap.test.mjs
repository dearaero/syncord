// Username Swap: which names trade places and that copies stay stable.
// Usage: node --test scripts/tests/username-swap.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
const out=await build({entryPoints:['src/renderer/plugins/usernameSwap/plan.ts'],bundle:true,format:'esm',platform:'neutral',write:false,logLevel:'silent'});
const {swappedUser,memberWithNick,cached}=await import('data:text/javascript,'+encodeURIComponent(out.outputFiles[0].text));

class User{#secret='ok';constructor(o){Object.assign(this,o);} tag(){return this.username;} secret(){return this.#secret;} get avatar(){return this.#secret;}}

test('display name and username trade places on a view of the same record',()=>{
  const user=new User({id:'1',username:'zey',globalName:'Zeynep'});
  const copy=swappedUser(user);
  assert.notEqual(copy,user);
  assert.ok(copy instanceof User);
  assert.equal(copy.globalName,'zey');
  assert.equal(copy.username,'Zeynep');
  assert.equal(copy.secret(),'ok','private fields keep working');
  assert.equal(copy.avatar,'ok','getters keep working');
  assert.equal(copy.tag,copy.tag,'methods keep their identity');
  assert.equal(user.globalName,'Zeynep','the store record is not touched');
});

test('users without a different display name are returned as they are',()=>{
  for(const u of [new User({username:'ali',globalName:null}),new User({username:'ali',globalName:'ali'}),new User({globalName:'x'})])assert.equal(swappedUser(u),u);
});

test('frozen records are left alone',()=>{
  const user=Object.freeze(new User({username:'a',globalName:'A'}));
  assert.equal(swappedUser(user),user);
});

test('member nickname becomes the username without touching the member',()=>{
  const member={userId:'1',nick:'Zeyno'};
  const copy=memberWithNick(member,'zey');
  assert.equal(copy.nick,'zey');
  assert.equal(member.nick,'Zeyno');
  const same={nick:'zey'};
  assert.equal(memberWithNick(same,'zey'),same);
});

test('cached returns one copy per record',()=>{
  let calls=0;const swap=cached(u=>{calls++;return swappedUser(u);});
  const user=new User({username:'a',globalName:'A'});
  assert.equal(swap(user),swap(user));
  assert.equal(calls,1);
});
