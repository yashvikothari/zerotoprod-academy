import type { Lesson } from '../../../schema';
import { sshFirewallTrust } from './ssh-firewall-trust';
import { iamLeastPrivilege } from './iam-least-privilege';
import { detectionLogTriage } from './detection-log-triage';

export const cloudSecurityLessons: Lesson[] = [sshFirewallTrust, iamLeastPrivilege, detectionLogTriage];
