export function isPrivateIpv4(address: string): boolean {
  const [first, second] = address.split('.').map(Number);
  if (first === 127 || first === 10 || first === 0) return true;
  if (first === 192 && second === 168) return true;
  if (first === 169 && second === 254) return true;
  return first === 172 && second >= 16 && second <= 31;
}
