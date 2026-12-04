import {CORE_PLUGIN_IDS} from '../../../security/corePlugins';
import {settings} from '../settings';
import {setPluginEnabled} from './bulk';
import {list} from './manager';

/**
 * Shareable plugin preferences. Default-deny: a key is exported or imported only
 * when it is listed here. Never add account data, ids, message/note content,
 * history, personal lists, free text the user wrote, or anything outside
 * `plugins.<id>.data.*` (security modes, integrity, update and UI state live
 * elsewhere and are therefore unreachable from this file format).
 */
type Rule='bool'|{num:readonly [number,number]}|{oneOf:readonly string[]}|{text:number};
const B='bool' as const,num=(min:number,max:number):Rule=>({num:[min,max]}),oneOf=(...values:string[]):Rule=>({oneOf:values}),key:Rule={text:40};
const bools=(...keys:string[]):Record<string,Rule>=>Object.fromEntries(keys.map(k=>[k,B]));
const MODIFIER=oneOf('alt','shift','ctrl','meta','none');
export const SHAREABLE:Readonly<Record<string,Readonly<Record<string,Rule>>>>={
 'hide-typing':{easyChange:B,typingMode:oneOf('hide','always','default')},
 'mark-all-as-read':bools('alwaysRead'),
 'session-restore':bools('dontAsk'),
 'message-logger':{...bools('ignoreBots','ignoreSelf','onlyOpened','ultimate'),limit:num(0,100000)},
 'image-zoom':{
  ...bools('hover','avatars','highResolution','smooth','pan','zoomEnabled','resizeEnabled','pixelPerfect','gifControls','gifAutoplay','gifLoop','protectTyping'),
  hoverDelay:num(0,3000),closeDelay:num(0,2000),zoomStep:num(0.05,1),maxZoom:num(1,64),resizeStep:num(10,160),gifSpeed:num(0.25,4),gifMaxMB:num(1,64),gifMaxMP:num(1,32),
  zoomModifier:MODIFIER,resizeModifier:MODIFIER,pauseKey:key,previousKey:key,nextKey:key,pixelKey:key,resetKey:key,closeKey:key,
 },
 'smart-upload':{...bools('images','videos','audio'),maxHeight:num(144,4320)},
 'show-badges':{memberList:B,size:num(8,64)},
 'platform-indicators':bools('messages','memberList','dms','friends','profiles','activityPlatforms'),
 'spotify-controls':{...bools('island','hover','animation','cover','equalizer','restart'),speed:num(0.5,2)},
 'long-messages':{...bools('numbers','confirmLarge'),maxParts:num(2,30)},
 'link-cleaner':bools('notify'),
 'fake-voice':bools('fakeMute','fakeDeafen'),
 'afk-reply':bools('mentions'),
 'relationship-notifier':{
  ...bools('friends','requests','groups','servers','members','history','backup','offline','notifyFriendAdded','notifyFriendRemoved','notifyRequestReceived','notifyIncomingRequestEnded','notifyOutgoingRequestEnded','notifyGroupRemoved','notifyServerRemoved','notifyMemberAdded','notifyMemberRemoved','notifySelf','notifyOffline'),
  duration:num(4,60),
 },
 'notification-island':{
  ...bools('mention','dm','reply','keyword','voiceJoin','voiceLeave','stream','call','update','sp','badge','pluginError','friendSyncord','silent','keywordMuted'),
  duration:num(3,30),voiceMode:oneOf('friends','selected'),historyMode:oneOf('session','persistent'),
 },
};

export const SHARE_FORMAT='syncord-plugin-settings';
export const SHARE_MAX_BYTES=64*1024;
const ID=/^[a-z][a-z0-9-]{0,63}$/;
const own=(o:object,k:string):boolean=>Object.prototype.hasOwnProperty.call(o,k);
const plain=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const dataKey=(id:string,k:string):string=>`plugins.${id}.data.${k}`;
// Core plugins survive Safe Mode/Lockdown; a shared file must not switch them off.
const enabledShareable=(id:string):boolean=>ID.test(id)&&!(CORE_PLUGIN_IDS as readonly string[]).includes(id);
const shareable=(id:string):boolean=>enabledShareable(id)||own(SHAREABLE,id);

export function valid(rule:Rule,value:unknown):boolean {
 if(rule==='bool')return typeof value==='boolean';
 if('num' in rule)return typeof value==='number'&&Number.isFinite(value)&&value>=rule.num[0]&&value<=rule.num[1];
 if('oneOf' in rule)return typeof value==='string'&&rule.oneOf.includes(value);
 return typeof value==='string'&&value.length<=rule.text&&!/[\x00-\x1f]/.test(value);
}

export type ShareFile={format:typeof SHARE_FORMAT;version:1;plugins:Record<string,{enabled?:boolean;settings?:Record<string,unknown>}>};

/** Only listed keys with a stored, valid value are written; core plugins' on/off state is not shared. */
export function exportPluginSettings():ShareFile {
 const stored=settings.getAll(),plugins:ShareFile['plugins']={};
 for(const p of list()){
  if(!shareable(p.id))continue;
  const entry:{enabled?:boolean;settings?:Record<string,unknown>}={};
  if(enabledShareable(p.id))entry.enabled=p.enabled;
  const rules=own(SHAREABLE,p.id)?SHAREABLE[p.id]!:{};
  for(const [k,rule] of Object.entries(rules)){
   const full=dataKey(p.id,k);
   if(own(stored,full)&&valid(rule,stored[full]))(entry.settings??={})[k]=stored[full];
  }
  if(entry.enabled!==undefined||entry.settings)plugins[p.id]=entry;
 }
 return {format:SHARE_FORMAT,version:1,plugins};
}

export type ShareChange={plugin:string;name:string;key:string;from:unknown;to:unknown};
export type SharePlan={changes:ShareChange[];skipped:number};

/** Parses and validates untrusted text. Throws on a malformed file; skips unknown plugins, keys and bad values. */
export function planPluginSettingsImport(text:string):SharePlan {
 if(typeof text!=='string'||new TextEncoder().encode(text).length>SHARE_MAX_BYTES)throw Error('too-large');
 let raw:unknown;
 try{raw=JSON.parse(text);}catch{throw Error('invalid');}
 if(!plain(raw)||raw.format!==SHARE_FORMAT||raw.version!==1||!plain(raw.plugins))throw Error('invalid');
 const installed=new Map(list().map(p=>[p.id,p]));
 const changes:ShareChange[]=[];let skipped=0;
 for(const [id,entry] of Object.entries(raw.plugins)){
  const p=installed.get(id);
  if(!p||!shareable(id)||!plain(entry)){skipped++;continue;}
  for(const field of Object.keys(entry))if(field!=='enabled'&&field!=='settings')skipped++;
  if(own(entry,'enabled')){
   if(!enabledShareable(id)||typeof entry.enabled!=='boolean')skipped++;
   else if(entry.enabled!==p.enabled)changes.push({plugin:id,name:p.name,key:'enabled',from:p.enabled,to:entry.enabled});
  }
  if(!own(entry,'settings'))continue;
  if(!plain(entry.settings)){skipped++;continue;}
  const rules=own(SHAREABLE,id)?SHAREABLE[id]!:{};
  for(const [k,value] of Object.entries(entry.settings)){
   if(!own(rules,k)||!valid(rules[k]!,value)){skipped++;continue;}
   const current=settings.get(dataKey(id,k));
   if(current!==value)changes.push({plugin:id,name:p.name,key:k,from:current,to:value});
  }
 }
 return {changes,skipped};
}

/** Applies a confirmed plan. Setting writes go through the normal settings store; on/off goes through the plugin manager, so Safe Mode and Lockdown still refuse blocked plugins. */
export async function applyPluginSettingsImport(plan:SharePlan):Promise<{incomplete:string[]}> {
 const incomplete:string[]=[];
 for(const c of plan.changes){
  if(c.key==='enabled'||!own(SHAREABLE,c.plugin)||!own(SHAREABLE[c.plugin]!,c.key)||!valid(SHAREABLE[c.plugin]![c.key]!,c.to))continue;
  settings.set(dataKey(c.plugin,c.key),c.to);
 }
 for(const c of plan.changes){
  if(c.key!=='enabled'||!enabledShareable(c.plugin)||typeof c.to!=='boolean')continue;
  try{await setPluginEnabled(c.plugin,c.to);}catch{incomplete.push(c.plugin);continue;}
  if(list().find(p=>p.id===c.plugin)?.enabled!==c.to)incomplete.push(c.plugin);
 }
 await settings.flush();
 return {incomplete};
}
