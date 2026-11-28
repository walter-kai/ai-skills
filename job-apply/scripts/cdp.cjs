// cdp.cjs - minimal Chrome DevTools Protocol helper for the job-application scripts.
// Usage: const { connect } = require('./cdp.cjs');
const BASE = process.env.JOBS_CDP || 'http://127.0.0.1:18800';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function http(path, init) {
  const res = await fetch(BASE + path, init);
  return res.json();
}

async function connect() {
  const version = await http('/json/version');
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  let seq = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const send = (method, params = {}) => new Promise((res) => {
    const id = ++seq;
    pending.set(id, res);
    ws.send(JSON.stringify({ id, method, params }));
  });
  return { send, close: () => ws.close(), sleep };
}

async function targets() {
  return http('/json/list');
}

async function pageFor(conn, match) {
  const list = await targets();
  const page = list.find((t) => t.type === 'page' && (!match || t.url.includes(match)));
  if (!page) return null;
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let seq = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const send = (method, params = {}) => new Promise((res) => {
    const id = ++seq;
    pending.set(id, res);
    ws.send(JSON.stringify({ id, method, params }));
  });
  return {
    target: page,
    send,
    close: () => ws.close(),
    async eval(expression) {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.error) throw new Error(r.error.message);
      return r.result && r.result.result ? r.result.result.value : undefined;
    },
    async focus(selector) {
      return this.eval('(function(){var el=document.querySelector(' + JSON.stringify(selector) + ');if(!el)return false;el.scrollIntoView({block:"center"});el.focus();return true;})()');
    },
    async type(selector, text) {
      const ok = await this.focus(selector);
      if (!ok) throw new Error('selector not found: ' + selector);
      await this.eval('(function(){document.execCommand && document.execCommand("selectAll",false,null);})()');
      await this.send('Input.insertText', { text });
      await sleep(150);
    },
    async clickText(text) {
      return this.eval('(function(){var t=' + JSON.stringify(text) + ';var els=[].slice.call(document.querySelectorAll("button,[role=option],li,a,div"));var el=els.filter(function(e){return (e.innerText||"").trim()===t && e.offsetParent!==null;})[0];if(!el)return false;el.dispatchEvent(new MouseEvent("mousedown",{bubbles:true}));el.click();return true;})()');
    },
    async setFiles(selector, files) {
      const doc = await send('DOM.getDocument', { depth: -1, pierce: true });
      const q = await send('DOM.querySelectorAll', { nodeId: doc.result.root.nodeId, selector });
      const ids = (q.result && q.result.nodeIds) || [];
      if (!ids.length) throw new Error('no file input for ' + selector);
      const r = await send('DOM.setFileInputFiles', { files, nodeId: ids[0] });
      if (r.error) throw new Error(r.error.message);
      await sleep(800);
      return true;
    },
    async fileInputs() {
      return this.eval('Array.from(document.querySelectorAll("input[type=file]")).map(function(i){return {name:i.name||"",label:(i.getAttribute("aria-label")||""),n:i.files.length,f:Array.from(i.files).map(function(x){return x.name;})};})');
    }
  };
}

module.exports = { connect, targets, pageFor, sleep, BASE };
