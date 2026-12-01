// Double-Click Reply / Edit decisions and the Emoji Downloader's ZIP writer.
// Usage: node --test scripts/tests/quick-actions.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {build} from 'esbuild';
const load=async entry=>{const out=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'neutral',write:false,logLevel:'silent'});return import('data:text/javascript,'+encodeURIComponent(out.outputFiles[0].text));};
const {decide,rowIds}=await load('src/renderer/plugins/doubleClickActions/decide.ts');
const {zip,crc32,uniqueName}=await load('src/renderer/plugins/emojiDownloader/zip.ts');

test('double click edits your own text and replies to everyone else',()=>{
  const base={own:false,type:0,flags:0,deleted:false,pending:false};
  assert.equal(decide({...base,own:true}),'edit');
  assert.equal(decide({...base,own:true,type:19}),'edit');
  assert.equal(decide(base),'reply');
  assert.equal(decide({...base,type:20}),'reply');
  assert.equal(decide({...base,type:7}),undefined,'join message');
  assert.equal(decide({...base,own:true,type:20}),undefined,'own slash command result is not editable');
  assert.equal(decide({...base,deleted:true}),undefined);
  assert.equal(decide({...base,own:true,pending:true}),undefined);
  assert.equal(decide({...base,flags:64}),undefined,'ephemeral');
  assert.deepEqual(rowIds('chat-messages-123-456'),{channelId:'123',messageId:'456'});
  assert.equal(rowIds('chat-messages-123'),undefined);
});

test('zip is a valid archive with the exact bytes and names',()=>{
  assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926);
  const taken=new Set();
  const names=[uniqueName('kedi','png',taken),uniqueName('Kedi','png',taken),uniqueName('../a:b','gif',taken),uniqueName('','png',taken)];
  assert.deepEqual(names,['kedi.png','Kedi_2.png','_a_b.gif','file.png']);
  const files={'emojis/kedi.png':new Uint8Array([1,2,3,255]),'stickers/seker.json':new TextEncoder().encode('{"a":1}')};
  const dir=mkdtempSync(join(tmpdir(),'zip-'));
  try{
    writeFileSync(join(dir,'t.zip'),zip(Object.entries(files).map(([name,data])=>({name,data}))));
    execFileSync('unzip',['-q','t.zip','-d','out'],{cwd:dir});
    for(const [name,data] of Object.entries(files))assert.deepEqual(new Uint8Array(readFileSync(join(dir,'out',name))),data);
  }finally{rmSync(dir,{recursive:true,force:true});}
  // Non-ASCII names are stored as UTF-8 with the UTF-8 flag (bit 11) set, which Windows and macOS read.
  const bytes=zip([{name:'şeker.png',data:new Uint8Array([7])}]);
  assert.equal(new DataView(bytes.buffer).getUint16(6,true),0x0800);
  assert.equal(new TextDecoder().decode(bytes.subarray(30,30+'şeker.png'.length+1)),'şeker.png');
});
