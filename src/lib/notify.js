import { base44 } from "@/api/base44Client";

export async function fetchNotifications(email) {
  if (!email) return [];
  const res = await base44.entities.Notification.filter(
    { user_email: email, archived_by_user: { $ne: true } },
    { sort: "-created_date", limit: 12 }
  );
  return Array.isArray(res) ? res : res?.items || [];
}

export async function markAllNotificationsRead(list) {
  if (!list?.length) return;
  await Promise.all(list.map((n) => base44.entities.Notification.update(n.id, { read: true }).catch(() => null)));
}

export async function markNotificationRead(id) {
  if (!id) return;
  await base44.entities.Notification.update(id, { read: true }).catch(() => null);
}

/**
 * Clears a notification from the member's list. The record stays in place so the
 * admin console keeps the full receipt.
 */
export async function archiveNotification(id) {
  if (!id) return;
  await base44.entities.Notification.update(id, { archived_by_user: true, read: true });
}