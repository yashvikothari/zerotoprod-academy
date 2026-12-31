import { describe, expect, it } from 'vitest';
import {
  canAccess,
  initShell,
  MISSIONS,
  modeString,
  restartOnDisk,
  runCommand,
  tokenize,
  type ShellState,
} from '../../src/sim/devops/linuxShell';

function run(s: ShellState, ...cmds: string[]) {
  let state = s;
  const out: string[] = [];
  for (const c of cmds) {
    const r = runCommand(state, c);
    state = r.state;
    out.push(...r.output.map((o) => o.text));
  }
  return { state, out: out.join('\n') };
}
const mission = (id: string) => MISSIONS.find((m) => m.id === id)!;

describe('Linux sandbox', () => {
  it('tokenizes quotes', () => {
    expect(tokenize(`printf '[Service]\\nRestart=on-failure' "a b" c`)).toEqual([
      'printf',
      '[Service]\\nRestart=on-failure',
      'a b',
      'c',
    ]);
  });

  it('only runs allow-listed commands and refuses chaining', () => {
    expect(run(initShell(), 'rm -rf /').out).toBe('rm: command not supported in this sandbox');
    expect(run(initShell(), 'ls; whoami').out).toMatch(/Only single commands/);
    expect(run(initShell(), 'curl evil.test').out).toMatch(/not supported/);
  });

  it('shows the process on port 8080 and lets deploy kill its own process', () => {
    const s = initShell();
    expect(run(s, 'ss -tlnp').out).toMatch(/0\.0\.0\.0:8080\s+users:\(\("python3",pid=3120\)\)/);
    expect(run(s, 'kill 2210').out).toMatch(/Operation not permitted/);
    const r = run(s, 'kill 3120');
    expect(mission('port-8080').done(r.state)).toBe(true);
  });

  it('applies permission bits for owner, group and others', () => {
    const s = initShell();
    const cfg = s.fs['/etc/cart-svc/config.ini']!;
    expect(modeString(cfg)).toBe('-rw-------');
    expect(canAccess(cfg, 'cart', 4)).toBe(false);
    expect(run(s, 'cat /etc/cart-svc/config.ini').out).toMatch(/Permission denied/);
    expect(run(s, 'chown root:cart /etc/cart-svc/config.ini').out).toMatch(
      /Operation not permitted/,
    );
    const fixed = run(
      s,
      'sudo chown root:cart /etc/cart-svc/config.ini',
      'sudo chmod 640 /etc/cart-svc/config.ini',
    ).state;
    expect(canAccess(fixed.fs['/etc/cart-svc/config.ini']!, 'cart', 4)).toBe(true);
    expect(run(fixed, 'chmod g+w,o+r /etc/cart-svc/config.ini').out).toMatch(
      /Operation not permitted/,
    );
  });

  it('starts cart-svc only after the port is free and the config is readable', () => {
    let s = run(initShell(), 'sudo systemctl start cart-svc').state;
    expect(s.journal.at(-2)?.line).toMatch(/Address already in use/);
    s = run(s, 'kill 3120', 'sudo systemctl start cart-svc').state;
    expect(s.journal.at(-2)?.line).toMatch(/Permission denied/);
    s = run(
      s,
      'sudo chown root:cart /etc/cart-svc/config.ini',
      'sudo chmod 640 /etc/cart-svc/config.ini',
      'sudo systemctl start cart-svc',
    ).state;
    expect(s.units['cart-svc']?.active).toBe('active');
    expect(mission('config-permission').done(s)).toBe(true);
    // A world-readable config does not count as a fix.
    const open = run(s, 'sudo chmod 644 /etc/cart-svc/config.ini').state;
    expect(mission('config-permission').done(open)).toBe(false);
  });

  it('needs a drop-in plus daemon-reload before Restart=on-failure takes effect', () => {
    let s = run(
      initShell(),
      'kill 3120',
      'sudo chown root:cart /etc/cart-svc/config.ini',
      'sudo chmod 640 /etc/cart-svc/config.ini',
      'sudo systemctl start cart-svc',
      'sudo mkdir -p /etc/systemd/system/cart-svc.service.d',
      "printf '[Service]\\nRestart=on-failure' | sudo tee /etc/systemd/system/cart-svc.service.d/restart.conf",
    ).state;
    expect(restartOnDisk(s, 'cart-svc')).toBe('on-failure');
    expect(s.units['cart-svc']?.loadedRestart).toBe('no');
    expect(run(s, 'systemctl status cart-svc').out).toMatch(/daemon-reload/);
    s = run(s, 'sudo systemctl daemon-reload').state;
    expect(mission('restart-on-failure').done(s)).toBe(true);
    const pid = s.units['cart-svc']!.pid!;
    const after = run(s, `sudo kill -9 ${pid}`).state;
    expect(after.units['cart-svc']?.active).toBe('active');
    expect(after.units['cart-svc']?.pid).not.toBe(pid);
  });

  it('does not restart after a clean stop, and fails without a restart policy', () => {
    let s = run(
      initShell(),
      'kill 3120',
      'sudo chmod 644 /etc/cart-svc/config.ini',
      'sudo systemctl start cart-svc',
    ).state;
    const pid = s.units['cart-svc']!.pid!;
    s = run(s, `sudo kill -9 ${pid}`).state;
    expect(s.units['cart-svc']?.active).toBe('failed');
  });

  it('never mutates the input state', () => {
    const s = initShell();
    const snapshot = JSON.stringify(s);
    run(s, 'kill 3120', 'sudo chmod 777 /etc/cart-svc/config.ini');
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});
