import { Bell, CalendarClock, CreditCard, Megaphone, ShieldAlert, Sparkles } from 'lucide-react';

const STYLES = {
  renewal: { icon: CalendarClock, tone: 'text-amber-600 bg-amber-500/10 border-amber-500/20' },
  trialEnding: { icon: Sparkles, tone: 'text-sky-600 bg-sky-500/10 border-sky-500/20' },
  priceIncrease: { icon: CreditCard, tone: 'text-rose-600 bg-rose-500/10 border-rose-500/20' },
  budget: { icon: ShieldAlert, tone: 'text-amber-700 bg-amber-500/10 border-amber-500/20' },
  weeklySummary: { icon: Bell, tone: 'text-primary bg-primary/10 border-primary/20' },
  system: { icon: Megaphone, tone: 'text-primary bg-primary/10 border-primary/20' },
} as const;

export function notificationStyle(type: string) {
  return STYLES[type as keyof typeof STYLES] ?? STYLES.system;
}