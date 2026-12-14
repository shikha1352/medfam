// /members/new: no database reading here, so no <Suspense> needed.
import BackLink from '@/components/BackLink';
import MemberForm from '@/components/MemberForm';

export const metadata = { title: 'Add family member · MedFam' };

export default function NewMemberPage() {
  return (
    <div className="space-y-4">
      <BackLink />
      <h1 className="text-3xl font-bold">Add family member</h1>
      <MemberForm />
    </div>
  );
}
