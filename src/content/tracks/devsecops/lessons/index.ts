import type { Lesson } from '../../../schema';
import { shiftLeftGates } from './shift-left-gates';
import { containerSupplyChain } from './container-supply-chain';
import { secretsBashOps } from './secrets-bash-ops';

export const devsecopsLessons: Lesson[] = [shiftLeftGates, containerSupplyChain, secretsBashOps];
