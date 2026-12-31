/**
 * Simulated shell on the fictional host app-01 (10.60.1.11). Nothing here executes real commands:
 * input is tokenized and matched against a fixed allow-list of commands that operate on an
 * in-memory file system, process table, socket table and systemd state.
 */

export interface FsNode {
  type: 'file' | 'dir';
  owner: string;
  group: string;
  mode: number;
  content: string;
}

export interface Proc {
  pid: number;
  user: string;
  command: string;
  unit?: string;
  port?: number;
}

export interface Unit {
  name: string;
  /** Restart= value systemd has loaded (changes need daemon-reload). */
  loadedRestart: string;
  active: 'active' | 'inactive' | 'failed';
  enabled: boolean;
  pid: number | null;
  user: string;
  port: number;
  command: string;
  configPath: string | null;
}

export interface Journal {
  unit: string;
  line: string;
}

export interface ShellState {
  user: 'deploy' | 'root';
  cwd: string;
  fs: Record<string, FsNode>;
  procs: Proc[];
  units: Record<string, Unit>;
  journal: Journal[];
  nextPid: number;
  clock: number;
  history: string[];
  /** Unit files changed on disk since the last daemon-reload. */
  dirtyUnits: string[];
}

export interface OutputLine {
  text: string;
  tone?: 'error' | 'muted' | 'ok';
}

export interface ShellResult {
  state: ShellState;
  output: OutputLine[];
  clear?: boolean;
}

const USERS: Record<string, { uid: number; groups: string[] }> = {
  root: { uid: 0, groups: ['root'] },
  deploy: { uid: 1001, groups: ['deploy', 'sudo'] },
  cart: { uid: 998, groups: ['cart'] },
  catalog: { uid: 997, groups: ['catalog'] },
};

export const HOST = { name: 'app-01', ip: '10.60.1.11' };

const UNIT_DIR = '/etc/systemd/system';

const CART_UNIT = `[Unit]
Description=ShopStack cart service
After=network.target

[Service]
User=cart
ExecStart=/opt/cart-svc/bin/cart-svc --config /etc/cart-svc/config.ini
Restart=no

[Install]
WantedBy=multi-user.target
`;

const CATALOG_UNIT = `[Unit]
Description=ShopStack catalog service

[Service]
User=catalog
ExecStart=/opt/catalog-svc/bin/catalog-svc --port 8081
Restart=on-failure

[Install]
WantedBy=multi-user.target
`;

function dir(owner = 'root', group = 'root', mode = 0o755): FsNode {
  return { type: 'dir', owner, group, mode, content: '' };
}
function file(content: string, owner = 'root', group = 'root', mode = 0o644): FsNode {
  return { type: 'file', owner, group, mode, content };
}

export function initShell(): ShellState {
  const fs: Record<string, FsNode> = {
    '/': dir(),
    '/etc': dir(),
    '/etc/cart-svc': dir('root', 'root', 0o755),
    '/etc/cart-svc/config.ini': file(
      '[server]\nlisten = 0.0.0.0:8080\n\n[database]\nhost = 10.60.2.5\nport = 6432\npassword = EXAMPLE-NOT-A-SECRET-001\n',
      'root',
      'root',
      0o600,
    ),
    '/etc/systemd': dir(),
    [UNIT_DIR]: dir(),
    [`${UNIT_DIR}/cart-svc.service`]: file(CART_UNIT),
    [`${UNIT_DIR}/catalog-svc.service`]: file(CATALOG_UNIT),
    '/home': dir(),
    '/home/deploy': dir('deploy', 'deploy', 0o750),
    '/home/deploy/notes.txt': file(
      'TODO: remove the debug server I left running on 8080\n',
      'deploy',
      'deploy',
      0o644,
    ),
    '/opt': dir(),
    '/opt/cart-svc': dir(),
    '/opt/cart-svc/bin': dir(),
    '/opt/cart-svc/bin/cart-svc': file('(binary)', 'root', 'root', 0o755),
    '/var': dir(),
    '/var/log': dir(),
  };
  const s: ShellState = {
    user: 'deploy',
    cwd: '/home/deploy',
    fs,
    procs: [
      { pid: 1, user: 'root', command: '/sbin/init' },
      { pid: 512, user: 'root', command: '/usr/sbin/sshd -D' },
      {
        pid: 2210,
        user: 'catalog',
        command: '/opt/catalog-svc/bin/catalog-svc --port 8081',
        unit: 'catalog-svc',
        port: 8081,
      },
      { pid: 3120, user: 'deploy', command: 'python3 -m http.server 8080', port: 8080 },
    ],
    units: {
      'cart-svc': {
        name: 'cart-svc',
        loadedRestart: 'no',
        active: 'failed',
        enabled: true,
        pid: null,
        user: 'cart',
        port: 8080,
        command: '/opt/cart-svc/bin/cart-svc --config /etc/cart-svc/config.ini',
        configPath: '/etc/cart-svc/config.ini',
      },
      'catalog-svc': {
        name: 'catalog-svc',
        loadedRestart: 'on-failure',
        active: 'active',
        enabled: true,
        pid: 2210,
        user: 'catalog',
        port: 8081,
        command: '/opt/catalog-svc/bin/catalog-svc --port 8081',
        configPath: null,
      },
    },
    journal: [
      { unit: 'catalog-svc', line: 'Started ShopStack catalog service.' },
      { unit: 'cart-svc', line: 'Started ShopStack cart service.' },
      { unit: 'cart-svc', line: 'OSError: [Errno 98] Address already in use: 0.0.0.0:8080' },
      {
        unit: 'cart-svc',
        line: 'cart-svc.service: Main process exited, code=exited, status=1/FAILURE',
      },
      { unit: 'cart-svc', line: "cart-svc.service: Failed with result 'exit-code'." },
    ],
    nextPid: 4100,
    clock: 0,
    history: [],
    dirtyUnits: [],
  };
  return s;
}

/* ---------- helpers ---------- */

function normalizePath(cwd: string, p: string): string {
  const raw = p.startsWith('/') ? p : `${cwd}/${p}`;
  const parts: string[] = [];
  for (const seg of raw.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return `/${parts.join('/')}`;
}

function parent(path: string): string {
  const i = path.lastIndexOf('/');
  return i <= 0 ? '/' : path.slice(0, i);
}

export function canAccess(node: FsNode, user: string, bit: 4 | 2 | 1): boolean {
  if (user === 'root') return true;
  const u = USERS[user];
  if (node.owner === user) return ((node.mode >> 6) & bit) !== 0;
  if (u?.groups.includes(node.group)) return ((node.mode >> 3) & bit) !== 0;
  return (node.mode & bit) !== 0;
}

export function modeString(node: FsNode): string {
  const bits = ['r', 'w', 'x'];
  let out = node.type === 'dir' ? 'd' : '-';
  for (let shift = 6; shift >= 0; shift -= 3) {
    for (let i = 0; i < 3; i++) out += (node.mode >> (shift + 2 - i)) & 1 ? bits[i] : '-';
  }
  return out;
}

/** Splits a command line into words, honouring single and double quotes. */
export function tokenize(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  let has = false;
  for (const ch of line) {
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      has = true;
    } else if (/\s/.test(ch)) {
      if (cur || has) out.push(cur);
      cur = '';
      has = false;
    } else cur += ch;
  }
  if (cur || has) out.push(cur);
  return out;
}

function parseRestart(content: string): string | null {
  let value: string | null = null;
  for (const line of content.split('\n')) {
    const m = /^\s*Restart\s*=\s*(\S+)/.exec(line);
    if (m) value = m[1] ?? null;
  }
  return value;
}

/** Effective Restart= from the unit file and any drop-ins in <unit>.service.d/*.conf (last one wins). */
export function restartOnDisk(s: ShellState, unit: string): string {
  let value = parseRestart(s.fs[`${UNIT_DIR}/${unit}.service`]?.content ?? '') ?? 'no';
  const dropDir = `${UNIT_DIR}/${unit}.service.d/`;
  const dropIns = Object.keys(s.fs)
    .filter((p) => p.startsWith(dropDir) && p.endsWith('.conf'))
    .sort();
  for (const p of dropIns) value = parseRestart(s.fs[p]?.content ?? '') ?? value;
  return value;
}

function unitForPath(path: string): string | null {
  const m = /^\/etc\/systemd\/system\/([a-z-]+)\.service(?:\.d\/.+\.conf)?$/.exec(path);
  return m?.[1] ?? null;
}

/* ---------- service lifecycle ---------- */

function startUnit(s: ShellState, name: string): { ok: boolean; reason?: string } {
  const u = s.units[name];
  if (!u) return { ok: false, reason: 'not-found' };
  if (u.active === 'active') return { ok: true };
  const holder = s.procs.find((p) => p.port === u.port);
  if (holder) {
    s.journal.push({
      unit: name,
      line: `OSError: [Errno 98] Address already in use: 0.0.0.0:${u.port}`,
    });
    s.journal.push({
      unit: name,
      line: `${name}.service: Main process exited, code=exited, status=1/FAILURE`,
    });
    u.active = 'failed';
    return { ok: false, reason: 'port' };
  }
  if (u.configPath) {
    const cfg = s.fs[u.configPath];
    if (!cfg || !canAccess(cfg, u.user, 4)) {
      s.journal.push({
        unit: name,
        line: `PermissionError: [Errno 13] Permission denied: '${u.configPath}'`,
      });
      s.journal.push({
        unit: name,
        line: `${name}.service: Main process exited, code=exited, status=1/FAILURE`,
      });
      u.active = 'failed';
      return { ok: false, reason: 'config' };
    }
  }
  const pid = s.nextPid++;
  s.procs.push({ pid, user: u.user, command: u.command, unit: name, port: u.port });
  u.pid = pid;
  u.active = 'active';
  s.journal.push({ unit: name, line: `Started ShopStack ${name.replace('-svc', '')} service.` });
  s.journal.push({ unit: name, line: `Listening on 0.0.0.0:${u.port}` });
  return { ok: true };
}

function stopUnit(s: ShellState, name: string) {
  const u = s.units[name];
  if (!u) return;
  s.procs = s.procs.filter((p) => p.unit !== name);
  u.pid = null;
  u.active = 'inactive';
  s.journal.push({ unit: name, line: `Stopped ShopStack ${name.replace('-svc', '')} service.` });
}

/* ---------- commands ---------- */

type Ctx = { s: ShellState; out: OutputLine[]; user: 'deploy' | 'root'; stdin?: string };
type Cmd = (args: string[], ctx: Ctx) => void;

const err = (ctx: Ctx, text: string) => ctx.out.push({ text, tone: 'error' });
const say = (ctx: Ctx, text: string, tone?: OutputLine['tone']) =>
  ctx.out.push(tone ? { text, tone } : { text });

function needRoot(ctx: Ctx, what: string): boolean {
  if (ctx.user === 'root') return true;
  err(ctx, `${what}: Operation not permitted. Try again with sudo.`);
  return false;
}

function readFile(ctx: Ctx, arg: string): string | null {
  const path = normalizePath(ctx.s.cwd, arg);
  const node = ctx.s.fs[path];
  if (!node) {
    err(ctx, `cat: ${arg}: No such file or directory`);
    return null;
  }
  if (node.type === 'dir') {
    err(ctx, `cat: ${arg}: Is a directory`);
    return null;
  }
  if (!canAccess(node, ctx.user, 4)) {
    err(ctx, `cat: ${arg}: Permission denied`);
    return null;
  }
  return node.content;
}

function applyChmod(mode: number, spec: string): number | null {
  if (/^[0-7]{3,4}$/.test(spec)) return parseInt(spec, 8) & 0o777;
  let m = mode;
  for (const clause of spec.split(',')) {
    const r = /^([ugoa]*)([+\-=])([rwx]*)$/.exec(clause);
    if (!r) return null;
    const who = r[1] || 'a';
    const op = r[2];
    const perms = r[3] ?? '';
    let bits = 0;
    if (perms.includes('r')) bits |= 4;
    if (perms.includes('w')) bits |= 2;
    if (perms.includes('x')) bits |= 1;
    const shifts = [...new Set(who.replace('a', 'ugo').split(''))].map((w) =>
      w === 'u' ? 6 : w === 'g' ? 3 : 0,
    );
    for (const sh of shifts) {
      if (op === '+') m |= bits << sh;
      else if (op === '-') m &= ~(bits << sh);
      else m = (m & ~(7 << sh)) | (bits << sh);
    }
  }
  return m & 0o777;
}

const COMMANDS: Record<string, Cmd> = {
  help: (_a, ctx) => {
    say(ctx, 'Supported commands in this sandbox:', 'muted');
    say(ctx, '  whoami, id [user], pwd, cd, ls [-l] [-a] [path], cat <file>, clear, history');
    say(ctx, '  chmod <mode> <file>, chown <user>[:group] <file>, mkdir [-p] <dir>');
    say(ctx, '  echo/printf <text> | [sudo] tee [-a] <file>');
    say(ctx, '  ps aux, kill [-9|-15] <pid>, ss -tlnp');
    say(
      ctx,
      '  systemctl status|start|stop|restart|enable|disable|cat|is-active <unit>, systemctl daemon-reload',
    );
    say(ctx, '  journalctl -u <unit> [-n N], sudo <command>');
  },
  whoami: (_a, ctx) => say(ctx, ctx.user),
  id: (a, ctx) => {
    const name = a[0] ?? ctx.user;
    const u = USERS[name];
    if (!u) return err(ctx, `id: '${name}': no such user`);
    say(
      ctx,
      `uid=${u.uid}(${name}) gid=${u.uid}(${u.groups[0]}) groups=${u.groups.map((g) => `${USERS[g]?.uid ?? 27}(${g})`).join(',')}`,
    );
  },
  pwd: (_a, ctx) => say(ctx, ctx.s.cwd),
  cd: (a, ctx) => {
    const target = normalizePath(ctx.s.cwd, a[0] ?? '/home/deploy');
    const node = ctx.s.fs[target];
    if (!node) return err(ctx, `cd: ${a[0]}: No such file or directory`);
    if (node.type !== 'dir') return err(ctx, `cd: ${a[0]}: Not a directory`);
    if (!canAccess(node, ctx.user, 1)) return err(ctx, `cd: ${a[0]}: Permission denied`);
    ctx.s.cwd = target;
  },
  ls: (a, ctx) => {
    const flags = a.filter((x) => x.startsWith('-')).join('');
    const target = normalizePath(ctx.s.cwd, a.find((x) => !x.startsWith('-')) ?? '.');
    const node = ctx.s.fs[target];
    if (!node) return err(ctx, `ls: cannot access '${target}': No such file or directory`);
    const long = flags.includes('l');
    const fmt = (name: string, n: FsNode) =>
      long
        ? `${modeString(n)} 1 ${n.owner.padEnd(7)} ${n.group.padEnd(7)} ${String(n.content.length).padStart(5)} ${name}`
        : name;
    if (node.type === 'file') return say(ctx, fmt(target, node));
    if (!canAccess(node, ctx.user, 4))
      return err(ctx, `ls: cannot open directory '${target}': Permission denied`);
    const prefix = target === '/' ? '/' : `${target}/`;
    const children = Object.entries(ctx.s.fs)
      .filter(
        ([p]) => p !== target && p.startsWith(prefix) && !p.slice(prefix.length).includes('/'),
      )
      .sort(([x], [y]) => x.localeCompare(y));
    if (long) say(ctx, `total ${children.length}`, 'muted');
    for (const [p, n] of children) say(ctx, fmt(p.slice(prefix.length), n));
  },
  cat: (a, ctx) => {
    if (!a.length) return err(ctx, 'cat: missing file operand');
    for (const f of a) {
      const c = readFile(ctx, f);
      if (c !== null) for (const line of c.replace(/\n$/, '').split('\n')) say(ctx, line);
    }
  },
  chmod: (a, ctx) => {
    const [spec, target] = a.filter((x) => x !== '-R');
    if (!spec || !target) return err(ctx, 'chmod: missing operand');
    const path = normalizePath(ctx.s.cwd, target);
    const node = ctx.s.fs[path];
    if (!node) return err(ctx, `chmod: cannot access '${target}': No such file or directory`);
    if (ctx.user !== 'root' && node.owner !== ctx.user)
      return err(ctx, `chmod: changing permissions of '${target}': Operation not permitted`);
    const m = applyChmod(node.mode, spec);
    if (m === null) return err(ctx, `chmod: invalid mode: '${spec}'`);
    node.mode = m;
  },
  chown: (a, ctx) => {
    const [spec, target] = a.filter((x) => x !== '-R');
    if (!spec || !target) return err(ctx, 'chown: missing operand');
    const path = normalizePath(ctx.s.cwd, target);
    const node = ctx.s.fs[path];
    if (!node) return err(ctx, `chown: cannot access '${target}': No such file or directory`);
    if (!needRoot(ctx, `chown: changing ownership of '${target}'`)) return;
    const [owner, group] = spec.split(':');
    if (owner && !USERS[owner]) return err(ctx, `chown: invalid user: '${spec}'`);
    if (group && !USERS[group]) return err(ctx, `chown: invalid group: '${spec}'`);
    if (owner) node.owner = owner;
    if (group) node.group = group;
  },
  mkdir: (a, ctx) => {
    const p = a.includes('-p');
    const target = a.find((x) => !x.startsWith('-'));
    if (!target) return err(ctx, 'mkdir: missing operand');
    const path = normalizePath(ctx.s.cwd, target);
    if (ctx.s.fs[path]) {
      if (!p) err(ctx, `mkdir: cannot create directory '${target}': File exists`);
      return;
    }
    const par = ctx.s.fs[parent(path)];
    if (!par)
      return err(ctx, `mkdir: cannot create directory '${target}': No such file or directory`);
    if (!canAccess(par, ctx.user, 2))
      return err(ctx, `mkdir: cannot create directory '${target}': Permission denied`);
    ctx.s.fs[path] = dir(ctx.user, ctx.user === 'root' ? 'root' : 'deploy');
  },
  echo: (a, ctx) => {
    const e = a[0] === '-e';
    const text = (e ? a.slice(1) : a).join(' ');
    say(ctx, e ? text.replace(/\\n/g, '\n') : text);
  },
  printf: (a, ctx) => say(ctx, (a[0] ?? '').replace(/\\n/g, '\n').replace(/\n$/, '')),
  tee: (a, ctx) => {
    const append = a.includes('-a');
    const target = a.find((x) => !x.startsWith('-'));
    if (!target) return err(ctx, 'tee: missing file operand');
    const path = normalizePath(ctx.s.cwd, target);
    const existing = ctx.s.fs[path];
    const par = ctx.s.fs[parent(path)];
    if (!par) return err(ctx, `tee: ${target}: No such file or directory`);
    if (existing ? !canAccess(existing, ctx.user, 2) : !canAccess(par, ctx.user, 2))
      return err(ctx, `tee: ${target}: Permission denied`);
    const text = `${ctx.stdin ?? ''}\n`;
    if (existing) existing.content = append ? existing.content + text : text;
    else ctx.s.fs[path] = file(text, ctx.user, ctx.user === 'root' ? 'root' : 'deploy');
    const unit = unitForPath(path);
    if (unit && !ctx.s.dirtyUnits.includes(unit)) ctx.s.dirtyUnits.push(unit);
    for (const line of (ctx.stdin ?? '').split('\n')) say(ctx, line);
  },
  ps: (_a, ctx) => {
    say(ctx, 'USER       PID COMMAND', 'muted');
    for (const p of ctx.s.procs)
      say(ctx, `${p.user.padEnd(8)} ${String(p.pid).padStart(5)} ${p.command}`);
  },
  kill: (a, ctx) => {
    const sig = a.find((x) => x.startsWith('-')) ?? '-15';
    const pid = Number(a.find((x) => !x.startsWith('-')));
    if (!Number.isInteger(pid)) return err(ctx, 'kill: usage: kill [-9|-15] <pid>');
    const p = ctx.s.procs.find((x) => x.pid === pid);
    if (!p) return err(ctx, `kill: (${pid}) - No such process`);
    if (ctx.user !== 'root' && p.user !== ctx.user)
      return err(ctx, `kill: (${pid}) - Operation not permitted`);
    if (pid === 1) return err(ctx, 'kill: refusing to kill init in this sandbox');
    ctx.s.procs = ctx.s.procs.filter((x) => x.pid !== pid);
    if (p.unit) {
      const u = ctx.s.units[p.unit];
      if (!u) return;
      u.pid = null;
      const crashed = sig === '-9' || sig === '-KILL';
      ctx.s.journal.push({
        unit: u.name,
        line: `${u.name}.service: Main process exited, code=killed, status=${crashed ? '9/KILL' : '15/TERM'}`,
      });
      const restarts =
        u.loadedRestart === 'always' ||
        (u.loadedRestart === 'on-failure' && crashed) ||
        (u.loadedRestart === 'on-abnormal' && crashed);
      if (restarts) {
        u.active = 'inactive';
        ctx.s.journal.push({
          unit: u.name,
          line: `${u.name}.service: Scheduled restart job, restart counter is at 1.`,
        });
        startUnit(ctx.s, u.name);
      } else {
        u.active = crashed ? 'failed' : 'inactive';
        ctx.s.journal.push({
          unit: u.name,
          line: crashed
            ? `${u.name}.service: Failed with result 'signal'.`
            : `${u.name}.service: Deactivated successfully.`,
        });
      }
    }
  },
  ss: (a, ctx) => {
    const flags = a.join('');
    if (!flags.includes('l'))
      return say(ctx, 'This sandbox only shows listening sockets. Try: ss -tlnp', 'muted');
    const showProc = flags.includes('p');
    say(ctx, 'State   Local Address:Port   Process', 'muted');
    say(ctx, 'LISTEN  0.0.0.0:22           ' + (showProc ? 'users:(("sshd",pid=512))' : ''));
    for (const p of ctx.s.procs.filter((x) => x.port)) {
      const name = (p.command.split(' ')[0] ?? '').split('/').pop();
      const visible = showProc && (ctx.user === 'root' || p.user === ctx.user);
      say(
        ctx,
        `LISTEN  0.0.0.0:${String(p.port).padEnd(13)}${visible ? `users:(("${name}",pid=${p.pid}))` : ''}`,
      );
    }
    if (showProc && ctx.user !== 'root')
      say(ctx, 'Note: process details for other users are only shown with sudo.', 'muted');
  },
  systemctl: (a, ctx) => {
    const [verb, rawName] = a;
    if (verb === 'daemon-reload') {
      if (!needRoot(ctx, 'systemctl daemon-reload')) return;
      for (const u of Object.values(ctx.s.units)) u.loadedRestart = restartOnDisk(ctx.s, u.name);
      ctx.s.dirtyUnits = [];
      return;
    }
    if (!verb) return err(ctx, 'systemctl: missing verb');
    const name = (rawName ?? '').replace(/\.service$/, '');
    const u = ctx.s.units[name];
    if (!u) return err(ctx, `Unit ${rawName ?? ''}.service could not be found.`);
    const warnDirty = () => {
      if (ctx.s.dirtyUnits.includes(name))
        say(
          ctx,
          `Warning: The unit file, source configuration file or drop-ins of ${name}.service changed on disk. Run 'systemctl daemon-reload' to reload units.`,
          'error',
        );
    };
    switch (verb) {
      case 'status': {
        warnDirty();
        say(ctx, `● ${name}.service - ShopStack ${name.replace('-svc', '')} service`);
        say(
          ctx,
          `     Loaded: loaded (${UNIT_DIR}/${name}.service; ${u.enabled ? 'enabled' : 'disabled'})`,
        );
        say(
          ctx,
          `     Active: ${u.active}${u.active === 'active' ? ` (running) Main PID: ${u.pid}` : u.active === 'failed' ? ' (Result: exit-code)' : ' (dead)'}`,
          u.active === 'failed' ? 'error' : u.active === 'active' ? 'ok' : undefined,
        );
        say(ctx, `    Restart: ${u.loadedRestart}`, 'muted');
        for (const j of ctx.s.journal.filter((x) => x.unit === name).slice(-3))
          say(ctx, `  ${j.line}`, 'muted');
        return;
      }
      case 'is-active':
        return say(ctx, u.active);
      case 'cat': {
        say(ctx, `# ${UNIT_DIR}/${name}.service`, 'muted');
        for (const line of (ctx.s.fs[`${UNIT_DIR}/${name}.service`]?.content ?? '')
          .trimEnd()
          .split('\n'))
          say(ctx, line);
        const dropDir = `${UNIT_DIR}/${name}.service.d/`;
        for (const [p, n] of Object.entries(ctx.s.fs).filter(([p]) => p.startsWith(dropDir))) {
          say(ctx, `# ${p}`, 'muted');
          for (const line of n.content.trimEnd().split('\n')) say(ctx, line);
        }
        return;
      }
      case 'start':
      case 'restart': {
        if (ctx.user !== 'root')
          return err(
            ctx,
            `Failed to ${verb} ${name}.service: Interactive authentication required.`,
          );
        warnDirty();
        if (verb === 'restart') stopUnit(ctx.s, name);
        const r = startUnit(ctx.s, name);
        if (!r.ok)
          err(
            ctx,
            `Job for ${name}.service failed because the control process exited with error code. See "journalctl -u ${name}" for details.`,
          );
        return;
      }
      case 'stop':
        if (ctx.user !== 'root')
          return err(ctx, `Failed to stop ${name}.service: Interactive authentication required.`);
        return stopUnit(ctx.s, name);
      case 'enable':
      case 'disable':
        if (ctx.user !== 'root')
          return err(ctx, `Failed to ${verb} unit: Interactive authentication required.`);
        u.enabled = verb === 'enable';
        return say(
          ctx,
          verb === 'enable'
            ? `Created symlink /etc/systemd/system/multi-user.target.wants/${name}.service.`
            : `Removed /etc/systemd/system/multi-user.target.wants/${name}.service.`,
        );
      default:
        return err(ctx, `systemctl: '${verb}' is not supported in this sandbox`);
    }
  },
  journalctl: (a, ctx) => {
    const ui = a.indexOf('-u');
    const name = ui >= 0 ? (a[ui + 1] ?? '').replace(/\.service$/, '') : null;
    const ni = a.indexOf('-n');
    const n = ni >= 0 ? Number(a[ni + 1]) || 10 : 20;
    const lines = ctx.s.journal.filter((j) => !name || j.unit === name).slice(-n);
    if (!lines.length) return say(ctx, '-- No entries --', 'muted');
    for (const j of lines)
      say(
        ctx,
        `${HOST.name} ${j.unit}[1]: ${j.line}`,
        /Error|FAILURE|Failed|denied/.test(j.line) ? 'error' : undefined,
      );
  },
  history: (_a, ctx) =>
    ctx.s.history.forEach((h, i) => say(ctx, `${String(i + 1).padStart(4)}  ${h}`)),
};

export const SUPPORTED_COMMANDS = Object.keys(COMMANDS).concat(['sudo', 'clear']);

function clone(s: ShellState): ShellState {
  return {
    ...s,
    fs: Object.fromEntries(Object.entries(s.fs).map(([k, v]) => [k, { ...v }])),
    procs: s.procs.map((p) => ({ ...p })),
    units: Object.fromEntries(Object.entries(s.units).map(([k, v]) => [k, { ...v }])),
    journal: [...s.journal],
    history: [...s.history],
    dirtyUnits: [...s.dirtyUnits],
  };
}

function runSimple(words: string[], ctx: Ctx) {
  let user = ctx.user;
  let w = words;
  if (w[0] === 'sudo') {
    user = 'root';
    w = w.slice(1);
    if (!w.length) return err(ctx, 'usage: sudo <command>');
  }
  const [name, ...args] = w;
  const cmd = name ? COMMANDS[name] : undefined;
  if (!cmd) return err(ctx, `${name}: command not supported in this sandbox`);
  cmd(args, { ...ctx, user });
}

/** Runs one input line. Pure: the input state is never mutated. */
export function runCommand(state: ShellState, line: string): ShellResult {
  const s = clone(state);
  const trimmed = line.trim();
  s.clock++;
  if (!trimmed) return { state: s, output: [] };
  s.history = [...s.history, trimmed].slice(-50);
  if (/[;&`$><]|\|\|/.test(trimmed.replace(/'[^']*'|"[^"]*"/g, ''))) {
    return {
      state: s,
      output: [
        {
          text: 'Only single commands and "| tee" pipes are supported in this sandbox (no ;, &&, >, $ or backticks).',
          tone: 'error',
        },
      ],
    };
  }
  const out: OutputLine[] = [];
  const segments = trimmed.split('|').map((x) => tokenize(x.trim()));
  if (segments.length === 1 && segments[0]?.[0] === 'clear')
    return { state: s, output: [], clear: true };
  if (segments.length > 2)
    return {
      state: s,
      output: [{ text: 'Only one pipe is supported in this sandbox.', tone: 'error' }],
    };
  if (segments.length === 2) {
    const [left, right] = segments as [string[], string[]];
    const leftOut: OutputLine[] = [];
    runSimple(left, { s, out: leftOut, user: s.user });
    const errors = leftOut.filter((l) => l.tone === 'error');
    out.push(...errors);
    const rightCmd = right[0] === 'sudo' ? right[1] : right[0];
    if (rightCmd !== 'tee')
      return {
        state: s,
        output: [
          ...out,
          { text: 'Only "... | tee <file>" pipes are supported in this sandbox.', tone: 'error' },
        ],
      };
    runSimple(right, {
      s,
      out,
      user: s.user,
      stdin: leftOut
        .filter((l) => l.tone !== 'error')
        .map((l) => l.text)
        .join('\n'),
    });
    return { state: s, output: out };
  }
  runSimple(segments[0] ?? [], { s, out, user: s.user });
  return { state: s, output: out };
}

/* ---------- missions ---------- */

export interface Mission {
  id: string;
  title: string;
  goal: string;
  done: (s: ShellState) => boolean;
  hints: readonly [string, string, string];
}

export const MISSIONS: Mission[] = [
  {
    id: 'port-8080',
    title: 'Find what is on port 8080',
    goal: 'cart-svc fails with "Address already in use". Find the process holding port 8080 and stop it.',
    done: (s) => !s.procs.some((p) => p.port === 8080 && p.unit !== 'cart-svc'),
    hints: [
      'Which command lists listening sockets and the process behind each one?',
      'ss -tlnp shows TCP (-t) listening (-l) sockets with numeric ports (-n) and the owning process (-p).',
      'Run ss -tlnp, note the pid next to :8080, then kill <pid>. It is your own debug server, so no sudo is needed.',
    ],
  },
  {
    id: 'config-permission',
    title: 'Fix a permission-denied config',
    goal: 'Start cart-svc. It runs as user cart and must read /etc/cart-svc/config.ini, which holds a password, so do not make it world-readable.',
    done: (s) => {
      const f = s.fs['/etc/cart-svc/config.ini'];
      return (
        !!f &&
        canAccess(f, 'cart', 4) &&
        (f.mode & 0o007) === 0 &&
        s.units['cart-svc']?.active === 'active'
      );
    },
    hints: [
      'Read the journal for cart-svc. What exactly is denied, and to which user?',
      'The file is root:root with mode 600, so only root can read it. Give the cart group read access instead of opening it to everyone.',
      'sudo chown root:cart /etc/cart-svc/config.ini, then sudo chmod 640 /etc/cart-svc/config.ini, then sudo systemctl start cart-svc.',
    ],
  },
  {
    id: 'restart-on-failure',
    title: 'Make cart-svc restart on failure',
    goal: 'Configure systemd to restart cart-svc when it crashes, load the change, and leave the service running. Test it with kill -9.',
    done: (s) =>
      s.units['cart-svc']?.loadedRestart === 'on-failure' &&
      s.units['cart-svc']?.active === 'active',
    hints: [
      'systemctl cat cart-svc shows the unit. Which line controls restarts?',
      'Do not edit the packaged unit; add a drop-in file in /etc/systemd/system/cart-svc.service.d/. systemd only reads changes after daemon-reload.',
      "sudo mkdir -p /etc/systemd/system/cart-svc.service.d, then printf '[Service]\\nRestart=on-failure' | sudo tee /etc/systemd/system/cart-svc.service.d/restart.conf, then sudo systemctl daemon-reload.",
    ],
  },
];

export const COMMAND_CHIPS = [
  'ss -tlnp',
  'ps aux',
  'systemctl status cart-svc',
  'journalctl -u cart-svc -n 5',
  'ls -l /etc/cart-svc',
  'id cart',
  'sudo systemctl start cart-svc',
  'systemctl cat cart-svc',
  'sudo systemctl daemon-reload',
  'help',
];
