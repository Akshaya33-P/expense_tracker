/**
 * Dashboard Application Logic
 */
(function () {
    const API = '/api/transactions';
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || '{}');

    // Auth guard
    if (!token) { window.location.href = '/'; return; }

    // Display username
    const usernameEl = document.getElementById('username-display');
    if (usernameEl) usernameEl.textContent = user.username || 'User';

    // Logout
    document.getElementById('btn-logout').addEventListener('click', () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/';
    });

    // API helper
    async function api(url, options = {}) {
        try {
            const res = await fetch(url, {
                ...options,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                    ...options.headers
                }
            });

            if (res.status === 401 || res.status === 403) {
                showToast('Session expired. Please login again.', 'error');
                setTimeout(() => {
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                    window.location.href = '/';
                }, 1500);
                return null;
            }

            const contentType = res.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await res.json();
            }
            return { success: res.ok };
        } catch (err) {
            console.error('API Error:', err);
            showToast('Network error. Please check your connection.', 'error');
            return null;
        }
    }


    // Toast notifications
    function showToast(message, type = 'success') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3000);
    }

    // Format currency
    function formatCurrency(amount) {
        return '₹' + parseFloat(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    // Format date
    function formatDate(dateStr) {
        return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    // ===== LOAD DATA =====
    async function loadSummary() {
        const data = await api(`${API}/summary`);
        if (!data) return;
        document.getElementById('total-balance').textContent = formatCurrency(data.balance);
        document.getElementById('total-income').textContent = formatCurrency(data.totalIncome);
        document.getElementById('total-expenses').textContent = formatCurrency(data.totalExpenses);
    }

    async function loadAnalytics() {
        const data = await api(`${API}/analytics`);
        if (!data) return;
        ChartManager.renderMonthlyChart(data.monthly || []);
        ChartManager.renderCategoryChart(data.categories || []);
    }

    async function loadTransactions() {
        const type = document.getElementById('filter-type').value;
        const category = document.getElementById('filter-category').value;
        const startDate = document.getElementById('filter-start-date').value;
        const endDate = document.getElementById('filter-end-date').value;

        let url = API + '?';
        if (type) url += `type=${type}&`;
        if (category) url += `category=${category}&`;
        if (startDate) url += `startDate=${startDate}&`;
        if (endDate) url += `endDate=${endDate}&`;

        const data = await api(url);
        if (!data) return;
        renderTransactions(data.transactions || []);
    }

    function renderTransactions(transactions) {
        const tbody = document.getElementById('transactions-tbody');
        const emptyState = document.getElementById('empty-state');

        if (transactions.length === 0) {
            tbody.innerHTML = '';
            emptyState.style.display = 'block';
            return;
        }

        emptyState.style.display = 'none';
        tbody.innerHTML = transactions.map(t => `
            <tr>
                <td>${formatDate(t.date)}</td>
                <td><span class="type-badge ${t.type}">${t.type}</span></td>
                <td><span class="category-badge">${t.category}</span></td>
                <td>${t.description || '—'}</td>
                <td class="amount-cell ${t.type}">${t.type === 'income' ? '+' : '-'}${formatCurrency(t.amount)}</td>
                <td class="action-btns">
                    <button class="btn-edit" onclick="editTransaction(${t.id})" title="Edit">✏️</button>
                    <button class="btn-delete" onclick="deleteTransaction(${t.id})" title="Delete">🗑️</button>
                </td>
            </tr>
        `).join('');
    }

    // ===== MODAL =====
    const modal = document.getElementById('transaction-modal');
    const modalTitle = document.getElementById('modal-title');
    const txnForm = document.getElementById('transaction-form');

    function openModal(title = 'Add Transaction') {
        modalTitle.textContent = title;
        modal.classList.add('active');
        updateTypeToggle();
    }

    function closeModal() {
        modal.classList.remove('active');
        txnForm.reset();
        document.getElementById('transaction-id').value = '';
        document.getElementById('txn-date').value = new Date().toISOString().split('T')[0];
        updateTypeToggle();
    }

    document.getElementById('btn-add-transaction').addEventListener('click', () => {
        closeModal(); // reset
        document.getElementById('txn-date').value = new Date().toISOString().split('T')[0];
        openModal('Add Transaction');
    });
    document.getElementById('btn-close-modal').addEventListener('click', closeModal);
    document.getElementById('btn-modal-cancel').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    // Type toggle
    const incomeLabel = document.getElementById('type-income-label');
    const expenseLabel = document.getElementById('type-expense-label');
    const typeRadios = document.querySelectorAll('input[name="type"]');

    function updateTypeToggle() {
        const selected = document.querySelector('input[name="type"]:checked').value;
        incomeLabel.className = selected === 'income' ? 'active-income' : '';
        expenseLabel.className = selected === 'expense' ? 'active-expense' : '';
    }

    typeRadios.forEach(r => r.addEventListener('change', updateTypeToggle));

    // Save transaction
    document.getElementById('btn-modal-save').addEventListener('click', async () => {
        const id = document.getElementById('transaction-id').value;
        const type = document.querySelector('input[name="type"]:checked').value;
        const category = document.getElementById('txn-category').value;
        const amount = document.getElementById('txn-amount').value;
        const description = document.getElementById('txn-description').value;
        const date = document.getElementById('txn-date').value;

        if (!category || !amount || !date) {
            showToast('Please fill in all required fields.', 'error');
            return;
        }

        const body = { type, category, amount: parseFloat(amount), description, date };
        const method = id ? 'PUT' : 'POST';
        const url = id ? `${API}/${id}` : API;

        const data = await api(url, { method, body: JSON.stringify(body) });
        if (!data) return;

        if (data.error) {
            showToast(data.error, 'error');
            return;
        }

        showToast(id ? 'Transaction updated!' : 'Transaction added!');
        closeModal();
        refreshAll();
    });

    // Edit transaction
    window.editTransaction = async function (id) {
        const data = await api(API);
        if (!data) return;
        const txn = data.transactions.find(t => t.id === id);
        if (!txn) return;

        document.getElementById('transaction-id').value = txn.id;
        document.querySelector(`input[name="type"][value="${txn.type}"]`).checked = true;
        document.getElementById('txn-category').value = txn.category;
        document.getElementById('txn-amount').value = txn.amount;
        document.getElementById('txn-description').value = txn.description || '';
        document.getElementById('txn-date').value = txn.date.split('T')[0];
        updateTypeToggle();
        openModal('Edit Transaction');
    };

    // Delete transaction
    const deleteModal = document.getElementById('delete-modal');
    const deleteIdInput = document.getElementById('delete-txn-id');

    window.deleteTransaction = function (id) {
        deleteIdInput.value = id;
        deleteModal.classList.add('active');
    };

    function closeDeleteModal() {
        deleteModal.classList.remove('active');
        deleteIdInput.value = '';
    }

    document.getElementById('btn-close-delete-modal').addEventListener('click', closeDeleteModal);
    document.getElementById('btn-delete-cancel').addEventListener('click', closeDeleteModal);
    deleteModal.addEventListener('click', (e) => { if (e.target === deleteModal) closeDeleteModal(); });

    document.getElementById('btn-delete-confirm').addEventListener('click', async () => {
        const id = deleteIdInput.value;
        if (!id) return;

        const data = await api(`${API}/${id}`, { method: 'DELETE' });
        closeDeleteModal();
        
        if (!data) return;
        if (data.error) { showToast(data.error, 'error'); return; }
        
        showToast('Transaction deleted!');
        refreshAll();
    });

    // ===== FILTERS =====
    ['filter-type', 'filter-category', 'filter-start-date', 'filter-end-date'].forEach(id => {
        document.getElementById(id).addEventListener('change', loadTransactions);
    });

    document.getElementById('btn-clear-filters').addEventListener('click', () => {
        document.getElementById('filter-type').value = '';
        document.getElementById('filter-category').value = '';
        document.getElementById('filter-start-date').value = '';
        document.getElementById('filter-end-date').value = '';
        loadTransactions();
    });

    // ===== REFRESH =====
    function refreshAll() {
        loadSummary();
        loadAnalytics();
        loadTransactions();
    }

    // Initial load
    refreshAll();

})();
