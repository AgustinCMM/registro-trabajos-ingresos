import { apiRequest } from "./apiClient";
import type {
  CreateWorkdayPayload,
  UpdateWorkdayPayload,
  WorkdayItem,
} from "../types/rendimium.types";

interface WorkdaysListResponse {
  workdays: WorkdayItem[];
}

interface WorkdayItemResponse {
  workday: WorkdayItem;
}

// Lista jornadas del usuario, opcionalmente filtradas por trabajo
export async function getWorkdaysService(jobId?: string): Promise<WorkdayItem[]> {
  const query = jobId ? `?jobId=${encodeURIComponent(jobId)}` : "";
  const res = await apiRequest<WorkdaysListResponse>(`/workdays${query}`, {
    method: "GET",
  });
  return res.workdays ?? [];
}

// Crea una jornada (puede ir incompleta, sin fecha ni salida, o cruzar medianoche)
export async function createWorkdayService(
  payload: CreateWorkdayPayload
): Promise<WorkdayItem> {
  const res = await apiRequest<WorkdayItemResponse>("/workdays", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.workday;
}

// Actualiza una jornada (por ejemplo, completar endTime y recalcular duración)
export async function updateWorkdayService(
  workdayId: string,
  payload: UpdateWorkdayPayload
): Promise<WorkdayItem> {
  const res = await apiRequest<WorkdayItemResponse>(`/workdays/${workdayId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.workday;
}

// Elimina una jornada
export async function deleteWorkdayService(workdayId: string): Promise<void> {
  await apiRequest<{ message?: string }>(`/workdays/${workdayId}`, {
    method: "DELETE",
  });
}