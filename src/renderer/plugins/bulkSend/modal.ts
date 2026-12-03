/**
 * The native-looking dialog shared by Bulk Send and Friend Cleaner. Discord's own
 * theme variables, so it follows every theme and the light/dark switch; the
 * fallbacks are the dark theme's values.
 */
export const CLOSE = "M17.3 18.7a1 1 0 0 0 1.4-1.4L13.42 12l5.3-5.3a1 1 0 0 0-1.42-1.4L12 10.58l-5.3-5.3a1 1 0 0 0-1.4 1.42L10.58 12l-5.3 5.3a1 1 0 1 0 1.42 1.4L12 13.42l5.3 5.3Z";
export const SEARCH = "M15.62 17.03a9 9 0 1 1 1.41-1.41l4.68 4.67a1 1 0 0 1-1.42 1.42l-4.67-4.68ZM17 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0Z";
export const CHECK = "M8.99 16.55 4.7 12.26a1 1 0 0 0-1.41 1.41l5 5a1 1 0 0 0 1.41 0l11-11a1 1 0 1 0-1.41-1.41L8.99 16.55Z";

export const MODAL_CSS = `
.sy-bulk-backdrop{position:fixed;inset:0;z-index:1002;display:grid;place-items:center;background:radial-gradient(circle at 50% 38%,rgba(88,101,242,.08),transparent 34%),rgba(0,0,0,.7);backdrop-filter:blur(7px) saturate(.9);animation:sy-bulk-fade .15s ease-out}
.sy-bulk{width:min(480px,calc(100vw - 32px));max-height:min(680px,calc(100vh - 64px));display:flex;flex-direction:column;overflow:hidden;border-radius:12px;
  background:var(--modal-background,var(--background-base-low,#313338));color:var(--text-default,var(--text-normal,#dbdee1));
  border:1px solid var(--border-subtle,rgba(255,255,255,.06));box-shadow:var(--shadow-high,0 8px 16px rgba(0,0,0,.24));
  font:400 14px/1.375 var(--font-primary,"gg sans","Noto Sans",sans-serif);animation:sy-bulk-pop .2s cubic-bezier(.3,1.3,.5,1)}
@keyframes sy-bulk-fade{from{opacity:0}}
@keyframes sy-bulk-pop{from{opacity:0;transform:scale(.94)}}
@media (prefers-reduced-motion:reduce){.sy-bulk,.sy-bulk-backdrop{animation:none}}
.sy-bulk svg{display:block;flex:none}
.sy-bulk-head{position:relative;padding:24px 56px 16px 24px}
.sy-bulk-head h2{margin:0;font-size:20px;line-height:24px;font-weight:600;color:var(--header-primary,var(--text-strong,#f2f3f5))}
.sy-bulk-x{position:absolute;top:16px;right:16px;display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;border-radius:8px;background:none;cursor:pointer;color:var(--interactive-normal,#b5bac1)}
.sy-bulk-x svg{width:24px;height:24px}
.sy-bulk-x:hover{color:var(--interactive-hover,#dbdee1);background:var(--background-modifier-hover,rgba(78,80,88,.3))}
.sy-bulk-body{display:flex;flex-direction:column;gap:12px;padding:0 24px;min-height:0;flex:1}
.sy-bulk-field{display:flex;align-items:center;gap:8px;border-radius:8px;background:var(--input-background,var(--background-base-lowest,#1e1f22));border:1px solid var(--input-border,transparent);transition:border-color .15s}
.sy-bulk-field:focus-within{border-color:var(--text-link,#00a8fc)}
.sy-bulk-field textarea,.sy-bulk-field input{flex:1;min-width:0;font:inherit;color:inherit;background:none;border:0;outline:0;padding:10px 12px}
.sy-bulk-field textarea{min-height:64px;max-height:180px;resize:vertical}
.sy-bulk-field input{padding-left:0}
.sy-bulk-field svg{width:16px;height:16px;margin-left:12px;color:var(--text-muted,#949ba4)}
.sy-bulk-field ::placeholder{color:var(--text-muted,#949ba4)}
.sy-bulk-list{flex:1;min-height:160px;overflow:auto;margin:0 -8px;padding:0 8px 8px;scrollbar-width:thin}
.sy-bulk-row{position:relative;display:flex;align-items:center;gap:12px;height:44px;padding:0 8px;border-radius:8px;cursor:pointer;user-select:none}
.sy-bulk-row:hover{background:var(--background-modifier-hover,rgba(78,80,88,.3))}
.sy-bulk-row input{position:absolute;opacity:0;pointer-events:none}
.sy-bulk-row:has(input:focus-visible){outline:2px solid var(--focus-primary,#00b0f4);outline-offset:-2px}
.sy-bulk-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;flex:none;overflow:hidden;background:var(--background-base-lowest,var(--background-tertiary,#1e1f22));color:var(--channel-icon,#80848e);font-size:18px;font-weight:600}
.sy-bulk-icon img{width:100%;height:100%;object-fit:cover}
.sy-bulk-name{flex:1;min-width:0;display:flex;flex-direction:column}
.sy-bulk-name b,.sy-bulk-name small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sy-bulk-name b{font-weight:500;color:var(--interactive-active,var(--text-strong,#f2f3f5))}
.sy-bulk-name small{font-size:12px;line-height:16px;color:var(--text-muted,#949ba4)}
.sy-bulk-box{display:grid;place-items:center;width:20px;height:20px;border-radius:6px;flex:none;border:1px solid var(--interactive-muted,#4e5058);color:#fff;transition:background .1s,border-color .1s}
.sy-bulk-box svg{width:14px;height:14px;opacity:0}
.sy-bulk-row input:checked~.sy-bulk-box{background:var(--brand-500,#5865f2);border-color:var(--brand-500,#5865f2)}
.sy-bulk-row input:checked~.sy-bulk-box svg{opacity:1}
.sy-bulk-row:has(input:disabled){cursor:default;opacity:.6}
.sy-bulk-empty{padding:32px 16px;text-align:center;color:var(--text-muted,#949ba4)}
.sy-bulk-foot{display:flex;align-items:center;gap:8px;padding:16px 24px;background:var(--modal-footer-background,var(--background-base-lower,#2b2d31));border-top:1px solid var(--border-subtle,rgba(255,255,255,.06))}
.sy-bulk-status{flex:1;font-size:12px;color:var(--text-muted,#949ba4)}
.sy-bulk-btn{min-width:96px;height:38px;padding:2px 16px;border:0;border-radius:8px;font:500 14px/16px inherit;font-family:inherit;cursor:pointer;transition:background .15s}
.sy-bulk-btn.secondary{background:var(--button-secondary-background,#4e5058);color:var(--white-500,#fff)}
.sy-bulk-btn.secondary:hover{background:var(--button-secondary-background-hover,#6d6f78)}
.sy-bulk-btn.primary{background:var(--button-filled-brand-background,var(--brand-500,#5865f2));color:var(--white-500,#fff)}
.sy-bulk-btn.primary:hover{background:var(--button-filled-brand-background-hover,var(--brand-560,#4752c4))}
.sy-bulk-btn:disabled{opacity:.5;cursor:not-allowed}
.sy-bulk-btn:focus-visible,.sy-bulk-x:focus-visible{outline:2px solid var(--focus-primary,#00b0f4);outline-offset:2px}
`;

export const svgIcon = (d: string): SVGSVGElement => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("fill", "currentColor");
  path.setAttribute("d", d);
  svg.append(path);
  return svg;
};

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};
