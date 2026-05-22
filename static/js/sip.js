let sipChartInstance = null;

document.addEventListener('DOMContentLoaded', () => {
    const monthlyInput = document.getElementById('sip-monthly');
    const rateInput = document.getElementById('sip-rate');
    const yearsInput = document.getElementById('sip-years');
    const monthlyRange = document.getElementById('sip-monthly-range');
    const rateRange = document.getElementById('sip-rate-range');
    const yearsRange = document.getElementById('sip-years-range');

    function syncAndCalc() {
        monthlyRange.value = monthlyInput.value;
        rateRange.value = rateInput.value;
        yearsRange.value = yearsInput.value;
        calculateSIP();
    }

    monthlyInput.addEventListener('input', syncAndCalc);
    rateInput.addEventListener('input', syncAndCalc);
    yearsInput.addEventListener('input', syncAndCalc);
    monthlyRange.addEventListener('input', () => { monthlyInput.value = monthlyRange.value; calculateSIP(); });
    rateRange.addEventListener('input', () => { rateInput.value = rateRange.value; calculateSIP(); });
    yearsRange.addEventListener('input', () => { yearsInput.value = yearsRange.value; calculateSIP(); });

    // Quick Presets
    document.querySelectorAll('.sip-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.sip-preset-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            monthlyInput.value = btn.dataset.monthly;
            rateInput.value = btn.dataset.rate;
            yearsInput.value = btn.dataset.years;
            syncAndCalc();
        });
    });

    calculateSIP();
});

function formatINR(num) {
    return '₹' + Math.round(num).toLocaleString('en-IN');
}

function calculateSIP() {
    const M = parseFloat(document.getElementById('sip-monthly').value) || 0;
    const annualRate = parseFloat(document.getElementById('sip-rate').value) || 0;
    const years = parseInt(document.getElementById('sip-years').value) || 0;
    const i = annualRate / 12 / 100;
    const n = years * 12;
    const invested = M * n;

    let totalValue = 0;
    if (i > 0) {
        totalValue = M * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
    } else {
        totalValue = invested;
    }
    const returns = totalValue - invested;
    const gainPct = invested > 0 ? ((returns / invested) * 100).toFixed(1) : '0.0';
    const multiplier = invested > 0 ? (totalValue / invested).toFixed(2) : '1.00';

    // Update result cards
    document.getElementById('sip-invested').textContent = formatINR(invested);
    document.getElementById('sip-returns').textContent = formatINR(returns);
    document.getElementById('sip-total').textContent = formatINR(totalValue);
    document.getElementById('sip-months-text').textContent = `${n} months × ${formatINR(M)}`;
    document.getElementById('sip-return-pct').textContent = `+${gainPct}% gain`;
    document.getElementById('sip-multiplier').textContent = `${multiplier}x return`;

    // Breakdown bar
    const investedPct = totalValue > 0 ? Math.round((invested / totalValue) * 100) : 50;
    const returnsPct = 100 - investedPct;
    document.getElementById('sip-bar-invested').style.width = investedPct + '%';
    document.getElementById('sip-bar-returns').style.width = returnsPct + '%';
    document.getElementById('sip-bar-inv-pct').textContent = investedPct + '%';
    document.getElementById('sip-bar-ret-pct').textContent = returnsPct + '%';
    document.getElementById('sip-bd-invested').textContent = formatINR(invested);
    document.getElementById('sip-bd-returns').textContent = formatINR(returns);

    // Year-by-year table
    buildYearlyTable(M, annualRate, years);

    // Growth chart
    renderGrowthChart(M, annualRate, years);
}

function buildYearlyTable(M, annualRate, years) {
    const tbody = document.querySelector('#sip-yearly-table tbody');
    tbody.innerHTML = '';
    const i = annualRate / 12 / 100;

    for (let y = 1; y <= years; y++) {
        const n = y * 12;
        const inv = M * n;
        let total = 0;
        if (i > 0) {
            total = M * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
        } else {
            total = inv;
        }
        const ret = total - inv;
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>Year ${y}</td><td>${formatINR(inv)}</td><td class="positive-text">${formatINR(ret)}</td><td><strong>${formatINR(total)}</strong></td>`;
        tbody.appendChild(tr);
    }
}

function renderGrowthChart(M, annualRate, years) {
    const ctx = document.getElementById('sipGrowthChart').getContext('2d');
    const i = annualRate / 12 / 100;

    const labels = [];
    const investedData = [];
    const totalData = [];

    for (let y = 0; y <= years; y++) {
        labels.push(y === 0 ? 'Start' : `Yr ${y}`);
        const n = y * 12;
        const inv = M * n;
        let total = 0;
        if (i > 0 && n > 0) {
            total = M * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
        } else {
            total = inv;
        }
        investedData.push(Math.round(inv));
        totalData.push(Math.round(total));
    }

    if (sipChartInstance) sipChartInstance.destroy();

    const gradientTotal = ctx.createLinearGradient(0, 0, 0, 350);
    gradientTotal.addColorStop(0, 'rgba(16, 185, 129, 0.25)');
    gradientTotal.addColorStop(1, 'rgba(16, 185, 129, 0.0)');

    const gradientInvested = ctx.createLinearGradient(0, 0, 0, 350);
    gradientInvested.addColorStop(0, 'rgba(59, 130, 246, 0.2)');
    gradientInvested.addColorStop(1, 'rgba(59, 130, 246, 0.0)');

    sipChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Total Value',
                    data: totalData,
                    borderColor: '#10b981',
                    backgroundColor: gradientTotal,
                    borderWidth: 3,
                    fill: true,
                    tension: 0.3,
                    pointRadius: 4,
                    pointBackgroundColor: '#10b981',
                    pointBorderColor: '#0f1015',
                    pointBorderWidth: 2,
                    pointHitRadius: 10
                },
                {
                    label: 'Invested',
                    data: investedData,
                    borderColor: '#3b82f6',
                    backgroundColor: gradientInvested,
                    borderWidth: 2,
                    borderDash: [6, 4],
                    fill: true,
                    tension: 0,
                    pointRadius: 3,
                    pointBackgroundColor: '#3b82f6',
                    pointBorderColor: '#0f1015',
                    pointBorderWidth: 2,
                    pointHitRadius: 10
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    callbacks: {
                        label: function(ctx) {
                            return ctx.dataset.label + ': ' + formatINR(ctx.raw);
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(45,49,63,0.5)' },
                    ticks: { color: '#8b949e', font: { size: 11 } }
                },
                y: {
                    grid: { color: 'rgba(45,49,63,0.5)' },
                    ticks: {
                        color: '#8b949e',
                        font: { size: 11 },
                        callback: function(val) {
                            if (val >= 10000000) return '₹' + (val / 10000000).toFixed(1) + 'Cr';
                            if (val >= 100000) return '₹' + (val / 100000).toFixed(1) + 'L';
                            if (val >= 1000) return '₹' + (val / 1000).toFixed(0) + 'K';
                            return '₹' + val;
                        }
                    }
                }
            },
            interaction: { mode: 'nearest', axis: 'x', intersect: false }
        }
    });
}
