// Utilidades puras para calcular duraciones (incluyendo cruces de medianoche y descansos),
// métricas principales concretas, métricas secundarias estimadas y ordenación del panel.

export interface WorkdayMetricInput {
  id?: string;
  jobId?: string;
  workDate?: Date | string | null;
  startTime?: Date | string | null;
  endTime?: Date | string | null;
  breakMinutes?: number | null;
  minutes?: number | null;
  isIncomplete?: boolean;
  description?: string | null;
}

export interface PaymentMetricInput {
  id?: string;
  jobId?: string;
  amount?: number | string | { toNumber?: () => number } | null;
  status: "PENDING" | "PAID" | "CANCELLED" | string;
  isIncomplete?: boolean;
  dueDate?: Date | string | null;
  paidAt?: Date | string | null;
  notes?: string | null;
}

export interface JobMetricInput {
  id: string;
  userId?: string;
  title?: string;
  type?: "EVENT" | "PROJECT" | "EMPLOYMENT" | "SERVICE";
  clientName?: string | null;
  hourlyRate?: number | string | { toNumber?: () => number } | null;
  expectedIncome?: number | string | { toNumber?: () => number } | null;
  status?: "ACTIVE" | "PAUSED" | "COMPLETED" | "ARCHIVED" | string;
  notes?: string | null;
  createdAt: Date | string;
  updatedAt?: Date | string;
  hasPendingData?: boolean;
  workdays?: WorkdayMetricInput[];
  payments?: PaymentMetricInput[];
}

export interface PrimaryJobMetrics {
  workedMinutes: number;
  workedHours: number;
  concreteIncome: number;
  hourlyYield: number | null;
}

export interface SecondaryJobMetrics {
  expectedIncome: number | null;
  pendingPaymentsAmount: number;
  remainingExpectedIncome: number | null;
  estimatedHourlyYield: number | null;
  expectedIncomeFromHourlyRate: number | null;
}

const MINUTES_PER_DAY = 24 * 60;
const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function toSafeNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  if (typeof value === "object" && value !== null && "toNumber" in value) {
    const fn = (value as { toNumber?: () => number }).toNumber;
    if (typeof fn === "function") {
      const num = fn.call(value);
      return Number.isFinite(num) ? num : null;
    }
  }

  return null;
}

export function toValidDate(value: Date | string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// Calcula la duración neta en minutos entre inicio y fin contemplando cruces de medianoche
// (+24h si endTime <= startTime) y descontando breakMinutes si se indica.
export function calculateDurationMinutes(
  startInput: Date | string | null | undefined,
  endInput: Date | string | null | undefined,
  breakMinutesInput: number | null | undefined = 0
): { minutes: number | null; error?: string } {
  const start = toValidDate(startInput);
  const end = toValidDate(endInput);

  if (!start || !end) {
    return { minutes: null };
  }

  let diffMs = end.getTime() - start.getTime();

  if (diffMs <= 0) {
    diffMs += MS_PER_DAY;
  }

  const rawMinutes = Math.round(diffMs / MS_PER_MINUTE);

  if (rawMinutes <= 0 || rawMinutes > MINUTES_PER_DAY) {
    return {
      minutes: null,
      error: "La duración calculada de la jornada debe ser mayor a 0 y no superar las 24 horas",
    };
  }

  const breakMinutes =
    breakMinutesInput !== undefined && breakMinutesInput !== null
      ? toSafeNumber(breakMinutesInput)
      : 0;

  if (breakMinutes === null || breakMinutes < 0 || breakMinutes >= rawMinutes) {
    return {
      minutes: null,
      error: "El descanso debe ser mayor o igual a 0 y menor que la duración total de la jornada",
    };
  }

  const netMinutes = Math.round(rawMinutes - breakMinutes);

  if (netMinutes <= 0 || netMinutes > MINUTES_PER_DAY) {
    return {
      minutes: null,
      error: "La duración neta de la jornada debe ser mayor a 0 y no superar las 24 horas",
    };
  }

  return { minutes: netMinutes };
}

export function isWorkdayIncomplete(params: {
  startTime?: Date | string | null;
  endTime?: Date | string | null;
  minutes?: number | null;
}): boolean {
  const hasValidMinutes = typeof params.minutes === "number" && params.minutes > 0;
  return !hasValidMinutes;
}

export function isPaymentIncomplete(amount: unknown): boolean {
  const numericAmount = toSafeNumber(amount);
  return numericAmount === null || numericAmount <= 0;
}

export function calculatePrimaryMetrics(
  workdays: WorkdayMetricInput[] = [],
  payments: PaymentMetricInput[] = []
): PrimaryJobMetrics {
  const workedMinutes = workdays.reduce((acc: number, workday: WorkdayMetricInput) => {
    const mins = typeof workday.minutes === "number" && workday.minutes > 0 ? workday.minutes : 0;
    return acc + mins;
  }, 0);

  const workedHours = Number((workedMinutes / 60).toFixed(2));

  const concreteIncomeNumber = payments.reduce((acc: number, payment: PaymentMetricInput) => {
    if (payment.status !== "PAID") {
      return acc;
    }

    const amount = toSafeNumber(payment.amount);
    return amount !== null && amount > 0 ? acc + amount : acc;
  }, 0);

  const concreteIncome = Number(concreteIncomeNumber.toFixed(2));

  const hourlyYield =
    workedHours > 0 && concreteIncome > 0
      ? Number((concreteIncome / workedHours).toFixed(2))
      : null;

  return {
    workedMinutes,
    workedHours,
    concreteIncome,
    hourlyYield,
  };
}

export function calculateSecondaryMetrics(
  job: Pick<JobMetricInput, "expectedIncome" | "hourlyRate">,
  _workdays: WorkdayMetricInput[] = [],
  payments: PaymentMetricInput[] = [],
  primary: PrimaryJobMetrics
): SecondaryJobMetrics {
  const expectedIncome = toSafeNumber(job.expectedIncome);
  const hourlyRate = toSafeNumber(job.hourlyRate);

  const pendingPaymentsAmountNumber = payments.reduce((acc: number, payment: PaymentMetricInput) => {
    if (payment.status !== "PENDING") {
      return acc;
    }

    const amount = toSafeNumber(payment.amount);
    return amount !== null && amount > 0 ? acc + amount : acc;
  }, 0);

  const pendingPaymentsAmount = Number(pendingPaymentsAmountNumber.toFixed(2));

  const remainingExpectedIncome =
    expectedIncome !== null
      ? Number(Math.max(0, expectedIncome - primary.concreteIncome).toFixed(2))
      : null;

  const estimatedHourlyYield =
    expectedIncome !== null && expectedIncome > 0 && primary.workedHours > 0
      ? Number((expectedIncome / primary.workedHours).toFixed(2))
      : null;

  const expectedIncomeFromHourlyRate =
    hourlyRate !== null
      ? Number((hourlyRate * primary.workedMinutes / 60).toFixed(2))
      : null;

  return {
    expectedIncome,
    pendingPaymentsAmount,
    remainingExpectedIncome,
    estimatedHourlyYield,
    expectedIncomeFromHourlyRate,
  };
}

function getWorkdaySortTimestamp(workday: WorkdayMetricInput): number | null {
  const dateCandidate = toValidDate(workday.workDate) ?? toValidDate(workday.startTime);
  return dateCandidate ? dateCandidate.getTime() : null;
}

export function getJobSortTimestamp(job: JobMetricInput): number {
  const workdayTimestamps = (job.workdays ?? [])
    .map(getWorkdaySortTimestamp)
    .filter((ts: number | null): ts is number => ts !== null);

  if (workdayTimestamps.length > 0) {
    return Math.min(...workdayTimestamps);
  }

  const created = toValidDate(job.createdAt);
  return created ? created.getTime() : 0;
}

export function sortJobsNewestFirst<T extends JobMetricInput>(jobs: T[]): T[] {
  return [...jobs].sort((a: T, b: T) => getJobSortTimestamp(b) - getJobSortTimestamp(a));
}
