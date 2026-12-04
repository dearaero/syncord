import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
const dir=mkdtempSync(tmpdir()+'/syncord-settings-share-');
await build({stdin:{resolveDir:process.cwd(),contents:`export * from './src/renderer/api/plugin/settingsShare';export * from './src/renderer/api/plugin/manager';export {settings} from './src/renderer/api/settings';`},bundle:true,format:'esm',platform:'browser',outfile:dir+'/fixture.mjs',logLevel:'silent'});
test.after(()=>rmSync(dir,{recursive:true,force:true}));let serial=0;
const SENSITIVE={
 'plugins.message-logger.data.ignoreUsers':'123456789012345678','plugins.message-logger.data.ignoreChannels':'223456789012345678','plugins.message-logger.data.ignoreGuilds':'323456789012345678',
 'plugins.notification-island.data.voiceUsers':'["423456789012345678"]','plugins.notification-island.data.keywords':'myname','plugins.notification-island.data.history':'[{"text":"secret"}]','plugins.notification-island.data.knownSyncord':'["5"]',
 'plugins.afk-reply.data.message':'personal text','plugins.dynamic-status.data.rotate':'status','plugins.link-cleaner.data.extra':'x','plugins.notes.data.documents':'[{"content":"note-body-text"}]',
 'plugins.user-follow.data.followed':'["623456789012345678"]','plugins.message-logger.data.logs':'[{"content":"deleted"}]',
 'security.mode':'lockdown','safeMode':true,'integrity.signature':'abc','token':'mfa.secret','ui.locale':'tr',
};
const PLUGINS=['hide-typing','image-zoom','message-logger','notification-island','afk-reply','dynamic-status','link-cleaner','notes','user-follow','show-badges'];
async function fixture(saved={}){
 let persisted={'pluginDefaults.off':false,...structuredClone(saved)};
 globalThis.window={SyncordNative:{getSettings:async()=>structuredClone(persisted),setSettings:async value=>{persisted=structuredClone(value);}}};
 const api=await import(pathToFileURL(dir+'/fixture.mjs').href+'?v='+ ++serial);await api.settings.init();
 const starts=new Map();
 for(const id of PLUGINS)api.definePlugin({id,name:'Name '+id,permissions:{},enabledByDefault:false,start(){starts.set(id,(starts.get(id)??0)+1);}});
 await api.startAll();
 return {api,starts,persisted:()=>persisted};
}
const file=plugins=>JSON.stringify({format:'syncord-plugin-settings',version:1,plugins});

test('export: only allow-listed preferences and non-core on/off states; no ids, lists, content or security values',async()=>{
 const f=await fixture({...SENSITIVE,'plugins.hide-typing.enabled':true,'plugins.hide-typing.data.typingMode':'always','plugins.image-zoom.data.maxZoom':32,'plugins.image-zoom.data.hover':'yes','plugins.message-logger.data.limit':500,'plugins.message-logger.enabled':false});
 const out=f.api.exportPluginSettings(),text=JSON.stringify(out);
 assert.equal(out.format,'syncord-plugin-settings');assert.equal(out.version,1);
 assert.deepEqual(out.plugins['hide-typing'],{enabled:true,settings:{typingMode:'always'}});
 assert.deepEqual(out.plugins['image-zoom'],{enabled:false,settings:{maxZoom:32}},'wrong-typed stored values are not exported');
 assert.deepEqual(out.plugins['message-logger'],{settings:{limit:500}},'core plugin on/off is never exported');
 for(const value of ['123456789012345678','223456789012345678','323456789012345678','423456789012345678','623456789012345678','myname','secret','personal text','note-body-text','deleted','lockdown','abc','mfa.secret','"tr"','ignoreUsers','voiceUsers','keywords','knownSyncord','followed','logs','documents'])assert(!text.includes(value),'leaked '+value);
 assert.deepEqual(Object.keys(out.plugins['notification-island']??{}),['enabled']);
 await f.api.stopAll();
});

test('import: malformed, oversized and hostile files are refused or skipped without touching anything',async()=>{
 const f=await fixture(SENSITIVE),before=JSON.stringify(f.api.settings.getAll());
 for(const bad of ['','not json','[]','null','{"format":"other","version":1,"plugins":{}}','{"format":"syncord-plugin-settings","version":2,"plugins":{}}','{"format":"syncord-plugin-settings","version":1,"plugins":[]}'])assert.throws(()=>f.api.planPluginSettingsImport(bad),/invalid/);
 assert.throws(()=>f.api.planPluginSettingsImport(file({'hide-typing':{settings:{typingMode:'x'.repeat(70000)}}})),/too-large/);
 const plan=f.api.planPluginSettingsImport(file({
  'unknown-plugin':{enabled:true},'__proto__':{enabled:true},'message-logger':{enabled:false,settings:{ignoreUsers:'999',limit:-5,logs:'[]'}},
  'notification-island':{settings:{voiceUsers:'["1"]',keywords:'x',duration:'10',voiceMode:'everyone',history:'[]'}},
  'hide-typing':{enabled:'yes',settings:{typingMode:'invisible',easyChange:1,constructor:true},extra:{}},
  'image-zoom':{settings:{maxZoom:1e9,hoverDelay:Number.NaN,pauseKey:'a\u0000b',zoomModifier:'super'}},
  'afk-reply':{settings:{message:'hijack'}},'notes':{settings:{documents:'[]'}},'user-follow':{settings:{followed:'["1"]'}},
 }));
 assert.deepEqual(plan.changes,[]);assert(plan.skipped>=20,'skipped '+plan.skipped);
 await f.api.applyPluginSettingsImport(plan);
 assert.equal(JSON.stringify(f.api.settings.getAll()),before);
 // A forged plan object cannot write outside the allow-list either.
 await f.api.applyPluginSettingsImport({changes:[{plugin:'message-logger',name:'x',key:'ignoreUsers',from:'',to:'1'},{plugin:'x',name:'x',key:'enabled',to:true},{plugin:'message-logger',name:'x',key:'enabled',to:false},{plugin:'image-zoom',name:'x',key:'maxZoom',to:999}],skipped:0});
 assert.equal(f.api.settings.get('plugins.message-logger.data.ignoreUsers'),'123456789012345678');assert.equal(f.api.settings.get('plugins.image-zoom.data.maxZoom'),undefined);
 assert.equal(f.api.settings.get('security.mode'),'lockdown');
 await f.api.stopAll();
});

test('import: a valid file shows a reviewable plan, applies exactly, starts/stops plugins through the manager and round-trips',async()=>{
 const sender=await fixture({'plugins.hide-typing.enabled':true,'plugins.hide-typing.data.typingMode':'always','plugins.image-zoom.data.maxZoom':32,'plugins.image-zoom.data.zoomModifier':'ctrl','plugins.message-logger.data.limit':0,'plugins.show-badges.data.size':20,...SENSITIVE});
 const text=JSON.stringify(sender.api.exportPluginSettings());await sender.api.stopAll();
 const f=await fixture({'plugins.image-zoom.enabled':true,'plugins.message-logger.data.ignoreUsers':'777'});
 const plan=f.api.planPluginSettingsImport(text);
 const summary=plan.changes.map(c=>`${c.plugin}.${c.key}=${JSON.stringify(c.to)}`).sort();
 assert.deepEqual(summary,['hide-typing.enabled=true','hide-typing.typingMode="always"','image-zoom.enabled=false','image-zoom.maxZoom=32','image-zoom.zoomModifier="ctrl"','message-logger.limit=0','show-badges.size=20']);
 assert.equal(plan.changes.find(c=>c.key==='enabled'&&c.plugin==='hide-typing').name,'Name hide-typing');
 assert.equal(f.api.settings.get('plugins.hide-typing.data.typingMode'),undefined,'planning writes nothing');
 assert.deepEqual(await f.api.applyPluginSettingsImport(plan),{incomplete:[]});
 assert.equal(f.api.get('hide-typing').enabled,true);assert.equal(f.api.get('hide-typing').started,true);assert.equal(f.api.get('image-zoom').started,false);
 assert.equal(f.persisted()['plugins.hide-typing.data.typingMode'],'always');assert.equal(f.persisted()['plugins.image-zoom.data.maxZoom'],32);
 assert.equal(f.persisted()['plugins.message-logger.data.ignoreUsers'],'777','personal values on the receiving side are kept');
 assert.equal(f.persisted()['security.mode'],undefined);
 assert.deepEqual(f.api.planPluginSettingsImport(text).changes,[],'second import is a no-op');
 await f.api.stopAll();
});

test('import: Safe Mode still refuses to start blocked plugins and reports them',async()=>{
 const f=await fixture();f.api.setSafeMode(true);
 const result=await f.api.applyPluginSettingsImport(f.api.planPluginSettingsImport(file({'hide-typing':{enabled:true}})));
 assert.deepEqual(result.incomplete,['hide-typing']);assert.equal(f.starts.get('hide-typing'),undefined);
});

test('allow-list names real built-in plugin ids and keys',async()=>{
 const {readFileSync,readdirSync}=await import('node:fs');
 const source=readdirSync('src/renderer/plugins',{recursive:true}).filter(f=>f.endsWith('.ts')).map(f=>readFileSync('src/renderer/plugins/'+f,'utf8')).join('\n')+readFileSync('src/renderer/ui/settingsPanel.ts','utf8');
 const {SHAREABLE}=(await fixture()).api;
 for(const [id,rules] of Object.entries(SHAREABLE)){
  assert.match(source,new RegExp(`["'\`]${id}["'\`.]`),'unknown plugin id '+id);
  for(const key of Object.keys(rules))assert.match(source,new RegExp(`\\b${key}\\b`),`unknown key ${id}.${key}`);
 }
});
