/** FinOps cost-leak hunter: a synthetic monthly bill with leaks, decoys and resources that must stay. Prices are illustrative. */
export type Decision = 'keep' | 'delete' | 'fix';

export interface Resource {
  id: string;
  name: string;
  kind: string;
  monthly: number;
  facts: string[];
  /** What a good engineer does with it. */
  correct: Decision;
  /** Monthly savings when the correct non-keep decision is taken. */
  saving: number;
  /** What happens if you delete it. */
  deleteRisk?: string;
  lesson: string;
}

export const RESOURCES: Resource[] = [
  { id: 'vol-orphan-1', name: 'vol-1a2b (200 GB SSD)', kind: 'Block volume', monthly: 20, facts: ['State: available (attached to nothing)', 'Created by a cluster node that was deleted 4 months ago'], correct: 'delete', saving: 20, lesson: 'Volumes outlive the VMs that created them. Unattached for months is a leak.' },
  { id: 'vol-orphan-2', name: 'vol-9f3c (500 GB SSD)', kind: 'Block volume', monthly: 50, facts: ['State: available', 'Tag: pvc=catalog-search-data-old', 'Last attached 6 months ago'], correct: 'delete', saving: 50, lesson: 'Old PersistentVolumes with reclaimPolicy Retain stay billed after the claim is gone. Snapshot first if unsure.' },
  { id: 'vol-db', name: 'vol-orders-db (1 TB SSD)', kind: 'Block volume', monthly: 100, facts: ['Attached to orders-db-primary', 'IOPS busy 40%'], correct: 'keep', saving: 0, deleteRisk: 'This is the production database disk. Deleting it is a data-loss incident.', lesson: 'Expensive is not the same as wasteful.' },
  { id: 'nat', name: 'nat-gw-private-a', kind: 'NAT gateway', monthly: 940, facts: ['Processes 18 TB/month', '17 TB of it is traffic from private pods to the object store in the same region'], correct: 'fix', saving: 760, deleteRisk: 'Private subnets lose all outbound internet access, including calls to the card processor.', lesson: 'Route object-storage traffic through a private storage endpoint so it skips per-GB NAT processing charges.' },
  { id: 'cdn', name: 'cdn-shop-assets', kind: 'CDN', monthly: 610, facts: ['Cache hit ratio 31%', 'Product images sent with Cache-Control: no-store', 'Origin egress 9 TB/month'], correct: 'fix', saving: 380, deleteRisk: 'Every image request would hit the origin directly: slower pages and even more egress.', lesson: 'Fix caching headers (immutable, long max-age for hashed assets) so the CDN serves them instead of the origin.' },
  { id: 'lb-idle', name: 'lb-promo-2025', kind: 'Load balancer', monthly: 22, facts: ['0 requests in the last 90 days', 'DNS record promo.shopstack.example deleted in January'], correct: 'delete', saving: 22, lesson: 'Temporary campaign infrastructure needs an owner and an end date tag.' },
  { id: 'snap-old', name: '214 snapshots older than 35 days', kind: 'Snapshots', monthly: 160, facts: ['Backup policy says keep 35 days', 'Created by a script that never deletes'], correct: 'delete', saving: 160, lesson: 'Retention you do not enforce is retention you pay for forever.' },
  { id: 'snap-legal', name: 'snap-orders-2025-q4 (tag: retention=7y legal-hold)', kind: 'Snapshot', monthly: 45, facts: ['Tag: legal-hold=true', 'Referenced in the audit evidence register'], correct: 'keep', saving: 0, deleteRisk: 'Deleting legal-hold data can break regulatory and audit obligations.', lesson: 'Old does not mean unneeded. Check retention tags before deleting.' },
  { id: 'nodes', name: 'node pool batch-xl (6 x 32 vCPU)', kind: 'Compute', monthly: 2900, facts: ['Average CPU 7%, memory 12%', 'Runs the nightly report job for 40 minutes'], correct: 'fix', saving: 2300, deleteRisk: 'The nightly reports would stop running.', lesson: 'Rightsize, or scale the pool to zero outside the job window.' },
];

export interface FinopsResult {
  monthlyBefore: number;
  saved: number;
  missedSavings: number;
  incidents: { id: string; text: string }[];
  correct: number;
  total: number;
}

export function evaluateFinops(decisions: Record<string, Decision | undefined>): FinopsResult {
  let saved = 0;
  let missed = 0;
  const incidents: FinopsResult['incidents'] = [];
  let correct = 0;
  for (const r of RESOURCES) {
    const d = decisions[r.id] ?? 'keep';
    if (d === r.correct) {
      correct++;
      saved += r.saving;
    } else {
      if (r.correct !== 'keep') missed += r.saving;
      if (d === 'delete' && r.deleteRisk) incidents.push({ id: r.id, text: `${r.name}: ${r.deleteRisk}` });
      else if (d === 'delete' && r.correct === 'fix') saved += 0;
    }
  }
  return { monthlyBefore: RESOURCES.reduce((a, r) => a + r.monthly, 0), saved, missedSavings: missed, incidents, correct, total: RESOURCES.length };
}
