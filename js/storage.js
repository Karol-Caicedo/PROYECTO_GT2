// js/storage.js - Datos (localStorage) y archivos PDF (IndexedDB)

class Storage {
    static KEYS = {
        users: 'pas_users',
        vacancies: 'pas_vacancies',
        applications: 'pas_applications',
        session: 'pas_session'
    };

    static read(key) { return JSON.parse(localStorage.getItem(this.KEYS[key])) || []; }
    static write(key, list) { localStorage.setItem(this.KEYS[key], JSON.stringify(list)); }
    static find(key, id) { return this.read(key).find(item => item.id === id); }

    static save(key, item) {
        const list = this.read(key);
        const i = list.findIndex(x => x.id === item.id);
        if (i >= 0) list[i] = item; else list.push(item);
        this.write(key, list);
        return item;
    }

    static newId(prefix) {
        return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    }

    static students() { return this.read('users').filter(u => u.role === 'student'); }

    // ===== DOCUMENTOS PDF =====
    static openDB() {
        if (!this._db) {
            this._db = new Promise((resolve, reject) => {
                const request = indexedDB.open('pasantias_docs', 1);
                request.onupgradeneeded = () => request.result
                    .createObjectStore('docs', { keyPath: 'id' })
                    .createIndex('studentId', 'studentId');
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
        }
        return this._db;
    }

    static async tx(mode, action) {
        const db = await this.openDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction('docs', mode);
            const request = action(transaction.objectStore('docs'));
            transaction.oncomplete = () => resolve(request.result);
            transaction.onerror = transaction.onabort = () => reject(transaction.error);
        });
    }

    static addDoc(doc) { return this.tx('readwrite', s => s.put(doc)); }
    static getDoc(id) { return this.tx('readonly', s => s.get(id)); }
    static deleteDoc(id) { return this.tx('readwrite', s => s.delete(id)); }
    static allDocs() { return this.tx('readonly', s => s.getAll()); }
    static docsOf(studentId) { return this.tx('readonly', s => s.index('studentId').getAll(studentId)); }

    // ===== DATOS DE DEMOSTRACIÓN (ficticios) =====
    static async seed() {
        if (this.read('users').length) return;
        const user = async (id, username, password, data) => ({
            id, username, ...data, ...(await Auth.hashPassword(password))
        });
        const student = (name, career, average) => ({
            role: 'student', name, career, average, averageVerified: false, consentAt: null
        });
        this.write('users', [
            await user('U-admin', 'docente', 'Docente2026', { role: 'admin', name: 'Docente de Proyección Social' }),
            await user('U-est1', 'estudiante1', 'Estudiante2026', student('Estudiante Demo Uno', 'Ingeniería de Sistemas', null)),
            await user('U-est2', 'estudiante2', 'Estudiante2026', student('Estudiante Demo Dos', 'Administración', null))
        ]);
        this.write('vacancies', [
            { id: 'VAC-demo1', company: 'Empresa Demo A', area: 'Soporte y desarrollo', career: 'Ingeniería de Sistemas',
              requirements: 'Conocimientos básicos de desarrollo web y bases de datos.', minAverage: 3.5,
              status: 'abierta', selectedId: null, createdAt: new Date().toISOString() },
            { id: 'VAC-demo2', company: 'Empresa Demo B', area: 'Talento humano', career: 'Administración',
              requirements: 'Manejo de hojas de cálculo y atención al usuario.', minAverage: null,
              status: 'abierta', selectedId: null, createdAt: new Date().toISOString() }
        ]);
    }
}
