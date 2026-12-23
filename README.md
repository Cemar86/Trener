# Tréner

Osobný kondičný a silový tréner v podobe inštalovateľnej PWA (slovenčina, tmavý teal → navy dizajn).
Moduly: **izometria**, **bežiaci pás**, **bežecké plány (12 min / 5 km / polmaratón)**, **návyky**, **kalendár**,
**zdravie (Readiness, ACWR, trendy)** a **AI tréner s vlastným API kľúčom**, ktorý vie celú aplikáciu priamo ovládať.

## Spustenie

Statická appka bez buildu. Stačí akýkoľvek statický server:

```bash
cd tréner            # alebo názov priečinka
python3 -m http.server 8777 --bind 127.0.0.1
# otvor http://127.0.0.1:8777/index.html
```

Na Windows: dvojklik na `Spusti Trener.bat` — naštartuje lokálny server (očakáva Python v `C:\Python315\python.exe`) a otvorí Edge v app režime bez adresného riadku. Okno je 440×956 (iPhone 17 Pro Max rozmer).

Na telefóne: otvor URL a zvoľ **Pridať na plochu** (iOS Safari: Zdieľať → Pridať na plochu). Appka potom funguje offline.

## iPhone (PWA)

1. Otvor adresu v **Safari** na iPhone (musí byť HTTPS, napr. `https://cemar86.github.io/Trener/`).
2. **Zdieľať → Pridať na plochu** → *Pridať*. Appka sa spustí na celú obrazovku bez adresného riadku (standalone), s vlastnou splash obrazovkou a ikonou.
3. Funguje aj **offline** (service worker si pri prvom načítaní stiahne celý shell).

Čo je pre iOS pripravené:
- `viewport-fit=cover` + `env(safe-area-inset-*)` (obsah pod Dynamic Island / home indikátorom sa neprekrýva), `apple-mobile-web-app-status-bar-style=black-translucent` (tmavý gradient pod stavovým riadkom); `<meta name="viewport" ... viewport-fit=cover>`, `theme-color #0b222d` a Apple PWA tagy; `html`/`body` má `min-height:100dvh` a gradient priamo na sebe, takže žiadne čierne pásmo; `#app` je plná obrazovka.
- `apple-touch-icon` 180 px a **11 splash obrazoviek** (`apple-touch-startup-image`, 320–440 pt, @2x/@3x, generované cez `scripts/make-splash.py`), vrátane **440×956 / 1320×2868 @3x** pre iPhone 17 Pro Max / 16 Pro Max. Ak je appka už na plochu, pre nový SW/splash ju treba update/re-add.
- Vstupy majú 16 px (Safari pri fokuse nezoomuje), tlačidlá `touch-action: manipulation` (žiadne oneskorenie / dvojklik-zoom).
- Zvuk a hlas (sk-SK) sa „odemknú" prvým dotykom (`T.unlockMedia`), takže časovač pípa aj hovorí aj po uzamknutí obrazovky a návrate.
- iOS nemá `navigator.vibrate` → namiesto vibrácií blikne rám obrazovky (vizuálna haptika).
- Clean `display: standalone`, `orientation: portrait`, `id: ./`, `display_override`.

Obmedzenia iOS PWA: Apple Health / HealthKit sa nedá čítať priamo z webu — použi import JSON/CSV cez iOS Skratku (`docs/HEALTH_IMPORT.md`); Apple Watch dáta sa do appky dostanú rovnako cez ten súbor. Notifikácie na pozadí (Web Push) appka nepoužíva.

## Čo obsahuje

| Modul | Funkcie |
|---|---|
| **Dnes** (domov) | pozdrav, veľké hodiny, pripravenosť s bodkovaným metrom, mriežka modulov, dnešný/najbližší tréning s ovládaním; obsah plošný na celú šírku (bez pevných max-width) |
| **Vysúvacie menu kolečko** (spodný grip, swipe nahor) | schované pod obrazovkou; swipe nahor na gripu ho vysúva do framelessného panelu s kruhovými glassmorfickými tlačidlami (Návyky, Kalendár, Zdravie, Nastavenia) s bielymi line SVG ikonami a podpismi; horizontálny scroll-snap karusel; aktivne v strede (scale 1.15, modrý glow, bold biely label); ďalšie sa podľa vzdialenosti zmenšujú na 0.85 a zmiernia na 0.60, aujú po dotted arc; swipe down, tap na grip alebo tap na prázdne miesto zavrie; tap na okrúhle preklopí do stredu, tap na aktívne naviguje a zavrie; pri otvorení sa vráti na aktuálnu rutu; grip pásmo celú šírku, `bottom: env(safe-area-inset-bottom)`, výška 64 px; track `bottom: calc(64px + env(safe-area-inset-bottom))`, panel 220 px |
| **Izometria** | knižnica cvikov (pridať/upraviť/zmazať/zoradiť), parametre výdrž/série/pauza/oddych/RPE, prehrávač s 5 s prípravou, zvukom, hlasom (sk-SK) a vibráciami (upozornenie každých 15 s, posledných 5 s), skoré ukončenie série / +15 s, RPE po cviku, história s rekordmi |
| **Bežiaci pás** | živý časovač, rýchlosť a sklon, šablóny (regeneračná chôdza 45 min @ 7 km/h, chôdza do kopca…), výpočet vzdialenosti, kalórií (MET) a záťaže, história s úpravou a mazaním |
| **Beh** | 3 adaptívne plány (Cooper 8 týž., 5 km 8 týž., polmaratón 12 týž. s deloadmi a taperom), týždňový prehľad, zápis výsledku, presun, náhrada (chôdza na páse / regenerácia / voľno), úprava tréningu, testy (12 min, 5 km) a automatický prepočet tempa (p12/p5k/intervaly/prah/polmaratón/ľahko/dlhý) + predikcie a VO2max |
| **Návyky** | denné aj počítané návyky, série (streak) a rekordy, úspešnosť 7/30/365 dní, 8-týždňová heatmapa, korelácia s pripravenosťou |
| **Kalendár** | mesiac + vybraný deň, zjednotenie izometrie, bežeckého plánu, míľnika pretekov a manuálnych udalostí, stav (plánované/splnené/vynechané), poznámky, presun |
| **Zdravie** | denné meranie, import JSON/CSV z Apple Health, Readiness gauge, ACWR, trendy (pripravenosť, HRV & tep, spánok, VO2max, hmotnosť), korelácie, export CSV, ukážkové dáta |
| **AI tréner** | BYOK (OpenAI, Anthropic, Gemini, OpenRouter, Ollama, LM Studio, vlastný endpoint), šifrovaný kľúč, kontext všetkých dát, 6 nástrojov s potvrdením zmien, história chatu |
| **Nastavenia** | profil a tepové zóny, rozvrh izometrie, zvuk/hlas/haptika, automatické schvaľovanie AI, záloha JSON (export/import), CSV exporty, ukážkové dáta, vymazanie všetkého |

## Dáta a zálohy

- Všetko sa ukladá lokálne v prehliadači (`localStorage`, kľúč `trener.state.v1`).
- **Nastavenia → Export zálohy (JSON)** vytvorí kompletnú zálohu; **Import zálohy** ju obnoví.
- CSV exporty: zdravie, izometria, behy, pás, návyky.
- Ukážkové dáta (45 dní) sa dajú načítať v Zdraví alebo v Nastaveniach; „Vymazať všetko“ vráti appku do čistého stavu.

## AI tréner (BYOK)

1. **AI tréner → Nastaviť AI providera** (alebo Nastavenia → AI tréner).
2. Vyber poskytovateľa, vlož API kľúč a model (tlačidlo **Načítať modely** ponúkne zoznam z endpointu), prípadne vlastnú Base URL.
3. Kľúč sa uloží šifrovane (AES-GCM, neextrahovateľný kľúč v IndexedDB) len v tomto zariadení.
4. Píš po slovensky, napr. *„Uprav môj plán podľa HRV“, „Pridaj cvik Plank na 60 s“, „Zapíš 45 min chôdze 7 km/h“, „Porovnaj HRV a výdrž za 30 dní“*. Zmeny sa zobrazia ako karta **Povoliť / Zamietnuť**.
5. Lokálne modely (Ollama / LM Studio) musia povoliť CORS pre túto stránku (napr. `OLLAMA_ORIGINS=*`).

## Dokumentácia

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) – architektúra, dátový model (aj SQL ekvivalent a mapovanie na SwiftData/HealthKit), výpočty, AI vrstva.
- [`docs/AI_TOOLS.md`](docs/AI_TOOLS.md) – JSON Schemy všetkých 6 nástrojov pre function calling (generované z `js/tools.js`).
- [`docs/SYSTEM_PROMPT.md`](docs/SYSTEM_PROMPT.md) – systémový prompt AI trénera (osobnosť, metodika, pravidlá).
- [`docs/HEALTH_IMPORT.md`](docs/HEALTH_IMPORT.md) – formát JSON/CSV a návod na iOS Skratku pre Apple Health.

## Vývoj

```bash
node --check js/*.js sw.js          # syntax
node scripts/gen-docs.js            # obnoví docs/AI_TOOLS.md a docs/SYSTEM_PROMPT.md
# vydanie: zvýš CACHE v sw.js (trener-vN) a ?v=N v index.html, commit + push
```

## Licencia

MIT