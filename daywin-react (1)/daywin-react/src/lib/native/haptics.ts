import { isNative } from './platform';

/** Light tap, native only. Never throws. */
export function hapticTick(): void {
  if (!isNative) return;
  void import('@capacitor/haptics').then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: ImpactStyle.Light })).catch(() => {});
}
/** Success pattern, native only. */
export function hapticSuccess(): void {
  if (!isNative) return;
  void import('@capacitor/haptics').then(({ Haptics, NotificationType }) => Haptics.notification({ type: NotificationType.Success })).catch(() => {});
}
