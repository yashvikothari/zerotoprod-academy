import type { LessonSummary } from '../../schema';

export const sshFirewallTrustSummary: LessonSummary = {
  id: 'ssh-firewall-trust',
  trackId: 'cloud-security',
  title: 'Shared Responsibility & Zero Trust: SSH Keys, UFW, Bastions',
  summary: 'Know which half of security is yours, lock down SSH and the host firewall, and segment the network so one breach stays small.',
  tier: 'beginner',
  minutes: 35,
  tags: ['shared responsibility', 'zero trust', 'ssh keys', 'ufw', 'bastion', 'security group', 'networkpolicy', 'trust boundary'],
  prerequisites: ['devops/linux-fundamentals', 'cloud-ops/vpc-cidr'],
  questionCount: 4,
  stage: 2,
  symptoms: [],
};

export const iamLeastPrivilegeSummary: LessonSummary = {
  id: 'iam-least-privilege',
  trackId: 'cloud-security',
  title: 'Identity-First Security: IAM, SSO, RBAC, PIM & KMS',
  summary: 'Give people and services only what logs prove they use, for only as long as they need it, and encrypt with keys you control.',
  tier: 'production',
  minutes: 40,
  tags: ['iam', 'least privilege', 'sso', 'rbac', 'pim', 'just-in-time', 'short-lived certificates', 'kms', 'encryption'],
  prerequisites: ['cloud-security/ssh-firewall-trust', 'devsecops/secrets-bash-ops'],
  questionCount: 4,
  stage: 6,
  symptoms: ['secret-leak'],
};

export const detectionLogTriageSummary: LessonSummary = {
  id: 'detection-log-triage',
  trackId: 'cloud-security',
  title: 'Detection & Compliance: Audit Logs, GuardDuty, SOC 2, CIS',
  summary: 'Read cloud and cluster audit logs, spot an attack chain at 2 AM, contain it first, and map controls to compliance frameworks.',
  tier: 'production',
  minutes: 35,
  tags: ['cloudtrail', 'guardduty', 'audit log', 'detection', 'containment', 'soc 2', 'iso 27001', 'cis', 'nist'],
  prerequisites: ['cloud-security/iam-least-privilege'],
  questionCount: 4,
  stage: 6,
  symptoms: ['secret-leak'],
};

export const cloudSecurityLessonIndex: LessonSummary[] = [sshFirewallTrustSummary, iamLeastPrivilegeSummary, detectionLogTriageSummary];
