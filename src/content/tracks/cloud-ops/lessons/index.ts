import type { Lesson } from '../../../schema';
import { requestPath } from './request-path';
import { vpcCidr } from './vpc-cidr';
import { traefikAnsible } from './traefik-ansible';
import { finopsCostLeaks } from './finops-cost-leaks';

export const cloudOpsLessons: Lesson[] = [requestPath, vpcCidr, traefikAnsible, finopsCostLeaks];
