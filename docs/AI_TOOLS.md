# AI nástroje (Function Calling) – JSON Schema

> Tento súbor je generovaný zo `js/tools.js` príkazom `node scripts/gen-docs.js`. Neupravuj ho ručne.

Aplikácia definuje **6 nástrojov**, ktorými AI tréner číta a mení stav všetkých modulov. Rovnaké schémy sa posielajú providerom v natívnom formáte: OpenAI/OpenRouter `tools[].function`, Anthropic `tools[].input_schema`, Gemini `tools[].functionDeclarations[].parameters`.

## Ako to funguje

1. Model dostane systémový prompt + skomprimovaný kontext (`T.buildContext()`) a zoznam nástrojov.
2. Pri požiadavke na zmenu vráti `tool_calls` / `tool_use` / `functionCall`. Agentný loop (`js/ai.js`) ho spracuje.
3. Akcie v zozname „vyžaduje potvrdenie“ sa zobrazia ako karta **Povoliť / Zamietnuť** (pokiaľ používateľ v Nastaveniach nezapne automatické schvaľovanie). Ostatné akcie sa vykonajú hneď.
4. Výsledok (`{ok, summary, data}`) sa vloží ako `tool` správa a model pokračuje, kým nedá finálnu odpoveď (max 8 kôl).

## Akcie vyžadujúce potvrdenie

- `manage_isometric_workout:delete_exercise`
- `manage_isometric_workout:update_exercise`
- `manage_running_plan:reset_plan`
- `manage_running_plan:replace_session`
- `manage_running_plan:move_session`
- `manage_running_plan:update_session`
- `manage_calendar:delete`
- `manage_habits:delete`

## Prehľad nástrojov

| Nástroj | Popis |
|---|---|
| `manage_isometric_workout` | Spravuje izometrické cviky v knižnici: vytvorí nový cvik, upraví parametre existujúceho (výdrž, série, pauza, oddych, RPE, názov, skupina, poznámka), zmaže cvik alebo zmení poradie cvikov v okruhu. Použi, keď používateľ chce pridať/upraviť/zmazať izometrický cvik alebo zostaviť okruh. |
| `manage_running_plan` | Upravuje bežecké plány (12-minútový beh / Cooper, 5 km, polmaratón): vyberie aktívny plán, nastaví dátum pretekov alebo štart plánu, upraví/move/nahradí konkrétny tréning v týždni, zapíše výsledok testu a prepočíta cieľové tempa, alebo resetuje plán. Použi pri akýchkoľvek zmenách bežeckého plánu vrátane regulačných úprav podľa HRV/pripravenosti. |
| `log_treadmill_or_workout` | Zapíše odcvičený tréning: chôdzu na bežiacom páse, bežecký tréning (voliteľne naviazaný na plán), izometrickú sériu alebo 12-minútový test. Vypočíta vzdialenosť, kalórie, tempo a záťaž. Použi vždy, keď používateľ nahlási, že niečo odcvičil alebo chce doplniť záznam. |
| `manage_calendar` | Spravuje položky plánovacieho kalendára: pridá udalosť, upraví ju, presunie na iný dátum, zmaže alebo zmení stav (splnené/vynechané) a poznámku. Použi na manuálne udalosti; tréningy z plánov presúvaj cez manage_running_plan. |
| `manage_habits` | Spravuje návyky: vytvorí nový návyk, upraví názov/cieľ, zmaže ho, odškrtne alebo zruší splnenie na daný deň, prípadne nastaví počítaný návyk (napr. poháre vody). Použi na akékoľvek zmeny v Habit Trackeri. |
| `query_health_and_stats` | Vráti vypočítané štatistiky a analytiku z aplikácie za zadané obdobie: pripravenosť, ACWR, HRV, kľudový tep, spánok, VO2max, hmotnosť, izometriu, behy, návyky, plán, kalendár, záťaž, korelácie alebo súhrn všetkého. Použi pred každou analytickou odpoveďou. |

## Schémy

### `manage_isometric_workout`

Spravuje izometrické cviky v knižnici: vytvorí nový cvik, upraví parametre existujúceho (výdrž, série, pauza, oddych, RPE, názov, skupina, poznámka), zmaže cvik alebo zmení poradie cvikov v okruhu. Použi, keď používateľ chce pridať/upraviť/zmazať izometrický cvik alebo zostaviť okruh.

```json
{
  "name": "manage_isometric_workout",
  "description": "Spravuje izometrické cviky v knižnici: vytvorí nový cvik, upraví parametre existujúceho (výdrž, série, pauza, oddych, RPE, názov, skupina, poznámka), zmaže cvik alebo zmení poradie cvikov v okruhu. Použi, keď používateľ chce pridať/upraviť/zmazať izometrický cvik alebo zostaviť okruh.",
  "parameters": {
    "type": "object",
    "properties": {
      "action": {
        "type": "string",
        "description": "Operácia.",
        "enum": [
          "create_exercise",
          "update_exercise",
          "delete_exercise",
          "reorder_exercises"
        ]
      },
      "id": {
        "type": "string",
        "description": "ID cviku (povinné pre update_exercise a delete_exercise; alternatívne použi exerciseName)."
      },
      "exerciseName": {
        "type": "string",
        "description": "Názov existujúceho cviku, ak nepoznáš ID (napr. \"Wall Sit\")."
      },
      "exercise": {
        "type": "object",
        "description": "Údaje cviku. Pre create_exercise je povinný názov.",
        "properties": {
          "name": {
            "type": "string",
            "description": "Názov cviku, napr. \"Wall Sit (90° drep o stenu)\"."
          },
          "group": {
            "type": "string",
            "description": "Cieľová svalová skupina."
          },
          "note": {
            "type": "string",
            "description": "Poznámka k technike a dýchaniu."
          },
          "holdSec": {
            "type": "integer",
            "description": "Čas výdrže jednej série v sekundách (10–180)."
          },
          "sets": {
            "type": "integer",
            "description": "Počet sérií (1–10)."
          },
          "pauseSec": {
            "type": "integer",
            "description": "Pauza medzi sériami v sekundách."
          },
          "restSec": {
            "type": "integer",
            "description": "Oddych medzi cvikmi v sekundách."
          },
          "rpe": {
            "type": "integer",
            "description": "Cieľové RPE 1–10."
          }
        }
      },
      "order": {
        "type": "array",
        "items": {
          "type": "string"
        },
        "description": "Pre reorder_exercises: nové poradie – zoznam ID alebo názvov cvikov (môže byť aj neúplný, chýbajúce sa pridajú na koniec)."
      }
    },
    "required": [
      "action"
    ]
  }
}
```

### `manage_running_plan`

Upravuje bežecké plány (12-minútový beh / Cooper, 5 km, polmaratón): vyberie aktívny plán, nastaví dátum pretekov alebo štart plánu, upraví/move/nahradí konkrétny tréning v týždni, zapíše výsledok testu a prepočíta cieľové tempa, alebo resetuje plán. Použi pri akýchkoľvek zmenách bežeckého plánu vrátane regulačných úprav podľa HRV/pripravenosti.

```json
{
  "name": "manage_running_plan",
  "description": "Upravuje bežecké plány (12-minútový beh / Cooper, 5 km, polmaratón): vyberie aktívny plán, nastaví dátum pretekov alebo štart plánu, upraví/move/nahradí konkrétny tréning v týždni, zapíše výsledok testu a prepočíta cieľové tempa, alebo resetuje plán. Použi pri akýchkoľvek zmenách bežeckého plánu vrátane regulačných úprav podľa HRV/pripravenosti.",
  "parameters": {
    "type": "object",
    "properties": {
      "action": {
        "type": "string",
        "description": "Operácia.",
        "enum": [
          "set_active_plan",
          "set_race_date",
          "set_start_date",
          "update_session",
          "move_session",
          "replace_session",
          "set_test_result",
          "reset_plan"
        ]
      },
      "plan": {
        "type": "string",
        "description": "Plán: cooper (12 min), 5k, half (polmaratón)."
      },
      "week": {
        "type": "integer",
        "description": "Týždeň plánu (1–12), podľa aktuálneho plánu."
      },
      "day": {
        "type": "integer",
        "description": "Deň v týždni: 0 = pondelok, 1 = utorok, … 6 = nedeľa."
      },
      "toWeek": {
        "type": "integer",
        "description": "Pre move_session: cieľový týždeň."
      },
      "toDay": {
        "type": "integer",
        "description": "Pre move_session: cieľový deň (0–6)."
      },
      "date": {
        "type": "string",
        "description": "Dátum YYYY-MM-DD (race_date, test, start_date, prípadne presun)."
      },
      "title": {
        "type": "string",
        "description": "Nový názov tréningu (pre update_session / replace_session)."
      },
      "detail": {
        "type": "string",
        "description": "Nový popis tréningu (pre update_session / replace_session)."
      },
      "sessionType": {
        "type": "string",
        "description": "Typ tréningu: interval, tempo, fartlek, easy, long, test, recovery, rest, cross."
      },
      "paceKey": {
        "type": "string",
        "description": "Kľúč cieľového tempa: p12, p5k, pI (intervaly), pT (prah), pH (polmaratón), pE (ľahko), pL (dlhý)."
      },
      "distanceKm": {
        "type": "number",
        "description": "Cieľová vzdialenosť tréningu v km."
      },
      "durationMin": {
        "type": "integer",
        "description": "Cieľové trvanie tréningu v minútach."
      },
      "testKind": {
        "type": "string",
        "description": "Pre set_test_result: cooper12 (12-minútový test) alebo run5k (test na 5 km)."
      },
      "durationSec": {
        "type": "integer",
        "description": "Pre set_test_result / run5k: dosiahnutý čas v sekundách."
      },
      "speedKmh": {
        "type": "number",
        "description": "Pre replace_session typu treadmill: rýchlosť pásu v km/h."
      },
      "inclinePct": {
        "type": "number",
        "description": "Pre replace_session typu treadmill: sklon pásu v %."
      },
      "minutes": {
        "type": "integer",
        "description": "Pre replace_session typu treadmill: trvanie chôdze v minútach."
      }
    },
    "required": [
      "action"
    ]
  }
}
```

### `log_treadmill_or_workout`

Zapíše odcvičený tréning: chôdzu na bežiacom páse, bežecký tréning (voliteľne naviazaný na plán), izometrickú sériu alebo 12-minútový test. Vypočíta vzdialenosť, kalórie, tempo a záťaž. Použi vždy, keď používateľ nahlási, že niečo odcvičil alebo chce doplniť záznam.

```json
{
  "name": "log_treadmill_or_workout",
  "description": "Zapíše odcvičený tréning: chôdzu na bežiacom páse, bežecký tréning (voliteľne naviazaný na plán), izometrickú sériu alebo 12-minútový test. Vypočíta vzdialenosť, kalórie, tempo a záťaž. Použi vždy, keď používateľ nahlási, že niečo odcvičil alebo chce doplniť záznam.",
  "parameters": {
    "type": "object",
    "properties": {
      "kind": {
        "type": "string",
        "description": "Druh záznamu: treadmill (pás), run (beh), isometric (izometrická séria), cooper_test (12-min test)."
      },
      "date": {
        "type": "string",
        "description": "Dátum YYYY-MM-DD; predvolene dnes."
      },
      "durationMin": {
        "type": "integer",
        "description": "Trvanie v minútach (pre beh aj pás; pre izometriu použi holdSec)."
      },
      "durationSec": {
        "type": "integer",
        "description": "Doplňujúce sekundy trvania (0–59) alebo celkový čas behu v sekundách pri behu."
      },
      "speedKmh": {
        "type": "number",
        "description": "Rýchlosť pásu v km/h (pre treadmill)."
      },
      "inclinePct": {
        "type": "number",
        "description": "Sklon pásu v % (pre treadmill)."
      },
      "distanceKm": {
        "type": "number",
        "description": "Vzdialenosť v km (pre run / cooper_test; pri páse sa dopočíta)."
      },
      "kcal": {
        "type": "integer",
        "description": "Spálené kalórie (ak ich používateľ pozná; inak dopočítaj)."
      },
      "avgHr": {
        "type": "integer",
        "description": "Priemerný tep v bpm."
      },
      "maxHr": {
        "type": "integer",
        "description": "Maximálny tep v bpm."
      },
      "rpe": {
        "type": "integer",
        "description": "Pocitová náročnosť 1–10."
      },
      "cadence": {
        "type": "integer",
        "description": "Kadencia v krokoch za minútu (pre beh)."
      },
      "elevationM": {
        "type": "integer",
        "description": "Prevýšenie v metroch (pre beh)."
      },
      "exerciseName": {
        "type": "string",
        "description": "Názov cviku alebo ID pre isometric."
      },
      "holdSec": {
        "type": "integer",
        "description": "Dosiahnutý čas výdrže v sekundách (pre isometric)."
      },
      "sets": {
        "type": "integer",
        "description": "Počet sérií (pre isometric)."
      },
      "note": {
        "type": "string",
        "description": "Poznámka k tréningu / pocitom."
      },
      "plan": {
        "type": "string",
        "description": "Pre run: plán, ku ktorému beh patrí (cooper, 5k, half)."
      },
      "week": {
        "type": "integer",
        "description": "Pre run: týždeň plánu."
      },
      "day": {
        "type": "integer",
        "description": "Pre run: deň plánu (0–6). Ak je uvedený, tréning sa označí ako splnený."
      }
    },
    "required": [
      "kind"
    ]
  }
}
```

### `manage_calendar`

Spravuje položky plánovacieho kalendára: pridá udalosť, upraví ju, presunie na iný dátum, zmaže alebo zmení stav (splnené/vynechané) a poznámku. Použi na manuálne udalosti; tréningy z plánov presúvaj cez manage_running_plan.

```json
{
  "name": "manage_calendar",
  "description": "Spravuje položky plánovacieho kalendára: pridá udalosť, upraví ju, presunie na iný dátum, zmaže alebo zmení stav (splnené/vynechané) a poznámku. Použi na manuálne udalosti; tréningy z plánov presúvaj cez manage_running_plan.",
  "parameters": {
    "type": "object",
    "properties": {
      "action": {
        "type": "string",
        "description": "Operácia: add, update, move, delete, set_status."
      },
      "id": {
        "type": "string",
        "description": "ID udalosti (povinné pre update/move/delete/set_status)."
      },
      "date": {
        "type": "string",
        "description": "Dátum udalosti YYYY-MM-DD (pre add; pre move cieľový dátum)."
      },
      "time": {
        "type": "string",
        "description": "Čas udalosti HH:MM (nepovinné)."
      },
      "title": {
        "type": "string",
        "description": "Názov udalosti."
      },
      "module": {
        "type": "string",
        "description": "Modul: iso, treadmill, run, test, race, other."
      },
      "status": {
        "type": "string",
        "description": "Stav: planned, done, skipped."
      },
      "note": {
        "type": "string",
        "description": "Poznámka (napr. únava, pocit)."
      }
    },
    "required": [
      "action"
    ]
  }
}
```

### `manage_habits`

Spravuje návyky: vytvorí nový návyk, upraví názov/cieľ, zmaže ho, odškrtne alebo zruší splnenie na daný deň, prípadne nastaví počítaný návyk (napr. poháre vody). Použi na akékoľvek zmeny v Habit Trackeri.

```json
{
  "name": "manage_habits",
  "description": "Spravuje návyky: vytvorí nový návyk, upraví názov/cieľ, zmaže ho, odškrtne alebo zruší splnenie na daný deň, prípadne nastaví počítaný návyk (napr. poháre vody). Použi na akékoľvek zmeny v Habit Trackeri.",
  "parameters": {
    "type": "object",
    "properties": {
      "action": {
        "type": "string",
        "description": "Operácia: create, update, delete, check, uncheck, set_count."
      },
      "id": {
        "type": "string",
        "description": "ID návyku (alebo použi name)."
      },
      "name": {
        "type": "string",
        "description": "Názov návyku."
      },
      "icon": {
        "type": "string",
        "description": "Emoji ikona návyku."
      },
      "type": {
        "type": "string",
        "description": "Typ: bool (áno/nie) alebo count (počet)."
      },
      "target": {
        "type": "integer",
        "description": "Cieľ pre count typ (napr. 8 pohárov) alebo 1 pre bool."
      },
      "unit": {
        "type": "string",
        "description": "Jednotka pre count (napr. \"pohárov\", \"minút\")."
      },
      "date": {
        "type": "string",
        "description": "Deň YYYY-MM-DD, predvolene dnes."
      },
      "value": {
        "type": "integer",
        "description": "Hodnota pre set_count (počet splnených jednotiek)."
      }
    },
    "required": [
      "action"
    ]
  }
}
```

### `query_health_and_stats`

Vráti vypočítané štatistiky a analytiku z aplikácie za zadané obdobie: pripravenosť, ACWR, HRV, kľudový tep, spánok, VO2max, hmotnosť, izometriu, behy, návyky, plán, kalendár, záťaž, korelácie alebo súhrn všetkého. Použi pred každou analytickou odpoveďou.

```json
{
  "name": "query_health_and_stats",
  "description": "Vráti vypočítané štatistiky a analytiku z aplikácie za zadané obdobie: pripravenosť, ACWR, HRV, kľudový tep, spánok, VO2max, hmotnosť, izometriu, behy, návyky, plán, kalendár, záťaž, korelácie alebo súhrn všetkého. Použi pred každou analytickou odpoveďou.",
  "parameters": {
    "type": "object",
    "properties": {
      "metric": {
        "type": "string",
        "description": "Metrika: overview, readiness, acwr, hrv, rhr, sleep, vo2max, weight, iso, running, habits, plan, calendar, workload, correlation."
      },
      "from": {
        "type": "string",
        "description": "Začiatok obdobia YYYY-MM-DD (predvolene pred 30 dňami)."
      },
      "to": {
        "type": "string",
        "description": "Koniec obdobia YYYY-MM-DD (predvolene dnes)."
      },
      "habitId": {
        "type": "string",
        "description": "Pre correlation: ID alebo názov konkrétneho návyku."
      },
      "plan": {
        "type": "string",
        "description": "Pre running/plan: cooper, 5k alebo half (predvolene aktívny)."
      }
    },
    "required": [
      "metric"
    ]
  }
}
```

