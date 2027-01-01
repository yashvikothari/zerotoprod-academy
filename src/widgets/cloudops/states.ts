import { z } from 'zod';
import type { Hop, Fault } from '../../sim/cloudops/packetPath';

const HOP_IDS = ['client', 'dns', 'cdn', 'lb', 'traefik', 'pod', 'nat', 'processor'] as const;
const FAULT_IDS = ['stale-dns', 'cdn-cert-expired', 'lb-no-healthy-targets', 'traefik-rule', 'pod-not-ready', 'nat-missing'] as const;

export const cidrStateSchema = z.object({
  parent: z.string().max(40),
  splitPrefix: z.number().int().min(8).max(30),
  compare: z.string().max(40),
  requests: z.array(z.object({ name: z.string().max(30), hosts: z.number().int().min(1).max(1_000_000), tier: z.enum(['public', 'private', 'data']) })).max(10),
});
export type CidrState = z.infer<typeof cidrStateSchema>;
export const DEFAULT_CIDR_STATE: CidrState = {
  parent: '10.60.0.0/21',
  splitPrefix: 24,
  compare: '10.60.4.0/22',
  requests: [
    { name: 'public-edge', hosts: 20, tier: 'public' },
    { name: 'app-private', hosts: 200, tier: 'private' },
    { name: 'pods', hosts: 1000, tier: 'private' },
    { name: 'data', hosts: 50, tier: 'data' },
  ],
};

export interface PacketState {
  order: Hop[];
  faults: Fault[];
}
export const packetStateSchema: z.ZodType<PacketState, z.ZodTypeDef, unknown> = z.object({
  order: z.array(z.enum(HOP_IDS)).length(8),
  faults: z.array(z.enum(FAULT_IDS)).max(6),
});
export const DEFAULT_PACKET_STATE: PacketState = { order: ['client', 'lb', 'dns', 'traefik', 'cdn', 'pod', 'processor', 'nat'], faults: [] };

export const finopsStateSchema = z.object({ decisions: z.record(z.string().max(30), z.enum(['keep', 'delete', 'fix'])) });
export type FinopsState = z.infer<typeof finopsStateSchema>;
export const DEFAULT_FINOPS_STATE: FinopsState = { decisions: {} };
