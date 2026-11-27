// js/ui.js - Utilidades de interfaz

class UI {
    static CAREERS = ['Ingeniería de Sistemas', 'Administración', 'Contaduría Pública', 'Ingeniería Industrial', 'Derecho'];
    static STATES = {
        pendiente: { color: 'yellow', label: 'Pendiente / En revisión', text: 'La postulación está pendiente o está siendo revisada.' },
        aprobado:  { color: 'green',  label: 'Aprobado', text: 'La postulación fue confirmada y aprobada.' },
        rechazado: { color: 'red',    label: 'Rechazado', text: 'La postulación fue rechazada.' }
    };
    static DOC_TYPES = ['Hoja de vida', 'Certificado de notas', 'Otro'];

    static esc(value) {
        return String(value ?? '').replace(/[&<>"']/g, c =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    static date(iso) {
        return new Date(iso).toLocaleDateString('es-CO', { year: 'numeric', month: 'short', day: 'numeric' });
    }

    static average(value) { return value == null ? 'Sin registrar' : Number(value).toFixed(2); }

    static averageBadge(student) {
        if (student.average == null) return '<span class="tag">Sin promedio</span>';
        return student.averageVerified
            ? '<span class="tag tag-ok">✓ Verificado</span>'
            : '<span class="tag tag-warn">Sin verificar</span>';
    }

    // Semáforo: cada color va acompañado del nombre del estado
    static semaphore(state) {
        const bars = Object.entries(this.STATES).map(([key, s]) =>
            `<span class="sem-step sem-${s.color} ${key === state ? 'on' : ''}" ${key === state ? 'aria-current="step"' : ''}>${s.label}</span>`
        ).join('');
        return `<div class="semaphore" role="group" aria-label="Estado: ${this.STATES[state].label}">${bars}</div>`;
    }

    static careerOptions(selected = '', allLabel = null) {
        const first = allLabel ? `<option value="">${allLabel}</option>` : '<option value="">Seleccionar carrera</option>';
        const careers = new Set([...this.CAREERS, ...Storage.students().map(s => s.career),
                                 ...Storage.read('vacancies').map(v => v.career)]);
        return first + [...careers].map(c =>
            `<option value="${this.esc(c)}" ${c === selected ? 'selected' : ''}>${this.esc(c)}</option>`).join('');
    }

    static notify(message, type = 'info') {
        const box = document.createElement('div');
        box.className = `toast toast-${type}`;
        box.textContent = message;
        document.getElementById('notifications').appendChild(box);
        setTimeout(() => box.remove(), 4500);
    }

    static modal(title, bodyHTML) {
        const root = document.getElementById('modal-root');
        root.innerHTML = `
            <div class="modal">
                <div class="modal-content" role="dialog" aria-modal="true" aria-label="${this.esc(title)}">
                    <div class="modal-header"><h3>${this.esc(title)}</h3>
                        <button type="button" class="modal-close" data-action="close-modal" aria-label="Cerrar">&times;</button></div>
                    <div class="modal-body">${bodyHTML}</div>
                </div>
            </div>`;
        return root;
    }

    static closeModal() { document.getElementById('modal-root').innerHTML = ''; }

    // Lista de documentos PDF con botones para consultarlos
    static docList(docs, canDelete = false) {
        if (!docs.length) return '<p class="muted">No hay archivos cargados.</p>';
        return `<ul class="doc-list">${docs.map(d => `
            <li>
                <span>📄 <strong>${this.esc(d.type)}</strong> · ${this.esc(d.name)}
                    <small>${(d.size / 1024).toFixed(0)} KB · ${this.date(d.uploadedAt)}</small></span>
                <span class="row-actions">
                    <button type="button" class="btn btn-secondary btn-sm" data-action="view-doc" data-id="${d.id}">Ver</button>
                    ${canDelete ? `<button type="button" class="btn btn-secondary btn-sm" data-action="delete-doc" data-id="${d.id}">Eliminar</button>` : ''}
                </span>
            </li>`).join('')}</ul>`;
    }

    static async openDoc(id) {
        const user = Auth.currentUser();
        const doc = await Storage.getDoc(id);
        // Cada estudiante solo puede abrir sus propios documentos
        if (!user || !doc || (user.role !== 'admin' && doc.studentId !== user.id)) {
            this.notify('No tienes acceso a este documento', 'error');
            return;
        }
        const url = URL.createObjectURL(doc.blob);
        const link = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener' });
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
}
