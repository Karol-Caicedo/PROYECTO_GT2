// js/auth.js - Usuario y contraseña proporcionados por el administrador

class Auth {
    static toHex(buffer) {
        return Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, '0')).join('');
    }

    // La contraseña nunca se guarda en texto plano (PBKDF2 con sal)
    static async hashPassword(password, salt = this.toHex(crypto.getRandomValues(new Uint8Array(16)))) {
        const encoder = new TextEncoder();
        const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
        const bits = await crypto.subtle.deriveBits(
            { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 100000 }, key, 256);
        return { salt, hash: this.toHex(bits) };
    }

    static async login(username, password) {
        const user = Storage.read('users').find(u => u.username === username.trim().toLowerCase());
        if (!user) return null;
        const { hash } = await this.hashPassword(password, user.salt);
        if (hash !== user.hash) return null;
        sessionStorage.setItem(Storage.KEYS.session, user.id);
        return user;
    }

    static currentUser() {
        const id = sessionStorage.getItem(Storage.KEYS.session);
        return id ? Storage.find('users', id) || null : null;
    }

    static logout() { sessionStorage.removeItem(Storage.KEYS.session); }
}
