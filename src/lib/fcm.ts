import { getMessaging, getToken, isSupported } from 'firebase/messaging';
import { app, isFirebaseConfigured } from './firebase';

export interface PushStatus {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  token?: string;
  note: string;
}

/**
 * Requests notification permission and optionally registers Firebase Cloud Messaging
 * web push when VAPID key & messaging are supported.
 */
export async function enableNotificationsAndPush(): Promise<PushStatus> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      supported: false,
      permission: 'unsupported',
      note: 'Browser Notification API unavailable; using in-app alert banner fallback.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      supported: true,
      permission,
      note: 'Notifications not granted; in-app banner & Web Audio alarms remain active while open.',
    };
  }

  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;
  if (!isFirebaseConfigured || !app || !vapidKey) {
    return {
      supported: true,
      permission,
      note: 'Browser notifications enabled (optional FCM web push inactive until VAPID key is set).',
    };
  }

  try {
    const fcmSupported = await isSupported();
    if (!fcmSupported) {
      return {
        supported: true,
        permission,
        note: 'Browser notifications enabled (FCM unsupported in this browser context).',
      };
    }
    const swReg = await navigator.serviceWorker?.ready;
    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: swReg,
    });
    return {
      supported: true,
      permission,
      token,
      note: token
        ? 'Browser notifications and FCM web push active.'
        : 'Browser notifications active (FCM token unavailable).',
    };
  } catch {
    return {
      supported: true,
      permission,
      note: 'Browser notifications active (FCM registration skipped).',
    };
  }
}

/** Dispatches a notification via Service Worker when available, or Notification API fallback. */
export async function showBrowserNotification(title: string, body: string, tag: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, {
        body,
        icon: '/icons/icon-192.svg',
        badge: '/icons/icon-192.svg',
        tag,
      });
      return true;
    }
    new Notification(title, { body, icon: '/icons/icon-192.svg', tag });
    return true;
  } catch {
    return false;
  }
}
