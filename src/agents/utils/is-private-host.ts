import { isIP } from 'node:net';
import { BLOCKED_HOSTNAMES } from '../constants/blocked-hosts.constants';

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

function isPrivateIpv4(address: string): boolean {
  const [first, second] = address.split('.').map(Number);
  if (first === 127 || first === 10 || first === 0) return true;
  if (first === 192 && second === 168) return true;
  if (first === 169 && second === 254) return true;
  return first === 172 && second >= 16 && second <= 31;
}

function isPrivateIpv6(address: string): boolean {
  if (address.startsWith('::ffff:')) return true;
  if (
    address.startsWith('fe80') ||
    address.startsWith('fc') ||
    address.startsWith('fd')
  ) {
    return true;
  }
  return false;
}
