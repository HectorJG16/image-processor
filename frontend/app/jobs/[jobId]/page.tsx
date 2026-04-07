'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

type JobStatus = 'PENDING' | 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED';

type Job = {
  id: string;
  status: JobStatus;
  retryCount: number;
  inputKey: string | null;
  outputKey: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
};

const API_BASE = process.env.NEXT_PUBLIC_API_BASE;

function statusToProgress(status: JobStatus): number {
  switch (status) {
    case 'PENDING':
      return 0;
    case 'QUEUED':
      return 10;
    case 'RUNNING':
      return 60;
    case 'COMPLETED':
      return 100;
    case 'FAILED':
      return 100;
    default:
      return 0;
  }
}

export default function JobPage() {
  const params = useParams<{ jobId: string }>();
  const jobId = params.jobId;

  //a console log check would go right after something is declared
  console.log('jobId from route:', jobId);

  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function fetchJob() {
    if (!jobId) return;
    try {
      setError(null);
      const res = await fetch(`${API_BASE}/jobs/${jobId}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Failed to fetch job (${res.status})`);
      const data = (await res.json()) as Job;
      setJob(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to fetch job');
    }
  }

  useEffect(() => {
    if (!jobId) return;
    fetchJob();
    const t = setInterval(fetchJob, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId]);

  const status = job?.status ?? 'PENDING';
  const pct = statusToProgress(status);

  return (
    <div className="min-h-screen bg-zinc-50 font-sans dark:bg-black">
      <main className="mx-auto w-full max-w-3xl px-6 py-14">
        <div className="rounded-2xl bg-white p-8 shadow-sm ring-1 ring-black/5 dark:bg-black dark:ring-white/10">
          <h1 className="text-2xl font-semibold text-black dark:text-zinc-50">Job Status</h1>

          <div className="mt-4">
            <div className="text-sm text-zinc-600 dark:text-zinc-400">Job ID</div>
            <div className="mt-1 break-all font-mono text-sm text-black dark:text-zinc-100">{jobId}</div>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
              {error}
            </div>
          )}

          <div className="mt-6 flex items-center gap-3">
            <span className="inline-flex items-center rounded-full border border-zinc-200 px-3 py-1 text-sm font-medium text-zinc-700 dark:border-white/10 dark:text-zinc-200">
              {status}
            </span>
            <span className="text-sm text-zinc-600 dark:text-zinc-400">{pct}%</span>
          </div>

          <div className="mt-3 h-2 w-full rounded-full bg-zinc-100 dark:bg-white/10">
            <div
              className="h-2 rounded-full bg-zinc-900 dark:bg-zinc-100"
              style={{ width: `${pct}%` }}
            />
          </div>

          {job?.error && (
            <div className="mt-4 text-sm text-red-700 dark:text-red-200">
              Error: {job.error}
            </div>
          )}

          <div className="mt-6 text-sm text-zinc-600 dark:text-zinc-400">
            Created: {job?.createdAt ?? '…'} <br />
            Updated: {job?.updatedAt ?? '…'}
          </div>
        </div>
      </main>
    </div>
  );
}
