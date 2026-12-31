import type { Lesson } from '../../../schema';
import { linuxFundamentalsSummary } from '../summaries';

export const linuxFundamentals: Lesson = {
  ...linuxFundamentalsSummary,

  mentalModel: {
    headline:
      'A Linux server is a set of processes, owned by users, reading files and listening on ports, supervised by systemd.',
    body: [
      {
        type: 'p',
        text: 'Everything ShopStack runs is, in the end, a [[process]] on a Linux machine. On `app-01` (10.60.1.11), `cart-svc` is a process with a PID, running as the user `cart`. Four questions solve most "it will not start" problems: is it running, what is it listening on, what can it read, and who restarts it when it dies?',
      },
      {
        type: 'p',
        text: 'A program that accepts connections listens on a [[network-port|port]]. Only one process can listen on `0.0.0.0:8080`. If something else got there first, the next one fails with "Address already in use". `ss -tlnp` lists listening TCP sockets and the process behind each.',
      },
      {
        type: 'p',
        text: 'Every file has an owner, a group and [[file-permissions|permission bits]]: read (4), write (2) and execute (1) for the owner, the group and everyone else. `640` means owner read+write, group read, others nothing. A config file holding a database password should be readable by its service and nobody else: that is [[least-privilege|least privilege]]. Changing ownership needs [[sudo]].',
      },
      {
        type: 'p',
        text: '[[systemd]] starts services at boot and watches them. Its unit file says how to start the program and, through the [[systemd-restart|Restart= policy]], whether to start it again after a crash. Edit a unit, and nothing changes until you run [[daemon-reload|systemctl daemon-reload]]. When a service fails, [[journald|journalctl -u]] shows you why.',
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'kill does not always mean "crash"',
        text: 'Plain `kill` sends SIGTERM, a polite request to stop. `kill -9` sends SIGKILL, an immediate end that systemd treats as a failure. See [[signal|signals]].',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'How cart-svc starts on app-01',
    description:
      'systemd reads the cart-svc unit file and drop-ins, starts the cart-svc process as user cart, which reads /etc/cart-svc/config.ini and listens on port 8080. Its output goes to the journal. If it crashes and Restart=on-failure is loaded, systemd starts it again.',
    nodes: [
      {
        id: 'unit',
        label: 'cart-svc.service',
        sublabel: 'unit file + drop-ins',
        row: 0,
        col: 0,
        kind: 'data',
      },
      { id: 'systemd', label: 'systemd', sublabel: 'PID 1', row: 0, col: 1, kind: 'process' },
      {
        id: 'proc',
        label: 'cart-svc process',
        sublabel: 'user cart',
        row: 0,
        col: 2,
        kind: 'service',
      },
      {
        id: 'config',
        label: 'config.ini',
        sublabel: 'root:cart 640',
        row: 1,
        col: 2,
        kind: 'data',
      },
      {
        id: 'port',
        label: '0.0.0.0:8080',
        sublabel: 'listening socket',
        row: 1,
        col: 3,
        kind: 'decision',
      },
      { id: 'journal', label: 'journal', sublabel: 'journalctl -u', row: 1, col: 1, kind: 'data' },
    ],
    edges: [
      { from: 'unit', to: 'systemd', label: 'daemon-reload', step: 1 },
      { from: 'systemd', to: 'proc', label: 'start', step: 2 },
      { from: 'proc', to: 'config', label: 'read', step: 3 },
      { from: 'proc', to: 'port', label: 'bind', step: 4 },
      { from: 'proc', to: 'journal', label: 'logs', step: 5 },
    ],
    steps: [
      {
        step: 1,
        text: 'systemd loads the unit file and any drop-ins. Edits only count after daemon-reload.',
      },
      { step: 2, text: 'It starts the program as the user named in User=.' },
      {
        step: 3,
        text: 'The process must be allowed to read its config. If not: Permission denied.',
      },
      {
        step: 4,
        text: 'It binds port 8080. If another process already holds it: Address already in use.',
      },
      {
        step: 5,
        text: 'Everything it prints lands in the journal, where you find out which of the above went wrong.',
      },
    ],
  },

  widget: {
    widgetId: 'linux-sandbox',
    intro: [
      {
        type: 'p',
        text: 'You are logged in to app-01 as `deploy`. cart-svc is down. The sandbox understands a fixed set of commands (type `help`), and nothing you type runs on a real machine. On a phone, tap the chips to fill in commands.',
      },
    ],
    tasks: [
      'Complete the three missions on the right, in order.',
      'After mission 3, run `sudo kill -9` on the cart-svc PID and check `systemctl status cart-svc`.',
      'Try `cat /etc/cart-svc/config.ini` as deploy. Why is it still denied after you fixed the service?',
    ],
  },

  trap: {
    title: 'chmod 777 at 2 a.m.',
    scenario: [
      {
        type: 'p',
        text: 'cart-svc fails after a config change with "Permission denied". The on-call engineer runs `chmod -R 777 /etc/cart-svc` and the service starts. Incident closed.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'Weeks later a security review finds the database password readable by every user and process on app-01, including a vulnerable image-resizing tool that was later exploited. The leaked password is in an attacker’s hands.',
      },
      {
        type: 'code',
        lang: 'bash',
        code: '$ ls -l /etc/cart-svc/config.ini\n-rwxrwxrwx 1 root root 108 config.ini',
        caption: 'Readable, writable and executable by everyone.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'The real problem was narrow: user `cart` could not read one file. 777 fixed it by giving every user every right, the opposite of [[least-privilege|least privilege]]. Write access for everyone also means anyone could change the config.',
      },
    ],
    fix: [
      {
        type: 'code',
        lang: 'bash',
        code: 'sudo chown root:cart /etc/cart-svc/config.ini\nsudo chmod 640 /etc/cart-svc/config.ini\nsudo systemctl restart cart-svc\njournalctl -u cart-svc -n 20',
        caption: 'Root can write, the cart group can read, nobody else can do anything.',
      },
      { type: 'p', text: 'Then rotate the database password, because it must be assumed leaked.' },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Read the journal first: it names the exact file and user.',
          'Grant the smallest permission to the smallest group. Never use 777.',
          'Manage file ownership and modes in configuration management, so a manual fix gets corrected or flagged.',
          'Keep secrets out of world-readable paths, and rotate any secret that was exposed.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-port',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'cart-svc logs "Address already in use: 0.0.0.0:8080". Which command shows which process holds the port?',
        },
      ],
      options: [
        { id: 'a', text: 'ps aux' },
        { id: 'b', text: 'ss -tlnp' },
        { id: 'c', text: 'ls -l /etc/cart-svc' },
      ],
      correct: 'b',
      hints: [
        'You need a list of sockets, not a list of files.',
        'ss shows sockets; the flags pick TCP, listening, numeric and process.',
        '-t TCP, -l listening, -n numeric ports, -p process.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'ss -tlnp lists listening TCP sockets with the owning process and PID. ps aux lists processes but not their ports.',
        },
      ],
    },
    {
      id: 'q2-octal',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'config.ini is owned by root:cart. Which mode lets root read and write, the cart group read, and everyone else nothing?',
        },
      ],
      options: [
        { id: 'a', text: '777' },
        { id: 'b', text: '640' },
        { id: 'c', text: '604' },
        { id: 'd', text: '600' },
      ],
      correct: 'b',
      hints: [
        'Three digits: owner, group, others.',
        'read = 4, write = 2, execute = 1. Add them per digit.',
        'Owner rw = 6, group r = 4, others none = 0.',
      ],
      explanation: [
        {
          type: 'p',
          text: '640: owner 6 (read+write), group 4 (read), others 0. 600 would lock out the cart group, 604 would expose it to everyone, and 777 gives everyone everything.',
        },
      ],
    },
    {
      id: 'q3-restart-steps',
      type: 'order',
      prompt: [{ type: 'p', text: 'Put the steps to make cart-svc restart on failure in order.' }],
      items: [
        { id: 'reload', text: 'sudo systemctl daemon-reload' },
        { id: 'verify', text: 'systemctl status cart-svc shows Restart: on-failure' },
        { id: 'dropin', text: 'Write Restart=on-failure in a drop-in under cart-svc.service.d/' },
        { id: 'mkdir', text: 'sudo mkdir -p /etc/systemd/system/cart-svc.service.d' },
      ],
      correctOrder: ['mkdir', 'dropin', 'reload', 'verify'],
      hints: [
        'The drop-in file needs a directory to live in.',
        'systemd ignores the new file until it re-reads its configuration.',
        'Create the directory, write the file, reload, then check.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Create the drop-in directory, write the override, run daemon-reload so systemd reads it, then confirm with status.',
        },
      ],
    },
    {
      id: 'q4-sigkill',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'With Restart=on-failure loaded, which command makes systemd start cart-svc again on its own?',
        },
      ],
      options: [
        { id: 'a', text: 'sudo systemctl stop cart-svc' },
        { id: 'b', text: 'sudo kill -9 <cart-svc pid>' },
        { id: 'c', text: 'Both of them.' },
      ],
      correct: 'b',
      hints: [
        'on-failure restarts only after an unclean exit.',
        'systemctl stop is a deliberate, clean stop.',
        'SIGKILL ends the process abruptly, which systemd counts as a failure.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'kill -9 is an abnormal exit, so on-failure restarts the service. systemctl stop is an intentional stop, and systemd will not undo it.',
        },
      ],
    },
  ],

  glossaryTerms: [
    'process',
    'network-port',
    'file-permissions',
    'least-privilege',
    'sudo',
    'signal',
    'systemd',
    'systemd-restart',
    'daemon-reload',
    'journald',
  ],
};
