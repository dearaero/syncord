// Message Translator: language mapping, the pinned model contract and the bundled worker.
// Usage: node --test scripts/tests/message-translator.test.mjs
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {build} from 'esbuild';
import {bundleWorker} from '../lib/workerBundle.mjs';
const load=async entry=>{const out=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'neutral',write:false,logLevel:'silent'});return import('data:text/javascript,'+encodeURIComponent(out.outputFiles[0].text));};
const lang=await load('src/renderer/plugins/messageTranslator/languages.ts');
const contract=await load('src/shared/translator.ts');
const {detect}=await load('src/renderer/plugins/messageTranslator/detect.ts');

test('languages map Discord locales onto the model',()=>{
  assert.equal(lang.localeToM2m('tr'),'tr');
  assert.equal(lang.localeToM2m('en-US'),'en');
  assert.equal(lang.localeToM2m('zh-CN'),'zh');
  assert.equal(lang.localeToM2m('pt-BR'),'pt');
  assert.equal(lang.localeToM2m('nb'),'no');
  assert.equal(lang.localeToM2m('tlh'),'en','unknown falls back to English');
  assert.equal(lang.M2M_LANGUAGES.length,100);
});

test('detection never picks the target and prefers the user\'s languages on short text',()=>{
  // The reported bug: a short Turkish draft read as German/Portuguese, then "translated" into English.
  assert.equal(detect('Naber dostum','en',['tr','en']).from,'tr');
  assert.equal(detect('bugün akşam oyun oynayalım mı','en',[]).from,'tr');
  assert.equal(detect('hey whats up bro','tr',['tr']).from,'en');
  assert.equal(detect('Wie geht es dir?','tr',['tr']).from,'de','a clear foreign guess beats the hint');
  assert.notEqual(detect('Naber dostum','en',[]).from,'en');
  const same=detect('I will be there in five minutes','en',['tr']);
  assert.equal(same.from,'en','text already in the target language is left as is');
});

test('the contract addresses files by index and offset only',()=>{
  const {TRANSLATOR_FILES,translatorFileIndex,translatorOffset}=contract;
  assert.equal(translatorFileIndex(0),0);
  for(const bad of [-1,TRANSLATOR_FILES.length,1.5,'0',null])assert.throws(()=>translatorFileIndex(bad));
  assert.equal(translatorOffset(0,0),0);
  assert.throws(()=>translatorOffset(TRANSLATOR_FILES[0].size,0),'offset past the end');
  assert.throws(()=>translatorOffset(-1,0));
  for(const file of TRANSLATOR_FILES){
    assert.match(file.sha256,/^[a-f0-9]{64}$/);
    assert.equal(file.parts.reduce((sum,[, size])=>sum+size,0),file.size,file.name);
    for(const [name,,sha] of file.parts){assert.match(name,/^f\d{1,2}p\d{1,2}\.bin$/);assert.match(sha,/^[a-f0-9]{64}$/);}
  }
});

test('the pinned WASM is the ONNX Runtime build bundled into the worker',()=>{
  const wasm=contract.TRANSLATOR_FILES.find(file=>file.name==='ort-wasm-simd-threaded.wasm');
  const transformers=fs.realpathSync('node_modules/@huggingface/transformers');
  const local=fs.readFileSync(path.join(transformers,'..','..','onnxruntime-web','dist','ort-wasm-simd-threaded.wasm'));
  assert.equal(crypto.createHash('sha256').update(local).digest('hex'),wasm.sha256,'onnxruntime-web changed: re-upload the WASM part and update src/shared/translator.ts');
});

test('the worker bundle embeds the runtime and asks nothing from a CDN at load',async()=>{
  const source=await bundleWorker('src/renderer/plugins/messageTranslator/translatorWorker.ts');
  assert.ok(source.length<4_000_000,'worker stays small (runtime + language-detector n-grams); the model and WASM arrive as bytes');
  assert.doesNotMatch(source,/ort-wasm-simd-threaded\.jsep\.mjs"\s*\)/,'no separate factory import');
  const worker=fs.readFileSync('src/renderer/plugins/messageTranslator/translatorWorker.ts','utf8');
  assert.match(worker,/allowRemoteModels = false/);
  assert.match(worker,/wasmPaths = undefined/);
});
