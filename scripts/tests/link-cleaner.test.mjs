// Link Cleaner: tracking-parameter removal for outgoing messages.
// Usage: node --test scripts/tests/link-cleaner.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
const out=await build({entryPoints:['src/renderer/plugins/linkCleaner/clean.ts'],bundle:true,format:'esm',platform:'neutral',write:false,logLevel:'silent'});
const {cleanUrl,cleanContent,cleanLinks,parseExtra}=await import('data:text/javascript,'+encodeURIComponent(out.outputFiles[0].text));

test('removes tracking params and keeps real ones byte for byte',()=>{
  assert.equal(cleanUrl('https://youtu.be/abc?si=XyZ'),'https://youtu.be/abc');
  assert.equal(cleanUrl('https://www.youtube.com/watch?v=abc&si=1&t=42'),'https://www.youtube.com/watch?v=abc&t=42');
  assert.equal(cleanUrl('https://open.spotify.com/track/1?si=a'),'https://open.spotify.com/track/1');
  assert.equal(cleanUrl('https://x.com/u/status/1?s=20&t=abc'),'https://x.com/u/status/1');
  assert.equal(cleanUrl('https://shop.example/p?id=7&utm_source=fb&UTM_Medium=x&fbclid=1#top'),'https://shop.example/p?id=7#top');
  assert.equal(cleanUrl('https://example.com/a?q=%20b&gclid=1'),'https://example.com/a?q=%20b');
});
test('leaves host-specific params alone elsewhere, and untouched urls identical',()=>{
  assert.equal(cleanUrl('https://example.com/video?t=30&si=1'),'https://example.com/video?t=30&si=1');
  assert.equal(cleanUrl('https://example.com/'),'https://example.com/');
  assert.equal(cleanUrl('https://example.com/?a=1&&b=2'),'https://example.com/?a=1&&b=2');
});
test('cleans every link in a message but not inside code',()=>{
  const msg='bak https://youtu.be/a?si=1 ve <https://a.com/?utm_source=x> `https://b.com/?fbclid=1`\n```\nhttps://c.com/?gclid=1\n```';
  assert.equal(cleanContent(msg),'bak https://youtu.be/a ve <https://a.com/> `https://b.com/?fbclid=1`\n```\nhttps://c.com/?gclid=1\n```');
  assert.equal(cleanContent('no links'),'no links');
});
test('user extra params apply on every host, and cleaned links are counted',()=>{
  const extra=parseExtra(' Ref, source  campaign;bad <x> ');
  assert.deepEqual([...extra],['ref','source']);
  assert.equal(cleanUrl('https://a.com/?ref=x&id=1',extra),'https://a.com/?id=1');
  assert.deepEqual(cleanLinks('https://a.com/?source=x https://b.com/?id=1 https://c.com/?utm_medium=y',extra),{content:'https://a.com/ https://b.com/?id=1 https://c.com/',count:2});
  assert.deepEqual(parseExtra(undefined),new Set());
});
