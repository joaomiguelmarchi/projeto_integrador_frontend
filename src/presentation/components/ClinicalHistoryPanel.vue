<template>
    <section class="patient-record-history-panel">
        <div v-if="loading" class="patient-record-empty-panel">Carregando atendimentos...</div>
        <div v-else-if="error" class="patient-record-empty-panel" role="alert">
            {{ error }} <Button label="Tentar novamente" text icon="pi pi-refresh" @click="load" />
        </div>
        <div v-else-if="!entries.length" class="patient-record-empty-panel">Nenhum atendimento realizado para este paciente.</div>
        <div v-else class="patient-record-history-list">
            <article v-for="entry in entries" :key="entry.appointment.id" class="clinical-card">
                <header class="clinical-header">
                    <time :datetime="entry.appointment.start" class="clinical-time">
                        <span><i class="pi pi-calendar" aria-hidden="true" />{{ entry.appointment.start.slice(0, 10).split('-').reverse().join('/') }}</span>
                        <span><i class="pi pi-clock" aria-hidden="true" />{{ entry.appointment.start.slice(11, 16) }}</span>
                    </time>
                    <span>Atendimento {{ entry.appointment.code }}</span>
                </header>
                <p v-if="entry.appointment.professionalName" class="clinical-professional">Profissional: {{ entry.appointment.professionalName }}</p>
                <section class="clinical-procedures">
                    <h4>Procedimentos realizados</h4>
                    <ul v-if="entry.appointment.procedures.length">
                        <li v-for="(procedure, i) in entry.appointment.procedures" :key="i">{{ procedure.description }}</li>
                    </ul>
                    <p v-else>Sem procedimentos informados.</p>
                </section>
                <div class="clinical-note">
                    <label :for="'clinical-note-' + entry.appointment.id">Descrição do atendimento</label>
                    <Textarea :id="'clinical-note-' + entry.appointment.id" v-model="entry.draft" rows="3" maxlength="10000" class="w-full" :disabled="entry.saving" />
                    <div><Button label="Salvar descrição" icon="pi pi-check" size="small" :loading="entry.saving"
                        :disabled="entry.saving || entry.draft === entry.description" @click="save(entry)" /></div>
                </div>
            </article>
        </div>
    </section>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import Button from 'primevue/button';
import Textarea from 'primevue/textarea';
import { useToast } from 'primevue/usetoast';
import { AppointmentService, type ClinicalHistoryEntry } from '../../infrastructure/services/AppointmentService';
import { getApiErrorMessage } from '../../infrastructure/http/api';

type Entry = ClinicalHistoryEntry & { draft: string; saving: boolean };
const props = defineProps<{ patientId: number }>();
const entries = ref<Entry[]>([]);
const loading = ref(true);
const error = ref('');
const lifecycle = new AbortController();
const toast = useToast();

async function load() {
    loading.value = true;
    error.value = '';
    try {
        const history = await AppointmentService.clinicalHistory(props.patientId, lifecycle.signal);
        entries.value = history.map(entry => ({ ...entry, draft: entry.description, saving: false }));
    } catch (cause) {
        if (!lifecycle.signal.aborted) error.value = getApiErrorMessage(cause);
    } finally {
        loading.value = false;
    }
}

async function save(entry: Entry) {
    if (entry.saving || entry.description === entry.draft) return;
    entry.saving = true;
    try {
        entry.description = await AppointmentService.saveClinicalDescription(props.patientId, entry.appointment.id, entry.draft, entry.description);
        entry.draft = entry.description;
        if (!lifecycle.signal.aborted) toast.add({ severity: 'success', summary: 'Descrição salva', life: 3000 });
    } catch (cause) {
        if (!lifecycle.signal.aborted) toast.add({ severity: 'error', summary: 'Falha ao salvar a descrição', detail: getApiErrorMessage(cause), life: 6000 });
    } finally {
        entry.saving = false;
    }
}
onMounted(load);
onUnmounted(() => lifecycle.abort());
</script>

<style scoped>
.clinical-card {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: .875rem;
    padding: 1rem;
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    border-radius: .75rem;
    overflow-wrap: anywhere;
}
.clinical-header, .clinical-time {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: .4rem 1rem;
}
.clinical-header {
    justify-content: space-between;
    color: var(--p-surface-600);
    font-size: .875rem;
}
.clinical-time span {
    display: inline-flex;
    align-items: center;
    gap: .45rem;
    white-space: nowrap;
    color: var(--p-surface-800);
    font-weight: 600;
}
.clinical-professional { font-size: .875rem; color: var(--p-surface-600); }
.clinical-procedures {
    padding: .8rem 1rem;
    background: var(--p-surface-50);
    border-inline-start: 3px solid var(--p-primary-color);
    border-radius: .35rem;
}
.clinical-procedures h4, .clinical-note label { font-weight: 600; }
.clinical-procedures ul { list-style: disc; padding-inline-start: 1.25rem; margin-top: .4rem; }
.clinical-procedures li { line-height: 1.5; color: var(--p-surface-900); }
.clinical-procedures li + li { margin-top: .25rem; }
.clinical-note { display: grid; gap: .5rem; min-width: 0; }
.clinical-note label { font-size: .875rem; }
</style>
