// src/dashboard.html
var dashboard_default = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:,">
<title>Portico</title>
<style>
:root {
  --bg:#fafaf9; --surface:#fff; --soft:#f6f6f4; --ink:#222321; --muted:#676863;
  --line:#e4e4df; --edge:#d8d9d3; --brand:#e45631; --accent:#ae3817; --warm:#fff1e8;
  --green:#247451; --dot:#2b9c69; --mint:#e8f6ee; --amber:#8c4b07; --sand:#fff2d9;
  --red:#b32d31; --rose:#fff0ee; --focus:#286bc8; --shadow:0 1px 2px #18181408;
  font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;
  color:var(--ink); background:var(--bg); font-synthesis:none;
}
@media(prefers-color-scheme:dark) {
  :root {
    --bg:#141514; --surface:#1c1e1d; --soft:#232523; --ink:#f1f2ee; --muted:#aeafa9;
    --line:#323532; --edge:#444843; --brand:#ff754d; --accent:#ff926f; --warm:#3c2820;
    --green:#75d9aa; --dot:#5ac68f; --mint:#1c352b; --amber:#ffcb7b; --sand:#392e1c;
    --red:#ff9288; --rose:#412725; --focus:#8cbfff;
  }
}
* {box-sizing:border-box}
[hidden] {display:none!important}
body,h1,h2,h3,p,ol {margin:0}
body {overflow-wrap:anywhere}
h1,h2,h3,strong,b {font-weight:620;line-height:1.3}
h1 {font-size:30px;letter-spacing:-1.1px}
h2 {font-size:21px;letter-spacing:-.55px}
h3 {font-size:16px;letter-spacing:-.24px}
p,.sub,small {color:var(--muted)}
small,.sub {font-size:13px}
svg {flex:none}
.brand,.line,.actions,.button,button,.icon,.spread {display:flex;align-items:center;gap:9px}
.brand {font-size:21px;letter-spacing:-.9px;font-weight:700}
.spread {justify-content:space-between}
.stack {display:grid;gap:18px;grid-template-columns:minmax(0,1fr)}
.actions {flex-wrap:wrap}
a {color:inherit;text-underline-offset:3px}
button,input,select,.button {font:inherit;color:inherit;border:1px solid var(--edge);border-radius:9px;background:var(--surface);min-width:0}
button,.button {display:inline-flex;justify-content:center;gap:7px;min-height:38px;padding:7px 13px;font-weight:550;font-size:14px;line-height:1.3;cursor:pointer;box-shadow:var(--shadow);text-decoration:none}
button:hover,.button:hover {background:var(--soft);border-color:var(--muted)}
.primary,.danger {background:var(--ink);border-color:transparent;color:var(--surface)}
.danger {background:#b62e29;color:white}
.primary:hover,.danger:hover {background:var(--accent);color:var(--surface);border-color:transparent}
.quiet,.icon {box-shadow:none;border-color:transparent;background:transparent;color:var(--muted)}
.icon {padding:0;min-height:34px;min-width:34px;flex:none}
.quiet:hover,.icon:hover {background:var(--soft);border-color:transparent;color:var(--ink)}
:disabled {opacity:.55;cursor:default}
:focus-visible {outline:3px solid var(--focus);outline-offset:2px}
input,select {padding:10px 12px;min-height:44px;width:100%;font-size:16px}
label {display:grid;gap:6px;font-size:14px;font-weight:550;min-width:0}
label small {font-weight:400}
code,.code {font:500 14px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;user-select:all}
.code {font-size:clamp(21px,5.8vw,28px);letter-spacing:.03em;text-align:center;font-weight:600}
.box {border-radius:10px;border:1px solid var(--line);padding:8px 8px 8px 14px;background:var(--soft)}
.box .icon:hover {background:var(--surface)}
.notice {border-radius:10px;padding:13px 15px;font-size:14px;background:var(--sand);color:var(--amber)}
.error {color:var(--red);background:var(--rose)}
ol {padding-left:23px}
li+li {margin-top:8px}
li::marker {font-weight:600;color:var(--muted)}
@media(max-width:640px) {
  button,.button {min-height:44px}
  .icon {min-width:40px;min-height:40px}
  h1 {font-size:26px}
}
@media(prefers-reduced-motion:no-preference) {
  button,.button {transition:background .16s,border-color .16s}
  .spin {animation:spin 1.2s linear infinite}
  @keyframes spin {to{transform:rotate(1turn)}}
}
.wrap {max-width:1096px;margin:auto;padding:0 32px}
header {background:var(--surface);border-bottom:1px solid var(--line)}
.top {display:flex;align-items:center;gap:44px}
nav {display:flex;align-self:stretch;gap:28px}
nav a {display:flex;align-items:center;gap:8px;position:relative;text-decoration:none;font-size:14px;font-weight:550;color:var(--muted);min-height:74px}
nav a:hover,nav [aria-current] {color:var(--ink)}
nav [aria-current]::after {position:absolute;inset:auto 0 -1px;height:3px;background:var(--brand);content:"";border-radius:3px}
.identity {margin-left:auto;font-size:13px;gap:12px;min-width:0;color:var(--muted)}
#version {padding:2px 7px;border-radius:6px;background:var(--soft);font:12px ui-monospace,monospace}
#version:empty {display:none}
#avatar {display:grid;place-items:center;border-radius:50%;height:32px;width:32px;flex:none;background:var(--warm);color:var(--accent);font-weight:650}
main {min-height:65vh;padding-block:44px 20px}
#alerts>* {margin-bottom:20px}
#cleanup {font-size:14px}
#network,#network>div {flex-wrap:wrap}
#network button {min-height:32px;padding:5px 10px}
#requests {display:grid;gap:12px}
#requests:empty {margin:0}
.request {display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:20px;border:1px solid var(--edge);border-left:4px solid var(--brand);background:var(--surface);border-radius:12px}
.request .actions {margin-left:auto}
.request code {font-size:18px}
.title {display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:24px}
.title p {margin-top:6px}
.title .actions {justify-content:flex-end;flex-shrink:0}
.card {background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow);border-radius:14px;overflow:hidden}
.row {padding:17px 21px;display:grid;align-items:center;gap:14px;font-size:14px}
.row+.row {border-top:1px solid var(--line)}
.columns {font-size:12px;line-height:18px;font-weight:550;color:var(--muted);padding-block:11px;background:var(--soft)}
.service {grid-template-columns:minmax(245px,2fr) minmax(120px,1fr) minmax(115px,1fr) minmax(90px,.65fr) 34px}
.machine,.device {grid-template-columns:1.5fr 1fr 1fr auto}
.machine .end,.device .end {width:96px;text-align:center}
.suggestion {grid-template-columns:2fr 1fr 1.55fr auto}
.info {gap:14px;min-width:0}
.info strong {display:block;font-size:15px;letter-spacing:-.15px}
.info>div {min-width:0}
.tile {width:42px;height:42px;border-radius:12px;display:grid;place-items:center;background:var(--soft);color:var(--muted);flex:none}
.tile.orange {color:#cd5d1e;background:#fff1e3}
.tile.blue {color:#3379b8;background:#e5f3ff}
.tile.violet {color:#7952b9;background:#f2ecff}
.tile.teal {color:#268576;background:#e2f6f0}
@media(prefers-color-scheme:dark) {
 .tile.orange {background:#422e23;color:#ffad78}
 .tile.blue {background:#203345;color:#8ec9ff}
 .tile.violet {background:#332844;color:#c4a1ff}
 .tile.teal {background:#1e3734;color:#67d6ba}
}
.address {display:flex;align-items:center;gap:4px;margin:3px 0 -4px}
.address a {font-size:13px;text-decoration:none;color:var(--muted)}
.address a:hover {color:var(--ink);text-decoration:underline}
.address a svg {margin-left:3px;vertical-align:-2px}
.address .icon {min-width:27px;min-height:27px}
.pill,.state {display:inline-flex;align-items:center;justify-self:start;gap:6px;font-size:13px;font-weight:500}
.pill {font-size:12px;padding:4px 9px;border-radius:7px;color:var(--muted);background:var(--soft)}
.public {color:var(--amber);background:var(--sand)}
.expiry {margin-top:4px;color:var(--amber);font-size:12px}
.state::before {content:"";width:7px;height:7px;background:currentColor;border-radius:50%;flex:none}
.state {color:var(--muted)}
.online,.live {color:var(--green)}
.live::before,.online::before {background:var(--dot)}
.failed,.offline {color:var(--red)}
.starting {color:var(--amber)}
.description {grid-column:1/-1;justify-self:start;font-size:13px;color:var(--muted)}
.description.failed {color:var(--red)}
.group {margin-top:38px}
.group h2 {font-size:19px}
.group p {font-size:14px;margin:5px 0 16px}
.count {font-size:12px;color:var(--muted);font-weight:550;letter-spacing:0;background:var(--soft);border:1px solid var(--line);padding:1px 7px;border-radius:7px}
.empty {padding:38px 20px;text-align:center}
.empty .tile {margin:0 auto 12px;background:var(--warm);color:var(--accent)}
.empty p {margin:6px auto 0;max-width:450px;font-size:14px}
.empty button {margin-top:18px}
#guide {margin-bottom:36px;position:relative;isolation:isolate;padding:28px 32px}
#landscape {position:absolute;width:43%;right:0;bottom:-1px;z-index:-1;color:var(--accent);pointer-events:none}
#guide header {background:none;border:0;display:flex;gap:12px;align-items:center;margin-bottom:16px}
#guide h2 {font-size:23px}
#dismiss {position:absolute;right:16px;top:16px}
#steps {max-width:58%}
.step {position:relative;display:flex;align-items:flex-start;gap:13px;padding:10px 0}
.step+.step::before {position:absolute;content:"";background:var(--line);width:1px;height:calc(100% - 14px);bottom:calc(100% - 6px);left:13px;z-index:-1}
.num {display:grid;place-items:center;margin:0;width:27px;height:27px;flex:none;border:1px solid var(--edge);border-radius:50%;font-size:13px;font-weight:600}
.step h3 {line-height:27px;font-size:15px}
.step {color:var(--muted)}
.step.active {color:var(--ink)}
.step.active .num {background:var(--accent);border-color:transparent;color:var(--surface)}
.step.done .num {background:var(--mint);border-color:transparent;color:var(--green)}
.step>div {flex:1;min-width:0}
.step p {font-size:14px;margin:4px 0 10px}
.step .box {background:var(--soft);padding-block:4px}
.step .actions {margin-top:10px}
.step summary {padding-block:8px 2px;cursor:pointer}
.step details[open] summary {padding-bottom:7px}
dialog .request {padding:0;border:0}
dialog .request code {display:block;width:100%;text-align:center;padding:14px 0;color:var(--accent);background:var(--warm);font-size:clamp(17px,4.7vw,23px);border-radius:10px}
dialog .request .actions {margin:0;width:100%}
dialog .request .actions button {flex:1}
#detailStatus:empty {display:none}
footer {border-top:1px solid var(--line);margin:38px 0;padding:20px 0;color:var(--muted);font-size:13px}
footer a {text-decoration:none}
footer a:hover {text-decoration:underline}
#loading div {height:76px;background:var(--soft);margin:12px 0;border-radius:10px}
#loading div:first-child {width:36%;height:40px;margin-bottom:32px}
dialog {width:min(480px,calc(100% - 28px));max-height:90dvh;overflow:auto;overscroll-behavior:contain;padding:25px;border:1px solid var(--line);border-radius:18px;background:var(--surface);color:var(--ink);box-shadow:0 22px 72px #0003}
dialog::backdrop {background:#13161470}
body:has(dialog[open]) {overflow:hidden}
dialog .heading {margin-bottom:14px;min-height:34px}
dialog p {font-size:14px}
dialog .actions {justify-content:flex-end}
dialog .stack {gap:16px}
dialog .code {padding:14px;background:var(--soft);border-radius:10px}
dialog .pair {display:grid;grid-template-columns:1fr 1fr;gap:12px}
dialog img {margin:auto;max-width:100%;background:white;border-radius:8px;padding:8px}
dialog .choice {justify-content:space-between;padding:14px}
dialog .choice:last-child {color:var(--red)}
dialog .notice {margin-top:12px}
dialog .box code {font-size:13px}
dialog .notice button {margin-left:8px}
dialog .notice a {margin-left:8px}
@media(max-width:380px) {
  dialog .box code {font-size:12px}
  dialog .box {padding-inline:10px 4px}
  dialog .box.spread {gap:4px}
}
dialog .notice:first-child {margin:0}
#toast {position:fixed;left:50%;bottom:28px;transform:translateX(-50%);border-radius:12px;color:var(--surface);background:var(--ink);font-size:14px;padding:12px 18px;box-shadow:0 5px 20px #0002;width:max-content;max-width:90%;z-index:2}
#toast:empty {display:none}
@media(max-width:900px) {
  .wrap {padding:0 22px}
  .top {gap:24px}
  nav {gap:18px}
  .identity {gap:6px}
  #avatar {display:none}
  .row {padding-inline:16px;gap:10px}
  .service {grid-template-columns:minmax(210px,2fr) 1fr 115px 75px 34px}
  .info {gap:10px}
  .title {flex-wrap:wrap}
  #guide {padding:24px}
  #steps {max-width:68%}
  #landscape {width:33%}
}
@media(max-width:740px) {
  .wrap {padding:0 17px}
  .top {flex-wrap:wrap;gap:2px;padding-top:15px}
  .identity {max-width:65%;font-size:12px;gap:6px;text-align:right}
  .brand {font-size:19px}
  .brand svg {width:26px}
  #avatar {display:none}
  #version {display:block;font-size:10px;padding:2px 4px}
  nav {order:3;width:100%;justify-content:space-between;gap:8px;margin-top:5px}
  nav a {min-height:49px;font-size:14px;gap:5px}
  nav svg {width:16px}
  main {padding-top:26px}
  .title {gap:12px;margin-bottom:16px;align-items:flex-start}
  .title p {font-size:14px}
  .title .actions {justify-content:flex-start;flex-shrink:1}
  .title .actions button {padding-inline:10px}
  .columns {display:none}
  .columns+.row {border-top:0}
  .row {padding:16px;grid-template-columns:minmax(0,1fr) auto;gap:10px}
  .row .info {grid-area:1/1/2/2}
  .info strong {font-size:16px}
  .address {margin-bottom:-6px;margin-top:-2px}
  .address .icon {min-width:36px;min-height:36px}
  .row .end {grid-area:1/2;align-self:start;justify-self:end}
  .row .host {grid-column:1/-1;margin-left:52px;color:var(--muted);font-size:13px}
  .service .access {margin-left:52px}
  .service .state {justify-self:end}
  .machine .end,.device .end {width:auto}
  .machine>.sub,.device>.sub {text-align:right}
  .service .host .sub {display:inline}
  .service .host .sub::before {content:" \xB7 "}
  .service .host {margin-top:-3px}
  .suggestion .info {grid-column:1/-1}
  .suggestion .info {margin:0}
  .suggestion .host {margin:0;grid-column:1;grid-row:2}
  .suggestion .port {grid-column:1;grid-row:3;font-size:13px}
  .suggestion button {grid-column:2;grid-row:2/4}
  .suggestion {row-gap:3px}
  .suggestion .info {margin-bottom:8px}
  .group {margin-top:29px}
  #guide {padding:20px 16px 14px;margin-bottom:24px}
  #guide header {margin-bottom:8px;gap:8px}
  #guide h2 {font-size:20px}
  #steps {max-width:none}
  #landscape {width:108px;opacity:.67}
  #guide:has(.step:last-child.active) #landscape {display:none}
  #dismiss {right:7px;top:12px}
  .step {gap:9px}
  .step code {font-size:12px}
  .step .box {padding:3px 5px 3px 8px}
  .request {padding:14px}
  dialog {padding:18px}
  .device .end,.machine .end {font-size:13px;padding-inline:10px}
}
@media(max-width:400px) {
  #landscape {display:none}
  nav {gap:3px}
  nav a {font-size:13px}
  .row {padding:13px}
  .service .access,.row .host {margin-left:0}
  .address a {font-size:12px}
  .step h3 {line-height:1.45;padding-top:2px}
}
</style>
<script defer src="/assets/enrol.js"><\/script>
</head>
<body>
<header><div class="wrap top">
  <div class="brand"><svg width="30" height="32" viewBox="0 0 30 32" fill="var(--brand)" aria-hidden="true"><path d="M1 29V16a14 14 0 1 1 28 0v13h-5V16a9 9 0 1 0-18 0v13z"/><path d="M9 29V16a6 6 0 1 1 12 0v13h-5V16a1 1 0 1 0-2 0v13z"/></svg>Portico</div>
  <nav aria-label="Dashboard">
    <a href="#services">Services</a><a href="#machines">Machines</a><a href="#devices">Devices</a>
  </nav>
  <div class="line identity"><span id="version"></span><span id="email"></span><span id="avatar" aria-hidden="true"></span></div>
</div></header>
<div class="wrap">
<main>
  <div id="alerts">
    <div id="network" class="spread notice" role="alert" hidden>
      <span></span><div class="line"><button id="retry">Retry</button><a href="/">Log in again</a></div>
    </div>
    <div class="notice" id="limited" hidden><strong>This dashboard can\u2019t make changes yet.</strong> Run <code>portico init</code> again. On Cloudflare\u2019s consent page, open \u201CSensitive scopes\u201D and switch on \u201CAccount API Tokens Write\u201D.</div>
    <p id="cleanup" hidden>Cloudflare hasn\u2019t confirmed all changes yet. Removed services, revoked certificates or public links may still work. Portico will keep trying.</p>
    <div id="requests" aria-live="polite"></div>
  </div>
  <div id="loading" role="status" aria-label="Loading dashboard"><div></div><div></div><div></div><div></div></div>
  <section id="guide" hidden class="card" aria-labelledby="welcome">
    <header><h2 id="welcome">Get started</h2><span id="progress" class="count"></span></header>
    <button id="dismiss" class="icon" aria-label="Dismiss setup guide" title="Dismiss setup guide"></button>
    <div id="steps"></div>
    <svg id="landscape" viewBox="0 0 420 338" fill="none" aria-hidden="true">
      <defs>
        <pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".9" fill="currentColor" opacity=".26"/></pattern>
        <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V5" stroke="currentColor" opacity=".45"/></pattern>
      </defs>
      <circle cx="243" cy="201" r="155" fill="url(#dots)"/>
      <circle cx="315" cy="119" r="38" fill="var(--brand)" opacity=".88"/>
      <g stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.3">
        <path d="M52 129h82m-71-7c13 0 11-13 26-9 11-25 33-10 33-4 14-2 13 13 24 13h19m174 64h76m-86-6h23c6 0 4-10 15-8 7-19 28-16 32 0 12-4 9 8 18 8h17M168 60q6-3 11 3 2-8 11-8m-54 18q6-1 9 4 2-6 9-6"/>
        <path d="M28 271q56-51 115-46t77 16q34 4 70-20t77-12l55 18v111H28" fill="var(--surface)" stroke="none"/>
        <path d="M28 271q56-51 115-46t77 16q34 4 70-20t77-12l55 18M13 273h419M0 282h119m213 0h91M45 291h91m217 6h47"/>
        <path d="M154 273V157a76 76 0 0 1 152 0v116h-32V157a44 44 0 1 0-88 0v116Z" fill="var(--warm)"/>
        <path d="M148 273V157a82 82 0 0 1 164 0v116h-6V157a76 76 0 1 0-152 0v116Z" fill="url(#hatch)"/>
        <path d="M164 273V157a66 66 0 0 1 132 0v116m-121 0V157a55 55 0 1 1 110 0v116"/>
        <path d="M186 273V157a44 44 0 0 1 44-44q-31 10-31 44v116Z" fill="url(#hatch)"/>
        <path d="M202 273q-15 16-42 21t-56 44h174q-37-21-2-34t-20-31" fill="var(--warm)"/>
        <path d="M120 269q-19-6-10-62t16-41q22 97-6 103Z" fill="var(--mint)"/>
        <path d="M122 273v-80m0 54-9-14m9 4 8-15m201 45q-17-3-7-56t15 0q10 55-8 56Z" fill="var(--surface)"/>
        <path d="M332 273v-49m-1 30-5-9m6-6 5-7m15 41q0-16 13-17c8-23 29-8 30 0 14-2 19 7 19 17Z" fill="var(--mint)"/>
        <path d="M87 273q-6-18-18-14-14-5-20 14m154-13h35m-22-6h53m-20 40h14m-85 13h46m-72 15h35"/>
      </g>
    </svg>
  </section>
  <div id="views" hidden>
    <section id="view-services">
      <div class="title"><div><h1>Services</h1><p>Open your apps from anywhere and choose who can reach them.</p></div>
        <div class="actions"><button class="primary change" id="manual">Add by port</button></div>
      </div>
      <div id="serviceList" class="card"></div>
      <section id="discover" class="group" hidden>
        <h2 class="line">Found on your machines <span class="count" id="foundCount"></span></h2>
        <p>Give an app a private address. You can change who has access later.</p>
        <div id="suggestions" class="card"></div>
      </section>
    </section>
    <section id="view-machines" hidden>
      <div class="title"><div><h1>Machines</h1><p>Computers that run your services and keep them connected.</p></div>
        <button id="pair" class="primary change">Add a machine</button>
      </div>
      <div id="machineList" class="card"></div>
    </section>
    <section id="view-devices" hidden>
      <div class="title"><div><h1>Devices</h1><p>Private services open only on devices that hold one of these certificates.</p></div>
        <div class="actions"><button id="thisDevice" class="primary change">Add this device</button><button id="invite" class="change">Add another device</button></div>
      </div>
      <div id="deviceList" class="card"></div>
      <section class="group"><h2>Shared certificate</h2>
        <p>Copy one file to several devices. This is less safe because revoking it cuts off every copy at once.</p>
        <button class="change" id="shared">Create shared certificate</button>
      </section>
    </section>
  </div>
</main>
<footer class="spread"><a class="line" href="https://github.com/blackkspydo/portico" target="_blank" rel="noopener noreferrer">Portico on GitHub</a><button class="quiet" id="help" hidden>Setup guide</button></footer>
</div>
<dialog aria-labelledby="dialogTitle" id="modal">
  <div class="heading spread"><h2 id="dialogTitle" tabindex="-1"></h2><button id="close" class="icon" aria-label="Close"></button></div>
  <div id="content" class="stack"></div>
  <div id="waitingError" class="notice" role="alert" hidden></div>
  <div id="detailError" role="alert" class="notice error" hidden></div>
  <div id="detailStatus" role="status" hidden class="notice"></div>
</dialog>
<div id="toast" role="status"></div>
<script>
'use strict'
const $ = id => document.getElementById(id)
function el(tag, cls, ...children) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.append(...children)
  return node
}
const div = (cls,...children) => el('div',cls,...children)
const p = (...children) => el('p','',...children)
const strong = text => el('strong','',text)
const sub = text => div('sub',text)
let clockOffset=0
const browserNow = () => Math.floor(Date.now()/1000)
const now = () => browserNow()+clockOffset
const paths = {
  services:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  machines:'M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 21h8m-4-3v3',
  devices:'M10 17H3V4h15v3m-5 3h8v11h-8zM5 20h5m7-2h.1',
  plus:'M12 5v14M5 12h14', close:'M6 6l12 12M6 18 18 6', check:'M4 12l5 5L20 6',
  lock:'M6 10h12a1 1 0 0 1 1 1v9H5v-9a1 1 0 0 1 1-1ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v2',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2a16 16 0 0 1 0 20 16 16 0 0 1 0-20Z',
  copy:'M9 9h12v12H9zM5 15H3V3h12v2',
  external:'M6 18 18 6M7 6h11v11', more:'M5 12h.2m6.8 0h.2m6.8 0h.2',
  load:'M21 12a9 9 0 1 1-9-9', down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  home:'M3 10 12 3l9 7v11H3ZM12 10v7m0-3 4-2m-4 4-4-3',
  play:'M6 4v16l14-8Z', graph:'M3 18h18M6 14V9m6 5V4m6 10v-3',
  photo:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 8h1',
  file:'M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h5',
  pulse:'M2 12h5l3-8 4 16 3-8h5',
}
function icon(key,size=17) {
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg')
  const path=document.createElementNS(ns,'path')
  for (const [k,v] of Object.entries({width:size,height:size,viewBox:'0 0 24 24',fill:'none',
    stroke:'currentColor','stroke-width':key==='more'?3:1.8,'stroke-linecap':'round',
    'stroke-linejoin':'round','aria-hidden':true})) svg.setAttribute(k,v)
  path.setAttribute('d',paths[key])
  svg.append(path)
  if (key==='load') svg.classList.add('spin')
  return svg
}
function button(label,click,cls='') {
  const b = el('button',cls,label)
  b.type='button'
  b.onclick=()=>click(b)
  return b
}
function iconButton(key,label,click,size) {
  const b=button(icon(key,size),click,'icon')
  b.title=label
  b.setAttribute('aria-label',label)
  return b
}
function link(url,...children) {
  const a=el('a','',...children)
  // Only allow absolute HTTPS addresses, even for data from a trusted dashboard.
  try {
    const parsed=new URL(url)
    if (parsed.protocol==='https:' && !parsed.username && !parsed.password) a.href=parsed.href
  } catch {}
  a.target='_blank'
  a.rel='noopener noreferrer'
  return a
}
function copy(value,what) {
  return iconButton('copy','Copy '+what,async b=>{
    try {
      await navigator.clipboard.writeText(value)
      b.replaceChildren(icon('check'))
      notify('Copied')
      setTimeout(()=>b.replaceChildren(icon('copy')),1700)
    } catch { notify('Select the text and copy it manually.') }
  },15)
}
const box = (value,what='command')=>div('box spread',el('code','',value),copy(value,what))
const modal=$('modal')
let state, screen, toastTimer, dialogUpdate, locked=false, downloadURL
function notify(message) {
  clearTimeout(toastTimer)
  const node=modal.open?$('detailStatus'):$('toast')
  node.textContent=message
  node.hidden=false
  toastTimer=setTimeout(()=>node.textContent='',3200)
}
function show(title,...children) {
  dialogUpdate=null
  locked=false
  $('close').hidden=false
  $('toast').textContent=''
  $('waitingError').hidden=$('detailError').hidden=$('detailStatus').hidden=true
  $('dialogTitle').textContent=title
  $('content').replaceChildren(...children)
  if (!modal.open) modal.showModal()
  modal.scrollTop=0
  $('dialogTitle').focus({preventScroll:true})
  availability()
}
function lock() { locked=true; $('close').hidden=true }
function closeDialog() {
  dialogUpdate=null
  locked=false
  modal.close()
  if (downloadURL) URL.revokeObjectURL(downloadURL)
  downloadURL=null
  $('content').replaceChildren()
}
modal.oncancel=e=>{e.preventDefault();if (!locked) closeDialog()}
$('close').onclick=closeDialog
$('close').append(icon('close',21))
window.addEventListener('beforeunload',e=>{
  if (locked) { e.preventDefault(); e.returnValue=true }
})
function availability() {
  document.querySelectorAll('.change').forEach(b=>{
    const disabled=!state.apiReady || b.hasAttribute('aria-busy')
    if (disabled!==b.disabled) b.disabled=disabled
  })
}
const errors={
  'bad-request':'Check the details and try again.',
  'try-again':'Another change is still in progress. Wait a moment and try again.',
  'too-many-services':'You\u2019ve reached the service limit. Remove an unused service and try again.',
  'bad-name':'Use a shorter name and try again.',
  'not-found':'This item is gone or the request expired. Close this window and check the list.',
  'too-many-codes':'Too many codes are waiting. Give one a few minutes to expire, then try again.',
  'name-taken':'That address is already in use. Try a different name.',
  'machine-not-ready':'Approve this machine first, then try again.',
  'no-devices':'Add a device first so you can open private services.',
  'no-api-access':'Run portico init again and enable Account API Tokens Write under Sensitive scopes.',
  'cloudflare-failed':'Cloudflare couldn\u2019t finish the change. Wait a minute and try again.',
  'too-many-devices':'You\u2019ve reached the device limit. Revoke an unused device, then try again.',
  'login':'Your login has expired. Log in again to continue.',
  'network':'Can\u2019t reach the dashboard. Check your connection and try again.',
  'unavailable':'Device setup didn\u2019t load. Check your connection and reload the page.',
  'key':'Couldn\u2019t create a key. Try again in an up-to-date browser.',
  'file':'The certificate was issued, but the file could not be made. Revoke this device and add it again.'
}
function failure(code) {return Object.assign(new Error(errors[code]||'The change failed. Check the list and try again.'),{code})}
async function api(path,body,method='POST') {
  const headers={accept:'application/json'}
  if (method!=='GET') headers['x-portico-request']='1'
  if (body) headers['content-type']='application/json'
  let response
  try {
    response=await fetch('/api/'+path,{method,headers,redirect:'manual',body:JSON.stringify(body),signal:AbortSignal.timeout(30000)})
  } catch {throw failure('network')}
  if ([0,401,403].includes(response.status) || response.headers.get('content-type')?.includes('text/html')) throw failure('login')
  const data=await response.json().catch(()=>{throw failure('network')})
  if (!response.ok) throw failure(data.error)
  return data
}
function connectionError(err) {
  $('network').hidden=false
  const message=err.code==='login'?errors.login:errors.network
  if ($('network').firstElementChild.textContent!==message) $('network').firstElementChild.textContent=message
  if (modal.open && dialogUpdate && $('waitingError').hidden) {
    const login=el('a','','Log in again')
    login.href='/'
    $('waitingError').replaceChildren(message,button('Retry',b=>busy(b,()=>refresh(true),'Retrying\u2026')),login)
    $('waitingError').hidden=false
  }
}
function report(err) {
  if (err.code==='login' || err.code==='network') connectionError(err)
  const message=err.code?err.message:'Something went wrong. Check the list and try again.'
  if (!modal.open) return notify(message)
  $('detailError').textContent=message
  $('detailError').hidden=false
  $('detailError').scrollIntoView({block:'nearest'})
}
async function busy(b,task,label='Saving\u2026') {
  if (b.disabled || b.hasAttribute('aria-busy')) return
  b.disabled=true
  b.setAttribute('aria-busy','true')
  const old=[...b.childNodes]
  b.replaceChildren(icon('load'),label)
  $('detailError').hidden=true
  try { await task() }
  catch (err) {report(err)}
  finally {
    b.removeAttribute('aria-busy')
    b.disabled=false
    b.replaceChildren(...old)
    if (state) availability()
  }
}
function action(label,task,cls='primary',pending) {
  return button(label,b=>busy(b,()=>task(b),pending),cls+' change')
}
function actions(...buttons) {return div('actions',...buttons)}
function cancel() {return button('Cancel',closeDialog,'quiet')}
function complete(message) {
  closeDialog()
  notify(message)
  refresh(true)
}

// Keep rows and their controls in place across polls. Only replace changed rows.
// Dialog forms live outside these lists, including during certificate setup.
function reconcile(parent,entries) {
  const existing = new Map([...parent.children].map(node=>[node.dataset.key,node]))
  let cursor=parent.firstElementChild
  for (const [key,value,build] of entries) {
    let node=existing.get(key)
    const signature=JSON.stringify(value)
    if (!node || node.signature!==signature) {
      const next=build()
      next.dataset.key=key
      next.signature=signature
      if (node) {
        const controls='button,a'
        const focused=[...node.querySelectorAll(controls)].indexOf(document.activeElement)
        if (node===cursor) cursor=next
        node.replaceWith(next)
        if (focused>=0) next.querySelectorAll(controls)[focused]?.focus({preventScroll:true})
      }
      node=next
    }
    if (cursor!==node) parent.insertBefore(node,cursor)
    cursor=node.nextElementSibling
    existing.delete(key)
  }
  for (const node of existing.values()) node.remove()
}
function list(id,type,columns,rows,empty) {
  const entries=rows.length?[
    ['header',type,()=>div('row columns '+type,...columns.map((c,i)=>div(i===columns.length-1?'end':'',c)))],
    ...rows
  ]:[['empty',empty,()=>div('empty',tile(type+'s'),el('h3','',empty[0]),p(empty[1]))]]
  reconcile($(id),entries)
}
const active=()=>state.machines.filter(m=>m.status==='active')
const pending=()=>state.machines.filter(m=>m.status==='pending')
const hasDevice=()=>state.devices.some(d=>d.expiresAt>now())
const servicePath=s=>'services/'+encodeURIComponent(s.id)
const matches=(s,m)=>s.machineId===m.id
function discoveries() {
  return active().flatMap(m=>m.found.filter(f=>!state.services.some(s=>matches(s,m)&&s.port===f.port)).map(f=>({m,f})))
}
function tile(key,color='') {return div('tile '+color,icon(key,22))}
function appIcon(name) {
  if (/grafana|chart|stats/.test(name)) return tile('graph','orange')
  if (/home|hass/.test(name)) return tile('home','blue')
  if (/jellyfin|plex|video|media/.test(name)) return tile('play','violet')
  if (/photo|immich/.test(name)) return tile('photo','teal')
  if (/paperless|doc/.test(name)) return tile('file','blue')
  if (/uptime|monitor/.test(name)) return tile('pulse','teal')
  return tile('services','orange')
}
function ago(time) {
  if (!time) return 'Never seen'
  const seconds=Math.max(0,now()-time)
  const ago=seconds<60?'just now':seconds<3600?Math.floor(seconds/60)+' min ago':
    seconds<86400?Math.floor(seconds/3600)+' hr ago':Math.floor(seconds/86400)+' d ago'
  return 'Last seen '+ago
}
function remaining(until) {
  const diff=until-now()
  if (diff<=0) return 'Checking access\u2026'
  const inHours=diff>3600
  const n=Math.ceil(diff/(inHours?3600:60))
  return 'Public for '+n+' more '+(inHours?'hour':'min')+(n===1?'':'s')
}
function badge(access) {
  const pub=access==='public'
  return div('pill '+(pub?'public':''),icon(pub?'globe':'lock',14),pub?'Public':'Private')
}
// Whether this browser is known to hold a certificate. A computer can be on the list of
// machines without one: serving apps and opening private addresses are separate things.
const hereKey=()=>'portico.device.'+location.hostname
function certificateHere() {
  try {return localStorage.getItem(hereKey())==='1'} catch {return true}
}
function markCertificateHere() {
  try {localStorage.setItem(hereKey(),'1')} catch {}
}
// A private address opened from a browser with no certificate just shows a refusal. Say
// why first, once, and offer the way through.
function checkBeforeOpening(a,s) {
  a.addEventListener('click',event=>{
    if (s.access!=='private' || certificateHere()) return opened(s)
    event.preventDefault()
    const anyway=link(s.url,'Open anyway')
    anyway.className='button'
    anyway.onclick=()=>{markCertificateHere();opened(s);closeDialog()}
    show('This browser may not have a certificate',
      p(s.hostname+' is private: it only opens in a browser that has a Portico certificate. Being on your list of machines does not give this computer one.'),
      p('If you already installed a certificate here, open it anyway and you won\u2019t be asked again.'),
      actions(anyway,button('Add this device',()=>enrol(false),'primary change')))
  })
}
function address(s) {
  const a=link(s.url,s.hostname,icon('external',14))
  checkBeforeOpening(a,s)
  return div('address',a,copy(s.url,'address for '+s.name))
}
function renderServices(found) {
  const rows=state.services.map(s=>{
    const m=state.machines.find(m=>matches(s,m))
    const expiry=s.access==='public'&&s.publicUntil?remaining(s.publicUntil):''
    return [s.id,[s,m?.name,m?.connection,expiry],()=>{
      const access=div('access',badge(s.access))
      if (expiry) access.append(div('expiry',expiry))
      const row=div('row service',
        div('line info',appIcon(s.name),div('',strong(s.name),address(s))),
        div('host',m?.name||'Unknown machine',sub('Port '+s.port)),access,
        div('state '+s.state,({live:'Live',starting:'Starting',failed:'Failed'})[s.state]),
        div('end',iconButton('more','Manage '+s.name,()=>manage(s),21)))
      const problems={
        'port-closed':'Start the app on port '+s.port+' and check the port number.',
        'not-allowed':"This machine refuses to serve that port. It may be limited with --only-ports, or the port may be one that is never shared, such as SSH or Docker's.",
        'name-taken':'Another DNS record in your domain already uses this address. Remove this service and pick another name.',
        'cloudflare-failed':'Cloudflare couldn\u2019t set up this address. Remove the service and try again.'
      }
      if (s.state==='failed') row.append(div('description failed',problems[s.problem]||'Check the app on this machine, then try again.'))
      else if (m && m.connection!=='online' && (s.state==='starting' || m.connection!=='unknown')) {
        row.append(div('description',s.state==='starting'?'The service will start once the machine connects. ':'','Run ',el('code','','portico up'),' on '+m.name+' to connect.'))
      } else if (s.state==='starting') row.append(div('description line',icon('load',15),'Setting up the address. This takes up to a minute.'))
      return row
    }]
  })
  $('serviceList').hidden=!rows.length && (found.length>0 || !$('guide').hidden)
  list('serviceList','service',['Service','Machine','Access','Status',''],rows,
    !active().length?['Connect a machine first','Go to Machines and add the computer that runs your apps.']:
    ['Give your first app an address','Start an app on a connected machine and it will appear here, or add it by port.'])
  $('discover').hidden=!found.length
  setText('foundCount',found.length)
  reconcile($('suggestions'),found.map(({m,f})=>[m.id+':'+f.port,[m.name,f],()=>div('row suggestion',
    div('line info',appIcon(f.name),div('',strong(f.title||f.name),sub(f.name+'.'+state.domain))),
    div('host',m.name),div('port sub',f.scheme.toUpperCase()+' \xB7 Port '+f.port),
    suggest(m,f))]))
}
function renderMachines() {
  const rows=active().map(m=>{
    const n=state.services.filter(s=>matches(s,m)).length
    const last=ago(m.lastSeenAt)
    return [m.id,[m.name,m.connection,last,n],()=>{
      const status={online:'Online',offline:'Offline',none:'Not connected',unknown:'Unknown'}[m.connection]
      const row=div('row machine',div('line info',tile('machines'),strong(m.name)),
        div('',div('state '+m.connection,status),sub(last)),sub(n+(n===1?' service':' services')),
        button('Remove',()=>remove('machine',m),'end quiet change'))
      if (m.connection==='unknown') row.append(div('description','Portico couldn\u2019t check the connection. It will try again shortly.'))
      else if (m.connection!=='online') row.append(div('description stack',p('Run this on '+m.name+' to connect.'),box('portico up')))
      return row
    }]
  })
  list('machineList','machine',['Machine','Connection','Services',''],rows,
    ['Connect your first computer','Choose Add a machine and follow the steps on the computer that runs your apps.'])
}
function renderDevices() {
  list('deviceList','device',['Name','Kind','Added',''],state.devices.map(d=>[d.id,d,()=>div('row device',
    div('line info',tile('devices'),strong(d.name)),div('pill',d.kind==='shared'?'Shared certificate':'Device'),
    sub(new Date(d.createdAt*1000).toLocaleDateString(undefined,{dateStyle:'medium'})),
    button('Revoke',()=>remove('device',d),'quiet end change'))]),
    ['Start with this device','Choose Add this device to download a file and install it once. To set up a phone, choose Add another device.'])
}

let guideMode, connectedMachines=new Set()
function remember(mode) {
  guideMode=mode
  try {localStorage.setItem('portico.guide.'+state.hostname,mode)} catch {}
}
function opened(s) {
  if (guideMode==='show' && s.state==='live') {remember('hide'); render()}
}
function renderGuide(found) {
  const machines=active()
  const connected=machines.filter(m=>m.connection==='online' || (m.connection==='unknown' && connectedMachines.has(m.id)))
  connectedMachines=new Set(connected.map(m=>m.id))
  if (!guideMode) {
    try {guideMode=localStorage.getItem('portico.guide.'+state.hostname)} catch {}
    if (!guideMode) {
      if (state.services.length && hasDevice()) guideMode='hide'
      else remember('show')
    }
  }
  $('guide').hidden=screen!=='services'||guideMode==='hide'
  $('help').hidden=!$('guide').hidden
  if ($('guide').hidden) return
  const m=connected[0]||machines[0]
  const live=state.services.find(s=>s.state==='live')
  const done=[!!connected.length,hasDevice(),!!state.services.length,!!live]
  const index=done.indexOf(false)
  const first=found[0]
  const steps=[
    [m?'Keep this computer connected':'Connect your first machine',m?.name,body=>{
      if (!m) return body.append(p('Pair the computer that runs your apps.'),button('Add a machine',()=>pairing(false),'primary change'))
      body.append(p('On ',strong(m.name),', run this in a terminal and leave it open.'),box('portico up'))
      const more=el('details','sub',el('summary','','Run in the background instead'),box('portico up --background'))
      body.append(more)
    }],
    ['Add this device',null,body=>body.append(p('Install a certificate once so this device can open private services.'),button('Add this device',()=>enrol(),'primary change'))],
    ['Turn on a service',first&&[first.m.name,first.f],body=>{
      if (first) body.append(p('We found ',strong(first.f.title||first.f.name),' on '+first.m.name+'. Give it a private address, such as '+(validName(first.f.name)?first.f.name:slug(first.f.name))+'.'+state.domain+'.'),actions(suggest(first.m,first.f),button('Add by port',()=>manual(),'quiet change')))
      else body.append(p('Start a web app on your machine or enter the port it uses.'),button('Add by port',()=>manual(),'primary change'))
    }],
    [live?'Your service is live':'Wait for your service to go live',live?.url,body=>{
      if (!live) return body.append(p('When a service is live, you can open it here. Check its status below.'))
      const a=link(live.url,'Open '+live.name,icon('external'))
      a.className='primary button'
      checkBeforeOpening(a,live)
      body.append(p('If your browser asks, choose the certificate you just installed.'),a)
    }]
  ]
  setText('progress',done.filter(Boolean).length+' of 4')
  reconcile($('steps'),steps.map(([title,data,build],i)=>{
    const cls=done[i]?'done':index===i?'active':''
    return [String(i),[title,cls,data],()=>{
      const body=div('',el('h3','',title))
      if (index===i || (i===3 && live)) build(body)
      const num=el('span','num',done[i]?icon('check',16):String(i+1))
      if (done[i]) num.setAttribute('aria-label','Completed')
      return div('step '+cls,num,body)
    }]
  }))
}
function setText(id,value) {
  if ($(id).textContent!==String(value)) $(id).textContent=value
}
function render() {
  if (!state) return
  $('views').hidden=false
  $('loading').hidden=true
  setText('email',state.me.email)
  setText('avatar',state.me.email.charAt(0).toUpperCase())
  setText('version','v'+state.version)
  $('limited').hidden=state.apiReady
  $('cleanup').hidden=!(state.cleanupPending||state.changesPending)
  reconcile($('requests'),[...pending().map(m=>[m.id,m,()=>approval(m,false)]),
    ...state.deviceRequests.map(d=>[d.id,d,()=>approval(d,true)])])
  const found=discoveries()
  renderGuide(found)
  if (screen==='services') renderServices(found)
  if (screen==='machines') renderMachines()
  if (screen==='devices') renderDevices()
  if (modal.open) dialogUpdate?.()
  availability()
}
function navigate() {
  screen=['machines','devices'].includes(location.hash.slice(1))?location.hash.slice(1):'services'
  for (const a of document.querySelectorAll('nav a')) {
    const id=a.hash.slice(1)
    $('view-'+id).hidden=id!==screen
    if (id===screen) a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  document.title=screen[0].toUpperCase()+screen.slice(1)+' \xB7 Portico'
  render()
}
let sequence=0, reading=0
async function refresh(force=false) {
  if (reading && !force) return
  const token=reading=++sequence
  try {
    const data=await api('state',undefined,'GET')
    if (token!==reading) return
    clockOffset=Number.isFinite(data.now)?data.now-browserNow():0
    state=data
    $('waitingError').hidden=$('network').hidden=true
    render()
  } catch (err) {
    if (token===reading) connectionError(err)
  } finally { if (reading===token) reading=0 }
}

function remove(type,item) {
  const device=type==='device'
  const verb=device?'Revoke':'Remove'
  const message={
    machine:'All its services will stop working through Portico. You\u2019ll need to pair this machine again to reconnect it.',
    service:'This address will stop working. The app will keep running on its machine.',
    device:(item.kind==='shared'?'Every device using this file':'This device')+' will lose access to private services within a minute.'
  }[type]
  show(verb+' '+item.name+'?',p(message),actions(cancel(),action(verb+' '+type,async b=>{
    const done=await api(type+'s/'+encodeURIComponent(item.id),undefined,'DELETE')
    const unfinished=done&&(done.pending||done.cleanupPending)
    if (b.isConnected) complete(item.name+(unfinished?(device?' is being revoked':' is being removed')+'. Waiting for Cloudflare to confirm.':(device?' revoked':' removed')))
  },'danger',device?'Revoking\u2026':'Removing\u2026')))
}
function manage(s) {
  const pub=s.access==='public'
  const toggle=button(pub?'Make private':'Make public',b=>{
    if (!pub) return publish(s)
    if (!hasDevice()) return needDevice(()=>manage(s))
    busy(b,async()=>{
      try { await api(servicePath(s)+'/access',{access:'private'}) }
      catch (err) {
        if (err.code==='no-devices') return needDevice(()=>manage(s))
        throw err
      }
      if (b.isConnected) complete(s.name+' is private')
    })
  },'choice change')
  toggle.append(icon(pub?'lock':'globe'))
  show(s.name,address(s),toggle,button('Remove service',()=>remove('service',s),'choice change'))
}
function select(values,selected) {
  const menu=el('select')
  for (const [value,label] of values) menu.add(new Option(label,value,false,value===selected))
  return menu
}
function publish(s,back) {
  const hours=select([['1','1 hour'],['24','1 day'],['168','1 week'],['','Until I turn it off']])
  show('Make '+s.name+' public?',
    div('notice','Anyone with the link can open this service without a certificate. Check that it\u2019s safe to share.'),
    el('label','','How long should it stay public?',hours),
    actions(button('Cancel',back||closeDialog,'quiet'),action('Make public',async b=>{
      const access={access:'public'}
      if (hours.value) access.publicHours=Number(hours.value)
      if (s.id) await api(servicePath(s)+'/access',access)
      else await api('services',{...s,...access})
      if (b.isConnected) complete(s.name+' is public')
    },'danger')))
}
function needDevice(resume) {
  show('Add a device first',p('No device can open a private service yet. Install a certificate on this device, then come back to the service.'),
    actions(cancel(),button('Add this device',()=>enrol(false,resume),'primary change')))
}
const validName=value=>/^[a-z0-9][a-z0-9-]{0,39}$/.test(value) && !value.endsWith('-')
// A name the address can carry, made from whatever the machine called the app.
const slug=value=>String(value||'').toLowerCase().replace(/[^a-z0-9-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40).replace(/-+$/,'')
// "Make available" beside an app the machine found. It always asks for the name first:
// the name becomes the address, and an address cannot be renamed afterwards.
function suggest(m,f) {
  const add=button('Make available',()=>manual(
    {machineId:m.id,name:validName(f.name)?f.name:slug(f.name),scheme:f.scheme,port:f.port,access:'private'},
    {title:f.title||f.name,machine:m.name}),'change')
  add.setAttribute('aria-description',(f.title||f.name)+' on '+m.name)
  return add
}
function input(value='',placeholder='') {
  const field=el('input')
  field.value=value
  field.placeholder=placeholder
  field.required=true
  return field
}
function form(submit,...children) {
  const node=el('form','stack',...children)
  const start=submit.onclick
  submit.type='submit'
  submit.onclick=null
  node.onsubmit=e=>{e.preventDefault();start()}
  return node
}
// found is set when the app came from a machine's list: the machine and port are then
// already known, so only the name and who can open it are asked.
function manual(data={},found=null) {
  const machines=active()
  if (!machines.length) return show('Connect a machine first',p('Add the computer that runs your app, then enter the port it uses.'),
    actions(cancel(),button('Add a machine',()=>pairing(false),'primary change')))
  const machine=select(machines.map(m=>[m.id,m.name]),data.machineId||machines.find(m=>m.connection==='online')?.id)
  const port=input(data.port||'','3000')
  Object.assign(port,{type:'number',min:1,max:65535,inputMode:'numeric'})
  const scheme=select([['http','HTTP'],['https','HTTPS']],data.scheme)
  const name=input(data.name||'','grafana')
  name.autocapitalize='none'
  name.spellcheck=false
  const preview=el('small')
  const validation=el('small')
  validation.setAttribute('aria-live','polite')
  function validate() {
    const invalid=!!name.value&&!validName(name.value)
    validation.textContent=invalid?'Use 1\u201340 lowercase letters, numbers or hyphens. Start and end with a letter or number.':''
    validation.style.color='var(--red)'
    validation.hidden=!invalid
    name.setCustomValidity(validation.textContent)
    name.setAttribute('aria-invalid',invalid)
    preview.textContent='https://'+(name.value||'grafana')+'.'+state.domain
  }
  name.oninput=validate
  validate()
  const access=select([['private','Private \xB7 devices with a certificate'],['public','Public \xB7 anyone with the link']],data.access)
  const save=action('Make available',async b=>{
    if (!fields.reportValidity()) return
    const draft={machineId:machine.value,port:Number(port.value),scheme:scheme.value,name:name.value,access:access.value}
    if (access.value==='public') return publish(draft,()=>manual(draft,found))
    if (!hasDevice()) return needDevice(()=>manual(draft,found))
    try { await api('services',draft) }
    catch (err) {
      if (err.code==='no-devices') return needDevice(()=>manual(draft,found))
      throw err
    }
    if (b.isConnected) complete('Setting up '+draft.name)
  })
  const tip=p()
  access.onchange=()=>{
    tip.textContent=access.value==='public'?'Next, choose how long to share it.':!hasDevice()?'You\u2019ll need to add a device before you can open this service.':''
    tip.hidden=!tip.textContent
  }
  access.onchange()
  const naming=el('label','','Service name',name,preview,validation)
  const fields=found
    ? form(save,p('Running on '+found.machine+', port '+data.port+'.'),naming,el('label','','Access',access),tip,actions(cancel(),save))
    : form(save,el('label','','Machine',machine),div('pair',el('label','','Port',port),el('label','','Local protocol',scheme)),
        naming,el('label','','Access',access),tip,actions(cancel(),save))
  show(found?'Make '+found.title+' available':'Add by port',fields)
  if (found) {name.focus();name.select()}
}

function enrol(shared=false,resume) {
  const helper=window.PorticoEnrol
  if (!helper) return show('Device setup unavailable',p(errors.unavailable),button('Reload',()=>location.reload()))
  if (!shared && helper.platform()==='ios' && /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA\\//.test(navigator.userAgent)) {
    return show('Open in Safari',p('Only Safari can install a profile on an iPhone or iPad. Copy this address into Safari and choose Add this device.'),box(location.href,'address'))
  }
  const kind=shared?'shared':'device'
  const name=input(shared?'Shared devices':helper.suggestName())
  name.oninput=()=>name.setCustomValidity(!name.value.trim() || Array.from(name.value.trim()).length>40 ? 'Enter a name with 1 to 40 characters.' : '')
  name.oninput()
  const save=action('Create certificate',async b=>{
    if (!fields.reportValidity()) return name.focus()
    lock()
    fields.inert=true
    try {
      let pending
      try {pending=await helper.begin(name.value.trim(),{shared})} catch {throw failure('key')}
      b.replaceChildren(icon('load'),'Creating certificate\u2026')
      const {certificate,device}=await api('devices',{kind,name:name.value.trim(),csr:pending.csr})
      // A user may go straight back to creating a private service before the next poll.
      if (device && !state.devices.some(d=>d.id===device.id)) state.devices.push(device)
      refresh(true)
      let file
      try {file=await pending.finish(certificate)} catch {throw failure('file')}
      const a=el('a','button primary',icon('down'),'Download certificate')
      a.href=downloadURL=URL.createObjectURL(file.blob)
      a.download=file.filename
      // Once the file opens, the system asks for the password in a window that covers this one.
      if (file.password && !shared) a.addEventListener('click',()=>{
        navigator.clipboard?.writeText(file.password).then(()=>notify('Password copied. Paste it when asked.'),()=>{})
      })
      show(shared?'Shared certificate':'Install your certificate',
        p(shared?'Save the file and password before closing this window. You can\u2019t download the file again.':
          'Keep this window open until you\u2019ve installed the file. Once you leave, you can\u2019t download it again.'),
        ...(file.password?[div('',strong('File password'),box(file.password,'password'),
          p(shared?'Each device asks for this when the file is opened.':'You\u2019ll be asked for this once. Downloading copies it, ready to paste.'))]:[]),a,
        el('ol','',...file.steps.map(step=>el('li','',step))),
        button('Done',()=>{
          if (!shared) markCertificateHere()
          closeDialog()
          refresh(true)
          if (resume) resume()
        }))
      lock()
    } catch (err) {
      fields.inert=false
      locked=false
      $('close').hidden=false
      throw err
    }
  },'primary','Making a key\u2026')
  const fields=form(save,el('label','',shared?'Certificate name':'Device name',name),actions(cancel(),save))
  show(shared?'Shared certificate':'Add this device',p(shared?
    'You\u2019ll copy one file to all your devices. This is less safe because you can only revoke them together.':
    'This browser makes a key that stays on your device. Download and install the certificate to open private services.'),fields)
}
function approval(item,device,incoming) {
  const url=(device?'device-requests/':'machines/')+encodeURIComponent(item.id)
  const controls=actions()
  async function respond(yes,b) {
    const group=incoming||controls
    group.inert=true
    try {
      await api(url+(yes?'/approve':''),undefined,yes?'POST':'DELETE')
      if (!incoming) controls.inert=false
      refresh(true)
      if (!b.isConnected) return
      if (yes && !device) {
        show('Machine approved',p('If '+item.name+' is not connected yet, run this on it.'),box('portico up --background'),
          el('details','sub',el('summary','','Run in a terminal window instead'),box('portico up')),button('Done',closeDialog,'primary'))
      } else {
        if (incoming) closeDialog()
        notify(yes?'Approved. Finish setup on '+item.name+'.':'Request refused')
      }
    } catch (err) {
      group.inert=false
      throw err
    }
  }
  controls.append(action('Refuse',b=>respond(false,b),'','Refusing\u2026'),action('Approve',b=>respond(true,b),'primary','Approving\u2026'))
  return div('request',div('',strong(item.name),p(device?'Approve only if this code matches the new device.':'Approve only if the fingerprint matches the machine.')),
    el('code','',device?item.matchCode:item.fingerprint),controls)
}
async function pairing(device) {
  const kind=device?'device':'machine'
  const requests=()=>device?state.deviceRequests:pending()
  const known=new Set(requests().map(item=>item.id))
  const waiting=div('line',icon('load'),'Getting a code\u2026')
  const title=device?'Add another device':'Add a machine'
  show(title,waiting)
  try {
    const invite=await api(device?'device-invites':'pairing-codes')
    if (!waiting.isConnected) return
    const countdown=div('sub')
    const instructions=div('stack')
    if (device) {
      instructions.append(p('Scan with the new device or open this link on it. Only share it with the device you want to add.'))
      try {
        const qr=el('img')
        qr.alt='Scan to add this device'
        qr.width=qr.height=188
        qr.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(window.PorticoEnrol.qrSvg(invite.url))
        instructions.append(qr)
      } catch {instructions.append(sub('The QR code couldn\u2019t load. Use the link below.'))}
      instructions.append(box(invite.url,'invite link'),box(invite.code,'invite code'))
    } else {
      instructions.append(p('On Linux or macOS, install Portico if needed.'),box('curl -fsSL https://portico.blackkspydo.com/install.sh | sh'),
        p('On Windows, download Portico from ',link('https://github.com/blackkspydo/portico/releases','GitHub Releases'),'.'),
        p('Run this command on the other computer.'),box('portico join https://'+state.hostname),
        p('Enter this code when prompted.'),div('code spread',invite.code,copy(invite.code,'pairing code')))
    }
    instructions.append(countdown)
    const incoming=div('stack')
    incoming.setAttribute('aria-live','polite')
    show(title,instructions,incoming)
    let seen=false
    dialogUpdate=()=>{
      if (incoming.inert) return
      const entries=requests().filter(item=>!known.has(item.id))
      const left=invite.expiresAt-now()
      if (entries.length) seen=true
      instructions.hidden=seen || left<=0
      if (entries.length) {
        reconcile(incoming,entries.map(item=>[item.id,item,()=>approval(item,device,incoming)]))
      } else if (instructions.hidden) {
        reconcile(incoming,[['expired',seen,()=>div('stack',p(seen?'This request is no longer waiting for approval. Check the list before starting again.':'This code expired. Create a new one to continue.'),
          button('Get a new code',()=>pairing(device),'primary change'))]])
      } else countdown.textContent='Waiting for the '+kind+' \xB7 Code expires in '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
    }
    dialogUpdate()
    if (!$('network').hidden) refresh(true)
  } catch (err) {
    if (!waiting.isConnected) return
    show(title,button('Try again',()=>pairing(device),'change'))
    report(err)
  }
}
for (const a of document.querySelectorAll('nav a')) {
  a.prepend(icon(a.hash.slice(1)))
  a.onclick=e=>{
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    history.pushState(null,'',a.hash)
    navigate()
  }
}
for (const id of ['manual','pair','thisDevice']) $(id).prepend(icon('plus'))
$('dismiss').append(icon('close'))
$('dismiss').onclick=()=>{remember('hide');render()}
$('help').onclick=()=>{
  remember('show')
  history.pushState(null,'','#services')
  navigate()
  window.scrollTo(0,0)
}
$('manual').onclick=()=>manual()
$('thisDevice').onclick=()=>enrol()
$('shared').onclick=()=>enrol(true)
$('invite').onclick=()=>pairing(true)
$('pair').onclick=()=>pairing(false)
$('retry').onclick=()=>busy($('retry'),()=>refresh(true),'Retrying\u2026')
window.addEventListener('hashchange',navigate)
document.addEventListener('visibilitychange',()=>{if (!document.hidden) refresh()})
setInterval(()=>{if (!document.hidden) refresh()},5000)
setInterval(()=>{if (modal.open && !document.hidden) dialogUpdate?.()},1000)
navigate()
refresh()
<\/script>
</body>
</html>
`;

// src/generated/enrol.txt
var enrol_default = `"use strict";(()=>{var js=Object.create;var vn=Object.defineProperty;var Zs=Object.getOwnPropertyDescriptor;var $s=Object.getOwnPropertyNames;var Js=Object.getPrototypeOf,eo=Object.prototype.hasOwnProperty;var J=(e,t)=>()=>(t||e((t={exports:{}}).exports,t),t.exports);var to=(e,t,a,r)=>{if(t&&typeof t=="object"||typeof t=="function")for(let n of $s(t))!eo.call(e,n)&&n!==a&&vn(e,n,{get:()=>t[n],enumerable:!(r=Zs(t,n))||r.enumerable});return e};var ro=(e,t,a)=>(a=e!=null?js(Js(e)):{},to(t||!e||!e.__esModule?vn(a,"default",{value:e,enumerable:!0}):a,e));var re=J((pl,yn)=>{yn.exports={options:{usePureJavaScript:!1}}});var xn=J((gl,mn)=>{var ha={};mn.exports=ha;var Cn={};ha.encode=function(e,t,a){if(typeof t!="string")throw new TypeError('"alphabet" must be a string.');if(a!==void 0&&typeof a!="number")throw new TypeError('"maxline" must be a number.');var r="";if(!(e instanceof Uint8Array))r=ao(e,t);else{var n=0,s=t.length,i=t.charAt(0),o=[0];for(n=0;n<e.length;++n){for(var u=0,f=e[n];u<o.length;++u)f+=o[u]<<8,o[u]=f%s,f=f/s|0;for(;f>0;)o.push(f%s),f=f/s|0}for(n=0;e[n]===0&&n<e.length-1;++n)r+=i;for(n=o.length-1;n>=0;--n)r+=t[o[n]]}if(a){var l=new RegExp(".{1,"+a+"}","g");r=r.match(l).join(\`\\r
\`)}return r};ha.decode=function(e,t){if(typeof e!="string")throw new TypeError('"input" must be a string.');if(typeof t!="string")throw new TypeError('"alphabet" must be a string.');var a=Cn[t];if(!a){a=Cn[t]=[];for(var r=0;r<t.length;++r)a[t.charCodeAt(r)]=r}e=e.replace(/\\s/g,"");for(var n=t.length,s=t.charAt(0),i=[0],r=0;r<e.length;r++){var o=a[e.charCodeAt(r)];if(o===void 0)return;for(var u=0,f=o;u<i.length;++u)f+=i[u]*n,i[u]=f&255,f>>=8;for(;f>0;)i.push(f&255),f>>=8}for(var l=0;e[l]===s&&l<e.length-1;++l)i.push(0);return typeof Buffer<"u"?Buffer.from(i.reverse()):new Uint8Array(i.reverse())};function ao(e,t){var a=0,r=t.length,n=t.charAt(0),s=[0];for(a=0;a<e.length();++a){for(var i=0,o=e.at(a);i<s.length;++i)o+=s[i]<<8,s[i]=o%r,o=o/r|0;for(;o>0;)s.push(o%r),o=o/r|0}var u="";for(a=0;e.at(a)===0&&a<e.length()-1;++a)u+=n;for(a=s.length-1;a>=0;--a)u+=t[s[a]];return u}});var ue=J((vl,An)=>{var En=re(),Sn=xn(),S=An.exports=En.util=En.util||{};(function(){if(typeof process<"u"&&process.nextTick&&!process.browser){S.nextTick=process.nextTick,typeof setImmediate=="function"?S.setImmediate=setImmediate:S.setImmediate=S.nextTick;return}if(typeof setImmediate=="function"){S.setImmediate=function(){return setImmediate.apply(void 0,arguments)},S.nextTick=function(o){return setImmediate(o)};return}if(S.setImmediate=function(o){setTimeout(o,0)},typeof window<"u"&&typeof window.postMessage=="function"){let o=function(u){if(u.source===window&&u.data===e){u.stopPropagation();var f=t.slice();t.length=0,f.forEach(function(l){l()})}};var i=o,e="forge.setImmediate",t=[];S.setImmediate=function(u){t.push(u),t.length===1&&window.postMessage(e,"*")},window.addEventListener("message",o,!0)}if(typeof MutationObserver<"u"){var a=Date.now(),r=!0,n=document.createElement("div"),t=[];new MutationObserver(function(){var u=t.slice();t.length=0,u.forEach(function(f){f()})}).observe(n,{attributes:!0});var s=S.setImmediate;S.setImmediate=function(u){Date.now()-a>15?(a=Date.now(),s(u)):(t.push(u),t.length===1&&n.setAttribute("a",r=!r))}}S.nextTick=S.setImmediate})();S.isNodejs=typeof process<"u"&&process.versions&&process.versions.node;S.globalScope=(function(){return S.isNodejs?global:typeof self>"u"?window:self})();S.isArray=Array.isArray||function(e){return Object.prototype.toString.call(e)==="[object Array]"};S.isArrayBuffer=function(e){return typeof ArrayBuffer<"u"&&e instanceof ArrayBuffer};S.isArrayBufferView=function(e){return e&&S.isArrayBuffer(e.buffer)&&e.byteLength!==void 0};function fr(e){if(!(e===8||e===16||e===24||e===32))throw new Error("Only 8, 16, 24, or 32 bits supported: "+e)}S.ByteBuffer=da;function da(e){if(this.data="",this.read=0,typeof e=="string")this.data=e;else if(S.isArrayBuffer(e)||S.isArrayBufferView(e))if(typeof Buffer<"u"&&e instanceof Buffer)this.data=e.toString("binary");else{var t=new Uint8Array(e);try{this.data=String.fromCharCode.apply(null,t)}catch{for(var a=0;a<t.length;++a)this.putByte(t[a])}}else(e instanceof da||typeof e=="object"&&typeof e.data=="string"&&typeof e.read=="number")&&(this.data=e.data,this.read=e.read);this._constructedStringLength=0}S.ByteStringBuffer=da;var no=4096;S.ByteStringBuffer.prototype._optimizeConstructedString=function(e){this._constructedStringLength+=e,this._constructedStringLength>no&&(this.data.substr(0,1),this._constructedStringLength=0)};S.ByteStringBuffer.prototype.length=function(){return this.data.length-this.read};S.ByteStringBuffer.prototype.isEmpty=function(){return this.length()<=0};S.ByteStringBuffer.prototype.putByte=function(e){return this.putBytes(String.fromCharCode(e))};S.ByteStringBuffer.prototype.fillWithByte=function(e,t){e=String.fromCharCode(e);for(var a=this.data;t>0;)t&1&&(a+=e),t>>>=1,t>0&&(e+=e);return this.data=a,this._optimizeConstructedString(t),this};S.ByteStringBuffer.prototype.putBytes=function(e){return this.data+=e,this._optimizeConstructedString(e.length),this};S.ByteStringBuffer.prototype.putString=function(e){return this.putBytes(S.encodeUtf8(e))};S.ByteStringBuffer.prototype.putInt16=function(e){return this.putBytes(String.fromCharCode(e>>8&255)+String.fromCharCode(e&255))};S.ByteStringBuffer.prototype.putInt24=function(e){return this.putBytes(String.fromCharCode(e>>16&255)+String.fromCharCode(e>>8&255)+String.fromCharCode(e&255))};S.ByteStringBuffer.prototype.putInt32=function(e){return this.putBytes(String.fromCharCode(e>>24&255)+String.fromCharCode(e>>16&255)+String.fromCharCode(e>>8&255)+String.fromCharCode(e&255))};S.ByteStringBuffer.prototype.putInt16Le=function(e){return this.putBytes(String.fromCharCode(e&255)+String.fromCharCode(e>>8&255))};S.ByteStringBuffer.prototype.putInt24Le=function(e){return this.putBytes(String.fromCharCode(e&255)+String.fromCharCode(e>>8&255)+String.fromCharCode(e>>16&255))};S.ByteStringBuffer.prototype.putInt32Le=function(e){return this.putBytes(String.fromCharCode(e&255)+String.fromCharCode(e>>8&255)+String.fromCharCode(e>>16&255)+String.fromCharCode(e>>24&255))};S.ByteStringBuffer.prototype.putInt=function(e,t){fr(t);var a="";do t-=8,a+=String.fromCharCode(e>>t&255);while(t>0);return this.putBytes(a)};S.ByteStringBuffer.prototype.putSignedInt=function(e,t){return e<0&&(e+=2<<t-1),this.putInt(e,t)};S.ByteStringBuffer.prototype.putBuffer=function(e){return this.putBytes(e.getBytes())};S.ByteStringBuffer.prototype.getByte=function(){return this.data.charCodeAt(this.read++)};S.ByteStringBuffer.prototype.getInt16=function(){var e=this.data.charCodeAt(this.read)<<8^this.data.charCodeAt(this.read+1);return this.read+=2,e};S.ByteStringBuffer.prototype.getInt24=function(){var e=this.data.charCodeAt(this.read)<<16^this.data.charCodeAt(this.read+1)<<8^this.data.charCodeAt(this.read+2);return this.read+=3,e};S.ByteStringBuffer.prototype.getInt32=function(){var e=this.data.charCodeAt(this.read)<<24^this.data.charCodeAt(this.read+1)<<16^this.data.charCodeAt(this.read+2)<<8^this.data.charCodeAt(this.read+3);return this.read+=4,e};S.ByteStringBuffer.prototype.getInt16Le=function(){var e=this.data.charCodeAt(this.read)^this.data.charCodeAt(this.read+1)<<8;return this.read+=2,e};S.ByteStringBuffer.prototype.getInt24Le=function(){var e=this.data.charCodeAt(this.read)^this.data.charCodeAt(this.read+1)<<8^this.data.charCodeAt(this.read+2)<<16;return this.read+=3,e};S.ByteStringBuffer.prototype.getInt32Le=function(){var e=this.data.charCodeAt(this.read)^this.data.charCodeAt(this.read+1)<<8^this.data.charCodeAt(this.read+2)<<16^this.data.charCodeAt(this.read+3)<<24;return this.read+=4,e};S.ByteStringBuffer.prototype.getInt=function(e){fr(e);var t=0;do t=(t<<8)+this.data.charCodeAt(this.read++),e-=8;while(e>0);return t};S.ByteStringBuffer.prototype.getSignedInt=function(e){var t=this.getInt(e),a=2<<e-2;return t>=a&&(t-=a<<1),t};S.ByteStringBuffer.prototype.getBytes=function(e){var t;return e?(e=Math.min(this.length(),e),t=this.data.slice(this.read,this.read+e),this.read+=e):e===0?t="":(t=this.read===0?this.data:this.data.slice(this.read),this.clear()),t};S.ByteStringBuffer.prototype.bytes=function(e){return typeof e>"u"?this.data.slice(this.read):this.data.slice(this.read,this.read+e)};S.ByteStringBuffer.prototype.at=function(e){return this.data.charCodeAt(this.read+e)};S.ByteStringBuffer.prototype.setAt=function(e,t){return this.data=this.data.substr(0,this.read+e)+String.fromCharCode(t)+this.data.substr(this.read+e+1),this};S.ByteStringBuffer.prototype.last=function(){return this.data.charCodeAt(this.data.length-1)};S.ByteStringBuffer.prototype.copy=function(){var e=S.createBuffer(this.data);return e.read=this.read,e};S.ByteStringBuffer.prototype.compact=function(){return this.read>0&&(this.data=this.data.slice(this.read),this.read=0),this};S.ByteStringBuffer.prototype.clear=function(){return this.data="",this.read=0,this};S.ByteStringBuffer.prototype.truncate=function(e){var t=Math.max(0,this.length()-e);return this.data=this.data.substr(this.read,t),this.read=0,this};S.ByteStringBuffer.prototype.toHex=function(){for(var e="",t=this.read;t<this.data.length;++t){var a=this.data.charCodeAt(t);a<16&&(e+="0"),e+=a.toString(16)}return e};S.ByteStringBuffer.prototype.toString=function(){return S.decodeUtf8(this.bytes())};function io(e,t){t=t||{},this.read=t.readOffset||0,this.growSize=t.growSize||1024;var a=S.isArrayBuffer(e),r=S.isArrayBufferView(e);if(a||r){a?this.data=new DataView(e):this.data=new DataView(e.buffer,e.byteOffset,e.byteLength),this.write="writeOffset"in t?t.writeOffset:this.data.byteLength;return}this.data=new DataView(new ArrayBuffer(0)),this.write=0,e!=null&&this.putBytes(e),"writeOffset"in t&&(this.write=t.writeOffset)}S.DataBuffer=io;S.DataBuffer.prototype.length=function(){return this.write-this.read};S.DataBuffer.prototype.isEmpty=function(){return this.length()<=0};S.DataBuffer.prototype.accommodate=function(e,t){if(this.length()>=e)return this;t=Math.max(t||this.growSize,e);var a=new Uint8Array(this.data.buffer,this.data.byteOffset,this.data.byteLength),r=new Uint8Array(this.length()+t);return r.set(a),this.data=new DataView(r.buffer),this};S.DataBuffer.prototype.putByte=function(e){return this.accommodate(1),this.data.setUint8(this.write++,e),this};S.DataBuffer.prototype.fillWithByte=function(e,t){this.accommodate(t);for(var a=0;a<t;++a)this.data.setUint8(e);return this};S.DataBuffer.prototype.putBytes=function(e,t){if(S.isArrayBufferView(e)){var a=new Uint8Array(e.buffer,e.byteOffset,e.byteLength),r=a.byteLength-a.byteOffset;this.accommodate(r);var n=new Uint8Array(this.data.buffer,this.write);return n.set(a),this.write+=r,this}if(S.isArrayBuffer(e)){var a=new Uint8Array(e);this.accommodate(a.byteLength);var n=new Uint8Array(this.data.buffer);return n.set(a,this.write),this.write+=a.byteLength,this}if(e instanceof S.DataBuffer||typeof e=="object"&&typeof e.read=="number"&&typeof e.write=="number"&&S.isArrayBufferView(e.data)){var a=new Uint8Array(e.data.byteLength,e.read,e.length());this.accommodate(a.byteLength);var n=new Uint8Array(e.data.byteLength,this.write);return n.set(a),this.write+=a.byteLength,this}if(e instanceof S.ByteStringBuffer&&(e=e.data,t="binary"),t=t||"binary",typeof e=="string"){var s;if(t==="hex")return this.accommodate(Math.ceil(e.length/2)),s=new Uint8Array(this.data.buffer,this.write),this.write+=S.binary.hex.decode(e,s,this.write),this;if(t==="base64")return this.accommodate(Math.ceil(e.length/4)*3),s=new Uint8Array(this.data.buffer,this.write),this.write+=S.binary.base64.decode(e,s,this.write),this;if(t==="utf8"&&(e=S.encodeUtf8(e),t="binary"),t==="binary"||t==="raw")return this.accommodate(e.length),s=new Uint8Array(this.data.buffer,this.write),this.write+=S.binary.raw.decode(s),this;if(t==="utf16")return this.accommodate(e.length*2),s=new Uint16Array(this.data.buffer,this.write),this.write+=S.text.utf16.encode(s),this;throw new Error("Invalid encoding: "+t)}throw Error("Invalid parameter: "+e)};S.DataBuffer.prototype.putBuffer=function(e){return this.putBytes(e),e.clear(),this};S.DataBuffer.prototype.putString=function(e){return this.putBytes(e,"utf16")};S.DataBuffer.prototype.putInt16=function(e){return this.accommodate(2),this.data.setInt16(this.write,e),this.write+=2,this};S.DataBuffer.prototype.putInt24=function(e){return this.accommodate(3),this.data.setInt16(this.write,e>>8&65535),this.data.setInt8(this.write,e>>16&255),this.write+=3,this};S.DataBuffer.prototype.putInt32=function(e){return this.accommodate(4),this.data.setInt32(this.write,e),this.write+=4,this};S.DataBuffer.prototype.putInt16Le=function(e){return this.accommodate(2),this.data.setInt16(this.write,e,!0),this.write+=2,this};S.DataBuffer.prototype.putInt24Le=function(e){return this.accommodate(3),this.data.setInt8(this.write,e>>16&255),this.data.setInt16(this.write,e>>8&65535,!0),this.write+=3,this};S.DataBuffer.prototype.putInt32Le=function(e){return this.accommodate(4),this.data.setInt32(this.write,e,!0),this.write+=4,this};S.DataBuffer.prototype.putInt=function(e,t){fr(t),this.accommodate(t/8);do t-=8,this.data.setInt8(this.write++,e>>t&255);while(t>0);return this};S.DataBuffer.prototype.putSignedInt=function(e,t){return fr(t),this.accommodate(t/8),e<0&&(e+=2<<t-1),this.putInt(e,t)};S.DataBuffer.prototype.getByte=function(){return this.data.getInt8(this.read++)};S.DataBuffer.prototype.getInt16=function(){var e=this.data.getInt16(this.read);return this.read+=2,e};S.DataBuffer.prototype.getInt24=function(){var e=this.data.getInt16(this.read)<<8^this.data.getInt8(this.read+2);return this.read+=3,e};S.DataBuffer.prototype.getInt32=function(){var e=this.data.getInt32(this.read);return this.read+=4,e};S.DataBuffer.prototype.getInt16Le=function(){var e=this.data.getInt16(this.read,!0);return this.read+=2,e};S.DataBuffer.prototype.getInt24Le=function(){var e=this.data.getInt8(this.read)^this.data.getInt16(this.read+1,!0)<<8;return this.read+=3,e};S.DataBuffer.prototype.getInt32Le=function(){var e=this.data.getInt32(this.read,!0);return this.read+=4,e};S.DataBuffer.prototype.getInt=function(e){fr(e);var t=0;do t=(t<<8)+this.data.getInt8(this.read++),e-=8;while(e>0);return t};S.DataBuffer.prototype.getSignedInt=function(e){var t=this.getInt(e),a=2<<e-2;return t>=a&&(t-=a<<1),t};S.DataBuffer.prototype.getBytes=function(e){var t;return e?(e=Math.min(this.length(),e),t=this.data.slice(this.read,this.read+e),this.read+=e):e===0?t="":(t=this.read===0?this.data:this.data.slice(this.read),this.clear()),t};S.DataBuffer.prototype.bytes=function(e){return typeof e>"u"?this.data.slice(this.read):this.data.slice(this.read,this.read+e)};S.DataBuffer.prototype.at=function(e){return this.data.getUint8(this.read+e)};S.DataBuffer.prototype.setAt=function(e,t){return this.data.setUint8(e,t),this};S.DataBuffer.prototype.last=function(){return this.data.getUint8(this.write-1)};S.DataBuffer.prototype.copy=function(){return new S.DataBuffer(this)};S.DataBuffer.prototype.compact=function(){if(this.read>0){var e=new Uint8Array(this.data.buffer,this.read),t=new Uint8Array(e.byteLength);t.set(e),this.data=new DataView(t),this.write-=this.read,this.read=0}return this};S.DataBuffer.prototype.clear=function(){return this.data=new DataView(new ArrayBuffer(0)),this.read=this.write=0,this};S.DataBuffer.prototype.truncate=function(e){return this.write=Math.max(0,this.length()-e),this.read=Math.min(this.read,this.write),this};S.DataBuffer.prototype.toHex=function(){for(var e="",t=this.read;t<this.data.byteLength;++t){var a=this.data.getUint8(t);a<16&&(e+="0"),e+=a.toString(16)}return e};S.DataBuffer.prototype.toString=function(e){var t=new Uint8Array(this.data,this.read,this.length());if(e=e||"utf8",e==="binary"||e==="raw")return S.binary.raw.encode(t);if(e==="hex")return S.binary.hex.encode(t);if(e==="base64")return S.binary.base64.encode(t);if(e==="utf8")return S.text.utf8.decode(t);if(e==="utf16")return S.text.utf16.decode(t);throw new Error("Invalid encoding: "+e)};S.createBuffer=function(e,t){return t=t||"raw",e!==void 0&&t==="utf8"&&(e=S.encodeUtf8(e)),new S.ByteBuffer(e)};S.fillString=function(e,t){for(var a="";t>0;)t&1&&(a+=e),t>>>=1,t>0&&(e+=e);return a};S.xorBytes=function(e,t,a){for(var r="",n="",s="",i=0,o=0;a>0;--a,++i)n=e.charCodeAt(i)^t.charCodeAt(i),o>=10&&(r+=s,s="",o=0),s+=String.fromCharCode(n),++o;return r+=s,r};S.hexToBytes=function(e){var t="",a=0;for(e.length&!0&&(a=1,t+=String.fromCharCode(parseInt(e[0],16)));a<e.length;a+=2)t+=String.fromCharCode(parseInt(e.substr(a,2),16));return t};S.bytesToHex=function(e){return S.createBuffer(e).toHex()};S.int32ToBytes=function(e){return String.fromCharCode(e>>24&255)+String.fromCharCode(e>>16&255)+String.fromCharCode(e>>8&255)+String.fromCharCode(e&255)};var At="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=",It=[62,-1,-1,-1,63,52,53,54,55,56,57,58,59,60,61,-1,-1,-1,64,-1,-1,-1,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,-1,-1,-1,-1,-1,-1,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51],Tn="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";S.encode64=function(e,t){for(var a="",r="",n,s,i,o=0;o<e.length;)n=e.charCodeAt(o++)&255,s=e.charCodeAt(o++),i=e.charCodeAt(o++),a+=At.charAt(n>>2),a+=At.charAt((n&3)<<4|(s&255)>>4),isNaN(s)?a+="==":(a+=At.charAt((s&15)<<2|(i&255)>>6),a+=isNaN(i)?"=":At.charAt(i&63)),t&&a.length>t&&(r+=a.substr(0,t)+\`\\r
\`,a=a.substr(t));return r+=a,r};S.decode64=function(e){e=e.replace(/[^A-Za-z0-9\\+\\/\\=]/g,"");for(var t="",a,r,n,s,i=0;i<e.length;)a=It[e.charCodeAt(i++)-43],r=It[e.charCodeAt(i++)-43],n=It[e.charCodeAt(i++)-43],s=It[e.charCodeAt(i++)-43],t+=String.fromCharCode(a<<2|r>>4),n!==64&&(t+=String.fromCharCode((r&15)<<4|n>>2),s!==64&&(t+=String.fromCharCode((n&3)<<6|s)));return t};S.encodeUtf8=function(e){return unescape(encodeURIComponent(e))};S.decodeUtf8=function(e){return decodeURIComponent(escape(e))};S.binary={raw:{},hex:{},base64:{},base58:{},baseN:{encode:Sn.encode,decode:Sn.decode}};S.binary.raw.encode=function(e){return String.fromCharCode.apply(null,e)};S.binary.raw.decode=function(e,t,a){var r=t;r||(r=new Uint8Array(e.length)),a=a||0;for(var n=a,s=0;s<e.length;++s)r[n++]=e.charCodeAt(s);return t?n-a:r};S.binary.hex.encode=S.bytesToHex;S.binary.hex.decode=function(e,t,a){var r=t;r||(r=new Uint8Array(Math.ceil(e.length/2))),a=a||0;var n=0,s=a;for(e.length&1&&(n=1,r[s++]=parseInt(e[0],16));n<e.length;n+=2)r[s++]=parseInt(e.substr(n,2),16);return t?s-a:r};S.binary.base64.encode=function(e,t){for(var a="",r="",n,s,i,o=0;o<e.byteLength;)n=e[o++],s=e[o++],i=e[o++],a+=At.charAt(n>>2),a+=At.charAt((n&3)<<4|s>>4),isNaN(s)?a+="==":(a+=At.charAt((s&15)<<2|i>>6),a+=isNaN(i)?"=":At.charAt(i&63)),t&&a.length>t&&(r+=a.substr(0,t)+\`\\r
\`,a=a.substr(t));return r+=a,r};S.binary.base64.decode=function(e,t,a){var r=t;r||(r=new Uint8Array(Math.ceil(e.length/4)*3)),e=e.replace(/[^A-Za-z0-9\\+\\/\\=]/g,""),a=a||0;for(var n,s,i,o,u=0,f=a;u<e.length;)n=It[e.charCodeAt(u++)-43],s=It[e.charCodeAt(u++)-43],i=It[e.charCodeAt(u++)-43],o=It[e.charCodeAt(u++)-43],r[f++]=n<<2|s>>4,i!==64&&(r[f++]=(s&15)<<4|i>>2,o!==64&&(r[f++]=(i&3)<<6|o));return t?f-a:r.subarray(0,f)};S.binary.base58.encode=function(e,t){return S.binary.baseN.encode(e,Tn,t)};S.binary.base58.decode=function(e,t){return S.binary.baseN.decode(e,Tn,t)};S.text={utf8:{},utf16:{}};S.text.utf8.encode=function(e,t,a){e=S.encodeUtf8(e);var r=t;r||(r=new Uint8Array(e.length)),a=a||0;for(var n=a,s=0;s<e.length;++s)r[n++]=e.charCodeAt(s);return t?n-a:r};S.text.utf8.decode=function(e){return S.decodeUtf8(String.fromCharCode.apply(null,e))};S.text.utf16.encode=function(e,t,a){var r=t;r||(r=new Uint8Array(e.length*2));var n=new Uint16Array(r.buffer);a=a||0;for(var s=a,i=a,o=0;o<e.length;++o)n[i++]=e.charCodeAt(o),s+=2;return t?s-a:r};S.text.utf16.decode=function(e){return String.fromCharCode.apply(null,new Uint16Array(e.buffer))};S.deflate=function(e,t,a){if(t=S.decode64(e.deflate(S.encode64(t)).rval),a){var r=2,n=t.charCodeAt(1);n&32&&(r=6),t=t.substring(r,t.length-4)}return t};S.inflate=function(e,t,a){var r=e.inflate(S.encode64(t)).rval;return r===null?null:S.decode64(r)};var pa=function(e,t,a){if(!e)throw new Error("WebStorage not available.");var r;if(a===null?r=e.removeItem(t):(a=S.encode64(JSON.stringify(a)),r=e.setItem(t,a)),typeof r<"u"&&r.rval!==!0){var n=new Error(r.error.message);throw n.id=r.error.id,n.name=r.error.name,n}},ga=function(e,t){if(!e)throw new Error("WebStorage not available.");var a=e.getItem(t);if(e.init)if(a.rval===null){if(a.error){var r=new Error(a.error.message);throw r.id=a.error.id,r.name=a.error.name,r}a=null}else a=a.rval;return a!==null&&(a=JSON.parse(S.decode64(a))),a},so=function(e,t,a,r){var n=ga(e,t);n===null&&(n={}),n[a]=r,pa(e,t,n)},oo=function(e,t,a){var r=ga(e,t);return r!==null&&(r=a in r?r[a]:null),r},uo=function(e,t,a){var r=ga(e,t);if(r!==null&&a in r){delete r[a];var n=!0;for(var s in r){n=!1;break}n&&(r=null),pa(e,t,r)}},fo=function(e,t){pa(e,t,null)},br=function(e,t,a){var r=null;typeof a>"u"&&(a=["web","flash"]);var n,s=!1,i=null;for(var o in a){n=a[o];try{if(n==="flash"||n==="both"){if(t[0]===null)throw new Error("Flash local storage not available.");r=e.apply(this,t),s=n==="flash"}(n==="web"||n==="both")&&(t[0]=localStorage,r=e.apply(this,t),s=!0)}catch(u){i=u}if(s)break}if(!s)throw i;return r};S.setItem=function(e,t,a,r,n){br(so,arguments,n)};S.getItem=function(e,t,a,r){return br(oo,arguments,r)};S.removeItem=function(e,t,a,r){br(uo,arguments,r)};S.clearItems=function(e,t,a){br(fo,arguments,a)};S.isEmpty=function(e){for(var t in e)if(e.hasOwnProperty(t))return!1;return!0};S.format=function(e){for(var t=/%./g,a,r,n=0,s=[],i=0;a=t.exec(e);){r=e.substring(i,t.lastIndex-2),r.length>0&&s.push(r),i=t.lastIndex;var o=a[0][1];switch(o){case"s":case"o":n<arguments.length?s.push(arguments[n+++1]):s.push("<?>");break;case"%":s.push("%");break;default:s.push("<%"+o+"?>")}}return s.push(e.substring(i)),s.join("")};S.formatNumber=function(e,t,a,r){var n=e,s=isNaN(t=Math.abs(t))?2:t,i=a===void 0?",":a,o=r===void 0?".":r,u=n<0?"-":"",f=parseInt(n=Math.abs(+n||0).toFixed(s),10)+"",l=f.length>3?f.length%3:0;return u+(l?f.substr(0,l)+o:"")+f.substr(l).replace(/(\\d{3})(?=\\d)/g,"$1"+o)+(s?i+Math.abs(n-f).toFixed(s).slice(2):"")};S.formatSize=function(e){return e>=1073741824?e=S.formatNumber(e/1073741824,2,".","")+" GiB":e>=1048576?e=S.formatNumber(e/1048576,2,".","")+" MiB":e>=1024?e=S.formatNumber(e/1024,0)+" KiB":e=S.formatNumber(e,0)+" bytes",e};S.bytesFromIP=function(e){return e.indexOf(".")!==-1?S.bytesFromIPv4(e):e.indexOf(":")!==-1?S.bytesFromIPv6(e):null};S.bytesFromIPv4=function(e){if(e=e.split("."),e.length!==4)return null;for(var t=S.createBuffer(),a=0;a<e.length;++a){var r=parseInt(e[a],10);if(isNaN(r))return null;t.putByte(r)}return t.getBytes()};S.bytesFromIPv6=function(e){var t=0;e=e.split(":").filter(function(i){return i.length===0&&++t,!0});for(var a=(8-e.length+t)*2,r=S.createBuffer(),n=0;n<8;++n){if(!e[n]||e[n].length===0){r.fillWithByte(0,a),a=0;continue}var s=S.hexToBytes(e[n]);s.length<2&&r.putByte(0),r.putBytes(s)}return r.getBytes()};S.bytesToIP=function(e){return e.length===4?S.bytesToIPv4(e):e.length===16?S.bytesToIPv6(e):null};S.bytesToIPv4=function(e){if(e.length!==4)return null;for(var t=[],a=0;a<e.length;++a)t.push(e.charCodeAt(a));return t.join(".")};S.bytesToIPv6=function(e){if(e.length!==16)return null;for(var t=[],a=[],r=0,n=0;n<e.length;n+=2){for(var s=S.bytesToHex(e[n]+e[n+1]);s[0]==="0"&&s!=="0";)s=s.substr(1);if(s==="0"){var i=a[a.length-1],o=t.length;!i||o!==i.end+1?a.push({start:o,end:o}):(i.end=o,i.end-i.start>a[r].end-a[r].start&&(r=a.length-1))}t.push(s)}if(a.length>0){var u=a[r];u.end-u.start>0&&(t.splice(u.start,u.end-u.start+1,""),u.start===0&&t.unshift(""),u.end===7&&t.push(""))}return t.join(":")};S.estimateCores=function(e,t){if(typeof e=="function"&&(t=e,e={}),e=e||{},"cores"in S&&!e.update)return t(null,S.cores);if(typeof navigator<"u"&&"hardwareConcurrency"in navigator&&navigator.hardwareConcurrency>0)return S.cores=navigator.hardwareConcurrency,t(null,S.cores);if(typeof Worker>"u")return S.cores=1,t(null,S.cores);if(typeof Blob>"u")return S.cores=2,t(null,S.cores);var a=URL.createObjectURL(new Blob(["(",function(){self.addEventListener("message",function(i){for(var o=Date.now(),u=o+4;Date.now()<u;);self.postMessage({st:o,et:u})})}.toString(),")()"],{type:"application/javascript"}));r([],5,16);function r(i,o,u){if(o===0){var f=Math.floor(i.reduce(function(l,c){return l+c},0)/i.length);return S.cores=Math.max(1,f),URL.revokeObjectURL(a),t(null,S.cores)}n(u,function(l,c){i.push(s(u,c)),r(i,o-1,u)})}function n(i,o){for(var u=[],f=[],l=0;l<i;++l){var c=new Worker(a);c.addEventListener("message",function(g){if(f.push(g.data),f.length===i){for(var y=0;y<i;++y)u[y].terminate();o(null,f)}}),u.push(c)}for(var l=0;l<i;++l)u[l].postMessage(l)}function s(i,o){for(var u=[],f=0;f<i;++f)for(var l=o[f],c=u[f]=[],g=0;g<i;++g)if(f!==g){var y=o[g];(l.st>y.st&&l.st<y.et||y.st>l.st&&y.st<l.et)&&c.push(g)}return u.reduce(function(v,C){return Math.max(v,C.length)},0)}}});var _r=J((yl,In)=>{var be=re();ue();In.exports=be.cipher=be.cipher||{};be.cipher.algorithms=be.cipher.algorithms||{};be.cipher.createCipher=function(e,t){var a=e;if(typeof a=="string"&&(a=be.cipher.getAlgorithm(a),a&&(a=a())),!a)throw new Error("Unsupported algorithm: "+e);return new be.cipher.BlockCipher({algorithm:a,key:t,decrypt:!1})};be.cipher.createDecipher=function(e,t){var a=e;if(typeof a=="string"&&(a=be.cipher.getAlgorithm(a),a&&(a=a())),!a)throw new Error("Unsupported algorithm: "+e);return new be.cipher.BlockCipher({algorithm:a,key:t,decrypt:!0})};be.cipher.registerAlgorithm=function(e,t){e=e.toUpperCase(),be.cipher.algorithms[e]=t};be.cipher.getAlgorithm=function(e){return e=e.toUpperCase(),e in be.cipher.algorithms?be.cipher.algorithms[e]:null};var va=be.cipher.BlockCipher=function(e){this.algorithm=e.algorithm,this.mode=this.algorithm.mode,this.blockSize=this.mode.blockSize,this._finish=!1,this._input=null,this.output=null,this._op=e.decrypt?this.mode.decrypt:this.mode.encrypt,this._decrypt=e.decrypt,this.algorithm.initialize(e)};va.prototype.start=function(e){e=e||{};var t={};for(var a in e)t[a]=e[a];t.decrypt=this._decrypt,this._finish=!1,this._input=be.util.createBuffer(),this.output=e.output||be.util.createBuffer(),this.mode.start(t)};va.prototype.update=function(e){for(e&&this._input.putBuffer(e);!this._op.call(this.mode,this._input,this.output,this._finish)&&!this._finish;);this._input.compact()};va.prototype.finish=function(e){e&&(this.mode.name==="ECB"||this.mode.name==="CBC")&&(this.mode.pad=function(a){return e(this.blockSize,a,!1)},this.mode.unpad=function(a){return e(this.blockSize,a,!0)});var t={};return t.decrypt=this._decrypt,t.overflow=this._input.length()%this.blockSize,!(!this._decrypt&&this.mode.pad&&!this.mode.pad(this._input,t)||(this._finish=!0,this.update(),this._decrypt&&this.mode.unpad&&!this.mode.unpad(this.output,t))||this.mode.afterFinish&&!this.mode.afterFinish(this.output,t))}});var Ca=J((Cl,Bn)=>{var _e=re();ue();_e.cipher=_e.cipher||{};var ae=Bn.exports=_e.cipher.modes=_e.cipher.modes||{};ae.ecb=function(e){e=e||{},this.name="ECB",this.cipher=e.cipher,this.blockSize=e.blockSize||16,this._ints=this.blockSize/4,this._inBlock=new Array(this._ints),this._outBlock=new Array(this._ints)};ae.ecb.prototype.start=function(e){};ae.ecb.prototype.encrypt=function(e,t,a){if(e.length()<this.blockSize&&!(a&&e.length()>0))return!0;for(var r=0;r<this._ints;++r)this._inBlock[r]=e.getInt32();this.cipher.encrypt(this._inBlock,this._outBlock);for(var r=0;r<this._ints;++r)t.putInt32(this._outBlock[r])};ae.ecb.prototype.decrypt=function(e,t,a){if(e.length()<this.blockSize&&!(a&&e.length()>0))return!0;for(var r=0;r<this._ints;++r)this._inBlock[r]=e.getInt32();this.cipher.decrypt(this._inBlock,this._outBlock);for(var r=0;r<this._ints;++r)t.putInt32(this._outBlock[r])};ae.ecb.prototype.pad=function(e,t){var a=e.length()===this.blockSize?this.blockSize:this.blockSize-e.length();return e.fillWithByte(a,a),!0};ae.ecb.prototype.unpad=function(e,t){if(t.overflow>0)return!1;var a=e.length();if(a===0)return!0;var r=e.at(a-1);if(r===0||r>this.blockSize||r>a)return!1;for(var n=2;n<=r;++n)if(e.at(a-n)!==r)return!1;return e.truncate(r),!0};ae.cbc=function(e){e=e||{},this.name="CBC",this.cipher=e.cipher,this.blockSize=e.blockSize||16,this._ints=this.blockSize/4,this._inBlock=new Array(this._ints),this._outBlock=new Array(this._ints)};ae.cbc.prototype.start=function(e){if(e.iv===null){if(!this._prev)throw new Error("Invalid IV parameter.");this._iv=this._prev.slice(0)}else if("iv"in e)this._iv=wr(e.iv,this.blockSize),this._prev=this._iv.slice(0);else throw new Error("Invalid IV parameter.")};ae.cbc.prototype.encrypt=function(e,t,a){if(e.length()<this.blockSize&&!(a&&e.length()>0))return!0;for(var r=0;r<this._ints;++r)this._inBlock[r]=this._prev[r]^e.getInt32();this.cipher.encrypt(this._inBlock,this._outBlock);for(var r=0;r<this._ints;++r)t.putInt32(this._outBlock[r]);this._prev=this._outBlock};ae.cbc.prototype.decrypt=function(e,t,a){if(e.length()<this.blockSize&&!(a&&e.length()>0))return!0;for(var r=0;r<this._ints;++r)this._inBlock[r]=e.getInt32();this.cipher.decrypt(this._inBlock,this._outBlock);for(var r=0;r<this._ints;++r)t.putInt32(this._prev[r]^this._outBlock[r]);this._prev=this._inBlock.slice(0)};ae.cbc.prototype.pad=function(e,t){var a=e.length()===this.blockSize?this.blockSize:this.blockSize-e.length();return e.fillWithByte(a,a),!0};ae.cbc.prototype.unpad=function(e,t){if(t.overflow>0)return!1;var a=e.length();if(a===0)return!0;var r=e.at(a-1);if(r===0||r>this.blockSize||r>a)return!1;for(var n=2;n<=r;++n)if(e.at(a-n)!==r)return!1;return e.truncate(r),!0};ae.cfb=function(e){e=e||{},this.name="CFB",this.cipher=e.cipher,this.blockSize=e.blockSize||16,this._ints=this.blockSize/4,this._inBlock=null,this._outBlock=new Array(this._ints),this._partialBlock=new Array(this._ints),this._partialOutput=_e.util.createBuffer(),this._partialBytes=0};ae.cfb.prototype.start=function(e){if(!("iv"in e))throw new Error("Invalid IV parameter.");this._iv=wr(e.iv,this.blockSize),this._inBlock=this._iv.slice(0),this._partialBytes=0};ae.cfb.prototype.encrypt=function(e,t,a){var r=e.length();if(r===0)return!0;if(this.cipher.encrypt(this._inBlock,this._outBlock),this._partialBytes===0&&r>=this.blockSize){for(var n=0;n<this._ints;++n)this._inBlock[n]=e.getInt32()^this._outBlock[n],t.putInt32(this._inBlock[n]);return}var s=(this.blockSize-r)%this.blockSize;s>0&&(s=this.blockSize-s),this._partialOutput.clear();for(var n=0;n<this._ints;++n)this._partialBlock[n]=e.getInt32()^this._outBlock[n],this._partialOutput.putInt32(this._partialBlock[n]);if(s>0)e.read-=this.blockSize;else for(var n=0;n<this._ints;++n)this._inBlock[n]=this._partialBlock[n];if(this._partialBytes>0&&this._partialOutput.getBytes(this._partialBytes),s>0&&!a)return t.putBytes(this._partialOutput.getBytes(s-this._partialBytes)),this._partialBytes=s,!0;t.putBytes(this._partialOutput.getBytes(r-this._partialBytes)),this._partialBytes=0};ae.cfb.prototype.decrypt=function(e,t,a){var r=e.length();if(r===0)return!0;if(this.cipher.encrypt(this._inBlock,this._outBlock),this._partialBytes===0&&r>=this.blockSize){for(var n=0;n<this._ints;++n)this._inBlock[n]=e.getInt32(),t.putInt32(this._inBlock[n]^this._outBlock[n]);return}var s=(this.blockSize-r)%this.blockSize;s>0&&(s=this.blockSize-s),this._partialOutput.clear();for(var n=0;n<this._ints;++n)this._partialBlock[n]=e.getInt32(),this._partialOutput.putInt32(this._partialBlock[n]^this._outBlock[n]);if(s>0)e.read-=this.blockSize;else for(var n=0;n<this._ints;++n)this._inBlock[n]=this._partialBlock[n];if(this._partialBytes>0&&this._partialOutput.getBytes(this._partialBytes),s>0&&!a)return t.putBytes(this._partialOutput.getBytes(s-this._partialBytes)),this._partialBytes=s,!0;t.putBytes(this._partialOutput.getBytes(r-this._partialBytes)),this._partialBytes=0};ae.ofb=function(e){e=e||{},this.name="OFB",this.cipher=e.cipher,this.blockSize=e.blockSize||16,this._ints=this.blockSize/4,this._inBlock=null,this._outBlock=new Array(this._ints),this._partialOutput=_e.util.createBuffer(),this._partialBytes=0};ae.ofb.prototype.start=function(e){if(!("iv"in e))throw new Error("Invalid IV parameter.");this._iv=wr(e.iv,this.blockSize),this._inBlock=this._iv.slice(0),this._partialBytes=0};ae.ofb.prototype.encrypt=function(e,t,a){var r=e.length();if(e.length()===0)return!0;if(this.cipher.encrypt(this._inBlock,this._outBlock),this._partialBytes===0&&r>=this.blockSize){for(var n=0;n<this._ints;++n)t.putInt32(e.getInt32()^this._outBlock[n]),this._inBlock[n]=this._outBlock[n];return}var s=(this.blockSize-r)%this.blockSize;s>0&&(s=this.blockSize-s),this._partialOutput.clear();for(var n=0;n<this._ints;++n)this._partialOutput.putInt32(e.getInt32()^this._outBlock[n]);if(s>0)e.read-=this.blockSize;else for(var n=0;n<this._ints;++n)this._inBlock[n]=this._outBlock[n];if(this._partialBytes>0&&this._partialOutput.getBytes(this._partialBytes),s>0&&!a)return t.putBytes(this._partialOutput.getBytes(s-this._partialBytes)),this._partialBytes=s,!0;t.putBytes(this._partialOutput.getBytes(r-this._partialBytes)),this._partialBytes=0};ae.ofb.prototype.decrypt=ae.ofb.prototype.encrypt;ae.ctr=function(e){e=e||{},this.name="CTR",this.cipher=e.cipher,this.blockSize=e.blockSize||16,this._ints=this.blockSize/4,this._inBlock=null,this._outBlock=new Array(this._ints),this._partialOutput=_e.util.createBuffer(),this._partialBytes=0};ae.ctr.prototype.start=function(e){if(!("iv"in e))throw new Error("Invalid IV parameter.");this._iv=wr(e.iv,this.blockSize),this._inBlock=this._iv.slice(0),this._partialBytes=0};ae.ctr.prototype.encrypt=function(e,t,a){var r=e.length();if(r===0)return!0;if(this.cipher.encrypt(this._inBlock,this._outBlock),this._partialBytes===0&&r>=this.blockSize)for(var n=0;n<this._ints;++n)t.putInt32(e.getInt32()^this._outBlock[n]);else{var s=(this.blockSize-r)%this.blockSize;s>0&&(s=this.blockSize-s),this._partialOutput.clear();for(var n=0;n<this._ints;++n)this._partialOutput.putInt32(e.getInt32()^this._outBlock[n]);if(s>0&&(e.read-=this.blockSize),this._partialBytes>0&&this._partialOutput.getBytes(this._partialBytes),s>0&&!a)return t.putBytes(this._partialOutput.getBytes(s-this._partialBytes)),this._partialBytes=s,!0;t.putBytes(this._partialOutput.getBytes(r-this._partialBytes)),this._partialBytes=0}Nr(this._inBlock)};ae.ctr.prototype.decrypt=ae.ctr.prototype.encrypt;ae.gcm=function(e){e=e||{},this.name="GCM",this.cipher=e.cipher,this.blockSize=e.blockSize||16,this._ints=this.blockSize/4,this._inBlock=new Array(this._ints),this._outBlock=new Array(this._ints),this._partialOutput=_e.util.createBuffer(),this._partialBytes=0,this._R=3774873600};ae.gcm.prototype.start=function(e){if(!("iv"in e))throw new Error("Invalid IV parameter.");var t=_e.util.createBuffer(e.iv);this._cipherLength=0;var a;if("additionalData"in e?a=_e.util.createBuffer(e.additionalData):a=_e.util.createBuffer(),e.tagLength!==void 0&&e.tagLength!==null?this._tagLength=Number(e.tagLength):this._tagLength=128,[128,120,112,104,96,64,32].indexOf(this._tagLength)===-1)throw new Error("Invalid tag length.");if(this._tag=null,e.decrypt&&(this._tag=_e.util.createBuffer(e.tag).getBytes(),this._tag.length!==this._tagLength/8))throw new Error("Authentication tag does not match tag length.");this._hashBlock=new Array(this._ints),this.tag=null,this._hashSubkey=new Array(this._ints),this.cipher.encrypt([0,0,0,0],this._hashSubkey),this.componentBits=4,this._m=this.generateHashTable(this._hashSubkey,this.componentBits);var r=t.length();if(r===12)this._j0=[t.getInt32(),t.getInt32(),t.getInt32(),1];else{for(this._j0=[0,0,0,0];t.length()>0;)this._j0=this.ghash(this._hashSubkey,this._j0,[t.getInt32(),t.getInt32(),t.getInt32(),t.getInt32()]);this._j0=this.ghash(this._hashSubkey,this._j0,[0,0].concat(ya(r*8)))}this._inBlock=this._j0.slice(0),Nr(this._inBlock),this._partialBytes=0,a=_e.util.createBuffer(a),this._aDataLength=ya(a.length()*8);var n=a.length()%this.blockSize;for(n&&a.fillWithByte(0,this.blockSize-n),this._s=[0,0,0,0];a.length()>0;)this._s=this.ghash(this._hashSubkey,this._s,[a.getInt32(),a.getInt32(),a.getInt32(),a.getInt32()])};ae.gcm.prototype.encrypt=function(e,t,a){var r=e.length();if(r===0)return!0;if(this.cipher.encrypt(this._inBlock,this._outBlock),this._partialBytes===0&&r>=this.blockSize){for(var n=0;n<this._ints;++n)t.putInt32(this._outBlock[n]^=e.getInt32());this._cipherLength+=this.blockSize}else{var s=(this.blockSize-r)%this.blockSize;s>0&&(s=this.blockSize-s),this._partialOutput.clear();for(var n=0;n<this._ints;++n)this._partialOutput.putInt32(e.getInt32()^this._outBlock[n]);if(s<=0||a){if(a){var i=r%this.blockSize;this._cipherLength+=i,this._partialOutput.truncate(this.blockSize-i)}else this._cipherLength+=this.blockSize;for(var n=0;n<this._ints;++n)this._outBlock[n]=this._partialOutput.getInt32();this._partialOutput.read-=this.blockSize}if(this._partialBytes>0&&this._partialOutput.getBytes(this._partialBytes),s>0&&!a)return e.read-=this.blockSize,t.putBytes(this._partialOutput.getBytes(s-this._partialBytes)),this._partialBytes=s,!0;t.putBytes(this._partialOutput.getBytes(r-this._partialBytes)),this._partialBytes=0}this._s=this.ghash(this._hashSubkey,this._s,this._outBlock),Nr(this._inBlock)};ae.gcm.prototype.decrypt=function(e,t,a){var r=e.length();if(r<this.blockSize&&!(a&&r>0))return!0;this.cipher.encrypt(this._inBlock,this._outBlock),Nr(this._inBlock),this._hashBlock[0]=e.getInt32(),this._hashBlock[1]=e.getInt32(),this._hashBlock[2]=e.getInt32(),this._hashBlock[3]=e.getInt32(),this._s=this.ghash(this._hashSubkey,this._s,this._hashBlock);for(var n=0;n<this._ints;++n)t.putInt32(this._outBlock[n]^this._hashBlock[n]);r<this.blockSize?this._cipherLength+=r%this.blockSize:this._cipherLength+=this.blockSize};ae.gcm.prototype.afterFinish=function(e,t){var a=!0;t.decrypt&&t.overflow&&e.truncate(this.blockSize-t.overflow),this.tag=_e.util.createBuffer();var r=this._aDataLength.concat(ya(this._cipherLength*8));this._s=this.ghash(this._hashSubkey,this._s,r);var n=[];this.cipher.encrypt(this._j0,n);for(var s=0;s<this._ints;++s)this.tag.putInt32(this._s[s]^n[s]);return this.tag.truncate(this.tag.length()%(this._tagLength/8)),t.decrypt&&this.tag.bytes()!==this._tag&&(a=!1),a};ae.gcm.prototype.multiply=function(e,t){for(var a=[0,0,0,0],r=t.slice(0),n=0;n<128;++n){var s=e[n/32|0]&1<<31-n%32;s&&(a[0]^=r[0],a[1]^=r[1],a[2]^=r[2],a[3]^=r[3]),this.pow(r,r)}return a};ae.gcm.prototype.pow=function(e,t){for(var a=e[3]&1,r=3;r>0;--r)t[r]=e[r]>>>1|(e[r-1]&1)<<31;t[0]=e[0]>>>1,a&&(t[0]^=this._R)};ae.gcm.prototype.tableMultiply=function(e){for(var t=[0,0,0,0],a=0;a<32;++a){var r=a/8|0,n=e[r]>>>(7-a%8)*4&15,s=this._m[a][n];t[0]^=s[0],t[1]^=s[1],t[2]^=s[2],t[3]^=s[3]}return t};ae.gcm.prototype.ghash=function(e,t,a){return t[0]^=a[0],t[1]^=a[1],t[2]^=a[2],t[3]^=a[3],this.tableMultiply(t)};ae.gcm.prototype.generateHashTable=function(e,t){for(var a=8/t,r=4*a,n=16*a,s=new Array(n),i=0;i<n;++i){var o=[0,0,0,0],u=i/r|0,f=(r-1-i%r)*t;o[u]=1<<t-1<<f,s[i]=this.generateSubHashTable(this.multiply(o,e),t)}return s};ae.gcm.prototype.generateSubHashTable=function(e,t){var a=1<<t,r=a>>>1,n=new Array(a);n[r]=e.slice(0);for(var s=r>>>1;s>0;)this.pow(n[2*s],n[s]=[]),s>>=1;for(s=2;s<r;){for(var i=1;i<s;++i){var o=n[s],u=n[i];n[s+i]=[o[0]^u[0],o[1]^u[1],o[2]^u[2],o[3]^u[3]]}s*=2}for(n[0]=[0,0,0,0],s=r+1;s<a;++s){var f=n[s^r];n[s]=[e[0]^f[0],e[1]^f[1],e[2]^f[2],e[3]^f[3]]}return n};function wr(e,t){if(typeof e=="string"&&(e=_e.util.createBuffer(e)),_e.util.isArray(e)&&e.length>4){var a=e;e=_e.util.createBuffer();for(var r=0;r<a.length;++r)e.putByte(a[r])}if(e.length()<t)throw new Error("Invalid IV length; got "+e.length()+" bytes and expected "+t+" bytes.");if(!_e.util.isArray(e)){for(var n=[],s=t/4,r=0;r<s;++r)n.push(e.getInt32());e=n}return e}function Nr(e){e[e.length-1]=e[e.length-1]+1&4294967295}function ya(e){return[e/4294967296|0,e&4294967295]}});var Bt=J((ml,Nn)=>{var ge=re();_r();Ca();ue();Nn.exports=ge.aes=ge.aes||{};ge.aes.startEncrypting=function(e,t,a,r){var n=Rr({key:e,output:a,decrypt:!1,mode:r});return n.start(t),n};ge.aes.createEncryptionCipher=function(e,t){return Rr({key:e,output:null,decrypt:!1,mode:t})};ge.aes.startDecrypting=function(e,t,a,r){var n=Rr({key:e,output:a,decrypt:!0,mode:r});return n.start(t),n};ge.aes.createDecryptionCipher=function(e,t){return Rr({key:e,output:null,decrypt:!0,mode:t})};ge.aes.Algorithm=function(e,t){Ea||_n();var a=this;a.name=e,a.mode=new t({blockSize:16,cipher:{encrypt:function(r,n){return xa(a._w,r,n,!1)},decrypt:function(r,n){return xa(a._w,r,n,!0)}}}),a._init=!1};ge.aes.Algorithm.prototype.initialize=function(e){if(!this._init){var t=e.key,a;if(typeof t=="string"&&(t.length===16||t.length===24||t.length===32))t=ge.util.createBuffer(t);else if(ge.util.isArray(t)&&(t.length===16||t.length===24||t.length===32)){a=t,t=ge.util.createBuffer();for(var r=0;r<a.length;++r)t.putByte(a[r])}if(!ge.util.isArray(t)){a=t,t=[];var n=a.length();if(n===16||n===24||n===32){n=n>>>2;for(var r=0;r<n;++r)t.push(a.getInt32())}}if(!ge.util.isArray(t)||!(t.length===4||t.length===6||t.length===8))throw new Error("Invalid key parameter.");var s=this.mode.name,i=["CFB","OFB","CTR","GCM"].indexOf(s)!==-1;this._w=wn(t,e.decrypt&&!i),this._init=!0}};ge.aes._expandKey=function(e,t){return Ea||_n(),wn(e,t)};ge.aes._updateBlock=xa;Xt("AES-ECB",ge.cipher.modes.ecb);Xt("AES-CBC",ge.cipher.modes.cbc);Xt("AES-CFB",ge.cipher.modes.cfb);Xt("AES-OFB",ge.cipher.modes.ofb);Xt("AES-CTR",ge.cipher.modes.ctr);Xt("AES-GCM",ge.cipher.modes.gcm);function Xt(e,t){var a=function(){return new ge.aes.Algorithm(e,t)};ge.cipher.registerAlgorithm(e,a)}var Ea=!1,Yt=4,ze,ma,bn,Ot,ot;function _n(){Ea=!0,bn=[0,1,2,4,8,16,32,64,128,27,54];for(var e=new Array(256),t=0;t<128;++t)e[t]=t<<1,e[t+128]=t+128<<1^283;ze=new Array(256),ma=new Array(256),Ot=new Array(4),ot=new Array(4);for(var t=0;t<4;++t)Ot[t]=new Array(256),ot[t]=new Array(256);for(var a=0,r=0,n,s,i,o,u,f,l,t=0;t<256;++t){o=r^r<<1^r<<2^r<<3^r<<4,o=o>>8^o&255^99,ze[a]=o,ma[o]=a,u=e[o],n=e[a],s=e[n],i=e[s],f=u<<24^o<<16^o<<8^(o^u),l=(n^s^i)<<24^(a^i)<<16^(a^s^i)<<8^(a^n^i);for(var c=0;c<4;++c)Ot[c][a]=f,ot[c][o]=l,f=f<<24|f>>>8,l=l<<24|l>>>8;a===0?a=r=1:(a=n^e[e[e[n^i]]],r^=e[e[r]])}}function wn(e,t){for(var a=e.slice(0),r,n=1,s=a.length,i=s+6+1,o=Yt*i,u=s;u<o;++u)r=a[u-1],u%s===0?(r=ze[r>>>16&255]<<24^ze[r>>>8&255]<<16^ze[r&255]<<8^ze[r>>>24]^bn[n]<<24,n++):s>6&&u%s===4&&(r=ze[r>>>24]<<24^ze[r>>>16&255]<<16^ze[r>>>8&255]<<8^ze[r&255]),a[u]=a[u-s]^r;if(t){var f,l=ot[0],c=ot[1],g=ot[2],y=ot[3],v=a.slice(0);o=a.length;for(var u=0,C=o-Yt;u<o;u+=Yt,C-=Yt)if(u===0||u===o-Yt)v[u]=a[C],v[u+1]=a[C+3],v[u+2]=a[C+2],v[u+3]=a[C+1];else for(var E=0;E<Yt;++E)f=a[C+E],v[u+(3&-E)]=l[ze[f>>>24]]^c[ze[f>>>16&255]]^g[ze[f>>>8&255]]^y[ze[f&255]];a=v}return a}function xa(e,t,a,r){var n=e.length/4-1,s,i,o,u,f;r?(s=ot[0],i=ot[1],o=ot[2],u=ot[3],f=ma):(s=Ot[0],i=Ot[1],o=Ot[2],u=Ot[3],f=ze);var l,c,g,y,v,C,E;l=t[0]^e[0],c=t[r?3:1]^e[1],g=t[2]^e[2],y=t[r?1:3]^e[3];for(var T=3,I=1;I<n;++I)v=s[l>>>24]^i[c>>>16&255]^o[g>>>8&255]^u[y&255]^e[++T],C=s[c>>>24]^i[g>>>16&255]^o[y>>>8&255]^u[l&255]^e[++T],E=s[g>>>24]^i[y>>>16&255]^o[l>>>8&255]^u[c&255]^e[++T],y=s[y>>>24]^i[l>>>16&255]^o[c>>>8&255]^u[g&255]^e[++T],l=v,c=C,g=E;a[0]=f[l>>>24]<<24^f[c>>>16&255]<<16^f[g>>>8&255]<<8^f[y&255]^e[++T],a[r?3:1]=f[c>>>24]<<24^f[g>>>16&255]<<16^f[y>>>8&255]<<8^f[l&255]^e[++T],a[2]=f[g>>>24]<<24^f[y>>>16&255]<<16^f[l>>>8&255]<<8^f[c&255]^e[++T],a[r?1:3]=f[y>>>24]<<24^f[l>>>16&255]<<16^f[c>>>8&255]<<8^f[g&255]^e[++T]}function Rr(e){e=e||{};var t=(e.mode||"CBC").toUpperCase(),a="AES-"+t,r;e.decrypt?r=ge.cipher.createDecipher(a,e.key):r=ge.cipher.createCipher(a,e.key);var n=r.start;return r.start=function(s,i){var o=null;i instanceof ge.util.ByteBuffer&&(o=i,i={}),i=i||{},i.output=o,i.iv=s,n.call(r,i)},r}});var bt=J((xl,Rn)=>{var lr=re();lr.pki=lr.pki||{};var Sa=Rn.exports=lr.pki.oids=lr.oids=lr.oids||{};function O(e,t){Sa[e]=t,Sa[t]=e}function he(e,t){Sa[e]=t}O("1.2.840.113549.1.1.1","rsaEncryption");O("1.2.840.113549.1.1.4","md5WithRSAEncryption");O("1.2.840.113549.1.1.5","sha1WithRSAEncryption");O("1.2.840.113549.1.1.7","RSAES-OAEP");O("1.2.840.113549.1.1.8","mgf1");O("1.2.840.113549.1.1.9","pSpecified");O("1.2.840.113549.1.1.10","RSASSA-PSS");O("1.2.840.113549.1.1.11","sha256WithRSAEncryption");O("1.2.840.113549.1.1.12","sha384WithRSAEncryption");O("1.2.840.113549.1.1.13","sha512WithRSAEncryption");O("1.3.101.112","EdDSA25519");O("1.2.840.10040.4.3","dsa-with-sha1");O("1.3.14.3.2.7","desCBC");O("1.3.14.3.2.26","sha1");O("1.3.14.3.2.29","sha1WithRSASignature");O("2.16.840.1.101.3.4.2.1","sha256");O("2.16.840.1.101.3.4.2.2","sha384");O("2.16.840.1.101.3.4.2.3","sha512");O("2.16.840.1.101.3.4.2.4","sha224");O("2.16.840.1.101.3.4.2.5","sha512-224");O("2.16.840.1.101.3.4.2.6","sha512-256");O("1.2.840.113549.2.2","md2");O("1.2.840.113549.2.5","md5");O("1.2.840.113549.1.7.1","data");O("1.2.840.113549.1.7.2","signedData");O("1.2.840.113549.1.7.3","envelopedData");O("1.2.840.113549.1.7.4","signedAndEnvelopedData");O("1.2.840.113549.1.7.5","digestedData");O("1.2.840.113549.1.7.6","encryptedData");O("1.2.840.113549.1.9.1","emailAddress");O("1.2.840.113549.1.9.2","unstructuredName");O("1.2.840.113549.1.9.3","contentType");O("1.2.840.113549.1.9.4","messageDigest");O("1.2.840.113549.1.9.5","signingTime");O("1.2.840.113549.1.9.6","counterSignature");O("1.2.840.113549.1.9.7","challengePassword");O("1.2.840.113549.1.9.8","unstructuredAddress");O("1.2.840.113549.1.9.14","extensionRequest");O("1.2.840.113549.1.9.20","friendlyName");O("1.2.840.113549.1.9.21","localKeyId");O("1.2.840.113549.1.9.22.1","x509Certificate");O("1.2.840.113549.1.12.10.1.1","keyBag");O("1.2.840.113549.1.12.10.1.2","pkcs8ShroudedKeyBag");O("1.2.840.113549.1.12.10.1.3","certBag");O("1.2.840.113549.1.12.10.1.4","crlBag");O("1.2.840.113549.1.12.10.1.5","secretBag");O("1.2.840.113549.1.12.10.1.6","safeContentsBag");O("1.2.840.113549.1.5.13","pkcs5PBES2");O("1.2.840.113549.1.5.12","pkcs5PBKDF2");O("1.2.840.113549.1.12.1.1","pbeWithSHAAnd128BitRC4");O("1.2.840.113549.1.12.1.2","pbeWithSHAAnd40BitRC4");O("1.2.840.113549.1.12.1.3","pbeWithSHAAnd3-KeyTripleDES-CBC");O("1.2.840.113549.1.12.1.4","pbeWithSHAAnd2-KeyTripleDES-CBC");O("1.2.840.113549.1.12.1.5","pbeWithSHAAnd128BitRC2-CBC");O("1.2.840.113549.1.12.1.6","pbewithSHAAnd40BitRC2-CBC");O("1.2.840.113549.2.7","hmacWithSHA1");O("1.2.840.113549.2.8","hmacWithSHA224");O("1.2.840.113549.2.9","hmacWithSHA256");O("1.2.840.113549.2.10","hmacWithSHA384");O("1.2.840.113549.2.11","hmacWithSHA512");O("1.2.840.113549.3.7","des-EDE3-CBC");O("2.16.840.1.101.3.4.1.2","aes128-CBC");O("2.16.840.1.101.3.4.1.22","aes192-CBC");O("2.16.840.1.101.3.4.1.42","aes256-CBC");O("2.5.4.3","commonName");O("2.5.4.4","surname");O("2.5.4.5","serialNumber");O("2.5.4.6","countryName");O("2.5.4.7","localityName");O("2.5.4.8","stateOrProvinceName");O("2.5.4.9","streetAddress");O("2.5.4.10","organizationName");O("2.5.4.11","organizationalUnitName");O("2.5.4.12","title");O("2.5.4.13","description");O("2.5.4.15","businessCategory");O("2.5.4.17","postalCode");O("2.5.4.42","givenName");O("2.5.4.65","pseudonym");O("1.3.6.1.4.1.311.60.2.1.2","jurisdictionOfIncorporationStateOrProvinceName");O("1.3.6.1.4.1.311.60.2.1.3","jurisdictionOfIncorporationCountryName");O("2.16.840.1.113730.1.1","nsCertType");O("2.16.840.1.113730.1.13","nsComment");he("2.5.29.1","authorityKeyIdentifier");he("2.5.29.2","keyAttributes");he("2.5.29.3","certificatePolicies");he("2.5.29.4","keyUsageRestriction");he("2.5.29.5","policyMapping");he("2.5.29.6","subtreesConstraint");he("2.5.29.7","subjectAltName");he("2.5.29.8","issuerAltName");he("2.5.29.9","subjectDirectoryAttributes");he("2.5.29.10","basicConstraints");he("2.5.29.11","nameConstraints");he("2.5.29.12","policyConstraints");he("2.5.29.13","basicConstraints");O("2.5.29.14","subjectKeyIdentifier");O("2.5.29.15","keyUsage");he("2.5.29.16","privateKeyUsagePeriod");O("2.5.29.17","subjectAltName");O("2.5.29.18","issuerAltName");O("2.5.29.19","basicConstraints");he("2.5.29.20","cRLNumber");he("2.5.29.21","cRLReason");he("2.5.29.22","expirationDate");he("2.5.29.23","instructionCode");he("2.5.29.24","invalidityDate");he("2.5.29.25","cRLDistributionPoints");he("2.5.29.26","issuingDistributionPoint");he("2.5.29.27","deltaCRLIndicator");he("2.5.29.28","issuingDistributionPoint");he("2.5.29.29","certificateIssuer");he("2.5.29.30","nameConstraints");O("2.5.29.31","cRLDistributionPoints");O("2.5.29.32","certificatePolicies");he("2.5.29.33","policyMappings");he("2.5.29.34","policyConstraints");O("2.5.29.35","authorityKeyIdentifier");he("2.5.29.36","policyConstraints");O("2.5.29.37","extKeyUsage");he("2.5.29.46","freshestCRL");he("2.5.29.54","inhibitAnyPolicy");O("1.3.6.1.4.1.11129.2.4.2","timestampList");O("1.3.6.1.5.5.7.1.1","authorityInfoAccess");O("1.3.6.1.5.5.7.3.1","serverAuth");O("1.3.6.1.5.5.7.3.2","clientAuth");O("1.3.6.1.5.5.7.3.3","codeSigning");O("1.3.6.1.5.5.7.3.4","emailProtection");O("1.3.6.1.5.5.7.3.8","timeStamping")});var ut=J((El,kn)=>{var ye=re();ue();bt();var H=kn.exports=ye.asn1=ye.asn1||{};H.Class={UNIVERSAL:0,APPLICATION:64,CONTEXT_SPECIFIC:128,PRIVATE:192};H.Type={NONE:0,BOOLEAN:1,INTEGER:2,BITSTRING:3,OCTETSTRING:4,NULL:5,OID:6,ODESC:7,EXTERNAL:8,REAL:9,ENUMERATED:10,EMBEDDED:11,UTF8:12,ROID:13,SEQUENCE:16,SET:17,PRINTABLESTRING:19,IA5STRING:22,UTCTIME:23,GENERALIZEDTIME:24,BMPSTRING:30};H.maxDepth=256;H.create=function(e,t,a,r,n){if(ye.util.isArray(r)){for(var s=[],i=0;i<r.length;++i)r[i]!==void 0&&s.push(r[i]);r=s}var o={tagClass:e,type:t,constructed:a,composed:a||ye.util.isArray(r),value:r};return n&&"bitStringContents"in n&&(o.bitStringContents=n.bitStringContents,o.original=H.copy(o)),o};H.copy=function(e,t){var a;if(ye.util.isArray(e)){a=[];for(var r=0;r<e.length;++r)a.push(H.copy(e[r],t));return a}return typeof e=="string"?e:(a={tagClass:e.tagClass,type:e.type,constructed:e.constructed,composed:e.composed,value:H.copy(e.value,t)},t&&!t.excludeBitStringContents&&(a.bitStringContents=e.bitStringContents),a)};H.equals=function(e,t,a){if(ye.util.isArray(e)){if(!ye.util.isArray(t)||e.length!==t.length)return!1;for(var r=0;r<e.length;++r)if(!H.equals(e[r],t[r]))return!1;return!0}if(typeof e!=typeof t)return!1;if(typeof e=="string")return e===t;var n=e.tagClass===t.tagClass&&e.type===t.type&&e.constructed===t.constructed&&e.composed===t.composed&&H.equals(e.value,t.value);return a&&a.includeBitStringContents&&(n=n&&e.bitStringContents===t.bitStringContents),n};H.getBerValueLength=function(e){var t=e.getByte();if(t!==128){var a,r=t&128;return r?a=e.getInt((t&127)<<3):a=t,a}};function cr(e,t,a){if(a>t){var r=new Error("Too few bytes to parse DER.");throw r.available=e.length(),r.remaining=t,r.requested=a,r}}var lo=function(e,t){var a=e.getByte();if(t--,a!==128){var r,n=a&128;if(!n)r=a;else{var s=a&127;cr(e,t,s),r=e.getInt(s<<3)}if(r<0)throw new Error("Negative length: "+r);return r}};H.fromDer=function(e,t){t===void 0&&(t={strict:!0,parseAllBytes:!0,decodeBitStrings:!0}),typeof t=="boolean"&&(t={strict:t,parseAllBytes:!0,decodeBitStrings:!0}),"strict"in t||(t.strict=!0),"parseAllBytes"in t||(t.parseAllBytes=!0),"decodeBitStrings"in t||(t.decodeBitStrings=!0),"maxDepth"in t||(t.maxDepth=H.maxDepth),typeof e=="string"&&(e=ye.util.createBuffer(e));var a=e.length(),r=Lr(e,e.length(),0,t);if(t.parseAllBytes&&e.length()!==0){var n=new Error("Unparsed DER bytes remain after ASN.1 parsing.");throw n.byteCount=a,n.remaining=e.length(),n}return r};function Lr(e,t,a,r){if(a>=r.maxDepth)throw new Error("ASN.1 parsing error: Max depth exceeded.");var n;cr(e,t,2);var s=e.getByte();t--;var i=s&192,o=s&31;n=e.length();var u=lo(e,t);if(t-=n-e.length(),u!==void 0&&u>t){if(r.strict){var f=new Error("Too few bytes to read ASN.1 value.");throw f.available=e.length(),f.remaining=t,f.requested=u,f}u=t}var l,c,g=(s&32)===32;if(g)if(l=[],u===void 0)for(;;){if(cr(e,t,2),e.bytes(2)==="\\0\\0"){e.getBytes(2),t-=2;break}n=e.length(),l.push(Lr(e,t,a+1,r)),t-=n-e.length()}else for(;u>0;)n=e.length(),l.push(Lr(e,u,a+1,r)),t-=n-e.length(),u-=n-e.length();if(l===void 0&&i===H.Class.UNIVERSAL&&o===H.Type.BITSTRING&&(c=e.bytes(u)),l===void 0&&r.decodeBitStrings&&i===H.Class.UNIVERSAL&&o===H.Type.BITSTRING&&u>1){var y=e.read,v=t,C=0;if(o===H.Type.BITSTRING&&(cr(e,t,1),C=e.getByte(),t--),C===0)try{n=e.length();var E={strict:!0,decodeBitStrings:!1,maxDepth:r.maxDepth},T=Lr(e,t,a+1,E),I=n-e.length();t-=I,o==H.Type.BITSTRING&&I++;var L=T.tagClass;I===u&&(L===H.Class.UNIVERSAL||L===H.Class.CONTEXT_SPECIFIC)&&(l=[T])}catch{}l===void 0&&(e.read=y,t=v)}if(l===void 0){if(u===void 0){if(r.strict)throw new Error("Non-constructed ASN.1 object of indefinite length.");u=t}if(o===H.Type.BMPSTRING)for(l="";u>0;u-=2)cr(e,t,2),l+=String.fromCharCode(e.getInt16()),t-=2;else l=e.getBytes(u),t-=u}var F=c===void 0?null:{bitStringContents:c};return H.create(i,o,g,l,F)}H.toDer=function(e){var t=ye.util.createBuffer(),a=e.tagClass|e.type,r=ye.util.createBuffer(),n=!1;if("bitStringContents"in e&&(n=!0,e.original&&(n=H.equals(e,e.original))),n)r.putBytes(e.bitStringContents);else if(e.composed){e.constructed?a|=32:r.putByte(0);for(var s=0;s<e.value.length;++s)e.value[s]!==void 0&&r.putBuffer(H.toDer(e.value[s]))}else if(e.type===H.Type.BMPSTRING)for(var s=0;s<e.value.length;++s)r.putInt16(e.value.charCodeAt(s));else e.type===H.Type.INTEGER&&e.value.length>1&&(e.value.charCodeAt(0)===0&&(e.value.charCodeAt(1)&128)===0||e.value.charCodeAt(0)===255&&(e.value.charCodeAt(1)&128)===128)?r.putBytes(e.value.substr(1)):r.putBytes(e.value);if(t.putByte(a),r.length()<=127)t.putByte(r.length()&127);else{var i=r.length(),o="";do o+=String.fromCharCode(i&255),i=i>>>8;while(i>0);t.putByte(o.length|128);for(var s=o.length-1;s>=0;--s)t.putByte(o.charCodeAt(s))}return t.putBuffer(r),t};H.oidToDer=function(e){var t=e.split("."),a=ye.util.createBuffer(),r=parseInt(t[0],10),n=parseInt(t[1],10);if(!(r>=0&&r<=2&&n>=0)||r<2&&n>39)throw new Error("Invalid OID; the first two arcs are out of range.");for(var s,i,o,u,f=1;f<t.length;++f){if(s=!0,i=[],o=f===1?40*r+n:parseInt(t[f],10),o>4294967295)throw new Error("OID value too large; max is 32-bits.");do u=o&127,o=o>>>7,s||(u|=128),i.push(u),s=!1;while(o>0);for(var l=i.length-1;l>=0;--l)a.putByte(i[l])}return a};H.derToOid=function(e){var t;typeof e=="string"&&(e=ye.util.createBuffer(e));for(var a,r=0,n=!0;e.length()>0;){if(r>70368744177663)throw new Error("OID value too large; max is 53-bits.");a=e.getByte(),r=r*128,a&128?r+=a&127:(r+=a,n?(t=r<80?Math.floor(r/40)+"."+r%40:"2."+(r-80),n=!1):t+="."+r,r=0)}return t};H.utcTimeToDate=function(e){var t=new Date,a=parseInt(e.substr(0,2),10);a=a>=50?1900+a:2e3+a;var r=parseInt(e.substr(2,2),10)-1,n=parseInt(e.substr(4,2),10),s=parseInt(e.substr(6,2),10),i=parseInt(e.substr(8,2),10),o=0;if(e.length>11){var u=e.charAt(10),f=10;u!=="+"&&u!=="-"&&(o=parseInt(e.substr(10,2),10),f+=2)}if(t.setUTCFullYear(a,r,n),t.setUTCHours(s,i,o,0),f&&(u=e.charAt(f),u==="+"||u==="-")){var l=parseInt(e.substr(f+1,2),10),c=parseInt(e.substr(f+4,2),10),g=l*60+c;g*=6e4,u==="+"?t.setTime(+t-g):t.setTime(+t+g)}return t};H.generalizedTimeToDate=function(e){var t=new Date,a=parseInt(e.substr(0,4),10),r=parseInt(e.substr(4,2),10)-1,n=parseInt(e.substr(6,2),10),s=parseInt(e.substr(8,2),10),i=parseInt(e.substr(10,2),10),o=parseInt(e.substr(12,2),10),u=0,f=0,l=!1;e.charAt(e.length-1)==="Z"&&(l=!0);var c=e.length-5,g=e.charAt(c);if(g==="+"||g==="-"){var y=parseInt(e.substr(c+1,2),10),v=parseInt(e.substr(c+4,2),10);f=y*60+v,f*=6e4,g==="+"&&(f*=-1),l=!0}return e.charAt(14)==="."&&(u=parseFloat(e.substr(14),10)*1e3),l?(t.setUTCFullYear(a,r,n),t.setUTCHours(s,i,o,u),t.setTime(+t+f)):(t.setFullYear(a,r,n),t.setHours(s,i,o,u)),t};H.dateToUtcTime=function(e){if(typeof e=="string")return e;var t="",a=[];a.push((""+e.getUTCFullYear()).substr(2)),a.push(""+(e.getUTCMonth()+1)),a.push(""+e.getUTCDate()),a.push(""+e.getUTCHours()),a.push(""+e.getUTCMinutes()),a.push(""+e.getUTCSeconds());for(var r=0;r<a.length;++r)a[r].length<2&&(t+="0"),t+=a[r];return t+="Z",t};H.dateToGeneralizedTime=function(e){if(typeof e=="string")return e;var t="",a=[];a.push(""+e.getUTCFullYear()),a.push(""+(e.getUTCMonth()+1)),a.push(""+e.getUTCDate()),a.push(""+e.getUTCHours()),a.push(""+e.getUTCMinutes()),a.push(""+e.getUTCSeconds());for(var r=0;r<a.length;++r)a[r].length<2&&(t+="0"),t+=a[r];return t+="Z",t};H.integerToDer=function(e){var t=ye.util.createBuffer();if(e>=-128&&e<128)return t.putSignedInt(e,8);if(e>=-32768&&e<32768)return t.putSignedInt(e,16);if(e>=-8388608&&e<8388608)return t.putSignedInt(e,24);if(e>=-2147483648&&e<2147483648)return t.putSignedInt(e,32);var a=new Error("Integer too large; max is 32-bits.");throw a.integer=e,a};H.derToInteger=function(e){typeof e=="string"&&(e=ye.util.createBuffer(e));var t=e.length()*8;if(t>32)throw new Error("Integer too large; max is 32-bits.");return e.getSignedInt(t)};H.validate=function(e,t,a,r){var n=!1;if((e.tagClass===t.tagClass||typeof t.tagClass>"u")&&(e.type===t.type||typeof t.type>"u"))if(e.constructed===t.constructed||typeof t.constructed>"u"){if(n=!0,t.value&&ye.util.isArray(t.value))for(var s=0,i=0;n&&i<t.value.length;++i){var o=t.value[i];n=!!o.optional;var u=e.value[s];if(!u){o.optional||(n=!1,r&&r.push("["+t.name+'] Missing required element. Expected tag class "'+o.tagClass+'", type "'+o.type+'"'));continue}var f=typeof o.tagClass<"u"&&typeof o.type<"u";if(f&&(u.tagClass!==o.tagClass||u.type!==o.type))if(o.optional){n=!0;continue}else{n=!1,r&&r.push("["+t.name+"] Tag mismatch. Expected ("+o.tagClass+","+o.type+"), got ("+u.tagClass+","+u.type+")");break}var l=H.validate(u,o,a,r);if(l)++s,n=!0;else if(o.optional)n=!0;else{n=!1;break}}if(n&&a&&(t.capture&&(a[t.capture]=e.value),t.captureAsn1&&(a[t.captureAsn1]=e),t.captureBitStringContents&&"bitStringContents"in e&&(a[t.captureBitStringContents]=e.bitStringContents),t.captureBitStringValue&&"bitStringContents"in e)){var c;if(e.bitStringContents.length<2)a[t.captureBitStringValue]="";else{var g=e.bitStringContents.charCodeAt(0);if(g!==0)throw new Error("captureBitStringValue only supported for zero unused bits");a[t.captureBitStringValue]=e.bitStringContents.slice(1)}}}else r&&r.push("["+t.name+'] Expected constructed "'+t.constructed+'", got "'+e.constructed+'"');else r&&(e.tagClass!==t.tagClass&&r.push("["+t.name+'] Expected tag class "'+t.tagClass+'", got "'+e.tagClass+'"'),e.type!==t.type&&r.push("["+t.name+'] Expected type "'+t.type+'", got "'+e.type+'"'));return n};var Ln=/[^\\\\u0000-\\\\u00ff]/;H.prettyPrint=function(e,t,a){var r="";t=t||0,a=a||2,t>0&&(r+=\`
\`);for(var n="",s=0;s<t*a;++s)n+=" ";switch(r+=n+"Tag: ",e.tagClass){case H.Class.UNIVERSAL:r+="Universal:";break;case H.Class.APPLICATION:r+="Application:";break;case H.Class.CONTEXT_SPECIFIC:r+="Context-Specific:";break;case H.Class.PRIVATE:r+="Private:";break}if(e.tagClass===H.Class.UNIVERSAL)switch(r+=e.type,e.type){case H.Type.NONE:r+=" (None)";break;case H.Type.BOOLEAN:r+=" (Boolean)";break;case H.Type.INTEGER:r+=" (Integer)";break;case H.Type.BITSTRING:r+=" (Bit string)";break;case H.Type.OCTETSTRING:r+=" (Octet string)";break;case H.Type.NULL:r+=" (Null)";break;case H.Type.OID:r+=" (Object Identifier)";break;case H.Type.ODESC:r+=" (Object Descriptor)";break;case H.Type.EXTERNAL:r+=" (External or Instance of)";break;case H.Type.REAL:r+=" (Real)";break;case H.Type.ENUMERATED:r+=" (Enumerated)";break;case H.Type.EMBEDDED:r+=" (Embedded PDV)";break;case H.Type.UTF8:r+=" (UTF8)";break;case H.Type.ROID:r+=" (Relative Object Identifier)";break;case H.Type.SEQUENCE:r+=" (Sequence)";break;case H.Type.SET:r+=" (Set)";break;case H.Type.PRINTABLESTRING:r+=" (Printable String)";break;case H.Type.IA5String:r+=" (IA5String (ASCII))";break;case H.Type.UTCTIME:r+=" (UTC time)";break;case H.Type.GENERALIZEDTIME:r+=" (Generalized time)";break;case H.Type.BMPSTRING:r+=" (BMP String)";break}else r+=e.type;if(r+=\`
\`,r+=n+"Constructed: "+e.constructed+\`
\`,e.composed){for(var i=0,o="",s=0;s<e.value.length;++s)e.value[s]!==void 0&&(i+=1,o+=H.prettyPrint(e.value[s],t+1,a),s+1<e.value.length&&(o+=","));r+=n+"Sub values: "+i+o}else{if(r+=n+"Value: ",e.type===H.Type.OID){var u=H.derToOid(e.value);r+=u,ye.pki&&ye.pki.oids&&u in ye.pki.oids&&(r+=" ("+ye.pki.oids[u]+") ")}if(e.type===H.Type.INTEGER)try{r+=H.derToInteger(e.value)}catch{r+="0x"+ye.util.bytesToHex(e.value)}else if(e.type===H.Type.BITSTRING){if(e.value.length>1?r+="0x"+ye.util.bytesToHex(e.value.slice(1)):r+="(none)",e.value.length>0){var f=e.value.charCodeAt(0);f==1?r+=" (1 unused bit shown)":f>1&&(r+=" ("+f+" unused bits shown)")}}else if(e.type===H.Type.OCTETSTRING)Ln.test(e.value)||(r+="("+e.value+") "),r+="0x"+ye.util.bytesToHex(e.value);else if(e.type===H.Type.UTF8)try{r+=ye.util.decodeUtf8(e.value)}catch(l){if(l.message==="URI malformed")r+="0x"+ye.util.bytesToHex(e.value)+" (malformed UTF8)";else throw l}else e.type===H.Type.PRINTABLESTRING||e.type===H.Type.IA5String?r+=e.value:Ln.test(e.value)?r+="0x"+ye.util.bytesToHex(e.value):e.value.length===0?r+="[null]":r+=e.value}return r}});var lt=J((Sl,Dn)=>{var kr=re();Dn.exports=kr.md=kr.md||{};kr.md.algorithms=kr.md.algorithms||{}});var Wt=J((Tl,Un)=>{var xt=re();lt();ue();var co=Un.exports=xt.hmac=xt.hmac||{};co.create=function(){var e=null,t=null,a=null,r=null,n={};return n.start=function(s,i){if(s!==null)if(typeof s=="string")if(s=s.toLowerCase(),s in xt.md.algorithms)t=xt.md.algorithms[s].create();else throw new Error('Unknown hash algorithm "'+s+'"');else t=s;if(i===null)i=e;else{if(typeof i=="string")i=xt.util.createBuffer(i);else if(xt.util.isArray(i)){var o=i;i=xt.util.createBuffer();for(var u=0;u<o.length;++u)i.putByte(o[u])}var f=i.length();f>t.blockLength&&(t.start(),t.update(i.bytes()),i=t.digest()),a=xt.util.createBuffer(),r=xt.util.createBuffer(),f=i.length();for(var u=0;u<f;++u){var o=i.at(u);a.putByte(54^o),r.putByte(92^o)}if(f<t.blockLength)for(var o=t.blockLength-f,u=0;u<o;++u)a.putByte(54),r.putByte(92);e=i,a=a.bytes(),r=r.bytes()}t.start(),t.update(a)},n.update=function(s){t.update(s)},n.getMac=function(){var s=t.digest().bytes();return t.start(),t.update(r),t.update(s),t.digest()},n.digest=n.getMac,n}});var Ur=J((Al,Kn)=>{var ct=re();lt();ue();var Vn=Kn.exports=ct.md5=ct.md5||{};ct.md.md5=ct.md.algorithms.md5=Vn;Vn.create=function(){On||ho();var e=null,t=ct.util.createBuffer(),a=new Array(16),r={algorithm:"md5",blockLength:64,digestLength:16,messageLength:0,fullMessageLength:null,messageLengthSize:8};return r.start=function(){r.messageLength=0,r.fullMessageLength=r.messageLength64=[];for(var n=r.messageLengthSize/4,s=0;s<n;++s)r.fullMessageLength.push(0);return t=ct.util.createBuffer(),e={h0:1732584193,h1:4023233417,h2:2562383102,h3:271733878},r},r.start(),r.update=function(n,s){s==="utf8"&&(n=ct.util.encodeUtf8(n));var i=n.length;r.messageLength+=i,i=[i/4294967296>>>0,i>>>0];for(var o=r.fullMessageLength.length-1;o>=0;--o)r.fullMessageLength[o]+=i[1],i[1]=i[0]+(r.fullMessageLength[o]/4294967296>>>0),r.fullMessageLength[o]=r.fullMessageLength[o]>>>0,i[0]=i[1]/4294967296>>>0;return t.putBytes(n),Pn(e,a,t),(t.read>2048||t.length()===0)&&t.compact(),r},r.digest=function(){var n=ct.util.createBuffer();n.putBytes(t.bytes());var s=r.fullMessageLength[r.fullMessageLength.length-1]+r.messageLengthSize,i=s&r.blockLength-1;n.putBytes(Ta.substr(0,r.blockLength-i));for(var o,u=0,f=r.fullMessageLength.length-1;f>=0;--f)o=r.fullMessageLength[f]*8+u,u=o/4294967296>>>0,n.putInt32Le(o>>>0);var l={h0:e.h0,h1:e.h1,h2:e.h2,h3:e.h3};Pn(l,a,n);var c=ct.util.createBuffer();return c.putInt32Le(l.h0),c.putInt32Le(l.h1),c.putInt32Le(l.h2),c.putInt32Le(l.h3),c},r};var Ta=null,Dr=null,hr=null,jt=null,On=!1;function ho(){Ta="\\x80",Ta+=ct.util.fillString("\\0",64),Dr=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,1,6,11,0,5,10,15,4,9,14,3,8,13,2,7,12,5,8,11,14,1,4,7,10,13,0,3,6,9,12,15,2,0,7,14,5,12,3,10,1,8,15,6,13,4,11,2,9],hr=[7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21],jt=new Array(64);for(var e=0;e<64;++e)jt[e]=Math.floor(Math.abs(Math.sin(e+1))*4294967296);On=!0}function Pn(e,t,a){for(var r,n,s,i,o,u,f,l,c=a.length();c>=64;){for(n=e.h0,s=e.h1,i=e.h2,o=e.h3,l=0;l<16;++l)t[l]=a.getInt32Le(),u=o^s&(i^o),r=n+u+jt[l]+t[l],f=hr[l],n=o,o=i,i=s,s+=r<<f|r>>>32-f;for(;l<32;++l)u=i^o&(s^i),r=n+u+jt[l]+t[Dr[l]],f=hr[l],n=o,o=i,i=s,s+=r<<f|r>>>32-f;for(;l<48;++l)u=s^i^o,r=n+u+jt[l]+t[Dr[l]],f=hr[l],n=o,o=i,i=s,s+=r<<f|r>>>32-f;for(;l<64;++l)u=i^(s|~o),r=n+u+jt[l]+t[Dr[l]],f=hr[l],n=o,o=i,i=s,s+=r<<f|r>>>32-f;e.h0=e.h0+n|0,e.h1=e.h1+s|0,e.h2=e.h2+i|0,e.h3=e.h3+o|0,c-=64}}});var Kt=J((Il,Mn)=>{var Vr=re();ue();var Fn=Mn.exports=Vr.pem=Vr.pem||{};Fn.encode=function(e,t){t=t||{};var a="-----BEGIN "+e.type+\`-----\\r
\`,r;if(e.procType&&(r={name:"Proc-Type",values:[String(e.procType.version),e.procType.type]},a+=Pr(r)),e.contentDomain&&(r={name:"Content-Domain",values:[e.contentDomain]},a+=Pr(r)),e.dekInfo&&(r={name:"DEK-Info",values:[e.dekInfo.algorithm]},e.dekInfo.parameters&&r.values.push(e.dekInfo.parameters),a+=Pr(r)),e.headers)for(var n=0;n<e.headers.length;++n)a+=Pr(e.headers[n]);return e.procType&&(a+=\`\\r
\`),a+=Vr.util.encode64(e.body,t.maxline||64)+\`\\r
\`,a+="-----END "+e.type+\`-----\\r
\`,a};Fn.decode=function(e){var t=[];e=String(e);for(var a=vo(e),r=/(?:^|[^\\x21-\\x7e])([\\x21-\\x7e]+):\\s*([\\x21-\\x7e\\s^:]+)/,n=/\\r?\\n/,s;s=a.next(),!!s;){var i=s[1];i==="NEW CERTIFICATE REQUEST"&&(i="CERTIFICATE REQUEST");var o={type:i,procType:null,contentDomain:null,dekInfo:null,headers:[],body:Vr.util.decode64(s[3])};if(t.push(o),!!s[2]){for(var u=s[2].split(n),f=0;s&&f<u.length;){for(var l=go(u[f]),c=f+1;c<u.length;++c){var g=u[c];if(!/\\s/.test(g[0]))break;l+=g,f=c}if(s=l.match(r),s){for(var y={name:s[1],values:[]},v=s[2].split(","),C=0;C<v.length;++C)y.values.push(po(v[C]));if(o.procType)if(!o.contentDomain&&y.name==="Content-Domain")o.contentDomain=v[0]||"";else if(!o.dekInfo&&y.name==="DEK-Info"){if(y.values.length===0)throw new Error('Invalid PEM formatted message. The "DEK-Info" header must have at least one subfield.');o.dekInfo={algorithm:v[0],parameters:v[1]||null}}else o.headers.push(y);else{if(y.name!=="Proc-Type")throw new Error('Invalid PEM formatted message. The first encapsulated header must be "Proc-Type".');if(y.values.length!==2)throw new Error('Invalid PEM formatted message. The "Proc-Type" header must have two subfields.');o.procType={version:v[0],type:v[1]}}}++f}if(o.procType==="ENCRYPTED"&&!o.dekInfo)throw new Error('Invalid PEM formatted message. The "DEK-Info" header must be present if "Proc-Type" is "ENCRYPTED".')}}if(t.length===0)throw new Error("Invalid PEM formatted message.");return t};function Pr(e){for(var t=e.name+": ",a=[],r=function(u,f){return" "+f},n=0;n<e.values.length;++n)a.push(e.values[n].replace(/^(\\S+\\r\\n)/,r));t+=a.join(",")+\`\\r
\`;for(var s=0,i=-1,n=0;n<t.length;++n,++s)if(s>65&&i!==-1){var o=t[i];o===","?(++i,t=t.substr(0,i)+\`\\r
 \`+t.substr(i)):t=t.substr(0,i)+\`\\r
\`+o+t.substr(i+1),s=n-i-1,i=-1,++n}else(t[n]===" "||t[n]==="	"||t[n]===",")&&(i=n);return t}function po(e){return e.replace(/^\\s+/,"")}function go(e){for(var t=e.length;t>0&&/\\s/.test(e.charAt(t-1));)--t;return e.substring(0,t)}function vo(e){var t=/[:A-Za-z0-9+\\/=\\s]/,a=/[^:A-Za-z0-9+\\/=\\s]/g,r=/[^\\x21-\\x7e\\s]/g,n=/[A-Z0-9- ]/;function s(T,I){T.lastIndex=I;var L=T.exec(e);return L?L.index:e.length}function i(T){for(var I=T;I<e.length&&n.test(e.charAt(I));++I)if(I>T&&e.substr(I,5)==="-----")return e.substring(T,I);return null}function o(T){return e.charAt(T)==="\\r"&&++T,e.charAt(T)!==\`
\`?-1:(e.charAt(++T)==="\\r"&&++T,e.charAt(T)===\`
\`?T+1:-1)}function u(T,I){for(var L=T;L<I;++L){var F=o(L);if(F!==-1&&F<I)return L}return-1}for(var f={},l=e.indexOf("-----END ");l!==-1;l=e.indexOf("-----END ",l+1)){for(var c=i(l+9),g=l;g>0&&t.test(e.charAt(g-1));)--g;var y=u(g,l);if(c!==null&&y!==-1){var v="$"+c;(f[v]=f[v]||[]).push({end:l,blank:y})}}var C=0,E=-1;return{next:function(){for(var T;(T=e.indexOf("-----BEGIN ",C))!==-1;){C=T+1;var I=i(T+11);if(I!==null){var L=T+16+I.length,F=s(a,L),U=e.substr(F,9)==="-----END "&&i(F+9)===I;L>E&&(E=s(r,L));var K=null,B=f["$"+I];if(B){for(var _=0,b=B.length;_<b;){var N=_+b>>1;B[N].end>F?b=N:_=N+1}K=B[_]||null}var w=[];e.charAt(L)==="\\r"?(e.charAt(L+1)===\`
\`&&w.push(L+2),w.push(L+1)):e.charAt(L)===\`
\`&&w.push(L+1),w.push(L);for(var k=0;k<w.length;++k){var G=w[k],$=U?u(G+1,F):-1,X=F;if($===-1&&K&&($=K.blank,X=K.end),$!==-1&&$<=E){var W=o($);return C=X+14+I.length,[e.substring(T,C),I,e.substring(G,W),e.substring(W,X)]}if(U&&G<F)return C=F+14+I.length,[e.substring(T,C),I,void 0,e.substring(G,F)]}}}return null}}}});var dr=J((Bl,Hn)=>{var xe=re();_r();Ca();ue();Hn.exports=xe.des=xe.des||{};xe.des.startEncrypting=function(e,t,a,r){var n=Or({key:e,output:a,decrypt:!1,mode:r||(t===null?"ECB":"CBC")});return n.start(t),n};xe.des.createEncryptionCipher=function(e,t){return Or({key:e,output:null,decrypt:!1,mode:t})};xe.des.startDecrypting=function(e,t,a,r){var n=Or({key:e,output:a,decrypt:!0,mode:r||(t===null?"ECB":"CBC")});return n.start(t),n};xe.des.createDecryptionCipher=function(e,t){return Or({key:e,output:null,decrypt:!0,mode:t})};xe.des.Algorithm=function(e,t){var a=this;a.name=e,a.mode=new t({blockSize:8,cipher:{encrypt:function(r,n){return qn(a._keys,r,n,!1)},decrypt:function(r,n){return qn(a._keys,r,n,!0)}}}),a._init=!1};xe.des.Algorithm.prototype.initialize=function(e){if(!this._init){var t=xe.util.createBuffer(e.key);if(this.name.indexOf("3DES")===0&&t.length()!==24)throw new Error("Invalid Triple-DES key size: "+t.length()*8);this._keys=Io(t),this._init=!0}};ht("DES-ECB",xe.cipher.modes.ecb);ht("DES-CBC",xe.cipher.modes.cbc);ht("DES-CFB",xe.cipher.modes.cfb);ht("DES-OFB",xe.cipher.modes.ofb);ht("DES-CTR",xe.cipher.modes.ctr);ht("3DES-ECB",xe.cipher.modes.ecb);ht("3DES-CBC",xe.cipher.modes.cbc);ht("3DES-CFB",xe.cipher.modes.cfb);ht("3DES-OFB",xe.cipher.modes.ofb);ht("3DES-CTR",xe.cipher.modes.ctr);function ht(e,t){var a=function(){return new xe.des.Algorithm(e,t)};xe.cipher.registerAlgorithm(e,a)}var yo=[16843776,0,65536,16843780,16842756,66564,4,65536,1024,16843776,16843780,1024,16778244,16842756,16777216,4,1028,16778240,16778240,66560,66560,16842752,16842752,16778244,65540,16777220,16777220,65540,0,1028,66564,16777216,65536,16843780,4,16842752,16843776,16777216,16777216,1024,16842756,65536,66560,16777220,1024,4,16778244,66564,16843780,65540,16842752,16778244,16777220,1028,66564,16843776,1028,16778240,16778240,0,65540,66560,0,16842756],Co=[-2146402272,-2147450880,32768,1081376,1048576,32,-2146435040,-2147450848,-2147483616,-2146402272,-2146402304,-2147483648,-2147450880,1048576,32,-2146435040,1081344,1048608,-2147450848,0,-2147483648,32768,1081376,-2146435072,1048608,-2147483616,0,1081344,32800,-2146402304,-2146435072,32800,0,1081376,-2146435040,1048576,-2147450848,-2146435072,-2146402304,32768,-2146435072,-2147450880,32,-2146402272,1081376,32,32768,-2147483648,32800,-2146402304,1048576,-2147483616,1048608,-2147450848,-2147483616,1048608,1081344,0,-2147450880,32800,-2147483648,-2146435040,-2146402272,1081344],mo=[520,134349312,0,134348808,134218240,0,131592,134218240,131080,134217736,134217736,131072,134349320,131080,134348800,520,134217728,8,134349312,512,131584,134348800,134348808,131592,134218248,131584,131072,134218248,8,134349320,512,134217728,134349312,134217728,131080,520,131072,134349312,134218240,0,512,131080,134349320,134218240,134217736,512,0,134348808,134218248,131072,134217728,134349320,8,131592,131584,134217736,134348800,134218248,520,134348800,131592,8,134348808,131584],xo=[8396801,8321,8321,128,8396928,8388737,8388609,8193,0,8396800,8396800,8396929,129,0,8388736,8388609,1,8192,8388608,8396801,128,8388608,8193,8320,8388737,1,8320,8388736,8192,8396928,8396929,129,8388736,8388609,8396800,8396929,129,0,0,8396800,8320,8388736,8388737,1,8396801,8321,8321,128,8396929,129,1,8192,8388609,8193,8396928,8388737,8193,8320,8388608,8396801,128,8388608,8192,8396928],Eo=[256,34078976,34078720,1107296512,524288,256,1073741824,34078720,1074266368,524288,33554688,1074266368,1107296512,1107820544,524544,1073741824,33554432,1074266112,1074266112,0,1073742080,1107820800,1107820800,33554688,1107820544,1073742080,0,1107296256,34078976,33554432,1107296256,524544,524288,1107296512,256,33554432,1073741824,34078720,1107296512,1074266368,33554688,1073741824,1107820544,34078976,1074266368,256,33554432,1107820544,1107820800,524544,1107296256,1107820800,34078720,0,1074266112,1107296256,524544,33554688,1073742080,524288,0,1074266112,34078976,1073742080],So=[536870928,541065216,16384,541081616,541065216,16,541081616,4194304,536887296,4210704,4194304,536870928,4194320,536887296,536870912,16400,0,4194320,536887312,16384,4210688,536887312,16,541065232,541065232,0,4210704,541081600,16400,4210688,541081600,536870912,536887296,16,541065232,4210688,541081616,4194304,16400,536870928,4194304,536887296,536870912,16400,536870928,541081616,4210688,541065216,4210704,541081600,0,541065232,16,16384,541065216,4210704,16384,4194320,536887312,0,541081600,536870912,4194320,536887312],To=[2097152,69206018,67110914,0,2048,67110914,2099202,69208064,69208066,2097152,0,67108866,2,67108864,69206018,2050,67110912,2099202,2097154,67110912,67108866,69206016,69208064,2097154,69206016,2048,2050,69208066,2099200,2,67108864,2099200,67108864,2099200,2097152,67110914,67110914,69206018,69206018,2,2097154,67108864,67110912,2097152,69208064,2050,2099202,69208064,2050,67108866,69208066,69206016,2099200,0,2,69208066,0,2099202,69206016,2048,67108866,67110912,2048,2097154],Ao=[268439616,4096,262144,268701760,268435456,268439616,64,268435456,262208,268697600,268701760,266240,268701696,266304,4096,64,268697600,268435520,268439552,4160,266240,262208,268697664,268701696,4160,0,0,268697664,268435520,268439552,266304,262144,266304,262144,268701696,4096,64,268697664,4096,266304,268439552,64,268435520,268697600,268697664,268435456,262144,268439616,0,268701760,262208,268435520,268697600,268439552,268439616,0,268701760,266240,266240,4160,4160,262208,268435456,268701696];function Io(e){for(var t=[0,4,536870912,536870916,65536,65540,536936448,536936452,512,516,536871424,536871428,66048,66052,536936960,536936964],a=[0,1,1048576,1048577,67108864,67108865,68157440,68157441,256,257,1048832,1048833,67109120,67109121,68157696,68157697],r=[0,8,2048,2056,16777216,16777224,16779264,16779272,0,8,2048,2056,16777216,16777224,16779264,16779272],n=[0,2097152,134217728,136314880,8192,2105344,134225920,136323072,131072,2228224,134348800,136445952,139264,2236416,134356992,136454144],s=[0,262144,16,262160,0,262144,16,262160,4096,266240,4112,266256,4096,266240,4112,266256],i=[0,1024,32,1056,0,1024,32,1056,33554432,33555456,33554464,33555488,33554432,33555456,33554464,33555488],o=[0,268435456,524288,268959744,2,268435458,524290,268959746,0,268435456,524288,268959744,2,268435458,524290,268959746],u=[0,65536,2048,67584,536870912,536936448,536872960,536938496,131072,196608,133120,198656,537001984,537067520,537004032,537069568],f=[0,262144,0,262144,2,262146,2,262146,33554432,33816576,33554432,33816576,33554434,33816578,33554434,33816578],l=[0,268435456,8,268435464,0,268435456,8,268435464,1024,268436480,1032,268436488,1024,268436480,1032,268436488],c=[0,32,0,32,1048576,1048608,1048576,1048608,8192,8224,8192,8224,1056768,1056800,1056768,1056800],g=[0,16777216,512,16777728,2097152,18874368,2097664,18874880,67108864,83886080,67109376,83886592,69206016,85983232,69206528,85983744],y=[0,4096,134217728,134221824,524288,528384,134742016,134746112,16,4112,134217744,134221840,524304,528400,134742032,134746128],v=[0,4,256,260,0,4,256,260,1,5,257,261,1,5,257,261],C=e.length()>8?3:1,E=[],T=[0,0,1,1,1,1,1,1,0,1,1,1,1,1,1,0],I=0,L,F=0;F<C;F++){var U=e.getInt32(),K=e.getInt32();L=(U>>>4^K)&252645135,K^=L,U^=L<<4,L=(K>>>-16^U)&65535,U^=L,K^=L<<-16,L=(U>>>2^K)&858993459,K^=L,U^=L<<2,L=(K>>>-16^U)&65535,U^=L,K^=L<<-16,L=(U>>>1^K)&1431655765,K^=L,U^=L<<1,L=(K>>>8^U)&16711935,U^=L,K^=L<<8,L=(U>>>1^K)&1431655765,K^=L,U^=L<<1,L=U<<8|K>>>20&240,U=K<<24|K<<8&16711680|K>>>8&65280|K>>>24&240,K=L;for(var B=0;B<T.length;++B){T[B]?(U=U<<2|U>>>26,K=K<<2|K>>>26):(U=U<<1|U>>>27,K=K<<1|K>>>27),U&=-15,K&=-15;var _=t[U>>>28]|a[U>>>24&15]|r[U>>>20&15]|n[U>>>16&15]|s[U>>>12&15]|i[U>>>8&15]|o[U>>>4&15],b=u[K>>>28]|f[K>>>24&15]|l[K>>>20&15]|c[K>>>16&15]|g[K>>>12&15]|y[K>>>8&15]|v[K>>>4&15];L=(b>>>16^_)&65535,E[I++]=_^L,E[I++]=b^L<<16}}return E}function qn(e,t,a,r){var n=e.length===32?3:9,s;n===3?s=r?[30,-2,-2]:[0,32,2]:s=r?[94,62,-2,32,64,2,30,-2,-2]:[0,32,2,62,30,-2,64,96,2];var i,o=t[0],u=t[1];i=(o>>>4^u)&252645135,u^=i,o^=i<<4,i=(o>>>16^u)&65535,u^=i,o^=i<<16,i=(u>>>2^o)&858993459,o^=i,u^=i<<2,i=(u>>>8^o)&16711935,o^=i,u^=i<<8,i=(o>>>1^u)&1431655765,u^=i,o^=i<<1,o=o<<1|o>>>31,u=u<<1|u>>>31;for(var f=0;f<n;f+=3){for(var l=s[f+1],c=s[f+2],g=s[f];g!=l;g+=c){var y=u^e[g],v=(u>>>4|u<<28)^e[g+1];i=o,o=u,u=i^(Co[y>>>24&63]|xo[y>>>16&63]|So[y>>>8&63]|Ao[y&63]|yo[v>>>24&63]|mo[v>>>16&63]|Eo[v>>>8&63]|To[v&63])}i=o,o=u,u=i}o=o>>>1|o<<31,u=u>>>1|u<<31,i=(o>>>1^u)&1431655765,u^=i,o^=i<<1,i=(u>>>8^o)&16711935,o^=i,u^=i<<8,i=(u>>>2^o)&858993459,o^=i,u^=i<<2,i=(o>>>16^u)&65535,u^=i,o^=i<<16,i=(o>>>4^u)&252645135,u^=i,o^=i<<4,a[0]=o,a[1]=u}function Or(e){e=e||{};var t=(e.mode||"CBC").toUpperCase(),a="DES-"+t,r;e.decrypt?r=xe.cipher.createDecipher(a,e.key):r=xe.cipher.createCipher(a,e.key);var n=r.start;return r.start=function(s,i){var o=null;i instanceof xe.util.ByteBuffer&&(o=i,i={}),i=i||{},i.output=o,i.iv=s,n.call(r,i)},r}});var Kr=J(()=>{});var Fr=J((wl,Gn)=>{var Ye=re();Wt();lt();ue();var Bo=Ye.pkcs5=Ye.pkcs5||{},Et;Ye.util.isNodejs&&!Ye.options.usePureJavaScript&&(Et=Kr());Gn.exports=Ye.pbkdf2=Bo.pbkdf2=function(e,t,a,r,n,s){if(typeof n=="function"&&(s=n,n=null),Ye.util.isNodejs&&!Ye.options.usePureJavaScript&&Et.pbkdf2&&(n===null||typeof n!="object")&&(Et.pbkdf2Sync.length>4||!n||n==="sha1"))return typeof n!="string"&&(n="sha1"),e=Buffer.from(e,"binary"),t=Buffer.from(t,"binary"),s?Et.pbkdf2Sync.length===4?Et.pbkdf2(e,t,a,r,function(L,F){if(L)return s(L);s(null,F.toString("binary"))}):Et.pbkdf2(e,t,a,r,n,function(L,F){if(L)return s(L);s(null,F.toString("binary"))}):Et.pbkdf2Sync.length===4?Et.pbkdf2Sync(e,t,a,r).toString("binary"):Et.pbkdf2Sync(e,t,a,r,n).toString("binary");if((typeof n>"u"||n===null)&&(n="sha1"),typeof n=="string"){if(!(n in Ye.md.algorithms))throw new Error("Unknown hash algorithm: "+n);n=Ye.md[n].create()}var i=n.digestLength;if(r>4294967295*i){var o=new Error("Derived key is too long.");if(s)return s(o);throw o}var u=Math.ceil(r/i),f=r-(u-1)*i,l=Ye.hmac.create();l.start(n,e);var c="",g,y,v;if(!s){for(var C=1;C<=u;++C){l.start(null,null),l.update(t),l.update(Ye.util.int32ToBytes(C)),g=v=l.digest().getBytes();for(var E=2;E<=a;++E)l.start(null,null),l.update(v),y=l.digest().getBytes(),g=Ye.util.xorBytes(g,y,i),v=y;c+=C<u?g:g.substr(0,f)}return c}var C=1,E;function T(){if(C>u)return s(null,c);l.start(null,null),l.update(t),l.update(Ye.util.int32ToBytes(C)),g=v=l.digest().getBytes(),E=2,I()}function I(){if(E<=a)return l.start(null,null),l.update(v),y=l.digest().getBytes(),g=Ye.util.xorBytes(g,y,i),v=y,++E,Ye.util.setImmediate(I);c+=C<u?g:g.substr(0,f),++C,T()}T()}});var Ia=J((Nl,Wn)=>{var dt=re();lt();ue();var zn=Wn.exports=dt.sha256=dt.sha256||{};dt.md.sha256=dt.md.algorithms.sha256=zn;zn.create=function(){Yn||bo();var e=null,t=dt.util.createBuffer(),a=new Array(64),r={algorithm:"sha256",blockLength:64,digestLength:32,messageLength:0,fullMessageLength:null,messageLengthSize:8};return r.start=function(){r.messageLength=0,r.fullMessageLength=r.messageLength64=[];for(var n=r.messageLengthSize/4,s=0;s<n;++s)r.fullMessageLength.push(0);return t=dt.util.createBuffer(),e={h0:1779033703,h1:3144134277,h2:1013904242,h3:2773480762,h4:1359893119,h5:2600822924,h6:528734635,h7:1541459225},r},r.start(),r.update=function(n,s){s==="utf8"&&(n=dt.util.encodeUtf8(n));var i=n.length;r.messageLength+=i,i=[i/4294967296>>>0,i>>>0];for(var o=r.fullMessageLength.length-1;o>=0;--o)r.fullMessageLength[o]+=i[1],i[1]=i[0]+(r.fullMessageLength[o]/4294967296>>>0),r.fullMessageLength[o]=r.fullMessageLength[o]>>>0,i[0]=i[1]/4294967296>>>0;return t.putBytes(n),Qn(e,a,t),(t.read>2048||t.length()===0)&&t.compact(),r},r.digest=function(){var n=dt.util.createBuffer();n.putBytes(t.bytes());var s=r.fullMessageLength[r.fullMessageLength.length-1]+r.messageLengthSize,i=s&r.blockLength-1;n.putBytes(Aa.substr(0,r.blockLength-i));for(var o,u,f=r.fullMessageLength[0]*8,l=0;l<r.fullMessageLength.length-1;++l)o=r.fullMessageLength[l+1]*8,u=o/4294967296>>>0,f+=u,n.putInt32(f>>>0),f=o>>>0;n.putInt32(f);var c={h0:e.h0,h1:e.h1,h2:e.h2,h3:e.h3,h4:e.h4,h5:e.h5,h6:e.h6,h7:e.h7};Qn(c,a,n);var g=dt.util.createBuffer();return g.putInt32(c.h0),g.putInt32(c.h1),g.putInt32(c.h2),g.putInt32(c.h3),g.putInt32(c.h4),g.putInt32(c.h5),g.putInt32(c.h6),g.putInt32(c.h7),g},r};var Aa=null,Yn=!1,Xn=null;function bo(){Aa="\\x80",Aa+=dt.util.fillString("\\0",64),Xn=[1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298],Yn=!0}function Qn(e,t,a){for(var r,n,s,i,o,u,f,l,c,g,y,v,C,E,T,I=a.length();I>=64;){for(f=0;f<16;++f)t[f]=a.getInt32();for(;f<64;++f)r=t[f-2],r=(r>>>17|r<<15)^(r>>>19|r<<13)^r>>>10,n=t[f-15],n=(n>>>7|n<<25)^(n>>>18|n<<14)^n>>>3,t[f]=r+t[f-7]+n+t[f-16]|0;for(l=e.h0,c=e.h1,g=e.h2,y=e.h3,v=e.h4,C=e.h5,E=e.h6,T=e.h7,f=0;f<64;++f)i=(v>>>6|v<<26)^(v>>>11|v<<21)^(v>>>25|v<<7),o=E^v&(C^E),s=(l>>>2|l<<30)^(l>>>13|l<<19)^(l>>>22|l<<10),u=l&c|g&(l^c),r=T+i+o+Xn[f]+t[f],n=s+u,T=E,E=C,C=v,v=y+r>>>0,y=g,g=c,c=l,l=r+n>>>0;e.h0=e.h0+l|0,e.h1=e.h1+c|0,e.h2=e.h2+g|0,e.h3=e.h3+y|0,e.h4=e.h4+v|0,e.h5=e.h5+C|0,e.h6=e.h6+E|0,e.h7=e.h7+T|0,I-=64}}});var Ba=J((Rl,jn)=>{var pt=re();ue();var Mr=null;pt.util.isNodejs&&!pt.options.usePureJavaScript&&!process.versions["node-webkit"]&&(Mr=Kr());var _o=jn.exports=pt.prng=pt.prng||{};_o.create=function(e){for(var t={plugin:e,key:null,seed:null,time:null,reseeds:0,generated:0,keyBytes:""},a=e.md,r=new Array(32),n=0;n<32;++n)r[n]=a.create();t.pools=r,t.pool=0,t.generate=function(f,l){if(!l)return t.generateSync(f);var c=t.plugin.cipher,g=t.plugin.increment,y=t.plugin.formatKey,v=t.plugin.formatSeed,C=pt.util.createBuffer();t.key=null,E();function E(T){if(T)return l(T);if(C.length()>=f)return l(null,C.getBytes(f));if(t.generated>1048575&&(t.key=null),t.key===null)return pt.util.nextTick(function(){s(E)});var I=c(t.key,t.seed);t.generated+=I.length,C.putBytes(I),t.key=y(c(t.key,g(t.seed))),t.seed=v(c(t.key,t.seed)),pt.util.setImmediate(E)}},t.generateSync=function(f){var l=t.plugin.cipher,c=t.plugin.increment,g=t.plugin.formatKey,y=t.plugin.formatSeed;t.key=null;for(var v=pt.util.createBuffer();v.length()<f;){t.generated>1048575&&(t.key=null),t.key===null&&i();var C=l(t.key,t.seed);t.generated+=C.length,v.putBytes(C),t.key=g(l(t.key,c(t.seed))),t.seed=y(l(t.key,t.seed))}return v.getBytes(f)};function s(f){if(t.pools[0].messageLength>=32)return o(),f();var l=32-t.pools[0].messageLength<<5;t.seedFile(l,function(c,g){if(c)return f(c);t.collect(g),o(),f()})}function i(){if(t.pools[0].messageLength>=32)return o();var f=32-t.pools[0].messageLength<<5;t.collect(t.seedFileSync(f)),o()}function o(){t.reseeds=t.reseeds===4294967295?0:t.reseeds+1;var f=t.plugin.md.create();f.update(t.keyBytes);for(var l=1,c=0;c<32;++c)t.reseeds%l===0&&(f.update(t.pools[c].digest().getBytes()),t.pools[c].start()),l=l<<1;t.keyBytes=f.digest().getBytes(),f.start(),f.update(t.keyBytes);var g=f.digest().getBytes();t.key=t.plugin.formatKey(t.keyBytes),t.seed=t.plugin.formatSeed(g),t.generated=0}function u(f){var l=null,c=pt.util.globalScope,g=c.crypto||c.msCrypto;g&&g.getRandomValues&&(l=function(U){return g.getRandomValues(U)});var y=pt.util.createBuffer();if(l)for(;y.length()<f;){var v=Math.max(1,Math.min(f-y.length(),65536)/4),C=new Uint32Array(Math.floor(v));try{l(C);for(var E=0;E<C.length;++E)y.putInt32(C[E])}catch(U){if(!(typeof QuotaExceededError<"u"&&U instanceof QuotaExceededError))throw U}}if(y.length()<f)for(var T,I,L,F=Math.floor(Math.random()*65536);y.length()<f;){I=16807*(F&65535),T=16807*(F>>16),I+=(T&32767)<<16,I+=T>>15,I=(I&2147483647)+(I>>31),F=I&4294967295;for(var E=0;E<3;++E)L=F>>>(E<<3),L^=Math.floor(Math.random()*256),y.putByte(L&255)}return y.getBytes(f)}return Mr?(t.seedFile=function(f,l){Mr.randomBytes(f,function(c,g){if(c)return l(c);l(null,g.toString("binary"))})},t.seedFileSync=function(f){return Mr.randomBytes(f).toString("binary")}):(t.seedFile=function(f,l){try{l(null,u(f))}catch(c){l(c)}},t.seedFileSync=u),t.collect=function(f){for(var l=f.length,c=0;c<l;++c)t.pools[t.pool].update(f.substr(c,1)),t.pool=t.pool===31?0:t.pool+1},t.collectInt=function(f,l){for(var c="",g=0;g<l;g+=8)c+=String.fromCharCode(f>>g&255);t.collect(c)},t.registerWorker=function(f){if(f===self)t.seedFile=function(c,g){function y(v){var C=v.data;C.forge&&C.forge.prng&&(self.removeEventListener("message",y),g(C.forge.prng.err,C.forge.prng.bytes))}self.addEventListener("message",y),self.postMessage({forge:{prng:{needed:c}}})};else{var l=function(c){var g=c.data;g.forge&&g.forge.prng&&t.seedFile(g.forge.prng.needed,function(y,v){f.postMessage({forge:{prng:{err:y,bytes:v}}})})};f.addEventListener("message",l)}},t}});var et=J((Ll,ba)=>{var we=re();Bt();Ia();Ba();ue();(function(){if(we.random&&we.random.getBytes){ba.exports=we.random;return}(function(e){var t={},a=new Array(4),r=we.util.createBuffer();t.formatKey=function(c){var g=we.util.createBuffer(c);return c=new Array(4),c[0]=g.getInt32(),c[1]=g.getInt32(),c[2]=g.getInt32(),c[3]=g.getInt32(),we.aes._expandKey(c,!1)},t.formatSeed=function(c){var g=we.util.createBuffer(c);return c=new Array(4),c[0]=g.getInt32(),c[1]=g.getInt32(),c[2]=g.getInt32(),c[3]=g.getInt32(),c},t.cipher=function(c,g){return we.aes._updateBlock(c,g,a,!1),r.putInt32(a[0]),r.putInt32(a[1]),r.putInt32(a[2]),r.putInt32(a[3]),r.getBytes()},t.increment=function(c){return++c[3],c},t.md=we.md.sha256;function n(){var c=we.prng.create(t);return c.getBytes=function(g,y){return c.generate(g,y)},c.getBytesSync=function(g){return c.generate(g)},c}var s=n(),i=null,o=we.util.globalScope,u=o.crypto||o.msCrypto;if(u&&u.getRandomValues&&(i=function(c){return u.getRandomValues(c)}),we.options.usePureJavaScript||!we.util.isNodejs&&!i){if(typeof window>"u"||window.document,s.collectInt(+new Date,32),typeof navigator<"u"){var f="";for(var l in navigator)try{typeof navigator[l]=="string"&&(f+=navigator[l])}catch{}s.collect(f),f=null}e&&(e().mousemove(function(c){s.collectInt(c.clientX,16),s.collectInt(c.clientY,16)}),e().keypress(function(c){s.collectInt(c.charCode,8)}))}if(!we.random)we.random=s;else for(var l in s)we.random[l]=s[l];we.random.createInstance=n,ba.exports=we.random})(typeof jQuery<"u"?jQuery:null)})()});var wa=J((kl,Jn)=>{var Ze=re();ue();var _a=[217,120,249,196,25,221,181,237,40,233,253,121,74,160,216,157,198,126,55,131,43,118,83,142,98,76,100,136,68,139,251,162,23,154,89,245,135,179,79,19,97,69,109,141,9,129,125,50,189,143,64,235,134,183,123,11,240,149,33,34,92,107,78,130,84,214,101,147,206,96,178,28,115,86,192,20,167,140,241,220,18,117,202,31,59,190,228,209,66,61,212,48,163,60,182,38,111,191,14,218,70,105,7,87,39,242,29,155,188,148,67,3,248,17,199,246,144,239,62,231,6,195,213,47,200,102,30,215,8,232,234,222,128,82,238,247,132,170,114,172,53,77,106,42,150,26,210,113,90,21,73,116,75,159,208,94,4,24,164,236,194,224,65,110,15,81,203,204,36,145,175,80,161,244,112,57,153,124,58,133,35,184,180,122,252,2,54,91,37,85,151,49,45,93,250,152,227,138,146,174,5,223,41,16,103,108,186,201,211,0,230,207,225,158,168,44,99,22,1,63,88,226,137,169,13,56,52,27,171,51,255,176,187,72,12,95,185,177,205,46,197,243,219,71,229,165,156,119,10,166,32,104,254,127,193,173],Zn=[1,2,3,5],wo=function(e,t){return e<<t&65535|(e&65535)>>16-t},No=function(e,t){return(e&65535)>>t|e<<16-t&65535};Jn.exports=Ze.rc2=Ze.rc2||{};Ze.rc2.expandKey=function(e,t){typeof e=="string"&&(e=Ze.util.createBuffer(e)),t=t||128;var a=e,r=e.length(),n=t,s=Math.ceil(n/8),i=255>>(-n&7),o;for(o=r;o<128;o++)a.putByte(_a[a.at(o-1)+a.at(o-r)&255]);for(a.setAt(128-s,_a[a.at(128-s)&i]),o=127-s;o>=0;o--)a.setAt(o,_a[a.at(o+1)^a.at(o+s)]);return a};var $n=function(e,t,a){var r=!1,n=null,s=null,i=null,o,u,f,l,c=[];for(e=Ze.rc2.expandKey(e,t),f=0;f<64;f++)c.push(e.getInt16Le());a?(o=function(v){for(f=0;f<4;f++)v[f]+=c[l]+(v[(f+3)%4]&v[(f+2)%4])+(~v[(f+3)%4]&v[(f+1)%4]),v[f]=wo(v[f],Zn[f]),l++},u=function(v){for(f=0;f<4;f++)v[f]+=c[v[(f+3)%4]&63]}):(o=function(v){for(f=3;f>=0;f--)v[f]=No(v[f],Zn[f]),v[f]-=c[l]+(v[(f+3)%4]&v[(f+2)%4])+(~v[(f+3)%4]&v[(f+1)%4]),l--},u=function(v){for(f=3;f>=0;f--)v[f]-=c[v[(f+3)%4]&63]});var g=function(v){var C=[];for(f=0;f<4;f++){var E=n.getInt16Le();i!==null&&(a?E^=i.getInt16Le():i.putInt16Le(E)),C.push(E&65535)}l=a?0:63;for(var T=0;T<v.length;T++)for(var I=0;I<v[T][0];I++)v[T][1](C);for(f=0;f<4;f++)i!==null&&(a?i.putInt16Le(C[f]):C[f]^=i.getInt16Le()),s.putInt16Le(C[f])},y=null;return y={start:function(v,C){v&&typeof v=="string"&&(v=Ze.util.createBuffer(v)),r=!1,n=Ze.util.createBuffer(),s=C||new Ze.util.createBuffer,i=v,y.output=s},update:function(v){for(r||n.putBuffer(v);n.length()>=8;)g([[5,o],[1,u],[6,o],[1,u],[5,o]])},finish:function(v){var C=!0;if(a)if(v)C=v(8,n,!a);else{var E=n.length()===8?8:8-n.length();n.fillWithByte(E,E)}if(C&&(r=!0,y.update()),!a&&(C=n.length()===0,C))if(v)C=v(8,s,!a);else{var T=s.length(),I=s.at(T-1);I>T?C=!1:s.truncate(I)}return C}},y};Ze.rc2.startEncrypting=function(e,t,a){var r=Ze.rc2.createEncryptionCipher(e,128);return r.start(t,a),r};Ze.rc2.createEncryptionCipher=function(e,t){return $n(e,t,!0)};Ze.rc2.startDecrypting=function(e,t,a){var r=Ze.rc2.createDecryptionCipher(e,128);return r.start(t,a),r};Ze.rc2.createDecryptionCipher=function(e,t){return $n(e,t,!1)}});var gr=J((Dl,oi)=>{var qr=re();ue();oi.exports=qr.jsbn=qr.jsbn||{};var St,Ro=0xdeadbeefcafe,ei=(Ro&16777215)==15715070;function D(e,t,a){this.data=[],e!=null&&(typeof e=="number"?this.fromNumber(e,t,a):t==null&&typeof e!="string"?this.fromString(e,256):this.fromString(e,t))}qr.jsbn.BigInteger=D;function fe(){return new D(null)}function Lo(e,t,a,r,n,s){for(;--s>=0;){var i=t*this.data[e++]+a.data[r]+n;n=Math.floor(i/67108864),a.data[r++]=i&67108863}return n}function ko(e,t,a,r,n,s){for(var i=t&32767,o=t>>15;--s>=0;){var u=this.data[e]&32767,f=this.data[e++]>>15,l=o*u+f*i;u=i*u+((l&32767)<<15)+a.data[r]+(n&1073741823),n=(u>>>30)+(l>>>15)+o*f+(n>>>30),a.data[r++]=u&1073741823}return n}function ti(e,t,a,r,n,s){for(var i=t&16383,o=t>>14;--s>=0;){var u=this.data[e]&16383,f=this.data[e++]>>14,l=o*u+f*i;u=i*u+((l&16383)<<14)+a.data[r]+n,n=(u>>28)+(l>>14)+o*f,a.data[r++]=u&268435455}return n}qr.util.isNodejs?(D.prototype.am=ti,St=28):ei&&navigator.appName=="Microsoft Internet Explorer"?(D.prototype.am=ko,St=30):ei&&navigator.appName!="Netscape"?(D.prototype.am=Lo,St=26):(D.prototype.am=ti,St=28);D.prototype.DB=St;D.prototype.DM=(1<<St)-1;D.prototype.DV=1<<St;var Na=52;D.prototype.FV=Math.pow(2,Na);D.prototype.F1=Na-St;D.prototype.F2=2*St-Na;var Do="0123456789abcdefghijklmnopqrstuvwxyz",Hr=new Array,Zt,tt;Zt=48;for(tt=0;tt<=9;++tt)Hr[Zt++]=tt;Zt=97;for(tt=10;tt<36;++tt)Hr[Zt++]=tt;Zt=65;for(tt=10;tt<36;++tt)Hr[Zt++]=tt;function ri(e){return Do.charAt(e)}function ai(e,t){var a=Hr[e.charCodeAt(t)];return a??-1}function Uo(e){for(var t=this.t-1;t>=0;--t)e.data[t]=this.data[t];e.t=this.t,e.s=this.s}function Po(e){this.t=1,this.s=e<0?-1:0,e>0?this.data[0]=e:e<-1?this.data[0]=e+this.DV:this.t=0}function _t(e){var t=fe();return t.fromInt(e),t}function Vo(e,t){var a;if(t==16)a=4;else if(t==8)a=3;else if(t==256)a=8;else if(t==2)a=1;else if(t==32)a=5;else if(t==4)a=2;else{this.fromRadix(e,t);return}this.t=0,this.s=0;for(var r=e.length,n=!1,s=0;--r>=0;){var i=a==8?e[r]&255:ai(e,r);if(i<0){e.charAt(r)=="-"&&(n=!0);continue}n=!1,s==0?this.data[this.t++]=i:s+a>this.DB?(this.data[this.t-1]|=(i&(1<<this.DB-s)-1)<<s,this.data[this.t++]=i>>this.DB-s):this.data[this.t-1]|=i<<s,s+=a,s>=this.DB&&(s-=this.DB)}a==8&&(e[0]&128)!=0&&(this.s=-1,s>0&&(this.data[this.t-1]|=(1<<this.DB-s)-1<<s)),this.clamp(),n&&D.ZERO.subTo(this,this)}function Oo(){for(var e=this.s&this.DM;this.t>0&&this.data[this.t-1]==e;)--this.t}function Ko(e){if(this.s<0)return"-"+this.negate().toString(e);var t;if(e==16)t=4;else if(e==8)t=3;else if(e==2)t=1;else if(e==32)t=5;else if(e==4)t=2;else return this.toRadix(e);var a=(1<<t)-1,r,n=!1,s="",i=this.t,o=this.DB-i*this.DB%t;if(i-- >0)for(o<this.DB&&(r=this.data[i]>>o)>0&&(n=!0,s=ri(r));i>=0;)o<t?(r=(this.data[i]&(1<<o)-1)<<t-o,r|=this.data[--i]>>(o+=this.DB-t)):(r=this.data[i]>>(o-=t)&a,o<=0&&(o+=this.DB,--i)),r>0&&(n=!0),n&&(s+=ri(r));return n?s:"0"}function Fo(){var e=fe();return D.ZERO.subTo(this,e),e}function Mo(){return this.s<0?this.negate():this}function qo(e){var t=this.s-e.s;if(t!=0)return t;var a=this.t;if(t=a-e.t,t!=0)return this.s<0?-t:t;for(;--a>=0;)if((t=this.data[a]-e.data[a])!=0)return t;return 0}function Gr(e){var t=1,a;return(a=e>>>16)!=0&&(e=a,t+=16),(a=e>>8)!=0&&(e=a,t+=8),(a=e>>4)!=0&&(e=a,t+=4),(a=e>>2)!=0&&(e=a,t+=2),(a=e>>1)!=0&&(e=a,t+=1),t}function Ho(){return this.t<=0?0:this.DB*(this.t-1)+Gr(this.data[this.t-1]^this.s&this.DM)}function Go(e,t){var a;for(a=this.t-1;a>=0;--a)t.data[a+e]=this.data[a];for(a=e-1;a>=0;--a)t.data[a]=0;t.t=this.t+e,t.s=this.s}function Qo(e,t){for(var a=e;a<this.t;++a)t.data[a-e]=this.data[a];t.t=Math.max(this.t-e,0),t.s=this.s}function zo(e,t){var a=e%this.DB,r=this.DB-a,n=(1<<r)-1,s=Math.floor(e/this.DB),i=this.s<<a&this.DM,o;for(o=this.t-1;o>=0;--o)t.data[o+s+1]=this.data[o]>>r|i,i=(this.data[o]&n)<<a;for(o=s-1;o>=0;--o)t.data[o]=0;t.data[s]=i,t.t=this.t+s+1,t.s=this.s,t.clamp()}function Yo(e,t){t.s=this.s;var a=Math.floor(e/this.DB);if(a>=this.t){t.t=0;return}var r=e%this.DB,n=this.DB-r,s=(1<<r)-1;t.data[0]=this.data[a]>>r;for(var i=a+1;i<this.t;++i)t.data[i-a-1]|=(this.data[i]&s)<<n,t.data[i-a]=this.data[i]>>r;r>0&&(t.data[this.t-a-1]|=(this.s&s)<<n),t.t=this.t-a,t.clamp()}function Xo(e,t){for(var a=0,r=0,n=Math.min(e.t,this.t);a<n;)r+=this.data[a]-e.data[a],t.data[a++]=r&this.DM,r>>=this.DB;if(e.t<this.t){for(r-=e.s;a<this.t;)r+=this.data[a],t.data[a++]=r&this.DM,r>>=this.DB;r+=this.s}else{for(r+=this.s;a<e.t;)r-=e.data[a],t.data[a++]=r&this.DM,r>>=this.DB;r-=e.s}t.s=r<0?-1:0,r<-1?t.data[a++]=this.DV+r:r>0&&(t.data[a++]=r),t.t=a,t.clamp()}function Wo(e,t){var a=this.abs(),r=e.abs(),n=a.t;for(t.t=n+r.t;--n>=0;)t.data[n]=0;for(n=0;n<r.t;++n)t.data[n+a.t]=a.am(0,r.data[n],t,n,0,a.t);t.s=0,t.clamp(),this.s!=e.s&&D.ZERO.subTo(t,t)}function jo(e){for(var t=this.abs(),a=e.t=2*t.t;--a>=0;)e.data[a]=0;for(a=0;a<t.t-1;++a){var r=t.am(a,t.data[a],e,2*a,0,1);(e.data[a+t.t]+=t.am(a+1,2*t.data[a],e,2*a+1,r,t.t-a-1))>=t.DV&&(e.data[a+t.t]-=t.DV,e.data[a+t.t+1]=1)}e.t>0&&(e.data[e.t-1]+=t.am(a,t.data[a],e,2*a,0,1)),e.s=0,e.clamp()}function Zo(e,t,a){var r=e.abs();if(!(r.t<=0)){var n=this.abs();if(n.t<r.t){t?.fromInt(0),a!=null&&this.copyTo(a);return}a==null&&(a=fe());var s=fe(),i=this.s,o=e.s,u=this.DB-Gr(r.data[r.t-1]);u>0?(r.lShiftTo(u,s),n.lShiftTo(u,a)):(r.copyTo(s),n.copyTo(a));var f=s.t,l=s.data[f-1];if(l!=0){var c=l*(1<<this.F1)+(f>1?s.data[f-2]>>this.F2:0),g=this.FV/c,y=(1<<this.F1)/c,v=1<<this.F2,C=a.t,E=C-f,T=t??fe();for(s.dlShiftTo(E,T),a.compareTo(T)>=0&&(a.data[a.t++]=1,a.subTo(T,a)),D.ONE.dlShiftTo(f,T),T.subTo(s,s);s.t<f;)s.data[s.t++]=0;for(;--E>=0;){var I=a.data[--C]==l?this.DM:Math.floor(a.data[C]*g+(a.data[C-1]+v)*y);if((a.data[C]+=s.am(0,I,a,E,0,f))<I)for(s.dlShiftTo(E,T),a.subTo(T,a);a.data[C]<--I;)a.subTo(T,a)}t!=null&&(a.drShiftTo(f,t),i!=o&&D.ZERO.subTo(t,t)),a.t=f,a.clamp(),u>0&&a.rShiftTo(u,a),i<0&&D.ZERO.subTo(a,a)}}}function $o(e){var t=fe();return this.abs().divRemTo(e,null,t),this.s<0&&t.compareTo(D.ZERO)>0&&e.subTo(t,t),t}function Ft(e){this.m=e}function Jo(e){return e.s<0||e.compareTo(this.m)>=0?e.mod(this.m):e}function e0(e){return e}function t0(e){e.divRemTo(this.m,null,e)}function r0(e,t,a){e.multiplyTo(t,a),this.reduce(a)}function a0(e,t){e.squareTo(t),this.reduce(t)}Ft.prototype.convert=Jo;Ft.prototype.revert=e0;Ft.prototype.reduce=t0;Ft.prototype.mulTo=r0;Ft.prototype.sqrTo=a0;function n0(){if(this.t<1)return 0;var e=this.data[0];if((e&1)==0)return 0;var t=e&3;return t=t*(2-(e&15)*t)&15,t=t*(2-(e&255)*t)&255,t=t*(2-((e&65535)*t&65535))&65535,t=t*(2-e*t%this.DV)%this.DV,t>0?this.DV-t:-t}function Mt(e){this.m=e,this.mp=e.invDigit(),this.mpl=this.mp&32767,this.mph=this.mp>>15,this.um=(1<<e.DB-15)-1,this.mt2=2*e.t}function i0(e){var t=fe();return e.abs().dlShiftTo(this.m.t,t),t.divRemTo(this.m,null,t),e.s<0&&t.compareTo(D.ZERO)>0&&this.m.subTo(t,t),t}function s0(e){var t=fe();return e.copyTo(t),this.reduce(t),t}function o0(e){for(;e.t<=this.mt2;)e.data[e.t++]=0;for(var t=0;t<this.m.t;++t){var a=e.data[t]&32767,r=a*this.mpl+((a*this.mph+(e.data[t]>>15)*this.mpl&this.um)<<15)&e.DM;for(a=t+this.m.t,e.data[a]+=this.m.am(0,r,e,t,0,this.m.t);e.data[a]>=e.DV;)e.data[a]-=e.DV,e.data[++a]++}e.clamp(),e.drShiftTo(this.m.t,e),e.compareTo(this.m)>=0&&e.subTo(this.m,e)}function u0(e,t){e.squareTo(t),this.reduce(t)}function f0(e,t,a){e.multiplyTo(t,a),this.reduce(a)}Mt.prototype.convert=i0;Mt.prototype.revert=s0;Mt.prototype.reduce=o0;Mt.prototype.mulTo=f0;Mt.prototype.sqrTo=u0;function l0(){return(this.t>0?this.data[0]&1:this.s)==0}function c0(e,t){if(e>4294967295||e<1)return D.ONE;var a=fe(),r=fe(),n=t.convert(this),s=Gr(e)-1;for(n.copyTo(a);--s>=0;)if(t.sqrTo(a,r),(e&1<<s)>0)t.mulTo(r,n,a);else{var i=a;a=r,r=i}return t.revert(a)}function h0(e,t){var a;return e<256||t.isEven()?a=new Ft(t):a=new Mt(t),this.exp(e,a)}D.prototype.copyTo=Uo;D.prototype.fromInt=Po;D.prototype.fromString=Vo;D.prototype.clamp=Oo;D.prototype.dlShiftTo=Go;D.prototype.drShiftTo=Qo;D.prototype.lShiftTo=zo;D.prototype.rShiftTo=Yo;D.prototype.subTo=Xo;D.prototype.multiplyTo=Wo;D.prototype.squareTo=jo;D.prototype.divRemTo=Zo;D.prototype.invDigit=n0;D.prototype.isEven=l0;D.prototype.exp=c0;D.prototype.toString=Ko;D.prototype.negate=Fo;D.prototype.abs=Mo;D.prototype.compareTo=qo;D.prototype.bitLength=Ho;D.prototype.mod=$o;D.prototype.modPowInt=h0;D.ZERO=_t(0);D.ONE=_t(1);function d0(){var e=fe();return this.copyTo(e),e}function p0(){if(this.s<0){if(this.t==1)return this.data[0]-this.DV;if(this.t==0)return-1}else{if(this.t==1)return this.data[0];if(this.t==0)return 0}return(this.data[1]&(1<<32-this.DB)-1)<<this.DB|this.data[0]}function g0(){return this.t==0?this.s:this.data[0]<<24>>24}function v0(){return this.t==0?this.s:this.data[0]<<16>>16}function y0(e){return Math.floor(Math.LN2*this.DB/Math.log(e))}function C0(){return this.s<0?-1:this.t<=0||this.t==1&&this.data[0]<=0?0:1}function m0(e){if(e==null&&(e=10),this.signum()==0||e<2||e>36)return"0";var t=this.chunkSize(e),a=Math.pow(e,t),r=_t(a),n=fe(),s=fe(),i="";for(this.divRemTo(r,n,s);n.signum()>0;)i=(a+s.intValue()).toString(e).substr(1)+i,n.divRemTo(r,n,s);return s.intValue().toString(e)+i}function x0(e,t){this.fromInt(0),t==null&&(t=10);for(var a=this.chunkSize(t),r=Math.pow(t,a),n=!1,s=0,i=0,o=0;o<e.length;++o){var u=ai(e,o);if(u<0){e.charAt(o)=="-"&&this.signum()==0&&(n=!0);continue}i=t*i+u,++s>=a&&(this.dMultiply(r),this.dAddOffset(i,0),s=0,i=0)}s>0&&(this.dMultiply(Math.pow(t,s)),this.dAddOffset(i,0)),n&&D.ZERO.subTo(this,this)}function E0(e,t,a){if(typeof t=="number")if(e<2)this.fromInt(1);else for(this.fromNumber(e,a),this.testBit(e-1)||this.bitwiseTo(D.ONE.shiftLeft(e-1),Ra,this),this.isEven()&&this.dAddOffset(1,0);!this.isProbablePrime(t);)this.dAddOffset(2,0),this.bitLength()>e&&this.subTo(D.ONE.shiftLeft(e-1),this);else{var r=new Array,n=e&7;r.length=(e>>3)+1,t.nextBytes(r),n>0?r[0]&=(1<<n)-1:r[0]=0,this.fromString(r,256)}}function S0(){var e=this.t,t=new Array;t[0]=this.s;var a=this.DB-e*this.DB%8,r,n=0;if(e-- >0)for(a<this.DB&&(r=this.data[e]>>a)!=(this.s&this.DM)>>a&&(t[n++]=r|this.s<<this.DB-a);e>=0;)a<8?(r=(this.data[e]&(1<<a)-1)<<8-a,r|=this.data[--e]>>(a+=this.DB-8)):(r=this.data[e]>>(a-=8)&255,a<=0&&(a+=this.DB,--e)),(r&128)!=0&&(r|=-256),n==0&&(this.s&128)!=(r&128)&&++n,(n>0||r!=this.s)&&(t[n++]=r);return t}function T0(e){return this.compareTo(e)==0}function A0(e){return this.compareTo(e)<0?this:e}function I0(e){return this.compareTo(e)>0?this:e}function B0(e,t,a){var r,n,s=Math.min(e.t,this.t);for(r=0;r<s;++r)a.data[r]=t(this.data[r],e.data[r]);if(e.t<this.t){for(n=e.s&this.DM,r=s;r<this.t;++r)a.data[r]=t(this.data[r],n);a.t=this.t}else{for(n=this.s&this.DM,r=s;r<e.t;++r)a.data[r]=t(n,e.data[r]);a.t=e.t}a.s=t(this.s,e.s),a.clamp()}function b0(e,t){return e&t}function _0(e){var t=fe();return this.bitwiseTo(e,b0,t),t}function Ra(e,t){return e|t}function w0(e){var t=fe();return this.bitwiseTo(e,Ra,t),t}function ni(e,t){return e^t}function N0(e){var t=fe();return this.bitwiseTo(e,ni,t),t}function ii(e,t){return e&~t}function R0(e){var t=fe();return this.bitwiseTo(e,ii,t),t}function L0(){for(var e=fe(),t=0;t<this.t;++t)e.data[t]=this.DM&~this.data[t];return e.t=this.t,e.s=~this.s,e}function k0(e){var t=fe();return e<0?this.rShiftTo(-e,t):this.lShiftTo(e,t),t}function D0(e){var t=fe();return e<0?this.lShiftTo(-e,t):this.rShiftTo(e,t),t}function U0(e){if(e==0)return-1;var t=0;return(e&65535)==0&&(e>>=16,t+=16),(e&255)==0&&(e>>=8,t+=8),(e&15)==0&&(e>>=4,t+=4),(e&3)==0&&(e>>=2,t+=2),(e&1)==0&&++t,t}function P0(){for(var e=0;e<this.t;++e)if(this.data[e]!=0)return e*this.DB+U0(this.data[e]);return this.s<0?this.t*this.DB:-1}function V0(e){for(var t=0;e!=0;)e&=e-1,++t;return t}function O0(){for(var e=0,t=this.s&this.DM,a=0;a<this.t;++a)e+=V0(this.data[a]^t);return e}function K0(e){var t=Math.floor(e/this.DB);return t>=this.t?this.s!=0:(this.data[t]&1<<e%this.DB)!=0}function F0(e,t){var a=D.ONE.shiftLeft(e);return this.bitwiseTo(a,t,a),a}function M0(e){return this.changeBit(e,Ra)}function q0(e){return this.changeBit(e,ii)}function H0(e){return this.changeBit(e,ni)}function G0(e,t){for(var a=0,r=0,n=Math.min(e.t,this.t);a<n;)r+=this.data[a]+e.data[a],t.data[a++]=r&this.DM,r>>=this.DB;if(e.t<this.t){for(r+=e.s;a<this.t;)r+=this.data[a],t.data[a++]=r&this.DM,r>>=this.DB;r+=this.s}else{for(r+=this.s;a<e.t;)r+=e.data[a],t.data[a++]=r&this.DM,r>>=this.DB;r+=e.s}t.s=r<0?-1:0,r>0?t.data[a++]=r:r<-1&&(t.data[a++]=this.DV+r),t.t=a,t.clamp()}function Q0(e){var t=fe();return this.addTo(e,t),t}function z0(e){var t=fe();return this.subTo(e,t),t}function Y0(e){var t=fe();return this.multiplyTo(e,t),t}function X0(){var e=fe();return this.squareTo(e),e}function W0(e){var t=fe();return this.divRemTo(e,t,null),t}function j0(e){var t=fe();return this.divRemTo(e,null,t),t}function Z0(e){var t=fe(),a=fe();return this.divRemTo(e,t,a),new Array(t,a)}function $0(e){this.data[this.t]=this.am(0,e-1,this,0,0,this.t),++this.t,this.clamp()}function J0(e,t){if(e!=0){for(;this.t<=t;)this.data[this.t++]=0;for(this.data[t]+=e;this.data[t]>=this.DV;)this.data[t]-=this.DV,++t>=this.t&&(this.data[this.t++]=0),++this.data[t]}}function pr(){}function si(e){return e}function eu(e,t,a){e.multiplyTo(t,a)}function tu(e,t){e.squareTo(t)}pr.prototype.convert=si;pr.prototype.revert=si;pr.prototype.mulTo=eu;pr.prototype.sqrTo=tu;function ru(e){return this.exp(e,new pr)}function au(e,t,a){var r=Math.min(this.t+e.t,t);for(a.s=0,a.t=r;r>0;)a.data[--r]=0;var n;for(n=a.t-this.t;r<n;++r)a.data[r+this.t]=this.am(0,e.data[r],a,r,0,this.t);for(n=Math.min(e.t,t);r<n;++r)this.am(0,e.data[r],a,r,0,t-r);a.clamp()}function nu(e,t,a){--t;var r=a.t=this.t+e.t-t;for(a.s=0;--r>=0;)a.data[r]=0;for(r=Math.max(t-this.t,0);r<e.t;++r)a.data[this.t+r-t]=this.am(t-r,e.data[r],a,0,0,this.t+r-t);a.clamp(),a.drShiftTo(1,a)}function $t(e){this.r2=fe(),this.q3=fe(),D.ONE.dlShiftTo(2*e.t,this.r2),this.mu=this.r2.divide(e),this.m=e}function iu(e){if(e.s<0||e.t>2*this.m.t)return e.mod(this.m);if(e.compareTo(this.m)<0)return e;var t=fe();return e.copyTo(t),this.reduce(t),t}function su(e){return e}function ou(e){for(e.drShiftTo(this.m.t-1,this.r2),e.t>this.m.t+1&&(e.t=this.m.t+1,e.clamp()),this.mu.multiplyUpperTo(this.r2,this.m.t+1,this.q3),this.m.multiplyLowerTo(this.q3,this.m.t+1,this.r2);e.compareTo(this.r2)<0;)e.dAddOffset(1,this.m.t+1);for(e.subTo(this.r2,e);e.compareTo(this.m)>=0;)e.subTo(this.m,e)}function uu(e,t){e.squareTo(t),this.reduce(t)}function fu(e,t,a){e.multiplyTo(t,a),this.reduce(a)}$t.prototype.convert=iu;$t.prototype.revert=su;$t.prototype.reduce=ou;$t.prototype.mulTo=fu;$t.prototype.sqrTo=uu;function lu(e,t){var a=e.bitLength(),r,n=_t(1),s;if(a<=0)return n;a<18?r=1:a<48?r=3:a<144?r=4:a<768?r=5:r=6,a<8?s=new Ft(t):t.isEven()?s=new $t(t):s=new Mt(t);var i=new Array,o=3,u=r-1,f=(1<<r)-1;if(i[1]=s.convert(this),r>1){var l=fe();for(s.sqrTo(i[1],l);o<=f;)i[o]=fe(),s.mulTo(l,i[o-2],i[o]),o+=2}var c=e.t-1,g,y=!0,v=fe(),C;for(a=Gr(e.data[c])-1;c>=0;){for(a>=u?g=e.data[c]>>a-u&f:(g=(e.data[c]&(1<<a+1)-1)<<u-a,c>0&&(g|=e.data[c-1]>>this.DB+a-u)),o=r;(g&1)==0;)g>>=1,--o;if((a-=o)<0&&(a+=this.DB,--c),y)i[g].copyTo(n),y=!1;else{for(;o>1;)s.sqrTo(n,v),s.sqrTo(v,n),o-=2;o>0?s.sqrTo(n,v):(C=n,n=v,v=C),s.mulTo(v,i[g],n)}for(;c>=0&&(e.data[c]&1<<a)==0;)s.sqrTo(n,v),C=n,n=v,v=C,--a<0&&(a=this.DB-1,--c)}return s.revert(n)}function cu(e){var t=this.s<0?this.negate():this.clone(),a=e.s<0?e.negate():e.clone();if(t.compareTo(a)<0){var r=t;t=a,a=r}var n=t.getLowestSetBit(),s=a.getLowestSetBit();if(s<0)return t;for(n<s&&(s=n),s>0&&(t.rShiftTo(s,t),a.rShiftTo(s,a));t.signum()>0;)(n=t.getLowestSetBit())>0&&t.rShiftTo(n,t),(n=a.getLowestSetBit())>0&&a.rShiftTo(n,a),t.compareTo(a)>=0?(t.subTo(a,t),t.rShiftTo(1,t)):(a.subTo(t,a),a.rShiftTo(1,a));return s>0&&a.lShiftTo(s,a),a}function hu(e){if(e<=0)return 0;var t=this.DV%e,a=this.s<0?e-1:0;if(this.t>0)if(t==0)a=this.data[0]%e;else for(var r=this.t-1;r>=0;--r)a=(t*a+this.data[r])%e;return a}function du(e){if(this.signum()<=0||e.signum()<=0)return D.ZERO;var t=e.isEven();if(this.isEven()&&t||e.signum()==0)return D.ZERO;for(var a=e.clone(),r=this.clone(),n=_t(1),s=_t(0),i=_t(0),o=_t(1);a.signum()!=0;){for(;a.isEven();)a.rShiftTo(1,a),t?((!n.isEven()||!s.isEven())&&(n.addTo(this,n),s.subTo(e,s)),n.rShiftTo(1,n)):s.isEven()||s.subTo(e,s),s.rShiftTo(1,s);for(;r.isEven();)r.rShiftTo(1,r),t?((!i.isEven()||!o.isEven())&&(i.addTo(this,i),o.subTo(e,o)),i.rShiftTo(1,i)):o.isEven()||o.subTo(e,o),o.rShiftTo(1,o);a.compareTo(r)>=0?(a.subTo(r,a),t&&n.subTo(i,n),s.subTo(o,s)):(r.subTo(a,r),t&&i.subTo(n,i),o.subTo(s,o))}if(r.compareTo(D.ONE)!=0)return D.ZERO;if(o.compareTo(e)>=0)return o.subtract(e);if(o.signum()<0)o.addTo(e,o);else return o;return o.signum()<0?o.add(e):o}var ft=[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97,101,103,107,109,113,127,131,137,139,149,151,157,163,167,173,179,181,191,193,197,199,211,223,227,229,233,239,241,251,257,263,269,271,277,281,283,293,307,311,313,317,331,337,347,349,353,359,367,373,379,383,389,397,401,409,419,421,431,433,439,443,449,457,461,463,467,479,487,491,499,503,509,521,523,541,547,557,563,569,571,577,587,593,599,601,607,613,617,619,631,641,643,647,653,659,661,673,677,683,691,701,709,719,727,733,739,743,751,757,761,769,773,787,797,809,811,821,823,827,829,839,853,857,859,863,877,881,883,887,907,911,919,929,937,941,947,953,967,971,977,983,991,997],pu=(1<<26)/ft[ft.length-1];function gu(e){var t,a=this.abs();if(a.t==1&&a.data[0]<=ft[ft.length-1]){for(t=0;t<ft.length;++t)if(a.data[0]==ft[t])return!0;return!1}if(a.isEven())return!1;for(t=1;t<ft.length;){for(var r=ft[t],n=t+1;n<ft.length&&r<pu;)r*=ft[n++];for(r=a.modInt(r);t<n;)if(r%ft[t++]==0)return!1}return a.millerRabin(e)}function vu(e){var t=this.subtract(D.ONE),a=t.getLowestSetBit();if(a<=0)return!1;for(var r=t.shiftRight(a),n=yu(),s,i=0;i<e;++i){do s=new D(this.bitLength(),n);while(s.compareTo(D.ONE)<=0||s.compareTo(t)>=0);var o=s.modPow(r,this);if(o.compareTo(D.ONE)!=0&&o.compareTo(t)!=0){for(var u=1;u++<a&&o.compareTo(t)!=0;)if(o=o.modPowInt(2,this),o.compareTo(D.ONE)==0)return!1;if(o.compareTo(t)!=0)return!1}}return!0}function yu(){return{nextBytes:function(e){for(var t=0;t<e.length;++t)e[t]=Math.floor(Math.random()*256)}}}D.prototype.chunkSize=y0;D.prototype.toRadix=m0;D.prototype.fromRadix=x0;D.prototype.fromNumber=E0;D.prototype.bitwiseTo=B0;D.prototype.changeBit=F0;D.prototype.addTo=G0;D.prototype.dMultiply=$0;D.prototype.dAddOffset=J0;D.prototype.multiplyLowerTo=au;D.prototype.multiplyUpperTo=nu;D.prototype.modInt=hu;D.prototype.millerRabin=vu;D.prototype.clone=d0;D.prototype.intValue=p0;D.prototype.byteValue=g0;D.prototype.shortValue=v0;D.prototype.signum=C0;D.prototype.toByteArray=S0;D.prototype.equals=T0;D.prototype.min=A0;D.prototype.max=I0;D.prototype.and=_0;D.prototype.or=w0;D.prototype.xor=N0;D.prototype.andNot=R0;D.prototype.not=L0;D.prototype.shiftLeft=k0;D.prototype.shiftRight=D0;D.prototype.getLowestSetBit=P0;D.prototype.bitCount=O0;D.prototype.testBit=K0;D.prototype.setBit=M0;D.prototype.clearBit=q0;D.prototype.flipBit=H0;D.prototype.add=Q0;D.prototype.subtract=z0;D.prototype.multiply=Y0;D.prototype.divide=W0;D.prototype.remainder=j0;D.prototype.divideAndRemainder=Z0;D.prototype.modPow=lu;D.prototype.modInverse=du;D.prototype.pow=ru;D.prototype.gcd=cu;D.prototype.isProbablePrime=gu;D.prototype.square=X0});var Jt=J((Ul,ci)=>{var gt=re();lt();ue();var fi=ci.exports=gt.sha1=gt.sha1||{};gt.md.sha1=gt.md.algorithms.sha1=fi;fi.create=function(){li||Cu();var e=null,t=gt.util.createBuffer(),a=new Array(80),r={algorithm:"sha1",blockLength:64,digestLength:20,messageLength:0,fullMessageLength:null,messageLengthSize:8};return r.start=function(){r.messageLength=0,r.fullMessageLength=r.messageLength64=[];for(var n=r.messageLengthSize/4,s=0;s<n;++s)r.fullMessageLength.push(0);return t=gt.util.createBuffer(),e={h0:1732584193,h1:4023233417,h2:2562383102,h3:271733878,h4:3285377520},r},r.start(),r.update=function(n,s){s==="utf8"&&(n=gt.util.encodeUtf8(n));var i=n.length;r.messageLength+=i,i=[i/4294967296>>>0,i>>>0];for(var o=r.fullMessageLength.length-1;o>=0;--o)r.fullMessageLength[o]+=i[1],i[1]=i[0]+(r.fullMessageLength[o]/4294967296>>>0),r.fullMessageLength[o]=r.fullMessageLength[o]>>>0,i[0]=i[1]/4294967296>>>0;return t.putBytes(n),ui(e,a,t),(t.read>2048||t.length()===0)&&t.compact(),r},r.digest=function(){var n=gt.util.createBuffer();n.putBytes(t.bytes());var s=r.fullMessageLength[r.fullMessageLength.length-1]+r.messageLengthSize,i=s&r.blockLength-1;n.putBytes(La.substr(0,r.blockLength-i));for(var o,u,f=r.fullMessageLength[0]*8,l=0;l<r.fullMessageLength.length-1;++l)o=r.fullMessageLength[l+1]*8,u=o/4294967296>>>0,f+=u,n.putInt32(f>>>0),f=o>>>0;n.putInt32(f);var c={h0:e.h0,h1:e.h1,h2:e.h2,h3:e.h3,h4:e.h4};ui(c,a,n);var g=gt.util.createBuffer();return g.putInt32(c.h0),g.putInt32(c.h1),g.putInt32(c.h2),g.putInt32(c.h3),g.putInt32(c.h4),g},r};var La=null,li=!1;function Cu(){La="\\x80",La+=gt.util.fillString("\\0",64),li=!0}function ui(e,t,a){for(var r,n,s,i,o,u,f,l,c=a.length();c>=64;){for(n=e.h0,s=e.h1,i=e.h2,o=e.h3,u=e.h4,l=0;l<16;++l)r=a.getInt32(),t[l]=r,f=o^s&(i^o),r=(n<<5|n>>>27)+f+u+1518500249+r,u=o,o=i,i=(s<<30|s>>>2)>>>0,s=n,n=r;for(;l<20;++l)r=t[l-3]^t[l-8]^t[l-14]^t[l-16],r=r<<1|r>>>31,t[l]=r,f=o^s&(i^o),r=(n<<5|n>>>27)+f+u+1518500249+r,u=o,o=i,i=(s<<30|s>>>2)>>>0,s=n,n=r;for(;l<32;++l)r=t[l-3]^t[l-8]^t[l-14]^t[l-16],r=r<<1|r>>>31,t[l]=r,f=s^i^o,r=(n<<5|n>>>27)+f+u+1859775393+r,u=o,o=i,i=(s<<30|s>>>2)>>>0,s=n,n=r;for(;l<40;++l)r=t[l-6]^t[l-16]^t[l-28]^t[l-32],r=r<<2|r>>>30,t[l]=r,f=s^i^o,r=(n<<5|n>>>27)+f+u+1859775393+r,u=o,o=i,i=(s<<30|s>>>2)>>>0,s=n,n=r;for(;l<60;++l)r=t[l-6]^t[l-16]^t[l-28]^t[l-32],r=r<<2|r>>>30,t[l]=r,f=s&i|o&(s^i),r=(n<<5|n>>>27)+f+u+2400959708+r,u=o,o=i,i=(s<<30|s>>>2)>>>0,s=n,n=r;for(;l<80;++l)r=t[l-6]^t[l-16]^t[l-28]^t[l-32],r=r<<2|r>>>30,t[l]=r,f=s^i^o,r=(n<<5|n>>>27)+f+u+3395469782+r,u=o,o=i,i=(s<<30|s>>>2)>>>0,s=n,n=r;e.h0=e.h0+n|0,e.h1=e.h1+s|0,e.h2=e.h2+i|0,e.h3=e.h3+o|0,e.h4=e.h4+u|0,c-=64}}});var ka=J((Pl,di)=>{var vt=re();ue();et();Jt();var hi=di.exports=vt.pkcs1=vt.pkcs1||{};hi.encode_rsa_oaep=function(e,t,a){var r,n,s,i;typeof a=="string"?(r=a,n=arguments[3]||void 0,s=arguments[4]||void 0):a&&(r=a.label||void 0,n=a.seed||void 0,s=a.md||void 0,a.mgf1&&a.mgf1.md&&(i=a.mgf1.md)),s?s.start():s=vt.md.sha1.create(),i||(i=s);var o=Math.ceil(e.n.bitLength()/8),u=o-2*s.digestLength-2;if(t.length>u){var f=new Error("RSAES-OAEP input message length is too long.");throw f.length=t.length,f.maxLength=u,f}r||(r=""),s.update(r,"raw");for(var l=s.digest(),c="",g=u-t.length,y=0;y<g;y++)c+="\\0";var v=l.getBytes()+c+""+t;if(!n)n=vt.random.getBytes(s.digestLength);else if(n.length!==s.digestLength){var f=new Error("Invalid RSAES-OAEP seed. The seed length must match the digest length.");throw f.seedLength=n.length,f.digestLength=s.digestLength,f}var C=Qr(n,o-s.digestLength-1,i),E=vt.util.xorBytes(v,C,v.length),T=Qr(E,s.digestLength,i),I=vt.util.xorBytes(n,T,n.length);return"\\0"+I+E};hi.decode_rsa_oaep=function(e,t,a){var r,n,s;typeof a=="string"?(r=a,n=arguments[3]||void 0):a&&(r=a.label||void 0,n=a.md||void 0,a.mgf1&&a.mgf1.md&&(s=a.mgf1.md));var i=Math.ceil(e.n.bitLength()/8);if(t.length!==i){var E=new Error("RSAES-OAEP encoded message length is invalid.");throw E.length=t.length,E.expectedLength=i,E}if(n===void 0?n=vt.md.sha1.create():n.start(),s||(s=n),i<2*n.digestLength+2)throw new Error("RSAES-OAEP key is too short for the hash function.");r||(r=""),n.update(r,"raw");for(var o=n.digest().getBytes(),u=t.charAt(0),f=t.substring(1,n.digestLength+1),l=t.substring(1+n.digestLength),c=Qr(l,n.digestLength,s),g=vt.util.xorBytes(f,c,f.length),y=Qr(g,i-n.digestLength-1,s),v=vt.util.xorBytes(l,y,l.length),C=v.substring(0,n.digestLength),E=u!=="\\0",T=0;T<n.digestLength;++T)E|=o.charAt(T)!==C.charAt(T);for(var I=1,L=n.digestLength,F=n.digestLength;F<v.length;F++){var U=v.charCodeAt(F),K=U&1^1,B=I?65534:0;E|=U&B,I=I&K,L+=I}if(E||v.charCodeAt(L)!==1)throw new Error("Invalid RSAES-OAEP padding.");return v.substring(L+1)};function Qr(e,t,a){a||(a=vt.md.sha1.create());for(var r="",n=Math.ceil(t/a.digestLength),s=0;s<n;++s){var i=String.fromCharCode(s>>24&255,s>>16&255,s>>8&255,s&255);a.start(),a.update(e+i),r+=a.digest().getBytes()}return r.substring(0,t)}});var Ua=J((Vl,Da)=>{var wt=re();ue();gr();et();(function(){if(wt.prime){Da.exports=wt.prime;return}var e=Da.exports=wt.prime=wt.prime||{},t=wt.jsbn.BigInteger,a=[6,4,2,4,2,4,6,2],r=new t(null);r.fromInt(30);var n=function(c,g){return c|g};e.generateProbablePrime=function(c,g,y){typeof g=="function"&&(y=g,g={}),g=g||{};var v=g.algorithm||"PRIMEINC";typeof v=="string"&&(v={name:v}),v.options=v.options||{};var C=g.prng||wt.random,E={nextBytes:function(T){for(var I=C.getBytesSync(T.length),L=0;L<T.length;++L)T[L]=I.charCodeAt(L)}};if(v.name==="PRIMEINC")return s(c,E,v.options,y);throw new Error("Invalid prime generation algorithm: "+v.name)};function s(c,g,y,v){return"workers"in y?u(c,g,y,v):i(c,g,y,v)}function i(c,g,y,v){var C=f(c,g),E=0,T=l(C.bitLength());"millerRabinTests"in y&&(T=y.millerRabinTests);var I=10;"maxBlockTime"in y&&(I=y.maxBlockTime),o(C,c,g,E,T,I,v)}function o(c,g,y,v,C,E,T){var I=+new Date;do{if(c.bitLength()>g&&(c=f(g,y)),c.isProbablePrime(C))return T(null,c);c.dAddOffset(a[v++%8],0)}while(E<0||+new Date-I<E);wt.util.setImmediate(function(){o(c,g,y,v,C,E,T)})}function u(c,g,y,v){if(typeof Worker>"u")return i(c,g,y,v);var C=f(c,g),E=y.workers,T=y.workLoad||100,I=T*30/8,L=y.workerScript||"forge/prime.worker.js";if(E===-1)return wt.util.estimateCores(function(U,K){U&&(K=2),E=K-1,F()});F();function F(){E=Math.max(1,E);for(var U=[],K=0;K<E;++K)U[K]=new Worker(L);for(var B=E,K=0;K<E;++K)U[K].addEventListener("message",b);var _=!1;function b(N){if(!_){--B;var w=N.data;if(w.found){for(var k=0;k<U.length;++k)U[k].terminate();return _=!0,v(null,new t(w.prime,16))}C.bitLength()>c&&(C=f(c,g));var G=C.toString(16);N.target.postMessage({hex:G,workLoad:T}),C.dAddOffset(I,0)}}}}function f(c,g){var y=new t(c,g),v=c-1;return y.testBit(v)||y.bitwiseTo(t.ONE.shiftLeft(v),n,y),y.dAddOffset(31-y.mod(r).byteValue(),0),y}function l(c){return c<=100?27:c<=150?18:c<=200?15:c<=250?12:c<=300?9:c<=350?8:c<=400?7:c<=500?6:c<=600?5:c<=800?4:c<=1250?3:2}})()});var vr=J((Ol,Ei)=>{var j=re();ut();gr();bt();ka();Ua();et();ue();typeof le>"u"&&(le=j.jsbn.BigInteger);var le,Pa=j.util.isNodejs?Kr():null,A=j.asn1,rt=j.util;j.pki=j.pki||{};Ei.exports=j.pki.rsa=j.rsa=j.rsa||{};var ee=j.pki,mu=[6,4,2,4,2,4,6,2],xu={name:"PrivateKeyInfo",tagClass:A.Class.UNIVERSAL,type:A.Type.SEQUENCE,constructed:!0,value:[{name:"PrivateKeyInfo.version",tagClass:A.Class.UNIVERSAL,type:A.Type.INTEGER,constructed:!1,capture:"privateKeyVersion"},{name:"PrivateKeyInfo.privateKeyAlgorithm",tagClass:A.Class.UNIVERSAL,type:A.Type.SEQUENCE,constructed:!0,value:[{name:"AlgorithmIdentifier.algorithm",tagClass:A.Class.UNIVERSAL,type:A.Type.OID,constructed:!1,capture:"privateKeyOid"}]},{name:"PrivateKeyInfo",tagClass:A.Class.UNIVERSAL,type:A.Type.OCTETSTRING,constructed:!1,capture:"privateKey"}]},Eu={name:"RSAPrivateKey",tagClass:A.Class.UNIVERSAL,type:A.Type.SEQUENCE,constructed:!0,value:[{name:"RSAPrivateKey.version",tagClass:A.Class.UNIVERSAL,type:A.Type.INTEGER,constructed:!1,capture:"privateKeyVersion"},{name:"RSAPrivateKey.modulus",tagClass:A.Class.UNIVERSAL,type:A.Type.INTEGER,constructed:!1,capture:"privateKeyModulus"},{name:"RSAPrivateKey.publicExponent",tagClass:A.Class.UNIVERSAL,type:A.Type.INTEGER,constructed:!1,capture:"privateKeyPublicExponent"},{name:"RSAPrivateKey.privateExponent",tagClass:A.Class.UNIVERSAL,type:A.Type.INTEGER,constructed:!1,capture:"privateKeyPrivateExponent"},{name:"RSAPrivateKey.prime1",tagClass:A.Class.UNIVERSAL,type:A.Type.INTEGER,constructed:!1,capture:"privateKeyPrime1"},{name:"RSAPrivateKey.prime2",tagClass:A.Class.UNIVERSAL,type:A.Type.INTEGER,constructed:!1,capture:"privateKeyPrime2"},{name:"RSAPrivateKey.exponent1",tagClass:A.Class.UNIVERSAL,type:A.Type.INTEGER,constructed:!1,capture:"privateKeyExponent1"},{name:"RSAPrivateKey.exponent2",tagClass:A.Class.UNIVERSAL,type:A.Type.INTEGER,constructed:!1,capture:"privateKeyExponent2"},{name:"RSAPrivateKey.coefficient",tagClass:A.Class.UNIVERSAL,type:A.Type.INTEGER,constructed:!1,capture:"privateKeyCoefficient"}]},Su={name:"RSAPublicKey",tagClass:A.Class.UNIVERSAL,type:A.Type.SEQUENCE,constructed:!0,value:[{name:"RSAPublicKey.modulus",tagClass:A.Class.UNIVERSAL,type:A.Type.INTEGER,constructed:!1,capture:"publicKeyModulus"},{name:"RSAPublicKey.exponent",tagClass:A.Class.UNIVERSAL,type:A.Type.INTEGER,constructed:!1,capture:"publicKeyExponent"}]},Tu=j.pki.rsa.publicKeyValidator={name:"SubjectPublicKeyInfo",tagClass:A.Class.UNIVERSAL,type:A.Type.SEQUENCE,constructed:!0,captureAsn1:"subjectPublicKeyInfo",value:[{name:"SubjectPublicKeyInfo.AlgorithmIdentifier",tagClass:A.Class.UNIVERSAL,type:A.Type.SEQUENCE,constructed:!0,value:[{name:"AlgorithmIdentifier.algorithm",tagClass:A.Class.UNIVERSAL,type:A.Type.OID,constructed:!1,capture:"publicKeyOid"}]},{name:"SubjectPublicKeyInfo.subjectPublicKey",tagClass:A.Class.UNIVERSAL,type:A.Type.BITSTRING,constructed:!1,value:[{name:"SubjectPublicKeyInfo.subjectPublicKey.RSAPublicKey",tagClass:A.Class.UNIVERSAL,type:A.Type.SEQUENCE,constructed:!0,optional:!0,captureAsn1:"rsaPublicKey"}]}]},Au={name:"DigestInfo",tagClass:A.Class.UNIVERSAL,type:A.Type.SEQUENCE,constructed:!0,value:[{name:"DigestInfo.DigestAlgorithm",tagClass:A.Class.UNIVERSAL,type:A.Type.SEQUENCE,constructed:!0,value:[{name:"DigestInfo.DigestAlgorithm.algorithmIdentifier",tagClass:A.Class.UNIVERSAL,type:A.Type.OID,constructed:!1,capture:"algorithmIdentifier"},{name:"DigestInfo.DigestAlgorithm.parameters",tagClass:A.Class.UNIVERSAL,type:A.Type.NULL,capture:"parameters",optional:!0,constructed:!1}]},{name:"DigestInfo.digest",tagClass:A.Class.UNIVERSAL,type:A.Type.OCTETSTRING,constructed:!1,capture:"digest"}]},pi=function(e,t,a){var r=[A.create(A.Class.UNIVERSAL,A.Type.OID,!1,A.oidToDer(e).getBytes())];return a&&r.push(A.create(A.Class.UNIVERSAL,A.Type.NULL,!1,"")),A.toDer(A.create(A.Class.UNIVERSAL,A.Type.SEQUENCE,!0,[A.create(A.Class.UNIVERSAL,A.Type.SEQUENCE,!0,r),A.create(A.Class.UNIVERSAL,A.Type.OCTETSTRING,!1,t)])).getBytes()},Iu=function(e){var t;if(e.algorithm in ee.oids)t=ee.oids[e.algorithm];else{var a=new Error("Unknown message digest algorithm.");throw a.algorithm=e.algorithm,a}var r=A.oidToDer(t).getBytes(),n=A.create(A.Class.UNIVERSAL,A.Type.SEQUENCE,!0,[]),s=A.create(A.Class.UNIVERSAL,A.Type.SEQUENCE,!0,[]);s.value.push(A.create(A.Class.UNIVERSAL,A.Type.OID,!1,r)),s.value.push(A.create(A.Class.UNIVERSAL,A.Type.NULL,!1,""));var i=A.create(A.Class.UNIVERSAL,A.Type.OCTETSTRING,!1,e.digest().getBytes());return n.value.push(s),n.value.push(i),A.toDer(n).getBytes()},mi=function(e,t,a){if(a)return e.modPow(t.e,t.n);if(!t.p||!t.q)return e.modPow(t.d,t.n);t.dP||(t.dP=t.d.mod(t.p.subtract(le.ONE))),t.dQ||(t.dQ=t.d.mod(t.q.subtract(le.ONE))),t.qInv||(t.qInv=t.q.modInverse(t.p));var r;do r=new le(j.util.bytesToHex(j.random.getBytes(t.n.bitLength()/8)),16);while(r.compareTo(t.n)>=0||!r.gcd(t.n).equals(le.ONE));e=e.multiply(r.modPow(t.e,t.n)).mod(t.n);for(var n=e.mod(t.p).modPow(t.dP,t.p),s=e.mod(t.q).modPow(t.dQ,t.q);n.compareTo(s)<0;)n=n.add(t.p);var i=n.subtract(s).multiply(t.qInv).mod(t.p).multiply(t.q).add(s);return i=i.multiply(r.modInverse(t.n)).mod(t.n),i};ee.rsa.encrypt=function(e,t,a){var r=a,n,s=Math.ceil(t.n.bitLength()/8);a!==!1&&a!==!0?(r=a===2,n=xi(e,t,a)):(n=j.util.createBuffer(),n.putBytes(e));for(var i=new le(n.toHex(),16),o=mi(i,t,r),u=o.toString(16),f=j.util.createBuffer(),l=s-Math.ceil(u.length/2);l>0;)f.putByte(0),--l;return f.putBytes(j.util.hexToBytes(u)),f.getBytes()};ee.rsa.decrypt=function(e,t,a,r){var n=Math.ceil(t.n.bitLength()/8);if(e.length!==n){var s=new Error("Encrypted message length is invalid.");throw s.length=e.length,s.expected=n,s}var i=new le(j.util.createBuffer(e).toHex(),16);if(i.compareTo(t.n)>=0)throw new Error("Encrypted message is invalid.");for(var o=mi(i,t,a),u=o.toString(16),f=j.util.createBuffer(),l=n-Math.ceil(u.length/2);l>0;)f.putByte(0),--l;return f.putBytes(j.util.hexToBytes(u)),r!==!1?zr(f.getBytes(),t,a):f.getBytes()};ee.rsa.createKeyPairGenerationState=function(e,t,a){typeof e=="string"&&(e=parseInt(e,10)),e=e||2048,a=a||{};var r=a.prng||j.random,n={nextBytes:function(o){for(var u=r.getBytesSync(o.length),f=0;f<o.length;++f)o[f]=u.charCodeAt(f)}},s=a.algorithm||"PRIMEINC",i;if(s==="PRIMEINC")i={algorithm:s,state:0,bits:e,rng:n,eInt:t||65537,e:new le(null),p:null,q:null,qBits:e>>1,pBits:e-(e>>1),pqState:0,num:null,keys:null},i.e.fromInt(i.eInt);else throw new Error("Invalid key generation algorithm: "+s);return i};ee.rsa.stepKeyPairGenerationState=function(e,t){"algorithm"in e||(e.algorithm="PRIMEINC");var a=new le(null);a.fromInt(30);for(var r=0,n=function(c,g){return c|g},s=+new Date,i,o=0;e.keys===null&&(t<=0||o<t);){if(e.state===0){var u=e.p===null?e.pBits:e.qBits,f=u-1;e.pqState===0?(e.num=new le(u,e.rng),e.num.testBit(f)||e.num.bitwiseTo(le.ONE.shiftLeft(f),n,e.num),e.num.dAddOffset(31-e.num.mod(a).byteValue(),0),r=0,++e.pqState):e.pqState===1?e.num.bitLength()>u?e.pqState=0:e.num.isProbablePrime(bu(e.num.bitLength()))?++e.pqState:e.num.dAddOffset(mu[r++%8],0):e.pqState===2?e.pqState=e.num.subtract(le.ONE).gcd(e.e).compareTo(le.ONE)===0?3:0:e.pqState===3&&(e.pqState=0,e.p===null?e.p=e.num:e.q=e.num,e.p!==null&&e.q!==null&&++e.state,e.num=null)}else if(e.state===1)e.p.compareTo(e.q)<0&&(e.num=e.p,e.p=e.q,e.q=e.num),++e.state;else if(e.state===2)e.p1=e.p.subtract(le.ONE),e.q1=e.q.subtract(le.ONE),e.phi=e.p1.multiply(e.q1),++e.state;else if(e.state===3)e.phi.gcd(e.e).compareTo(le.ONE)===0?++e.state:(e.p=null,e.q=null,e.state=0);else if(e.state===4)e.n=e.p.multiply(e.q),e.n.bitLength()===e.bits?++e.state:(e.q=null,e.state=0);else if(e.state===5){var l=e.e.modInverse(e.phi);e.keys={privateKey:ee.rsa.setPrivateKey(e.n,e.e,l,e.p,e.q,l.mod(e.p1),l.mod(e.q1),e.q.modInverse(e.p)),publicKey:ee.rsa.setPublicKey(e.n,e.e)}}i=+new Date,o+=i-s,s=i}return e.keys!==null};ee.rsa.generateKeyPair=function(e,t,a,r){if(arguments.length===1?typeof e=="object"?(a=e,e=void 0):typeof e=="function"&&(r=e,e=void 0):arguments.length===2?typeof e=="number"?typeof t=="function"?(r=t,t=void 0):typeof t!="number"&&(a=t,t=void 0):(a=e,r=t,e=void 0,t=void 0):arguments.length===3&&(typeof t=="number"?typeof a=="function"&&(r=a,a=void 0):(r=a,a=t,t=void 0)),a=a||{},e===void 0&&(e=a.bits||2048),t===void 0&&(t=a.e||65537),!j.options.usePureJavaScript&&!a.prng&&e>=256&&e<=16384&&(t===65537||t===3)){if(r){if(gi("generateKeyPair"))return Pa.generateKeyPair("rsa",{modulusLength:e,publicExponent:t,publicKeyEncoding:{type:"spki",format:"pem"},privateKeyEncoding:{type:"pkcs8",format:"pem"}},function(o,u,f){if(o)return r(o);r(null,{privateKey:ee.privateKeyFromPem(f),publicKey:ee.publicKeyFromPem(u)})});if(vi("generateKey")&&vi("exportKey"))return rt.globalScope.crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:e,publicExponent:Ci(t),hash:{name:"SHA-256"}},!0,["sign","verify"]).then(function(o){return rt.globalScope.crypto.subtle.exportKey("pkcs8",o.privateKey)}).then(void 0,function(o){r(o)}).then(function(o){if(o){var u=ee.privateKeyFromAsn1(A.fromDer(j.util.createBuffer(o)));r(null,{privateKey:u,publicKey:ee.setRsaPublicKey(u.n,u.e)})}});if(yi("generateKey")&&yi("exportKey")){var n=rt.globalScope.msCrypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:e,publicExponent:Ci(t),hash:{name:"SHA-256"}},!0,["sign","verify"]);n.oncomplete=function(o){var u=o.target.result,f=rt.globalScope.msCrypto.subtle.exportKey("pkcs8",u.privateKey);f.oncomplete=function(l){var c=l.target.result,g=ee.privateKeyFromAsn1(A.fromDer(j.util.createBuffer(c)));r(null,{privateKey:g,publicKey:ee.setRsaPublicKey(g.n,g.e)})},f.onerror=function(l){r(l)}},n.onerror=function(o){r(o)};return}}else if(gi("generateKeyPairSync")){var s=Pa.generateKeyPairSync("rsa",{modulusLength:e,publicExponent:t,publicKeyEncoding:{type:"spki",format:"pem"},privateKeyEncoding:{type:"pkcs8",format:"pem"}});return{privateKey:ee.privateKeyFromPem(s.privateKey),publicKey:ee.publicKeyFromPem(s.publicKey)}}}var i=ee.rsa.createKeyPairGenerationState(e,t,a);if(!r)return ee.rsa.stepKeyPairGenerationState(i,0),i.keys;Bu(i,a,r)};ee.setRsaPublicKey=ee.rsa.setPublicKey=function(e,t){var a={n:e,e:t};return a.encrypt=function(r,n,s){if(typeof n=="string"?n=n.toUpperCase():n===void 0&&(n="RSAES-PKCS1-V1_5"),n==="RSAES-PKCS1-V1_5")n={encode:function(o,u,f){return xi(o,u,2).getBytes()}};else if(n==="RSA-OAEP"||n==="RSAES-OAEP")n={encode:function(o,u){return j.pkcs1.encode_rsa_oaep(u,o,s)}};else if(["RAW","NONE","NULL",null].indexOf(n)!==-1)n={encode:function(o){return o}};else if(typeof n=="string")throw new Error('Unsupported encryption scheme: "'+n+'".');var i=n.encode(r,a,!0);return ee.rsa.encrypt(i,a,!0)},a.verify=function(r,n,s,i){typeof s=="string"?s=s.toUpperCase():s===void 0&&(s="RSASSA-PKCS1-V1_5"),i===void 0&&(i={_parseAllDigestBytes:!0,_skipPaddingChecks:!1}),"_parseAllDigestBytes"in i||(i._parseAllDigestBytes=!0),"_skipPaddingChecks"in i||(i._skipPaddingChecks=!1),s==="RSASSA-PKCS1-V1_5"?s={verify:function(u,f){f=zr(f,a,!0,void 0,i);var l=A.fromDer(f,{parseAllBytes:i._parseAllDigestBytes}),c={},g=[];if(!A.validate(l,Au,c,g)||l.value.length!==2){var y=new Error("ASN.1 object does not contain a valid RSASSA-PKCS1-v1_5 DigestInfo value.");throw y.errors=g,y}var v=A.derToOid(c.algorithmIdentifier);if(!(v===j.oids.md2||v===j.oids.md5||v===j.oids.sha1||v===j.oids.sha224||v===j.oids.sha256||v===j.oids.sha384||v===j.oids.sha512||v===j.oids["sha512-224"]||v===j.oids["sha512-256"])){var y=new Error("Unknown RSASSA-PKCS1-v1_5 DigestAlgorithm identifier.");throw y.oid=v,y}if((v===j.oids.md2||v===j.oids.md5)&&!("parameters"in c))throw new Error("ASN.1 object does not contain a valid RSASSA-PKCS1-v1_5 DigestInfo value. Missing algorithm identifier NULL parameters.");var C=pi(v,c.digest,!0),E=pi(v,c.digest,!1);if(f.substring(0,C.length)!==C&&f.substring(0,E.length)!==E)throw new Error("ASN.1 object does not contain a valid RSASSA-PKCS1-v1_5 DigestInfo value.");return u===c.digest}}:(s==="NONE"||s==="NULL"||s===null)&&(s={verify:function(u,f){return f=zr(f,a,!0,void 0,i),u===f}});var o=ee.rsa.decrypt(n,a,!0,!1);return s.verify(r,o,a.n.bitLength())},a};ee.setRsaPrivateKey=ee.rsa.setPrivateKey=function(e,t,a,r,n,s,i,o){var u={n:e,e:t,d:a,p:r,q:n,dP:s,dQ:i,qInv:o};return u.decrypt=function(f,l,c){typeof l=="string"?l=l.toUpperCase():l===void 0&&(l="RSAES-PKCS1-V1_5");var g=ee.rsa.decrypt(f,u,!1,!1);if(l==="RSAES-PKCS1-V1_5")l={decode:zr};else if(l==="RSA-OAEP"||l==="RSAES-OAEP")l={decode:function(y,v){return j.pkcs1.decode_rsa_oaep(v,y,c)}};else if(["RAW","NONE","NULL",null].indexOf(l)!==-1)l={decode:function(y){return y}};else throw new Error('Unsupported encryption scheme: "'+l+'".');return l.decode(g,u,!1)},u.sign=function(f,l){var c=!1;typeof l=="string"&&(l=l.toUpperCase()),l===void 0||l==="RSASSA-PKCS1-V1_5"?(l={encode:Iu},c=1):(l==="NONE"||l==="NULL"||l===null)&&(l={encode:function(){return f}},c=1);var g=l.encode(f,u.n.bitLength());return ee.rsa.encrypt(g,u,c)},u};ee.wrapRsaPrivateKey=function(e){return A.create(A.Class.UNIVERSAL,A.Type.SEQUENCE,!0,[A.create(A.Class.UNIVERSAL,A.Type.INTEGER,!1,A.integerToDer(0).getBytes()),A.create(A.Class.UNIVERSAL,A.Type.SEQUENCE,!0,[A.create(A.Class.UNIVERSAL,A.Type.OID,!1,A.oidToDer(ee.oids.rsaEncryption).getBytes()),A.create(A.Class.UNIVERSAL,A.Type.NULL,!1,"")]),A.create(A.Class.UNIVERSAL,A.Type.OCTETSTRING,!1,A.toDer(e).getBytes())])};ee.privateKeyFromAsn1=function(e){var t={},a=[];if(A.validate(e,xu,t,a)&&(e=A.fromDer(j.util.createBuffer(t.privateKey))),t={},a=[],!A.validate(e,Eu,t,a)){var r=new Error("Cannot read private key. ASN.1 object does not contain an RSAPrivateKey.");throw r.errors=a,r}if(t.privateKeyVersion!=="\\0"||e.value.length!==9)throw new Error("Cannot read private key. Only two-prime RSAPrivateKey version 0 is supported.");var n,s,i,o,u,f,l,c;return n=j.util.createBuffer(t.privateKeyModulus).toHex(),s=j.util.createBuffer(t.privateKeyPublicExponent).toHex(),i=j.util.createBuffer(t.privateKeyPrivateExponent).toHex(),o=j.util.createBuffer(t.privateKeyPrime1).toHex(),u=j.util.createBuffer(t.privateKeyPrime2).toHex(),f=j.util.createBuffer(t.privateKeyExponent1).toHex(),l=j.util.createBuffer(t.privateKeyExponent2).toHex(),c=j.util.createBuffer(t.privateKeyCoefficient).toHex(),ee.setRsaPrivateKey(new le(n,16),new le(s,16),new le(i,16),new le(o,16),new le(u,16),new le(f,16),new le(l,16),new le(c,16))};ee.privateKeyToAsn1=ee.privateKeyToRSAPrivateKey=function(e){return A.create(A.Class.UNIVERSAL,A.Type.SEQUENCE,!0,[A.create(A.Class.UNIVERSAL,A.Type.INTEGER,!1,A.integerToDer(0).getBytes()),A.create(A.Class.UNIVERSAL,A.Type.INTEGER,!1,yt(e.n)),A.create(A.Class.UNIVERSAL,A.Type.INTEGER,!1,yt(e.e)),A.create(A.Class.UNIVERSAL,A.Type.INTEGER,!1,yt(e.d)),A.create(A.Class.UNIVERSAL,A.Type.INTEGER,!1,yt(e.p)),A.create(A.Class.UNIVERSAL,A.Type.INTEGER,!1,yt(e.q)),A.create(A.Class.UNIVERSAL,A.Type.INTEGER,!1,yt(e.dP)),A.create(A.Class.UNIVERSAL,A.Type.INTEGER,!1,yt(e.dQ)),A.create(A.Class.UNIVERSAL,A.Type.INTEGER,!1,yt(e.qInv))])};ee.publicKeyFromAsn1=function(e){var t={},a=[];if(A.validate(e,Tu,t,a)){var r=A.derToOid(t.publicKeyOid);if(r!==ee.oids.rsaEncryption){var n=new Error("Cannot read public key. Unknown OID.");throw n.oid=r,n}e=t.rsaPublicKey}if(a=[],!A.validate(e,Su,t,a)){var n=new Error("Cannot read public key. ASN.1 object does not contain an RSAPublicKey.");throw n.errors=a,n}var s=j.util.createBuffer(t.publicKeyModulus).toHex(),i=j.util.createBuffer(t.publicKeyExponent).toHex();return ee.setRsaPublicKey(new le(s,16),new le(i,16))};ee.publicKeyToAsn1=ee.publicKeyToSubjectPublicKeyInfo=function(e){return A.create(A.Class.UNIVERSAL,A.Type.SEQUENCE,!0,[A.create(A.Class.UNIVERSAL,A.Type.SEQUENCE,!0,[A.create(A.Class.UNIVERSAL,A.Type.OID,!1,A.oidToDer(ee.oids.rsaEncryption).getBytes()),A.create(A.Class.UNIVERSAL,A.Type.NULL,!1,"")]),A.create(A.Class.UNIVERSAL,A.Type.BITSTRING,!1,[ee.publicKeyToRSAPublicKey(e)])])};ee.publicKeyToRSAPublicKey=function(e){return A.create(A.Class.UNIVERSAL,A.Type.SEQUENCE,!0,[A.create(A.Class.UNIVERSAL,A.Type.INTEGER,!1,yt(e.n)),A.create(A.Class.UNIVERSAL,A.Type.INTEGER,!1,yt(e.e))])};function xi(e,t,a){var r=j.util.createBuffer(),n=Math.ceil(t.n.bitLength()/8);if(e.length>n-11){var s=new Error("Message is too long for PKCS#1 v1.5 padding.");throw s.length=e.length,s.max=n-11,s}r.putByte(0),r.putByte(a);var i=n-3-e.length,o;if(a===0||a===1){o=a===0?0:255;for(var u=0;u<i;++u)r.putByte(o)}else for(;i>0;){for(var f=0,l=j.random.getBytes(i),u=0;u<i;++u)o=l.charCodeAt(u),o===0?++f:r.putByte(o);i=f}return r.putByte(0),r.putBytes(e),r}function zr(e,t,a,r,n){var s=Math.ceil(t.n.bitLength()/8),i=j.util.createBuffer(e),o=i.getByte(),u=i.getByte();if(o!==0||a&&u!==0&&u!==1||!a&&u!==2||a&&u===0&&typeof r>"u")throw new Error("Encryption block is invalid.");var f=0;if(u===0){f=s-3-r;for(var l=0;l<f;++l)if(i.getByte()!==0)throw new Error("Encryption block is invalid.")}else if(u===1){for(f=0;i.length()>1;){if(i.getByte()!==255){--i.read;break}++f}if(f<8&&!(n&&n._skipPaddingChecks))throw new Error("Encryption block is invalid.")}else if(u===2){for(f=0;i.length()>1;){if(i.getByte()===0){--i.read;break}++f}if(f<8&&!(n&&n._skipPaddingChecks))throw new Error("Encryption block is invalid.")}var c=i.getByte();if(c!==0||f!==s-3-i.length())throw new Error("Encryption block is invalid.");return i.getBytes()}function Bu(e,t,a){typeof t=="function"&&(a=t,t={}),t=t||{};var r={algorithm:{name:t.algorithm||"PRIMEINC",options:{workers:t.workers||2,workLoad:t.workLoad||100,workerScript:t.workerScript}}};"prng"in t&&(r.prng=t.prng),n();function n(){s(e.pBits,function(o,u){if(o)return a(o);if(e.p=u,e.q!==null)return i(o,e.q);s(e.qBits,i)})}function s(o,u){j.prime.generateProbablePrime(o,r,u)}function i(o,u){if(o)return a(o);if(e.q=u,e.p.compareTo(e.q)<0){var f=e.p;e.p=e.q,e.q=f}if(e.p.subtract(le.ONE).gcd(e.e).compareTo(le.ONE)!==0){e.p=null,n();return}if(e.q.subtract(le.ONE).gcd(e.e).compareTo(le.ONE)!==0){e.q=null,s(e.qBits,i);return}if(e.p1=e.p.subtract(le.ONE),e.q1=e.q.subtract(le.ONE),e.phi=e.p1.multiply(e.q1),e.phi.gcd(e.e).compareTo(le.ONE)!==0){e.p=e.q=null,n();return}if(e.n=e.p.multiply(e.q),e.n.bitLength()!==e.bits){e.q=null,s(e.qBits,i);return}var l=e.e.modInverse(e.phi);e.keys={privateKey:ee.rsa.setPrivateKey(e.n,e.e,l,e.p,e.q,l.mod(e.p1),l.mod(e.q1),e.q.modInverse(e.p)),publicKey:ee.rsa.setPublicKey(e.n,e.e)},a(null,e.keys)}}function yt(e){var t=e.toString(16);t[0]>="8"&&(t="00"+t);var a=j.util.hexToBytes(t);return a.length>1&&(a.charCodeAt(0)===0&&(a.charCodeAt(1)&128)===0||a.charCodeAt(0)===255&&(a.charCodeAt(1)&128)===128)?a.substr(1):a}function bu(e){return e<=100?27:e<=150?18:e<=200?15:e<=250?12:e<=300?9:e<=350?8:e<=400?7:e<=500?6:e<=600?5:e<=800?4:e<=1250?3:2}function gi(e){return j.util.isNodejs&&typeof Pa[e]=="function"}function vi(e){return typeof rt.globalScope<"u"&&typeof rt.globalScope.crypto=="object"&&typeof rt.globalScope.crypto.subtle=="object"&&typeof rt.globalScope.crypto.subtle[e]=="function"}function yi(e){return typeof rt.globalScope<"u"&&typeof rt.globalScope.msCrypto=="object"&&typeof rt.globalScope.msCrypto.subtle=="object"&&typeof rt.globalScope.msCrypto.subtle[e]=="function"}function Ci(e){for(var t=j.util.hexToBytes(e.toString(16)),a=new Uint8Array(t.length),r=0;r<t.length;++r)a[r]=t.charCodeAt(r);return a}});var Va=J((Kl,Bi)=>{var z=re();Bt();ut();dr();lt();bt();Fr();Kt();et();wa();vr();ue();typeof Si>"u"&&(Si=z.jsbn.BigInteger);var Si,R=z.asn1,te=z.pki=z.pki||{};Bi.exports=te.pbe=z.pbe=z.pbe||{};var qt=te.oids,_u={name:"EncryptedPrivateKeyInfo",tagClass:R.Class.UNIVERSAL,type:R.Type.SEQUENCE,constructed:!0,value:[{name:"EncryptedPrivateKeyInfo.encryptionAlgorithm",tagClass:R.Class.UNIVERSAL,type:R.Type.SEQUENCE,constructed:!0,value:[{name:"AlgorithmIdentifier.algorithm",tagClass:R.Class.UNIVERSAL,type:R.Type.OID,constructed:!1,capture:"encryptionOid"},{name:"AlgorithmIdentifier.parameters",tagClass:R.Class.UNIVERSAL,type:R.Type.SEQUENCE,constructed:!0,captureAsn1:"encryptionParams"}]},{name:"EncryptedPrivateKeyInfo.encryptedData",tagClass:R.Class.UNIVERSAL,type:R.Type.OCTETSTRING,constructed:!1,capture:"encryptedData"}]},wu={name:"PBES2Algorithms",tagClass:R.Class.UNIVERSAL,type:R.Type.SEQUENCE,constructed:!0,value:[{name:"PBES2Algorithms.keyDerivationFunc",tagClass:R.Class.UNIVERSAL,type:R.Type.SEQUENCE,constructed:!0,value:[{name:"PBES2Algorithms.keyDerivationFunc.oid",tagClass:R.Class.UNIVERSAL,type:R.Type.OID,constructed:!1,capture:"kdfOid"},{name:"PBES2Algorithms.params",tagClass:R.Class.UNIVERSAL,type:R.Type.SEQUENCE,constructed:!0,value:[{name:"PBES2Algorithms.params.salt",tagClass:R.Class.UNIVERSAL,type:R.Type.OCTETSTRING,constructed:!1,capture:"kdfSalt"},{name:"PBES2Algorithms.params.iterationCount",tagClass:R.Class.UNIVERSAL,type:R.Type.INTEGER,constructed:!1,capture:"kdfIterationCount"},{name:"PBES2Algorithms.params.keyLength",tagClass:R.Class.UNIVERSAL,type:R.Type.INTEGER,constructed:!1,optional:!0,capture:"keyLength"},{name:"PBES2Algorithms.params.prf",tagClass:R.Class.UNIVERSAL,type:R.Type.SEQUENCE,constructed:!0,optional:!0,value:[{name:"PBES2Algorithms.params.prf.algorithm",tagClass:R.Class.UNIVERSAL,type:R.Type.OID,constructed:!1,capture:"prfOid"}]}]}]},{name:"PBES2Algorithms.encryptionScheme",tagClass:R.Class.UNIVERSAL,type:R.Type.SEQUENCE,constructed:!0,value:[{name:"PBES2Algorithms.encryptionScheme.oid",tagClass:R.Class.UNIVERSAL,type:R.Type.OID,constructed:!1,capture:"encOid"},{name:"PBES2Algorithms.encryptionScheme.iv",tagClass:R.Class.UNIVERSAL,type:R.Type.OCTETSTRING,constructed:!1,capture:"encIv"}]}]},Nu={name:"pkcs-12PbeParams",tagClass:R.Class.UNIVERSAL,type:R.Type.SEQUENCE,constructed:!0,value:[{name:"pkcs-12PbeParams.salt",tagClass:R.Class.UNIVERSAL,type:R.Type.OCTETSTRING,constructed:!1,capture:"salt"},{name:"pkcs-12PbeParams.iterations",tagClass:R.Class.UNIVERSAL,type:R.Type.INTEGER,constructed:!1,capture:"iterations"}]};te.encryptPrivateKeyInfo=function(e,t,a){a=a||{},a.saltSize=a.saltSize||8,a.count=a.count||2048,a.algorithm=a.algorithm||"aes128",a.prfAlgorithm=a.prfAlgorithm||"sha1";var r=z.random.getBytesSync(a.saltSize),n=a.count,s=R.integerToDer(n),i,o,u;if(a.algorithm.indexOf("aes")===0||a.algorithm==="des"){var f,l,c;switch(a.algorithm){case"aes128":i=16,f=16,l=qt["aes128-CBC"],c=z.aes.createEncryptionCipher;break;case"aes192":i=24,f=16,l=qt["aes192-CBC"],c=z.aes.createEncryptionCipher;break;case"aes256":i=32,f=16,l=qt["aes256-CBC"],c=z.aes.createEncryptionCipher;break;case"des":i=8,f=8,l=qt.desCBC,c=z.des.createEncryptionCipher;break;default:var g=new Error("Cannot encrypt private key. Unknown encryption algorithm.");throw g.algorithm=a.algorithm,g}var y="hmacWith"+a.prfAlgorithm.toUpperCase(),v=Ii(y),C=z.pkcs5.pbkdf2(t,r,n,i,v),E=z.random.getBytesSync(f),T=c(C);T.start(E),T.update(R.toDer(e)),T.finish(),u=T.output.getBytes();var I=Ru(r,s,i,y);o=R.create(R.Class.UNIVERSAL,R.Type.SEQUENCE,!0,[R.create(R.Class.UNIVERSAL,R.Type.OID,!1,R.oidToDer(qt.pkcs5PBES2).getBytes()),R.create(R.Class.UNIVERSAL,R.Type.SEQUENCE,!0,[R.create(R.Class.UNIVERSAL,R.Type.SEQUENCE,!0,[R.create(R.Class.UNIVERSAL,R.Type.OID,!1,R.oidToDer(qt.pkcs5PBKDF2).getBytes()),I]),R.create(R.Class.UNIVERSAL,R.Type.SEQUENCE,!0,[R.create(R.Class.UNIVERSAL,R.Type.OID,!1,R.oidToDer(l).getBytes()),R.create(R.Class.UNIVERSAL,R.Type.OCTETSTRING,!1,E)])])])}else if(a.algorithm==="3des"){i=24;var L=new z.util.ByteBuffer(r),C=te.pbe.generatePkcs12Key(t,L,1,n,i),E=te.pbe.generatePkcs12Key(t,L,2,n,i),T=z.des.createEncryptionCipher(C);T.start(E),T.update(R.toDer(e)),T.finish(),u=T.output.getBytes(),o=R.create(R.Class.UNIVERSAL,R.Type.SEQUENCE,!0,[R.create(R.Class.UNIVERSAL,R.Type.OID,!1,R.oidToDer(qt["pbeWithSHAAnd3-KeyTripleDES-CBC"]).getBytes()),R.create(R.Class.UNIVERSAL,R.Type.SEQUENCE,!0,[R.create(R.Class.UNIVERSAL,R.Type.OCTETSTRING,!1,r),R.create(R.Class.UNIVERSAL,R.Type.INTEGER,!1,s.getBytes())])])}else{var g=new Error("Cannot encrypt private key. Unknown encryption algorithm.");throw g.algorithm=a.algorithm,g}var F=R.create(R.Class.UNIVERSAL,R.Type.SEQUENCE,!0,[o,R.create(R.Class.UNIVERSAL,R.Type.OCTETSTRING,!1,u)]);return F};te.decryptPrivateKeyInfo=function(e,t){var a=null,r={},n=[];if(!R.validate(e,_u,r,n)){var s=new Error("Cannot read encrypted private key. ASN.1 object is not a supported EncryptedPrivateKeyInfo.");throw s.errors=n,s}var i=R.derToOid(r.encryptionOid),o=te.pbe.getCipher(i,r.encryptionParams,t),u=z.util.createBuffer(r.encryptedData);return o.update(u),o.finish()&&(a=R.fromDer(o.output)),a};te.encryptedPrivateKeyToPem=function(e,t){var a={type:"ENCRYPTED PRIVATE KEY",body:R.toDer(e).getBytes()};return z.pem.encode(a,{maxline:t})};te.encryptedPrivateKeyFromPem=function(e){var t=z.pem.decode(e)[0];if(t.type!=="ENCRYPTED PRIVATE KEY"){var a=new Error('Could not convert encrypted private key from PEM; PEM header type is "ENCRYPTED PRIVATE KEY".');throw a.headerType=t.type,a}if(t.procType&&t.procType.type==="ENCRYPTED")throw new Error("Could not convert encrypted private key from PEM; PEM is encrypted.");return R.fromDer(t.body)};te.encryptRsaPrivateKey=function(e,t,a){if(a=a||{},!a.legacy){var r=te.wrapRsaPrivateKey(te.privateKeyToAsn1(e));return r=te.encryptPrivateKeyInfo(r,t,a),te.encryptedPrivateKeyToPem(r)}var n,s,i,o;switch(a.algorithm){case"aes128":n="AES-128-CBC",i=16,s=z.random.getBytesSync(16),o=z.aes.createEncryptionCipher;break;case"aes192":n="AES-192-CBC",i=24,s=z.random.getBytesSync(16),o=z.aes.createEncryptionCipher;break;case"aes256":n="AES-256-CBC",i=32,s=z.random.getBytesSync(16),o=z.aes.createEncryptionCipher;break;case"3des":n="DES-EDE3-CBC",i=24,s=z.random.getBytesSync(8),o=z.des.createEncryptionCipher;break;case"des":n="DES-CBC",i=8,s=z.random.getBytesSync(8),o=z.des.createEncryptionCipher;break;default:var u=new Error('Could not encrypt RSA private key; unsupported encryption algorithm "'+a.algorithm+'".');throw u.algorithm=a.algorithm,u}var f=z.pbe.opensslDeriveBytes(t,s.substr(0,8),i),l=o(f);l.start(s),l.update(R.toDer(te.privateKeyToAsn1(e))),l.finish();var c={type:"RSA PRIVATE KEY",procType:{version:"4",type:"ENCRYPTED"},dekInfo:{algorithm:n,parameters:z.util.bytesToHex(s).toUpperCase()},body:l.output.getBytes()};return z.pem.encode(c)};te.decryptRsaPrivateKey=function(e,t){var a=null,r=z.pem.decode(e)[0];if(r.type!=="ENCRYPTED PRIVATE KEY"&&r.type!=="PRIVATE KEY"&&r.type!=="RSA PRIVATE KEY"){var n=new Error('Could not convert private key from PEM; PEM header type is not "ENCRYPTED PRIVATE KEY", "PRIVATE KEY", or "RSA PRIVATE KEY".');throw n.headerType=n,n}if(r.procType&&r.procType.type==="ENCRYPTED"){var s,i;switch(r.dekInfo.algorithm){case"DES-CBC":s=8,i=z.des.createDecryptionCipher;break;case"DES-EDE3-CBC":s=24,i=z.des.createDecryptionCipher;break;case"AES-128-CBC":s=16,i=z.aes.createDecryptionCipher;break;case"AES-192-CBC":s=24,i=z.aes.createDecryptionCipher;break;case"AES-256-CBC":s=32,i=z.aes.createDecryptionCipher;break;case"RC2-40-CBC":s=5,i=function(c){return z.rc2.createDecryptionCipher(c,40)};break;case"RC2-64-CBC":s=8,i=function(c){return z.rc2.createDecryptionCipher(c,64)};break;case"RC2-128-CBC":s=16,i=function(c){return z.rc2.createDecryptionCipher(c,128)};break;default:var n=new Error('Could not decrypt private key; unsupported encryption algorithm "'+r.dekInfo.algorithm+'".');throw n.algorithm=r.dekInfo.algorithm,n}var o=z.util.hexToBytes(r.dekInfo.parameters),u=z.pbe.opensslDeriveBytes(t,o.substr(0,8),s),f=i(u);if(f.start(o),f.update(z.util.createBuffer(r.body)),f.finish())a=f.output.getBytes();else return a}else a=r.body;return r.type==="ENCRYPTED PRIVATE KEY"?a=te.decryptPrivateKeyInfo(R.fromDer(a),t):a=R.fromDer(a),a!==null&&(a=te.privateKeyFromAsn1(a)),a};te.pbe.generatePkcs12Key=function(e,t,a,r,n,s){var i,o;if(!(r>=1))throw new Error("PKCS#12 key derivation iteration count must be >= 1.");if(typeof s>"u"||s===null){if(!("sha1"in z.md))throw new Error('"sha1" hash algorithm unavailable.');s=z.md.sha1.create()}var u=s.digestLength,f=s.blockLength,l=new z.util.ByteBuffer,c=new z.util.ByteBuffer;if(e!=null){for(o=0;o<e.length;o++)c.putInt16(e.charCodeAt(o));c.putInt16(0)}var g=c.length(),y=t.length(),v=new z.util.ByteBuffer;v.fillWithByte(a,f);var C=f*Math.ceil(y/f),E=new z.util.ByteBuffer;for(o=0;o<C;o++)E.putByte(t.at(o%y));var T=f*Math.ceil(g/f),I=new z.util.ByteBuffer;for(o=0;o<T;o++)I.putByte(c.at(o%g));var L=E;L.putBuffer(I);for(var F=Math.ceil(n/u),U=1;U<=F;U++){var K=new z.util.ByteBuffer;K.putBytes(v.bytes()),K.putBytes(L.bytes());for(var B=0;B<r;B++)s.start(),s.update(K.getBytes()),K=s.digest();var _=new z.util.ByteBuffer;for(o=0;o<f;o++)_.putByte(K.at(o%u));var b=Math.ceil(y/f)+Math.ceil(g/f),N=new z.util.ByteBuffer;for(i=0;i<b;i++){var w=new z.util.ByteBuffer(L.getBytes(f)),k=511;for(o=_.length()-1;o>=0;o--)k=k>>8,k+=_.at(o)+w.at(o),w.setAt(o,k&255);N.putBuffer(w)}L=N,l.putBuffer(K)}return l.truncate(l.length()-n),l};te.pbe.getCipher=function(e,t,a){switch(e){case te.oids.pkcs5PBES2:return te.pbe.getCipherForPBES2(e,t,a);case te.oids["pbeWithSHAAnd3-KeyTripleDES-CBC"]:case te.oids["pbewithSHAAnd40BitRC2-CBC"]:return te.pbe.getCipherForPKCS12PBE(e,t,a);default:var r=new Error("Cannot read encrypted PBE data block. Unsupported OID.");throw r.oid=e,r.supportedOids=["pkcs5PBES2","pbeWithSHAAnd3-KeyTripleDES-CBC","pbewithSHAAnd40BitRC2-CBC"],r}};te.pbe.getCipherForPBES2=function(e,t,a){var r={},n=[];if(!R.validate(t,wu,r,n)){var s=new Error("Cannot read password-based-encryption algorithm parameters. ASN.1 object is not a supported EncryptedPrivateKeyInfo.");throw s.errors=n,s}if(e=R.derToOid(r.kdfOid),e!==te.oids.pkcs5PBKDF2){var s=new Error("Cannot read encrypted private key. Unsupported key derivation function OID.");throw s.oid=e,s.supportedOids=["pkcs5PBKDF2"],s}if(e=R.derToOid(r.encOid),e!==te.oids["aes128-CBC"]&&e!==te.oids["aes192-CBC"]&&e!==te.oids["aes256-CBC"]&&e!==te.oids["des-EDE3-CBC"]&&e!==te.oids.desCBC){var s=new Error("Cannot read encrypted private key. Unsupported encryption scheme OID.");throw s.oid=e,s.supportedOids=["aes128-CBC","aes192-CBC","aes256-CBC","des-EDE3-CBC","desCBC"],s}var i=r.kdfSalt,o=z.util.createBuffer(r.kdfIterationCount);o=o.getInt(o.length()<<3);var u,f;switch(te.oids[e]){case"aes128-CBC":u=16,f=z.aes.createDecryptionCipher;break;case"aes192-CBC":u=24,f=z.aes.createDecryptionCipher;break;case"aes256-CBC":u=32,f=z.aes.createDecryptionCipher;break;case"des-EDE3-CBC":u=24,f=z.des.createDecryptionCipher;break;case"desCBC":u=8,f=z.des.createDecryptionCipher;break}var l=Ai(r.prfOid),c=z.pkcs5.pbkdf2(a,i,o,u,l),g=r.encIv,y=f(c);return y.start(g),y};te.pbe.getCipherForPKCS12PBE=function(e,t,a){var r={},n=[];if(!R.validate(t,Nu,r,n)){var s=new Error("Cannot read password-based-encryption algorithm parameters. ASN.1 object is not a supported EncryptedPrivateKeyInfo.");throw s.errors=n,s}var i=z.util.createBuffer(r.salt),o=z.util.createBuffer(r.iterations);o=o.getInt(o.length()<<3);var u,f,l;switch(e){case te.oids["pbeWithSHAAnd3-KeyTripleDES-CBC"]:u=24,f=8,l=z.des.startDecrypting;break;case te.oids["pbewithSHAAnd40BitRC2-CBC"]:u=5,f=8,l=function(C,E){var T=z.rc2.createDecryptionCipher(C,40);return T.start(E,null),T};break;default:var s=new Error("Cannot read PKCS #12 PBE data block. Unsupported OID.");throw s.oid=e,s}var c=Ai(r.prfOid),g=te.pbe.generatePkcs12Key(a,i,1,o,u,c);c.start();var y=te.pbe.generatePkcs12Key(a,i,2,o,f,c);return l(g,y)};te.pbe.opensslDeriveBytes=function(e,t,a,r){if(typeof r>"u"||r===null){if(!("md5"in z.md))throw new Error('"md5" hash algorithm unavailable.');r=z.md.md5.create()}t===null&&(t="");for(var n=[Ti(r,e+t)],s=16,i=1;s<a;++i,s+=16)n.push(Ti(r,n[i-1]+e+t));return n.join("").substr(0,a)};function Ti(e,t){return e.start().update(t).digest().getBytes()}function Ai(e){var t;if(!e)t="hmacWithSHA1";else if(t=te.oids[R.derToOid(e)],!t){var a=new Error("Unsupported PRF OID.");throw a.oid=e,a.supported=["hmacWithSHA1","hmacWithSHA224","hmacWithSHA256","hmacWithSHA384","hmacWithSHA512"],a}return Ii(t)}function Ii(e){var t=z.md;switch(e){case"hmacWithSHA224":t=z.md.sha512;case"hmacWithSHA1":case"hmacWithSHA256":case"hmacWithSHA384":case"hmacWithSHA512":e=e.substr(8).toLowerCase();break;default:var a=new Error("Unsupported PRF algorithm.");throw a.algorithm=e,a.supported=["hmacWithSHA1","hmacWithSHA224","hmacWithSHA256","hmacWithSHA384","hmacWithSHA512"],a}if(!t||!(e in t))throw new Error("Unknown hash algorithm: "+e);return t[e].create()}function Ru(e,t,a,r){var n=R.create(R.Class.UNIVERSAL,R.Type.SEQUENCE,!0,[R.create(R.Class.UNIVERSAL,R.Type.OCTETSTRING,!1,e),R.create(R.Class.UNIVERSAL,R.Type.INTEGER,!1,t.getBytes())]);return r!=="hmacWithSHA1"&&n.value.push(R.create(R.Class.UNIVERSAL,R.Type.INTEGER,!1,z.util.hexToBytes(a.toString(16))),R.create(R.Class.UNIVERSAL,R.Type.SEQUENCE,!0,[R.create(R.Class.UNIVERSAL,R.Type.OID,!1,R.oidToDer(te.oids[r]).getBytes()),R.create(R.Class.UNIVERSAL,R.Type.NULL,!1,"")])),n}});var Oa=J((Fl,wi)=>{var er=re();ut();ue();var Q=er.asn1,tr=wi.exports=er.pkcs7asn1=er.pkcs7asn1||{};er.pkcs7=er.pkcs7||{};er.pkcs7.asn1=tr;var bi={name:"ContentInfo",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,value:[{name:"ContentInfo.ContentType",tagClass:Q.Class.UNIVERSAL,type:Q.Type.OID,constructed:!1,capture:"contentType"},{name:"ContentInfo.content",tagClass:Q.Class.CONTEXT_SPECIFIC,type:0,constructed:!0,optional:!0,captureAsn1:"content"}]};tr.contentInfoValidator=bi;var _i={name:"EncryptedContentInfo",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,value:[{name:"EncryptedContentInfo.contentType",tagClass:Q.Class.UNIVERSAL,type:Q.Type.OID,constructed:!1,capture:"contentType"},{name:"EncryptedContentInfo.contentEncryptionAlgorithm",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,value:[{name:"EncryptedContentInfo.contentEncryptionAlgorithm.algorithm",tagClass:Q.Class.UNIVERSAL,type:Q.Type.OID,constructed:!1,capture:"encAlgorithm"},{name:"EncryptedContentInfo.contentEncryptionAlgorithm.parameter",tagClass:Q.Class.UNIVERSAL,captureAsn1:"encParameter"}]},{name:"EncryptedContentInfo.encryptedContent",tagClass:Q.Class.CONTEXT_SPECIFIC,type:0,capture:"encryptedContent",captureAsn1:"encryptedContentAsn1"}]};tr.envelopedDataValidator={name:"EnvelopedData",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,value:[{name:"EnvelopedData.Version",tagClass:Q.Class.UNIVERSAL,type:Q.Type.INTEGER,constructed:!1,capture:"version"},{name:"EnvelopedData.RecipientInfos",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SET,constructed:!0,captureAsn1:"recipientInfos"}].concat(_i)};tr.encryptedDataValidator={name:"EncryptedData",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,value:[{name:"EncryptedData.Version",tagClass:Q.Class.UNIVERSAL,type:Q.Type.INTEGER,constructed:!1,capture:"version"}].concat(_i)};var Lu={name:"SignerInfo",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,value:[{name:"SignerInfo.version",tagClass:Q.Class.UNIVERSAL,type:Q.Type.INTEGER,constructed:!1},{name:"SignerInfo.issuerAndSerialNumber",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,value:[{name:"SignerInfo.issuerAndSerialNumber.issuer",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,captureAsn1:"issuer"},{name:"SignerInfo.issuerAndSerialNumber.serialNumber",tagClass:Q.Class.UNIVERSAL,type:Q.Type.INTEGER,constructed:!1,capture:"serial"}]},{name:"SignerInfo.digestAlgorithm",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,value:[{name:"SignerInfo.digestAlgorithm.algorithm",tagClass:Q.Class.UNIVERSAL,type:Q.Type.OID,constructed:!1,capture:"digestAlgorithm"},{name:"SignerInfo.digestAlgorithm.parameter",tagClass:Q.Class.UNIVERSAL,constructed:!1,captureAsn1:"digestParameter",optional:!0}]},{name:"SignerInfo.authenticatedAttributes",tagClass:Q.Class.CONTEXT_SPECIFIC,type:0,constructed:!0,optional:!0,capture:"authenticatedAttributes"},{name:"SignerInfo.digestEncryptionAlgorithm",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,capture:"signatureAlgorithm"},{name:"SignerInfo.encryptedDigest",tagClass:Q.Class.UNIVERSAL,type:Q.Type.OCTETSTRING,constructed:!1,capture:"signature"},{name:"SignerInfo.unauthenticatedAttributes",tagClass:Q.Class.CONTEXT_SPECIFIC,type:1,constructed:!0,optional:!0,capture:"unauthenticatedAttributes"}]};tr.signedDataValidator={name:"SignedData",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,value:[{name:"SignedData.Version",tagClass:Q.Class.UNIVERSAL,type:Q.Type.INTEGER,constructed:!1,capture:"version"},{name:"SignedData.DigestAlgorithms",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SET,constructed:!0,captureAsn1:"digestAlgorithms"},bi,{name:"SignedData.Certificates",tagClass:Q.Class.CONTEXT_SPECIFIC,type:0,optional:!0,captureAsn1:"certificates"},{name:"SignedData.CertificateRevocationLists",tagClass:Q.Class.CONTEXT_SPECIFIC,type:1,optional:!0,captureAsn1:"crls"},{name:"SignedData.SignerInfos",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SET,capture:"signerInfos",optional:!0,value:[Lu]}]};tr.recipientInfoValidator={name:"RecipientInfo",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,value:[{name:"RecipientInfo.version",tagClass:Q.Class.UNIVERSAL,type:Q.Type.INTEGER,constructed:!1,capture:"version"},{name:"RecipientInfo.issuerAndSerial",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,value:[{name:"RecipientInfo.issuerAndSerial.issuer",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,captureAsn1:"issuer"},{name:"RecipientInfo.issuerAndSerial.serialNumber",tagClass:Q.Class.UNIVERSAL,type:Q.Type.INTEGER,constructed:!1,capture:"serial"}]},{name:"RecipientInfo.keyEncryptionAlgorithm",tagClass:Q.Class.UNIVERSAL,type:Q.Type.SEQUENCE,constructed:!0,value:[{name:"RecipientInfo.keyEncryptionAlgorithm.algorithm",tagClass:Q.Class.UNIVERSAL,type:Q.Type.OID,constructed:!1,capture:"encAlgorithm"},{name:"RecipientInfo.keyEncryptionAlgorithm.parameter",tagClass:Q.Class.UNIVERSAL,constructed:!1,captureAsn1:"encParameter",optional:!0}]},{name:"RecipientInfo.encryptedKey",tagClass:Q.Class.UNIVERSAL,type:Q.Type.OCTETSTRING,constructed:!1,capture:"encKey"}]}});var Ka=J((Ml,Ni)=>{var Ht=re();ue();Ht.mgf=Ht.mgf||{};var ku=Ni.exports=Ht.mgf.mgf1=Ht.mgf1=Ht.mgf1||{};ku.create=function(e){var t={generate:function(a,r){for(var n=new Ht.util.ByteBuffer,s=Math.ceil(r/e.digestLength),i=0;i<s;i++){var o=new Ht.util.ByteBuffer;o.putInt32(i),e.start(),e.update(a+o.getBytes()),n.putBuffer(e.digest())}return n.truncate(n.length()-r),n.getBytes()}};return t}});var Li=J((ql,Ri)=>{var Yr=re();Ka();Ri.exports=Yr.mgf=Yr.mgf||{};Yr.mgf.mgf1=Yr.mgf1});var Xr=J((Hl,ki)=>{var Gt=re();et();ue();var Du=ki.exports=Gt.pss=Gt.pss||{};Du.create=function(e){arguments.length===3&&(e={md:arguments[0],mgf:arguments[1],saltLength:arguments[2]});var t=e.md,a=e.mgf,r=t.digestLength,n=e.salt||null;typeof n=="string"&&(n=Gt.util.createBuffer(n));var s;if("saltLength"in e)s=e.saltLength;else if(n!==null)s=n.length();else throw new Error("Salt length not specified or specific salt not given.");if(n!==null&&n.length()!==s)throw new Error("Given salt length does not match length of given salt.");var i=e.prng||Gt.random,o={};return o.encode=function(u,f){var l,c=f-1,g=Math.ceil(c/8),y=u.digest().getBytes();if(g<r+s+2)throw new Error("Message is too long to encrypt.");var v;n===null?v=i.getBytesSync(s):v=n.bytes();var C=new Gt.util.ByteBuffer;C.fillWithByte(0,8),C.putBytes(y),C.putBytes(v),t.start(),t.update(C.getBytes());var E=t.digest().getBytes(),T=new Gt.util.ByteBuffer;T.fillWithByte(0,g-s-r-2),T.putByte(1),T.putBytes(v);var I=T.getBytes(),L=g-r-1,F=a.generate(E,L),U="";for(l=0;l<L;l++)U+=String.fromCharCode(I.charCodeAt(l)^F.charCodeAt(l));var K=65280>>8*g-c&255;return U=String.fromCharCode(U.charCodeAt(0)&~K)+U.substr(1),U+E+"\\xBC"},o.verify=function(u,f,l){var c,g=l-1,y=Math.ceil(g/8);if(f=f.substr(-y),y<r+s+2)throw new Error("Inconsistent parameters to PSS signature verification.");if(f.charCodeAt(y-1)!==188)throw new Error("Encoded message does not end in 0xBC.");var v=y-r-1,C=f.substr(0,v),E=f.substr(v,r),T=65280>>8*y-g&255;if((C.charCodeAt(0)&T)!==0)throw new Error("Bits beyond keysize not zero as expected.");var I=a.generate(E,v),L="";for(c=0;c<v;c++)L+=String.fromCharCode(C.charCodeAt(c)^I.charCodeAt(c));L=String.fromCharCode(L.charCodeAt(0)&~T)+L.substr(1);var F=y-r-s-2;for(c=0;c<F;c++)if(L.charCodeAt(c)!==0)throw new Error("Leftmost octets not zero as expected");if(L.charCodeAt(F)!==1)throw new Error("Inconsistent PSS signature, 0x01 marker not found");var U=L.substr(-s),K=new Gt.util.ByteBuffer;K.fillWithByte(0,8),K.putBytes(u),K.putBytes(U),t.start(),t.update(K.getBytes());var B=t.digest().getBytes();return E===B},o}});var $r=J((Gl,zi)=>{var Y=re();Bt();ut();dr();lt();Li();bt();Kt();Xr();vr();ue();var h=Y.asn1,M=zi.exports=Y.pki=Y.pki||{},se=M.oids,Se={};Se.CN=se.commonName;Se.commonName="CN";Se.C=se.countryName;Se.countryName="C";Se.L=se.localityName;Se.localityName="L";Se.ST=se.stateOrProvinceName;Se.stateOrProvinceName="ST";Se.O=se.organizationName;Se.organizationName="O";Se.OU=se.organizationalUnitName;Se.organizationalUnitName="OU";Se.E=se.emailAddress;Se.emailAddress="E";var Mi=Y.pki.rsa.publicKeyValidator,Uu={name:"Certificate",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,value:[{name:"Certificate.TBSCertificate",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,captureAsn1:"tbsCertificate",value:[{name:"Certificate.TBSCertificate.version",tagClass:h.Class.CONTEXT_SPECIFIC,type:0,constructed:!0,optional:!0,value:[{name:"Certificate.TBSCertificate.version.integer",tagClass:h.Class.UNIVERSAL,type:h.Type.INTEGER,constructed:!1,capture:"certVersion"}]},{name:"Certificate.TBSCertificate.serialNumber",tagClass:h.Class.UNIVERSAL,type:h.Type.INTEGER,constructed:!1,capture:"certSerialNumber"},{name:"Certificate.TBSCertificate.signature",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,value:[{name:"Certificate.TBSCertificate.signature.algorithm",tagClass:h.Class.UNIVERSAL,type:h.Type.OID,constructed:!1,capture:"certinfoSignatureOid"},{name:"Certificate.TBSCertificate.signature.parameters",tagClass:h.Class.UNIVERSAL,optional:!0,captureAsn1:"certinfoSignatureParams"}]},{name:"Certificate.TBSCertificate.issuer",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,captureAsn1:"certIssuer"},{name:"Certificate.TBSCertificate.validity",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,value:[{name:"Certificate.TBSCertificate.validity.notBefore (utc)",tagClass:h.Class.UNIVERSAL,type:h.Type.UTCTIME,constructed:!1,optional:!0,capture:"certValidity1UTCTime"},{name:"Certificate.TBSCertificate.validity.notBefore (generalized)",tagClass:h.Class.UNIVERSAL,type:h.Type.GENERALIZEDTIME,constructed:!1,optional:!0,capture:"certValidity2GeneralizedTime"},{name:"Certificate.TBSCertificate.validity.notAfter (utc)",tagClass:h.Class.UNIVERSAL,type:h.Type.UTCTIME,constructed:!1,optional:!0,capture:"certValidity3UTCTime"},{name:"Certificate.TBSCertificate.validity.notAfter (generalized)",tagClass:h.Class.UNIVERSAL,type:h.Type.GENERALIZEDTIME,constructed:!1,optional:!0,capture:"certValidity4GeneralizedTime"}]},{name:"Certificate.TBSCertificate.subject",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,captureAsn1:"certSubject"},Mi,{name:"Certificate.TBSCertificate.issuerUniqueID",tagClass:h.Class.CONTEXT_SPECIFIC,type:1,constructed:!0,optional:!0,value:[{name:"Certificate.TBSCertificate.issuerUniqueID.id",tagClass:h.Class.UNIVERSAL,type:h.Type.BITSTRING,constructed:!1,captureBitStringValue:"certIssuerUniqueId"}]},{name:"Certificate.TBSCertificate.subjectUniqueID",tagClass:h.Class.CONTEXT_SPECIFIC,type:2,constructed:!0,optional:!0,value:[{name:"Certificate.TBSCertificate.subjectUniqueID.id",tagClass:h.Class.UNIVERSAL,type:h.Type.BITSTRING,constructed:!1,captureBitStringValue:"certSubjectUniqueId"}]},{name:"Certificate.TBSCertificate.extensions",tagClass:h.Class.CONTEXT_SPECIFIC,type:3,constructed:!0,captureAsn1:"certExtensions",optional:!0}]},{name:"Certificate.signatureAlgorithm",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,value:[{name:"Certificate.signatureAlgorithm.algorithm",tagClass:h.Class.UNIVERSAL,type:h.Type.OID,constructed:!1,capture:"certSignatureOid"},{name:"Certificate.TBSCertificate.signature.parameters",tagClass:h.Class.UNIVERSAL,optional:!0,captureAsn1:"certSignatureParams"}]},{name:"Certificate.signatureValue",tagClass:h.Class.UNIVERSAL,type:h.Type.BITSTRING,constructed:!1,captureBitStringValue:"certSignature"}]},Pu={name:"rsapss",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,value:[{name:"rsapss.hashAlgorithm",tagClass:h.Class.CONTEXT_SPECIFIC,type:0,constructed:!0,value:[{name:"rsapss.hashAlgorithm.AlgorithmIdentifier",tagClass:h.Class.UNIVERSAL,type:h.Class.SEQUENCE,constructed:!0,optional:!0,value:[{name:"rsapss.hashAlgorithm.AlgorithmIdentifier.algorithm",tagClass:h.Class.UNIVERSAL,type:h.Type.OID,constructed:!1,capture:"hashOid"}]}]},{name:"rsapss.maskGenAlgorithm",tagClass:h.Class.CONTEXT_SPECIFIC,type:1,constructed:!0,value:[{name:"rsapss.maskGenAlgorithm.AlgorithmIdentifier",tagClass:h.Class.UNIVERSAL,type:h.Class.SEQUENCE,constructed:!0,optional:!0,value:[{name:"rsapss.maskGenAlgorithm.AlgorithmIdentifier.algorithm",tagClass:h.Class.UNIVERSAL,type:h.Type.OID,constructed:!1,capture:"maskGenOid"},{name:"rsapss.maskGenAlgorithm.AlgorithmIdentifier.params",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,value:[{name:"rsapss.maskGenAlgorithm.AlgorithmIdentifier.params.algorithm",tagClass:h.Class.UNIVERSAL,type:h.Type.OID,constructed:!1,capture:"maskGenHashOid"}]}]}]},{name:"rsapss.saltLength",tagClass:h.Class.CONTEXT_SPECIFIC,type:2,optional:!0,value:[{name:"rsapss.saltLength.saltLength",tagClass:h.Class.UNIVERSAL,type:h.Class.INTEGER,constructed:!1,capture:"saltLength"}]},{name:"rsapss.trailerField",tagClass:h.Class.CONTEXT_SPECIFIC,type:3,optional:!0,value:[{name:"rsapss.trailer.trailer",tagClass:h.Class.UNIVERSAL,type:h.Class.INTEGER,constructed:!1,capture:"trailer"}]}]},Vu={name:"CertificationRequestInfo",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,captureAsn1:"certificationRequestInfo",value:[{name:"CertificationRequestInfo.integer",tagClass:h.Class.UNIVERSAL,type:h.Type.INTEGER,constructed:!1,capture:"certificationRequestInfoVersion"},{name:"CertificationRequestInfo.subject",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,captureAsn1:"certificationRequestInfoSubject"},Mi,{name:"CertificationRequestInfo.attributes",tagClass:h.Class.CONTEXT_SPECIFIC,type:0,constructed:!0,optional:!0,capture:"certificationRequestInfoAttributes",value:[{name:"CertificationRequestInfo.attributes",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,value:[{name:"CertificationRequestInfo.attributes.type",tagClass:h.Class.UNIVERSAL,type:h.Type.OID,constructed:!1},{name:"CertificationRequestInfo.attributes.value",tagClass:h.Class.UNIVERSAL,type:h.Type.SET,constructed:!0}]}]}]},Ou={name:"CertificationRequest",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,captureAsn1:"csr",value:[Vu,{name:"CertificationRequest.signatureAlgorithm",tagClass:h.Class.UNIVERSAL,type:h.Type.SEQUENCE,constructed:!0,value:[{name:"CertificationRequest.signatureAlgorithm.algorithm",tagClass:h.Class.UNIVERSAL,type:h.Type.OID,constructed:!1,capture:"csrSignatureOid"},{name:"CertificationRequest.signatureAlgorithm.parameters",tagClass:h.Class.UNIVERSAL,optional:!0,captureAsn1:"csrSignatureParams"}]},{name:"CertificationRequest.signature",tagClass:h.Class.UNIVERSAL,type:h.Type.BITSTRING,constructed:!1,captureBitStringValue:"csrSignature"}]};M.RDNAttributesAsArray=function(e,t){for(var a=[],r,n,s,i=0;i<e.value.length;++i){r=e.value[i];for(var o=0;o<r.value.length;++o)s={},n=r.value[o],s.type=h.derToOid(n.value[0].value),s.value=n.value[1].value,s.valueTagClass=n.value[1].type,s.type in se&&(s.name=se[s.type],s.name in Se&&(s.shortName=Se[s.name])),t&&(t.update(s.type),t.update(s.value)),a.push(s)}return a};M.CRIAttributesAsArray=function(e){for(var t=[],a=0;a<e.length;++a)for(var r=e[a],n=h.derToOid(r.value[0].value),s=r.value[1].value,i=0;i<s.length;++i){var o={};if(o.type=n,o.value=s[i].value,o.valueTagClass=s[i].type,o.type in se&&(o.name=se[o.type],o.name in Se&&(o.shortName=Se[o.name])),o.type===se.extensionRequest){o.extensions=[];for(var u=0;u<o.value.length;++u)o.extensions.push(M.certificateExtensionFromAsn1(o.value[u]))}t.push(o)}return t};function Nt(e,t){typeof t=="string"&&(t={shortName:t});for(var a=null,r,n=0;a===null&&n<e.attributes.length;++n)r=e.attributes[n],(t.type&&t.type===r.type||t.name&&t.name===r.name||t.shortName&&t.shortName===r.shortName)&&(a=r);return a}var jr=function(e,t,a){var r={};if(e!==se["RSASSA-PSS"])return r;a&&(r={hash:{algorithmOid:se.sha1},mgf:{algorithmOid:se.mgf1,hash:{algorithmOid:se.sha1}},saltLength:20});var n={},s=[];if(!h.validate(t,Pu,n,s)){var i=new Error("Cannot read RSASSA-PSS parameter block.");throw i.errors=s,i}return n.hashOid!==void 0&&(r.hash=r.hash||{},r.hash.algorithmOid=h.derToOid(n.hashOid)),n.maskGenOid!==void 0&&(r.mgf=r.mgf||{},r.mgf.algorithmOid=h.derToOid(n.maskGenOid),r.mgf.hash=r.mgf.hash||{},r.mgf.hash.algorithmOid=h.derToOid(n.maskGenHashOid)),n.saltLength!==void 0&&(r.saltLength=n.saltLength.charCodeAt(0)),r},Zr=function(e){switch(se[e.signatureOid]){case"sha1WithRSAEncryption":case"sha1WithRSASignature":return Y.md.sha1.create();case"md5WithRSAEncryption":return Y.md.md5.create();case"sha256WithRSAEncryption":return Y.md.sha256.create();case"sha384WithRSAEncryption":return Y.md.sha384.create();case"sha512WithRSAEncryption":return Y.md.sha512.create();case"RSASSA-PSS":return Y.md.sha256.create();default:var t=new Error("Could not compute "+e.type+" digest. Unknown signature OID.");throw t.signatureOid=e.signatureOid,t}},qi=function(e){var t=e.certificate,a=e.publicKey||t.publicKey,r;switch(t.signatureOid){case se.sha1WithRSAEncryption:case se.sha1WithRSASignature:break;case se["RSASSA-PSS"]:var n,s;if(n=se[t.signatureParameters.mgf.hash.algorithmOid],n===void 0||Y.md[n]===void 0){var i=new Error("Unsupported MGF hash function.");throw i.oid=t.signatureParameters.mgf.hash.algorithmOid,i.name=n,i}if(s=se[t.signatureParameters.mgf.algorithmOid],s===void 0||Y.mgf[s]===void 0){var i=new Error("Unsupported MGF function.");throw i.oid=t.signatureParameters.mgf.algorithmOid,i.name=s,i}if(s=Y.mgf[s].create(Y.md[n].create()),n=se[t.signatureParameters.hash.algorithmOid],n===void 0||Y.md[n]===void 0){var i=new Error("Unsupported RSASSA-PSS hash function.");throw i.oid=t.signatureParameters.hash.algorithmOid,i.name=n,i}r=Y.pss.create(Y.md[n].create(),s,t.signatureParameters.saltLength);break}return a.verify(e.md.digest().getBytes(),e.signature,r)};M.certificateFromPem=function(e,t,a){var r=Y.pem.decode(e)[0];if(r.type!=="CERTIFICATE"&&r.type!=="X509 CERTIFICATE"&&r.type!=="TRUSTED CERTIFICATE"){var n=new Error('Could not convert certificate from PEM; PEM header type is not "CERTIFICATE", "X509 CERTIFICATE", or "TRUSTED CERTIFICATE".');throw n.headerType=r.type,n}if(r.procType&&r.procType.type==="ENCRYPTED")throw new Error("Could not convert certificate from PEM; PEM is encrypted.");var s=h.fromDer(r.body,a);return M.certificateFromAsn1(s,t)};M.certificateToPem=function(e,t){var a={type:"CERTIFICATE",body:h.toDer(M.certificateToAsn1(e)).getBytes()};return Y.pem.encode(a,{maxline:t})};M.publicKeyFromPem=function(e){var t=Y.pem.decode(e)[0];if(t.type!=="PUBLIC KEY"&&t.type!=="RSA PUBLIC KEY"){var a=new Error('Could not convert public key from PEM; PEM header type is not "PUBLIC KEY" or "RSA PUBLIC KEY".');throw a.headerType=t.type,a}if(t.procType&&t.procType.type==="ENCRYPTED")throw new Error("Could not convert public key from PEM; PEM is encrypted.");var r=h.fromDer(t.body);return M.publicKeyFromAsn1(r)};M.publicKeyToPem=function(e,t){var a={type:"PUBLIC KEY",body:h.toDer(M.publicKeyToAsn1(e)).getBytes()};return Y.pem.encode(a,{maxline:t})};M.publicKeyToRSAPublicKeyPem=function(e,t){var a={type:"RSA PUBLIC KEY",body:h.toDer(M.publicKeyToRSAPublicKey(e)).getBytes()};return Y.pem.encode(a,{maxline:t})};M.getPublicKeyFingerprint=function(e,t){t=t||{};var a=t.md||Y.md.sha1.create(),r=t.type||"RSAPublicKey",n;switch(r){case"RSAPublicKey":n=h.toDer(M.publicKeyToRSAPublicKey(e)).getBytes();break;case"SubjectPublicKeyInfo":n=h.toDer(M.publicKeyToAsn1(e)).getBytes();break;default:throw new Error('Unknown fingerprint type "'+t.type+'".')}a.start(),a.update(n);var s=a.digest();if(t.encoding==="hex"){var i=s.toHex();return t.delimiter?i.match(/.{2}/g).join(t.delimiter):i}else{if(t.encoding==="binary")return s.getBytes();if(t.encoding)throw new Error('Unknown encoding "'+t.encoding+'".')}return s};M.certificationRequestFromPem=function(e,t,a){var r=Y.pem.decode(e)[0];if(r.type!=="CERTIFICATE REQUEST"){var n=new Error('Could not convert certification request from PEM; PEM header type is not "CERTIFICATE REQUEST".');throw n.headerType=r.type,n}if(r.procType&&r.procType.type==="ENCRYPTED")throw new Error("Could not convert certification request from PEM; PEM is encrypted.");var s=h.fromDer(r.body,a);return M.certificationRequestFromAsn1(s,t)};M.certificationRequestToPem=function(e,t){var a={type:"CERTIFICATE REQUEST",body:h.toDer(M.certificationRequestToAsn1(e)).getBytes()};return Y.pem.encode(a,{maxline:t})};M.createCertificate=function(){var e={};return e.version=2,e.serialNumber="00",e.signatureOid=null,e.signature=null,e.siginfo={},e.siginfo.algorithmOid=null,e.validity={},e.validity.notBefore=new Date,e.validity.notAfter=new Date,e.issuer={},e.issuer.getField=function(t){return Nt(e.issuer,t)},e.issuer.addField=function(t){at([t]),e.issuer.attributes.push(t)},e.issuer.attributes=[],e.issuer.hash=null,e.subject={},e.subject.getField=function(t){return Nt(e.subject,t)},e.subject.addField=function(t){at([t]),e.subject.attributes.push(t)},e.subject.attributes=[],e.subject.hash=null,e.extensions=[],e.publicKey=null,e.md=null,e.setSubject=function(t,a){at(t),e.subject.attributes=t,delete e.subject.uniqueId,a&&(e.subject.uniqueId=a),e.subject.hash=null},e.setIssuer=function(t,a){at(t),e.issuer.attributes=t,delete e.issuer.uniqueId,a&&(e.issuer.uniqueId=a),e.issuer.hash=null},e.setExtensions=function(t){for(var a=0;a<t.length;++a)Gi(t[a],{cert:e});e.extensions=t},e.getExtension=function(t){typeof t=="string"&&(t={name:t});for(var a=null,r,n=0;a===null&&n<e.extensions.length;++n)r=e.extensions[n],(t.id&&r.id===t.id||t.name&&r.name===t.name)&&(a=r);return a},e.sign=function(t,a){e.md=a||Y.md.sha1.create();var r=se[e.md.algorithm+"WithRSAEncryption"];if(!r){var n=new Error("Could not compute certificate digest. Unknown message digest algorithm OID.");throw n.algorithm=e.md.algorithm,n}e.signatureOid=e.siginfo.algorithmOid=r,e.tbsCertificate=M.getTBSCertificate(e);var s=h.toDer(e.tbsCertificate);e.md.update(s.getBytes()),e.signature=t.sign(e.md)},e.verify=function(t){var a=!1;if(!e.issued(t)){var r=t.issuer,n=e.subject,s=new Error("The parent certificate did not issue the given child certificate; the child certificate's issuer does not match the parent's subject.");throw s.expectedIssuer=n.attributes,s.actualIssuer=r.attributes,s}var i=t.md;if(i===null){i=Zr({signatureOid:t.signatureOid,type:"certificate"});var o=t.tbsCertificate||M.getTBSCertificate(t),u=h.toDer(o);i.update(u.getBytes())}return i!==null&&(a=qi({certificate:t,publicKey:e.publicKey,md:i,signature:t.signature})),a},e.isIssuer=function(t){var a=!1,r=e.issuer,n=t.subject;if(r.hash&&n.hash)a=r.hash===n.hash;else if(r.attributes.length===n.attributes.length){a=!0;for(var s,i,o=0;a&&o<r.attributes.length;++o)s=r.attributes[o],i=n.attributes[o],(s.type!==i.type||s.value!==i.value)&&(a=!1)}return a},e.issued=function(t){return t.isIssuer(e)},e.generateSubjectKeyIdentifier=function(){return M.getPublicKeyFingerprint(e.publicKey,{type:"RSAPublicKey"})},e.verifySubjectKeyIdentifier=function(){for(var t=se.subjectKeyIdentifier,a=0;a<e.extensions.length;++a){var r=e.extensions[a];if(r.id===t){var n=e.generateSubjectKeyIdentifier().getBytes();return Y.util.hexToBytes(r.subjectKeyIdentifier)===n}}return!1},e};M.certificateFromAsn1=function(e,t){var a={},r=[];if(!h.validate(e,Uu,a,r)){var n=new Error("Cannot read X.509 certificate. ASN.1 object is not an X509v3 Certificate.");throw n.errors=r,n}var s=h.derToOid(a.publicKeyOid);if(s!==M.oids.rsaEncryption)throw new Error("Cannot read public key. OID is not RSA.");var i=M.createCertificate();i.version=a.certVersion?a.certVersion.charCodeAt(0):0;var o=Y.util.createBuffer(a.certSerialNumber);i.serialNumber=o.toHex(),i.signatureOid=Y.asn1.derToOid(a.certSignatureOid),i.signatureParameters=jr(i.signatureOid,a.certSignatureParams,!0),i.siginfo.algorithmOid=Y.asn1.derToOid(a.certinfoSignatureOid),i.siginfo.parameters=jr(i.siginfo.algorithmOid,a.certinfoSignatureParams,!1),i.signature=a.certSignature;var u=[];if(a.certValidity1UTCTime!==void 0&&u.push(h.utcTimeToDate(a.certValidity1UTCTime)),a.certValidity2GeneralizedTime!==void 0&&u.push(h.generalizedTimeToDate(a.certValidity2GeneralizedTime)),a.certValidity3UTCTime!==void 0&&u.push(h.utcTimeToDate(a.certValidity3UTCTime)),a.certValidity4GeneralizedTime!==void 0&&u.push(h.generalizedTimeToDate(a.certValidity4GeneralizedTime)),u.length>2)throw new Error("Cannot read notBefore/notAfter validity times; more than two times were provided in the certificate.");if(u.length<2)throw new Error("Cannot read notBefore/notAfter validity times; they were not provided as either UTCTime or GeneralizedTime.");if(i.validity.notBefore=u[0],i.validity.notAfter=u[1],i.tbsCertificate=a.tbsCertificate,t){i.md=Zr({signatureOid:i.signatureOid,type:"certificate"});var f=h.toDer(i.tbsCertificate);i.md.update(f.getBytes())}var l=Y.md.sha1.create(),c=h.toDer(a.certIssuer);l.update(c.getBytes()),i.issuer.getField=function(v){return Nt(i.issuer,v)},i.issuer.addField=function(v){at([v]),i.issuer.attributes.push(v)},i.issuer.attributes=M.RDNAttributesAsArray(a.certIssuer),a.certIssuerUniqueId&&(i.issuer.uniqueId=a.certIssuerUniqueId),i.issuer.hash=l.digest().toHex();var g=Y.md.sha1.create(),y=h.toDer(a.certSubject);return g.update(y.getBytes()),i.subject.getField=function(v){return Nt(i.subject,v)},i.subject.addField=function(v){at([v]),i.subject.attributes.push(v)},i.subject.attributes=M.RDNAttributesAsArray(a.certSubject),a.certSubjectUniqueId&&(i.subject.uniqueId=a.certSubjectUniqueId),i.subject.hash=g.digest().toHex(),a.certExtensions?i.extensions=M.certificateExtensionsFromAsn1(a.certExtensions):i.extensions=[],i.publicKey=M.publicKeyFromAsn1(a.subjectPublicKeyInfo),i};M.certificateExtensionsFromAsn1=function(e){for(var t=[],a=0;a<e.value.length;++a)for(var r=e.value[a],n=0;n<r.value.length;++n)t.push(M.certificateExtensionFromAsn1(r.value[n]));return t};M.certificateExtensionFromAsn1=function(e){var t={};if(t.id=h.derToOid(e.value[0].value),t.critical=!1,e.value[1].type===h.Type.BOOLEAN?(t.critical=e.value[1].value.charCodeAt(0)!==0,t.value=e.value[2].value):t.value=e.value[1].value,t.id in se){if(t.name=se[t.id],t.name==="keyUsage"){var a=h.fromDer(t.value),r=0,n=0;a.value.length>1&&(r=a.value.charCodeAt(1),n=a.value.length>2?a.value.charCodeAt(2):0),t.digitalSignature=(r&128)===128,t.nonRepudiation=(r&64)===64,t.keyEncipherment=(r&32)===32,t.dataEncipherment=(r&16)===16,t.keyAgreement=(r&8)===8,t.keyCertSign=(r&4)===4,t.cRLSign=(r&2)===2,t.encipherOnly=(r&1)===1,t.decipherOnly=(n&128)===128}else if(t.name==="basicConstraints"){var a=h.fromDer(t.value);a.value.length>0&&a.value[0].type===h.Type.BOOLEAN?t.cA=a.value[0].value.charCodeAt(0)!==0:t.cA=!1;var s=null;a.value.length>0&&a.value[0].type===h.Type.INTEGER?s=a.value[0].value:a.value.length>1&&(s=a.value[1].value),s!==null&&(t.pathLenConstraint=h.derToInteger(s))}else if(t.name==="extKeyUsage")for(var a=h.fromDer(t.value),i=0;i<a.value.length;++i){var o=h.derToOid(a.value[i].value);o in se?t[se[o]]=!0:t[o]=!0}else if(t.name==="nsCertType"){var a=h.fromDer(t.value),r=0;a.value.length>1&&(r=a.value.charCodeAt(1)),t.client=(r&128)===128,t.server=(r&64)===64,t.email=(r&32)===32,t.objsign=(r&16)===16,t.reserved=(r&8)===8,t.sslCA=(r&4)===4,t.emailCA=(r&2)===2,t.objCA=(r&1)===1}else if(t.name==="subjectAltName"||t.name==="issuerAltName"){t.altNames=[];for(var u,a=h.fromDer(t.value),f=0;f<a.value.length;++f){u=a.value[f];var l={type:u.type,value:u.value};switch(t.altNames.push(l),u.type){case 1:case 2:case 6:break;case 7:l.ip=Y.util.bytesToIP(u.value);break;case 8:l.oid=h.derToOid(u.value);break;default:}}}else if(t.name==="nameConstraints"&&t.id==="2.5.29.30")try{var c=Hi(h.fromDer(t.value));t.permittedSubtrees=c.permittedSubtrees,t.excludedSubtrees=c.excludedSubtrees,t.unsupportedSubtreeRange=c.unsupportedSubtreeRange}catch{}else if(t.name==="subjectKeyIdentifier"){var a=h.fromDer(t.value);t.subjectKeyIdentifier=Y.util.bytesToHex(a.value)}}return t};function Hi(e){var t={permittedSubtrees:[],excludedSubtrees:[],unsupportedSubtreeRange:!1};if(e.tagClass!==h.Class.UNIVERSAL||e.type!==h.Type.SEQUENCE||!Y.util.isArray(e.value))throw new Error("Invalid nameConstraints extension.");for(var a=0;a<e.value.length;++a){var r=e.value[a],n;if(r.tagClass===h.Class.CONTEXT_SPECIFIC&&r.type===0)n=t.permittedSubtrees;else if(r.tagClass===h.Class.CONTEXT_SPECIFIC&&r.type===1)n=t.excludedSubtrees;else throw new Error("Invalid nameConstraints extension.");if(!Y.util.isArray(r.value))throw new Error("Invalid nameConstraints extension.");for(var s=0;s<r.value.length;++s){var i=r.value[s];if(i.type!==h.Type.SEQUENCE||!Y.util.isArray(i.value)||i.value.length===0||i.value[0].tagClass!==h.Class.CONTEXT_SPECIFIC)throw new Error("Invalid nameConstraints extension.");var o=i.value[0],u={type:o.type,value:o.value};o.type===4&&Y.util.isArray(o.value)&&o.value.length===1&&o.value[0].type===h.Type.SEQUENCE&&Y.util.isArray(o.value[0].value)&&(u.attributes=M.RDNAttributesAsArray(o.value[0]));for(var f=1;f<i.value.length;++f){var l=i.value[f];if(l.tagClass===h.Class.CONTEXT_SPECIFIC&&l.type===0)u.minimum=h.derToInteger(l.value),u.minimum!==0&&(t.unsupportedSubtreeRange=!0);else if(l.tagClass===h.Class.CONTEXT_SPECIFIC&&l.type===1)u.maximum=h.derToInteger(l.value),t.unsupportedSubtreeRange=!0;else throw new Error("Invalid nameConstraints extension.")}n.push(u)}}return t}M.certificationRequestFromAsn1=function(e,t){var a={},r=[];if(!h.validate(e,Ou,a,r)){var n=new Error("Cannot read PKCS#10 certificate request. ASN.1 object is not a PKCS#10 CertificationRequest.");throw n.errors=r,n}var s=h.derToOid(a.publicKeyOid);if(s!==M.oids.rsaEncryption)throw new Error("Cannot read public key. OID is not RSA.");var i=M.createCertificationRequest();if(i.version=a.csrVersion?a.csrVersion.charCodeAt(0):0,i.signatureOid=Y.asn1.derToOid(a.csrSignatureOid),i.signatureParameters=jr(i.signatureOid,a.csrSignatureParams,!0),i.siginfo.algorithmOid=Y.asn1.derToOid(a.csrSignatureOid),i.siginfo.parameters=jr(i.siginfo.algorithmOid,a.csrSignatureParams,!1),i.signature=a.csrSignature,i.certificationRequestInfo=a.certificationRequestInfo,t){i.md=Zr({signatureOid:i.signatureOid,type:"certification request"});var o=h.toDer(i.certificationRequestInfo);i.md.update(o.getBytes())}var u=Y.md.sha1.create();return i.subject.getField=function(f){return Nt(i.subject,f)},i.subject.addField=function(f){at([f]),i.subject.attributes.push(f)},i.subject.attributes=M.RDNAttributesAsArray(a.certificationRequestInfoSubject,u),i.subject.hash=u.digest().toHex(),i.publicKey=M.publicKeyFromAsn1(a.subjectPublicKeyInfo),i.getAttribute=function(f){return Nt(i,f)},i.addAttribute=function(f){at([f]),i.attributes.push(f)},i.attributes=M.CRIAttributesAsArray(a.certificationRequestInfoAttributes||[]),i};M.createCertificationRequest=function(){var e={};return e.version=0,e.signatureOid=null,e.signature=null,e.siginfo={},e.siginfo.algorithmOid=null,e.subject={},e.subject.getField=function(t){return Nt(e.subject,t)},e.subject.addField=function(t){at([t]),e.subject.attributes.push(t)},e.subject.attributes=[],e.subject.hash=null,e.publicKey=null,e.attributes=[],e.getAttribute=function(t){return Nt(e,t)},e.addAttribute=function(t){at([t]),e.attributes.push(t)},e.md=null,e.setSubject=function(t){at(t),e.subject.attributes=t,e.subject.hash=null},e.setAttributes=function(t){at(t),e.attributes=t},e.sign=function(t,a){e.md=a||Y.md.sha1.create();var r=se[e.md.algorithm+"WithRSAEncryption"];if(!r){var n=new Error("Could not compute certification request digest. Unknown message digest algorithm OID.");throw n.algorithm=e.md.algorithm,n}e.signatureOid=e.siginfo.algorithmOid=r,e.certificationRequestInfo=M.getCertificationRequestInfo(e);var s=h.toDer(e.certificationRequestInfo);e.md.update(s.getBytes()),e.signature=t.sign(e.md)},e.verify=function(){var t=!1,a=e.md;if(a===null){a=Zr({signatureOid:e.signatureOid,type:"certification request"});var r=e.certificationRequestInfo||M.getCertificationRequestInfo(e),n=h.toDer(r);a.update(n.getBytes())}return a!==null&&(t=qi({certificate:e,md:a,signature:e.signature})),t},e};function rr(e){for(var t=h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[]),a,r,n=e.attributes,s=0;s<n.length;++s){a=n[s];var i=a.value,o=h.Type.PRINTABLESTRING;"valueTagClass"in a&&(o=a.valueTagClass,o===h.Type.UTF8&&(i=Y.util.encodeUtf8(i))),r=h.create(h.Class.UNIVERSAL,h.Type.SET,!0,[h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[h.create(h.Class.UNIVERSAL,h.Type.OID,!1,h.oidToDer(a.type).getBytes()),h.create(h.Class.UNIVERSAL,o,!1,i)])]),t.value.push(r)}return t}function at(e){for(var t,a=0;a<e.length;++a){if(t=e[a],typeof t.name>"u"&&(t.type&&t.type in M.oids?t.name=M.oids[t.type]:t.shortName&&t.shortName in Se&&(t.name=M.oids[Se[t.shortName]])),typeof t.type>"u")if(t.name&&t.name in M.oids)t.type=M.oids[t.name];else{var r=new Error("Attribute type not specified.");throw r.attribute=t,r}if(typeof t.shortName>"u"&&t.name&&t.name in Se&&(t.shortName=Se[t.name]),t.type===se.extensionRequest&&(t.valueConstructed=!0,t.valueTagClass=h.Type.SEQUENCE,!t.value&&t.extensions)){t.value=[];for(var n=0;n<t.extensions.length;++n)t.value.push(M.certificateExtensionToAsn1(Gi(t.extensions[n])))}if(typeof t.value>"u"){var r=new Error("Attribute value not specified.");throw r.attribute=t,r}}}function Gi(e,t){if(t=t||{},typeof e.name>"u"&&e.id&&e.id in M.oids&&(e.name=M.oids[e.id]),typeof e.id>"u")if(e.name&&e.name in M.oids)e.id=M.oids[e.name];else{var a=new Error("Extension ID not specified.");throw a.extension=e,a}if(typeof e.value<"u")return e;if(e.name==="keyUsage"){var r=0,n=0,s=0;e.digitalSignature&&(n|=128,r=7),e.nonRepudiation&&(n|=64,r=6),e.keyEncipherment&&(n|=32,r=5),e.dataEncipherment&&(n|=16,r=4),e.keyAgreement&&(n|=8,r=3),e.keyCertSign&&(n|=4,r=2),e.cRLSign&&(n|=2,r=1),e.encipherOnly&&(n|=1,r=0),e.decipherOnly&&(s|=128,r=7);var i=String.fromCharCode(r);s!==0?i+=String.fromCharCode(n)+String.fromCharCode(s):n!==0&&(i+=String.fromCharCode(n)),e.value=h.create(h.Class.UNIVERSAL,h.Type.BITSTRING,!1,i)}else if(e.name==="basicConstraints")e.value=h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[]),e.cA&&e.value.value.push(h.create(h.Class.UNIVERSAL,h.Type.BOOLEAN,!1,"\\xFF")),"pathLenConstraint"in e&&e.value.value.push(h.create(h.Class.UNIVERSAL,h.Type.INTEGER,!1,h.integerToDer(e.pathLenConstraint).getBytes()));else if(e.name==="extKeyUsage"){e.value=h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[]);var o=e.value.value;for(var u in e)e[u]===!0&&(u in se?o.push(h.create(h.Class.UNIVERSAL,h.Type.OID,!1,h.oidToDer(se[u]).getBytes())):u.indexOf(".")!==-1&&o.push(h.create(h.Class.UNIVERSAL,h.Type.OID,!1,h.oidToDer(u).getBytes())))}else if(e.name==="nsCertType"){var r=0,n=0;e.client&&(n|=128,r=7),e.server&&(n|=64,r=6),e.email&&(n|=32,r=5),e.objsign&&(n|=16,r=4),e.reserved&&(n|=8,r=3),e.sslCA&&(n|=4,r=2),e.emailCA&&(n|=2,r=1),e.objCA&&(n|=1,r=0);var i=String.fromCharCode(r);n!==0&&(i+=String.fromCharCode(n)),e.value=h.create(h.Class.UNIVERSAL,h.Type.BITSTRING,!1,i)}else if(e.name==="subjectAltName"||e.name==="issuerAltName"){e.value=h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[]);for(var f,l=0;l<e.altNames.length;++l){f=e.altNames[l];var i=f.value;if(f.type===7&&f.ip){if(i=Y.util.bytesFromIP(f.ip),i===null){var a=new Error('Extension "ip" value is not a valid IPv4 or IPv6 address.');throw a.extension=e,a}}else f.type===8&&(f.oid?i=h.oidToDer(h.oidToDer(f.oid)):i=h.oidToDer(i));e.value.value.push(h.create(h.Class.CONTEXT_SPECIFIC,f.type,!1,i))}}else if(e.name==="nsComment"&&t.cert){if(!/^[\\x00-\\x7F]*$/.test(e.comment)||e.comment.length<1||e.comment.length>128)throw new Error('Invalid "nsComment" content.');e.value=h.create(h.Class.UNIVERSAL,h.Type.IA5STRING,!1,e.comment)}else if(e.name==="subjectKeyIdentifier"&&t.cert){var c=t.cert.generateSubjectKeyIdentifier();e.subjectKeyIdentifier=c.toHex(),e.value=h.create(h.Class.UNIVERSAL,h.Type.OCTETSTRING,!1,c.getBytes())}else if(e.name==="authorityKeyIdentifier"&&t.cert){e.value=h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[]);var o=e.value.value;if(e.keyIdentifier){var g=e.keyIdentifier===!0?t.cert.generateSubjectKeyIdentifier().getBytes():e.keyIdentifier;o.push(h.create(h.Class.CONTEXT_SPECIFIC,0,!1,g))}if(e.authorityCertIssuer){var y=[h.create(h.Class.CONTEXT_SPECIFIC,4,!0,[rr(e.authorityCertIssuer===!0?t.cert.issuer:e.authorityCertIssuer)])];o.push(h.create(h.Class.CONTEXT_SPECIFIC,1,!0,y))}if(e.serialNumber){var v=Y.util.hexToBytes(e.serialNumber===!0?t.cert.serialNumber:e.serialNumber);o.push(h.create(h.Class.CONTEXT_SPECIFIC,2,!1,v))}}else if(e.name==="cRLDistributionPoints"){e.value=h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[]);for(var o=e.value.value,C=h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[]),E=h.create(h.Class.CONTEXT_SPECIFIC,0,!0,[]),f,l=0;l<e.altNames.length;++l){f=e.altNames[l];var i=f.value;if(f.type===7&&f.ip){if(i=Y.util.bytesFromIP(f.ip),i===null){var a=new Error('Extension "ip" value is not a valid IPv4 or IPv6 address.');throw a.extension=e,a}}else f.type===8&&(f.oid?i=h.oidToDer(h.oidToDer(f.oid)):i=h.oidToDer(i));E.value.push(h.create(h.Class.CONTEXT_SPECIFIC,f.type,!1,i))}C.value.push(h.create(h.Class.CONTEXT_SPECIFIC,0,!0,[E])),o.push(C)}if(typeof e.value>"u"){var a=new Error("Extension value not specified.");throw a.extension=e,a}return e}function Ma(e,t){switch(e){case se["RSASSA-PSS"]:var a=[];return t.hash.algorithmOid!==void 0&&a.push(h.create(h.Class.CONTEXT_SPECIFIC,0,!0,[h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[h.create(h.Class.UNIVERSAL,h.Type.OID,!1,h.oidToDer(t.hash.algorithmOid).getBytes()),h.create(h.Class.UNIVERSAL,h.Type.NULL,!1,"")])])),t.mgf.algorithmOid!==void 0&&a.push(h.create(h.Class.CONTEXT_SPECIFIC,1,!0,[h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[h.create(h.Class.UNIVERSAL,h.Type.OID,!1,h.oidToDer(t.mgf.algorithmOid).getBytes()),h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[h.create(h.Class.UNIVERSAL,h.Type.OID,!1,h.oidToDer(t.mgf.hash.algorithmOid).getBytes()),h.create(h.Class.UNIVERSAL,h.Type.NULL,!1,"")])])])),t.saltLength!==void 0&&a.push(h.create(h.Class.CONTEXT_SPECIFIC,2,!0,[h.create(h.Class.UNIVERSAL,h.Type.INTEGER,!1,h.integerToDer(t.saltLength).getBytes())])),h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,a);default:return h.create(h.Class.UNIVERSAL,h.Type.NULL,!1,"")}}function Ku(e){var t=h.create(h.Class.CONTEXT_SPECIFIC,0,!0,[]);if(e.attributes.length===0)return t;for(var a=e.attributes,r=0;r<a.length;++r){var n=a[r],s=n.value,i=h.Type.UTF8;"valueTagClass"in n&&(i=n.valueTagClass),i===h.Type.UTF8&&(s=Y.util.encodeUtf8(s));var o=!1;"valueConstructed"in n&&(o=n.valueConstructed);var u=h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[h.create(h.Class.UNIVERSAL,h.Type.OID,!1,h.oidToDer(n.type).getBytes()),h.create(h.Class.UNIVERSAL,h.Type.SET,!0,[h.create(h.Class.UNIVERSAL,i,o,s)])]);t.value.push(u)}return t}var Fu=new Date("1950-01-01T00:00:00Z"),Mu=new Date("2050-01-01T00:00:00Z");function Di(e){return e>=Fu&&e<Mu?h.create(h.Class.UNIVERSAL,h.Type.UTCTIME,!1,h.dateToUtcTime(e)):h.create(h.Class.UNIVERSAL,h.Type.GENERALIZEDTIME,!1,h.dateToGeneralizedTime(e))}M.getTBSCertificate=function(e){var t=Di(e.validity.notBefore),a=Di(e.validity.notAfter),r=h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[h.create(h.Class.CONTEXT_SPECIFIC,0,!0,[h.create(h.Class.UNIVERSAL,h.Type.INTEGER,!1,h.integerToDer(e.version).getBytes())]),h.create(h.Class.UNIVERSAL,h.Type.INTEGER,!1,Y.util.hexToBytes(e.serialNumber)),h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[h.create(h.Class.UNIVERSAL,h.Type.OID,!1,h.oidToDer(e.siginfo.algorithmOid).getBytes()),Ma(e.siginfo.algorithmOid,e.siginfo.parameters)]),rr(e.issuer),h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[t,a]),rr(e.subject),M.publicKeyToAsn1(e.publicKey)]);return e.issuer.uniqueId&&r.value.push(h.create(h.Class.CONTEXT_SPECIFIC,1,!0,[h.create(h.Class.UNIVERSAL,h.Type.BITSTRING,!1,"\\0"+e.issuer.uniqueId)])),e.subject.uniqueId&&r.value.push(h.create(h.Class.CONTEXT_SPECIFIC,2,!0,[h.create(h.Class.UNIVERSAL,h.Type.BITSTRING,!1,"\\0"+e.subject.uniqueId)])),e.extensions.length>0&&r.value.push(M.certificateExtensionsToAsn1(e.extensions)),r};M.getCertificationRequestInfo=function(e){var t=h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[h.create(h.Class.UNIVERSAL,h.Type.INTEGER,!1,h.integerToDer(e.version).getBytes()),rr(e.subject),M.publicKeyToAsn1(e.publicKey),Ku(e)]);return t};M.distinguishedNameToAsn1=function(e){return rr(e)};M.certificateToAsn1=function(e){var t=e.tbsCertificate||M.getTBSCertificate(e);return h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[t,h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[h.create(h.Class.UNIVERSAL,h.Type.OID,!1,h.oidToDer(e.signatureOid).getBytes()),Ma(e.signatureOid,e.signatureParameters)]),h.create(h.Class.UNIVERSAL,h.Type.BITSTRING,!1,"\\0"+e.signature)])};M.certificateExtensionsToAsn1=function(e){var t=h.create(h.Class.CONTEXT_SPECIFIC,3,!0,[]),a=h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[]);t.value.push(a);for(var r=0;r<e.length;++r)a.value.push(M.certificateExtensionToAsn1(e[r]));return t};M.certificateExtensionToAsn1=function(e){var t=h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[]);t.value.push(h.create(h.Class.UNIVERSAL,h.Type.OID,!1,h.oidToDer(e.id).getBytes())),e.critical&&t.value.push(h.create(h.Class.UNIVERSAL,h.Type.BOOLEAN,!1,"\\xFF"));var a=e.value;return typeof e.value!="string"&&(a=h.toDer(a).getBytes()),t.value.push(h.create(h.Class.UNIVERSAL,h.Type.OCTETSTRING,!1,a)),t};M.certificationRequestToAsn1=function(e){var t=e.certificationRequestInfo||M.getCertificationRequestInfo(e);return h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[t,h.create(h.Class.UNIVERSAL,h.Type.SEQUENCE,!0,[h.create(h.Class.UNIVERSAL,h.Type.OID,!1,h.oidToDer(e.signatureOid).getBytes()),Ma(e.signatureOid,e.signatureParameters)]),h.create(h.Class.UNIVERSAL,h.Type.BITSTRING,!1,"\\0"+e.signature)])};M.createCaStore=function(e){var t={certs:{}};t.getIssuer=function(i){var o=a(i.issuer);return o},t.addCertificate=function(i){if(typeof i=="string"&&(i=Y.pki.certificateFromPem(i)),r(i.subject),!t.hasCertificate(i))if(i.subject.hash in t.certs){var o=t.certs[i.subject.hash];Y.util.isArray(o)||(o=[o]),o.push(i),t.certs[i.subject.hash]=o}else t.certs[i.subject.hash]=i},t.hasCertificate=function(i){typeof i=="string"&&(i=Y.pki.certificateFromPem(i));var o=a(i.subject);if(!o)return!1;Y.util.isArray(o)||(o=[o]);for(var u=h.toDer(M.certificateToAsn1(i)).getBytes(),f=0;f<o.length;++f){var l=h.toDer(M.certificateToAsn1(o[f])).getBytes();if(u===l)return!0}return!1},t.listAllCertificates=function(){var i=[];for(var o in t.certs)if(t.certs.hasOwnProperty(o)){var u=t.certs[o];if(!Y.util.isArray(u))i.push(u);else for(var f=0;f<u.length;++f)i.push(u[f])}return i},t.removeCertificate=function(i){var o;if(typeof i=="string"&&(i=Y.pki.certificateFromPem(i)),r(i.subject),!t.hasCertificate(i))return null;var u=a(i.subject);if(!Y.util.isArray(u))return o=t.certs[i.subject.hash],delete t.certs[i.subject.hash],o;for(var f=h.toDer(M.certificateToAsn1(i)).getBytes(),l=0;l<u.length;++l){var c=h.toDer(M.certificateToAsn1(u[l])).getBytes();f===c&&(o=u[l],u.splice(l,1))}return u.length===0&&delete t.certs[i.subject.hash],o};function a(i){return r(i),t.certs[i.hash]||null}function r(i){if(!i.hash){var o=Y.md.sha1.create();i.attributes=M.RDNAttributesAsArray(rr(i),o),i.hash=o.digest().toHex()}}if(e)for(var n=0;n<e.length;++n){var s=e[n];t.addCertificate(s)}return t};M.certificateError={bad_certificate:"forge.pki.BadCertificate",unsupported_certificate:"forge.pki.UnsupportedCertificate",certificate_revoked:"forge.pki.CertificateRevoked",certificate_expired:"forge.pki.CertificateExpired",certificate_unknown:"forge.pki.CertificateUnknown",unknown_ca:"forge.pki.UnknownCertificateAuthority"};var Fa={0:"otherName",1:"rfc822Name",2:"dNSName",3:"x400Address",4:"directoryName",5:"ediPartyName",6:"uniformResourceIdentifier",7:"iPAddress",8:"registeredID"},Ui=1<<20;function Pi(e){for(var t=[],a=0;a<e.extensions.length;++a){var r=e.extensions[a];if(r.id==="2.5.29.30"){var n;try{var s=r.value;typeof s=="string"&&(s=h.fromDer(s)),n=Hi(s)}catch{t.push({invalid:!0});continue}t.push({permitted:Vi(n.permittedSubtrees),excluded:Vi(n.excludedSubtrees)})}}return t}function Vi(e){for(var t=[],a=0;a<e.length;++a){var r=e[a],n={type:r.type,supported:qu(r)};if(n.supported)switch(n.type){case 1:var s=r.value.lastIndexOf("@");n.local=s===-1?null:r.value.substr(0,s),n.host=r.value.substr(s+1).toLowerCase();break;case 2:case 6:n.host=r.value.toLowerCase();break;case 4:n.attributes=Qi(r.attributes);break;case 7:n.value=r.value;break}t.push(n)}return t}function qu(e){if(e.minimum&&e.minimum!==0||"maximum"in e)return!1;switch(e.type){case 1:case 2:case 6:return typeof e.value=="string";case 4:return Y.util.isArray(e.attributes);case 7:return typeof e.value=="string"&&(e.value.length===8||e.value.length===32)}return!1}function Qi(e){for(var t=[],a=0;a<e.length;++a){var r=e[a].value;typeof r=="string"&&(r=r.replace(/[ \\t\\n\\v\\f\\r]+/g," "),r.charAt(0)===" "&&(r=r.substr(1)),r.charAt(r.length-1)===" "&&(r=r.substr(0,r.length-1)),r=r.replace(/[A-Z]+/g,function(n){return n.toLowerCase()})),t.push({type:e[a].type,value:r})}return t}function Hu(e){if(typeof e!="string")return!1;for(var t=!1,a=0;a<e.length;++a){var r=e.charAt(a);if(!/[a-zA-Z0-9_]/.test(r)){if(a>0&&a<e.length-1){if(r==="-")continue;var n=e.charAt(a+1);if(r==="."&&n!=="."&&n!=="-"&&e.charAt(a-1)!=="-"){t=!0;continue}}return!1}}return t}function Gu(e,t){var a={names:[],unsupported:{},types:{}},r=e.subject.attributes,n;for(r.length>0&&Wr(a,4,r),n=0;n<r.length;++n)r[n].type===se.emailAddress&&Wr(a,1,r[n].value);var s=!1;for(n=0;n<e.extensions.length;++n){var i=e.extensions[n];if(i.id==="2.5.29.17")for(var o=i.altNames||[],u=0;u<o.length;++u){var f=o[u],l=f.value;switch(f.type===2&&(s=!0),f.type){case 4:l=null,Y.util.isArray(f.value)&&f.value.length===1&&f.value[0].type===h.Type.SEQUENCE&&Y.util.isArray(f.value[0].value)&&(l=M.RDNAttributesAsArray(f.value[0]));break;case 7:f.ip&&(l=Y.util.bytesFromIP(f.ip));break}Wr(a,f.type,l)}}if(t&&!s)for(n=0;n<r.length;++n)r[n].type===se.commonName&&Hu(r[n].value)&&Wr(a,2,r[n].value);return a}function Wr(e,t,a){var r={type:t,value:a},n=!1;switch(e.types[t]=!0,t){case 1:if(n=typeof a=="string"&&a.lastIndexOf("@")!==-1,n){var s=a.lastIndexOf("@");r.local=a.substr(0,s),r.host=a.substr(s+1).toLowerCase()}break;case 2:n=typeof a=="string",n&&(r.host=a.toLowerCase());break;case 4:n=Y.util.isArray(a),n&&(r.attributes=Qi(a));break;case 6:var i=typeof a=="string"&&/^[a-zA-Z][a-zA-Z0-9+.\\-]*:\\/\\/([^\\/?#]*)/.exec(a);if(i){var o=i[1].substr(i[1].lastIndexOf("@")+1);if(o.charAt(0)==="[")r.host=null;else{var u=o.indexOf(":");u!==-1&&(o=o.substr(0,u)),r.host=o.toLowerCase()}n=o.length>0}break;case 7:n=typeof a=="string"&&(a.length===4||a.length===16);break}n?e.names.push(r):e.unsupported[t]=!0}function Oi(e,t){return t.length===0?!0:t.charAt(0)==="."?e.length>t.length&&e.substr(e.length-t.length)===t:e===t}function Ki(e,t){var a=e.host,r=t.host,n;switch(e.type){case 1:return t.local!==null?(t.local===""||e.local===t.local)&&a===r:Oi(a,r);case 2:return r.length===0?!0:r.charAt(0)==="."?a.length>r.length&&a.substr(a.length-r.length)===r:a===r||a.length>r.length&&a.substr(a.length-r.length-1)==="."+r;case 6:return a!==null&&Oi(a,r);case 4:var s=t.attributes,i=e.attributes;if(s.length>i.length)return!1;for(n=0;n<s.length;++n)if(s[n].type!==i[n].type||s[n].value!==i[n].value)return!1;return!0;case 7:if(a=e.value,r=t.value,r.length!==a.length*2)return!1;for(n=0;n<a.length;++n){var o=r.charCodeAt(a.length+n);if((a.charCodeAt(n)&o)!==(r.charCodeAt(n)&o))return!1}return!0}return!1}function Fi(e){if(e.type===4){for(var t=[],a=0;a<e.value.length;++a){var r=e.value[a];t.push((r.shortName||r.name||r.type)+"="+r.value)}return t.join(", ")}return e.type===7?Y.util.bytesToIP(e.value):e.value}function Qu(e,t,a,r,n){if(a===0)return null;var s=Gu(e,r),i=s.names,o,u,f,l,c,g;for(o=0;o<a&&n.checks<=Ui;++o)l=t[o],n.checks+=(i.length+1)*(l.invalid?1:l.permitted.length+l.excluded.length+1);if(n.checks>Ui)return{message:"Certificate name constraints require too many checks.",error:M.certificateError.unsupported_certificate};for(o=0;o<a;++o){if(l=t[o],l.invalid)return{message:"Certificate name constraint could not be parsed.",error:M.certificateError.unsupported_certificate};var y=l.permitted.concat(l.excluded);for(u=0;u<y.length;++u)if(c=y[u],c.type in s.unsupported||!c.supported&&c.type in s.types)return g=Fa[c.type]||String(c.type),{message:"Certificate name constraint of type "+g+" is not supported.",error:M.certificateError.unsupported_certificate,nameType:g}}for(f=0;f<i.length;++f){var v=i[f];for(o=0;o<a;++o){l=t[o];var C=!1,E=!1;for(u=0;!E&&u<l.permitted.length;++u)c=l.permitted[u],c.type===v.type&&(C=!0,E=Ki(v,c));if(C&&!E)return{message:"Certificate subject name is not permitted by a name constraint.",error:M.certificateError.bad_certificate,nameValue:Fi(v),nameType:Fa[v.type]};for(u=0;u<l.excluded.length;++u)if(c=l.excluded[u],c.type===v.type&&Ki(v,c))return{message:"Certificate subject name is excluded by a name constraint.",error:M.certificateError.bad_certificate,nameValue:Fi(v),nameType:Fa[v.type]}}}return null}M.verifyCertificateChain=function(e,t,a){typeof a=="function"&&(a={verify:a}),a=a||{},t=t.slice(0);var r=t.slice(0),n=a.validityCheckDate;typeof n>"u"&&(n=new Date);var s=[],i=[],o={checks:0},u=r[r.length-1];if(u&&!u.isIssuer(u)){var f=e.getIssuer(u);f=f?Y.util.isArray(f)?f.slice():[f]:[];for(var l=0;l<f.length;++l){var c=Pi(f[l]);if(c.length>0){var g=!1;try{g=f[l].verify(u)}catch{}for(var y=0;g&&y<c.length;++y)s.push(c[y])}}}for(var v=r.length-1;v>=0;--v){i[v]=s.length;for(var C=v>0?Pi(r[v]):[],E=0;E<C.length;++E)s.push(C[E])}var T=!0,I=null,L=0;do{var F=t.shift(),U=null,K=!1;if(n&&(n<F.validity.notBefore||n>F.validity.notAfter)&&(I={message:"Certificate is not valid yet or has expired.",error:M.certificateError.certificate_expired,notBefore:F.validity.notBefore,notAfter:F.validity.notAfter,now:n}),I===null){if(U=t[0]||e.getIssuer(F),U===null&&F.isIssuer(F)&&(K=!0,U=F),U){for(var B=Y.util.isArray(U)?U.slice():[U],_=!1;!_&&B.length>0;){U=B.shift();try{_=U.verify(F)}catch{}}_||(I={message:"Certificate signature is invalid.",error:M.certificateError.bad_certificate})}I===null&&(!U||K)&&!e.hasCertificate(F)&&(I={message:"Certificate is not trusted.",error:M.certificateError.unknown_ca})}if(I===null&&U&&!F.isIssuer(U)&&(I={message:"Certificate issuer is invalid.",error:M.certificateError.bad_certificate}),I===null&&(T||!F.isIssuer(F))&&(I=Qu(F,s,i[L],T,o)),I===null)for(var b={keyUsage:!0,basicConstraints:!0,nameConstraints:!0},N=0;I===null&&N<F.extensions.length;++N){var w=F.extensions[N];w.critical&&(!(w.name in b)||w.name==="nameConstraints"&&w.id!=="2.5.29.30")&&(I={message:"Certificate has an unsupported critical extension.",error:M.certificateError.unsupported_certificate})}if(I===null&&(!T||t.length===0&&(!U||K))){var k=F.getExtension({id:"2.5.29.19"}),G=F.getExtension("keyUsage");if(G!==null&&(!G.keyCertSign||k===null)&&(I={message:"Certificate keyUsage or basicConstraints conflict or indicate that the certificate is not a CA. If the certificate is the only one in the chain or isn't the first then the certificate must be a valid CA.",error:M.certificateError.bad_certificate}),I===null&&k===null&&(I={message:"Certificate is missing basicConstraints extension and cannot be used as a CA.",error:M.certificateError.bad_certificate}),I===null&&k!==null&&!k.cA&&(I={message:"Certificate basicConstraints indicates the certificate is not a CA.",error:M.certificateError.bad_certificate}),I===null&&k!==null&&"pathLenConstraint"in k){var $=L-1;$>k.pathLenConstraint&&(I={message:"Certificate basicConstraints pathLenConstraint violated.",error:M.certificateError.bad_certificate})}}var X=I===null?!0:I.error,W=a.verify?a.verify(X,L,r):X;if(W===!0)I=null;else throw X===!0&&(I={message:"The application rejected the certificate.",error:M.certificateError.bad_certificate}),(W||W===0)&&(typeof W=="object"&&!Y.util.isArray(W)?(W.message&&(I.message=W.message),W.error&&(I.error=W.error)):typeof W=="string"&&(I.error=W)),I;T=!1,++L}while(t.length>0);return!0}});var Ha=J((Ql,Xi)=>{var ve=re();ut();Wt();bt();Oa();Va();et();vr();Jt();ue();$r();var m=ve.asn1,ne=ve.pki,Cr=Xi.exports=ve.pkcs12=ve.pkcs12||{},Yi={name:"ContentInfo",tagClass:m.Class.UNIVERSAL,type:m.Type.SEQUENCE,constructed:!0,value:[{name:"ContentInfo.contentType",tagClass:m.Class.UNIVERSAL,type:m.Type.OID,constructed:!1,capture:"contentType"},{name:"ContentInfo.content",tagClass:m.Class.CONTEXT_SPECIFIC,constructed:!0,captureAsn1:"content"}]},zu={name:"PFX",tagClass:m.Class.UNIVERSAL,type:m.Type.SEQUENCE,constructed:!0,value:[{name:"PFX.version",tagClass:m.Class.UNIVERSAL,type:m.Type.INTEGER,constructed:!1,capture:"version"},Yi,{name:"PFX.macData",tagClass:m.Class.UNIVERSAL,type:m.Type.SEQUENCE,constructed:!0,optional:!0,captureAsn1:"mac",value:[{name:"PFX.macData.mac",tagClass:m.Class.UNIVERSAL,type:m.Type.SEQUENCE,constructed:!0,value:[{name:"PFX.macData.mac.digestAlgorithm",tagClass:m.Class.UNIVERSAL,type:m.Type.SEQUENCE,constructed:!0,value:[{name:"PFX.macData.mac.digestAlgorithm.algorithm",tagClass:m.Class.UNIVERSAL,type:m.Type.OID,constructed:!1,capture:"macAlgorithm"},{name:"PFX.macData.mac.digestAlgorithm.parameters",optional:!0,tagClass:m.Class.UNIVERSAL,captureAsn1:"macAlgorithmParameters"}]},{name:"PFX.macData.mac.digest",tagClass:m.Class.UNIVERSAL,type:m.Type.OCTETSTRING,constructed:!1,capture:"macDigest"}]},{name:"PFX.macData.macSalt",tagClass:m.Class.UNIVERSAL,type:m.Type.OCTETSTRING,constructed:!1,capture:"macSalt"},{name:"PFX.macData.iterations",tagClass:m.Class.UNIVERSAL,type:m.Type.INTEGER,constructed:!1,optional:!0,capture:"macIterations"}]}]},Yu={name:"SafeBag",tagClass:m.Class.UNIVERSAL,type:m.Type.SEQUENCE,constructed:!0,value:[{name:"SafeBag.bagId",tagClass:m.Class.UNIVERSAL,type:m.Type.OID,constructed:!1,capture:"bagId"},{name:"SafeBag.bagValue",tagClass:m.Class.CONTEXT_SPECIFIC,constructed:!0,captureAsn1:"bagValue"},{name:"SafeBag.bagAttributes",tagClass:m.Class.UNIVERSAL,type:m.Type.SET,constructed:!0,optional:!0,capture:"bagAttributes"}]},Xu={name:"Attribute",tagClass:m.Class.UNIVERSAL,type:m.Type.SEQUENCE,constructed:!0,value:[{name:"Attribute.attrId",tagClass:m.Class.UNIVERSAL,type:m.Type.OID,constructed:!1,capture:"oid"},{name:"Attribute.attrValues",tagClass:m.Class.UNIVERSAL,type:m.Type.SET,constructed:!0,capture:"values"}]},Wu={name:"CertBag",tagClass:m.Class.UNIVERSAL,type:m.Type.SEQUENCE,constructed:!0,value:[{name:"CertBag.certId",tagClass:m.Class.UNIVERSAL,type:m.Type.OID,constructed:!1,capture:"certId"},{name:"CertBag.certValue",tagClass:m.Class.CONTEXT_SPECIFIC,constructed:!0,value:[{name:"CertBag.certValue[0]",tagClass:m.Class.UNIVERSAL,type:m.Class.OCTETSTRING,constructed:!1,capture:"cert"}]}]};function yr(e,t,a,r){for(var n=[],s=0;s<e.length;s++)for(var i=0;i<e[s].safeBags.length;i++){var o=e[s].safeBags[i];if(!(r!==void 0&&o.type!==r)){if(t===null){n.push(o);continue}o.attributes[t]!==void 0&&o.attributes[t].indexOf(a)>=0&&n.push(o)}}return n}Cr.pkcs12FromAsn1=function(e,t,a){typeof t=="string"?(a=t,t=!0):t===void 0&&(t=!0);var r={},n=[];if(!m.validate(e,zu,r,n)){var s=new Error("Cannot read PKCS#12 PFX. ASN.1 object is not an PKCS#12 PFX.");throw s.errors=s,s}var i={version:r.version.charCodeAt(0),safeContents:[],getBags:function(E){var T={},I;return"localKeyId"in E?I=E.localKeyId:"localKeyIdHex"in E&&(I=ve.util.hexToBytes(E.localKeyIdHex)),I===void 0&&!("friendlyName"in E)&&"bagType"in E&&(T[E.bagType]=yr(i.safeContents,null,null,E.bagType)),I!==void 0&&(T.localKeyId=yr(i.safeContents,"localKeyId",I,E.bagType)),"friendlyName"in E&&(T.friendlyName=yr(i.safeContents,"friendlyName",E.friendlyName,E.bagType)),T},getBagsByFriendlyName:function(E,T){return yr(i.safeContents,"friendlyName",E,T)},getBagsByLocalKeyId:function(E,T){return yr(i.safeContents,"localKeyId",E,T)}};if(r.version.charCodeAt(0)!==3){var s=new Error("PKCS#12 PFX of version other than 3 not supported.");throw s.version=r.version.charCodeAt(0),s}if(m.derToOid(r.contentType)!==ne.oids.data){var s=new Error("Only PKCS#12 PFX in password integrity mode supported.");throw s.oid=m.derToOid(r.contentType),s}var o=r.content.value[0];if(o.tagClass!==m.Class.UNIVERSAL||o.type!==m.Type.OCTETSTRING)throw new Error("PKCS#12 authSafe content data is not an OCTET STRING.");if(o=qa(o),r.mac){var u=null,f=0,l=m.derToOid(r.macAlgorithm);switch(l){case ne.oids.sha1:u=ve.md.sha1.create(),f=20;break;case ne.oids.sha256:u=ve.md.sha256.create(),f=32;break;case ne.oids.sha384:u=ve.md.sha384.create(),f=48;break;case ne.oids.sha512:u=ve.md.sha512.create(),f=64;break;case ne.oids.md5:u=ve.md.md5.create(),f=16;break}if(u===null)throw new Error("PKCS#12 uses unsupported MAC algorithm: "+l);var c=new ve.util.ByteBuffer(r.macSalt),g="macIterations"in r?parseInt(ve.util.bytesToHex(r.macIterations),16):1;if(!(g>=1))throw new Error("PKCS#12 MAC iteration count must be >= 1.");var y=Cr.generateKey(a,c,3,g,f,u),v=ve.hmac.create();v.start(u,y),v.update(o.value);var C=v.getMac();if(C.getBytes()!==r.macDigest)throw new Error("PKCS#12 MAC could not be verified. Invalid password?")}else if(Array.isArray(e.value)&&e.value.length>2)throw new Error("Invalid PKCS#12. macData field present but MAC was not validated.");return ju(i,o.value,t,a),i};function qa(e){if(e.composed||e.constructed){for(var t=ve.util.createBuffer(),a=0;a<e.value.length;++a)t.putBytes(e.value[a].value);e.composed=e.constructed=!1,e.value=t.getBytes()}return e}function ju(e,t,a,r){if(t=m.fromDer(t,a),t.tagClass!==m.Class.UNIVERSAL||t.type!==m.Type.SEQUENCE||t.constructed!==!0)throw new Error("PKCS#12 AuthenticatedSafe expected to be a SEQUENCE OF ContentInfo");for(var n=0;n<t.value.length;n++){var s=t.value[n],i={},o=[];if(!m.validate(s,Yi,i,o)){var u=new Error("Cannot read ContentInfo.");throw u.errors=o,u}var f={encrypted:!1},l=null,c=i.content.value[0];switch(m.derToOid(i.contentType)){case ne.oids.data:if(c.tagClass!==m.Class.UNIVERSAL||c.type!==m.Type.OCTETSTRING)throw new Error("PKCS#12 SafeContents Data is not an OCTET STRING.");l=qa(c).value;break;case ne.oids.encryptedData:l=Zu(c,r),f.encrypted=!0;break;default:var u=new Error("Unsupported PKCS#12 contentType.");throw u.contentType=m.derToOid(i.contentType),u}f.safeBags=$u(l,a,r),e.safeContents.push(f)}}function Zu(e,t){var a={},r=[];if(!m.validate(e,ve.pkcs7.asn1.encryptedDataValidator,a,r)){var n=new Error("Cannot read EncryptedContentInfo.");throw n.errors=r,n}var s=m.derToOid(a.contentType);if(s!==ne.oids.data){var n=new Error("PKCS#12 EncryptedContentInfo ContentType is not Data.");throw n.oid=s,n}s=m.derToOid(a.encAlgorithm);var i=ne.pbe.getCipher(s,a.encParameter,t),o=qa(a.encryptedContentAsn1),u=ve.util.createBuffer(o.value);if(i.update(u),!i.finish())throw new Error("Failed to decrypt PKCS#12 SafeContents.");return i.output.getBytes()}function $u(e,t,a){if(!t&&e.length===0)return[];if(e=m.fromDer(e,t),e.tagClass!==m.Class.UNIVERSAL||e.type!==m.Type.SEQUENCE||e.constructed!==!0)throw new Error("PKCS#12 SafeContents expected to be a SEQUENCE OF SafeBag.");for(var r=[],n=0;n<e.value.length;n++){var s=e.value[n],i={},o=[];if(!m.validate(s,Yu,i,o)){var u=new Error("Cannot read SafeBag.");throw u.errors=o,u}var f={type:m.derToOid(i.bagId),attributes:Ju(i.bagAttributes)};r.push(f);var l,c,g=i.bagValue.value[0];switch(f.type){case ne.oids.pkcs8ShroudedKeyBag:if(g=ne.decryptPrivateKeyInfo(g,a),g===null)throw new Error("Unable to decrypt PKCS#8 ShroudedKeyBag, wrong password?");case ne.oids.keyBag:try{f.key=ne.privateKeyFromAsn1(g)}catch{f.key=null,f.asn1=g}continue;case ne.oids.certBag:l=Wu,c=function(){if(m.derToOid(i.certId)!==ne.oids.x509Certificate){var v=new Error("Unsupported certificate type, only X.509 supported.");throw v.oid=m.derToOid(i.certId),v}var C=m.fromDer(i.cert,t);try{f.cert=ne.certificateFromAsn1(C,!0)}catch{f.cert=null,f.asn1=C}};break;default:var u=new Error("Unsupported PKCS#12 SafeBag type.");throw u.oid=f.type,u}if(l!==void 0&&!m.validate(g,l,i,o)){var u=new Error("Cannot read PKCS#12 "+l.name);throw u.errors=o,u}c()}return r}function Ju(e){var t={};if(e!==void 0)for(var a=0;a<e.length;++a){var r={},n=[];if(!m.validate(e[a],Xu,r,n)){var s=new Error("Cannot read PKCS#12 BagAttribute.");throw s.errors=n,s}var i=m.derToOid(r.oid);if(ne.oids[i]!==void 0){t[ne.oids[i]]=[];for(var o=0;o<r.values.length;++o)t[ne.oids[i]].push(r.values[o].value)}}return t}Cr.toPkcs12Asn1=function(e,t,a,r){r=r||{},r.saltSize=r.saltSize||8,r.count=r.count||2048,r.algorithm=r.algorithm||r.encAlgorithm||"aes128","useMac"in r||(r.useMac=!0),"localKeyId"in r||(r.localKeyId=null),"generateLocalKeyId"in r||(r.generateLocalKeyId=!0);var n=r.localKeyId,s;if(n!==null)n=ve.util.hexToBytes(n);else if(r.generateLocalKeyId)if(t){var i=ve.util.isArray(t)?t[0]:t;typeof i=="string"&&(i=ne.certificateFromPem(i));var o=ve.md.sha1.create();o.update(m.toDer(ne.certificateToAsn1(i)).getBytes()),n=o.digest().getBytes()}else n=ve.random.getBytes(20);var u=[];n!==null&&u.push(m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[m.create(m.Class.UNIVERSAL,m.Type.OID,!1,m.oidToDer(ne.oids.localKeyId).getBytes()),m.create(m.Class.UNIVERSAL,m.Type.SET,!0,[m.create(m.Class.UNIVERSAL,m.Type.OCTETSTRING,!1,n)])])),"friendlyName"in r&&u.push(m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[m.create(m.Class.UNIVERSAL,m.Type.OID,!1,m.oidToDer(ne.oids.friendlyName).getBytes()),m.create(m.Class.UNIVERSAL,m.Type.SET,!0,[m.create(m.Class.UNIVERSAL,m.Type.BMPSTRING,!1,r.friendlyName)])])),u.length>0&&(s=m.create(m.Class.UNIVERSAL,m.Type.SET,!0,u));var f=[],l=[];t!==null&&(ve.util.isArray(t)?l=t:l=[t]);for(var c=[],g=0;g<l.length;++g){t=l[g],typeof t=="string"&&(t=ne.certificateFromPem(t));var y=g===0?s:void 0,v=ne.certificateToAsn1(t),C=m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[m.create(m.Class.UNIVERSAL,m.Type.OID,!1,m.oidToDer(ne.oids.certBag).getBytes()),m.create(m.Class.CONTEXT_SPECIFIC,0,!0,[m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[m.create(m.Class.UNIVERSAL,m.Type.OID,!1,m.oidToDer(ne.oids.x509Certificate).getBytes()),m.create(m.Class.CONTEXT_SPECIFIC,0,!0,[m.create(m.Class.UNIVERSAL,m.Type.OCTETSTRING,!1,m.toDer(v).getBytes())])])]),y]);c.push(C)}if(c.length>0){var E=m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,c),T=m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[m.create(m.Class.UNIVERSAL,m.Type.OID,!1,m.oidToDer(ne.oids.data).getBytes()),m.create(m.Class.CONTEXT_SPECIFIC,0,!0,[m.create(m.Class.UNIVERSAL,m.Type.OCTETSTRING,!1,m.toDer(E).getBytes())])]);f.push(T)}var I=null;if(e!==null){var L=ne.wrapRsaPrivateKey(ne.privateKeyToAsn1(e));a===null?I=m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[m.create(m.Class.UNIVERSAL,m.Type.OID,!1,m.oidToDer(ne.oids.keyBag).getBytes()),m.create(m.Class.CONTEXT_SPECIFIC,0,!0,[L]),s]):I=m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[m.create(m.Class.UNIVERSAL,m.Type.OID,!1,m.oidToDer(ne.oids.pkcs8ShroudedKeyBag).getBytes()),m.create(m.Class.CONTEXT_SPECIFIC,0,!0,[ne.encryptPrivateKeyInfo(L,a,r)]),s]);var F=m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[I]),U=m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[m.create(m.Class.UNIVERSAL,m.Type.OID,!1,m.oidToDer(ne.oids.data).getBytes()),m.create(m.Class.CONTEXT_SPECIFIC,0,!0,[m.create(m.Class.UNIVERSAL,m.Type.OCTETSTRING,!1,m.toDer(F).getBytes())])]);f.push(U)}var K=m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,f),B;if(r.useMac){var o=ve.md.sha1.create(),_=new ve.util.ByteBuffer(ve.random.getBytes(r.saltSize)),b=r.count,e=Cr.generateKey(a,_,3,b,20),N=ve.hmac.create();N.start(o,e),N.update(m.toDer(K).getBytes());var w=N.getMac();B=m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[m.create(m.Class.UNIVERSAL,m.Type.OID,!1,m.oidToDer(ne.oids.sha1).getBytes()),m.create(m.Class.UNIVERSAL,m.Type.NULL,!1,"")]),m.create(m.Class.UNIVERSAL,m.Type.OCTETSTRING,!1,w.getBytes())]),m.create(m.Class.UNIVERSAL,m.Type.OCTETSTRING,!1,_.getBytes()),m.create(m.Class.UNIVERSAL,m.Type.INTEGER,!1,m.integerToDer(b).getBytes())])}return m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[m.create(m.Class.UNIVERSAL,m.Type.INTEGER,!1,m.integerToDer(3).getBytes()),m.create(m.Class.UNIVERSAL,m.Type.SEQUENCE,!0,[m.create(m.Class.UNIVERSAL,m.Type.OID,!1,m.oidToDer(ne.oids.data).getBytes()),m.create(m.Class.CONTEXT_SPECIFIC,0,!0,[m.create(m.Class.UNIVERSAL,m.Type.OCTETSTRING,!1,m.toDer(K).getBytes())])]),B])};Cr.generateKey=ve.pbe.generatePkcs12Key});var Qa=J((zl,Wi)=>{var Rt=re();ut();bt();Va();Kt();Fr();Ha();Xr();vr();ue();$r();var Ga=Rt.asn1,ar=Wi.exports=Rt.pki=Rt.pki||{};ar.pemToDer=function(e){var t=Rt.pem.decode(e)[0];if(t.procType&&t.procType.type==="ENCRYPTED")throw new Error("Could not convert PEM to DER; PEM is encrypted.");return Rt.util.createBuffer(t.body)};ar.privateKeyFromPem=function(e){var t=Rt.pem.decode(e)[0];if(t.type!=="PRIVATE KEY"&&t.type!=="RSA PRIVATE KEY"){var a=new Error('Could not convert private key from PEM; PEM header type is not "PRIVATE KEY" or "RSA PRIVATE KEY".');throw a.headerType=t.type,a}if(t.procType&&t.procType.type==="ENCRYPTED")throw new Error("Could not convert private key from PEM; PEM is encrypted.");var r=Ga.fromDer(t.body);return ar.privateKeyFromAsn1(r)};ar.privateKeyToPem=function(e,t){var a={type:"RSA PRIVATE KEY",body:Ga.toDer(ar.privateKeyToAsn1(e)).getBytes()};return Rt.pem.encode(a,{maxline:t})};ar.privateKeyInfoToPem=function(e,t){var a={type:"PRIVATE KEY",body:Ga.toDer(e).getBytes()};return Rt.pem.encode(a,{maxline:t})}});var Za=J((Yl,as)=>{var V=re();ut();Wt();Ur();Kt();Qa();et();Jt();ue();var ra=function(e,t,a,r){var n=V.util.createBuffer(),s=e.length>>1,i=s+(e.length&1),o=e.substr(0,i),u=e.substr(s,i),f=V.util.createBuffer(),l=V.hmac.create();a=t+a;var c=Math.ceil(r/16),g=Math.ceil(r/20);l.start("MD5",o);var y=V.util.createBuffer();f.putBytes(a);for(var v=0;v<c;++v)l.start(null,null),l.update(f.getBytes()),f.putBuffer(l.digest()),l.start(null,null),l.update(f.bytes()+a),y.putBuffer(l.digest());l.start("SHA1",u);var C=V.util.createBuffer();f.clear(),f.putBytes(a);for(var v=0;v<g;++v)l.start(null,null),l.update(f.getBytes()),f.putBuffer(l.digest()),l.start(null,null),l.update(f.bytes()+a),C.putBuffer(l.digest());return n.putBytes(V.util.xorBytes(y.getBytes(),C.getBytes(),r)),n},ef=function(e,t,a){var r=V.hmac.create();r.start("SHA1",e);var n=V.util.createBuffer();return n.putInt32(t[0]),n.putInt32(t[1]),n.putByte(a.type),n.putByte(a.version.major),n.putByte(a.version.minor),n.putInt16(a.length),n.putBytes(a.fragment.bytes()),r.update(n.getBytes()),r.digest().getBytes()},tf=function(e,t,a){var r=!1;try{var n=e.deflate(t.fragment.getBytes());t.fragment=V.util.createBuffer(n),t.length=n.length,r=!0}catch{}return r},rf=function(e,t,a){var r=!1;try{var n=e.inflate(t.fragment.getBytes());t.fragment=V.util.createBuffer(n),t.length=n.length,r=!0}catch{}return r},$e=function(e,t){var a=0;switch(t){case 1:a=e.getByte();break;case 2:a=e.getInt16();break;case 3:a=e.getInt24();break;case 4:a=e.getInt32();break}return V.util.createBuffer(e.getBytes(a))},nt=function(e,t,a){e.putInt(a.length(),t<<3),e.putBuffer(a)},p={};p.Versions={TLS_1_0:{major:3,minor:1},TLS_1_1:{major:3,minor:2},TLS_1_2:{major:3,minor:3}};p.SupportedVersions=[p.Versions.TLS_1_1,p.Versions.TLS_1_0];p.Version=p.SupportedVersions[0];p.MaxFragment=15360;p.ConnectionEnd={server:0,client:1};p.PRFAlgorithm={tls_prf_sha256:0};p.BulkCipherAlgorithm={none:null,rc4:0,des3:1,aes:2};p.CipherType={stream:0,block:1,aead:2};p.MACAlgorithm={none:null,hmac_md5:0,hmac_sha1:1,hmac_sha256:2,hmac_sha384:3,hmac_sha512:4};p.CompressionMethod={none:0,deflate:1};p.ContentType={change_cipher_spec:20,alert:21,handshake:22,application_data:23,heartbeat:24};p.HandshakeType={hello_request:0,client_hello:1,server_hello:2,certificate:11,server_key_exchange:12,certificate_request:13,server_hello_done:14,certificate_verify:15,client_key_exchange:16,finished:20};p.Alert={};p.Alert.Level={warning:1,fatal:2};p.Alert.Description={close_notify:0,unexpected_message:10,bad_record_mac:20,decryption_failed:21,record_overflow:22,decompression_failure:30,handshake_failure:40,bad_certificate:42,unsupported_certificate:43,certificate_revoked:44,certificate_expired:45,certificate_unknown:46,illegal_parameter:47,unknown_ca:48,access_denied:49,decode_error:50,decrypt_error:51,export_restriction:60,protocol_version:70,insufficient_security:71,internal_error:80,user_canceled:90,no_renegotiation:100};p.HeartbeatMessageType={heartbeat_request:1,heartbeat_response:2};p.CipherSuites={};p.getCipherSuite=function(e){var t=null;for(var a in p.CipherSuites){var r=p.CipherSuites[a];if(r.id[0]===e.charCodeAt(0)&&r.id[1]===e.charCodeAt(1)){t=r;break}}return t};p.handleUnexpected=function(e,t){var a=!e.open&&e.entity===p.ConnectionEnd.client;a||e.error(e,{message:"Unexpected message. Received TLS record out of order.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.unexpected_message}})};p.handleHelloRequest=function(e,t,a){!e.handshaking&&e.handshakes>0&&(p.queue(e,p.createAlert(e,{level:p.Alert.Level.warning,description:p.Alert.Description.no_renegotiation})),p.flush(e)),e.process()};p.parseHelloMessage=function(e,t,a){var r=null,n=e.entity===p.ConnectionEnd.client;if(a<38)e.error(e,{message:n?"Invalid ServerHello message. Message too short.":"Invalid ClientHello message. Message too short.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.illegal_parameter}});else{var s=t.fragment,i=s.length();if(r={version:{major:s.getByte(),minor:s.getByte()},random:V.util.createBuffer(s.getBytes(32)),session_id:$e(s,1),extensions:[]},n?(r.cipher_suite=s.getBytes(2),r.compression_method=s.getByte()):(r.cipher_suites=$e(s,2),r.compression_methods=$e(s,1)),i=a-(i-s.length()),i>0){for(var o=$e(s,2);o.length()>0;)r.extensions.push({type:[o.getByte(),o.getByte()],data:$e(o,2)});if(!n)for(var u=0;u<r.extensions.length;++u){var f=r.extensions[u];if(f.type[0]===0&&f.type[1]===0)for(var l=$e(f.data,2);l.length()>0;){var c=l.getByte();if(c!==0)break;e.session.extensions.server_name.serverNameList.push($e(l,2).getBytes())}}}if(e.session.version&&(r.version.major!==e.session.version.major||r.version.minor!==e.session.version.minor))return e.error(e,{message:"TLS version change is disallowed during renegotiation.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.protocol_version}});if(n)e.session.cipherSuite=p.getCipherSuite(r.cipher_suite);else for(var g=V.util.createBuffer(r.cipher_suites.bytes());g.length()>0&&(e.session.cipherSuite=p.getCipherSuite(g.getBytes(2)),e.session.cipherSuite===null););if(e.session.cipherSuite===null)return e.error(e,{message:"No cipher suites in common.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.handshake_failure},cipherSuite:V.util.bytesToHex(r.cipher_suite)});if(n){if(r.compression_method!==p.CompressionMethod.none)return e.error(e,{message:"Unsupported compression method.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.illegal_parameter}});e.session.compressionMethod=r.compression_method}else e.session.compressionMethod=p.CompressionMethod.none}return r};p.createSecurityParameters=function(e,t){var a=e.entity===p.ConnectionEnd.client,r=t.random.bytes(),n=a?e.session.sp.client_random:r,s=a?r:p.createRandom().getBytes();e.session.sp={entity:e.entity,prf_algorithm:p.PRFAlgorithm.tls_prf_sha256,bulk_cipher_algorithm:null,cipher_type:null,enc_key_length:null,block_length:null,fixed_iv_length:null,record_iv_length:null,mac_algorithm:null,mac_length:null,mac_key_length:null,compression_algorithm:e.session.compressionMethod,pre_master_secret:null,master_secret:null,client_random:n,server_random:s}};p.handleServerHello=function(e,t,a){var r=p.parseHelloMessage(e,t,a);if(!e.fail){if(r.version.minor<=e.version.minor)e.version.minor=r.version.minor;else return e.error(e,{message:"Incompatible TLS version.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.protocol_version}});e.session.version=e.version;var n=r.session_id.bytes();n.length>0&&n===e.session.id?(e.expect=$i,e.session.resuming=!0,e.session.sp.server_random=r.random.bytes()):(e.expect=nf,e.session.resuming=!1,p.createSecurityParameters(e,r)),e.session.id=n,e.process()}};p.handleClientHello=function(e,t,a){var r=p.parseHelloMessage(e,t,a);if(!e.fail){var n=r.session_id.bytes(),s=null;if(e.sessionCache&&(s=e.sessionCache.getSession(n),s===null?n="":(s.version.major!==r.version.major||s.version.minor>r.version.minor)&&(s=null,n="")),n.length===0&&(n=V.random.getBytes(32)),e.session.id=n,e.session.clientHelloVersion=r.version,e.session.sp={},s)e.version=e.session.version=s.version,e.session.sp=s.sp;else{for(var i,o=1;o<p.SupportedVersions.length&&(i=p.SupportedVersions[o],!(i.minor<=r.version.minor));++o);e.version={major:i.major,minor:i.minor},e.session.version=e.version}s!==null?(e.expect=Wa,e.session.resuming=!0,e.session.sp.client_random=r.random.bytes()):(e.expect=e.verifyClient!==!1?hf:Xa,e.session.resuming=!1,p.createSecurityParameters(e,r)),e.open=!0,p.queue(e,p.createRecord(e,{type:p.ContentType.handshake,data:p.createServerHello(e)})),e.session.resuming?(p.queue(e,p.createRecord(e,{type:p.ContentType.change_cipher_spec,data:p.createChangeCipherSpec()})),e.state.pending=p.createConnectionState(e),e.state.current.write=e.state.pending.write,p.queue(e,p.createRecord(e,{type:p.ContentType.handshake,data:p.createFinished(e)}))):(p.queue(e,p.createRecord(e,{type:p.ContentType.handshake,data:p.createCertificate(e)})),e.fail||(p.queue(e,p.createRecord(e,{type:p.ContentType.handshake,data:p.createServerKeyExchange(e)})),e.verifyClient!==!1&&p.queue(e,p.createRecord(e,{type:p.ContentType.handshake,data:p.createCertificateRequest(e)})),p.queue(e,p.createRecord(e,{type:p.ContentType.handshake,data:p.createServerHelloDone(e)})))),p.flush(e),e.process()}};p.handleCertificate=function(e,t,a){if(a<3)return e.error(e,{message:"Invalid Certificate message. Message too short.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.illegal_parameter}});var r=t.fragment,n={certificate_list:$e(r,3)},s,i,o=[];try{for(;n.certificate_list.length()>0;)s=$e(n.certificate_list,3),i=V.asn1.fromDer(s),s=V.pki.certificateFromAsn1(i,!0),o.push(s)}catch(f){return e.error(e,{message:"Could not parse certificate list.",cause:f,send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.bad_certificate}})}var u=e.entity===p.ConnectionEnd.client;(u||e.verifyClient===!0)&&o.length===0?e.error(e,{message:u?"No server certificate provided.":"No client certificate provided.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.illegal_parameter}}):o.length===0?e.expect=u?ji:Xa:(u?e.session.serverCertificate=o[0]:e.session.clientCertificate=o[0],p.verifyCertificateChain(e,o)&&(e.expect=u?ji:Xa)),e.process()};p.handleServerKeyExchange=function(e,t,a){if(a>0)return e.error(e,{message:"Invalid key parameters. Only RSA is supported.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.unsupported_certificate}});e.expect=sf,e.process()};p.handleClientKeyExchange=function(e,t,a){if(a<48)return e.error(e,{message:"Invalid key parameters. Only RSA is supported.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.unsupported_certificate}});var r=t.fragment,n={enc_pre_master_secret:$e(r,2).getBytes()},s=null;if(e.getPrivateKey)try{s=e.getPrivateKey(e,e.session.serverCertificate),s=V.pki.privateKeyFromPem(s)}catch(u){e.error(e,{message:"Could not get private key.",cause:u,send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.internal_error}})}if(s===null)return e.error(e,{message:"No private key set.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.internal_error}});try{var i=e.session.sp;i.pre_master_secret=s.decrypt(n.enc_pre_master_secret);var o=e.session.clientHelloVersion;if(o.major!==i.pre_master_secret.charCodeAt(0)||o.minor!==i.pre_master_secret.charCodeAt(1))throw new Error("TLS version rollback attack detected.")}catch{i.pre_master_secret=V.random.getBytes(48)}e.expect=Wa,e.session.clientCertificate!==null&&(e.expect=df),e.process()};p.handleCertificateRequest=function(e,t,a){if(a<3)return e.error(e,{message:"Invalid CertificateRequest. Message too short.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.illegal_parameter}});var r=t.fragment,n={certificate_types:$e(r,1),certificate_authorities:$e(r,2)};e.session.certificateRequest=n,e.expect=of,e.process()};p.handleCertificateVerify=function(e,t,a){if(a<2)return e.error(e,{message:"Invalid CertificateVerify. Message too short.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.illegal_parameter}});var r=t.fragment;r.read-=4;var n=r.bytes();r.read+=4;var s={signature:$e(r,2).getBytes()},i=V.util.createBuffer();i.putBuffer(e.session.md5.digest()),i.putBuffer(e.session.sha1.digest()),i=i.getBytes();try{var o=e.session.clientCertificate;if(!o.publicKey.verify(i,s.signature,"NONE"))throw new Error("CertificateVerify signature does not match.");e.session.md5.update(n),e.session.sha1.update(n)}catch{return e.error(e,{message:"Bad signature in CertificateVerify.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.handshake_failure}})}e.expect=Wa,e.process()};p.handleServerHelloDone=function(e,t,a){if(a>0)return e.error(e,{message:"Invalid ServerHelloDone message. Invalid length.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.record_overflow}});if(e.session.serverCertificate===null){var r={message:"No server certificate provided. Not enough security.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.insufficient_security}},n=0,s=e.verify(e,r.alert.description,n,[]);return s!==!0&&(s||s===0)&&(typeof s=="object"&&!V.util.isArray(s)?(s.message&&(r.message=s.message),s.alert&&(r.alert.description=s.alert)):typeof s=="number"&&(r.alert.description=s)),e.error(e,r)}e.session.certificateRequest!==null&&(t=p.createRecord(e,{type:p.ContentType.handshake,data:p.createCertificate(e)}),p.queue(e,t)),t=p.createRecord(e,{type:p.ContentType.handshake,data:p.createClientKeyExchange(e)}),p.queue(e,t),e.expect=lf;var i=function(o,u){o.session.certificateRequest!==null&&o.session.clientCertificate!==null&&p.queue(o,p.createRecord(o,{type:p.ContentType.handshake,data:p.createCertificateVerify(o,u)})),p.queue(o,p.createRecord(o,{type:p.ContentType.change_cipher_spec,data:p.createChangeCipherSpec()})),o.state.pending=p.createConnectionState(o),o.state.current.write=o.state.pending.write,p.queue(o,p.createRecord(o,{type:p.ContentType.handshake,data:p.createFinished(o)})),o.expect=$i,p.flush(o),o.process()};if(e.session.certificateRequest===null||e.session.clientCertificate===null)return i(e,null);p.getClientSignature(e,i)};p.handleChangeCipherSpec=function(e,t){if(t.fragment.getByte()!==1)return e.error(e,{message:"Invalid ChangeCipherSpec message received.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.illegal_parameter}});var a=e.entity===p.ConnectionEnd.client;(e.session.resuming&&a||!e.session.resuming&&!a)&&(e.state.pending=p.createConnectionState(e)),e.state.current.read=e.state.pending.read,(!e.session.resuming&&a||e.session.resuming&&!a)&&(e.state.pending=null),e.expect=a?uf:pf,e.process()};p.handleFinished=function(e,t,a){var r=t.fragment;r.read-=4;var n=r.bytes();r.read+=4;var s=t.fragment.getBytes();r=V.util.createBuffer(),r.putBuffer(e.session.md5.digest()),r.putBuffer(e.session.sha1.digest());var i=e.entity===p.ConnectionEnd.client,o=i?"server finished":"client finished",u=e.session.sp,f=12,l=ra;if(r=l(u.master_secret,o,r.getBytes(),f),r.getBytes()!==s)return e.error(e,{message:"Invalid verify_data in Finished message.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.decrypt_error}});e.session.md5.update(n),e.session.sha1.update(n),(e.session.resuming&&i||!e.session.resuming&&!i)&&(p.queue(e,p.createRecord(e,{type:p.ContentType.change_cipher_spec,data:p.createChangeCipherSpec()})),e.state.current.write=e.state.pending.write,e.state.pending=null,p.queue(e,p.createRecord(e,{type:p.ContentType.handshake,data:p.createFinished(e)}))),e.expect=i?ff:gf,e.handshaking=!1,++e.handshakes,e.peerCertificate=i?e.session.serverCertificate:e.session.clientCertificate,p.flush(e),e.isConnected=!0,e.connected(e),e.process()};p.handleAlert=function(e,t){var a=t.fragment,r={level:a.getByte(),description:a.getByte()},n;switch(r.description){case p.Alert.Description.close_notify:n="Connection closed.";break;case p.Alert.Description.unexpected_message:n="Unexpected message.";break;case p.Alert.Description.bad_record_mac:n="Bad record MAC.";break;case p.Alert.Description.decryption_failed:n="Decryption failed.";break;case p.Alert.Description.record_overflow:n="Record overflow.";break;case p.Alert.Description.decompression_failure:n="Decompression failed.";break;case p.Alert.Description.handshake_failure:n="Handshake failure.";break;case p.Alert.Description.bad_certificate:n="Bad certificate.";break;case p.Alert.Description.unsupported_certificate:n="Unsupported certificate.";break;case p.Alert.Description.certificate_revoked:n="Certificate revoked.";break;case p.Alert.Description.certificate_expired:n="Certificate expired.";break;case p.Alert.Description.certificate_unknown:n="Certificate unknown.";break;case p.Alert.Description.illegal_parameter:n="Illegal parameter.";break;case p.Alert.Description.unknown_ca:n="Unknown certificate authority.";break;case p.Alert.Description.access_denied:n="Access denied.";break;case p.Alert.Description.decode_error:n="Decode error.";break;case p.Alert.Description.decrypt_error:n="Decrypt error.";break;case p.Alert.Description.export_restriction:n="Export restriction.";break;case p.Alert.Description.protocol_version:n="Unsupported protocol version.";break;case p.Alert.Description.insufficient_security:n="Insufficient security.";break;case p.Alert.Description.internal_error:n="Internal error.";break;case p.Alert.Description.user_canceled:n="User canceled.";break;case p.Alert.Description.no_renegotiation:n="Renegotiation not supported.";break;default:n="Unknown error.";break}if(r.description===p.Alert.Description.close_notify)return e.close();e.error(e,{message:n,send:!1,origin:e.entity===p.ConnectionEnd.client?"server":"client",alert:r}),e.process()};p.handleHandshake=function(e,t){var a=t.fragment,r=a.getByte(),n=a.getInt24();if(n>a.length())return e.fragmented=t,t.fragment=V.util.createBuffer(),a.read-=4,e.process();e.fragmented=null,a.read-=4;var s=a.bytes(n+4);a.read+=4,r in ta[e.entity][e.expect]&&(e.session||e.entity===p.ConnectionEnd.server)?(e.entity===p.ConnectionEnd.server&&!e.open&&!e.fail&&(e.handshaking=!0,e.session={version:null,extensions:{server_name:{serverNameList:[]}},cipherSuite:null,compressionMethod:null,serverCertificate:null,clientCertificate:null,md5:V.md.md5.create(),sha1:V.md.sha1.create()}),r!==p.HandshakeType.hello_request&&r!==p.HandshakeType.certificate_verify&&r!==p.HandshakeType.finished&&(e.session.md5.update(s),e.session.sha1.update(s)),ta[e.entity][e.expect][r](e,t,n)):p.handleUnexpected(e,t)};p.handleApplicationData=function(e,t){e.data.putBuffer(t.fragment),e.dataReady(e),e.process()};p.handleHeartbeat=function(e,t){var a=t.fragment,r=a.getByte(),n=a.getInt16(),s=a.getBytes(n);if(r===p.HeartbeatMessageType.heartbeat_request){if(e.handshakes===0||e.handshaking||n>s.length)return e.process();p.queue(e,p.createRecord(e,{type:p.ContentType.heartbeat,data:p.createHeartbeat(p.HeartbeatMessageType.heartbeat_response,s)})),p.flush(e)}else if(r===p.HeartbeatMessageType.heartbeat_response){if(s!==e.expectedHeartbeatPayload)return e.process();e.heartbeatReceived&&e.heartbeatReceived(e,V.util.createBuffer(s))}e.process()};var af=0,nf=1,ji=2,sf=3,of=4,$i=5,uf=6,ff=7,lf=8,cf=0,hf=1,Xa=2,df=3,Wa=4,pf=5,gf=6,d=p.handleUnexpected,Ji=p.handleChangeCipherSpec,Re=p.handleAlert,Xe=p.handleHandshake,es=p.handleApplicationData,Le=p.handleHeartbeat,ja=[];ja[p.ConnectionEnd.client]=[[d,Re,Xe,d,Le],[d,Re,Xe,d,Le],[d,Re,Xe,d,Le],[d,Re,Xe,d,Le],[d,Re,Xe,d,Le],[Ji,Re,d,d,Le],[d,Re,Xe,d,Le],[d,Re,Xe,es,Le],[d,Re,Xe,d,Le]];ja[p.ConnectionEnd.server]=[[d,Re,Xe,d,Le],[d,Re,Xe,d,Le],[d,Re,Xe,d,Le],[d,Re,Xe,d,Le],[Ji,Re,d,d,Le],[d,Re,Xe,d,Le],[d,Re,Xe,es,Le],[d,Re,Xe,d,Le]];var Lt=p.handleHelloRequest,vf=p.handleServerHello,ts=p.handleCertificate,Zi=p.handleServerKeyExchange,za=p.handleCertificateRequest,Jr=p.handleServerHelloDone,rs=p.handleFinished,ta=[];ta[p.ConnectionEnd.client]=[[d,d,vf,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d],[Lt,d,d,d,d,d,d,d,d,d,d,ts,Zi,za,Jr,d,d,d,d,d,d],[Lt,d,d,d,d,d,d,d,d,d,d,d,Zi,za,Jr,d,d,d,d,d,d],[Lt,d,d,d,d,d,d,d,d,d,d,d,d,za,Jr,d,d,d,d,d,d],[Lt,d,d,d,d,d,d,d,d,d,d,d,d,d,Jr,d,d,d,d,d,d],[Lt,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d],[Lt,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,rs],[Lt,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d],[Lt,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d]];var yf=p.handleClientHello,Cf=p.handleClientKeyExchange,mf=p.handleCertificateVerify;ta[p.ConnectionEnd.server]=[[d,yf,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d],[d,d,d,d,d,d,d,d,d,d,d,ts,d,d,d,d,d,d,d,d,d],[d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,Cf,d,d,d,d],[d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,mf,d,d,d,d,d],[d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d],[d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,rs],[d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d],[d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d,d]];p.generateKeys=function(e,t){var a=ra,r=t.client_random+t.server_random;e.session.resuming||(t.master_secret=a(t.pre_master_secret,"master secret",r,48).bytes(),t.pre_master_secret=null),r=t.server_random+t.client_random;var n=2*t.mac_key_length+2*t.enc_key_length,s=e.version.major===p.Versions.TLS_1_0.major&&e.version.minor===p.Versions.TLS_1_0.minor;s&&(n+=2*t.fixed_iv_length);var i=a(t.master_secret,"key expansion",r,n),o={client_write_MAC_key:i.getBytes(t.mac_key_length),server_write_MAC_key:i.getBytes(t.mac_key_length),client_write_key:i.getBytes(t.enc_key_length),server_write_key:i.getBytes(t.enc_key_length)};return s&&(o.client_write_IV=i.getBytes(t.fixed_iv_length),o.server_write_IV=i.getBytes(t.fixed_iv_length)),o};p.createConnectionState=function(e){var t=e.entity===p.ConnectionEnd.client,a=function(){var s={sequenceNumber:[0,0],macKey:null,macLength:0,macFunction:null,cipherState:null,cipherFunction:function(i){return!0},compressionState:null,compressFunction:function(i){return!0},updateSequenceNumber:function(){s.sequenceNumber[1]===4294967295?(s.sequenceNumber[1]=0,++s.sequenceNumber[0]):++s.sequenceNumber[1]}};return s},r={read:a(),write:a()};if(r.read.update=function(s,i){return r.read.cipherFunction(i,r.read)?r.read.compressFunction(s,i,r.read)||s.error(s,{message:"Could not decompress record.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.decompression_failure}}):s.error(s,{message:"Could not decrypt record or bad MAC.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.bad_record_mac}}),!s.fail},r.write.update=function(s,i){return r.write.compressFunction(s,i,r.write)?r.write.cipherFunction(i,r.write)||s.error(s,{message:"Could not encrypt record.",send:!1,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.internal_error}}):s.error(s,{message:"Could not compress record.",send:!1,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.internal_error}}),!s.fail},e.session){var n=e.session.sp;switch(e.session.cipherSuite.initSecurityParameters(n),n.keys=p.generateKeys(e,n),r.read.macKey=t?n.keys.server_write_MAC_key:n.keys.client_write_MAC_key,r.write.macKey=t?n.keys.client_write_MAC_key:n.keys.server_write_MAC_key,e.session.cipherSuite.initConnectionState(r,e,n),n.compression_algorithm){case p.CompressionMethod.none:break;case p.CompressionMethod.deflate:r.read.compressFunction=rf,r.write.compressFunction=tf;break;default:throw new Error("Unsupported compression algorithm.")}}return r};p.createRandom=function(){var e=new Date,t=+e+e.getTimezoneOffset()*6e4,a=V.util.createBuffer();return a.putInt32(t),a.putBytes(V.random.getBytes(28)),a};p.createRecord=function(e,t){if(!t.data)return null;var a={type:t.type,version:{major:e.version.major,minor:e.version.minor},length:t.data.length(),fragment:t.data};return a};p.createAlert=function(e,t){var a=V.util.createBuffer();return a.putByte(t.level),a.putByte(t.description),p.createRecord(e,{type:p.ContentType.alert,data:a})};p.createClientHello=function(e){e.session.clientHelloVersion={major:e.version.major,minor:e.version.minor};for(var t=V.util.createBuffer(),a=0;a<e.cipherSuites.length;++a){var r=e.cipherSuites[a];t.putByte(r.id[0]),t.putByte(r.id[1])}var n=t.length(),s=V.util.createBuffer();s.putByte(p.CompressionMethod.none);var i=s.length(),o=V.util.createBuffer();if(e.virtualHost){var u=V.util.createBuffer();u.putByte(0),u.putByte(0);var f=V.util.createBuffer();f.putByte(0),nt(f,2,V.util.createBuffer(e.virtualHost));var l=V.util.createBuffer();nt(l,2,f),nt(u,2,l),o.putBuffer(u)}var c=o.length();c>0&&(c+=2);var g=e.session.id,y=g.length+1+2+4+28+2+n+1+i+c,v=V.util.createBuffer();return v.putByte(p.HandshakeType.client_hello),v.putInt24(y),v.putByte(e.version.major),v.putByte(e.version.minor),v.putBytes(e.session.sp.client_random),nt(v,1,V.util.createBuffer(g)),nt(v,2,t),nt(v,1,s),c>0&&nt(v,2,o),v};p.createServerHello=function(e){var t=e.session.id,a=t.length+1+2+4+28+2+1,r=V.util.createBuffer();return r.putByte(p.HandshakeType.server_hello),r.putInt24(a),r.putByte(e.version.major),r.putByte(e.version.minor),r.putBytes(e.session.sp.server_random),nt(r,1,V.util.createBuffer(t)),r.putByte(e.session.cipherSuite.id[0]),r.putByte(e.session.cipherSuite.id[1]),r.putByte(e.session.compressionMethod),r};p.createCertificate=function(e){var t=e.entity===p.ConnectionEnd.client,a=null;if(e.getCertificate){var r;t?r=e.session.certificateRequest:r=e.session.extensions.server_name.serverNameList,a=e.getCertificate(e,r)}var n=V.util.createBuffer();if(a!==null)try{V.util.isArray(a)||(a=[a]);for(var s=null,i=0;i<a.length;++i){var o=V.pem.decode(a[i])[0];if(o.type!=="CERTIFICATE"&&o.type!=="X509 CERTIFICATE"&&o.type!=="TRUSTED CERTIFICATE"){var u=new Error('Could not convert certificate from PEM; PEM header type is not "CERTIFICATE", "X509 CERTIFICATE", or "TRUSTED CERTIFICATE".');throw u.headerType=o.type,u}if(o.procType&&o.procType.type==="ENCRYPTED")throw new Error("Could not convert certificate from PEM; PEM is encrypted.");var f=V.util.createBuffer(o.body);s===null&&(s=V.asn1.fromDer(f.bytes(),!1));var l=V.util.createBuffer();nt(l,3,f),n.putBuffer(l)}a=V.pki.certificateFromAsn1(s),t?e.session.clientCertificate=a:e.session.serverCertificate=a}catch(y){return e.error(e,{message:"Could not send certificate list.",cause:y,send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.bad_certificate}})}var c=3+n.length(),g=V.util.createBuffer();return g.putByte(p.HandshakeType.certificate),g.putInt24(c),nt(g,3,n),g};p.createClientKeyExchange=function(e){var t=V.util.createBuffer();t.putByte(e.session.clientHelloVersion.major),t.putByte(e.session.clientHelloVersion.minor),t.putBytes(V.random.getBytes(46));var a=e.session.sp;a.pre_master_secret=t.getBytes();var r=e.session.serverCertificate.publicKey;t=r.encrypt(a.pre_master_secret);var n=t.length+2,s=V.util.createBuffer();return s.putByte(p.HandshakeType.client_key_exchange),s.putInt24(n),s.putInt16(t.length),s.putBytes(t),s};p.createServerKeyExchange=function(e){var t=0,a=V.util.createBuffer();return t>0&&(a.putByte(p.HandshakeType.server_key_exchange),a.putInt24(t)),a};p.getClientSignature=function(e,t){var a=V.util.createBuffer();a.putBuffer(e.session.md5.digest()),a.putBuffer(e.session.sha1.digest()),a=a.getBytes(),e.getSignature=e.getSignature||function(r,n,s){var i=null;if(r.getPrivateKey)try{i=r.getPrivateKey(r,r.session.clientCertificate),i=V.pki.privateKeyFromPem(i)}catch(o){r.error(r,{message:"Could not get private key.",cause:o,send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.internal_error}})}i===null?r.error(r,{message:"No private key set.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.internal_error}}):n=i.sign(n,null),s(r,n)},e.getSignature(e,a,t)};p.createCertificateVerify=function(e,t){var a=t.length+2,r=V.util.createBuffer();return r.putByte(p.HandshakeType.certificate_verify),r.putInt24(a),r.putInt16(t.length),r.putBytes(t),r};p.createCertificateRequest=function(e){var t=V.util.createBuffer();t.putByte(1);var a=V.util.createBuffer();for(var r in e.caStore.certs){var n=e.caStore.certs[r],s=V.pki.distinguishedNameToAsn1(n.subject),i=V.asn1.toDer(s);a.putInt16(i.length()),a.putBuffer(i)}var o=1+t.length()+2+a.length(),u=V.util.createBuffer();return u.putByte(p.HandshakeType.certificate_request),u.putInt24(o),nt(u,1,t),nt(u,2,a),u};p.createServerHelloDone=function(e){var t=V.util.createBuffer();return t.putByte(p.HandshakeType.server_hello_done),t.putInt24(0),t};p.createChangeCipherSpec=function(){var e=V.util.createBuffer();return e.putByte(1),e};p.createFinished=function(e){var t=V.util.createBuffer();t.putBuffer(e.session.md5.digest()),t.putBuffer(e.session.sha1.digest());var a=e.entity===p.ConnectionEnd.client,r=e.session.sp,n=12,s=ra,i=a?"client finished":"server finished";t=s(r.master_secret,i,t.getBytes(),n);var o=V.util.createBuffer();return o.putByte(p.HandshakeType.finished),o.putInt24(t.length()),o.putBuffer(t),o};p.createHeartbeat=function(e,t,a){typeof a>"u"&&(a=t.length);var r=V.util.createBuffer();r.putByte(e),r.putInt16(a),r.putBytes(t);var n=r.length(),s=Math.max(16,n-a-3);return r.putBytes(V.random.getBytes(s)),r};p.queue=function(e,t){if(t&&!(t.fragment.length()===0&&(t.type===p.ContentType.handshake||t.type===p.ContentType.alert||t.type===p.ContentType.change_cipher_spec))){if(t.type===p.ContentType.handshake){var a=t.fragment.bytes();e.session.md5.update(a),e.session.sha1.update(a),a=null}var r;if(t.fragment.length()<=p.MaxFragment)r=[t];else{r=[];for(var n=t.fragment.bytes();n.length>p.MaxFragment;)r.push(p.createRecord(e,{type:t.type,data:V.util.createBuffer(n.slice(0,p.MaxFragment))})),n=n.slice(p.MaxFragment);n.length>0&&r.push(p.createRecord(e,{type:t.type,data:V.util.createBuffer(n)}))}for(var s=0;s<r.length&&!e.fail;++s){var i=r[s],o=e.state.current.write;o.update(e,i)&&e.records.push(i)}}};p.flush=function(e){for(var t=0;t<e.records.length;++t){var a=e.records[t];e.tlsData.putByte(a.type),e.tlsData.putByte(a.version.major),e.tlsData.putByte(a.version.minor),e.tlsData.putInt16(a.fragment.length()),e.tlsData.putBuffer(e.records[t].fragment)}return e.records=[],e.tlsDataReady(e)};var Ya=function(e){switch(e){case!0:return!0;case V.pki.certificateError.bad_certificate:return p.Alert.Description.bad_certificate;case V.pki.certificateError.unsupported_certificate:return p.Alert.Description.unsupported_certificate;case V.pki.certificateError.certificate_revoked:return p.Alert.Description.certificate_revoked;case V.pki.certificateError.certificate_expired:return p.Alert.Description.certificate_expired;case V.pki.certificateError.certificate_unknown:return p.Alert.Description.certificate_unknown;case V.pki.certificateError.unknown_ca:return p.Alert.Description.unknown_ca;default:return p.Alert.Description.bad_certificate}},xf=function(e){switch(e){case!0:return!0;case p.Alert.Description.bad_certificate:return V.pki.certificateError.bad_certificate;case p.Alert.Description.unsupported_certificate:return V.pki.certificateError.unsupported_certificate;case p.Alert.Description.certificate_revoked:return V.pki.certificateError.certificate_revoked;case p.Alert.Description.certificate_expired:return V.pki.certificateError.certificate_expired;case p.Alert.Description.certificate_unknown:return V.pki.certificateError.certificate_unknown;case p.Alert.Description.unknown_ca:return V.pki.certificateError.unknown_ca;default:return V.pki.certificateError.bad_certificate}};p.verifyCertificateChain=function(e,t){try{var a={};for(var r in e.verifyOptions)a[r]=e.verifyOptions[r];a.verify=function(s,i,o){var u=Ya(s),f=e.verify(e,s,i,o);if(f!==!0){if(typeof f=="object"&&!V.util.isArray(f)){var l=new Error("The application rejected the certificate.");throw l.send=!0,l.alert={level:p.Alert.Level.fatal,description:p.Alert.Description.bad_certificate},f.message&&(l.message=f.message),f.alert&&(l.alert.description=f.alert),l}f!==s&&(f=xf(f))}return f},V.pki.verifyCertificateChain(e.caStore,t,a)}catch(s){var n=s;(typeof n!="object"||V.util.isArray(n))&&(n={send:!0,alert:{level:p.Alert.Level.fatal,description:Ya(s)}}),"send"in n||(n.send=!0),"alert"in n||(n.alert={level:p.Alert.Level.fatal,description:Ya(n.error)}),e.error(e,n)}return!e.fail};p.createSessionCache=function(e,t){var a=null;if(e&&e.getSession&&e.setSession&&e.order)a=e;else{a={},a.cache=e||{},a.capacity=Math.max(t||100,1),a.order=[];for(var r in e)a.order.length<=t?a.order.push(r):delete e[r];a.getSession=function(n){var s=null,i=null;if(n?i=V.util.bytesToHex(n):a.order.length>0&&(i=a.order[0]),i!==null&&i in a.cache){s=a.cache[i],delete a.cache[i];for(var o in a.order)if(a.order[o]===i){a.order.splice(o,1);break}}return s},a.setSession=function(n,s){if(a.order.length===a.capacity){var i=a.order.shift();delete a.cache[i]}var i=V.util.bytesToHex(n);a.order.push(i),a.cache[i]=s}}return a};p.createConnection=function(e){var t=null;e.caStore?V.util.isArray(e.caStore)?t=V.pki.createCaStore(e.caStore):t=e.caStore:t=V.pki.createCaStore();var a=e.cipherSuites||null;if(a===null){a=[];for(var r in p.CipherSuites)a.push(p.CipherSuites[r])}var n=e.server?p.ConnectionEnd.server:p.ConnectionEnd.client,s=e.sessionCache?p.createSessionCache(e.sessionCache):null,i={version:{major:p.Version.major,minor:p.Version.minor},entity:n,sessionId:e.sessionId,caStore:t,sessionCache:s,cipherSuites:a,connected:e.connected,virtualHost:e.virtualHost||null,verifyClient:e.verifyClient||!1,verify:e.verify||function(y,v,C,E){return v},verifyOptions:e.verifyOptions||{},getCertificate:e.getCertificate||null,getPrivateKey:e.getPrivateKey||null,getSignature:e.getSignature||null,input:V.util.createBuffer(),tlsData:V.util.createBuffer(),data:V.util.createBuffer(),tlsDataReady:e.tlsDataReady,dataReady:e.dataReady,heartbeatReceived:e.heartbeatReceived,closed:e.closed,error:function(y,v){v.origin=v.origin||(y.entity===p.ConnectionEnd.client?"client":"server"),v.send&&(p.queue(y,p.createAlert(y,v.alert)),p.flush(y));var C=v.fatal!==!1;C&&(y.fail=!0),e.error(y,v),C&&y.close(!1)},deflate:e.deflate||null,inflate:e.inflate||null};i.reset=function(y){i.version={major:p.Version.major,minor:p.Version.minor},i.record=null,i.session=null,i.peerCertificate=null,i.state={pending:null,current:null},i.expect=i.entity===p.ConnectionEnd.client?af:cf,i.fragmented=null,i.records=[],i.open=!1,i.handshakes=0,i.handshaking=!1,i.isConnected=!1,i.fail=!(y||typeof y>"u"),i.input.clear(),i.tlsData.clear(),i.data.clear(),i.state.current=p.createConnectionState(i)},i.reset();var o=function(y,v){var C=v.type-p.ContentType.change_cipher_spec,E=ja[y.entity][y.expect];C in E?E[C](y,v):p.handleUnexpected(y,v)},u=function(y){var v=0,C=y.input,E=C.length();if(E<5)v=5-E;else{y.record={type:C.getByte(),version:{major:C.getByte(),minor:C.getByte()},length:C.getInt16(),fragment:V.util.createBuffer(),ready:!1};var T=y.record.version.major===y.version.major;T&&y.session&&y.session.version&&(T=y.record.version.minor===y.version.minor),T||y.error(y,{message:"Incompatible TLS version.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.protocol_version}})}return v},f=function(y){var v=0,C=y.input,E=C.length();if(E<y.record.length)v=y.record.length-E;else{y.record.fragment.putBytes(C.getBytes(y.record.length)),C.compact();var T=y.state.current.read;if(T.update(y,y.record)){if(y.fragmented!==null)if(y.fragmented.type===y.record.type)y.fragmented.fragment.putBuffer(y.record.fragment),y.record=y.fragmented;else return y.error(y,{message:"Invalid fragmented record.",send:!0,alert:{level:p.Alert.Level.fatal,description:p.Alert.Description.unexpected_message}}),v;y.record.ready=!0}}return v};i.handshake=function(y){if(i.entity!==p.ConnectionEnd.client)i.error(i,{message:"Cannot initiate handshake as a server.",fatal:!1});else if(i.handshaking)i.error(i,{message:"Handshake already in progress.",fatal:!1});else{i.fail&&!i.open&&i.handshakes===0&&(i.fail=!1),i.handshaking=!0,y=y||"";var v=null;y.length>0&&(i.sessionCache&&(v=i.sessionCache.getSession(y)),v===null&&(y="")),y.length===0&&i.sessionCache&&(v=i.sessionCache.getSession(),v!==null&&(y=v.id)),i.session={id:y,version:null,cipherSuite:null,compressionMethod:null,serverCertificate:null,certificateRequest:null,clientCertificate:null,sp:{},md5:V.md.md5.create(),sha1:V.md.sha1.create()},v&&(i.version=v.version,i.session.sp=v.sp),i.session.sp.client_random=p.createRandom().getBytes(),i.open=!0,p.queue(i,p.createRecord(i,{type:p.ContentType.handshake,data:p.createClientHello(i)})),p.flush(i)}};var l=!1,c=!1,g=function(y){var v=0;return y.fail||(y.record!==null&&y.record.ready&&y.record.fragment.isEmpty()&&(y.record=null),y.record===null&&(v=u(y)),!y.fail&&y.record!==null&&!y.record.ready&&(v=f(y)),!y.fail&&y.record!==null&&y.record.ready&&o(y,y.record)),v};return i.process=function(y){var v=0;if(y&&i.input.putBytes(y),l&&typeof y>"u")return c=!0,v;var C=l,E=c;l=!0,c=!1;try{for(v=g(i);c;)c=!1,g(i)}finally{l=C,c=E}return v},i.prepare=function(y){return p.queue(i,p.createRecord(i,{type:p.ContentType.application_data,data:V.util.createBuffer(y)})),p.flush(i)},i.prepareHeartbeatRequest=function(y,v){return y instanceof V.util.ByteBuffer&&(y=y.bytes()),typeof v>"u"&&(v=y.length),i.expectedHeartbeatPayload=y,p.queue(i,p.createRecord(i,{type:p.ContentType.heartbeat,data:p.createHeartbeat(p.HeartbeatMessageType.heartbeat_request,y,v)})),p.flush(i)},i.close=function(y){if(!i.fail&&i.sessionCache&&i.session){var v={id:i.session.id,version:i.session.version,sp:i.session.sp};v.sp.keys=null,i.sessionCache.setSession(v.id,v)}i.open&&(i.open=!1,i.input.clear(),(i.isConnected||i.handshaking)&&(i.isConnected=i.handshaking=!1,p.queue(i,p.createAlert(i,{level:p.Alert.Level.warning,description:p.Alert.Description.close_notify})),p.flush(i)),i.closed(i)),i.reset(y)},i};as.exports=V.tls=V.tls||{};for(ea in p)typeof p[ea]!="function"&&(V.tls[ea]=p[ea]);var ea;V.tls.prf_tls1=ra;V.tls.hmac_sha1=ef;V.tls.createSessionCache=p.createSessionCache;V.tls.createConnection=p.createConnection});var ss=J((Xl,is)=>{var kt=re();Bt();Za();var it=is.exports=kt.tls;it.CipherSuites.TLS_RSA_WITH_AES_128_CBC_SHA={id:[0,47],name:"TLS_RSA_WITH_AES_128_CBC_SHA",initSecurityParameters:function(e){e.bulk_cipher_algorithm=it.BulkCipherAlgorithm.aes,e.cipher_type=it.CipherType.block,e.enc_key_length=16,e.block_length=16,e.fixed_iv_length=16,e.record_iv_length=16,e.mac_algorithm=it.MACAlgorithm.hmac_sha1,e.mac_length=20,e.mac_key_length=20},initConnectionState:ns};it.CipherSuites.TLS_RSA_WITH_AES_256_CBC_SHA={id:[0,53],name:"TLS_RSA_WITH_AES_256_CBC_SHA",initSecurityParameters:function(e){e.bulk_cipher_algorithm=it.BulkCipherAlgorithm.aes,e.cipher_type=it.CipherType.block,e.enc_key_length=32,e.block_length=16,e.fixed_iv_length=16,e.record_iv_length=16,e.mac_algorithm=it.MACAlgorithm.hmac_sha1,e.mac_length=20,e.mac_key_length=20},initConnectionState:ns};function ns(e,t,a){var r=t.entity===kt.tls.ConnectionEnd.client;e.read.cipherState={init:!1,cipher:kt.cipher.createDecipher("AES-CBC",r?a.keys.server_write_key:a.keys.client_write_key),iv:r?a.keys.server_write_IV:a.keys.client_write_IV},e.write.cipherState={init:!1,cipher:kt.cipher.createCipher("AES-CBC",r?a.keys.client_write_key:a.keys.server_write_key),iv:r?a.keys.client_write_IV:a.keys.server_write_IV},e.read.cipherFunction=Af,e.write.cipherFunction=Ef,e.read.macLength=e.write.macLength=a.mac_length,e.read.macFunction=e.write.macFunction=it.hmac_sha1}function Ef(e,t){var a=!1,r=t.macFunction(t.macKey,t.sequenceNumber,e);e.fragment.putBytes(r),t.updateSequenceNumber();var n;e.version.minor===it.Versions.TLS_1_0.minor?n=t.cipherState.init?null:t.cipherState.iv:n=kt.random.getBytesSync(16),t.cipherState.init=!0;var s=t.cipherState.cipher;return s.start({iv:n}),e.version.minor>=it.Versions.TLS_1_1.minor&&s.output.putBytes(n),s.update(e.fragment),s.finish(Sf)&&(e.fragment=s.output,e.length=e.fragment.length(),a=!0),a}function Sf(e,t,a){if(!a){var r=e-t.length()%e;t.fillWithByte(r-1,r)}return!0}function Tf(e,t,a){var r=!0;if(a){for(var n=t.length(),s=t.last(),i=n-1-s;i<n-1;++i)r=r&&t.at(i)==s;r&&t.truncate(s+1)}return r}function Af(e,t){var a=!1,r;e.version.minor===it.Versions.TLS_1_0.minor?r=t.cipherState.init?null:t.cipherState.iv:r=e.fragment.getBytes(16),t.cipherState.init=!0;var n=t.cipherState.cipher;n.start({iv:r}),n.update(e.fragment),a=n.finish(Tf);var s=t.macLength,i=kt.random.getBytesSync(s),o=n.output.length();o>=s?(e.fragment=n.output.getBytes(o-s),i=n.output.getBytes(s)):e.fragment=n.output.getBytes(),e.fragment=kt.util.createBuffer(e.fragment),e.length=e.fragment.length();var u=t.macFunction(t.macKey,t.sequenceNumber,e);return t.updateSequenceNumber(),a=If(t.macKey,i,u)&&a,a}function If(e,t,a){var r=kt.hmac.create();return r.start("SHA1",e),r.update(t),t=r.digest().getBytes(),r.start(null,null),r.update(a),a=r.digest().getBytes(),t===a}});var en=J((Wl,ls)=>{var Ce=re();lt();ue();var mr=ls.exports=Ce.sha512=Ce.sha512||{};Ce.md.sha512=Ce.md.algorithms.sha512=mr;var us=Ce.sha384=Ce.sha512.sha384=Ce.sha512.sha384||{};us.create=function(){return mr.create("SHA-384")};Ce.md.sha384=Ce.md.algorithms.sha384=us;Ce.sha512.sha256=Ce.sha512.sha256||{create:function(){return mr.create("SHA-512/256")}};Ce.md["sha512/256"]=Ce.md.algorithms["sha512/256"]=Ce.sha512.sha256;Ce.sha512.sha224=Ce.sha512.sha224||{create:function(){return mr.create("SHA-512/224")}};Ce.md["sha512/224"]=Ce.md.algorithms["sha512/224"]=Ce.sha512.sha224;mr.create=function(e){if(fs||Bf(),typeof e>"u"&&(e="SHA-512"),!(e in Qt))throw new Error("Invalid SHA-512 algorithm: "+e);for(var t=Qt[e],a=null,r=Ce.util.createBuffer(),n=new Array(80),s=0;s<80;++s)n[s]=new Array(2);var i=64;switch(e){case"SHA-384":i=48;break;case"SHA-512/256":i=32;break;case"SHA-512/224":i=28;break}var o={algorithm:e.replace("-","").toLowerCase(),blockLength:128,digestLength:i,messageLength:0,fullMessageLength:null,messageLengthSize:16};return o.start=function(){o.messageLength=0,o.fullMessageLength=o.messageLength128=[];for(var u=o.messageLengthSize/4,f=0;f<u;++f)o.fullMessageLength.push(0);r=Ce.util.createBuffer(),a=new Array(t.length);for(var f=0;f<t.length;++f)a[f]=t[f].slice(0);return o},o.start(),o.update=function(u,f){f==="utf8"&&(u=Ce.util.encodeUtf8(u));var l=u.length;o.messageLength+=l,l=[l/4294967296>>>0,l>>>0];for(var c=o.fullMessageLength.length-1;c>=0;--c)o.fullMessageLength[c]+=l[1],l[1]=l[0]+(o.fullMessageLength[c]/4294967296>>>0),o.fullMessageLength[c]=o.fullMessageLength[c]>>>0,l[0]=l[1]/4294967296>>>0;return r.putBytes(u),os(a,n,r),(r.read>2048||r.length()===0)&&r.compact(),o},o.digest=function(){var u=Ce.util.createBuffer();u.putBytes(r.bytes());var f=o.fullMessageLength[o.fullMessageLength.length-1]+o.messageLengthSize,l=f&o.blockLength-1;u.putBytes($a.substr(0,o.blockLength-l));for(var c,g,y=o.fullMessageLength[0]*8,v=0;v<o.fullMessageLength.length-1;++v)c=o.fullMessageLength[v+1]*8,g=c/4294967296>>>0,y+=g,u.putInt32(y>>>0),y=c>>>0;u.putInt32(y);for(var C=new Array(a.length),v=0;v<a.length;++v)C[v]=a[v].slice(0);os(C,n,u);var E=Ce.util.createBuffer(),T;e==="SHA-512"?T=C.length:e==="SHA-384"?T=C.length-2:T=C.length-4;for(var v=0;v<T;++v)E.putInt32(C[v][0]),(v!==T-1||e!=="SHA-512/224")&&E.putInt32(C[v][1]);return E},o};var $a=null,fs=!1,Ja=null,Qt=null;function Bf(){$a="\\x80",$a+=Ce.util.fillString("\\0",128),Ja=[[1116352408,3609767458],[1899447441,602891725],[3049323471,3964484399],[3921009573,2173295548],[961987163,4081628472],[1508970993,3053834265],[2453635748,2937671579],[2870763221,3664609560],[3624381080,2734883394],[310598401,1164996542],[607225278,1323610764],[1426881987,3590304994],[1925078388,4068182383],[2162078206,991336113],[2614888103,633803317],[3248222580,3479774868],[3835390401,2666613458],[4022224774,944711139],[264347078,2341262773],[604807628,2007800933],[770255983,1495990901],[1249150122,1856431235],[1555081692,3175218132],[1996064986,2198950837],[2554220882,3999719339],[2821834349,766784016],[2952996808,2566594879],[3210313671,3203337956],[3336571891,1034457026],[3584528711,2466948901],[113926993,3758326383],[338241895,168717936],[666307205,1188179964],[773529912,1546045734],[1294757372,1522805485],[1396182291,2643833823],[1695183700,2343527390],[1986661051,1014477480],[2177026350,1206759142],[2456956037,344077627],[2730485921,1290863460],[2820302411,3158454273],[3259730800,3505952657],[3345764771,106217008],[3516065817,3606008344],[3600352804,1432725776],[4094571909,1467031594],[275423344,851169720],[430227734,3100823752],[506948616,1363258195],[659060556,3750685593],[883997877,3785050280],[958139571,3318307427],[1322822218,3812723403],[1537002063,2003034995],[1747873779,3602036899],[1955562222,1575990012],[2024104815,1125592928],[2227730452,2716904306],[2361852424,442776044],[2428436474,593698344],[2756734187,3733110249],[3204031479,2999351573],[3329325298,3815920427],[3391569614,3928383900],[3515267271,566280711],[3940187606,3454069534],[4118630271,4000239992],[116418474,1914138554],[174292421,2731055270],[289380356,3203993006],[460393269,320620315],[685471733,587496836],[852142971,1086792851],[1017036298,365543100],[1126000580,2618297676],[1288033470,3409855158],[1501505948,4234509866],[1607167915,987167468],[1816402316,1246189591]],Qt={},Qt["SHA-512"]=[[1779033703,4089235720],[3144134277,2227873595],[1013904242,4271175723],[2773480762,1595750129],[1359893119,2917565137],[2600822924,725511199],[528734635,4215389547],[1541459225,327033209]],Qt["SHA-384"]=[[3418070365,3238371032],[1654270250,914150663],[2438529370,812702999],[355462360,4144912697],[1731405415,4290775857],[2394180231,1750603025],[3675008525,1694076839],[1203062813,3204075428]],Qt["SHA-512/256"]=[[573645204,4230739756],[2673172387,3360449730],[596883563,1867755857],[2520282905,1497426621],[2519219938,2827943907],[3193839141,1401305490],[721525244,746961066],[246885852,2177182882]],Qt["SHA-512/224"]=[[2352822216,424955298],[1944164710,2312950998],[502970286,855612546],[1738396948,1479516111],[258812777,2077511080],[2011393907,79989058],[1067287976,1780299464],[286451373,2446758561]],fs=!0}function os(e,t,a){for(var r,n,s,i,o,u,f,l,c,g,y,v,C,E,T,I,L,F,U,K,B,_,b,N,w,k,G,$,X,W,P,ce,Ae,me,Te,Ee=a.length();Ee>=128;){for(X=0;X<16;++X)t[X][0]=a.getInt32()>>>0,t[X][1]=a.getInt32()>>>0;for(;X<80;++X)ce=t[X-2],W=ce[0],P=ce[1],r=((W>>>19|P<<13)^(P>>>29|W<<3)^W>>>6)>>>0,n=((W<<13|P>>>19)^(P<<3|W>>>29)^(W<<26|P>>>6))>>>0,me=t[X-15],W=me[0],P=me[1],s=((W>>>1|P<<31)^(W>>>8|P<<24)^W>>>7)>>>0,i=((W<<31|P>>>1)^(W<<24|P>>>8)^(W<<25|P>>>7))>>>0,Ae=t[X-7],Te=t[X-16],P=n+Ae[1]+i+Te[1],t[X][0]=r+Ae[0]+s+Te[0]+(P/4294967296>>>0)>>>0,t[X][1]=P>>>0;for(C=e[0][0],E=e[0][1],T=e[1][0],I=e[1][1],L=e[2][0],F=e[2][1],U=e[3][0],K=e[3][1],B=e[4][0],_=e[4][1],b=e[5][0],N=e[5][1],w=e[6][0],k=e[6][1],G=e[7][0],$=e[7][1],X=0;X<80;++X)f=((B>>>14|_<<18)^(B>>>18|_<<14)^(_>>>9|B<<23))>>>0,l=((B<<18|_>>>14)^(B<<14|_>>>18)^(_<<23|B>>>9))>>>0,c=(w^B&(b^w))>>>0,g=(k^_&(N^k))>>>0,o=((C>>>28|E<<4)^(E>>>2|C<<30)^(E>>>7|C<<25))>>>0,u=((C<<4|E>>>28)^(E<<30|C>>>2)^(E<<25|C>>>7))>>>0,y=(C&T|L&(C^T))>>>0,v=(E&I|F&(E^I))>>>0,P=$+l+g+Ja[X][1]+t[X][1],r=G+f+c+Ja[X][0]+t[X][0]+(P/4294967296>>>0)>>>0,n=P>>>0,P=u+v,s=o+y+(P/4294967296>>>0)>>>0,i=P>>>0,G=w,$=k,w=b,k=N,b=B,N=_,P=K+n,B=U+r+(P/4294967296>>>0)>>>0,_=P>>>0,U=L,K=F,L=T,F=I,T=C,I=E,P=n+i,C=r+s+(P/4294967296>>>0)>>>0,E=P>>>0;P=e[0][1]+E,e[0][0]=e[0][0]+C+(P/4294967296>>>0)>>>0,e[0][1]=P>>>0,P=e[1][1]+I,e[1][0]=e[1][0]+T+(P/4294967296>>>0)>>>0,e[1][1]=P>>>0,P=e[2][1]+F,e[2][0]=e[2][0]+L+(P/4294967296>>>0)>>>0,e[2][1]=P>>>0,P=e[3][1]+K,e[3][0]=e[3][0]+U+(P/4294967296>>>0)>>>0,e[3][1]=P>>>0,P=e[4][1]+_,e[4][0]=e[4][0]+B+(P/4294967296>>>0)>>>0,e[4][1]=P>>>0,P=e[5][1]+N,e[5][0]=e[5][0]+b+(P/4294967296>>>0)>>>0,e[5][1]=P>>>0,P=e[6][1]+k,e[6][0]=e[6][0]+w+(P/4294967296>>>0)>>>0,e[6][1]=P>>>0,P=e[7][1]+$,e[7][0]=e[7][0]+G+(P/4294967296>>>0)>>>0,e[7][1]=P>>>0,Ee-=128}}});var cs=J(tn=>{var bf=re();ut();var Ne=bf.asn1;tn.privateKeyValidator={name:"PrivateKeyInfo",tagClass:Ne.Class.UNIVERSAL,type:Ne.Type.SEQUENCE,constructed:!0,value:[{name:"PrivateKeyInfo.version",tagClass:Ne.Class.UNIVERSAL,type:Ne.Type.INTEGER,constructed:!1,capture:"privateKeyVersion"},{name:"PrivateKeyInfo.privateKeyAlgorithm",tagClass:Ne.Class.UNIVERSAL,type:Ne.Type.SEQUENCE,constructed:!0,value:[{name:"AlgorithmIdentifier.algorithm",tagClass:Ne.Class.UNIVERSAL,type:Ne.Type.OID,constructed:!1,capture:"privateKeyOid"}]},{name:"PrivateKeyInfo",tagClass:Ne.Class.UNIVERSAL,type:Ne.Type.OCTETSTRING,constructed:!1,capture:"privateKey"}]};tn.publicKeyValidator={name:"SubjectPublicKeyInfo",tagClass:Ne.Class.UNIVERSAL,type:Ne.Type.SEQUENCE,constructed:!0,captureAsn1:"subjectPublicKeyInfo",value:[{name:"SubjectPublicKeyInfo.AlgorithmIdentifier",tagClass:Ne.Class.UNIVERSAL,type:Ne.Type.SEQUENCE,constructed:!0,value:[{name:"AlgorithmIdentifier.algorithm",tagClass:Ne.Class.UNIVERSAL,type:Ne.Type.OID,constructed:!1,capture:"publicKeyOid"}]},{tagClass:Ne.Class.UNIVERSAL,type:Ne.Type.BITSTRING,constructed:!1,composed:!0,captureBitStringValue:"ed25519PublicKey"}]}});var As=J((Zl,Ts)=>{var ke=re();gr();et();en();ue();var ys=cs(),_f=ys.publicKeyValidator,wf=ys.privateKeyValidator;typeof hs>"u"&&(hs=ke.jsbn.BigInteger);var hs,an=ke.util.ByteBuffer,We=typeof Buffer>"u"?Uint8Array:Buffer;ke.pki=ke.pki||{};Ts.exports=ke.pki.ed25519=ke.ed25519=ke.ed25519||{};var ie=ke.ed25519;ie.constants={};ie.constants.PUBLIC_KEY_BYTE_LENGTH=32;ie.constants.PRIVATE_KEY_BYTE_LENGTH=64;ie.constants.SEED_BYTE_LENGTH=32;ie.constants.SIGN_BYTE_LENGTH=64;ie.constants.HASH_BYTE_LENGTH=64;ie.generateKeyPair=function(e){e=e||{};var t=e.seed;if(t===void 0)t=ke.random.getBytesSync(ie.constants.SEED_BYTE_LENGTH);else if(typeof t=="string"){if(t.length!==ie.constants.SEED_BYTE_LENGTH)throw new TypeError('"seed" must be '+ie.constants.SEED_BYTE_LENGTH+" bytes in length.")}else if(!(t instanceof Uint8Array))throw new TypeError('"seed" must be a node.js Buffer, Uint8Array, or a binary string.');t=Tt({message:t,encoding:"binary"});for(var a=new We(ie.constants.PUBLIC_KEY_BYTE_LENGTH),r=new We(ie.constants.PRIVATE_KEY_BYTE_LENGTH),n=0;n<32;++n)r[n]=t[n];return kf(a,r),{publicKey:a,privateKey:r}};ie.privateKeyFromAsn1=function(e){var t={},a=[],r=ke.asn1.validate(e,wf,t,a);if(!r){var n=new Error("Invalid Key.");throw n.errors=a,n}var s=ke.asn1.derToOid(t.privateKeyOid),i=ke.oids.EdDSA25519;if(s!==i)throw new Error('Invalid OID "'+s+'"; OID must be "'+i+'".');var o=t.privateKey,u=Tt({message:ke.asn1.fromDer(o).value,encoding:"binary"});return{privateKeyBytes:u}};ie.publicKeyFromAsn1=function(e){var t={},a=[],r=ke.asn1.validate(e,_f,t,a);if(!r){var n=new Error("Invalid Key.");throw n.errors=a,n}var s=ke.asn1.derToOid(t.publicKeyOid),i=ke.oids.EdDSA25519;if(s!==i)throw new Error('Invalid OID "'+s+'"; OID must be "'+i+'".');var o=t.ed25519PublicKey;if(o.length!==ie.constants.PUBLIC_KEY_BYTE_LENGTH)throw new Error("Key length is invalid.");return Tt({message:o,encoding:"binary"})};ie.publicKeyFromPrivateKey=function(e){e=e||{};var t=Tt({message:e.privateKey,encoding:"binary"});if(t.length!==ie.constants.PRIVATE_KEY_BYTE_LENGTH)throw new TypeError('"options.privateKey" must have a byte length of '+ie.constants.PRIVATE_KEY_BYTE_LENGTH);for(var a=new We(ie.constants.PUBLIC_KEY_BYTE_LENGTH),r=0;r<a.length;++r)a[r]=t[32+r];return a};ie.sign=function(e){e=e||{};var t=Tt(e),a=Tt({message:e.privateKey,encoding:"binary"});if(a.length===ie.constants.SEED_BYTE_LENGTH){var r=ie.generateKeyPair({seed:a});a=r.privateKey}else if(a.length!==ie.constants.PRIVATE_KEY_BYTE_LENGTH)throw new TypeError('"options.privateKey" must have a byte length of '+ie.constants.SEED_BYTE_LENGTH+" or "+ie.constants.PRIVATE_KEY_BYTE_LENGTH);var n=new We(ie.constants.SIGN_BYTE_LENGTH+t.length);Df(n,t,t.length,a);for(var s=new We(ie.constants.SIGN_BYTE_LENGTH),i=0;i<s.length;++i)s[i]=n[i];return s};ie.verify=function(e){e=e||{};var t=Tt(e);if(e.signature===void 0)throw new TypeError('"options.signature" must be a node.js Buffer, a Uint8Array, a forge ByteBuffer, or a binary string.');var a=Tt({message:e.signature,encoding:"binary"});if(a.length!==ie.constants.SIGN_BYTE_LENGTH)throw new TypeError('"options.signature" must have a byte length of '+ie.constants.SIGN_BYTE_LENGTH);var r=Tt({message:e.publicKey,encoding:"binary"});if(r.length!==ie.constants.PUBLIC_KEY_BYTE_LENGTH)throw new TypeError('"options.publicKey" must have a byte length of '+ie.constants.PUBLIC_KEY_BYTE_LENGTH);var n=new We(ie.constants.SIGN_BYTE_LENGTH+t.length),s=new We(ie.constants.SIGN_BYTE_LENGTH+t.length),i;for(i=0;i<ie.constants.SIGN_BYTE_LENGTH;++i)n[i]=a[i];for(i=0;i<t.length;++i)n[i+ie.constants.SIGN_BYTE_LENGTH]=t[i];return Uf(s,n,n.length,r)>=0};function Tt(e){var t=e.message;if(t instanceof Uint8Array||t instanceof We)return t;var a=e.encoding;if(t===void 0)if(e.md)t=e.md.digest().getBytes(),a="binary";else throw new TypeError('"options.message" or "options.md" not specified.');if(typeof t=="string"&&!a)throw new TypeError('"options.encoding" must be "binary" or "utf8".');if(typeof t=="string"){if(typeof Buffer<"u")return Buffer.from(t,a);t=new an(t,a)}else if(!(t instanceof an))throw new TypeError('"options.message" must be a node.js Buffer, a Uint8Array, a forge ByteBuffer, or a string with "options.encoding" specifying its encoding.');for(var r=new We(t.length()),n=0;n<r.length;++n)r[n]=t.at(n);return r}var nn=Z(),aa=Z([1]),Nf=Z([30883,4953,19914,30187,55467,16705,2637,112,59544,30585,16505,36039,65139,11119,27886,20995]),Rf=Z([61785,9906,39828,60374,45398,33411,5274,224,53552,61171,33010,6542,64743,22239,55772,9222]),ds=Z([54554,36645,11616,51542,42930,38181,51040,26924,56412,64982,57905,49316,21502,52590,14035,8553]),ps=Z([26200,26214,26214,26214,26214,26214,26214,26214,26214,26214,26214,26214,26214,26214,26214,26214]),xr=new Float64Array([237,211,245,92,26,99,18,88,214,156,247,162,222,249,222,20,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,16]),Lf=Z([41136,18958,6951,50414,58488,44335,6150,12099,55207,15867,153,11085,57099,20417,9344,11139]);function Er(e,t){var a=ke.md.sha512.create(),r=new an(e);a.update(r.getBytes(t),"binary");var n=a.digest().getBytes();if(typeof Buffer<"u")return Buffer.from(n,"binary");for(var s=new We(ie.constants.HASH_BYTE_LENGTH),i=0;i<64;++i)s[i]=n.charCodeAt(i);return s}function kf(e,t){var a=[Z(),Z(),Z(),Z()],r,n=Er(t,32);for(n[0]&=248,n[31]&=127,n[31]|=64,on(a,n),sa(e,a),r=0;r<32;++r)t[r+32]=e[r];return 0}function Df(e,t,a,r){var n,s,i=new Float64Array(64),o=[Z(),Z(),Z(),Z()],u=Er(r,32);u[0]&=248,u[31]&=127,u[31]|=64;var f=a+64;for(n=0;n<a;++n)e[64+n]=t[n];for(n=0;n<32;++n)e[32+n]=u[32+n];var l=Er(e.subarray(32),a+32);for(sn(l),on(o,l),sa(e,o),n=32;n<64;++n)e[n]=r[n];var c=Er(e,a+64);for(sn(c),n=32;n<64;++n)i[n]=0;for(n=0;n<32;++n)i[n]=l[n];for(n=0;n<32;++n)for(s=0;s<32;s++)i[n+s]+=c[n]*u[s];return Cs(e.subarray(32),i),f}function Uf(e,t,a,r){var n,s,i=new We(32),o=[Z(),Z(),Z(),Z()],u=[Z(),Z(),Z(),Z()];if(s=-1,a<64||Of(u,r)||Vf(u)||!Pf(t,32))return-1;for(n=0;n<a;++n)e[n]=t[n];for(n=0;n<32;++n)e[n+32]=r[n];var f=Er(e,a);if(sn(f),Es(o,u,f),on(u,t.subarray(32)),na(o,u),sa(i,o),a-=64,ms(t,0,i,0)){for(n=0;n<a;++n)e[n]=0;return-1}for(n=0;n<a;++n)e[n]=t[n+64];return s=a,s}function Pf(e,t){var a;for(a=31;a>=0;--a){if(e[t+a]<xr[a])return!0;if(e[t+a]>xr[a])return!1}return!1}function Vf(e){var t,a=new We(32),r=[Z(e[0]),Z(e[1]),Z(e[2]),Z(e[3])];for(t=0;t<3;++t)na(r,r);if(sa(a,r),a[0]!==1)return!1;for(t=1;t<32;++t)if(a[t]!==0)return!1;return!0}function Cs(e,t){var a,r,n,s;for(r=63;r>=32;--r){for(a=0,n=r-32,s=r-12;n<s;++n)t[n]+=a-16*t[r]*xr[n-(r-32)],a=t[n]+128>>8,t[n]-=a*256;t[n]+=a,t[r]=0}for(a=0,n=0;n<32;++n)t[n]+=a-(t[31]>>4)*xr[n],a=t[n]>>8,t[n]&=255;for(n=0;n<32;++n)t[n]-=a*xr[n];for(r=0;r<32;++r)t[r+1]+=t[r]>>8,e[r]=t[r]&255}function sn(e){for(var t=new Float64Array(64),a=0;a<64;++a)t[a]=e[a],e[a]=0;Cs(e,t)}function na(e,t){var a=Z(),r=Z(),n=Z(),s=Z(),i=Z(),o=Z(),u=Z(),f=Z(),l=Z();ir(a,e[1],e[0]),ir(l,t[1],t[0]),de(a,a,l),nr(r,e[0],e[1]),nr(l,t[0],t[1]),de(r,r,l),de(n,e[3],t[3]),de(n,n,Rf),de(s,e[2],t[2]),nr(s,s,s),ir(i,r,a),ir(o,s,n),nr(u,s,n),nr(f,r,a),de(e[0],i,o),de(e[1],f,u),de(e[2],u,o),de(e[3],i,f)}function gs(e,t,a){for(var r=0;r<4;++r)Ss(e[r],t[r],a)}function sa(e,t){var a=Z(),r=Z(),n=Z();qf(n,t[2]),de(a,t[0],n),de(r,t[1],n),ia(e,r),e[31]^=xs(a)<<7}function ia(e,t){var a,r,n,s=Z(),i=Z();for(a=0;a<16;++a)i[a]=t[a];for(rn(i),rn(i),rn(i),r=0;r<2;++r){for(s[0]=i[0]-65517,a=1;a<15;++a)s[a]=i[a]-65535-(s[a-1]>>16&1),s[a-1]&=65535;s[15]=i[15]-32767-(s[14]>>16&1),n=s[15]>>16&1,s[14]&=65535,Ss(i,s,1-n)}for(a=0;a<16;a++)e[2*a]=i[a]&255,e[2*a+1]=i[a]>>8}function Of(e,t){var a=Z(),r=Z(),n=Z(),s=Z(),i=Z(),o=Z(),u=Z();return Dt(e[2],aa),Kf(e[1],t),zt(n,e[1]),de(s,n,Nf),ir(n,n,e[2]),nr(s,e[2],s),zt(i,s),zt(o,i),de(u,o,i),de(a,u,n),de(a,a,s),Ff(a,a),de(a,a,n),de(a,a,s),de(a,a,s),de(e[0],a,s),zt(r,e[0]),de(r,r,s),vs(r,n)&&de(e[0],e[0],Lf),zt(r,e[0]),de(r,r,s),vs(r,n)?-1:(xs(e[0])===t[31]>>7&&ir(e[0],nn,e[0]),de(e[3],e[0],e[1]),0)}function Kf(e,t){var a;for(a=0;a<16;++a)e[a]=t[2*a]+(t[2*a+1]<<8);e[15]&=32767}function Ff(e,t){var a=Z(),r;for(r=0;r<16;++r)a[r]=t[r];for(r=250;r>=0;--r)zt(a,a),r!==1&&de(a,a,t);for(r=0;r<16;++r)e[r]=a[r]}function vs(e,t){var a=new We(32),r=new We(32);return ia(a,e),ia(r,t),ms(a,0,r,0)}function ms(e,t,a,r){return Mf(e,t,a,r,32)}function Mf(e,t,a,r,n){var s,i=0;for(s=0;s<n;++s)i|=e[t+s]^a[r+s];return(1&i-1>>>8)-1}function xs(e){var t=new We(32);return ia(t,e),t[0]&1}function Es(e,t,a){var r,n;for(Dt(e[0],nn),Dt(e[1],aa),Dt(e[2],aa),Dt(e[3],nn),n=255;n>=0;--n)r=a[n/8|0]>>(n&7)&1,gs(e,t,r),na(t,e),na(e,e),gs(e,t,r)}function on(e,t){var a=[Z(),Z(),Z(),Z()];Dt(a[0],ds),Dt(a[1],ps),Dt(a[2],aa),de(a[3],ds,ps),Es(e,a,t)}function Dt(e,t){var a;for(a=0;a<16;a++)e[a]=t[a]|0}function qf(e,t){var a=Z(),r;for(r=0;r<16;++r)a[r]=t[r];for(r=253;r>=0;--r)zt(a,a),r!==2&&r!==4&&de(a,a,t);for(r=0;r<16;++r)e[r]=a[r]}function rn(e){var t,a,r=1;for(t=0;t<16;++t)a=e[t]+r+65535,r=Math.floor(a/65536),e[t]=a-r*65536;e[0]+=r-1+37*(r-1)}function Ss(e,t,a){for(var r,n=~(a-1),s=0;s<16;++s)r=n&(e[s]^t[s]),e[s]^=r,t[s]^=r}function Z(e){var t,a=new Float64Array(16);if(e)for(t=0;t<e.length;++t)a[t]=e[t];return a}function nr(e,t,a){for(var r=0;r<16;++r)e[r]=t[r]+a[r]}function ir(e,t,a){for(var r=0;r<16;++r)e[r]=t[r]-a[r]}function zt(e,t){de(e,t,t)}function de(e,t,a){var r,n,s=0,i=0,o=0,u=0,f=0,l=0,c=0,g=0,y=0,v=0,C=0,E=0,T=0,I=0,L=0,F=0,U=0,K=0,B=0,_=0,b=0,N=0,w=0,k=0,G=0,$=0,X=0,W=0,P=0,ce=0,Ae=0,me=a[0],Te=a[1],Ee=a[2],pe=a[3],Be=a[4],De=a[5],Ue=a[6],Pe=a[7],Ve=a[8],Oe=a[9],Ke=a[10],Fe=a[11],Me=a[12],qe=a[13],He=a[14],Ge=a[15];r=t[0],s+=r*me,i+=r*Te,o+=r*Ee,u+=r*pe,f+=r*Be,l+=r*De,c+=r*Ue,g+=r*Pe,y+=r*Ve,v+=r*Oe,C+=r*Ke,E+=r*Fe,T+=r*Me,I+=r*qe,L+=r*He,F+=r*Ge,r=t[1],i+=r*me,o+=r*Te,u+=r*Ee,f+=r*pe,l+=r*Be,c+=r*De,g+=r*Ue,y+=r*Pe,v+=r*Ve,C+=r*Oe,E+=r*Ke,T+=r*Fe,I+=r*Me,L+=r*qe,F+=r*He,U+=r*Ge,r=t[2],o+=r*me,u+=r*Te,f+=r*Ee,l+=r*pe,c+=r*Be,g+=r*De,y+=r*Ue,v+=r*Pe,C+=r*Ve,E+=r*Oe,T+=r*Ke,I+=r*Fe,L+=r*Me,F+=r*qe,U+=r*He,K+=r*Ge,r=t[3],u+=r*me,f+=r*Te,l+=r*Ee,c+=r*pe,g+=r*Be,y+=r*De,v+=r*Ue,C+=r*Pe,E+=r*Ve,T+=r*Oe,I+=r*Ke,L+=r*Fe,F+=r*Me,U+=r*qe,K+=r*He,B+=r*Ge,r=t[4],f+=r*me,l+=r*Te,c+=r*Ee,g+=r*pe,y+=r*Be,v+=r*De,C+=r*Ue,E+=r*Pe,T+=r*Ve,I+=r*Oe,L+=r*Ke,F+=r*Fe,U+=r*Me,K+=r*qe,B+=r*He,_+=r*Ge,r=t[5],l+=r*me,c+=r*Te,g+=r*Ee,y+=r*pe,v+=r*Be,C+=r*De,E+=r*Ue,T+=r*Pe,I+=r*Ve,L+=r*Oe,F+=r*Ke,U+=r*Fe,K+=r*Me,B+=r*qe,_+=r*He,b+=r*Ge,r=t[6],c+=r*me,g+=r*Te,y+=r*Ee,v+=r*pe,C+=r*Be,E+=r*De,T+=r*Ue,I+=r*Pe,L+=r*Ve,F+=r*Oe,U+=r*Ke,K+=r*Fe,B+=r*Me,_+=r*qe,b+=r*He,N+=r*Ge,r=t[7],g+=r*me,y+=r*Te,v+=r*Ee,C+=r*pe,E+=r*Be,T+=r*De,I+=r*Ue,L+=r*Pe,F+=r*Ve,U+=r*Oe,K+=r*Ke,B+=r*Fe,_+=r*Me,b+=r*qe,N+=r*He,w+=r*Ge,r=t[8],y+=r*me,v+=r*Te,C+=r*Ee,E+=r*pe,T+=r*Be,I+=r*De,L+=r*Ue,F+=r*Pe,U+=r*Ve,K+=r*Oe,B+=r*Ke,_+=r*Fe,b+=r*Me,N+=r*qe,w+=r*He,k+=r*Ge,r=t[9],v+=r*me,C+=r*Te,E+=r*Ee,T+=r*pe,I+=r*Be,L+=r*De,F+=r*Ue,U+=r*Pe,K+=r*Ve,B+=r*Oe,_+=r*Ke,b+=r*Fe,N+=r*Me,w+=r*qe,k+=r*He,G+=r*Ge,r=t[10],C+=r*me,E+=r*Te,T+=r*Ee,I+=r*pe,L+=r*Be,F+=r*De,U+=r*Ue,K+=r*Pe,B+=r*Ve,_+=r*Oe,b+=r*Ke,N+=r*Fe,w+=r*Me,k+=r*qe,G+=r*He,$+=r*Ge,r=t[11],E+=r*me,T+=r*Te,I+=r*Ee,L+=r*pe,F+=r*Be,U+=r*De,K+=r*Ue,B+=r*Pe,_+=r*Ve,b+=r*Oe,N+=r*Ke,w+=r*Fe,k+=r*Me,G+=r*qe,$+=r*He,X+=r*Ge,r=t[12],T+=r*me,I+=r*Te,L+=r*Ee,F+=r*pe,U+=r*Be,K+=r*De,B+=r*Ue,_+=r*Pe,b+=r*Ve,N+=r*Oe,w+=r*Ke,k+=r*Fe,G+=r*Me,$+=r*qe,X+=r*He,W+=r*Ge,r=t[13],I+=r*me,L+=r*Te,F+=r*Ee,U+=r*pe,K+=r*Be,B+=r*De,_+=r*Ue,b+=r*Pe,N+=r*Ve,w+=r*Oe,k+=r*Ke,G+=r*Fe,$+=r*Me,X+=r*qe,W+=r*He,P+=r*Ge,r=t[14],L+=r*me,F+=r*Te,U+=r*Ee,K+=r*pe,B+=r*Be,_+=r*De,b+=r*Ue,N+=r*Pe,w+=r*Ve,k+=r*Oe,G+=r*Ke,$+=r*Fe,X+=r*Me,W+=r*qe,P+=r*He,ce+=r*Ge,r=t[15],F+=r*me,U+=r*Te,K+=r*Ee,B+=r*pe,_+=r*Be,b+=r*De,N+=r*Ue,w+=r*Pe,k+=r*Ve,G+=r*Oe,$+=r*Ke,X+=r*Fe,W+=r*Me,P+=r*qe,ce+=r*He,Ae+=r*Ge,s+=38*U,i+=38*K,o+=38*B,u+=38*_,f+=38*b,l+=38*N,c+=38*w,g+=38*k,y+=38*G,v+=38*$,C+=38*X,E+=38*W,T+=38*P,I+=38*ce,L+=38*Ae,n=1,r=s+n+65535,n=Math.floor(r/65536),s=r-n*65536,r=i+n+65535,n=Math.floor(r/65536),i=r-n*65536,r=o+n+65535,n=Math.floor(r/65536),o=r-n*65536,r=u+n+65535,n=Math.floor(r/65536),u=r-n*65536,r=f+n+65535,n=Math.floor(r/65536),f=r-n*65536,r=l+n+65535,n=Math.floor(r/65536),l=r-n*65536,r=c+n+65535,n=Math.floor(r/65536),c=r-n*65536,r=g+n+65535,n=Math.floor(r/65536),g=r-n*65536,r=y+n+65535,n=Math.floor(r/65536),y=r-n*65536,r=v+n+65535,n=Math.floor(r/65536),v=r-n*65536,r=C+n+65535,n=Math.floor(r/65536),C=r-n*65536,r=E+n+65535,n=Math.floor(r/65536),E=r-n*65536,r=T+n+65535,n=Math.floor(r/65536),T=r-n*65536,r=I+n+65535,n=Math.floor(r/65536),I=r-n*65536,r=L+n+65535,n=Math.floor(r/65536),L=r-n*65536,r=F+n+65535,n=Math.floor(r/65536),F=r-n*65536,s+=n-1+37*(n-1),n=1,r=s+n+65535,n=Math.floor(r/65536),s=r-n*65536,r=i+n+65535,n=Math.floor(r/65536),i=r-n*65536,r=o+n+65535,n=Math.floor(r/65536),o=r-n*65536,r=u+n+65535,n=Math.floor(r/65536),u=r-n*65536,r=f+n+65535,n=Math.floor(r/65536),f=r-n*65536,r=l+n+65535,n=Math.floor(r/65536),l=r-n*65536,r=c+n+65535,n=Math.floor(r/65536),c=r-n*65536,r=g+n+65535,n=Math.floor(r/65536),g=r-n*65536,r=y+n+65535,n=Math.floor(r/65536),y=r-n*65536,r=v+n+65535,n=Math.floor(r/65536),v=r-n*65536,r=C+n+65535,n=Math.floor(r/65536),C=r-n*65536,r=E+n+65535,n=Math.floor(r/65536),E=r-n*65536,r=T+n+65535,n=Math.floor(r/65536),T=r-n*65536,r=I+n+65535,n=Math.floor(r/65536),I=r-n*65536,r=L+n+65535,n=Math.floor(r/65536),L=r-n*65536,r=F+n+65535,n=Math.floor(r/65536),F=r-n*65536,s+=n-1+37*(n-1),e[0]=s,e[1]=i,e[2]=o,e[3]=u,e[4]=f,e[5]=l,e[6]=c,e[7]=g,e[8]=y,e[9]=v,e[10]=C,e[11]=E,e[12]=T,e[13]=I,e[14]=L,e[15]=F}});var _s=J(($l,bs)=>{var Je=re();ue();et();gr();bs.exports=Je.kem=Je.kem||{};var Is=Je.jsbn.BigInteger;Je.kem.rsa={};Je.kem.rsa.create=function(e,t){t=t||{};var a=t.prng||Je.random,r={};return r.encrypt=function(n,s){var i=Math.ceil(n.n.bitLength()/8),o;do o=new Is(Je.util.bytesToHex(a.getBytesSync(i)),16).mod(n.n);while(o.compareTo(Is.ONE)<=0);o=Je.util.hexToBytes(o.toString(16));var u=i-o.length;u>0&&(o=Je.util.fillString("\\0",u)+o);var f=n.encrypt(o,"NONE"),l=e.generate(o,s);return{encapsulation:f,key:l}},r.decrypt=function(n,s,i){var o=n.decrypt(s,"NONE");return e.generate(o,i)},r};Je.kem.kdf1=function(e,t){Bs(this,e,0,t||e.digestLength)};Je.kem.kdf2=function(e,t){Bs(this,e,1,t||e.digestLength)};function Bs(e,t,a,r){e.generate=function(n,s){for(var i=new Je.util.ByteBuffer,o=Math.ceil(s/r)+a,u=new Je.util.ByteBuffer,f=a;f<o;++f){u.putInt32(f),t.start(),t.update(n+u.getBytes());var l=t.digest();i.putBytes(l.getBytes(r))}return i.truncate(i.length()-s),i.getBytes()}}});var Ls=J((Jl,Rs)=>{var oe=re();ue();Rs.exports=oe.log=oe.log||{};oe.log.levels=["none","error","warning","info","debug","verbose","max"];var oa={},ln=[],Tr=null;oe.log.LEVEL_LOCKED=2;oe.log.NO_LEVEL_CHECK=4;oe.log.INTERPOLATE=8;for(Ct=0;Ct<oe.log.levels.length;++Ct)un=oe.log.levels[Ct],oa[un]={index:Ct,name:un.toUpperCase()};var un,Ct;oe.log.logMessage=function(e){for(var t=oa[e.level].index,a=0;a<ln.length;++a){var r=ln[a];if(r.flags&oe.log.NO_LEVEL_CHECK)r.f(e);else{var n=oa[r.level].index;t<=n&&r.f(r,e)}}};oe.log.prepareStandard=function(e){"standard"in e||(e.standard=oa[e.level].name+" ["+e.category+"] "+e.message)};oe.log.prepareFull=function(e){if(!("full"in e)){var t=[e.message];t=t.concat([]),e.full=oe.util.format.apply(this,t)}};oe.log.prepareStandardFull=function(e){"standardFull"in e||(oe.log.prepareStandard(e),e.standardFull=e.standard)};for(fn=["error","warning","info","debug","verbose"],Ct=0;Ct<fn.length;++Ct)(function(t){oe.log[t]=function(a,r){var n=Array.prototype.slice.call(arguments).slice(2),s={timestamp:new Date,level:t,category:a,message:r,arguments:n};oe.log.logMessage(s)}})(fn[Ct]);var fn,Ct;oe.log.makeLogger=function(e){var t={flags:0,f:e};return oe.log.setLevel(t,"none"),t};oe.log.setLevel=function(e,t){var a=!1;if(e&&!(e.flags&oe.log.LEVEL_LOCKED))for(var r=0;r<oe.log.levels.length;++r){var n=oe.log.levels[r];if(t==n){e.level=t,a=!0;break}}return a};oe.log.lock=function(e,t){typeof t>"u"||t?e.flags|=oe.log.LEVEL_LOCKED:e.flags&=~oe.log.LEVEL_LOCKED};oe.log.addLogger=function(e){ln.push(e)};typeof console<"u"&&"log"in console?(console.error&&console.warn&&console.info&&console.debug?(ws={error:console.error,warning:console.warn,info:console.info,debug:console.debug,verbose:console.debug},Ar=function(e,t){oe.log.prepareStandard(t);var a=ws[t.level],r=[t.standard];r=r.concat(t.arguments.slice()),a.apply(console,r)},sr=oe.log.makeLogger(Ar)):(Ar=function(t,a){oe.log.prepareStandardFull(a),console.log(a.standardFull)},sr=oe.log.makeLogger(Ar)),oe.log.setLevel(sr,"debug"),oe.log.addLogger(sr),Tr=sr):console={log:function(){}};var sr,ws,Ar;Tr!==null&&typeof window<"u"&&window.location&&window.location.href&&typeof URL=="function"&&(Sr=new URL(window.location.href).searchParams,Sr.has("console.level")&&oe.log.setLevel(Tr,Sr.get("console.level").slice(-1)[0]),Sr.has("console.lock")&&(Ns=Sr.get("console.lock").slice(-1)[0],Ns=="true"&&oe.log.lock(Tr)));var Sr,Ns;oe.log.consoleLogger=Tr});var Ds=J((ec,ks)=>{ks.exports=lt();Ur();Jt();Ia();en()});var Vs=J((tc,Ps)=>{var q=re();Bt();ut();dr();bt();Kt();Oa();et();ue();$r();var x=q.asn1,je=Ps.exports=q.pkcs7=q.pkcs7||{};je.messageFromPem=function(e){var t=q.pem.decode(e)[0];if(t.type!=="PKCS7"){var a=new Error('Could not convert PKCS#7 message from PEM; PEM header type is not "PKCS#7".');throw a.headerType=t.type,a}if(t.procType&&t.procType.type==="ENCRYPTED")throw new Error("Could not convert PKCS#7 message from PEM; PEM is encrypted.");var r=x.fromDer(t.body);return je.messageFromAsn1(r)};je.messageToPem=function(e,t){var a={type:"PKCS7",body:x.toDer(e.toAsn1()).getBytes()};return q.pem.encode(a,{maxline:t})};je.messageFromAsn1=function(e){var t={},a=[];if(!x.validate(e,je.asn1.contentInfoValidator,t,a)){var r=new Error("Cannot read PKCS#7 message. ASN.1 object is not an PKCS#7 ContentInfo.");throw r.errors=a,r}var n=x.derToOid(t.contentType),s;switch(n){case q.pki.oids.envelopedData:s=je.createEnvelopedData();break;case q.pki.oids.encryptedData:s=je.createEncryptedData();break;case q.pki.oids.signedData:s=je.createSignedData();break;default:throw new Error("Cannot read PKCS#7 message. ContentType with OID "+n+" is not (yet) supported.")}return s.fromAsn1(t.content.value[0]),s};je.createSignedData=function(){var e=null;return e={type:q.pki.oids.signedData,version:1,certificates:[],crls:[],signers:[],digestAlgorithmIdentifiers:[],contentInfo:null,signerInfos:[],fromAsn1:function(r){if(hn(e,r,je.asn1.signedDataValidator),e.certificates=[],e.crls=[],e.digestAlgorithmIdentifiers=[],e.contentInfo=null,e.signerInfos=[],e.rawCapture.certificates)for(var n=e.rawCapture.certificates.value,s=0;s<n.length;++s)e.certificates.push(q.pki.certificateFromAsn1(n[s]))},toAsn1:function(){e.contentInfo||e.sign();for(var r=[],n=0;n<e.certificates.length;++n)r.push(q.pki.certificateToAsn1(e.certificates[n]));var s=[],i=x.create(x.Class.CONTEXT_SPECIFIC,0,!0,[x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[x.create(x.Class.UNIVERSAL,x.Type.INTEGER,!1,x.integerToDer(e.version).getBytes()),x.create(x.Class.UNIVERSAL,x.Type.SET,!0,e.digestAlgorithmIdentifiers),e.contentInfo])]);return r.length>0&&i.value[0].value.push(x.create(x.Class.CONTEXT_SPECIFIC,0,!0,r)),s.length>0&&i.value[0].value.push(x.create(x.Class.CONTEXT_SPECIFIC,1,!0,s)),i.value[0].value.push(x.create(x.Class.UNIVERSAL,x.Type.SET,!0,e.signerInfos)),x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[x.create(x.Class.UNIVERSAL,x.Type.OID,!1,x.oidToDer(e.type).getBytes()),i])},addSigner:function(r){var n=r.issuer,s=r.serialNumber;if(r.certificate){var i=r.certificate;typeof i=="string"&&(i=q.pki.certificateFromPem(i)),n=i.issuer.attributes,s=i.serialNumber}var o=r.key;if(!o)throw new Error("Could not add PKCS#7 signer; no private key specified.");typeof o=="string"&&(o=q.pki.privateKeyFromPem(o));var u=r.digestAlgorithm||q.pki.oids.sha1;switch(u){case q.pki.oids.sha1:case q.pki.oids.sha256:case q.pki.oids.sha384:case q.pki.oids.sha512:case q.pki.oids.md5:break;default:throw new Error("Could not add PKCS#7 signer; unknown message digest algorithm: "+u)}var f=r.authenticatedAttributes||[];if(f.length>0){for(var l=!1,c=!1,g=0;g<f.length;++g){var y=f[g];if(!l&&y.type===q.pki.oids.contentType){if(l=!0,c)break;continue}if(!c&&y.type===q.pki.oids.messageDigest){if(c=!0,l)break;continue}}if(!l||!c)throw new Error("Invalid signer.authenticatedAttributes. If signer.authenticatedAttributes is specified, then it must contain at least two attributes, PKCS #9 content-type and PKCS #9 message-digest.")}e.signers.push({key:o,version:1,issuer:n,serialNumber:s,digestAlgorithm:u,signatureAlgorithm:q.pki.oids.rsaEncryption,signature:null,authenticatedAttributes:f,unauthenticatedAttributes:[]})},sign:function(r){if(r=r||{},(typeof e.content!="object"||e.contentInfo===null)&&(e.contentInfo=x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[x.create(x.Class.UNIVERSAL,x.Type.OID,!1,x.oidToDer(q.pki.oids.data).getBytes())]),"content"in e)){var n;e.content instanceof q.util.ByteBuffer?n=e.content.bytes():typeof e.content=="string"&&(n=q.util.encodeUtf8(e.content)),r.detached?e.detachedContent=x.create(x.Class.UNIVERSAL,x.Type.OCTETSTRING,!1,n):e.contentInfo.value.push(x.create(x.Class.CONTEXT_SPECIFIC,0,!0,[x.create(x.Class.UNIVERSAL,x.Type.OCTETSTRING,!1,n)]))}if(e.signers.length!==0){var s=t();a(s)}},verify:function(){throw new Error("PKCS#7 signature verification not yet implemented.")},addCertificate:function(r){typeof r=="string"&&(r=q.pki.certificateFromPem(r)),e.certificates.push(r)},addCertificateRevokationList:function(r){throw new Error("PKCS#7 CRL support not yet implemented.")}},e;function t(){for(var r={},n=0;n<e.signers.length;++n){var s=e.signers[n],i=s.digestAlgorithm;i in r||(r[i]=q.md[q.pki.oids[i]].create()),s.authenticatedAttributes.length===0?s.md=r[i]:s.md=q.md[q.pki.oids[i]].create()}e.digestAlgorithmIdentifiers=[];for(var i in r)e.digestAlgorithmIdentifiers.push(x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[x.create(x.Class.UNIVERSAL,x.Type.OID,!1,x.oidToDer(i).getBytes()),x.create(x.Class.UNIVERSAL,x.Type.NULL,!1,"")]));return r}function a(r){var n;if(e.detachedContent?n=e.detachedContent:(n=e.contentInfo.value[1],n=n.value[0]),!n)throw new Error("Could not sign PKCS#7 message; there is no content to sign.");var s=x.derToOid(e.contentInfo.value[0].value),i=x.toDer(n);i.getByte(),x.getBerValueLength(i),i=i.getBytes();for(var o in r)r[o].start().update(i);for(var u=new Date,f=0;f<e.signers.length;++f){var l=e.signers[f];if(l.authenticatedAttributes.length===0){if(s!==q.pki.oids.data)throw new Error("Invalid signer; authenticatedAttributes must be present when the ContentInfo content type is not PKCS#7 Data.")}else{l.authenticatedAttributesAsn1=x.create(x.Class.CONTEXT_SPECIFIC,0,!0,[]);for(var c=x.create(x.Class.UNIVERSAL,x.Type.SET,!0,[]),g=0;g<l.authenticatedAttributes.length;++g){var y=l.authenticatedAttributes[g];y.type===q.pki.oids.messageDigest?y.value=r[l.digestAlgorithm].digest():y.type===q.pki.oids.signingTime&&(y.value||(y.value=u)),c.value.push(cn(y)),l.authenticatedAttributesAsn1.value.push(cn(y))}i=x.toDer(c).getBytes(),l.md.start().update(i)}l.signature=l.key.sign(l.md,"RSASSA-PKCS1-V1_5")}e.signerInfos=Xf(e.signers)}};je.createEncryptedData=function(){var e=null;return e={type:q.pki.oids.encryptedData,version:0,encryptedContent:{algorithm:q.pki.oids["aes256-CBC"]},fromAsn1:function(t){hn(e,t,je.asn1.encryptedDataValidator)},decrypt:function(t){t!==void 0&&(e.encryptedContent.key=t),Us(e)}},e};je.createEnvelopedData=function(){var e=null;return e={type:q.pki.oids.envelopedData,version:0,recipients:[],encryptedContent:{algorithm:q.pki.oids["aes256-CBC"]},fromAsn1:function(t){var a=hn(e,t,je.asn1.envelopedDataValidator);e.recipients=Qf(a.recipientInfos.value)},toAsn1:function(){return x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[x.create(x.Class.UNIVERSAL,x.Type.OID,!1,x.oidToDer(e.type).getBytes()),x.create(x.Class.CONTEXT_SPECIFIC,0,!0,[x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[x.create(x.Class.UNIVERSAL,x.Type.INTEGER,!1,x.integerToDer(e.version).getBytes()),x.create(x.Class.UNIVERSAL,x.Type.SET,!0,zf(e.recipients)),x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,Wf(e.encryptedContent))])])])},findRecipient:function(t){for(var a=t.issuer.attributes,r=0;r<e.recipients.length;++r){var n=e.recipients[r],s=n.issuer;if(n.serialNumber===t.serialNumber&&s.length===a.length){for(var i=!0,o=0;o<a.length;++o)if(s[o].type!==a[o].type||s[o].value!==a[o].value){i=!1;break}if(i)return n}}return null},decrypt:function(t,a){if(e.encryptedContent.key===void 0&&t!==void 0&&a!==void 0)switch(t.encryptedContent.algorithm){case q.pki.oids.rsaEncryption:case q.pki.oids.desCBC:var r=a.decrypt(t.encryptedContent.content);e.encryptedContent.key=q.util.createBuffer(r);break;default:throw new Error("Unsupported asymmetric cipher, OID "+t.encryptedContent.algorithm)}Us(e)},addRecipient:function(t){e.recipients.push({version:0,issuer:t.issuer.attributes,serialNumber:t.serialNumber,encryptedContent:{algorithm:q.pki.oids.rsaEncryption,key:t.publicKey}})},encrypt:function(t,a){if(e.encryptedContent.content===void 0){a=a||e.encryptedContent.algorithm,t=t||e.encryptedContent.key;var r,n,s;switch(a){case q.pki.oids["aes128-CBC"]:r=16,n=16,s=q.aes.createEncryptionCipher;break;case q.pki.oids["aes192-CBC"]:r=24,n=16,s=q.aes.createEncryptionCipher;break;case q.pki.oids["aes256-CBC"]:r=32,n=16,s=q.aes.createEncryptionCipher;break;case q.pki.oids["des-EDE3-CBC"]:r=24,n=8,s=q.des.createEncryptionCipher;break;default:throw new Error("Unsupported symmetric cipher, OID "+a)}if(t===void 0)t=q.util.createBuffer(q.random.getBytes(r));else if(t.length()!=r)throw new Error("Symmetric key has wrong length; got "+t.length()+" bytes, expected "+r+".");e.encryptedContent.algorithm=a,e.encryptedContent.key=t,e.encryptedContent.parameter=q.util.createBuffer(q.random.getBytes(n));var i=s(t);if(i.start(e.encryptedContent.parameter.copy()),i.update(e.content),!i.finish())throw new Error("Symmetric encryption failed.");e.encryptedContent.content=i.output}for(var o=0;o<e.recipients.length;++o){var u=e.recipients[o];if(u.encryptedContent.content===void 0)switch(u.encryptedContent.algorithm){case q.pki.oids.rsaEncryption:u.encryptedContent.content=u.encryptedContent.key.encrypt(e.encryptedContent.key.data);break;default:throw new Error("Unsupported asymmetric cipher, OID "+u.encryptedContent.algorithm)}}}},e};function Hf(e){var t={},a=[];if(!x.validate(e,je.asn1.recipientInfoValidator,t,a)){var r=new Error("Cannot read PKCS#7 RecipientInfo. ASN.1 object is not an PKCS#7 RecipientInfo.");throw r.errors=a,r}return{version:t.version.charCodeAt(0),issuer:q.pki.RDNAttributesAsArray(t.issuer),serialNumber:q.util.createBuffer(t.serial).toHex(),encryptedContent:{algorithm:x.derToOid(t.encAlgorithm),parameter:t.encParameter?t.encParameter.value:void 0,content:t.encKey}}}function Gf(e){return x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[x.create(x.Class.UNIVERSAL,x.Type.INTEGER,!1,x.integerToDer(e.version).getBytes()),x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[q.pki.distinguishedNameToAsn1({attributes:e.issuer}),x.create(x.Class.UNIVERSAL,x.Type.INTEGER,!1,q.util.hexToBytes(e.serialNumber))]),x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[x.create(x.Class.UNIVERSAL,x.Type.OID,!1,x.oidToDer(e.encryptedContent.algorithm).getBytes()),x.create(x.Class.UNIVERSAL,x.Type.NULL,!1,"")]),x.create(x.Class.UNIVERSAL,x.Type.OCTETSTRING,!1,e.encryptedContent.content)])}function Qf(e){for(var t=[],a=0;a<e.length;++a)t.push(Hf(e[a]));return t}function zf(e){for(var t=[],a=0;a<e.length;++a)t.push(Gf(e[a]));return t}function Yf(e){var t=x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[x.create(x.Class.UNIVERSAL,x.Type.INTEGER,!1,x.integerToDer(e.version).getBytes()),x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[q.pki.distinguishedNameToAsn1({attributes:e.issuer}),x.create(x.Class.UNIVERSAL,x.Type.INTEGER,!1,q.util.hexToBytes(e.serialNumber))]),x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[x.create(x.Class.UNIVERSAL,x.Type.OID,!1,x.oidToDer(e.digestAlgorithm).getBytes()),x.create(x.Class.UNIVERSAL,x.Type.NULL,!1,"")])]);if(e.authenticatedAttributesAsn1&&t.value.push(e.authenticatedAttributesAsn1),t.value.push(x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[x.create(x.Class.UNIVERSAL,x.Type.OID,!1,x.oidToDer(e.signatureAlgorithm).getBytes()),x.create(x.Class.UNIVERSAL,x.Type.NULL,!1,"")])),t.value.push(x.create(x.Class.UNIVERSAL,x.Type.OCTETSTRING,!1,e.signature)),e.unauthenticatedAttributes.length>0){for(var a=x.create(x.Class.CONTEXT_SPECIFIC,1,!0,[]),r=0;r<e.unauthenticatedAttributes.length;++r){var n=e.unauthenticatedAttributes[r];a.values.push(cn(n))}t.value.push(a)}return t}function Xf(e){for(var t=[],a=0;a<e.length;++a)t.push(Yf(e[a]));return t}function cn(e){var t;if(e.type===q.pki.oids.contentType)t=x.create(x.Class.UNIVERSAL,x.Type.OID,!1,x.oidToDer(e.value).getBytes());else if(e.type===q.pki.oids.messageDigest)t=x.create(x.Class.UNIVERSAL,x.Type.OCTETSTRING,!1,e.value.bytes());else if(e.type===q.pki.oids.signingTime){var a=new Date("1950-01-01T00:00:00Z"),r=new Date("2050-01-01T00:00:00Z"),n=e.value;if(typeof n=="string"){var s=Date.parse(n);isNaN(s)?n.length===13?n=x.utcTimeToDate(n):n=x.generalizedTimeToDate(n):n=new Date(s)}n>=a&&n<r?t=x.create(x.Class.UNIVERSAL,x.Type.UTCTIME,!1,x.dateToUtcTime(n)):t=x.create(x.Class.UNIVERSAL,x.Type.GENERALIZEDTIME,!1,x.dateToGeneralizedTime(n))}return x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[x.create(x.Class.UNIVERSAL,x.Type.OID,!1,x.oidToDer(e.type).getBytes()),x.create(x.Class.UNIVERSAL,x.Type.SET,!0,[t])])}function Wf(e){return[x.create(x.Class.UNIVERSAL,x.Type.OID,!1,x.oidToDer(q.pki.oids.data).getBytes()),x.create(x.Class.UNIVERSAL,x.Type.SEQUENCE,!0,[x.create(x.Class.UNIVERSAL,x.Type.OID,!1,x.oidToDer(e.algorithm).getBytes()),e.parameter?x.create(x.Class.UNIVERSAL,x.Type.OCTETSTRING,!1,e.parameter.getBytes()):void 0]),x.create(x.Class.CONTEXT_SPECIFIC,0,!0,[x.create(x.Class.UNIVERSAL,x.Type.OCTETSTRING,!1,e.content.getBytes())])]}function hn(e,t,a){var r={},n=[];if(!x.validate(t,a,r,n)){var s=new Error("Cannot read PKCS#7 message. ASN.1 object is not a supported PKCS#7 message.");throw s.errors=s,s}var i=x.derToOid(r.contentType);if(i!==q.pki.oids.data)throw new Error("Unsupported PKCS#7 message. Only wrapped ContentType Data supported.");if(r.encryptedContent){var o="";if(q.util.isArray(r.encryptedContent))for(var u=0;u<r.encryptedContent.length;++u){if(r.encryptedContent[u].type!==x.Type.OCTETSTRING)throw new Error("Malformed PKCS#7 message, expecting encrypted content constructed of only OCTET STRING objects.");o+=r.encryptedContent[u].value}else o=r.encryptedContent;e.encryptedContent={algorithm:x.derToOid(r.encAlgorithm),parameter:q.util.createBuffer(r.encParameter.value),content:q.util.createBuffer(o)}}if(r.content){var o="";if(q.util.isArray(r.content))for(var u=0;u<r.content.length;++u){if(r.content[u].type!==x.Type.OCTETSTRING)throw new Error("Malformed PKCS#7 message, expecting content constructed of only OCTET STRING objects.");o+=r.content[u].value}else o=r.content;e.content=q.util.createBuffer(o)}return e.version=r.version.charCodeAt(0),e.rawCapture=r,r}function Us(e){if(e.encryptedContent.key===void 0)throw new Error("Symmetric key not available.");if(e.content===void 0){var t;switch(e.encryptedContent.algorithm){case q.pki.oids["aes128-CBC"]:case q.pki.oids["aes192-CBC"]:case q.pki.oids["aes256-CBC"]:t=q.aes.createDecryptionCipher(e.encryptedContent.key);break;case q.pki.oids.desCBC:case q.pki.oids["des-EDE3-CBC"]:t=q.des.createDecryptionCipher(e.encryptedContent.key);break;default:throw new Error("Unsupported symmetric cipher, OID "+e.encryptedContent.algorithm)}if(t.start(e.encryptedContent.parameter),t.update(e.encryptedContent.content),!t.finish())throw new Error("Symmetric decryption failed.");e.content=t.output}}});var Ks=J((rc,Os)=>{var Ie=re();Bt();Wt();Ur();Jt();ue();var fa=Os.exports=Ie.ssh=Ie.ssh||{};fa.privateKeyToPutty=function(e,t,a){a=a||"",t=t||"";var r="ssh-rsa",n=t===""?"none":"aes256-cbc",s="PuTTY-User-Key-File-2: "+r+\`\\r
\`;s+="Encryption: "+n+\`\\r
\`,s+="Comment: "+a+\`\\r
\`;var i=Ie.util.createBuffer();or(i,r),mt(i,e.e),mt(i,e.n);var o=Ie.util.encode64(i.bytes(),64),u=Math.floor(o.length/66)+1;s+="Public-Lines: "+u+\`\\r
\`,s+=o;var f=Ie.util.createBuffer();mt(f,e.d),mt(f,e.p),mt(f,e.q),mt(f,e.qInv);var l;if(!t)l=Ie.util.encode64(f.bytes(),64);else{var c=f.length()+16-1;c-=c%16;var g=ua(f.bytes());g.truncate(g.length()-c+f.length()),f.putBuffer(g);var y=Ie.util.createBuffer();y.putBuffer(ua("\\0\\0\\0\\0",t)),y.putBuffer(ua("\\0\\0\\0",t));var v=Ie.aes.createEncryptionCipher(y.truncate(8),"CBC");v.start(Ie.util.createBuffer().fillWithByte(0,16)),v.update(f.copy()),v.finish();var C=v.output;C.truncate(16),l=Ie.util.encode64(C.bytes(),64)}u=Math.floor(l.length/66)+1,s+=\`\\r
Private-Lines: \`+u+\`\\r
\`,s+=l;var E=ua("putty-private-key-file-mac-key",t),T=Ie.util.createBuffer();or(T,r),or(T,n),or(T,a),T.putInt32(i.length()),T.putBuffer(i),T.putInt32(f.length()),T.putBuffer(f);var I=Ie.hmac.create();return I.start("sha1",E),I.update(T.bytes()),s+=\`\\r
Private-MAC: \`+I.digest().toHex()+\`\\r
\`,s};fa.publicKeyToOpenSSH=function(e,t){var a="ssh-rsa";t=t||"";var r=Ie.util.createBuffer();return or(r,a),mt(r,e.e),mt(r,e.n),a+" "+Ie.util.encode64(r.bytes())+" "+t};fa.privateKeyToOpenSSH=function(e,t){return t?Ie.pki.encryptRsaPrivateKey(e,t,{legacy:!0,algorithm:"aes128"}):Ie.pki.privateKeyToPem(e)};fa.getPublicKeyFingerprint=function(e,t){t=t||{};var a=t.md||Ie.md.md5.create(),r="ssh-rsa",n=Ie.util.createBuffer();or(n,r),mt(n,e.e),mt(n,e.n),a.start(),a.update(n.getBytes());var s=a.digest();if(t.encoding==="hex"){var i=s.toHex();return t.delimiter?i.match(/.{2}/g).join(t.delimiter):i}else{if(t.encoding==="binary")return s.getBytes();if(t.encoding)throw new Error('Unknown encoding "'+t.encoding+'".')}return s};function mt(e,t){var a=t.toString(16);a[0]>="8"&&a.length%2===0&&(a="00"+a);var r=Ie.util.hexToBytes(a);e.putInt32(r.length),e.putBytes(r)}function or(e,t){e.putInt32(t.length),e.putString(t)}function ua(){for(var e=Ie.md.sha1.create(),t=arguments.length,a=0;a<t;++a)e.update(arguments[a]);return e.digest()}});var Ms=J((ac,Fs)=>{Fs.exports=re();Bt();ss();ut();_r();dr();As();Wt();_s();Ls();Ds();Ka();Fr();Kt();ka();Ha();Vs();Qa();Ua();Ba();Xr();et();wa();Ks();Za();ue()});var st=ro(Ms(),1);var ur=function(e,t){let n=e,s=Ir[t],i=null,o=0,u=null,f=[],l={},c=function(B,_){o=n*4+17,i=(function(b){let N=new Array(b);for(let w=0;w<b;w+=1){N[w]=new Array(b);for(let k=0;k<b;k+=1)N[w][k]=null}return N})(o),g(0,0),g(o-7,0),g(0,o-7),C(),v(),T(B,_),n>=7&&E(B),u==null&&(u=F(n,s,f)),I(u,_)},g=function(B,_){for(let b=-1;b<=7;b+=1)if(!(B+b<=-1||o<=B+b))for(let N=-1;N<=7;N+=1)_+N<=-1||o<=_+N||(0<=b&&b<=6&&(N==0||N==6)||0<=N&&N<=6&&(b==0||b==6)||2<=b&&b<=4&&2<=N&&N<=4?i[B+b][_+N]=!0:i[B+b][_+N]=!1)},y=function(){let B=0,_=0;for(let b=0;b<8;b+=1){c(!0,b);let N=Pt.getLostPoint(l);(b==0||B>N)&&(B=N,_=b)}return _},v=function(){for(let B=8;B<o-8;B+=1)i[B][6]==null&&(i[B][6]=B%2==0);for(let B=8;B<o-8;B+=1)i[6][B]==null&&(i[6][B]=B%2==0)},C=function(){let B=Pt.getPatternPosition(n);for(let _=0;_<B.length;_+=1)for(let b=0;b<B.length;b+=1){let N=B[_],w=B[b];if(i[N][w]==null)for(let k=-2;k<=2;k+=1)for(let G=-2;G<=2;G+=1)k==-2||k==2||G==-2||G==2||k==0&&G==0?i[N+k][w+G]=!0:i[N+k][w+G]=!1}},E=function(B){let _=Pt.getBCHTypeNumber(n);for(let b=0;b<18;b+=1){let N=!B&&(_>>b&1)==1;i[Math.floor(b/3)][b%3+o-8-3]=N}for(let b=0;b<18;b+=1){let N=!B&&(_>>b&1)==1;i[b%3+o-8-3][Math.floor(b/3)]=N}},T=function(B,_){let b=s<<3|_,N=Pt.getBCHTypeInfo(b);for(let w=0;w<15;w+=1){let k=!B&&(N>>w&1)==1;w<6?i[w][8]=k:w<8?i[w+1][8]=k:i[o-15+w][8]=k}for(let w=0;w<15;w+=1){let k=!B&&(N>>w&1)==1;w<8?i[8][o-w-1]=k:w<9?i[8][15-w-1+1]=k:i[8][15-w-1]=k}i[o-8][8]=!B},I=function(B,_){let b=-1,N=o-1,w=7,k=0,G=Pt.getMaskFunction(_);for(let $=o-1;$>0;$-=2)for($==6&&($-=1);;){for(let X=0;X<2;X+=1)if(i[N][$-X]==null){let W=!1;k<B.length&&(W=(B[k]>>>w&1)==1),G(N,$-X)&&(W=!W),i[N][$-X]=W,w-=1,w==-1&&(k+=1,w=7)}if(N+=b,N<0||o<=N){N-=b,b=-b;break}}},L=function(B,_){let b=0,N=0,w=0,k=new Array(_.length),G=new Array(_.length);for(let P=0;P<_.length;P+=1){let ce=_[P].dataCount,Ae=_[P].totalCount-ce;N=Math.max(N,ce),w=Math.max(w,Ae),k[P]=new Array(ce);for(let pe=0;pe<k[P].length;pe+=1)k[P][pe]=255&B.getBuffer()[pe+b];b+=ce;let me=Pt.getErrorCorrectPolynomial(Ae),Ee=Br(k[P],me.getLength()-1).mod(me);G[P]=new Array(me.getLength()-1);for(let pe=0;pe<G[P].length;pe+=1){let Be=pe+Ee.getLength()-G[P].length;G[P][pe]=Be>=0?Ee.getAt(Be):0}}let $=0;for(let P=0;P<_.length;P+=1)$+=_[P].totalCount;let X=new Array($),W=0;for(let P=0;P<N;P+=1)for(let ce=0;ce<_.length;ce+=1)P<k[ce].length&&(X[W]=k[ce][P],W+=1);for(let P=0;P<w;P+=1)for(let ce=0;ce<_.length;ce+=1)P<G[ce].length&&(X[W]=G[ce][P],W+=1);return X},F=function(B,_,b){let N=qs.getRSBlocks(B,_),w=Hs();for(let G=0;G<b.length;G+=1){let $=b[G];w.put($.getMode(),4),w.put($.getLength(),Pt.getLengthInBits($.getMode(),B)),$.write(w)}let k=0;for(let G=0;G<N.length;G+=1)k+=N[G].dataCount;if(w.getLengthInBits()>k*8)throw"code length overflow. ("+w.getLengthInBits()+">"+k*8+")";for(w.getLengthInBits()+4<=k*8&&w.put(0,4);w.getLengthInBits()%8!=0;)w.putBit(!1);for(;!(w.getLengthInBits()>=k*8||(w.put(236,8),w.getLengthInBits()>=k*8));)w.put(17,8);return L(w,N)};l.addData=function(B,_){_=_||"Byte";let b=null;switch(_){case"Numeric":b=jf(B);break;case"Alphanumeric":b=Zf(B);break;case"Byte":b=$f(B);break;case"Kanji":b=Jf(B);break;default:throw"mode:"+_}f.push(b),u=null},l.isDark=function(B,_){if(B<0||o<=B||_<0||o<=_)throw B+","+_;return i[B][_]},l.getModuleCount=function(){return o},l.make=function(){if(n<1){let B=1;for(;B<40;B++){let _=qs.getRSBlocks(B,s),b=Hs();for(let w=0;w<f.length;w++){let k=f[w];b.put(k.getMode(),4),b.put(k.getLength(),Pt.getLengthInBits(k.getMode(),B)),k.write(b)}let N=0;for(let w=0;w<_.length;w++)N+=_[w].dataCount;if(b.getLengthInBits()<=N*8)break}n=B}c(!1,y())},l.createTableTag=function(B,_){B=B||2,_=typeof _>"u"?B*4:_;let b="";b+='<table style="',b+=" border-width: 0px; border-style: none;",b+=" border-collapse: collapse;",b+=" padding: 0px; margin: "+_+"px;",b+='">',b+="<tbody>";for(let N=0;N<l.getModuleCount();N+=1){b+="<tr>";for(let w=0;w<l.getModuleCount();w+=1)b+='<td style="',b+=" border-width: 0px; border-style: none;",b+=" border-collapse: collapse;",b+=" padding: 0px; margin: 0px;",b+=" width: "+B+"px;",b+=" height: "+B+"px;",b+=" background-color: ",b+=l.isDark(N,w)?"#000000":"#ffffff",b+=";",b+='"/>';b+="</tr>"}return b+="</tbody>",b+="</table>",b},l.createSvgTag=function(B,_,b,N){let w={};typeof arguments[0]=="object"&&(w=arguments[0],B=w.cellSize,_=w.margin,b=w.alt,N=w.title),B=B||2,_=typeof _>"u"?B*4:_,b=typeof b=="string"?{text:b}:b||{},b.text=b.text||null,b.id=b.text?b.id||"qrcode-description":null,N=typeof N=="string"?{text:N}:N||{},N.text=N.text||null,N.id=N.text?N.id||"qrcode-title":null;let k=l.getModuleCount()*B+_*2,G,$,X,W,P="",ce;for(ce="l"+B+",0 0,"+B+" -"+B+",0 0,-"+B+"z ",P+='<svg version="1.1" xmlns="http://www.w3.org/2000/svg"',P+=w.scalable?"":' width="'+k+'px" height="'+k+'px"',P+=' viewBox="0 0 '+k+" "+k+'" ',P+=' preserveAspectRatio="xMinYMin meet"',P+=N.text||b.text?' role="img" aria-labelledby="'+U([N.id,b.id].join(" ").trim())+'"':"",P+=">",P+=N.text?'<title id="'+U(N.id)+'">'+U(N.text)+"</title>":"",P+=b.text?'<description id="'+U(b.id)+'">'+U(b.text)+"</description>":"",P+='<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>',P+='<path d="',X=0;X<l.getModuleCount();X+=1)for(W=X*B+_,G=0;G<l.getModuleCount();G+=1)l.isDark(X,G)&&($=G*B+_,P+="M"+$+","+W+ce);return P+='" stroke="transparent" fill="black"/>',P+="</svg>",P},l.createDataURL=function(B,_){B=B||2,_=typeof _>"u"?B*4:_;let b=l.getModuleCount()*B+_*2,N=_,w=b-_;return al(b,b,function(k,G){if(N<=k&&k<w&&N<=G&&G<w){let $=Math.floor((k-N)/B),X=Math.floor((G-N)/B);return l.isDark(X,$)?0:1}else return 1})},l.createImgTag=function(B,_,b){B=B||2,_=typeof _>"u"?B*4:_;let N=l.getModuleCount()*B+_*2,w="";return w+="<img",w+=' src="',w+=l.createDataURL(B,_),w+='"',w+=' width="',w+=N,w+='"',w+=' height="',w+=N,w+='"',b&&(w+=' alt="',w+=U(b),w+='"'),w+="/>",w};let U=function(B){let _="";for(let b=0;b<B.length;b+=1){let N=B.charAt(b);switch(N){case"<":_+="&lt;";break;case">":_+="&gt;";break;case"&":_+="&amp;";break;case'"':_+="&quot;";break;default:_+=N;break}}return _},K=function(B){B=typeof B>"u"?2:B;let b=l.getModuleCount()*1+B*2,N=B,w=b-B,k,G,$,X,W,P={"\\u2588\\u2588":"\\u2588","\\u2588 ":"\\u2580"," \\u2588":"\\u2584","  ":" "},ce={"\\u2588\\u2588":"\\u2580","\\u2588 ":"\\u2580"," \\u2588":" ","  ":" "},Ae="";for(k=0;k<b;k+=2){for($=Math.floor((k-N)/1),X=Math.floor((k+1-N)/1),G=0;G<b;G+=1)W="\\u2588",N<=G&&G<w&&N<=k&&k<w&&l.isDark($,Math.floor((G-N)/1))&&(W=" "),N<=G&&G<w&&N<=k+1&&k+1<w&&l.isDark(X,Math.floor((G-N)/1))?W+=" ":W+="\\u2588",Ae+=B<1&&k+1>=w?ce[W]:P[W];Ae+=\`
\`}return b%2&&B>0?Ae.substring(0,Ae.length-b-1)+Array(b+1).join("\\u2580"):Ae.substring(0,Ae.length-1)};return l.createASCII=function(B,_){if(B=B||1,B<2)return K(_);B-=1,_=typeof _>"u"?B*2:_;let b=l.getModuleCount()*B+_*2,N=_,w=b-_,k,G,$,X,W=Array(B+1).join("\\u2588\\u2588"),P=Array(B+1).join("  "),ce="",Ae="";for(k=0;k<b;k+=1){for($=Math.floor((k-N)/B),Ae="",G=0;G<b;G+=1)X=1,N<=G&&G<w&&N<=k&&k<w&&l.isDark($,Math.floor((G-N)/B))&&(X=0),Ae+=X?W:P;for($=0;$<B;$+=1)ce+=Ae+\`
\`}return ce.substring(0,ce.length-1)},l.renderTo2dContext=function(B,_){_=_||2;let b=l.getModuleCount();for(let N=0;N<b;N++)for(let w=0;w<b;w++)B.fillStyle=l.isDark(N,w)?"black":"white",B.fillRect(w*_,N*_,_,_)},l};ur.stringToBytes=function(e){let t=[];for(let a=0;a<e.length;a+=1){let r=e.charCodeAt(a);t.push(r&255)}return t};ur.createStringToBytes=function(e,t){let a=(function(){let n=tl(e),s=function(){let u=n.read();if(u==-1)throw"eof";return u},i=0,o={};for(;;){let u=n.read();if(u==-1)break;let f=s(),l=s(),c=s(),g=String.fromCharCode(u<<8|f),y=l<<8|c;o[g]=y,i+=1}if(i!=t)throw i+" != "+t;return o})(),r=63;return function(n){let s=[];for(let i=0;i<n.length;i+=1){let o=n.charCodeAt(i);if(o<128)s.push(o);else{let u=a[n.charAt(i)];typeof u=="number"?(u&255)==u?s.push(u):(s.push(u>>>8),s.push(u&255)):s.push(r)}}return s}};var Qe={MODE_NUMBER:1,MODE_ALPHA_NUM:2,MODE_8BIT_BYTE:4,MODE_KANJI:8},Ir={L:1,M:0,Q:3,H:2},Ut={PATTERN000:0,PATTERN001:1,PATTERN010:2,PATTERN011:3,PATTERN100:4,PATTERN101:5,PATTERN110:6,PATTERN111:7},Pt=(function(){let e=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]],t=1335,a=7973,r=21522,n={},s=function(i){let o=0;for(;i!=0;)o+=1,i>>>=1;return o};return n.getBCHTypeInfo=function(i){let o=i<<10;for(;s(o)-s(t)>=0;)o^=t<<s(o)-s(t);return(i<<10|o)^r},n.getBCHTypeNumber=function(i){let o=i<<12;for(;s(o)-s(a)>=0;)o^=a<<s(o)-s(a);return i<<12|o},n.getPatternPosition=function(i){return e[i-1]},n.getMaskFunction=function(i){switch(i){case Ut.PATTERN000:return function(o,u){return(o+u)%2==0};case Ut.PATTERN001:return function(o,u){return o%2==0};case Ut.PATTERN010:return function(o,u){return u%3==0};case Ut.PATTERN011:return function(o,u){return(o+u)%3==0};case Ut.PATTERN100:return function(o,u){return(Math.floor(o/2)+Math.floor(u/3))%2==0};case Ut.PATTERN101:return function(o,u){return o*u%2+o*u%3==0};case Ut.PATTERN110:return function(o,u){return(o*u%2+o*u%3)%2==0};case Ut.PATTERN111:return function(o,u){return(o*u%3+(o+u)%2)%2==0};default:throw"bad maskPattern:"+i}},n.getErrorCorrectPolynomial=function(i){let o=Br([1],0);for(let u=0;u<i;u+=1)o=o.multiply(Br([1,Vt.gexp(u)],0));return o},n.getLengthInBits=function(i,o){if(1<=o&&o<10)switch(i){case Qe.MODE_NUMBER:return 10;case Qe.MODE_ALPHA_NUM:return 9;case Qe.MODE_8BIT_BYTE:return 8;case Qe.MODE_KANJI:return 8;default:throw"mode:"+i}else if(o<27)switch(i){case Qe.MODE_NUMBER:return 12;case Qe.MODE_ALPHA_NUM:return 11;case Qe.MODE_8BIT_BYTE:return 16;case Qe.MODE_KANJI:return 10;default:throw"mode:"+i}else if(o<41)switch(i){case Qe.MODE_NUMBER:return 14;case Qe.MODE_ALPHA_NUM:return 13;case Qe.MODE_8BIT_BYTE:return 16;case Qe.MODE_KANJI:return 12;default:throw"mode:"+i}else throw"type:"+o},n.getLostPoint=function(i){let o=i.getModuleCount(),u=0;for(let c=0;c<o;c+=1)for(let g=0;g<o;g+=1){let y=0,v=i.isDark(c,g);for(let C=-1;C<=1;C+=1)if(!(c+C<0||o<=c+C))for(let E=-1;E<=1;E+=1)g+E<0||o<=g+E||C==0&&E==0||v==i.isDark(c+C,g+E)&&(y+=1);y>5&&(u+=3+y-5)}for(let c=0;c<o-1;c+=1)for(let g=0;g<o-1;g+=1){let y=0;i.isDark(c,g)&&(y+=1),i.isDark(c+1,g)&&(y+=1),i.isDark(c,g+1)&&(y+=1),i.isDark(c+1,g+1)&&(y+=1),(y==0||y==4)&&(u+=3)}for(let c=0;c<o;c+=1)for(let g=0;g<o-6;g+=1)i.isDark(c,g)&&!i.isDark(c,g+1)&&i.isDark(c,g+2)&&i.isDark(c,g+3)&&i.isDark(c,g+4)&&!i.isDark(c,g+5)&&i.isDark(c,g+6)&&(u+=40);for(let c=0;c<o;c+=1)for(let g=0;g<o-6;g+=1)i.isDark(g,c)&&!i.isDark(g+1,c)&&i.isDark(g+2,c)&&i.isDark(g+3,c)&&i.isDark(g+4,c)&&!i.isDark(g+5,c)&&i.isDark(g+6,c)&&(u+=40);let f=0;for(let c=0;c<o;c+=1)for(let g=0;g<o;g+=1)i.isDark(g,c)&&(f+=1);let l=Math.abs(100*f/o/o-50)/5;return u+=l*10,u},n})(),Vt=(function(){let e=new Array(256),t=new Array(256);for(let r=0;r<8;r+=1)e[r]=1<<r;for(let r=8;r<256;r+=1)e[r]=e[r-4]^e[r-5]^e[r-6]^e[r-8];for(let r=0;r<255;r+=1)t[e[r]]=r;let a={};return a.glog=function(r){if(r<1)throw"glog("+r+")";return t[r]},a.gexp=function(r){for(;r<0;)r+=255;for(;r>=256;)r-=255;return e[r]},a})(),Br=function(e,t){if(typeof e.length>"u")throw e.length+"/"+t;let a=(function(){let n=0;for(;n<e.length&&e[n]==0;)n+=1;let s=new Array(e.length-n+t);for(let i=0;i<e.length-n;i+=1)s[i]=e[i+n];return s})(),r={};return r.getAt=function(n){return a[n]},r.getLength=function(){return a.length},r.multiply=function(n){let s=new Array(r.getLength()+n.getLength()-1);for(let i=0;i<r.getLength();i+=1)for(let o=0;o<n.getLength();o+=1)s[i+o]^=Vt.gexp(Vt.glog(r.getAt(i))+Vt.glog(n.getAt(o)));return Br(s,0)},r.mod=function(n){if(r.getLength()-n.getLength()<0)return r;let s=Vt.glog(r.getAt(0))-Vt.glog(n.getAt(0)),i=new Array(r.getLength());for(let o=0;o<r.getLength();o+=1)i[o]=r.getAt(o);for(let o=0;o<n.getLength();o+=1)i[o]^=Vt.gexp(Vt.glog(n.getAt(o))+s);return Br(i,0).mod(n)},r},qs=(function(){let e=[[1,26,19],[1,26,16],[1,26,13],[1,26,9],[1,44,34],[1,44,28],[1,44,22],[1,44,16],[1,70,55],[1,70,44],[2,35,17],[2,35,13],[1,100,80],[2,50,32],[2,50,24],[4,25,9],[1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],[2,86,68],[4,43,27],[4,43,19],[4,43,15],[2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],[2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],[2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],[2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],[4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],[2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],[4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],[3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],[5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],[5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],[1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],[5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],[3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],[3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],[4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],[2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],[4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],[6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],[8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],[10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],[8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],[3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],[7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],[5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],[13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],[17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],[17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],[13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],[12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],[6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],[17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],[4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],[20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],[19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]],t=function(n,s){let i={};return i.totalCount=n,i.dataCount=s,i},a={},r=function(n,s){switch(s){case Ir.L:return e[(n-1)*4+0];case Ir.M:return e[(n-1)*4+1];case Ir.Q:return e[(n-1)*4+2];case Ir.H:return e[(n-1)*4+3];default:return}};return a.getRSBlocks=function(n,s){let i=r(n,s);if(typeof i>"u")throw"bad rs block @ typeNumber:"+n+"/errorCorrectionLevel:"+s;let o=i.length/3,u=[];for(let f=0;f<o;f+=1){let l=i[f*3+0],c=i[f*3+1],g=i[f*3+2];for(let y=0;y<l;y+=1)u.push(t(c,g))}return u},a})(),Hs=function(){let e=[],t=0,a={};return a.getBuffer=function(){return e},a.getAt=function(r){let n=Math.floor(r/8);return(e[n]>>>7-r%8&1)==1},a.put=function(r,n){for(let s=0;s<n;s+=1)a.putBit((r>>>n-s-1&1)==1)},a.getLengthInBits=function(){return t},a.putBit=function(r){let n=Math.floor(t/8);e.length<=n&&e.push(0),r&&(e[n]|=128>>>t%8),t+=1},a},jf=function(e){let t=Qe.MODE_NUMBER,a=e,r={};r.getMode=function(){return t},r.getLength=function(i){return a.length},r.write=function(i){let o=a,u=0;for(;u+2<o.length;)i.put(n(o.substring(u,u+3)),10),u+=3;u<o.length&&(o.length-u==1?i.put(n(o.substring(u,u+1)),4):o.length-u==2&&i.put(n(o.substring(u,u+2)),7))};let n=function(i){let o=0;for(let u=0;u<i.length;u+=1)o=o*10+s(i.charAt(u));return o},s=function(i){if("0"<=i&&i<="9")return i.charCodeAt(0)-48;throw"illegal char :"+i};return r},Zf=function(e){let t=Qe.MODE_ALPHA_NUM,a=e,r={};r.getMode=function(){return t},r.getLength=function(s){return a.length},r.write=function(s){let i=a,o=0;for(;o+1<i.length;)s.put(n(i.charAt(o))*45+n(i.charAt(o+1)),11),o+=2;o<i.length&&s.put(n(i.charAt(o)),6)};let n=function(s){if("0"<=s&&s<="9")return s.charCodeAt(0)-48;if("A"<=s&&s<="Z")return s.charCodeAt(0)-65+10;switch(s){case" ":return 36;case"$":return 37;case"%":return 38;case"*":return 39;case"+":return 40;case"-":return 41;case".":return 42;case"/":return 43;case":":return 44;default:throw"illegal char :"+s}};return r},$f=function(e){let t=Qe.MODE_8BIT_BYTE,a=e,r=ur.stringToBytes(e),n={};return n.getMode=function(){return t},n.getLength=function(s){return r.length},n.write=function(s){for(let i=0;i<r.length;i+=1)s.put(r[i],8)},n},Jf=function(e){let t=Qe.MODE_KANJI,a=e,r=ur.stringToBytes;(function(i,o){let u=r(i);if(u.length!=2||(u[0]<<8|u[1])!=o)throw"sjis not supported."})("\\u53CB",38726);let n=r(e),s={};return s.getMode=function(){return t},s.getLength=function(i){return~~(n.length/2)},s.write=function(i){let o=n,u=0;for(;u+1<o.length;){let f=(255&o[u])<<8|255&o[u+1];if(33088<=f&&f<=40956)f-=33088;else if(57408<=f&&f<=60351)f-=49472;else throw"illegal char at "+(u+1)+"/"+f;f=(f>>>8&255)*192+(f&255),i.put(f,13),u+=2}if(u<o.length)throw"illegal char at "+(u+1)},s},Gs=function(){let e=[],t={};return t.writeByte=function(a){e.push(a&255)},t.writeShort=function(a){t.writeByte(a),t.writeByte(a>>>8)},t.writeBytes=function(a,r,n){r=r||0,n=n||a.length;for(let s=0;s<n;s+=1)t.writeByte(a[s+r])},t.writeString=function(a){for(let r=0;r<a.length;r+=1)t.writeByte(a.charCodeAt(r))},t.toByteArray=function(){return e},t.toString=function(){let a="";a+="[";for(let r=0;r<e.length;r+=1)r>0&&(a+=","),a+=e[r];return a+="]",a},t},el=function(){let e=0,t=0,a=0,r="",n={},s=function(o){r+=String.fromCharCode(i(o&63))},i=function(o){if(o<0)throw"n:"+o;if(o<26)return 65+o;if(o<52)return 97+(o-26);if(o<62)return 48+(o-52);if(o==62)return 43;if(o==63)return 47;throw"n:"+o};return n.writeByte=function(o){for(e=e<<8|o&255,t+=8,a+=1;t>=6;)s(e>>>t-6),t-=6},n.flush=function(){if(t>0&&(s(e<<6-t),e=0,t=0),a%3!=0){let o=3-a%3;for(let u=0;u<o;u+=1)r+="="}},n.toString=function(){return r},n},tl=function(e){let t=e,a=0,r=0,n=0,s={};s.read=function(){for(;n<8;){if(a>=t.length){if(n==0)return-1;throw"unexpected end of file./"+n}let u=t.charAt(a);if(a+=1,u=="=")return n=0,-1;if(u.match(/^\\s$/))continue;r=r<<6|i(u.charCodeAt(0)),n+=6}let o=r>>>n-8&255;return n-=8,o};let i=function(o){if(65<=o&&o<=90)return o-65;if(97<=o&&o<=122)return o-97+26;if(48<=o&&o<=57)return o-48+52;if(o==43)return 62;if(o==47)return 63;throw"c:"+o};return s},rl=function(e,t){let a=e,r=t,n=new Array(e*t),s={};s.setPixel=function(f,l,c){n[l*a+f]=c},s.write=function(f){f.writeString("GIF87a"),f.writeShort(a),f.writeShort(r),f.writeByte(128),f.writeByte(0),f.writeByte(0),f.writeByte(0),f.writeByte(0),f.writeByte(0),f.writeByte(255),f.writeByte(255),f.writeByte(255),f.writeString(","),f.writeShort(0),f.writeShort(0),f.writeShort(a),f.writeShort(r),f.writeByte(0);let l=2,c=o(l);f.writeByte(l);let g=0;for(;c.length-g>255;)f.writeByte(255),f.writeBytes(c,g,255),g+=255;f.writeByte(c.length-g),f.writeBytes(c,g,c.length-g),f.writeByte(0),f.writeString(";")};let i=function(f){let l=f,c=0,g=0,y={};return y.write=function(v,C){if(v>>>C)throw"length over";for(;c+C>=8;)l.writeByte(255&(v<<c|g)),C-=8-c,v>>>=8-c,g=0,c=0;g=v<<c|g,c=c+C},y.flush=function(){c>0&&l.writeByte(g)},y},o=function(f){let l=1<<f,c=(1<<f)+1,g=f+1,y=u();for(let I=0;I<l;I+=1)y.add(String.fromCharCode(I));y.add(String.fromCharCode(l)),y.add(String.fromCharCode(c));let v=Gs(),C=i(v);C.write(l,g);let E=0,T=String.fromCharCode(n[E]);for(E+=1;E<n.length;){let I=String.fromCharCode(n[E]);E+=1,y.contains(T+I)?T=T+I:(C.write(y.indexOf(T),g),y.size()<4095&&(y.size()==1<<g&&(g+=1),y.add(T+I)),T=I)}return C.write(y.indexOf(T),g),C.write(c,g),C.flush(),v.toByteArray()},u=function(){let f={},l=0,c={};return c.add=function(g){if(c.contains(g))throw"dup key:"+g;f[g]=l,l+=1},c.size=function(){return l},c.indexOf=function(g){return f[g]},c.contains=function(g){return typeof f[g]<"u"},c};return s},al=function(e,t,a){let r=rl(e,t);for(let o=0;o<t;o+=1)for(let u=0;u<e;u+=1)r.setPixel(u,o,a(u,o));let n=Gs();r.write(n);let s=el(),i=n.toByteArray();for(let o=0;o<i.length;o+=1)s.writeByte(i[o]);return s.flush(),"data:image/gif;base64,"+s},Qs=ur,nc=ur.stringToBytes;function ca(){let e=typeof navigator>"u"?void 0:navigator,t=e?.userAgent??"";return/iPhone|iPad|iPod/.test(t)||/Macintosh/.test(t)&&(e?.maxTouchPoints??0)>1?"ios":/Android/.test(t)?"android":/Macintosh|Mac OS X/.test(t)?"mac":/Windows/.test(t)?"windows":/Linux|CrOS/.test(t)?"linux":"other"}function nl(){let e=typeof navigator>"u"?"":navigator.userAgent;return/Firefox\\//.test(e)?"Firefox":/Edg\\//.test(e)?"Edge":/Chrome\\//.test(e)?"Chrome":/Safari\\//.test(e)?"Safari":""}function il(){let e=typeof navigator>"u"?"":navigator.userAgent,t=nl(),a=r=>t?\`\${r} (\${t})\`:r;switch(ca()){case"ios":return/iPad|Macintosh/.test(e)?"iPad":"iPhone";case"android":return"Android phone";case"mac":return a("Mac");case"windows":return a("Windows PC");case"linux":return a("Linux computer");default:return"My device"}}var dn="abcdefghjkmnpqrstuvwxyz23456789";function sl(){let e=[];for(let t=0;t<3;t++){let a="";for(;a.length<4;){let r=crypto.getRandomValues(new Uint8Array(1))[0];r<dn.length*8&&(a+=dn[r%dn.length])}e.push(a)}return e.join("-")}var zs=e=>Uint8Array.from(e,t=>t.charCodeAt(0)),Xs=e=>Array.from(e,t=>String.fromCharCode(t)).join("");async function ol(e){let t=new Uint8Array(await crypto.subtle.digest("SHA-256",e)),r=(((t[0]<<24|t[1]<<16|t[2]<<8|t[3])>>>0)%1e8).toString().padStart(8,"0");return\`\${r.slice(0,4)}-\${r.slice(4)}\`}function la(e){return e.normalize("NFKD").replace(/[^\\x20-\\x7e]/g,"").replace(/[^A-Za-z0-9 ._()-]/g,"").trim().slice(0,40)||"device"}var Ws=e=>"portico-"+(la(e).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"device"),pn=e=>e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");function Ys(){let e=crypto.getRandomValues(new Uint8Array(16));e[6]=e[6]&15|64,e[8]=e[8]&63|128;let t=Array.from(e,a=>a.toString(16).padStart(2,"0")).join("");return\`\${t.slice(0,8)}-\${t.slice(8,12)}-\${t.slice(12,16)}-\${t.slice(16,20)}-\${t.slice(20)}\`.toUpperCase()}function ul(e,t,a){let r=(btoa(Xs(e)).match(/.{1,64}/g)??[]).join(\`
				\`),n=pn(\`Portico (\${la(t)})\`),s=Ys();return\`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>PayloadContent</key>
	<array>
		<dict>
			<key>Password</key>
			<string>\${pn(a)}</string>
			<key>PayloadCertificateFileName</key>
			<string>\${pn(Ws(t))}.p12</string>
			<key>PayloadContent</key>
			<data>
				\${r}
			</data>
			<key>PayloadDescription</key>
			<string>Opens your private Portico services on this device.</string>
			<key>PayloadDisplayName</key>
			<string>\${n}</string>
			<key>PayloadIdentifier</key>
			<string>sh.portico.device.\${s}.certificate</string>
			<key>PayloadType</key>
			<string>com.apple.security.pkcs12</string>
			<key>PayloadUUID</key>
			<string>\${Ys()}</string>
			<key>PayloadVersion</key>
			<integer>1</integer>
		</dict>
	</array>
	<key>PayloadDescription</key>
	<string>Opens your private Portico services on this device.</string>
	<key>PayloadDisplayName</key>
	<string>\${n}</string>
	<key>PayloadIdentifier</key>
	<string>sh.portico.device.\${s}</string>
	<key>PayloadType</key>
	<string>Configuration</string>
	<key>PayloadUUID</key>
	<string>\${s}</string>
	<key>PayloadVersion</key>
	<integer>1</integer>
</dict>
</plist>
\`}function fl(){let e=typeof navigator>"u"?"":navigator.userAgent;return ca()==="ios"&&/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA\\//.test(e)}function gn(e,t){switch(e){case"shared":return[\`Download \${t} and copy it to each device, for example with AirDrop, a USB stick or your own cloud storage.\`,"On each device, open the file and enter the password shown above. iPhone and iPad: save it to Files, tap it, then install it under Settings \\u2192 \\u201CProfile Downloaded\\u201D.","Open your private services and pick the Portico certificate when asked.","Anyone who gets this file and its password can open your private services. Revoking it here shuts out every device that uses it."];case"ios":return fl()?["This browser cannot install it. Open this page in Safari and start again there: tap Share, then \\u201COpen in Safari\\u201D, or copy the address into Safari."]:["Tap Download, then Allow when asked about a configuration profile.","Open the Settings app. Tap \\u201CProfile Downloaded\\u201D near the top.","Tap Install and enter your device passcode. There is no other password to type.","Open your private services in Safari. Tap Continue when it asks which certificate to use."];case"android":return[\`Tap Download, then open \${t} from the notification or your Downloads.\`,"Paste the password when asked. It was copied when you tapped Download, and is shown above.","If asked what it is for, choose \\u201CVPN and app user certificate\\u201D, and keep the suggested name.","Open your private services in Chrome. Tap Select when it asks which certificate to use."];case"mac":return[\`Download the file, then open \${t}. Keychain Access opens.\`,"Choose the \\u201Clogin\\u201D keychain if asked, then paste the password. It was copied when you clicked Download, and is shown above.","Open your private services in Safari or Chrome. Pick the Portico certificate when asked, and allow access to the key.","Firefox keeps its own list: Settings \\u2192 Privacy & Security \\u2192 View Certificates \\u2192 Your Certificates \\u2192 Import."];case"windows":return[\`Download the file, then open \${t}. The Certificate Import Wizard opens.\`,"Keep \\u201CCurrent User\\u201D, click Next twice, then paste the password. It was copied when you clicked Download, and is shown above.","Keep \\u201CAutomatically select the certificate store\\u201D and finish.","Open your private services in Edge or Chrome and pick the Portico certificate when asked. Firefox: Settings \\u2192 Privacy & Security \\u2192 View Certificates \\u2192 Your Certificates \\u2192 Import."];default:return[\`Download \${t}.\`,"Chrome: Settings \\u2192 Privacy and security \\u2192 Security \\u2192 Manage certificates \\u2192 Your certificates \\u2192 Import.","Firefox: Settings \\u2192 Privacy & Security \\u2192 View Certificates \\u2192 Your Certificates \\u2192 Import.","Paste the password when asked (it was copied when you clicked Download, and is shown above), then open your private services and pick the Portico certificate when asked."]}}async function ll(e,t={}){let a=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},!0,["sign","verify"]),r=new Uint8Array(await crypto.subtle.exportKey("pkcs8",a.privateKey)),n=st.default.pki.privateKeyFromAsn1(st.default.asn1.fromDer(st.default.util.createBuffer(Xs(r)))),s=st.default.pki.setRsaPublicKey(n.n,n.e),i=st.default.pki.createCertificationRequest();i.publicKey=s,i.setSubject([{name:"commonName",value:la(e)}]),i.sign(n,st.default.md.sha256.create());let o=st.default.pki.certificationRequestToPem(i),u=zs(st.default.util.decode64(o.replace(/-----[^-]+-----/g,"").replace(/\\s+/g,"")));return{csr:o,matchCode:await ol(u),async finish(f){let l=st.default.pki.certificateFromPem(f),c=l.publicKey;if(!c.n||c.n.compareTo(n.n)!==0||c.e.compareTo(n.e)!==0)throw new Error("The certificate is for a different key.");let g=sl(),y=st.default.pkcs12.toPkcs12Asn1(n,[l],g,{algorithm:"3des",count:5e4,friendlyName:\`Portico (\${la(e)})\`}),v=zs(st.default.asn1.toDer(y).getBytes()),C=ca(),E=Ws(e);if(t.shared){let I=\`\${E}.p12\`;return{blob:new Blob([v],{type:"application/x-pkcs12"}),filename:I,password:g,steps:gn("shared",I)}}if(C==="ios"){let I=\`\${E}.mobileconfig\`;return{blob:new Blob([ul(v,e,g)],{type:"application/x-apple-aspen-config"}),filename:I,password:"",steps:gn(C,I)}}let T=\`\${E}.p12\`;return{blob:new Blob([v],{type:"application/x-pkcs12"}),filename:T,password:g,steps:gn(C,T)}}}}function cl(e){let t=Qs(0,"M");return t.addData(e),t.make(),t.createSvgTag({cellSize:4,margin:4,scalable:!0})}var hl={platform:ca,suggestName:il,begin:ll,qrSvg:cl};typeof window<"u"&&(window.PorticoEnrol=hl);})();
`;

// src/encoding.ts
function base64UrlToBytes(value) {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) return null;
  let padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  try {
    let binary = atob(padded), bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}
function bytesToBase64Url(bytes) {
  let binary = "";
  for (let byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function sha256(data) {
  let bytes = typeof data == "string" ? new TextEncoder().encode(data) : data;
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}
async function sha256Hex(data) {
  return bytesToHex(await sha256(data));
}
function randomHex(byteLength) {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(byteLength)));
}
async function fingerprint(publicKey) {
  return bytesToHex((await sha256(publicKey)).slice(0, 8)).match(/.{4}/g).join("-");
}

// src/access.ts
var CLOCK_SKEW_SECONDS = 60, KEYS_MAX_AGE_MS = 3600 * 1e3, KEYS_MIN_REFETCH_MS = 30 * 1e3, caches = /* @__PURE__ */ new Map(), attempts = /* @__PURE__ */ new Map(), pending = /* @__PURE__ */ new Map();
function parseJsonSegment(segment) {
  let bytes = base64UrlToBytes(segment);
  if (!bytes) return null;
  try {
    let parsed = JSON.parse(new TextDecoder().decode(bytes));
    return typeof parsed == "object" && parsed !== null && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
async function loadKeys(teamDomain, fetcher, now) {
  let response = await fetcher(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!response.ok) return null;
  let body = await response.json(), keys = /* @__PURE__ */ new Map();
  for (let jwk of body.keys ?? [])
    if (!(jwk.kty !== "RSA" || !jwk.kid) && !(jwk.alg && jwk.alg !== "RS256" || jwk.use && jwk.use !== "sig"))
      try {
        let key = await crypto.subtle.importKey(
          "jwk",
          { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: !0 },
          { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
          !1,
          ["verify"]
        );
        keys.set(jwk.kid, key);
      } catch {
      }
  if (keys.size === 0) return null;
  let cache = { fetchedAt: now, keys };
  return caches.set(teamDomain, cache), cache;
}
function refresh(teamDomain, fetcher, now) {
  let inFlight = pending.get(teamDomain);
  return inFlight || (attempts.set(teamDomain, now), inFlight = loadKeys(teamDomain, fetcher, now).catch(() => null).finally(() => pending.delete(teamDomain)), pending.set(teamDomain, inFlight)), inFlight;
}
async function keyFor(teamDomain, kid, fetcher, now) {
  let cache = caches.get(teamDomain) ?? null, fresh = cache !== null && now - cache.fetchedAt <= KEYS_MAX_AGE_MS, lastAttempt = attempts.get(teamDomain), mayFetch = pending.has(teamDomain) || lastAttempt === void 0 || now - lastAttempt > KEYS_MIN_REFETCH_MS;
  return (!fresh || !cache?.keys.has(kid)) && mayFetch && (cache = await refresh(teamDomain, fetcher, now) ?? cache), !cache || now - cache.fetchedAt > KEYS_MAX_AGE_MS ? null : cache.keys.get(kid) ?? null;
}
async function verifyAccessToken(token, config, fetcher = (url) => fetch(url), nowMs = Date.now()) {
  if (!config.teamDomain || !config.audience) return { ok: !1, reason: "not-configured" };
  if (!token) return { ok: !1, reason: "missing-token" };
  let parts = token.split(".");
  if (parts.length !== 3) return { ok: !1, reason: "malformed" };
  let [headerPart, payloadPart, signaturePart] = parts, header = parseJsonSegment(headerPart), payload = parseJsonSegment(payloadPart), signature = base64UrlToBytes(signaturePart);
  if (!header || !payload || !signature) return { ok: !1, reason: "malformed" };
  if (header.alg !== "RS256" || typeof header.kid != "string") return { ok: !1, reason: "bad-algorithm" };
  let key = await keyFor(config.teamDomain, header.kid, fetcher, nowMs);
  if (!key) return { ok: !1, reason: "unknown-key" };
  if (!await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    signature,
    new TextEncoder().encode(`${headerPart}.${payloadPart}`)
  )) return { ok: !1, reason: "bad-signature" };
  let now = Math.floor(nowMs / 1e3);
  return payload.iss !== `https://${config.teamDomain}` ? { ok: !1, reason: "bad-issuer" } : (Array.isArray(payload.aud) ? payload.aud : [payload.aud]).includes(config.audience) ? typeof payload.exp != "number" || payload.exp + CLOCK_SKEW_SECONDS < now ? { ok: !1, reason: "expired" } : typeof payload.nbf == "number" && payload.nbf - CLOCK_SKEW_SECONDS > now ? { ok: !1, reason: "not-yet-valid" } : typeof payload.iat == "number" && payload.iat - CLOCK_SKEW_SECONDS > now ? { ok: !1, reason: "issued-in-future" } : typeof payload.email != "string" || payload.email === "" || typeof payload.sub != "string" ? { ok: !1, reason: "not-a-user" } : { ok: !0, identity: { email: payload.email, subject: payload.sub } } : { ok: !1, reason: "bad-audience" };
}

// src/cloudflare.ts
var CloudflareError = class extends Error {
  status;
  constructor(status, message) {
    super(message), this.status = status;
  }
}, MAX_RULE_EXPRESSION = 4096;
function certificateRuleExpression(hostnames, fingerprints) {
  let set = (values) => [...values].sort().map((value) => `"${value}"`).join(" ");
  return fingerprints.length === 0 ? `(lower(http.host) in {${set(hostnames)}})` : `(lower(http.host) in {${set(hostnames)}} and (not cf.tls_client_auth.cert_verified or cf.tls_client_auth.cert_revoked or not cf.tls_client_auth.cert_fingerprint_sha256 in {${set(fingerprints)}}))`;
}
var CALL_TIMEOUT_MS = 1e4, RULE_PHASE = "http_request_firewall_custom";
function cloudflareClient(token, accountId, zoneId, fetcher = (url, init) => fetch(url, init)) {
  let api = "https://api.cloudflare.com/client/v4", base = `${api}/accounts/${encodeURIComponent(accountId)}/cfd_tunnel`, call = (method, path, body) => request(method, base + path, body);
  function zone(method, path, body) {
    if (!zoneId) throw new CloudflareError(503, "this install does not know its domain; run `portico init` again");
    return request(method, `${api}/zones/${encodeURIComponent(zoneId)}${path}`, body);
  }
  async function request(method, url, body) {
    let response = await fetcher(url, {
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: body === void 0 ? void 0 : JSON.stringify(body),
      // An API answer must never be followed somewhere else with the token attached.
      redirect: "manual"
    }), parsed = null;
    try {
      parsed = await response.json();
    } catch {
    }
    if (!response.ok || !parsed?.success)
      throw new CloudflareError(response.status, parsed?.errors?.[0]?.message ?? `HTTP ${response.status}`);
    return parsed.result;
  }
  let gone = (error) => error instanceof CloudflareError && error.status === 404;
  return {
    accountId,
    async createTunnel(name, secretBase64) {
      let tunnel2 = await call("POST", "", { name, tunnel_secret: secretBase64, config_src: "local" });
      if (!/^[0-9a-f-]{36}$/.test(tunnel2.id ?? "")) throw new CloudflareError(502, "Cloudflare returned no tunnel ID");
      return tunnel2.id;
    },
    async deleteTunnel(id) {
      let path = `/${encodeURIComponent(id)}`;
      try {
        await call("DELETE", `${path}/connections`);
      } catch (error) {
        if (!gone(error)) throw error;
      }
      try {
        await call("DELETE", path);
      } catch (error) {
        if (!gone(error)) throw error;
      }
    },
    async findTunnel(name) {
      return (await call("GET", `?is_deleted=false&name=${encodeURIComponent(name)}`)).find((tunnel2) => tunnel2.name === name)?.id ?? null;
    },
    async tunnelExists(id) {
      try {
        return !(await call("GET", `/${encodeURIComponent(id)}`)).deleted_at;
      } catch (error) {
        if (gone(error)) return !1;
        throw error;
      }
    },
    async tunnelStatuses(prefix) {
      let statuses = /* @__PURE__ */ new Map(), perPage = 1e3;
      for (let page = 1; page <= 20; page++) {
        let found = await call(
          "GET",
          `?is_deleted=false&per_page=${perPage}&page=${page}&include_prefix=${encodeURIComponent(prefix)}`
        );
        for (let tunnel2 of found) statuses.set(tunnel2.id, tunnel2.status);
        if (found.length < perPage) break;
      }
      return statuses;
    },
    async dnsFind(hostname) {
      return zone("GET", `/dns_records?name=${encodeURIComponent(hostname)}&per_page=100`);
    },
    async dnsCreate(hostname, tunnelId, comment) {
      let record = await zone("POST", "/dns_records", {
        type: "CNAME",
        name: hostname,
        content: `${tunnelId}.cfargotunnel.com`,
        proxied: !0,
        ttl: 1,
        comment
      });
      if (!record.id) throw new CloudflareError(502, "Cloudflare returned no record ID");
      return record.id;
    },
    async dnsRetarget(recordId, tunnelId) {
      await zone("PATCH", `/dns_records/${encodeURIComponent(recordId)}`, { content: `${tunnelId}.cfargotunnel.com`, proxied: !0 });
    },
    async dnsDelete(recordId) {
      try {
        await zone("DELETE", `/dns_records/${encodeURIComponent(recordId)}`);
      } catch (error) {
        if (!gone(error)) throw error;
      }
    },
    async setCertificateRule(ref, hostnames, fingerprints) {
      let ruleset = null;
      try {
        ruleset = await zone("GET", `/rulesets/phases/${RULE_PHASE}/entrypoint`);
      } catch (error) {
        if (!gone(error)) throw error;
      }
      let existing = ruleset?.rules?.find((rule2) => rule2.ref === ref);
      if (hostnames.length === 0) {
        ruleset && existing && await zone("DELETE", `/rulesets/${ruleset.id}/rules/${existing.id}`);
        return;
      }
      let rule = {
        ref,
        action: "block",
        enabled: !0,
        description: "Portico: private services open only with a device certificate",
        expression: certificateRuleExpression(hostnames, fingerprints)
      };
      if (!ruleset)
        await zone("PUT", `/rulesets/phases/${RULE_PHASE}/entrypoint`, { rules: [rule] });
      else if (!existing)
        await zone("POST", `/rulesets/${ruleset.id}/rules`, { ...rule, position: { index: 1 } });
      else {
        let first = ruleset.rules?.[0]?.id === existing.id;
        (!first || existing.expression !== rule.expression || existing.enabled !== !0 || existing.action !== "block") && await zone("PATCH", `/rulesets/${ruleset.id}/rules/${existing.id}`, first ? rule : { ...rule, position: { index: 1 } });
      }
    },
    async getCertificateHosts() {
      return (await zone("GET", "/certificate_authorities/hostname_associations")).hostnames ?? [];
    },
    async setCertificateHosts(hostnames) {
      await zone("PUT", "/certificate_authorities/hostname_associations", { hostnames });
    },
    async issueCertificate(csr, validityDays) {
      let issued = await zone("POST", "/client_certificates", {
        csr,
        validity_days: validityDays
      }), expiresAt = Math.floor(Date.parse(issued.expires_on) / 1e3);
      if (!issued.id || !issued.certificate?.includes("BEGIN CERTIFICATE") || !Number.isFinite(expiresAt))
        throw new CloudflareError(502, "Cloudflare returned no certificate");
      return { id: issued.id, certificate: issued.certificate, expiresAt };
    },
    async revokeCertificate(id) {
      try {
        await zone("DELETE", `/client_certificates/${encodeURIComponent(id)}`);
      } catch (error) {
        if (!gone(error) && !(error instanceof CloudflareError && error.status === 400 && /already (deleted|revoked)/i.test(error.message))) throw error;
      }
    }
  };
}

// src/http.ts
var SECURITY_HEADERS = {
  "content-security-policy": "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "cache-control": "no-store"
};
function respond(body, status, contentType) {
  return new Response(body, { status, headers: { "content-type": contentType, ...SECURITY_HEADERS } });
}
function json(value, status = 200) {
  return respond(JSON.stringify(value), status, "application/json; charset=utf-8");
}
var forbidden = () => respond("Forbidden", 403, "text/plain; charset=utf-8"), MAX_BODY_BYTES = 8 * 1024;
async function readBody(request, limit = MAX_BODY_BYTES) {
  if (Number(request.headers.get("content-length") ?? "0") > limit) return null;
  if (!request.body) return new Uint8Array();
  let reader = request.body.getReader(), bytes = new Uint8Array(limit), length = 0;
  for (; ; ) {
    let { done, value } = await reader.read();
    if (done) return bytes.slice(0, length);
    if (length + value.byteLength > limit)
      return await reader.cancel(), null;
    bytes.set(value, length), length += value.byteLength;
  }
}
function parseJsonObject(bytes) {
  try {
    let parsed = JSON.parse(new TextDecoder().decode(bytes));
    return typeof parsed == "object" && parsed !== null && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

// src/agentauth.ts
var CLOCK_SKEW_SECONDS2 = 300;
function signingInput(parts) {
  return new TextEncoder().encode(
    [parts.purpose, parts.method, parts.host, parts.path, parts.subject, parts.timestamp, parts.nonce, parts.bodyHash].join(`
`)
  );
}
function parsePublicKey(value) {
  if (!value || value.length !== 43) return null;
  let bytes = base64UrlToBytes(value);
  return bytes && bytes.byteLength === 32 ? bytes : null;
}
var TIMESTAMP = /^[0-9]{1,12}$/, NONCE = /^[A-Za-z0-9_-]{16,64}$/, SIGNATURE = /^[A-Za-z0-9_-]{86}$/;
function hasSigningHeaders(request) {
  return TIMESTAMP.test(request.headers.get("x-portico-timestamp") ?? "") && NONCE.test(request.headers.get("x-portico-nonce") ?? "") && SIGNATURE.test(request.headers.get("x-portico-signature") ?? "");
}
function hasFreshTimestamp(request, nowMs) {
  return Math.abs(nowMs / 1e3 - Number(request.headers.get("x-portico-timestamp"))) <= CLOCK_SKEW_SECONDS2;
}
async function verifySignedRequest(request, body, options) {
  let timestampText = request.headers.get("x-portico-timestamp") ?? "", nonce = request.headers.get("x-portico-nonce") ?? "", signature = base64UrlToBytes(request.headers.get("x-portico-signature") ?? "");
  if (!hasSigningHeaders(request) || !signature || signature.byteLength !== 64)
    return { ok: !1, reason: "malformed" };
  let timestamp = Number(timestampText);
  if (!hasFreshTimestamp(request, options.nowMs)) return { ok: !1, reason: "clock" };
  let input = signingInput({
    purpose: options.purpose,
    method: request.method,
    host: options.host,
    path: new URL(request.url).pathname,
    subject: options.subject,
    timestamp: timestampText,
    nonce,
    bodyHash: await sha256Hex(body)
  });
  try {
    let key = await crypto.subtle.importKey("raw", options.publicKey, { name: "Ed25519" }, !1, ["verify"]);
    if (await crypto.subtle.verify({ name: "Ed25519" }, key, signature, input))
      return { ok: !0, signed: { timestamp, nonce } };
  } catch {
  }
  return { ok: !1, reason: "signature" };
}

// src/services.ts
var SERVICE_NAME = /^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/, HEX_ID = /^[0-9a-f]{16}$/, MAX_SERVICES = 60, DNS_CLAIM_SECONDS = 60, GATE_SETTLE_SECONDS = 30, LOCK_STALE_SECONDS = 90, MAX_PUBLIC_HOURS = 2160, MAX_FOUND = 40, PROBLEMS = /* @__PURE__ */ new Set(["port-closed", "not-allowed"]), UNSAFE_TEXT = /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/, seconds = (ctx) => Math.floor(ctx.nowMs / 1e3), ruleRef = (ctx) => `portico_${ctx.installId}_private`, dnsComment = (ctx) => `portico:${ctx.installId}`;
function view(row, now) {
  let state = "starting", problem = null, ready = row.dns_record_id && (row.access === "public" || row.gated === 1 && row.serve_after <= now);
  return !ready && row.agent_ok === 0 && row.agent_port === null && (state = "failed", problem = row.agent_problem ?? "port-closed"), !ready && !row.dns_record_id && row.dns_problem && (state = "failed", problem = row.dns_problem), ready && row.agent_ok === 1 && (state = "live"), ready && row.agent_ok === 0 && (state = "failed", problem = row.agent_problem ?? "port-closed"), {
    id: row.id,
    machineId: row.machine_id,
    name: row.name,
    hostname: row.hostname,
    url: `https://${row.hostname}`,
    port: row.port,
    scheme: row.scheme,
    access: row.access,
    publicUntil: row.public_until,
    state,
    problem,
    createdAt: row.created_at
  };
}
var Busy = class extends Error {
}, failure = (error) => (console.warn("service change failed", String(error)), error instanceof Busy ? json({ error: "try-again" }, 409) : error instanceof CloudflareError && error.status === 503 ? json({ error: "no-api-access" }, 503) : json({ error: "cloudflare-failed" }, 502));
async function withLock(ctx, name, work) {
  let opId = randomHex(8), held = !1, takenAt = 0;
  for (let attempt = 0; attempt < 24 && !held; attempt++) {
    let now = Math.floor(Date.now() / 1e3);
    held = (await ctx.db.prepare(
      "INSERT INTO locks (name, op_id, taken_at) VALUES (?1, ?2, ?3) ON CONFLICT(name) DO UPDATE SET op_id = excluded.op_id, taken_at = excluded.taken_at WHERE locks.taken_at <= ?3 - ?4"
    ).bind(name, opId, now, LOCK_STALE_SECONDS).run()).meta.changes === 1, takenAt = Date.now(), held || await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (!held) throw new Busy("another change is still in progress");
  try {
    return await work(opId, () => {
      if (Date.now() - takenAt > (LOCK_STALE_SECONDS - 25) * 1e3) throw new Busy("this change took too long and was stopped");
    });
  } finally {
    try {
      await ctx.db.prepare("DELETE FROM locks WHERE name = ?1 AND op_id = ?2").bind(name, opId).run();
    } catch (error) {
      console.warn("a lock was not released; it runs out by itself", String(error));
    }
  }
}
var gateChanged = (ctx) => ctx.db.prepare(
  "INSERT INTO portico_meta (key, value) VALUES ('gate_want', '1') ON CONFLICT(key) DO UPDATE SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT)"
);
async function gateBehind(ctx) {
  let row = await ctx.db.prepare(
    "SELECT COALESCE((SELECT value FROM portico_meta WHERE key = 'gate_want'), '0') != COALESCE((SELECT value FROM portico_meta WHERE key = 'gate_done'), '0') AS behind, (SELECT COUNT(*) FROM services WHERE state = 'active' AND access = 'private' AND gated = 0) AS waiting"
  ).first();
  return !!row && (row.behind === 1 || row.waiting > 0);
}
async function gateContents(ctx) {
  let [services, devices] = await Promise.all([
    ctx.db.prepare("SELECT id, hostname, access, state, dns_record_id, gated FROM services").all(),
    ctx.db.prepare("SELECT fingerprint FROM devices WHERE state = 'active' AND fingerprint IS NOT NULL").all()
  ]), covered = services.results.filter((row) => row.access === "private" && (row.state === "active" || row.dns_record_id || row.gated === 0));
  return {
    all: services.results,
    covered,
    hosts: covered.map((row) => row.hostname).sort(),
    fingerprints: devices.results.map((row) => row.fingerprint).sort()
  };
}
async function gateHasRoom(ctx, extraHost, extraDevices) {
  let { hosts, fingerprints } = await gateContents(ctx), more = Array.from({ length: extraDevices }, () => "0".repeat(64)), all = extraHost && !hosts.includes(extraHost) ? [...hosts, extraHost] : hosts;
  return certificateRuleExpression(all.length ? all : ["x"], [...fingerprints, ...more, "0".repeat(64)]).length <= MAX_RULE_EXPRESSION;
}
async function syncGate(ctx) {
  let cf = ctx.cloudflare;
  if (!cf) throw new CloudflareError(503, "no Cloudflare access");
  let started = Date.now();
  await withLock(ctx, "gate", async (opId, stillSafe) => {
    let want = await ctx.db.prepare("SELECT value FROM portico_meta WHERE key = 'gate_want'").first(), { all, covered, hosts, fingerprints } = await gateContents(ctx);
    stillSafe(), await cf.setCertificateRule(ruleRef(ctx), hosts, fingerprints);
    let ours = new Set(all.map((row) => row.hostname)), current = await cf.getCertificateHosts();
    stillSafe();
    let wanted = [.../* @__PURE__ */ new Set([...current.filter((hostname) => !ours.has(hostname)), ...hosts])].sort();
    wanted.join(`
`) !== [...current].sort().join(`
`) && await cf.setCertificateHosts(wanted);
    let held = "EXISTS (SELECT 1 FROM locks WHERE name = 'gate' AND op_id = ?1)", settled = seconds(ctx) + Math.ceil((Date.now() - started) / 1e3) + GATE_SETTLE_SECONDS;
    await ctx.db.batch([
      ...covered.map(
        (row) => ctx.db.prepare(`UPDATE services SET gated = 1, serve_after = ?3 WHERE id = ?2 AND state = 'active' AND access = 'private' AND gated = 0 AND ${held}`).bind(opId, row.id, settled)
      ),
      ctx.db.prepare(`INSERT INTO portico_meta (key, value) SELECT 'gate_done', ?2 WHERE ${held} ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(opId, want?.value ?? "0")
    ]);
  });
}
async function closeUnprotected(ctx) {
  let cf = ctx.cloudflare, { results } = await ctx.db.prepare("SELECT id, hostname, dns_record_id FROM services WHERE state = 'active' AND access = 'private' AND gated = 0 AND dns_record_id IS NOT NULL").all();
  if (results.length !== 0) {
    if (!cf) throw new CloudflareError(503, "no Cloudflare access");
    for (let row of results)
      await cf.dnsDelete(row.dns_record_id), await ctx.db.prepare("UPDATE services SET dns_record_id = NULL, dns_tunnel_id = NULL WHERE id = ?1 AND dns_record_id = ?2").bind(row.id, row.dns_record_id).run();
  }
}
async function ensureDns(ctx, machineId) {
  let cf = ctx.cloudflare;
  if (!cf) return;
  let now = seconds(ctx), tunnel2 = await ctx.db.prepare("SELECT tunnel_id FROM tunnels WHERE machine_id = ?1 AND state = 'ready'").bind(machineId).first();
  if (!tunnel2?.tunnel_id) return;
  let eligible = "state = 'active' AND agent_port = port AND agent_scheme = scheme AND ((access = 'public' AND (public_until IS NULL OR public_until > ?2)) OR (access = 'private' AND gated = 1 AND serve_after <= ?2))", { results } = await ctx.db.prepare(
    `SELECT id, hostname, dns_record_id FROM services WHERE machine_id = ?1 AND ${eligible} AND (dns_record_id IS NULL OR dns_tunnel_id IS NOT ?3) AND (dns_claim_at IS NULL OR dns_claim_at <= ?2 - ?4)`
  ).bind(machineId, now, tunnel2.tunnel_id, DNS_CLAIM_SECONDS).all();
  for (let row of results)
    if ((await ctx.db.prepare("UPDATE services SET dns_claim_at = ?2 WHERE id = ?1 AND state = 'active' AND (dns_claim_at IS NULL OR dns_claim_at <= ?2 - ?3)").bind(row.id, now, DNS_CLAIM_SECONDS).run()).meta.changes === 1)
      try {
        let recordId = row.dns_record_id;
        if (!recordId) {
          let existing = await cf.dnsFind(row.hostname), ours = existing.find((record) => record.type === "CNAME" && record.comment === dnsComment(ctx));
          if (existing.length > 0 && !ours) {
            console.warn("address belongs to something else", row.hostname), await ctx.db.prepare("UPDATE services SET dns_problem = 'name-taken' WHERE id = ?1").bind(row.id).run();
            continue;
          }
          recordId = ours?.id ?? null;
        }
        recordId ? await cf.dnsRetarget(recordId, tunnel2.tunnel_id) : recordId = await cf.dnsCreate(row.hostname, tunnel2.tunnel_id, dnsComment(ctx)), (await ctx.db.prepare(`UPDATE services SET dns_record_id = ?3, dns_tunnel_id = ?4, dns_claim_at = NULL, dns_problem = NULL WHERE id = ?1 AND ${eligible}`).bind(row.id, now, recordId, tunnel2.tunnel_id).run()).meta.changes !== 1 && (await cf.dnsDelete(recordId), await ctx.db.prepare("UPDATE services SET dns_record_id = NULL, dns_tunnel_id = NULL WHERE id = ?1 AND dns_record_id IS ?2").bind(row.id, recordId).run());
      } catch (error) {
        console.warn("address not set yet", row.hostname, String(error));
        try {
          await ctx.db.prepare("UPDATE services SET dns_problem = 'cloudflare-failed' WHERE id = ?1 AND dns_record_id IS NULL").bind(row.id).run();
        } catch {
        }
      }
}
function publicUntil(fields, now) {
  if (fields.publicHours === void 0 || fields.publicHours === null) return null;
  let hours = fields.publicHours;
  if (!(typeof hours != "number" || !Number.isFinite(hours) || hours <= 0 || hours > MAX_PUBLIC_HOURS))
    return now + Math.round(hours * 3600);
}
async function createService(ctx, body) {
  let cf = ctx.cloudflare;
  if (!cf || !ctx.domain) return json({ error: "no-api-access" }, 503);
  let fields = parseJsonObject(body), now = seconds(ctx), name = typeof fields?.name == "string" ? fields.name : "", port = fields?.port, scheme = fields?.scheme ?? "http", access = fields?.access, until = access === "public" && fields ? publicUntil(fields, now) : null;
  if (!fields || typeof fields.machineId != "string" || !SERVICE_NAME.test(name) || typeof port != "number" || !Number.isInteger(port) || port < 1 || port > 65535 || scheme !== "http" && scheme !== "https" || access !== "private" && access !== "public" || until === void 0)
    return json({ error: "bad-request" }, 400);
  let machineId = fields.machineId, hostname = `${name}.${ctx.domain}`;
  if (hostname.length > 253) return json({ error: "bad-request" }, 400);
  if (hostname === ctx.host) return json({ error: "name-taken" }, 409);
  let machine = HEX_ID.test(machineId) ? await ctx.db.prepare("SELECT status FROM machines WHERE id = ?1").bind(machineId).first() : null;
  if (!machine) return json({ error: "not-found" }, 404);
  if (machine.status !== "active") return json({ error: "machine-not-ready" }, 409);
  let counts = await ctx.db.prepare(
    "SELECT (SELECT COUNT(*) FROM devices WHERE state = 'active') AS devices, (SELECT COUNT(*) FROM services) AS services, (SELECT COUNT(*) FROM services WHERE name = ?1) AS same"
  ).bind(name).first();
  if (counts.same > 0) return json({ error: "name-taken" }, 409);
  if (counts.services >= MAX_SERVICES) return json({ error: "too-many-services" }, 409);
  if (access === "private" && counts.devices === 0) return json({ error: "no-devices" }, 409);
  if (!await gateHasRoom(ctx, hostname, 0)) return json({ error: "too-many-services" }, 409);
  try {
    if ((await cf.dnsFind(hostname)).length > 0) return json({ error: "name-taken" }, 409);
  } catch (error) {
    return failure(error);
  }
  let id = randomHex(8);
  try {
    let [inserted] = await ctx.db.batch([
      ctx.db.prepare(
        "INSERT OR IGNORE INTO services (id, machine_id, name, hostname, port, scheme, access, public_until, serve_after, state, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'active', ?9 WHERE EXISTS (SELECT 1 FROM machines WHERE id = ?2 AND status = 'active') AND (SELECT COUNT(*) FROM services) < ?10"
      ).bind(id, machineId, name, hostname, port, scheme, access, until, now, MAX_SERVICES),
      gateChanged(ctx)
    ]);
    if (inserted.meta.changes !== 1) return json({ error: "name-taken" }, 409);
  } catch (error) {
    try {
      await ctx.db.prepare("UPDATE services SET state = 'removing', gated = 0 WHERE id = ?1").bind(id).run(), await cleanUpServices(ctx);
    } catch (again) {
      console.warn("could not undo a service", String(again));
    }
    return failure(error);
  }
  try {
    access === "private" && await syncGate(ctx);
  } catch (error) {
    return await ctx.db.prepare("UPDATE services SET state = 'removing', gated = 0 WHERE id = ?1").bind(id).run(), await cleanUpServices(ctx), failure(error);
  }
  let row = await ctx.db.prepare("SELECT * FROM services WHERE id = ?1").bind(id).first();
  return row ? json(view(row, now), 201) : json({ error: "not-found" }, 404);
}
async function setServiceAccess(ctx, id, body) {
  if (!ctx.cloudflare) return json({ error: "no-api-access" }, 503);
  let fields = parseJsonObject(body), now = seconds(ctx), access = fields?.access, until = access === "public" && fields ? publicUntil(fields, now) : null;
  if (!fields || !HEX_ID.test(id) || access !== "private" && access !== "public" || until === void 0)
    return json({ error: "bad-request" }, 400);
  if (access === "private" && (await ctx.db.prepare("SELECT COUNT(*) AS n FROM devices WHERE state = 'active'").first()).n === 0)
    return json({ error: "no-devices" }, 409);
  try {
    let [changed] = await ctx.db.batch([
      ctx.db.prepare(
        "UPDATE services SET access = ?2, public_until = ?3, gated = CASE WHEN access = 'private' AND ?2 = 'private' THEN gated ELSE 0 END WHERE id = ?1 AND state = 'active'"
      ).bind(id, access, until),
      gateChanged(ctx)
    ]);
    if (changed.meta.changes !== 1) return json({ error: "not-found" }, 404);
    let first = null;
    try {
      await closeUnprotected(ctx);
    } catch (error) {
      first = error;
    }
    if (await syncGate(ctx), first) throw first;
  } catch (error) {
    return failure(error);
  }
  let row = await ctx.db.prepare("SELECT * FROM services WHERE id = ?1").bind(id).first();
  return row ? json(view(row, now)) : json({ error: "not-found" }, 404);
}
async function removeService(ctx, id) {
  if (!HEX_ID.test(id)) return json({ error: "not-found" }, 404);
  if ((await ctx.db.prepare("UPDATE services SET state = 'removing', gated = 0 WHERE id = ?1 AND state = 'active'").bind(id).run()).meta.changes !== 1) return json({ error: "not-found" }, 404);
  let pending2 = await cleanUpServices(ctx);
  return json({ ok: !0, pending: pending2 > 0 });
}
async function cleanUpServices(ctx) {
  let { results } = await ctx.db.prepare("SELECT id, hostname, dns_record_id FROM services WHERE state = 'removing'").all();
  if (results.length === 0) return 0;
  let cf = ctx.cloudflare;
  if (!cf) return results.length;
  let pending2 = 0, confirmed = [];
  for (let row of results)
    try {
      row.dns_record_id && await cf.dnsDelete(row.dns_record_id);
      for (let record of await cf.dnsFind(row.hostname))
        record.type === "CNAME" && record.comment === dnsComment(ctx) && await cf.dnsDelete(record.id);
      await ctx.db.prepare("UPDATE services SET dns_record_id = NULL, dns_tunnel_id = NULL, gated = 1 WHERE id = ?1").bind(row.id).run(), confirmed.push(row.id);
    } catch (error) {
      console.warn("address not removed yet", row.hostname, String(error)), pending2++;
    }
  try {
    await syncGate(ctx), confirmed.length > 0 && await ctx.db.batch(confirmed.map((id) => ctx.db.prepare("DELETE FROM services WHERE id = ?1 AND state = 'removing' AND dns_record_id IS NULL AND gated = 1").bind(id)));
  } catch (error) {
    return console.warn("certificate rule not updated yet", String(error)), results.length;
  }
  return pending2;
}
async function expirePublic(ctx) {
  let now = seconds(ctx), due = await ctx.db.prepare("SELECT COUNT(*) AS n FROM services WHERE access = 'public' AND public_until IS NOT NULL AND public_until <= ?1").bind(now).first();
  return !due || due.n === 0 ? !1 : (await ctx.db.batch([
    ctx.db.prepare("UPDATE services SET access = 'private', public_until = NULL, gated = 0 WHERE access = 'public' AND public_until IS NOT NULL AND public_until <= ?1").bind(now),
    gateChanged(ctx)
  ]), !0);
}
async function maintain(ctx) {
  let step = async (what, work) => {
    try {
      await work();
    } catch (error) {
      console.warn(`maintenance: ${what} did not finish`, String(error));
    }
  };
  await step("expiry", () => expirePublic(ctx)), await step("closing", () => closeUnprotected(ctx)), await step("removals", () => cleanUpServices(ctx)), await step("the certificate rule", async () => {
    ctx.cloudflare && await gateBehind(ctx) && await syncGate(ctx);
  }), await step("revocations", () => cleanUpDevices(ctx));
}
async function fullState(ctx, email, version) {
  await maintain(ctx);
  let { cleanupPending, machines } = await machineList(ctx), [reports, services, devices] = await Promise.all([
    ctx.db.prepare("SELECT machine_id, agent_version, found_json FROM machine_reports").all(),
    ctx.db.prepare("SELECT * FROM services WHERE state = 'active' ORDER BY created_at").all(),
    deviceState(ctx)
  ]), report = new Map(reports.results.map((row) => [row.machine_id, row])), found = (machineId) => {
    try {
      return JSON.parse(report.get(machineId)?.found_json ?? "[]");
    } catch {
      return [];
    }
  };
  return json({
    me: { email },
    version,
    // The server's clock, so the page's countdowns do not depend on the browser's.
    now: seconds(ctx),
    hostname: ctx.host,
    domain: ctx.domain,
    apiReady: ctx.cloudflare !== null && ctx.domain !== "",
    cleanupPending,
    machines: machines.map((machine) => ({
      ...machine,
      agentVersion: report.get(machine.id)?.agent_version ?? null,
      found: machine.status === "active" ? found(machine.id) : []
    })),
    services: services.results.map((row) => view(row, seconds(ctx))),
    // True while something the owner removed or revoked is not yet gone from Cloudflare.
    changesPending: await changesPending(ctx),
    ...devices
  });
}
async function changesPending(ctx) {
  return ((await ctx.db.prepare("SELECT (SELECT COUNT(*) FROM services WHERE state = 'removing') + (SELECT COUNT(*) FROM devices WHERE state = 'revoking') AS n").first())?.n ?? 0) > 0 || await gateBehind(ctx);
}
var printable = (value, max) => typeof value == "string" ? Array.from(value).filter((char) => !UNSAFE_TEXT.test(char)).slice(0, max).join("").trim() : "";
function cleanFound(value) {
  if (!Array.isArray(value)) return [];
  let seen = /* @__PURE__ */ new Set(), found = [];
  for (let entry of value.slice(0, MAX_FOUND * 2)) {
    if (typeof entry != "object" || entry === null) continue;
    let { port, scheme, name, title, source } = entry;
    if (!(typeof port != "number" || !Number.isInteger(port) || port < 1 || port > 65535 || seen.has(port)) && (seen.add(port), found.push({
      port,
      scheme: scheme === "https" ? "https" : "http",
      name: typeof name == "string" && SERVICE_NAME.test(name) ? name : `port-${port}`,
      title: printable(title, 80),
      source: source === "docker" ? "docker" : "port"
    }), found.length >= MAX_FOUND))
      break;
  }
  return found;
}
async function agentSync(request, body, ctx) {
  let machine = await authenticateMachine(request, body, ctx.db, ctx.host, ctx.nowMs);
  if (machine instanceof Response) return machine;
  let fields = parseJsonObject(body);
  if (!fields) return json({ error: "bad-request" }, 400);
  let now = seconds(ctx), version = printable(fields.agentVersion, 32) || null, foundJson = JSON.stringify(cleanFound(fields.found)), writes = [
    ctx.db.prepare("UPDATE machines SET last_seen_at = ?2 WHERE id = ?1 AND (last_seen_at IS NULL OR last_seen_at <= ?2 - 30)").bind(machine.id, now),
    // Written only when something changed: this runs every few seconds for every machine.
    ctx.db.prepare(
      "INSERT INTO machine_reports (machine_id, agent_version, found_json, reported_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(machine_id) DO UPDATE SET agent_version = excluded.agent_version, found_json = excluded.found_json, reported_at = excluded.reported_at WHERE machine_reports.found_json != excluded.found_json OR machine_reports.agent_version IS NOT excluded.agent_version"
    ).bind(machine.id, version, foundJson, now)
  ];
  if (Array.isArray(fields.serving)) {
    let statuses = /* @__PURE__ */ new Map();
    for (let entry of fields.serving.slice(0, MAX_SERVICES * 4)) {
      if (typeof entry != "object" || entry === null) continue;
      let { hostname, ok, problem, port, scheme } = entry;
      if (typeof hostname != "string" || hostname.length > 253 || typeof ok != "boolean" || statuses.size >= MAX_SERVICES && !statuses.has(hostname)) continue;
      let code = ok ? null : typeof problem == "string" && PROBLEMS.has(problem) ? problem : "port-closed", routed = typeof port == "number" && Number.isInteger(port) && port >= 1 && port <= 65535 && (scheme === "http" || scheme === "https");
      statuses.set(hostname, [ok ? 1 : 0, code, routed ? port : null, routed ? scheme : null]);
    }
    for (let [hostname, [ok, code, port, scheme]] of statuses)
      writes.push(
        ctx.db.prepare(
          "UPDATE services SET agent_ok = ?3, agent_problem = ?4, agent_port = ?5, agent_scheme = ?6 WHERE machine_id = ?1 AND hostname = ?2 AND state = 'active' AND (agent_ok IS NOT ?3 OR agent_problem IS NOT ?4 OR agent_port IS NOT ?5 OR agent_scheme IS NOT ?6)"
        ).bind(machine.id, hostname, ok, code, port, scheme)
      );
  }
  await ctx.db.batch(writes), await expirePublic(ctx) && await maintain(ctx), await ensureDns(ctx, machine.id);
  let tunnelId = (await ctx.db.prepare("SELECT tunnel_id FROM tunnels WHERE machine_id = ?1 AND state = 'ready'").bind(machine.id).first())?.tunnel_id ?? null, { results } = tunnelId ? await ctx.db.prepare(
    // A private service whose protection is not confirmed is not served at all,
    // and neither is a public one past its time.
    "SELECT hostname, port, scheme, public_until AS until FROM services WHERE machine_id = ?1 AND state = 'active' AND ((access = 'public' AND (public_until IS NULL OR public_until > ?2)) OR (access = 'private' AND gated = 1)) ORDER BY hostname"
  ).bind(machine.id, now).all() : { results: [] };
  return json({ tunnelId, services: results.map(({ until, ...service }) => until ? { ...service, until } : service) });
}

// src/machines.ts
var tunnelPrefix = (ctx) => `portico-${ctx.installId}-`, tunnelName = (ctx, machineId) => tunnelPrefix(ctx) + machineId, TUNNEL_WORK_SECONDS = 60, PAIRING_CODE_TTL_SECONDS = 600, MAX_OPEN_CODES = 5, CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ", CODE_LENGTH = 10, MACHINE_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,62}$/, MACHINE_ID = /^[0-9a-f]{16}$/;
function newPairingCode() {
  let bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte & 31]).join("");
}
function normalizeCode(input) {
  let code = input.toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== CODE_LENGTH) return null;
  for (let char of code) if (!CODE_ALPHABET.includes(char)) return null;
  return code;
}
var hashCode = (code) => sha256Hex(`portico-pairing-code-v1:${code}`);
async function listMachines(ctx) {
  return json(await machineList(ctx));
}
async function machineList(ctx) {
  let cleanupPending = await cleanUpTunnels(ctx), { results } = await ctx.db.prepare(
    "SELECT m.id, m.name, m.fingerprint, m.status, m.created_at, m.approved_at, m.last_seen_at, t.tunnel_id FROM machines m LEFT JOIN tunnels t ON t.machine_id = m.id AND t.state = 'ready' ORDER BY m.created_at"
  ).all(), statuses = null;
  if (ctx.cloudflare && results.some((row) => row.tunnel_id))
    try {
      statuses = await ctx.cloudflare.tunnelStatuses(tunnelPrefix(ctx));
    } catch (error) {
      console.warn("tunnel status unavailable", String(error));
    }
  let connection = (tunnelId) => {
    if (!tunnelId) return "none";
    if (!statuses) return "unknown";
    let status = statuses.get(tunnelId);
    return status === "healthy" || status === "degraded" ? "online" : "offline";
  };
  return {
    cleanupPending,
    machines: results.map((row) => ({
      connection: connection(row.tunnel_id),
      id: row.id,
      name: row.name,
      fingerprint: row.fingerprint,
      status: row.status,
      createdAt: row.created_at,
      approvedAt: row.approved_at,
      lastSeenAt: row.last_seen_at
    }))
  };
}
async function createPairingCode(db, nowMs) {
  let now = Math.floor(nowMs / 1e3);
  await db.prepare("DELETE FROM pairing_codes WHERE expires_at <= ?1 OR used_at IS NOT NULL").bind(now).run();
  let code = newPairingCode(), expiresAt = now + PAIRING_CODE_TTL_SECONDS;
  return (await db.prepare(
    "INSERT INTO pairing_codes (code_hash, created_at, expires_at) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM pairing_codes) < ?4"
  ).bind(await hashCode(code), now, expiresAt, MAX_OPEN_CODES).run()).meta.changes !== 1 ? json({ error: "too-many-codes" }, 429) : json({ code: `${code.slice(0, 5)}-${code.slice(5)}`, expiresAt }, 201);
}
async function approveMachine(db, id, nowMs) {
  return MACHINE_ID.test(id) ? (await db.prepare("UPDATE machines SET status = 'active', approved_at = ?2 WHERE id = ?1 AND status = 'pending'").bind(id, Math.floor(nowMs / 1e3)).run()).meta.changes === 1 ? json({ ok: !0 }) : await db.prepare("SELECT 1 AS x FROM machines WHERE id = ?1").bind(id).first() ? json({ ok: !0 }) : json({ error: "not-found" }, 404) : json({ error: "not-found" }, 404);
}
async function removeMachine(ctx, id) {
  if (!MACHINE_ID.test(id)) return json({ error: "not-found" }, 404);
  let [removed] = await ctx.db.batch([
    ctx.db.prepare("DELETE FROM machines WHERE id = ?1").bind(id),
    ctx.db.prepare("DELETE FROM agent_nonces WHERE machine_id = ?1").bind(id),
    ctx.db.prepare("UPDATE tunnels SET state = 'removing', op_id = NULL WHERE machine_id = ?1").bind(id),
    // Its services go with it. Their addresses are taken down by the cleanup below.
    ctx.db.prepare("UPDATE services SET state = 'removing', gated = 0 WHERE machine_id = ?1").bind(id),
    ctx.db.prepare("DELETE FROM machine_reports WHERE machine_id = ?1").bind(id)
  ]);
  return removed.meta.changes !== 1 ? json({ error: "not-found" }, 404) : (await cleanUpServices(ctx), json({ ok: !0, cleanupPending: await cleanUpTunnels(ctx) }));
}
async function cleanUpTunnels(ctx) {
  let { results } = await ctx.db.prepare("SELECT machine_id, tunnel_id, started_at FROM tunnels WHERE state = 'removing'").all();
  if (results.length === 0 || !ctx.cloudflare) return results.length;
  let now = Math.floor(ctx.nowMs / 1e3), pending2 = 0;
  for (let row of results)
    try {
      row.tunnel_id && await ctx.cloudflare.deleteTunnel(row.tunnel_id);
      let stray = await ctx.cloudflare.findTunnel(tunnelName(ctx, row.machine_id));
      if (stray && await ctx.cloudflare.deleteTunnel(stray), row.started_at > now - 2 * TUNNEL_WORK_SECONDS) {
        pending2++;
        continue;
      }
      await ctx.db.prepare("DELETE FROM tunnels WHERE machine_id = ?1 AND state = 'removing'").bind(row.machine_id).run();
    } catch (error) {
      console.warn("tunnel not removed yet", String(error)), pending2++;
    }
  return pending2;
}
var unauthorized = () => json({ error: "unauthorized" }, 401), clockError = (nowMs) => json({ error: "clock", now: Math.floor(nowMs / 1e3) }, 401);
async function handleAgent(request, ctx) {
  let path = new URL(request.url).pathname;
  if (path !== "/agent/pair" && path !== "/agent/hello" && path !== "/agent/tunnel" && path !== "/agent/sync")
    return json({ error: "not-found" }, 404);
  if (request.method !== "POST") return json({ error: "method-not-allowed" }, 405);
  let body = await readBody(request, path === "/agent/sync" ? 48 * 1024 : void 0);
  if (!body) return json({ error: "too-large" }, 413);
  let { db, host, nowMs } = ctx;
  return path === "/agent/sync" ? agentSync(request, body, ctx) : path === "/agent/pair" ? pair(request, body, db, host, nowMs) : path === "/agent/hello" ? hello(request, body, db, host, nowMs) : tunnel(request, body, ctx);
}
async function tunnel(request, body, ctx) {
  let machine = await authenticateMachine(request, body, ctx.db, ctx.host, ctx.nowMs);
  if (machine instanceof Response) return machine;
  let cf = ctx.cloudflare;
  if (!cf) return json({ error: "no-api-access" }, 503);
  let secret = parseJsonObject(body)?.tunnelSecret;
  if (typeof secret != "string" || !/^[A-Za-z0-9+/]{43}=$/.test(secret)) return json({ error: "bad-request" }, 400);
  let secretHash = await sha256Hex(`portico-tunnel-secret-v1:${secret}`), answer = (tunnelId, status) => json({ tunnelId, accountTag: cf.accountId }, status), now = Math.floor(ctx.nowMs / 1e3), row;
  try {
    if (row = await ctx.db.prepare("SELECT tunnel_id, secret_hash, state FROM tunnels WHERE machine_id = ?1").bind(machine.id).first(), row?.state === "ready" && row.tunnel_id && row.secret_hash === secretHash && await cf.tunnelExists(row.tunnel_id))
      return await ctx.db.prepare("UPDATE machines SET last_seen_at = ?2 WHERE id = ?1").bind(machine.id, now).run(), answer(row.tunnel_id, 200);
  } catch (error) {
    return console.warn("tunnel request failed", String(error)), json({ error: "cloudflare-failed" }, 502);
  }
  let opId = randomHex(8);
  if ((await ctx.db.prepare(
    "INSERT INTO tunnels (machine_id, tunnel_id, secret_hash, state, op_id, started_at) SELECT ?1, NULL, ?2, 'creating', ?3, ?4 WHERE EXISTS (SELECT 1 FROM machines WHERE id = ?1 AND status = 'active') ON CONFLICT(machine_id) DO UPDATE SET secret_hash = excluded.secret_hash, state = 'creating', op_id = excluded.op_id, started_at = excluded.started_at WHERE tunnels.state IN ('ready', 'failed') OR (tunnels.state = 'creating' AND tunnels.started_at <= ?4 - ?5)"
  ).bind(machine.id, secretHash, opId, now, TUNNEL_WORK_SECONDS).run()).meta.changes !== 1) return json({ error: "try-again" }, 409);
  let name = tunnelName(ctx, machine.id), stillMine = async () => (await ctx.db.prepare("UPDATE tunnels SET tunnel_id = NULL WHERE machine_id = ?1 AND op_id = ?2 AND state = 'creating'").bind(machine.id, opId).run()).meta.changes === 1, created = null;
  try {
    if (row?.tunnel_id && await cf.deleteTunnel(row.tunnel_id), !await stillMine()) return json({ error: "try-again" }, 409);
    let stray = await cf.findTunnel(name);
    if (stray) {
      if (!await stillMine()) return json({ error: "try-again" }, 409);
      await cf.deleteTunnel(stray);
    }
    if (!await stillMine()) return json({ error: "try-again" }, 409);
    if (created = await cf.createTunnel(name, secret), (await ctx.db.prepare(
      "UPDATE tunnels SET tunnel_id = ?3, state = 'ready', op_id = NULL WHERE machine_id = ?1 AND op_id = ?2 AND state = 'creating' AND EXISTS (SELECT 1 FROM machines WHERE id = ?1 AND status = 'active')"
    ).bind(machine.id, opId, created).run()).meta.changes === 1)
      return await ctx.db.prepare("UPDATE machines SET last_seen_at = ?2 WHERE id = ?1").bind(machine.id, now).run(), answer(created, 201);
  } catch (error) {
    console.warn("tunnel request failed", String(error));
  }
  if (created)
    try {
      await cf.deleteTunnel(created);
    } catch (error) {
      console.warn("could not delete an unfinished tunnel", String(error));
    }
  try {
    await ctx.db.prepare("UPDATE tunnels SET state = 'failed', op_id = NULL WHERE machine_id = ?1 AND op_id = ?2").bind(machine.id, opId).run();
  } catch (error) {
    console.warn("could not release the tunnel row", String(error));
  }
  return json({ error: "cloudflare-failed" }, 502);
}
async function pair(request, body, db, host, nowMs) {
  let publicKeyText = request.headers.get("x-portico-public-key"), publicKey = parsePublicKey(publicKeyText), fields = parseJsonObject(body);
  if (!publicKey || !publicKeyText || !fields) return json({ error: "bad-request" }, 400);
  let name = typeof fields.name == "string" ? fields.name.trim() : "", code = typeof fields.code == "string" ? normalizeCode(fields.code) : null;
  if (!MACHINE_NAME.test(name)) return json({ error: "bad-name" }, 400);
  let verified = await verifySignedRequest(request, body, {
    purpose: "portico-pair-v1",
    host,
    subject: publicKeyText,
    publicKey,
    nowMs
  });
  if (!verified.ok) return verified.reason === "clock" ? clockError(nowMs) : unauthorized();
  if (!code) return json({ error: "bad-code" }, 403);
  let storedKey = bytesToBase64Url(publicKey), existing = await db.prepare("SELECT id, name, fingerprint, status FROM machines WHERE public_key = ?1").bind(storedKey).first();
  if (existing) return json({ machineId: existing.id, name: existing.name, fingerprint: existing.fingerprint, status: existing.status });
  let now = Math.floor(nowMs / 1e3), codeHash = await hashCode(code), id = randomHex(8), print = await fingerprint(publicKey), [inserted] = await db.batch([
    db.prepare(
      "INSERT OR IGNORE INTO machines (id, name, public_key, fingerprint, status, created_at) SELECT ?1, ?2, ?3, ?4, 'pending', ?5 WHERE EXISTS (SELECT 1 FROM pairing_codes WHERE code_hash = ?6 AND used_at IS NULL AND expires_at > ?5)"
    ).bind(id, name, storedKey, print, now, codeHash),
    db.prepare("UPDATE pairing_codes SET used_at = ?2 WHERE code_hash = ?1 AND used_at IS NULL AND expires_at > ?2 AND EXISTS (SELECT 1 FROM machines WHERE id = ?3)").bind(codeHash, now, id)
  ]);
  return inserted.meta.changes !== 1 ? json({ error: "bad-code" }, 403) : json({ machineId: id, name, fingerprint: print, status: "pending" }, 201);
}
async function hello(request, body, db, host, nowMs) {
  let machine = await authenticateMachine(request, body, db, host, nowMs, { allowPending: !0 });
  if (machine instanceof Response) return machine;
  let tunnelId = null;
  return machine.status === "active" && (await db.prepare("UPDATE machines SET last_seen_at = ?2 WHERE id = ?1").bind(machine.id, Math.floor(nowMs / 1e3)).run(), tunnelId = (await db.prepare("SELECT tunnel_id FROM tunnels WHERE machine_id = ?1 AND state = 'ready'").bind(machine.id).first())?.tunnel_id ?? null), json({ machineId: machine.id, name: machine.name, status: machine.status, tunnelId });
}
async function authenticateMachine(request, body, db, host, nowMs, options = {}) {
  let id = request.headers.get("x-portico-machine") ?? "";
  if (!MACHINE_ID.test(id) || !hasSigningHeaders(request)) return unauthorized();
  if (!hasFreshTimestamp(request, nowMs)) return clockError(nowMs);
  let machine = await db.prepare("SELECT * FROM machines WHERE id = ?1").bind(id).first(), publicKey = machine ? parsePublicKey(machine.public_key) : null;
  if (!machine || !publicKey) return unauthorized();
  let verified = await verifySignedRequest(request, body, {
    purpose: "portico-agent-v1",
    host,
    subject: id,
    publicKey,
    nowMs
  });
  if (!verified.ok) return verified.reason === "clock" ? clockError(nowMs) : unauthorized();
  let now = Math.floor(nowMs / 1e3), [, remembered] = await db.batch([
    db.prepare("DELETE FROM agent_nonces WHERE expires_at <= ?1").bind(now),
    db.prepare("INSERT OR IGNORE INTO agent_nonces (machine_id, nonce, expires_at) VALUES (?1, ?2, ?3)").bind(id, verified.signed.nonce, verified.signed.timestamp + 2 * CLOCK_SKEW_SECONDS2 + 1)
  ]);
  return remembered.meta.changes !== 1 ? unauthorized() : machine.status !== "active" && !options.allowPending ? json({ error: "not-approved" }, 403) : machine;
}

// src/devices.ts
var HEX_ID2 = /^[0-9a-f]{16}$/, POLL_TOKEN = /^[0-9a-f]{64}$/, MAX_DEVICES = 50, MAX_OPEN_INVITES = 5, INVITE_TTL_SECONDS = 600, VALIDITY_DAYS = 3650, MAX_CSR_CHARS = 4096, seconds2 = (ctx) => Math.floor(ctx.nowMs / 1e3), hashInvite = (code) => sha256Hex(`portico-device-invite-v1:${code}`), hashPoll = (token) => sha256Hex(`portico-device-poll-v1:${token}`), deviceView = (row) => ({
  id: row.id,
  name: row.name,
  kind: row.kind,
  createdAt: row.created_at,
  expiresAt: row.expires_at
});
function cleanName(value) {
  if (typeof value != "string") return null;
  let name = Array.from(value.trim()).filter((char) => !UNSAFE_TEXT.test(char)).join("").replace(/\s+/g, " ");
  return name.length >= 1 && Array.from(name).length <= 40 ? name : null;
}
function parseCsr(value) {
  if (typeof value != "string" || value.length > MAX_CSR_CHARS) return null;
  let match = /^-----BEGIN CERTIFICATE REQUEST-----\r?\n([A-Za-z0-9+/=\r\n]+)-----END CERTIFICATE REQUEST-----\s*$/.exec(value.trim());
  if (!match) return null;
  try {
    let binary = atob(match[1].replace(/[\r\n]/g, "")), bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return bytes.length > 64 && bytes[0] === 48 ? bytes : null;
  } catch {
    return null;
  }
}
async function matchCode(csr) {
  let digest = await sha256(csr), digits = (((digest[0] << 24 | digest[1] << 16 | digest[2] << 8 | digest[3]) >>> 0) % 1e8).toString().padStart(8, "0");
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}
var failure2 = (error) => (console.warn("device change failed", String(error)), error instanceof CloudflareError && error.status === 503 ? json({ error: "no-api-access" }, 503) : json({ error: "cloudflare-failed" }, 502));
async function deviceState(ctx) {
  let now = seconds2(ctx), [devices, requests] = await Promise.all([
    ctx.db.prepare("SELECT id, name, kind, created_at, expires_at FROM devices WHERE state = 'active' ORDER BY created_at").all(),
    ctx.db.prepare("SELECT id, name, match_code, created_at FROM device_requests WHERE status = 'pending' AND expires_at > ?1 ORDER BY created_at").bind(now).all()
  ]);
  return {
    devices: devices.results.map(deviceView),
    deviceRequests: requests.results.map((row) => ({ id: row.id, name: row.name, matchCode: row.match_code, createdAt: row.created_at }))
  };
}
async function certificateFingerprint(pem) {
  let match = /-----BEGIN CERTIFICATE-----([A-Za-z0-9+/=\s]+)-----END CERTIFICATE-----/.exec(pem);
  if (!match) return null;
  try {
    let binary = atob(match[1].replace(/\s/g, ""));
    return sha256Hex(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
  } catch {
    return null;
  }
}
var ISSUING_STALE_SECONDS = 120;
async function issue(ctx, name, kind, csr, requestId) {
  let cf = ctx.cloudflare, db = ctx.db, now = seconds2(ctx), id = randomHex(8), waiting = "(?2 IS NULL OR EXISTS (SELECT 1 FROM device_requests WHERE id = ?2 AND status = 'pending' AND expires_at > ?3))", drop = async () => {
    try {
      await db.prepare("DELETE FROM devices WHERE id = ?1 AND state = 'issuing'").bind(id).run();
    } catch (error) {
      console.warn("a held place could not be given back", String(error));
    }
  };
  try {
    if ((await db.prepare(
      `INSERT INTO devices (id, name, kind, state, created_at, expires_at) SELECT ?1, ?4, ?5, 'issuing', ?3, 0 WHERE (SELECT COUNT(*) FROM devices) < ?6 AND ${waiting}`
    ).bind(id, requestId, now, name, kind, MAX_DEVICES).run()).meta.changes !== 1) return null;
  } catch (error) {
    throw await drop(), error;
  }
  let issued;
  try {
    issued = await cf.issueCertificate(csr, VALIDITY_DAYS);
  } catch (error) {
    throw await drop(), error;
  }
  let print = await certificateFingerprint(issued.certificate), recorded = !1;
  if (print)
    try {
      let statements = [
        db.prepare(`UPDATE devices SET cert_id = ?4, fingerprint = ?5, expires_at = ?6, state = 'active' WHERE id = ?1 AND state = 'issuing' AND ${waiting}`).bind(id, requestId, now, issued.id, print, issued.expiresAt),
        gateChanged(ctx)
      ];
      requestId && statements.push(
        db.prepare(
          "UPDATE device_requests SET status = 'approved', certificate = ?2, device_id = ?3, expires_at = ?4 WHERE id = ?1 AND status = 'pending' AND EXISTS (SELECT 1 FROM devices WHERE id = ?3 AND state = 'active')"
        ).bind(requestId, issued.certificate, id, now + INVITE_TTL_SECONDS)
      );
      let [written] = await db.batch(statements);
      recorded = written.meta.changes === 1;
    } catch (error) {
      console.warn("device not recorded at first", String(error));
      try {
        let row = await db.prepare("SELECT state, cert_id FROM devices WHERE id = ?1").bind(id).first();
        recorded = row?.state === "active" && row.cert_id === issued.id;
      } catch (again) {
        console.warn("could not look either", String(again));
      }
    }
  if (!recorded) {
    try {
      await db.batch([
        db.prepare("UPDATE devices SET cert_id = ?2, fingerprint = NULL, state = 'revoking' WHERE id = ?1").bind(id, issued.id),
        db.prepare("UPDATE device_requests SET status = 'pending', certificate = NULL, device_id = NULL WHERE device_id = ?1").bind(id),
        gateChanged(ctx)
      ]);
    } catch (error) {
      console.warn("a certificate could not be put down for revoking", issued.id, String(error));
    }
    throw await cleanUpDevices(ctx), new CloudflareError(502, "the device's certificate could not be recorded");
  }
  try {
    await syncGate(ctx);
  } catch (error) {
    console.warn("the certificate rule does not list the new device yet", String(error));
  }
  return { device: { id, name, kind, created_at: now, expires_at: issued.expiresAt }, certificate: issued.certificate };
}
async function createDevice(ctx, body) {
  if (!ctx.cloudflare) return json({ error: "no-api-access" }, 503);
  let fields = parseJsonObject(body), name = cleanName(fields?.name), kind = fields?.kind ?? "device";
  if (!fields || !name || kind !== "device" && kind !== "shared" || !parseCsr(fields.csr)) return json({ error: "bad-request" }, 400);
  if ((await ctx.db.prepare("SELECT COUNT(*) AS n FROM devices").first()).n >= MAX_DEVICES || !await gateHasRoom(ctx, null, 0)) return json({ error: "too-many-devices" }, 409);
  try {
    let made = await issue(ctx, name, kind, fields.csr, null);
    return made ? json({ device: deviceView(made.device), certificate: made.certificate }, 201) : json({ error: "too-many-devices" }, 409);
  } catch (error) {
    return failure2(error);
  }
}
async function revokeDevice(ctx, id) {
  if (!HEX_ID2.test(id)) return json({ error: "not-found" }, 404);
  let [marked] = await ctx.db.batch([
    ctx.db.prepare("UPDATE devices SET state = 'revoking' WHERE id = ?1 AND state = 'active'").bind(id),
    gateChanged(ctx)
  ]);
  if (marked.meta.changes !== 1) return json({ error: "not-found" }, 404);
  let shut = !0;
  try {
    await syncGate(ctx);
  } catch (error) {
    console.warn("the certificate rule still lists a revoked device", String(error)), shut = !1;
  }
  let waiting = await cleanUpDevices(ctx);
  return json({ ok: !0, pending: !shut || waiting > 0 });
}
async function cleanUpDevices(ctx) {
  await ctx.db.prepare("DELETE FROM devices WHERE state = 'issuing' AND created_at <= ?1").bind(seconds2(ctx) - ISSUING_STALE_SECONDS).run();
  let { results } = await ctx.db.prepare("SELECT id, cert_id FROM devices WHERE state = 'revoking'").all();
  if (results.length === 0) return 0;
  if (!ctx.cloudflare) return results.length;
  let pending2 = 0;
  for (let row of results)
    try {
      row.cert_id && await ctx.cloudflare.revokeCertificate(row.cert_id), await ctx.db.prepare("DELETE FROM devices WHERE id = ?1 AND state = 'revoking'").bind(row.id).run();
    } catch (error) {
      console.warn("certificate not revoked yet", String(error)), pending2++;
    }
  return pending2;
}
async function createInvite(ctx) {
  if (!ctx.cloudflare) return json({ error: "no-api-access" }, 503);
  let now = seconds2(ctx);
  await ctx.db.batch([
    ctx.db.prepare("DELETE FROM device_invites WHERE expires_at <= ?1 OR used_at IS NOT NULL").bind(now),
    ctx.db.prepare("DELETE FROM device_requests WHERE expires_at <= ?1").bind(now)
  ]);
  let code = newPairingCode(), expiresAt = now + INVITE_TTL_SECONDS;
  if ((await ctx.db.prepare("INSERT INTO device_invites (code_hash, created_at, expires_at) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM device_invites) < ?4").bind(await hashInvite(code), now, expiresAt, MAX_OPEN_INVITES).run()).meta.changes !== 1) return json({ error: "too-many-codes" }, 429);
  let shown = `${code.slice(0, 5)}-${code.slice(5)}`;
  return json({ code: shown, url: `https://${ctx.host}/join#${shown}`, expiresAt }, 201);
}
async function approveRequest(ctx, id) {
  if (!ctx.cloudflare) return json({ error: "no-api-access" }, 503);
  if (!HEX_ID2.test(id)) return json({ error: "not-found" }, 404);
  let request = await ctx.db.prepare("SELECT name, csr, status FROM device_requests WHERE id = ?1 AND expires_at > ?2").bind(id, seconds2(ctx)).first();
  if (!request) return json({ error: "not-found" }, 404);
  if (request.status === "approved") return json({ ok: !0 });
  if (request.status !== "pending") return json({ error: "not-found" }, 404);
  if (!await gateHasRoom(ctx, null, 0)) return json({ error: "too-many-devices" }, 409);
  let failed = null;
  try {
    if (await issue(ctx, request.name, "device", request.csr, id)) return json({ ok: !0 });
  } catch (error) {
    failed = error;
  }
  let again = await ctx.db.prepare("SELECT status FROM device_requests WHERE id = ?1 AND expires_at > ?2").bind(id, seconds2(ctx)).first();
  return again?.status === "approved" ? json({ ok: !0 }) : again?.status !== "pending" ? json({ error: "not-found" }, 404) : failed ? failure2(failed) : json({ error: "too-many-devices" }, 409);
}
async function refuseRequest(ctx, id) {
  return HEX_ID2.test(id) ? (await ctx.db.prepare("UPDATE device_requests SET status = 'refused' WHERE id = ?1 AND status = 'pending'").bind(id).run()).meta.changes === 1 ? json({ ok: !0 }) : json({ error: "not-found" }, 404) : json({ error: "not-found" }, 404);
}
var script = (body) => respond(body, 200, "text/javascript; charset=utf-8");
async function handleJoin(request, ctx, assets) {
  let path = new URL(request.url).pathname;
  if (request.method === "GET" || request.method === "HEAD")
    return path === "/join" || path === "/join/" ? respond(assets.joinHtml, 200, "text/html; charset=utf-8") : path === "/join/enrol.js" ? script(assets.enrolJs) : json({ error: "not-found" }, 404);
  if (request.method !== "POST") return json({ error: "method-not-allowed" }, 405);
  if (request.headers.get("origin") !== `https://${ctx.host}` || (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase() !== "application/json")
    return json({ error: "forbidden" }, 403);
  let body = await readBody(request);
  if (!body) return json({ error: "too-large" }, 413);
  let fields = parseJsonObject(body);
  if (!fields) return json({ error: "bad-request" }, 400);
  if (path === "/join/requests") return joinRequest(ctx, fields);
  let poll = /^\/join\/requests\/([0-9a-f]{16})\/poll$/.exec(path);
  return poll ? joinPoll(ctx, poll[1], fields) : json({ error: "not-found" }, 404);
}
async function joinRequest(ctx, fields) {
  let name = cleanName(fields.name), csr = parseCsr(fields.csr);
  if (!name || !csr) return json({ error: "bad-request" }, 400);
  let code = typeof fields.code == "string" ? normalizeCode(fields.code) : null;
  if (!code) return json({ error: "bad-code" }, 403);
  let now = seconds2(ctx), codeHash = await hashInvite(code);
  if (!await ctx.db.prepare("SELECT 1 AS found FROM device_invites WHERE code_hash = ?1 AND used_at IS NULL AND expires_at > ?2").bind(codeHash, now).first()) return json({ error: "bad-code" }, 403);
  let id = randomHex(8), pollToken = bytesToHex(crypto.getRandomValues(new Uint8Array(32))), shown = await matchCode(csr), [inserted] = await ctx.db.batch([
    ctx.db.prepare(
      "INSERT INTO device_requests (id, name, csr, match_code, poll_hash, status, created_at, expires_at) SELECT ?1, ?2, ?3, ?4, ?5, 'pending', ?6, ?7 WHERE EXISTS (SELECT 1 FROM device_invites WHERE code_hash = ?8 AND used_at IS NULL AND expires_at > ?6)"
    ).bind(id, name, fields.csr.trim(), shown, await hashPoll(pollToken), now, now + INVITE_TTL_SECONDS, codeHash),
    ctx.db.prepare("UPDATE device_invites SET used_at = ?2 WHERE code_hash = ?1 AND used_at IS NULL AND expires_at > ?2 AND EXISTS (SELECT 1 FROM device_requests WHERE id = ?3)").bind(codeHash, now, id)
  ]);
  return inserted.meta.changes !== 1 ? json({ error: "bad-code" }, 403) : json({ id, pollToken, matchCode: shown }, 201);
}
async function joinPoll(ctx, id, fields) {
  if (typeof fields.pollToken != "string" || !POLL_TOKEN.test(fields.pollToken)) return json({ error: "not-found" }, 404);
  let row = await ctx.db.prepare(
    "SELECT r.status, r.certificate, (SELECT COUNT(*) FROM devices d WHERE d.id = r.device_id AND d.state = 'active') AS live FROM device_requests r WHERE r.id = ?1 AND r.poll_hash = ?2 AND r.expires_at > ?3"
  ).bind(id, await hashPoll(fields.pollToken), seconds2(ctx)).first();
  if (!row) return json({ error: "not-found" }, 404);
  if (row.status === "refused") return json({ status: "refused" });
  if (row.status !== "approved" || !row.certificate) return json({ status: "pending" });
  if (row.live !== 1) return json({ status: "refused" });
  let { results } = await ctx.db.prepare("SELECT name, hostname FROM services WHERE state = 'active' AND dns_record_id IS NOT NULL ORDER BY name").all();
  return json({
    status: "approved",
    certificate: row.certificate,
    services: results.map((service) => ({ name: service.name, url: `https://${service.hostname}` }))
  });
}

// src/handler.ts
async function handle(request, env, deps) {
  let url = new URL(request.url), nowMs = deps.nowMs ?? Date.now();
  if (!env.PORTICO_HOSTNAME || url.hostname !== env.PORTICO_HOSTNAME || url.protocol !== "https:") return forbidden();
  let ctx = context(env, nowMs, deps.cloudflareFetch);
  if (url.pathname.startsWith("/agent/")) return handleAgent(request, ctx);
  if (url.pathname === "/join" || url.pathname.startsWith("/join/"))
    return handleJoin(request, ctx, { joinHtml: deps.joinHtml ?? "", enrolJs: deps.enrolJs ?? "" });
  let result = await verifyAccessToken(
    request.headers.get("cf-access-jwt-assertion"),
    { teamDomain: env.ACCESS_TEAM_DOMAIN, audience: env.ACCESS_AUD },
    deps.fetchKeys,
    nowMs
  );
  if (!result.ok)
    return console.warn("access check failed", result.reason), forbidden();
  if (!env.OWNER_EMAIL || result.identity.email.toLowerCase() !== env.OWNER_EMAIL.toLowerCase())
    return console.warn("access check failed", "not-owner"), forbidden();
  let read = request.method === "GET" || request.method === "HEAD";
  if (!read) {
    if (request.method !== "POST" && request.method !== "DELETE") return json({ error: "method-not-allowed" }, 405);
    if (request.headers.get("origin") !== `https://${env.PORTICO_HOSTNAME}` || request.headers.get("x-portico-request") !== "1")
      return forbidden();
  }
  let path = url.pathname;
  if (read)
    return path === "/api/me" ? json({ email: result.identity.email, version: env.PORTICO_VERSION, apiTokenReady: ctx.cloudflare !== null }) : path === "/api/machines" ? listMachines(ctx) : path === "/api/state" ? fullState(ctx, result.identity.email, env.PORTICO_VERSION) : path === "/assets/enrol.js" ? script(deps.enrolJs ?? "") : path === "/" || path === "/index.html" ? respond(deps.dashboardHtml, 200, "text/html; charset=utf-8") : json({ error: "not-found" }, 404);
  let post = request.method === "POST", remove = request.method === "DELETE";
  if (post && path === "/api/pairing-codes") return createPairingCode(env.DB, nowMs);
  let approve = /^\/api\/machines\/([^/]+)\/approve$/.exec(path);
  if (post && approve) return approveMachine(env.DB, approve[1], nowMs);
  let machine = /^\/api\/machines\/([^/]+)$/.exec(path);
  if (remove && machine) return removeMachine(ctx, machine[1]);
  let service = /^\/api\/services\/([^/]+)$/.exec(path);
  if (remove && service) return removeService(ctx, service[1]);
  let device = /^\/api\/devices\/([^/]+)$/.exec(path);
  if (remove && device) return revokeDevice(ctx, device[1]);
  let deviceRequest = /^\/api\/device-requests\/([^/]+)$/.exec(path);
  if (remove && deviceRequest) return refuseRequest(ctx, deviceRequest[1]);
  let approveDevice = /^\/api\/device-requests\/([^/]+)\/approve$/.exec(path);
  if (post && approveDevice) return approveRequest(ctx, approveDevice[1]);
  if (post && path === "/api/device-invites") return createInvite(ctx);
  let access = /^\/api\/services\/([^/]+)\/access$/.exec(path);
  if (post && (path === "/api/services" || path === "/api/devices" || access)) {
    let body = await readBody(request);
    return body ? access ? setServiceAccess(ctx, access[1], body) : path === "/api/services" ? createService(ctx, body) : createDevice(ctx, body) : json({ error: "too-large" }, 413);
  }
  return json({ error: "not-found" }, 404);
}
function context(env, nowMs, cloudflareFetch) {
  return {
    db: env.DB,
    host: env.PORTICO_HOSTNAME,
    nowMs,
    // Without the install's ID tunnels could not be told apart from anyone else's, so
    // none are made.
    cloudflare: env.CF_API_TOKEN && env.CF_ACCOUNT_ID && env.PORTICO_INSTALL_ID ? cloudflareClient(env.CF_API_TOKEN, env.CF_ACCOUNT_ID, env.CF_ZONE_ID, cloudflareFetch) : null,
    installId: env.PORTICO_INSTALL_ID ?? "",
    domain: env.CF_ZONE_ID ? env.PORTICO_DOMAIN ?? "" : ""
  };
}
async function tick(env, deps = {}) {
  if (!env.PORTICO_HOSTNAME) return;
  let ctx = context(env, deps.nowMs ?? Date.now(), deps.cloudflareFetch);
  await maintain(ctx), await cleanUpTunnels(ctx);
  let now = Math.floor(ctx.nowMs / 1e3);
  await ctx.db.batch([
    ctx.db.prepare("DELETE FROM agent_nonces WHERE expires_at <= ?1").bind(now),
    ctx.db.prepare("DELETE FROM pairing_codes WHERE expires_at <= ?1").bind(now),
    ctx.db.prepare("DELETE FROM device_invites WHERE expires_at <= ?1").bind(now),
    ctx.db.prepare("DELETE FROM device_requests WHERE expires_at <= ?1").bind(now)
  ]);
}

// src/join.html
var join_default = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:,">
<title>Add a device \xB7 Portico</title>
<style>
:root {
  --bg:#fafaf9; --surface:#fff; --soft:#f6f6f4; --ink:#222321; --muted:#676863;
  --line:#e4e4df; --edge:#d8d9d3; --brand:#e45631; --accent:#ae3817; --warm:#fff1e8;
  --green:#247451; --dot:#2b9c69; --mint:#e8f6ee; --amber:#8c4b07; --sand:#fff2d9;
  --red:#b32d31; --rose:#fff0ee; --focus:#286bc8; --shadow:0 1px 2px #18181408;
  font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;
  color:var(--ink); background:var(--bg); font-synthesis:none;
}
@media(prefers-color-scheme:dark) {
  :root {
    --bg:#141514; --surface:#1c1e1d; --soft:#232523; --ink:#f1f2ee; --muted:#aeafa9;
    --line:#323532; --edge:#444843; --brand:#ff754d; --accent:#ff926f; --warm:#3c2820;
    --green:#75d9aa; --dot:#5ac68f; --mint:#1c352b; --amber:#ffcb7b; --sand:#392e1c;
    --red:#ff9288; --rose:#412725; --focus:#8cbfff;
  }
}
* {box-sizing:border-box}
[hidden] {display:none!important}
body,h1,h2,h3,p,ol {margin:0}
body {overflow-wrap:anywhere}
h1,h2,h3,strong,b {font-weight:620;line-height:1.3}
h1 {font-size:30px;letter-spacing:-1.1px}
h2 {font-size:21px;letter-spacing:-.55px}
h3 {font-size:16px;letter-spacing:-.24px}
p,.sub,small {color:var(--muted)}
small,.sub {font-size:13px}
svg {flex:none}
.brand,.line,.actions,.button,button,.icon,.spread {display:flex;align-items:center;gap:9px}
.brand {font-size:21px;letter-spacing:-.9px;font-weight:700}
.spread {justify-content:space-between}
.stack {display:grid;gap:18px;grid-template-columns:minmax(0,1fr)}
.actions {flex-wrap:wrap}
a {color:inherit;text-underline-offset:3px}
button,input,select,.button {font:inherit;color:inherit;border:1px solid var(--edge);border-radius:9px;background:var(--surface);min-width:0}
button,.button {display:inline-flex;justify-content:center;gap:7px;min-height:38px;padding:7px 13px;font-weight:550;font-size:14px;line-height:1.3;cursor:pointer;box-shadow:var(--shadow);text-decoration:none}
button:hover,.button:hover {background:var(--soft);border-color:var(--muted)}
.primary,.danger {background:var(--ink);border-color:transparent;color:var(--surface)}
.danger {background:#b62e29;color:white}
.primary:hover,.danger:hover {background:var(--accent);color:var(--surface);border-color:transparent}
.quiet,.icon {box-shadow:none;border-color:transparent;background:transparent;color:var(--muted)}
.icon {padding:0;min-height:34px;min-width:34px;flex:none}
.quiet:hover,.icon:hover {background:var(--soft);border-color:transparent;color:var(--ink)}
:disabled {opacity:.55;cursor:default}
:focus-visible {outline:3px solid var(--focus);outline-offset:2px}
input,select {padding:10px 12px;min-height:44px;width:100%;font-size:16px}
label {display:grid;gap:6px;font-size:14px;font-weight:550;min-width:0}
label small {font-weight:400}
code,.code {font:500 14px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;user-select:all}
.code {font-size:clamp(21px,5.8vw,28px);letter-spacing:.03em;text-align:center;font-weight:600}
.box {border-radius:10px;border:1px solid var(--line);padding:8px 8px 8px 14px;background:var(--soft)}
.box .icon:hover {background:var(--surface)}
.notice {border-radius:10px;padding:13px 15px;font-size:14px;background:var(--sand);color:var(--amber)}
.error {color:var(--red);background:var(--rose)}
ol {padding-left:23px}
li+li {margin-top:8px}
li::marker {font-weight:600;color:var(--muted)}
@media(max-width:640px) {
  button,.button {min-height:44px}
  .icon {min-width:40px;min-height:40px}
  h1 {font-size:26px}
}
@media(prefers-reduced-motion:no-preference) {
  button,.button {transition:background .16s,border-color .16s}
  .spin {animation:spin 1.2s linear infinite}
  @keyframes spin {to{transform:rotate(1turn)}}
}
body {padding:clamp(22px,7vh,74px) 16px 48px}
.brand {justify-content:center;margin:0 auto 24px}
main {max-width:454px;margin:auto;border:1px solid var(--line);border-radius:20px;background:var(--surface);padding:clamp(20px,6vw,32px);box-shadow:var(--shadow)}
#progress {display:flex;gap:5px;margin-bottom:26px}
#progress span {height:4px;border-radius:4px;flex:1;background:var(--line)}
#progress .on {background:var(--brand)}
h1 {font-size:25px;letter-spacing:-.7px}
h1:focus {outline:none}
h2 {font-size:17px;margin-top:8px}
p {font-size:15px}
button,.button,input {min-height:48px;font-size:16px}
.code {padding:20px 0;font-size:clamp(26px,8.5vw,37px);letter-spacing:.05em;border-radius:12px;background:var(--warm);color:var(--accent)}
#status {margin-top:16px}
#status button {margin-top:8px;display:block}
.sub {text-align:center}
#page .box {padding-block:2px}
#page code {font-size:16px}
#page .icon {min-width:44px}
#page .stack {gap:14px}
@media(max-width:420px) {
  body {padding-inline:12px}
  .brand {margin-bottom:18px}
}
</style>
</head>
<body>
<div class="brand"><svg width="30" height="32" viewBox="0 0 30 32" fill="var(--brand)" aria-hidden="true"><path d="M1 29V16a14 14 0 1 1 28 0v13h-5V16a9 9 0 1 0-18 0v13z"/><path d="M9 29V16a6 6 0 1 1 12 0v13h-5V16a1 1 0 1 0-2 0v13z"/></svg>Portico</div>
<main>
  <div id="progress" aria-hidden="true"><span></span><span></span><span></span></div>
  <div id="page" class="stack" aria-live="polite"><p>Loading device setup\u2026</p></div>
  <div id="status" class="notice error" role="alert" hidden></div>
</main>
<script>
'use strict'
const page=document.getElementById('page')
const statusBox=document.getElementById('status')
let invite=location.hash.slice(1)
try { invite=decodeURIComponent(invite) } catch {invite=''}
let keepOpen=false, deviceName=''
window.addEventListener('beforeunload',e=>{
  if (keepOpen) { e.preventDefault(); e.returnValue=true }
})
function el(tag,cls,...children) {
  const node=document.createElement(tag)
  if (cls) node.className=cls
  node.append(...children)
  return node
}
const p=text=>el('p','',text)
function button(text,click,cls='primary') {
  const b=el('button',cls,text)
  b.type='button'
  b.onclick=click
  return b
}
function copyBox(value,what) {
  const copy=button('Copy',async()=>{
    try {
      await navigator.clipboard.writeText(value)
      copy.textContent='Copied'
      setTimeout(()=>copy.textContent='Copy',1800)
    } catch {warn('Select the '+what+' and copy it manually.')}
  },'quiet')
  return el('div','box spread',el('code','',value),copy)
}
function screen(step,title,...children) {
  statusBox.hidden=true
  document.querySelectorAll('#progress span').forEach((bar,i)=>bar.classList.toggle('on',i<step))
  const h=el('h1','',title)
  h.tabIndex=-1
  page.replaceChildren(h,...children)
  h.focus({preventScroll:true})
  window.scrollTo(0,0)
}
function warn(text) {
  statusBox.textContent=text
  statusBox.hidden=false
}
const errors={
  'forbidden':'Open the invitation in a browser and try again from the original address.',
  'bad-request':'Check your device name and code. Try again with a new invitation.',
  'bad-code':'That code is wrong, expired or already used. Get a new link from Devices \u2192 Add another device in your dashboard.',
  'too-many':'Too many requests. Wait a few minutes and get a new invitation.',
  'not-found':'This request expired. Choose Add another device on the dashboard to get a fresh code.',
  'refused':'The dashboard owner refused this request. If that was a mistake, ask for a new invitation.',
  'no-api-access':'The dashboard needs permission to make changes. Ask the owner to finish setup and send a new invitation.',
  'cloudflare-failed':'Cloudflare couldn\u2019t sign your certificate. Get a new invitation and try again.',
  'mismatch':'The codes don\u2019t match. Refuse this request in the dashboard and start again.',
  'key':'This browser couldn\u2019t make a key. Use an up-to-date browser and try again.'
}
function stopped(code) {
  keepOpen=false
  const title={'bad-code':'Check your invitation','not-found':'Request expired',refused:'Request refused',mismatch:'Codes don\u2019t match'}[code]
  screen(1,title||'Couldn\u2019t add this device',p(errors[code]||'Check your connection. If the link has already been used, get a new one from the dashboard.'),
    button('Enter another code',()=>start('')))
}
async function request(path,body) {
  const response=await fetch('/join/requests'+path,{method:'POST',credentials:'omit',redirect:'error',
    headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)})
  if (response.status===404) throw Object.assign(new Error(),{code:'not-found',status:404})
  const data=await response.json()
  if (!response.ok) throw Object.assign(new Error(),{code:data.error})
  return data
}
function start(code) {
  if (PorticoEnrol.platform()==='ios' && /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA\\//.test(navigator.userAgent)) {
    return screen(1,'Open in Safari',p('Only Safari can install a profile on an iPhone or iPad. Copy this address into Safari to add this device.'),
      copyBox(location.href,'address'))
  }
  history.replaceState(null,'',location.pathname+location.search)
  const form=el('form','stack')
  const name=el('input')
  name.required=true
  name.value=deviceName||PorticoEnrol.suggestName()
  name.autocomplete='off'
  const field=el('input')
  if (!code) {
    field.required=true
    field.placeholder='ABCDE-FGHJK'
    field.autocapitalize='characters'
    field.spellcheck=false
    field.autocomplete='off'
    form.append(el('label','','Invitation code',field))
  }
  const submit=el('button','primary','Continue')
  form.append(el('label','','Device name',name),submit)
  screen(1,'Add this device',p('Choose a name you\u2019ll recognize in your Portico dashboard. You\u2019ll approve it there before installing a certificate.'),form)
  form.onsubmit=async e=>{
    e.preventDefault()
    deviceName=name.value.trim()
    if (!deviceName || Array.from(deviceName).length>40) {warn('Enter a name with 1 to 40 characters.');name.focus();return}
    const actual=code||field.value.trim().toUpperCase().replace(/^([A-Z0-9]{5})[ -]?([A-Z0-9]{5})$/,'$1-$2')
    if (!actual) {warn('Enter the code from your dashboard.');field.focus();return}
    screen(2,'Making a key\u2026',p('Keep this page open. Your private key stays on this device.'))
    keepOpen=true
    let key
    try {key=await PorticoEnrol.begin(deviceName)} catch {return stopped('key')}
    try {
      const pending=await request('',{code:actual,name:deviceName,csr:key.csr})
      if (pending.matchCode!==key.matchCode) return stopped('mismatch')
      screen(2,'Compare the codes',p('Check that your dashboard shows the same code for '+deviceName+', then approve there.'),
        el('div','code',key.matchCode),p('If the codes differ, refuse the request. Keep this page open while you wait.'),
        el('div','sub','Waiting for approval\u2026'))
      setTimeout(()=>poll(pending,key),3000)
    } catch (err) { stopped(err.code) }
  }
}
async function poll(pending,key,note) {
  let answer
  try {
    answer=await request('/'+encodeURIComponent(pending.id)+'/poll',{pollToken:pending.pollToken})
    note?.remove()
  } catch (err) {
    if (err.status===404) return stopped('not-found')
    if (!note) page.append(note=el('div','sub'))
    function again() {
      clearTimeout(timer)
      retry.disabled=true
      poll(pending,key,note)
    }
    const retry=button('Retry',again,'quiet')
    const timer=setTimeout(again,3000)
    note.replaceChildren('Connection lost, retrying\u2026 ',retry)
    return
  }
  if (answer?.status==='refused') return stopped('refused')
  if (answer?.status!=='approved') return setTimeout(()=>poll(pending,key),3000)
  screen(3,'Device approved',p('Preparing your certificate\u2026'))
  try {
    install(await key.finish(answer.certificate),answer.services)
  } catch {
    // Keep the original key. Approved requests can be collected again for ten minutes.
    screen(3,'Couldn\u2019t prepare the file',
      p('Keep this page open and try again within 10 minutes of approval. If it still fails, revoke this device on the dashboard and get a new invitation.'),
      button('Try again',()=>{
        screen(3,'Device approved',p('Preparing your certificate\u2026'))
        poll(pending,key)
      }))
  }
}
function install(file,services) {
  const download=el('a','button primary','Download certificate')
  download.href=URL.createObjectURL(file.blob)
  download.download=file.filename
  const links=el('div','stack')
  for (const item of services) {
    try {
      const url=new URL(item.url)
      if (url.protocol!=='https:' || url.username || url.password) continue
      const a=el('a','button','Open '+item.name)
      a.target='_blank'
      a.rel='noopener noreferrer'
      a.href=url.href
      links.append(a)
    } catch {}
  }
  // The password comes first and is copied by the download itself: once the file opens, the
  // system asks for it in a window that covers this page.
  const secret=file.password?el('div','',el('strong','','File password'),copyBox(file.password,'password'),
    el('div','sub','You\u2019ll be asked for this once. Downloading copies it, ready to paste.')):''
  if (file.password) download.addEventListener('click',()=>{
    navigator.clipboard?.writeText(file.password).then(()=>warn('Password copied. Paste it when your device asks for it.'),()=>{})
  })
  screen(3,'Install your certificate',p('Your device is approved. Keep this page open until installation is complete. You can\u2019t download this file again after leaving.'),
    secret,download,
    el('ol','',...file.steps.map(step=>el('li','',step))),
    el('h2','',links.childElementCount?'Try a service':'You\u2019re almost done'),
    p(links.childElementCount?'After installation, open a service and choose your certificate if asked.':'Once installed, you can open private services when the owner adds them.'),links,
    button('Done',()=>{
      // The dashboard, at this same address, reads this to know the browser has a certificate.
      try {localStorage.setItem('portico.device.'+location.hostname,'1')} catch {}
      keepOpen=false
      URL.revokeObjectURL(download.href)
      screen(3,'Device added',p('You can close this page.'),links)
    },''))
}
// Fetch the fixed same-origin script without sending even same-origin cookies.
// Reject redirects and login pages before handing the JavaScript to the browser.
async function load() {
  try {
    const res=await fetch('/join/enrol.js',{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000)})
    if (!res.ok || !/^(application|text)\\/javascript\\b/i.test(res.headers.get('content-type'))) throw new Error()
    const script=document.createElement('script')
    script.textContent=await res.text()
    document.head.append(script)
    if (!window.PorticoEnrol) throw new Error()
    start(invite)
  } catch {
    screen(1,'Device setup couldn\u2019t load',p('Check your connection and try again. If this continues, ask the owner to check that device setup is available without signing in.'),button('Try again',load))
  }
}
load()
<\/script>
</body>
</html>
`;

// src/index.ts
var index_default = {
  fetch: (request, env) => handle(request, env, { dashboardHtml: dashboard_default, joinHtml: join_default, enrolJs: enrol_default }),
  scheduled: (_event, env, execution) => execution.waitUntil(tick(env))
};
export {
  index_default as default
};
