/* AI Tréner: BYOK providery (OpenAI, Anthropic, Gemini, OpenRouter, Ollama/LM Studio, vlastný),
   šifrované úložisko kľúča, kontext všetkých dát a agentický tool-calling loop s potvrdením zmien. */
(function () {
  const T = window.T;

  const PROVIDERS = {
    openai: { label: 'OpenAI', kind: 'openai', base: 'https://api.openai.com/v1', needsKey: true, models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1', 'o4-mini'] },
    anthropic: { label: 'Anthropic (Claude)', kind: 'anthropic', base: 'https://api.anthropic.com/v1', needsKey: true, models: ['claude-sonnet-4-5', 'claude-haiku-4-5', 'claude-opus-4-1'] },
    gemini: { label: 'Google Gemini', kind: 'gemini', base: 'https://generativelanguage.googleapis.com/v1beta', needsKey: true, models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'] },
    openrouter: { label: 'OpenRouter', kind: 'openai', base: 'https://openrouter.ai/api/v1', needsKey: true, models: ['openai/gpt-4o-mini', 'anthropic/claude-sonnet-4.5', 'google/gemini-2.5-flash', 'meta-llama/llama-3.3-70b-instruct'] },
    ollama: { label: 'Ollama (lokálne)', kind: 'openai', base: 'http://localhost:11434/v1', needsKey: false, models: ['llama3.1', 'qwen2.5', 'mistral'] },
    lmstudio: { label: 'LM Studio (lokálne)', kind: 'openai', base: 'http://localhost:1234/v1', needsKey: false, models: ['local-model'] },
    custom: { label: 'Vlastný OpenAI-compatible endpoint', kind: 'openai', base: '', needsKey: false, models: [] }
  };
  T.AI_PROVIDERS = PROVIDERS;

  const BUSY = { value: false };
  let pendingAllowAll = false;

  /* ----------------------- Šifrované úložisko kľúča ------------------- */
  function b64(buf) { let s = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function unb64(str) { const bin = atob(str); const b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; }
  function idb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('no idb')); return; }
      const r = indexedDB.open('trener-ai', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('kv'); };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  async function idbGet(k) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('kv', 'readonly'); const q = tx.objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
  async function idbSet(k, v) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); }
  let cipherKey = null;
  async function getCipher() {
    if (cipherKey) return cipherKey;
    if (!(window.crypto && crypto.subtle)) throw new Error('WebCrypto nedostupné');
    try { cipherKey = await idbGet('aes-key'); } catch (e) { cipherKey = null; }
    if (!cipherKey) {
      cipherKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      try { await idbSet('aes-key', cipherKey); } catch (e) { /* session-only key */ }
    }
    return cipherKey;
  }
  async function encryptKey(plain) {
    if (!plain) return '';
    try {
      const k = await getCipher();
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(plain));
      return 'enc1.' + b64(iv) + '.' + b64(ct);
    } catch (e) {
      return 'plain.' + btoa(unescape(encodeURIComponent(plain)));
    }
  }
  async function decryptKey(enc) {
    if (!enc) return '';
    try {
      if (enc.indexOf('plain.') === 0) return decodeURIComponent(escape(atob(enc.slice(6))));
      if (enc.indexOf('enc1.') === 0) {
        const parts = enc.split('.');
        const k = await getCipher();
        const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(parts[1]) }, k, unb64(parts[2]));
        return new TextDecoder().decode(pt);
      }
    } catch (e) { return ''; }
    return '';
  }
  T.aiHasKey = async () => !!(await decryptKey(T.S.data.settings.ai.keyEnc));

  function cfg() { return T.S.data.settings.ai; }
  function prov() { return PROVIDERS[cfg().provider] || PROVIDERS.openai; }
  function baseUrl() { const c = cfg(), p = prov(); return (c.provider === 'custom' && c.baseUrl ? c.baseUrl : (c.baseUrl || p.base)).replace(/\/+$/, ''); }
  function isConfigured() {
    const c = cfg(), p = prov();
    if (!c.model) return false;
    if (p.needsKey && !c.keyEnc) return false;
    if (c.provider === 'custom' && !c.baseUrl) return false;
    return true;
  }
  T.aiConfigured = isConfigured;

  /* --------------------------- Volanie providera --------------------- */
  function cleanSchema(s) {
    if (Array.isArray(s)) return s.map(cleanSchema);
    if (!s || typeof s !== 'object') return s;
    const out = {};
    Object.keys(s).forEach((k) => {
      if (['type', 'description', 'properties', 'required', 'items', 'enum'].indexOf(k) >= 0) {
        if (k === 'properties') { out.properties = {}; Object.keys(s.properties).forEach((pk) => { out.properties[pk] = cleanSchema(s.properties[pk]); }); }
        else if (k === 'items') out.items = cleanSchema(s.items);
        else out[k] = s[k];
      }
    });
    return out;
  }

  function buildContextBlock() {
    let snap = null;
    try { snap = T.buildContext ? T.buildContext() : null; } catch (e) { snap = null; }
    return 'KONTEXT APLIKÁCIE (dnes = ' + T.today() + ', aktuálny čas ' + new Date().toTimeString().slice(0, 5) + '):\n' + JSON.stringify(snap || {}) + '\n\nPoužívaj tieto dáta a nástroje. Ak niečo chýba, povedz to.';
  }

  function toOpenAI(history, sys) {
    const out = [{ role: 'system', content: sys }];
    history.forEach((e) => {
      if (e.role === 'user') out.push({ role: 'user', content: String(e.content || '') });
      else if (e.role === 'assistant') {
        const m = { role: 'assistant', content: e.content ? String(e.content) : null };
        if (e.toolCalls && e.toolCalls.length) {
          m.tool_calls = e.toolCalls.filter((c) => c.status !== 'pending' || true).map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args || {}) } }));
        }
        if (m.content || m.tool_calls) out.push(m);
      } else if (e.role === 'tool') {
        out.push({ role: 'tool', tool_call_id: e.id, content: String(e.content || '') });
      }
    });
    return out;
  }
  function toAnthropic(history, sys) {
    const out = [];
    const push = (role, blocks) => {
      if (!blocks.length) return;
      const last = out[out.length - 1];
      if (last && last.role === role) last.content = last.content.concat(blocks);
      else out.push({ role, content: blocks });
    };
    history.forEach((e) => {
      if (e.role === 'user') push('user', [{ type: 'text', text: String(e.content || '') }]);
      else if (e.role === 'assistant') {
        const blocks = [];
        if (e.content) blocks.push({ type: 'text', text: String(e.content) });
        (e.toolCalls || []).forEach((c) => { blocks.push({ type: 'tool_use', id: c.id, name: c.name, input: c.args || {} }); });
        push('assistant', blocks.length ? blocks : [{ type: 'text', text: '…' }]);
      } else if (e.role === 'tool') {
        push('user', [{ type: 'tool_result', tool_use_id: e.id, content: String(e.content || '') }]);
      }
    });
    // Anthropicka vyzaduje, aby prva zprava bola user
    if (out.length && out[0].role !== 'user') out.unshift({ role: 'user', content: [{ type: 'text', text: '(pokračovanie)' }] });
    return out;
  }
  function toGemini(history) {
    const out = [];
    const push = (role, parts) => {
      if (!parts.length) return;
      const last = out[out.length - 1];
      if (last && last.role === role) last.parts = last.parts.concat(parts);
      else out.push({ role, parts });
    };
    history.forEach((e) => {
      if (e.role === 'user') push('user', [{ text: String(e.content || '') }]);
      else if (e.role === 'assistant') {
        const parts = [];
        if (e.content) parts.push({ text: String(e.content) });
        (e.toolCalls || []).forEach((c) => parts.push({ functionCall: { name: c.name, args: c.args || {} } }));
        push('model', parts);
      } else if (e.role === 'tool') {
        push('user', [{ functionResponse: { name: e.name, response: { result: String(e.content || '') } } }]);
      }
    });
    return out;
  }

  /* ----------------------- Diagnostika siete (CORS / mixed content) --- */
  function isLocalUrl(u) {
    return /^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(String(u || ''));
  }
  function netHint(endpoint, proto) {
    const e = String(endpoint || '').replace(/\/+$/, '');
    const pageHttps = (proto || location.protocol) === 'https:';
    const local = /^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(e);
    if (pageHttps && /^http:\/\//i.test(e)) {
      return 'Volanie na ' + e + ' z HTTPS stránky zlyhalo (zmiešaný obsah — Safari na iPhone blokuje http://).'
        + (local ? ' Navyše: na telefóne je localhost/127.0.0.1 samotný telefón, nie tvoj počítač.' : '')
        + ' Použi endpoint na https:// (napr. Google Gemini alebo OpenRouter), prípadne appku otvor na počítači.';
    }
    if (isLocalUrl(e)) {
      return 'Skontroluj, či lokálny server beží a či povoľuje CORS pre ' + location.origin
        + ' (llama-server: --cors-origins *, Ollama: OLLAMA_ORIGINS=*, LM Studio: zapni CORS v nastavení servera).';
    }
    return 'Skontroluj pripojenie na internet a správnosť Base URL.';
  }
  T.netHint = netHint;

  async function callProvider() {
    const c = cfg(), p = prov(), key = await decryptKey(c.keyEnc);
    const hist = (T.S.data.chat || []).filter((e) => e.role === 'user' || e.role === 'assistant' || e.role === 'tool');
    const sys = TRAINER_SYSTEM_PROMPT + '\n\n' + buildContextBlock();
    const base = baseUrl();
    let url, headers = { 'Content-Type': 'application/json' }, body;

    if (p.kind === 'openai') {
      url = base + '/chat/completions';
      if (key) headers['Authorization'] = 'Bearer ' + key;
      if (c.provider === 'openrouter') { headers['HTTP-Referer'] = location.origin; headers['X-Title'] = 'Trener'; }
      body = {
        model: c.model, messages: toOpenAI(hist, sys), temperature: 0.4, max_tokens: 1600,
        tools: TRAINER_TOOLS.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } })),
        tool_choice: 'auto'
      };
    } else if (p.kind === 'anthropic') {
      url = base + '/messages';
      headers['x-api-key'] = key;
      headers['anthropic-version'] = '2023-06-01';
      headers['anthropic-dangerous-direct-browser-access'] = 'true';
      body = { model: c.model, max_tokens: 1800, temperature: 0.4, system: sys, messages: toAnthropic(hist, sys), tools: TRAINER_TOOLS.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters })) };
    } else {
      url = base + '/models/' + encodeURIComponent(c.model) + ':generateContent?key=' + encodeURIComponent(key);
      body = {
        contents: toGemini(hist),
        systemInstruction: { parts: [{ text: sys }] },
        tools: [{ functionDeclarations: TRAINER_TOOLS.map((t) => ({ name: t.name, description: t.description, parameters: cleanSchema(t.parameters) })) }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 2048 }
      };
      if (c.provider !== 'gemini') url = base + '/models/' + encodeURIComponent(c.model) + ':generateContent?key=' + encodeURIComponent(key);
    }

    let res;
    try {
      res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    } catch (e) {
      throw new Error('Sieťová chyba pri volaní ' + p.label + ' (' + base + '). ' + netHint(base) + (e && e.message ? ' [' + e.message + ']' : ''));
    }
    let data = null;
    const raw = await res.text();
    try { data = JSON.parse(raw); } catch (e) { data = null; }
    if (!res.ok) {
      const msg = (data && (data.error && (data.error.message || data.error) || data.message)) || (raw || '').slice(0, 240) || ('HTTP ' + res.status);
      throw new Error('Chyba API (' + res.status + '): ' + (typeof msg === 'string' ? msg : JSON.stringify(msg)));
    }
    if (!data) throw new Error('Neplatná odpoveď servera (nie je JSON).');

    // normalizuj odpoveď
    if (p.kind === 'openai') {
      const m = data.choices && data.choices[0] && data.choices[0].message;
      if (!m) throw new Error('Prázdna odpoveď modelu.');
      const calls = (m.tool_calls || []).map((tc) => ({ id: tc.id || T.uid('call'), name: tc.function.name, args: parseArgs(tc.function.arguments) }));
      return { content: m.content || '', toolCalls: calls };
    }
    if (p.kind === 'anthropic') {
      const blocks = data.content || [];
      const text = blocks.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
      const calls = blocks.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id || T.uid('call'), name: b.name, args: b.input || {} }));
      return { content: text, toolCalls: calls };
    }
    const cand = data.candidates && data.candidates[0];
    const parts = (cand && cand.content && cand.content.parts) || [];
    const text = parts.filter((x) => x.text).map((x) => x.text).join('\n').trim();
    const calls = parts.filter((x) => x.functionCall).map((x) => ({ id: T.uid('call'), name: x.functionCall.name, args: x.functionCall.args || {} }));
    if (!parts.length && data.promptFeedback) throw new Error('Model odpoveď zablokoval: ' + (data.promptFeedback.blockReason || 'bezpečnostný filter'));
    return { content: text, toolCalls: calls };
  }
  function parseArgs(a) {
    if (!a) return {};
    if (typeof a === 'object') return a;
    try { return JSON.parse(a); } catch (e) { return {}; }
  }

  /* --------------------------- Agentický loop ------------------------ */
  function requiresConfirm(call) {
    if (!call || !call.name) return false;
    const key = call.name + ':' + ((call.args || {}).action || '');
    if (TRAINER_CONFIRM_ACTIONS && TRAINER_CONFIRM_ACTIONS.has(key)) return true;
    return false;
  }
  function push(entry) { T.S.data.chat.push(entry); T.save(); }
  function saveRender() { T.save(); if (T.route.name === 'ai') renderChat(); }

  async function executeCall(call) {
    call.status = 'running';
    let result;
    try { result = await T.executeTool(call.name, call.args || {}); }
    catch (e) { result = { ok: false, summary: 'Chyba nástroja: ' + e.message, data: { error: e.message } }; }
    call.ok = !!result.ok;
    call.status = result.ok ? 'done' : 'error';
    call.result = result.summary || (result.ok ? 'Hotovo' : 'Chyba');
    push({ role: 'tool', id: call.id, name: call.name, content: JSON.stringify(result.data != null ? result.data : { ok: result.ok, summary: result.summary }) });
    return result;
  }

  async function processQueued(entry) {
    for (const call of entry.toolCalls) {
      if (call.status !== 'queued') continue;
      if (requiresConfirm(call) && !T.S.data.settings.autoApprove && !pendingAllowAll) {
        call.status = 'pending';
        saveRender();
        return true; // čakáme na používateľa
      }
      await executeCall(call);
      saveRender();
    }
    return false;
  }

  T.aiSend = async (text) => {
    text = String(text || '').trim();
    if (!text || BUSY.value) return;
    if (!isConfigured()) { openSetup(); return; }
    push({ role: 'user', content: text, ts: Date.now() });
    renderChat();
    await runAgent();
  };

  async function runAgent() {
    if (BUSY.value) return;
    BUSY.value = true; pendingAllowAll = false;
    renderChat();
    try {
      for (let round = 0; round < 8; round++) {
        const reply = await callProvider();
        if (reply.toolCalls && reply.toolCalls.length) {
          const entry = { role: 'assistant', content: reply.content || '', ts: Date.now(), toolCalls: reply.toolCalls.map((c) => ({ id: c.id, name: c.name, args: c.args, status: 'queued' })) };
          push(entry);
          const waiting = await processQueued(entry);
          BUSY.value = false;
          renderChat();
          if (waiting) return;
          BUSY.value = true;
          continue;
        }
        push({ role: 'assistant', content: reply.content || '(bez odpovede)', ts: Date.now() });
        break;
      }
      if (BUSY.value) {
        BUSY.value = false;
        renderChat();
      } else {
        BUSY.value = false;
        renderChat();
        // ak sa skončil loop s čakaním
        const last = T.S.data.chat[T.S.data.chat.length - 1];
        if (last && last.role === 'assistant' && (last.toolCalls || []).some((c) => c.status === 'pending')) return;
      }
    } catch (e) {
      BUSY.value = false;
      push({ role: 'error', content: e.message || String(e), ts: Date.now() });
      renderChat();
    }
  }

  T.aiAllow = async (callId, allow) => {
    if (BUSY.value) return;
    // nájdi assistant entry s týmto callom
    let entry = null, call = null;
    for (let i = T.S.data.chat.length - 1; i >= 0; i--) {
      const e = T.S.data.chat[i];
      if (e.role === 'assistant' && e.toolCalls) { const c = e.toolCalls.find((x) => x.id === callId && x.status === 'pending'); if (c) { entry = e; call = c; break; } }
    }
    if (!call) return;
    if (!allow) {
      call.status = 'denied'; call.result = 'Používateľ zamietol vykonanie.';
      push({ role: 'tool', id: call.id, name: call.name, content: JSON.stringify({ ok: false, denied: true, message: 'Používateľ zamietol vykonanie nástroja. Navrhni alternatívu alebo sa spýtaj.' }) });
      T.save(); renderChat();
      await runAgent();
      return;
    }
    BUSY.value = true; renderChat();
    call.status = 'queued';
    // používateľ práve schválil tento konkrétny call → vykonaj ho priamo, ostatné cez processQueued
    await executeCall(call);
    T.save(); renderChat();
    const waiting = await processQueued(entry);
    BUSY.value = false;
    T.save(); renderChat();
    if (waiting) return;
    await runAgent();
  };

  T.aiClearChat = () => { T.S.data.chat = []; T.save(); renderChat(); };

  /* ------------------------------- UI -------------------------------- */
  function mdLite(text) {
    let s = T.esc(text || '');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/^\s*[-•]\s+/gm, '• ');
    return s;
  }

  function toolLabel(name) {
    return { manage_isometric_workout: 'Izometria', manage_running_plan: 'Bežecký plán', log_treadmill_or_workout: 'Zápis tréningu', manage_calendar: 'Kalendár', manage_habits: 'Návyky', query_health_and_stats: 'Štatistiky' }[name] || name;
  }

  function chatHtml() {
    const chat = T.S.data.chat || [];
    if (!chat.length) {
      return '<div class="card hero center" style="text-align:center;margin-top:6px">' +
        '<div style="width:52px;height:52px;border-radius:50%;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;margin:0 auto 10px">' + T.icon('spark') + '</div>' +
        '<div style="font-size:17px;font-weight:600">AI tréner</div>' +
        '<p class="sub mt6">Vidí tvoje tréningy, plán, návyky, kalendár aj zdravotné metriky — a dokáže ich priamo meniť (s tvojím potvrdením).</p>' +
        '<div class="chips mt14" style="justify-content:center">' +
        ['Ako som pripravený dnes?', 'Uprav môj plán podľa HRV', 'Pridaj cvik Plank na 60 s', 'Zapíš 45 min chôdzu 7 km/h', 'Naplánuj zajtra izometriu'].map((q) => '<button type="button" class="chip" data-ai-q="' + T.esc(q) + '">' + T.esc(q) + '</button>').join('') +
        '</div></div>';
    }
    let html = '<div class="chat">';
    chat.forEach((e) => {
      if (e.role === 'user') html += '<div class="bubble user">' + T.esc(e.content) + '</div>';
      else if (e.role === 'error') html += '<div class="bubble err">' + T.esc(e.content) + '</div>';
      else if (e.role === 'system') html += '<div class="bubble sys">' + T.esc(e.content) + '</div>';
      else if (e.role === 'assistant') {
        if (e.content) html += '<div class="bubble ai">' + mdLite(e.content) + '</div>';
        (e.toolCalls || []).forEach((c) => {
          const cls = c.status === 'pending' ? ' pending' : c.status === 'denied' ? ' denied' : '';
          let icon = c.status === 'done' ? '✓' : c.status === 'error' ? '!' : c.status === 'pending' ? '?' : c.status === 'denied' ? '×' : '…';
          let stTxt = c.status === 'done' ? 'vykonané' : c.status === 'error' ? 'chyba' : c.status === 'pending' ? 'čaká na potvrdenie' : c.status === 'denied' ? 'zamietnuté' : 'prebieha';
          html += '<div class="tool-card' + cls + '"><div class="th">' + T.icon('bolt') + '<span>' + T.esc(toolLabel(c.name)) + ' · ' + icon + ' ' + stTxt + '</span></div>' +
            '<div class="ta">' + T.esc(c.name) + '(' + T.esc(compactArgs(c.args)) + ')</div>' +
            (c.result && c.status !== 'pending' ? '<div class="tr">' + T.esc(c.result) + '</div>' : '') +
            (c.status === 'pending' ? '<div class="acts"><button type="button" class="btn sm ghost" data-ai-deny="' + T.esc(c.id) + '">Zamietnuť</button><button type="button" class="btn sm primary" data-ai-allow="' + T.esc(c.id) + '">Povoliť</button></div>' : '') +
            '</div>';
        });
      }
    });
    if (BUSY.value) html += '<div class="typing"><i></i><i></i><i></i></div>';
    html += '</div>';
    return html;
  }
  function compactArgs(args) {
    try { const s = JSON.stringify(args || {}); return s.length > 260 ? s.slice(0, 257) + '…' : s; } catch (e) { return ''; }
  }

  function renderChat() {
    if (T.route.name !== 'ai') return;
    const view = document.getElementById('view');
    const wrap = view.querySelector('[data-ai-chat]');
    if (!wrap) return;
    const wasNearBottom = view.scrollHeight - view.scrollTop - view.clientHeight < 220;
    wrap.innerHTML = chatHtml();
    bindChat(view);
    if (wasNearBottom || BUSY.value) view.scrollTop = view.scrollHeight;
  }

  function bindChat(view) {
    view.querySelectorAll('[data-ai-q]').forEach((b) => b.addEventListener('click', () => T.aiSend(b.dataset.aiQ)));
    view.querySelectorAll('[data-ai-allow]').forEach((b) => b.addEventListener('click', () => T.aiAllow(b.dataset.aiAllow, true)));
    view.querySelectorAll('[data-ai-deny]').forEach((b) => b.addEventListener('click', () => T.aiAllow(b.dataset.aiDeny, false)));
    const head = view.querySelector('[data-ai-head]');
    if (head) bindHead(head, view);
  }
  function bindHead(head, view) {
    const gi = head.querySelector('[data-ai-settings]'); if (gi) { gi.onclick = () => openSetup(); }
    const cl = head.querySelector('[data-ai-clear]'); if (cl) { cl.onclick = () => { if (!T.S.data.chat.length) return; T.confirm({ title: 'Vymazať konverzáciu?', text: 'História chatu sa odstráni. Dáta a tréningy zostanú.', confirmLabel: 'Vymazať', danger: true }).then((ok) => { if (ok) T.aiClearChat(); }); }; }
  }

  /* --------------------------- Nastavenie AI -------------------------- */
  function openSetup() {
    const c = cfg();
    const p = PROVIDERS[c.provider] || PROVIDERS.openai;
    const body =
      '<div class="form-grid">' +
      '<div class="field span3"><label>Poskytovateľ</label><select class="input" id="aiProvider">' + Object.keys(PROVIDERS).map((k) => '<option value="' + k + '"' + (k === c.provider ? ' selected' : '') + '>' + T.esc(PROVIDERS[k].label) + '</option>').join('') + '</select></div>' +
      '<div class="field span3" id="aiBaseWrap"><label>Base URL endpointu</label><input class="input" id="aiBase" value="' + T.esc(c.provider === 'custom' ? (c.baseUrl || '') : (c.baseUrl || p.base)) + '" placeholder="https://api.example.com/v1" autocomplete="off"><p class="hint" id="aiNetHint" style="display:none"></p></div>' +
      '<div class="field span3"><label>Model</label><input class="input" id="aiModel" value="' + T.esc(c.model || '') + '" list="aiModels" placeholder="napr. gpt-4o-mini" autocomplete="off"><datalist id="aiModels"></datalist>' +
      '<div class="chips mt6" id="aiModelChips"></div></div>' +
      '<div class="field span3"><label>API kľúč (uložený šifrovane, len v tomto zariadení)</label><input class="input" id="aiKey" type="password" autocomplete="off" placeholder="' + (c.keyEnc ? '•••••••••••• (nechaj prázdne pre zachovanie)' : 'sk-…') + '"></div>' +
      '</div>' +
      '<div class="row between mt10"><span class="tiny">Automaticky schvaľovať zmeny bez potvrdenia</span><button type="button" class="switch' + (T.S.data.settings.autoApprove ? ' on' : '') + '" id="aiAuto" aria-label="Auto schvaľovanie"></button></div>' +
      '<p class="hint mt10" id="aiHint">Kľúč sa šifruje (AES-GCM, neextrahovateľný kľúč v IndexedDB) a nikdy neopúšťa toto zariadenie. Volania idú priamo z prehliadača na zvolený endpoint — pri lokálnych modeloch povoľ CORS pre túto stránku.</p>' +
      '<div class="btn-row mt10"><button type="button" class="btn ghost sm" id="aiFetchModels">' + T.icon('refresh') + 'Načítať modely</button><button type="button" class="btn ghost sm" id="aiTest">' + T.icon('bolt') + 'Otestovať spojenie</button></div>';
    T.openSheet({
      title: 'AI tréner · nastavenie', body,
      actions: '<button type="button" class="btn primary" data-save>' + T.icon('check') + 'Uložiť nastavenia</button>',
      onMount: (el, close) => {
        const q = (id) => el.querySelector('#' + id);
        let auto = !!T.S.data.settings.autoApprove;
        const fillModels = (list) => {
          q('aiModels').innerHTML = list.map((m) => '<option value="' + T.esc(m) + '">').join('');
          q('aiModelChips').innerHTML = list.slice(0, 8).map((m) => '<button type="button" class="chip sm" data-model="' + T.esc(m) + '">' + T.esc(m) + '</button>').join('');
          el.querySelectorAll('[data-model]').forEach((b) => b.addEventListener('click', () => { q('aiModel').value = b.dataset.model; }));
        };
        const syncProvider = () => {
          const pr = PROVIDERS[q('aiProvider').value];
          q('aiBase').value = q('aiProvider').value === 'custom' ? (cfg().provider === 'custom' ? cfg().baseUrl || '' : '') : pr.base;
          q('aiBaseWrap').classList.toggle('hide', q('aiProvider').value !== 'custom');
          const cached = (cfg().modelCache || {})[q('aiProvider').value];
          fillModels(cached && cached.length ? cached : pr.models);
          q('aiHint').textContent = pr.needsKey ? 'Kľúč je šifrovaný (AES-GCM) a zostáva v tomto zariadení.' : (q('aiProvider').value === 'custom' ? 'Zadaj OpenAI-compatible base URL (…/v1) a názov modelu.' : 'Lokálny server: spusti ho s povoleným CORS pre ' + location.origin + ' (napr. OLLAMA_ORIGINS=* pre Ollama).');
          updateNetHint();
        };
        const updateNetHint = () => {
          const pr2 = PROVIDERS[q('aiProvider').value];
          const b = q('aiBase').value.trim();
          const warn = b && (/^http:\/\//i.test(b) && location.protocol === 'https:' || (pr2.kind === 'openai' && isLocalUrl(b) && location.protocol !== 'https:'));
          if (!b || !warn) { q('aiNetHint').style.display = 'none'; q('aiNetHint').textContent = ''; return; }
          q('aiNetHint').style.display = '';
          q('aiNetHint').style.color = (/^http:\/\//i.test(b) && location.protocol === 'https:') ? '#ffd6d6' : '';
          q('aiNetHint').textContent = netHint(b);
        };
        q('aiBase').addEventListener('input', updateNetHint);
        q('aiProvider').addEventListener('change', syncProvider);
        q('aiAuto').addEventListener('click', () => { auto = !auto; q('aiAuto').classList.toggle('on', auto); });
        const collect = () => ({ provider: q('aiProvider').value, base: q('aiBase').value.trim().replace(/\/+$/, ''), model: q('aiModel').value.trim(), key: q('aiKey').value.trim() });

        const fetchModels = async () => {
          const cur = collect(); const pr = PROVIDERS[cur.provider];
          const key = cur.key || (await decryptKey(cfg().keyEnc));
          try {
            let url, headers = {};
            if (cur.provider === 'gemini') url = (cur.base || pr.base) + '/models?key=' + encodeURIComponent(key);
            else {
              const b = cur.provider === 'custom' ? cur.base : (cur.base || pr.base);
              if (!b) throw new Error('Zadaj Base URL');
              url = b + '/models';
              if (pr.kind === 'anthropic') { headers['x-api-key'] = key; headers['anthropic-version'] = '2023-06-01'; headers['anthropic-dangerous-direct-browser-access'] = 'true'; }
              else if (key) headers['Authorization'] = 'Bearer ' + key;
            }
            const res = await fetch(url, { headers });
            const j = await res.json();
            if (!res.ok) throw new Error((j.error && (j.error.message || j.error)) || ('HTTP ' + res.status));
            let list = [];
            if (cur.provider === 'gemini') list = (j.models || []).map((m) => String(m.name || '').replace('models/', '')).filter(Boolean);
            else if (pr.kind === 'anthropic') list = (j.data || []).map((m) => m.id).filter(Boolean);
            else list = (j.data || []).map((m) => m.id).filter(Boolean);
            if (list.length) { fillModels(list); (cfg().modelCache = cfg().modelCache || {})[cur.provider] = list.slice(0, 60); T.save(); T.toast('Načítané modely: ' + list.length); if (!q('aiModel').value) q('aiModel').value = list[0]; }
            else T.toast('Server nevrátil žiadne modely — zadaj model ručne');
          } catch (e) {
            const b2 = cur.provider === 'custom' ? cur.base : (cur.base || pr.base);
            const extra = /Failed to fetch|NetworkError|Load failed/i.test(String(e.message || e)) ? ' ' + netHint(b2) : '';
            T.toast('Modely sa nepodarilo načítať: ' + (e.message || e) + extra, { duration: 6000 });
          }
        };
        q('aiFetchModels').addEventListener('click', fetchModels);
        q('aiTest').addEventListener('click', async () => {
          const cur = collect(); const pr = PROVIDERS[cur.provider]; const key = cur.key || (await decryptKey(cfg().keyEnc));
          const b = cur.provider === 'custom' ? cur.base : (cur.base || pr.base);
          if (!cur.model || (!key && pr.needsKey) || !b) { T.toast('Doplň model, kľúč a endpoint'); return; }
          try {
            let url, headers = {};
            if (cur.provider === 'gemini') { url = b + '/models/' + encodeURIComponent(cur.model) + ':generateContent?key=' + encodeURIComponent(key); headers['Content-Type'] = 'application/json'; }
            else if (pr.kind === 'anthropic') { url = b + '/messages'; headers = { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }; }
            else { url = b + '/chat/completions'; headers = { 'Content-Type': 'application/json' }; if (key) headers['Authorization'] = 'Bearer ' + key; }
            const payload = cur.provider === 'gemini' ? { contents: [{ role: 'user', parts: [{ text: 'Odpovedz jedným slovom: pripravený' }] }], generationConfig: { maxOutputTokens: 16 } }
              : pr.kind === 'anthropic' ? { model: cur.model, max_tokens: 16, messages: [{ role: 'user', content: 'Odpovedz jedným slovom: pripravený' }] }
                : { model: cur.model, max_tokens: 16, messages: [{ role: 'user', content: 'Odpovedz jedným slovom: pripravený' }] };
            const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(payload) });
            const j = await res.json().catch(() => null);
            if (!res.ok) throw new Error((j && j.error && (j.error.message || j.error)) || ('HTTP ' + res.status));
            T.toast('Spojenie funguje ✓');
          } catch (e) {
            const extra = /Failed to fetch|NetworkError|Load failed/i.test(String(e.message || e)) ? ' ' + netHint(b) : '';
            T.toast('Spojenie zlyhalo: ' + (e.message || e) + extra, { duration: 6500 });
          }
        });
        el.querySelector('[data-save]').addEventListener('click', async () => {
          const cur = collect();
          const prevProvider = cfg().provider;
          const curKeyEnc = cfg().keyEnc;
          const ai = cfg();
          ai.provider = cur.provider;
          ai.baseUrl = cur.base;
          ai.model = cur.model;
          if (cur.key) ai.keyEnc = await encryptKey(cur.key);
          else if (cur.provider !== prevProvider) ai.keyEnc = '';
          T.S.data.settings.autoApprove = auto;
          T.save(); close();
          T.toast(ai.model ? 'AI nastavenie uložené' : 'Uložené — doplň názov modelu');
          T.refresh();
        });
        syncProvider();
      }
    });
  }
  T.openAISetup = openSetup;

  T.screens.ai = {
    render() {
      const ok = isConfigured();
      const c = cfg(), p = prov();
      const head = '<div class="screen-head" data-ai-head><div class="grow"><div class="eyebrow">Osobný kouč · BYOK</div><div class="h1">AI tréner</div></div>' +
        '<button type="button" class="icon-btn" data-ai-clear aria-label="Vymazať konverzáciu">' + T.icon('trash') + '</button>' +
        '<button type="button" class="icon-btn" data-ai-settings aria-label="Nastavenie AI">' + T.icon('gear') + '</button></div>';
      if (!ok) {
        return '<div class="screen">' + head +
          '<div class="card hero">' +
          '<div class="eyebrow">Pripoj si vlastný model</div>' +
          '<div style="font-size:18px;font-weight:600;margin-top:6px">AI, ktorá ovláda celú appku</div>' +
          '<p class="sub mt6">Vlož API kľúč OpenAI, Anthropic, Gemini, OpenRouter alebo pripoj lokálny model (Ollama / LM Studio). Tréner potom vidí tvoje tréningy, plán, návyky, kalendár a zdravie a dokáže ich meniť cez nástroje.</p>' +
          '<div class="btn-row mt14"><button type="button" class="btn primary block" data-ai-configure>' + T.icon('gear') + 'Nastaviť AI providera</button></div>' +
          '</div>' +
          '<div class="card mt10"><div class="eyebrow">Aktuálne nastavenie</div><div class="kv"><span>Provider</span><b>' + T.esc(p.label) + '</b></div><div class="kv"><span>Model</span><b>' + T.esc(c.model || '—') + '</b></div><div class="kv"><span>Kľúč</span><b>' + (c.keyEnc ? 'uložený ✓' : (p.needsKey ? 'chýba' : 'nepotrebný')) + '</b></div></div>' +
          '<div class="card mt10"><div class="eyebrow">Čo vie AI tréner</div>' +
          '<div class="kv"><span>Upraviť izometrické cviky a okruh</span><b>manage_isometric_workout</b></div>' +
          '<div class="kv"><span>Zmeniť bežecký plán a tempa</span><b>manage_running_plan</b></div>' +
          '<div class="kv"><span>Zapísať pás, beh alebo izometriu</span><b>log_treadmill_or_workout</b></div>' +
          '<div class="kv"><span>Presunúť udalosti v kalendári</span><b>manage_calendar</b></div>' +
          '<div class="kv"><span>Pridať / odškrtnúť návyky</span><b>manage_habits</b></div>' +
          '<div class="kv"><span>Analyzovať zdravie a trendy</span><b>query_health_and_stats</b></div></div>' +
          '<p class="ai-note mt10">Zmeny vykonané AI vždy potvrdíš (alebo zapneš automatické schvaľovanie v nastavení).</p>' +
          '</div>';
      }
      return '<div class="screen ai-wrap">' + head +
        '<div data-ai-chat class="grow" style="display:flex;flex-direction:column;min-height:0">' + chatHtml() + '</div>' +
        '<div class="composer"><div class="composer-in"><textarea id="aiInput" rows="1" placeholder="Napíš trénerovi…" maxlength="2000"></textarea>' +
        '<button type="button" class="send" id="aiSend" aria-label="Odoslať">' + T.icon('send') + '</button></div>' +
        '<div class="ai-note">' + T.esc(p.label) + ' · ' + T.esc(c.model) + ' · zmeny potvrdzuješ</div></div>' +
        '</div>';
    },
    mount(root) {
      const head = root.querySelector('[data-ai-head]');
      if (head) bindHead(head, root);
      const conf = root.querySelector('[data-ai-configure]');
      if (conf) conf.addEventListener('click', openSetup);
      bindChat(root);
      const input = root.querySelector('#aiInput');
      const btn = root.querySelector('#aiSend');
      if (input && btn) {
        const send = () => { const v = input.value.trim(); if (!v) return; input.value = ''; input.style.height = 'auto'; T.aiSend(v); };
        btn.addEventListener('click', send);
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
        input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(120, input.scrollHeight) + 'px'; });
      }
    },
    after() {
      const view = document.getElementById('view');
      if (T.route.name === 'ai' && !T.isSheetOpen()) {
        const chatLen = (T.S.data.chat || []).length;
        if (chatLen && T._aiScrolled !== chatLen) { T._aiScrolled = chatLen; view.scrollTop = view.scrollHeight; }
      }
    }
  };
  // Po každom T.refresh v AI sa znovu pripne scroll
  const origRender = T.render;
  T.render = function () { origRender(); if (T.route.name === 'ai') { const v = document.getElementById('view'); if (v) v.scrollTop = v.scrollHeight; } };
})();
