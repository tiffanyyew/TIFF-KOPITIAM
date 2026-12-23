// Tap a dish, and the bill is written in pencil on the table. Prices are kept in sen.
(() => {
  const KEY = 'tiff-kopitiam-order';
  const MAX = 99;
  const $ = (s) => document.querySelector(s);
  const dishes = [...document.querySelectorAll('.dish')].map((el) => ({
    el,
    id: el.dataset.id,
    price: Number(el.dataset.price),
    name: el.querySelector('.name').textContent,
  }));
  const bill = $('.bill'), list = $('.lines'), hint = $('.hint'), sum = $('.sum');
  const wipe = $('.wipe'), undo = $('.undo'), tab = $('.tab'), status = $('.sr');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const rm = (sen) => (sen / 100).toFixed(2);

  let order = load();
  let wiped = null;
  let billInView = false;

  function load() {
    const clean = new Map();
    try {
      for (const [id, n] of JSON.parse(localStorage.getItem(KEY)) || []) {
        if (dishes.some((d) => d.id === id) && Number.isInteger(n) && n > 0) clean.set(id, Math.min(n, MAX));
      }
    } catch { /* nothing saved, or the browser blocks saving */ }
    return clean;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify([...order])); } catch { /* the page still works */ }
  }
  const total = () => dishes.reduce((t, d) => t + d.price * (order.get(d.id) || 0), 0);
  const count = () => [...order.values()].reduce((a, b) => a + b, 0);

  function replay(el, name) {
    el.classList.remove(name);
    void el.offsetWidth;
    el.classList.add(name);
  }

  function makeLine(d) {
    const li = document.createElement('li');
    li.dataset.id = d.id;
    li.innerHTML = '<span class="what"></span>'
      + '<span class="qty"><button type="button" class="less">−</button><span class="n"></span>'
      + '<button type="button" class="more">+</button></span><span class="sen"></span>';
    li.querySelector('.what').textContent = d.name;
    li.querySelector('.less').setAttribute('aria-label', 'One less ' + d.name);
    li.querySelector('.more').setAttribute('aria-label', 'One more ' + d.name);
    return li;
  }

  function draw(changed) {
    for (const d of dishes) {
      const n = order.get(d.id) || 0;
      let mark = d.el.querySelector('.mark');
      if (n && !mark) {
        mark = document.createElement('span');
        mark.className = 'mark';
        d.el.append(mark);
      }
      if (n) mark.innerHTML = `<span class="sr">, </span>${n}<span class="sr"> ordered</span>`;
      else if (mark) mark.remove();
      if (n && d.id === changed) replay(mark, 'write');
    }
    // keep the lines in the order they were asked for
    for (const li of [...list.children]) if (!order.has(li.dataset.id)) li.remove();
    for (const [id, n] of order) {
      const d = dishes.find((x) => x.id === id);
      let li = list.querySelector(`[data-id="${id}"]`);
      if (!li) {
        li = makeLine(d);
        list.append(li);
        if (changed) replay(li, 'write');
      }
      li.querySelector('.n').textContent = n;
      li.querySelector('.more').disabled = n >= MAX;
      const sen = li.querySelector('.sen');
      if (sen.textContent !== rm(n * d.price)) {
        sen.textContent = rm(n * d.price);
        if (id === changed) replay(sen, 'write');
      }
    }
    const some = order.size > 0;
    const strong = sum.querySelector('strong');
    hint.hidden = some;
    sum.hidden = wipe.hidden = !some;
    undo.hidden = some || !wiped;
    if (strong.textContent !== 'RM ' + rm(total())) {
      strong.textContent = 'RM ' + rm(total());
      if (some && changed) replay(strong, 'write');
    }
    const n = count();
    $('.tab-n').textContent = n + (n === 1 ? ' item' : ' items');
    $('.tab-sum').textContent = 'RM ' + rm(total());
    showTab();
  }
  const showTab = () => { tab.hidden = !order.size || billInView; };

  function change(id, by) {
    const d = dishes.find((x) => x.id === id);
    const n = Math.min(MAX, (order.get(id) || 0) + by);
    if (n > 0) order.set(id, n); else order.delete(id);
    wiped = null;
    save();
    draw(id);
    status.textContent = `${d.name}, ${Math.max(n, 0)}. Total RM ${rm(total())}`;
  }

  for (const d of dishes) {
    d.el.addEventListener('click', () => {
      change(d.id, 1);
      replay(d.el, 'hop');
    });
  }

  list.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const li = b.closest('li');
    const next = li.nextElementSibling || li.previousElementSibling;
    change(li.dataset.id, b.className === 'more' ? 1 : -1);
    // the line is gone: do not lose the keyboard's place
    if (!li.isConnected) (next ? next.querySelector('.less') : bill).focus({ preventScroll: true });
  });

  wipe.addEventListener('click', () => {
    if (bill.classList.contains('wiping')) return;
    const done = () => {
      bill.classList.remove('wiping');
      wiped = order;
      order = new Map();
      save();
      draw();
      status.textContent = 'The table is wiped.';
      undo.focus({ preventScroll: true });
    };
    if (calm.matches) return done();
    bill.classList.add('wiping');
    setTimeout(done, 520);
  });

  undo.addEventListener('click', () => {
    if (!wiped) return;
    order = wiped;
    wiped = null;
    save();
    draw();
    status.textContent = `Your order is back. Total RM ${rm(total())}`;
    wipe.focus({ preventScroll: true });
  });

  new IntersectionObserver(([e]) => { billInView = e.isIntersecting; showTab(); }, { rootMargin: '0px 0px -90px' }).observe(bill);
  // the same page open twice shows the same order
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { order = load(); wiped = null; draw(); } });

  draw();
})();
