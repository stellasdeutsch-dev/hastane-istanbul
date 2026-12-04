/* ============================================================
   БОЛЬНИЦА В СТАМБУЛЕ · Alterna
   Весь контент лежит в массивах ниже — правится без вёрстки.
   ============================================================ */
(function () {
'use strict';

const $  = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ============================================================
   1 · ОЗВУЧКА
   ============================================================ */
const Voice = (() => {
  const synth = window.speechSynthesis;
  let voices = [], current = null, rate = 0.9, queue = [], busy = false;

  const sel   = $('#vSel');
  const dot   = $('#vdDot');
  const warn  = $('#vWarn');
  const rateI = $('#vRate');
  const rateV = $('#vRateVal');

  function load() {
    if (!synth) return fail('Браузер не умеет синтез речи. Попробуй Chrome, Safari или Edge.');
    const all = synth.getVoices();
    if (!all.length) return;
    voices = all.filter(v => /^tr/i.test(v.lang));
    if (!voices.length) {
      fail('Турецких голосов в системе нет. macOS: «Универсальный доступ → Устный контент → Системный голос → Настроить», голос Yelda. Windows: «Время и язык → Речь». Текст всё равно можно читать глазами.');
      voices = all.slice(0, 12);
    } else {
      warn.style.display = 'none';
      dot.classList.add('live');
    }
    sel.innerHTML = voices.map((v, i) =>
      `<option value="${i}">${esc(v.name)} · ${esc(v.lang)}${v.localService ? '' : ' · online'}</option>`
    ).join('');
    const saved = +localStorage.getItem('st-voice');
    const idx = (saved >= 0 && saved < voices.length) ? saved : 0;
    sel.value = idx; current = voices[idx];
  }

  function fail(msg) { warn.textContent = msg; warn.style.display = 'block'; }

  function speak(text, opts) {
    if (!synth || !text) return;
    opts = opts || {};
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (current) { u.voice = current; u.lang = current.lang; } else { u.lang = 'tr-TR'; }
    u.rate = opts.rate || rate;
    u.pitch = 1;
    if (opts.onend) u.onend = opts.onend;
    if (opts.onstart) u.onstart = opts.onstart;
    synth.speak(u);
    return u;
  }

  /* последовательное чтение списка фраз */
  function say(list, done) {
    stop();
    queue = list.slice(); busy = true;
    (function next() {
      if (!queue.length || !busy) { busy = false; if (done) done(); return; }
      const item = queue.shift();
      const pause = item.pause || 260;
      speak(item.text, { rate: item.rate, onstart: item.onstart, onend: () => setTimeout(next, pause) });
    })();
  }

  function stop() { busy = false; queue = []; if (synth) synth.cancel(); }

  if (synth) {
    load();
    synth.addEventListener ? synth.addEventListener('voiceschanged', load) : (synth.onvoiceschanged = load);
    setTimeout(load, 400);
  } else { fail('Браузер не умеет синтез речи.'); }

  sel.addEventListener('change', () => {
    current = voices[+sel.value];
    localStorage.setItem('st-voice', sel.value);
    speak('Merhaba. Tam olarak neresi ağrıyor?');
  });
  rateI.addEventListener('input', () => { rate = +rateI.value; rateV.textContent = rate.toFixed(2).replace(/0$/, ''); });
  $('#vTest').addEventListener('click', () => speak('Dünden beri karnım çok ağrıyor. Ağrı batıcı.'));
  $('#vStop').addEventListener('click', stop);
  $('#vdHead').addEventListener('click', () => {
    const d = $('#voiceDock'); d.classList.toggle('min');
    $('#vdToggle').textContent = d.classList.contains('min') ? '▴' : '▾';
  });

  if (!matchMedia('(min-width:1180px)').matches) {
    $('#voiceDock').classList.add('min');
    $('#vdToggle').textContent = '▴';
  }

  return { speak, say, stop };
})();

/* один обработчик на все кнопки ▶ */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-say]');
  if (!b) return;
  $$('.say.playing').forEach(x => x.classList.remove('playing'));
  b.classList.add('playing');
  Voice.speak(b.getAttribute('data-say'), { onend: () => b.classList.remove('playing') });
  setTimeout(() => b.classList.remove('playing'), 6000);
});
const shuffled = n => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sayBtn = (text, big) =>
  `<button class="say${big ? ' say-lg' : ''}" data-say="${esc(text)}" aria-label="Прослушать: ${esc(text)}">▶</button>`;


/* ---- общий тик прокрутки ----------------------------------
   rAF-цикл вместо голого scroll-слушателя: кадрово-плавно и
   не зависит от того, как браузер доставляет события.
   Засыпает через 900 мс без движения, будится любым вводом.  */
const ScrollTick = (() => {
  const subs = [];
  let lastY = -1, lastH = -1, idle = 0, running = false;
  function frame() {
    const y = scrollY, h = document.documentElement.scrollHeight;
    if (y !== lastY || h !== lastH) { lastY = y; lastH = h; idle = 0; subs.forEach(f => { try { f(y); } catch (e) {} }); }
    else idle++;
    if (idle > 54) { running = false; return; }   /* ~900 мс тишины */
    requestAnimationFrame(frame);
  }
  function wake() { idle = 0; if (!running) { running = true; requestAnimationFrame(frame); } }
  ['scroll', 'wheel', 'touchmove', 'touchstart', 'keydown', 'resize', 'load', 'pageshow']
    .forEach(ev => addEventListener(ev, wake, { passive: true }));
  /* во вкладке-невидимке rAF заморожен — будим при возврате */
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastY = -1; wake(); } });
  wake();
  return { add: f => { subs.push(f); wake(); }, wake };
})();

/* ============================================================
   2 · СКРОЛЛ, ПОЯВЛЕНИЯ, СЧЁТЧИКИ
   ============================================================ */
const io = new IntersectionObserver(es => {
  es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
}, { threshold: 0.12, rootMargin: '0px 0px -40px' });
const observeReveals = () => $$('.reveal:not(.in)').forEach(el => io.observe(el));
observeReveals();

/* карточки слов выскакивают по сетке, а не все разом */
const popIO = new IntersectionObserver(es => {
  es.forEach((e, n) => {
    if (!e.isIntersecting) return;
    const el = e.target;
    setTimeout(() => el.classList.add('pop'), REDUCED ? 0 : (n % 6) * 55);
    popIO.unobserve(el);
  });
}, { threshold: 0.08, rootMargin: '0px 0px -30px' });
const observePops = () => $$('.wgrid .w:not(.pop)').forEach(el => popIO.observe(el));

/* параллакс: элементы с data-par плывут медленнее страницы */
let parEls = [];
const collectPar = () => { parEls = $$('[data-par]'); };
function parallax() {
  const vh = innerHeight;
  parEls.forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.bottom < -200 || r.top > vh + 200) return;
    const k = +el.dataset.par || 0.1;
    el.style.transform = `translateY(${((r.top + r.height / 2 - vh / 2) * -k).toFixed(1)}px)`;
  });
}
if (!REDUCED) {
  collectPar();
  ScrollTick.add(parallax);
  addEventListener('resize', () => { collectPar(); parallax(); });
  parallax();
}

/* тонкая линия-пульс поверх страницы */
(function beatline() {
  const bl = document.createElement('div');
  bl.className = 'beatline';
  bl.innerHTML = '<i></i>';
  document.body.appendChild(bl);
  const fill = bl.firstElementChild;
  ScrollTick.add(() => {
    const doc = document.documentElement, h = doc.scrollHeight - innerHeight;
    const atEnd = scrollY + innerHeight >= doc.scrollHeight - 4;
    fill.style.width = (atEnd ? 100 : (h > 0 ? (scrollY / h) * 100 : 0)) + '%';
  });
})();

const countIO = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const el = e.target, to = +el.dataset.count, t0 = performance.now(), dur = 1400;
  (function step(t) {
    const p = Math.min((t - t0) / dur, 1), v = Math.round(to * (1 - Math.pow(1 - p, 3)));
    el.textContent = String(v); /* точные цифры Alterna, без «+» и без пробела в 1716 */
    if (p < 1) requestAnimationFrame(step);
  })(t0);
  countIO.unobserve(el);
}), { threshold: 0.5 });
$$('[data-count]').forEach(el => countIO.observe(el));

/* ---- заголовок героя по буквам + метки времени ---- */
(function hero() {
  const h = $('#heroTitle'), text = h.textContent.trim();
  /* слова не рвутся посреди: каждое в своём неразрывном блоке, однобуквенный предлог держится за следующее слово */
  const words = text.split(/\s+/).reduce((acc, w) => {
    if (acc.length && acc[acc.length - 1].length === 1) acc[acc.length - 1] += ' ' + w; else acc.push(w);
    return acc;
  }, []);
  h.innerHTML = words.map(w => `<span class="wd" style="display:inline-block;white-space:nowrap">${
    w.split('').map(c => c === ' ' ? '<span class="ch on">&nbsp;</span>' : `<span class="ch">${esc(c)}</span>`).join('')
  }</span>`).join(' ');
  const chs = $$('.ch', h);
  if (REDUCED) { chs.forEach(c => c.classList.add('on')); $$('.tmark').forEach(m => m.classList.add('on')); return; }
  chs.forEach((c, i) => setTimeout(() => c.classList.add('on'), 90 + i * 52));
  $$('.tmark').forEach((m, i) => setTimeout(() => m.classList.add('on'), 900 + i * 190));
})();

/* параллакс облаков */
if (!REDUCED) {
  const decos = $$('.deco');
  addEventListener('scroll', () => {
    const y = scrollY;
    decos.forEach((d, i) => { d.style.transform = `translateY(${y * (0.03 + (i % 4) * 0.018)}px)`; });
  }, { passive: true });
}

/* ============================================================
   3 · ПУТЬ ПАЦИЕНТА
   ============================================================ */
const JOURNEY = [
  { door: 'Hasta kabul', ico: '🛎', title: 'Hasta kabul', bubble: 'Hoş geldiniz. Kimliğinizi alabilir miyim?',
    lead: 'Первое, что у тебя спросят, — не «что болит», а документ. Kimlik или ikamet kartı: по номеру тебя находят в системе. Три фразы, и ты уже внутри.',
    lines: [
      { r: 'Приём', de: 'Hoş geldiniz. Kimliğinizi alabilir miyim?', ru: 'Добро пожаловать. Можно ваш документ?' },
      { r: 'Приём', de: 'Şikâyetiniz nedir?', ru: 'На что жалуетесь?' },
      { r: 'Ты', de: 'Dünden beri karnım çok ağrıyor.', ru: 'Со вчера сильно болит живот.', you: 1 },
      { r: 'Приём', de: 'Daha önce bize geldiniz mi?', ru: 'Вы у нас уже были?' },
      { r: 'Ты', de: 'Hayır, ilk defa geliyorum.', ru: 'Нет, я здесь впервые.', you: 1 },
      { r: 'Ты', de: 'Biraz Türkçe konuşuyorum. Yavaş konuşabilir misiniz?', ru: 'Я немного говорю по-турецки. Можете говорить медленно?', you: 1 }
    ] },
  { door: 'Bekleme', ico: '🪑', title: 'Bekleme salonu', bubble: 'Lütfen oturun. Sizi çağıracağız.',
    lead: 'Здесь не происходит ничего. Кроме двух вопросов, которые стоит уметь задать вслух. И номера на табло: его не прочитают, его покажут.',
    lines: [
      { r: 'Приём', de: 'Lütfen bekleme salonunda oturun. Sizi çağıracağız.', ru: 'Присаживайтесь в зале ожидания. Вас вызовут.' },
      { r: 'Ты', de: 'Yaklaşık ne kadar beklerim?', ru: 'Сколько примерно ждать?', you: 1 },
      { r: 'Ты', de: 'Kendimi kötü hissediyorum. Uzanabilir miyim?', ru: 'Мне плохо. Можно прилечь?', you: 1 },
      { r: 'Приём', de: 'Sıra numaranız ekranda çıkacak. Üç numaralı oda.', ru: 'Ваш номер появится на табло. Кабинет номер три.' }
    ] },
  { door: 'Doktor', ico: '💬', title: 'Doktorla konuşma', bubble: 'Tam olarak neresi ağrıyor?',
    lead: 'Главная часть. Врачу нужны четыре вещи: где, как давно, какого характера, насколько сильно. Всё остальное — приятный бонус.',
    lines: [
      { r: 'Врач', de: 'Tam olarak neresi ağrıyor?', ru: 'Где именно болит?' },
      { r: 'Ты', de: 'Burası, sağ alt taraf.', ru: 'Вот здесь, справа внизу.', you: 1 },
      { r: 'Врач', de: 'Ağrı ne zamandan beri var?', ru: 'Как давно боль?' },
      { r: 'Ты', de: 'Yaklaşık beş saattir.', ru: 'Примерно пять часов.', you: 1 },
      { r: 'Врач', de: 'Ağrı batıcı mı, künt mü?', ru: 'Боль колющая или тупая?' },
      { r: 'Ты', de: 'Daha çok batıcı. Sırtıma da yayılıyor.', ru: 'Скорее колющая. И отдаёт в спину.', you: 1 },
      { r: 'Врач', de: 'Birden ona kadar kaç puan verirsiniz?', ru: 'Сколько поставите от одного до десяти?' },
      { r: 'Ты', de: 'Yaklaşık yedi.', ru: 'Примерно семь.', you: 1 },
      { r: 'Врач', de: 'Kronik bir hastalığınız var mı? İlaç kullanıyor musunuz?', ru: 'Есть хронические болезни? Принимаете лекарства?' },
      { r: 'Ты', de: 'Penisiline alerjim var.', ru: 'У меня аллергия на пенициллин.', you: 1 }
    ] },
  { door: 'Muayene', ico: '🩺', title: 'Muayene', bubble: 'Derin nefes alın. Ve verin.',
    lead: 'Здесь от тебя нужны не слова, а понимание команд. Вежливое окончание -(y)ın: alın, verin, uzanın. Узнаёшь его на слух — и всё делаешь правильно.',
    lines: [
      { r: 'Врач', de: 'Lütfen üstünüzü çıkarın.', ru: 'Снимите, пожалуйста, верхнюю одежду.' },
      { r: 'Врач', de: 'Sedyeye uzanın lütfen.', ru: 'Прилягте, пожалуйста, на кушетку.' },
      { r: 'Врач', de: 'Derin nefes alın. Ve verin.', ru: 'Глубоко вдохните. И выдохните.' },
      { r: 'Врач', de: 'Acırsa söyleyin.', ru: 'Скажите, если будет больно.' },
      { r: 'Ты', de: 'Evet, tam orası acıyor!', ru: 'Да, вот именно здесь больно!', you: 1 },
      { r: 'Врач', de: 'Şimdi tansiyonunuzu ölçeceğim.', ru: 'Сейчас измерю давление.' }
    ] },
  { door: 'Tetkik', ico: '🧪', title: 'Tahlil ve tetkik', bubble: 'Kan tahlili yapacağız.',
    lead: 'Слова, которые звучат страшно, а означают рутину. Их достаточно просто узнать на слух.',
    lines: [
      { r: 'Врач', de: 'Kan tahlili yapacağız.', ru: 'Сделаем анализ крови.' },
      { r: 'Врач', de: 'Karın ultrasonu çekilecek.', ru: 'Вам сделают УЗИ живота.' },
      { r: 'Ты', de: 'Acıtır mı?', ru: 'Это больно?', you: 1 },
      { r: 'Врач', de: 'Hayır, acıtmaz. On dakika sürer.', ru: 'Нет, не больно. Займёт десять минут.' },
      { r: 'Ты', de: 'Aç karnına mı olmalıyım?', ru: 'Мне нужно быть натощак?', you: 1 },
      { r: 'Врач', de: 'Sonuçlar bir saate kadar çıkar.', ru: 'Результаты будут в течение часа.' }
    ] },
  { door: 'Teşhis', ico: '📄', title: 'Teşhis ve reçete', bubble: 'Sonuçlarda böbrek taşı görünüyor.',
    lead: 'Момент, когда очень хочется просто кивнуть. Не кивай. Четыре вопроса — и ты выходишь, понимая, что с тобой.',
    lines: [
      { r: 'Врач', de: 'Sonuçlarda böbrek taşı görünüyor.', ru: 'В результатах виден камень в почке.' },
      { r: 'Ты', de: 'Bu tam olarak ne demek?', ru: 'Что именно это значит?', you: 1 },
      { r: 'Ты', de: 'Bunu bana yazabilir misiniz lütfen?', ru: 'Можете, пожалуйста, мне это написать?', you: 1 },
      { r: 'Врач', de: 'Size ağrı kesici yazıyorum.', ru: 'Выписываю вам обезболивающее.' },
      { r: 'Ты', de: 'Günde kaç kez almalıyım? Yan etkisi var mı?', ru: 'Сколько раз в день принимать? Есть побочные эффекты?', you: 1 },
      { r: 'Ты', de: 'Ne zaman kontrole geleyim?', ru: 'Когда прийти на контроль?', you: 1 }
    ] },
  { door: 'Eczane', ico: '💊', title: 'Nöbetçi eczane', bubble: 'Günde üç kez, yemekten sonra.',
    lead: 'Последняя дверь. Ночью открыта только nöbetçi eczane — дежурная аптека. И последний шанс не кивнуть молча.',
    lines: [
      { r: 'Ты', de: 'İyi akşamlar, reçetem var.', ru: 'Добрый вечер, у меня рецепт.', you: 1 },
      { r: 'Аптека', de: 'Bu ilacı daha önce kullandınız mı?', ru: 'Вы раньше принимали это лекарство?' },
      { r: 'Ты', de: 'Hayır. Nasıl kullanmalıyım?', ru: 'Нет. Как его принимать?', you: 1 },
      { r: 'Аптека', de: 'Günde üç kez birer tablet, yemekten sonra.', ru: 'Три раза в день по таблетке, после еды.' },
      { r: 'Ты', de: 'Ne kadar süre?', ru: 'И как долго?', you: 1 },
      { r: 'Аптека', de: 'Beş gün. Bol su için.', ru: 'Пять дней. И пейте много воды.' },
      { r: 'Ты', de: 'İş için rapor almam gerekiyor mu?', ru: 'Мне нужен больничный для работы?', you: 1 }
    ] }
];

const ROLE_ICO = { 'Приём': '🛎', 'Ты': '🙋', 'Врач': '🧑‍⚕️', 'Аптека': '💊' };

(function journey() {
  const stepsEl = $('#steps'), doors = $('#doors'), walker = $('#walker'),
        bub = $('#stageBubble'), dots = $('#jDots'), hint = $('#scrollHint');
  let cur = -1, panels = [], timers = [];

  doors.innerHTML = JOURNEY.map(s => `<div class="door"><span>${esc(s.door)}</span><b class="d-ico">${s.ico}</b></div>`).join('');
  dots.innerHTML = JOURNEY.map((_, k) => `<i data-k="${k}" role="button" tabindex="0" title="Шаг ${k + 1}: ${esc(JOURNEY[k].title)}"></i>`).join('');
  const doorEls = $$('.door', doors), dotEls = $$('i', dots);

  /* панели шагов — обычный поток, по одной на экран */
  stepsEl.innerHTML = JOURNEY.map((s, k) => `
    <article class="step-panel" id="step-${k}" data-step="${k}">
      <div class="sp-head">
        <span class="k">Шаг ${k + 1} / ${JOURNEY.length}</span>
        <h3><span class="sp-ico">${s.ico}</span>${esc(s.title)}</h3>
      </div>
      <p class="sp-lead">${esc(s.lead)}</p>
      <div class="sp-lines">
        ${s.lines.map(l => `
          <div class="sp-line on${l.you ? ' you' : ''}">
            <span class="role"><b>${ROLE_ICO[l.r] || '💬'}</b>${esc(l.r)}</span>
            <span class="body"><span class="de">${esc(l.de)}</span><span class="ru">${esc(l.ru)}</span></span>
            ${sayBtn(l.de)}
          </div>`).join('')}
      </div>
      <div class="j-controls">
        <button class="btn btn-sm btn-white play-step" data-k="${k}">▶ Прослушать шаг</button>
      </div>
    </article>`).join('');
  panels = $$('.step-panel', stepsEl);

  /* активный шаг: сцена меняется, панель подсвечивается */
  function setStep(i) {
    if (i === cur) return;
    cur = i;
    const s = JOURNEY[i];
    $('#spK').textContent = `Шаг ${i + 1} / ${JOURNEY.length}`;
    doorEls.forEach((d, k) => { d.classList.toggle('act-on', k === i); d.classList.toggle('done', k < i); });
    dotEls.forEach((d, k) => { d.classList.toggle('on', k === i); d.classList.toggle('past', k < i); });
    panels.forEach((p, k) => p.classList.toggle('live', k === i));
    bub.classList.remove('on');
    timers.forEach(clearTimeout); timers = [];
    timers.push(setTimeout(() => { bub.textContent = s.bubble; bub.classList.add('on'); }, 160));
  }

  /* непрерывное движение фигуры по коридору */
  function onScroll() {
    if (!panels.length) return;
    const line = innerHeight * 0.45;
    const cs = panels.map(el => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; });
    let idx = 0;
    if (line <= cs[0]) idx = 0;
    else if (line >= cs[cs.length - 1]) idx = cs.length - 1;
    else for (let i = 0; i < cs.length - 1; i++) {
      if (line >= cs[i] && line <= cs[i + 1]) { idx = i + (line - cs[i]) / (cs[i + 1] - cs[i] || 1); break; }
    }
    walker.style.left = (4 + idx / (panels.length - 1) * 86) + '%';
    setStep(Math.round(idx));
    if (idx > 0.4) hint.classList.add('gone');
  }

  const goTo = k => panels[k] && panels[k].scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
  dotEls.forEach(d => {
    d.addEventListener('click', () => goTo(+d.dataset.k));
    d.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goTo(+d.dataset.k); } });
  });

  stepsEl.addEventListener('click', e => {
    const b = e.target.closest('.play-step'); if (!b) return;
    const k = +b.dataset.k, panel = panels[k], lines = $$('.sp-line', panel);
    if (b.dataset.on) { Voice.stop(); b.dataset.on = ''; b.textContent = '▶ Прослушать шаг'; lines.forEach(l => l.style.background = ''); return; }
    $$('.play-step').forEach(x => { x.dataset.on = ''; x.textContent = '▶ Прослушать шаг'; });
    b.dataset.on = '1'; b.textContent = '■ Стоп';
    Voice.say(JOURNEY[k].lines.map((l, n) => ({
      text: l.de, pause: 420,
      onstart: () => { lines.forEach(x => x.style.background = ''); if (lines[n]) lines[n].style.background = l.you ? '#cfe3ff' : '#ffeeb0'; }
    })), () => { b.dataset.on = ''; b.textContent = '▶ Прослушать шаг'; lines.forEach(l => l.style.background = ''); });
  });

  ScrollTick.add(onScroll);
  addEventListener('resize', onScroll);
  onScroll(); setStep(0);
})();

/* ============================================================
   3b · ШКАЛА-ХРОНОЛОГИЯ С КАРДИОГРАММОЙ
   Прогресс страницы = время той ночи, с 21:00 до 05:20.
   ============================================================ */
const STATIONS = [
  { id: 'top',       m: 0,   n: 'Начало',         i: '🌙' },
  { id: 'istoriya',  m: 135, n: 'История',        i: '🚪' },
  { id: 'put',       m: 140, n: 'Путь пациента',  i: '🚶' },
  { id: 'avstriya',  m: 160, n: 'Учебник ≠ жизнь', i: '🧭' },
  { id: 'slova',     m: 190, n: 'Словарь',        i: '📖' },
  { id: 'telo',      m: 240, n: 'Тело',           i: '🫀' },
  { id: 'bol',       m: 280, n: 'Боль',           i: '💢' },
  { id: 'simptomy',  m: 320, n: 'Симптомы',       i: '🤒' },
  { id: 'apteka',    m: 390, n: 'Аптека',         i: '💊' },
  { id: 'dialog',    m: 420, n: 'Диалог',         i: '💬' },
  { id: 'trener',    m: 450, n: 'Тренажёр',       i: '🎯' },
  { id: 'shpora',    m: 470, n: 'Шпаргалка',      i: '📋' },
  { id: 'platforma', m: 500, n: 'Alterna',        i: '⭐' }
];
const clockOf = min => {
  const t = (21 * 60 + Math.round(min)) % 1440;
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
};

(function rail() {
  const track = $('#railTrack'), stEl = $('#stations'), dot = $('#railDot'),
        svg = $('#ecg'), bg = $('#ecgBg'), fg = $('#ecgFg'),
        clock = $('#railClock'), pct = $('#railPct'), rtNow = $('#rtNow'),
        sheet = $('#sheet'), sheetList = $('#sheetList'), burger = $('#burger');
  const vertical = () => matchMedia('(min-width:1180px)').matches;
  let pos = [], len = 0, active = -1;

  /* позиции станций = реальные позиции секций на странице */
  function measure() {
    const h = document.documentElement.scrollHeight - innerHeight;
    pos = STATIONS.map(s => {
      const el = document.getElementById(s.id);
      if (!el) return 0;
      return h > 0 ? Math.min(1, Math.max(0, el.offsetTop / h)) : 0;
    });
    /* развести слипшиеся станции, чтобы точки не наезжали */
    const MIN = 0.045;
    for (let i = 1; i < pos.length; i++) if (pos[i] - pos[i - 1] < MIN) pos[i] = pos[i - 1] + MIN;
    const over = pos[pos.length - 1] - 1;
    if (over > 0) pos = pos.map(p => p / (1 + over));

    stEl.innerHTML = STATIONS.map((s, k) => `
      <button class="st" data-k="${k}" style="${vertical() ? 'top' : 'left'}:${(pos[k] * 100).toFixed(2)}%"
        aria-label="${esc(s.n)}, ${clockOf(s.m)}">${s.i}<span>${clockOf(s.m)} · ${esc(s.n)}</span></button>`).join('');
    drawEcg();
  }

  /* кардиограмма: ровная линия с QRS-всплеском на каждой станции */
  function drawEcg() {
    const w = track.clientWidth, h = track.clientHeight;
    if (!w || !h) return;
    const vert = vertical();
    const L = vert ? h : w, base = (vert ? w : h) / 2;
    svg.setAttribute('viewBox', vert ? `0 0 ${w} ${h}` : `0 0 ${w} ${h}`);
    const P = (along, off) => vert ? `${(base + off).toFixed(1)},${along.toFixed(1)}` : `${along.toFixed(1)},${(base - off).toFixed(1)}`;
    let d = 'M' + P(0, 0);
    STATIONS.forEach((_, k) => {
      const c = pos[k] * L;
      d += 'L' + P(Math.max(0, c - 11), 0)
         + 'L' + P(c - 7, -4) + 'L' + P(c - 4, 9) + 'L' + P(c, -14)
         + 'L' + P(c + 4, 7) + 'L' + P(c + 8, 0);
    });
    d += 'L' + P(L, 0);
    bg.setAttribute('d', d); fg.setAttribute('d', d);
    len = fg.getTotalLength();
    fg.style.strokeDasharray = len;
    fg.style.strokeDashoffset = len;
  }

  function update() {
    const doc = document.documentElement;
    const h = doc.scrollHeight - innerHeight;
    const atEnd = scrollY + innerHeight >= doc.scrollHeight - 4;
    const p = atEnd ? 1 : (h > 0 ? Math.min(1, Math.max(0, scrollY / h)) : 0);
    if (len) fg.style.strokeDashoffset = len * (1 - p);
    pct.textContent = Math.round(p * 100);
    dot.style[vertical() ? 'top' : 'left'] = (p * 100) + '%';

    /* время: интерполяция между станциями */
    let i = 0; while (i < pos.length - 1 && p > pos[i + 1]) i++;
    const a = pos[i], b = pos[i + 1] != null ? pos[i + 1] : 1;
    const f = b > a ? (p - a) / (b - a) : 0;
    const m = STATIONS[i].m + ((STATIONS[i + 1] ? STATIONS[i + 1].m : STATIONS[i].m) - STATIONS[i].m) * Math.min(1, Math.max(0, f));
    clock.textContent = clockOf(m);

    const near = f > 0.5 && STATIONS[i + 1] ? i + 1 : i;
    if (near !== active) {
      active = near;
      $$('.st', stEl).forEach((b2, k) => { b2.classList.toggle('on', k === active); b2.classList.toggle('past', k < active); });
      $$('#sheetList a').forEach((a2, k) => a2.classList.toggle('on', k === active));
      rtNow.textContent = STATIONS[active].n;
    }
  }

  stEl.addEventListener('click', e => {
    const b = e.target.closest('.st'); if (!b) return;
    const el = document.getElementById(STATIONS[+b.dataset.k].id);
    if (el) el.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
  });

  /* мобильное меню */
  sheetList.innerHTML = STATIONS.map(s => `
    <li><a href="#${s.id}"><span class="s-t">${clockOf(s.m)}</span><span class="s-i">${s.i}</span><span class="s-n">${esc(s.n)}</span></a></li>`).join('');
  const openSheet = o => {
    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.toggle('open', o));
    burger.setAttribute('aria-expanded', o);
    $('#railToggle').setAttribute('aria-expanded', o);
    document.body.style.overflow = o ? 'hidden' : '';
    if (!o) setTimeout(() => { if (!sheet.classList.contains('open')) sheet.hidden = true; }, 320);
  };
  burger.addEventListener('click', () => openSheet(!sheet.classList.contains('open')));
  $('#railToggle').addEventListener('click', () => openSheet(!sheet.classList.contains('open')));
  $('#sheetX').addEventListener('click', () => openSheet(false));
  sheet.addEventListener('click', e => { if (e.target === sheet) openSheet(false); });
  sheetList.addEventListener('click', () => openSheet(false));
  addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('open')) openSheet(false); });

  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { measure(); update(); }, 160); });
  ScrollTick.add(update);
  addEventListener('load', () => { measure(); update(); ScrollTick.wake(); });
  measure(); update();
  setTimeout(() => { measure(); update(); }, 900);
})();

/* ============================================================
   4 · УЧЕБНИК ≠ БОЛЬНИЦА
   ============================================================ */
const AT_DE = [
  ['rapor',          'hastalık izni',  'больничный лист, а не «рапорт»',            '📋'],
  ['sevk',           'yönlendirme',    'направление к другому врачу',               '📨'],
  ['nöbetçi eczane', 'eczane',         'дежурная аптека: ночью открыта только она', '🏪'],
  ['acil',           'acil servis',    'приёмный покой, так написано на вывеске',   '🚨'],
  ['MHRS · 182',     'randevu',        'запись к врачу: сайт, приложение, номер 182', '📅'],
  ['112',            'ambulans',       'скорая и все экстренные службы',            '☎️']
];
const noSay = s => /\d/.test(s);
$('#atTable').innerHTML = AT_DE.map(([at, de, ru, ico]) => `
  <tr>
    <td><span class="at-flag">TR</span> <b>${esc(at)}</b> ${noSay(at) ? '' : sayBtn(at)}</td>
    <td><span class="de-flag">КНИГА</span> <b>${esc(de)}</b> ${noSay(de) ? '' : sayBtn(de)}</td>
    <td><span class="at-ico">${ico}</span>${esc(ru)}</td>
  </tr>`).join('');

/* ============================================================
   5 · СЛОВАРЬ
   ============================================================ */
const W = [
  /* g: n — существительное (цвет по последней гласной) | v — глагол, признак, выражение  ·  c: категория */
  ['base','n','Hasta kabul','хаста́ кабу́ль','регистратура, приём пациентов','Önce hasta kabule gidiyorum.','Сначала я иду в регистратуру.'],
  ['base','n','Acil servis','аджи́ль серви́с','приёмный покой, неотложка','Acil servise gidiyorum.','Я еду в приёмный покой.'],
  ['base','n','Hastane','хастанэ́','больница','Hastaneye gidiyorum.','Я еду в больницу.'],
  ['base','n','Devlet hastanesi','девле́т хастанэси́','государственная больница','Devlet hastanesi daha ucuz.','Государственная больница дешевле.'],
  ['base','n','Özel hastane','ёзе́ль хастанэ́','частная больница','Özel hastanede sıra yok.','В частной больнице нет очереди.'],
  ['base','n','Doktor','докто́р','врач','Doktor çok nazik.','Врач очень вежливый.'],
  ['base','n','Uzman','узма́н','врач-специалист','Bir uzmana görünmem lazım.','Мне нужно показаться специалисту.'],
  ['base','n','Hemşire','хемширэ́','медсестра, медбрат','Hemşire bana yardım ediyor.','Медсестра мне помогает.'],
  ['base','n','Hasta','хаста́','больной, пациент','Hasta sırada bekliyor.','Пациент ждёт в очереди.'],
  ['base','n','Ambulans','амбула́нс','скорая помощь, машина','Lütfen ambulans çağırın!','Вызовите, пожалуйста, скорую!'],
  ['base','n','Eczane','эджзанэ́','аптека','Eczane köşede.','Аптека на углу.'],
  ['base','n','Eczacı','эджзаджы́','фармацевт','Eczacı bana ilacı veriyor.','Фармацевт даёт мне лекарство.'],
  ['base','n','Nöbetçi eczane','нёбетчи́ эджзанэ́','дежурная аптека','Gece sadece nöbetçi eczane açık.','Ночью открыта только дежурная аптека.'],
  ['base','n','Randevu','рандеву́','запись на приём','Randevum saat onda.','Я записан на десять.'],
  ['base','n','Bekleme salonu','беклемэ́ салону́','зал ожидания','Bekleme salonunda oturun.','Посидите в зале ожидания.'],
  ['base','n','Sıra numarası','сыра́ нумарасы́','номер в очереди','Sıra numaranız ekranda.','Ваш номер на табло.'],
  ['base','n','Reçete','речетэ́','рецепт','Doktor reçete yazıyor.','Врач выписывает рецепт.'],
  ['base','n','Teşhis','тешхи́с','диагноз','Teşhis grip.','Диагноз — грипп.'],
  ['base','n','Sonuç','сону́ч','результат обследования','Sonuçlar normal.','Результаты в норме.'],
  ['base','n','Tedavi','тедави́','лечение','Tedavi iki hafta sürer.','Лечение длится две недели.'],
  ['base','n','Sevk','севк','направление к специалисту','Size sevk yazıyorum.','Выписываю вам направление.'],
  ['base','n','Rapor','рапо́р','больничный лист','İş için rapor lazım.','Для работы нужен больничный.'],
  ['base','n','Sigorta','сиго́рта','страховка','Sigortam bunu karşılıyor.','Моя страховка это покрывает.'],
  ['base','n','Acil durum','аджи́ль дуру́м','экстренный случай','Bu bir acil durum!','Это экстренный случай!'],
  ['base','n','Muayene','муаенэ́','осмотр у врача','Muayene on dakika sürer.','Осмотр займёт десять минут.'],
  ['base','n','Şikâyet','шикя́ет','жалоба','Şikâyetiniz nedir?','На что жалуетесь?'],
  ['base','n','Kimlik','кимли́к','удостоверение личности','Kimliğiniz yanınızda mı?','Документ при вас?'],
  ['base','n','İkamet izni','икаме́т изни́','вид на жительство','İkamet izniniz var mı?','У вас есть вид на жительство?'],

  ['anat','n','baş','баш','голова','Başım çok sıcak.','Голова очень горячая.'],
  ['anat','n','göz','гёз','глаз','Sol gözüm kaşınıyor.','Левый глаз чешется.'],
  ['anat','n','kulak','кула́к','ухо','Bir kulağım iyi duymuyor.','Одно ухо плохо слышит.'],
  ['anat','n','burun','буру́н','нос','Burnum tıkalı.','Нос заложен.'],
  ['anat','n','diş','диш','зуб','Dişim kırıldı.','Зуб сломался.'],
  ['anat','n','boğaz','боа́з','горло','Boğazım kıpkırmızı.','Горло совсем красное.'],
  ['anat','n','boyun','бою́н','шея','Boynum tutuldu.','Шею заклинило.'],
  ['anat','n','karın','кары́н','живот','Karnım ağrıyor.','У меня болит живот.'],
  ['anat','n','sırt','сырт','спина','Sırtım ağrıyor.','Спина болит.'],
  ['anat','n','bel','бель','поясница','Belim tutuldu.','Поясницу прихватило.'],
  ['anat','n','kalp','кальп','сердце','Kalbim hızlı atıyor.','Сердце бьётся быстро.'],
  ['anat','n','akciğer','акджиэ́р','лёгкое','Akciğerler temiz.','Лёгкие чистые.'],
  ['anat','n','karaciğer','караджиэ́р','печень','Bu karaciğere iyi gelmez.','Это вредно для печени.'],
  ['anat','n','böbrek','бёбре́к','почка','Sağ böbrek sağlıklı.','Правая почка здорова.'],
  ['anat','n','mide','мидэ́','желудок','Midemde sorun var.','У меня проблемы с желудком.'],
  ['anat','n','kemik','кеми́к','кость','Kemik kırık değil.','Кость не сломана.'],
  ['anat','n','kas','кас','мышца','Bu kas iltihaplı.','Эта мышца воспалена.'],
  ['anat','n','cilt','джильт','кожа','Cildim kuru.','Кожа сухая.'],
  ['anat','n','kan','кан','кровь','Hemşire kan alıyor.','Медсестра берёт кровь.'],
  ['anat','n','kol','коль','рука целиком','Kolumu kaldıramıyorum.','Не могу поднять руку.'],
  ['anat','n','el','эль','кисть руки','Elimi yaktım.','Я обжёг руку.'],
  ['anat','n','parmak','парма́к','палец на руке','Parmağımı kestim.','Я порезал палец.'],
  ['anat','n','bacak','баджа́к','нога целиком','Bacağım ağır.','Нога тяжёлая.'],
  ['anat','n','ayak','ая́к','ступня','Ayağım uyuştu.','Ступня онемела.'],
  ['anat','n','diz','диз','колено','Yürürken dizim ağrıyor.','Колено болит при ходьбе.'],
  ['anat','n','ayak parmağı','ая́к пармаы́','палец на ноге','Ayak parmağım morardı.','Палец на ноге посинел.'],
  ['anat','n','göğüs','гёю́с','грудь, грудная клетка','Göğsüm sıkışıyor.','В груди сжимает.'],
  ['anat','n','omuz','ому́з','плечо','Kaldırınca omzum ağrıyor.','Плечо болит, когда поднимаю.'],
  ['anat','n','dirsek','дирсе́к','локоть','Dirseğimin üstüne düştüm.','Я упал на локоть.'],
  ['anat','n','bilek','биле́к','запястье','Bileğim şişti.','Запястье опухло.'],
  ['anat','n','ayak bileği','ая́к билеи́','лодыжка','Ayak bileğimi burktum.','Я подвернул лодыжку.'],

  ['pain','n','ağrı','аары́','боль','Çok ağrım var.','У меня сильная боль.'],
  ['pain','v','ağrımak','аарыма́к','болеть (о части тела)','Başım ağrıyor.','Голова болит.'],
  ['pain','v','acımak','аджыма́к','болеть от касания, саднить','Bastırınca acıyor.','Больно, когда нажимают.'],
  ['pain','v','batıcı','батыджы́','колющая','Ağrı batıcı.','Боль колющая.'],
  ['pain','v','künt','кюнт','тупая','Sırtımda künt bir ağrı var.','Тупая боль в спине.'],
  ['pain','n','yanma','янма́','жжение','Midemde yanma var.','Жжение в желудке.'],
  ['pain','v','sızlamak','сызлама́к','ныть','Dişim sızlıyor.','Зуб ноет.'],
  ['pain','v','zonklamak','зонклама́к','пульсировать','Başım zonkluyor.','В голове пульсирует.'],
  ['pain','n','kramp','крамп','спазм, схватывает','Karnıma kramp giriyor.','Живот схватывает.'],
  ['pain','n','baskı','баскы́','давление, давящая боль','Göğsümde baskı var.','Давит в груди.'],
  ['pain','v','yayılmak','яйылма́к','отдавать (о боли)','Ağrı sırtıma yayılıyor.','Боль отдаёт в спину.'],
  ['pain','v','dayanılmaz','даяныльма́з','невыносимая','Ağrı dayanılmaz.','Боль невыносимая.'],
  ['pain','v','sürekli','сюрекли́','постоянно, всё время','Ağrı sürekli var.','Боль постоянная.'],
  ['pain','v','hareket edince','харэке́т эдиндже́','при движении','Sadece hareket edince ağrıyor.','Болит только при движении.'],

  ['sym','n','soğuk algınlığı','соу́к алгынлыы́','простуда','Soğuk algınlığım var.','У меня простуда.'],
  ['sym','n','nezle','незлэ́','насморк','Nezle oldum.','У меня насморк.'],
  ['sym','n','grip','грип','грипп','Bana grip teşhisi kondu.','Мне поставили грипп.'],
  ['sym','n','anjin','анжи́н','ангина','Anjin antibiyotikle tedavi edilir.','Ангину лечат антибиотиками.'],
  ['sym','n','zatürre','затюррэ́','воспаление лёгких','Bana zatürre teşhisi kondu.','Мне поставили пневмонию.'],
  ['sym','n','ateş','атэ́ш','температура, жар','İki gündür ateşim var.','У меня два дня температура.'],
  ['sym','n','öksürük','ёксюрю́к','кашель','Kuru öksürüğüm var.','У меня сухой кашель.'],
  ['sym','n','alerji','алерджи́','аллергия','Penisiline alerjim var.','У меня аллергия на пенициллин.'],
  ['sym','n','kızarıklık','кызарыклы́к','сыпь, покраснение','Kolumda kızarıklık var.','У меня сыпь на руке.'],
  ['sym','n','bulantı','булянты́','тошнота','Midem bulanıyor.','Меня тошнит.'],
  ['sym','n','baş dönmesi','баш дёнмеси́','головокружение','Başım dönüyor.','Голова кружится.'],
  ['sym','n','ishal','исха́ль','диарея','Dünden beri ishalim var.','Со вчера диарея.'],
  ['sym','n','kabızlık','кабызлы́к','запор','Kabızlık çok rahatsız edici.','Запор — штука неприятная.'],
  ['sym','n','şişlik','шишли́к','отёк','Şişlik iniyor.','Отёк спадает.'],
  ['sym','n','kırık','кыры́к','перелом','Galiba kolum kırık.','Кажется, у меня перелом руки.'],
  ['sym','n','kalp krizi','кальп кризи́','инфаркт','Kalp krizi acil bir durumdur.','Инфаркт — экстренный случай.'],
  ['sym','n','felç','фельч','инсульт, паралич','Hemen 112’yi arayın!','Немедленно звоните 112!'],
  ['sym','n','yara','яра́','рана','Yaranın dikilmesi lazım.','Рану нужно зашить.'],
  ['sym','n','iltihap','илтиха́п','воспаление','Bu bir iltihap.','Это воспаление.'],
  ['sym','n','tansiyon','тансийо́н','давление','Tansiyonum düştü.','У меня упало давление.'],
  ['sym','n','böbrek taşı','бёбре́к ташы́','камень в почке','Böbrek taşı çok ağrı yapar.','Камень в почке очень болезненный.'],
  ['sym','v','kronik','кро́ник','хронический','Kronik bir hastalığım var.','У меня хроническое заболевание.'],
  ['sym','v','hamile','хамилэ́','беременная','On iki haftalık hamileyim.','Я на двенадцатой неделе беременности.'],

  ['proc','n','kan tahlili','кан тахлили́','анализ крови','Kan tahlili için aç gelin.','На анализ крови приходите натощак.'],
  ['proc','n','ultrason','ультрасо́н','УЗИ','Karın ultrasonu çekilecek.','Сделают УЗИ живота.'],
  ['proc','n','röntgen','рёнтге́н','рентген','Röntgende kemik görünüyor.','На рентгене видна кость.'],
  ['proc','n','tomografi','томографи́','компьютерная томография','Tomografi çekilecek.','Сделают КТ.'],
  ['proc','n','ameliyat','амелия́т','операция','Ameliyat yarın.','Операция завтра.'],
  ['proc','n','sargı','саргы́','повязка, бинт','Sargı temiz.','Повязка чистая.'],
  ['proc','n','iğne','иинэ́','укол','Size iğne yapılacak.','Вам сделают укол.'],
  ['proc','n','serum','серу́м','капельница','Size serum takacağız.','Поставим вам капельницу.'],
  ['proc','n','nabız','набы́з','пульс','Doktor nabzımı ölçüyor.','Врач меряет пульс.'],
  ['proc','n','EKG','э-ка-гэ́','ЭКГ','Bir EKG çekelim.','Сделаем ЭКГ.'],
  ['proc','n','idrar tahlili','идра́р тахлили́','анализ мочи','İdrar tahlili lazım.','Нужен анализ мочи.'],
  ['proc','v','muayene etmek','муаенэ́ этме́к','осматривать','Doktor beni muayene ediyor.','Врач меня осматривает.'],
  ['proc','v','tedavi etmek','тедави́ этме́к','лечить','Beni tedavi ediyorlar.','Меня лечат.'],
  ['proc','v','ölçmek','ёльчме́к','измерять','Tansiyonunuzu ölçüyorum.','Меряю вам давление.'],
  ['proc','v','iyileşmek','ийилешме́к','выздоравливать','Yakında iyileşirim.','Я скоро поправлюсь.'],

  ['med','n','ilaç','ила́ч','лекарство','İlaç iyi geldi.','Лекарство помогло.'],
  ['med','n','hap','хап','таблетка','Günde bir hap içiyorum.','Я пью одну таблетку в день.'],
  ['med','n','merhem','мерхе́м','мазь','Merhemi günde iki kez sürün.','Наносите мазь два раза в день.'],
  ['med','n','damla','дамла́','капли','On damla alın.','Примите десять капель.'],
  ['med','n','şurup','шуру́п','сироп','Öksürük şurubu alın.','Купите сироп от кашля.'],
  ['med','n','aşı','ашы́','прививка','Aşıdan sonra kol ağrıyabilir.','После прививки может болеть рука.'],
  ['med','n','doz','доз','дозировка','Doz önemli.','Дозировка важна.'],
  ['med','n','yan etki','ян этки́','побочный эффект','Yan etkisi var mı?','Есть побочные эффекты?'],
  ['med','n','ağrı kesici','аары́ кесиджи́','обезболивающее','Size ağrı kesici yazıyorum.','Выписываю вам обезболивающее.'],
  ['med','n','antibiyotik','антибийоти́к','антибиотик','Size antibiyotik veriyorum.','Назначаю вам антибиотик.'],
  ['med','v','içmek','ичме́к','пить, принимать таблетку','İlacı yemekten sonra için.','Принимайте лекарство после еды.'],
  ['med','v','sürmek','сюрме́к','наносить мазь','Kremi sürün.','Нанесите крем.'],
  ['med','v','dinlenmek','динленме́к','отдыхать','Bol bol dinlenin.','Побольше отдыхайте.'],
  ['med','v','aç karnına','ач карнына́','натощак','Aç karnına gelin lütfen.','Приходите, пожалуйста, натощак.']
];

/* гармония гласных: по последней гласной слова выбирается окончание (-lar / -ler) */
const HARM_FIX = { 'EKG': 'kal' };
const harm = w => {
  if (HARM_FIX[w]) return HARM_FIX[w];
  const v = w.toLocaleLowerCase('tr').match(/[aıoueiöüâî]/g);
  if (!v) return 'kal';
  return /[aıouâ]/.test(v[v.length - 1]) ? 'kal' : 'inc';
};
const gClass = (g, w) => g === 'v' ? 'vb' : harm(w);

/* ---- иконки: эмодзи для понятий, пиксельный силуэт для частей тела ---- */
const ICO = {
  'Hasta kabul':'🛎', 'Acil servis':'🚨', Hastane:'🏥', 'Devlet hastanesi':'🏛', 'Özel hastane':'🏬', Doktor:'👨‍⚕️',
  Uzman:'🎓', 'Hemşire':'👩‍⚕️', Hasta:'🤒', Ambulans:'🚑', Eczane:'🏪', 'Eczacı':'🧑‍🔬', 'Nöbetçi eczane':'🌙',
  Randevu:'📅', 'Bekleme salonu':'🪑', 'Sıra numarası':'🔢', 'Reçete':'📝', 'Teşhis':'🔍', 'Sonuç':'📄', Tedavi:'⏳',
  Sevk:'📨', Rapor:'📋', Sigorta:'🛡', 'Acil durum':'⚠️', Muayene:'🔎', 'Şikâyet':'💬', Kimlik:'🪪', 'İkamet izni':'🪪',

  'ağrı':'💢', 'ağrımak':'😖', 'acımak':'🤕', 'batıcı':'📌', 'künt':'🌫', yanma:'🔥', 'sızlamak':'🦷', zonklamak:'💓',
  kramp:'🌀', 'baskı':'🪨', 'yayılmak':'📡', 'dayanılmaz':'😱', 'sürekli':'♾', 'hareket edince':'🚶',

  'soğuk algınlığı':'🤧', nezle:'👃', grip:'🤒', anjin:'😷', 'zatürre':'🫁', 'ateş':'🌡', 'öksürük':'😮‍💨',
  alerji:'🌼', 'kızarıklık':'🔴', 'bulantı':'🤢', 'baş dönmesi':'💫', ishal:'🚽', 'kabızlık':'🧱', 'şişlik':'🎈',
  'kırık':'🦴', 'kalp krizi':'💔', 'felç':'⚡', yara:'🩸', iltihap:'🔥', tansiyon:'🩺', 'böbrek taşı':'🪨', kronik:'♾', hamile:'🤰',

  'kan tahlili':'🩸', ultrason:'📡', 'röntgen':'🩻', tomografi:'🌀', ameliyat:'🔪', 'sargı':'🩹', 'iğne':'💉', serum:'💧',
  'nabız':'💓', EKG:'📈', 'idrar tahlili':'🧪', 'muayene etmek':'🔎', 'tedavi etmek':'🧑‍⚕️', 'ölçmek':'📏', 'iyileşmek':'🌱',

  'ilaç':'💊', hap:'💊', merhem:'🧴', damla:'💧', 'şurup':'🥄', 'aşı':'💉', doz:'⚖️', 'yan etki':'⚠️',
  'ağrı kesici':'💊', antibiyotik:'🦠', 'içmek':'🥛', 'sürmek':'🖌', dinlenmek:'🛏', 'aç karnına':'🍽'
};

/* координаты подсветки на силуэте (viewBox 120×210) */
const MINI = {
  'baş':[44,6,32,16], 'göz':[50,19,24,8], kulak:[40,18,7,12], burun:[55,25,10,9], 'diş':[50,33,20,7],
  'boğaz':[50,39,20,10], boyun:[50,39,20,10], kol:[20,50,18,44], el:[20,95,18,18], parmak:[22,113,14,11],
  kas:[82,50,18,44], cilt:[82,95,18,18], 'karın':[40,95,40,28], bacak:[40,124,20,20],
  diz:[40,145,20,14], ayak:[36,180,24,14], 'ayak parmağı':[72,188,14,10],
  kalp:[52,56,16,22], 'akciğer':[36,52,20,30], 'karaciğer':[36,80,22,15], mide:[58,82,22,15],
  'böbrek':[40,98,40,16], kemik:[55,118,12,60], 'sırt':[36,46,48,10], bel:[38,88,44,8], kan:[22,50,12,50],
  'göğüs':[42,52,36,20], omuz:[22,48,22,12], dirsek:[20,72,18,12], bilek:[20,90,18,8], 'ayak bileği':[40,170,20,12]
};

const SIL = `<rect x="46" y="10" width="28" height="30"/><rect x="53" y="40" width="14" height="8"/>
<rect x="36" y="48" width="48" height="46"/><rect x="40" y="94" width="40" height="30"/>
<rect x="22" y="52" width="14" height="62"/><rect x="84" y="52" width="14" height="62"/>
<rect x="42" y="124" width="16" height="58"/><rect x="62" y="124" width="16" height="58"/>
<rect x="38" y="182" width="20" height="10"/><rect x="62" y="182" width="20" height="10"/>`;

function miniBody(k, big) {
  const m = MINI[k];
  if (!m) return '';
  return `<svg class="mini${big ? ' mini-lg' : ''}" viewBox="0 0 120 210" shape-rendering="crispEdges" aria-hidden="true">
    <g fill="#c8ccd2">${SIL}</g>
    <rect x="${m[0]}" y="${m[1]}" width="${m[2]}" height="${m[3]}" fill="#d93a2b"/>
    <rect x="${m[0] - 2}" y="${m[1] - 2}" width="${m[2] + 4}" height="${m[3] + 4}" fill="none" stroke="#0b0b0b" stroke-width="2"/>
  </svg>`;
}


/* пиксельные иконки в стиле сайта — рисованные, не эмодзи */
const PIX = {
  Hastane:'krankenhaus', 'Devlet hastanesi':'krankenhaus', 'Özel hastane':'krankenhaus',
  'Acil servis':'rettung', Ambulans:'rettung', 'Acil durum':'rettung',
  Eczane:'apotheke', 'Eczacı':'apotheke', 'Nöbetçi eczane':'apotheke',
  Doktor:'arzt', Uzman:'arzt',
  'Hemşire':'schwester',
  'Reçete':'rezept', Randevu:'termin',
  hap:'pille', 'ilaç':'flasche', 'ağrı kesici':'flasche', 'şurup':'flasche',
  'iğne':'spritze', 'aşı':'spritze',
  merhem:'salbe', damla:'tropfen', antibiyotik:'kapsel',
  'sargı':'verband', 'kan tahlili':'blut', serum:'tropfen',
  'röntgen':'roentgen', ultrason:'ultraschall', EKG:'ekg',
  tansiyon:'blutdruck', 'nabız':'blutdruck', 'ateş':'fieber',
  'Bekleme salonu':'stuhl',
  'Sonuç':'befund', Rapor:'befund', Sevk:'befund', 'Teşhis':'befund',
  Sigorta:'ecard', Kimlik:'ecard', 'İkamet izni':'ecard',
  'kırık':'knochen', yara:'wunde', 'kızarıklık':'wunde', 'idrar tahlili':'becher'
};
const pixIcon = (de, cls) => PIX[de]
  ? `<svg class="pix${cls ? ' ' + cls : ''}" viewBox="0 0 16 16" aria-hidden="true"><use href="#i-${PIX[de]}" width="16" height="16"/></svg>` : '';

const iconFor = (cat, de) =>
  PIX[de] ? pixIcon(de)
  : (cat === 'anat' && MINI[de]) ? miniBody(de)
  : `<span class="emo">${ICO[de] || '▣'}</span>`;

const CATS = [
  ['all',  'Все'],
  ['base', 'Больница и люди'],
  ['anat', 'Тело'],
  ['pain', 'Боль'],
  ['sym',  'Симптомы'],
  ['proc', 'Процедуры'],
  ['med',  'Лекарства']
];

(function words() {
  const grid = $('#wGrid'), tabs = $('#wTabs');
  tabs.innerHTML = CATS.map(([k, n], i) =>
    `<button class="tab${i === 0 ? ' on' : ''}" data-c="${k}">${esc(n)}</button>`).join('');

    const card = w => {
    const [c, g, de, tr, ru, ex, exru] = w;
    const full = de;
    return `<article class="w ${gClass(g, de)}">
      <div class="w-top">
        <span class="w-ico">${iconFor(c, de)}</span>
        <span class="w-de"><b>${esc(full)}</b><i>[${esc(tr)}]</i></span>
        ${sayBtn(de)}
      </div>
      <p class="w-ru">${esc(ru)}</p>
      <p class="w-ex"><b>${esc(ex)}</b><br>${esc(exru)}</p>
    </article>`;
  };

  function draw(cat) {
    const list = cat === 'all' ? W : W.filter(w => w[0] === cat);
    grid.innerHTML = list.map(card).join('');
    observePops();
    $('#wCount').textContent = `Показано ${list.length} из ${W.length} слов · по цвету полоски видно окончание: -lar или -ler`;
  }
  tabs.addEventListener('click', e => {
    const b = e.target.closest('.tab'); if (!b) return;
    $$('.tab', tabs).forEach(t => t.classList.remove('on'));
    b.classList.add('on'); draw(b.dataset.c);
  });
  draw('all');

  /* сетка симптомов и лекарств — из тех же данных */
  const mini = list => list.map(card).join('');
  $('#symGrid').innerHTML = mini(W.filter(w => w[0] === 'sym'));
  $('#medGrid').innerHTML = mini(W.filter(w => w[0] === 'med' || w[0] === 'proc'));
  observePops();
})();


/* ============================================================
   5b · ВИТРИНА: слайдер избранных слов
   ============================================================ */
(function showcase() {
  const PICK = ['Acil servis','Reçete','Sonuç','kan tahlili','ultrason',
                'iğne','hap','ateş','Nöbetçi eczane','Rapor'];
  const items = PICK.map(k => W.find(w => w[2] === k)).filter(Boolean);
  if (!items.length) return;

  const track = $('#scTrack'), dots = $('#scDots'), bar = $('#scBar'), vp = $('#scVp');
  let i = 0, timer = null, playing = true, DUR = 6000;

  track.innerHTML = items.map(([c, g, de, tr, ru, ex, exru], k) => {
    const full = de;
    return `<article class="sc-slide" data-k="${k}" role="group" aria-label="${esc(full)}">
      <div class="sc-art">${pixIcon(de)}</div>
      <div class="sc-body">
        <span class="sc-kicker">Слово ${k + 1} из ${items.length}</span>
        <h3 class="sc-de">${full.split('').map(ch => `<span class="ch2">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('')}${sayBtn(de, true)}</h3>
        <p class="sc-tr">[${esc(tr)}]</p>
        <p class="sc-ru">${esc(ru)}</p>
        <p class="sc-ex">${sayBtn(ex)}<span>${esc(ex)}<span class="ru2">${esc(exru)}</span></span></p>
      </div>
    </article>`;
  }).join('');

  dots.innerHTML = items.map((it, k) =>
    `<button role="tab" data-k="${k}" aria-label="${esc(it[2])}"></button>`).join('');

  const slides = $$('.sc-slide', track), dotEls = $$('button', dots);

  function go(n, user) {
    i = (n + items.length) % items.length;
    track.style.transform = `translateX(${-i * 100}%)`;
    slides.forEach((s2, k) => s2.classList.toggle('on', k === i));
    dotEls.forEach((d, k) => d.classList.toggle('on', k === i));
    /* побуквенное появление слова */
    const chs = $$('.ch2', slides[i]);
    if (!REDUCED) chs.forEach((ch, k) => { ch.style.transitionDelay = (0.16 + k * 0.035) + 's'; });
    if (user) restart();
  }

  /* автопрокрутка с полоской времени */
  function restart() {
    clearInterval(timer); bar.style.transition = 'none'; bar.style.width = '0%';
    if (!playing || REDUCED) return;
    requestAnimationFrame(() => {
      bar.style.transition = `width ${DUR}ms linear`; bar.style.width = '100%';
    });
    timer = setTimeout(function tick() { go(i + 1); restart(); }, DUR);
  }
  const stop = () => { clearInterval(timer); clearTimeout(timer); bar.style.transition = 'none'; bar.style.width = '0%'; };

  $('#scNext').addEventListener('click', () => go(i + 1, 1));
  $('#scPrev').addEventListener('click', () => go(i - 1, 1));
  dots.addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.k, 1); });
  $('#scPlay').addEventListener('click', () => {
    playing = !playing;
    $('#scPlay').textContent = playing ? '❚❚' : '▶';
    $('#scPlay').setAttribute('aria-label', playing ? 'Пауза показа' : 'Продолжить показ');
    playing ? restart() : stop();
  });

  /* свайп пальцем и мышью */
  let x0 = null, dx = 0;
  vp.addEventListener('pointerdown', e => { x0 = e.clientX; dx = 0; stop(); });
  vp.addEventListener('pointermove', e => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    track.style.transition = 'none';
    track.style.transform = `translateX(calc(${-i * 100}% + ${dx}px))`;
  });
  const endSwipe = () => {
    if (x0 === null) return;
    track.style.transition = '';
    if (Math.abs(dx) > 48) go(i + (dx < 0 ? 1 : -1)); else go(i);
    x0 = null; if (playing) restart();
  };
  vp.addEventListener('pointerup', endSwipe);
  vp.addEventListener('pointercancel', endSwipe);
  vp.addEventListener('pointerleave', endSwipe);

  /* пауза, когда витрина вне экрана или курсор внутри */
  $('#showcase').addEventListener('mouseenter', stop);
  $('#showcase').addEventListener('mouseleave', () => { if (playing) restart(); });
  new IntersectionObserver(es => {
    if (es[0].isIntersecting) { if (playing) restart(); } else stop();
  }, { threshold: 0.3 }).observe($('#showcase'));

  go(0);
})();

/* ============================================================
   6 · АНАТОМИЯ
   ============================================================ */
const BODY = {
  out: [
    { k: 'baş',   a: 'başım',   ru: 'голова',        x: 44, y: 6,   w: 32, h: 14, ex: 'Başım çok ağrıyor.', exru: 'Голова сильно болит.' },
    { k: 'göz',   a: 'gözüm',   ru: 'глаз',          x: 50, y: 19,  w: 24, h: 8,  ex: 'Sol gözüm kaşınıyor.', exru: 'Левый глаз чешется.' },
    { k: 'kulak', a: 'kulağım', ru: 'ухо',           x: 40, y: 18,  w: 7,  h: 12, ex: 'Bir kulağım iyi duymuyor.', exru: 'Одно ухо плохо слышит.' },
    { k: 'burun', a: 'burnum',  ru: 'нос',           x: 55, y: 25,  w: 10, h: 9,  ex: 'Burnum tıkalı.', exru: 'Нос заложен.' },
    { k: 'diş',   a: 'dişim',   ru: 'зуб',           x: 50, y: 33,  w: 20, h: 7,  ex: 'Dişim kırıldı.', exru: 'Зуб сломался.' },
    { k: 'boğaz', a: 'boğazım', ru: 'горло',         x: 50, y: 39,  w: 20, h: 10, ex: 'Boğazım kıpkırmızı.', exru: 'Горло совсем красное.' },
    { k: 'kol',   a: 'kolum',   ru: 'рука целиком',  x: 20, y: 50,  w: 18, h: 44, ex: 'Kolumu kaldıramıyorum.', exru: 'Не могу поднять руку.' },
    { k: 'el',    a: 'elim',    ru: 'кисть руки',    x: 20, y: 95,  w: 18, h: 18, ex: 'Elimi yaktım.', exru: 'Я обжёг руку.' },
    { k: 'parmak',a: 'parmağım',ru: 'палец на руке', x: 22, y: 113, w: 14, h: 11, ex: 'Parmağımı kestim.', exru: 'Я порезал палец.' },
    { k: 'kas',   a: 'kasım',   ru: 'мышца',         x: 82, y: 50,  w: 18, h: 44, ex: 'Bu kas iltihaplı.', exru: 'Эта мышца воспалена.' },
    { k: 'cilt',  a: 'cildim',  ru: 'кожа',          x: 82, y: 95,  w: 18, h: 18, ex: 'Cildim kuru.', exru: 'Кожа сухая.' },
    { k: 'karın', a: 'karnım',  ru: 'живот',         x: 40, y: 95,  w: 40, h: 28, ex: 'Karnım ağrıyor.', exru: 'У меня болит живот.' },
    { k: 'bacak', a: 'bacağım', ru: 'нога целиком',  x: 40, y: 124, w: 40, h: 20, ex: 'Bacağım ağır.', exru: 'Нога тяжёлая.' },
    { k: 'diz',   a: 'dizim',   ru: 'колено',        x: 40, y: 145, w: 40, h: 14, ex: 'Yürürken dizim ağrıyor.', exru: 'Колено болит при ходьбе.' },
    { k: 'ayak',  a: 'ayağım',  ru: 'ступня',        x: 36, y: 180, w: 24, h: 14, ex: 'Ayağım uyuştu.', exru: 'Ступня онемела.' },
    { k: 'ayak parmağı', a: 'ayak parmağım', ru: 'палец на ноге', x: 72, y: 188, w: 14, h: 10, ex: 'Ayak parmağım morardı.', exru: 'Палец на ноге посинел.' }
  ],
  in: [
    { k: 'kalp',      a: 'kalbim',      ru: 'сердце',  x: 52, y: 56,  w: 16, h: 22, ex: 'Kalbim hızlı atıyor.', exru: 'Сердце бьётся быстро.' },
    { k: 'akciğer',   a: 'akciğerim',   ru: 'лёгкое',  x: 36, y: 52,  w: 20, h: 30, ex: 'Akciğerler temiz.', exru: 'Лёгкие чистые.' },
    { k: 'karaciğer', a: 'karaciğerim', ru: 'печень',  x: 36, y: 80,  w: 22, h: 15, ex: 'Bu karaciğere iyi gelmez.', exru: 'Это вредно для печени.' },
    { k: 'mide',      a: 'midem',       ru: 'желудок', x: 58, y: 82,  w: 22, h: 15, ex: 'Midemde sorun var.', exru: 'У меня проблемы с желудком.' },
    { k: 'böbrek',    a: 'böbreğim',    ru: 'почка',   x: 40, y: 98,  w: 40, h: 16, ex: 'Sağ böbrek sağlıklı.', exru: 'Правая почка здорова.' },
    { k: 'kemik',     a: 'kemiğim',     ru: 'кость',   x: 55, y: 118, w: 12, h: 60, ex: 'Kemik kırık değil.', exru: 'Кость не сломана.' },
    { k: 'sırt',      a: 'sırtım',      ru: 'спина',   x: 36, y: 46,  w: 48, h: 8,  ex: 'Sırtım ağrıyor.', exru: 'Спина болит.' },
    { k: 'kan',       a: 'kanım',       ru: 'кровь',   x: 22, y: 50,  w: 12, h: 50, ex: 'Hemşire kan alıyor.', exru: 'Медсестра берёт кровь.' }
  ]
};

(function anatomy() {
  const out = $('#anatOut'), list = $('#anatList');
  let xray = false;

  const hotHtml = arr => arr.map((p, i) => `
    <g class="hot" data-side="${p.side}" data-i="${i}" role="button" tabindex="0" aria-label="${esc(p.k)}">
      <rect class="hit" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="#2e86f0"/>
      <rect class="dot" x="${p.x + p.w / 2 - 1.5}" y="${p.y + p.h / 2 - 1.5}" width="3" height="3" fill="#0b0b0b" opacity="0"/>
    </g>`).join('');

  BODY.out.forEach(p => p.side = 'out');
  BODY.in.forEach(p => p.side = 'in');
  $('#hotOut').innerHTML = hotHtml(BODY.out);
  $('#hotIn').innerHTML  = hotHtml(BODY.in);

  function show(p) {
    $$('.hot').forEach(h => h.classList.remove('on'));
    const g = $(`.hot[data-side="${p.side}"][data-i="${(p.side === 'out' ? BODY.out : BODY.in).indexOf(p)}"]`);
    if (g) { g.classList.add('on', 'pinging'); setTimeout(() => g.classList.remove('pinging'), 1700); }
    $$('button', list).forEach(b => b.classList.toggle('on', b.dataset.k === p.k));

    out.innerHTML = `
      <div class="ao-grid">
        <div class="ao-mini">${miniBody(p.k, true)}</div>
        <div>
          <p class="ao-de"><span>${esc(p.k)}</span>${sayBtn(p.k, true)}</p>
          <p class="ao-ru">${esc(p.ru)} · «мой, моя»: <b>${esc(p.a)}</b> ${sayBtn(p.a)}</p>
          <div class="ao-ex">${esc(p.ex)} ${sayBtn(p.ex)}<span class="ru">${esc(p.exru)}</span></div>
        </div>
      </div>`;
  }

  const all = BODY.out.concat(BODY.in);
  list.innerHTML = all.map(p => `<button data-k="${esc(p.k)}">${esc(p.k)}</button>`).join('');
  list.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const p = all.find(x => x.k === b.dataset.k);
    if (p && ((p.side === 'in') !== xray)) toggle();
    show(p);
  });

  $('#bodySvg').addEventListener('click', e => {
    const g = e.target.closest('.hot'); if (!g) return;
    show((g.dataset.side === 'out' ? BODY.out : BODY.in)[+g.dataset.i]);
  });
  $('#bodySvg').addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const g = e.target.closest('.hot'); if (!g) return;
    e.preventDefault();
    show((g.dataset.side === 'out' ? BODY.out : BODY.in)[+g.dataset.i]);
  });

  function toggle() {
    xray = !xray;
    $('#layerOut').style.display = xray ? 'none' : '';
    $('#layerIn').style.display  = xray ? '' : 'none';
    $('#hotOut').style.display   = xray ? 'none' : '';
    $('#hotIn').style.display    = xray ? '' : 'none';
    $('#bodyBg').setAttribute('fill', xray ? '#0d1b2a' : '#ffffff');
    $('#anatMode').textContent = xray ? 'Рентген' : 'Снаружи';
    $('#xrayBtn').textContent = xray ? '☀ Наружу' : '▣ Рентген';
  }
  $('#xrayBtn').addEventListener('click', toggle);
})();

/* ============================================================
   7 · СКЛЕЙКА: часть тела + «мой»
   ============================================================ */
const SMZ = [
  { de: 'baş',   suf: '-ım', full: 'başım',   ru: 'моя голова',  say: 'Başım ağrıyor.',   sayru: 'Голова болит.' },
  { de: 'karın', suf: '-ım', full: 'karnım',  ru: 'мой живот · гласная выпала', say: 'Karnım ağrıyor.', sayru: 'Живот болит.' },
  { de: 'boğaz', suf: '-ım', full: 'boğazım', ru: 'моё горло',   say: 'Boğazım ağrıyor.', sayru: 'Горло болит.' },
  { de: 'diş',   suf: '-im', full: 'dişim',   ru: 'мой зуб',     say: 'Dişim ağrıyor.',   sayru: 'Зуб болит.' },
  { de: 'sırt',  suf: '-ım', full: 'sırtım',  ru: 'моя спина',   say: 'Sırtım ağrıyor.',  sayru: 'Спина болит.' },
  { de: 'kulak', suf: '-ım', full: 'kulağım', ru: 'моё ухо · k стала ğ', say: 'Kulağım ağrıyor.', sayru: 'Ухо болит.' }
];

(function schmerzen() {
  let cur = 0, merged = false;
  const picks = $('#smzPicks'), b1 = $('#blk1'), b2 = $('#blk2'), plus = $('#smzPlus'),
        res = $('#smzRes'), bm = $('#blkM'), ru = $('#smzRu');

  picks.innerHTML = SMZ.map((s, i) =>
    `<button data-i="${i}" class="${i === 0 ? 'on' : ''}">${esc(s.de)}</button>`).join('');

  function reset() {
    merged = false;
    b1.style.opacity = b2.style.opacity = '1';
    b1.style.transform = b2.style.transform = '';
    plus.classList.remove('gone');
    res.classList.remove('on');
    b1.textContent = SMZ[cur].de;
    b2.textContent = SMZ[cur].suf;
  }
  function merge() {
    if (merged) return; merged = true;
    /* ступень 1 — блоки съезжаются */
    b1.style.transform = 'translateX(28px)';
    b2.style.transform = 'translateX(-28px)';
    plus.classList.add('gone');
    /* ступень 2 — исчезают */
    setTimeout(() => { b1.style.opacity = '0'; b2.style.opacity = '0'; }, 480);
    /* ступень 3 — появляется склейка */
    setTimeout(() => {
      bm.textContent = SMZ[cur].full;
      ru.textContent = SMZ[cur].ru + ' · ' + SMZ[cur].say + ' ' + SMZ[cur].sayru;
      res.classList.add('on');
      Voice.speak(SMZ[cur].say);
    }, 700);
  }

  picks.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', picks).forEach(x => x.classList.remove('on'));
    b.classList.add('on'); cur = +b.dataset.i; reset();
  });
  $('#smzGo').addEventListener('click', merge);
  $('#smzReset').addEventListener('click', reset);
  $('#smzSay').addEventListener('click', () => Voice.speak(SMZ[cur].say));
  reset();
})();

/* ============================================================
   8 · МАШИНА ЖАЛОБ
   ============================================================ */
const M = {
  where: [
    ['başım ağrıyor', 'болит голова'],
    ['karnım ağrıyor', 'болит живот'],
    ['boğazım ağrıyor', 'болит горло'],
    ['sırtım ağrıyor', 'болит спина'],
    ['dişim ağrıyor', 'болит зуб']
  ],
  when: [
    ['dünden beri', 'со вчерашнего дня'],
    ['bu sabahtan beri', 'с сегодняшнего утра'],
    ['üç gündür', 'уже три дня'],
    ['bir haftadır', 'уже неделю'],
    ['birkaç saattir', 'уже несколько часов']
  ],
  kind: [
    ['batıcı', 'колющая'],
    ['künt', 'тупая'],
    ['yakıcı', 'жгучая'],
    ['zonklayıcı', 'пульсирующая'],
    ['kramp gibi', 'схваткообразная'],
    ['sızlama gibi', 'ноющая']
  ],
  scale: [['3', 'терпимо'], ['5', 'мешает'], ['7', 'плохо'], ['9', 'очень плохо']]
};

(function machine() {
  const state = { where: 0, when: 0, kind: 0, scale: 1 };
  const cap = s => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
  const capRu = s => s.charAt(0).toUpperCase() + s.slice(1);
  const fill = (id, arr, key) => {
    $(id).innerHTML = arr.map((x, i) =>
      `<button class="chip${i === state[key] ? ' on' : ''}" data-k="${key}" data-i="${i}">${esc(x[0])}<span style="opacity:.6;font-size:11px"> · ${esc(x[1])}</span></button>`).join('');
  };
  fill('#mWhere', M.where, 'where'); fill('#mWhen', M.when, 'when');
  fill('#mKind', M.kind, 'kind');    fill('#mScale', M.scale, 'scale');

  function out() {
    const w = M.where[state.where], t = M.when[state.when],
          k = M.kind[state.kind], s = M.scale[state.scale];
    const de = `${cap(t[0])} ${w[0]}. Ağrı ${k[0]}. Birden ona kadar: ${s[0]}.`;
    const ru = `${capRu(t[1])} ${w[1]}. Боль ${k[1]}. По шкале от одного до десяти: ${s[0]} — ${s[1]}.`;
    $('#moDe').textContent = de;
    $('#moRu').textContent = ru;
    $('#moSay').setAttribute('data-say', de);
    return de;
  }
  $('.machine').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    state[b.dataset.k] = +b.dataset.i;
    $$(`.chip[data-k="${b.dataset.k}"]`).forEach(c => c.classList.remove('on'));
    b.classList.add('on'); out();
  });
  out();
})();

/* ============================================================
   9 · ДОЗИРОВКА
   ============================================================ */
const DOSE = [
  { de: 'günde 1 kez', ico: '🌅', ru: 'один раз в день',
    t: 'Günde bir kez', b: 'Одна доза в сутки. Обычно утром, если фармацевт не сказал иначе. Пропустил — не удваивай следующую.',
    slots: [1, 0, 0, 0] },
  { de: 'günde 3 kez', ico: '🔁', ru: 'три раза в день',
    t: 'Günde üç kez', b: 'Не «когда вспомнишь», а примерно каждые 8 часов: утро, день, вечер. Фармацевт скажет это так: sabah, öğle, akşam.',
    slots: [1, 1, 1, 0] },
  { de: 'yemekten önce', ico: '🍽', ru: 'до еды',
    t: 'Yemekten önce', b: 'Обычно за 30 минут до еды, на пустой желудок. Часто рядом звучит aç karnına — натощак.',
    slots: [1, 0, 1, 0] },
  { de: 'yemekten sonra', ico: '🍴', ru: 'после еды',
    t: 'Yemekten sonra', b: 'Сразу после еды — так лекарство меньше раздражает желудок. Ещё говорят tok karnına — на сытый желудок.',
    slots: [0, 1, 0, 1] }
];
const SLOT_NAMES = [['07', 'sabah'], ['12', 'öğle'], ['18', 'akşam'], ['22', 'gece']];

(function dose() {
  $('#doseBtns').innerHTML = DOSE.map((d, i) =>
    `<button data-i="${i}"><span class="d-ico">${d.ico}</span><span class="d-de">${esc(d.de)}</span><span class="d-ru">${esc(d.ru)}</span></button>`).join('');

  $('#doseBtns').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#doseBtns button').forEach(x => x.classList.remove('on'));
    b.classList.add('on');
    const d = DOSE[+b.dataset.i];
    $('#doseVis').innerHTML = `
      <div class="dv-title"><span class="dv-ico">${d.ico}</span>${esc(d.t)} ${sayBtn(d.t)}</div>
      <div class="dv-body">${esc(d.b)}</div>
      <div class="dv-clock">${SLOT_NAMES.map((s, i) =>
        `<div class="dv-slot" data-s="${i}"><b>${s[0]}</b>${s[1]}</div>`).join('')}</div>`;
    /* многоступенчато: слоты загораются по очереди */
    const slots = $$('.dv-slot', $('#doseVis'));
    d.slots.forEach((on, i) => { if (on) setTimeout(() => slots[i].classList.add('on'), REDUCED ? 0 : 220 + i * 200); });
    Voice.speak(d.t);
  });
})();

/* ============================================================
   10 · ДИАЛОГ-СИМУЛЯТОР
   ============================================================ */
const SIM = [
  { doc: 'Geçmiş olsun. Şikâyetiniz nedir?', docru: 'Скорейшего выздоровления. На что жалуетесь?',
    opts: [
      { de: 'Dünden beri karnım çok ağrıyor.', ru: 'Со вчера сильно болит живот.', ok: 1,
        why: 'Идеально. Симптом + как давно — ровно то, что нужно врачу первой фразой.' },
      { de: 'İyiyim, teşekkürler.', ru: 'Хорошо, спасибо.', ok: 0,
        why: 'Это ответ на «Nasılsınız?». Здесь спрашивают о жалобе: şikâyet.' },
      { de: 'Randevu almak istiyorum.', ru: 'Я хочу записаться на приём.', ok: 0,
        why: 'Запись делают через MHRS или в регистратуре. В кабинете уже говорят о жалобах.' }
    ] },
  { doc: 'Tam olarak neresi ağrıyor?', docru: 'Где именно болит?',
    opts: [
      { de: 'Burası, sağ alt taraf.', ru: 'Вот здесь, справа внизу.', ok: 1,
        why: 'Коротко и точно. Можно и просто показать рукой, но слова экономят время.' },
      { de: 'Çok fazla.', ru: 'Очень сильно.', ok: 0,
        why: 'Это ответ про силу. Про место спросили словом neresi — «какое место».' },
      { de: 'Dünden beri.', ru: 'Со вчерашнего дня.', ok: 0,
        why: 'Это ответ на «Ne zamandan beri?». Слушай ключевое слово вопроса: neresi — где.' }
    ] },
  { doc: 'Ne zamandan beri ağrıyor?', docru: 'Как давно болит?',
    opts: [
      { de: 'Beş saattir.', ru: 'Уже пять часов.', ok: 1,
        why: 'Если боль длится до сих пор, к сроку клеят -dir: beş saattir, üç gündür, bir haftadır.' },
      { de: 'Beş saat için.', ru: '—', ok: 0,
        why: 'İçin — «для». Длительность так не передают. Нужен суффикс: beş saattir.' },
      { de: 'Beş saat sonra.', ru: 'Через пять часов.', ok: 0,
        why: 'Sonra — «через», это про будущее. Боль уже идёт, нужен -dir: beş saattir.' }
    ] },
  { doc: 'Ağrı batıcı mı, künt mü?', docru: 'Боль колющая или тупая?',
    opts: [
      { de: 'Daha çok batıcı, sırtıma da yayılıyor.', ru: 'Скорее колющая, и отдаёт в спину.', ok: 1,
        why: 'Тот самый вопрос из истории. Плюс yayılıyor — «отдаёт»: врачи это очень ценят.' },
      { de: 'Evet, çok.', ru: 'Да, очень.', ok: 0,
        why: 'Вопрос с mı… mı — выбор из двух. «Evet» на него не отвечает.' },
      { de: 'Ateşim yok.', ru: 'У меня нет температуры.', ok: 0,
        why: 'Полезная информация, но не сейчас. Отвечай на заданный вопрос — иначе врач переспросит.' }
    ] },
  { doc: 'Birden ona kadar kaç puan verirsiniz?', docru: 'Сколько поставите от одного до десяти?',
    opts: [
      { de: 'Yaklaşık yedi.', ru: 'Примерно семь.', ok: 1,
        why: 'Yaklaşık — «примерно». Спасает, когда точной цифры нет, а сказать что-то надо.' },
      { de: 'Bayağı.', ru: 'Прилично.', ok: 0,
        why: 'Шкала требует числа. Разговорное «bayağı» тут не считается ответом.' },
      { de: 'İdare eder.', ru: 'Терпимо.', ok: 0,
        why: 'Звучит вежливо — и врач занизит серьёзность. Называй число.' }
    ] },
  { doc: 'Düzenli ilaç kullanıyor musunuz? Alerjiniz var mı?', docru: 'Регулярно принимаете лекарства? Есть аллергия?',
    opts: [
      { de: 'Hayır, ilaç kullanmıyorum. Ama penisiline alerjim var.', ru: 'Нет, лекарств не принимаю. Но у меня аллергия на пенициллин.', ok: 1,
        why: 'На что аллергия? Дательный падеж -e/-a: penisiline, aspirine. Эту фразу стоит знать наизусть — она про безопасность.' },
      { de: 'Alerjim penisilin var.', ru: '—', ok: 0,
        why: 'Порядок и падеж сломаны. Правильно — penisiline alerjim var: сначала «на что», потом «аллергия есть».' },
      { de: 'Evet, vitamin alıyorum galiba, belki.', ru: 'Да, кажется, пью витамины, может быть.', ok: 0,
        why: 'Здесь нужна определённость. Не помнишь названия — покажи коробку и скажи: Size göstereyim.' }
    ] },
  { doc: 'Lütfen üstünüzü çıkarın ve sedyeye uzanın.', docru: 'Снимите верхнюю одежду и прилягте на кушетку.',
    opts: [
      { de: '(снял футболку и лёг)', ru: 'Правильное действие', ok: 1,
        why: 'Üst — верх, çıkarmak — снимать, sedye — кушетка, uzanmak — лечь. Команда, а не вопрос.' },
      { de: '(снял обувь)', ru: '—', ok: 0,
        why: 'Обувь — ayakkabı. Ayakkabılarınızı çıkarın — это другая команда.' },
      { de: '(вышел из кабинета)', ru: '—', ok: 0,
        why: 'Uzanın — «прилягте», а не «выйдите». Если не понял команду: Pardon, tekrar eder misiniz?' }
    ] },
  { doc: 'Sonuçlarda böbrek taşı görünüyor. Size ağrı kesici yazıyorum.', docru: 'В результатах виден камень в почке. Выписываю вам обезболивающее.',
    opts: [
      { de: 'Günde kaç kez almalıyım? Yan etkisi var mı?', ru: 'Сколько раз в день принимать? Есть побочные эффекты?', ok: 1,
        why: 'Два вопроса, которые надо задавать всегда. Из-за молчаливого кивка люди пьют лекарство неправильно.' },
      { de: 'Tamam, teşekkürler, iyi günler.', ru: 'Хорошо, спасибо, хорошего дня.', ok: 0,
        why: 'Тот самый кивок из истории. Вежливо — и ты выходишь, не зная, что делать с таблетками.' },
      { de: 'Her şeyi anlıyorum.', ru: 'Я всё понимаю.', ok: 0,
        why: 'Если правда понял — отлично. Если нет: Bunu bana yazabilir misiniz?' }
    ] }
];

(function sim() {
  let i = 0, score = 0;
  const feed = $('#simFeed'), opts = $('#simOpts');

  const push = (cls, de, ru, withSay) => {
    const d = document.createElement('div');
    d.className = 'msg ' + cls;
    d.innerHTML = `${withSay ? sayBtn(de) : ''}<span class="txt">${esc(de)}${ru ? `<span class="ru">${esc(ru)}</span>` : ''}</span>`;
    feed.appendChild(d); feed.scrollTop = feed.scrollHeight;
    return d;
  };

  function ask() {
    if (i >= SIM.length) return finish();
    const q = SIM[i];
    const typing = document.createElement('div');
    typing.className = 'msg doc';
    typing.innerHTML = '<span class="txt typing"><i></i><i></i><i></i></span>';
    feed.appendChild(typing); feed.scrollTop = feed.scrollHeight;
    opts.innerHTML = '';

    setTimeout(() => {
      typing.remove();
      push('doc', q.doc, q.docru, true);
      Voice.speak(q.doc);
      opts.innerHTML = shuffled(q.opts.length).map(k => { const o = q.opts[k];
        return `<button data-k="${k}">${esc(o.de)}${o.ru !== '—' ? `<span class="ru">${esc(o.ru)}</span>` : ''}</button>`; }).join('');
    }, REDUCED ? 60 : 750);
  }

  opts.addEventListener('click', e => {
    const b = e.target.closest('button[data-k]'); if (!b) return;
    const q = SIM[i], o = q.opts[+b.dataset.k];
    $$('button[data-k]', opts).forEach(x => { x.disabled = true; x.style.opacity = '.55'; });
    b.style.opacity = '1';
    b.classList.add(o.ok ? 'right' : 'wrong');

    push('me', o.de, o.ru !== '—' ? o.ru : '', o.de[0] !== '(');
    if (o.ok) { score++; $('#simScore').textContent = `${score} / ${SIM.length}`; }
    push('sys', (o.ok ? '✓ ' : '✕ ') + o.why, '');

    const nx = document.createElement('button');
    nx.className = 'btn btn-sm btn-blue';
    nx.style.justifySelf = 'start';
    nx.textContent = i === SIM.length - 1 ? 'Итог ▶' : 'Дальше ▶';
    nx.addEventListener('click', () => { i++; ask(); });
    opts.appendChild(nx);
  });

  function finish() {
    opts.innerHTML = '';
    const verdict = score >= 7 ? 'Тебя поймут с первого раза. Врач даже не переключится на английский.'
      : score >= 5 ? 'Приём ты переживёшь. Но пару раз придётся переспросить — и это нормально.'
      : 'Пока это разговор через палец. Вернись к разделам «Путь пациента» и «Машина жалоб».';
    push('sys', `Итог: ${score} из ${SIM.length}. ${verdict}`, '');
    opts.innerHTML = `<button class="btn btn-white btn-sm" id="simAgain">↺ Пройти заново</button>`;
    $('#simAgain').addEventListener('click', () => {
      i = 0; score = 0; feed.innerHTML = ''; $('#simScore').textContent = `0 / ${SIM.length}`; ask();
    });
  }

  const simIO = new IntersectionObserver(es => {
    if (es[0].isIntersecting) { ask(); simIO.disconnect(); }
  }, { threshold: 0.25 });
  simIO.observe($('.sim'));
})();

/* ============================================================
   11 · ТРЕНАЖЁР
   ============================================================ */
const QUIZ = [
  { c: 'Лексика', q: 'Медсестра говорит: «Kan tahlili yapacağız.» Что сейчас будет?',
    o: ['Возьмут кровь на анализ', 'Сделают рентген', 'Измерят давление'], a: 0,
    e: 'kan — кровь, tahlil — анализ. Рентген — röntgen, давление — tansiyon.' },
  { c: 'Боль', q: 'Как сказать «у меня болит горло»?',
    o: ['Boğazım ağrıyor.', 'Benim boğazda ağrı.', 'Boğaz ağrıyorum.'], a: 0,
    e: '«Мой» приклеивается к части тела: boğaz + ım = boğazım. А ağrıyor — «болит», про горло, а не про тебя.' },
  { c: 'Боль', q: 'Врач спрашивает: «Ağrı batıcı mı, künt mü?» Что он хочет узнать?',
    o: ['Характер боли: колющая или тупая', 'Сколько дней болит', 'Насколько сильно по шкале'], a: 0,
    e: 'batıcı — колющая, künt — тупая. Та самая пара слов, на которой я в Стамбуле угадывал.' },
  { c: 'Грамматика', q: 'Болит уже пять часов. Как сказать?',
    o: ['Beş saattir.', 'Beş saat için.', 'Beş saat sonra.'], a: 0,
    e: 'Срок + -dir для того, что длится до сих пор: beş saattir, üç gündür. İçin — «для», sonra — «через».' },
  { c: 'Грамматика', q: 'У тебя аллергия на пенициллин. Как правильно?',
    o: ['Penisiline alerjim var.', 'Penisilinde alerjim var.', 'Penisilin alerjiyim var.'], a: 0,
    e: 'На что? Дательный падеж -e/-a: penisiline, aspirine. -de значит «в, на» про место. От этой фразы зависит, что тебе назначат.' },
  { c: 'Дозировка', q: '«Günde üç kez, yemekten sonra». Что делать?',
    o: ['Три раза в день после еды', 'Три таблетки сразу после еды', 'Три дня подряд во время еды'], a: 0,
    e: 'günde üç kez — три раза в день, yemekten sonra — после еды. Yemekten önce было бы «до еды».' },
  { c: 'Дозировка', q: 'Медсестра сказала «aç karnına». Что это значит?',
    o: ['Натощак, на пустой желудок', 'Когда проголодаешься', 'Перед сном'], a: 0,
    e: 'aç — голодный, karın — живот: «на голодный живот». Часто перед анализом крови и УЗИ живота. Наоборот — tok karnına.' },
  { c: 'Турция', q: 'Ты в Стамбуле, нужна скорая. Какой номер?',
    o: ['112', '182', '155'], a: 0,
    e: '112 — скорая и все экстренные службы. 182 — запись к врачу через MHRS, не для экстренных случаев. 155 — полиция.' },
  { c: 'Турция', q: 'Врач говорит: «Size rapor yazıyorum.» Что ты получишь?',
    o: ['Больничный лист', 'Отчёт для страховой', 'Рецепт'], a: 0,
    e: 'rapor в больнице — это больничный лист для работы, а не «рапорт». Рецепт — reçete.' },
  { c: 'Лексика', q: 'Врач протягивает лист и говорит «sevk». Что это?',
    o: ['Направление к другому врачу', 'Счёт за приём', 'Результат анализа'], a: 0,
    e: 'sevk — направление, часто в другую больницу. Результат — sonuç, счёт — fatura.' },
  { c: 'Диалог', q: 'Ты не понял, как принимать лекарство. Лучшая фраза?',
    o: ['Bunu bana yazabilir misiniz?', 'Tamam, anladım, teşekkürler.', 'Bilmiyorum.'], a: 0,
    e: 'Просьба написать работает всегда и везде. Молчаливый кивок — самая дорогая ошибка на этой странице.' },
  { c: 'Диалог', q: 'Врач говорит слишком быстро. Что сказать?',
    o: ['Daha yavaş konuşabilir misiniz?', 'Türkçe bilmiyorum.', 'Nasılsınız?'], a: 0,
    e: 'Просьба говорить медленнее оставляет разговор на турецком. «Türkçe bilmiyorum» переводит его в пантомиму.' }
];

(function quiz() {
  let i = 0, score = 0, answered = false;
  const stats = {};
  QUIZ.forEach(q => { stats[q.c] = stats[q.c] || { ok: 0, all: 0 }; stats[q.c].all++; });

  function draw() {
    answered = false;
    const q = QUIZ[i];
    $('#qCount').textContent = `${i + 1} / ${QUIZ.length}`;
    $('#qFill').style.width = ((i) / QUIZ.length * 100) + '%';
    $('#qCat').textContent = q.c;
    $('#qText').textContent = q.q;
    $('#qHint').textContent = '';
    $('#qOpts').innerHTML = shuffled(q.o.length).map(k => `<button data-k="${k}">${esc(q.o[k])}</button>`).join('');
    $('#qExpl').classList.remove('on');
    $('#qNext').disabled = true;
    $('#qNext').textContent = i === QUIZ.length - 1 ? 'Результат ▶' : 'Дальше ▶';
  }

  $('#qOpts').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || answered) return;
    answered = true;
    const q = QUIZ[i], k = +b.dataset.k, ok = k === q.a;
    if (ok) { score++; stats[q.c].ok++; }
    $$('#qOpts button').forEach(x => {
      const n = +x.dataset.k;
      if (n === q.a) x.classList.add('right');
      else if (n === k) x.classList.add('wrong');
      x.disabled = true;
    });
    $('#qExpl').innerHTML = (ok ? '<b>Верно. </b>' : '<b>Не то. </b>') + esc(q.e);
    $('#qExpl').classList.add('on');
    $('#qNext').disabled = false;
    $('#qFill').style.width = ((i + 1) / QUIZ.length * 100) + '%';
  });

  $('#qNext').addEventListener('click', () => {
    i++;
    if (i >= QUIZ.length) return result();
    draw();
  });

  function result() {
    $('#quizLive').style.display = 'none';
    $('#quizResult').classList.add('on');
    $('#qrBig').textContent = score;

    const pct = Math.round(score / QUIZ.length * 100);
    const c = 2 * Math.PI * 15.9155;
    $('#donut').innerHTML = `
      <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#e4e4e0" stroke-width="5"/>
      <circle cx="21" cy="21" r="15.9155" fill="none" stroke="${pct >= 75 ? '#2e86f0' : pct >= 50 ? '#e8a33d' : '#d93a2b'}"
        stroke-width="5" stroke-dasharray="0 ${c}" stroke-linecap="butt" transform="rotate(-90 21 21)">
        <animate attributeName="stroke-dasharray" to="${c * pct / 100} ${c}" dur="1s" fill="freeze"/>
      </circle>
      <text x="21" y="23.5" text-anchor="middle" font-family="Pixelify Sans, monospace" font-size="9" fill="#0b0b0b">${pct}%</text>`;

    const entries = Object.entries(stats);
    const weak = entries.filter(([, v]) => v.ok < v.all).sort((a, b) => (a[1].ok / a[1].all) - (b[1].ok / b[1].all))[0];

    $('#qrVerdict').textContent =
      pct === 100 ? 'Чисто. В стамбульском acil ты бы не кивал.' :
      pct >= 75 ? 'Крепко. Приём пройдёшь без пантомимы.' :
      pct >= 50 ? 'Основа есть. Остальное придётся показывать пальцем.' :
                  'Пока это разговор через палец. Как у меня в тот вечер.';
    $('#qrSub').textContent = weak
      ? `Слабое место — «${weak[0]}»: ${weak[1].ok} из ${weak[1].all}. С неё и начни второй заход.`
      : 'Ни одной дыры. Иди сразу к диалогу с врачом и проверь себя там.';

    $('#qrBars').innerHTML = entries.map(([k, v]) => {
      const p = Math.round(v.ok / v.all * 100);
      const cls = p >= 75 ? '' : p >= 50 ? ' mid' : ' low';
      return `<div class="bar-row">
        <span class="bl">${esc(k)}</span>
        <span class="bar-track${cls}"><i data-w="${p}"></i></span>
        <span class="bv">${v.ok}/${v.all}</span>
      </div>`;
    }).join('');
    setTimeout(() => $$('#qrBars i').forEach(b => b.style.width = b.dataset.w + '%'), 120);
  }

  $('#qAgain').addEventListener('click', () => {
    i = 0; score = 0;
    Object.values(stats).forEach(v => v.ok = 0);
    $('#quizResult').classList.remove('on');
    $('#quizLive').style.display = '';
    draw();
  });

  draw();
})();

/* ============================================================
   12 · ШПАРГАЛКА
   ============================================================ */
const CHEAT = [
  ['Doktora ihtiyacım var.', 'Мне нужен врач.', '🧑‍⚕️'],
  ['Lütfen ambulans çağırın!', 'Вызовите, пожалуйста, скорую!', '🚑'],
  ['Biraz Türkçe konuşuyorum. Lütfen yavaş.', 'Я немного говорю по-турецки. Пожалуйста, медленно.', '🐢'],
  ['Dünden beri çok ağrım var.', 'Со вчера у меня сильная боль.', '💢'],
  ['Burası ağrıyor.', 'Болит здесь.', '👉'],
  ['Ağrı batıcı ve sırtıma yayılıyor.', 'Боль колющая и отдаёт в спину.', '📌'],
  ['Penisiline alerjim var.', 'У меня аллергия на пенициллин.', '🌼'],
  ['Düzenli ilaç kullanıyorum.', 'Я регулярно принимаю лекарства.', '💊'],
  ['Bu tam olarak ne demek?', 'Что именно это значит?', '❓'],
  ['Bunu bana yazabilir misiniz?', 'Можете мне это написать?', '📝'],
  ['Günde kaç kez almalıyım?', 'Сколько раз в день принимать?', '⏱'],
  ['Rapor alabilir miyim?', 'Можно мне больничный?', '📋']
];

(function cheat() {
  $('#cheat').innerHTML = CHEAT.map(([de, ru, ico], i) => `
    <div class="ch-card reveal" data-d="${i % 5}">
      <span class="ch-ico">${ico}</span>
      <span class="n">${String(i + 1).padStart(2, '0')}</span>
      <div style="flex:1"><p class="de">${esc(de)}</p><p class="ru">${esc(ru)}</p></div>
      ${sayBtn(de)}
    </div>`).join('');
  observeReveals();

  const cards = () => $$('#cheat .ch-card');
  $('#cheatPlay').addEventListener('click', () => {
    const btn = $('#cheatPlay'); btn.textContent = '♪ Читаю…';
    Voice.say(CHEAT.map(([de], k) => ({
      text: de, pause: 480,
      onstart: () => {
        cards().forEach(c => c.style.background = '');
        const c = cards()[k];
        if (c) { c.style.background = '#dbeaff'; c.scrollIntoView({ block: 'center', behavior: REDUCED ? 'auto' : 'smooth' }); }
      }
    })), () => { btn.textContent = '▶ Прослушать все 12'; cards().forEach(c => c.style.background = ''); });
  });
  $('#cheatStop').addEventListener('click', () => {
    Voice.stop(); $('#cheatPlay').textContent = '▶ Прослушать все 12';
    cards().forEach(c => c.style.background = '');
  });
})();

observeReveals();
observePops();
if (!REDUCED) { collectPar(); parallax(); }
})();
