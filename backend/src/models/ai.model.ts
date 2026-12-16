// Coordina el parseo por IA y la persistencia en lote usando los modelos del dominio.

import { parseBatchWithGroq, type ParsedBatchPayload } from "../utils/aiBatchParser.util";
import {
  parseFormWithGroq,
  type AiFormTarget,
  type ParsedFormResult,
} from "../utils/aiFormParser.util";
import {
  createJobRecord,
  setJobPendingDataFlag,
  type CreateJobData,
} from "./job.model";
import {
  createWorkdayRecord,
  type CreateWorkdayData,
} from "./workday.model";
import {
  createPaymentRecord,
  type CreatePaymentData,
} from "./payment.model";

// Delega la interpretación de un formulario individual hacia la utilidad de Groq
export async function requestParsedForm(target: AiFormTarget, text: string): Promise<ParsedFormResult> {
  return parseFormWithGroq(target, text);
}

// Delega la interpretación en lote de trabajos, jornadas y cobros hacia Groq
export async function requestParsedBatch(text: string): Promise<ParsedBatchPayload> {
  return parseBatchWithGroq(text);
}

// Crea un trabajo junto con sus jornadas y cobros asociados y sincroniza hasPendingData
export async function createJobWithChildrenRecord(
  jobData: CreateJobData,
  workdaysData: Array<Omit<CreateWorkdayData, "jobId" | "userId">>,
  paymentsData: Array<Omit<CreatePaymentData, "jobId" | "userId">>
) {
  const createdJob = await createJobRecord({
    ...jobData,
    hasPendingData: false,
  });

  const createdWorkdays = await Promise.all(
    workdaysData.map((workday) =>
      createWorkdayRecord({
        ...workday,
        userId: jobData.userId,
        jobId: createdJob.id,
      })
    )
  );

  const createdPayments = await Promise.all(
    paymentsData.map((payment) =>
      createPaymentRecord({
        ...payment,
        userId: jobData.userId,
        jobId: createdJob.id,
      })
    )
  );

  const hasPendingData =
    createdWorkdays.some((item) => item.isIncomplete) ||
    createdPayments.some((item) => item.isIncomplete);

  if (hasPendingData) {
    await setJobPendingDataFlag(createdJob.id, true);
  }

  return {
    ...createdJob,
    hasPendingData,
    workdays: createdWorkdays,
    payments: createdPayments,
  };
}