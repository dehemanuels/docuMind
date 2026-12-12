export type Status = 'uploaded' | 'processing' | 'ready' | 'failed';
export interface Doc {
  id: string; workspace_id: string; owner_id: string; title: string; file_type: 'pdf' | 'docx' | 'txt';
  size_bytes: number; storage_path: string; status: Status; error_message: string | null;
  summary: string | null; created_at: string; updated_at: string; owner_name?: string;
}
export const fmtBytes = (n: number) =>
  n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`;
export const fmtDate = (s: string) => new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
