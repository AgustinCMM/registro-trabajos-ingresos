// Coordina el parseo por IA y la persistencia en lote usando transacciones en Prisma v8.

import { db } from "../prisma/db";
import { parseBatchWithGroq, type ParsedBatchPayload } from "../utils/aiBatchParser.util";
import {
  parseFormWithGroq,
  type AiFormTarget,
  type ParsedFormResult,
} from "../utils/aiFormParser.util";
import type { CreateJobData } from "./job.model";
import type { CreateWorkdayData } from "./workday.model";
import type { CreatePaymentData } from "./payment.model";

export interface BatchJobCreateBundle {
  jobData: CreateJobData;
  workdaysData: Array<Omit<CreateWorkdayData, "jobId" | "userId">>;
  paymentsData: Array<Omit<CreatePaymentData, "jobId" | "userId">>;
}

function normalizeDecimalField(value: string | number | null | undefined): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  return String(value);
}

// Delega la interpretación de un formulario individual hacia la utilidad de Groq
export async function requestParsedForm(target: AiFormTarget, text: string): Promise<ParsedFormResult> {
  return parseFormWithGroq(target, text);
}

// Delega la interpretación en lote de trabajos, jornadas y cobros hacia Groq
export async function requestParsedBatch(text: string): Promise<ParsedBatchPayload> {
  return parseBatchWithGroq(text);
}

// Persiste de forma atómica un lote completo de trabajos con sus jornadas y cobros
export async function createBatchJobsWithChildrenRecord(bundles: BatchJobCreateBundle[]) {
  return db.transaction(async (tx) => {
    const createdJobs = [];

    for (const bundle of bundles) {
      const { jobData, workdaysData, paymentsData } = bundle;
      const createdJob = await tx.orm.public.Job.create({
        userId: jobData.userId,
        title: jobData.title,
        type: jobData.type ?? "PROJECT",
        clientName: jobData.clientName ?? null,
        hourlyRate: normalizeDecimalField(jobData.hourlyRate),
        expectedIncome: normalizeDecimalField(jobData.expectedIncome),
        status: jobData.status ?? "ACTIVE",
        hasPendingData: false,
        notes: jobData.notes ?? null,
      });

      const createdWorkdays = await Promise.all(
        workdaysData.map((workday) =>
          tx.orm.public.Workday.create({
            userId: jobData.userId,
            jobId: createdJob.id,
            workDate: workday.workDate ?? null,
            startTime: workday.startTime ?? null,
            endTime: workday.endTime ?? null,
            breakMinutes: workday.breakMinutes,
            minutes: workday.minutes ?? null,
            isIncomplete: workday.isIncomplete,
            description: workday.description ?? null,
          })
        )
      );

      const createdPayments = await Promise.all(
        paymentsData.map((payment) =>
          tx.orm.public.Payment.create({
            userId: jobData.userId,
            jobId: createdJob.id,
            amount: normalizeDecimalField(payment.amount),
            status: payment.status ?? "PENDING",
            method: payment.method ?? null,
            isIncomplete: payment.isIncomplete,
            dueDate: payment.dueDate ?? null,
            paidAt: payment.paidAt ?? null,
            notes: payment.notes ?? null,
          })
        )
      );

      const hasPendingData =
        createdWorkdays.some((item) => item.isIncomplete) ||
        createdPayments.some((item) => item.isIncomplete);

      if (hasPendingData) {
        await tx.orm.public.Job.where({ id: createdJob.id }).update({ hasPendingData: true });
      }

      createdJobs.push({
        ...createdJob,
        hasPendingData,
        workdays: createdWorkdays,
        payments: createdPayments,
      });
    }

    return createdJobs;
  });
}

// Crea un trabajo con sus jornadas y cobros asociados dentro de una transacción
export async function createJobWithChildrenRecord(
  jobData: CreateJobData,
  workdaysData: Array<Omit<CreateWorkdayData, "jobId" | "userId">>,
  paymentsData: Array<Omit<CreatePaymentData, "jobId" | "userId">>
) {
  const [created] = await createBatchJobsWithChildrenRecord([
    { jobData, workdaysData, paymentsData },
  ]);
  return created;
}