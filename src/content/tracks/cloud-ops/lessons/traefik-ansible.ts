import type { Lesson } from '../../../schema';
import { traefikAnsibleSummary } from '../summaries';

export const traefikAnsible: Lesson = {
  ...traefikAnsibleSummary,

  mentalModel: {
    headline: 'Traefik decides where each request goes. Ansible decides what each server looks like. Both read their instructions from files you keep in Git.',
    body: [
      {
        type: 'p',
        text: 'ShopStack’s edge server edge-01 (10.60.0.10) runs [[traefik|Traefik]], a reverse proxy. An entrypoint listens on port 443. A router matches a rule such as `Host(`shop.shopstack.example`) && PathPrefix(`/catalog`)` and hands the request to a service, which forwards it to the backends. A certificate resolver gets and renews the TLS certificate through [[acme|ACME]], so nobody copies certificate files by hand.',
      },
      {
        type: 'p',
        text: 'Traefik’s routes live in files. Who writes those files? If the answer is "whoever SSHed in last", every edge server slowly becomes different. That is [[config-drift-vm|configuration drift]].',
      },
      {
        type: 'p',
        text: '[[ansible|Ansible]] describes the desired state of a server (packages, users, firewall rules, templated config files) in playbooks kept in Git. Running a playbook changes only what differs, so running it twice is safe. When ansible-pull runs every night, any hand edit to a managed file is put back. That is not Ansible being difficult: it is a drift guard doing its job.',
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Preview before you apply',
        text: '`ansible-playbook site.yml --check --diff` shows every change Ansible would make without making it. Use it before any run you are unsure about.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Git drives both the routes and the server',
    description:
      'Engineers change an Ansible role in Git through a pull request. ansible-pull on edge-01 renders the Traefik dynamic config from the template. Traefik reads the file and routes shop.shopstack.example/catalog to the catalog service, using a certificate from the ACME resolver.',
    nodes: [
      { id: 'pr', label: 'Pull request', sublabel: 'roles/traefik/templates', row: 0, col: 0, kind: 'actor' },
      { id: 'ansible', label: 'ansible-pull', sublabel: 'nightly on edge-01', row: 0, col: 1, kind: 'process' },
      { id: 'file', label: 'catalog.yml', sublabel: 'Traefik dynamic config', row: 1, col: 1, kind: 'data' },
      { id: 'traefik', label: 'Traefik', sublabel: 'router + certResolver', row: 1, col: 2, kind: 'service' },
      { id: 'svc', label: 'catalog service', sublabel: 'backends', row: 0, col: 2, kind: 'service' },
    ],
    edges: [
      { from: 'pr', to: 'ansible', label: 'merge', step: 1 },
      { from: 'ansible', to: 'file', label: 'render template', step: 2 },
      { from: 'file', to: 'traefik', label: 'file provider', step: 3 },
      { from: 'traefik', to: 'svc', label: 'Host + PathPrefix', step: 4 },
    ],
    steps: [
      { step: 1, text: 'A reviewed change to the template is merged.' },
      { step: 2, text: 'ansible-pull renders it into Traefik’s config directory, and reverts any hand edit.' },
      { step: 3, text: 'Traefik notices the file change and reloads routes without a restart.' },
      { step: 4, text: 'Requests matching the rule go to the catalog service over TLS.' },
    ],
  },

  widget: {
    widgetId: 'drill-traefik-drift',
    intro: [{ type: 'p', text: 'A route on edge-01 keeps breaking every morning. Investigate like an operator: inspect first, then change the right thing in the right place.' }],
    tasks: ['Find out whether TLS, routing or something else is wrong.', 'Find what keeps undoing yesterday’s fix.', 'Fix it so tomorrow’s Ansible run changes nothing.'],
  },

  trap: {
    title: 'The hotfix that lasted until 03:00',
    scenario: [{ type: 'p', text: 'A teammate fixes a broken Traefik route by editing the file on edge-01 directly. It works, and the ticket is closed.' }],
    symptom: [{ type: 'p', text: 'At 03:00 the route breaks again. The next morning someone disables the Ansible timer "because it keeps breaking things". Two weeks later a firewall change never reaches edge-01.' }],
    rootCause: [{ type: 'p', text: 'The file was managed by [[ansible|Ansible]], so the hand edit was [[config-drift-vm|drift]] and was reverted. Disabling the reconcile run turned a one-file problem into a server that silently stopped receiving any configuration.' }],
    fix: [
      { type: 'p', text: 'Re-enable the timer, change the template in Git, preview, then apply.' },
      { type: 'code', lang: 'bash', code: 'sudo systemctl enable --now ansible-pull.timer\nansible-playbook edge.yml --limit edge-01 --check --diff\nansible-playbook edge.yml --limit edge-01' },
    ],
    prevention: [{ type: 'list', items: ['Put a "managed by Ansible, edit in Git" header at the top of every rendered file.', 'Alert when a reconcile run reports unexpected changes, so drift is visible.', 'Never disable a reconcile loop to keep a manual fix.'] }],
  },

  quickCheck: [
    {
      id: 'q1-rule',
      type: 'single',
      prompt: [{ type: 'p', text: 'Traefik answers /catalog with a plain-text 404, and the certificate is valid. What is most likely wrong?' }],
      options: [
        { id: 'a', text: 'DNS' },
        { id: 'b', text: 'No router rule matches the host and path' },
        { id: 'c', text: 'The TLS certificate resolver' },
      ],
      correct: 'b',
      hints: ['Traefik itself replied, so DNS and TLS worked.', 'A 404 from the proxy means it found nowhere to send the request.', 'Check the router rules.'],
      explanation: [{ type: 'p', text: 'Traefik’s own 404 means no router matched. Read the rule (Host and PathPrefix) on the dashboard or API.' }],
    },
    {
      id: 'q2-idempotent',
      type: 'single',
      prompt: [{ type: 'p', text: 'You run the same Ansible playbook twice in a row on a server that already matches it. What happens on the second run?' }],
      options: [
        { id: 'a', text: 'Everything is reinstalled.' },
        { id: 'b', text: 'Nothing changes: every task reports ok.' },
        { id: 'c', text: 'It fails because the work is already done.' },
      ],
      correct: 'b',
      hints: ['Ansible describes a desired state, not a list of commands.', 'Tasks check the current state before acting.', 'That property is called idempotency.'],
      explanation: [{ type: 'p', text: 'Idempotent tasks only change what differs. The second run finds nothing to do, which is what makes scheduled reconcile runs safe.' }],
    },
    {
      id: 'q3-drift',
      type: 'single',
      prompt: [{ type: 'p', text: 'Ansible reverts your manual fix every night. What is the right response?' }],
      options: [
        { id: 'a', text: 'Disable the nightly run.' },
        { id: 'b', text: 'Make the fix in the Ansible role in Git, preview with --check --diff, then apply.' },
        { id: 'c', text: 'Make the file immutable with chattr +i.' },
      ],
      correct: 'b',
      hints: ['Where is the source of truth for that file?', 'The revert shows the drift guard is working.', 'Change the declaration, not the server.'],
      explanation: [{ type: 'p', text: 'The fix belongs where the file is generated. Fighting the tool (disabling it or locking the file) leaves the server drifting from every other server.' }],
    },
    {
      id: 'q4-acme',
      type: 'single',
      prompt: [{ type: 'p', text: 'Why use a certificate resolver (ACME) in Traefik instead of copying certificate files to the server?' }],
      options: [
        { id: 'a', text: 'Certificates are renewed automatically, so nobody forgets an expiry date.' },
        { id: 'b', text: 'ACME certificates do not expire.' },
        { id: 'c', text: 'It makes TLS optional.' },
      ],
      correct: 'a',
      hints: ['What usually causes certificate outages?', 'Certificates expire; people forget.', 'Automation renews them well before expiry.'],
      explanation: [{ type: 'p', text: 'ACME certificates are short-lived (often 90 days) but renewed automatically, which removes the most common cause of TLS outages: a forgotten renewal.' }],
    },
  ],

  glossaryTerms: ['traefik', 'ansible', 'config-drift-vm'],
};
