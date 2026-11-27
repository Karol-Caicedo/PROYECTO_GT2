// js/app.js - Navegación y eventos

class App {
    constructor() {
        this.tab = null;
        this.renderCount = 0;
        this.bindEvents();
        this.render();
    }

    loginView() {
        return `
            <div class="container login-container">
                <header class="header">
                    <img src="images/logo.svg" alt="Escudo Universidad del Pacífico" class="logo-img">
                    <h1>Sistema de Pasantías</h1>
                    <p>Universidad del Pacífico</p>
                </header>
                <form class="card login-form" data-form="login">
                    <div class="form-group"><label class="form-label" for="username">Usuario</label>
                        <input class="form-input" id="username" name="username" autocomplete="username" required></div>
                    <div class="form-group"><label class="form-label" for="password">Contraseña</label>
                        <input class="form-input" id="password" name="password" type="password" autocomplete="current-password" required></div>
                    <button class="btn btn-primary btn-full">Ingresar</button>
                    <p class="form-hint">El usuario y la contraseña los entrega el administrador.</p>
                </form>
                <p class="login-help">¿Problemas para ingresar? 📧 info@unipacifico.edu.co · 📞 +57(602)2405555</p>
            </div>`;
    }

    async render() {
        const turn = ++this.renderCount;
        const user = Auth.currentUser();
        const root = document.getElementById('app');
        if (!user) { root.innerHTML = this.loginView(); return; }

        const module = user.role === 'admin' ? AdminModule : StudentModule;
        if (!module.TABS[this.tab]) this.tab = Object.keys(module.TABS)[0];
        const content = await module.render(this.tab, user);
        if (turn !== this.renderCount) return; // llegó una vista más reciente

        root.innerHTML = `
            <div class="container">
                <header class="topbar">
                    <img src="images/logo.svg" alt="" class="topbar-logo">
                    <div class="topbar-title"><h1>${user.role === 'admin' ? 'Panel del Docente' : 'Panel del Estudiante'}</h1>
                        <p>${UI.esc(user.name)}${user.career ? ' · ' + UI.esc(user.career) : ''}</p></div>
                    <button class="btn btn-secondary btn-sm" data-action="logout">🚪 Cerrar sesión</button>
                </header>
                <nav class="tabs">${Object.entries(module.TABS).map(([key, label]) =>
                    `<button class="tab ${key === this.tab ? 'active' : ''}" data-tab="${key}">${label}</button>`).join('')}</nav>
                ${content}
            </div>`;
    }

    bindEvents() {
        document.addEventListener('click', e => this.handle(() => this.onClick(e)));
        document.addEventListener('change', e => this.handle(() => this.onChange(e)));
        document.addEventListener('submit', e => {
            e.preventDefault();
            const button = e.target.querySelector('button:not([type="button"])');
            if (button?.disabled) return;
            if (button) button.disabled = true;
            this.handle(() => this.onSubmit(e.target)).finally(() => { if (button) button.disabled = false; });
        });
        // Refleja los cambios hechos en otra pestaña del mismo navegador
        window.addEventListener('storage', () => this.render());
    }

    async handle(action) {
        try { await action(); }
        catch (error) {
            console.error(error);
            UI.notify('Ocurrió un error. Intenta de nuevo.', 'error');
        }
    }

    async onClick(e) {
        const tab = e.target.closest('[data-tab]');
        if (tab) { this.tab = tab.dataset.tab; AdminModule.openVacancyId = null; return this.render(); }

        const el = e.target.closest('[data-action]');
        if (!el) return;
        const { action, id } = el.dataset;
        if (action === 'close-modal') return UI.closeModal();
        if (action === 'logout') { document.getElementById('notifications').innerHTML = ''; Auth.logout(); this.tab = null; AdminModule.openVacancyId = null; UI.closeModal(); return this.render(); }
        if (action === 'view-doc') return UI.openDoc(id);

        const user = Auth.currentUser();
        if (!user) return this.render();
        if (user.role === 'student') {
            if (action === 'delete-doc') { await StudentModule.deleteDoc(id, user); return this.render(); }
            return;
        }
        switch (action) {
            case 'new-vacancy': return AdminModule.vacancyForm();
            case 'edit-vacancy': return AdminModule.vacancyForm(id);
            case 'new-student': return AdminModule.studentForm();
            case 'edit-student': return AdminModule.studentForm(id);
            case 'student-file': return AdminModule.studentFile(id);
            case 'open-vacancy': AdminModule.openVacancyId = id; this.tab = 'vacantes'; break;
            case 'back-vacancies': AdminModule.openVacancyId = null; break;
            case 'toggle-vacancy': AdminModule.toggleVacancy(id); break;
            case 'apply': el.disabled = true; await AdminModule.apply(id); break;
            case 'select': AdminModule.select(id); break;
            case 'unselect': AdminModule.unselect(id); break;
            default: return;
        }
        return this.render();
    }

    onChange(e) {
        if (Auth.currentUser()?.role !== 'admin') return;
        const { filter, state, id } = e.target.dataset;
        if (filter) AdminModule.filters[filter] = e.target.value;
        else if (state) AdminModule.setState(id, state); // desmarcar la casilla activa no cambia nada
        else return;
        return this.render();
    }

    async onSubmit(form) {
        const type = form.dataset.form;
        if (type === 'login') {
            const user = await Auth.login(form.username.value, form.password.value);
            if (!user) return UI.notify('Usuario o contraseña incorrectos', 'error');
            this.tab = null;
            return this.render();
        }
        const user = Auth.currentUser();
        if (!user) return this.render();
        if (user.role === 'student') {
            if (type === 'consent') StudentModule.consent(form, user);
            if (type === 'average') StudentModule.saveAverage(form, user);
            if (type === 'upload') await StudentModule.upload(form, user);
        } else {
            if (type === 'vacancy') AdminModule.saveVacancy(form);
            if (type === 'student') await AdminModule.saveStudent(form);
            if (type === 'verify') AdminModule.verify(form.dataset.id);
        }
        return this.render();
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    try {
        await Storage.seed();
        window.app = new App();
    } catch (error) {
        console.error(error);
        document.getElementById('app').textContent =
            'No se pudo iniciar la aplicación. Ábrela en un navegador actualizado (Chrome, Edge o Firefox), desde localhost o HTTPS.';
    }
});
