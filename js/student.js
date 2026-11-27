// js/student.js - Módulo del estudiante (consulta vacantes; NO se postula)

class StudentModule {
    static TABS = { inicio: 'Mis postulaciones', vacantes: 'Vacantes', documentos: 'Mis documentos', perfil: 'Mi promedio' };
    static MAX_PDF = 5 * 1024 * 1024;

    static async render(tab, user) {
        if (tab === 'vacantes') return this.vacancies(user);
        if (tab === 'documentos') return this.documents(user);
        if (tab === 'perfil') return this.profile(user);
        return this.applications(user);
    }

    static applications(user) {
        const list = Storage.read('applications').filter(a => a.studentId === user.id);
        if (!list.length) return `
            <div class="card empty-state"><div class="empty-icon">🚦</div>
                <h3>Todavía no tienes postulaciones</h3>
                <p>El docente de Proyección Social es quien te postula ante la empresa. Mantén al día tu promedio y tus documentos.</p>
            </div>`;
        return list.map(a => {
            const v = Storage.find('vacancies', a.vacancyId);
            return `
                <article class="card">
                    <h2>${UI.esc(v.company)}</h2>
                    <p class="muted">${UI.esc(v.area)} · Postulado por el docente el ${UI.date(a.createdAt)}</p>
                    ${UI.semaphore(a.status)}
                    <p>${UI.STATES[a.status].text}</p>
                    ${v.selectedId === user.id ? '<p class="selected-banner">🎓 La universidad te seleccionó para esta vacante.</p>' : ''}
                </article>`;
        }).join('');
    }

    static vacancies(user) {
        const open = Storage.read('vacancies').filter(v => v.status === 'abierta')
            .sort((a, b) => (b.career === user.career) - (a.career === user.career));
        const notice = '<p class="notice">ℹ️ Esta sección es solo de consulta. Las postulaciones las realiza el docente.</p>';
        if (!open.length) return notice + '<div class="card empty-state"><h3>No hay vacantes disponibles</h3></div>';
        return notice + `<div class="cards-grid">${open.map(v => `
            <article class="card">
                <h3>${UI.esc(v.company)}</h3>
                <p><strong>Área:</strong> ${UI.esc(v.area)}</p>
                <p><strong>Carrera:</strong> ${UI.esc(v.career)} ${v.career === user.career ? '<span class="tag tag-ok">Tu carrera</span>' : ''}</p>
                <p><strong>Promedio mínimo:</strong> ${v.minAverage == null ? 'No exigido' : UI.average(v.minAverage)}</p>
                <p><strong>Requisitos:</strong> ${UI.esc(v.requirements)}</p>
            </article>`).join('')}</div>`;
    }

    static consentCard() {
        return `
            <form class="card" data-form="consent">
                <h2>Autorización de datos personales</h2>
                <p>Autorizo a la Universidad del Pacífico a tratar mi nombre, carrera, promedio, hoja de vida y certificado de notas
                para gestionar mis pasantías, incluido su envío a las empresas ante las que el docente me postule (Ley 1581 de 2012).
                Estos datos solo los consultan el docente de Proyección Social y yo.</p>
                <label class="check"><input type="checkbox" name="accept" required> He leído y autorizo el tratamiento de mis datos.</label>
                <button class="btn btn-primary">Guardar autorización</button>
            </form>`;
    }

    static async documents(user) {
        const docs = await Storage.docsOf(user.id);
        if (!user.consentAt) return this.consentCard();
        return `
            <form class="card" data-form="upload">
                <h2>Cargar archivos PDF</h2>
                <div class="form-group"><label class="form-label" for="doc-type">Tipo de documento</label>
                    <select class="form-select" id="doc-type" name="type" required>
                        ${UI.DOC_TYPES.map(t => `<option>${t}</option>`).join('')}</select></div>
                <div class="form-group"><label class="form-label" for="doc-files">Archivos (PDF, máximo 5 MB cada uno)</label>
                    <input class="form-input" id="doc-files" name="files" type="file" accept="application/pdf,.pdf" multiple required></div>
                <button class="btn btn-primary">Cargar</button>
            </form>
            <section class="card"><h2>Mis archivos</h2>${UI.docList(docs, true)}</section>
            <p class="muted">Autorización de datos registrada el ${UI.date(user.consentAt)}.</p>`;
    }

    static profile(user) {
        return `
            <form class="card" data-form="average">
                <h2>Promedio académico</h2>
                <p>Actual: <strong>${UI.average(user.average)}</strong> ${UI.averageBadge(user)}</p>
                <div class="form-group"><label class="form-label" for="average">Nuevo promedio (0.00 a 5.00)</label>
                    <input class="form-input" id="average" name="average" type="number" min="0" max="5" step="0.01"
                           value="${user.average ?? ''}" required></div>
                <p class="muted">El docente lo verificará con tu certificado de notas. Si lo cambias, deberá verificarlo de nuevo.</p>
                <button class="btn btn-primary">Guardar promedio</button>
            </form>`;
    }

    // ===== ACCIONES =====
    static consent(form, user) {
        if (!form.accept.checked) return;
        Storage.save('users', { ...user, consentAt: new Date().toISOString() });
        UI.notify('Autorización registrada', 'success');
    }

    static saveAverage(form, user) {
        const value = Number(form.average.value);
        if (form.average.value === '' || !(value >= 0 && value <= 5)) {
            UI.notify('El promedio debe estar entre 0.00 y 5.00', 'error');
            return;
        }
        const average = Math.round(value * 100) / 100;
        if (average === user.average) return;
        Storage.save('users', { ...user, average, averageVerified: false });
        UI.notify('Promedio guardado. Queda pendiente de verificación.', 'success');
    }

    static async upload(form, user) {
        if (!user.consentAt) return;
        const type = form.type.value;
        let saved = 0;
        for (const file of form.files.files) {
            const header = await file.slice(0, 5).text();
            if (header !== '%PDF-') { UI.notify(`"${file.name}" no es un PDF válido`, 'error'); continue; }
            if (file.size > this.MAX_PDF) { UI.notify(`"${file.name}" supera los 5 MB`, 'error'); continue; }
            try {
                await Storage.addDoc({ id: Storage.newId('DOC'), studentId: user.id, type, name: file.name,
                    size: file.size, uploadedAt: new Date().toISOString(),
                    blob: new Blob([file], { type: 'application/pdf' }) });
                saved++;
            } catch (error) {
                console.error(error);
                UI.notify(`No se pudo guardar "${file.name}"`, 'error');
            }
        }
        if (saved) {
            // Un certificado nuevo obliga a verificar otra vez el promedio
            if (type === 'Certificado de notas') Storage.save('users', { ...Storage.find('users', user.id), averageVerified: false });
            UI.notify(`${saved} archivo(s) cargado(s)`, 'success');
        }
    }

    static async deleteDoc(id, user) {
        const docs = await Storage.docsOf(user.id);
        const doc = docs.find(d => d.id === id);
        if (!doc) return;
        const active = Storage.read('applications').some(a => a.studentId === user.id && a.status !== 'rechazado');
        const isLast = docs.filter(d => d.type === doc.type).length === 1;
        if (active && isLast && doc.type !== 'Otro') {
            UI.notify('Tienes una postulación activa. Carga el archivo nuevo antes de eliminar este.', 'error');
            return;
        }
        if (!confirm(`¿Eliminar "${doc.name}"?`)) return;
        await Storage.deleteDoc(id);
        if (doc.type === 'Certificado de notas') Storage.save('users', { ...user, averageVerified: false });
        UI.notify('Archivo eliminado', 'success');
    }
}
