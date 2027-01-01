import type { Lesson } from '../../../schema';
import { vpcCidrSummary } from '../summaries';

export const vpcCidr: Lesson = {
  ...vpcCidrSummary,

  mentalModel: {
    headline: 'A VPC is your own private address book. CIDR math decides how many addresses each neighbourhood gets, and route tables decide which ones can reach the outside.',
    body: [
      {
        type: 'p',
        text: 'ShopStack’s [[vpc|VPC]] owns 10.60.0.0/21. In [[cidr|CIDR]] notation the /21 means the first 21 bits are fixed and the last 11 are free: 2^11 = 2,048 addresses, from 10.60.0.0 to 10.60.7.255. Each extra prefix bit halves the block: a /24 has 256, a /26 has 64.',
      },
      {
        type: 'p',
        text: 'You split the VPC into subnets. Cloud networks typically keep 5 addresses per subnet (network, router, DNS, a spare and broadcast), so a /27 gives 27 usable addresses, not 32. Blocks must be aligned: a /22 can only start at a multiple of 1,024 addresses.',
      },
      {
        type: 'p',
        text: 'What makes a subnet [[subnet-tiers|public or private]] is its route table, not its name. A public subnet sends 0.0.0.0/0 to an [[nat-gateway|internet gateway]]. A private subnet sends it to a NAT gateway: pods can call out, nothing can call in. A data subnet has no internet route at all.',
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Plan for peering',
        text: 'Two networks with overlapping ranges cannot be connected. Choosing 10.60.0.0/21 for everything, everywhere, means the day you need a VPN or a second region, you renumber.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Three subnet tiers in 10.60.0.0/21',
    description:
      'The internet gateway connects the public edge subnet 10.60.0.0/24 to the internet. The private app subnet and the pod network 10.60.4.0/22 reach out only through the NAT gateway in the public subnet. The data subnet 10.60.2.0/24 has no internet route.',
    nodes: [
      { id: 'igw', label: 'Internet gateway', sublabel: 'both directions', row: 0, col: 0, kind: 'process' },
      { id: 'public', label: 'Public edge', sublabel: '10.60.0.0/24', row: 0, col: 1, kind: 'service' },
      { id: 'nat', label: 'NAT gateway', sublabel: 'in public subnet', row: 0, col: 2, kind: 'process' },
      { id: 'private', label: 'App + pods', sublabel: '10.60.1.0/24, 10.60.4.0/22', row: 1, col: 2, kind: 'service' },
      { id: 'data', label: 'Data', sublabel: '10.60.2.0/24, no route out', row: 1, col: 1, kind: 'data' },
    ],
    edges: [
      { from: 'igw', to: 'public', label: '0.0.0.0/0', step: 1 },
      { from: 'private', to: 'nat', label: '0.0.0.0/0', step: 2 },
      { from: 'nat', to: 'public', step: 2 },
      { from: 'private', to: 'data', label: 'local only', step: 3 },
    ],
    steps: [
      { step: 1, text: 'Only the public subnet routes directly to and from the internet.' },
      { step: 2, text: 'Private subnets route outbound traffic through the NAT gateway, which sits in the public subnet.' },
      { step: 3, text: 'The data subnet is reachable only from inside the VPC.' },
    ],
  },

  widget: {
    widgetId: 'cidr-calculator',
    intro: [{ type: 'p', text: 'Start with ShopStack’s 10.60.0.0/21. Split it, check overlaps, then plan subnets by how many hosts each tier needs.' }],
    tasks: ['How many /24 subnets fit in the /21? How many usable addresses does each /24 have in the cloud?', 'Check whether 10.60.4.0/22 overlaps 10.60.6.0/24, then 10.60.2.0/24.', 'Raise the pods subnet to 2,000 hosts. What does the planner say, and why?'],
  },

  trap: {
    title: 'The private subnet that could not reach the card processor',
    scenario: [{ type: 'p', text: 'During a clean-up, someone deletes the "unused" route 0.0.0.0/0 → NAT gateway from the private route table, because "private subnets should not reach the internet anyway".' }],
    symptom: [{ type: 'p', text: 'Browsing works and the API answers, but every checkout hangs for 30 seconds and fails with 504. Payments logs show connection timeouts to the card processor.' }],
    rootCause: [{ type: 'p', text: '"Private" means nothing can start a connection inbound. Outbound calls to the processor still need a route, and the [[nat-gateway|NAT gateway]] was that route.' }],
    fix: [{ type: 'p', text: 'Restore the default route to the NAT gateway in the private route table, and confirm the processor’s allow-list still has the NAT’s public IP.' }],
    prevention: [{ type: 'list', items: ['Manage route tables as code, with review.', 'Monitor an outbound synthetic check from a private subnet.', 'Write down why each route exists, next to the route.'] }],
  },

  quickCheck: [
    {
      id: 'q1-size',
      type: 'numeric',
      prompt: [{ type: 'p', text: 'How many addresses does a /26 contain in total?' }],
      unit: 'addresses',
      answer: 64,
      tolerance: 0,
      hints: ['How many bits are left for hosts?', 'IPv4 has 32 bits; 32 - 26 free bits.', '2 to the power of 6.'],
      explanation: [{ type: 'p', text: '32 - 26 = 6 free bits, so 2^6 = 64 addresses. In a cloud subnet 59 are usable.' }],
    },
    {
      id: 'q2-public',
      type: 'single',
      prompt: [{ type: 'p', text: 'What makes a subnet "public"?' }],
      options: [
        { id: 'a', text: 'Its name includes "public".' },
        { id: 'b', text: 'Its route table sends 0.0.0.0/0 to an internet gateway.' },
        { id: 'c', text: 'It uses addresses outside the private ranges.' },
      ],
      correct: 'b',
      hints: ['Names do not change how packets move.', 'Routing decides where traffic for other networks goes.', 'Look at the default route.'],
      explanation: [{ type: 'p', text: 'A subnet is public when its default route points at an internet gateway. Its addresses can still be private ones, with public IPs mapped onto them.' }],
    },
    {
      id: 'q3-overlap',
      type: 'single',
      prompt: [{ type: 'p', text: 'Does 10.60.4.0/22 overlap 10.60.6.0/24?' }],
      options: [
        { id: 'a', text: 'Yes: the /22 covers 10.60.4.0 to 10.60.7.255.' },
        { id: 'b', text: 'No: they start at different addresses.' },
      ],
      correct: 'a',
      hints: ['Work out where the /22 ends.', 'A /22 has 1,024 addresses: four /24s.', '10.60.4, .5, .6 and .7 are all inside it.'],
      explanation: [{ type: 'p', text: 'A /22 starting at 10.60.4.0 covers four /24 blocks, 10.60.4.0 through 10.60.7.255, so 10.60.6.0/24 is inside it.' }],
    },
    {
      id: 'q4-nat',
      type: 'multi',
      prompt: [{ type: 'p', text: 'What does a NAT gateway do for a private subnet? Select all that apply.' }],
      options: [
        { id: 'a', text: 'Lets pods start outbound connections to the internet' },
        { id: 'b', text: 'Gives outbound traffic one fixed public source IP' },
        { id: 'c', text: 'Lets anyone on the internet connect in to the pods' },
      ],
      correct: ['a', 'b'],
      hints: ['NAT rewrites source addresses on the way out.', 'Replies come back through it; new inbound connections do not.', 'Inbound access would make the subnet public.'],
      explanation: [{ type: 'p', text: 'NAT allows outbound connections and their replies, from a shared public IP. It does not accept new inbound connections.' }],
    },
  ],

  glossaryTerms: ['vpc', 'cidr', 'subnet-tiers', 'nat-gateway'],
};
