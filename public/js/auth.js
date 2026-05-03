/**
 * Auth Page Logic — Login & Register
 */
(function () {
    const API_BASE = '/api/auth';

    // Check if already logged in
    if (localStorage.getItem('token')) {
        window.location.href = '/dashboard';
        return;
    }

    // Tab switching
    const tabs = document.querySelectorAll('.auth-tab');
    const forms = document.querySelectorAll('.auth-form');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const target = tab.dataset.tab;
            tabs.forEach(t => t.classList.remove('active'));
            forms.forEach(f => f.classList.remove('active'));
            tab.classList.add('active');
            document.getElementById(`${target}-form`).classList.add('active');
            clearMessages();
        });
    });

    function clearMessages() {
        document.querySelectorAll('.auth-message').forEach(m => {
            m.className = 'auth-message';
            m.textContent = '';
        });
    }

    function showMessage(formId, text, type) {
        const el = document.getElementById(`${formId}-message`);
        el.className = `auth-message ${type}`;
        el.textContent = text;
    }

    // Login
    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        clearMessages();
        const btn = document.getElementById('btn-login');
        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value;

        if (!email || !password) {
            showMessage('login', 'Please fill in all fields.', 'error');
            return;
        }

        btn.disabled = true;
        btn.innerHTML = '<span class="spinner"></span>';

        try {
            const res = await fetch(`${API_BASE}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();

            if (!res.ok) {
                showMessage('login', data.error || 'Login failed.', 'error');
                btn.disabled = false;
                btn.textContent = 'Sign In';
                return;
            }

            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            showMessage('login', 'Login successful! Redirecting...', 'success');
            setTimeout(() => { window.location.href = '/dashboard'; }, 500);
        } catch (err) {
            showMessage('login', 'Network error. Please try again.', 'error');
            btn.disabled = false;
            btn.textContent = 'Sign In';
        }
    });

    // Register
    document.getElementById('register-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        clearMessages();
        const btn = document.getElementById('btn-register');
        const username = document.getElementById('register-username').value.trim();
        const email = document.getElementById('register-email').value.trim();
        const password = document.getElementById('register-password').value;

        if (!username || !email || !password) {
            showMessage('register', 'Please fill in all fields.', 'error');
            return;
        }

        if (password.length < 6) {
            showMessage('register', 'Password must be at least 6 characters.', 'error');
            return;
        }

        btn.disabled = true;
        btn.innerHTML = '<span class="spinner"></span>';

        try {
            const res = await fetch(`${API_BASE}/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password })
            });
            const data = await res.json();

            if (!res.ok) {
                showMessage('register', data.error || 'Registration failed.', 'error');
                btn.disabled = false;
                btn.textContent = 'Create Account';
                return;
            }

            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            showMessage('register', 'Account created! Redirecting...', 'success');
            setTimeout(() => { window.location.href = '/dashboard'; }, 500);
        } catch (err) {
            showMessage('register', 'Network error. Please try again.', 'error');
            btn.disabled = false;
            btn.textContent = 'Create Account';
        }
    });
})();
