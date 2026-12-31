import type { GlossaryTerm } from '../schema';
import { databasesGlossary } from './databases';
import { devopsGlossary } from './devops';
import { cloudOpsGlossary } from './cloud-ops';
import { devsecopsGlossary } from './devsecops';
import { cloudSecurityGlossary } from './cloud-security';
import { sreGlossary } from './sre';

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  ...databasesGlossary,
  ...devopsGlossary,
  ...cloudOpsGlossary,
  ...devsecopsGlossary,
  ...cloudSecurityGlossary,
  ...sreGlossary,
];
