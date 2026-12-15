export function isPrivateIpv6(address: string): boolean {
  if (address.startsWith('::ffff:')) return true;
  return (
    address.startsWith('fe80') ||
    address.startsWith('fc') ||
    address.startsWith('fd')
  );
}
