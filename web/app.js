import { Battle, SIZE, SLOTS, CIRCLE, SQUARE, TRIANGLE, encode, decode } from './engine.js';
import { PRESETS } from './presets.js';

const page = document.getElementById('page');
const BOX = 100;
const NAMES = ['empty', 'circle', 'square', 'triangle'];
const MAX_NAME = 24;

/***** Small helpers */

// Text always goes in as text, never as HTML, since names arrive in links.
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...children.filter(c => c !== null));
  return node;
}

function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
}

const at = (x, y) => `translate(${x * BOX}px, ${y * BOX}px)`;

// The shape is drawn around the middle of its box, so a scaled one stays centered.
function shape(type, x, y, className, scale = 1) {
  const r = 40 * scale, mid = BOX / 2;
  const node =
    type === CIRCLE ? svg('circle', { cx: mid, cy: mid, r }) :
    type === SQUARE ? svg('rect', { x: mid - r, y: mid - r, width: 2 * r, height: 2 * r }) :
    svg('polygon', { points: `${mid},${mid - 0.95 * r} ${mid + r},${mid + 0.8 * r} ${mid - r},${mid + 0.8 * r}` });
  node.setAttribute('class', className);
  node.style.transform = at(x, y);
  return node;
}

function grid(columns, rows) {
  let d = '';
  for (let x = 0; x <= columns; x++) d += `M${x * BOX},0V${rows * BOX}`;
  for (let y = 0; y <= rows; y++) d += `M0,${y * BOX}H${columns * BOX}`;
  return svg('path', { class: 'grid', d });
}

function lineup(units, { lines = false, className = '' } = {}) {
  const node = svg('svg', { viewBox: `-3 -3 ${SIZE * BOX + 6} ${2 * BOX + 6}`, class: className, 'aria-hidden': 'true' });
  if (lines) node.append(grid(SIZE, 2));
  units.forEach((type, i) => {
    if (type) node.append(shape(type, i % SIZE, Math.floor(i / SIZE), 'shape'));
  });
  return node;
}

let toastTimer;
function toast(text) {
  const node = document.getElementById('toast');
  node.textContent = text;
  node.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 2500);
}

async function share(title, hash) {
  const url = location.origin + location.pathname + hash;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied');
  } catch {
    prompt('Copy this link:', url);
  }
}

/***** Squads, saved on this device */

const cleanName = name => String(name || '').trim().slice(0, MAX_NAME) || 'Unnamed squad';

function saved() {
  try {
    const list = JSON.parse(localStorage.getItem('polywar-squads'));
    return list.filter(s => decode(s.units)).map(s => ({ id: String(s.id), name: cleanName(s.name), units: s.units }));
  } catch {
    return [];
  }
}

function store(list) {
  try {
    localStorage.setItem('polywar-squads', JSON.stringify(list));
    return true;
  } catch {
    toast("This browser won't let polywar save squads");
    return false;
  }
}

const part = squad => `${squad.units}/${encodeURIComponent(squad.name)}`;
const squadLink = squad => `#/squad/${part(squad)}`;
const battleLink = (a, b) => `#/battle/${part(a)}/${part(b)}`;
const same = (a, b) => a.units === b.units && a.name === b.name;

function card(squad, href, mine) {
  return el('a', { className: `squadCard${mine ? ' mine' : ''}`, href }, squad.name, lineup(decode(squad.units)));
}

const button = (text, onclick, kind = '') => el('button', { type: 'button', className: `matButton ${kind}`, onclick }, text);
const link = (text, href, kind = '') => el('a', { className: `matButton ${kind}`, href }, text);

/***** Pages */

function home() {
  const mine = saved();
  const pick = () => {
    const a = Math.floor(Math.random() * PRESETS.length);
    const b = (a + 1 + Math.floor(Math.random() * (PRESETS.length - 1))) % PRESETS.length;
    location.hash = battleLink(PRESETS[a], PRESETS[b]);
  };
  page.append(
    el('h1', {}, 'Welcome to polywar!'),
    el('p', {}, 'Set up a squadron of shapes, then watch it fight another.'),
    el('div', { className: 'buttons' }, link('make a squad', '#/edit'), button('watch a battle', pick, 'red')),
  );
  if (mine.length) {
    page.append(el('h2', {}, 'Your squads'), el('div', { className: 'squads' }, ...mine.map(s => card(s, squadLink(s), true))));
  }
  page.append(el('h2', {}, 'Squads to fight'), el('div', { className: 'squads' }, ...PRESETS.map(s => card(s, squadLink(s)))));
}

function viewSquad(squad) {
  const own = saved().find(s => same(s, squad));
  const buttons = el('div', { className: 'buttons' });
  if (own) {
    buttons.append(
      link('find a fight', `#/pick/mine/${part(squad)}`, 'red'),
      link('edit', `#/edit/${own.id}`),
      button('share', () => share(squad.name, squadLink(squad))),
      button('delete', () => {
        if (!confirm(`Delete ${squad.name}?`)) return;
        if (store(saved().filter(s => s.id !== own.id))) location.hash = '#/';
      }, 'plain'),
    );
  } else {
    buttons.append(
      link('fight', `#/pick/theirs/${part(squad)}`, 'red'),
      button('share', () => share(squad.name, squadLink(squad))),
    );
  }
  page.append(el('h1', {}, squad.name), lineup(decode(squad.units), { lines: true, className: `lineup${own ? ' mine' : ''}` }), buttons);
}

// Choose the other side. "mine" means the squad in the link fights for you.
function pickOpponent(side, squad) {
  const mine = saved();
  const href = other => (side === 'mine' ? battleLink(squad, other) : battleLink(other, squad));
  const list = (title, squads, own) => squads.length
    ? [el('h2', {}, title), el('div', { className: 'squads' }, ...squads.map(s => card(s, href(s), own)))] : [];
  page.append(
    el('h1', {}, side === 'mine' ? `Who should ${squad.name} fight?` : `Who will fight ${squad.name}?`),
    ...list('Your squads', mine.filter(s => side !== 'mine' || !same(s, squad)), true),
    ...list(side === 'mine' ? 'Squads to fight' : 'Or borrow one of these', PRESETS.filter(s => !same(s, squad)), false),
  );
  if (!mine.length) page.append(link('make your own squad', '#/edit'));
}

function edit(id) {
  const existing = id ? saved().find(s => s.id === id) : null;
  if (id && !existing) return notFound();
  const units = existing ? decode(existing.units) : Array(SLOTS).fill(0);

  const name = el('input', {
    className: 'nameInput', maxLength: MAX_NAME, value: existing ? existing.name : '',
    placeholder: 'Name your squad', 'aria-label': 'Squad name', autocomplete: 'off',
  });
  const board = svg('svg', { viewBox: `-3 -3 ${SIZE * BOX + 6} ${2 * BOX + 6}`, class: 'lineup editing mine' }, grid(SIZE, 2));
  const save = button('save', () => {
    const list = saved();
    const squad = { id: existing ? existing.id : Date.now().toString(36), name: cleanName(name.value), units: encode(units) };
    const index = list.findIndex(s => s.id === squad.id);
    if (index >= 0) list[index] = squad; else list.push(squad);
    if (store(list)) location.hash = squadLink(squad);
  }, 'red');

  const drawn = [];
  const spots = units.map((_, i) => {
    const x = i % SIZE, y = Math.floor(i / SIZE);
    const spot = svg('rect', { class: 'spot', x: x * BOX, y: y * BOX, width: BOX, height: BOX, tabindex: 0, role: 'button' });
    const cycle = () => { units[i] = (units[i] + 1) % 4; draw(i); };
    spot.addEventListener('click', cycle);
    spot.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cycle(); }
    });
    board.append(spot);
    return spot;
  });
  function draw(i) {
    if (drawn[i]) drawn[i].remove();
    drawn[i] = units[i] ? shape(units[i], i % SIZE, Math.floor(i / SIZE), 'shape') : null;
    if (drawn[i]) board.append(drawn[i]);
    spots[i].setAttribute('aria-label', `${i < SIZE ? 'Front' : 'Back'} row, spot ${(i % SIZE) + 1}: ${NAMES[units[i]]}`);
    save.disabled = !units.some(Boolean);
  }
  units.forEach((_, i) => draw(i));

  page.append(
    name,
    el('p', {}, 'Tap a spot to change its shape. The top row is the front.'),
    board,
    el('div', { className: 'buttons' }, save, link('cancel', existing ? squadLink(existing) : '#/', 'plain')),
    key(),
  );
}

function key() {
  const row = (type, text) => {
    const icon = svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, shape(type, 0, 0, 'shape'));
    return el('div', {}, icon, el('span', {}, text));
  };
  return el('div', { className: 'key' },
    row(CIRCLE, 'Circles are all-rounders that hit anything close by.'),
    row(SQUARE, 'Squares are tough, but only hit the spots next to them.'),
    row(TRIANGLE, 'Triangles hit hard along their row and column, but fall easily.'),
  );
}

function about() {
  page.append(el('div', { className: 'about' },
    el('h1', {}, 'About polywar'),
    el('p', {}, 'This is just a fun game where you set up squadrons of polygons and see which team composition is the better one.'),
    key(),
    el('p', {}, 'Units take turns, one from each side. There is no luck involved, so the same two squads always fight the same battle.'),
    el('p', {}, 'Squads you make are saved on this device. Share a link to let someone else fight one.'),
    el('h2', {}, 'Who are we?'),
    el('p', {}, "We're just two bois who wanted to have fun making games using html: Jordan Woo and Quinn Morris, in 2019."),
    el('p', {}, el('a', { href: 'https://github.com/minersail/PolyWar' }, 'See the code on GitHub')),
  ));
}

function notFound() {
  page.append(el('h1', {}, 'Nothing here'), el('p', {}, "That link doesn't hold a squad polywar can read."), link('back to the squads', '#/'));
}

/***** Battle */

let stopBattle = () => {};
let speed = 1;

function battle(blue, red) {
  const result = el('p', { className: 'result', role: 'status' });
  const arena = svg('svg', { viewBox: `-3 -3 ${SIZE * BOX + 6} ${SIZE * BOX + 6}`, class: 'arena', role: 'img', 'aria-label': 'The battle' });
  const speedButton = button('', () => { speed = speed === 4 ? 1 : speed * 2; setSpeed(); }, 'plain');
  const controls = el('div', { className: 'buttons' }, speedButton);
  page.append(el('div', { className: 'battle' },
    el('div', { className: 'versus' },
      el('span', { className: 'teamBlue' }, blue.name), 'against', el('span', { className: 'teamRed' }, red.name)),
    arena, result, controls));

  function setSpeed() {
    speedButton.textContent = `speed ${speed}×`;
    arena.style.setProperty('--move', `${0.5 / speed}s`);
    arena.style.setProperty('--shot', `${0.35 / speed}s`);
  }
  setSpeed();

  let timers = new Set();
  const wait = ms => new Promise(done => {
    const t = setTimeout(() => { timers.delete(t); done(); }, ms / speed);
    timers.add(t);
  });
  let run = 0;
  stopBattle = () => { run++; timers.forEach(clearTimeout); timers.clear(); };

  async function fight() {
    stopBattle();
    const mine = run;
    const game = new Battle(decode(blue.units), decode(red.units));
    const color = team => (team === 0 ? 'blue' : 'red');
    arena.replaceChildren(grid(SIZE, SIZE));
    result.textContent = '';
    controls.replaceChildren(speedButton);
    const nodes = game.units.map(u => arena.appendChild(shape(u.type, u.x, u.y, `unit ${color(u.team)}`)));

    await wait(700);
    while (game.winner === null) {
      const turn = game.step();
      if (turn.move) {
        nodes[turn.unit.id].style.transform = at(turn.unit.x, turn.unit.y);
        await wait(550);
      } else if (turn.shots.length) {
        const shots = turn.shots.map(() => arena.appendChild(
          shape(turn.unit.type, turn.unit.x, turn.unit.y, `unit projectile ${color(turn.unit.team)}`, 0.25)));
        arena.getBoundingClientRect(); // so the shots start from the unit
        shots.forEach((s, i) => { s.style.transform = at(turn.shots[i].x, turn.shots[i].y); });
        await wait(360);
        shots.forEach(s => s.remove());
        for (const { hit } of turn.shots) {
          if (!hit) continue;
          nodes[hit.id].style.opacity = 0.25 + 0.75 * hit.health / hit.maxHealth;
          if (hit.health <= 0) nodes[hit.id].classList.add('gone');
        }
        await wait(240);
      }
      if (mine !== run) return;
    }
    result.textContent = game.winner === -1 ? "It's a tie!" : `${(game.winner === 0 ? blue : red).name} wins!`;
    controls.replaceChildren(
      button('watch again', fight, 'red'),
      button('share', () => share(`${blue.name} against ${red.name}`, battleLink(blue, red))),
      link('new fight', '#/', 'plain'),
    );
  }
  fight();
}

/***** Links: #/squad/<units>/<name>, #/battle/<units>/<name>/<units>/<name> */

function readSquad(units, name) {
  const list = decode(units);
  if (!list || !list.some(Boolean)) return null;
  try { return { units, name: cleanName(decodeURIComponent(name || '')) }; } catch { return null; }
}

function route() {
  stopBattle();
  stopBattle = () => {};
  page.replaceChildren();
  const [where = '', ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  let title = 'polywar';

  if (where === '') home();
  else if (where === 'about') { about(); title = 'About polywar'; }
  else if (where === 'edit') { edit(rest[0]); title = 'Edit squad'; }
  else if (where === 'squad' && readSquad(...rest)) { const s = readSquad(...rest); viewSquad(s); title = s.name; }
  else if (where === 'pick' && readSquad(rest[1], rest[2])) { pickOpponent(rest[0], readSquad(rest[1], rest[2])); title = 'Prepare to battle'; }
  else if (where === 'battle' && readSquad(rest[0], rest[1]) && readSquad(rest[2], rest[3])) {
    battle(readSquad(rest[0], rest[1]), readSquad(rest[2], rest[3]));
    title = 'Battle!';
  } else notFound();

  document.title = title === 'polywar' ? title : `${title} | polywar`;
  document.querySelectorAll('.nav a').forEach(a => {
    if (a.getAttribute('href') === `#/${where}` && !rest.length) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  scrollTo(0, 0);
}

addEventListener('hashchange', route);
route();
