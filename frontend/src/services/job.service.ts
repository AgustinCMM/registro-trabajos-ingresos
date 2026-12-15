import { apiRequest } from "./apiClient";
import type {
  CreateJobPayload,
  JobItem,
  UpdateJobPayload,
} from "../types/rendimium.types";

interface JobsListResponse {
  jobs: JobItem[];
}

interface JobDetailResponse {
  job: JobItem;
}

// Lista trabajos ordenados desde el backend (más actual a más antiguo por jornada más antigua)
export async function getJobsService(): Promise<JobItem[]> {
  const res = await apiRequest<JobsListResponse>("/jobs", {
    method: "GET",
  });
  return res.jobs ?? [];
}

// Obtiene el detalle completo mediante ID o slug para /jobs/:slug
export async function getJobByIdService(identifier: string): Promise<JobItem> {
  const res = await apiRequest<JobDetailResponse>(`/jobs/${encodeURIComponent(identifier)}`, {
    method: "GET",
  });
  return res.job;
}

// Crea un trabajo (admite alta mínima con solo título)
export async function createJobService(payload: CreateJobPayload): Promise<JobItem> {
  const res = await apiRequest<JobDetailResponse>("/jobs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.job;
}

// Actualiza campos del trabajo (incluyendo expectedIncome o estado)
export async function updateJobService(
  jobId: string,
  payload: UpdateJobPayload
): Promise<JobItem> {
  const res = await apiRequest<JobDetailResponse>(`/jobs/${jobId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.job;
}

// Elimina un trabajo
export async function deleteJobService(jobId: string): Promise<void> {
  await apiRequest<{ message?: string }>(`/jobs/${jobId}`, {
    method: "DELETE",
  });
}
