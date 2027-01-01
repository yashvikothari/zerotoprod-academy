import type { LessonSummary } from '../../schema';

export const requestPathSummary: LessonSummary = {
  id: 'request-path',
  trackId: 'cloud-ops',
  title: 'Networking Basics: Ports, DNS, TLS, CDN & Load Balancers',
  summary: 'Follow one checkout request from a browser to a pod and back out, and learn where each piece can break.',
  tier: 'beginner',
  minutes: 40,
  tags: ['tcp', 'udp', 'ports', 'dns', 'tls', 'acme', 'cdn', 'load balancer', 'l4', 'l7'],
  prerequisites: ['devops/linux-fundamentals'],
  questionCount: 4,
  stage: 1,
  symptoms: ['502-tls'],
};

export const vpcCidrSummary: LessonSummary = {
  id: 'vpc-cidr',
  trackId: 'cloud-ops',
  title: 'VPCs, Subnets & CIDR Math',
  summary: 'Carve 10.60.0.0/21 into public, private and data subnets, and route each one correctly through an internet or NAT gateway.',
  tier: 'beginner',
  minutes: 30,
  tags: ['vpc', 'subnet', 'cidr', 'nat gateway', 'internet gateway', 'route table'],
  prerequisites: ['cloud-ops/request-path'],
  questionCount: 4,
  stage: 1,
  symptoms: [],
};

export const traefikAnsibleSummary: LessonSummary = {
  id: 'traefik-ansible',
  trackId: 'cloud-ops',
  title: 'Traefik Routing & TLS, Ansible Drift Guard',
  summary: 'Route by host and path with automatic certificates, and let Ansible put servers back the way Git says.',
  tier: 'intermediate',
  minutes: 35,
  tags: ['traefik', 'reverse proxy', 'router', 'acme', 'ansible', 'idempotent', 'drift'],
  prerequisites: ['cloud-ops/request-path', 'devops/linux-fundamentals'],
  questionCount: 4,
  stage: 2,
  symptoms: ['502-tls', 'config-reverted'],
};

export const finopsSummary: LessonSummary = {
  id: 'finops-cost-leaks',
  trackId: 'cloud-ops',
  title: 'FinOps: Orphaned Resources & Egress Leaks',
  summary: 'Find the volumes, gateways and cache misses quietly doubling the bill, and cut them without an outage.',
  tier: 'production',
  minutes: 30,
  tags: ['finops', 'cost', 'egress', 'nat', 'cdn', 'orphaned', 'rightsizing', 'tagging'],
  prerequisites: ['cloud-ops/vpc-cidr', 'databases/object-storage'],
  questionCount: 3,
  stage: 5,
  symptoms: ['cost-leak'],
};

export const cloudOpsLessonIndex: LessonSummary[] = [requestPathSummary, vpcCidrSummary, traefikAnsibleSummary, finopsSummary];
