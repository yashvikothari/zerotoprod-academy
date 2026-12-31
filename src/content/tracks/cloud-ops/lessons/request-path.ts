import type { Lesson } from '../../../schema';
import { requestPathSummary } from '../summaries';

export const requestPath: Lesson = {
  ...requestPathSummary,

  mentalModel: {
    headline: 'A web request is a relay race. Each runner has one job, and an error message tells you which runner dropped the baton.',
    body: [
      {
        type: 'p',
        text: 'When a customer opens shop.shopstack.example and pays, at least six systems touch the request. Knowing their order turns "the site is broken" into "DNS is fine, TLS is fine, the load balancer has no healthy targets".',
      },
      {
        type: 'list',
        ordered: true,
        items: [
          '**DNS**: the browser asks a resolver for the name. [[dns-records|Records]] answer: a CNAME to the CDN, then an A record with an IP. Answers are cached for their TTL, so a change can take hours to reach everyone.',
          '**Transport**: the browser opens a [[tcp-udp|TCP]] connection to port 443. Ports pick the program on the other side. DNS itself usually uses UDP port 53.',
          '**TLS**: the [[tls-handshake|handshake]] proves the server owns the name, using a certificate. [[acme|ACME]] issues and renews those certificates automatically; DNS-01 does it with a TXT record.',
          '**CDN**: the [[cdn|CDN]] edge [[tls-termination|terminates TLS]], answers cached images itself, and forwards API calls to the origin.',
          '**Load balancer and proxy**: an [[l4-l7|L4 load balancer]] spreads TCP connections over healthy edge nodes; an L7 proxy such as Traefik routes by host and path to the right Kubernetes Service.',
          '**Pod and the way out**: the pod handles checkout and calls the card processor. Private pods go out through a NAT gateway, so the processor sees one fixed source IP.',
        ],
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Read the error, find the hop',
        text: 'Certificate warning: TLS. Timeout to an old IP: DNS. 502: a proxy could not reach a healthy backend. 404 in plain text from the proxy: no route matched. 503: no ready pods. A checkout that hangs and then fails: often the way out.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'One checkout request, end to end',
    description:
      'The browser at 198.51.100.42 resolves shop.shopstack.example through DNS to the CDN. The CDN forwards to the load balancer on 203.0.113.20, which sends it to Traefik on an edge node. Traefik routes to a payments pod, which calls the card processor through the NAT gateway.',
    nodes: [
      { id: 'browser', label: 'Browser', sublabel: '198.51.100.42', row: 0, col: 0, kind: 'actor' },
      { id: 'dns', label: 'DNS', sublabel: 'CNAME → CDN', row: 1, col: 0, kind: 'data' },
      { id: 'cdn', label: 'CDN edge', sublabel: 'TLS, cache', row: 0, col: 1, kind: 'service' },
      { id: 'lb', label: 'Load balancer', sublabel: '203.0.113.20 (L4)', row: 0, col: 2, kind: 'process' },
      { id: 'traefik', label: 'Traefik', sublabel: 'Host + PathPrefix (L7)', row: 1, col: 2, kind: 'process' },
      { id: 'pod', label: 'payments pod', sublabel: '10.60.4.0/22', row: 1, col: 3, kind: 'service' },
      { id: 'nat', label: 'NAT gateway', sublabel: 'egress 203.0.113.50', row: 0, col: 3, kind: 'process' },
    ],
    edges: [
      { from: 'browser', to: 'dns', label: 'lookup', step: 1 },
      { from: 'browser', to: 'cdn', label: 'TLS :443', step: 2 },
      { from: 'cdn', to: 'lb', label: '/api', step: 3 },
      { from: 'lb', to: 'traefik', label: 'healthy node', step: 4 },
      { from: 'traefik', to: 'pod', label: 'route', step: 5 },
      { from: 'pod', to: 'nat', label: 'to processor', step: 6 },
    ],
    steps: [
      { step: 1, text: 'The resolver returns the CDN address for shop.shopstack.example.' },
      { step: 2, text: 'The browser opens TCP to port 443 and completes the TLS handshake with the CDN.' },
      { step: 3, text: 'The CDN serves cached assets itself and forwards /api requests to the origin.' },
      { step: 4, text: 'The load balancer picks a healthy edge node.' },
      { step: 5, text: 'Traefik matches the host and path and forwards to a Ready payments pod.' },
      { step: 6, text: 'The pod calls the card processor through the NAT gateway’s fixed IP.' },
    ],
  },

  widget: {
    widgetId: 'packet-path-builder',
    intro: [{ type: 'p', text: 'The hops start in the wrong order. Fix the order, then break one thing at a time and read the symptom the request produces.' }],
    tasks: [
      'Put the eight hops in order until the trace runs.',
      'Break each hop in turn. Write down the symptom for each: this is your triage cheat sheet.',
      'Break both the Traefik rule and the NAT route. Which failure do you see, and why only that one?',
    ],
  },

  trap: {
    title: 'The DNS change that only half the customers saw',
    scenario: [{ type: 'p', text: 'ShopStack moves its origin to a new load balancer. The old one is switched off at 10:00, right after the A record is updated. The record had a TTL of 86,400 seconds.' }],
    symptom: [
      { type: 'p', text: 'For hours, some customers time out while others are fine. Monitoring from inside the office looks healthy, because the office resolver already has the new answer.' },
      { type: 'code', lang: 'bash', code: '$ dig +short shop.shopstack.example @10.60.0.53\n203.0.113.20\n$ dig +short shop.shopstack.example @198.51.100.53\n198.51.100.9   # still the old address, cached for up to 24 h' },
    ],
    rootCause: [{ type: 'p', text: 'Resolvers may cache an answer for its whole TTL. With a 24-hour [[dns-records|TTL]], turning off the old address the moment the record changed broke everyone whose resolver still had the old answer.' }],
    fix: [{ type: 'p', text: 'Turn the old load balancer back on until the old TTL has fully passed. Next time, lower the TTL to 300 seconds a day before the move, change the record, wait at least one old TTL, then retire the old endpoint.' }],
    prevention: [
      {
        type: 'list',
        items: ['Lower TTLs well ahead of planned changes, and raise them again afterwards.', 'Run the old and new endpoints in parallel for at least one TTL.', 'Check DNS from outside your own network (several public resolvers), not only from the office.'],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-symptom-hop',
      type: 'single',
      prompt: [{ type: 'p', text: 'Customers get "502 Bad Gateway" from the load balancer. Which hop is the first suspect?' }],
      options: [
        { id: 'a', text: 'DNS' },
        { id: 'b', text: 'The load balancer’s targets: none pass the health check' },
        { id: 'c', text: 'The browser' },
      ],
      correct: 'b',
      hints: ['Who produced the 502?', 'A proxy returns 502 when it cannot get a valid answer from what is behind it.', 'The load balancer answered, so DNS and TLS to it worked. Look at its target health.'],
      explanation: [{ type: 'p', text: 'A 502 comes from a proxy that could not reach a working backend. DNS and the connection to the load balancer worked, otherwise you would not get its 502 page.' }],
    },
    {
      id: 'q2-dns-record',
      type: 'single',
      prompt: [{ type: 'p', text: 'Which record type does ACME DNS-01 use to prove you control shopstack.example?' }],
      options: [
        { id: 'a', text: 'MX' },
        { id: 'b', text: 'TXT' },
        { id: 'c', text: 'A' },
      ],
      correct: 'b',
      hints: ['The proof is a random token the certificate authority gives you.', 'You need a record type that holds arbitrary text.', 'It is the record type also used for ownership checks and SPF.'],
      explanation: [{ type: 'p', text: 'DNS-01 asks you to publish a token in a TXT record at _acme-challenge.shopstack.example. It works for wildcard certificates and for servers the authority cannot reach directly.' }],
    },
    {
      id: 'q3-l4-l7',
      type: 'single',
      prompt: [{ type: 'p', text: 'You need to send /api to one service and /images to another on the same host name. What do you need?' }],
      options: [
        { id: 'a', text: 'A layer 4 load balancer' },
        { id: 'b', text: 'A layer 7 proxy such as Traefik' },
        { id: 'c', text: 'A second IP address' },
      ],
      correct: 'b',
      hints: ['Where is the path written?', 'The path is part of the HTTP request, inside the TCP stream.', 'Only something that reads HTTP can route on it.'],
      explanation: [{ type: 'p', text: 'Routing by path needs to read HTTP, which is layer 7. A layer 4 balancer only sees addresses and ports.' }],
    },
    {
      id: 'q4-order',
      type: 'order',
      prompt: [{ type: 'p', text: 'Put these steps of an HTTPS request in order.' }],
      items: [
        { id: 'tls', text: 'TLS handshake and certificate check' },
        { id: 'http', text: 'HTTP request is sent' },
        { id: 'dns', text: 'DNS lookup' },
        { id: 'tcp', text: 'TCP connection to port 443' },
      ],
      correctOrder: ['dns', 'tcp', 'tls', 'http'],
      hints: ['You cannot connect to something before you know its address.', 'Encryption needs a connection to run over.', 'Name, connection, encryption, then the request itself.'],
      explanation: [{ type: 'p', text: 'Resolve the name, open TCP, set up TLS on that connection, then send HTTP inside the encrypted channel.' }],
    },
  ],

  glossaryTerms: ['tcp-udp', 'dns-records', 'tls-handshake', 'acme', 'tls-termination', 'cdn', 'l4-l7'],
};
