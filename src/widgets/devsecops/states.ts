import { z } from 'zod';
import type { Gate } from '../../sim/devsecops/pipelineSecurity';

const GATE_IDS = ['secret-scan', 'sast', 'sca', 'image-scan', 'sign-verify', 'branch-protection', 'oidc-short-lived', 'least-privilege-token', 'pin-actions', 'dast'] as const;

export interface GatekeeperState {
  gates: Gate[];
}
export const gatekeeperStateSchema: z.ZodType<GatekeeperState, z.ZodTypeDef, unknown> = z.object({ gates: z.array(z.enum(GATE_IDS)).max(10) });
export const DEFAULT_GATEKEEPER_STATE: GatekeeperState = { gates: ['sca'] };

export const fixerStateSchema = z.object({ dockerfile: z.string().max(8000), values: z.string().max(8000) });
export type FixerState = z.infer<typeof fixerStateSchema>;
export const DEFAULT_FIXER_STATE: FixerState = {
  dockerfile: `FROM node:latest
WORKDIR /app
COPY . .
RUN npm install
CMD ["node", "server.js"]
`,
  values: `image:
  repository: shopstack/catalog-svc
  tag: latest
hostNetwork: true
securityContext:
  privileged: true
  allowPrivilegeEscalation: true
  capabilities:
    add:
      - NET_ADMIN
env:
  DB_USER: catalog
  dbPassword: EXAMPLE-NOT-A-SECRET-007
`,
};
