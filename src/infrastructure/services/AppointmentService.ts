import { api } from '../http/api';

export type ApiAppointmentStatus = 'PENDENTE' | 'CONFIRMADO' | 'CANCELADO' | 'REALIZADO';
export interface ApiAppointmentProcedure {
  id?: number | null;
  procedureId: number | null;
  procedureCode?: string | null;
  description: string;
  value: number;
  classification: string;
}
export interface ApiAppointment {
  id: number;
  code: string;
  quotationId?: number | null;
  status: ApiAppointmentStatus;
  start: string;
  end: string;
  title: string | null;
  patientId: number | null;
  patientName: string;
  patientCpf: string | null;
  professionalUserId: number | null;
  /** Somente leitura; ignorado em register/edit. */
  professionalName?: string | null;
  notes: string | null;
  procedures: ApiAppointmentProcedure[];
}
export type AppointmentInput = Omit<ApiAppointment, 'id' | 'code' | 'procedures' | 'professionalName'> & {
  procedures: Array<ApiAppointmentProcedure | { procedureId: number }>;
};
interface Envelope<T> { data: T; error?: { message?: string } | null }
function unwrap<T>(response: { data: Envelope<T> }): T {
  if (response.data?.error || response.data?.data == null) {
    throw new Error(response.data?.error?.message || 'Resposta inesperada da API.');
  }
  return response.data.data;
}
export interface ClinicalHistoryEntry {
  appointment: ApiAppointment;
  description: string;
}
export const AppointmentService = {
  async clinicalHistory(patientId: number, signal?: AbortSignal) {
    return unwrap(await api.get<Envelope<ClinicalHistoryEntry[]>>(`/appointment/patient/${patientId}/clinical-history`, { signal }));
  },
  async saveClinicalDescription(patientId: number, id: number, description: string, previous: string) {
    return unwrap(await api.patch<Envelope<string>>(`/appointment/patient/${patientId}/clinical-history/${id}`, { description, previous }));
  },
  async list(start: string, end: string, signal?: AbortSignal) {
    return unwrap(await api.get<Envelope<ApiAppointment[]>>('/appointment/list', { params: { start, end }, signal }));
  },
  /** Histórico do paciente: sem start/end traz todos os atendimentos, do mais recente ao mais antigo. */
  async history(patientId: number, signal?: AbortSignal) {
    return unwrap(await api.get<Envelope<ApiAppointment[]>>('/appointment/list', { params: { patientId }, signal }));
  },
  async details(id: string) {
    return unwrap(await api.get<Envelope<ApiAppointment>>(`/appointment/details/${id}`));
  },
  async create(body: AppointmentInput) {
    return unwrap(await api.post<Envelope<ApiAppointment>>('/appointment/register', body));
  },
  async edit(id: string, body: AppointmentInput) {
    return unwrap(await api.post<Envelope<ApiAppointment>>('/appointment/edit', { ...body, id: Number(id) }));
  },
  async cancel(id: string) {
    return unwrap(await api.delete<Envelope<boolean>>(`/appointment/delete/${id}`));
  },
  async status(id: string, status: ApiAppointmentStatus, adjustment?: { adjustmentConfirmation: string; extraDueDate?: string }) {
    return unwrap(await api.patch<Envelope<ApiAppointment>>(`/appointment/${id}/status`, { status, ...adjustment }));
  },
  async schedule(id: string, start: string, end: string) {
    return unwrap(await api.patch<Envelope<ApiAppointment>>(`/appointment/${id}/schedule`, { start, end }));
  },
};
