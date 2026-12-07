import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export const triggerHaptic = async (type = 'medium') => {
  try {
    if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
      if (type === 'light') await Haptics.impact({ style: ImpactStyle.Light });
      else if (type === 'heavy') await Haptics.impact({ style: ImpactStyle.Heavy });
      else if (type === 'success') await Haptics.notification({ type: NotificationType.Success });
      else if (type === 'warning') await Haptics.notification({ type: NotificationType.Warning });
      else await Haptics.impact({ style: ImpactStyle.Medium });
      return;
    }
  } catch (err) {
    // ignore
  }

  // Web fallback vibration
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      if (type === 'light') navigator.vibrate(15);
      else if (type === 'heavy') navigator.vibrate(60);
      else if (type === 'success') navigator.vibrate([30, 40, 50]);
      else navigator.vibrate(25);
    } catch (e) {
      // ignore
    }
  }
};
