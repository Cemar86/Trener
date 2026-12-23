/* Bežecké plány: 12-minútový beh (Cooper), 5 km, polmaratón.
   Šablóny sú statické; podľa výsledkov testov sa dynamicky dopĺňajú tempa {p12} {p5k} {pI} {pT} {pH} {pE} {pL}. */
(function (root) {
  const s = (type, title, detail, paceKey) => ({ type, title, detail, paceKey: paceKey || null });

  const PLANS = {
    cooper: {
      id: 'cooper', name: '12-minútový beh', short: '12 min', weeksCount: 8,
      sub: 'Cooperov test · 8 týždňov · 4 tréningy/týždeň',
      goal: 'Maximalizovať vzdialenosť v 12 minútach (VO2max, tempová vytrvalosť, intervaly 400/800 m, fartlek).',
      weeks: [
        { label: 'Úvod a vstupný test', sessions: {
          1: s('interval', 'Intervaly 400 m', '6 × 400 m @ {pI}, pauza 90 s chôdza', 'pI'),
          3: s('fartlek', 'Fartlek', '20 min: 1 min rýchlo @ {pI} / 1 min voľne', 'pI'),
          5: s('test', 'Test 12 min — vstupný', 'Test 12 min naplno, zapíš vzdialenosť (cieľ: zistiť východisko)', 'p12'),
          6: s('easy', 'Ľahký beh', '25 min @ {pE}', 'pE') } },
        { label: 'Objem', sessions: {
          1: s('interval', 'Intervaly 400 m', '8 × 400 m @ {pI}, pauza 90 s', 'pI'),
          3: s('tempo', 'Prahové tempo', '15 min súvisle @ {pT}', 'pT'),
          5: s('easy', 'Ľahký beh + zrýchlenia', '30 min @ {pE} + 4 × 20 s zrýchlenia', 'pE'),
          6: s('recovery', 'Regenerácia', '20 min @ {pE} — regeneračná chôdza alebo klus', 'pE') } },
        { label: 'Tempo a 800 m', sessions: {
          1: s('interval', 'Intervaly 800 m', '5 × 800 m @ {pI}, pauza 2 min chôdza', 'pI'),
          3: s('fartlek', 'Fartlek 2/1', '25 min: 2 min @ {pI} / 1 min voľne', 'pI'),
          5: s('tempo', 'Tempo 12-minútovky', '10 min @ {p12} (cieľové tempo testu)', 'p12'),
          6: s('easy', 'Ľahký beh', '35 min @ {pE}', 'pE') } },
        { label: 'Deload', sessions: {
          1: s('interval', 'Intervaly 400 m', '5 × 400 m @ {pI}, pauza 2 min', 'pI'),
          3: s('tempo', 'Krátke tempo', '12 min @ {pT}', 'pT'),
          5: s('easy', 'Ľahký beh', '20 min @ {pE}', 'pE'),
          6: s('rest', 'Voľno', 'Strečing a mobilita 10 min') } },
        { label: 'Druhý test', sessions: {
          1: s('interval', 'Intervaly 800 m', '6 × 800 m @ {pI}, pauza 2 min', 'pI'),
          3: s('fartlek', 'Fartlek 2/1', '25 min: 2 min tvrdo / 1 min voľne', 'pI'),
          5: s('test', 'Test 12 min — kontrolný', 'Test 12 min naplno; cieľ +3 % oproti vstupnému', 'p12'),
          6: s('easy', 'Ľahký beh', '40 min @ {pE}', 'pE') } },
        { label: 'Rýchlosť', sessions: {
          1: s('interval', 'Rýchle 400 m', '10 × 400 m @ {pI}, pauza 75 s', 'pI'),
          3: s('tempo', 'Prahové tempo', '20 min @ {pT}', 'pT'),
          5: s('interval', 'Špecifické úseky', '2 × 6 min @ {p12}, pauza 3 min chôdza', 'p12'),
          6: s('easy', 'Ľahký beh', '45 min @ {pE}', 'pE') } },
        { label: 'Špecifickosť', sessions: {
          1: s('interval', 'Intervaly 1000 m', '4 × 1000 m @ {pI}, pauza 2 min', 'pI'),
          3: s('tempo', 'Rozložené tempo', '3 × 8 min @ {pT}, pauza 2 min chôdza', 'pT'),
          5: s('tempo', 'Tempo + zrýchlenia', '8 min @ {p12} + 4 × 30 s zrýchlenia', 'p12'),
          6: s('easy', 'Ľahký beh', '40 min @ {pE}', 'pE') } },
        { label: 'Testovací týždeň', sessions: {
          1: s('interval', 'Krátke intervaly', '6 × 400 m @ {pI} zrýchlene, pauza 2 min', 'pI'),
          3: s('tempo', 'Krátke tempo', '10 min @ {pT}', 'pT'),
          5: s('test', 'Test 12 min — finálny', 'Test 12 min naplno — maximálny výkon', 'p12'),
          6: s('rest', 'Voľno', 'Regenerácia — prechádzka a strečing') } }
      ]
    },
    '5k': {
      id: '5k', name: '5 km', short: '5 km', weeksCount: 8,
      sub: 'Rýchlostná vytrvalosť · 8 týždňov · 4 tréningy/týždeň',
      goal: 'Rýchlostná vytrvalosť a prahové tempo, test na 5 km v 4. a 8. týždni.',
      weeks: [
        { label: 'Úvod', sessions: {
          1: s('interval', 'Intervaly 400 m', '6 × 400 m @ {pI}, pauza 90 s', 'pI'),
          3: s('tempo', 'Prahové tempo', '15 min @ {pT}', 'pT'),
          5: s('easy', 'Ľahký beh + zrýchlenia', '30 min @ {pE} + 6 × 20 s zrýchlenia', 'pE'),
          6: s('long', 'Dlhý beh', '55 min @ {pL}', 'pL') } },
        { label: 'Budovanie objemu', sessions: {
          1: s('interval', 'Intervaly 800 m', '5 × 800 m @ {pI}, pauza 2 min', 'pI'),
          3: s('tempo', 'Prahové tempo', '20 min @ {pT}', 'pT'),
          5: s('easy', 'Ľahký beh + zrýchlenia', '35 min @ {pE} + 4 × 20 s', 'pE'),
          6: s('long', 'Dlhý beh', '65 min @ {pL}', 'pL') } },
        { label: 'Prah a 1000 m', sessions: {
          1: s('interval', 'Intervaly 1000 m', '4 × 1000 m @ {pI}, pauza 2 min', 'pI'),
          3: s('tempo', 'Rozložené tempo', '3 × 6 min @ {pT}, pauza 90 s', 'pT'),
          5: s('easy', 'Ľahký beh', '35 min @ {pE}', 'pE'),
          6: s('long', 'Dlhý beh', '75 min @ {pL}', 'pL') } },
        { label: 'Deload + test 5 km', sessions: {
          1: s('interval', 'Krátke intervaly', '4 × 400 m @ {pI}, pauza 2 min', 'pI'),
          3: s('tempo', 'Krátke tempo', '12 min @ {pT}', 'pT'),
          5: s('easy', 'Ľahký beh', '25 min @ {pE}', 'pE'),
          6: s('test', 'Test 5 km — kontrolný', '5 km naplno, zapíš čas (prepočíta tempa)', 'p5k') } },
        { label: 'Objem', sessions: {
          1: s('interval', 'Intervaly 800 m', '6 × 800 m @ {pI}, pauza 2 min', 'pI'),
          3: s('tempo', 'Prahové tempo', '25 min @ {pT}', 'pT'),
          5: s('easy', 'Ľahký beh + zrýchlenia', '35 min @ {pE} + 6 × 20 s', 'pE'),
          6: s('long', 'Dlhý beh', '85 min @ {pL}', 'pL') } },
        { label: 'Špecifická vytrvalosť', sessions: {
          1: s('interval', '1000 m + 200 m', '3 × 1000 m @ {pI} + 4 × 200 m @ {p5k}, pauza 2 min', 'pI'),
          3: s('tempo', 'Dvojité tempo', '2 × 12 min @ {pT}, pauza 3 min', 'pT'),
          5: s('easy', 'Ľahký beh', '40 min @ {pE}', 'pE'),
          6: s('long', 'Dlhý beh', '90 min @ {pL}', 'pL') } },
        { label: 'Ostrý blok', sessions: {
          1: s('interval', 'Rýchle 800 m', '5 × 800 m @ {p5k}, pauza 2 min', 'p5k'),
          3: s('tempo', 'Prahové tempo', '20 min @ {pT}', 'pT'),
          5: s('easy', 'Ľahký beh + zrýchlenia', '30 min @ {pE} + 6 × 20 s', 'pE'),
          6: s('long', 'Dlhý beh', '60 min @ {pL}', 'pL') } },
        { label: 'Testovací týždeň', sessions: {
          1: s('interval', 'Krátke intervaly', '4 × 400 m @ {p5k}, pauza 2 min', 'p5k'),
          3: s('tempo', 'Krátke tempo', '10 min @ {pT}', 'pT'),
          5: s('test', 'Test 5 km — finálny', '5 km naplno — maximálny výkon', 'p5k'),
          6: s('recovery', 'Regenerácia', '25 min @ {pE} — výklus alebo chôdza', 'pE') } }
      ]
    },
    half: {
      id: 'half', name: 'Polmaratón', short: '21,1 km', weeksCount: 12,
      sub: '21,1 km · 12 týždňov · 5 tréningov/týždeň',
      goal: 'Periodizácia: budovanie objemu, dlhé behy v Zóne 2, tempové behy, deload a taper pred pretekmi.',
      weeks: [
        { label: 'Úvod', sessions: {
          1: s('tempo', 'Rozložené tempo', '3 × 8 min @ {pT}, pauza 2 min chôdza', 'pT'),
          2: s('easy', 'Ľahký beh', '35 min @ {pE}', 'pE'),
          3: s('interval', 'Intervaly 400 m', '6 × 400 m @ {pI}, pauza 90 s', 'pI'),
          5: s('easy', 'Ľahký beh + zrýchlenia', '30 min @ {pE} + 6 × 20 s zrýchlenia', 'pE'),
          6: s('long', 'Dlhý beh Z2', '70 min @ {pL}', 'pL') } },
        { label: 'Objem', sessions: {
          1: s('interval', 'Intervaly 800 m', '5 × 800 m @ {pI}, pauza 2 min', 'pI'),
          2: s('easy', 'Ľahký beh', '40 min @ {pE}', 'pE'),
          3: s('tempo', 'Prahové tempo', '20 min @ {pT}', 'pT'),
          5: s('easy', 'Ľahký beh + zrýchlenia', '35 min @ {pE} + 6 × 20 s', 'pE'),
          6: s('long', 'Dlhý beh Z2', '80 min @ {pL}', 'pL') } },
        { label: 'Objem + prah', sessions: {
          1: s('tempo', 'Rozložené tempo', '3 × 10 min @ {pT}, pauza 2 min', 'pT'),
          2: s('easy', 'Ľahký beh', '40 min @ {pE}', 'pE'),
          3: s('interval', 'Intervaly 1000 m', '4 × 1000 m @ {pI}, pauza 2 min', 'pI'),
          5: s('easy', 'Ľahký beh', '35 min @ {pE}', 'pE'),
          6: s('long', 'Dlhý beh Z2', '90 min @ {pL}', 'pL') } },
        { label: 'Deload', sessions: {
          1: s('easy', 'Ľahký beh', '30 min @ {pE}', 'pE'),
          2: s('easy', 'Ľahký beh', '30 min @ {pE}', 'pE'),
          3: s('tempo', 'Krátke tempo', '15 min @ {pT}', 'pT'),
          5: s('easy', 'Ľahký beh + zrýchlenia', '25 min @ {pE} + 4 × 20 s', 'pE'),
          6: s('long', 'Dlhý beh Z2', '60 min @ {pE}', 'pE') } },
        { label: 'Budovanie', sessions: {
          1: s('interval', 'Intervaly 800 m', '6 × 800 m @ {pI}, pauza 2 min', 'pI'),
          2: s('easy', 'Ľahký beh', '45 min @ {pE}', 'pE'),
          3: s('tempo', 'Polmaratónske tempo', '25 min @ {pH}', 'pH'),
          5: s('easy', 'Ľahký beh + zrýchlenia', '40 min @ {pE} + 6 × 20 s', 'pE'),
          6: s('long', 'Dlhý beh Z2', '100 min @ {pL}', 'pL') } },
        { label: 'Budovanie', sessions: {
          1: s('tempo', 'Dvojité tempo', '2 × 15 min @ {pT}, pauza 3 min', 'pT'),
          2: s('easy', 'Ľahký beh', '45 min @ {pE}', 'pE'),
          3: s('interval', 'Intervaly 1000 m', '5 × 1000 m @ {pI}, pauza 2 min', 'pI'),
          5: s('easy', 'Ľahký beh', '40 min @ {pE}', 'pE'),
          6: s('long', 'Dlhý beh Z2', '110 min @ {pL}', 'pL') } },
        { label: 'Špecifickosť', sessions: {
          1: s('interval', 'Rýchle 400 m', '8 × 400 m @ {pI}, pauza 90 s', 'pI'),
          2: s('easy', 'Ľahký beh', '45 min @ {pE}', 'pE'),
          3: s('tempo', 'Polmaratónske tempo', '30 min @ {pH}', 'pH'),
          5: s('easy', 'Ľahký beh + zrýchlenia', '40 min @ {pE} + 8 × 20 s', 'pE'),
          6: s('long', 'Dlhý beh Z2', '115 min @ {pL}', 'pL') } },
        { label: 'Deload', sessions: {
          1: s('easy', 'Ľahký beh', '35 min @ {pE}', 'pE'),
          2: s('easy', 'Ľahký beh', '35 min @ {pE}', 'pE'),
          3: s('tempo', 'Krátke tempo', '15 min @ {pT}', 'pT'),
          5: s('easy', 'Ľahký beh', '30 min @ {pE}', 'pE'),
          6: s('long', 'Dlhý beh Z2', '75 min @ {pE}', 'pE') } },
        { label: 'Vrchol objemu', sessions: {
          1: s('interval', 'Intervaly 1000 m', '6 × 1000 m @ {pI}, pauza 2 min', 'pI'),
          2: s('easy', 'Ľahký beh', '50 min @ {pE}', 'pE'),
          3: s('tempo', 'Rozložené polmaratónske tempo', '3 × 10 min @ {pH}, pauza 2 min', 'pH'),
          5: s('easy', 'Ľahký beh + zrýchlenia', '45 min @ {pE} + 6 × 20 s', 'pE'),
          6: s('long', 'Dlhý beh Z2', '125 min @ {pL}', 'pL') } },
        { label: 'Peak', sessions: {
          1: s('tempo', 'Dlhšie polmaratónske tempo', '2 × 20 min @ {pH}, pauza 3 min', 'pH'),
          2: s('easy', 'Ľahký beh', '50 min @ {pE}', 'pE'),
          3: s('interval', 'Intervaly 800 m', '5 × 800 m @ {pI}, pauza 2 min', 'pI'),
          5: s('easy', 'Ľahký beh + zrýchlenia', '45 min @ {pE} + 6 × 20 s', 'pE'),
          6: s('long', 'Dlhý beh Z2 — maximum', '130 min @ {pL} (max 18 km)', 'pL') } },
        { label: 'Taper 1', sessions: {
          1: s('interval', 'Krátke intervaly', '5 × 400 m @ {pI}, pauza 2 min', 'pI'),
          2: s('easy', 'Ľahký beh', '35 min @ {pE}', 'pE'),
          3: s('tempo', 'Polmaratónske tempo', '15 min @ {pH}', 'pH'),
          5: s('easy', 'Ľahký beh', '30 min @ {pE}', 'pE'),
          6: s('long', 'Dlhý beh Z2', '80 min @ {pL}', 'pL') } },
        { label: 'Taper 2 — preteky', sessions: {
          1: s('easy', 'Výklus + zrýchlenia', '25 min @ {pE} + 4 × 20 s', 'pE'),
          2: s('rest', 'Voľno', 'Mobilita 10 min'),
          3: s('tempo', 'Krátke tempo', '10 min @ {pH}', 'pH'),
          5: s('rest', 'Voľno — výklus', '15 min veľmi ľahko @ {pE}', 'pE'),
          6: s('race', 'Preteky: polmaratón 21,1 km', '21,1 km @ {pH} — rovnomerné rozloženie, prvých 5 km o 5–10 s pomalšie', 'pH') } }
      ]
    }
  };

  const DAY_NAMES = ['Pondelok', 'Utorok', 'Streda', 'Štvrtok', 'Piatok', 'Sobota', 'Nedeľa'];
  const DAY_SHORT = ['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'];

  const TYPE_LABEL = {
    interval: 'Intervaly', tempo: 'Tempo', fartlek: 'Fartlek', easy: 'Ľahký beh', long: 'Dlhý beh',
    test: 'Test', recovery: 'Regenerácia', rest: 'Voľno', race: 'Preteky', cross: 'Chôdza na páse'
  };

  root.RUN_PLANS = PLANS;
  root.RUN_DAY_NAMES = DAY_NAMES;
  root.RUN_DAY_SHORT = DAY_SHORT;
  root.RUN_TYPE_LABEL = TYPE_LABEL;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { RUN_PLANS: PLANS, RUN_DAY_NAMES: DAY_NAMES, RUN_DAY_SHORT: DAY_SHORT, RUN_TYPE_LABEL: TYPE_LABEL };
  }
})(typeof window !== 'undefined' ? window : globalThis);
