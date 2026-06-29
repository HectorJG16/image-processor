export function getApiBase(): string {
  const base = process.env.NEXT_PUBLIC_API_BASE;
  if (!base) {
    throw new Error(
      'NEXT_PUBLIC_API_BASE is not set. Copy frontend/.env.local.example to frontend/.env.local'
    );
  }
  return base;
}

export function downloadUrlForJob(jobId: string): string {
  return `${getApiBase()}/jobs/${jobId}/download`;
}
