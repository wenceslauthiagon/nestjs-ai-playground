import { isIP } from 'node:net';
import { BLOCKED_HOSTNAMES } from '../constants/blocked-hosts.constants';
import { isPrivateIpv4 } from './is-private-ipv4';
import { isPrivateIpv6 } from './is-private-ipv6';

export function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (BLOCKED_HOSTNAMES.includes(host) || host.endsWith('.localhost')) {
    return true;
  }

  const family = isIP(host);
  if (family === 4) return isPrivateIpv4(host);
  if (family === 6) return isPrivateIpv6(host);
  return false;
}
