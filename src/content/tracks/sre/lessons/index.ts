import type { Lesson } from '../../../schema';
import { goldenSignalsSlos } from './golden-signals-slos';
import { cardinalityRetention } from './cardinality-retention';
import { incidentPostmortems } from './incident-postmortems';
import { incidentCommand } from './incident-command';

export const sreLessons: Lesson[] = [goldenSignalsSlos, cardinalityRetention, incidentPostmortems, incidentCommand];
