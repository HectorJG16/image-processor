'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

type JobStatus = 'PENDING' | 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED';

type Job = {
  id: string;
  status: JobStatus;
  retryCount: number;
  inputKey: string | null;
  outputKey: string | null;
  error: string | null;
  params?: {
    width?: number;
    height?: number;
    watermarkText?: string;
  };
  createdAt: string;
  updatedAt: string;
};

const API_BASE = process.env.NEXT_PUBLIC_API_BASE;
const downloadUrlForJob = (jobId: string) => `${API_BASE}/jobs/${jobId}/download`;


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

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [width, setWidth] = useState<string>('');
  const [height, setHeight] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const router = useRouter();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobsError, setJobsError] = useState<string | null>(null);

  const sortedJobs = useMemo(() => {
    // newest first
    return [...jobs].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [jobs]);

  async function fetchJobs() {
    try {
      setJobsError(null);
      const res = await fetch(`${API_BASE}/jobs`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Failed to fetch jobs (${res.status})`);
      const data = (await res.json()) as Job[];
      setJobs(data);
    } catch (e) {
      setJobsError(e instanceof Error ? e.message : 'Failed to fetch jobs');
    }
  }

  useEffect(() => {
    fetchJobs();

    // simple polling so the job list updates as statuses change
    const t = setInterval(fetchJobs, 1500);
    return () => clearInterval(t);
  }, []);

  // submit handler in the event a button is clicked
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (!file) {
      setSubmitError('Please choose an image file first.');
      return;
    }

    const widthNum = width.trim() ? Number(width) : undefined;
    const heightNum = height.trim() ? Number(height) : undefined;

    if (widthNum !== undefined && (!Number.isFinite(widthNum) || widthNum <= 0)) {
      setSubmitError('Width must be a positive number.');
      return;
    }
    if (heightNum !== undefined && (!Number.isFinite(heightNum) || heightNum <= 0)) {
      setSubmitError('Height must be a positive number.');
      return;
    }

    // Browser -> HTTP Request -> API Server -> HTTP Response -> Browser
    try {
      setIsSubmitting(true);
      const formData = new FormData();
      formData.append('file', file); 
      if (widthNum !== undefined) formData.append('width', String(widthNum));
      if (heightNum !== undefined) formData.append('height', String(heightNum));
      
      const res = await fetch(`${API_BASE}/jobs`, {
        method: 'POST',
        body: formData,
      });


      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Job submit failed (${res.status}) ${text}`);
      }
      
      const data = (await res.json()) as { jobId: string };

      //routing changes allows the page to navigate back to that specific job
      router.push(`/jobs/${data.jobId}`);

    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Job submit failed');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 font-sans dark:bg-black">
      <main className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-6 px-6 py-14 md:grid-cols-5">
        {/* Left: Upload panel */}
        <section className="md:col-span-2">
          <div className="rounded-2xl bg-white p-8 shadow-sm ring-1 ring-black/5 dark:bg-black dark:ring-white/10">
            <h1 className="text-3xl font-semibold leading-10 tracking-tight text-black dark:text-zinc-50">
              Image Job Processor
            </h1>
            <p className="mt-2 max-w-2xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
              Start a background job by uploading an image. Which will then return your new edited image.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              <div>
                <label className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Image file
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(ev) => setFile(ev.target.files?.[0] ?? null)}
                  className="mt-2 block w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-800 file:mr-4 file:rounded-lg file:border-0 file:bg-zinc-900 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-zinc-700 dark:border-white/10 dark:bg-black dark:text-zinc-100 dark:file:bg-zinc-100 dark:file:text-black dark:hover:file:bg-zinc-300"
                />
                {file && (
                  <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                    Selected: <span className="font-medium">{file.name}</span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                    Resize width (optional)
                  </label>
                  <input
                    value={width}
                    onChange={(e) => setWidth(e.target.value)}
                    placeholder="e.g. 800"
                    inputMode="numeric"
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-800 outline-none ring-0 placeholder:text-zinc-400 focus:border-zinc-400 dark:border-white/10 dark:bg-black dark:text-zinc-100 dark:placeholder:text-zinc-600 dark:focus:border-white/30"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                    Resize height (optional)
                  </label>
                  <input
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    placeholder="e.g. 600"
                    inputMode="numeric"
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-800 outline-none ring-0 placeholder:text-zinc-400 focus:border-zinc-400 dark:border-white/10 dark:bg-black dark:text-zinc-100 dark:placeholder:text-zinc-600 dark:focus:border-white/30"
                  />
                </div>
              </div>

              {submitError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex h-12 items-center justify-center rounded-full bg-zinc-900 px-6 text-base font-medium text-white transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-100 dark:text-black dark:hover:bg-zinc-300"
              >
                {isSubmitting ? 'Submitting…' : 'Submit job'}
              </button>

              <p className="text-sm text-zinc-500 dark:text-zinc-500">
                Note: Watermark removal option is currently unavailable.
              </p>
            </form>
          </div>
        </section>

        {/* Right: Jobs table */}
        <aside className="md:col-span-3">
          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5 dark:bg-black dark:ring-white/10">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-black dark:text-zinc-50">Jobs</h2>
              <button
                onClick={fetchJobs}
                className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:text-zinc-200 dark:hover:bg-white/5"
              >
                Refresh
              </button>
            </div>

            {jobsError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {jobsError}
              </div>
            )}

            <div className="mt-4 overflow-x-auto rounded-xl border border-zinc-200 dark:border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-50 text-zinc-700 dark:bg-white/5 dark:text-zinc-200">
                  <tr>
                    <th className="px-4 py-3 font-medium">Job ID</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Progress</th>
                    <th className="px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                  {sortedJobs.length === 0 ? (
                    <tr>
                      <td className="px-4 py-4 text-zinc-600 dark:text-zinc-400" colSpan={4}>
                        No jobs yet. Submit one.
                      </td>
                    </tr>
                  ) : (
                    sortedJobs.slice(0, 10).map((job) => {
                      const pct = statusToProgress(job.status);
                      return (
                        <tr key={job.id} className="bg-white dark:bg-black">
                          <td className="px-4 py-3 font-mono text-xs whitespace-nowrap text-zinc-800 dark:text-zinc-100">
                            {job.id}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center rounded-full border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-700 dark:border-white/10 dark:text-zinc-200">
                              {job.status}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-white/10">
                                <div
                                  className="h-2 rounded-full bg-zinc-900 dark:bg-zinc-100"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="w-10 text-right text-xs text-zinc-600 dark:text-zinc-400">
                                {pct}%
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {job.status === 'COMPLETED' ? (
                              <a
                                href={downloadUrlForJob(job.id)}
                                className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-black dark:hover:bg-zinc-300"
                                download
                              >
                                Download
                              </a>
                            ) : job.status === 'FAILED' ? (
                              <span className="text-xs text-red-600 dark:text-red-300">
                                {job.error ?? 'Failed'}
                              </span>
                            ) : (
                              <span className="text-xs text-zinc-500 dark:text-zinc-500">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-500">
              Showing the 10 most recent jobs. Status updates via polling.
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}