import type { Lesson } from '../../../schema';
import { sshFirewallTrustSummary } from '../summaries';

export const sshFirewallTrust: Lesson = {
  ...sshFirewallTrustSummary,

  mentalModel: {
    headline: 'The cloud secures the building; you lock your own doors. Zero trust means every door checks who you are, even the ones inside.',
    body: [
      {
        type: 'p',
        text: 'Under the [[shared-responsibility|shared responsibility model]], the provider secures data centres, hardware and the hypervisor. You secure everything you configure: OS patches, SSH, firewall rules, IAM, and your data. Most cloud breaches are customer-side misconfigurations, not provider failures.',
      },
      {
        type: 'p',
        text: 'Start with SSH on every VM. Use [[ssh-keys|key-based login]] only, turn off password and root login, and reach hosts through a [[bastion-host|bastion]] instead of exposing port 22 to the internet. Then let the host firewall, [[ufw|UFW]], deny everything inbound except what the host serves.',
      },
      {
        type: 'code',
        lang: 'bash',
        caption: 'Stage 2 baseline for ops-01 (SSH only from the bastion at 10.60.0.10)',
        code: '# /etc/ssh/sshd_config.d/10-hardening.conf\n#   PasswordAuthentication no\n#   PermitRootLogin no\nsudo systemctl reload ssh\nsudo ufw default deny incoming\nsudo ufw default allow outgoing\nsudo ufw allow from 10.60.0.10 to any port 22 proto tcp\nsudo ufw allow 443/tcp\nsudo ufw enable',
      },
      {
        type: 'p',
        text: '[[zero-trust|Zero trust]] drops the idea of a safe inside. A [[security-group|security group]] lets only Traefik reach the app nodes, and a Kubernetes [[network-policy|NetworkPolicy]] lets only orders-svc reach orders-db. If storefront is compromised, it still cannot open a connection to the database.',
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Do not lock yourself out',
        text: 'Add the SSH allow rule before `ufw enable`, and keep a second session open while you reload sshd. Test a new login before closing the old one.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Trust boundaries in ShopStack',
    description:
      'Customers reach the CDN and Traefik over TLS. Traefik reaches app pods through a security group. Only orders-svc may reach orders-db, enforced by NetworkPolicy. Engineers reach hosts only through the bastion with SSH keys.',
    nodes: [
      { id: 'user', label: 'Customer', row: 0, col: 0, kind: 'actor' },
      { id: 'edge', label: 'CDN + Traefik', sublabel: 'TLS, WAF', row: 0, col: 1, kind: 'process' },
      { id: 'app', label: 'App pods', sublabel: 'security group', row: 0, col: 2, kind: 'service' },
      { id: 'db', label: 'orders-db', sublabel: 'NetworkPolicy', row: 1, col: 2, kind: 'data' },
      { id: 'bastion', label: 'Bastion', sublabel: 'SSH keys only', row: 1, col: 1, kind: 'process' },
      { id: 'eng', label: 'Engineer', row: 1, col: 0, kind: 'actor' },
    ],
    edges: [
      { from: 'user', to: 'edge', label: '443', step: 1 },
      { from: 'edge', to: 'app', step: 2 },
      { from: 'app', to: 'db', label: 'orders-svc only', step: 3 },
      { from: 'eng', to: 'bastion', label: 'key + MFA', step: 4 },
      { from: 'bastion', to: 'app', label: '22', step: 4 },
    ],
    steps: [
      { step: 1, text: 'The internet may only reach the edge, over TLS.' },
      { step: 2, text: 'App nodes accept traffic only from the edge.' },
      { step: 3, text: 'The database accepts connections only from the service that owns it.' },
      { step: 4, text: 'Admins enter only through the bastion, with keys.' },
    ],
  },

  widget: {
    widgetId: 'threat-model-mapper',
    intro: [{ type: 'p', text: 'Each row is a ShopStack data flow. Decide whether it crosses a trust boundary, then choose the control that fits it.' }],
    tasks: [
      'Which flows start on the internet? What control does each one need?',
      'Mark the flow from orders-svc to orders-db and pick its control.',
      'Which flow needs no extra control, and why is mTLS still acceptable there?',
    ],
  },

  trap: {
    title: 'ufw enable over SSH, with no SSH rule',
    scenario: [{ type: 'p', text: 'An engineer hardens ops-01 over SSH: `ufw default deny incoming`, `ufw allow 443/tcp`, then `ufw enable`.' }],
    symptom: [{ type: 'p', text: 'The SSH session freezes. New connections time out. The nightly Ansible run fails with "unreachable" and the host drifts.' }],
    rootCause: [{ type: 'p', text: 'Default deny took effect before any rule allowed port 22. The firewall did exactly what it was told and dropped the admin’s own connection.' }],
    fix: [{ type: 'p', text: 'Use the provider’s serial console to add `ufw allow from 10.60.0.10 to any port 22 proto tcp`. Then put the [[ufw|UFW]] rules in the Ansible role, with the SSH rule first.' }],
    prevention: [{ type: 'list', items: ['Write firewall rules as code, SSH allow rule first.', 'Keep a second session open during changes.', 'Test a fresh login before disconnecting.'] }],
  },

  quickCheck: [
    {
      id: 'q1-shared',
      type: 'multi',
      prompt: [{ type: 'p', text: 'On a cloud VM, which of these are your responsibility? Select all that apply.' }],
      options: [
        { id: 'a', text: 'Patching the guest OS' },
        { id: 'b', text: 'SSH configuration and firewall rules' },
        { id: 'c', text: 'Physical security of the data centre' },
        { id: 'd', text: 'Who can read your storage buckets' },
      ],
      correct: ['a', 'b', 'd'],
      hints: ['The provider owns what you cannot configure.', 'You cannot visit the data centre.', 'Everything inside your account is yours.'],
      explanation: [{ type: 'p', text: 'The provider secures the physical layer and hypervisor. Everything you configure, including the OS, SSH, firewall and bucket permissions, is yours.' }],
    },
    {
      id: 'q2-ssh',
      type: 'single',
      prompt: [{ type: 'p', text: 'Logs show 240 failed root password attempts per minute against a VM. What is the best long-term fix?' }],
      options: [
        { id: 'a', text: 'Use a longer root password.' },
        { id: 'b', text: 'Disable password and root login, use keys, and allow port 22 only from the bastion.' },
        { id: 'c', text: 'Block each attacking IP as it appears.' },
      ],
      correct: 'b',
      hints: ['Attackers rotate IPs endlessly.', 'What if passwords were not accepted at all?', 'Remove the attack surface, do not just defend it.'],
      explanation: [{ type: 'p', text: 'Key-only login with root disabled makes guessing pointless, and restricting port 22 to the bastion removes internet exposure entirely.' }],
    },
    {
      id: 'q3-zero-trust',
      type: 'single',
      prompt: [{ type: 'p', text: 'storefront is compromised. Which control stops it from connecting to orders-db?' }],
      options: [
        { id: 'a', text: 'A NetworkPolicy that allows only orders-svc to reach orders-db' },
        { id: 'b', text: 'TLS on the public load balancer' },
        { id: 'c', text: 'The cloud provider’s data centre security' },
      ],
      correct: 'a',
      hints: ['The attacker is already inside the cluster.', 'Edge controls do not see pod-to-pod traffic.', 'Segment inside the cluster.'],
      explanation: [{ type: 'p', text: 'Zero trust segments inside the network. A NetworkPolicy limits which pods can reach the database, so a compromised storefront cannot.' }],
    },
    {
      id: 'q4-ufw-order',
      type: 'order',
      prompt: [{ type: 'p', text: 'Put the UFW steps in a safe order when you are connected over SSH.' }],
      items: [
        { id: 'enable', text: 'ufw enable' },
        { id: 'deny', text: 'ufw default deny incoming' },
        { id: 'allow22', text: 'ufw allow from 10.60.0.10 to any port 22 proto tcp' },
        { id: 'test', text: 'Open a new SSH session to confirm access' },
      ],
      correctOrder: ['deny', 'allow22', 'enable', 'test'],
      hints: ['Rules only apply once UFW is enabled.', 'Your SSH rule must exist before enabling.', 'Test before closing your current session.'],
      explanation: [{ type: 'p', text: 'Set the default and add the SSH rule while UFW is still off, then enable it and prove a new login works.' }],
    },
  ],

  glossaryTerms: ['shared-responsibility', 'ssh-keys', 'ufw', 'bastion-host', 'zero-trust', 'security-group', 'network-policy'],
};
