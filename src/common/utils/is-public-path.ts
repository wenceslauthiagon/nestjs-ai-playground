import { PUBLIC_PATHS } from '../constants/public-paths.constants';

export function isPublicPath(path: string): boolean {
  return (
    path === PUBLIC_PATHS.root ||
    path.startsWith(PUBLIC_PATHS.health) ||
    path.startsWith(PUBLIC_PATHS.docs)
  );
}
