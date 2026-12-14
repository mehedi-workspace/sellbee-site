/* Play Console setup kit — deterministic steps for a new app listing.
 * Load on a Play Console page:  await import('https://mehedi-workspace.github.io/sellbee-site/play-kit/play-kit.js?v=' + Date.now())
 * Then:  await PK.run('<step>', cfg)   (navigate to PK.url(step, cfg) first; one step per page load)
 * Step order (Play requires sign-in before target audience):
 *   privacy, signin, ads, adid, government, finance, health, target, datasafety,
 *   rating, contact, category, listing, countries
 * cfg = app JSON (see apps/*.json) plus secrets passed at run time (cfg.review.password).
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const txt = () => document.body.innerText;
const vis = (e) => e && e.offsetParent !== null;
const lab = (r) => (r.closest('label,mat-radio-button,material-radio,material-checkbox,mat-checkbox')?.innerText ||
  r.parentElement?.parentElement?.innerText || '').trim();
const inputs = () => [...document.querySelectorAll('input[type=radio],input[type=checkbox]')].filter(vis);
const textInputs = (root = document) => [...root.querySelectorAll('input,textarea')]
  .filter((i) => vis(i) && !['hidden', 'checkbox', 'radio', 'file'].includes(i.type) && i.getAttribute('aria-label') !== 'Search');

async function waitFor(fn, ms = 15000, step = 300) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(step); }
  return null;
}
function setVal(e, v) {
  e.focus();
  const p = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(p, 'value').set.call(e, v);
  for (const ev of ['input', 'change', 'blur']) e.dispatchEvent(new Event(ev, { bubbles: true }));
  e.blur();
}
function realClick(el) {
  const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'])
    el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y }));
}
function button(label, { last = true } = {}) {
  const bs = [...document.querySelectorAll('button')].filter((b) => vis(b) && b.innerText.trim() === label);
  return last ? bs.pop() : bs[0];
}
async function click(label) { const b = await waitFor(() => button(label)); if (!b) throw new Error('No button: ' + label); b.click(); await sleep(900); }
async function saved(ms = 8000) {
  const m = await waitFor(() => txt().match(/Change saved|Draft saved|Your changes have been saved|couldn't be saved[^\n]*/), ms);
  if (!m) return 'no confirmation';
  if (/couldn't/.test(m[0])) throw new Error(m[0]);
  return m[0];
}
async function check(labelRe, on = true) {
  const e = inputs().find((r) => labelRe.test(lab(r)));
  if (!e) throw new Error('No option: ' + labelRe);
  if (e.checked !== on) { e.click(); await sleep(450); }
  return e;
}
/* Answer the radio question whose text matches qRe with the option whose label starts with opt. */
async function answer(qRe, opt) {
  const leaves = [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && vis(e) && qRe.test(e.textContent));
  const q = leaves[leaves.length - 1];
  if (!q) throw new Error('No question: ' + qRe);
  const r = inputs().find((i) => (q.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_FOLLOWING) &&
    (i.type === 'radio') && lab(i).split('\n')[0].trim().startsWith(opt));
  if (!r) throw new Error('No answer "' + opt + '" after ' + qRe);
  if (!r.checked) { r.click(); await sleep(600); }
}
async function nextUntil(re, max = 6) {
  for (let i = 0; i < max && !re.test(txt()); i++) { const b = button('Next'); if (!b) break; b.click(); await sleep(2500); }
  return re.test(txt());
}
async function dropFiles(sectionTitle, files) {
  const title = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim() === sectionTitle);
  if (!title) throw new Error('No section ' + sectionTitle);
  const zone = [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 &&
    /^(Add assets from asset library or drag and drop|Open asset library)$/.test(e.textContent.trim()))
    .find((l) => title.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING);
  const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
  for (const t of [zone, zone.parentElement, zone.parentElement.parentElement, zone.parentElement.parentElement.parentElement]) {
    for (const ev of ['dragenter', 'dragover', 'drop']) t.dispatchEvent(new DragEvent(ev, { bubbles: true, cancelable: true, dataTransfer: dt }));
    await sleep(500);
    if (txt().includes(files[0].name)) break;
  }
}
async function fetchFile(url, name, type = 'image/png') {
  for (let k = 0; k < 10; k++) {
    const r = await fetch(url, { cache: 'no-store' });
    if (r.ok) return new File([await r.blob()], name, { type });
    await sleep(4000);
  }
  throw new Error('Fetch failed ' + url);
}
/* Remove all assets currently in a listing section (between its title and the next section title). */
async function clearSection(title, nextTitle) {
  for (let k = 0; k < 12; k++) {
    const a = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim() === title);
    const b = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim() === nextTitle);
    const x = [...document.querySelectorAll('button')].find((btn) => btn.innerText.trim() === 'close' &&
      (a.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING) && (btn.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
    if (!x) return; x.click(); await sleep(700);
  }
}

const PURPOSES = ['App functionality', 'Analytics', 'Developer communications', 'Advertising or marketing',
  'Fraud prevention, security, and compliance', 'Personalization', 'Account management'];

const STEPS = {
  privacy: { path: 'app-content/privacy-policy', async run(c) {
    const e = await waitFor(() => [...document.querySelectorAll('input')].find((i) => i.getAttribute('aria-label') === 'Privacy policy URL'));
    setVal(e, c.privacyUrl); await sleep(600); await click('Save'); return saved();
  } },
  signin: { path: 'app-content/testing-credentials', async run(c) {
    await waitFor(() => /Is any part of your app restricted/.test(txt()));
    if (!c.review) { await answer(/Is any part of your app restricted/, 'No'); await click('Save'); return saved(); }
    await answer(/Is any part of your app restricted/, 'Yes');
    if (!txt().includes(c.review.name)) {
      await click('Add details');
      const d = await waitFor(() => document.querySelector('[role=dialog]'));
      const f = textInputs(d);           // name, username, password, instructions
      setVal(f[0], c.review.name);
      if (c.review.username) setVal(f[1], c.review.username);
      setVal(f[2], c.review.password);
      setVal(f[3], c.review.instructions);
      const cb = [...d.querySelectorAll('input[type=checkbox]')].find((i) => /full access/.test(lab(i)));
      if (cb && !cb.checked) { cb.click(); await sleep(400); }
      await click('Add');
      await waitFor(() => !document.querySelector('[role=dialog]'), 8000);
    }
    await click('Save'); return saved();
  } },
  ads: { path: 'app-content/ads-declaration', async run(c) {
    await waitFor(() => inputs().length);
    await check(c.containsAds ? /^Yes, my app contains ads/ : /^No, my app does not contain ads/);
    await click('Save'); return saved();
  } },
  adid: { path: 'app-content/ad-id-declaration', async run(c) {
    await waitFor(() => inputs().length);
    if (!c.adIdPurposes?.length) { await check(/^No$/); await click('Save'); return saved(); }
    await check(/^Yes/); await sleep(1200);
    for (const p of c.adIdPurposes) await check(new RegExp('^' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    await click('Save'); return saved();
  } },
  government: { path: 'app-content/government-apps', async run(c) {
    await waitFor(() => inputs().length);
    await check(c.governmentApp ? /^Yes/ : /^No/); await click('Save'); return saved();
  } },
  finance: { path: 'app-content/finance', async run() {
    await waitFor(() => inputs().length);
    await check(/doesn't provide any financial/); await click('Next'); await sleep(1500); await click('Save'); return saved();
  } },
  health: { path: 'app-content/health', async run() {
    await waitFor(() => inputs().length);
    await check(/does not have any health features/); await click('Next'); await sleep(1500); await click('Save'); return saved();
  } },
  target: { path: 'app-content/target-audience-content', async run(c) {
    await waitFor(() => inputs().length);
    if (/Complete Sign in details section/.test(txt())) throw new Error('Run signin first');
    for (const g of c.targetAges) await check(new RegExp('^' + g));
    await nextUntil(/Here's what you've told us|If you save, changes will be saved/, 6);
    await click('Save'); return saved();
  } },
  datasafety: { path: 'app-content/data-privacy-security', async run(c) {
    const d = c.dataSafety;
    await waitFor(() => /Step 1 of 5/.test(txt()));
    if (!(await nextUntil(/Step 2 of 5/))) throw new Error('Could not reach step 2');
    await answer(/Does your app collect or share any of the required user data types/, d.collectsData ? 'Yes' : 'No');
    if (d.collectsData) {
      await answer(/encrypted in transit/, d.encryptedInTransit ? 'Yes' : 'No');
      await check(/^My app does not allow users to create an account/, d.accountCreation === 'none');
      await answer(/login to your app with accounts created outside/, d.externalLogin ? 'Yes' : 'No');
      if (d.deletionUrl) {
        await answer(/request that their data is deleted/, 'Yes');
        const u = await waitFor(() => [...document.querySelectorAll('input')].find((i) => i.getAttribute('aria-label') === 'Delete data URL'));
        setVal(u, d.deletionUrl);
      }
    }
    await sleep(600);
    if (!(await nextUntil(/Step 3 of 5/))) throw new Error('Could not reach step 3');
    if (d.collectsData) {
      for (const [name] of Object.entries(d.types)) {
        [...document.querySelectorAll('button')].filter((b) => b.innerText.trim().startsWith('Show')).forEach((b) => b.click());
        await sleep(600);
        const cb = [...document.querySelectorAll('input[type=checkbox]')].find((i) => lab(i).split('\n')[0].trim() === name);
        if (!cb) throw new Error('No data type ' + name);
        if (!cb.checked) { cb.click(); await sleep(400); }
      }
    }
    if (!(await nextUntil(/Step 4 of 5/))) throw new Error('Could not reach step 4');
    for (const [name, t] of Object.entries(d.types || {})) {
      [...document.querySelectorAll('button')].filter((b) => b.innerText.trim().startsWith('Show')).forEach((b) => b.click());
      await sleep(600);
      const open = [...document.querySelectorAll('button,a')].find((b) => b.getAttribute('aria-label') === `Open ${name} questions`);
      if (!open) throw new Error('No questions for ' + name);
      open.click();
      await waitFor(() => /Is this data collected, shared, or both/.test(txt()));
      await sleep(800);
      await check(/^Collected/, !!t.collected); await check(/^Shared/, !!t.shared); await sleep(900);
      if (t.collected) {
        await check(t.ephemeral ? /^Yes, this collected data is processed ephemerally/ : /^No, this collected data is not processed ephemerally/);
        await check(t.required ? /^Data collection is required/ : /^Users can choose whether this data is collected/);
      }
      const boxes = inputs().filter((i) => i.type === 'checkbox' && PURPOSES.includes(lab(i).split('\n')[0].trim()));
      const groups = [];
      if (t.collected) groups.push(t.collectPurposes || []);
      if (t.shared) groups.push(t.sharePurposes || []);
      groups.forEach((want, gi) => {
        boxes.slice(gi * 7, gi * 7 + 7).forEach((b) => {
          const on = want.includes(lab(b).split('\n')[0].trim());
          if (b.checked !== on) b.click();
        });
      });
      await sleep(600);
      await click('Save');
      await waitFor(() => !/Is this data processed ephemerally\?/.test(txt()) || !button('Save'), 6000);
      await sleep(1200);
    }
    if (!(await nextUntil(/Step 5 of 5/))) throw new Error('Could not reach preview');
    await click('Save'); return saved();
  } },
  rating: { path: 'app-content/content-rating-overview', async run(c) {
    const r = c.contentRating;
    const start = await waitFor(() => [...document.querySelectorAll('button,a')].find((b) => /^(Start questionnaire|Start new questionnaire)$/.test(b.innerText.trim())));
    start.click();
    await waitFor(() => /Category/.test(txt()) && textInputs().length);
    setVal(textInputs()[0], r.email);
    await check(new RegExp('^' + r.category));
    await check(/^I agree to the Terms of Use/);
    await click('Next');
    await waitFor(() => /Downloaded App|Questionnaire/.test(txt()));
    for (let round = 0; round < 40; round++) {
      const byName = {};
      inputs().filter((i) => i.type === 'radio').forEach((i) => { (byName[i.name] ||= []).push(i); });
      const open = Object.values(byName).find((g) => !g.some((i) => i.checked));
      if (!open) break;
      const first = open[0];
      const leaves = [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && vis(e) &&
        /\?/.test(e.textContent) && (e.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING));
      const q = leaves.length ? leaves[leaves.length - 1].textContent : '';
      const rule = (r.yes || []).find((p) => new RegExp(p, 'i').test(q));
      const want = rule ? 'Yes' : 'No';
      const opt = open.find((i) => lab(i).split('\n')[0].trim() === want) || open[open.length - 1];
      opt.click(); await sleep(900);
    }
    await click('Save'); await sleep(3000);
    await click('Next'); await waitFor(() => /Your ratings|Rating authority/.test(txt()));
    await click('Save'); await sleep(4000);
    return /Completed|Change saved/.test(txt()) ? 'rating saved' : 'check rating page';
  } },
  contact: { path: 'store-settings', async run(c) {
    await waitFor(() => button('Edit', { last: false }));
    [...document.querySelectorAll('button')].filter((b) => b.innerText.trim() === 'Edit')[1].click();
    await sleep(2000);
    const f = textInputs().filter((i) => i.type !== 'checkbox');   // email, phone, website
    setVal(f[0], c.contact.email); if (c.contact.phone) setVal(f[1], c.contact.phone); setVal(f[2], c.contact.website);
    await sleep(600); await click('Save'); return saved();
  } },
  category: { path: 'store-settings', async run(c) {
    await waitFor(() => button('Edit', { last: false }));
    [...document.querySelectorAll('button')].filter((b) => b.innerText.trim() === 'Edit')[0].click();
    await sleep(2000);
    const dd = [...document.querySelectorAll('material-dropdown-select')].filter(vis).pop();
    realClick(dd.querySelector('[role=button],[role=combobox]') || dd); await sleep(1200);
    const opt = [...document.querySelectorAll('[role=option],material-select-dropdown-item')].find((o) => o.innerText.trim() === c.category);
    if (!opt) throw new Error('No category ' + c.category);
    realClick(opt); await sleep(1200);
    if (!dd.innerText.includes(c.category)) throw new Error('Category did not stick — click it by hand once');
    await click('Save'); return saved();
  } },
  listing: { path: 'store-listings/default/edit', async run(c) {
    const L = c.listing;
    await waitFor(() => textInputs().length >= 3);
    const f = textInputs();          // name, short, full, video, ...
    setVal(f[0], L.title); setVal(f[1], L.short);
    const full = L.full || await (await fetch(L.fullUrl, { cache: 'no-store' })).text();
    setVal(f[2], full.replace(/\r/g, '').trimEnd());
    const files = async (urls) => Promise.all(urls.map((u) => fetchFile(u, u.split('/').pop())));
    await clearSection('App icon', 'Feature graphic'); await dropFiles('App icon', await files([L.icon])); await sleep(3000);
    await clearSection('Feature graphic', 'Video'); await dropFiles('Feature graphic', await files([L.feature])); await sleep(3000);
    await clearSection('Phone screenshots', 'Foldable Screenshots');
    for (const u of L.phoneScreenshots) {          // one at a time keeps the order
      await dropFiles('Phone screenshots', await files([u]));
      await waitFor(() => txt().includes(u.split('/').pop()), 20000); await sleep(1500);
    }
    await click('Save as draft'); return saved();
  } },
  countries: { path: 'tracks/production?tab=countryAvailability', async run(c) {
    await waitFor(() => /Countries \/ regions/.test(txt()));
    if (/Targeted \(\d+\)/.test(txt())) return 'already targeted: ' + txt().match(/Targeted \((\d+)\)/)[1];
    const add = [...document.querySelectorAll('a,button')].find((b) => b.innerText.trim() === 'Add countries / regions');
    if (add) { add.click(); await sleep(3500); }
    const head = document.querySelector('mat-checkbox input, [role=checkbox]');
    realClick(head.closest('mat-checkbox') || head); await sleep(1500);
    await click('Save'); await sleep(3000);
    const m = txt().match(/Targeted \((\d+)\)/);
    return m ? 'targeted ' + m[1] : 'check countries';
  } },
};

const PK = {
  STEPS, sleep, waitFor, setVal, answer, check, click, saved, dropFiles, fetchFile,
  order: ['privacy', 'signin', 'ads', 'adid', 'government', 'finance', 'health', 'target', 'datasafety',
    'rating', 'contact', 'category', 'listing', 'countries'],
  url(step, c) { return `https://play.google.com/console/u/0/developers/${c.developerId}/app/${c.appId}/${STEPS[step].path}`; },
  async run(step, c) {
    const s = STEPS[step]; if (!s) throw new Error('Unknown step ' + step);
    try { return step + ': ' + (await s.run(c)); } catch (e) { return step + ': FAILED ' + e.message; }
  },
};
window.PK = PK;
export default PK;
