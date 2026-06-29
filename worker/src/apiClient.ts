import type { ApiJobRecord } from './types';

export function createApiClient(apiBase: string, internalApiSecret: string) {
  const internalHeaders = {
    'Content-Type': 'application/json',
    'X-Internal-Secret': internalApiSecret,
  };

  async function patchInternal(jobId: string, body: Record<string, unknown>) {
    const res = await fetch(`${apiBase}/internal/jobs/${jobId}`, {
      method: 'PATCH',
      headers: internalHeaders,
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Internal PATCH failed (${res.status}) ${text}`);
    }
    return res.json();
  }

  async function getJob(jobId: string): Promise<ApiJobRecord> {
    const res = await fetch(`${apiBase}/jobs/${jobId}`, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`API job fetch failed (${res.status})`);
    }
    return res.json() as Promise<ApiJobRecord>;
  }

  return { patchInternal, getJob };
}
