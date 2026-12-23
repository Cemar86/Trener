/* Definície AI nástrojov (Function Calling) – jediný zdroj pravdy pre appku aj dokumentáciu.
   Formát je nezávislý od providera; adaptéry v ai.js ho mapujú na OpenAI / Anthropic / Gemini. */
(function (root) {
  const S = (d) => ({ type: 'string', description: d });
  const N = (d) => ({ type: 'number', description: d });
  const I = (d) => ({ type: 'integer', description: d });

  const TRAINER_TOOLS_RAW = [
    {
      name: 'manage_isometric_workout',
      description: 'Spravuje izometrické cviky v knižnici: vytvorí nový cvik, upraví parametre existujúceho (výdrž, série, pauza, oddych, RPE, názov, skupina, poznámka), zmaže cvik alebo zmení poradie cvikov v okruhu. Použi, keď používateľ chce pridať/upraviť/zmazať izometrický cvik alebo zostaviť okruh.',
      parameters: {
        type: 'object',
        properties: {
          action: S('Operácia.'),
          id: S('ID cviku (povinné pre update_exercise a delete_exercise; alternatívne použi exerciseName).'),
          exerciseName: S('Názov existujúceho cviku, ak nepoznáš ID (napr. "Wall Sit").'),
          exercise: {
            type: 'object',
            description: 'Údaje cviku. Pre create_exercise je povinný názov.',
            properties: {
              name: S('Názov cviku, napr. "Wall Sit (90° drep o stenu)".'),
              group: S('Cieľová svalová skupina.'),
              note: S('Poznámka k technike a dýchaniu.'),
              holdSec: I('Čas výdrže jednej série v sekundách (10–180).'),
              sets: I('Počet sérií (1–10).'),
              pauseSec: I('Pauza medzi sériami v sekundách.'),
              restSec: I('Oddych medzi cvikmi v sekundách.'),
              rpe: I('Cieľové RPE 1–10.')
            }
          },
          order: {
            type: 'array', items: { type: 'string' },
            description: 'Pre reorder_exercises: nové poradie – zoznam ID alebo názvov cvikov (môže byť aj neúplný, chýbajúce sa pridajú na koniec).'
          }
        },
        required: ['action'],
        enum_hint: { action: ['create_exercise', 'update_exercise', 'delete_exercise', 'reorder_exercises'] }
      }
    },
    {
      name: 'manage_running_plan',
      description: 'Upravuje bežecké plány (12-minútový beh / Cooper, 5 km, polmaratón): vyberie aktívny plán, nastaví dátum pretekov alebo štart plánu, upraví/move/nahradí konkrétny tréning v týždni, zapíše výsledok testu a prepočíta cieľové tempa, alebo resetuje plán. Použi pri akýchkoľvek zmenách bežeckého plánu vrátane regulačných úprav podľa HRV/pripravenosti.',
      parameters: {
        type: 'object',
        properties: {
          action: S('Operácia.'),
          plan: { type: 'string', description: 'Plán: cooper (12 min), 5k, half (polmaratón).' },
          week: I('Týždeň plánu (1–12), podľa aktuálneho plánu.'),
          day: I('Deň v týždni: 0 = pondelok, 1 = utorok, … 6 = nedeľa.'),
          toWeek: I('Pre move_session: cieľový týždeň.'),
          toDay: I('Pre move_session: cieľový deň (0–6).'),
          date: S('Dátum YYYY-MM-DD (race_date, test, start_date, prípadne presun).'),
          title: S('Nový názov tréningu (pre update_session / replace_session).'),
          detail: S('Nový popis tréningu (pre update_session / replace_session).'),
          sessionType: S('Typ tréningu: interval, tempo, fartlek, easy, long, test, recovery, rest, cross.'),
          paceKey: S('Kľúč cieľového tempa: p12, p5k, pI (intervaly), pT (prah), pH (polmaratón), pE (ľahko), pL (dlhý).'),
          distanceKm: N('Cieľová vzdialenosť tréningu v km.'),
          durationMin: I('Cieľové trvanie tréningu v minútach.'),
          testKind: S('Pre set_test_result: cooper12 (12-minútový test) alebo run5k (test na 5 km).'),
          durationSec: I('Pre set_test_result / run5k: dosiahnutý čas v sekundách.'),
          speedKmh: N('Pre replace_session typu treadmill: rýchlosť pásu v km/h.'),
          inclinePct: N('Pre replace_session typu treadmill: sklon pásu v %.'),
          minutes: I('Pre replace_session typu treadmill: trvanie chôdze v minútach.')
        },
        required: ['action'],
        enum_hint: { action: ['set_active_plan', 'set_race_date', 'set_start_date', 'update_session', 'move_session', 'replace_session', 'set_test_result', 'reset_plan'] }
      }
    },
    {
      name: 'log_treadmill_or_workout',
      description: 'Zapíše odcvičený tréning: chôdzu na bežiacom páse, bežecký tréning (voliteľne naviazaný na plán), izometrickú sériu alebo 12-minútový test. Vypočíta vzdialenosť, kalórie, tempo a záťaž. Použi vždy, keď používateľ nahlási, že niečo odcvičil alebo chce doplniť záznam.',
      parameters: {
        type: 'object',
        properties: {
          kind: S('Druh záznamu: treadmill (pás), run (beh), isometric (izometrická séria), cooper_test (12-min test).'),
          date: S('Dátum YYYY-MM-DD; predvolene dnes.'),
          durationMin: I('Trvanie v minútach (pre beh aj pás; pre izometriu použi holdSec).'),
          durationSec: I('Doplňujúce sekundy trvania (0–59) alebo celkový čas behu v sekundách pri behu.'),
          speedKmh: N('Rýchlosť pásu v km/h (pre treadmill).'),
          inclinePct: N('Sklon pásu v % (pre treadmill).'),
          distanceKm: N('Vzdialenosť v km (pre run / cooper_test; pri páse sa dopočíta).'),
          kcal: I('Spálené kalórie (ak ich používateľ pozná; inak dopočítaj).'),
          avgHr: I('Priemerný tep v bpm.'),
          maxHr: I('Maximálny tep v bpm.'),
          rpe: I('Pocitová náročnosť 1–10.'),
          cadence: I('Kadencia v krokoch za minútu (pre beh).'),
          elevationM: I('Prevýšenie v metroch (pre beh).'),
          exerciseName: S('Názov cviku alebo ID pre isometric.'),
          holdSec: I('Dosiahnutý čas výdrže v sekundách (pre isometric).'),
          sets: I('Počet sérií (pre isometric).'),
          note: S('Poznámka k tréningu / pocitom.'),
          plan: S('Pre run: plán, ku ktorému beh patrí (cooper, 5k, half).'),
          week: I('Pre run: týždeň plánu.'),
          day: I('Pre run: deň plánu (0–6). Ak je uvedený, tréning sa označí ako splnený.')
        },
        required: ['kind']
      }
    },
    {
      name: 'manage_calendar',
      description: 'Spravuje položky plánovacieho kalendára: pridá udalosť, upraví ju, presunie na iný dátum, zmaže alebo zmení stav (splnené/vynechané) a poznámku. Použi na manuálne udalosti; tréningy z plánov presúvaj cez manage_running_plan.',
      parameters: {
        type: 'object',
        properties: {
          action: S('Operácia: add, update, move, delete, set_status.'),
          id: S('ID udalosti (povinné pre update/move/delete/set_status).'),
          date: S('Dátum udalosti YYYY-MM-DD (pre add; pre move cieľový dátum).'),
          time: S('Čas udalosti HH:MM (nepovinné).'),
          title: S('Názov udalosti.'),
          module: S('Modul: iso, treadmill, run, test, race, other.'),
          status: S('Stav: planned, done, skipped.'),
          note: S('Poznámka (napr. únava, pocit).')
        },
        required: ['action']
      }
    },
    {
      name: 'manage_habits',
      description: 'Spravuje návyky: vytvorí nový návyk, upraví názov/cieľ, zmaže ho, odškrtne alebo zruší splnenie na daný deň, prípadne nastaví počítaný návyk (napr. poháre vody). Použi na akékoľvek zmeny v Habit Trackeri.',
      parameters: {
        type: 'object',
        properties: {
          action: S('Operácia: create, update, delete, check, uncheck, set_count.'),
          id: S('ID návyku (alebo použi name).'),
          name: S('Názov návyku.'),
          icon: S('Emoji ikona návyku.'),
          type: S('Typ: bool (áno/nie) alebo count (počet).'),
          target: I('Cieľ pre count typ (napr. 8 pohárov) alebo 1 pre bool.'),
          unit: S('Jednotka pre count (napr. "pohárov", "minút").'),
          date: S('Deň YYYY-MM-DD, predvolene dnes.'),
          value: I('Hodnota pre set_count (počet splnených jednotiek).')
        },
        required: ['action']
      }
    },
    {
      name: 'query_health_and_stats',
      description: 'Vráti vypočítané štatistiky a analytiku z aplikácie za zadané obdobie: pripravenosť, ACWR, HRV, kľudový tep, spánok, VO2max, hmotnosť, izometriu, behy, návyky, plán, kalendár, záťaž, korelácie alebo súhrn všetkého. Použi pred každou analytickou odpoveďou.',
      parameters: {
        type: 'object',
        properties: {
          metric: S('Metrika: overview, readiness, acwr, hrv, rhr, sleep, vo2max, weight, iso, running, habits, plan, calendar, workload, correlation.'),
          from: S('Začiatok obdobia YYYY-MM-DD (predvolene pred 30 dňami).'),
          to: S('Koniec obdobia YYYY-MM-DD (predvolene dnes).'),
          habitId: S('Pre correlation: ID alebo názov konkrétneho návyku.'),
          plan: S('Pre running/plan: cooper, 5k alebo half (predvolene aktívny).')
        },
        required: ['metric']
      }
    }
  ];

  // enum_hint → skutočné JSON Schema enum (a odstránenie pomocného poľa)
  const TRAINER_TOOLS = TRAINER_TOOLS_RAW.map((t) => {
    const params = JSON.parse(JSON.stringify(t.parameters));
    if (params.enum_hint) {
      Object.keys(params.enum_hint).forEach((k) => { if (params.properties[k]) params.properties[k].enum = params.enum_hint[k]; });
      delete params.enum_hint;
    }
    return { name: t.name, description: t.description, parameters: params };
  });

  const TRAINER_TOOL_NAMES = TRAINER_TOOLS.map((t) => t.name);
  const DESTRUCTIVE = new Set([
    'manage_isometric_workout:delete_exercise',
    'manage_running_plan:reset_plan',
    'manage_running_plan:replace_session',
    'manage_running_plan:move_session',
    'manage_calendar:delete',
    'manage_habits:delete'
  ]);
  // Akcie, ktoré vyžadujú potvrdenie používateľa (zmena stavu), ostatné sa vykonajú hneď.
  const CONFIRM_ACTIONS = new Set([
    'manage_isometric_workout:delete_exercise',
    'manage_isometric_workout:update_exercise',
    'manage_running_plan:reset_plan',
    'manage_running_plan:replace_session',
    'manage_running_plan:move_session',
    'manage_running_plan:update_session',
    'manage_calendar:delete',
    'manage_habits:delete'
  ]);

  root.TRAINER_TOOLS = TRAINER_TOOLS;
  root.TRAINER_TOOL_NAMES = TRAINER_TOOL_NAMES;
  root.TRAINER_CONFIRM_ACTIONS = CONFIRM_ACTIONS;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TRAINER_TOOLS, TOOL_NAMES: TRAINER_TOOL_NAMES, CONFIRM_ACTIONS };
  }
})(typeof window !== 'undefined' ? window : globalThis);
