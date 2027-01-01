// Parcours principaux dans un iPhone simulé. Lancer : node tests/e2e.mjs (serveur sur :8765)
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';

const BASE = process.env.BASE || 'http://localhost:8765/';
const SHOTS = process.env.SHOTS || '';
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'] });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const shot = async n => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const step = async (name, fn) => { await fn(); console.log('ok -', name); };

await step('les 6 onglets s\'affichent', async () => {
  await page.goto(BASE);
  for (const t of ['accueil', 'seance', 'chrono', 'repas', 'corps', 'profil']) {
    await page.click(`nav a[data-tab="${t}"]`);
    await page.waitForSelector('main h1');
  }
});

await step('profil -> kcal 3059', async () => {
  await page.goto(BASE + '#profil');
  await page.click('[data-sex="h"]');
  await page.fill('#age', '30'); await page.fill('#heightCm', '180'); await page.fill('#weightKg', '80');
  await page.selectOption('#activity', 'modere'); await page.selectOption('#goal', 'prise');
  await page.waitForFunction(() => document.querySelector('#t-kcal')?.value === '3059');
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#t-kcal')?.value === '3059');
  await shot('profil');
});

await step('restaurer un fichier invalide -> message, données intactes', async () => {
  await page.setInputFiles('#rsf', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"autre"}') });
  await page.waitForSelector('.toast');
  assert.match(await page.textContent('.toast'), /pas une sauvegarde/);
  await page.reload();
  assert.equal(await page.inputValue('#age'), '30');
});

await step('repas : riz 150 g met les totaux à jour', async () => {
  await page.goto(BASE + '#repas');
  await page.click('[data-add="dejeuner"]');
  await page.fill('#q', 'riz blanc cuit');
  await page.click('#res [data-id]');
  await page.fill('#gr', '150');
  await page.click('#ok');
  await page.waitForSelector('[data-edit]');
  const big = await page.textContent('.big');
  assert.ok(+big.replace(/\D/g, '') > 100, 'kcal du jour > 100');
  await page.click('[data-fav="dejeuner"]');
  await page.fill('#fn', 'Riz midi');
  await page.click('#ok');
  await page.click('[data-add="diner"]');
  await page.click('text=★ Riz midi');
  await page.waitForFunction(() => document.querySelectorAll('[data-edit]').length === 2);
  await shot('repas');
});

await step('recherche avec accents : Œuf trouve Oeuf', async () => {
  await page.click('[data-add="petitdej"]');
  await page.fill('#q', 'Œuf dur');
  const first = await page.textContent('#res li');
  assert.match(first, /Oeuf dur/);
  await page.keyboard.press('Escape');
});

await step('créatine cochée -> visible sur l\'accueil', async () => {
  await page.check('#cr');
  await page.goto(BASE + '#accueil');
  await page.waitForSelector('#cr');
  assert.equal(await page.isChecked('#cr'), true);
});

await step('corps : photo 4000x3000 réduite à 1200 px, pesée', async () => {
  await page.goto(BASE + '#corps');
  const png = await page.evaluate(async () => {
    const c = new OffscreenCanvas(4000, 3000); const g = c.getContext('2d'); g.fillStyle = '#c84'; g.fillRect(0, 0, 4000, 3000);
    const b = await c.convertToBlob({ type: 'image/jpeg' }); return Array.from(new Uint8Array(await b.arrayBuffer()));
  });
  await page.setInputFiles('input[data-angle="face"]', { name: 'p.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(png) });
  await page.waitForSelector('#gal img');
  const w = await page.evaluate(() => new Promise(r => { const q = indexedDB.open('appli-sport'); q.onsuccess = () => { const t = q.result.transaction('photos').objectStore('photos').getAll(); t.onsuccess = () => r(t.result[0].w); }; }));
  assert.equal(w, 1200);
  await page.click('#addw'); await page.fill('#kg', '79.4'); await page.click('#ok');
  await page.waitForFunction(() => document.querySelector('.big')?.textContent.includes('79,4'));
  await shot('corps');
});

await step('programme -> accueil -> séance -> 2 séries -> historique ; eau augmente', async () => {
  await page.goto(BASE + '#accueil');
  const waterBefore = await page.textContent('#w .card:nth-child(2) small');
  await page.goto(BASE + '#seance');
  await page.click('#newp');
  await page.fill('#pn', 'Haut du corps');
  const wd = await page.evaluate(() => (new Date().getDay() + 6) % 7);
  await page.click(`[data-j="${wd}"]`);
  for (const q of ['développé couché barre', 'curl haltères']) {
    await page.click('#addx');
    await page.fill('#xq', q);
    await page.waitForTimeout(300);
    await page.click('#xl [data-id] >> nth=0');
    await page.waitForSelector('.anim, h2');
    await shot('fiche');
    await page.click('#acts button.primary');
  }
  await page.click('#savep');
  await page.goto(BASE + '#accueil');
  await page.waitForSelector('#go');
  await shot('accueil');
  await page.click('#go');
  await page.waitForSelector('.set input');
  await page.fill('[data-i="0"][data-k="0"][data-f="kg"]', '60');
  await page.dispatchEvent('[data-i="0"][data-k="0"][data-f="kg"]', 'change');
  await page.click('[data-done="0:0"]');
  await page.waitForSelector('.timer');
  await shot('seance');
  await page.click('#sk');
  await page.click('[data-done="0:1"]');
  await page.click('#sk');
  await page.click('#finish');
  await page.waitForSelector('#hist .card');
  // simuler 61 min de séance (sans changer de jour, même juste après minuit)
  await page.evaluate(async () => { const { all, put } = await import('./js/store.js'); const [s] = await all('sessions'); s.minutes = 61; await put('sessions', s); });
  assert.match(await page.textContent('#hist'), /Haut du corps/);
  await page.waitForSelector('#prog svg, #prog p');
  await page.goto(BASE + '#accueil');
  const waterAfter = await page.textContent('#w .card:nth-child(2) small');
  assert.notEqual(waterBefore, waterAfter, `eau ${waterBefore} -> ${waterAfter}`);
  await shot('accueil-apres');
});

await step('bibliothèque : filtre barre', async () => {
  await page.goto(BASE + '#exercices');
  await page.click('#xe button[data-v="barre"]');
  assert.match(await page.textContent('#xc'), /^1\d\d exercices/);
  await shot('biblio');
});

await step('service worker actif et appli hors ligne', async () => {
  await page.goto(BASE);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector('main h1');
  await page.goto(BASE + '#repas');
  await page.waitForSelector('main h1');
  await ctx.setOffline(false);
});

await step('images : coupure pendant le préchargement -> reprise au lancement suivant', async () => {
  const c2 = await browser.newContext({ ...devices['iPhone 13'] });
  const p2 = await c2.newPage();
  let n = 0;
  await c2.route('**/img/ex/**', r => (++n % 50 === 0 ? r.abort() : r.continue()));
  await p2.goto(BASE);
  await p2.waitForFunction(() => !!window.__imgs, null, { timeout: 5000 });
  await p2.evaluate(() => window.__imgs);
  const flag1 = await p2.evaluate(async () => (await import('./js/store.js')).kvGet('imgsCached'));
  assert.ok(!flag1, 'ne doit pas marquer fini après des échecs');
  await c2.unroute('**/img/ex/**');
  await p2.reload();
  await p2.waitForFunction(() => !!window.__imgs);
  await p2.evaluate(() => window.__imgs);
  const r = await p2.evaluate(async () => ({
    flag: await (await import('./js/store.js')).kvGet('imgsCached'),
    n: (await (await caches.open('img-v1')).keys()).length,
  }));
  assert.ok(r.flag); assert.equal(r.n, 1746);
  await c2.close();
});

await step('mise à jour : message affiché, un toucher met à jour', async () => {
  const c3 = await browser.newContext({ ...devices['iPhone 13'] });
  const p3 = await c3.newPage();
  let rev = 1;
  const swSrc = await (await fetch(BASE + 'sw.js')).text();
  await c3.route('**/sw.js', r => r.fulfill({ contentType: 'application/javascript', body: swSrc + `\n// rev ${rev}` }));
  await p3.goto(BASE);
  await p3.evaluate(async () => { await navigator.serviceWorker.ready; });
  await p3.reload();
  await p3.waitForFunction(() => !!navigator.serviceWorker.controller);
  assert.equal(await p3.locator('#maj').count(), 0, 'pas de message sans nouvelle version');
  rev = 2;
  await p3.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await p3.waitForSelector('#maj', { timeout: 10000 });
  assert.match(await p3.textContent('#maj'), /Nouvelle version/);
  await p3.evaluate(() => { window.__avant = 1; });
  await Promise.all([p3.waitForEvent('load'), p3.click('#maj')]);
  await p3.waitForSelector('nav.tabs a');
  assert.equal(await p3.evaluate(() => window.__avant), undefined, 'la page a été rechargée');
  assert.equal(await p3.locator('#maj').count(), 0);
  await c3.close();
});

await step('chrono : séance choisie, série faite -> repos, alerte à 15 s, fin', async () => {
  const c4 = await browser.newContext({ ...devices['iPhone 13'] });
  const p4 = await c4.newPage();
  await p4.clock.install();
  await p4.goto(BASE + '#chrono');
  await p4.waitForSelector('#free');
  await p4.evaluate(async () => {
    const { setPrograms } = await import('./js/state.js');
    await setPrograms([{ id: 'pc', nom: 'Pecs test', jours: [], items: [
      { exId: 'Barbell_Bench_Press_-_Medium_Grip', nom: 'Développé couché', cardio: false, sets: 2, reps: 8, rest: 30 },
      { exId: 'Barbell_Squat', nom: 'Squat', cardio: false, sets: 1, reps: 5, rest: 60 }] }]);
  });
  await p4.reload();
  await p4.click('[data-start="pc"]');
  await p4.waitForSelector('#sw');
  assert.match(await p4.textContent('#ex'), /Développé couché[\s\S]*Série 1 \/ 2/);
  assert.match(await p4.textContent('#ex'), /À suivre : Squat/);
  await p4.clock.runFor(65_000);
  assert.equal(await p4.textContent('#sw'), '1:05');
  await p4.fill('#v1', '8'); await p4.fill('#v2', '60');
  await p4.click('#done');
  assert.equal((await p4.textContent('.rest #rt')).trim(), '0:30');
  assert.match(await p4.textContent('#ex'), /Série 2 \/ 2/);
  assert.equal(await p4.inputValue('#v2'), '60', 'série suivante pré-remplie');
  await p4.clock.runFor(14_000);
  assert.equal(await p4.locator('.rest.alerte').count(), 0);
  await p4.clock.runFor(2_000);
  await p4.waitForSelector('.rest.alerte');
  assert.match(await p4.textContent('.rest'), /Plus que 15 s/);
  // le repos continue sur un autre onglet (petite barre, aussi en alerte)
  await p4.click('nav a[data-tab="repas"]');
  await p4.waitForSelector('.timer.alerte');
  await p4.click('nav a[data-tab="chrono"]');
  await p4.waitForSelector('.rest.alerte');
  assert.equal(await p4.locator('.timer').count(), 0);
  await p4.clock.runFor(15_000);
  await p4.waitForSelector('[data-p]');
  assert.match(await p4.textContent('#rest'), /C'est reparti/);
  const cur = await p4.evaluate(async () => (await import('./js/store.js')).kvGet('current'));
  assert.equal(cur.items[0].sets[0].done, true);
  assert.equal(cur.items[0].sets[0].kg, 60);
  // fin : dernière série -> pas de repos, bouton Terminer
  await p4.click('#done');
  assert.match(await p4.textContent('#ex'), /Squat/);
  await p4.click('#done');
  assert.equal(await p4.locator('.rest #rt').count(), 0, 'pas de repos après la dernière série');
  assert.match(await p4.textContent('#ex'), /Tout est fait/);
  await c4.close();
});

await step('gainage : programme en secondes, chrono de la planche, séance enregistrée en secondes', async () => {
  const cg = await browser.newContext({ ...devices['iPhone 13'] });
  const pg = await cg.newPage();
  await pg.clock.install();
  await pg.goto(BASE + '#seance');
  await pg.waitForSelector('#newp');
  // ancien programme : gainage enregistré en « 10 rép. », sans drapeau
  await pg.evaluate(async () => {
    const { setPrograms } = await import('./js/state.js');
    await setPrograms([{ id: 'pg', nom: 'Gainage', jours: [], items: [
      { exId: 'Plank', nom: 'Gainage (planche)', cardio: false, sets: 2, reps: 10, rest: 30 },
      { exId: 'Barbell_Squat', nom: 'Squat', cardio: false, sets: 1, reps: 5, rest: 60 }] }]);
  });
  await pg.reload();
  await pg.click('[data-edit="pg"]');
  const sh = pg.locator('.sheet').last();
  assert.equal(await sh.locator('[data-unit="0"]').textContent(), 'sec ⇄');
  assert.equal(await sh.locator('[data-unit="1"]').textContent(), 'rép. ⇄');
  assert.equal(await sh.locator('[data-f="sec"][data-i="0"]').inputValue(), '30');
  await sh.locator('[data-f="sec"][data-i="0"]').fill('45');
  await sh.locator('[data-f="sec"][data-i="0"]').dispatchEvent('change');
  await sh.locator('#savep').click();
  const prog = await pg.evaluate(async () => (await (await import('./js/state.js')).getPrograms())[0].items[0]);
  assert.equal(prog.timed, true); assert.equal(prog.sec, 45);
  // chrono : « Secondes », chrono de la planche
  await pg.goto(BASE + '#chrono');
  await pg.click('[data-start="pg"]');
  await pg.waitForSelector('#hold');
  assert.match(await pg.textContent('#ex'), /Secondes[\s\S]*Lest/);
  assert.equal(await pg.inputValue('#v1'), '45');
  await pg.click('#hold');
  assert.equal((await pg.textContent('.rest #rt')).trim(), '0:45');
  assert.match(await pg.textContent('.rest'), /Gainage — tiens bon/);
  await pg.clock.runFor(46_000);
  await pg.waitForSelector('[data-p]');
  await pg.click('#done');
  assert.equal((await pg.textContent('.rest #rt')).trim(), '0:30', 'puis le repos');
  // séance : colonne Secondes, bascule en répétitions possible
  await pg.goto(BASE + '#seance');
  await pg.waitForSelector('[data-unit="0"]');
  assert.match(await pg.textContent('main'), /Secondes/);
  const cur = await pg.evaluate(async () => (await import('./js/store.js')).kvGet('current'));
  assert.deepEqual([cur.items[0].timed, cur.items[0].sets[0].sec, cur.items[0].sets[0].done], [true, 45, true]);
  assert.equal(cur.items[1].timed, false);
  await pg.click('[data-unit="1"]');
  assert.equal(await pg.locator('[data-f="sec"][data-i="1"]').count(), 1);
  await cg.close();
});

await step('répétitions : nombre exact ou fourchette 8-12, objectif en séance, conseil charge', async () => {
  const cf = await browser.newContext({ ...devices['iPhone 13'] });
  const pf = await cf.newPage();
  await pf.goto(BASE + '#seance');
  await pf.waitForSelector('#newp');
  await pf.evaluate(async () => {
    const { setPrograms } = await import('./js/state.js');
    await setPrograms([{ id: 'pf', nom: 'Haut', jours: [], items: [
      { exId: 'Barbell_Bench_Press_-_Medium_Grip', nom: 'Développé couché barre', cardio: false, sets: 2, reps: 10, rest: 90 },
      { exId: 'Barbell_Curl', nom: 'Curl barre', cardio: false, sets: 2, reps: 10, rest: 60 }] }]);
    const { put } = await import('./js/store.js');
    const { dayKey } = await import('./js/calc.js');
    await put('sessions', { id: 'old', start: Date.now() - 86400000, end: Date.now() - 86000000, minutes: 40, day: dayKey(new Date(Date.now() - 86400000)), nom: 'Haut', items: [
      { exId: 'Barbell_Bench_Press_-_Medium_Grip', nom: 'Développé couché barre', cardio: false, timed: false, rest: 90, sets: [{ reps: 12, kg: 60, done: true }, { reps: 12, kg: 60, done: true }] }] });
  });
  await pf.reload();
  await pf.click('[data-edit="pf"]');
  const sh = pf.locator('.sheet').last();
  const r0 = sh.locator('[data-f="reps"][data-i="0"]');
  assert.equal(await r0.inputValue(), '10');
  await r0.fill('8 à 12'); await r0.dispatchEvent('change');
  assert.equal(await r0.inputValue(), '8-12');
  const r1 = sh.locator('[data-f="reps"][data-i="1"]');
  await r1.fill('n'); await r1.dispatchEvent('change');
  assert.equal(await r1.inputValue(), '10', 'saisie invalide refusée');
  await r1.fill('15'); await r1.dispatchEvent('change');
  await sh.locator('#savep').click();
  const items = await pf.evaluate(async () => (await (await import('./js/state.js')).getPrograms())[0].items);
  assert.deepEqual([items[0].reps, items[0].repsMax, items[1].reps, items[1].repsMax], [8, 12, 15, undefined]);
  await pf.click('[data-start="pf"]');
  await pf.waitForSelector('[data-unit="0"]');
  assert.match(await pf.textContent('main'), /Rép\. \(8-12\)/);
  assert.match(await pf.textContent('main'), /Haut de la fourchette atteint/);
  assert.equal(await pf.locator('[data-f="reps"][data-i="1"][data-k="0"]').inputValue(), '15');
  await pf.goto(BASE + '#chrono');
  await pf.waitForSelector('#v1');
  assert.match(await pf.textContent('#ex'), /objectif 8-12/);
  await cf.close();
});

await step('santé : synchroniser -> raccourci, récupérer pas + kcal actives -> objectif ajusté', async () => {
  const c5 = await browser.newContext({ ...devices['iPhone 13'], permissions: ['clipboard-read', 'clipboard-write'] });
  const p5 = await c5.newPage();
  await p5.goto(BASE);
  await p5.evaluate(async () => {
    const { setProfile, saveDay, today } = await import('./js/state.js');
    const { put } = await import('./js/store.js');
    await setProfile({ sex: 'h', age: 30, heightCm: 180, weightKg: 80, activity: 'modere', goal: 'prise', creatineG: 5 });
    await saveDay({ id: today(), creatine: 0, water: 1500 });
    await put('weights', { id: 'w1', day: today(), kg: 79.4 });
    await put('meals', { id: 'm1', day: today(), slot: 'dejeuner', t: 1, foodId: 'x', nom: 'Riz', grams: 200, kcal100: 130, prot100: 2.7, carb100: 28, fat100: 0.3 });
  });
  await p5.reload();
  await p5.waitForSelector('#sante');
  assert.match(await p5.textContent('main'), /3\s?059 kcal/);
  await p5.click('#sync');
  await p5.waitForFunction(() => !!window.__raccourci);
  const url = await p5.evaluate(() => window.__raccourci);
  assert.match(url, /^shortcuts:\/\/run-shortcut\?name=BODY%20TRACK&input=text&text=/);
  assert.deepEqual(JSON.parse(decodeURIComponent(url.split('&text=')[1])), { eau: 1500, kcal: 260, prot: 5, poids: 79.4 });
  // le raccourci a copié son résultat
  await p5.evaluate(() => navigator.clipboard.writeText('BT;pas=8 123;actif=900,4;envoi=1'));
  await p5.waitForFunction(() => /Récupérer/.test(document.querySelector('#paste')?.textContent || ''));
  await p5.click('#paste');
  await p5.waitForFunction(() => /8\s?123/.test(document.querySelector('#sante')?.textContent || ''));
  assert.match(await p5.textContent('main'), /3\s?158 kcal/);
  assert.match(await p5.textContent('#sante'), /objectif calories en tient compte/);
  // 2e synchro : seul le nouveau part (250 mL d'eau)
  await p5.evaluate(async () => { const { getDay, saveDay, today } = await import('./js/state.js'); const d = await getDay(today()); d.water += 250; await saveDay(d); });
  await p5.reload(); await p5.waitForSelector('#sync');
  await p5.evaluate(() => { window.__raccourci = null; });
  await p5.click('#sync');
  await p5.waitForFunction(() => !!window.__raccourci);
  const url2 = await p5.evaluate(() => window.__raccourci);
  assert.deepEqual(JSON.parse(decodeURIComponent(url2.split('&text=')[1])), { eau: 250, kcal: 0, prot: 0, poids: 0 });
  // texte non reconnu -> fenêtre pour coller à la main
  await p5.evaluate(() => navigator.clipboard.writeText('bonjour'));
  await p5.click('#paste');
  await p5.waitForSelector('#pt');
  await p5.fill('#pt', 'BT;pas=9000;actif=950');
  await p5.click('#ok');
  await p5.waitForFunction(() => /9\s?000/.test(document.querySelector('#sante')?.textContent || ''));
  // raccourci mal réglé : aucun chiffre -> rien n'est écrasé, le texte reçu est affiché
  const avant = await p5.textContent('main');
  await p5.evaluate(() => navigator.clipboard.writeText('BT;pas=Pas;actif=Énergie active'));
  await p5.click('#paste');
  await p5.waitForSelector('#brut');
  assert.equal(await p5.textContent('#brut'), 'BT;pas=Pas;actif=Énergie active');
  await p5.click('#x');
  await p5.reload(); await p5.waitForSelector('#sante');
  assert.match(await p5.textContent('#sante'), /9\s?000/);
  assert.match(await p5.textContent('main'), /3\s?208 kcal/); // 1958 + 950 + 300, inchangé
  await c5.close();
});

await step('rappel du soir : synchro Santé proposée après 18 h, disparaît une fois faite', async () => {
  const c6 = await browser.newContext({ ...devices['iPhone 13'], permissions: ['clipboard-read', 'clipboard-write'] });
  const p6 = await c6.newPage();
  const soir = new Date(); soir.setHours(20, 0, 0, 0);
  await p6.clock.install({ time: soir });
  await p6.goto(BASE);
  await p6.waitForSelector('#sante');
  assert.equal(await p6.locator('#rappel').count(), 0, 'pas de rappel tant que le raccourci n\'a jamais servi');
  await p6.evaluate(async () => { const { kvSet } = await import('./js/store.js'); await kvSet('santeUsed', true); });
  await p6.reload(); await p6.waitForSelector('#rappel');
  await p6.click('#rsync');
  await p6.waitForFunction(() => !!window.__raccourci);
  await p6.evaluate(() => navigator.clipboard.writeText('BT;pas=7000;actif=300'));
  await p6.waitForFunction(() => /Récupérer/.test(document.querySelector('#paste')?.textContent || ''));
  await p6.click('#paste');
  await p6.waitForFunction(() => /7\s?000/.test(document.querySelector('#sante')?.textContent || ''));
  assert.equal(await p6.locator('#rappel').count(), 0, 'rappel disparu après la synchro');
  await c6.close();
});

await step('ma playlist : lien collé dans le profil -> bouton dans Chrono', async () => {
  const c7 = await browser.newContext({ ...devices['iPhone 13'] });
  const p7 = await c7.newPage();
  await p7.goto(BASE + '#chrono');
  await p7.waitForSelector('#music');
  assert.equal(await p7.getAttribute('#music', 'href'), '#profil');
  await p7.click('#music');
  await p7.waitForSelector('#pl');
  await p7.fill('#pl', 'pas un lien'); await p7.dispatchEvent('#pl', 'change');
  await p7.waitForFunction(() => /non reconnu/.test(document.querySelector('#plm').textContent));
  await p7.fill('#pl', 'Écoute ma playlist sur Deezer https://www.deezer.com/fr/playlist/1234567890'); await p7.dispatchEvent('#pl', 'change');
  await p7.waitForFunction(() => /Deezer enregistrée/.test(document.querySelector('#plm').textContent));
  assert.equal(await p7.inputValue('#pl'), 'https://www.deezer.com/fr/playlist/1234567890');
  await p7.goto(BASE + '#chrono');
  await p7.waitForSelector('#music');
  assert.equal(await p7.getAttribute('#music', 'href'), 'deezer://www.deezer.com/playlist/1234567890');
  assert.match(await p7.textContent('#music'), /Ma playlist.*Deezer/);
  await p7.click('#free');
  await p7.waitForSelector('#sw');
  assert.equal(await p7.getAttribute('#music', 'href'), 'deezer://www.deezer.com/playlist/1234567890', 'aussi pendant la séance');
  await c7.close();
});

await step('historique des repas : jours passés, moyennes, ouvrir un jour', async () => {
  const c8 = await browser.newContext({ ...devices['iPhone 13'] });
  const p8 = await c8.newPage();
  await p8.goto(BASE + '#repas');
  const days = await p8.evaluate(async () => {
    const { put } = await import('./js/store.js'); const { today } = await import('./js/state.js'); const { addDays } = await import('./js/calc.js');
    const k = today(), d2 = addDays(k, -2), d10 = addDays(k, -10);
    const meal = (id, day, nom, grams, kcal100, prot100) => put('meals', { id, day, slot: 'dejeuner', t: 1, foodId: id, nom, grams, kcal100, prot100, carb100: 20, fat100: 5 });
    await meal('a', k, 'Riz', 200, 130, 2.7); await meal('b', d2, 'Poulet', 200, 165, 31); await meal('c', d10, 'Pâtes', 100, 350, 12);
    return { k, d2, d10 };
  });
  await p8.reload();
  await p8.click('#hist');
  await p8.waitForSelector('#days');
  assert.equal(await p8.locator('#days .day').count(), 2, '7 jours : aujourd\'hui et avant-hier');
  assert.match(await p8.textContent('#days'), /Aujourd'hui[\s\S]*260 kcal[\s\S]*330 kcal/);
  assert.match(await p8.textContent('main'), /Moyenne par jour noté \(2 jours\)[\s\S]*295/);
  await p8.waitForSelector('#ch svg');
  await p8.click('#per button[data-n="30"]');
  await p8.waitForFunction(() => document.querySelectorAll('#days .day').length === 3);
  await p8.click(`a[href="#repas-${days.d2}"]`);
  await p8.waitForSelector('#prev');
  assert.match(await p8.textContent('main'), /Poulet/);
  assert.doesNotMatch(await p8.textContent('main'), /Riz/);
  await c8.close();
});

await step('exercices : machines ajoutées + créer / utiliser / modifier / supprimer mon exercice', async () => {
  const c9 = await browser.newContext({ ...devices['iPhone 13'] });
  const p9 = await c9.newPage();
  await p9.goto(BASE + '#exercices');
  await p9.waitForSelector('#xl li');
  assert.match(await p9.textContent('#xc'), /^973 exercices/);
  await p9.fill('#xq', 'pendulum');
  await p9.waitForFunction(() => /Pendulum squat/.test(document.querySelector('#xl').textContent));
  // recherche sans résultat -> créer avec ce nom
  await p9.fill('#xq', 'Presse Technogym');
  await p9.waitForSelector('#xnew2');
  await p9.click('#xnew2');
  await p9.waitForSelector('#cn');
  assert.equal(await p9.inputValue('#cn'), 'Presse Technogym');
  await p9.selectOption('#cm', 'quadriceps');
  await p9.fill('#ct', 'Siège cran 4\nPieds hauts');
  const png = await p9.evaluate(async () => { const c = new OffscreenCanvas(1600, 1200); c.getContext('2d').fillRect(0, 0, 10, 10); const b = await c.convertToBlob({ type: 'image/jpeg' }); return Array.from(new Uint8Array(await b.arrayBuffer())); });
  await p9.setInputFiles('#cf', { name: 'm.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(png) });
  await p9.waitForSelector('#cp:not(.hidden)');
  await p9.click('#cs');
  // la fiche de l'exercice créé s'ouvre
  await p9.waitForFunction(() => /Siège cran 4/.test(document.querySelector('.sheet')?.textContent || ''));
  assert.match(await p9.textContent('.sheet'), /mon exercice[\s\S]*quadriceps/);
  const saved = await p9.evaluate(async () => (await import('./js/store.js')).kvGet('customEx'));
  assert.equal(saved.length, 1);
  assert.match(saved[0].photo, /^data:image\//);
  await p9.keyboard.press('Escape');
  await p9.goto(BASE + '#exercices'); await p9.waitForSelector('#xl li');
  await p9.click('#xe button[data-v="__perso"]');
  await p9.waitForFunction(() => document.querySelector('#xc').textContent.startsWith('1 exercice'));
  assert.match(await p9.textContent('#xl'), /Presse Technogym.*★ perso/);
  // modifier
  await p9.click('#xl [data-id]');
  await p9.click('.sheet button:has-text("Modifier")');
  await p9.waitForSelector('#cn');
  await p9.fill('#cn', 'Presse Technogym 45°');
  await p9.click('#cs');
  await p9.waitForFunction(() => /Presse Technogym 45°/.test(document.querySelector('#xl').textContent));
  // utilisable dans un programme
  await p9.goto(BASE + '#seance'); await p9.click('#newp'); await p9.click('#addx');
  await p9.waitForSelector('.sheet #xq');
  await p9.fill('.sheet #xq', 'technogym');
  await p9.waitForFunction(() => /Technogym/.test(document.querySelector('.sheet #xl')?.textContent || ''));
  await p9.click('.sheet #xl [data-id]');
  await p9.locator('.sheet').last().locator('#acts button', { hasText: 'Ajouter' }).click();
  await p9.waitForFunction(() => /Presse Technogym 45°/.test(document.querySelector('.sheet')?.textContent || ''));
  // supprimer
  await p9.goto(BASE + '#exercices'); await p9.reload(); await p9.waitForSelector('#xl li');
  await p9.click('#xe button[data-v="__perso"]');
  await p9.click('#xl [data-id]');
  await p9.click('.sheet button:has-text("Supprimer")');
  await p9.click('.sheet button.danger:has-text("Supprimer"), dialog button:has-text("Supprimer")');
  await p9.waitForFunction(() => document.querySelector('#xc').textContent.startsWith('0 exercice'));
  await c9.close();
});

await step('chrono : ajouter un exercice en cours de séance ; eau : quantité libre', async () => {
  const c = await browser.newContext({ ...devices['iPhone 13'] });
  const p = await c.newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(BASE + '#chrono');
  await p.click('#free');
  await p.waitForSelector('#addx');
  assert.match(await p.textContent('#ex'), /Aucun exercice/);
  await p.click('#addx');
  await p.waitForSelector('.sheet #xq');
  await p.fill('.sheet #xq', 'pendulum');
  await p.waitForFunction(() => /Pendulum/.test(document.querySelector('.sheet #xl')?.textContent || ''));
  await p.click('.sheet #xl [data-id]');
  await p.locator('.sheet').last().locator('#acts button', { hasText: 'Ajouter' }).click();
  await p.waitForFunction(() => /Pendulum squat[\s\S]*Exercice 1 \/ 1/.test(document.querySelector('#ex')?.textContent || ''));
  await p.waitForFunction(() => !document.querySelector('.sheet'));
  // un 2e exercice devient l'exercice affiché
  await p.click('#addx');
  await p.fill('.sheet #xq', 'nordic');
  await p.waitForFunction(() => /Nordic/.test(document.querySelector('.sheet #xl')?.textContent || ''));
  await p.click('.sheet #xl [data-id]');
  await p.locator('.sheet').last().locator('#acts button', { hasText: 'Ajouter' }).click();
  await p.waitForFunction(() => /Nordic curl[\s\S]*Exercice 2 \/ 2/.test(document.querySelector('#ex')?.textContent || ''));
  const cur = await p.evaluate(async () => (await import('./js/store.js')).kvGet('current'));
  assert.equal(cur.items.length, 2);
  assert.equal(cur.items[1].sets.length, 3);
  // eau : quantité libre
  await p.goto(BASE + '#repas');
  await p.click('#wother');
  await p.waitForSelector('.sheet #wv');
  await p.fill('#wv', '60');
  await p.waitForFunction(() => /600 ml/.test(document.querySelector('#wm').textContent));
  await p.click('#wadd');
  await p.waitForFunction(() => !document.querySelector('.sheet'));
  await p.click('#wother');
  await p.click('.sheet [data-u="L"]');
  await p.fill('#wv', '1,5');
  await p.click('#wadd');
  await p.click('#wother');
  await p.click('.sheet [data-q="330"]');
  await p.click('#wother');
  await p.fill('#wv', '20');
  await p.click('#wrm'); // corriger : retirer 20 cl
  await p.waitForFunction(() => !document.querySelector('.sheet'));
  const day = await p.evaluate(async () => (await import('./js/state.js')).getDay((await import('./js/state.js')).today()));
  assert.equal(day.water, 600 + 1500 + 330 - 200);
  await p.click('#wother');
  await p.fill('#wv', '9');
  await p.click('.sheet [data-u="L"]');
  assert.match(await p.textContent('#wm'), /non valide/);
  await c.close();
});

await step('intro : logo + salutation + séance du jour, touche pour passer, une fois par ouverture', async () => {
  const c = await browser.newContext({ ...devices['iPhone 13'] });
  const p = await c.newPage();
  p.on('pageerror', e => errors.push(e.message));
  // sans ?intro (navigateur de test) : pas d'intro
  await p.goto(BASE + '#accueil');
  await p.waitForFunction(() => !document.getElementById('intro'));
  // un programme prévu aujourd'hui apparaît dans l'intro
  await p.evaluate(async () => {
    const wd = (new Date().getDay() + 6) % 7;
    await (await import('./js/store.js')).kvSet('programs', [{ id: 'p1', nom: 'Push', jours: [wd], items: [] }]);
  });
  await p.evaluate(() => sessionStorage.clear());
  await p.goto(BASE + '?intro#accueil');
  await p.waitForSelector('#intro.go');
  await p.waitForFunction(() => /Au programme : Push/.test(document.querySelector('#intro .in-line').textContent));
  assert.match(await p.textContent('#intro .in-hello'), /Bonjour|Bon après-midi|Bonsoir|Encore debout/);
  await p.click('#intro');
  await p.waitForFunction(() => !document.getElementById('intro'));
  await p.click('nav a[data-tab="repas"]'); // l'appli reste utilisable
  // disparaît seule après ~2,6 s
  await p.evaluate(() => sessionStorage.clear());
  await p.reload();
  await p.waitForSelector('#intro.go');
  await p.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 5000 });
  // même ouverture (rechargement sans ?intro) : pas d'intro
  await p.goto(BASE + '#accueil'); await p.reload();
  assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('intro') || document.body).display === 'none' || !document.getElementById('intro')), true);
  await c.close();
});

await step('repas : boissons en ml (canette de soda), pains du boulanger (1/2 baguette), raccourcis', async () => {
  const c = await browser.newContext({ ...devices['iPhone 13'] });
  const p = await c.newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(BASE + '#repas');
  await p.click('[data-add="collation"]');
  await p.click('#qk [data-q="soda"]');
  await p.waitForFunction(() => /Soda cola, sucré/.test(document.querySelector('#res').textContent));
  assert.match(await p.textContent('#res'), /\/ 100 ml/);
  await p.click('#res [data-id]:has-text("Soda cola, sucré")');
  await p.waitForSelector('#gr');
  assert.match(await p.textContent('label[for="gr"]'), /Quantité \(ml\)/);
  assert.equal(await p.inputValue('#gr'), '330');
  assert.match(await p.locator('.sheet').last().locator('.chips').textContent(), /1 canette 33 cl[\s\S]*1 bouteille 50 cl[\s\S]*100 ml/);
  await p.click('#ok');
  await p.waitForFunction(() => /330 ml · 139 kcal/.test(document.querySelector('main').textContent));
  // pain du boulanger
  await p.click('[data-add="dejeuner"]');
  await p.fill('#q', 'baguette tradition');
  await p.click('#res [data-id]:has-text("Baguette tradition")');
  await p.locator('.sheet').last().locator('[data-g="125"]').click();
  await p.click('#ok');
  await p.waitForFunction(() => /125 g · 349 kcal/.test(document.querySelector('main').textContent));
  // modifier la boisson : toujours en ml, avec ses portions
  await p.locator('main li', { hasText: 'Soda cola' }).locator('[data-edit]').click();
  await p.waitForSelector('#gr');
  assert.match(await p.textContent('label[for="gr"]'), /Quantité \(ml\)/);
  await p.locator('.sheet').last().locator('[data-g="500"]').click();
  await p.click('#ok');
  await p.waitForFunction(() => /500 ml · 210 kcal/.test(document.querySelector('main').textContent));
  // fromage : raccourci, Comté trouvé, portion 30 g
  await p.click('[data-add="diner"]');
  await p.click('#qk [data-q="fromage"]');
  await p.fill('#q', 'fromage comte');
  await p.click('#res [data-id]:has-text("Comté")');
  assert.equal(await p.inputValue('#gr'), '30');
  await p.click('#ok');
  await p.waitForFunction(() => /Comté\s*30 g/.test(document.querySelector('main').textContent));
  // yaourt : raccourci, skyr, 1 pot de 150 g
  await p.click('[data-add="petitdej"]');
  await p.click('#qk [data-q="yaourt"]');
  await p.waitForFunction(() => /Skyr nature/.test(document.querySelector("#res").textContent));
  await p.click('#res [data-id]:has-text("Skyr nature")');
  assert.equal(await p.inputValue('#gr'), '150');
  await p.click('#ok');
  await p.waitForFunction(() => /Skyr nature \(yaourt islandais\)\s*150 g · 95 kcal/.test(document.querySelector('main').textContent));
  // poisson : raccourci, pavé de saumon 125 g
  await p.click('[data-add="dejeuner"]');
  await p.click('#qk [data-q="poisson"]');
  await p.waitForFunction(() => /Cabillaud/.test(document.querySelector('#res').textContent));
  await p.fill('#q', 'pave saumon grille');
  await p.click('#res [data-id]:has-text("Saumon, grillé/poêlé")');
  assert.equal(await p.inputValue('#gr'), '125');
  await p.click('#ok');
  await p.waitForFunction(() => /Saumon, grillé\/poêlé\s*125 g/.test(document.querySelector('main').textContent));
  // fruit : raccourci, banane en tête, 1 banane = 120 g
  await p.click('[data-add="collation"]');
  await p.click('#qk [data-q="fruit"]');
  await p.waitForFunction(() => /Fraise, crue/.test(document.querySelector('#res').textContent));
  await p.fill('#q', 'banane');
  await p.waitForFunction(() => /^Banane, chair sans peau, crue/.test(document.querySelector('#res [data-id]').textContent.trim()));
  await p.click('#res [data-id]');
  assert.equal(await p.inputValue('#gr'), '120');
  await p.click('#ok');
  await p.waitForFunction(() => /Banane, chair sans peau, crue\s*120 g/.test(document.querySelector('main').textContent));
  // riz : raccourci, riz blanc cuit, 1 portion = 180 g
  await p.click('[data-add="dejeuner"]');
  await p.click('#qk [data-q="riz"]');
  await p.click('#res [data-id]:has-text("Riz blanc, cuit, sans sel ajouté")');
  assert.equal(await p.inputValue('#gr'), '180');
  await p.click('#ok');
  await p.waitForFunction(() => /Riz blanc, cuit, sans sel ajouté\s*180 g/.test(document.querySelector('main').textContent));
  // chocolat : raccourci, 1 carré = 10 g
  await p.click('[data-add="collation"]');
  await p.click('#qk [data-q="chocolat"]');
  await p.click('#res [data-id]:has-text("Chocolat, tablette (aliment moyen)")');
  assert.equal(await p.inputValue('#gr'), '10');
  await p.click('#ok');
  await p.waitForFunction(() => /Chocolat, tablette \(aliment moyen\)\s*10 g/.test(document.querySelector('main').textContent));
  // sauce : mayo, 1 c. à soupe = 15 g
  await p.click('[data-add="dejeuner"]');
  await p.fill('#q', 'mayo');
  await p.waitForFunction(() => /^Mayonnaise \(70% MG min\.\)/.test(document.querySelector('#res [data-id]')?.textContent.trim()));
  await p.click('#res [data-id]');
  assert.equal(await p.inputValue('#gr'), '15');
  await p.click('#ok');
  await p.waitForFunction(() => /Mayonnaise \(70% MG min\.\), préemballée\s*15 g/.test(document.querySelector('main').textContent));
  // fast-food : raccourci, hamburger = 110 g
  await p.click('[data-add="diner"]');
  await p.click('#qk [data-q="fast food"]');
  await p.waitForFunction(() => /^Hamburger, de restauration rapide/.test(document.querySelector('#res [data-id]')?.textContent.trim()));
  await p.click('#res [data-id]');
  assert.equal(await p.inputValue('#gr'), '110');
  await p.click('#ok');
  await p.waitForFunction(() => /Hamburger, de restauration rapide\s*110 g/.test(document.querySelector('main').textContent));
  // sport : shaker whey en ml
  await p.click('[data-add="collation"]');
  await p.click('#qk [data-q="complement sportif"]');
  await p.fill('#q', 'shaker');
  await p.waitForFunction(() => /^Shaker whey avec eau/.test(document.querySelector('#res [data-id]')?.textContent.trim()));
  await p.click('#res [data-id]');
  assert.equal(await p.inputValue('#gr'), '280');
  await p.click('#ok');
  await p.waitForFunction(() => /Shaker whey avec eau\s*280 ml/.test(document.querySelector('main').textContent));
  // monde : raccourci puis butter chicken, 1 assiette = 350 g
  await p.click('[data-add="diner"]');
  await p.click('#qk [data-q="monde"]');
  await p.fill('#q', 'butter chicken');
  await p.waitForFunction(() => /^Butter chicken/.test(document.querySelector('#res [data-id]')?.textContent.trim()));
  await p.click('#res [data-id]');
  assert.equal(await p.inputValue('#gr'), '350');
  await p.click('#ok');
  await p.waitForFunction(() => /Butter chicken \(poulet au beurre, sauce tomate-crème\)\s*350 g/.test(document.querySelector('main').textContent));
  // brunch : raccourci puis avocado toast, 1 tartine = 150 g
  await p.click('[data-add="petitdej"]');
  await p.click('#qk [data-q="brunch"]');
  await p.fill('#q', 'avocado toast');
  await p.click('#res [data-id]:has-text("Avocado toast (pain grillé, avocat)")');
  assert.equal(await p.inputValue('#gr'), '150');
  await p.click('#ok');
  await p.waitForFunction(() => /Avocado toast \(pain grillé, avocat\)\s*150 g/.test(document.querySelector('main').textContent));
  // salade composée : raccourci, 1 grande assiette = 350 g
  await p.click('[data-add="dejeuner"]');
  await p.click('#qk [data-q="salade composee"]');
  await p.click('#res [data-id]:has-text("Salade composée maison (crudités, protéine, vinaigrette)")');
  assert.equal(await p.inputValue('#gr'), '350');
  await p.click('#ok');
  await p.waitForFunction(() => /Salade composée maison \(crudités, protéine, vinaigrette\)\s*350 g/.test(document.querySelector('main').textContent));
  // cocktail par mot-clé
  await p.click('[data-add="diner"]');
  await p.fill('#q', 'mojito');
  await p.waitForFunction(() => /Mojito/.test(document.querySelector('#res').textContent));
  await c.close();
});

assert.deepEqual(errors, [], 'erreurs console : ' + errors.join(' | '));
console.log('tous les parcours passent');
await browser.close();
