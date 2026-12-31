import { z } from 'zod';

const grant = z.object({ id: z.string().max(10), action: z.string().max(60), resource: z.string().max(80) });
export const iamStateSchema = z.object({ grants: z.array(grant).max(20) });
export type IamState = z.infer<typeof iamStateSchema>;
export const DEFAULT_IAM_STATE: IamState = {
  grants: [
    { id: 'g1', action: 'storage:*', resource: '*' },
    { id: 'g2', action: 'queue:*', resource: 'queue:order-events' },
    { id: 'g3', action: 'kms:*', resource: 'kms:orders-key' },
    { id: 'g4', action: 'iam:*', resource: '*' },
  ],
};

const CONTROLS = ['waf-rate-limit', 'tls-auth', 'mtls', 'db-least-privilege', 'egress-allowlist', 'mfa-short-lived', 'oidc-deploy', 'none'] as const;
export const threatStateSchema = z.object({
  answers: z.record(z.string().max(5), z.object({ crosses: z.boolean().nullable(), control: z.enum(CONTROLS).nullable() })),
  checked: z.boolean(),
});
export type ThreatState = z.infer<typeof threatStateSchema>;
export const DEFAULT_THREAT_STATE: ThreatState = { answers: {}, checked: false };

export const triageStateSchema = z.object({
  verdicts: z.record(z.string().max(5), z.enum(['benign', 'suspicious', 'malicious'])),
  containment: z.string().max(30).nullable(),
  submitted: z.boolean(),
});
export type TriageState = z.infer<typeof triageStateSchema>;
export const DEFAULT_TRIAGE_STATE: TriageState = { verdicts: {}, containment: null, submitted: false };
