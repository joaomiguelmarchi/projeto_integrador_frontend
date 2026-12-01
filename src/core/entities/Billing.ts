export type AccountStatus = 'Em faturamento' | 'Faturado' | 'Aguardando faturamento' | 'Inativo'
export interface Payment {
  id: number
  installmentNumber: number
  dueDate: string
  amount: number // Centavos para evitar arredondamento financeiro.
  status: 'Pago' | 'Pendente'
}
export interface PatientAccount {
  id: number
  code: string
  patientId: number | null
  patientName: string
  phone: string
  paymentMethod: string | null
  attendanceId: string
  invoicedAt: string | null
  generatedAt: string
  status: AccountStatus
  totalAmount: number
  procedures: { id: number; name: string; quantity: number; unitAmount: number }[]
  payments: Payment[]
}
export const accountTotal = (account: PatientAccount) => account.totalAmount
export const outstandingTotal = (account: PatientAccount) => account.status === 'Aguardando faturamento' ? accountTotal(account) : account.payments.reduce((sum, payment) => sum + (payment.status === 'Pendente' ? payment.amount : 0), 0)
export const isOverdue = (payment: Payment, today: string) => payment.status === 'Pendente' && payment.dueDate < today
export const overdueTotal = (account: PatientAccount, today: string) => account.payments.reduce((sum, payment) => sum + (isOverdue(payment, today) ? payment.amount : 0), 0)
