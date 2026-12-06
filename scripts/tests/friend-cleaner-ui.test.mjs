// Friend List Cleaner UI: the removal keeps going after its window closes, the
// reopened window shows it and can stop it, and disabling the plugin ends it.
// Usage: node --test scripts/tests/friend-cleaner-ui.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtempSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
const root=process.cwd(),electron=['Electron.app/Contents/MacOS/Electron','electron.exe','electron'].map(n=>path.join(root,'node_modules/electron/dist',n)).find(existsSync);
function setup(){
 window.calls=[];window.notices=[];window.disposers=[];window.hold=false;window.limited=new Set();
 window.friendIds=new Set();
 window.reset=ids=>{friendIds=new Set(ids);calls.length=0;notices.length=0;limited.clear();};
 // Discord's unfriend action: optional 429 on a first attempt, optional hold to keep a request in flight.
 const actions={addRelationship(){},async removeRelationship(id){calls.push({id,at:performance.now()});if(limited.has(id)){limited.delete(id);throw {status:429,body:{retry_after:0.2}};}if(hold)await new Promise(r=>window.release=r);friendIds.delete(id);}};
 window.Syncord={webpack:{findByProps:(...props)=>props.includes('removeRelationship')?actions:undefined,findByStoreName:()=>undefined},common:{stores:{
  RelationshipStore:{getFriendIDs:()=>[...friendIds],getRelationshipType:id=>friendIds.has(id)?1:0},
  UserStore:{getUser:id=>({id,username:'user'+id.slice(-1),globalName:null})}}}};
 window.ctx={css:{inject(css){const s=document.createElement('style');s.textContent=css;document.head.append(s);disposers.push(()=>s.remove());}},log:{warn(){},info(){}},disposable:fn=>disposers.push(fn)};
 history.replaceState(null,'','/channels/@me');
}
async function checks(){
 const wait=ms=>new Promise(r=>setTimeout(r,ms)),until=async(fn,what)=>{for(let i=0;i<300;i++){if(fn())return;await wait(10);}throw new Error('timed out: '+what);};const r={};
 const ids=['100000000000000001','100000000000000002','100000000000000003'];
 const button=()=>document.getElementById('Syncord-friend-cleaner-button'),dialog=()=>document.querySelector('.sy-bulk'),q=s=>dialog()?.querySelector(s);
 const begin=async()=>{button().click();await until(()=>dialog(),'dialog');q('.sy-bulk-btn.primary').click();await until(()=>q('.sy-bulk-btn.danger'),'confirm');q('.sy-bulk-btn.danger').click();await until(()=>q('.sy-bulk-btn.secondary')?.textContent==='Stop','progress view');};
 await until(()=>button(),'button');
 r.buttonPlaced=button().previousElementSibling?.getAttribute('role')==='tablist';

 // 1. Close the window right away: removal goes on, the 429 is waited out, a toast reports the result.
 reset(ids);limited.add(ids[1]);
 await begin();
 q('.sy-bulk-x').click();
 r.closedWhileRunning=!dialog();
 await until(()=>notices.length,'done toast');
 const second=calls.filter(c=>c.id===ids[1]);
 r.allRemoved=friendIds.size===0&&calls.length===4;
 r.rateLimitRetried=second.length===2&&second[1].at-second[0].at>=190;
 r.noFixedGap=calls[1].at-calls[0].at<150&&calls[3].at-calls[2].at<150;
 r.doneToast=notices.length===1&&notices[0].type==='success'&&/3/.test(notices[0].text);

 // 2. Reopen from the Friends page during a run: progress and Stop are there.
 reset(ids);hold=true;
 await begin();
 q('.sy-bulk-x').click();
 button().click();
 await until(()=>dialog(),'reopened');
 const stop=q('.sy-bulk-btn.secondary');
 r.reopenedShowsProgress=!!q('.sy-fc-intro')&&/1\/3/.test(q('.sy-bulk-status').textContent)&&!stop.disabled;
 stop.click();
 r.stopDisabled=stop.disabled;
 hold=false;release();
 await until(()=>notices.length,'stopped toast');
 r.stoppedAfterInFlight=calls.length===1&&friendIds.size===2&&notices[0].type!=='success'&&!dialog();

 // 3. Disable the plugin mid-run: nothing else is removed, no toast, nothing left in the page.
 reset(ids);hold=true;
 await begin();
 q('.sy-bulk-x').click();
 for(const fn of disposers.splice(0))fn();
 hold=false;release();
 await wait(400);
 r.disposeStopsJob=calls.length===1&&friendIds.size===2&&notices.length===0;
 r.disposeCleansPage=!button()&&!dialog()&&!document.querySelector('style');
 return r;
}
function driver(dir,checks){const {app,BrowserWindow,protocol}=require('electron');const path=require('node:path'),fs=require('node:fs');protocol.registerSchemesAsPrivileged([{scheme:'fixture',privileges:{standard:true,secure:true}}]);app.disableHardwareAcceleration();app.setPath('userData',path.join(dir,'profile'));app.whenReady().then(async()=>{protocol.handle('fixture',req=>{const name=new URL(req.url).pathname.endsWith('.js')?'fixture.js':'index.html';return new Response(fs.readFileSync(path.join(dir,name)),{headers:{'content-type':name.endsWith('.js')?'text/javascript':'text/html'}});});const w=new BrowserWindow({show:false,width:600,height:740,webPreferences:{backgroundThrottling:false}});try{await w.loadURL('fixture://app/index.html');const result=await w.webContents.executeJavaScript('('+checks+')()');console.log('FRIEND_CLEANER_UI:'+JSON.stringify(result));w.destroy();app.exit(0);}catch(e){console.error(e.stack);app.exit(1);}});}
test('Friend List Cleaner UI: background run after close, reopen with Stop, done toast, disposal',{skip:!electron&&'Electron missing',timeout:30000},async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'syncord-friend-cleaner-ui-'));
 try{
  await build({stdin:{resolveDir:root,loader:'ts',contents:"import {FriendCleanerPlugin} from './src/renderer/plugins/friendCleaner'; FriendCleanerPlugin.start(window.ctx);"},bundle:true,platform:'browser',format:'iife',outfile:path.join(dir,'fixture.js'),logLevel:'warning',plugins:[{name:'fixture',setup(b){
   b.onResolve({filter:/api\/plugin$/},()=>({path:'plugin',namespace:'fixture'}));b.onResolve({filter:/ui\/toast$/},()=>({path:'toast',namespace:'fixture'}));
   b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:a.path==='plugin'?'export const definePlugin=p=>p;':'export const ToastType={MESSAGE:"message",SUCCESS:"success",FAILURE:"failure"};export const showToast=(text,options)=>window.notices.push({text,...options});'}));
  }}]});
  writeFileSync(path.join(dir,'index.html'),`<!doctype html><html><head></head><body><main><div role="tablist"><div role="tab">Online</div><div role="tab">All</div></div></main><script>(${setup.toString()})();</script><script src="/fixture.js"></script></body></html>`);
  writeFileSync(path.join(dir,'main.cjs'),`(${driver.toString()})(${JSON.stringify(dir)},${JSON.stringify(checks.toString())});`);
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
  const run=spawnSync(electron,[path.join(dir,'main.cjs')],{env,encoding:'utf8',timeout:25000});assert.equal(run.status,0,`${run.error??''}\n${run.stdout}\n${run.stderr}`);
  const line=run.stdout.split('\n').find(l=>l.startsWith('FRIEND_CLEANER_UI:'));assert.ok(line,run.stdout);const result=JSON.parse(line.slice('FRIEND_CLEANER_UI:'.length));
  for(const [key,value] of Object.entries(result))assert.equal(value,true,key);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
