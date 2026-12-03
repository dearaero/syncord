const NATIVE_SELECTION = ':is([class*="selected_"],[class*="Selected_"],[class*="active_"],[aria-selected="true"],[aria-current="page"],[data-selected="true"],[data-active="true"])';
export const NOTES_CSS = `
.sn-host{position:relative!important}.sn-covered{visibility:hidden!important;pointer-events:none!important}
[data-syncord-notes-nav]{cursor:pointer;background:transparent!important}
[data-syncord-notes-nav] .sn-nav-link,[data-syncord-notes-nav].sn-nav-link{background:transparent!important;border-radius:8px;color:var(--channels-default,var(--interactive-normal,#949ba4))!important}
[data-syncord-notes-nav].sn-nav-selected .sn-nav-link,[data-syncord-notes-nav].sn-nav-selected.sn-nav-link{background:var(--background-modifier-selected,#2a2a30)!important;color:var(--interactive-active,var(--text-normal,#eee))!important;box-shadow:none}
[data-syncord-notes-nav]:not(.sn-nav-selected) .sn-nav-link:hover,[data-syncord-notes-nav].sn-nav-link:not(.sn-nav-selected):hover{background:var(--background-modifier-hover,#242429)!important;color:var(--interactive-hover,var(--text-normal,#eee))!important}
/* Pause native page selection only while the Notes surface owns this navigation. */
[data-syncord-notes-active="true"] ${NATIVE_SELECTION}:not([data-syncord-notes-nav]):not([data-syncord-notes-nav] *),[data-syncord-notes-active="true"] ${NATIVE_SELECTION} a[href]:not([data-syncord-notes-nav]):not([data-syncord-notes-nav] *){background:transparent!important;color:var(--channels-default,var(--interactive-normal,#949ba4))!important}
[data-syncord-notes-active="true"] a[href]:not([data-syncord-notes-nav]):not([data-syncord-notes-nav] *):hover{background:var(--background-modifier-hover,#242429)!important;color:var(--interactive-hover,var(--text-normal,#eee))!important}
[data-syncord-notes-active="true"] ${NATIVE_SELECTION} :is([class*="linkButtonIcon"],[class*="name_"]):not([data-syncord-notes-nav] *){color:inherit!important}
.sn-workspace{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden;container-type:inline-size;background:var(--background-primary,#313338);color:var(--text-normal,#dbdee1);font:16px/1.375 var(--font-primary,"gg sans","Noto Sans",Arial,sans-serif)}
.sn-workspace *{box-sizing:border-box}.sn-workspace [hidden],.sn-workspace[hidden]{display:none!important}
.sn-source,.sn-preview,.sn-title{user-select:text}.sn-workspace button,.sn-workspace input,.sn-workspace select,.sn-workspace textarea{font:inherit;color:inherit}
.sn-workspace button{cursor:pointer;border:0;background:none;padding:0}.sn-workspace button:disabled{opacity:.4;cursor:default}.sn-workspace :focus-visible{outline:2px solid var(--focus-primary,#00a8fc);outline-offset:-2px;border-radius:4px}
.sn-workspace svg{width:20px;height:20px;flex:none;display:block}
.sn-body{position:relative;display:flex;flex:1;min-height:0;min-width:0}
/* Note list: same proportions and tokens as the DM list. */
.sn-sidebar{flex:0 0 240px;display:flex;flex-direction:column;min-height:0;background:var(--background-secondary,#2b2d31);border-inline-end:1px solid var(--border-subtle,var(--background-modifier-accent,#3f4147))}
.sn-search-bar{flex:none;height:48px;display:flex;align-items:center;padding:0 10px;box-shadow:var(--elevation-low,0 1px 0 rgba(4,4,5,.2))}
.sn-search{width:100%;height:28px;border:0;border-radius:4px;padding:0 6px;font-size:14px!important;background:var(--background-tertiary,#1e1f22);color:var(--text-normal,#dbdee1)}.sn-search::placeholder{color:var(--text-muted,#949ba4)}
.sn-section{flex:none;display:flex;align-items:center;justify-content:space-between;padding:18px 8px 4px 18px}
.sn-section-title{margin:0;font-size:12px;font-weight:600;line-height:16px;text-transform:uppercase;letter-spacing:.02em;color:var(--channels-default,#949ba4)}
.sn-section:hover .sn-section-title{color:var(--interactive-hover,#dbdee1)}
.sn-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:4px;color:var(--interactive-normal,#b5bac1)}.sn-icon:hover{color:var(--interactive-hover,#dbdee1)}.sn-icon[aria-pressed=true]{color:var(--interactive-active,#fff)}
.sn-new{width:18px;height:18px}.sn-new svg{width:16px;height:16px}
.sn-list{flex:1;min-height:0;overflow-y:auto;padding:0 8px 8px;scrollbar-width:thin;display:flex;flex-direction:column;gap:2px}
.sn-note-row{display:flex;align-items:center;gap:12px;width:100%;min-height:42px;padding:0 8px!important;border-radius:4px;text-align:start;color:var(--channels-default,#949ba4)!important}
.sn-note-row:hover{background:var(--background-modifier-hover,rgba(78,80,88,.3))!important;color:var(--interactive-hover,#dbdee1)!important}
.sn-note-row[aria-selected=true]{background:var(--background-modifier-selected,rgba(78,80,88,.6))!important;color:var(--interactive-active,#fff)!important}
.sn-note-text{display:flex;flex-direction:column;min-width:0;flex:1}.sn-note-text strong{font-size:16px;font-weight:500;line-height:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sn-note-text small{font-size:12px;line-height:16px;color:var(--text-muted,#949ba4)}
.sn-list-empty{margin:8px;color:var(--text-muted,#949ba4);font-size:14px}
.sn-trash-toggle{flex:none;display:flex;align-items:center;gap:12px;margin:0 8px 8px;height:42px;padding:0 8px!important;border-radius:4px;color:var(--channels-default,#949ba4)!important;font-size:16px;font-weight:500}.sn-trash-toggle:hover{background:var(--background-modifier-hover,rgba(78,80,88,.3))!important;color:var(--interactive-hover,#dbdee1)!important}
.sn-badge{margin-inline-start:auto;min-width:16px;height:16px;padding:0 5px;border-radius:8px;font-size:12px;font-weight:700;line-height:16px;text-align:center;background:var(--background-modifier-accent,#4e5058);color:var(--text-normal,#dbdee1)}
/* Header: a channel header, with the note title where the channel name would be. */
.sn-document{flex:1;display:flex;flex-direction:column;min-width:0;min-height:0}
.sn-header{flex:none;height:48px;display:flex;align-items:center;gap:8px;padding:0 8px 0 16px;box-shadow:var(--elevation-low,0 1px 0 rgba(4,4,5,.2));position:relative;z-index:1}
.sn-header-glyph{color:var(--icon-muted,var(--channel-icon,#80848e));width:24px!important;height:24px!important}
.sn-heading{font-size:16px;font-weight:600;color:var(--header-primary,#f2f3f5)}
.sn-title{flex:1;min-width:0;height:32px;border:0;border-radius:4px;padding:0 6px;background:transparent;font-size:16px!important;font-weight:600!important;color:var(--header-primary,#f2f3f5)!important}.sn-title:hover:not(:disabled){background:var(--background-modifier-hover,rgba(78,80,88,.3))}.sn-title:focus{background:var(--background-tertiary,#1e1f22);outline:none}.sn-title::placeholder{color:var(--text-muted,#949ba4)}
.sn-header-tools{display:flex;align-items:center;gap:4px;margin-inline-start:auto}.sn-divider{flex:none;width:1px;height:24px;margin:0 4px;background:var(--background-modifier-accent,#4e5058)}
.sn-list-toggle{display:none!important}
.sn-trash-bar{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 16px;background:var(--background-secondary,#2b2d31);color:var(--text-muted,#b5bac1);font-size:14px}.sn-trash-bar>span{flex:1 1 180px}
.sn-button{height:32px;min-width:60px;padding:2px 16px!important;border-radius:4px;font-size:14px!important;font-weight:500;background:var(--button-filled-brand-background,var(--brand-500,#5865f2))!important;color:var(--button-filled-brand-text,#fff)!important}.sn-button:hover{background:var(--button-filled-brand-background-hover,var(--brand-560,#4752c4))!important}
.sn-button.sn-danger{background:var(--button-danger-background,#da373c)!important}.sn-button.sn-danger:hover{background:var(--button-danger-background-hover,#a12828)!important}
.sn-link{font-size:14px!important;color:var(--text-link,#00a8fc)!important}.sn-link:hover{text-decoration:underline}
.sn-document-content{flex:1;display:flex;flex-direction:column;min-width:0;min-height:0}
/* Formatting: one quiet row, like the formatting bar that appears over selected chat text. */
.sn-toolbar{flex:none;display:flex;align-items:center;gap:2px;padding:6px 12px;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid var(--border-subtle,var(--background-modifier-accent,#3f4147))}
.sn-format{flex:none;display:flex;align-items:center;justify-content:center;gap:4px;min-width:30px;height:30px;padding:0 6px!important;border-radius:4px;font-size:14px!important;color:var(--interactive-normal,#b5bac1)!important}.sn-format:hover{background:var(--background-modifier-hover,rgba(78,80,88,.3))!important;color:var(--interactive-hover,#dbdee1)!important}
.sn-format svg{width:18px;height:18px}.sn-format-bold{font-weight:800}.sn-format-italic{font-style:italic;font-family:Georgia,serif}.sn-format-strike{text-decoration:line-through}.sn-format-heading{font-weight:800}.sn-spacer{flex:1}
.sn-editor-area{display:flex;flex:1;min-width:0;min-height:0;position:relative}
.sn-source,.sn-preview{flex:1;min-width:0;width:50%;margin:0;overflow:auto;padding:20px 24px}
.sn-source{resize:none;border:0;background:transparent;color:var(--text-normal,#dbdee1)!important;caret-color:currentColor;outline:none;font:16px/1.6 var(--font-primary,"gg sans",Arial,sans-serif)!important;tab-size:2}.sn-source:focus-visible{outline:none!important}.sn-source::placeholder{color:var(--text-muted,#949ba4)}
.sn-preview{overflow-wrap:anywhere;line-height:1.6}.sn-workspace[data-mode=split] .sn-preview{border-inline-start:1px solid var(--border-subtle,var(--background-modifier-accent,#3f4147))}
.sn-workspace[data-mode=edit] .sn-preview,.sn-workspace[data-mode=preview] .sn-source{display:none}.sn-workspace[data-mode=edit] .sn-source,.sn-workspace[data-mode=preview] .sn-preview{width:100%}
.sn-preview h1,.sn-preview h2,.sn-preview h3{color:var(--header-primary,#f2f3f5);line-height:1.3;margin:1.3em 0 .5em}.sn-preview h1:first-child{margin-top:0}.sn-preview p{margin:.6em 0}.sn-preview ul,.sn-preview ol{padding-inline-start:24px;list-style:revert}.sn-preview li{list-style:revert}.sn-preview .sn-task{list-style:none}.sn-preview input[type=checkbox]{margin-inline-end:8px;accent-color:var(--brand-500,#5865f2)}
.sn-preview blockquote{border-inline-start:4px solid var(--background-modifier-accent,#4e5058);padding:0 12px;margin:8px 0}.sn-preview code{font:85% var(--font-code,Consolas,monospace);background:var(--background-secondary,#2b2d31);padding:.2em;border-radius:3px}.sn-preview pre{background:var(--background-secondary,#2b2d31);border:1px solid var(--background-tertiary,#1e1f22);padding:8px;border-radius:4px;overflow:auto;white-space:pre}.sn-preview pre code{background:none;padding:0}
.sn-preview a{color:var(--text-link,#00a8fc);text-decoration:none}.sn-preview a:hover{text-decoration:underline}.sn-preview hr{border:0;border-top:1px solid var(--background-modifier-accent,#4e5058);margin:20px 0}.sn-table-scroll{overflow:auto}.sn-preview table{border-collapse:collapse;width:100%}.sn-preview th,.sn-preview td{border:1px solid var(--background-modifier-accent,#4e5058);padding:8px 12px}.sn-preview th{background:var(--background-secondary,#2b2d31)}
.sn-banner{flex:none;margin:0;padding:8px 16px;background:var(--status-danger,#da373c);color:#fff;font-size:14px;overflow-wrap:anywhere}
.sn-status{flex:none;padding:4px 16px 8px;display:flex;flex-wrap:wrap;align-items:center;gap:12px;color:var(--text-muted,#949ba4);font-size:12px}.sn-save-status{margin-inline-start:auto}.sn-save-status[data-error=true]{color:var(--text-danger,#fa777c)}.sn-status .sn-link{font-size:12px!important}
.sn-outline{max-width:160px;height:24px;border:0;border-radius:4px;padding:0 4px;font-size:12px!important;background:var(--background-secondary,#2b2d31)}
.sn-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:32px;text-align:center;color:var(--text-muted,#949ba4)}.sn-empty>svg{width:64px;height:64px;opacity:.5}.sn-empty p{margin:0;max-width:320px}
/* Fallback when Discord's own menu cannot be found: same tokens as its popout menus. */
.sn-menu{position:absolute;z-index:20;min-width:188px;max-width:min(320px,90%);max-height:70%;overflow:auto;padding:6px 8px;border-radius:4px;background:var(--background-floating,#111214);box-shadow:var(--shadow-high,0 8px 16px rgba(0,0,0,.24))}
.sn-menu-item{display:flex;align-items:center;width:100%;min-height:32px;margin:2px 0;padding:6px 8px!important;border-radius:2px;font-size:14px!important;text-align:start;color:var(--interactive-normal,#b5bac1)!important}.sn-menu-item:hover,.sn-menu-item:focus-visible{background:var(--menu-item-default-hover-bg,var(--brand-560,#4752c4))!important;color:#fff!important;outline:none}
.sn-menu-item[aria-checked=true]::after{content:"";margin-inline-start:auto;width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 0 3px var(--background-floating,#111214),0 0 0 5px currentColor}
.sn-menu-item.sn-danger{color:var(--text-danger,#f23f42)!important}.sn-menu-item.sn-danger:hover{background:var(--button-danger-background,#da373c)!important;color:#fff!important}
.sn-menu-separator{margin:4px;border-bottom:1px solid var(--background-modifier-accent,#4e5058)}
.sn-scrim{display:none}
.sn-confirm{border:0;border-radius:8px;padding:0;width:min(440px,92vw);background:var(--modal-background,var(--background-primary,#313338));color:var(--text-normal,#dbdee1);font:16px/1.375 var(--font-primary,"gg sans",Arial,sans-serif);overflow:hidden}.sn-confirm::backdrop{background:rgba(0,0,0,.7)}
.sn-confirm h2{margin:0;padding:16px 16px 0;font-size:20px;font-weight:600;color:var(--header-primary,#f2f3f5)}.sn-confirm p{margin:0;padding:12px 16px 20px}
.sn-confirm-actions{display:flex;justify-content:flex-end;align-items:center;gap:8px;padding:16px;background:var(--modal-footer-background,var(--background-secondary,#2b2d31))}.sn-confirm button{cursor:pointer;border:0;background:none;font:inherit}.sn-confirm .sn-link{color:var(--text-normal,#dbdee1)!important;padding:2px 16px}.sn-confirm .sn-button{color:#fff}
@container(max-width:860px){.sn-sidebar{flex-basis:200px}.sn-source,.sn-preview{padding:16px}}
/* Narrow: the list slides over the editor, opened from the header like Discord's own compact layout. */
@container(max-width:640px){
.sn-list-toggle{display:grid!important}.sn-header{padding-inline-start:4px}.sn-header-glyph{display:none!important}
.sn-sidebar{position:absolute;inset-block:0;inset-inline-start:0;z-index:5;width:min(260px,85%);transform:translateX(-105%);visibility:hidden;transition:transform .2s ease,visibility .2s;box-shadow:var(--shadow-high,0 8px 16px rgba(0,0,0,.24))}
.sn-workspace[dir=rtl] .sn-sidebar{transform:translateX(105%)}.sn-workspace[data-list=open] .sn-sidebar{transform:none;visibility:visible}
.sn-workspace[data-list=open] .sn-scrim{display:block;position:absolute;inset:0;z-index:4;background:rgba(0,0,0,.5)}
.sn-workspace[data-mode=split] .sn-editor-area{flex-direction:column}.sn-workspace[data-mode=split] .sn-source,.sn-workspace[data-mode=split] .sn-preview{width:100%;min-height:0;flex:1}.sn-workspace[data-mode=split] .sn-preview{border-inline-start:0;border-top:1px solid var(--border-subtle,var(--background-modifier-accent,#3f4147))}
.sn-insert span{display:none}.sn-outline{max-width:110px}}
@media (prefers-reduced-motion:reduce){.sn-sidebar{transition:none}}
`;
