export type JobStatus =
  | 'PENDING'
  | 'QUEUED'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED';

export type JobParams = {
  width?: number;
  height?: number;
  watermarkText?: string;
  forceFail?: boolean;
};

export type Job = {
  id: string;
  status: JobStatus;
  retryCount: number;
  inputKey: string | null;
  outputKey: string | null;
  error: string | null;
  params?: JobParams;
  createdAt: string;
  updatedAt: string;
};
