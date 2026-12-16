// Estados operativos de un trabajo
export type JobStatus = "ACTIVE" | "PAUSED" | "COMPLETED" | "ARCHIVED";

export type JobType = "EMPLOYMENT" | "PROJECT" | "EVENT" | "SERVICE";

// Estado de un cobro vinculado a un trabajo
export type PaymentStatus = "PENDING" | "PAID" | "CANCELLED";
export type PaymentMethod = "CASH" | "TRANSFER";

// Métricas principales calculadas solo con información concreta consolidada
export interface PrimaryJobMetrics {
  workedMinutes: number;
  workedHours: number;
  concreteIncome: number;
  hourlyYield: number | null;
}

// Métricas secundarias basadas en estimaciones, ingresos esperados o cobros pendientes
export interface SecondaryJobMetrics {
  expectedIncome: number | null;
  pendingPaymentsAmount: number;
  remainingExpectedIncome: number | null;
  estimatedHourlyYield: number | null;
  expectedIncomeFromHourlyRate: number | null;
}

// Jornada laboral (puede tener datos incompletos y cruzar medianoche)
export interface WorkdayItem {
  id: string;
  userId: string;
  jobId: string;
  workDate: string | null;
  startTime: string | null;
  endTime: string | null;
  breakMinutes: number;
  minutes: number | null;
  isIncomplete: boolean;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

// Cobro vinculado a un trabajo
export interface PaymentItem {
  id: string;
  userId: string;
  jobId: string;
  amount: number | string | null;
  status: PaymentStatus;
  method: PaymentMethod | null;
  isIncomplete: boolean;
  dueDate: string | null;
  paidAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

// Trabajo devuelto por GET /jobs (panel) y GET /jobs/:id (detalle completo)
export interface JobItem {
  id: string;
  userId: string;
  title: string;
  type: JobType;
  clientName: string | null;
  hourlyRate: number | string | null;
  expectedIncome: number | string | null;
  status: JobStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  workdays: WorkdayItem[];
  payments: PaymentItem[];
  hasPendingData: boolean;
  sortAnchorDate: string;
  detailPath: string;
  metrics: PrimaryJobMetrics;
  secondaryMetrics: SecondaryJobMetrics;
}

// Payloads para crear y actualizar Trabajos
export interface CreateJobPayload {
  title: string;
  type?: JobType;
  clientName?: string | null;
  hourlyRate?: number | null;
  expectedIncome?: number | null;
  status?: JobStatus;
  notes?: string | null;
}

export interface UpdateJobPayload {
  title?: string;
  type?: JobType;
  clientName?: string | null;
  hourlyRate?: number | null;
  expectedIncome?: number | null;
  status?: JobStatus;
  notes?: string | null;
}

// Payloads para crear y actualizar Jornadas
export interface CreateWorkdayPayload {
  jobId: string;
  workDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  breakMinutes?: number;
  minutes?: number | null;
  description?: string | null;
}

export interface UpdateWorkdayPayload {
  workDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  breakMinutes?: number | null;
  minutes?: number | null;
  description?: string | null;
}

// Payloads para crear y actualizar Cobros
export interface CreatePaymentPayload {
  jobId: string;
  amount?: number | null;
  status?: PaymentStatus;
  method?: PaymentMethod | null;
  dueDate?: string | null;
  paidAt?: string | null;
  notes?: string | null;
}

export interface UpdatePaymentPayload {
  amount?: number | null;
  status?: PaymentStatus;
  method?: PaymentMethod | null;
  dueDate?: string | null;
  paidAt?: string | null;
  notes?: string | null;
}
