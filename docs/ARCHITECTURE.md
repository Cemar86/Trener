# Tréner — architektúra a dátový model

> Kondičná príprava, izometrický silový tréning, bežiaci pás, bežecké plány (12 min / 5 km / polmaratón), návyky,
> plánovací kalendár, zdravotná analytika (Readiness, ACWR, trendy) a AI tréner s vlastným API kľúčom (BYOK)
> a agentickým ovládaním celej aplikácie. UI aj AI komunikácia sú v slovenčine.

## 1. Voľba platformy

| Vrstva | Riešenie | Prečo |
|---|---|---|
| Klient | **PWA** (HTML + CSS + vanilla JS, žiadny build), inštalovateľná na iOS/Android/desktop | okamžité nasadenie, offline prevádzka, rovnaký kód na všetkých zariadeniach, plná kontrola nad dátami |
| Dáta | **localStorage** (kľúč `trener.state.v1`, jeden JSON dokument) + export/import zálohy (JSON) a CSV | jednoduchosť, žiadny server, dáta zostávajú používateľovi; veľkosť ~10–100 kB |
| Offline | **Service Worker** (`sw.js`, cache-first pre shell a statické súbory, network-first pre navigáciu) | appka funguje v telocvični bez signálu |
| Health | **Import JSON/CSV** z Apple Health (iOS Skratka zapíše vzorky do súboru) | PWA prehliadač nemá prístup k HealthKit; formát je zdokumentovaný v `HEALTH_IMPORT.md` |
| AI | **BYOK** priamo z prehliadača na endpoint poskytovateľa (OpenAI, Anthropic, Gemini, OpenRouter, Ollama, LM Studio, vlastný OpenAI-compatible) | žiadny sprostredkovateľ, kľúč šifrovaný v zariadení |
| AI ovládanie | **Function calling / tool calling** s agentickým loopom a potvrdením zmien | AI nie je len chat, ale operátor aplikácie |

### Ekvivalent pre natívnu iOS app (SwiftUI + SwiftData)

Rovnaký dátový model sa 1:1 prenesie do SwiftData (`@Model` triedy nižšie) a HealthKit manažér len nahradí import súboru:

| PWA | iOS natívne |
|---|---|
| `T.S.data` (JSON v localStorage) | `ModelContainer` + `@Model` entity (tabuľky nižšie) |
| `health.days[date]` + import | `HKHealthStore` (`HKStatisticsCollectionQuery` pre denné agregáty, `HKCategoryValueSleepAnalysis` pre fázy spánku, `HKQuantityTypeIdentifier.heartRateVariabilitySDNN`, `restingHeartRate`, `vo2Max`, `bodyMass`, `stepCount`, `activeEnergyBurned`, `basalEnergyBurned`, `oxygenSaturation`, `respiratoryRate`) |
| `speechSynthesis` + WebAudio + `navigator.vibrate` | `AVSpeechSynthesizer` (sk-SK) + `AVAudioPlayer` + `UIImpactFeedbackGenerator` |
| `sw.js` cache | natívna inštalácia, offline dáta v SwiftData |
| AI klient (`js/ai.js`) | `URLSession` + `Keychain` (`kSecClassGenericPassword`) namiesto AES-GCM v IndexedDB |
| Import JSON/CSV | voliteľný fallback pre export/import zálohy |

## 2. Vrstvy aplikácie

```
┌──────────────────────────────────────────────────────────────────────┐
│  UI (obrazovky)   home · iso · treadmill · running · habits ·        │
│                   calendar · health · ai · settings                  │
│   js/core.js: router (#/route), bottom-sheet, toast, ikony, SVG grafy │
├──────────────────────────────────────────────────────────────────────┤
│  Doménová logika                                                      │
│   core.js    výpočty: Readiness, ACWR, TRIMP, MET, tempa, zóny       │
│   plans.js   šablóny 3 bežeckých plánov (8/8/12 týždňov)              │
│   calendar.js zjednotenie udalostí (manuálne + virtuálne z modulov)   │
│   running.js plán, zápisy, testy, adaptívne tempa                     │
│   health.js  merania, import, demo, grafy, korelácie                  │
├──────────────────────────────────────────────────────────────────────┤
│  AI vrstva                                                            │
│   prompt.js  systémový prompt (osobnosť, metodika, pravidlá)          │
│   tools.js   6 nástrojov (JSON Schema) + zoznam akcií na potvrdenie   │
│   ai.js      provider adaptéry, šifrovanie kľúča, chat UI, agent loop │
│   app.js     executeTool() – vykonanie nástrojov nad stavom,          │
│              buildContext() – kompaktný snapshot všetkých dát         │
├──────────────────────────────────────────────────────────────────────┤
│  Úložisko  localStorage (stav) · IndexedDB (AES kľúč pre API kľúč)    │
│            Service Worker cache (offline shell)                       │
└──────────────────────────────────────────────────────────────────────┘
```

### Štruktúra súborov

```
index.html          shell: #view, #tabbar, #overlay, #sheet-root, #player-root
styles.css          dizajn systém (teal→navy gradient, karty, sheet, player, chat)
manifest.json       PWA manifest (ikony, standalone, sk)
sw.js               service worker (cache trener-vN)
icons/              icon-180/192/512.png
js/prompt.js        TRAINER_SYSTEM_PROMPT
js/tools.js         TRAINER_TOOLS (JSON Schema), TRAINER_CONFIRM_ACTIONS
js/plans.js         RUN_PLANS – týždne a tréningy pre cooper / 5k / half
js/core.js          stav, defaulty, helpery, router, sheet, toast, grafy, výpočty
js/home.js          domovská obrazovka (vizuál podľa predlohy)
js/iso.js           knižnica cvikov, editor, prehrávač (časovač/zvuk/haptika/RPE)
js/treadmill.js     živý časovač, šablóny, zápis chôdze
js/running.js       plán, zápisy behov, testy, tempa, úpravy tréningov
js/habits.js        návyky, série, úspešnosť, heatmapa, korelácie
js/calendar.js      mesiac/deň, virtuálne + manuálne udalosti, presun, poznámky
js/health.js        merania, import, demo dáta, Readiness/ACWR, trendy, korelácie
js/ai.js            BYOK providery, šifrovanie, chat, tool loop, potvrdenia
js/settings.js      profil, rozvrh izometrie, prepínače, zálohy, CSV, wipe
js/app.js           boot, executeTool (6 nástrojov), buildContext, CSV, import
docs/               ARCHITECTURE.md, AI_TOOLS.md, SYSTEM_PROMPT.md, HEALTH_IMPORT.md
scripts/gen-docs.js generuje AI_TOOLS.md a SYSTEM_PROMPT.md zo zdrojov
```

## 3. Dátový model

Koreňový dokument (`localStorage["trener.state.v1"]`):

| Kolekcia | Polia | Poznámka |
|---|---|---|
| `profile` | `name, weight, height, birthYear, hrMax, hrRest, sex` | vstup pre MET, TRIMP, zóny |
| `settings` | `voice, haptics, sound, autoApprove, isoDays[], isoTime, ai{provider, model, baseUrl, keyEnc, modelCache{}}` | `keyEnc` = AES-GCM `enc1.<iv>.<ct>`, kľúč neextrahovateľný v IndexedDB `trener-ai/kv/aes-key` |
| `iso.exercises[]` | `id, name, group, note, hold, sets, pause, rest, rpe, order` | knižnica a poradie okruhu |
| `iso.history[]` | `id, date, ts, sessionId, exerciseId, name, set, sets, target, actual, rpe, early` | skutočne dosiahnutý čas série |
| `treadmill.templates[]` | `id, name, min, speed, incline` | prednastavené šablóny |
| `treadmill.logs[]` | `id, date, min, speed, incline, dist, kcal, avgHr, maxHr, rpe, note, ts` | `dist/kcal` sa dopočítajú, ak chýbajú |
| `running.active` | `cooper \| 5k \| half` | aktívny plán |
| `running.startDates{plan}` | `YYYY-MM-DD` (pondelok 1. týždňa) | posun celého plánu |
| `running.overrides{sessionId}` | `title, detail, type, paceKey, movedTo, replaced` | úpravy, presuny a náhrady tréningov |
| `running.done{sessionId}` | `logId \| 'manual'` | splnené tréningy |
| `running.logs[]` | `id, date, title, type, plan, sessionId, distKm, durationSec, pace, avgHr, maxHr, cadence, elevationM, rpe, note, ts` | zápisy behov a testov |
| `running.tests[]` | `id, date, kind (cooper12 \| run5k), distanceKm \| durationSec, distKm, note` | anchor pre adaptívne tempa |
| `running.raceDate, racePlan` | `YYYY-MM-DD`, plan | míľnik v kalendári |
| `habits.items[]` | `id, name, icon, type (bool \| count), target, unit` | denné návyky |
| `habits.logs{date}{habitId}` | číslo (0..target) | splnenie = `>= target` (bool: `>= 1`) |
| `calendar.events[]` | `id, date, time, title, module, status, note, ts` | manuálne udalosti |
| `calendar.status{eventId}` | `planned \| done \| skipped` | stav aj pre virtuálne udalosti |
| `calendar.notes{eventId}` | text | poznámka k únave/pocitom |
| `health.days{date}` | `hrv, rhr, sleepH, deep, rem, light, awake, vo2max, weight, resp, spo2, hrr1, hrr2, steps, activeKcal, basalKcal` | všetko voliteľné; import z Apple Health |
| `chat[]` | `{role: user｜assistant｜tool｜error, content, toolCalls[{id,name,args,status,result}], ts}` | história AI konverzácie + výsledky nástrojov |
| `flags` | `demoLoaded` | príznak ukážkových dát |

### Virtuálne udalosti kalendára (bez duplikácie dát)

Kalendár skladá udalosti dynamicky z viacerých zdrojov (`T.eventsFor(date)`):

| Zdroj | ID | Vznik |
|---|---|---|
| Izometria (rozvrh `isoDays`, `isoTime`) | `iso:YYYY-MM-DD` | každý zapnutý deň v týždni |
| Aktívny bežecký plán | `run:<plan>-w<w>-d<d>` | `startDates[plan] + (w−1)·7 + d` (alebo `overrides.movedTo`) |
| Cieľ pretekov | `race` | `running.raceDate` |
| Manuálne udalosti | `ev_…` | `calendar.events` |

Stav a poznámky k virtuálnym udalostiam sú v `calendar.status` / `calendar.notes`; presun bežeckého tréningu zapisuje `running.overrides[id].movedTo` (rovnaká udalosť sa posunie aj v pláne).

### SQL ekvivalent (SQLite / SwiftData)

```sql
CREATE TABLE profile (id INTEGER PRIMARY KEY, name TEXT, weight REAL, height INTEGER, birth_year INTEGER, hr_max INTEGER, hr_rest INTEGER, sex TEXT);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE iso_exercises (id TEXT PRIMARY KEY, name TEXT, grp TEXT, note TEXT, hold_s INTEGER, sets INTEGER, pause_s INTEGER, rest_s INTEGER, rpe INTEGER, ord INTEGER);
CREATE TABLE iso_history (id TEXT PRIMARY KEY, date TEXT, ts INTEGER, session_id TEXT, exercise_id TEXT, name TEXT, set_no INTEGER, sets INTEGER, target_s INTEGER, actual_s INTEGER, rpe INTEGER, early INTEGER);
CREATE TABLE treadmill_logs (id TEXT PRIMARY KEY, date TEXT, minutes INTEGER, speed_kmh REAL, incline_pct REAL, dist_km REAL, kcal INTEGER, avg_hr INTEGER, max_hr INTEGER, rpe INTEGER, note TEXT, ts INTEGER);
CREATE TABLE run_logs (id TEXT PRIMARY KEY, date TEXT, title TEXT, type TEXT, plan TEXT, session_id TEXT, dist_km REAL, duration_s INTEGER, pace_s INTEGER, avg_hr INTEGER, max_hr INTEGER, cadence INTEGER, elevation_m INTEGER, rpe INTEGER, note TEXT, ts INTEGER);
CREATE TABLE run_tests (id TEXT PRIMARY KEY, date TEXT, kind TEXT, distance_km REAL, duration_s INTEGER, dist_km REAL, note TEXT);
CREATE TABLE run_overrides (session_id TEXT PRIMARY KEY, title TEXT, detail TEXT, type TEXT, pace_key TEXT, moved_to TEXT, replaced INTEGER);
CREATE TABLE run_done (session_id TEXT PRIMARY KEY, log_id TEXT);
CREATE TABLE habits (id TEXT PRIMARY KEY, name TEXT, icon TEXT, type TEXT, target INTEGER, unit TEXT);
CREATE TABLE habit_logs (date TEXT, habit_id TEXT, value INTEGER, PRIMARY KEY(date, habit_id));
CREATE TABLE calendar_events (id TEXT PRIMARY KEY, date TEXT, time TEXT, title TEXT, module TEXT, status TEXT, note TEXT, ts INTEGER);
CREATE TABLE calendar_status (event_id TEXT PRIMARY KEY, status TEXT, note TEXT);
CREATE TABLE health_days (date TEXT PRIMARY KEY, hrv INTEGER, rhr INTEGER, sleep_h REAL, deep REAL, rem REAL, light REAL, awake REAL, vo2max REAL, weight REAL, resp REAL, spo2 INTEGER, hrr1 INTEGER, hrr2 INTEGER, steps INTEGER, active_kcal INTEGER, basal_kcal INTEGER);
CREATE TABLE chat_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, role TEXT, content TEXT, tool_calls TEXT, ts INTEGER);
```

## 4. Výpočty

| Metrika | Vzorec / pravidlo |
|---|---|
| **TRIMP** (záťaž) | `min · f · k · e^(1,92·f)`, `f = (tep − HRrest)/(HRmax − HRrest)`, `k = 0,64` (muž) / `0,86` (žena); bez tepu: beh `f = 0,68`, pás z MET (`f = clamp(0,36 + (MET−3)/16, 0,35..0,8)`), izometria z RPE (`f = clamp(0,48 + 0,022·RPE, 0,45..0,85)`) |
| **MET chôdza** | `MET = (3,5 + 0,1·v + 1,8·v·g) / 3,5`, `v` m/min, `g` sklon ako zlomok; `kcal = MET · hmotnosť · min/60`; `dist = km/h · min/60` |
| **ACWR** | `akutná = Σ záťaž za 7 dní`, `chronická = Σ za 28 dní / 4`, `ACWR = akutná / chronická`; pásma: `< 0,8` málo podnetu, `0,8–1,3` optimálne, `1,3–1,5` zvýšené riziko, `> 1,5` vysoké riziko |
| **Readiness (0–100)** | váhy HRV 0,35 · RHR 0,20 · spánok 0,30 · záťaž 0,15 (chýbajúce zložky sa preškálujú). HRV skóre `50 + 50·((HRV/28d base − 1)/0,25)`; RHR `100 − (RHR − base)·7,5`; spánok `(h − 5)/3·100` s úpravou ±12 podľa podielu deep/REM; záťaž podľa ACWR (0,8–1,2 = 100; <0,5 = 70; 1,2–1,5 = 65; 1,5–1,8 = 40; >1,8 = 15). Pásma: ≥85 tvrdý tréning, 70–84 dobrý, 55–69 ubrať, <55 regenerácia |
| **Tempa z Cooperovho testu** | `p12 = 720 / km_cooper`; `p5k = p12·1,06`; `pI = p5k·0,96`; `pT = p5k·1,07`; `pH = p5k·1,17`; `pE = p5k·1,28`; `pL = p5k·1,33`; `VO2max = (12·v − 504,9)/44,73` (`v` m/min) |
| **Anchor testov** | najnovší test `cooper12` (`v = m/12 m/min`) alebo `run5k` (`v = 5000/(t/60)`), inak najnovší voľný beh 4,8–5,3 km; predvolene 2400 m / 12 min |
| **Tepové zóny** | Karvonen (% HRR): Z1 50–60 %, Z2 60–70 %, Z3 70–80 %, Z4 80–90 %, Z5 90–100 % |
| **Série návykov** | aktuálna séria od dnes (ak dnes nie je splnené, od včera), rekord od prvého záznamu |
| **Korelácie** | Pearsonovo r (HRV/sleep ↔ Readiness, návyk ↔ Readiness), plus rozdiel priemerov v dňoch s/bez návyku |

## 5. HealthKit / Apple Watch mapovanie

| Pole aplikácie | Typ vzorky v Apple Health | Agregácia |
|---|---|---|
| `hrv` | `HKQuantityTypeIdentifier.heartRateVariabilitySDNN` | denný priemer (ms) |
| `rhr` | `HKQuantityTypeIdentifier.restingHeartRate` | denná hodnota (bpm) |
| `sleepH, deep, rem, light, awake` | `HKCategoryTypeIdentifier.sleepAnalysis` | súčet trvania fáz (h) |
| `vo2max` | `HKQuantityTypeIdentifier.vo2Max` | posledná/denná hodnota |
| `weight` | `HKQuantityTypeIdentifier.bodyMass` | posledná hodnota (kg) |
| `resp` | `HKQuantityTypeIdentifier.respiratoryRate` | denný priemer |
| `spo2` | `HKQuantityTypeIdentifier.oxygenSaturation` | denný priemer (%) |
| `steps` | `HKQuantityTypeIdentifier.stepCount` | denný súčet |
| `activeKcal` / `basalKcal` | `activeEnergyBurned` / `basalEnergyBurned` | denný súčet (kcal) |
| `hrr1, hrr2` | odvodené z `HKWorkout` (tep na konci – tep po 60/120 s) | manuálne / z tréningu |
| Priemerný a max tep, prevýšenie, kadencia | `HKWorkout` + `HKWorkoutRoute` / `stepCount` | pri behu a páse |

PWA prijíma tieto hodnoty cez `T.importHealth()` (JSON pole dní alebo CSV). Presný postup skratky je v `HEALTH_IMPORT.md`.

## 6. AI vrstva

1. **Konfigurácia**: `settings.ai = {provider, model, baseUrl, keyEnc}`; kľúč sa šifruje AES-GCM (256 b) neextrahovateľným kľúčom uloženým v IndexedDB; dešifruje sa len pri volaní.
2. **Kontext**: pred každým volaním sa zostaví `T.buildContext()` (~9 kB JSON): dátum/čas, profil, Readiness + zložky, ACWR, zdravie za 7 dní (HRV, RHR, spánok, VO2max, hmotnosť, kroky, ACWR), aktuálny plán a jeho týždeň (tréningy s dátumom, typom, tempom, stavom), tempa a predikcie, izometrické cviky, posledné série, pás, behy a testy, návyky dnes + 7/30-dňová úspešnosť, udalosti na 10 dní. Hlbšie štatistiky si AI vyžiada nástrojom `query_health_and_stats`.
3. **Adaptéry providerov** (`callProvider`): OpenAI-compatible (`/chat/completions`, `tools[].function`), Anthropic (`/messages`, `x-api-key`, `anthropic-dangerous-direct-browser-access`, `tools[].input_schema`, bloky `tool_use`/`tool_result`), Gemini (`/models/{model}:generateContent?key=…`, `functionDeclarations`, `functionCall`/`functionResponse`). Interná história (`chat[]`) sa konvertuje podľa providera.
4. **Agentický loop** (`runAgent`): max 8 kôl; odpoveď s `toolCalls` → postupne sa vykonajú; akcia vyžadujúca potvrdenie sa zastaví v stave `pending` a čaká na **Povoliť / Zamietnuť**; výsledok `{ok, summary, data}` sa vloží ako `tool` správa a pokračuje sa, kým model nedá finálny text.
5. **Potvrdenie zmien**: `TRAINER_CONFIRM_ACTIONS` (delete/reset/replace/move/update vybraných akcií); dá sa vypnúť prepínačom „Automaticky schvaľovať zmeny“ v nastavení AI.
6. **Nástroje**: presné schémy sú v `docs/AI_TOOLS.md` (generované z `js/tools.js`): `manage_isometric_workout`, `manage_running_plan`, `log_treadmill_or_workout`, `manage_calendar`, `manage_habits`, `query_health_and_stats`.
7. **Systémový prompt**: `docs/SYSTEM_PROMPT.md` (zdroj `js/prompt.js`) – osobnosť, metodika (izometria, bežecká fyziológia, HRV/ACWR/spánok), pravidlá práce s nástrojmi a bezpečnostné hranice.

## 7. Offline a nasadenie

- `sw.js`: cache `trener-vN`; pri `install` predcacheuje shell a všetky JS/CSS s verziou `?v=N`; `fetch`: navigácia network-first s fallbackom `index.html`, ostatné cache-first s doplnením do cache. Pri vydaní treba zvýšiť `CACHE` aj `?v=` v `index.html`.
- GitHub Pages (statický hosting, žiadny server, žiadne tajomstvá v repe).
- AI volania idú z prehliadača priamo na endpoint providera – vyžadujú internet (alebo lokálny server v tej istej sieti s povoleným CORS, napr. `OLLAMA_ORIGINS=*`).

## 8. Obmedzenia a bezpečnosť

- PWA **nevie** čítať HealthKit priamo; riešením je import JSON/CSV (natívna app by použila HealthKit manažér podľa tabuľky vyššie).
- Dáta sú v `localStorage` daného prehliadača – zálohujte exportom; vymazanie stránok/pamäte prehliadača dáta odstráni.
- API kľúč je šifrovaný v zariadení, ale ochrana je na úrovni prehliadača (XSS ochrana je našou zodpovednosťou cez escapovanie vstupov); pre produkciu na zdieľanom zariadení odporúčame natívny Keychain.
- Aplikácia neposkytuje lekársku diagnostiku; AI prompt obsahuje pravidlo prerušiť tréning pri varovných príznakoch.
