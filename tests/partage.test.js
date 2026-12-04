const { chromium } = require('playwright');
let fails = 0; const ok = (n, c) => { console.log((c ? '✅ ' : '❌ ') + n); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('sm_onboarded', '1'); localStorage.setItem('sm_cloud', '{"declined":true}');
    window.__shared = null; });
  await p.goto('http://localhost:8769/?utm=1#x'); await p.waitForTimeout(800);
  await p.evaluate(() => UI.showSettings()); await p.waitForTimeout(400);
  ok('ligne « Partager l\'application » visible avec icône SVG', await p.evaluate(() => { const r = document.getElementById('share-app-row'); return !!r && r.querySelector('svg') && r.getBoundingClientRect().height >= 44; }));
  ok('adresse propre (sans index.html, paramètres ni #)', await p.evaluate(() => Share.url() === location.origin + '/'));
  // 1. feuille de partage native disponible
  await p.evaluate(() => { navigator.share = async d => { window.__shared = d; }; });
  await p.click('#share-app-row'); await p.waitForTimeout(300);
  ok('navigator.share appelé avec titre, texte et lien', await p.evaluate(() => window.__shared && window.__shared.url === Share.url() && window.__shared.title === 'ScoreMaster' && window.__shared.text.length > 10));
  // 2. annulation : aucun message d'erreur
  await p.evaluate(() => { navigator.share = async () => { const e = new Error('x'); e.name = 'AbortError'; throw e; }; });
  await p.evaluate(() => { document.getElementById('toast').className = 'toast'; document.getElementById('toast').textContent = ''; });
  await p.click('#share-app-row'); await p.waitForTimeout(300);
  ok('annulation de la feuille : pas de toast ni de copie', await p.evaluate(() => !document.getElementById('toast').classList.contains('show') && document.getElementById('toast').textContent === ''));
  // 3. sans partage natif : lien copié
  await p.evaluate(() => { navigator.share = undefined; });
  await p.click('#share-app-row'); await p.waitForTimeout(400);
  ok('sans partage natif : lien copié dans le presse-papiers', await p.evaluate(async () => (await navigator.clipboard.readText()) === Share.url()));
  ok('toast de confirmation', await p.evaluate(() => /copié/i.test(document.getElementById('toast').textContent)));
  // 4. clavier
  await p.evaluate(() => { window.__shared = null; navigator.share = async d => { window.__shared = d; }; });
  await p.focus('#share-app-row'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  ok('accessible au clavier (Entrée)', await p.evaluate(() => !!window.__shared));
  // 5. fichier local : refus propre
  ok('hors http(s) : message clair, pas d\'erreur', await p.evaluate(async () => { const u = Share.url; Share.url = () => ''; await Share.app(); Share.url = u; return /adresse web/.test(document.getElementById('toast').textContent); }));
  ok('aucune erreur JS', errs.length === 0); if (errs.length) console.log(errs);
  await b.close(); process.exit(fails ? 1 : 0);
})();
