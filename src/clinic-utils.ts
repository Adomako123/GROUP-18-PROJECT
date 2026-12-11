export type AppointmentStatus =
  | 'booked'
  | 'checked_in'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface SlotLike {
  date: string;
  startTime: string;
  capacity: number;
  takenCount: number;
}

export interface QueueEntryLike {
  appointmentId: string;
  checkedInAtMillis: number;
}

export const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export function isValidServiceId(id: string): boolean {
  return ID_PATTERN.test(id);
}

export function safeNextUrl(raw: unknown): string {
  if (typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')) {
    return raw;
  }
  return '/';
}

export function calculatePlacesLeft(capacity: number, takenCount: number): number {
  return Math.max(capacity - takenCount, 0);
}

export function isSlotBookable(slot: SlotLike, todayDate: string): boolean {
  return slot.date >= todayDate && calculatePlacesLeft(slot.capacity, slot.takenCount) > 0;
}

export function estimateWaitMinutes(position: number): number {
  if (position <= 1) return 0;
  return (position - 1) * 15;
}

export function sortQueueEntries<T extends QueueEntryLike>(entries: T[]): T[] {
  return [...entries].sort((a, b) => a.checkedInAtMillis - b.checkedInAtMillis);
}

export function getStatusDisplay(status: AppointmentStatus): string {
  const labels: Record<AppointmentStatus, string> = {
    booked: 'Booked',
    checked_in: 'Checked in',
    completed: 'Completed',
    cancelled: 'Cancelled',
    no_show: 'No-show',
  };
  return labels[status] ?? status;
}
