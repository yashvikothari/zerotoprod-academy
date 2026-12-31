import type { GlossaryTerm } from '../schema';
import { databasesGlossary } from './databases';
import { devopsGlossary } from './devops';

export const GLOSSARY_TERMS: GlossaryTerm[] = [...databasesGlossary, ...devopsGlossary];
