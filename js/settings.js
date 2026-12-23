/* Nastavenia: profil, rozvrh izometrie, zvuk/haptika, AI, zálohy a exporty. */
(function () {
  const T = window.T;
  const DAYS = ['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'];

  T.downloadFile = (name, text, mime) => {
    const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 400);
  };

  function profileCard() {
    const p = T.S.data.profile;
    return '<div class="card"><div class="card-title"><div class="h2">Profil a tepové zóny</div></div>' +
      '<div class="form-grid">' +
      '<div class="field span3"><label>Meno</label><input class="input" id="pfName" value="' + T.esc(p.name || '') + '" maxlength="30" placeholder="Martin"></div>' +
      '<div class="field"><label>Pohlavie</label><select class="input" id="pfSex"><option value="m"' + (p.sex !== 'f' ? ' selected' : '') + '>Muž</option><option value="f"' + (p.sex === 'f' ? ' selected' : '') + '>Žena</option></select></div>' +
      '<div class="field"><label>Rok narodenia</label><input class="input num" id="pfYear" type="number" inputmode="numeric" min="1930" max="2020" value="' + p.birthYear + '"></div>' +
      '<div class="field"><label>Hmotnosť (kg)</label><input class="input num" id="pfWeight" type="number" inputmode="decimal" min="30" max="250" step="0.1" value="' + p.weight + '"></div>' +
      '<div class="field"><label>Výška (cm)</label><input class="input num" id="pfHeight" type="number" inputmode="numeric" min="120" max="230" value="' + p.height + '"></div>' +
      '<div class="field"><label>Max tep (bpm)</label><input class="input num" id="pfHrMax" type="number" inputmode="numeric" min="120" max="230" value="' + p.hrMax + '"></div>' +
      '<div class="field"><label>Kľudový tep (bpm)</label><input class="input num" id="pfHrRest" type="number" inputmode="numeric" min="30" max="110" value="' + p.hrRest + '"></div>' +
      '</div>' +
      '<div class="tiny mt10" id="pfHint"></div>' +
      '<div class="btn-row mt10"><button type="button" class="btn primary block" data-pf-save>' + T.icon('check') + 'Uložiť profil</button></div>' +
      '</div>';
  }

  function openAiCard() {
    const c = T.S.data.settings.ai, p = (T.AI_PROVIDERS || {})[c.provider] || { label: c.provider };
    return '<div class="card"><div class="card-title"><div class="h2">AI tréner (BYOK)</div><span class="badge ' + (c.keyEnc || !p.needsKey ? 'done' : 'rest') + '">' + (c.model ? T.esc(c.model) : 'nenastavené') + '</span></div>' +
      '<div class="kv"><span>Provider</span><b>' + T.esc(p.label || c.provider) + '</b></div>' +
      '<div class="kv"><span>API kľúč</span><b>' + (c.keyEnc ? 'uložený (šifrovaný) ✓' : (p.needsKey ? 'chýba' : 'nepotrebný')) + '</b></div>' +
      '<div class="btn-row mt10"><button type="button" class="btn sm ghost" data-open-ai>' + T.icon('gear') + 'Nastaviť AI</button></div></div>';
  }

  function dataCsvSheet() {
    const items = [
      ['zdravie', 'Zdravotné merania', () => T.healthCsv()],
      ['izometria', 'Izometrické série', () => T.isoCsv()],
      ['behy', 'Bežecké tréningy', () => T.runsCsv()],
      ['pas', 'Chôdza na páse', () => T.treadmillCsv()],
      ['navyky', 'Návyky', () => T.habitsCsv()]
    ];
    T.openSheet({
      title: 'Export do CSV',
      body: '<div class="list">' + items.map(([k, l]) => '<button type="button" class="item tap" data-csv="' + k + '"><div class="main"><div class="title">' + l + '</div><div class="meta">CSV s hlavičkou (Excel / Numbers / Google Sheets)</div></div>' + T.icon('download') + '</button>').join('') + '</div>'
    });
    document.querySelectorAll('#sheet-root [data-csv]').forEach((b) => b.addEventListener('click', () => {
      const it = items.find((x) => x[0] === b.dataset.csv);
      if (!it) return;
      T.downloadFile('trener-' + it[0] + '-' + T.today() + '.csv', it[2](), 'text/csv');
      T.toast('CSV stiahnuté');
    }));
  }

  T.screens.settings = {
    render() {
      const s = T.S.data.settings, p = T.S.data.profile;
      const est = 220 - (new Date().getFullYear() - (p.birthYear || 1990));
      const size = (function () { try { return Math.round((JSON.stringify(T.S.data).length / 1024) * 10) / 10; } catch (e) { return 0; } })();
      return '<div class="screen">' +
        '<div class="screen-head"><div class="grow"><div class="eyebrow">Konfigurácia</div><div class="h1">Nastavenia</div></div></div>' +

        profileCard() +

        '<div class="section"><div class="section-head"><span class="h2">Tréning</span></div>' +
        '<div class="card"><div class="eyebrow" style="margin-bottom:8px">Dni izometrie (rozvrh do kalendára)</div>' +
        '<div class="chips">' + DAYS.map((d, i) => '<button type="button" class="chip sm' + ((s.isoDays || []).indexOf(i) >= 0 ? ' on' : '') + '" data-iso-day="' + i + '">' + d + '</button>').join('') + '</div>' +
        '<div class="row between mt14"><span class="tiny">Čas izometrie</span><input class="input" id="isoTime" type="time" value="' + T.esc(s.isoTime || '18:00') + '" style="width:auto"></div>' +
        '<div class="divider"></div>' +
        '<div class="row between"><span class="tiny">Hlasové povely pri tréningu</span><button type="button" class="switch' + (s.voice ? ' on' : '') + '" data-sw="voice" aria-label="Hlas"></button></div>' +
        '<div class="row between mt10"><span class="tiny">Zvukové signály</span><button type="button" class="switch' + (s.sound ? ' on' : '') + '" data-sw="sound" aria-label="Zvuk"></button></div>' +
        '<div class="row between mt10"><span class="tiny">Haptická odozva (vibrácie)</span><button type="button" class="switch' + (s.haptics ? ' on' : '') + '" data-sw="haptics" aria-label="Haptika"></button></div>' +
        '<div class="row between mt10"><span class="tiny">Automaticky schvaľovať zmeny AI</span><button type="button" class="switch' + (s.autoApprove ? ' on' : '') + '" data-sw="autoApprove" aria-label="Auto schvaľovanie"></button></div>' +
        '</div></div>' +

        '<div class="section"><div class="section-head"><span class="h2">AI tréner</span></div>' + openAiCard() + '</div>' +

        '<div class="section"><div class="section-head"><span class="h2">Dáta a zálohy</span><span class="tiny">' + size + ' kB</span></div>' +
        '<div class="card"><div class="btn-row">' +
        '<button type="button" class="btn ghost sm" data-backup>' + T.icon('download') + 'Export zálohy (JSON)</button>' +
        '<button type="button" class="file-btn btn ghost sm">' + T.icon('upload') + 'Import zálohy<input type="file" accept=".json,application/json" id="importFile"></button>' +
        '<button type="button" class="btn ghost sm" data-csv-sheet>' + T.icon('doc') + 'Export CSV</button>' +
        '</div>' +
        '<div class="btn-row mt10">' +
        '<button type="button" class="btn ghost sm" data-demo>' + T.icon('bolt') + 'Načítať ukážkové dáta</button>' +
        '<button type="button" class="btn danger sm" data-wipe>' + T.icon('trash') + 'Vymazať všetko</button>' +
        '</div>' +
        '<p class="hint mt10">Všetky dáta sú len v tomto zariadení (localStorage). Záloha je kompletný JSON so všetkými modulmi vrátane histórie; import ju obnoví.</p></div></div>' +

        '<div class="section"><div class="section-head"><span class="h2">O aplikácii</span></div>' +
        '<div class="card"><div class="kv"><span>Tréner</span><b>v1.0 · PWA</b></div>' +
        '<div class="kv"><span>Moduly</span><b>izometria · pás · beh · návyky · kalendár · zdravie · AI</b></div>' +
        '<div class="kv"><span>Offline</span><b>service worker (cache-first)</b></div>' +
        '<div class="kv"><span>Apple Health</span><b>import JSON/CSV z Health</b></div>' +
        '<p class="hint mt10">Dokumentácia: <a href="docs/ARCHITECTURE.md" target="_blank" rel="noopener">architektúra</a> · <a href="docs/AI_TOOLS.md" target="_blank" rel="noopener">AI nástroje</a> · <a href="docs/SYSTEM_PROMPT.md" target="_blank" rel="noopener">systémový prompt</a> · <a href="docs/HEALTH_IMPORT.md" target="_blank" rel="noopener">Health import</a></p></div></div>' +

        '<div class="home-foot" style="margin-top:24px">Tréner · v1.0 · vyrobené pre kondíciu, silu a beh</div>' +
        '</div>';
    },
    mount(root) {
      const hint = root.querySelector('#pfHint');
      const updHint = () => {
        const y = T.num(root.querySelector('#pfYear').value, 1990);
        const hrMax = T.num(root.querySelector('#pfHrMax').value, 185);
        const e = 220 - (new Date().getFullYear() - y);
        hint.textContent = 'Odhad max tepu podľa veku: ' + e + ' bpm' + (Math.abs(e - hrMax) > 12 ? ' (zadaný max tep sa výrazne líši — skontroluj)' : '') + '. Zóny sa prepočítajú po uložení.';
      };
      ['pfYear', 'pfHrMax'].forEach((id) => { const el = root.querySelector('#' + id); if (el) el.addEventListener('input', updHint); });
      updHint();
      root.querySelector('[data-pf-save]').addEventListener('click', () => {
        const p = T.S.data.profile;
        p.name = root.querySelector('#pfName').value.trim();
        p.sex = root.querySelector('#pfSex').value;
        p.birthYear = T.clamp(Math.round(T.num(root.querySelector('#pfYear').value, 1986)), 1930, 2020);
        p.weight = T.clamp(T.num(root.querySelector('#pfWeight').value, 80), 30, 250);
        p.height = T.clamp(T.num(root.querySelector('#pfHeight').value, 175), 120, 230);
        p.hrMax = T.clamp(Math.round(T.num(root.querySelector('#pfHrMax').value, 185)), 120, 230);
        p.hrRest = T.clamp(Math.round(T.num(root.querySelector('#pfHrRest').value, 58)), 30, 110);
        T.save(); T.toast('Profil uložený'); T.refresh();
      });
      root.querySelectorAll('[data-iso-day]').forEach((b) => b.addEventListener('click', () => {
        const d = +b.dataset.isoDay; const days = T.S.data.settings.isoDays || [];
        const i = days.indexOf(d);
        if (i >= 0) days.splice(i, 1); else days.push(d);
        days.sort((a, b2) => a - b2);
        T.S.data.settings.isoDays = days; T.save(); T.refresh();
      }));
      const it = root.querySelector('#isoTime');
      if (it) it.addEventListener('change', () => { T.S.data.settings.isoTime = it.value || '18:00'; T.save(); T.toast('Čas izometrie uložený'); });
      root.querySelectorAll('[data-sw]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.sw; T.S.data.settings[k] = !T.S.data.settings[k];
        if (k === 'haptics' && T.S.data.settings.haptics) T.haptic(30);
        if (k === 'sound' && T.S.data.settings.sound) T.beep(880, 0.12, 0.2);
        T.save(); T.refresh();
      }));
      const oa = root.querySelector('[data-open-ai]'); if (oa) oa.addEventListener('click', () => T.openAISetup && T.openAISetup());
      root.querySelector('[data-backup]').addEventListener('click', () => {
        T.downloadFile('trener-zaloha-' + T.today() + '.json', JSON.stringify(T.S.data, null, 2), 'application/json');
        T.toast('Záloha stiahnutá');
      });
      const imp = root.querySelector('#importFile');
      if (imp) imp.addEventListener('change', () => {
        const f = imp.files && imp.files[0]; if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          const res = T.importBackup(String(rd.result || ''));
          if (res.ok) { T.toast('Záloha obnovená'); T.refresh(); } else T.toast('Import zlyhal: ' + res.error);
        };
        rd.readAsText(f);
      });
      const cs = root.querySelector('[data-csv-sheet]'); if (cs) cs.addEventListener('click', dataCsvSheet);
      root.querySelector('[data-demo]').addEventListener('click', () => { if (T.loadDemo) T.loadDemo(); else { T.demoHealth(); T.save(); T.refresh(); } });
      root.querySelector('[data-wipe]').addEventListener('click', () => {
        T.confirm({ title: 'Vymazať všetky dáta?', text: 'Odstránia sa všetky tréningy, zdravie, návyky, kalendár aj nastavenia AI. Tento krok sa nedá vrátiť.', confirmLabel: 'Vymazať všetko', danger: true }).then((ok) => {
          if (!ok) return;
          try { localStorage.removeItem('trener.state.v1'); } catch (e) { /* ignore */ }
          T.load(); T.toast('Dáta vymazané'); T.go('home');
        });
      });
    }
  };
})();
