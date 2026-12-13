import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { listAppointments, listMedications, logDose } from '@/db/care';
import { toLocalDate } from '@/domain/profile';
import { appointmentAlerts, isActiveOn, NOTIFICATION_TEXT } from '@/domain/reminders';

const CHANNEL = 'lembretes';
const MED_CATEGORY = 'remedio';
export const ACTION = { taken: 'tomei', snooze: 'adiar', skipped: 'pulei' } as const;
const SNOOZE_SECONDS = 15 * 60;

type MedData = { kind: 'remedio'; medicationId: number; time: string };
type AppointmentData = { kind: 'consulta'; appointmentId: number };
export type ReminderData = MedData | AppointmentData;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let prepared = false;

async function prepare(): Promise<void> {
  if (prepared) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Lembretes',
      importance: AndroidImportance.HIGH,
    });
  }
  await Notifications.setNotificationCategoryAsync(MED_CATEGORY, [
    { identifier: ACTION.taken, buttonTitle: 'Tomei', options: { opensAppToForeground: true } },
    { identifier: ACTION.snooze, buttonTitle: 'Adiar 15 min', options: { opensAppToForeground: true } },
    { identifier: ACTION.skipped, buttonTitle: 'Pulei', options: { opensAppToForeground: true } },
  ]);
  prepared = true;
}

/** Asks only when the person sets up their first reminder. */
export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * Rebuilds every scheduled reminder from the database. Runs on app start and after any change,
 * so the phone never holds a reminder for something that was deleted or ended.
 */
export async function syncReminders(db: SQLiteDatabase): Promise<void> {
  const permission = await Notifications.getPermissionsAsync();
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!permission.granted) return;
  await prepare();

  const now = new Date();
  const today = toLocalDate(now);

  for (const a of await listAppointments(db)) {
    for (const alert of appointmentAlerts(a, now)) {
      await Notifications.scheduleNotificationAsync({
        content: { title: 'PASSO', body: alert.body, data: { kind: 'consulta', appointmentId: a.id } satisfies AppointmentData },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: alert.at, channelId: CHANNEL },
      });
    }
  }

  for (const m of await listMedications(db)) {
    if (!isActiveOn(m, today) && !(m.startOn > today)) continue;
    for (const time of m.times) {
      const [hour, minute] = time.split(':').map(Number);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'PASSO',
          body: NOTIFICATION_TEXT.medication,
          categoryIdentifier: MED_CATEGORY,
          data: { kind: 'remedio', medicationId: m.id, time } satisfies MedData,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL },
      });
    }
  }
}

/** Handles "Tomei", "Adiar 15 min" and "Pulei". Returns where to go after a plain tap. */
export async function handleResponse(db: SQLiteDatabase, response: Notifications.NotificationResponse): Promise<'lembretes' | null> {
  const content = response.notification.request.content;
  const data = content.data as Partial<ReminderData> | undefined;
  if (data?.kind !== 'remedio' || typeof data.medicationId !== 'number' || typeof data.time !== 'string') {
    return data?.kind === 'consulta' ? 'lembretes' : null;
  }
  const date = toLocalDate(new Date(response.notification.date));
  switch (response.actionIdentifier) {
    case ACTION.taken:
      await logDose(db, data.medicationId, date, data.time, 'taken');
      break;
    case ACTION.skipped:
      await logDose(db, data.medicationId, date, data.time, 'skipped');
      break;
    case ACTION.snooze:
      await Notifications.scheduleNotificationAsync({
        content: { title: content.title, body: content.body, categoryIdentifier: MED_CATEGORY, data: content.data },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: SNOOZE_SECONDS, channelId: CHANNEL },
      });
      break;
    default:
      return 'lembretes';
  }
  await Notifications.dismissNotificationAsync(response.notification.request.identifier);
  return null;
}
