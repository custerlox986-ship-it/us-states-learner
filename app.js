'use strict';
(function () {
  const STATES = window.STATES;          // 50 states
  const MAP = window.US_MAP;             // {viewBox, paths:{fips:d}}
  const $ = (s, r) => (r || document).querySelector(s);
  const app = () => document.getElementById('app');

  // ---------- small helpers ----------
  function el(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function shuffle(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  // normalized comparison for Type mode
  function nickParts(st) {
    return String(st.nickname).split('/').map(x => x.trim()).filter(Boolean);
  }
  function nickMatch(input, st) {
    const n = norm(input);
    return nickParts(st).some(p => norm(p) === n);
  }

  function norm(s) {
    return String(s).toLowerCase()
      .replace(/\bst\.?\s+/g, 'saint ')
      .replace(/^the\s+/, '')
      .replace(/[^a-z0-9 ]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function pickOptions(correct, pool, n) {
    const others = shuffle(pool.filter(x => x !== correct)).slice(0, n - 1);
    return shuffle([correct].concat(others));
  }
  function setProgress(p) {
    document.getElementById('progressBar').style.width = (p * 100) + '%';
  }
  function setTitle(t) { document.getElementById('title').textContent = t; }
  function showCounter(t) {
    const c = $('#topbar .counter');
    if (c) c.textContent = t;
  }
  function clearCounter() { showCounter(''); }

  // ---------- map ----------
  function buildMapSVG(fips) {
    let s = '<svg class="usmap" viewBox="' + MAP.viewBox +
      '" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">';
    for (const id in MAP.paths) {
      const sel = id === fips;
      // colours come from CSS variables so the map follows the light/dark theme
      s += '<path d="' + MAP.paths[id] + '" ' +
        'style="fill:' + (sel ? 'var(--accent)' : 'var(--map-land)') + ';stroke:var(--map-stroke)" ' +
        'stroke-width="0.6"/>';
    }
    s += '</svg>';
    return s;
  }

  // ---------- transcription block (shared) ----------
  function transcriptionHTML(st) {
    return '<div class="transcription">' +
      '<h4>Pronunciation &amp; meaning</h4>' +
      transRow(st.name, st.ipaState, st.ruState, null) +
      transRow(st.capital, st.ipaCapital, st.ruCapital, null) +
      transRow(st.nickname, st.ipaNick, st.ruNick, st.nickRu) +
      '</div>';
  }
  function transRow(name, ipa, ru, translation) {
    let t = '<div class="trans-row"><span class="tname">' + name + '</span> — ' +
      '<span class="ipa">' + ipa + '</span> &nbsp; <span class="ru">' + ru + '</span>';
    if (translation) t += ' &nbsp;<em>(' + translation + ')</em>';
    t += '</div>';
    return t;
  }

  // ---------- views ----------
  function renderHome() {
    setTitle('US States Learner');
    setProgress(0); clearCounter();
    const v = el('div', 'view active');
    const cards = [
      { ico: '🔎', title: 'Explore', slug: 'explore', desc: 'Alphabetical list of states. Tap a state to see its capital, nickname and location on the US map.' },
      { ico: '✅', title: 'Quiz', slug: 'quiz', desc: 'Multiple choice. 50 states in random order — pick the capital and the nickname.' },
      { ico: '⌨️', title: 'Type It', slug: 'typeit', desc: 'Same idea, but type the answers yourself. Great for spelling practice.' }
    ];
    v.innerHTML =
      '<h1 class="app-title">US States Learner</h1>' +
      '<p class="subtitle">Learn all 50 state capitals &amp; nicknames</p>' +
      '<div class="menu-grid">' +
        cards.map(c => menuCard(c.ico, c.title, c.slug, c.desc)).join('') +
      '</div>';
    v.querySelector('[data-go="explore"]').onclick = renderExplore;
    v.querySelector('[data-go="quiz"]').onclick = () => startSession('quiz');
    v.querySelector('[data-go="typeit"]').onclick = () => startSession('type');
    mount(v);
  }
  function menuCard(ico, title, slug, desc) {
    return '<button class="menu-card" data-go="' + slug + '">' +
      '<div class="mc-ico">' + ico + '</div>' +
      '<div class="mc-title">' + title + '</div>' +
      '<div class="mc-desc">' + desc + '</div></button>';
  }

  // ---- Explore ----
  function renderExplore() {
    setTitle('Explore'); setProgress(0); clearCounter();
    const v = el('div', 'view active');
    const search = el('input', 'search-box');
    search.placeholder = 'Search a state...';
    const list = el('div', 'state-list');
    v.appendChild(search); v.appendChild(list);
    function draw(filter) {
      list.innerHTML = '';
      const f = filter.toLowerCase();
      STATES.forEach((s, i) => {
        if (!s.name.toLowerCase().includes(f)) return;
        const r = (window.REF && window.REF[s.name]) || {};
        const row = el('div', 'state-row');
        row.innerHTML =
          '<span class="row-num">' + (i + 1) + '</span>' +
          '<span class="row-name">' + s.name + '</span>' +
          '<span class="row-order">' +
            (r.order ? '<span class="ord-num">' + r.order + '</span><span class="ord-lbl">state</span>' : '') +
          '</span>';
        row.onclick = () => renderDetail(s);
        list.appendChild(row);
      });
    }
    search.oninput = () => draw(search.value);
    draw('');
    mount(v);
  }
  function ordinal(n) {
    const s2 = Number(n) % 100;
    if (s2 >= 11 && s2 <= 13) return 'th';
    return ['th', 'st', 'nd', 'rd'][Number(n) % 10] || 'th';
  }

  // Long-form history: an array of paragraphs (older data was a single string)
  function historyParas(r) {
    if (!r.history) return '<p>\u2014</p>';
    const paras = Array.isArray(r.history) ? r.history : [r.history];
    return paras.map(function (p) { return '<p>' + p + '</p>'; }).join('');
  }

  // Congressional paper-trail for one state (CRS R47747, tables 2-5)
  function historySteps(r) {
    const steps = [];
    if (r.terr) steps.push(['Territorial government', r.terr]);
    if (r.enab) steps.push(['Enabling act', r.enab]);
    if (r.adm)  steps.push(['Admission act', r.adm]);
    if (r.ref)  steps.push(['Statehood vote', r.ref]);
    if (!steps.length) return '';
    let rows = '';
    steps.forEach(function (kv) {
      rows += '<dt>' + kv[0] + '</dt><dd>' + kv[1] + '</dd>';
    });
    return '<details class="hist-details">' +
             '<summary>Congressional record &amp; votes</summary>' +
             '<dl class="hist-steps">' + rows + '</dl>' +
           '</details>';
  }

  function esc(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // full-screen photo viewer
  function openLightbox(src, caption) {
    const lb = el('div', 'lightbox');
    lb.innerHTML = '<img src="' + src + '" alt="' + esc(caption) + '"><div class="lb-cap">' + esc(caption) + '</div>' +
                   '<span class="lb-close">✕</span>';
    lb.onclick = () => lb.remove();
    document.body.appendChild(lb);
  }

  function galleryHTML(r, st) {
    const sights = r.sights || [];
    if (!sights.length) return '';
    let cards = '';
    sights.forEach(s => {
      cards += '<div class="gal-card" data-src="' + s.photo + '" data-cap="' + esc(s.name + ' — ' + s.city) + '">' +
                 '<div class="gal-img"><img loading="lazy" src="' + s.photo + '" alt="' + esc(s.name) + '"></div>' +
                 '<div class="gal-cap"><b>' + esc(s.name) + '</b><span>' + esc(s.city) + '</span></div>' +
               '</div>';
    });
    return '<div class="sec-head">Photos of ' + esc(st.name) + '</div>' +
           '<div class="gallery">' + cards + '</div>';
  }

  function attractionsHTML(r) {
    const sights = r.sights || [];
    if (!sights.length) return '';
    let items = '';
    sights.forEach((s, i) => {
      items += '<div class="attr-item" data-src="' + s.photo + '" data-cap="' + esc(s.name + ' — ' + s.city) + '">' +
                 '<div class="attr-img"><img loading="lazy" src="' + s.photo + '" alt="' + esc(s.name) + '"></div>' +
                 '<div class="attr-body">' +
                   '<div class="attr-name">' + (i + 1) + '. ' + esc(s.name) + '</div>' +
                   '<div class="attr-city">' + esc(s.city) + '</div>' +
                   '<div class="attr-desc">' + esc(s.desc) + '</div>' +
                 '</div>' +
               '</div>';
    });
    return '<div class="attr-box">' +
             '<h4>Top attractions</h4>' +
             '<p class="attr-lead">The landmarks and places ' + 'this state is best known for.</p>' +
             items +
           '</div>';
  }

  // Move to the state that comes before/after the given one in the A–Z list
  function goTo(target) {
    renderDetail(target);
    window.scrollTo(0, 0);
  }
  // Horizontal swipe on a state page = previous / next state
  function wireSwipe(st) {
    const root = app();
    let sx = 0, sy = 0, tracking = false;
    root.ontouchstart = e => {
      if (e.touches.length !== 1 || e.target.closest('.gallery, .lightbox, input, textarea')) { tracking = false; return; }
      tracking = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    };
    root.ontouchend = e => {
      if (!tracking) return;
      tracking = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      const pos = STATES.findIndex(x => x.name === st.name);
      if (dx < 0 && pos < STATES.length - 1) goTo(STATES[pos + 1]);
      else if (dx > 0 && pos > 0) goTo(STATES[pos - 1]);
    };
  }

  function renderDetail(st) {
    setTitle(st.name); setProgress(0); clearCounter();
    const pos = STATES.findIndex(x => x.name === st.name);
    const r = (window.REF && window.REF[st.name]) || {};
    const dash = v => (v === undefined || v === null || v === '') ? '—' : v;

    function pron(row) {
      if (!row.ipa) return '';
      let out = '<span class="ipa">' + row.ipa + '</span> <span class="ru">' + row.ru + '</span>';
      if (row.tr) out += ' <em>(' + row.tr + ')</em>';
      return out;
    }
    function table(rows) {
      let body = '';
      rows.forEach(row => {
        body += '<tr><td class="rt-label">' + row.label + '</td>' +
                '<td class="rt-val">' + row.val + '</td>' +
                '<td class="rt-pron">' + pron(row) + '</td></tr>';
      });
      return '<table class="ref-table"><thead><tr>' +
             '<th>Field</th><th>Value</th><th>Pronunciation</th>' +
             '</tr></thead><tbody>' + body + '</tbody></table>';
    }

    const basics = [
      { label: 'State',    val: st.name,    ipa: st.ipaState,   ru: st.ruState,   tr: null },
      { label: 'Capital',  val: st.capital, ipa: st.ipaCapital, ru: st.ruCapital, tr: null },
      { label: 'Nickname', val: st.nickname, ipa: st.ipaNick,   ru: st.ruNick,    tr: st.nickRu }
    ];
    const extras = [
      { label: 'Region',           val: dash(r.region) },
      { label: 'Largest city',     val: dash(r.largestCity) },
      { label: 'Population (2020)',val: dash(r.pop2020) },
      { label: 'Capital population (2020)', val: dash(r.capitalPop2020) },
      { label: 'Land area',        val: dash(r.landArea) },
      { label: 'Statehood',        val: dash(r.admitted) + (r.order ? ' (' + r.order + ordinal(r.order) + ' state)' : '') },
      { label: 'State bird',       val: dash(r.bird) },
      { label: 'State flower',     val: dash(r.flower) },
      { label: 'Top industry',     val: dash(r.industry) }
    ];

    const nickTitle = st.nickname.split('/')[0].trim();
    const nickSection = r.nickOrigin
      ? '<details class="sec nick-sec" open>' +
          '<summary><span class="sec-ico">★</span>Why is it called “' + esc(nickTitle) + '”?</summary>' +
          '<div class="nick-body">' + esc(r.nickOrigin) + '</div>' +
        '</details>'
      : '';
    const extraSection =
      '<details class="sec addl-sec">' +
        '<summary><span class="sec-ico">≡</span>Additional Facts</summary>' +
        '<div class="addl-body">' + table(extras) + '</div>' +
      '</details>';

    const prev = pos > 0 ? STATES[pos - 1] : null;
    const next = pos < STATES.length - 1 ? STATES[pos + 1] : null;
    const navHTML =
      '<div class="state-nav">' +
        '<button class="nav-btn" id="prevState"' + (prev ? '' : ' disabled') + '>' +
          '<span class="nav-dir">‹ Previous</span>' +
          '<span class="nav-name">' + (prev ? esc(prev.name) : 'First state') + '</span>' +
        '</button>' +
        '<button class="nav-btn next" id="nextState"' + (next ? '' : ' disabled') + '>' +
          '<span class="nav-dir">Next ›</span>' +
          '<span class="nav-name">' + (next ? esc(next.name) : 'Last state') + '</span>' +
        '</button>' +
      '</div>';

    const v = el('div', 'view active');
    v.innerHTML =
      '<span class="back-link" id="back">‹ Back to list</span>' +
      navHTML +
      '<div class="detail-card">' +
        '<h2>' + st.name + '</h2>' +
        '<div class="abbr2">' + st.abbr + ' · FIPS ' + st.fips + '</div>' +
        '<div class="map-box">' + buildMapSVG(st.fips) + '</div>' +
        galleryHTML(r, st) +
        table(basics) +
        nickSection +
        extraSection +
        '<div class="history-box">' +
          '<h4>How it became a state</h4>' +
          historyParas(r) +
          historySteps(r) +
        '</div>' +
        attractionsHTML(r) +
        '<p class="ref-note">Reference data from Britannica and Crest Capital; state history from Wikipedia and the Congressional Research Service (R47747, “Admission of States to the Union”); photos from Wikimedia Commons. Shown for info only, not used in the Quiz/Type tests.</p>' +
      '</div>';
    v.querySelector('#back').onclick = renderExplore;
    const pv = v.querySelector('#prevState'), nx = v.querySelector('#nextState');
    if (prev) pv.onclick = () => goTo(prev);
    if (next) nx.onclick = () => goTo(next);
    v.querySelectorAll('.gal-card, .attr-item').forEach(card => {
      card.onclick = () => openLightbox(card.getAttribute('data-src'), card.getAttribute('data-cap'));
    });
    v.insertAdjacentHTML('beforeend', navHTML.replace('id="prevState"', 'id="prevState2"').replace('id="nextState"', 'id="nextState2"'));
    const pv2 = v.querySelector('#prevState2'), nx2 = v.querySelector('#nextState2');
    if (prev) pv2.onclick = () => goTo(prev);
    if (next) nx2.onclick = () => goTo(next);
    mount(v);
    wireSwipe(st);
  }

  // ---- Sessions (Quiz & Type) ----
  let session = null;
  function startSession(mode) {
    const order = shuffle(STATES.map((_, i) => i));
    session = { mode, order, pos: 0, capOk: 0, nickOk: 0 };
    renderQuestion();
  }
  function renderQuestion() {
    const idx = session.order[session.pos];
    const st = STATES[idx];
    const total = session.order.length;
    const num = session.pos + 1;
    setTitle(session.mode === 'quiz' ? 'Quiz' : 'Type It');
    setProgress(session.pos / total);
    showCounter(num + ' / ' + total);

    const v = el('div', 'view active');
    v.innerHTML =
      '<div class="q-card">' +
        '<div class="q-state-name">' + st.name + '</div>' +
        '<div class="q-state-sub">' + st.abbr + ' — locate it on the map</div>' +
        '<div class="map-box">' + buildMapSVG(st.fips) + '</div>' +
        '<div class="q-question"><span class="qnum">1.</span> What is the capital of ' + st.name + '?</div>' +
        (session.mode === 'quiz' ? optionsHTML(st, 'cap') : inputHTML('cap', 'Type the capital…')) +
        '<div id="cap-fb"></div>' +
        '<div class="q-question"><span class="qnum">2.</span> What is the nickname of ' + st.name + '?</div>' +
        (session.mode === 'quiz' ? optionsHTML(st, 'nick') : inputHTML('nick', 'Type the nickname…')) +
        '<div id="nick-fb"></div>' +
        '<div id="trans"></div>' +
        '<button class="btn" id="nextBtn" style="display:none">Next state ›</button>' +
      '</div>';
    mount(v);

    if (session.mode === 'quiz') wireQuiz(st);
    else wireType(st);

    $('#nextBtn').onclick = () => {
      session.pos++;
      if (session.pos >= total) renderResult();
      else renderQuestion();
    };
  }

  function capPool() {
    return STATES.map(s => s.capital);
  }
  function nickPool() {
    const out = [];
    STATES.forEach(s => nickParts(s).forEach(n => { if (out.indexOf(n) < 0) out.push(n); }));
    return out;
  }
  // Which state does a given option value belong to?
  function stateOfValue(val, kind) {
    const v = norm(val);
    const hit = STATES.find(s2 => kind === 'cap'
      ? norm(s2.capital) === v
      : nickParts(s2).some(n => norm(n) === v));
    return hit ? hit.name : null;
  }

  function optionsHTML(st, kind) {
    let correctList, pool;
    if (kind === 'cap') { correctList = [st.capital]; pool = capPool(); }
    else { correctList = nickParts(st); pool = nickPool(); }

    // all valid correct values for this state, others are distractors
    const okNorms = correctList.map(norm);
    const distractorPool = pool.filter(x => okNorms.indexOf(norm(x)) < 0);

    // Exactly 4 options. If the state has several nicknames, sometimes show an
    // alternate spelling as the correct one, so the learner gets used to both.
    let correctsToShow = [correctList[0]];
    if (correctList.length > 1 && Math.random() < 0.5) {
      correctsToShow = [correctList[Math.floor(Math.random() * correctList.length)]];
    }
    const okShowNorms = correctsToShow.map(norm);
    const picked = correctsToShow.slice();
    const distractors = distractorPool.filter(x => okShowNorms.indexOf(norm(x)) < 0);
    while (picked.length < 4 && distractors.length) {
      const cand = distractors.splice(Math.floor(Math.random() * distractors.length), 1)[0];
      picked.push(cand);
    }
    const opts = shuffle(picked);
    let h = '<div class="opt-grid" data-kind="' + kind + '">';
    opts.forEach(o => {
      const isOk = okNorms.indexOf(norm(o)) >= 0 ? '1' : '0';
      const owner = stateOfValue(o, kind);
      const ownerAttr = owner ? ' data-owner="' + owner.replace(/"/g, '&quot;') + '"' : '';
      h += '<button class="opt" data-ok="' + isOk + '" data-val="' + o.replace(/"/g, '&quot;') + '"' +
           ownerAttr + '>' + o + '</button>';
    });
    h += '</div>';
    return h;
  }
  function inputHTML(kind, placeholder) {
    return '<input class="text-input" id="' + kind + '-input" placeholder="' + placeholder + '" autocomplete="off" autocorrect="off" spellcheck="false">';
  }

  function reveal(st) {
    $('#trans').innerHTML = transcriptionHTML(st);
    const nb = $('#nextBtn');
    nb.style.display = 'block';
    nb.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function wireQuiz(st) {
    let capDone = false, nickDone = false;
    function lock(grid, chosen, correct, fbSel) {
      const buttons = grid.querySelectorAll('.opt');
      buttons.forEach(b => {
        b.disabled = true;
        if (b.getAttribute('data-ok') === '1') b.classList.add('correct');
        else if (b === chosen) b.classList.add('wrong');
      });
      const isOk = chosen.getAttribute('data-ok') === '1';
      const fb = $(fbSel);
      if (isOk) {
        fb.innerHTML = '<div class="feedback ok">✓ Correct!</div>';
      } else {
        const owner = chosen.getAttribute('data-owner');
        const yours = chosen.getAttribute('data-val');
        fb.innerHTML =
          '<div class="feedback bad">✗ You picked: ' + yours +
            (owner ? ' — that belongs to ' + owner : '') + '</div>' +
          '<div class="feedback ok">✓ Correct answer: ' + correct + '</div>';
      }
    }
    const capGrid = $('.opt-grid[data-kind=cap]');
    const nickGrid = $('.opt-grid[data-kind=nick]');
    capGrid.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      if (capDone) return; capDone = true;
      const ok = b.getAttribute('data-ok') === '1';
      if (ok) session.capOk++;
      lock(capGrid, b, st.capital, '#cap-fb');
      if (capDone && nickDone) reveal(st);
    });
    nickGrid.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      if (nickDone) return; nickDone = true;
      const ok = b.getAttribute('data-ok') === '1';
      if (ok) session.nickOk++;
      lock(nickGrid, b, st.nickname, '#nick-fb');
      if (capDone && nickDone) reveal(st);
    });
  }

  function wireType(st) {
    const capInput = $('#cap-input');
    const nickInput = $('#nick-input');
    const checkBtn = el('button', 'btn secondary', 'Check answers');
    $('#nick-fb').after(checkBtn);
    function check() {
      const capOk = norm(capInput.value) === norm(st.capital);
      const nickOk = nickMatch(nickInput.value, st);
      if (capOk) { session.capOk++; capInput.classList.add('ok'); }
      else { capInput.classList.add('bad'); capInput.value = st.capital; }
      if (nickOk) { session.nickOk++; nickInput.classList.add('ok'); }
      else { nickInput.classList.add('bad'); nickInput.value = nickParts(st)[0]; }
      $('#cap-fb').innerHTML = capOk
        ? '<div class="feedback ok">✓ Correct!</div>'
        : '<div class="feedback bad">✗ Correct answer: ' + st.capital + '</div>';
      $('#nick-fb').innerHTML = (nickOk
        ? '<div class="feedback ok">✓ Correct!</div>'
        : '<div class="feedback bad">✗ Correct answer: ' + nickParts(st)[0] + '</div>') +
        (nickParts(st).length > 1 ? '<div class="feedback note">Accepted: ' + st.nickname + '</div>' : '');
      capInput.disabled = true; nickInput.disabled = true;
      checkBtn.disabled = true; checkBtn.style.display = 'none';
      reveal(st);
    }
    checkBtn.onclick = check;
    capInput.addEventListener('keydown', e => { if (e.key === 'Enter') nickInput.focus(); });
    nickInput.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
    setTimeout(() => capInput.focus(), 200);
  }

  function renderResult() {
    setTitle('Results'); setProgress(1); clearCounter();
    const total = session.order.length;
    const v = el('div', 'view active');
    v.innerHTML =
      '<div class="result-card">' +
        '<h2>You finished all 50 states! 🎉</h2>' +
        '<div class="result-score">' + session.capOk + ' / ' + total + '</div>' +
        '<div class="result-sub">Capitals correct</div>' +
        '<div class="result-score">' + session.nickOk + ' / ' + total + '</div>' +
        '<div class="result-sub">Nicknames correct</div>' +
        '<button class="btn" id="again">Play again</button>' +
        '<button class="btn ghost" id="home">Back to menu</button>' +
      '</div>';
    v.querySelector('#again').onclick = () => startSession(session.mode);
    v.querySelector('#home').onclick = renderHome;
    mount(v);
  }

  // ---------- mount ----------
  function mount(v) {
    const root = app();
    root.innerHTML = '';
    root.appendChild(v);
  }

  // ---------- top bar wiring ----------
  document.getElementById('homeBtn').onclick = renderHome;

  // boot
  renderHome();
})();
