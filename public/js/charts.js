/**
 * Chart management for the dashboard
 */
const ChartManager = {
    monthlyChart: null,
    categoryChart: null,

    /** Render or update the monthly bar chart */
    renderMonthlyChart(data) {
        const ctx = document.getElementById('monthly-chart');
        if (!ctx) return;

        const labels = data.map(d => {
            const [y, m] = d.month.split('-');
            return new Date(y, m - 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        });
        const incomeData = data.map(d => parseFloat(d.income));
        const expenseData = data.map(d => parseFloat(d.expenses));

        if (this.monthlyChart) this.monthlyChart.destroy();

        this.monthlyChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [
                    {
                        label: 'Income',
                        data: incomeData,
                        backgroundColor: 'rgba(0, 212, 170, 0.7)',
                        borderColor: '#00d4aa',
                        borderWidth: 1,
                        borderRadius: 6,
                        barPercentage: 0.6
                    },
                    {
                        label: 'Expenses',
                        data: expenseData,
                        backgroundColor: 'rgba(255, 107, 107, 0.7)',
                        borderColor: '#ff6b6b',
                        borderWidth: 1,
                        borderRadius: 6,
                        barPercentage: 0.6
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        labels: { color: '#9d9db5', font: { family: 'Inter', size: 12 }, usePointStyle: true, pointStyle: 'circle' }
                    },
                    tooltip: {
                        backgroundColor: '#1a1a2e',
                        titleColor: '#e8e8f0',
                        bodyColor: '#9d9db5',
                        borderColor: 'rgba(255,255,255,0.1)',
                        borderWidth: 1,
                        cornerRadius: 8,
                        callbacks: {
                            label: ctx => `${ctx.dataset.label}: ₹${ctx.parsed.y.toLocaleString('en-IN')}`
                        }
                    }
                },
                scales: {
                    x: { ticks: { color: '#6b6b85', font: { size: 11 } }, grid: { display: false } },
                    y: {
                        ticks: {
                            color: '#6b6b85',
                            font: { size: 11 },
                            callback: v => '₹' + v.toLocaleString('en-IN')
                        },
                        grid: { color: 'rgba(255,255,255,0.04)' }
                    }
                }
            }
        });
    },

    /** Render or update the category doughnut chart */
    renderCategoryChart(data) {
        const ctx = document.getElementById('category-chart');
        if (!ctx) return;

        const colors = [
            '#667eea', '#764ba2', '#00d4aa', '#ff6b6b', '#ffa502',
            '#2ed573', '#45aaf2', '#a55eea', '#fd9644', '#fc5c65'
        ];

        const labels = data.map(d => d.category.charAt(0).toUpperCase() + d.category.slice(1));
        const values = data.map(d => parseFloat(d.total));
        const bgColors = data.map((_, i) => colors[i % colors.length]);

        if (this.categoryChart) this.categoryChart.destroy();

        this.categoryChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    data: values,
                    backgroundColor: bgColors,
                    borderColor: '#0f0f23',
                    borderWidth: 3,
                    hoverOffset: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                cutout: '65%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { color: '#9d9db5', font: { family: 'Inter', size: 11 }, usePointStyle: true, pointStyle: 'circle', padding: 16 }
                    },
                    tooltip: {
                        backgroundColor: '#1a1a2e',
                        titleColor: '#e8e8f0',
                        bodyColor: '#9d9db5',
                        borderColor: 'rgba(255,255,255,0.1)',
                        borderWidth: 1,
                        cornerRadius: 8,
                        callbacks: {
                            label: ctx => ` ${ctx.label}: ₹${ctx.parsed.toLocaleString('en-IN')}`
                        }
                    }
                }
            }
        });
    },

    /** Show empty state for charts */
    renderEmptyCharts() {
        this.renderMonthlyChart([]);
        this.renderCategoryChart([]);
    }
};
