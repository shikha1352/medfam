// /reminders : turn notifications on, test them, install the app
import BackLink from '@/components/BackLink';
import ReminderSetup from '@/components/ReminderSetup';

export const metadata = { title: 'Reminders · MedFam' };

export default function RemindersPage() {
  return (
    <div className="space-y-4">
      <BackLink />
      <h1 className="text-3xl font-bold">Reminders</h1>
      <ReminderSetup />
    </div>
  );
}
