import { protectCaptureLink } from '@/features/capture';

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return protectCaptureLink(path);
}
