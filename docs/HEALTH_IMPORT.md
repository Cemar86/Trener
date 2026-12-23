# Import zdravotných dát z Apple Watch / Apple Health

PWA nemá prístup k HealthKit. Dáta z iPhonu a Apple Watch preto dostaneš do Trénera cez súbor, ktorý vytvorí **iOS Skratka (Shortcuts)**. Podporované sú **JSON** aj **CSV**; rovnaký deň sa pri importe prepíše novými hodnotami (ostatné dni zostanú).

## Formát JSON

Pole objektov, každý objekt = jeden deň. Jediné povinné pole je `date` (`YYYY-MM-DD`), všetky ostatné sú voliteľné čísla:

```json
[
  {
    "date": "2026-12-23",
    "hrv": 52, "rhr": 55,
    "sleepH": 7.4, "deep": 1.3, "rem": 1.6, "light": 4.3, "awake": 0.2,
    "vo2max": 45.1, "weight": 82.0, "resp": 14.1, "spo2": 97,
    "hrr1": 28, "hrr2": 42, "steps": 9200, "activeKcal": 640, "basalKcal": 1750
  }
]
```

Alternatívne tvary, ktoré import rozpozná:

```json
{ "days": [ { "date": "2026-12-23", "hrv": 52 } ] }
```
```json
{ "2026-12-23": { "hrv": 52, "rhr": 55, "sleep": 7.4 } }
```

## Formát CSV

Hlavička s názvami stĺpcov (oddelenie `,` alebo `;`), prvý stĺpec `date`:

```csv
date,hrv,rhr,sleepH,deep,rem,light,awake,vo2max,weight,resp,spo2,hrr1,hrr2,steps,activeKcal,basalKcal
2026-12-23,52,55,7.4,1.3,1.6,4.3,0.2,45.1,82.0,14.1,97,28,42,9200,640,1750
```

Uznávané aliasy stĺpcov: `datum → date`, `hrvms → hrv`, `restinghr → rhr`, `sleep → sleepH`, `spánok → sleepH`, `vo2 → vo2max`, `hmotnosť → weight`, `steps → kroky`, `active → activeKcal`, `basal → basalKcal`.

**Poznámka k spánku:** ak vyplníš `deep`, `rem` a `light` bez `sleepH`, celkový čas spánku sa dopočíta ako ich súčet. `awake` sa do `sleepH` nepočíta.

## Ako získať dáta (iOS Skratka)

1. **Skratky → Nová skratka** a pridaj akcie:
   - *Nájsť zdravotné vzorky* (`Find Health Samples`) pre každú metriku:
     - `heartRateVariabilitySDNN` – typ *Priemer*, časový rozsah *Dnes* → číslo pre `hrv`
     - `restingHeartRate` – *Posledná* hodnota → `rhr`
     - `sleepAnalysis` – *Dnes* (všetky fázy) → suma trvania podľa kategórií („Core“ = `light`, „Deep“ = `deep`, „REM“ = `rem`, „Awake“ = `awake`)
     - `vo2Max` – *Posledná* → `vo2max`
     - `bodyMass` – *Posledná* → `weight`
     - `respiratoryRate` – *Priemer* → `resp`
     - `oxygenSaturation` – *Priemer* → `spo2`
     - `stepCount` – *Súčet* → `steps`
     - `activeEnergyBurned`, `basalEnergyBurned` – *Súčet* → `activeKcal`, `basalKcal`
   - *Text* (Dictionary / JSON) – zostav jeden objekt `{"date": "…", "hrv": …, …}` (dátum cez *Formátovať dátum* → `RRRR-MM-DD`).
   - *Uložiť súbor* – `trener-health.json` do iCloud Drive / Na mojom iPhone.
2. Skratku spusti denne (alebo cez Automatizáciu „Denná komunikácia / Čas dňa“ o 7:00). Súbor sa prepíše aktuálnymi hodnotami.
3. V Trénerovi: **Zdravie → Import JSON / CSV** a vyber súbor. Hotovo — Readiness, ACWR a grafy sa prepočítajú.

> Alternatíva: importuj CSV, ktoré z Health exportuje iná appka (Health Auto Export, HealthSave a pod.).

## Čo sa s dátami počíta

- **Readiness 0–100** – HRV (35 %), kľudový tep (20 %), spánok (30 %), záťaž/ACWR (15 %).
- **ACWR** – akútna 7-dňová záťaž / priemerná 28-dňová týždenná záťaž; mapuje sa z izometrie, pásu aj behov.
- **Trendy** – pripravenosť, HRV a kľudový tep, spánok, VO2max, hmotnosť; korelácie spánku/HRV s pripravenosťou a výdržou v izometrii.

## Súkromie

Súbor sa spracuje výhradne v prehliadači (FileReader → localStorage) a nikam sa neposiela. Rovnako sa dajú dáta kedykoľvek exportovať cez **Zdravie → Export zdravia** alebo **Nastavenia → Export zálohy**.
