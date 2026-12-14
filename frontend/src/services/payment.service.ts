import { apiRequest } from "./apiClient";
import type {
  CreatePaymentPayload,
  PaymentItem,
  UpdatePaymentPayload,
} from "../types/rendimium.types";

interface PaymentsListResponse {
  payments: PaymentItem[];
}

interface PaymentItemResponse {
  payment: PaymentItem;
}

// Lista cobros del usuario, opcionalmente filtrados por trabajo
export async function getPaymentsService(jobId?: string): Promise<PaymentItem[]> {
  const query = jobId ? `?jobId=${encodeURIComponent(jobId)}` : "";
  const res = await apiRequest<PaymentsListResponse>(`/payments${query}`, {
    method: "GET",
  });
  return res.payments ?? [];
}

// Crea un cobro (puede ir sin importe o en estado PENDING)
export async function createPaymentService(
  payload: CreatePaymentPayload
): Promise<PaymentItem> {
  const res = await apiRequest<PaymentItemResponse>("/payments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.payment;
}

// Actualiza un cobro (importe, estado PAID/PENDING/CANCELLED, fechas)
export async function updatePaymentService(
  paymentId: string,
  payload: UpdatePaymentPayload
): Promise<PaymentItem> {
  const res = await apiRequest<PaymentItemResponse>(`/payments/${paymentId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.payment;
}

// Elimina un cobro
export async function deletePaymentService(paymentId: string): Promise<void> {
  await apiRequest<{ message?: string }>(`/payments/${paymentId}`, {
    method: "DELETE",
  });
}