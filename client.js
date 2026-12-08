/**
 * 墨斗面板 · 浏览器端
 *
 * 结构：书架 → 小说详情 → 阅读页
 * 阅读页右侧竖栏：AI 总结 / AI 吐槽 / AI 伴读 / 角色群聊（互斥抽屉）
 *
 * 数据：小说数据来自墨斗 MCP；AI 结果先全部存 localStorage（调试阶段）。
 * 智能：Host 侧 POST /plugin/modou/ai 直接调 DSH 的模型，不建会话。
 */
window.__ModuleLoader__.load({
  id: '@local/modou-panel',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState } = React

    const TAB_ID = '@local/modou-panel'
    const KIND = 'modou'
    /** 插件版本号：每次发版同步修改 package.json 与这里 */
    const PLUGIN_VERSION = '0.0.2'

    console.log('[modou] client build v' + PLUGIN_VERSION + ' 2026-12-08T08:20+08:00')

    const K = {
      config: 'modou-panel:config:v1',
      settings: 'modou-panel:ai-settings:v1',
      summaries: 'modou-panel:summaries:v1',
      roasts: 'modou-panel:roasts:v1',
      companion: 'modou-panel:companion:v1',
      group: 'modou-panel:group-chat:v1',
      promptModes: 'modou-panel:prompt-modes:v1',
      promptCustom: 'modou-panel:prompt-custom:v1',
      readerPrefs: 'modou-panel:reader-prefs:v1'
    }
    const MAX_BOOKS = 50
    const MAX_MESSAGES = 200

    // ---------------------------------------------------------------- 样式

    const CSS = [
      '.md-root{--md-glass:rgba(255,255,255,.52);--md-glass-2:rgba(255,255,255,.74);--md-border:rgba(255,255,255,.62);--md-line:rgba(31,36,48,.10);--md-text:#1f2430;--md-muted:rgba(31,36,48,.56);--md-accent:#667eea;--md-accent-2:#764ba2;--md-shadow:0 10px 30px rgba(31,41,55,.10);--md-tint:linear-gradient(135deg,rgba(102,126,234,.12),rgba(118,72,162,.06));--md-tint-strong:linear-gradient(155deg,rgba(102,126,234,.20),rgba(118,72,162,.12));position:relative;display:flex;flex-direction:column;height:100%;min-height:0;font-size:13.5px;line-height:1.7;color:var(--md-text);background:radial-gradient(120% 70% at 100% 0%,rgba(102,126,234,.10),transparent 60%),radial-gradient(90% 60% at 0% 100%,rgba(118,72,162,.08),transparent 60%)}',
      'body[data-ds-dark-theme] .md-root{--md-glass:rgba(38,41,52,.55);--md-glass-2:rgba(48,52,66,.80);--md-border:rgba(255,255,255,.12);--md-line:rgba(255,255,255,.10);--md-text:#e9ebf2;--md-muted:rgba(233,235,242,.55);--md-shadow:0 12px 34px rgba(0,0,0,.42);--md-tint:linear-gradient(135deg,rgba(102,126,234,.18),rgba(118,72,162,.12));--md-tint-strong:linear-gradient(155deg,rgba(102,126,234,.24),rgba(118,72,162,.16))}',
      '.md-head{display:flex;align-items:center;gap:7px;padding:9px 12px;border-bottom:1px solid var(--md-line);background:var(--md-tint),var(--md-glass);backdrop-filter:blur(16px) saturate(1.6);-webkit-backdrop-filter:blur(16px) saturate(1.6);flex:0 0 auto;position:relative;z-index:6}',
      '.md-logo{width:16px;height:16px;border-radius:5px;background:linear-gradient(135deg,var(--md-accent),var(--md-accent-2));box-shadow:0 2px 8px rgba(102,126,234,.45);flex:0 0 auto}',
      '.md-title{font-weight:700;font-size:13px;letter-spacing:.5px}',
      '.md-crumb{color:var(--md-muted);font-size:12px;max-width:42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.md-grow{flex:1 1 auto}',
      '.md-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;border:1px solid var(--md-border);background:var(--md-glass);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:var(--md-text);border-radius:9px;padding:3px 10px;font-size:12px;font-family:inherit;cursor:pointer;white-space:nowrap;transition:background .15s,transform .1s,box-shadow .15s}',
      '.md-btn:hover{background:var(--md-glass-2)}',
      '.md-btn:active{transform:translateY(1px)}',
      '.md-btn:disabled{opacity:.35;cursor:default}',
      '.md-btn-xs{padding:1px 7px;font-size:11px;border-radius:8px}',
      '.md-btn-primary{border:none;background:linear-gradient(135deg,var(--md-accent),var(--md-accent-2));color:#fff;box-shadow:0 6px 18px rgba(102,126,234,.35)}',
      '.md-btn-primary:hover{filter:brightness(1.06)}',
      '.md-btn-wide{width:100%;padding:8px 10px;font-size:13px;border-radius:12px}',
      '.md-stage{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}',
      '.md-scroll{flex:1 1 auto;min-height:0;overflow:auto;padding:0 12px 26px}',
      '.md-hint{color:var(--md-muted);font-size:11.5px;margin:0 0 10px}',
      '.md-error{display:block;margin:0 0 10px;padding:7px 10px;border-radius:10px;font-size:12px;background:rgba(224,49,49,.10);border:1px solid rgba(224,49,49,.28);color:#d33}',
      'body[data-ds-dark-theme] .md-error{color:#ff8787}',
      '.md-empty{color:var(--md-muted);text-align:center;padding:40px 12px;font-size:12.5px}',
      '.md-welcome{padding:26px 20px;display:flex;flex-direction:column;gap:8px;flex:1 1 auto;min-height:0;overflow:auto}',
      '.md-welcome-badge{align-self:flex-start;padding:2px 9px;border-radius:999px;font-size:10.5px;color:var(--md-accent);background:rgba(102,126,234,.1);border:1px solid rgba(102,126,234,.22)}',
      '.md-welcome-title{font-size:19px;font-weight:750;letter-spacing:.2px}',
      '.md-welcome-sub{font-size:12.5px;color:var(--md-muted)}',
      '.md-welcome-steps{margin:8px 0 14px;padding-left:19px;display:flex;flex-direction:column;gap:14px}',
      '.md-welcome-steps li{padding-left:2px}',
      '.md-welcome-steps li::marker{color:var(--md-accent);font-weight:700}',
      '.md-welcome-step-title{font-size:13.5px;font-weight:700;line-height:1.6}',
      '.md-welcome-step-desc{margin-top:3px;font-size:12.5px;line-height:1.8;color:var(--md-muted)}',
      '.md-shelf{padding:16px 12px 26px;flex:1 1 auto;min-height:0;overflow:auto;display:flex;flex-direction:column}',
      '.md-shelf-head{display:flex;align-items:center;gap:8px;margin:0 0 14px}',
      '.md-shelf-head h2{font-size:16px;font-weight:750;margin:0;letter-spacing:.3px}',
      '.md-shelf-head span{font-size:11.5px;color:var(--md-muted)}',
      '.md-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}',
      '.md-card{position:relative;display:flex;flex-direction:row;align-items:center;gap:10px;text-align:left;padding:10px;border:1px solid var(--md-border);border-radius:14px;background:var(--md-tint),var(--md-glass);backdrop-filter:blur(14px) saturate(1.6);-webkit-backdrop-filter:blur(14px) saturate(1.6);box-shadow:var(--md-shadow);color:inherit;font:inherit;cursor:pointer;overflow:hidden;transition:transform .18s ease,box-shadow .18s ease,border-color .18s}',
      '.md-card:hover{transform:translateY(-2px);box-shadow:0 14px 28px rgba(31,41,55,.14);border-color:rgba(255,255,255,.85)}',
      'body[data-ds-dark-theme] .md-card:hover{border-color:rgba(255,255,255,.22)}',
      '.md-cover{position:relative;width:54px;height:72px;flex:0 0 auto;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:9px;box-shadow:0 6px 14px rgba(31,41,55,.22)}',
      '.md-cover::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.20),rgba(0,0,0,.26))}',
      '.md-cover span{position:relative;z-index:1;font-size:20px;font-weight:700;color:#fff;letter-spacing:1px;text-shadow:0 2px 8px rgba(0,0,0,.32)}',
      '.md-card-body{padding:0;display:flex;flex-direction:column;gap:4px;min-width:0;flex:1 1 auto}',
      '.md-card-title{font-size:13.5px;font-weight:650;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.4}',
      '.md-card-meta{font-size:11px;color:var(--md-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.md-tags{display:flex;gap:5px;flex-wrap:wrap}',
      '.md-tag{font-size:10px;padding:1px 6px;border-radius:6px;background:rgba(102,126,234,.10);border:1px solid rgba(102,126,234,.16);color:var(--md-text);white-space:nowrap}',
      '.md-tag.ok{background:rgba(47,158,68,.12);border-color:rgba(47,158,68,.24)}',
      '.md-tag.warn{background:rgba(240,140,0,.12);border-color:rgba(240,140,0,.24)}',
      '.md-detail{padding-top:14px}',
      '.md-hero{position:relative;border-radius:18px;overflow:hidden;border:1px solid var(--md-border);background:var(--md-glass);backdrop-filter:blur(18px) saturate(1.7);-webkit-backdrop-filter:blur(18px) saturate(1.7);box-shadow:var(--md-shadow);padding:14px;margin-bottom:14px}',
      '.md-hero-bg{position:absolute;inset:-50px;filter:blur(30px);opacity:.45;pointer-events:none}',
      'body[data-ds-dark-theme] .md-hero-bg{opacity:.30}',
      '.md-hero-inner{position:relative;display:flex;gap:14px}',
      '.md-cover.sm{width:64px;height:84px;aspect-ratio:auto;border-radius:9px;flex:0 0 auto;box-shadow:0 10px 24px rgba(31,41,55,.28)}',
      '.md-cover.sm span{font-size:22px}',
      '.md-hero-main{min-width:0;flex:1 1 auto}',
      '.md-detail-title{font-size:17px;font-weight:750;margin:0 0 6px;line-height:1.35;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}',
      '.md-detail-sub{font-size:11.5px;color:var(--md-muted);margin:0 0 8px}',
      '.md-stats{display:flex;gap:20px;margin-top:10px;padding-top:10px;border-top:1px solid var(--md-line)}',
      '.md-stat{display:flex;flex-direction:column;gap:1px}',
      '.md-stat b{font-size:14px;font-weight:700;letter-spacing:.2px}',
      '.md-stat span{font-size:10.5px;color:var(--md-muted)}',
      '.md-row-idx{flex:0 0 auto;width:22px;height:22px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:700;color:var(--md-muted);background:rgba(102,126,234,.10)}',
      '.md-row-arrow{flex:0 0 auto;color:var(--md-muted);font-size:15px;opacity:.6}',
      '.md-kv{display:flex;flex-wrap:wrap;gap:5px 12px;font-size:11.5px;color:var(--md-muted);margin:10px 0 0}',
      '.md-kv b{font-weight:600;color:var(--md-text)}',
      '.md-card-block{border:1px solid var(--md-border);background:var(--md-glass);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-radius:14px;padding:13px 15px;box-shadow:var(--md-shadow);margin-bottom:14px}',
      '.md-section{font-size:12.5px;font-weight:700;margin:2px 0 9px;display:flex;align-items:center;gap:9px;letter-spacing:.2px}',
      '.md-section::after{content:"";flex:1;height:1px;background:var(--md-line)}',
      '.md-desc{font-size:13px;line-height:1.95;white-space:pre-wrap;margin:0}',
      '.md-list{border:1px solid var(--md-border);background:var(--md-glass);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-radius:14px;overflow:hidden;box-shadow:var(--md-shadow)}',
      '.md-row{display:flex;align-items:center;gap:8px;padding:10px 13px;cursor:pointer;border-bottom:1px solid var(--md-line);transition:background .12s}',
      '.md-row:last-child{border-bottom:none}',
      '.md-row:hover{background:var(--md-glass-2)}',
      '.md-row-main{min-width:0;flex:1 1 auto}',
      '.md-row-title{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.md-row-meta{font-size:11px;color:var(--md-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.md-reader{position:relative;display:flex;flex-direction:column;flex:1 1 auto;min-height:0}',
      '.md-reader-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;row-gap:6px;padding:8px 12px;border-bottom:1px solid var(--md-line);background:var(--md-glass);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);flex:0 0 auto;font-size:12px}',
      '.md-theme-seg{display:inline-flex;gap:2px;padding:2px;border-radius:8px;background:rgba(31,36,48,.07)}',
      'body[data-ds-dark-theme] .md-theme-seg{background:rgba(255,255,255,.08)}',
      '.md-theme-item{border:none;background:transparent;color:var(--md-muted);font:inherit;font-size:10.5px;padding:2px 7px;border-radius:6px;cursor:pointer;transition:background .12s,color .12s}',
      '.md-theme-item.active{background:var(--md-glass-2);color:var(--md-text);font-weight:600}',
      '.md-font-ctl{display:inline-flex;gap:3px}',
      '.md-font-btn{width:24px;height:22px;border:1px solid var(--md-border);border-radius:7px;background:var(--md-glass);color:var(--md-text);font-size:10px;font-family:inherit;cursor:pointer;padding:0}',
      '.md-font-btn:disabled{opacity:.35;cursor:default}',
      '.md-hint-row{display:flex;align-items:center;gap:8px}',
      '.md-refine-link{border:none;background:transparent;color:var(--md-accent);font:inherit;font-size:11px;font-weight:650;cursor:pointer;padding:2px 0;white-space:nowrap}',
      '.md-refine-link:hover{text-decoration:underline}',
      '.md-refine-link:disabled{opacity:.4;cursor:default}',
      '.md-reader-body{flex:1 1 auto;min-height:0;overflow:auto;padding:14px 58px 30px 14px}',
      '.md-paper{border:1px solid var(--md-border);background:var(--md-tint),var(--md-glass);backdrop-filter:blur(16px) saturate(1.5);-webkit-backdrop-filter:blur(16px) saturate(1.5);border-radius:18px;padding:18px 20px;box-shadow:var(--md-shadow)}',
      '.md-p{position:relative;padding:3px 2px;margin:0 0 15px;border-radius:8px;transition:background .12s}',
      '.md-p:last-child{margin-bottom:0}',
      '.md-p:hover{background:rgba(102,126,234,.05)}',
      '.md-p.flash{background:rgba(102,126,234,.18);box-shadow:0 0 0 2px rgba(102,126,234,.35) inset}',
      '.md-p{cursor:pointer}',
      '.md-cmt{position:absolute;right:4px;bottom:2px;display:inline-flex;align-items:center;gap:4px;border:none;background:transparent;color:var(--md-muted);cursor:pointer;padding:2px 4px;border-radius:6px;opacity:.9}',
      '.md-cmt:hover{background:rgba(102,126,234,.12);color:var(--md-text)}',
      '.md-cmt-bubble{width:13px;height:11px;border:1.5px solid currentColor;border-radius:4px;position:relative;display:inline-block}',
      '.md-cmt-bubble::after{content:"";position:absolute;left:2px;bottom:-4px;width:4px;height:4px;border-left:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:skewX(20deg)}',
      '.md-cmt-count{font-size:11px;font-weight:600}',
      '.md-cmt-mask{position:absolute;inset:0;background:rgba(20,24,32,.28);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;z-index:20;padding:16px}',
      '.md-cmt-modal{width:100%;max-width:420px;max-height:78%;display:flex;flex-direction:column;background:var(--md-glass-2);border:1px solid var(--md-border);border-radius:16px;box-shadow:0 24px 60px rgba(20,24,32,.28);overflow:hidden}',
      '.md-cmt-head{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--md-line);font-size:12.5px;font-weight:600}',
      '.md-cmt-close{border:none;background:transparent;color:var(--md-muted);font-size:18px;line-height:1;cursor:pointer;padding:0 4px;border-radius:6px}',
      '.md-cmt-list{flex:1 1 auto;min-height:0;overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:8px}',
      '.md-cmt-item{padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.42);border:1px solid var(--md-border)}',
      'body[data-ds-dark-theme] .md-cmt-item{background:rgba(255,255,255,.06)}',
      '.md-cmt-item.mine{background:rgba(102,126,234,.12);border-color:rgba(102,126,234,.3)}',
      '.md-cmt-meta{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:10.5px;color:var(--md-muted);margin-bottom:3px}',
      '.md-cmt-meta b{font-size:11.5px;color:var(--md-text);font-weight:600}',
      '.md-cmt-text{font-size:12.5px;line-height:1.75;white-space:pre-wrap;word-break:break-word}',
      '.md-cmt-empty{color:var(--md-muted);font-size:12px;text-align:center;padding:22px 8px}',
      '.md-cmt-form{border-top:1px solid var(--md-line);padding:10px 12px}',
      '.md-cmt-input{width:100%;box-sizing:border-box;min-height:56px;max-height:120px;resize:none;border:1px solid var(--md-border);border-radius:10px;background:rgba(255,255,255,.5);color:var(--md-text);font:inherit;font-size:12.5px;line-height:1.6;padding:7px 10px;outline:none}',
      'body[data-ds-dark-theme] .md-cmt-input{background:rgba(255,255,255,.06)}',
      '.md-cmt-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:8px}',
      '.md-cmt-len{font-size:10.5px;color:var(--md-muted)}',
      '.md-cmt-done{padding:12px;text-align:center;font-size:12px;color:var(--md-muted);border-top:1px solid var(--md-line)}',
      '.md-cmt-error{padding:0 12px 10px;font-size:11.5px;color:#d33}',
      'body[data-ds-dark-theme] .md-cmt-error{color:#ff8787}',
      '.md-write-tip{width:100%;max-width:360px;display:flex;flex-direction:column;gap:10px;padding:16px;border:1px solid var(--md-border);border-radius:16px;background:var(--md-glass-2);box-shadow:0 24px 60px rgba(20,24,32,.28)}',
      '.md-write-tip-title{font-size:14px;font-weight:750;letter-spacing:.2px}',
      '.md-write-tip-body{font-size:11.5px;line-height:1.8;color:var(--md-muted)}',
      '.md-write-tip-actions{display:flex;justify-content:flex-end;gap:8px}',
      '.md-write-tip-actions .md-btn{text-decoration:none}',
      '.md-theme-hardcore .md-cmt-modal{background:#101010;border-color:#242424}',
      '.md-theme-hardcore .md-cmt-item{background:#0c0c0c;border-color:#242424}',
      '.md-theme-hardcore .md-cmt-input{background:#0c0c0c;border-color:#242424;color:#e6e6e6}',
      '.md-p-text{white-space:pre-wrap;font-size:var(--md-reading-size,15px);line-height:2.05;letter-spacing:.012em}',
      '.md-char{background:linear-gradient(180deg,transparent 62%,rgba(102,126,234,.22) 0);border-radius:3px;cursor:help;transition:background .12s}',
      '.md-char:hover{background:linear-gradient(180deg,transparent 40%,rgba(102,126,234,.34) 0)}',
      '.md-charcard{margin:10px 0 4px;padding:10px 12px;border-radius:12px;font-size:12px;background:linear-gradient(135deg,rgba(102,126,234,.10),rgba(118,72,162,.08));border:1px solid rgba(102,126,234,.24);box-shadow:0 6px 18px rgba(102,126,234,.10)}',
      '.md-charcard b{font-weight:700;margin-right:6px;font-size:12.5px}',
      '.md-charcard .muted{color:var(--md-muted)}',
      '.md-theme-eye{--md-text:#243128;--md-muted:rgba(36,49,40,.58);--md-border:rgba(96,140,104,.28);--md-line:rgba(36,49,40,.12);--md-glass:rgba(255,255,255,.58);--md-glass-2:rgba(255,255,255,.82);--md-tint:linear-gradient(135deg,rgba(76,175,80,.12),rgba(139,195,74,.08));--md-shadow:0 10px 28px rgba(52,96,58,.14);background:linear-gradient(180deg,#e9f4e5,#dcebda)}',
      '.md-theme-eye .md-reader-body{background:linear-gradient(180deg,#e9f4e5,#dcebda)}',
      '.md-theme-eye .md-paper{background:rgba(255,255,255,.55)}',
      '.md-theme-hardcore{--md-text:#e6e6e6;--md-muted:#8a8a8a;--md-border:#242424;--md-line:rgba(255,255,255,.10);--md-glass:rgba(12,12,12,.92);--md-glass-2:rgba(16,16,16,.96);--md-tint:linear-gradient(135deg,rgba(51,255,102,.06),rgba(255,210,63,.03));--md-shadow:none;background:#0c0c0c;font-family:"Cascadia Mono","Consolas","Courier New",monospace}',
      '.md-theme-hardcore .md-reader-body{background:#0c0c0c}',
      '.md-theme-hardcore .md-paper{background:#0c0c0c;border-color:#242424;border-radius:6px;box-shadow:none}',
      '.md-theme-hardcore .md-p-text{color:#e6e6e6;letter-spacing:0}',
      '.md-theme-hardcore .md-char{background:transparent;color:inherit;border-bottom:1px solid rgba(51,255,102,.55);border-radius:0}',
      '.md-theme-hardcore .md-char:hover{background:transparent;border-bottom-color:#33ff66}',
      '.md-theme-hardcore .md-charcard{background:#101010;border-color:#2a2a2a;box-shadow:none;font-family:inherit}',
      '.md-theme-hardcore .md-charcard b{color:#ffd23f}',
      '.md-theme-hardcore .md-reader-bar{background:rgba(12,12,12,.96)}',
      '.md-theme-hardcore .md-rail,.md-theme-hardcore .md-drawer{background:rgba(12,12,12,.97)}',
      '.md-theme-hardcore .md-rail-icon{background:rgba(51,255,102,.10);color:#9be8a8}',
      '.md-theme-hardcore .md-theme-seg{background:rgba(255,255,255,.06)}',
      '.md-theme-hardcore .md-msg-text{background:#101010;border-color:#242424;color:#e6e6e6}',
      '.md-theme-hardcore .md-msg.me .md-msg-text{background:#151515;border-color:#2a2a2a}',
      '.md-theme-hardcore .md-chat-input textarea{background:#101010;border-color:#242424;color:#e6e6e6}',
      '.md-theme-hardcore .md-roast-item{background:#101010;border-color:#242424}',
      '.md-theme-hardcore .md-prompt-note,.md-theme-hardcore .md-seg{background:rgba(255,255,255,.06)}',
      '.md-rail{position:absolute;right:8px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:6px;width:44px;padding:6px;border-radius:16px;background:var(--md-tint),var(--md-glass);border:1px solid var(--md-border);backdrop-filter:blur(16px) saturate(1.6);-webkit-backdrop-filter:blur(16px) saturate(1.6);box-shadow:var(--md-shadow);transition:width .18s ease;z-index:4;overflow:hidden}',
      '.md-rail:hover{width:124px}',
      '.md-rail-item{position:relative;display:flex;align-items:center;gap:8px;padding:5px 4px;border:none;border-radius:11px;background:transparent;color:inherit;font:inherit;cursor:pointer;white-space:nowrap;transition:background .12s}',
      '.md-rail-item:hover{background:var(--md-glass-2)}',
      '.md-rail-item.active{background:rgba(102,126,234,.16)}',
      '.md-rail-icon{flex:0 0 auto;width:28px;height:28px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;background:rgba(102,126,234,.14);color:var(--md-text)}',
      '.md-rail-label{font-size:12px;opacity:0;max-width:0;overflow:hidden;transition:opacity .15s,max-width .18s}',
      '.md-rail:hover .md-rail-label{opacity:1;max-width:80px}',
      '.md-rail-badge{position:absolute;top:-2px;left:20px;min-width:16px;height:16px;padding:0 4px;border-radius:9px;background:#e03131;color:#fff;font-size:10px;line-height:16px;text-align:center;font-weight:600}',
      '.md-rail-check{position:absolute;top:-3px;right:-3px;width:14px;height:14px;border-radius:50%;background:#2f9e44;color:#fff;font-size:9px;line-height:14px;text-align:center;font-weight:700}',
      '.md-drawer{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:min(360px,88%);height:36%;min-height:260px;max-height:72%;display:flex;flex-direction:column;background:var(--md-tint-strong),var(--md-glass-2);backdrop-filter:blur(22px) saturate(1.8);-webkit-backdrop-filter:blur(22px) saturate(1.8);border:1px solid var(--md-border);border-radius:16px;box-shadow:0 18px 46px rgba(31,41,55,.22);z-index:5;animation:md-fade .18s ease;overflow:hidden}',
      '@keyframes md-fade{from{opacity:0;transform:translateY(-50%) translateX(12px)}to{opacity:1;transform:translateY(-50%) translateX(0)}}',
      '.md-drawer-head{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--md-line);flex:0 0 auto}',
      '.md-drawer-title{font-size:13px;font-weight:700}',
      '.md-drawer-close{border:none;background:transparent;color:var(--md-muted);font-size:18px;line-height:1;cursor:pointer;padding:2px 6px;border-radius:8px}',
      '.md-drawer-close:hover{background:var(--md-glass-2);color:var(--md-text)}',
      '.md-drawer-body{flex:1 1 auto;min-height:0;overflow:auto;padding:12px}',
      '.md-sum{font-size:13.5px;line-height:2;white-space:pre-wrap}',
      '.md-roast-item{display:flex;flex-direction:column;gap:4px;padding:9px 10px;margin-bottom:8px;border-radius:11px;border:1px solid var(--md-border);background:rgba(255,255,255,.34);cursor:pointer;transition:background .12s,transform .12s}',
      'body[data-ds-dark-theme] .md-roast-item{background:rgba(255,255,255,.05)}',
      '.md-roast-item:hover{background:var(--md-glass-2);transform:translateX(-2px)}',
      '.md-roast-quote{font-size:11px;color:var(--md-muted);font-style:italic;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.md-roast-text{font-size:13px;font-weight:600}',
      '.md-roast-meta{font-size:10.5px;color:var(--md-muted);display:flex;gap:8px}',
      '.md-chat-list{display:flex;flex-direction:column;gap:8px;padding-bottom:6px}',
      '.md-msg{display:flex;flex-direction:column;gap:2px;max-width:92%}',
      '.md-msg.me{align-self:flex-end;align-items:flex-end}',
      '.md-msg.ai{align-self:flex-start}',
      '.md-msg-who{font-size:10.5px;font-weight:600;padding:0 2px}',
      '.md-msg-text{font-size:12.5px;line-height:1.8;white-space:pre-wrap;padding:7px 11px;border-radius:13px;background:rgba(255,255,255,.55);border:1px solid var(--md-border)}',
      'body[data-ds-dark-theme] .md-msg-text{background:rgba(255,255,255,.07)}',
      '.md-msg.me .md-msg-text{background:rgba(102,126,234,.20);border-color:rgba(102,126,234,.30)}',
      '.md-chat-input{display:flex;gap:8px;align-items:flex-end;padding:10px 12px;border-top:1px solid var(--md-line);flex:0 0 auto}',
      '.md-chat-input textarea{flex:1 1 auto;min-width:0;min-height:36px;max-height:96px;resize:none;border:1px solid var(--md-border);border-radius:12px;background:rgba(255,255,255,.5);color:var(--md-text);font:inherit;font-size:12.5px;line-height:1.6;padding:7px 10px;outline:none}',
      'body[data-ds-dark-theme] .md-chat-input textarea{background:rgba(255,255,255,.06)}',
      '.md-send{flex:0 0 auto;width:36px;height:36px;border-radius:50%;border:none;background:linear-gradient(135deg,var(--md-accent),var(--md-accent-2));color:#fff;font-size:15px;line-height:1;cursor:pointer;box-shadow:0 8px 20px rgba(102,126,234,.4)}',
      '.md-send:disabled{opacity:.35;box-shadow:none;cursor:default}',
      '.md-setup{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:12px;padding:16px 14px 12px;overflow:auto}',
      '.md-setup-head{display:flex;flex-direction:column;gap:2px;padding:0 2px}',
      '.md-setup-title{font-size:17px;font-weight:750;letter-spacing:.4px}',
      '.md-setup-sub{font-size:11.5px;color:var(--md-muted)}',
      '.md-group{display:flex;flex-direction:column;gap:8px;padding:12px;border:1px solid var(--md-border);border-radius:16px;background:var(--md-tint),var(--md-glass);backdrop-filter:blur(16px) saturate(1.6);-webkit-backdrop-filter:blur(16px) saturate(1.6);box-shadow:var(--md-shadow)}',
      '.md-group-title{display:flex;align-items:center;gap:7px;font-size:11.5px;font-weight:700;letter-spacing:.5px;color:var(--md-muted)}',
      '.md-group-title::before{content:"";width:3px;height:12px;border-radius:2px;background:linear-gradient(180deg,var(--md-accent),var(--md-accent-2))}',
      '.md-field{display:flex;flex-direction:column;gap:5px}',
      '.md-field-label{font-size:11px;color:var(--md-muted)}',
      '.md-field-hint{font-size:10.5px;color:var(--md-muted);line-height:1.6}',
      '.md-field-row{display:flex;align-items:center;gap:6px}',
      '.md-field-row input{flex:1;min-width:0}',
      '.md-link{color:var(--md-accent);text-decoration:none}',
      '.md-link:hover{text-decoration:underline}',
      '.md-conn{display:flex;align-items:center;gap:9px;margin-top:2px}',
      '.md-conn-btn{min-width:74px}',
      '.md-conn-ok{font-size:11.5px;color:#2f9e44;font-weight:600}',
      '.md-conn-error{font-size:11px;color:#d33;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:62%}',
      '.md-conn-idle{font-size:11px;color:var(--md-muted)}',
      '.md-toggle{display:flex;align-items:center;gap:10px;padding:8px 0;cursor:pointer;border-top:1px solid var(--md-line);position:relative}',
      '.md-group .md-toggle:nth-of-type(1){border-top:none;padding-top:4px}',
      '.md-toggle-text{display:flex;flex-direction:column;gap:1px;flex:1 1 auto;min-width:0}',
      '.md-toggle-title{font-size:12.5px;font-weight:600}',
      '.md-toggle-desc{font-size:10.5px;color:var(--md-muted);line-height:1.5}',
      '.md-toggle input{position:absolute;opacity:0;width:0;height:0}',
      '.md-switch{flex:0 0 auto;width:38px;height:22px;border-radius:999px;background:rgba(31,36,48,.18);position:relative;transition:background .18s}',
      'body[data-ds-dark-theme] .md-switch{background:rgba(255,255,255,.18)}',
      '.md-switch::after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .18s}',
      '.md-toggle input:checked + .md-switch{background:linear-gradient(135deg,var(--md-accent),var(--md-accent-2))}',
      '.md-toggle input:checked + .md-switch::after{transform:translateX(16px)}',
      '.md-seg{display:inline-flex;align-self:flex-start;gap:3px;padding:3px;border-radius:10px;background:rgba(31,36,48,.06);margin-top:7px}',
      'body[data-ds-dark-theme] .md-seg{background:rgba(255,255,255,.07)}',
      '.md-seg-item{border:none;background:transparent;color:var(--md-muted);font:inherit;font-size:11.5px;padding:4px 12px;border-radius:8px;cursor:pointer;transition:background .15s,color .15s}',
      '.md-seg-item.active{background:var(--md-glass-2);color:var(--md-text);box-shadow:0 1px 4px rgba(31,41,55,.12);font-weight:600}',
      '.md-seg-sm{padding:2px;gap:2px;margin-top:0}',
      '.md-seg-sm .md-seg-item{padding:3px 10px;font-size:11px}',
      '.md-prompt-item{border-top:1px solid var(--md-line);padding:9px 0}',
      '.md-prompt-row{display:flex;align-items:center;justify-content:space-between;gap:10px}',
      '.md-prompt-label{font-size:12.5px;font-weight:600;flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.md-prompt-edit{margin-top:8px}',
      '.md-setup input[type=text],.md-setup input[type=password]{width:100%;box-sizing:border-box;border:1px solid var(--md-border);border-radius:11px;background:rgba(255,255,255,.55);color:var(--md-text);font:inherit;font-size:12.5px;padding:8px 10px;outline:none}',
      'body[data-ds-dark-theme] .md-setup input[type=text],body[data-ds-dark-theme] .md-setup input[type=password]{background:rgba(255,255,255,.06)}',
      '.md-setting{display:flex;align-items:flex-start;gap:9px;padding:8px 10px;border:1px solid var(--md-border);border-radius:11px;background:var(--md-tint),var(--md-glass);cursor:pointer}',
      'body[data-ds-dark-theme] .md-setting{background:var(--md-tint),rgba(255,255,255,.05)}',
      '.md-setting input{margin-top:3px}',
      '.md-setting-title{font-size:12.5px;font-weight:600}',
      '.md-setting-desc{font-size:11px;color:var(--md-muted);line-height:1.5}',
      '.md-setup-actions{position:sticky;bottom:0;padding:10px 0 2px;background:linear-gradient(180deg,rgba(255,255,255,0),var(--md-glass) 45%)}',
      '.md-version{padding:12px 0 4px;text-align:center;font-size:10px;color:var(--md-muted);opacity:.55;letter-spacing:.2px}',
      '.md-intro{margin-top:auto;padding:26px 4px 2px;border-top:1px solid var(--md-line);display:flex;flex-direction:column;gap:5px}',
      '.md-intro-brand{font-size:15px;font-weight:800;letter-spacing:.3px;background:linear-gradient(135deg,var(--md-accent),var(--md-accent-2));-webkit-background-clip:text;background-clip:text;color:transparent}',
      '.md-intro-line{font-size:12px;line-height:1.8;color:var(--md-text);opacity:.86}',
      '.md-intro-sub{font-size:11.5px;line-height:1.7;color:var(--md-muted)}',
      '.md-intro-link{font-size:12px;font-weight:650;color:var(--md-accent);text-decoration:none;margin-top:2px}',
      '.md-intro-link:hover{text-decoration:underline}',
      '.md-prompt-status{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;color:var(--md-muted);margin:0 0 6px}',
      '.md-prompt{border:1px solid var(--md-border);border-radius:11px;background:var(--md-tint),var(--md-glass);padding:8px 10px;margin-bottom:7px}',
      '.md-prompt summary{display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;font-size:12.5px;font-weight:600;list-style:none;outline:none}',
      '.md-prompt summary::-webkit-details-marker{display:none}',
      '.md-prompt summary::before{content:"▸";font-size:10px;margin-right:4px;color:var(--md-muted);transition:transform .12s}',
      '.md-prompt[open] summary::before{transform:rotate(90deg)}',
      '.md-prompt-mode{font-size:10.5px;font-weight:400;color:var(--md-muted);border:1px solid var(--md-line);border-radius:6px;padding:0 6px}',
      '.md-radio{display:flex;align-items:center;gap:6px;font-size:11.5px;margin-top:7px;cursor:pointer}',
      '.md-prompt-text{width:100%;box-sizing:border-box;margin-top:7px;border:1px solid var(--md-border);border-radius:9px;background:rgba(255,255,255,.5);color:var(--md-text);font:inherit;font-size:11.5px;line-height:1.65;padding:7px 9px;outline:none;resize:vertical}',
      'body[data-ds-dark-theme] .md-prompt-text{background:rgba(255,255,255,.06)}',
      '.md-prompt-preview{margin:7px 0 0;padding:7px 9px;border-radius:9px;background:rgba(0,0,0,.04);font-size:11px;line-height:1.7;white-space:pre-wrap;max-height:180px;overflow:auto}',
      'body[data-ds-dark-theme] .md-prompt-preview{background:rgba(255,255,255,.05)}',
      '.md-prompt-vars{font-size:10.5px;color:var(--md-muted);margin-top:6px;line-height:1.6;word-break:break-all}',
      '.md-prompt-note{font-size:11px;color:var(--md-muted);margin-top:7px;padding:7px 9px;border-radius:9px;background:rgba(0,0,0,.04)}',
      'body[data-ds-dark-theme] .md-prompt-note{background:rgba(255,255,255,.05)}',
      '.md-conn{display:flex;align-items:center;gap:9px;margin-top:2px}',
      '.md-conn-ok{font-size:11.5px;color:#2f9e44;font-weight:600}',
      '.md-conn-error{font-size:11.5px;color:#d33}',
      'body[data-ds-dark-theme] .md-conn-error{color:#ff8787}',
      '.md-setup-error{margin-top:6px}',
      '.md-edit{display:flex;flex-direction:column;flex:1 1 auto;min-height:0}',
      '.md-edit-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;row-gap:6px;padding:8px 12px;border-bottom:1px solid var(--md-line);background:var(--md-glass);backdrop-filter:blur(14px);flex:0 0 auto;font-size:12px}',
      '.md-edit-note{font-size:11px;color:var(--md-muted)}',
      '.md-edit-note.dirty{color:#f08c00}',
      '.md-edit-path{font-size:10.5px;color:var(--md-muted);padding:6px 12px;border-bottom:1px dashed var(--md-line);word-break:break-all}',
      '.md-edit-area{flex:1 1 auto;min-height:0;width:100%;box-sizing:border-box;border:none;outline:none;resize:none;background:transparent;color:var(--md-text);font-family:"Cascadia Mono","Consolas","Courier New",monospace;font-size:14px;line-height:1.9;padding:14px 16px}',
      '.md-foot{display:flex;align-items:center;gap:7px;width:100%;height:28px;padding:0 9px;border-radius:8px;cursor:pointer;border:none;background:transparent;color:inherit;font-size:12px;font-family:inherit;opacity:.8}',
      '.md-foot:hover{background:color-mix(in srgb,currentColor 8%,transparent);opacity:1}',
      '.md-foot-icon{width:14px;height:14px;border-radius:5px;background:linear-gradient(135deg,#667eea,#764ba2);box-shadow:0 2px 6px rgba(102,126,234,.4);flex:0 0 auto}'
    ].join('')

    // ---------------------------------------------------------------- 工具

    function loadJson(key, fallback) {
      try {
        const raw = window.localStorage.getItem(key)
        return raw ? JSON.parse(raw) : fallback
      } catch (_) {
        return fallback
      }
    }

    function saveJson(key, value) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value))
      } catch (_) {
        // 存不下只影响持久化
      }
    }

    function readConfig() {
      return loadJson(K.config, null)
    }

    function writeConfig(config) {
      saveJson(K.config, config)
    }

    function splitParagraphs(content) {
      if (!content) return []
      return String(content)
        .split(/\n+/)
        .map((text) => text.trim())
        .filter(Boolean)
    }

    function dateText(value) {
      if (!value) return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return String(value)
      return date.toLocaleDateString()
    }

    function timeText(value) {
      if (!value) return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return String(value)
      return date.toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })
    }

    function wordText(words) {
      const n = Number(words) || 0
      if (n >= 10000) return (n / 10000).toFixed(1) + ' 万字'
      return n + ' 字'
    }

    function escapeRegExp(text) {
      return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }

    function coverGradient(seed) {
      let hash = 0
      const text = String(seed || '')
      for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) % 360
      return 'linear-gradient(135deg,hsl(' + hash + ' 62% 58%),hsl(' + ((hash + 42) % 360) + ' 58% 46%))'
    }

    function hueOf(text) {
      let hash = 0
      const value = String(text || '')
      for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) % 360
      return hash
    }

    async function mcpCall(config, name, args) {
      const response = await fetch(config.base, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          Authorization: 'Bearer ' + config.key,
          'X-MoDou-Publish': 'modou-plugin'
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'tools/call',
          params: { name: name, arguments: args || {} }
        })
      })
      let payload = null
      try {
        payload = await response.json()
      } catch (_) {
        payload = null
      }
      if (!response.ok) {
        const message = payload && payload.error && payload.error.message
        throw new Error(message || '请求失败（HTTP ' + response.status + '）')
      }
      if (!payload) throw new Error('墨斗返回了无法解析的响应')
      if (payload.error) throw new Error(payload.error.message || '调用失败')
      const result = payload.result
      if (!result) throw new Error('墨斗返回了空的工具结果')
      if (result.isError) {
        const text = result.content && result.content[0] && result.content[0].text
        throw new Error(text || '调用失败')
      }
      if (result.structuredContent) return result.structuredContent
      const text = result.content && result.content[0] && result.content[0].text
      if (!text) return null
      try {
        return JSON.parse(text)
      } catch (_) {
        return text
      }
    }

    /** 调本机 Host 的模型接口：不建会话 */
    async function callAi(prompt) {
      const response = await fetch('/plugin/modou/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt })
      })
      let payload = null
      try {
        payload = await response.json()
      } catch (_) {
        payload = null
      }
      if (!response.ok) {
        throw new Error((payload && payload.error) || 'AI 调用失败（HTTP ' + response.status + '）')
      }
      if (!payload || typeof payload.text !== 'string') throw new Error('AI 返回格式异常')
      if (!payload.text.trim()) throw new Error('模型没有返回内容')
      return payload.text
    }

    function parseJsonArray(text) {
      const cleaned = String(text || '').replace(/```json/gi, '```').replace(/```/g, '').trim()
      const start = cleaned.indexOf('[')
      const end = cleaned.lastIndexOf(']')
      if (start < 0 || end <= start) return []
      try {
        const parsed = JSON.parse(cleaned.slice(start, end + 1))
        return Array.isArray(parsed) ? parsed : []
      } catch (_) {
        return []
      }
    }

    // ---------------------------------------------------------------- 创作模式

    function activeSessionId(ctx) {
      try {
        const mounted = ctx.sidebarRight && ctx.sidebarRight.mounted
        const value = mounted && typeof mounted.getSnapshot === 'function' ? mounted.getSnapshot() : mounted
        return value || ''
      } catch (_) {
        return ''
      }
    }

    /** 会话服务在客户端上下文的两种取法都试一遍（不同 DSH 版本暴露方式不同） */
    function sessionsService(ctx) {
      try {
        if (ctx.sessions && typeof ctx.sessions.create === 'function') return ctx.sessions
      } catch (_) {
        // 继续尝试 ctx.get
      }
      try {
        const service = ctx.get('sessions')
        if (service && typeof service.create === 'function') return service
      } catch (_) {
        // 忽略
      }
      return null
    }

    function sessionEntries(ctx) {
      try {
        const sessions = sessionsService(ctx)
        const snapshot = sessions && sessions.list && sessions.list.getSnapshot()
        return snapshot && snapshot.byId ? Object.values(snapshot.byId) : []
      } catch (_) {
        return []
      }
    }

    /** 等会话出现在列表里再切换，避免侧栏视图在会话就绪前创建又被回收 */
    async function waitSessionListed(sessions, sessionId, timeoutMs = 1500) {
      const deadline = Date.now() + timeoutMs
      while (Date.now() < deadline) {
        try {
          const snapshot = sessions.list && sessions.list.getSnapshot()
          if (snapshot && snapshot.byId && snapshot.byId[sessionId]) return true
        } catch (_) {
          return false
        }
        await new Promise((resolve) => setTimeout(resolve, 80))
      }
      return false
    }

    /** 试开一次会话：能 ready 才算可用；失败/超时返回 false（用于清掉坏映射） */
    async function sessionCanOpen(sessions, sessionId) {
      let reference = null
      try {
        reference = sessions.retain(sessionId, { source: 'gateway' })
        await Promise.race([
          reference.ready,
          new Promise((_, reject) => setTimeout(() => reject(new Error('open-timeout')), 2000))
        ])
        return true
      } catch (_) {
        return false
      } finally {
        if (reference) {
          try {
            reference.release()
          } catch (_) {
            // 忽略释放异常
          }
        }
      }
    }

    /** 会话是否已被归档：归档的会话打不开，侧栏会报 reference is released */
    function isSessionArchived(ctx, sessionId) {
      try {
        const workspaces = ctx.get('workspaces')
        const snapshot = workspaces && workspaces.list && workspaces.list.getSnapshot()
        const ids = (snapshot && snapshot.archivedSessionIds) || []
        return ids.indexOf(sessionId) >= 0
      } catch (_) {
        return false
      }
    }

    async function ensureNovelSession(ctx, novel) {
      const sessions = sessionsService(ctx)
      if (!sessions || typeof sessions.create !== 'function') {
        throw new Error('当前 DSH 版本不支持从插件创建会话')
      }
      const storeKey = 'modou-panel:session:' + String(novel.id)
      let stored = ''
      try {
        stored = window.localStorage.getItem(storeKey) || ''
      } catch (_) {
        stored = ''
      }
      const list = sessionEntries(ctx)
      if (stored && list.some((item) => item.id === stored)) {
        // 归档的会话直接作废；其他半成品则试开，打不开也作废重建
        const archived = isSessionArchived(ctx, stored)
        if (!archived && (await sessionCanOpen(sessions, stored))) {
          return { id: stored, created: false }
        }
        console.warn('[modou] 旧会话已不可用，重新创建', stored, archived ? '(已归档)' : '')
        try {
          window.localStorage.removeItem(storeKey)
        } catch (_) {
          // 忽略
        }
      }

      const active = sessionEntries(ctx).find((item) => item.id === activeSessionId(ctx))
      const cwd = active && active.cwd ? active.cwd : undefined

      // 尽量把会话建在当前工作区里，否则新会话不属于任何工作区，切换时侧栏会拿不到会话面板
      let workspaceId = ''
      try {
        const workspaces = ctx.get('workspaces')
        const snapshot = workspaces && workspaces.list && workspaces.list.getSnapshot()
        const items = (snapshot && snapshot.items) || []
        const activeId = activeSessionId(ctx)
        const hit =
          items.find((item) => cwd && item.path === cwd) ||
          items.find((item) => activeId && (item.sessionIds || []).includes(activeId)) ||
          (items.length === 1 ? items[0] : null)
        if (hit) workspaceId = hit.workspaceId
      } catch (_) {
        // 拿不到工作区就退回只传 cwd
      }

      const createOptions = {}
      if (workspaceId) createOptions.workspaceId = workspaceId
      if (cwd) createOptions.cwd = cwd
      const created = await sessions.create(createOptions)
      await waitSessionListed(sessions, created)
      try {
        window.localStorage.setItem(storeKey, created)
      } catch (_) {
        // 忽略写入失败
      }
      return { id: created, created: true }
    }

    /** 长期持有的会话引用：发送消息后不要立刻 release，否则会和侧栏打开会话抢引用 */
    const heldSessionRefs = new Map()
    /** 切会话会卸载面板；重新挂载时用它把编辑态恢复出来 */
    let pendingEdit = null

    async function sendWithSessions(sessions, sessionId, text) {
      if (!sessions) {
        console.warn('[modou] 没有可用的 sessions 服务，无法发送')
        return false
      }

      try {
        let reference = heldSessionRefs.get(sessionId)
        if (!reference) {
          if (typeof sessions.retain !== 'function') {
            console.warn('[modou] sessions 服务没有 retain')
            return false
          }
          reference = sessions.retain(sessionId, { source: 'gateway' })
          heldSessionRefs.set(sessionId, reference)
        }

        await reference.ready
        const conversation = reference.binding.ctx.get('conversation')
        if (!conversation || typeof conversation.send !== 'function') {
          console.warn('[modou] 会话没有 conversation.send')
          return false
        }
        await conversation.send(text)
        return true
      } catch (error) {
        console.warn('[modou] 会话消息发送失败', error)
        heldSessionRefs.delete(sessionId)
        return false
      }
    }

    async function sendToSession(ctx, sessionId, text) {
      return sendWithSessions(sessionsService(ctx), sessionId, text)
    }

    const TIP_STORE = 'modou-panel:tips:v1'
    /** 线上 MCP 地址：新装用户不用手填，本地开发再手动改 */
    const DEFAULT_MCP_BASE = 'https://xn--2osw41a.cn/api/mcp'
    /** 本次页面生命周期内已发过开场的「会话+章节」；不读 localStorage，避免被历史脏标记挡住 */
    const sentTips = new Set()

    function readTips() {
      try {
        return JSON.parse(window.localStorage.getItem(TIP_STORE) || '{}') || {}
      } catch (_) {
        return {}
      }
    }

    function markTip(key) {
      try {
        const all = readTips()
        all[key] = Date.now()
        const entries = Object.entries(all).sort((a, b) => b[1] - a[1]).slice(0, 200)
        window.localStorage.setItem(TIP_STORE, JSON.stringify(Object.fromEntries(entries)))
      } catch (_) {
        // 忽略写入失败
      }
    }

    /** 读者身份：优先 DSH 账号（userId/昵称），其次设备标识，最后本地 UUID */
    async function resolveReader(ctx) {
      const key = (() => {
        try {
          let value = window.localStorage.getItem('modou-panel:reader-id') || ''
          if (!value) {
            value = 'reader-' + Math.random().toString(36).slice(2) + Date.now().toString(36)
            window.localStorage.setItem('modou-panel:reader-id', value)
          }
          return value
        } catch (_) {
          return 'reader-' + Math.random().toString(36).slice(2)
        }
      })()

      return { key: key, name: '未命名读者' }
    }

    function draftFileName(novelTitle, chapter) {
      const clean = (value) =>
        String(value || '')
          .replace(/[\\/:*?"<>|]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 40)
      const book = clean(novelTitle) || '未命名作品'
      const title = clean(chapter && chapter.title) || '未命名'
      return book + '-第' + (chapter ? chapter.index : 0) + '章-' + title + '.md'
    }

    async function postBridge(config) {
      const response = await fetch('/plugin/modou/bridge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base: config.base, key: config.key })
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error((payload && payload.error) || '注册墨斗工具失败')
      return payload
    }

    async function postDraft(draft) {
      const response = await fetch('/plugin/modou/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft)
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error((payload && payload.error) || '写入草稿失败')
      return payload
    }

    async function readDraft(cwd, file) {
      const query = new URLSearchParams({ cwd: cwd, file: file })
      const response = await fetch('/plugin/modou/draft?' + query.toString())
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error((payload && payload.error) || '读取草稿失败')
      return payload
    }

    async function deleteDraft(cwd, file) {
      const query = new URLSearchParams({ cwd: cwd, file: file })
      await fetch('/plugin/modou/draft?' + query.toString(), { method: 'DELETE' }).catch(() => {})
    }

    function stripQuotes(text) {
      return String(text || '').trim().replace(/^["“「]/, '').replace(/["”」]$/, '').trim()
    }

    /** 占位符的中文说明，用于输入框提示与校验报错 */
    const PROMPT_VAR_LABELS = {
      name: '你的 AI 名字',
      book: '本书简介与主角',
      book_title: '书名',
      chapter: '第几章与标题',
      content: '本章正文（带段落编号）',
      count: '要生成几条',
      cast: '群聊角色设定',
      cast_names: '群聊角色名',
      history: '最近聊天记录',
      user_text: '你刚说的话'
    }

    function promptVarHint(meta) {
      return meta.vars.map((key) => (PROMPT_VAR_LABELS[key] || key) + '{{' + key + '}}').join('、')
    }

    /** 提示词元信息：正文全部来自墨斗 prompts 表，这里只放展示用的元数据 */
    const PROMPT_META = [
      { code: 'DSH_PLUGIN_SUMMARY', label: '章节总结', vars: ['book', 'chapter', 'content'] },
      { code: 'DSH_PLUGIN_ROAST', label: '章节吐槽', vars: ['book', 'chapter', 'content'] },
      { code: 'DSH_PLUGIN_COMPANION_PROACTIVE', label: '伴读 · 主动消息', vars: ['name', 'book_title', 'chapter', 'count', 'book', 'content'] },
      { code: 'DSH_PLUGIN_COMPANION_REPLY', label: '伴读 · 回复', vars: ['name', 'book_title', 'chapter', 'book', 'content', 'history', 'user_text'] },
      { code: 'DSH_PLUGIN_GROUP_PROACTIVE', label: '群聊 · 主动消息', vars: ['name', 'cast_names', 'book_title', 'chapter', 'count', 'cast', 'book', 'content'] },
      { code: 'DSH_PLUGIN_GROUP_REPLY', label: '群聊 · 回复', vars: ['name', 'cast_names', 'book_title', 'chapter', 'cast', 'book', 'content', 'history', 'user_text'] }
    ]

    function renderPrompt(template, vars) {
      return String(template || '').replace(/\{\{(\w+)\}\}/g, (match, key) => {
        const value = vars ? vars[key] : undefined
        return value === undefined || value === null ? '' : String(value)
      })
    }

    // ---------------------------------------------------------------- 上下文拼装

    function chapterDigest(paragraphs, limit) {
      const max = limit || 7000
      return paragraphs
        .map((text, index) => '[' + index + '] ' + String(text).slice(0, 400))
        .join('\n')
        .slice(0, max)
    }

    function bookBrief(novel) {
      if (!novel) return ''
      const parts = []
      if (novel.title) parts.push('《' + novel.title + '》')
      if (novel.description) parts.push('简介：' + String(novel.description).slice(0, 200))
      if (novel.main_character && novel.main_character.name) parts.push('主角：' + novel.main_character.name)
      return parts.join('；')
    }

    function recentChat(messages, count) {
      return (messages || [])
        .slice(-(count || 10))
        .map((item) => (item.speaker || item.role === 'me' ? item.speaker || '我' : 'AI') + '：' + item.text)
        .join('\n')
    }

    // ---------------------------------------------------------------- 设置

    function SetupForm(props) {
      const initial = props.config || { base: DEFAULT_MCP_BASE, key: '' }
      const [base, setBase] = useState(initial.base)
      const [key, setKey] = useState(initial.key)
      const settings = props.settings || {}
      const [aiName, setAiName] = useState(settings.aiName || '墨斗')
      const [connState, setConnState] = useState('idle')
      const [connError, setConnError] = useState('')
      const [saveError, setSaveError] = useState('')

      const handleConnectClick = async () => {
        setConnState('busy')
        setConnError('')
        try {
          await props.onConnect({ base: base.trim(), key: key.trim() })
          setConnState('ok')
        } catch (error) {
          setConnState('fail')
          setConnError((error && error.message) || '连接失败')
        }
      }

      const validatePrompts = () => {
        const errors = []
        PROMPT_META.forEach((meta) => {
          if (((props.promptModes || {})[meta.code] || 'default') !== 'custom') return
          const text = String((props.promptCustom || {})[meta.code] || '')
          if (!text.trim()) {
            errors.push('「' + meta.label + '」的提示词不能为空')
            return
          }
          const missing = meta.vars.filter((key) => text.indexOf('{{' + key + '}}') < 0)
          if (missing.length) {
            errors.push(
              '「' + meta.label + '」缺少占位符：' + missing.map((key) => (PROMPT_VAR_LABELS[key] || key) + '{{' + key + '}}').join('、')
            )
          }
        })
        return errors
      }

      const handleSaveClick = () => {
        const errors = validatePrompts()
        if (errors.length) {
          setSaveError(errors.join('；'))
          return
        }
        setSaveError('')
        props.onSave({ base: base.trim(), key: key.trim(), aiName: aiName.trim() || '墨斗' })
      }

      const toggle = (name) => {
        props.onToggle(name, !settings[name])
      }

      const toggleRow = (name, title, desc) =>
        h(
          'label',
          { className: 'md-toggle' },
          h(
            'span',
            { className: 'md-toggle-text' },
            h('span', { className: 'md-toggle-title' }, title),
            h('span', { className: 'md-toggle-desc' }, desc)
          ),
          h('input', { type: 'checkbox', checked: !!settings[name], onChange: () => toggle(name) }),
          h('span', { className: 'md-switch' })
        )

      return h(
        'div',
        { className: 'md-setup' },
        h(
          'div',
          { className: 'md-setup-head' },
          h('div', { className: 'md-setup-title' }, '设置'),
          h('div', { className: 'md-setup-sub' }, '连接墨斗，调教陪你读的这位 AI')
        ),
        props.error ? h('div', { className: 'md-error' }, props.error) : null,

        h(
          'div',
          { className: 'md-group' },
          h('div', { className: 'md-group-title' }, '连接墨斗'),
          h(
            'div',
            { className: 'md-field' },
            h('span', { className: 'md-field-label' }, 'MCP 地址'),
            h(
              'div',
              { className: 'md-field-row' },
              h('input', {
                type: 'text',
                value: base,
                placeholder: DEFAULT_MCP_BASE,
                onChange: (event) => setBase(event.target.value)
              }),
              h('button', { className: 'md-btn md-btn-xs', onClick: () => setBase(DEFAULT_MCP_BASE) }, '填入')
            ),
            h(
              'div',
              { className: 'md-field-hint' },
              '一般不用改，默认是：' + DEFAULT_MCP_BASE + '。点「填入」，这个地址就会填进输入框。'
            )
          ),
          h(
            'label',
            { className: 'md-field' },
            h('span', { className: 'md-field-label' }, 'Agent 密钥'),
            h('input', {
              type: 'password',
              value: key,
              placeholder: 'md_...',
              onChange: (event) => setKey(event.target.value)
            })
          ),
          h(
            'div',
            { className: 'md-field-hint' },
            '没有密钥？',
            h(
              'a',
              {
                className: 'md-link',
                href: 'https://xn--2osw41a.cn/#/dsh-plugin',
                target: '_blank',
                rel: 'noreferrer noopener'
              },
              '去墨斗 DSH 页面创建一个'
            ),
            '（免费账号只能建只读密钥）'
          ),
          h(
            'div',
            { className: 'md-conn' },
            h(
              'button',
              {
                className: 'md-btn md-btn-primary md-conn-btn',
                disabled: connState === 'busy' || !base.trim() || !key.trim(),
                onClick: handleConnectClick
              },
              connState === 'busy' ? '连接中…' : '连接'
            ),
            connState === 'ok'
              ? h('span', { className: 'md-conn-ok' }, '✓ 已连接')
              : connState === 'fail'
                ? h('span', { className: 'md-conn-error' }, connError)
                : h('span', { className: 'md-conn-idle' }, '先连接，确认地址与密钥可用')
          )
        ),

        h(
          'div',
          { className: 'md-group' },
          h('div', { className: 'md-group-title' }, 'AI 角色'),
          h(
            'label',
            { className: 'md-field' },
            h('span', { className: 'md-field-label' }, '给它起个名字'),
            h('input', {
              type: 'text',
              value: aiName,
              placeholder: '墨斗',
              maxLength: 12,
              onChange: (event) => setAiName(event.target.value)
            })
          ),
          h('div', { className: 'md-field-hint' }, '聊天里它会用这个名字说话，默认「墨斗」。')
        ),

        h(
          'div',
          { className: 'md-group' },
          h('div', { className: 'md-group-title' }, 'AI 行为'),
          toggleRow('autoSummary', '自动总结章节', '打开新章时自动生成一段有态度的总结'),
          toggleRow('autoRoast', '自动吐槽', '打开新章时自动吐槽 1–5 处'),
          toggleRow('autoChat', 'AI 聊天自动消息', '允许 AI 与角色在伴读、群聊里主动开口')
        ),

        h(
          'div',
          { className: 'md-group' },
          h('div', { className: 'md-group-title' }, '提示词'),
          h(
            'div',
            { className: 'md-prompt-status' },
            h(
              'span',
              null,
              props.promptStatus === 'ready'
                ? '已加载 ' + Object.keys(props.prompts || {}).length + ' 条墨斗默认提示词'
                : props.promptStatus === 'loading'
                  ? '正在拉取墨斗默认提示词…'
                  : props.promptStatus === 'error'
                    ? '没拉到墨斗默认提示词，请确认后端已重启'
                    : '还没拉取提示词'
            ),
            h('button', { className: 'md-btn md-btn-xs', onClick: () => props.onRefreshPrompts() }, '重新拉取')
          ),
          h('div', { className: 'md-field-hint' }, '每一项二选一：用墨斗默认，或自定义（只保存在本机）。'),
          PROMPT_META.map((meta) => {
            const mode = (props.promptModes || {})[meta.code] || 'default'
            const custom = (props.promptCustom || {})[meta.code] || ''
            return h(
              'div',
              { className: 'md-prompt-item', key: meta.code },
              h(
                'div',
                { className: 'md-prompt-row' },
                h('span', { className: 'md-prompt-label' }, meta.label),
                h(
                  'div',
                  { className: 'md-seg md-seg-sm' },
                  h(
                    'button',
                    {
                      className: 'md-seg-item' + (mode === 'default' ? ' active' : ''),
                      onClick: () => props.onPromptMode(meta.code, 'default')
                    },
                    '墨斗默认'
                  ),
                  h(
                    'button',
                    {
                      className: 'md-seg-item' + (mode === 'custom' ? ' active' : ''),
                      onClick: () => props.onPromptMode(meta.code, 'custom')
                    },
                    '自定义'
                  )
                )
              ),
              mode === 'custom'
                ? h(
                    'div',
                    { className: 'md-prompt-edit' },
                    h('textarea', {
                      className: 'md-prompt-text',
                      rows: 6,
                      value: custom,
                      placeholder: '必须包含：' + promptVarHint(meta),
                      onChange: (event) => props.onPromptCustom(meta.code, event.target.value)
                    }),
                    h('div', { className: 'md-prompt-vars' }, '必须包含：' + promptVarHint(meta))
                  )
                : null
            )
          }),
          saveError ? h('div', { className: 'md-error md-setup-error' }, saveError) : null
        ),

        h(
          'div',
          { className: 'md-setup-actions' },
          h(
            'button',
            {
              className: 'md-btn md-btn-primary md-btn-wide',
              disabled: props.busy || !base.trim() || !key.trim(),
              onClick: handleSaveClick
            },
            props.busy ? '保存中…' : '保存并返回'
          ),
          h('div', { className: 'md-version' }, '当前插件版本：' + PLUGIN_VERSION)
        )
      )
    }

    // ---------------------------------------------------------------- 主面板

    function makePanel(ctx) {
      return function Panel() {
        const [config, setConfig] = useState(readConfig)
        const [editing, setEditing] = useState(false)
        const [busy, setBusy] = useState(false)
        const [error, setError] = useState('')
        const [notice, setNotice] = useState('')
        const [me, setMe] = useState(null)

        const [stage, setStage] = useState('shelf')
        const [novels, setNovels] = useState([])
        const [refreshing, setRefreshing] = useState(false)
        const [novel, setNovel] = useState(null)
        const [novelListItem, setNovelListItem] = useState(null)
        const [characters, setCharacters] = useState([])
        const [chapters, setChapters] = useState([])
        const [chapter, setChapter] = useState(null)
        const [paragraphs, setParagraphs] = useState([])
        const [hoverChar, setHoverChar] = useState(null)
        const [flashIndex, setFlashIndex] = useState(null)

        const [settings, setSettings] = useState(() => ({
          aiName: '墨斗',
          autoSummary: true,
          autoRoast: true,
          autoChat: true,
          ...loadJson(K.settings, {})
        }))
        const [summaries, setSummaries] = useState(() => loadJson(K.summaries, {}))
        const [roasts, setRoasts] = useState(() => loadJson(K.roasts, {}))
        const [companion, setCompanion] = useState(() => loadJson(K.companion, {}))
        const [groupChat, setGroupChat] = useState(() => loadJson(K.group, {}))
        const [openPanel, setOpenPanel] = useState(null)
        const [gen, setGen] = useState({})
        const [prompts, setPrompts] = useState({})
        const [promptStatus, setPromptStatus] = useState('idle')
        const [promptModes, setPromptModes] = useState(() => loadJson(K.promptModes, {}))
        const [promptCustom, setPromptCustom] = useState(() => loadJson(K.promptCustom, {}))
        const [readerPrefs, setReaderPrefs] = useState(() => ({
          theme: 'default',
          fontSize: 15,
          ...loadJson(K.readerPrefs, {})
        }))
        const [editState, setEditState] = useState(null)
        const editRef = useRef(null)
        const editTimer = useRef(null)
        const editorFocused = useRef(false)
        const [reader, setReader] = useState({ key: '', name: '未命名读者' })
        const [commentData, setCommentData] = useState({ counts: {}, comments: [] })
        const [commentPanel, setCommentPanel] = useState(null)
        const [commentDraft, setCommentDraft] = useState('')
        const [commentBusy, setCommentBusy] = useState(false)
        const [commentError, setCommentError] = useState('')
        const [writeTipOpen, setWriteTipOpen] = useState(false)
        const [draftCompanion, setDraftCompanion] = useState('')
        const [draftGroup, setDraftGroup] = useState('')

        const noticeTimer = useRef(null)
        const paragraphRefs = useRef({})
        const chatListRef = useRef(null)
        const openPanelRef = useRef(null)
        const proactiveDone = useRef({})
        const timersRef = useRef([])
        openPanelRef.current = openPanel
        const aiName = settings.aiName || '墨斗'

        const flash = useCallback((text) => {
          setNotice(text)
          if (noticeTimer.current) clearTimeout(noticeTimer.current)
          noticeTimer.current = setTimeout(() => setNotice(''), 4000)
        }, [])

        const guard = useCallback(async (task) => {
          setBusy(true)
          setError('')
          try {
            await task()
          } catch (err) {
            setError(err && err.message ? err.message : String(err))
          } finally {
            setBusy(false)
          }
        }, [])

        const persistSettings = useCallback((next) => {
          setSettings(next)
          saveJson(K.settings, next)
        }, [])

        const toggleSetting = useCallback((name, value) => {
          persistSettings({ ...settings, [name]: value })
        }, [persistSettings, settings])

        const refreshPrompts = useCallback(async (cfg) => {
          setPromptStatus('loading')
          try {
            const data = await mcpCall(cfg, 'get_prompts', {})
            const map = (data && data.prompts) || {}
            setPrompts(map)
            setPromptStatus(Object.keys(map).length ? 'ready' : 'error')
          } catch (_) {
            setPromptStatus('error')
          }
        }, [])

        const promptFor = useCallback((code) => {
          const mode = promptModes[code] || 'default'
          if (mode === 'custom') {
            const custom = promptCustom[code]
            if (!custom || !String(custom).trim()) throw new Error('「' + code + '」的自定义提示词是空的')
            return custom
          }
          const official = prompts[code]
          if (!official || !String(official).trim()) throw new Error('墨斗默认提示词没加载到，请到设置里点「重新拉取」')
          return official
        }, [promptModes, promptCustom, prompts])

        const setPromptMode = useCallback((code, mode) => {
          setPromptModes((prev) => {
            const next = { ...prev, [code]: mode }
            saveJson(K.promptModes, next)
            return next
          })
        }, [])

        const updatePromptCustom = useCallback((code, text) => {
          setPromptCustom((prev) => {
            const next = { ...prev, [code]: text }
            saveJson(K.promptCustom, next)
            return next
          })
        }, [])

        const setReaderTheme = useCallback((theme) => {
          setReaderPrefs((prev) => {
            const next = { ...prev, theme: theme }
            saveJson(K.readerPrefs, next)
            return next
          })
        }, [])

        const changeFontSize = useCallback((delta) => {
          setReaderPrefs((prev) => {
            const size = Math.min(22, Math.max(13, (Number(prev.fontSize) || 15) + delta))
            const next = { ...prev, fontSize: size }
            saveJson(K.readerPrefs, next)
            return next
          })
        }, [])

        useEffect(() => {
          editRef.current = editState
        }, [editState])

        // 切换会话会卸载本面板；重新挂载时恢复刚才的编辑态，避免第一次点创作模式落到书架
        useEffect(() => {
          if (!pendingEdit) return
          const prepared = pendingEdit
          pendingEdit = null
          const state = {
            cwd: prepared.cwd,
            sessionId: prepared.sessionId,
            file: prepared.file,
            path: prepared.path,
            novelId: prepared.novel.id,
            chapterId: prepared.chapter.id,
            content: prepared.content,
            saved: prepared.saved,
            baseVersion: prepared.baseVersion,
            dirty: prepared.content !== prepared.saved,
            saving: false,
            note: '草稿已就绪'
          }
          editRef.current = state
          setNovel(prepared.novel)
          setChapter(prepared.chapter)
          setParagraphs(splitParagraphs(prepared.content))
          setStage('reader')
          setEditState(state)
        }, [])

        // ---------------------------------------------------------- 创作模式

        const enterEdit = useCallback(() => {
          return guard(async () => {
            if (!chapter || !novel) return
            const sessions = sessionEntries(ctx)
            const active = sessions.find((item) => item.id === activeSessionId(ctx))
            let cwd = active && active.cwd ? active.cwd : ''
            if (!cwd) {
              const withCwd = sessions.find((item) => item.cwd)
              cwd = withCwd ? withCwd.cwd : ''
            }
            if (!cwd) throw new Error('找不到工作目录：请先在带工作区的会话里打开墨斗')

            const sessionsApi = sessionsService(ctx)
            const session = await ensureNovelSession(ctx, novel)
            const workspace = ctx.get('uiWorkspace')
            const openSession = () => {
              if (activeSessionId(ctx) === session.id) return
              if (workspace && typeof workspace.openSession === 'function') {
                try {
                  workspace.openSession(session.id)
                } catch (error) {
                  console.warn('[modou] 打开会话失败', error)
                }
              }
            }

            const file = draftFileName(novel.title || '', chapter)
            await postBridge(config).catch((error) => console.warn('[modou] 墨斗工具桥接失败', error))

            // 已有草稿就沿用它，避免面板重开后把 Agent 的未保存改动冲掉
            const existing = await readDraft(cwd, file).catch(() => null)
            const seeded = existing && existing.exists
              ? existing
              : await postDraft({ cwd: cwd, file: file, content: chapter.content || '' })
            const initialContent = existing && existing.exists ? existing.content : chapter.content || ''

            const state = {
              cwd: cwd,
              sessionId: session.id,
              file: file,
              path: seeded.path,
              novelId: novel.id,
              chapterId: chapter.id,
              content: initialContent,
              saved: chapter.content || '',
              baseVersion: chapter.version,
              dirty: initialContent !== (chapter.content || ''),
              saving: false,
              note: '草稿已就绪'
            }
            editRef.current = state
            setEditState(state)
            // 切会话后面板会被卸载，先留一份，重新挂载时恢复编辑器
            pendingEdit = {
              novel: novel,
              chapter: chapter,
              sessionId: session.id,
              cwd: cwd,
              file: file,
              path: seeded.path,
              content: initialContent,
              saved: chapter.content || '',
              baseVersion: chapter.version
            }

            const tipKey = session.id + ':' + String(chapter.id)
            const shouldSend = session.created || !sentTips.has(tipKey)
            if (!shouldSend) {
              openSession()
              return
            }

            const chapterLabel = '第 ' + chapter.index + ' 章「' + (chapter.title || '') + '」'
            const tip = session.created
              ? '【墨斗创作】接下来我们共同编辑，精修小说：《' +
                (novel.title || '') +
                '》。\n\nnovel_id：' +
                novel.id +
                '\n草稿文件：' +
                seeded.path +
                '\n请直接修改这个文件（用 edit / write）。\n\n' +
                '请先阅读小说的设定信息，再阅读我们将要精修的 ' +
                chapterLabel +
                '（chapter_id：' +
                chapter.id +
                '），阅读完成后告诉我“阅读完成”即可。'
              : '接下来我们要继续优化 ' +
                chapterLabel +
                '（novel_id：' +
                novel.id +
                '，chapter_id：' +
                chapter.id +
                '）。\n\n草稿文件：' +
                seeded.path +
                '\n请先阅读本章，阅读完成后告诉我“阅读完成”即可。'
            // 先确保开场消息落进会话，再切换；发送失败就留在编辑器，不会丢进空对话
            const sent = await sendWithSessions(sessionsApi, session.id, tip)
            if (!sent) {
              pendingEdit = null
              setEditState((prev) =>
                prev ? { ...prev, note: '开场消息没发出去：点右上角「打开会话」后，把草稿路径发给 Agent' } : prev
              )
              return
            }
            markTip(tipKey)
            sentTips.add(tipKey)

            // 只切一次：切会话会关闭右侧面板并卸载插件，卸载后再读 ctx 会误判成“没切过去”，
            // 二次 openSession 反而会让侧栏把刚建好的会话视图回收掉（reference is released）。
            try {
              if (workspace && typeof workspace.openSession === 'function') {
                workspace.openSession(session.id)
              }
            } catch (error) {
              console.warn('[modou] 打开会话失败', error)
            }
            console.log('[modou] 创作模式已切到会话', session.id)
          })
        }, [chapter, ctx, guard, novel])


        const exitEdit = useCallback(() => {
          if (editTimer.current) {
            clearTimeout(editTimer.current)
            editTimer.current = null
          }
          pendingEdit = null
          editRef.current = null
          setEditState(null)
        }, [])

        const updateEditContent = useCallback((text) => {
          setEditState((prev) => (prev ? { ...prev, content: text, dirty: text !== prev.saved } : prev))
          if (editTimer.current) clearTimeout(editTimer.current)
          editTimer.current = setTimeout(() => {
            const current = editRef.current
            if (!current) return
            postDraft({
              cwd: current.cwd,
              file: current.file,
              content: current.content
            }).catch(() => {})
          }, 600)
        }, [])

        const saveEdit = useCallback(() => {
          return guard(async () => {
            const current = editRef.current
            if (!current) return
            setEditState((prev) => (prev ? { ...prev, saving: true, note: '正在保存…' } : prev))
            try {
              const args = { chapter_id: current.chapterId, content: current.content }
              if (current.baseVersion) args.expected_version = current.baseVersion
              const result = await mcpCall(config, 'update_chapter', args)
              const version = result && result.version ? result.version : current.baseVersion
              setEditState((prev) =>
                prev
                  ? { ...prev, saved: prev.content, dirty: false, saving: false, baseVersion: version, note: '已保存到墨斗' }
                  : prev
              )
              setChapter((prev) => (prev ? { ...prev, content: current.content, version: version } : prev))
              setParagraphs(splitParagraphs(current.content))

              setSummaries((prev) => {
                if (!prev[String(current.chapterId)]) return prev
                const next = { ...prev }
                delete next[String(current.chapterId)]
                saveJson(K.summaries, next)
                return next
              })
              setRoasts((prev) => {
                if (!prev[String(current.chapterId)]) return prev
                const next = { ...prev }
                delete next[String(current.chapterId)]
                saveJson(K.roasts, next)
                return next
              })
              flash('已保存到墨斗')
            } catch (error) {
              setEditState((prev) =>
                prev ? { ...prev, saving: false, note: '保存失败：' + ((error && error.message) || '未知错误') } : prev
              )
            }
          })
        }, [config, flash, guard])

        useEffect(() => {
          const path = editState ? editState.path : ''
          if (!path) return undefined
          const timer = setInterval(async () => {
            if (editorFocused.current) return
            const current = editRef.current
            if (!current) return
            try {
              const data = await readDraft(current.cwd, current.file)
              if (!data || !data.exists) return
              setEditState((prev) => {
                if (!prev || prev.content === data.content) return prev
                return { ...prev, content: data.content, dirty: data.content !== prev.saved }
              })
            } catch (_) {
              // 轮询失败静默
            }
          }, 1500)
          return () => clearInterval(timer)
        }, [editState ? editState.path : ''])

        // ---------------------------------------------------------- 书架 / 详情

        const loadNovels = useCallback((cfg) => {
          return mcpCall(cfg, 'list_novels', {}).then((data) => {
            setNovels((data && data.novels) || [])
            // 正在编辑时不要被启动/刷新流程踢回书架（切会话后面板重挂载会走这里）
            if (editRef.current) return
            setStage('shelf')
            setNovel(null)
            setNovelListItem(null)
            setCharacters([])
            setChapters([])
            setChapter(null)
            setParagraphs([])
            setOpenPanel(null)
          })
        }, [])

        useEffect(() => {
          if (!config) return
          guard(async () => {
            const identity = await mcpCall(config, 'whoami', {})
            setMe(identity)
            await refreshPrompts(config)
            await loadNovels(config)
          })
        }, [config, guard, loadNovels, refreshPrompts])

        const handleSaveConfig = useCallback((next) => {
          return guard(async () => {
            const connection = { base: next.base, key: next.key }
            const identity = await mcpCall(connection, 'whoami', {})
            writeConfig(connection)
            const name = String(next.aiName || '').trim() || '墨斗'
            const merged = { ...settings, aiName: name }
            setSettings(merged)
            saveJson(K.settings, merged)
            setMe(identity)
            setEditing(false)
            setConfig(connection)
            await refreshPrompts(connection)
            await loadNovels(connection)
          })
        }, [guard, loadNovels, refreshPrompts, settings])

        const handleConnect = useCallback(async (connection) => {
          const identity = await mcpCall(connection, 'whoami', {})
          writeConfig(connection)
          setConfig(connection)
          setMe(identity)
          await refreshPrompts(connection)
        }, [refreshPrompts])

        const refreshShelf = useCallback(async () => {
          if (!config || refreshing) return
          setRefreshing(true)
          try {
            await loadNovels(config)
          } catch (error) {
            setError((error && error.message) || '刷新失败')
          } finally {
            setRefreshing(false)
          }
        }, [config, loadNovels, refreshing])

        const openNovel = useCallback((item) => {
          return guard(async () => {
            pendingEdit = null
            const [detail, chapterData, characterData] = await Promise.all([
              mcpCall(config, 'get_novel', { novel_id: item.id }).catch(() => null),
              mcpCall(config, 'list_chapters', { novel_id: item.id }),
              mcpCall(config, 'get_novel_characters', { novel_id: item.id }).catch(() => ({ characters: [] }))
            ])
            setNovel(detail || { id: item.id, title: item.title })
            setNovelListItem(item)
            setCharacters((characterData && characterData.characters) || [])
            setChapters((chapterData && chapterData.chapters) || [])
            setStage('detail')
            refreshPrompts(config)
          })
        }, [config, guard, refreshPrompts])

        const backToShelf = useCallback(() => {
          pendingEdit = null
          setEditState(null)
          editRef.current = null
          setStage('shelf')
          setNovel(null)
          setNovelListItem(null)
          setChapter(null)
          setParagraphs([])
          setOpenPanel(null)
        }, [])

        const backToDetail = useCallback(() => {
          setEditState(null)
          editRef.current = null
          setStage('detail')
          setChapter(null)
          setParagraphs([])
          setOpenPanel(null)
        }, [])

        // ---------------------------------------------------------- 聊天存储

        function pruneChats(store) {
          const entries = Object.entries(store)
          if (entries.length <= MAX_BOOKS) return store
          entries.sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0))
          return Object.fromEntries(entries.slice(0, MAX_BOOKS))
        }

        const appendChat = useCallback((kind, bookId, messages) => {
          if (!bookId || !messages.length) return
          const setter = kind === 'companion' ? setCompanion : setGroupChat
          const key = kind === 'companion' ? K.companion : K.group
          setter((prev) => {
            const record = prev[bookId] || { messages: [], unread: 0, updatedAt: 0 }
            const unread = openPanelRef.current === kind ? 0 : (record.unread || 0) + messages.length
            const next = {
              ...prev,
              [bookId]: {
                messages: record.messages.concat(messages).slice(-MAX_MESSAGES),
                unread: unread,
                updatedAt: Date.now()
              }
            }
            const pruned = pruneChats(next)
            saveJson(key, pruned)
            return pruned
          })
        }, [])

        const chatKey = novel ? String(novel.id) : ''
        const companionRecord = (companion[chatKey] || { messages: [], unread: 0 })
        const groupRecord = (groupChat[chatKey] || { messages: [], unread: 0 })

        // 群聊消息错开到达，而不是一次性刷出来
        const scheduleChat = useCallback((kind, bookId, messages) => {
          let delay = 300
          messages.forEach((message) => {
            delay += 700 + Math.random() * 600
            const timer = setTimeout(() => appendChat(kind, bookId, [message]), delay)
            timersRef.current.push(timer)
          })
        }, [appendChat])

        useEffect(() => () => {
          timersRef.current.forEach((timer) => clearTimeout(timer))
          timersRef.current = []
        }, [])

        const openDrawer = useCallback((kind) => {
          setOpenPanel((prev) => (prev === kind ? null : kind))
          if (kind === 'companion' || kind === 'group') {
            const setter = kind === 'companion' ? setCompanion : setGroupChat
            const key = kind === 'companion' ? K.companion : K.group
            setter((prev) => {
              const record = prev[chatKey]
              if (!record || !record.unread) return prev
              const next = { ...prev, [chatKey]: { ...record, unread: 0 } }
              saveJson(key, next)
              return next
            })
          }
        }, [chatKey])

        // ---------------------------------------------------------- AI 生成

        const chapterId = chapter ? String(chapter.id) : ''

        const generateSummary = useCallback(async (detail, paragraphList, force) => {
          const id = String(detail.id)
          if (!force && summaries[id]) return
          if (gen.summary) return
          setGen((prev) => ({ ...prev, summary: true }))
          try {
            const prompt = renderPrompt(promptFor('DSH_PLUGIN_SUMMARY'), {
              book: bookBrief(novel),
              chapter: '第 ' + (detail.index || '') + ' 章「' + (detail.title || '') + '」',
              content: chapterDigest(paragraphList, 6000)
            })
            const text = stripQuotes(await callAi(prompt))
            setSummaries((prev) => {
              const next = { ...prev, [id]: { text: text, at: Date.now() } }
              saveJson(K.summaries, next)
              return next
            })
          } catch (err) {
            flash('总结失败：' + ((err && err.message) || '未知错误'))
          } finally {
            setGen((prev) => ({ ...prev, summary: false }))
          }
        }, [flash, gen.summary, novel, promptFor, summaries])

        const generateRoast = useCallback(async (detail, paragraphList) => {
          const id = String(detail.id)
          if (roasts[id]) return
          if (gen.roast) return
          setGen((prev) => ({ ...prev, roast: true }))
          try {
            const prompt = renderPrompt(promptFor('DSH_PLUGIN_ROAST'), {
              book: bookBrief(novel),
              chapter: '第 ' + (detail.index || '') + ' 章「' + (detail.title || '') + '」',
              content: chapterDigest(paragraphList, 6000)
            })
            const items = parseJsonArray(await callAi(prompt))
              .map((item) => ({
                paragraph: Number(item && item.paragraph_index),
                quote: String((item && item.quote) || '').slice(0, 60),
                text: String((item && item.text) || '').slice(0, 60)
              }))
              .filter((item) => Number.isInteger(item.paragraph) && item.paragraph >= 0 && item.text)
              .slice(0, 5)
            if (!items.length) throw new Error('没有拿到有效的吐槽')
            setRoasts((prev) => {
              const next = { ...prev, [id]: { items: items, at: Date.now() } }
              saveJson(K.roasts, next)
              return next
            })
          } catch (err) {
            flash('吐槽失败：' + ((err && err.message) || '未知错误'))
          } finally {
            setGen((prev) => ({ ...prev, roast: false }))
          }
        }, [flash, gen.roast, novel, promptFor, roasts])

        const groupCast = useCallback(() => {
          if (!characters.length) return []
          const main = characters.find((item) => item.is_main_character) || characters[0]
          const others = characters.filter((item) => item !== main)
          const supports = others
            .filter((item) => String(item.role_position || '').indexOf('配角') >= 0)
            .slice(0, 2)
          const fill = others.filter((item) => supports.indexOf(item) < 0).slice(0, 2 - supports.length)
          return [main].concat(supports, fill).filter(Boolean).slice(0, 3)
        }, [characters])

        const generateProactive = useCallback(async (detail, paragraphList) => {
          if (!settings.autoChat) return
          const key = String(detail.id)
          if (proactiveDone.current[key]) return
          proactiveDone.current[key] = true

          const bookId = String(novel.id)
          const count = Math.floor(Math.random() * 6)
          if (!count) return

          // 伴读
          try {
            const prompt = renderPrompt(promptFor('DSH_PLUGIN_COMPANION_PROACTIVE'), {
              name: aiName,
              book_title: novel.title || '',
              chapter: '第 ' + (detail.index || '') + ' 章「' + (detail.title || '') + '」',
              count: count,
              book: bookBrief(novel),
              content: chapterDigest(paragraphList, 4500)
            })
            const list = parseJsonArray(await callAi(prompt)).map((item) => String(item).trim()).filter(Boolean).slice(0, count)
            if (list.length) {
              appendChat('companion', bookId, list.map((text) => ({ id: 'p-' + Date.now() + '-' + Math.random(), speaker: aiName, role: 'ai', text: text, at: Date.now() })))
            }
          } catch (err) {
            console.warn('[modou] 伴读主动消息失败', err)
          }

          // 群聊
          try {
            const cast = groupCast()
            if (!cast.length) return
            const names = cast.map((item) => item.name).join('、')
            const prompt = renderPrompt(promptFor('DSH_PLUGIN_GROUP_PROACTIVE'), {
              name: aiName,
              cast_names: names,
              book_title: novel.title || '',
              chapter: '第 ' + (detail.index || '') + ' 章「' + (detail.title || '') + '」',
              count: count,
              cast: cast.map((item) => item.name + '：' + [item.personality, item.role_position, item.relationship].filter(Boolean).join('；')).join('\n'),
              book: bookBrief(novel),
              content: chapterDigest(paragraphList, 4500)
            })
            const list = parseJsonArray(await callAi(prompt)).slice(0, count)
            const allowed = [aiName].concat(cast.map((item) => item.name))
            const messages = list
              .map((item) => {
                const speaker = String((item && item.speaker) || '').trim()
                return {
                  id: 'g-' + Date.now() + '-' + Math.random(),
                  speaker: allowed.indexOf(speaker) >= 0 ? speaker : aiName,
                  text: String((item && item.text) || '').trim().slice(0, 300),
                  at: Date.now()
                }
              })
              .filter((item) => item.text)
            if (messages.length) scheduleChat('group', bookId, messages)
          } catch (err) {
            console.warn('[modou] 群聊主动消息失败', err)
          }
        }, [aiName, appendChat, groupCast, novel, promptFor, scheduleChat, settings.autoChat])

        // ---------------------------------------------------------- 章节

        const openChapter = useCallback((item) => {
          return guard(async () => {
            pendingEdit = null
            setEditState(null)
            editRef.current = null
            const detail = await mcpCall(config, 'get_chapter', { novel_id: novel.id, chapter_id: item.id })
            const paragraphList = splitParagraphs(detail.content)
            setChapter(detail)
            setParagraphs(paragraphList)
            setOpenPanel(null)
            setHoverChar(null)
            setStage('reader')

            if (settings.autoSummary) generateSummary(detail, paragraphList)
            if (settings.autoRoast) generateRoast(detail, paragraphList)
            generateProactive(detail, paragraphList)
          })
        }, [config, generateProactive, generateRoast, generateSummary, guard, novel, settings])

        const goChapter = useCallback((direction) => {
          if (!chapter) return
          const index = chapters.findIndex((item) => String(item.id) === String(chapter.id))
          const target = chapters[index + direction]
          if (target) openChapter(target)
        }, [chapter, chapters, openChapter])

        const jumpToParagraph = useCallback((index) => {
          const element = paragraphRefs.current[index]
          if (element && typeof element.scrollIntoView === 'function') {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }
          setFlashIndex(index)
          setTimeout(() => setFlashIndex(null), 1800)
        }, [])

        const scrollChatToBottom = useCallback(() => {
          const element = chatListRef.current
          if (element) element.scrollTop = element.scrollHeight
        }, [])

        useEffect(() => {
          scrollChatToBottom()
        }, [openPanel, companionRecord.messages.length, groupRecord.messages.length, scrollChatToBottom])

        // ---------------------------------------------------------- 聊天发送

        const sendCompanion = useCallback(async () => {
          const text = draftCompanion.trim()
          if (!text || gen.companion) return
          const bookId = String(novel.id)
          appendChat('companion', bookId, [{ id: 'c-' + Date.now(), speaker: '我', role: 'me', text: text, at: Date.now() }])
          setDraftCompanion('')
          setGen((prev) => ({ ...prev, companion: true }))
          try {
            const prompt = renderPrompt(promptFor('DSH_PLUGIN_COMPANION_REPLY'), {
              name: aiName,
              book_title: novel.title || '',
              chapter: '第 ' + (chapter.index || '') + ' 章「' + (chapter.title || '') + '」',
              book: bookBrief(novel),
              content: chapterDigest(paragraphs, 5000),
              history: recentChat(companionRecord.messages, 10),
              user_text: text
            })
            const reply = stripQuotes(await callAi(prompt))
            appendChat('companion', bookId, [{ id: 'c-' + Date.now() + '-r', speaker: aiName, role: 'ai', text: reply, at: Date.now() }])
          } catch (err) {
            flash('伴读回复失败：' + ((err && err.message) || '未知错误'))
          } finally {
            setGen((prev) => ({ ...prev, companion: false }))
          }
        }, [aiName, appendChat, chapter, companionRecord.messages, draftCompanion, flash, gen.companion, novel, paragraphs, promptFor])

        const sendGroup = useCallback(async () => {
          const text = draftGroup.trim()
          if (!text || gen.group) return
          const bookId = String(novel.id)
          const cast = groupCast()
          appendChat('group', bookId, [{ id: 'g-' + Date.now(), speaker: '我', text: text, at: Date.now() }])
          setDraftGroup('')
          setGen((prev) => ({ ...prev, group: true }))
          try {
            const prompt = renderPrompt(promptFor('DSH_PLUGIN_GROUP_REPLY'), {
              name: aiName,
              cast_names: cast.map((item) => item.name).join('、'),
              book_title: novel.title || '',
              chapter: '第 ' + (chapter.index || '') + ' 章「' + (chapter.title || '') + '」',
              cast: cast.map((item) => item.name + '：' + [item.personality, item.role_position, item.relationship].filter(Boolean).join('；')).join('\n'),
              book: bookBrief(novel),
              content: chapterDigest(paragraphs, 4000),
              history: recentChat(groupRecord.messages, 8),
              user_text: text
            })
            const list = parseJsonArray(await callAi(prompt)).slice(0, 3)
            const allowed = [aiName].concat(cast.map((item) => item.name))
            const messages = list
              .map((item) => {
                const speaker = String((item && item.speaker) || '').trim()
                return {
                  id: 'g-' + Date.now() + '-' + Math.random(),
                  speaker: allowed.indexOf(speaker) >= 0 ? speaker : aiName,
                  text: String((item && item.text) || '').trim().slice(0, 300),
                  at: Date.now()
                }
              })
              .filter((item) => item.text)
            if (messages.length) scheduleChat('group', bookId, messages)
          } catch (err) {
            flash('群聊回复失败：' + ((err && err.message) || '未知错误'))
          } finally {
            setGen((prev) => ({ ...prev, group: false }))
          }
        }, [aiName, chapter, draftGroup, flash, gen.group, groupCast, groupRecord.messages, novel, paragraphs, promptFor, scheduleChat])

        // ---------------------------------------------------------- 段落评论

        useEffect(() => {
          let alive = true
          resolveReader(ctx).then((value) => {
            if (alive) setReader(value)
          })
          return () => {
            alive = false
          }
        }, [ctx])

        // 清理已失效的按书会话映射：只在会话列表已就绪时做，避免把有效记录误删
        useEffect(() => {
          try {
            const entries = sessionEntries(ctx)
            if (!entries.length) return
            const ids = new Set(entries.map((item) => item.id))
            const storage = window.localStorage
            for (const key of Object.keys(storage)) {
              if (!key.startsWith('modou-panel:session:')) continue
              const value = storage.getItem(key)
              if (value && !ids.has(value)) storage.removeItem(key)
            }
          } catch (_) {
            // 忽略清理失败
          }
        }, [ctx])

        const loadParagraphComments = useCallback(async (chapterId, readerKey) => {
          try {
            const args = { chapter_id: chapterId }
            if (readerKey) args.reader_key = readerKey
            const data = await mcpCall(config, 'list_paragraph_comments', args)
            setCommentData({
              counts: (data && data.counts) || {},
              comments: (data && data.comments) || []
            })
          } catch (error) {
            console.warn('[modou] 读取段落评论失败', error)
          }
        }, [config])

        useEffect(() => {
          if (!chapter || !config) return
          loadParagraphComments(chapter.id, reader.key)
        }, [chapter ? chapter.id : '', config, loadParagraphComments, reader.key])

        const openComments = useCallback((index) => {
          setCommentPanel({ index: index })
          setCommentDraft('')
          setCommentError('')
        }, [])

        const closeComments = useCallback(() => {
          setCommentPanel(null)
          setCommentDraft('')
          setCommentError('')
        }, [])

        const submitComment = useCallback(async () => {
          if (!chapter || !commentPanel || commentBusy) return
          const content = String(commentDraft || '').trim()
          if (!content) return
          if (content.length > 300) {
            setCommentError('评论最多 300 字')
            return
          }
          setCommentBusy(true)
          setCommentError('')
          try {
            await mcpCall(config, 'add_paragraph_comment', {
              chapter_id: chapter.id,
              paragraph_index: commentPanel.index,
              content: content,
              reader_key: reader.key,
              reader_name: reader.name
            })
            setCommentDraft('')
            await loadParagraphComments(chapter.id, reader.key)
          } catch (error) {
            setCommentError((error && error.message) || '评论发送失败')
          } finally {
            setCommentBusy(false)
          }
        }, [chapter, commentBusy, commentDraft, commentPanel, config, loadParagraphComments, reader])

        // ---------------------------------------------------------- 角色高亮

        const charPattern = (() => {
          const names = characters
            .map((item) => (item.name || '').trim())
            .filter((name) => name.length >= 2)
            .sort((a, b) => b.length - a.length)
          if (!names.length) return null
          return new RegExp('(' + names.map(escapeRegExp).join('|') + ')', 'g')
        })()

        const charactersByName = (() => {
          const map = {}
          characters.forEach((item) => {
            if (item.name) map[item.name] = item
          })
          return map
        })()

        function renderParagraphText(text, index) {
          if (!charPattern) return text
          const parts = String(text).split(charPattern)
          return parts.map((part, i) => {
            const character = charactersByName[part]
            if (!character) return part
            return h(
              'span',
              {
                key: i,
                className: 'md-char',
                onMouseEnter: () => setHoverChar({ character: character, index: index })
              },
              part
            )
          })
        }

        // ---------------------------------------------------------- 组装

        const bookTitle = novel ? novel.title || '' : ''
        const crumb = stage === 'reader' && chapter ? '第 ' + chapter.index + ' 章 ' + (chapter.title || '') : stage === 'detail' ? bookTitle : ''
        const summaryRecord = chapterId ? summaries[chapterId] : null
        const roastRecord = chapterId ? roasts[chapterId] : null

        function renderShelf() {
          return h(
            'div',
            { className: 'md-shelf' },
            error ? h('div', { className: 'md-error' }, error) : null,
            notice ? h('div', { className: 'md-hint' }, notice) : null,
            h(
              'div',
              { className: 'md-shelf-head' },
              h('h2', null, '书架'),
              h('span', null, novels.length + ' 本'),
              h('span', { className: 'md-grow' }),
              h(
                'button',
                {
                  className: 'md-btn md-btn-xs',
                  disabled: refreshing,
                  onClick: refreshShelf,
                  title: '重新读取作品'
                },
                refreshing ? '刷新中…' : '刷新'
              )
            ),
            me
              ? h(
                  'p',
                  { className: 'md-hint' },
                  (me.user ? me.user.name : '') +
                    ' · ' +
                    (me.agent_key && me.agent_key.can_write ? '读写权限' : '只读权限') +
                    ' · 只显示已公开的作品'
                )
              : null,
            novels.length
              ? h(
                  'div',
                  { className: 'md-grid' },
                  novels.map((item) =>
                    h(
                      'button',
                      { className: 'md-card', key: item.id, title: item.title, onClick: () => openNovel(item) },
                      h(
                        'div',
                        { className: 'md-cover', style: { background: coverGradient(item.id + item.title) } },
                        h('span', null, (item.title || '书').slice(0, 1))
                      ),
                      h(
                        'div',
                        { className: 'md-card-body' },
                        h('div', { className: 'md-card-title' }, item.title || '(未命名)'),
                        h('div', { className: 'md-card-meta' }, item.chapters + ' 章 · ' + wordText(item.words)),
                        h(
                          'div',
                          { className: 'md-tags' },
                          h('span', { className: 'md-tag' }, item.status === 2 ? '已完结' : '连载中'),
                          h('span', { className: 'md-tag ' + (item.is_setting_complete ? 'ok' : 'warn') }, item.is_setting_complete ? '设定完整' : '设定待补'),
                          h('span', { className: 'md-tag' }, '更新 ' + dateText(item.updated_at))
                        )
                      )
                    )
                  )
                )
              : h('div', { className: 'md-empty' }, '该账号下还没有任何小说哦，请去墨斗创建小说，或者修改已有小说的可见性。'),
            h(
              'div',
              { className: 'md-intro' },
              h('div', { className: 'md-intro-brand' }, '墨斗 · AI 小说写作工具'),
              h(
                'div',
                { className: 'md-intro-line' },
                '书架里的书，都是在墨斗里写的。墨斗是一款网络小说全流程都能用AI辅助的工具，强大，智能，欢迎点击下方链接去体验。'
              ),
              h(
                'a',
                {
                  className: 'md-intro-link',
                  href: 'https://xn--2osw41a.cn',
                  target: '_blank',
                  rel: 'noreferrer noopener'
                },
                '去逛逛：墨斗.cn'
              )
            ),
            h('div', { className: 'md-version' }, '当前插件版本：' + PLUGIN_VERSION)
          )
        }

        function renderDetail() {
          const listItem = novelListItem || {}
          const cover = coverGradient((novel.id || '') + (novel.title || ''))
          const subtitle = []
          if (novel.category) subtitle.push(novel.category)
          if (novel.target_audience) subtitle.push(novel.target_audience)
          if (novel.main_character && novel.main_character.name) subtitle.push('主角 ' + novel.main_character.name)
          subtitle.push('更新于 ' + dateText(listItem.updated_at || novel.updated_at))

          return h(
            'div',
            { className: 'md-scroll md-detail' },
            error ? h('div', { className: 'md-error' }, error) : null,
            notice ? h('div', { className: 'md-hint' }, notice) : null,
            h(
              'div',
              { className: 'md-hero' },
              h('div', { className: 'md-hero-bg', style: { background: cover } }),
              h(
                'div',
                { className: 'md-hero-inner' },
                h('div', { className: 'md-cover sm', style: { background: cover } }, h('span', null, (novel.title || '书').slice(0, 1))),
                h(
                  'div',
                  { className: 'md-hero-main' },
                  h('h2', { className: 'md-detail-title' }, novel.title || listItem.title || '(未命名)'),
                  h('p', { className: 'md-detail-sub' }, subtitle.join(' · ')),
                  h(
                    'div',
                    { className: 'md-tags' },
                    h('span', { className: 'md-tag' }, novel.status === 2 ? '已完结' : '连载中'),
                    h('span', { className: 'md-tag ' + (novel.is_setting_complete ? 'ok' : 'warn') }, novel.is_setting_complete ? '设定完整' : '设定待补')
                  ),
                  h(
                    'div',
                    { className: 'md-stats' },
                    h('div', { className: 'md-stat' }, h('b', null, wordText(novel.novel_words)), h('span', null, '总字数')),
                    h('div', { className: 'md-stat' }, h('b', null, String(listItem.chapters || chapters.length)), h('span', null, '章节')),
                    h('div', { className: 'md-stat' }, h('b', null, novel.status === 2 ? '已完结' : '连载中'), h('span', null, '状态'))
                  )
                )
              )
            ),
            chapters.length
              ? h('button', { className: 'md-btn md-btn-primary md-btn-wide', style: { marginBottom: '16px' }, onClick: () => openChapter(chapters[0]) }, '开始阅读')
              : null,
            h('div', { className: 'md-section' }, '简介'),
            h('div', { className: 'md-card-block' }, h('p', { className: 'md-desc' }, novel.description || '（这本书还没写简介）')),
            h('div', { className: 'md-section' }, '目录 · ' + chapters.length),
            chapters.length
              ? h(
                  'div',
                  { className: 'md-list' },
                  chapters.map((item) =>
                    h(
                      'div',
                      { className: 'md-row', key: item.id, onClick: () => openChapter(item) },
                      h('span', { className: 'md-row-idx' }, item.index),
                      h(
                        'div',
                        { className: 'md-row-main' },
                        h('div', { className: 'md-row-title' }, '第 ' + item.index + ' 章 ' + (item.title || '')),
                        h('div', { className: 'md-row-meta' }, wordText(item.words) + (item.summary ? ' · ' + item.summary.slice(0, 36) : ''))
                      ),
                      h('span', { className: 'md-row-arrow' }, '›')
                    )
                  )
                )
              : h('div', { className: 'md-empty' }, '这本书还没有章节')
          )
        }

        function renderRail() {
          const items = [
            { key: 'summary', icon: '总', label: '总结', check: !!summaryRecord },
            { key: 'roast', icon: '槽', label: '吐槽', check: !!roastRecord },
            { key: 'companion', icon: '伴', label: '伴读', badge: companionRecord.unread || 0 },
            { key: 'group', icon: '群', label: '群聊', badge: groupRecord.unread || 0 }
          ]
          return h(
            'div',
            { className: 'md-rail' },
            items.map((item) =>
              h(
                'button',
                {
                  key: item.key,
                  className: 'md-rail-item' + (openPanel === item.key ? ' active' : ''),
                  title: item.label,
                  onClick: () => openDrawer(item.key)
                },
                h('span', { className: 'md-rail-icon' }, item.icon),
                h('span', { className: 'md-rail-label' }, item.label),
                item.badge ? h('span', { className: 'md-rail-badge' }, item.badge > 99 ? '99+' : item.badge) : null,
                item.check ? h('span', { className: 'md-rail-check' }, '✓') : null
              )
            )
          )
        }

        function renderSummary() {
          if (gen.summary && !summaryRecord) {
            return h('div', { className: 'md-hint' }, 'AI 正在读这一章…')
          }
          if (!summaryRecord) {
            return h(
              'div',
              null,
              h('p', { className: 'md-hint' }, '这一章还没有总结。'),
              h('button', { className: 'md-btn md-btn-primary md-btn-wide', onClick: () => generateSummary(chapter, paragraphs) }, '生成本章总结')
            )
          }
          return h(
            'div',
            null,
            h('p', { className: 'md-sum' }, summaryRecord.text),
            h(
              'div',
              { style: { display: 'flex', justifyContent: 'flex-end', marginTop: '10px' } },
              h('button', { className: 'md-btn md-btn-xs', onClick: () => generateSummary(chapter, paragraphs, true) }, '重新生成')
            )
          )
        }

        function renderRoast() {
          if (gen.roast && !roastRecord) {
            return h('div', { className: 'md-hint' }, 'AI 正在找可吐槽的点…')
          }
          if (!roastRecord || !roastRecord.items.length) {
            return h(
              'div',
              null,
              h('p', { className: 'md-hint' }, '这一章还没有吐槽。'),
              h('button', { className: 'md-btn md-btn-primary md-btn-wide', onClick: () => generateRoast(chapter, paragraphs) }, '吐槽这一章')
            )
          }
          return h(
            'div',
            null,
            roastRecord.items.map((item, index) =>
              h(
                'div',
                { className: 'md-roast-item', key: index, onClick: () => jumpToParagraph(item.paragraph) },
                h('div', { className: 'md-roast-text' }, item.text),
                item.quote ? h('div', { className: 'md-roast-quote' }, '「' + item.quote + '」') : null,
                h('div', { className: 'md-roast-meta' }, '跳到第 ' + (item.paragraph + 1) + ' 段')
              )
            )
          )
        }

        function renderChat(kind, record, draft, setDraft, onSend, emptyHint) {
          return h(
            'div',
            { style: { display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 } },
            h(
              'div',
              { className: 'md-drawer-body', ref: chatListRef, style: { flex: '1 1 auto' } },
              record.messages.length
                ? h(
                    'div',
                    { className: 'md-chat-list' },
                    record.messages.map((message) =>
                      h(
                        'div',
                        { className: 'md-msg ' + (message.role === 'me' ? 'me' : 'ai'), key: message.id },
                        h('div', { className: 'md-msg-who', style: { color: message.role === 'me' ? 'var(--md-muted)' : 'hsl(' + hueOf(message.speaker) + ' 55% 45%)' } }, message.speaker || 'AI'),
                        h('div', { className: 'md-msg-text' }, message.text)
                      )
                    )
                  )
                : h('div', { className: 'md-hint' }, emptyHint)
            ),
            h(
              'div',
              { className: 'md-chat-input' },
              h('textarea', {
                value: draft,
                placeholder: kind === 'companion' ? '和 AI 聊聊这本书…' : '在群里说点什么…',
                onChange: (event) => setDraft(event.target.value),
                onKeyDown: (event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    onSend()
                  }
                }
              }),
              h('button', { className: 'md-send', disabled: !draft.trim() || !!gen[kind], onClick: onSend, title: '发送' }, '↑')
            )
          )
        }

        function renderDrawer() {
          if (!openPanel) return null
          const titles = { summary: aiName + ' 总结', roast: aiName + ' 吐槽', companion: '与 ' + aiName + ' 伴读', group: '角色群聊' }
          let body = null
          if (openPanel === 'summary') body = renderSummary()
          else if (openPanel === 'roast') body = renderRoast()
          else if (openPanel === 'companion') {
            body = renderChat('companion', companionRecord, draftCompanion, setDraftCompanion, sendCompanion, '还没有聊天记录。说点什么，或者等 AI 主动开口。')
          } else if (openPanel === 'group') {
            body = renderChat('group', groupRecord, draftGroup, setDraftGroup, sendGroup, '群里还没有消息。')
          }
          return h(
            'div',
            { className: 'md-drawer' },
            h(
              'div',
              { className: 'md-drawer-head' },
              h('span', { className: 'md-drawer-title' }, titles[openPanel]),
              h('span', { className: 'md-grow' }),
              h('button', { className: 'md-drawer-close', onClick: () => setOpenPanel(null), title: '收起' }, '×')
            ),
            openPanel === 'summary' || openPanel === 'roast' ? h('div', { className: 'md-drawer-body' }, body) : body
          )
        }

        function renderWriteTip() {
          if (!writeTipOpen) return null
          return h(
            'div',
            { className: 'md-cmt-mask', onClick: () => setWriteTipOpen(false) },
            h(
              'div',
              { className: 'md-write-tip', onClick: (event) => event.stopPropagation() },
              h('div', { className: 'md-write-tip-title' }, '创作模式需要读写密钥'),
              h(
                'div',
                { className: 'md-write-tip-body' },
                '只读密钥只能看书。去墨斗 DSH 页面创建一把「读写」密钥（会员专享），再回插件设置里替换，就能让 Agent 帮你改稿、保存回墨斗。'
              ),
              h(
                'div',
                { className: 'md-write-tip-actions' },
                h(
                  'a',
                  {
                    className: 'md-btn md-btn-primary md-btn-xs',
                    href: 'https://xn--2osw41a.cn/#/dsh-plugin',
                    target: '_blank',
                    rel: 'noreferrer noopener'
                  },
                  '去墨斗创建'
                ),
                h('button', { className: 'md-btn md-btn-xs', onClick: () => setWriteTipOpen(false) }, '知道了')
              )
            )
          )
        }

        function renderCommentModal() {
          if (!commentPanel) return null
          const index = commentPanel.index
          const list = (commentData.comments || []).filter((item) => item.paragraph_index === index)
          const mine = list.some((item) => item.mine)
          return h(
            'div',
            { className: 'md-cmt-mask', onClick: closeComments },
            h(
              'div',
              { className: 'md-cmt-modal', onClick: (event) => event.stopPropagation() },
              h(
                'div',
                { className: 'md-cmt-head' },
                h('span', { className: 'md-cmt-title' }, '第 ' + (index + 1) + ' 段 · ' + list.length + ' 条评论'),
                h('span', { className: 'md-grow' }),
                h('button', { className: 'md-cmt-close', onClick: closeComments, title: '关闭' }, '×')
              ),
              h(
                'div',
                { className: 'md-cmt-list' },
                list.length
                  ? list.map((item) =>
                      h(
                        'div',
                        { className: 'md-cmt-item' + (item.mine ? ' mine' : ''), key: item.id },
                        h(
                          'div',
                          { className: 'md-cmt-meta' },
                          h('b', null, item.reader_name || '未命名读者'),
                          h('span', null, timeText(item.created_at))
                        ),
                        h('div', { className: 'md-cmt-text' }, item.content)
                      )
                    )
                  : h('div', { className: 'md-cmt-empty' }, '这一段还没有评论，来写第一条吧')
              ),
              mine
                ? h('div', { className: 'md-cmt-done' }, '你已经评论过这一段了')
                : h(
                    'div',
                    { className: 'md-cmt-form' },
                    h('textarea', {
                      className: 'md-cmt-input',
                      value: commentDraft,
                      maxLength: 300,
                      placeholder: '写一句对这一段的评论…',
                      onChange: (event) => setCommentDraft(event.target.value)
                    }),
                    h(
                      'div',
                      { className: 'md-cmt-actions' },
                      h('span', { className: 'md-cmt-len' }, commentDraft.length + '/300'),
                      h(
                        'button',
                        {
                          className: 'md-btn md-btn-primary md-btn-xs',
                          disabled: commentBusy || !commentDraft.trim(),
                          onClick: submitComment
                        },
                        commentBusy ? '发送中…' : '发送'
                      )
                    )
                  ),
              commentError ? h('div', { className: 'md-cmt-error' }, commentError) : null
            )
          )
        }

        function renderEditor() {
          const state = editState
          if (!state || !chapter) return null
          return h(
            'div',
            { className: 'md-edit' },
            h(
              'div',
              { className: 'md-edit-bar' },
              h('button', { className: 'md-btn md-btn-xs', onClick: exitEdit }, '返回阅读'),
              h('span', { className: 'md-crumb' }, '第 ' + chapter.index + ' 章 ' + (chapter.title || '')),
              h('span', { className: 'md-grow' }),
              h('span', { className: 'md-edit-note' + (state.dirty ? ' dirty' : '') }, state.note),
              h(
                'button',
                {
                  className: 'md-btn md-btn-xs',
                  onClick: () => {
                    const workspace = ctx.get('uiWorkspace')
                    if (workspace && typeof workspace.openSession === 'function') {
                      try {
                        workspace.openSession(state.sessionId)
                      } catch (error) {
                        console.warn('[modou] 打开会话失败', error)
                      }
                    }
                  }
                },
                '打开对话'
              ),
              h(
                'button',
                {
                  className: 'md-btn md-btn-primary md-btn-xs',
                  disabled: state.saving || !state.dirty,
                  onClick: saveEdit
                },
                state.saving ? '保存中…' : '保存到墨斗'
              )
            ),
            h('div', { className: 'md-edit-path' }, 'Agent 的草稿文件：' + state.path),
            h('textarea', {
              className: 'md-edit-area',
              value: state.content,
              spellCheck: false,
              onFocus: () => {
                editorFocused.current = true
              },
              onBlur: () => {
                editorFocused.current = false
              },
              onChange: (event) => updateEditContent(event.target.value)
            })
          )
        }

        function renderReader() {
          const index = chapters.findIndex((item) => String(item.id) === String(chapter.id))
          const hasPrev = index > 0
          const hasNext = index >= 0 && index < chapters.length - 1

          const themes = [
            { key: 'default', label: '默认' },
            { key: 'eye', label: '护眼' },
            { key: 'hardcore', label: '硬核' }
          ]
          const fontSize = Number(readerPrefs.fontSize) || 15

          return h(
            'div',
            {
              className: 'md-reader md-theme-' + (readerPrefs.theme || 'default'),
              style: { '--md-reading-size': fontSize + 'px' }
            },
            h(
              'div',
              { className: 'md-reader-bar' },
              h('button', { className: 'md-btn md-btn-xs', onClick: backToDetail }, '目录'),
              h('span', { className: 'md-crumb', style: { maxWidth: '34%' } }, '第 ' + chapter.index + ' 章 ' + (chapter.title || '')),
              h('span', { className: 'md-grow' }),
              h(
                'div',
                { className: 'md-theme-seg' },
                themes.map((theme) =>
                  h(
                    'button',
                    {
                      key: theme.key,
                      className: 'md-theme-item' + ((readerPrefs.theme || 'default') === theme.key ? ' active' : ''),
                      onClick: () => setReaderTheme(theme.key)
                    },
                    theme.label
                  )
                )
              ),
              h(
                'div',
                { className: 'md-font-ctl' },
                h('button', { className: 'md-font-btn', disabled: fontSize <= 13, onClick: () => changeFontSize(-1), title: '缩小字号' }, 'A-'),
                h('button', { className: 'md-font-btn', disabled: fontSize >= 22, onClick: () => changeFontSize(1), title: '放大字号' }, 'A+')
              ),
              h('button', { className: 'md-btn md-btn-xs', disabled: !hasPrev, onClick: () => goChapter(-1) }, '上一章'),
              h('button', { className: 'md-btn md-btn-xs', disabled: !hasNext, onClick: () => goChapter(1) }, '下一章')
            ),
            h(
              'div',
              { className: 'md-reader-body' },
              error ? h('div', { className: 'md-error' }, error) : null,
              notice ? h('div', { className: 'md-hint' }, notice) : null,
              h(
                'div',
                { className: 'md-hint md-hint-row' },
                h('span', null, '点一下任意段落，就能给这一段留评论'),
                h('span', { className: 'md-grow' }),
                h(
                  'button',
                  {
                    className: 'md-refine-link',
                    disabled: busy,
                    onClick: () => {
                      if (!(me && me.agent_key && me.agent_key.can_write)) {
                        setWriteTipOpen(true)
                        return
                      }
                      enterEdit()
                    }
                  },
                  '用Agent精修本章'
                )
              ),
              error || paragraphs.length
                ? null
                : h('div', { className: 'md-hint' }, '这一章还没有正文'),
              paragraphs.length
                ? h(
                    'div',
                    { className: 'md-paper' },
                    paragraphs.map((text, paraIndex) =>
                      h(
                        'div',
                        {
                          className: 'md-p' + (flashIndex === paraIndex ? ' flash' : ''),
                          key: paraIndex,
                          ref: (element) => {
                            paragraphRefs.current[paraIndex] = element
                          },
                          onClick: () => openComments(paraIndex),
                          onMouseLeave: () => setHoverChar(null)
                        },
                        h('div', { className: 'md-p-text' }, renderParagraphText(text, paraIndex)),
                        (commentData.counts[paraIndex] || 0) > 0
                          ? h(
                              'button',
                              {
                                className: 'md-cmt',
                                title: '查看这一段的评论',
                                onClick: (event) => {
                                  event.stopPropagation()
                                  openComments(paraIndex)
                                }
                              },
                              h('span', { className: 'md-cmt-bubble' }),
                              h('span', { className: 'md-cmt-count' }, commentData.counts[paraIndex])
                            )
                          : null,
                        hoverChar && hoverChar.index === paraIndex
                          ? h(
                              'div',
                              { className: 'md-charcard' },
                              h('b', null, hoverChar.character.name),
                              hoverChar.character.gender ? h('span', { className: 'muted' }, hoverChar.character.gender + ' · ') : null,
                              hoverChar.character.role_position ? h('span', { className: 'muted' }, hoverChar.character.role_position + ' · ') : null,
                              hoverChar.character.relationship ? h('span', { className: 'muted' }, '与主角：' + hoverChar.character.relationship) : null,
                              hoverChar.character.personality ? h('div', null, hoverChar.character.personality) : null,
                              hoverChar.character.development ? h('div', { className: 'muted' }, hoverChar.character.development) : null
                            )
                          : null
                      )
                    )
                  )
                : null
            ),
            renderRail(),
            renderDrawer(),
            renderCommentModal(),
            renderWriteTip()
          )
        }

        function renderWelcome() {
          return h(
            'div',
            { className: 'md-welcome' },
            h('div', { className: 'md-welcome-badge' }, '第一次使用'),
            h('div', { className: 'md-welcome-title' }, '欢迎使用墨斗'),
            h('div', { className: 'md-welcome-sub' }, '只需 2 步，就能开始读书。'),
            h(
              'ol',
              { className: 'md-welcome-steps' },
              h(
                'li',
                null,
                h('div', { className: 'md-welcome-step-title' }, '第一步：准备好墨斗上创建的 Agent 密钥'),
                h(
                  'div',
                  { className: 'md-welcome-step-desc' },
                  '如果还没有，',
                  h(
                    'a',
                    {
                      className: 'md-link',
                      href: 'https://xn--2osw41a.cn/#/dsh-plugin',
                      target: '_blank',
                      rel: 'noreferrer noopener'
                    },
                    '去创建'
                  ),
                  '。'
                )
              ),
              h(
                'li',
                null,
                h('div', { className: 'md-welcome-step-title' }, '第二步：点击右上角「设置」'),
                h(
                  'div',
                  { className: 'md-welcome-step-desc' },
                  '在「Agent 密钥」输入框里填入密钥；连接成功后，点击「保存并返回」。'
                )
              )
            ),
            h(
              'button',
              { className: 'md-btn md-btn-primary md-btn-wide', onClick: () => setEditing(true) },
              '去设置'
            )
          )
        }

        let stageView
        if (editing) {
          stageView = h(SetupForm, {
            config: config,
            busy: busy,
            error: error,
            settings: settings,
            prompts: prompts,
            promptStatus: promptStatus,
            promptModes: promptModes,
            promptCustom: promptCustom,
            onToggle: toggleSetting,
            onSave: handleSaveConfig,
            onConnect: handleConnect,
            onPromptMode: setPromptMode,
            onPromptCustom: updatePromptCustom,
            onRefreshPrompts: () => {
              if (config) refreshPrompts(config)
            }
          })
        } else if (!config) {
          stageView = renderWelcome()
        } else if (editState) {
          stageView = renderEditor()
        } else if (stage === 'reader' && chapter) {
          stageView = renderReader()
        } else if (stage === 'detail' && novel) {
          stageView = renderDetail()
        } else {
          stageView = renderShelf()
        }

        return h(
          'div',
          { className: 'md-root' },
          h('style', null, CSS),
          h(
            'div',
            { className: 'md-head' },
            stage !== 'shelf' && !editing
              ? h('button', { className: 'md-btn', onClick: stage === 'reader' ? backToDetail : backToShelf }, '←')
              : h('span', { style: { display: 'flex', alignItems: 'center', gap: '7px' } }, h('span', { className: 'md-logo' }), h('span', { className: 'md-title' }, '墨斗')),
            crumb ? h('span', { className: 'md-crumb' }, crumb) : null,
            h('span', { className: 'md-grow' }),
            busy ? h('span', { className: 'md-crumb' }, '…') : null,
            h('button', { className: 'md-btn', onClick: () => setEditing(true) }, '设置')
          ),
          h('div', { className: 'md-stage' }, stageView)
        )
      }
    }

    function makeFooterButton(ctx) {
      return function FooterButton() {
        return h(
          'button',
          {
            className: 'md-foot',
            title: '打开墨斗面板',
            onClick: (event) => {
              event.preventDefault()
              try {
                ctx.sidebarRight.openTab(KIND)
              } catch (err) {
                console.error('[modou] 打开面板失败', err)
              }
            }
          },
          h('span', { className: 'md-foot-icon' }),
          h('span', null, '墨斗')
        )
      }
    }

    return {
      inject: ['slots', 'sidebarRight', 'sidebarRightTabs'],
      apply(ctx) {
        ctx.effect(
          () =>
            ctx.sidebarRightTabs.register({
              id: TAB_ID,
              kind: KIND,
              title: () => '墨斗'
            }),
          'modou: sidebar tab type'
        )

        ctx.slots.inject('sidebar.right.pane.tab', () =>
          ctx.slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID }, makePanel(ctx))
        )

        ctx.slots.inject('sidebar.footer.action', () =>
          ctx.slots.register(
            { name: 'sidebar.footer.action', id: 'modou-footer', order: 20, label: '墨斗' },
            makeFooterButton(ctx)
          )
        )
      }
    }
  }
})
