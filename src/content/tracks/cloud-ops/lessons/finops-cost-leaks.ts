import type { Lesson } from '../../../schema';
import { finopsSummary } from '../summaries';

export const finopsCostLeaks: Lesson = {
  ...finopsSummary,

  mentalModel: {
    headline: 'Cloud bills grow from things nobody is looking at: leftovers, traffic taking the expensive path, and capacity sized for a peak that lasts an hour.',
    body: [
      {
        type: 'p',
        text: 'Most ShopStack cost leaks fall into three groups. [[orphaned-resource|Orphaned resources]]: volumes left behind by deleted nodes, snapshots nobody expires, load balancers for finished campaigns. Expensive paths: [[egress-cost|egress and data processing]] charges, such as pod traffic to the object store going through the NAT gateway. Oversizing: machines sized for the nightly report job, running all day at 7% CPU.',
      },
      {
        type: 'p',
        text: 'A [[cdn|CDN]] is only cheap if it actually caches. Product images sent with `Cache-Control: no-store` make every view an origin request, and you pay egress twice.',
      },
      {
        type: 'p',
        text: 'Cutting cost is risky. The expensive 1 TB volume may be the production database; the oldest snapshot may be on legal hold. Read tags and attachments before deleting, and prefer fixing the path or the size over deleting outright.',
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Tags make cost visible',
        text: 'Every resource gets owner, service and expiry tags at creation. Untagged resources show up in a weekly report, so leftovers are found in days, not quarters.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Where the money leaks',
    description:
      'Private pods send object-storage traffic through the NAT gateway, which charges per GB, instead of a private storage endpoint. The CDN misses most image requests and forwards them to the origin, adding egress. Unattached volumes and old snapshots bill with no traffic at all.',
    nodes: [
      { id: 'pods', label: 'Private pods', sublabel: '10.60.4.0/22', row: 0, col: 0, kind: 'service' },
      { id: 'nat', label: 'NAT gateway', sublabel: 'per-GB processing', row: 0, col: 1, kind: 'process' },
      { id: 'store', label: 'Object store', sublabel: 'same region', row: 0, col: 2, kind: 'data' },
      { id: 'endpoint', label: 'Private endpoint', sublabel: 'no NAT charge', row: 1, col: 1, kind: 'process' },
      { id: 'idle', label: 'Idle leftovers', sublabel: 'volumes, snapshots, LBs', row: 1, col: 2, kind: 'data' },
    ],
    edges: [
      { from: 'pods', to: 'nat', label: '17 TB/month', step: 1 },
      { from: 'nat', to: 'store', step: 1 },
      { from: 'pods', to: 'endpoint', label: 'fixed path', step: 2 },
      { from: 'endpoint', to: 'store', step: 2 },
    ],
    steps: [
      { step: 1, text: 'Today: storage traffic takes the NAT path and pays per-GB processing.' },
      { step: 2, text: 'Fix: route it through a private storage endpoint. Same data, a fraction of the cost.' },
    ],
  },

  widget: {
    widgetId: 'finops-hunter',
    intro: [{ type: 'p', text: 'Here is a month of ShopStack infrastructure. Decide what to keep, delete or fix. Results appear once every line has a decision.' }],
    tasks: ['Decide on every line, then read the results.', 'Which two lines save the most money, and why are they "fix", not "delete"?', 'Which lines look wasteful but must stay?'],
  },

  trap: {
    title: 'The clean-up script that deleted the audit evidence',
    scenario: [{ type: 'p', text: 'To cut storage cost, a script deletes every snapshot older than 35 days, the documented backup retention.' }],
    symptom: [{ type: 'p', text: 'Storage cost drops, and three months later the auditors ask for the Q4 orders snapshot referenced in the compliance evidence register. It is gone.' }],
    rootCause: [{ type: 'p', text: 'One snapshot carried a legal-hold tag with a 7-year retention. The script used age alone and ignored tags: an [[orphaned-resource|orphan]] check without an ownership check.' }],
    fix: [{ type: 'p', text: 'Nothing restores a deleted snapshot. Record the gap with the auditors, then rewrite the job to skip anything tagged legal-hold or with a retention longer than its age, and to report before deleting.' }],
    prevention: [{ type: 'list', items: ['Deletion jobs run in report mode first and need approval for anything tagged.', 'Use provider lifecycle and retention-lock features for legal holds instead of hoping scripts read tags.', 'Review the top 10 cost lines monthly with their owners.'] }],
  },

  quickCheck: [
    {
      id: 'q1-nat',
      type: 'single',
      prompt: [{ type: 'p', text: 'The NAT gateway bill is 940 a month, and almost all its traffic goes to the object store in the same region. Best fix?' }],
      options: [
        { id: 'a', text: 'Delete the NAT gateway.' },
        { id: 'b', text: 'Route storage traffic through a private storage endpoint.' },
        { id: 'c', text: 'Move pods to a public subnet.' },
      ],
      correct: 'b',
      hints: ['The traffic is needed; the path is the problem.', 'Deleting the NAT breaks all outbound calls.', 'There is a path to the object store that skips the gateway.'],
      explanation: [{ type: 'p', text: 'A private endpoint keeps the same traffic off the NAT gateway’s per-GB processing charge. Deleting the NAT or making pods public creates outages and security problems.' }],
    },
    {
      id: 'q2-cdn',
      type: 'single',
      prompt: [{ type: 'p', text: 'The CDN hit ratio is 31% and images are served with Cache-Control: no-store. What happens to cost and speed when you fix the header?' }],
      options: [
        { id: 'a', text: 'Both get worse.' },
        { id: 'b', text: 'Origin egress drops and pages get faster, because the edge serves images itself.' },
        { id: 'c', text: 'Nothing changes; CDNs ignore headers.' },
      ],
      correct: 'b',
      hints: ['What does no-store tell the CDN?', 'If it cannot store, every request goes to the origin.', 'Allowing caching moves traffic to the edge.'],
      explanation: [{ type: 'p', text: 'With a long max-age on hashed image URLs, the CDN answers most requests from the edge: less origin egress, lower latency.' }],
    },
    {
      id: 'q3-delete',
      type: 'multi',
      prompt: [{ type: 'p', text: 'Which should you check before deleting an old, expensive-looking resource? Select all that apply.' }],
      options: [
        { id: 'a', text: 'Whether it is attached to something running' },
        { id: 'b', text: 'Retention or legal-hold tags' },
        { id: 'c', text: 'Its owner tag, and asking the owner' },
        { id: 'd', text: 'Only its age' },
      ],
      correct: ['a', 'b', 'c'],
      hints: ['Age says when it was created, not whether it is needed.', 'Look at attachments, tags and who owns it.', 'One option is the mistake from the trap.'],
      explanation: [{ type: 'p', text: 'Attachments, retention tags and owners tell you whether a resource is a leak or load-bearing. Age alone is how audit evidence gets deleted.' }],
    },
  ],

  glossaryTerms: ['egress-cost', 'orphaned-resource'],
};
