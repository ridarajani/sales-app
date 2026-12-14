// The office website: the dashboard, reports and lists on a computer, signed in with the phone and PIN.
// Plain JavaScript, no build step. Everything is drawn with DOM calls, never from HTML strings.

const TOKEN_KEY = 'office.token';
const ROLE_LABELS = {
  admin: 'Admin',
  management: 'Management',
  sales_manager: 'Sales manager',
  salesman: 'Salesman',
  warehouse: 'Warehouse',
  driver: 'Driver',
  cashier: 'Cashier',
  accounts: 'Accounts',
};
const CHANNEL_LABELS = {
  supermarket: 'Supermarket',
  wholesaler: 'Wholesaler',
  minibus: 'Minibus or local market',
  upcountry: 'Upcountry',
};
const STAFF_VIEWERS = ['admin', 'management', 'sales_manager'];
const OUTBOX_VIEWERS = ['admin', 'management'];
// What each list import is for, in the order to do them before going live. Same roles as the server.
const IMPORTS = [
  { kind: 'customers', title: 'Customers', sub: 'Every shop and supermarket, with its companies and payment terms.', roles: ['admin', 'accounts'] },
  { kind: 'products', title: 'Products', sub: 'Every pack size, with its code and pieces per carton.', roles: ['admin', 'accounts'] },
  { kind: 'opening-balances', title: 'Opening balances', sub: 'What each customer owed on the day you start. Import the customers first.', roles: ['admin', 'accounts'] },
  { kind: 'stock', title: 'Opening stock', sub: 'What is in the warehouse on the day you start. Import the products first.', roles: ['admin', 'warehouse'] },
];
const myImports = () => IMPORTS.filter((i) => i.roles.includes(state.me.role));

const state = { token: null, me: null, companies: [], catalogue: null, customers: null, products: null };

// ---- Small helpers ----

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}
const svg = (tag, attrs = {}, ...children) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) el.append(c instanceof Node ? c : String(c));
  return el;
};
// A small outline icon. Each entry is a list of SVG path strings on a 24 x 24 grid.
const ICONS = {
  download: ['M12 4v11', 'M7 10l5 5 5-5', 'M5 20h14'],
  upload: ['M12 16V5', 'M7 10l5-5 5 5', 'M5 20h14'],
  file: ['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z', 'M14 3v5h5', 'M9 13l2 2 4-4'],
  check: ['M5 12l5 5 9-10'],
  alert: ['M12 8v5', 'M12 16.5v.5', 'M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'],
  home: ['M4 11l8-7 8 7', 'M6 9.5V20h12V9.5', 'M10 20v-5h4v5'],
  bell: ['M6 16V11a6 6 0 0 1 12 0v5l2 2H4z', 'M10 20a2 2 0 0 0 4 0'],
  search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M20 20l-4-4'],
  chart: ['M4 20h16', 'M7 16v-5', 'M12 16V6', 'M17 16v-8'],
  store: ['M4 9l1.5-5h13L20 9', 'M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0', 'M5 11v9h14v-9', 'M10 20v-5h4v5'],
  box: ['M12 3l8 4.5v9L12 21l-8-4.5v-9z', 'M4 7.5l8 4.5 8-4.5', 'M12 12v9'],
  truck: ['M3 6h11v10H3z', 'M14 10h4l3 3v3h-7', 'M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', 'M17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
  users: ['M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M2 21v-1a6 6 0 0 1 12 0v1', 'M16 3.5a4 4 0 0 1 0 7', 'M22 21v-1a6 6 0 0 0-4-5.6'],
  inbox: ['M3 13l3-8h12l3 8', 'M3 13v6h18v-6', 'M3 13h5l1 3h6l1-3h5'],
  logout: ['M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3', 'M10 17l-5-5 5-5', 'M5 12h11'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  back: ['M15 5l-7 7 7 7'],
  arrow: ['M9 5l7 7-7 7'],
  money: ['M3 7h18v10H3z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M6 10v4', 'M18 10v4'],
};
const icon = (name) =>
  svg('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, ...ICONS[name].map((d) => svg('path', { d })));
const initials = (name) =>
  String(name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?';
const avatar = (name) => h('span', { class: 'avatar', 'aria-hidden': 'true' }, initials(name));
// A page title, with an optional round back button and a line under it.
const pageHead = ({ title, sub, back, side }) =>
  h(
    'div',
    { class: 'head' },
    h(
      'div',
      { class: 'head-main' },
      back ? h('a', { class: 'back', href: back[0], 'aria-label': `Back to ${back[1]}`, title: `Back to ${back[1]}` }, icon('back')) : null,
      h('div', {}, h('h1', {}, title), sub ? h('div', { class: 'muted' }, sub) : null),
    ),
    side ?? null,
  );
const searchBox = (input) => h('div', { class: 'searchbox' }, icon('search'), input);

const money = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
const dateText = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
const phoneText = (p) => (p && /^0\d{9}$/.test(p) ? `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : p || '');
const companyName = (code) => state.companies.find((c) => c.code === code)?.name ?? code;

class ApiError extends Error {}

async function api(path, { method = 'GET', body, raw = false } = {}) {
  const headers = {};
  if (state.token) headers.authorization = `Bearer ${state.token}`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  let res;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('The server cannot be reached. Please check the internet and try again.');
  }
  if (res.status === 401 && state.token) {
    signedOut();
    throw new ApiError('Please sign in again.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(data.message || 'Something went wrong. Please try again.');
  }
  return raw ? res : res.json();
}

function signedOut() {
  state.token = null;
  state.me = null;
  state.catalogue = state.customers = state.products = null;
  state.topSearch = null;
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {}
  render();
}

// ---- Sign in ----

function signInPage(root) {
  const phone = h('input', { id: 'phone', type: 'tel', autocomplete: 'username', placeholder: '0991 234 567', required: true });
  const pin = h('input', { id: 'pin', type: 'password', inputmode: 'numeric', autocomplete: 'current-password', maxlength: '4', required: true });
  const error = h('p', { class: 'error', role: 'alert' });
  const button = h('button', { class: 'primary', type: 'submit' }, 'Sign in');
  const form = h(
    'form',
    { class: 'signin' },
    h('div', { class: 'brand-mark big', 'aria-hidden': 'true' }, 'S'),
    h('h1', {}, 'Sales Office'),
    h('p', { class: 'muted' }, 'Sign in with your phone number and PIN.'),
    h('label', { for: 'phone' }, 'Phone number'),
    phone,
    h('label', { for: 'pin' }, 'PIN'),
    pin,
    error,
    button,
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    button.disabled = true;
    try {
      const r = await api('/auth/login', { method: 'POST', body: { phone: phone.value, pin: pin.value } });
      state.token = r.token;
      state.me = r.user;
      try {
        localStorage.setItem(TOKEN_KEY, r.token);
      } catch {}
      render();
    } catch (err) {
      error.textContent = err.message;
      pin.value = '';
      pin.focus();
    } finally {
      button.disabled = false;
    }
  });
  root.replaceChildren(h('div', { class: 'signin-page' }, form));
  phone.focus();
}

// ---- Layout ----

// The menu, in sections. Each link: address, words, icon.
function navSections() {
  const overview = [['#/', 'Dashboard', 'home'], ['#/alerts', 'Alerts', 'bell']];
  if (state.catalogue?.groups.length) overview.push(['#/reports', 'Reports', 'chart']);
  const lists = [['#/customers', 'Customers', 'store'], ['#/products', 'Products', 'box'], ['#/vehicles', 'Vehicles', 'truck']];
  if (STAFF_VIEWERS.includes(state.me.role)) lists.push(['#/staff', 'Staff', 'users']);
  const tools = [];
  if (OUTBOX_VIEWERS.includes(state.me.role)) tools.push(['#/unread-sales', 'Unread trip sales', 'inbox']);
  if (myImports().length) tools.push(['#/import', 'Import from Excel', 'upload']);
  return [
    ['Overview', overview],
    ['Lists', lists],
    ['Tools', tools],
  ].filter(([, links]) => links.length);
}

function shell(root, active, content) {
  const signOut = h('button', { class: 'icon-button', type: 'button', title: 'Sign out', 'aria-label': 'Sign out' }, icon('logout'));
  signOut.addEventListener('click', async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    signedOut();
  });
  const brand = h('div', { class: 'brand' }, h('span', { class: 'brand-mark', 'aria-hidden': 'true' }, 'S'), h('span', {}, 'Sales Office'));
  const nav = h(
    'nav',
    { class: 'side', 'aria-label': 'Menu' },
    brand,
    navSections().map(([title, links]) =>
      h(
        'div',
        { class: 'nav-section' },
        h('div', { class: 'nav-title' }, title),
        links.map(([href, text, ic]) => h('a', { href, class: active === href ? 'on' : null, 'aria-current': active === href ? 'page' : null }, icon(ic), h('span', {}, text))),
      ),
    ),
    h(
      'div',
      { class: 'me' },
      avatar(state.me.name),
      h('div', { class: 'me-text' }, h('div', { class: 'name' }, state.me.name), h('span', { class: 'pill' }, ROLE_LABELS[state.me.role] ?? state.me.role)),
      signOut,
    ),
  );
  // On a narrow screen the menu slides in from the left.
  const app = h('div', { class: 'shell' });
  const menu = h('button', { class: 'icon-button', type: 'button', 'aria-label': 'Open the menu' }, icon('menu'));
  menu.addEventListener('click', () => app.classList.toggle('menu-open'));
  const scrim = h('div', { class: 'scrim', 'aria-hidden': 'true' });
  scrim.addEventListener('click', () => app.classList.remove('menu-open'));
  nav.addEventListener('click', (e) => {
    if (e.target.closest('a')) app.classList.remove('menu-open');
  });
  // One search box at the top of every page. Typing on another page opens the search page.
  const onSearch = location.hash.startsWith('#/search');
  const find = h('input', {
    type: 'search',
    id: 'top-search',
    placeholder: 'Search shops, orders, invoices, products…',
    'aria-label': 'Search everything',
    autocomplete: 'off',
    value: onSearch ? new URLSearchParams(location.hash.split('?')[1] ?? '').get('q') ?? '' : '',
  });
  if (!onSearch) {
    find.addEventListener('input', () => {
      if (find.value.trim()) location.hash = `#/search?${new URLSearchParams({ q: find.value })}`;
    });
  }
  find.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') find.blur();
  });
  state.topSearch = find;
  const top = h(
    'header',
    { class: 'topbar' },
    menu,
    h('div', { class: 'brand' }, h('span', { class: 'brand-mark', 'aria-hidden': 'true' }, 'S')),
    h('div', { class: 'searchbox top' }, icon('search'), find, h('kbd', { class: 'hint', 'aria-hidden': 'true' }, '/')),
    h('span', { class: 'top-avatar' }, avatar(state.me.name)),
  );
  app.append(nav, scrim, h('div', { class: 'content' }, top, h('main', {}, content)));
  root.replaceChildren(app);
}

// ---- Dashboard ----

async function dashboardPage(main) {
  const [d, a] = await Promise.all([api('/dashboard'), api('/alerts')]);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  main.append(pageHead({ title: `${greeting}, ${state.me.name.split(' ')[0]}`, sub: today }));
  const urgent = a.alerts.filter((x) => x.severity !== 'info');
  if (urgent.length) {
    main.append(
      h('div', { class: 'alerts' }, urgent.slice(0, 3).map(alertCard)),
    );
    if (urgent.length > 3) main.append(h('p', {}, h('a', { href: '#/alerts' }, `See all ${money(a.alerts.length)} alerts`)));
  }
  if (d.tiles.length === 0) main.append(h('p', { class: 'muted' }, 'There is nothing here for your job yet.'));
  main.append(
    h(
      'div',
      { class: 'tiles' },
      d.tiles.map((t, i) =>
        h(
          'a',
          { class: i === 0 ? 'tile first' : 'tile', href: `#/report/${t.report}?${new URLSearchParams({ from: t.from, to: t.to })}` },
          h('div', { class: 'tile-top' }, h('span', { class: 'chip' }, icon(t.kind === 'money' ? 'money' : 'chart')), h('div', { class: 'title' }, t.title)),
          h('div', { class: 'value' }, t.kind === 'money' ? [h('span', { class: 'unit' }, 'MWK '), money(t.value)] : money(t.value)),
        ),
      ),
    ),
  );
  if (d.salesByDay?.length) main.append(h('h2', {}, 'Sales this month, before VAT'), chart(d.salesByDay));
}

// One bar for each day of the month so far; days without sales are empty.
function chart(sold) {
  const today = new Date(Date.now() + 2 * 3_600_000).toISOString().slice(0, 10);
  const days = [];
  for (let d = 1; d <= Number(today.slice(8)); d++) {
    const day = `${today.slice(0, 8)}${String(d).padStart(2, '0')}`;
    days.push({ day, subtotal: sold.find((s) => s.day === day)?.subtotal ?? 0 });
  }
  const W = 720;
  const H = 220;
  const pad = { l: 8, r: 8, t: 10, b: 24 };
  const max = Math.max(...days.map((d) => d.subtotal), 1);
  const slot = (W - pad.l - pad.r) / days.length;
  const bars = days.map((d, i) => {
    const height = ((H - pad.t - pad.b) * d.subtotal) / max;
    const x = pad.l + i * slot + slot * 0.15;
    return svg(
      'g',
      {},
      svg('rect', { class: 'bar', x, y: H - pad.b - height, width: slot * 0.7, height: Math.max(height, 1), rx: 3 }, svg('title', {}, `${dateText(d.day)}: MWK ${money(d.subtotal)}`)),
      i === 0 || (i + 1) % 5 === 0 ? svg('text', { x: x + slot * 0.35, y: H - 8, 'text-anchor': 'middle' }, String(i + 1)) : '',
    );
  });
  return h(
    'div',
    { class: 'chart' },
    svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Sales for each day this month' }, svg('line', { x1: pad.l, x2: W - pad.r, y1: H - pad.b, y2: H - pad.b }), ...bars),
  );
}

// ---- Reports ----

async function catalogue() {
  if (!state.catalogue) state.catalogue = await api('/reports');
  return state.catalogue;
}

// Each report section's icon on the Reports page.
const GROUP_ICONS = { sales: 'chart', orders: 'file', delivery: 'truck', invoices: 'money', receivables: 'store', cash: 'money', stock: 'box', trips: 'truck', control: 'check' };

// Reports whose words contain the text, for the search at the top.
function findReports(cat, text) {
  const q = text.trim().toLowerCase();
  return cat.groups.flatMap((g) => g.reports.filter((r) => r.title.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)).map((r) => ({ ...r, group: g })));
}

const reportRow = (r, g) =>
  h(
    'a',
    { class: 'report-row', href: `#/report/${r.key}` },
    h('span', { class: 'chip' }, icon(GROUP_ICONS[g.key] ?? 'chart')),
    h('div', { class: 'card-text' }, h('div', { class: 'title' }, r.title), h('div', { class: 'sub' }, r.description)),
    icon('arrow'),
  );

async function reportsPage(main) {
  const cat = await catalogue();
  const total = cat.groups.reduce((n, g) => n + g.reports.length, 0);
  // Shortcuts to each section; the page scrolls to it.
  const jump = h(
    'div',
    { class: 'jump', role: 'navigation', 'aria-label': 'Report sections' },
    cat.groups.map((g) =>
      h(
        'button',
        {
          type: 'button',
          class: 'jump-chip',
          onclick: () => document.getElementById(`group-${g.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        },
        icon(GROUP_ICONS[g.key] ?? 'chart'),
        g.title,
        h('span', { class: 'count' }, g.reports.length),
      ),
    ),
  );
  const sections = cat.groups.map((g) =>
    h(
      'section',
      { class: 'report-group', id: `group-${g.key}` },
      h('div', { class: 'group-head' }, h('h2', {}, g.title), h('span', { class: 'muted' }, g.reports.length === 1 ? '1 report' : `${g.reports.length} reports`)),
      h('div', { class: 'report-list' }, g.reports.map((r) => reportRow(r, g))),
    ),
  );
  main.append(
    pageHead({ title: 'Reports', sub: `${total} reports. Open one to see it, or save it as Excel or PDF. To find one, type its name in the search at the top.` }),
    jump,
    ...sections,
  );
}

async function pickLists(filters) {
  if (filters.includes('customer') && !state.customers) state.customers = await api('/customers?includeInactive=true');
  if (filters.includes('product') && !state.products) state.products = await api('/products?includeInactive=true');
}

function select(id, options, value, blank) {
  return h(
    'select',
    { id },
    blank != null ? h('option', { value: '' }, blank) : null,
    options.map(([v, text]) => h('option', { value: String(v), selected: String(v) === String(value ?? '') ? true : null }, text)),
  );
}

// Quick date choices, in Malawi time (UTC+2).
function quickRanges() {
  const day = (d) => d.toISOString().slice(0, 10);
  const now = new Date(Date.now() + 2 * 3_600_000);
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const monday = new Date(now);
  monday.setUTCDate(now.getUTCDate() - ((now.getUTCDay() + 6) % 7));
  return [
    ['Today', day(now), day(now)],
    ['This week', day(monday), day(now)],
    ['This month', day(new Date(Date.UTC(y, m, 1))), day(now)],
    ['Last month', day(new Date(Date.UTC(y, m - 1, 1))), day(new Date(Date.UTC(y, m, 0)))],
    ['This year', `${y}-01-01`, day(now)],
  ];
}

async function reportPage(main, key, params) {
  const cat = await catalogue();
  const meta = cat.groups.flatMap((g) => g.reports).find((r) => r.key === key);
  if (!meta) {
    main.append(h('h1', {}, 'Report'), h('p', { class: 'error' }, 'This report is not open to you.'));
    return;
  }
  await pickLists(meta.filters);
  const uses = (f) => meta.filters.includes(f);
  // A filter that must be picked has no "all" choice.
  const blank = (f, all) => (meta.required.includes(f) ? 'Pick one' : all);
  const fields = {};
  const field = (name, label, input) => {
    fields[name] = input;
    return h('div', {}, h('label', { for: input.id }, label), input);
  };
  const grid = h(
    'div',
    { class: 'filters' },
    uses('dates') && field('from', 'From', h('input', { id: 'from', type: 'date', value: params.get('from') ?? '' })),
    uses('dates') && field('to', 'To', h('input', { id: 'to', type: 'date', value: params.get('to') ?? '' })),
    uses('company') && field('company', 'Company', select('company', state.me.companies.map((c) => [c, companyName(c)]), params.get('company'), blank('company', 'All my companies'))),
    uses('person') && field('person', meta.personLabel, select('person', cat.people.map((p) => [p.id, `${p.name} (${ROLE_LABELS[p.role] ?? p.role})`]), params.get('person'), 'Everyone')),
    uses('customer') && field('customer', 'Customer', select('customer', state.customers.map((c) => [c.id, c.name]), params.get('customer'), blank('customer', 'All customers'))),
    uses('channel') && field('channel', 'Channel', select('channel', Object.entries(CHANNEL_LABELS), params.get('channel'), 'All channels')),
    uses('product') && field('product', 'Product', select('product', state.products.map((p) => [p.id, `${p.code} · ${p.brand} ${p.name} ${p.packSize}`]), params.get('product'), 'All products')),
  );
  const query = () => {
    const q = new URLSearchParams();
    for (const [k, input] of Object.entries(fields)) if (input.value) q.set(k, input.value);
    return q;
  };
  const error = h('p', { class: 'error', role: 'alert' });
  const picked = h('p', { class: 'picked' });
  const result = h('div');
  const show = h('button', { class: 'primary', type: 'submit' }, 'Show');
  const download = (format) =>
    h(
      'button',
      {
        type: 'button',
        onclick: async (e) => {
          const button = e.currentTarget;
          button.disabled = true;
          error.textContent = '';
          try {
            const q = query();
            q.set('format', format);
            const res = await api(`/reports/${key}?${q}`, { raw: true });
            const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `${meta.title}.${format}`;
            const url = URL.createObjectURL(await res.blob());
            const a = h('a', { href: url, download: name });
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 60_000);
          } catch (err) {
            error.textContent = err.message;
          } finally {
            button.disabled = false;
          }
        },
      },
      icon('download'),
      format === 'xlsx' ? 'Save as Excel' : 'Save as PDF',
    );

  const run = async () => {
    error.textContent = '';
    for (const r of meta.required) {
      if (!fields[r]?.value) {
        error.textContent = `Please pick the ${r}.`;
        result.replaceChildren();
        return;
      }
    }
    show.disabled = true;
    try {
      const q = query();
      history.replaceState(null, '', `#/report/${key}${q.size ? `?${q}` : ''}`);
      const r = await api(`/reports/${key}?${q}`);
      if (fields.from && !fields.from.value && r.from > '2000-01-01') fields.from.value = r.from;
      if (fields.to && !fields.to.value) fields.to.value = r.to;
      picked.textContent = r.picked;
      markQuick();
      result.replaceChildren(totalsRow(r), table(r));
    } catch (err) {
      error.textContent = err.message;
    } finally {
      show.disabled = false;
    }
  };
  const quick = uses('dates')
    ? h(
        'div',
        { class: 'quick', role: 'group', 'aria-label': 'Quick dates' },
        quickRanges().map(([text, from, to]) =>
          h('button', { type: 'button', 'data-from': from, 'data-to': to, onclick: () => ((fields.from.value = from), (fields.to.value = to), run()) }, text),
        ),
      )
    : null;
  // The quick date that matches the dates picked is shown as chosen.
  const markQuick = () => {
    if (!quick) return;
    for (const b of quick.children) b.classList.toggle('on', b.dataset.from === fields.from.value && b.dataset.to === fields.to.value);
  };
  const form = h('form', { class: 'card filters-card' }, quick, grid, h('div', { class: 'actions' }, show));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run();
  });
  main.append(
    pageHead({ title: meta.title, sub: meta.description, back: ['#/reports', 'Reports'], side: h('div', { class: 'head-actions' }, download('xlsx'), download('pdf')) }),
    form,
    error,
    picked,
    result,
  );
  if (meta.required.every((r) => fields[r]?.value)) await run();
}

const isNum = (c) => c.kind === 'money' || c.kind === 'int' || c.kind === 'percent' || c.kind === 'qty';
function cell(c, v) {
  if (v == null || v === '') return '';
  if (c.kind === 'money' || c.kind === 'int') return money(v);
  if (c.kind === 'percent') return `${v}%`;
  if (c.kind === 'date') return dateText(String(v));
  return String(v);
}

// The report's main totals as large figures above the table.
function totalsRow(r) {
  const has = (kind) => r.columns.filter((c) => c.kind === kind && c.key in r.totals);
  // Money first, so the burgundy tile is an amount, not a count.
  const cols = [...has('money'), ...has('int')].slice(0, 4);
  if (r.rows.length === 0 || cols.length === 0) return '';
  return h(
    'div',
    { class: 'totals' },
    cols.map((c) => h('div', { class: 'total' }, h('div', { class: 'label' }, c.title), h('div', { class: 'value' }, c.kind === 'money' ? `MWK ${money(r.totals[c.key])}` : money(r.totals[c.key])))),
  );
}

function table(r) {
  if (r.rows.length === 0) return h('div', { class: 'table-wrap' }, h('div', { class: 'empty' }, 'Nothing for what was picked.'));
  const hasTotals = Object.keys(r.totals).length > 0;
  return h(
    'div',
    {},
    h(
      'div',
      { class: 'table-wrap' },
      h(
        'table',
        {},
        h('thead', {}, h('tr', {}, r.columns.map((c) => h('th', { class: isNum(c) ? 'num' : null, scope: 'col' }, c.title)))),
        h(
          'tbody',
          {},
          r.rows.map((row) =>
            h(
              'tr',
              {},
              r.columns.map((c) => h('td', { class: isNum(c) ? 'num' : c.key === 'details' || c.key === 'what' ? 'wrap' : null }, cell(c, row[c.key]))),
            ),
          ),
        ),
        hasTotals &&
          h(
            'tfoot',
            {},
            h(
              'tr',
              {},
              r.columns.map((c, i) => h('td', { class: isNum(c) ? 'num' : null }, c.key in r.totals ? cell(c, r.totals[c.key]) : i === 0 ? 'Total' : '')),
            ),
          ),
      ),
    ),
    h('p', { class: 'muted' }, r.rows.length === 1 ? '1 row.' : `${money(r.rows.length)} rows.`, r.truncated ? ' Only the first rows are shown. Pick fewer dates to see the rest.' : ''),
  );
}

// ---- Alerts ----

// Where an alert opens on the website: its report, or the unread trip sales page.
function alertLink(a) {
  if (a.screen === 'outboxProblem' && a.id && OUTBOX_VIEWERS.includes(state.me.role)) return `#/unread-sales/${a.id}`;
  if (a.screen === 'customer' && a.id && a.report === 'invoices-overdue') return `#/report/invoices-overdue?${new URLSearchParams({ customer: a.id })}`;
  if (a.report && state.catalogue?.groups.some((g) => g.reports.some((r) => r.key === a.report))) return `#/report/${a.report}`;
  return null;
}

function alertCard(a) {
  const link = alertLink(a);
  return h(
    'div',
    { class: `alert ${a.severity}` },
    h('span', { class: 'alert-icon' }, icon(a.severity === 'info' ? 'bell' : 'alert')),
    h('div', { class: 'grow' }, h('div', { class: 'title' }, a.title), h('div', { class: 'sub' }, a.detail)),
    link ? h('a', { class: 'button', href: link }, 'Open') : null,
  );
}

async function alertsPage(main) {
  const { alerts } = await api('/alerts');
  main.append(
    pageHead({ title: 'Alerts', sub: 'Things that need attention for the companies you can see.' }),
    alerts.length ? h('div', { class: 'alerts' }, alerts.map(alertCard)) : emptyState('check', 'No alerts', 'All is in order.'),
  );
}

// ---- Search ----

// Where each kind of search result opens, and its icon.
const SEARCH_ICONS = { customers: 'store', orders: 'file', invoices: 'money', loadingPlans: 'truck', trips: 'truck', returns: 'back', products: 'box', staff: 'users' };
const SEARCH_EXAMPLES = ['Report name', 'Shop name', 'Phone number', 'Order number', 'Invoice number', 'Vehicle plate', 'Product code'];

async function searchPage(main) {
  const cat = await catalogue();
  const canLedger = cat.groups.some((g) => g.reports.some((r) => r.key === 'customer-ledger'));
  const box = state.topSearch;
  const error = h('p', { class: 'error', role: 'alert' });
  const body = h('div', { 'aria-live': 'polite' });
  let timer;
  let asked = 0;
  const intro = () =>
    h(
      'div',
      { class: 'search-intro' },
      h('span', { class: 'empty-icon' }, icon('search')),
      h('div', { class: 'title' }, 'Search everything'),
      h('div', { class: 'muted' }, 'Type at least 2 letters in the search box at the top. You can look for:'),
      h('div', { class: 'examples' }, SEARCH_EXAMPLES.map((t) => h('span', { class: 'example' }, t))),
    );
  const draw = async () => {
    const text = box.value.trim();
    history.replaceState(null, '', `#/search${text ? `?${new URLSearchParams({ q: text })}` : ''}`);
    error.textContent = '';
    if (text.length < 2) return body.replaceChildren(intro());
    const mine = ++asked;
    body.classList.add('busy');
    try {
      const r = await api(`/search?${new URLSearchParams({ q: text })}`);
      if (mine !== asked) return;
      // Reports whose name matches come first, so the one search box also finds reports.
      const reports = findReports(cat, text);
      const total = r.groups.reduce((n, g) => n + g.count, 0) + reports.length;
      const reportGroup = reports.length
        ? h(
            'section',
            { class: 'result-group' },
            h('div', { class: 'result-head' }, h('span', { class: 'chip' }, icon('chart')), h('span', { class: 'result-title' }, 'Reports'), h('span', { class: 'pill' }, money(reports.length))),
            h('div', { class: 'result-list' }, reports.map((rep) => reportRow(rep, rep.group))),
          )
        : null;
      body.replaceChildren(
        ...(total === 0
          ? [emptyState('search', `Nothing found for “${text}”`, 'Check the spelling, or try fewer letters.')]
          : [
              h('p', { class: 'muted result-count' }, `${money(total)} ${total === 1 ? 'result' : 'results'} for “${text}”`),
              reportGroup,
              ...r.groups.map((g) =>
                h(
                  'section',
                  { class: 'result-group' },
                  h(
                    'div',
                    { class: 'result-head' },
                    h('span', { class: 'chip' }, icon(SEARCH_ICONS[g.key] ?? 'search')),
                    h('span', { class: 'result-title' }, g.title),
                    h('span', { class: 'pill' }, g.count > g.items.length ? `${g.items.length} of ${money(g.count)}` : money(g.count)),
                  ),
                  h(
                    'div',
                    { class: 'result-list' },
                    g.items.map((it) => {
                      const href = g.key === 'customers' && canLedger ? `#/report/customer-ledger?${new URLSearchParams({ customer: it.id })}` : null;
                      return h(
                        href ? 'a' : 'div',
                        { class: 'result', ...(href ? { href } : {}) },
                        g.key === 'customers' || g.key === 'staff' ? avatar(it.title) : null,
                        h('div', { class: 'card-text' }, h('div', { class: 'title' }, it.title), h('div', { class: 'sub' }, it.detail)),
                        href ? h('span', { class: 'result-go' }, 'Ledger', icon('arrow')) : null,
                      );
                    }),
                  ),
                ),
              ),
            ]),
      );
    } catch (err) {
      error.textContent = err.message;
    } finally {
      if (mine === asked) body.classList.remove('busy');
    }
  };
  box.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(draw, 250);
  });
  main.append(pageHead({ title: 'Search', sub: 'Results update as you type.' }), error, body);
  setTimeout(() => {
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
  });
  return draw();
}

// ---- Unread trip sales ----
// Sales a phone saved on a trip and could not read back. Admin opens the file, enters anything missing and clears it.

async function unreadListPage(main) {
  const rows = await api('/outbox-problems');
  main.append(
    pageHead({ title: 'Unread trip sales', sub: 'Sales a phone saved on a trip but could not read back. The trip cannot close until Admin clears them.' }),
    rows.length === 0
      ? emptyState('check', 'Nothing here', 'Every phone could read its sales.')
      : h(
          'div',
          { class: 'table-wrap' },
          h(
            'table',
            {},
            h('thead', {}, h('tr', {}, ['Sent', 'Trip', 'Route', 'Leader', 'State', ''].map((t) => h('th', { scope: 'col' }, t)))),
            h(
              'tbody',
              {},
              rows.map((p) =>
                h(
                  'tr',
                  {},
                  h('td', {}, dateText(p.reportedAt)),
                  h('td', {}, p.tripNumber),
                  h('td', { class: 'wrap' }, p.route),
                  h('td', {}, p.leaderName),
                  h('td', {}, p.cleared ? h('span', { class: 'pill on' }, 'Cleared') : h('span', { class: 'pill off' }, 'To check')),
                  h('td', {}, h('a', { href: `#/unread-sales/${p.id}` }, 'Open')),
                ),
              ),
            ),
          ),
        ),
  );
}

async function unreadPage(main, id) {
  const p = await api(`/outbox-problems/${id}`);
  const error = h('p', { class: 'error', role: 'alert' });
  const download = h('button', {}, icon('download'), 'Download the file');
  download.addEventListener('click', async () => {
    error.textContent = '';
    try {
      const res = await api(`/outbox-problems/${id}/file`, { raw: true });
      const url = URL.createObjectURL(await res.blob());
      const a = h('a', { href: url, download: `${p.tripNumber}-unread-sales-${id}.json` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      error.textContent = err.message;
    }
  });
  const facts = [
    ['Trip', `${p.tripNumber} · ${p.route}`],
    ['Leader', p.leaderName],
    ['Sent by', `${p.reportedBy} on ${dateText(p.reportedAt)}`],
    ['File', `${p.fileName || 'No name'} · ${money(Math.ceil(p.fileSize / 1024))} KB`],
    p.note ? ['Note from the phone', p.note] : null,
    p.cleared ? ['Cleared', `${p.clearedBy} on ${dateText(p.clearedAt)}: ${p.clearNote}`] : null,
  ].filter(Boolean);
  main.append(
    pageHead({ title: `Unread sales on trip ${p.tripNumber}`, back: ['#/unread-sales', 'Unread trip sales'] }),
    h('div', { class: 'card' }, facts.map(([k, v]) => h('div', { class: 'fact' }, h('label', {}, k), h('div', {}, v)))),
    h('div', { class: 'actions' }, download),
    error,
  );
  if (p.canClear) {
    const note = h('input', { id: 'clear-note', placeholder: 'For example: entered the 2 missing sales by hand' });
    const button = h('button', { class: 'primary', type: 'submit' }, 'Clear');
    const form = h('form', { class: 'card' }, h('label', { for: 'clear-note' }, 'What did you do about these sales?'), note, h('div', { class: 'actions' }, button));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      error.textContent = '';
      button.disabled = true;
      try {
        await api(`/outbox-problems/${id}/clear`, { method: 'POST', body: { note: note.value } });
        render();
      } catch (err) {
        error.textContent = err.message;
        button.disabled = false;
      }
    });
    main.append(h('p', { class: 'muted' }, 'Look at the file, enter any sale that is missing, then clear it so the trip can close.'), form);
  }
}

// ---- Lists ----

function listPage(main, title, { load, columns, searchable = true, sub }) {
  const search = h('input', { class: 'search', type: 'search', placeholder: `Find ${title.toLowerCase()}`, 'aria-label': `Find ${title.toLowerCase()}` });
  const error = h('p', { class: 'error', role: 'alert' });
  const body = h('div');
  let timer;
  const draw = async () => {
    try {
      const rows = await load(search.value.trim());
      body.replaceChildren(
        rows.length === 0
          ? emptyState('search', 'Nothing found', search.value ? 'Try fewer letters.' : null)
          : h(
              'div',
              { class: 'table-wrap' },
              h(
                'table',
                {},
                h('thead', {}, h('tr', {}, columns.map(([t]) => h('th', { scope: 'col' }, t)))),
                h('tbody', {}, rows.map((row) => h('tr', {}, columns.map(([, f]) => h('td', {}, f(row)))))),
              ),
            ),
        h('p', { class: 'muted' }, `${money(rows.length)} found.`),
      );
    } catch (err) {
      error.textContent = err.message;
    }
  };
  search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(draw, 250);
  });
  main.append(pageHead({ title, sub, side: searchable ? searchBox(search) : null }), error, body);
  return draw();
}

const person = (name, ...extra) => h('span', { class: 'person' }, avatar(name), h('span', {}, name), extra);
const emptyState = (ic, title, sub) => h('div', { class: 'empty' }, h('span', { class: 'empty-icon' }, icon(ic)), h('div', { class: 'title' }, title), sub ? h('div', { class: 'muted' }, sub) : null);
const onOff = (active) => (active ? null : h('span', { class: 'pill off' }, 'Off'));
const q = (path, search, extra = '') => `${path}?${new URLSearchParams({ ...(search ? { q: search } : {}), ...Object.fromEntries(new URLSearchParams(extra)) })}`;

async function customersPage(main) {
  const cat = await catalogue();
  const canLedger = cat.groups.some((g) => g.reports.some((r) => r.key === 'customer-ledger'));
  return listPage(main, 'Customers', {
    sub: 'Every shop and supermarket you sell to.',
    load: (s) => api(q('/customers', s, 'includeInactive=true')),
    columns: [
      ['Name', (c) => person(c.name, onOff(c.active))],
      ['Channel', (c) => CHANNEL_LABELS[c.channel] ?? c.channel],
      ['Area', (c) => c.city || c.area],
      ['Phone', (c) => phoneText(c.phone)],
      [
        'Companies',
        (c) =>
          c.companies.map((co, i) => [
            i ? h('br') : null,
            `${co.code} · ${co.paymentTermsDays ? `${co.paymentTermsDays} days` : 'cash'}`,
            co.creditLimit != null ? ` · limit MWK ${money(co.creditLimit)}` : '',
            canLedger ? [' · ', h('a', { href: `#/report/customer-ledger?${new URLSearchParams({ company: co.code, customer: c.id })}` }, 'Ledger')] : null,
          ]),
      ],
    ],
  });
}

function productsPage(main) {
  return listPage(main, 'Products', {
    sub: 'Every pack size, with its code.',
    load: (s) => api(q('/products', s, 'includeInactive=true')),
    columns: [
      ['Code', (p) => p.code],
      ['Product', (p) => [`${p.brand} ${p.name} ${p.packSize}`, ' ', onOff(p.active)]],
      ['Company', (p) => companyName(p.companyCode)],
      ['Pieces per carton', (p) => p.piecesPerCarton],
      ['VAT', (p) => (p.vatExempt ? 'Exempt' : '17.5%')],
      ['Low-stock level', (p) => (p.lowStockCartons != null ? `${p.lowStockCartons} ctn` : '')],
    ],
  });
}

function vehiclesPage(main) {
  return listPage(main, 'Vehicles', {
    sub: 'Trucks and vans, with their warehouse and usual driver.',
    searchable: false,
    load: () => api('/vehicles'),
    columns: [
      ['Plate', (v) => [v.plate, ' ', onOff(v.active), v.dormant ? h('span', { class: 'pill' }, 'Not mine') : null]],
      ['Description', (v) => v.description],
      ['Warehouse', (v) => (v.facilityCode ? `Facility ${v.facilityCode.slice(1)}` : 'Both')],
      ['Usual driver', (v) => v.defaultDriverName ?? ''],
    ],
  });
}

function staffPage(main) {
  return listPage(main, 'Staff', {
    sub: 'Everyone who uses the app.',
    load: async (s) => {
      const all = await api('/users');
      const t = s.toLowerCase();
      return all.filter((u) => !t || u.name.toLowerCase().includes(t) || u.phone.includes(t.replace(/\s/g, '')));
    },
    columns: [
      ['Name', (u) => person(u.name, onOff(u.active))],
      ['Job', (u) => h('span', { class: 'pill' }, ROLE_LABELS[u.role] ?? u.role)],
      ['Phone', (u) => phoneText(u.phone)],
      ['Companies', (u) => u.companies.map(companyName).join(', ')],
      ['Sales manager', (u) => [...new Set(u.managers.map((m) => m.managerName))].join(', ') || u.managerName || ''],
    ],
  });
}

// ---- Import from Excel ----

// Sends the chosen Excel file as it is, not as JSON.
async function sendFile(path, file) {
  let res;
  try {
    res = await fetch(path, { method: 'POST', headers: { authorization: `Bearer ${state.token}`, 'content-type': 'application/octet-stream' }, body: file });
  } catch {
    throw new ApiError('The server cannot be reached. Please check the internet and try again.');
  }
  if (res.status === 401) {
    signedOut();
    throw new ApiError('Please sign in again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok && !data.report) throw new ApiError(data.message || 'Something went wrong. Please try again.');
  return data;
}

const rowsText = (n) => `${money(n)} ${n === 1 ? 'row' : 'rows'}`;
const sizeText = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
const isExcel = (f) => /\.xlsx$/i.test(f.name);

function importPage(main, params) {
  const mine = myImports();
  const chosen = mine.find((i) => i.kind === params.get('kind')) ?? mine[0];
  const next = mine[mine.indexOf(chosen) + 1];
  const error = h('p', { class: 'error', role: 'alert' });
  const result = h('div', { class: 'import-result', 'aria-live': 'polite' });
  const file = h('input', { type: 'file', id: 'import-file', class: 'visually-hidden', accept: '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const checkButton = h('button', { class: 'primary wide', type: 'button', disabled: true }, 'Check the file');
  let picked = null;

  const template = h('button', { type: 'button' }, icon('download'), 'Download the template');
  template.addEventListener('click', async () => {
    error.textContent = '';
    template.disabled = true;
    try {
      const res = await api(`/import/${chosen.kind}/template`, { raw: true });
      const url = URL.createObjectURL(await res.blob());
      const a = h('a', { href: url, download: `${chosen.kind}-template.xlsx` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      error.textContent = err.message;
    } finally {
      template.disabled = false;
    }
  });

  // The drop area: click it or drop a file on it. It shows the chosen file once there is one.
  const drop = h('label', { for: 'import-file', class: 'drop' });
  const drawDrop = () => {
    if (picked) {
      drop.classList.add('has-file');
      drop.replaceChildren(
        h('span', { class: 'drop-icon' }, icon('file')),
        h('span', { class: 'drop-text' }, h('span', { class: 'drop-title' }, picked.name), h('span', { class: 'drop-sub' }, `${sizeText(picked.size)} · Click to choose a different file`)),
      );
    } else {
      drop.classList.remove('has-file');
      drop.replaceChildren(
        h('span', { class: 'drop-icon' }, icon('upload')),
        h('span', { class: 'drop-text' }, h('span', { class: 'drop-title' }, 'Choose the filled Excel file'), h('span', { class: 'drop-sub' }, 'Click here, or drag the file onto this box. Excel (.xlsx) only.')),
      );
    }
    checkButton.disabled = !picked;
  };
  const pick = (f) => {
    error.textContent = '';
    result.replaceChildren();
    if (f && !isExcel(f)) {
      picked = null;
      error.textContent = 'That is not an Excel file. Please choose the .xlsx file you filled in.';
    } else picked = f ?? null;
    drawDrop();
  };
  file.addEventListener('change', () => pick(file.files[0]));
  drop.addEventListener('dragover', (e) => {
    e.preventDefault();
    drop.classList.add('over');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    pick(e.dataTransfer.files[0]);
  });
  drawDrop();

  const banner = (kind, title, sub) =>
    h('div', { class: `alert ${kind}` }, h('span', { class: 'alert-icon' }, icon(kind === 'bad' ? 'alert' : 'check')), h('div', { class: 'grow' }, h('div', { class: 'title' }, title), sub ? h('div', { class: 'sub' }, sub) : null));

  const showSaved = (data) => {
    result.replaceChildren(banner('good', `${rowsText(data.saved)} saved.`, data.receipts ? `Goods received notes: ${data.receipts.join(', ')}` : null));
    if (next) result.append(h('div', { class: 'actions' }, h('a', { class: 'button primary', href: `#/import?kind=${next.kind}` }, `Next: ${next.title}`)));
    file.value = '';
    picked = null;
    drawDrop();
  };

  const showReport = (data) => {
    if (data.ok) {
      const save = h('button', { class: 'primary wide', type: 'button' }, `Save ${rowsText(data.rows)}`);
      save.addEventListener('click', async () => {
        error.textContent = '';
        save.disabled = true;
        save.textContent = 'Saving…';
        try {
          const saved = await sendFile(`/import/${chosen.kind}/save`, picked);
          if (saved.report) return showReport(saved);
          showSaved(saved);
        } catch (err) {
          error.textContent = err.message;
          save.disabled = false;
          save.textContent = `Save ${rowsText(data.rows)}`;
        }
      });
      result.replaceChildren(banner('good', data.rows === 1 ? 'The row looks right.' : `All ${money(data.rows)} rows look right.`, 'Nothing is saved until you press Save.'), h('div', { class: 'actions' }, save));
      return;
    }
    const bad = data.report.filter((r) => r.errors.length);
    result.replaceChildren(
      banner('bad', `${money(data.rowsWithErrors)} of ${rowsText(data.rows)} ${data.rowsWithErrors === 1 ? 'has' : 'have'} problems. Nothing was saved.`, 'Fix these rows in Excel, save the file, then choose it again.'),
      h(
        'div',
        { class: 'table-wrap' },
        h(
          'table',
          {},
          h('thead', {}, h('tr', {}, h('th', { scope: 'col', class: 'num' }, 'Excel row'), h('th', { scope: 'col' }, 'First column'), h('th', { scope: 'col' }, 'What to fix'))),
          h('tbody', {}, bad.map((r) => h('tr', {}, h('td', { class: 'num' }, r.row), h('td', {}, Object.values(r.values)[0] || ''), h('td', { class: 'wrap' }, h('ul', { class: 'problems' }, r.errors.map((e) => h('li', {}, e))))))),
        ),
      ),
    );
  };

  checkButton.addEventListener('click', async () => {
    error.textContent = '';
    result.replaceChildren();
    if (!picked) {
      error.textContent = 'Please choose the filled Excel file first.';
      return;
    }
    checkButton.disabled = true;
    checkButton.textContent = 'Checking…';
    try {
      showReport(await sendFile(`/import/${chosen.kind}/check`, picked));
    } catch (err) {
      error.textContent = err.message;
    } finally {
      checkButton.disabled = !picked;
      checkButton.textContent = 'Check the file';
    }
  });

  const step = (n, title, sub, ...body) => h('li', { class: 'step' }, h('span', { class: 'step-num', 'aria-hidden': 'true' }, n), h('div', { class: 'step-body' }, h('div', { class: 'step-title' }, title), h('div', { class: 'sub' }, sub), body));

  main.append(
    pageHead({ title: 'Import from Excel', sub: 'Add many customers, products, balances or stock at once. Do the lists in this order.' }),
    h(
      'nav',
      { class: 'lists', 'aria-label': 'Lists to import' },
      mine.map((i, n) =>
        h(
          'a',
          { href: `#/import?kind=${i.kind}`, class: i === chosen ? 'list on' : 'list', 'aria-current': i === chosen ? 'page' : null },
          h('span', { class: 'list-num' }, n + 1),
          h('span', { class: 'list-text' }, h('span', { class: 'list-title' }, i.title), h('span', { class: 'list-sub' }, i.sub)),
        ),
      ),
    ),
    h(
      'section',
      { class: 'card import' },
      h('h2', { class: 'import-title' }, chosen.title),
      h(
        'ol',
        { class: 'stepper' },
        step('1', 'Get the template', 'Fill it in with Excel. The second sheet explains each column.', h('div', { class: 'actions' }, template)),
        step('2', 'Choose the filled file', 'Nothing is saved yet.', file, drop),
        step('3', 'Check, then save', 'Every row is checked first. If one is wrong, nothing is saved.', h('div', { class: 'actions' }, checkButton), error, result),
      ),
    ),
  );
}

// ---- Router ----

const PAGES = {
  '#/': dashboardPage,
  '#/reports': reportsPage,
  '#/customers': customersPage,
  '#/products': productsPage,
  '#/vehicles': vehiclesPage,
  '#/staff': staffPage,
  '#/alerts': alertsPage,
  '#/unread-sales': unreadListPage,
};

let drawing = 0;
async function render() {
  const root = document.getElementById('app');
  if (!state.token) return signInPage(root);
  const mine = ++drawing;
  try {
    if (!state.me) state.me = await api('/auth/me');
    if (!state.companies.length) state.companies = await api('/companies');
    await catalogue();
  } catch (err) {
    if (state.token) root.replaceChildren(h('p', { class: 'error' }, err.message));
    return;
  }
  const [path, search] = (location.hash || '#/').split('?');
  const main = h('div');
  const report = /^#\/report\/([a-z0-9-]+)$/.exec(path);
  const unread = /^#\/unread-sales\/(\d+)$/.exec(path);
  shell(root, report ? '#/reports' : unread ? '#/unread-sales' : path === '#/search' || path === '#/import' || PAGES[path] ? path : '#/', main);
  main.append(h('p', { class: 'loading' }, 'Loading…'));
  const page = h('div');
  try {
    if (report) await reportPage(page, report[1], new URLSearchParams(search ?? ''));
    else if (unread) await unreadPage(page, unread[1]);
    else if (path === '#/search') await searchPage(page);
    else if (path === '#/import' && myImports().length) importPage(page, new URLSearchParams(search ?? ''));
    else await (PAGES[path] ?? dashboardPage)(page);
  } catch (err) {
    page.append(h('p', { class: 'error' }, err.message));
  }
  if (mine === drawing) main.replaceChildren(page);
}

try {
  state.token = localStorage.getItem(TOKEN_KEY);
} catch {}
window.addEventListener('hashchange', render);
window.addEventListener('keydown', (e) => {
  if (e.key !== '/' || !state.topSearch || /^(input|select|textarea)$/i.test(e.target.tagName)) return;
  e.preventDefault();
  state.topSearch.focus();
});
render();
