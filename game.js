const c = document.getElementById('c'),
  x = c.getContext('2d'),
  menu = document.getElementById('menu');
const UPGRADES = [
  [
    'Pinball',
    'Double-speed P circles pass through and pin others (each level: more of them, +1 pin)',
    (s) => s.pin++,
  ],
  ['Big shot', 'Your placed circles are bigger', (s) => s.big++],
  ['Overtime', 'Rounds last 3 seconds longer', (s) => (s.over += 3)],
  [
    'Shockwave',
    'Every 8th catch sets off a blast that grabs nearby circles (bigger each level)',
    (s) => s.blast++,
  ],
  ['Magnet', 'Circles curve toward stuck ones', (s) => s.magnet++],
  ['Bloom', 'Stuck circles slowly grow (stacks)', (s) => s.grow++],
  [
    'Gravity',
    'Stuck circles grab others from further away',
    (s) => (s.reach += 7),
  ],
  ['Extra circle', 'Place one more circle per chain', (s) => s.clicks++],
  [
    'Multiball',
    'Multiballs release 1 more, start on the field more often, and spawn 3% more often',
    (s) => {
      s.multi += 0.03;
      s.burst += 1;
      s.sure += 0.5;
    },
  ],
  [
    'Multiplier',
    'Each gold circle adds +0.15 more to the multiplier',
    (s) => (s.power += 0.15),
  ],
  ['Faster circles', 'Everything moves 20% faster', (s) => (s.speed *= 1.2)],
  [
    'Bigger circles',
    'Size is still random, but the range goes up',
    (s) => (s.size += 4),
  ],
  [
    'Gold circles',
    'Each circle is 4% more likely to be gold',
    (s) => (s.gold += 0.04),
  ],
];
let st,
  balls = [],
  round,
  score,
  mult,
  left,
  target,
  playing,
  best = 0,
  total;
let bank = 0,
  extra = 0,
  psize = 0,
  pspeed = 0,
  pmult = 0;
const rand = (a, b) => a + Math.random() * (b - a);
const radius = () => rand(28, 44) + st.size;
function newRun() {
  st = {
    clicks: 1,
    speed: 75 * (1 + 0.1 * pspeed),
    size: 2 * psize,
    gold: 0.1,
    multi: 0.01,
    burst: 2,
    got: {},
    pin: 0,
    big: 0,
    over: 0,
    blast: 0,
    magnet: 0,
    grow: 0,
    reach: 0,
    sure: 0,
    power: 0.25,
    base: 1 + 0.25 * pmult,
  };
  round = 1;
  total = 0;
  startRound();
  playing = false;
  const sheet = openMenu();
  node(sheet, 'h2', 'Choose a starting upgrade');
  pickUpgrade(sheet, () => {
    startRound();
    keep();
  });
}
function startRound() {
  score = 0;
  mult = st.base;
  left = st.clicks;
  playing = true;
  menu.style.display = 'none';
  const walls = Math.floor(round / 3);
  target = 150 + 100 * (round - 1) + 25 * (walls - 1) * walls * (2 * walls - 1);
  time = 15 + st.over;
  charge = 0;
  caught = 0;
  queue = [];
  spawnIn = 0;
  balls = [];
  for (let i = 0; i < 8 + extra; i++) {
    const b = makeBall(Math.random() < st.gold);
    if (!b.gold && i < Math.ceil(st.sure)) b.multi = true;
    balls.push(b);
  }
  hud();
}
let time, charge, spawnIn, caught, queue;
function makeBall(gold, px, py) {
  const r = radius(),
    v = st.speed * rand(0.8, 1.2);
  let a = rand(0, 6.283);
  if (px === undefined) {
    const side = Math.floor(rand(0, 4)),
      t = rand(r, 600 - r);
    px = [r, t, 600 - r, t][side];
    py = [t, r, t, 600 - r][side];
    a = (side * Math.PI) / 2 + rand(-1.1, 1.1);
  }
  const ball = {
    x: px,
    y: py,
    r,
    vx: Math.cos(a) * v,
    vy: Math.sin(a) * v,
    gold,
    multi: !gold && Math.random() < st.multi,
    wait: 0.6,
    stuck: 0,
    dead: false,
    pins: st.pin && Math.random() < 0.01 + 0.03 * st.pin ? st.pin : 0,
    color: `hsl(${rand(160, 340)} 75% 68%)`,
  };
  ball.gem = !gold && Math.random() < 0.005;
  if (ball.pins) {
    ball.vx *= 2;
    ball.vy *= 2;
  }
  return ball;
}
function hud() {
  document.querySelector('#bar i').style.width =
    Math.min(100, (100 * score) / target) + '%';
  document.getElementById('owned').textContent =
    Object.entries(st.got)
      .map(([n, l]) => `${n} ×${l}`)
      .join('\n') || 'None yet';
  document.getElementById('saved').textContent = `Best run score: ${best}`;
  document.getElementById('round').textContent =
    `Round ${round}, ${Math.ceil(time)}s left`;
  document.getElementById('score').textContent =
    `Score ${score} / ${target}` + (mult > 1 ? ` (×${mult})` : '');
  document.getElementById('clicks').textContent =
    `Circles to place: ${left} of ${st.clicks}`;
}
c.addEventListener('pointerdown', (e) => {
  if (!playing || left < 1 || time <= 0) return;
  const b = c.getBoundingClientRect();
  left--;
  balls.push({
    x: ((e.clientX - b.left) * 600) / b.width,
    y: ((e.clientY - b.top) * 600) / b.height,
    r: radius() + 10 * st.big,
    vx: 0,
    vy: 0,
    stuck: 4.5,
    chain: 0,
    clone: true,
    color: '#fff',
  });
  hud();
});
function catchBall(b, chain, shockwaved = false) {
  if (b.gem) {
    gems++;
    save();
  }

  b.chain = chain;

  if (b.gold) mult += st.power;

  b.points = Math.round((10 + 10 * b.chain) * mult);
  score += b.points;
  total += b.points;

  // Keep the existing Shockwave and Multiball effects.
  if (st.blast && ++caught % 8 === 0)
    balls.push({
      x: b.x,
      y: b.y,
      r: 60 + 30 * st.blast,
      vx: 0,
      vy: 0,
      stuck: 0.3,
      chain: b.chain,
      ring: true,
      clone: true,
      dead: false,
    });

  if (b.multi)
    for (let i = 0; i < st.burst; i++)
      balls.push({
        ...makeBall(false, b.x, b.y),
        multi: false,
        gem: false,
        clone: true,
      });

  // Circles caught by a Shockwave respawn on the next update.
  if (shockwaved) {
    b.dead = true;

    if (!b.clone) {
      queue.push(0);
    }
  } else {
    b.stuck = 4.5;
  }
}
function update(dt) {
  if (!playing) return;
  time = Math.max(0, time - dt);
  if (time > 0) {
    queue = queue
      .map((t) => t - dt)
      .filter((t) => {
        if (t > 0) return true;
        balls.push(makeBall(Math.random() < st.gold));
        return false;
      });
  }
  hud();
  for (const b of balls) {
    if (b.dead) continue;
    if (b.stuck > 0) {
      if (!b.ring) b.r += 1.5 * st.grow * dt;
      b.stuck -= dt;
      if (b.stuck <= 0) {
        b.dead = true;
        if (!b.clone) queue.push(0.3);
      }
      continue;
    }
    if (st.magnet) {
      const m = balls.find(
        (o) => o.stuck > 0 && !o.ring && Math.hypot(o.x - b.x, o.y - b.y) < 180,
      );
      if (m) {
        const v = Math.hypot(b.vx, b.vy),
          d = Math.hypot(m.x - b.x, m.y - b.y) || 1,
          k = st.magnet * dt * 1.5;
        b.vx += ((m.x - b.x) / d) * v * k;
        b.vy += ((m.y - b.y) / d) * v * k;
        const n = v / (Math.hypot(b.vx, b.vy) || 1);
        b.vx *= n;
        b.vy *= n;
      }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < b.r || b.x > 600 - b.r) {
      b.vx *= -1;
      b.x = Math.max(b.r, Math.min(600 - b.r, b.x));
    }
    if (b.y < b.r || b.y > 600 - b.r) {
      b.vy *= -1;
      b.y = Math.max(b.r, Math.min(600 - b.r, b.y));
    }
    if (b.wait > 0) {
      b.wait -= dt;
      continue;
    }
    const touch = (o) =>
      Math.hypot(o.x - b.x, o.y - b.y) <
      o.r + b.r + (o.stuck > 0 ? st.reach : 0);
    if (b.pins > 0) {
      const live = balls.filter((o) => o.stuck > 0);
      const t =
        live.length &&
        balls.find((o) => o !== b && !o.dead && !o.stuck && touch(o));
      if (t) {
        b.pins--;
        (b.passed = b.passed || []).push(t);
        catchBall(t, 1 + Math.max(...live.map((o) => o.chain)));
      }
      continue;
    }
    const hit = balls.find(
      (o) => !o.dead && o.stuck > 0 && !b.passed?.includes(o) && touch(o),
    );
    if (hit) catchBall(b, hit.chain + 1);
  }
  balls = balls.filter((b) => !b.dead);
  if (time > 0 && !balls.some((b) => b.stuck > 0)) left = st.clicks;
  if (score >= target || (time === 0 && !balls.some((b) => b.stuck > 0)))
    endRound();
}
const LOCKS = {
  Multiball: 40,
  Multiplier: 40,
  Bloom: 60,
  Magnet: 80,
  Shockwave: 100,
  Pinball: 120,
};
let unlocked = [];
function node(parent, tag, text, cls) {
  const el = document.createElement(tag);
  el.textContent = text || '';
  if (cls) el.className = cls;
  parent.append(el);
  return el;
}
function card(parent, title, desc, foot, onclick, off) {
  const el = node(parent, 'button', '', 'card');
  node(el, 'b', title);
  node(el, 'span', desc);
  node(el, 'em', foot);
  el.disabled = !!off;
  el.onclick = onclick;
}
function openMenu() {
  menu.innerHTML = '';
  menu.style.display = 'block';
  return node(menu, 'div', '', 'sheet');
}
function stats(sheet, list) {
  const row = node(sheet, 'div', '', 'stats');
  for (const [k, v] of list) {
    const d = node(row, 'div');
    node(d, 'b', v);
    node(d, 'span', k);
  }
}
function endRound() {
  playing = false;
  const won = score >= target;
  if (!won) {
    best = Math.max(best, total);
    bank += Math.floor(total / 25);
    run = null;
    save();
    runOver();
  } else {
    const sheet = openMenu();
    node(sheet, 'h2', `Round ${round} cleared`);
    stats(sheet, [
      ['Score', score],
      ['Target', target],
      ['Points earned this run', Math.floor(total / 25)],
    ]);
    const next = () => {
      round++;
      startRound();
      keep();
    };
    if (round % 3) {
      node(sheet, 'p', `Next upgrade after round ${Math.ceil(round / 3) * 3}.`);
      node(sheet, 'button', 'Next round', 'go').onclick = next;
    } else {
      node(sheet, 'h3', 'Pick an upgrade');
      pickUpgrade(sheet, next);
    }
  }
  menu.style.pointerEvents = 'none';
  setTimeout(() => (menu.style.pointerEvents = 'auto'), 500);
}
function pickUpgrade(sheet, next) {
  const grid = node(sheet, 'div', '', 'grid');
  const reroll = node(sheet, 'button', '');
  const deal = () => {
    grid.innerHTML = '';
    UPGRADES.filter((u) => !LOCKS[u[0]] || unlocked.includes(u[0]))
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .forEach(([name, desc, apply]) =>
        card(
          grid,
          name,
          desc,
          st.got[name] ? `Owned ×${st.got[name]}` : 'New',
          () => {
            apply(st);
            st.got[name] = (st.got[name] || 0) + 1;
            next();
          },
        ),
      );
    reroll.textContent = 'Reroll · 1 ◆';
    reroll.disabled = gems < 1;
  };
  reroll.onclick = () => {
    gems--;
    save();
    deal();
  };
  deal();
}
function runOver() {
  const sheet = openMenu();
  node(sheet, 'h2', 'Run over');
  stats(sheet, [
    ['Reached round', round],
    ['Last score', `${score} / ${target}`],
    ['Points gained', Math.floor(total / 25)],
    ['Best run score', best],
  ]);
  shop(node(sheet, 'div'));
  node(sheet, 'button', 'Start a new run', 'go').onclick = newRun;
  node(sheet, 'button', 'Home').onclick = home;
}
function shop(box) {
  box.innerHTML = '';
  hud();
  node(box, 'h3', 'Permanent upgrades');
  const perma = node(box, 'div', '', 'grid');
  [
    [
      'Starting circles',
      'One more circle on the field',
      () => extra,
      () => extra++,
    ],
    ['Starting size', 'Bigger circles', () => psize, () => psize++],
    ['Starting speed', 'Faster circles', () => pspeed, () => pspeed++],
    ['Starting multiplier', '+0.25 to every catch', () => pmult, () => pmult++],
  ].forEach(([name, desc, level, up]) => {
    const cost = Math.round(50 * Math.pow(1.6, level()));
    card(
      perma,
      name,
      desc,
      `Level ${level()} · ${cost} points`,
      () => {
        bank -= cost;
        up();
        save();
        shop(box);
      },
      bank < cost,
    );
  });
  node(box, 'h3', 'Unlock special upgrades');
  const locks = node(box, 'div', '', 'grid');
  for (const [name, desc] of UPGRADES) {
    const cost = LOCKS[name];
    if (!cost) continue;
    const have = unlocked.includes(name);
    card(
      locks,
      name,
      desc,
      have ? 'Unlocked' : `${cost} points`,
      () => {
        bank -= cost;
        unlocked.push(name);
        save();
        shop(box);
      },
      have || bank < cost,
    );
  }
}
function draw() {
  x.clearRect(0, 0, 600, 600);
  for (const b of balls) {
    if (b.dead) continue;
    x.beginPath();
    x.arc(b.x, b.y, b.r, 0, 6.283);
    if (b.ring) {
      x.lineWidth = 4;
      x.strokeStyle = '#ffc933';
      x.stroke();
      continue;
    }
    x.fillStyle = b.gem ? '#3df5d0' : b.gold ? '#ffc933' : b.color;
    x.globalAlpha = b.stuck > 0 ? Math.min(1, 0.25 + b.stuck / 2) : 1;
    x.fill();
    if (b.stuck > 0) {
      x.lineWidth = 3;
      x.strokeStyle = '#fff';
      x.stroke();
    }
    x.globalAlpha = 1;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = 'bold 14px system-ui';
    if (b.gem && !b.points) {
      x.fillStyle = '#17224a';
      x.fillText('◆', b.x, b.y);
    } else if (b.points && settings.points) {
      x.fillStyle = '#17224a';
      x.fillText('+' + b.points, b.x, b.y);
    } else if (b.pins) {
      x.fillStyle = '#17224a';
      x.fillText('P', b.x, b.y);
    } else if (b.gold || b.multi) {
      x.fillStyle = '#17224a';
      x.fillText(b.gold ? '×' : '+' + st.burst, b.x, b.y);
    }
  }
}
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
// ---------- Saves, settings and home screen ----------
let gems = 0,
  slot = 1,
  run = null,
  settings = { help: true, points: true, backdrop: true, theme: 'auto' };

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch (e) {
    return null;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {}
}
function wallet() {
  document.getElementById('wallet').textContent =
    `● ${bank} points    ◆ ${gems} gems`;
}
function save() {
  wallet();
  write('slot' + slot, {
    best,
    bank,
    extra,
    psize,
    pspeed,
    pmult,
    unlocked,
    run,
    gems,
  });
}
// Autosave at the start of each round
function keep() {
  run = { round, total, st };
  save();
}
function loadSlot(n) {
  queueMicrotask(wallet);
  slot = n;
  const d = read('slot' + n) || {};
  ({
    best = 0,
    bank = 0,
    extra = 0,
    psize = 0,
    pspeed = 0,
    pmult = 0,
    unlocked = [],
    run = null,
    gems = 0,
  } = d);
}
function applySettings() {
  document.getElementById('help').hidden = !settings.help;
  if (settings.theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = settings.theme;
}
// A button that needs a second click
function confirmButton(el, warning, action) {
  const label = el.textContent;
  let armed;
  el.onclick = () => {
    if (!armed) {
      el.textContent = warning;
      armed = setTimeout(() => {
        armed = 0;
        el.textContent = label;
      }, 3000);
      return;
    }
    clearTimeout(armed);
    armed = 0;
    el.textContent = label;
    action();
  };
}
// Circles bouncing behind the home screen
function backdrop(parent) {
  const canvas = node(parent, 'canvas', '', 'backdrop');
  const g = canvas.getContext('2d');
  const dots = Array.from({ length: 16 }, () => ({
    x: rand(0, innerWidth),
    y: rand(0, innerHeight),
    r: rand(18, 46),
    vx: rand(-90, 90),
    vy: rand(-90, 90),
    color: `hsl(${rand(160, 340)} 75% 68%)`,
  }));
  let before;
  const frame = (now) => {
    if (!canvas.isConnected) return;
    const dt = Math.min(0.033, (now - (before ?? now)) / 1000);
    before = now;
    const w = (canvas.width = innerWidth),
      h = (canvas.height = innerHeight);
    dots.forEach((a, i) => {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.x < a.r) a.vx = Math.abs(a.vx);
      if (a.x > w - a.r) a.vx = -Math.abs(a.vx);
      if (a.y < a.r) a.vy = Math.abs(a.vy);
      if (a.y > h - a.r) a.vy = -Math.abs(a.vy);
      for (const b of dots.slice(i + 1)) {
        const dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy) || 1;
        const push = ((a.vx - b.vx) * dx + (a.vy - b.vy) * dy) / d;
        if (d < a.r + b.r && push > 0) {
          a.vx -= (push * dx) / d;
          a.vy -= (push * dy) / d;
          b.vx += (push * dx) / d;
          b.vy += (push * dy) / d;
        }
      }
      g.beginPath();
      g.arc(a.x, a.y, a.r, 0, 6.283);
      g.fillStyle = a.color;
      g.globalAlpha = 0.35;
      g.fill();
    });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function home() {
  playing = false;
  balls = [];
  const sheet = openMenu();
  node(sheet, 'h1', 'Collisions');
  if (settings.backdrop) backdrop(menu);
  if (run) {
    node(sheet, 'button', `Continue round ${run.round}`, 'go').onclick = () => {
      st = run.st;
      round = run.round;
      total = run.total;
      startRound();
    };
  }
  const start = node(sheet, 'button', 'New run', run ? '' : 'go');
  if (run)
    confirmButton(start, 'Click again to abandon the current run', newRun);
  else start.onclick = newRun;
  node(sheet, 'button', `Save slot ${slot}`).onclick = savesScreen;
  node(sheet, 'button', 'Settings').onclick = settingsScreen;
}
function savesScreen() {
  const sheet = openMenu();
  node(sheet, 'h2', 'Save slots');
  const grid = node(sheet, 'div', '', 'grid');
  for (const n of [1, 2, 3]) {
    const d = read('slot' + n);
    card(
      grid,
      `Slot ${n}`,
      d ? `Best run ${d.best} · ${d.bank} points` : 'Empty',
      n === slot ? 'Selected' : '',
      () => {
        loadSlot(n);
        write('lastSlot', n);
        home();
      },
    );
  }
  confirmButton(
    node(sheet, 'button', `Delete slot ${slot}`),
    'Click again to delete this save',
    () => {
      try {
        localStorage.removeItem('slot' + slot);
      } catch (e) {}
      loadSlot(slot);
      savesScreen();
    },
  );
  node(sheet, 'button', 'Back', 'go').onclick = home;
}
function settingsScreen() {
  const sheet = openMenu();
  node(sheet, 'h2', 'Settings');
  const option = (label, change) => {
    node(sheet, 'button', label).onclick = () => {
      change();
      write('settings', settings);
      applySettings();
      settingsScreen();
    };
  };
  option(
    `Instructions: ${settings.help ? 'shown' : 'hidden'}`,
    () => (settings.help = !settings.help),
  );
  option(
    `Score pop-ups: ${settings.points ? 'on' : 'off'}`,
    () => (settings.points = !settings.points),
  );
  option(
    `Menu circles: ${settings.backdrop ? 'on' : 'off'}`,
    () => (settings.backdrop = !settings.backdrop),
  );
  const themes = ['auto', 'light', 'dark'];
  option(
    `Theme: ${settings.theme}`,
    () => (settings.theme = themes[(themes.indexOf(settings.theme) + 1) % 3]),
  );
  node(sheet, 'button', 'Back', 'go').onclick = home;
}

// Move a save from the old single-save format into slot 1
if (!read('slot1') && read('best') !== null) {
  write('slot1', {
    best: read('best') || 0,
    bank: read('bank2') || 0,
    extra: read('extra2') || 0,
    psize: read('psize') || 0,
    pspeed: read('pspeed') || 0,
    pmult: read('pmult') || 0,
    unlocked: read('unlocks') || [],
    run: null,
  });
}
settings = { ...settings, ...read('settings') };
applySettings();
loadSlot(read('lastSlot') || 1);
confirmButton(
  document.getElementById('reset'),
  'Tap again to erase this save',
  () => {
    best = bank = extra = psize = pspeed = pmult = gems = 0;
    unlocked = [];
    run = null;
    save();
    newRun();
  },
);
document.getElementById('home').onclick = home;
home();
requestAnimationFrame(loop);
