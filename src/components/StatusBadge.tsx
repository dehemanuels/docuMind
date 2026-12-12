import type { Status } from '../lib/types';
const styles: Record<Status, string> = {
  uploaded: 'bg-blue-100 text-blue-800', processing: 'bg-amber-100 text-amber-900',
  ready: 'bg-green-100 text-green-800', failed: 'bg-red-100 text-red-800',
};
const labels: Record<Status, string> = { uploaded: 'Uploaded', processing: 'Processing', ready: 'Ready', failed: 'Failed' };
export default function StatusBadge({ status, title }: { status: Status; title?: string | null }) {
  return <span title={title ?? undefined} className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}>{labels[status]}</span>;
}
