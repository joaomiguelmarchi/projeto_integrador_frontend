const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

test('reloaded patient card omits cancelled appointments and preserves other visits in date order', () => {
    const view = fs.readFileSync('src/presentation/views/PatientRecordView.vue', 'utf8');
    const mapping = view.slice(view.indexOf('const attendanceStatusLabels'), view.indexOf('// ---- Formatação', view.indexOf('const toAttendances')));
    const map = vm.runInNewContext(ts.transpile(mapping + '\ntoAttendances;', { target: ts.ScriptTarget.ES2022 }));
    const appointments = ['CONFIRMADO', 'CANCELADO', 'PENDENTE', 'REALIZADO'].map((status, i) => ({
        id: i + 1, start: `2030-01-0${i + 1}T10:00:00`, status
    }));
    assert.deepEqual(Array.from(map(appointments), item => item.id), [4, 3, 1]);
    assert.equal(map([appointments[1]]).length, 0);
});
