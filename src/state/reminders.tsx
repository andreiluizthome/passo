import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef } from 'react';

import { handleResponse, syncReminders } from '@/notifications';

/** Keeps scheduled reminders in step with the database and answers notification buttons. */
export function ReminderBridge() {
  const db = useSQLiteContext();
  const handled = useRef(new Set<string>());

  useEffect(() => {
    void syncReminders(db).catch(() => undefined);

    const process = async (response: Notifications.NotificationResponse) => {
      const key = `${response.notification.request.identifier}:${response.actionIdentifier}:${response.notification.date}`;
      if (handled.current.has(key)) return;
      handled.current.add(key);
      const target = await handleResponse(db, response).catch(() => null);
      Notifications.clearLastNotificationResponse();
      if (target === 'lembretes') router.push('/lembretes');
    };

    const last = Notifications.getLastNotificationResponse();
    if (last) void process(last);
    const sub = Notifications.addNotificationResponseReceivedListener((r) => void process(r));
    return () => sub.remove();
  }, [db]);

  return null;
}
