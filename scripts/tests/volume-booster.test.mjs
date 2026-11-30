// Volume Booster: the slider and settings-sync factory adapters.
// Usage: node --test scripts/tests/volume-booster.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
const stub={name:'stub',setup(b){
  b.onResolve({filter:/\/(webpack|api\/logger)$/},a=>({path:a.path,namespace:'stub'}));
  b.onLoad({filter:/.*/,namespace:'stub'},a=>({contents:a.path.endsWith('webpack')?'export const beforeWebpackReady=()=>{};':'export const createLogger=()=>({warn(){},info(){}});'}));
}};
const out=await build({entryPoints:['src/renderer/plugins/volumeBooster/factory.ts'],bundle:true,format:'esm',platform:'neutral',write:false,logLevel:'silent',plugins:[stub]});
const m=await import('data:text/javascript,'+encodeURIComponent(out.outputFiles[0].text));

// Shapes copied from Discord's bundle (2026-11): exports are read-only getters.
const d=(exports,defs)=>{for(const [k,v] of Object.entries(defs))Object.defineProperty(exports,k,{enumerable:true,get:()=>v});};
const sliderFactory=function(e,t,n){function c(e){return`${e.toFixed(0)}%`}d(t,{i:function(e){let{ref:t,...n}=e,{value:a,minValue:u=0,maxValue:_=100,onChange:A,renderValue:h=c}=n;return{maxValue:_,value:a,onChange:A,formatValue:h,passThroughVerticalArrowKeys:!0};}});};
const syncFactory=function(e,t,n){let i={};d(t,{gq:function(e,t,n){let r=`${e}:${t}`;i[r]={...i[r],...n}},rQ:function(e){for(let t in i){let[n,r]=function(e){let[t,n]=e.split(":");return[t,n]}(t);e(n,r,i[t])}i={}},tM:function(e,t){return i[`${e}:${t}`]}});};
const other=function(e,t){t.x=1;};
const run=(req,id)=>{const module={exports:{}};req.m[id].call(module.exports,module,module.exports,req);return module.exports;};
const setLocal={setLocalVolume(){}};
const userSlider={maxValue:200,value:150,onChange:l=>{setLocal.setLocalVolume('1',l,'default');}};
const outputSlider={maxValue:200,value:100,onChange:l=>{setLocal.setOutputVolume?.(l);}};

test('recognizes only the slider and the pending-sync modules',()=>{
  assert.equal(m.kindOf(String(sliderFactory)),'slider');
  assert.equal(m.kindOf(String(syncFactory)),'sync');
  assert.equal(m.kindOf(String(other)),undefined);
});

test('raises only the user volume slider, and only while enabled',()=>{
  const req={m:{1:sliderFactory,2:syncFactory,3:other},c:{}};
  m.installVolumeBoosterFactories(req);
  m.installVolumeBoosterFactories(req);
  assert.deepEqual(m.volumeBoosterReport(),{slider:'installed',sync:'installed'});
  assert.equal(req.m[3],other);
  const {i:Slider}=run(req,1);
  assert.equal(m.boostSlider(Slider),m.boostSlider(Slider),'one wrapper per component, so React never remounts it');
  m.setVolumeBoost(false);
  assert.equal(Slider(userSlider).maxValue,200);
  m.setVolumeBoost(true,()=>undefined);
  assert.equal(Slider(userSlider).maxValue,m.BOOSTED_MAX);
  assert.equal(Slider(outputSlider).maxValue,200,'output volume keeps Discord limit');
  assert.equal(Slider({maxValue:100,onChange:userSlider.onChange}).maxValue,100,'soundboard volume untouched');
  m.setVolumeBoost(false);
});

test('caps the synced value and keeps boosted local volumes from being overwritten',()=>{
  const req={m:{2:syncFactory},c:{}};
  m.installVolumeBoosterFactories(req);
  const {gq,rQ,tM}=run(req,2);
  const local={'default:7':398,'default:8':150};
  m.setVolumeBoost(true,(user,ctx)=>local[`${ctx}:${user}`]);
  gq('default','7',{volume:398});
  gq('default','8',{volume:150});
  const sent={};rQ((ctx,user,patch)=>{sent[`${ctx}:${user}`]=patch.volume;});
  assert.deepEqual(sent,{'default:7':200,'default:8':150});
  // Nothing pending now: a boosted user still reads as pending, a normal one does not.
  assert.ok(tM('default','7'));
  assert.equal(tM('default','8'),undefined);
  m.setVolumeBoost(false);
  assert.equal(tM('default','7'),undefined);
  gq('default','7',{volume:398});
  rQ((ctx,user,patch)=>{assert.equal(patch.volume,398,'native behavior while disabled');});
});

test('leaves already-executed modules alone',()=>{
  const req={m:{9:sliderFactory},c:{9:{exports:{}}}};
  m.installVolumeBoosterFactories(req);
  assert.equal(req.m[9],sliderFactory);
  assert.equal(m.volumeBoosterReport().slider,'late');
});

test('capSyncedVolume passes other patches through',()=>{
  const muted={muted:true};
  assert.equal(m.capSyncedVolume(muted),muted);
  assert.deepEqual(m.capSyncedVolume({volume:250,muted:false}),{volume:200,muted:false});
});
