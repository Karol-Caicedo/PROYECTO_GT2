// js/admin.js - Módulo del administrador (docente de Proyección Social)

class AdminModule {
    static TABS = { vacantes: 'Vacantes', postulados: 'Postulados', estudiantes: 'Estudiantes' };
    static filters = { vacancyCareer: '', vacancyStatus: '', applicationCareer: '', studentCareer: '' };
    static openVacancyId = null;

    static async render(tab) {
        const docs = await Storage.allDocs();
        if (tab === 'postulados') return this.applicants(docs);
        if (tab === 'estudiantes') return this.studentList(docs);
        const vacancy = this.openVacancyId && Storage.find('vacancies', this.openVacancyId);
        return vacancy ? this.vacancyDetail(vacancy, docs) : this.vacancyList();
    }

    static filterSelect(name, label, options) {
        return `<div class="filter-group"><label class="form-label" for="f-${name}">${label}</label>
            <select class="form-select" id="f-${name}" data-filter="${name}">${options}</select></div>`;
    }

    // ===== VACANTES =====
    static vacancyList() {
        const { vacancyCareer, vacancyStatus } = this.filters;
        const apps = Storage.read('applications');
        const list = Storage.read('vacancies').filter(v =>
            (!vacancyCareer || v.career === vacancyCareer) && (!vacancyStatus || v.status === vacancyStatus));
        return `
            <div class="toolbar">
                ${this.filterSelect('vacancyCareer', 'Carrera', UI.careerOptions(vacancyCareer, 'Todas las carreras'))}
                ${this.filterSelect('vacancyStatus', 'Estado', [['', 'Todas'], ['abierta', 'Abiertas'], ['cerrada', 'Cerradas']]
                    .map(([v, t]) => `<option value="${v}" ${v === vacancyStatus ? 'selected' : ''}>${t}</option>`).join(''))}
                <button class="btn btn-primary" data-action="new-vacancy">➕ Registrar vacante</button>
            </div>
            ${list.length ? `<div class="cards-grid">${list.map(v => {
                const selected = v.selectedId && Storage.find('users', v.selectedId);
                return `
                <article class="card">
                    <h3>${UI.esc(v.company)} <span class="tag ${v.status === 'abierta' ? 'tag-ok' : ''}">${v.status === 'abierta' ? 'Abierta' : 'Cerrada'}</span></h3>
                    <p>${UI.esc(v.area)}</p>
                    <p class="muted">${UI.esc(v.career)} · ${apps.filter(a => a.vacancyId === v.id).length} postulado(s)</p>
                    ${selected ? `<p>🎓 Seleccionado: <strong>${UI.esc(selected.name)}</strong></p>` : ''}
                    <div class="row-actions">
                        <button class="btn btn-primary btn-sm" data-action="open-vacancy" data-id="${v.id}">Consultar y comparar</button>
                        <button class="btn btn-secondary btn-sm" data-action="edit-vacancy" data-id="${v.id}">Editar</button>
                        <button class="btn btn-secondary btn-sm" data-action="toggle-vacancy" data-id="${v.id}">${v.status === 'abierta' ? 'Cerrar' : 'Reabrir'}</button>
                    </div>
                </article>`;
            }).join('')}</div>` : '<div class="card empty-state"><h3>No hay vacantes con estos filtros</h3></div>'}`;
    }

    // Requisitos comprobables; los demás los revisa el docente
    static missing(student, vacancy, docs) {
        const own = docs.filter(d => d.studentId === student.id).map(d => d.type);
        const reasons = [];
        if (student.career !== vacancy.career) reasons.push('Carrera distinta');
        if (!student.consentAt) reasons.push('Sin autorización de datos');
        if (!own.includes('Hoja de vida')) reasons.push('Falta hoja de vida');
        if (!own.includes('Certificado de notas')) reasons.push('Falta certificado de notas');
        if (student.average == null) reasons.push('Sin promedio');
        else if (!student.averageVerified) reasons.push('Promedio sin verificar');
        if (vacancy.minAverage != null && student.average != null && student.average < vacancy.minAverage)
            reasons.push('Promedio inferior al mínimo');
        return reasons;
    }

    // Casillas: solo un estado a la vez
    static stateBoxes(app) {
        return `<fieldset class="state-boxes"><legend class="sr-only">Estado de la postulación</legend>
            ${Object.entries(UI.STATES).map(([key, s]) => `
            <label class="state-box sem-${s.color} ${app.status === key ? 'on' : ''}">
                <input type="checkbox" data-state="${key}" data-id="${app.id}" ${app.status === key ? 'checked' : ''}> ${s.label}
            </label>`).join('')}</fieldset>`;
    }

    static byAverage(a, b) {
        return (b.averageVerified - a.averageVerified) || ((b.average ?? -1) - (a.average ?? -1));
    }

    static table(headers, rows) {
        return `<div class="table-wrap"><table class="compare"><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
            <tbody>${rows.join('')}</tbody></table></div>`;
    }

    static studentCells(student, docs) {
        const count = docs.filter(d => d.studentId === student.id).length;
        return `<td data-label="Estudiante"><strong>${UI.esc(student.name)}</strong></td>
            <td data-label="Promedio">${UI.average(student.average)} ${UI.averageBadge(student)}</td>
            <td data-label="Documentos"><button class="btn btn-secondary btn-sm" data-action="student-file" data-id="${student.id}">Revisar (${count})</button></td>`;
    }

    static vacancyDetail(v, docs) {
        const apps = Storage.read('applications').filter(a => a.vacancyId === v.id);
        const applied = apps.map(a => ({ app: a, ...Storage.find('users', a.studentId), studentId: a.studentId }));
        applied.sort((a, b) => this.byAverage(a, b));
        const candidates = Storage.students()
            .filter(s => s.career === v.career && !apps.some(a => a.studentId === s.id))
            .sort((a, b) => this.byAverage(a, b));

        const appliedRows = applied.map(row => {
            const student = Storage.find('users', row.studentId);
            const isSelected = v.selectedId === student.id;
            return `<tr class="${isSelected ? 'is-selected' : ''}">${this.studentCells(student, docs)}
                <td data-label="Estado">${this.stateBoxes(row.app)}</td>
                <td data-label="Selección">${isSelected
                    ? `<strong>🎓 Seleccionado</strong> <button class="btn btn-secondary btn-sm" data-action="unselect" data-id="${v.id}">Quitar</button>`
                    : `<button class="btn btn-primary btn-sm" data-action="select" data-id="${row.app.id}"
                        ${row.app.status !== 'aprobado' || v.selectedId || !student.averageVerified ? 'disabled' : ''}>Registrar seleccionado</button>`}</td></tr>`;
        });

        const candidateRows = candidates.map(s => {
            const reasons = this.missing(s, v, docs);
            let action = '<span class="muted">Vacante cerrada</span>';
            if (v.status === 'abierta') {
                action = reasons.length
                    ? `<ul class="reasons">${reasons.map(r => `<li>${r}</li>`).join('')}</ul>`
                    : `<button class="btn btn-primary btn-sm" data-action="apply" data-id="${s.id}">Postular a la empresa</button>`;
            }
            return `<tr>${this.studentCells(s, docs)}<td data-label="Postulación">${action}</td></tr>`;
        });

        return `
            <button class="back-btn" data-action="back-vacancies">← Volver a vacantes</button>
            <section class="card">
                <h2>${UI.esc(v.company)} · ${UI.esc(v.area)}</h2>
                <p><strong>Carrera:</strong> ${UI.esc(v.career)} · <strong>Promedio mínimo:</strong> ${v.minAverage == null ? 'No exigido' : UI.average(v.minAverage)}
                   · <strong>Vacante ${v.status}</strong></p>
                <p><strong>Requisitos:</strong> ${UI.esc(v.requirements)}</p>
            </section>
            <section class="card">
                <h2>Postulados (${apps.length})</h2>
                <p class="muted">Ordenados por promedio. El sistema no escoge: para registrar al seleccionado, la postulación debe estar aprobada y el promedio verificado.</p>
                ${applied.length ? this.table(['Estudiante', 'Promedio', 'Documentos', 'Estado', 'Selección'], appliedRows) : '<p>Aún no has postulado estudiantes.</p>'}
            </section>
            <section class="card">
                <h2>Candidatos de la carrera</h2>
                <p class="muted">Antes de postular, revisa también los requisitos descritos en la vacante.</p>
                ${candidates.length ? this.table(['Estudiante', 'Promedio', 'Documentos', 'Postulación'], candidateRows) : '<p>No hay más estudiantes de esta carrera.</p>'}
            </section>`;
    }

    // ===== POSTULADOS =====
    static applicants(docs) {
        const career = this.filters.applicationCareer;
        const rows = Storage.read('applications')
            .map(a => ({ a, s: Storage.find('users', a.studentId), v: Storage.find('vacancies', a.vacancyId) }))
            .filter(r => !career || r.s.career === career)
            .map(({ a, s, v }) => `<tr>${this.studentCells(s, docs)}
                <td data-label="Carrera">${UI.esc(s.career)}</td>
                <td data-label="Vacante"><button class="link-btn" data-action="open-vacancy" data-id="${v.id}">${UI.esc(v.company)} · ${UI.esc(v.area)}</button></td>
                <td data-label="Estado">${this.stateBoxes(a)}</td></tr>`);
        return `
            <div class="toolbar">${this.filterSelect('applicationCareer', 'Filtrar por carrera', UI.careerOptions(career, 'Todas las carreras'))}</div>
            <section class="card"><h2>Estudiantes postulados</h2>
                ${rows.length ? this.table(['Estudiante', 'Promedio', 'Documentos', 'Carrera', 'Vacante', 'Estado'], rows) : '<p>No hay postulaciones.</p>'}
            </section>`;
    }

    // ===== ESTUDIANTES =====
    static studentList(docs) {
        const career = this.filters.studentCareer;
        const rows = Storage.students().filter(s => !career || s.career === career)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(s => `<tr>${this.studentCells(s, docs)}
                <td data-label="Carrera">${UI.esc(s.career)}</td>
                <td data-label="Usuario">${UI.esc(s.username)}</td>
                <td data-label="Cuenta"><button class="btn btn-secondary btn-sm" data-action="edit-student" data-id="${s.id}">Editar</button></td></tr>`);
        return `
            <div class="toolbar">
                ${this.filterSelect('studentCareer', 'Filtrar por carrera', UI.careerOptions(career, 'Todas las carreras'))}
                <button class="btn btn-primary" data-action="new-student">➕ Crear cuenta de estudiante</button>
            </div>
            <section class="card"><h2>Estudiantes</h2>
                ${rows.length ? this.table(['Estudiante', 'Promedio', 'Documentos', 'Carrera', 'Usuario', 'Cuenta'], rows) : '<p>No hay estudiantes.</p>'}
            </section>`;
    }

    static async studentFile(id) {
        const s = Storage.find('users', id);
        const docs = await Storage.docsOf(id);
        const hasCertificate = docs.some(d => d.type === 'Certificado de notas');
        UI.modal(s.name, `
            <p>${UI.esc(s.career)}</p>
            <p><strong>Promedio registrado:</strong> ${UI.average(s.average)} ${UI.averageBadge(s)}</p>
            <h4>Documentos</h4>${UI.docList(docs)}
            ${s.average != null && !s.averageVerified ? (hasCertificate ? `
                <form data-form="verify" data-id="${s.id}">
                    <label class="check"><input type="checkbox" required> Revisé el certificado de notas y coincide con el promedio ${UI.average(s.average)}.</label>
                    <button class="btn btn-primary">Verificar promedio</button>
                </form>` : '<p class="notice">Falta el certificado de notas para verificar el promedio.</p>') : ''}`);
    }

    static vacancyForm(id) {
        const v = id ? Storage.find('vacancies', id) : {};
        const locked = id && Storage.read('applications').some(a => a.vacancyId === id);
        UI.modal(id ? 'Editar vacante' : 'Registrar vacante', `
            <form data-form="vacancy" data-id="${id || ''}">
                <div class="form-group"><label class="form-label" for="v-company">Empresa *</label>
                    <input class="form-input" id="v-company" name="company" maxlength="80" value="${UI.esc(v.company)}" required></div>
                <div class="form-group"><label class="form-label" for="v-area">Área *</label>
                    <input class="form-input" id="v-area" name="area" maxlength="80" value="${UI.esc(v.area)}" required></div>
                <div class="form-group"><label class="form-label" for="v-career">Carrera *</label>
                    <select class="form-select" id="v-career" name="career" required ${locked ? 'disabled' : ''}>${UI.careerOptions(v.career)}</select>
                    ${locked ? '<small class="muted">No se puede cambiar porque ya hay postulados.</small>' : ''}</div>
                <div class="form-group"><label class="form-label" for="v-req">Requisitos *</label>
                    <textarea class="form-textarea" id="v-req" name="requirements" rows="4" maxlength="600" required>${UI.esc(v.requirements)}</textarea></div>
                <div class="form-group"><label class="form-label" for="v-min">Promedio mínimo (opcional)</label>
                    <input class="form-input" id="v-min" name="minAverage" type="number" min="0" max="5" step="0.01" value="${v.minAverage ?? ''}"></div>
                <button class="btn btn-primary btn-full">Guardar vacante</button>
            </form>`);
    }

    static studentForm(id) {
        const s = id ? Storage.find('users', id) : {};
        UI.modal(id ? 'Editar cuenta' : 'Crear cuenta de estudiante', `
            <form data-form="student" data-id="${id || ''}">
                <div class="form-group"><label class="form-label" for="s-name">Nombre completo *</label>
                    <input class="form-input" id="s-name" name="fullName" minlength="3" maxlength="80" value="${UI.esc(s.name)}" required></div>
                <div class="form-group"><label class="form-label" for="s-career">Carrera *</label>
                    <select class="form-select" id="s-career" name="career" required
                        ${id && Storage.read('applications').some(a => a.studentId === id) ? 'disabled' : ''}>${UI.careerOptions(s.career)}</select></div>
                <div class="form-group"><label class="form-label" for="s-user">Usuario *</label>
                    <input class="form-input" id="s-user" name="username" pattern="[A-Za-z0-9._\\-]{4,30}" title="De 4 a 30 letras, números, punto o guion"
                           value="${UI.esc(s.username)}" autocomplete="off" required></div>
                <div class="form-group"><label class="form-label" for="s-pass">${id ? 'Nueva contraseña (opcional)' : 'Contraseña *'}</label>
                    <input class="form-input" id="s-pass" name="password" type="password" minlength="8" autocomplete="new-password" ${id ? '' : 'required'}></div>
                <button class="btn btn-primary btn-full">Guardar cuenta</button>
            </form>`);
    }

    // ===== ACCIONES =====
    static saveVacancy(form) {
        const id = form.dataset.id;
        const old = id ? Storage.find('vacancies', id) : null;
        const min = form.minAverage.value === '' ? null : Number(form.minAverage.value);
        const data = { company: form.company.value.trim(), area: form.area.value.trim(),
            career: form.career.value, requirements: form.requirements.value.trim(), minAverage: min };
        if (!data.company || !data.area || !data.career || !data.requirements) {
            UI.notify('Completa todos los campos obligatorios', 'error');
            return;
        }
        Storage.save('vacancies', { ...(old || { id: Storage.newId('VAC'), status: 'abierta', selectedId: null,
            createdAt: new Date().toISOString() }), ...data });
        UI.closeModal();
        UI.notify('Vacante guardada', 'success');
    }

    static async saveStudent(form) {
        const id = form.dataset.id;
        const old = id ? Storage.find('users', id) : null;
        const username = form.username.value.trim().toLowerCase();
        const name = form.fullName.value.trim();
        if (name.length < 3) { UI.notify('Escribe el nombre completo', 'error'); return; }
        if (Storage.read('users').some(u => u.username === username && u.id !== id)) {
            UI.notify('Ese usuario ya existe', 'error');
            return;
        }
        const credentials = form.password.value ? await Auth.hashPassword(form.password.value) : {};
        Storage.save('users', {
            ...(old || { id: Storage.newId('U'), role: 'student', average: null, averageVerified: false, consentAt: null }),
            name, username, career: form.career.value, ...credentials
        });
        UI.closeModal();
        UI.notify('Cuenta guardada. Entrega el usuario y la contraseña al estudiante.', 'success');
    }

    static verify(id) {
        Storage.save('users', { ...Storage.find('users', id), averageVerified: true });
        UI.closeModal();
        UI.notify('Promedio verificado', 'success');
    }

    static toggleVacancy(id) {
        const v = Storage.find('vacancies', id);
        const closing = v.status === 'abierta';
        if (closing && !confirm(`¿Cerrar la vacante de ${v.company}? Dejará de verse para los estudiantes.`)) return;
        Storage.save('vacancies', { ...v, status: closing ? 'cerrada' : 'abierta' });
        UI.notify(closing ? 'Vacante cerrada' : 'Vacante reabierta', 'success');
    }

    // El docente es el único que postula
    static async apply(studentId) {
        const user = Auth.currentUser();
        const v = Storage.find('vacancies', this.openVacancyId);
        const s = Storage.find('users', studentId);
        if (user?.role !== 'admin' || !v || !s || v.status !== 'abierta') return;
        const docs = await Storage.docsOf(studentId);
        if (this.missing(s, v, docs).length) { UI.notify('El estudiante no cumple los requisitos', 'error'); return; }
        if (Storage.read('applications').some(a => a.vacancyId === v.id && a.studentId === studentId)) return;
        Storage.save('applications', { id: Storage.newId('POS'), vacancyId: v.id, studentId,
            status: 'pendiente', createdBy: user.id, createdAt: new Date().toISOString() });
        UI.notify(`${s.name} quedó postulado ante ${v.company}`, 'success');
    }

    static setState(applicationId, status) {
        const a = Storage.find('applications', applicationId);
        if (!a || !UI.STATES[status] || a.status === status) return;
        Storage.save('applications', { ...a, status, updatedAt: new Date().toISOString() });
        const v = Storage.find('vacancies', a.vacancyId);
        if (status !== 'aprobado' && v.selectedId === a.studentId) Storage.save('vacancies', { ...v, selectedId: null });
        UI.notify(`Estado actualizado: ${UI.STATES[status].label}`, 'success');
    }

    static select(applicationId) {
        const a = Storage.find('applications', applicationId);
        const v = a && Storage.find('vacancies', a.vacancyId);
        const s = a && Storage.find('users', a.studentId);
        if (!v || a.status !== 'aprobado' || v.selectedId || !s.averageVerified) return;
        if (!confirm(`¿Registrar a ${s.name} como seleccionado para ${v.company}?`)) return;
        Storage.save('vacancies', { ...v, selectedId: s.id });
        UI.notify('Estudiante seleccionado registrado', 'success');
    }

    static unselect(vacancyId) {
        Storage.save('vacancies', { ...Storage.find('vacancies', vacancyId), selectedId: null });
        UI.notify('Selección retirada', 'info');
    }
}
