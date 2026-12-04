import {css} from '../api/css';
import {applyBulkPlugins,hasPreviousPluginState,onPluginOperationChange,pluginOperationBusy,pluginsNeedRestart} from '../api/plugin/bulk';
import {applyPluginSettingsImport,exportPluginSettings,planPluginSettingsImport,SHARE_MAX_BYTES,type SharePlan} from '../api/plugin/settingsShare';
import {messageHtml,onLocaleChange,setLocalizedHtml,setLocalizedText,t} from '../i18n';
import {bindTooltip,hideTooltip} from './tooltip';

export function mountPluginBulkActions(host:HTMLElement,root:HTMLElement,onApplied:()=>void):{refresh:()=>void;dispose:()=>void}{
 const offStyle=css.inject('plugin-bulk-actions',`
 #Syncord-settings-root .dion-plugin-bulk{margin-bottom:18px;display:grid;gap:9px}
 #Syncord-settings-root .dion-plugin-bulk[hidden]{display:none!important}
 #Syncord-settings-root .dion-plugin-bulk-actions{display:flex;flex-wrap:wrap;gap:8px}
 #Syncord-settings-root .dion-plugin-bulk button{min-height:36px;padding:8px 12px;border:1px solid var(--background-modifier-accent,rgba(128,128,128,.2));border-radius:9px;background:var(--background-secondary,#25262d);color:var(--text-normal,#eee);font:600 12px var(--font-primary,system-ui);cursor:pointer;transition:background-color 160ms ease,border-color 160ms ease}
 #Syncord-settings-root .dion-plugin-bulk button:hover:not(:disabled){background:var(--background-modifier-hover,rgba(128,128,128,.16))}
 #Syncord-settings-root .dion-plugin-bulk button:active:not(:disabled){background:var(--background-modifier-active,rgba(128,128,128,.22))}
 #Syncord-settings-root .dion-plugin-bulk button:focus-visible{outline:2px solid var(--brand-500,#5865f2);outline-offset:3px}
 #Syncord-settings-root .dion-plugin-bulk button:disabled{opacity:.45;cursor:default}
 #Syncord-settings-root .dion-plugin-bulk p{margin:0;color:var(--text-muted,#999);font-size:12px;line-height:1.5;overflow-wrap:anywhere}
 #Syncord-settings-root .dion-plugin-bulk [data-bulk-status]:empty,#Syncord-settings-root .dion-plugin-bulk [data-share-status]:empty{display:none}
 #Syncord-settings-root .dion-plugin-share-review{display:grid;gap:8px;padding:10px 12px;border:1px solid var(--background-modifier-accent,rgba(128,128,128,.2));border-radius:9px}
 #Syncord-settings-root .dion-plugin-share-review[hidden]{display:none!important}
 #Syncord-settings-root .dion-plugin-share-review ul{margin:0;padding-inline-start:18px;max-height:220px;overflow:auto;color:var(--text-normal,#eee);font-size:12px;line-height:1.6;overflow-wrap:anywhere}
 @media(prefers-reduced-motion:reduce){#Syncord-settings-root .dion-plugin-bulk button{transition:none}}
 `);
 host.classList.add('dion-plugin-bulk');
 setLocalizedHtml(host,`<div class="dion-plugin-bulk-actions" role="group" aria-describedby="dion-plugin-bulk-hint"><button type="button" data-plugin-bulk="disable">${messageHtml('pluginsBulk.off')}</button><button type="button" data-plugin-bulk="enable">${messageHtml('pluginsBulk.on')}</button><button type="button" data-plugin-bulk="restore">${messageHtml('pluginsBulk.restore')}</button></div><p id="dion-plugin-bulk-hint">${messageHtml('pluginsBulk.hint')}</p><p data-bulk-status role="status" aria-live="polite"></p><div class="dion-plugin-bulk-actions" role="group" aria-describedby="dion-plugin-share-hint"><button type="button" data-plugin-share="export">${messageHtml('settingsShare.export')}</button><button type="button" data-plugin-share="import">${messageHtml('settingsShare.import')}</button><input type="file" accept=".json,application/json" hidden data-plugin-share-file></div><p id="dion-plugin-share-hint">${messageHtml('settingsShare.hint')}</p><div class="dion-plugin-share-review" data-plugin-share-review hidden><p data-share-summary></p><ul data-share-list></ul><p data-share-skipped></p><div class="dion-plugin-bulk-actions"><button type="button" data-plugin-share="apply">${messageHtml('settingsShare.apply')}</button><button type="button" data-plugin-share="cancel">${messageHtml('settingsShare.cancel')}</button></div></div><p data-share-status role="status" aria-live="polite"></p>`);
 let closed=false,wasBusy=pluginOperationBusy(),message='';
 const status=host.querySelector<HTMLElement>('[data-bulk-status]');
 const paint=():void=>{
  if(closed)return;
  const busy=pluginOperationBusy(),finished=wasBusy&&!busy;wasBusy=busy;
  host.setAttribute('aria-busy',String(busy));
  for(const button of host.querySelectorAll<HTMLButtonElement>('button'))button.disabled=busy||(button.dataset.pluginBulk==='restore'&&!hasPreviousPluginState());
  for(const input of root.querySelectorAll<HTMLInputElement>('input[data-dion-plugin]'))input.disabled=busy;
  const key=busy?'pluginsBulk.busy':message==='pluginsBulk.failed'||message==='pluginsBulk.partial'?message:pluginsNeedRestart()?'pluginsBulk.restart':message;
  if(status){if(key)setLocalizedText(status,key);else status.textContent='';}
  if(finished)onApplied();
 };
 const click=(event:Event):void=>{
  const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-plugin-bulk]'):null;
  const action=button?.dataset.pluginBulk;if(!button||button.disabled||!['enable','disable','restore'].includes(action??''))return;
  hideTooltip();message='';
  void applyBulkPlugins(action as 'enable'|'disable'|'restore').then(result=>{message=result.incomplete.length?'pluginsBulk.partial':'pluginsBulk.done';}).catch(()=>{message='pluginsBulk.failed';}).finally(paint);
 };
 const review=host.querySelector<HTMLElement>('[data-plugin-share-review]'),fileInput=host.querySelector<HTMLInputElement>('[data-plugin-share-file]'),shareStatus=host.querySelector<HTMLElement>('[data-share-status]');
 let plan:SharePlan|undefined,downloadTimer:ReturnType<typeof setTimeout>|undefined,downloadUrl:string|undefined;
 const say=(key:string,params:Record<string,number>={}):void=>{if(!shareStatus)return;if(key)setLocalizedText(shareStatus,key,params);else shareStatus.textContent='';};
 const show=(value:unknown,enabled:boolean):string=>enabled?t(value?'settingsShare.on':'settingsShare.off'):typeof value==='boolean'?t(value?'settingsShare.on':'settingsShare.off'):value===undefined?'—':String(value);
 const closeReview=():void=>{plan=undefined;if(review)review.hidden=true;};
 const download=():void=>{
  if(downloadUrl){URL.revokeObjectURL(downloadUrl);clearTimeout(downloadTimer);}
  const url=downloadUrl=URL.createObjectURL(new Blob([JSON.stringify(exportPluginSettings(),null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=`Syncord-plugin-settings-${new Date().toISOString().slice(0,10)}.json`;link.hidden=true;
  document.body.append(link);link.click();link.remove();
  downloadTimer=setTimeout(()=>{URL.revokeObjectURL(url);downloadUrl=undefined;},3000);
  say('settingsShare.exported');
 };
 const pick=async():Promise<void>=>{
  const file=fileInput?.files?.[0];if(fileInput)fileInput.value='';if(!file||closed)return;
  closeReview();
  if(file.size>SHARE_MAX_BYTES){say('settingsShare.tooLarge');return;}
  let next:SharePlan;
  try{next=planPluginSettingsImport(await file.text());}catch(err){if(!closed)say(err instanceof Error&&err.message==='too-large'?'settingsShare.tooLarge':'settingsShare.invalid');return;}
  if(closed)return;
  if(!next.changes.length){say('settingsShare.none');return;}
  plan=next;say('');
  const summary=host.querySelector<HTMLElement>('[data-share-summary]'),items=host.querySelector<HTMLElement>('[data-share-list]'),skipped=host.querySelector<HTMLElement>('[data-share-skipped]');
  if(summary)setLocalizedText(summary,'settingsShare.confirm',{count:next.changes.length});
  // File values are untrusted: rendered as text nodes only.
  items?.replaceChildren(...next.changes.map(c=>{const li=document.createElement('li');li.textContent=`${c.name}${c.key==='enabled'?'':' · '+c.key}: ${show(c.from,c.key==='enabled')} → ${show(c.to,c.key==='enabled')}`;return li;}));
  if(skipped){if(next.skipped)setLocalizedText(skipped,'settingsShare.skipped',{count:next.skipped});else skipped.textContent='';}
  if(review){review.hidden=false;review.querySelector<HTMLButtonElement>('[data-plugin-share="apply"]')?.focus();}
 };
 const share=(event:Event):void=>{
  const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-plugin-share]'):null;
  if(!button||button.disabled)return;hideTooltip();
  const action=button.dataset.pluginShare;
  if(action==='export'){closeReview();download();}
  else if(action==='import'){say('');fileInput?.click();}
  else if(action==='cancel'){closeReview();say('');}
  else if(action==='apply'&&plan){const run=plan;closeReview();void applyPluginSettingsImport(run).then(r=>say(r.incomplete.length?'settingsShare.partial':'settingsShare.done')).catch(()=>say('pluginsBulk.failed')).finally(()=>{paint();onApplied();});}
 };
 const picked=():void=>{void pick();};
 host.addEventListener('click',share);fileInput?.addEventListener('change',picked);
 host.addEventListener('click',click);
 const tooltips=[...host.querySelectorAll<HTMLButtonElement>('button[data-plugin-bulk]')].map(button=>bindTooltip(button,()=>t(button.dataset.pluginBulk==='restore'?'pluginsBulk.hint':button.dataset.pluginBulk==='enable'?'pluginsBulk.on':'pluginsBulk.off'),{position:'bottom'}));
 const off=onPluginOperationChange(paint),locale=onLocaleChange(paint);paint();
 return {refresh:paint,dispose(){closed=true;off();locale();host.removeEventListener('click',click);host.removeEventListener('click',share);fileInput?.removeEventListener('change',picked);if(downloadUrl){clearTimeout(downloadTimer);URL.revokeObjectURL(downloadUrl);}for(const undo of tooltips)undo();offStyle();host.replaceChildren();}};
}
