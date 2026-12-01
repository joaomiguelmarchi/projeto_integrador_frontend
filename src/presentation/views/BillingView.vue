<template>
  <AppLayout title="Faturamento">
    <div class="billing-page bg-[var(--p-surface-0)] rounded-2xl shadow-sm flex flex-col overflow-hidden flex-1 border border-[var(--p-surface-200)]">
      <AppTableToolbar v-model="search" placeholder="Pesquisar contas ou pacientes" :has-filters="!!search || [...Object.values(accountFilters), ...Object.values(debtorFilters)].some(filter => !!filter.value)" @clear="clearFilters" />
      <div v-if="listError" role="alert" class="p-4 flex items-center gap-3"><span>{{ listError }}</span><Button label="Tentar novamente" size="small" :disabled="loading || busy" @click="loadAccounts" /></div>
      <Tabs value="accounts" class="patient-record-tabs">
        <TabList>
          <Tab value="accounts"><span class="patient-record-tab-label"><i class="pi pi-receipt" />Faturamento</span></Tab>
          <Tab value="debtors"><span class="patient-record-tab-label"><i class="pi pi-users" />Devedores</span></Tab>
        </TabList>
        <TabPanels class="patient-record-tab-panels !p-0">
          <TabPanel value="accounts" class="patient-record-tab-panel">
            <DataTable contextMenu @row-contextmenu="showAccountMenu" v-model:selection="selectedGridAccount" selectionMode="single" v-model:filters="accountFilters" filterDisplay="row" :rowClass="rowClass" :loading="loading" :value="filteredAccounts" class="app-table flex-1 px-4 sm:px-6 pb-2" dataKey="id" paginator :rows="10" :rowsPerPageOptions="[5, 10, 20]" scrollable scrollHeight="flex" paginatorTemplate="RowsPerPageDropdown PrevPageLink CurrentPageReport NextPageLink" currentPageReportTemplate="{first}–{last} de {totalRecords} registros">
              <template #empty><AppEmptyState :title="loading ? 'Carregando contas…' : listError ? 'Não foi possível carregar as contas.' : 'Nenhuma conta encontrada.'" /></template>
              <Column field="status" header="Status" :showFilterMenu="false" style="width: 8rem"><template #body="{ data }"><div class="flex justify-left w-full pl-2"><AppStatusBadge :value="data.status" /></div></template><template #filter="{ filterModel, filterCallback }"><Select v-model="filterModel.value" @change="filterCallback()" :options="statuses" showClear placeholder="Todos" aria-label="Status da conta" class="w-full h-[36px] text-sm" /></template></Column>
              <Column field="code" header="Conta" :showFilterMenu="false"><template #filter="{ filterModel, filterCallback }"><InputText v-model="filterModel.value" @input="filterCallback()" placeholder="Buscar conta" aria-label="Buscar conta" class="p-column-filter py-1 px-2 text-sm h-[36px] w-full" /></template></Column>
              <Column field="patientName" header="Paciente" :showFilterMenu="false"><template #filter="{ filterModel, filterCallback }"><InputText v-model="filterModel.value" @input="filterCallback()" placeholder="Buscar paciente" aria-label="Buscar paciente" class="p-column-filter py-1 px-2 text-sm h-[36px] w-full" /></template></Column>
              <Column field="generationLabel" header="Data geração" :showFilterMenu="false"><template #filter="{ filterModel, filterCallback }"><InputText v-model="filterModel.value" @input="filterCallback()" placeholder="Buscar data" aria-label="Buscar data" class="p-column-filter py-1 px-2 text-sm h-[36px] w-full" /></template></Column>
              <Column headerClass="app-numeric-cell" bodyClass="app-numeric-cell" field="totalLabel" header="Valor total" :showFilterMenu="false"><template #filter="{ filterModel, filterCallback }"><InputText v-model="filterModel.value" @input="filterCallback()" placeholder="Buscar valor" aria-label="Buscar valor" class="p-column-filter py-1 px-2 text-sm h-[36px] w-full" /></template></Column>
              <Column headerClass="app-numeric-cell" bodyClass="app-numeric-cell" field="balanceLabel" header="Saldo em aberto" :showFilterMenu="false"><template #filter="{ filterModel, filterCallback }"><InputText v-model="filterModel.value" @input="filterCallback()" placeholder="Buscar saldo" aria-label="Buscar saldo" class="p-column-filter py-1 px-2 text-sm h-[36px] w-full" /></template></Column>
              <Column header="Ações" :exportable="false" headerClass="billing-actions-cell" bodyClass="billing-actions-cell" style="width: 10rem; min-width: 10rem"><template #body="{ data }"><div class="flex w-full items-center justify-center gap-2"><Button icon="pi pi-bars" aria-label="Detalhes da conta" v-tooltip.top="'Detalhes da conta'" variant="outlined" rounded size="small" @click="openAccount(data)" /><Button icon="pi pi-trash" variant="outlined" rounded severity="danger" size="small" aria-label="Inativar conta" v-tooltip.top="'Inativar conta'" :disabled="busy || data.status === 'Inativo'" @click="accountToDeactivate = data" /></div></template></Column>
            </DataTable>
          </TabPanel>
          <TabPanel value="debtors" class="patient-record-tab-panel">
            <div class="billing-dashboard-toggle">
              <Button
                label="Resumo dos devedores"
                :icon="dashboardExpanded ? 'pi pi-chevron-up' : 'pi pi-chevron-down'"
                iconPos="right"
                text
                :aria-expanded="dashboardExpanded"
                aria-controls="billing-debtor-dashboard"
                @click="dashboardExpanded = !dashboardExpanded"
              />
            </div>
            <section v-show="dashboardExpanded" id="billing-debtor-dashboard" class="billing-dashboard" aria-label="Resumo dos devedores">
              <article class="billing-metric">
                <div class="billing-metric-heading"><span>Pacientes com atraso</span><i class="pi pi-users billing-metric-icon" aria-hidden="true" /></div>
                <strong class="billing-metric-value">{{ debtorCount }}</strong>
                <span class="billing-metric-caption">{{ debtors.length }} {{ debtors.length === 1 ? 'conta em acompanhamento' : 'contas em acompanhamento' }}</span>
              </article>
              <article class="billing-metric billing-metric-overdue">
                <div class="billing-metric-heading"><span>Total vencido</span><i class="pi pi-calendar-clock billing-metric-icon" aria-hidden="true" /></div>
                <strong class="billing-metric-value">{{ currency(totalOverdue) }}</strong>
                <span class="billing-metric-caption">Pagamentos com vencimento em atraso</span>
              </article>
              <article class="billing-metric">
                <div class="billing-metric-heading"><span>Saldo em aberto dos devedores</span><i class="pi pi-wallet billing-metric-icon" aria-hidden="true" /></div>
                <strong class="billing-metric-value">{{ currency(debtorBalance) }}</strong>
                <span class="billing-metric-caption">{{ currency(debtorBalance - totalOverdue) }} a vencer</span>
              </article>
            </section>
            <DataTable v-model:filters="debtorFilters" filterDisplay="row" :rowsPerPageOptions="[5, 10, 20]" :loading="loading" :value="filteredDebtors" class="app-table flex-1 px-4 sm:px-6 pb-2" dataKey="id" paginator :rows="10" scrollable scrollHeight="flex" paginatorTemplate="RowsPerPageDropdown PrevPageLink CurrentPageReport NextPageLink" currentPageReportTemplate="{first}–{last} de {totalRecords} registros">
              <template #empty><AppEmptyState :title="loading ? 'Carregando contas…' : listError ? 'Não foi possível carregar as contas.' : 'Nenhuma conta vencida encontrada.'" /></template>
              <Column field="patientName" header="Paciente" :showFilterMenu="false"><template #filter="{ filterModel, filterCallback }"><InputText v-model="filterModel.value" @input="filterCallback()" placeholder="Buscar paciente" aria-label="Buscar paciente" class="p-column-filter py-1 px-2 text-sm h-[36px] w-full" /></template></Column>
              <Column field="code" header="Conta" :showFilterMenu="false"><template #filter="{ filterModel, filterCallback }"><InputText v-model="filterModel.value" @input="filterCallback()" placeholder="Buscar conta" aria-label="Buscar conta" class="p-column-filter py-1 px-2 text-sm h-[36px] w-full" /></template></Column>
              <Column field="phone" header="Telefone" :showFilterMenu="false"><template #filter="{ filterModel, filterCallback }"><InputText v-model="filterModel.value" @input="filterCallback()" placeholder="Buscar telefone" aria-label="Buscar telefone" class="p-column-filter py-1 px-2 text-sm h-[36px] w-full" /></template></Column>
              <Column field="dueLabel" header="Data vencimento" :showFilterMenu="false"><template #filter="{ filterModel, filterCallback }"><InputText v-model="filterModel.value" @input="filterCallback()" placeholder="Buscar vencimento" aria-label="Buscar vencimento" class="p-column-filter py-1 px-2 text-sm h-[36px] w-full" /></template></Column>
              <Column headerClass="app-numeric-cell" bodyClass="app-numeric-cell" field="overdueLabel" header="Valor vencido" :showFilterMenu="false"><template #body="{ data }"><strong class="billing-overdue">{{ data.overdueLabel }}</strong></template><template #filter="{ filterModel, filterCallback }"><InputText v-model="filterModel.value" @input="filterCallback()" placeholder="Buscar valor vencido" aria-label="Buscar valor vencido" class="p-column-filter py-1 px-2 text-sm h-[36px] w-full" /></template></Column>
              <Column headerClass="app-numeric-cell" bodyClass="app-numeric-cell" field="balanceLabel" header="Saldo em aberto" :showFilterMenu="false"><template #filter="{ filterModel, filterCallback }"><InputText v-model="filterModel.value" @input="filterCallback()" placeholder="Buscar saldo" aria-label="Buscar saldo" class="p-column-filter py-1 px-2 text-sm h-[36px] w-full" /></template></Column>
              <Column header="Ações" :exportable="false" headerClass="billing-actions-cell" bodyClass="billing-actions-cell" style="width: 12rem; min-width: 12rem"><template #body="{ data }"><div class="flex w-full items-center justify-center gap-2"><Button icon="pi pi-bars" variant="outlined" rounded size="small" aria-label="Detalhes da conta" @click="openAccount(data)" /><Button aria-label="Cobrança" v-tooltip.top="'Cobrança'" icon="pi pi-comment" variant="outlined" rounded size="small" @click="collectionAccount = data" /><Button icon="pi pi-trash" variant="outlined" rounded severity="danger" size="small" aria-label="Inativar conta" v-tooltip.top="'Inativar conta'" :disabled="busy || data.status === 'Inativo'" @click="accountToDeactivate = data" /></div></template></Column>
            </DataTable>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </div>
  </AppLayout>
  <ContextMenu ref="accountMenu" :model="accountActions" />
  <Dialog :visible="!!deleteTarget" @update:visible="deleteTarget = null" header="Excluir permanentemente" modal :draggable="false" class="app-dialog" :style="{ width: '460px', maxWidth: '95vw' }">
    <div v-if="deleteTarget" class="app-confirm-body">
      <i class="pi pi-exclamation-triangle app-confirm-icon" />
      <span>Excluir permanentemente a conta <b>{{ deleteTarget.code }}</b> de <b>{{ deleteTarget.patientName }}</b>? Esta ação não pode ser desfeita.</span>
    </div>
    <template #footer>
      <Button label="Cancelar" text :disabled="busy" @click="deleteTarget = null" />
      <Button label="Excluir permanentemente" severity="danger" :loading="busy" @click="deleteTarget && changeInactiveAccount(deleteTarget, 'delete')" />
    </template>
  </Dialog>
  <Dialog :draggable="false" :visible="!!accountToDeactivate" @update:visible="accountToDeactivate = null" header="Confirmar inativação" modal class="app-dialog" :style="{ width: '450px', maxWidth: '95vw' }">
    <div class="app-confirm-body">
      <i class="pi pi-exclamation-triangle app-confirm-icon" />
      <div v-if="accountToDeactivate" class="app-dialog-section"><span>Tem certeza que deseja inativar a conta <b>{{ accountToDeactivate.code }}</b> do paciente <b>{{ accountToDeactivate.patientName }}</b>?</span></div>
    </div>
    <template #footer><Button label="Cancelar" icon="pi pi-times" text :disabled="busy" @click="accountToDeactivate = null" /><Button label="Inativar" icon="pi pi-check" severity="danger" :loading="busy" :disabled="busy" @click="confirmDeactivate" /></template>
  </Dialog>
  <Dialog :draggable="false" v-model:visible="detailVisible" header="Detalhes da conta" modal class="app-dialog p-fluid" :style="{ width: '1180px', maxWidth: '95vw' }">
    <div v-if="selectedAccount" class="app-dialog-body app-dialog-section">
      <AppDetailSummary :label="'Conta ' + selectedAccount.code" :title="selectedAccount.patientName" icon="pi-receipt" :status="selectedAccount.status" :items="[
        { label: 'Data geração', value: formatDate(selectedAccount.generatedAt) },
        { label: 'Atendimento', value: selectedAccount.attendanceId },
        { label: 'Telefone', value: selectedAccount.phone }
      ]" />
      <div class="billing-account-totals">
        <div><span>Valor total</span><strong>{{ currency(accountTotal(selectedAccount)) }}</strong></div>
        <div class="billing-total-paid"><span>Valor pago</span><strong>{{ currency(accountTotal(selectedAccount) - outstandingTotal(selectedAccount)) }}</strong></div>
        <div class="billing-total-balance"><span>Saldo em aberto</span><strong>{{ currency(outstandingTotal(selectedAccount)) }}</strong></div>
      </div>
      <section class="quotation-procedures-section">
      <div class="quotation-procedures-header"><h3 class="billing-section-title"><i class="pi pi-list" aria-hidden="true" />Procedimentos</h3><span class="billing-section-caption">{{ selectedAccount.procedures.length }} {{ selectedAccount.procedures.length === 1 ? 'item' : 'itens' }}</span></div>
      <DataTable :value="selectedAccount.procedures" class="quotation-procedures-table billing-detail-table" scrollable>
        <Column field="name" header="Procedimento" /><Column field="quantity" header="Quantidade" headerClass="app-numeric-cell" bodyClass="app-numeric-cell" />
        <Column headerClass="app-numeric-cell" bodyClass="app-numeric-cell" header="Valor unitário"><template #body="{ data }">{{ currency(data.unitAmount) }}</template></Column>
        <Column headerClass="app-numeric-cell" bodyClass="app-numeric-cell" header="Subtotal"><template #body="{ data }">{{ currency(data.unitAmount * data.quantity) }}</template></Column>
      </DataTable>
      </section>
      <section v-if="selectedAccount.status !== 'Aguardando faturamento'" class="quotation-procedures-section" :class="{ 'opacity-60': !paymentsAvailable }" :aria-disabled="!paymentsAvailable">
      <div class="quotation-procedures-header"><h3 class="billing-section-title"><i class="pi pi-wallet" aria-hidden="true" />Pagamentos</h3><span class="billing-section-caption"> {{ !paymentsAvailable || !selectedAccount.payments.length ? 'A definir' : selectedAccount.payments.length === 1 ? 'À vista' : `Parcelado em ${selectedAccount.payments.length} vezes` }}</span></div>
      <Button v-if="selectedAccount.status === 'Em faturamento'" label="Editar pagamentos" icon="pi pi-pencil" text :disabled="busy" @click="openPaymentEditor" />
      <p v-if="!paymentsAvailable" class="billing-muted">Pagamentos indisponíveis para esta conta.</p>
      <DataTable v-else :value="selectedAccount.payments" class="quotation-procedures-table billing-detail-table" scrollable>
        <Column header="Parcela"><template #body="{ data }">{{ data.installmentNumber }}</template></Column>
        <Column header="Status"><template #body="{ data }"><AppStatusBadge :value="data.status" /></template></Column>
        <Column field="dueDate" header="Vencimento"><template #body="{ data }">{{ formatDate(data.dueDate) }}<small v-if="selectedAccount.status === 'Em faturamento' && isOverdue(data, today)" class="billing-overdue block">Vencido</small></template></Column>
        <Column headerClass="app-numeric-cell" bodyClass="app-numeric-cell" header="Valor"><template #body="{ data }">{{ currency(data.amount) }}</template></Column>
        <Column headerClass="app-actions-cell" bodyClass="app-actions-cell" header="Ações" :exportable="false" style="min-width: 14rem"><template #body="{ data }"><Button v-if="data.status === 'Pendente' && selectedAccount.status === 'Em faturamento'" :disabled="busy" label="Confirmar pagamento" icon="pi pi-check-circle" class="billing-confirm-payment" @click="paymentToConfirm = data" /><span v-else class="billing-muted">{{ data.status === 'Pago' ? 'Recebido' : 'Indisponível' }}</span></template></Column>
      </DataTable>
      </section>
    </div>
    <template #footer><Button label="Fechar" icon="pi pi-times" text @click="detailVisible = false" /><Button v-if="selectedAccount?.status === 'Aguardando faturamento'" label="Faturar conta" icon="pi pi-check" :disabled="busy" @click="openInvoice" /></template>
  </Dialog>
  <Dialog :draggable="false" :visible="!!paymentToConfirm" @update:visible="paymentToConfirm = null" header="Confirmar recebimento" modal class="app-dialog" :style="{ width: '460px', maxWidth: '95vw' }">
    <div class="app-confirm-body" v-if="paymentToConfirm"><i class="pi pi-exclamation-triangle app-confirm-icon" /><div>Confirma o recebimento de <strong>{{ currency(paymentToConfirm.amount) }}</strong>, referente ao vencimento {{ formatDate(paymentToConfirm.dueDate) }}?</div></div>
    <template #footer><Button label="Cancelar" icon="pi pi-times" text :disabled="busy" @click="paymentToConfirm = null" /><Button label="Confirmar pagamento" icon="pi pi-check" :loading="busy" :disabled="busy" @click="confirmPayment" /></template>
  </Dialog>
  <Dialog v-model:visible="editPaymentsVisible" header="Editar pagamentos" modal :draggable="false" :closable="!busy" :closeOnEscape="!busy" class="app-dialog" :style="{ width: '560px', maxWidth: '95vw' }">
    <div class="app-dialog-body grid gap-4">
      <label>Quantidade de parcelas em aberto
        <Select :modelValue="draftPayments.length" :options="countOptions" class="w-full" @update:modelValue="resizeDraft" />
      </label>
      <div v-for="(row, i) in draftPayments" :key="i" class="grid gap-2 sm:grid-cols-2">
        <label>Valor da parcela {{ draftNumbers[i] }}
          <InputNumber v-model="row.value" mode="currency" currency="BRL" locale="pt-BR" :minFractionDigits="2" :min="0.01" fluid />
        </label>
        <label>Vencimento <InputText v-model="row.dueDate" type="date" required class="w-full" /></label>
      </div>
      <div>Saldo em aberto <strong>{{ currency(editBalance) }}</strong></div>
      <div v-if="editDifference" role="status">Diferença a distribuir <strong>{{ currency(editDifference) }}</strong></div>
    </div>
    <template #footer>
      <Button label="Cancelar" text :disabled="busy" @click="editPaymentsVisible = false" />
      <Button label="Salvar alterações" icon="pi pi-check" :loading="busy" :disabled="busy || !validDraft" @click="savePaymentPlan" />
    </template>
  </Dialog>
  <Dialog :draggable="false" v-model:visible="invoiceVisible" header="Faturar conta" modal class="app-dialog" :style="{ width: '460px', maxWidth: '95vw' }">
    <div class="app-dialog-body grid gap-4">
      <label>Condição de pagamento *<Select v-model="condition" :options="['À vista', 'Parcelado']" class="w-full" /></label>
      <label v-if="condition === 'Parcelado'">Número de parcelas *<InputText required v-model="count" type="number" min="2" max="24" class="w-full" /></label>
      <label v-for="n in installmentCount" :key="n">{{ installmentCount === 1 ? 'Vencimento' : 'Vencimento da parcela ' + n }} *
        <InputText v-model="dates[n - 1]" required type="date" class="w-full" />
      </label>
    </div>
    <template #footer><Button label="Cancelar" icon="pi pi-times" text :disabled="busy" @click="invoiceVisible = false" /><Button label="Confirmar faturamento" icon="pi pi-check" :loading="busy" :disabled="busy || !validPlan" @click="confirmInvoice" /></template>
  </Dialog>
  <Dialog :draggable="false" :visible="!!collectionAccount" @update:visible="collectionAccount = null" header="Cobrança do paciente" modal class="app-dialog" :style="{ width: '580px', maxWidth: '95vw' }">
    <div class="app-dialog-body app-dialog-section" v-if="collectionAccount">
      <p><strong>{{ collectionAccount.patientName }}</strong> · {{ collectionAccount.phone }}</p>
      <label for="collection-message" class="app-field-label">Mensagem para cobrança</label>
      <Textarea id="collection-message" :modelValue="collectionMessage" readonly rows="6" class="w-full" />
      <p class="billing-muted">Copie e revise a mensagem antes de entrar em contato. Nenhuma mensagem é enviada automaticamente.</p>
    </div>
    <template #footer><Button label="Fechar" icon="pi pi-times" text @click="collectionAccount = null" /><Button label="Copiar mensagem" icon="pi pi-copy" @click="copyCollection" /></template>
  </Dialog>
</template>

<script setup lang="ts">
import AppDetailSummary from '../components/AppDetailSummary.vue';
import AppEmptyState from '../components/AppEmptyState.vue';
import { computed, onMounted, onUnmounted, ref } from 'vue'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import ContextMenu from 'primevue/contextmenu'
import Dialog from 'primevue/dialog'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Tabs from 'primevue/tabs'
import TabList from 'primevue/tablist'
import Tab from 'primevue/tab'
import TabPanels from 'primevue/tabpanels'
import TabPanel from 'primevue/tabpanel'
import AppStatusBadge from '../components/AppStatusBadge.vue'
import { FilterMatchMode } from '@primevue/core/api'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import AppTableToolbar from '../components/AppTableToolbar.vue'
import AppLayout from '../components/AppLayout.vue'
import { accountTotal, outstandingTotal, overdueTotal, isOverdue, type AccountStatus, type PatientAccount, type Payment } from '../../core/entities/Billing'
import { AccountService, type AccountApiStatus, type ApiAccount } from '../../infrastructure/services/AccountService'
import { getApiErrorMessage } from '../../infrastructure/http/api'
import axios from 'axios'

const statusFromApi: Record<AccountApiStatus, AccountStatus> = { PENDENTE: 'Aguardando faturamento', FATURADO: 'Em faturamento', INATIVO: 'Inativo' }
const toCents = (value: number) => Math.round(value * 100)
const fromApi = (data: ApiAccount): PatientAccount => ({
  id: data.id,
  code: data.code,
  patientId: data.patientId,
  patientName: data.patientName,
  phone: data.patientPhone ?? '—',
  attendanceId: data.appointmentCode ?? '—',
  generatedAt: data.generatedAt,
  invoicedAt: data.invoicedAt,
  paymentMethod: data.paymentMethod ?? null,
  status: data.status === 'FATURADO' && data.openValue === 0 ? 'Faturado' : statusFromApi[data.status],
  totalAmount: toCents(data.totalValue),
  procedures: data.procedures.map(item => ({ id: item.id, name: item.description, quantity: item.quantity, unitAmount: toCents(item.unitValue) })),
  payments: data.payments.map(item => ({ id: item.id, installmentNumber: item.installmentNumber, dueDate: item.dueDate, amount: toCents(item.value), status: item.status === 'PAGO' ? 'Pago' : 'Pendente' }))
})
const accounts = ref<PatientAccount[]>([])
const loading = ref(false)
const busy = ref(false)
const listError = ref('')
const statuses: AccountStatus[] = ['Aguardando faturamento', 'Em faturamento', 'Faturado', 'Inativo']
const search = ref('')
const dashboardExpanded = ref(false)
const selectedAccount = ref<PatientAccount | null>(null)
const accountToDeactivate = ref<PatientAccount | null>(null)
const detailVisible = ref(false)
const invoiceVisible = ref(false)
const paymentsAvailable = computed(() => ['Em faturamento', 'Faturado'].includes(selectedAccount.value?.status ?? ''))
const condition = ref('')
const count = ref('')
const dates = ref<string[]>([])
const installmentCount = computed(() => {
  if (condition.value === 'À vista') return 1
  const n = Number(count.value)
  return condition.value === 'Parcelado' && Number.isInteger(n) && n >= 2 && n <= 24 ? n : 0
})
const validPlan = computed(() => installmentCount.value > 0 &&
  Array.from({ length: installmentCount.value }, (_, i) => dates.value[i]).every(date => /^\d{4}-\d{2}-\d{2}$/.test(date ?? '')))
function openInvoice() {
  condition.value = ''
  count.value = ''
  dates.value = []
  invoiceVisible.value = true
}
const editPaymentsVisible = ref(false)
const draftPayments = ref<{ value: number | null; dueDate: string }[]>([])
const pendingIds = ref<number[]>([])
const editBalance = ref(0)
const paidNumbers = ref<number[]>([])
const countOptions = computed(() => Array.from({ length: Math.min(24 - paidNumbers.value.length, editBalance.value) }, (_, i) => i + 1))
const draftNumbers = computed(() => Array.from({ length: 24 }, (_, i) => i + 1).filter(n => !paidNumbers.value.includes(n)))
const editDifference = computed(() => editBalance.value - draftPayments.value.reduce((sum, row) => sum + toCents(row.value ?? 0), 0))
const validDraft = computed(() => draftPayments.value.length > 0 && editDifference.value === 0 &&
  draftPayments.value.every(row => (row.value ?? 0) > 0 && /^\d{4}-\d{2}-\d{2}$/.test(row.dueDate)))
function openPaymentEditor() {
  const account = selectedAccount.value
  if (account?.status !== 'Em faturamento') return
  const pending = account.payments.filter(p => p.status === 'Pendente').sort((a, b) => a.installmentNumber - b.installmentNumber)
  pendingIds.value = pending.map(p => p.id)
  paidNumbers.value = account.payments.filter(p => p.status === 'Pago').map(p => p.installmentNumber)
  editBalance.value = outstandingTotal(account)
  draftPayments.value = pending.map(p => ({ value: p.amount / 100, dueDate: p.dueDate }))
  editPaymentsVisible.value = true
}
function resizeDraft(n: number) {
  const base = Math.floor(editBalance.value / n)
  draftPayments.value = Array.from({ length: n }, (_, i) => ({
    value: (base + (i === n - 1 ? editBalance.value % n : 0)) / 100,
    dueDate: draftPayments.value[i]?.dueDate ?? ''
  }))
}
async function savePaymentPlan() {
  const account = selectedAccount.value
  if (busy.value || account?.status !== 'Em faturamento' || !validDraft.value) return
  busy.value = true
  try {
    replaceAccount(await AccountService.editPayments(account.id, {
      pendingIds: pendingIds.value,
      installments: draftPayments.value.map(row => ({ value: row.value!, dueDate: row.dueDate }))
    }))
    editPaymentsVisible.value = false
    toast.add({ severity: 'success', summary: 'Pagamentos atualizados', life: 3000 })
  } catch (error) {
    if (axios.isAxiosError(error) && [404, 409].includes(error.response?.status ?? 0)) editPaymentsVisible.value = false
    await showOperationError(error)
  } finally { busy.value = false }
}
const paymentToConfirm = ref<Payment | null>(null)
const collectionAccount = ref<PatientAccount | null>(null)
const toast = useToast()
const clinicDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
const localToday = () => clinicDate.format(new Date())
const today = ref(localToday())
let timer: ReturnType<typeof setInterval>
onMounted(() => { loadAccounts(); timer = setInterval(() => { today.value = localToday() }, 30000) })
onUnmounted(() => clearInterval(timer))
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const matches = (account: PatientAccount, query: string) => normalize([
  account.code, account.patientName, account.phone, account.status,
  formatDate(account.generatedAt), currency(accountTotal(account)), currency(outstandingTotal(account)),
  formatDate(oldestDue(account)), currency(overdueTotal(account, today.value)),
].join(' ')).includes(normalize(query.trim()))
const tableRow = (account: PatientAccount) => ({
  ...account,
  generationLabel: formatDate(account.generatedAt),
  totalLabel: currency(accountTotal(account)),
  balanceLabel: currency(outstandingTotal(account)),
  dueLabel: formatDate(oldestDue(account)),
  overdueLabel: currency(overdueTotal(account, today.value)),
})
const filteredAccounts = computed(() => accounts.value.filter(account => matches(account, search.value)).map(tableRow))
const debtors = computed(() => accounts.value.filter(account => account.status === 'Em faturamento' && overdueTotal(account, today.value) > 0))
const filteredDebtors = computed(() => debtors.value.filter(account => matches(account, search.value)).map(tableRow))
const debtorBalance = computed(() => debtors.value.reduce((sum, account) => sum + outstandingTotal(account), 0))
const debtorCount = computed(() => new Set(debtors.value.map(account => account.patientId)).size)
const totalOverdue = computed(() => debtors.value.reduce((sum, account) => sum + overdueTotal(account, today.value), 0))
const currency = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const formatDate = (date: string) => date.split('-').reverse().join('/')
const columnFilter = () => ({ value: null, matchMode: FilterMatchMode.CONTAINS })
const accountFilters = ref({ generationLabel: columnFilter(), totalLabel: columnFilter(), balanceLabel: columnFilter(), status: { value: null, matchMode: FilterMatchMode.EQUALS }, code: { value: null, matchMode: FilterMatchMode.CONTAINS }, patientName: { value: null, matchMode: FilterMatchMode.CONTAINS } })
const debtorFilters = ref({ dueLabel: columnFilter(), overdueLabel: columnFilter(), balanceLabel: columnFilter(), code: { value: null, matchMode: FilterMatchMode.CONTAINS }, patientName: { value: null, matchMode: FilterMatchMode.CONTAINS }, phone: { value: null, matchMode: FilterMatchMode.CONTAINS } })
function clearFilters() {
  search.value = ''
  Object.values(accountFilters.value).forEach(filter => filter.value = null)
  Object.values(debtorFilters.value).forEach(filter => filter.value = null)
}
const rowClass = (account: PatientAccount) => [{ 'inactive-row': account.status === 'Inativo' }]
const oldestDue = (account: PatientAccount) => account.payments.filter(payment => isOverdue(payment, today.value)).map(payment => payment.dueDate).sort()[0] || ''
function openAccount(account: PatientAccount) {
  selectedAccount.value = accounts.value.find(item => item.id === account.id) ?? null
  detailVisible.value = !!selectedAccount.value
}
async function loadAccounts() {
  loading.value = true
  listError.value = ''
  try { accounts.value = (await AccountService.list()).map(fromApi) }
  catch (error) { listError.value = getApiErrorMessage(error) }
  finally { loading.value = false }
}
function replaceAccount(data: ApiAccount) {
  const saved = fromApi(data)
  const index = accounts.value.findIndex(item => item.id === saved.id)
  if (index < 0) accounts.value.unshift(saved)
  else accounts.value.splice(index, 1, saved)
  if (selectedAccount.value?.id === saved.id) selectedAccount.value = saved
}
async function showOperationError(error: unknown) {
  toast.add({ severity: 'error', summary: 'Operação não concluída', detail: getApiErrorMessage(error), life: 6000 })
  if (axios.isAxiosError(error) && [404, 409].includes(error.response?.status ?? 0)) {
    await loadAccounts()
    const current = selectedAccount.value
    selectedAccount.value = current ? accounts.value.find(item => item.id === current.id) ?? null : null
    if (!selectedAccount.value) detailVisible.value = false
  }
}
async function confirmDeactivate() {
  const target = accountToDeactivate.value
  if (busy.value || !target || target.status === 'Inativo') return
  busy.value = true
  try {
    await AccountService.inactivate(target.id)
    const account = accounts.value.find(item => item.id === target.id)
    if (account) account.status = 'Inativo'
    accountToDeactivate.value = null
    toast.add({ severity: 'success', summary: 'Conta inativada', life: 3000 })
  } catch (error) { accountToDeactivate.value = null; await showOperationError(error) }
  finally { busy.value = false }
}
async function confirmPayment() {
  const payment = paymentToConfirm.value
  const account = selectedAccount.value
  if (busy.value || !payment || account?.status !== 'Em faturamento' || payment.status !== 'Pendente') return
  busy.value = true
  try {
    replaceAccount(await AccountService.pay(account.id, payment.id))
    paymentToConfirm.value = null
    toast.add({ severity: 'success', summary: 'Pagamento registrado', life: 3000 })
  } catch (error) { paymentToConfirm.value = null; await showOperationError(error) }
  finally { busy.value = false }
}
async function confirmInvoice() {
  const account = selectedAccount.value
  if (busy.value || account?.status !== 'Aguardando faturamento') return
  busy.value = true
  try {
    if (!validPlan.value) return
    const installments = installmentCount.value
    replaceAccount(await AccountService.invoice(account.id, { installments, dueDates: dates.value.slice(0, installments) }))
    invoiceVisible.value = false
    toast.add({ severity: 'success', summary: 'Conta faturada', life: 3000 })
  } catch (error) { invoiceVisible.value = false; await showOperationError(error) }
  finally { busy.value = false }
}
const collectionMessage = computed(() => {
  const account = collectionAccount.value
  return account ? `Olá, ${account.patientName}! Identificamos um valor pendente de ${currency(overdueTotal(account, today.value))} referente às parcelas vencidas da conta ${account.code}. Poderia entrar em contato com a clínica para combinarmos a regularização? Caso já tenha pago, por favor nos envie o comprovante. Obrigado!` : ''
})
async function copyCollection() {
  try { await navigator.clipboard.writeText(collectionMessage.value); toast.add({ severity: 'success', summary: 'Mensagem copiada', life: 3000 }) }
  catch { toast.add({ severity: 'warn', summary: 'Não foi possível copiar', detail: 'Selecione e copie o texto da mensagem manualmente.', life: 4000 }) }
}

const accountMenu = ref<InstanceType<typeof ContextMenu> | null>(null)
const deleteTarget = ref<PatientAccount | null>(null)
const accountActions = ref<{ label: string; icon: string; command: () => void }[]>([])
function showAccountMenu(event: { originalEvent: Event; data: PatientAccount }) {
  const account = event.data
  selectedGridAccount.value = account
  if (busy.value) return
  if (account.status === 'Aguardando faturamento') {
    accountActions.value = [{ label: 'Faturar conta', icon: 'pi pi-receipt', command: () => {
      selectedAccount.value = account
      openInvoice()
    } }]
  } else if (account.status === 'Inativo') {
    accountActions.value = [
      { label: 'Reativar conta', icon: 'pi pi-refresh', command: () => changeInactiveAccount(account, 'reactivate') },
    ]
    if (account.invoicedAt === null) {
      accountActions.value.push({ label: 'Excluir permanentemente', icon: 'pi pi-trash', command: () => { deleteTarget.value = account } })
    }
  } else {
    accountMenu.value?.hide()
    return
  }
  accountMenu.value?.show(event.originalEvent)
}
async function changeInactiveAccount(account: PatientAccount, action: 'reactivate' | 'delete') {
  if (busy.value || account.status !== 'Inativo' || (action === 'delete' && account.invoicedAt !== null)) return
  busy.value = true
  try {
    if (action === 'reactivate') {
      replaceAccount(await AccountService.reactivate(account.id))
    } else {
      await AccountService.deletePermanent(account.id)
      accounts.value = accounts.value.filter(item => item.id !== account.id)
      selectedGridAccount.value = null
    }
    toast.add({ severity: 'success', summary: action === 'reactivate' ? 'Conta reativada' : 'Conta excluída', life: 3000 })
  } catch (error) { await showOperationError(error) }
  finally { deleteTarget.value = null; busy.value = false }
}
const selectedGridAccount = ref<PatientAccount | null>(null);

</script>

<style scoped>
.billing-page { min-height: 0; }
.billing-page :deep(.app-table .billing-actions-cell) {
  padding-left: .75rem;
  padding-right: .75rem;
  text-align: center;
  vertical-align: middle;
}
.billing-muted { color: var(--p-surface-500); font-size: .85rem; }
.billing-overdue { color: var(--p-primary-1010); }

.billing-dashboard-toggle { display: flex; align-items: center; padding: .5rem 1.25rem; border-bottom: 1px solid var(--p-surface-200); }
.billing-dashboard { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; padding: 1.25rem; }
.billing-metric { display: flex; flex-direction: column; gap: .65rem; min-width: 0; padding: 1.25rem; border: 1px solid var(--p-surface-200); border-radius: .75rem; background: var(--p-surface-0); box-shadow: 0 2px 8px color-mix(in srgb, var(--p-primary-600) 5%, transparent); }
.billing-metric-heading { display: flex; align-items: center; justify-content: space-between; gap: .75rem; color: var(--p-surface-600); font-size: .875rem; font-weight: 600; }
.billing-metric-icon { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; width: 2.5rem; height: 2.5rem; border-radius: .75rem; background: var(--p-primary-50); color: var(--p-primary-600); }
.billing-metric-value { font-size: clamp(1.35rem, 2vw, 1.75rem); font-weight: 700; color: var(--p-primary-700); letter-spacing: -.025em; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.billing-metric-caption, .billing-section-caption { font-size: .8125rem; color: var(--p-surface-500); }
.billing-metric-overdue { border-color: color-mix(in srgb, var(--p-primary-1010) 22%, var(--p-surface-200)); background: color-mix(in srgb, var(--p-primary-1010) 3%, var(--p-surface-0)); }
.billing-metric-overdue .billing-metric-icon { color: var(--p-primary-1010); background: color-mix(in srgb, var(--p-primary-1010) 10%, var(--p-surface-0)); }
.billing-metric-overdue .billing-metric-value { color: var(--p-primary-1010); }
.billing-account-totals { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .875rem; }
.billing-account-totals > div { display: flex; flex-direction: column; gap: .5rem; padding: 1rem; border: 1px solid var(--p-surface-200); border-radius: .75rem; }
.billing-account-totals span { font-size: .8125rem; color: var(--p-surface-500); }
.billing-account-totals strong { font-size: 1.25rem; font-weight: 700; color: var(--p-surface-700); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.billing-account-totals .billing-total-paid strong { color: var(--p-primary-1000); }
.billing-account-totals .billing-total-balance { background: var(--p-primary-50); border-color: var(--p-primary-100); }
.billing-account-totals .billing-total-balance strong { color: var(--p-primary-700); }
.billing-section-title { display: flex; align-items: center; gap: .5rem; margin: 0; font-size: .875rem; font-weight: 700; color: var(--p-surface-700); }
.billing-section-title i { color: var(--p-primary-600); }
@media (max-width: 1100px) { .billing-dashboard { grid-template-columns: 1fr; } }
@media (max-width: 640px) { .billing-account-totals { grid-template-columns: 1fr; } }
</style>
