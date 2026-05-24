// ======== USER SETTINGS ========
const CYPHERX_DEFAULT_SETTINGS = {
    currency: 'USD',
    notifications: true,
    chartStyle: 'line',
    refresh: '60'
};

const CYPHERX_CURRENCY = {
    USD: { symbol: '$', rate: 1, locale: 'en-US' },
    EUR: { symbol: '€', rate: 0.92, locale: 'de-DE' },
    GBP: { symbol: '£', rate: 0.79, locale: 'en-GB' },
    INR: { symbol: '₹', rate: 83.2, locale: 'en-IN' }
};

function getCypherXSettings() {
    return {
        currency: localStorage.getItem('cypherx_currency') || CYPHERX_DEFAULT_SETTINGS.currency,
        notifications: localStorage.getItem('cypherx_notifications') !== 'false',
        chartStyle: localStorage.getItem('cypherx_chart_style') || CYPHERX_DEFAULT_SETTINGS.chartStyle,
        refresh: localStorage.getItem('cypherx_refresh') || CYPHERX_DEFAULT_SETTINGS.refresh
    };
}

function formatCypherXCurrency(value, compact = false, maximumFractionDigits = 2) {
    const settings = getCypherXSettings();
    const currency = CYPHERX_CURRENCY[settings.currency] || CYPHERX_CURRENCY.USD;
    const converted = Number(value || 0) * currency.rate;

    if (compact && Math.abs(converted) >= 1e12) return currency.symbol + (converted / 1e12).toFixed(2) + 'T';
    if (compact && Math.abs(converted) >= 1e9) return currency.symbol + (converted / 1e9).toFixed(1) + 'B';
    if (compact && Math.abs(converted) >= 1e6) return currency.symbol + (converted / 1e6).toFixed(1) + 'M';

    return currency.symbol + converted.toLocaleString(currency.locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits
    });
}

function parseCypherXMoney(text) {
    const raw = String(text || '').trim();
    const multiplier = raw.toUpperCase().includes('T') ? 1e12 : raw.toUpperCase().includes('B') ? 1e9 : raw.toUpperCase().includes('M') ? 1e6 : 1;
    const number = parseFloat(raw.replace(/[^0-9.-]/g, ''));
    return Number.isFinite(number) ? number * multiplier : 0;
}

function getCypherXChartConfig() {
    const style = getCypherXSettings().chartStyle;
    return {
        style,
        type: style === 'candle' ? 'bar' : 'line',
        fill: style === 'area',
        tension: style === 'line' ? 0.25 : 0.4
    };
}

function applyCypherXSettings() {
    const settings = getCypherXSettings();
    document.documentElement.dataset.currency = settings.currency;
    document.documentElement.dataset.chartStyle = settings.chartStyle;
    document.documentElement.dataset.notifications = settings.notifications ? 'on' : 'off';
    document.documentElement.dataset.refresh = settings.refresh;
    window.dispatchEvent(new CustomEvent('cypherx:settings-applied', { detail: settings }));
}

window.CypherXSettings = {
    get: getCypherXSettings,
    apply: applyCypherXSettings,
    formatCurrency: formatCypherXCurrency,
    parseMoney: parseCypherXMoney,
    chartConfig: getCypherXChartConfig
};

let cypherXRefreshTimer = null;
function startCypherXRefreshTimer() {
    if (cypherXRefreshTimer) clearInterval(cypherXRefreshTimer);
    const seconds = parseInt(getCypherXSettings().refresh, 10) || 60;
    cypherXRefreshTimer = setInterval(() => {
        window.dispatchEvent(new CustomEvent('cypherx:refresh'));
    }, seconds * 1000);
}

// ======== TOAST NOTIFICATION SYSTEM ========
function showToast(message, type = 'info', duration = 3000) {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icons = { 'info': 'ph-info', 'success': 'ph-check-circle', 'warning': 'ph-warning', 'error': 'ph-x-circle' };
    toast.innerHTML = `<i class="ph-fill ${icons[type] || icons.info}"></i><span>${message}</span><button class="toast-close"><i class="ph ph-x"></i></button>`;
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    toast.querySelector('.toast-close').addEventListener('click', () => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 300); });
    setTimeout(() => { if (toast.parentNode) { toast.classList.remove('show'); setTimeout(() => { if (toast.parentNode) toast.remove(); }, 300); } }, duration);
}

// ======== REUSABLE MODAL SYSTEM ========
function showGlobalModal(title, bodyHtml, actions = []) {
    const existing = document.getElementById('global-modal');
    if (existing) existing.remove();
    const overlay = document.createElement('div');
    overlay.id = 'global-modal';
    overlay.className = 'global-modal-overlay';
    let actionsHtml = actions.length ? '<div class="global-modal-actions">' + actions.map((a, i) => `<button class="global-modal-btn ${a.primary ? 'primary' : 'secondary'}" data-idx="${i}">${a.label}</button>`).join('') + '</div>' : '';
    overlay.innerHTML = `<div class="global-modal-box"><div class="global-modal-header"><h3>${title}</h3><button class="global-modal-close"><i class="ph ph-x"></i></button></div><div class="global-modal-body">${bodyHtml}</div>${actionsHtml}</div>`;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('active'));
    const close = () => { overlay.classList.remove('active'); setTimeout(() => { if (overlay.parentNode) overlay.remove(); }, 300); };
    overlay.querySelector('.global-modal-close').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    actions.forEach((a, i) => { const btn = overlay.querySelector(`[data-idx="${i}"]`); if (btn) btn.addEventListener('click', () => { if (a.onClick) a.onClick(); if (a.closeOnClick !== false) close(); }); });
    return { close };
}

document.addEventListener('DOMContentLoaded', () => {
    applyCypherXSettings();
    startCypherXRefreshTimer();

    // ======== PROFILE PICTURE ========
    const profileAvatarBtn = document.getElementById('profile-avatar-btn');
    const profileUpload = document.getElementById('profile-upload');
    const profileImg = document.getElementById('profile-img');
    if (profileAvatarBtn && profileUpload && profileImg) {
        const saved = localStorage.getItem('cypherx_profile_image');
        if (saved) profileImg.src = saved;
        profileAvatarBtn.addEventListener('click', () => profileUpload.click());
        profileUpload.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) { const r = new FileReader(); r.onload = (ev) => { profileImg.src = ev.target.result; localStorage.setItem('cypherx_profile_image', ev.target.result); }; r.readAsDataURL(file); }
        });
    } else {
        const img = document.querySelector('.profile-avatar img');
        if (img) { const saved = localStorage.getItem('cypherx_profile_image'); if (saved) img.src = saved; }
    }

    // ======== SIP CALCULATOR BUTTON (injected into navbar) ========
    const navRight = document.querySelector('.nav-right');
    if (navRight) {
        const sipBtn = document.createElement('button');
        sipBtn.className = 'sip-nav-btn';
        sipBtn.id = 'sip-calc-btn';
        sipBtn.innerHTML = '<i class="ph ph-calculator"></i> SIP';
        sipBtn.title = 'SIP Calculator';
        navRight.insertBefore(sipBtn, navRight.firstChild);
        sipBtn.addEventListener('click', openSIPCalculator);
    }

    // ======== GLOBAL SEARCH ========
    const searchInput = document.getElementById('dashboard-search') || document.getElementById('global-search');
    if (searchInput) {
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && searchInput.value.trim() !== '') {
                window.location.href = '/markets?q=' + encodeURIComponent(searchInput.value.trim());
            }
        });
    }

    // ======== TRADE NOW BUTTON ========
    const tradeBtn = document.querySelector('.trade-btn');
    if (tradeBtn) {
        tradeBtn.addEventListener('click', (e) => {
            e.stopImmediatePropagation();
            window.location.href = '/dex';
        }, true);
        tradeBtn.addEventListener('click', () => {
            showGlobalModal('Trade Now', `
                <p style="color:var(--text-muted);margin-bottom:20px;">Select a pair to start trading</p>
                <div class="trade-pairs-list">
                    <div class="trade-pair-row" onclick="window.location.href='/converter'"><span style="color:#f7931a;font-weight:700;width:40px;">₿</span><div><strong>BTC / USD</strong><br><small style="color:var(--text-muted)">Bitcoin</small></div><span style="margin-left:auto;color:var(--accent-green);font-weight:600;">$68,432</span></div>
                    <div class="trade-pair-row" onclick="window.location.href='/converter'"><span style="color:#627eea;font-weight:700;width:40px;">Ξ</span><div><strong>ETH / USD</strong><br><small style="color:var(--text-muted)">Ethereum</small></div><span style="margin-left:auto;color:var(--accent-green);font-weight:600;">$3,542</span></div>
                    <div class="trade-pair-row" onclick="window.location.href='/converter'"><span style="color:#14f195;font-weight:700;width:40px;">S</span><div><strong>SOL / USD</strong><br><small style="color:var(--text-muted)">Solana</small></div><span style="margin-left:auto;color:var(--accent-red);font-weight:600;">$142.05</span></div>
                </div>
            `, [{ label: 'Go to Converter', primary: true, onClick: () => window.location.href = '/converter' }, { label: 'Cancel' }]);
        });
    }

    // ======== SUPPORT & SETTINGS LINKS ========
    document.querySelectorAll('.bottom-links a').forEach(link => {
        if (link.textContent.includes('SUPPORT')) {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                showGlobalModal('Support Center', `
                    <div style="text-align:center;padding:10px 0;">
                        <i class="ph-fill ph-headset" style="font-size:48px;color:var(--accent-blue);margin-bottom:15px;display:block;"></i>
                        <p style="color:var(--text-muted);margin-bottom:20px;">Our support team is available 24/7.</p>
                        <div class="support-options">
                            <div class="support-opt" onclick="showToast('Email copied to clipboard!','success');"><i class="ph ph-envelope" style="color:var(--accent-blue);font-size:20px;"></i><div><strong>Email</strong><br><small style="color:var(--text-muted)">support@cypherx.io</small></div></div>
                            <div class="support-opt" onclick="showToast('Live chat session started!','success');"><i class="ph ph-chat-dots" style="color:var(--accent-green);font-size:20px;"></i><div><strong>Live Chat</strong><br><small style="color:var(--text-muted)">Avg wait: 2 min</small></div></div>
                            <div class="support-opt" onclick="showToast('Opening documentation...','info');"><i class="ph ph-book-open" style="color:var(--text-muted);font-size:20px;"></i><div><strong>Docs & FAQs</strong><br><small style="color:var(--text-muted)">Browse guides</small></div></div>
                        </div>
                    </div>
                `, [{ label: 'Close' }]);
            });
        }
        if (link.textContent.includes('SETTINGS')) {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                openSettingsModal();
            });
        }
    });

    // ======== BELL ICON (Notifications) ========
    document.querySelectorAll('.icon-btn').forEach(btn => {
        const icon = btn.querySelector('i');
        if (!icon) return;
        if (icon.classList.contains('ph-bell')) {
            btn.addEventListener('click', () => {
                if (!getCypherXSettings().notifications) {
                    showGlobalModal('Notifications Disabled', `
                        <p style="color:var(--text-muted);line-height:1.6;">Price alerts and updates are turned off. Enable notifications in Settings to see live alerts here.</p>
                    `, [{ label: 'Open Settings', primary: true, onClick: () => openSettingsModal() }, { label: 'Close' }]);
                    return;
                }
                showGlobalModal('Notifications', `
                    <div class="notif-list">
                        <div class="notif-row unread"><div class="notif-dot green"></div><div><strong>BTC Price Alert</strong><p>Bitcoin crossed $68,000 — up 2.4% today</p><small>2 min ago</small></div></div>
                        <div class="notif-row unread"><div class="notif-dot blue"></div><div><strong>Whale Alert</strong><p>4,500 BTC transferred to Coinbase</p><small>14 min ago</small></div></div>
                        <div class="notif-row"><div class="notif-dot yellow"></div><div><strong>Prediction Update</strong><p>SOL prediction accuracy improved to 94%</p><small>1 hour ago</small></div></div>
                        <div class="notif-row"><div class="notif-dot red"></div><div><strong>Market Alert</strong><p>High volatility detected in DOGE/USD</p><small>3 hours ago</small></div></div>
                    </div>
                `, [{ label: 'Mark All Read', primary: true, onClick: () => showToast('All notifications marked as read', 'success') }, { label: 'Close' }]);
            });
        }
        if (icon.classList.contains('ph-gear')) {
            btn.addEventListener('click', () => openSettingsModal());
        }
    });

    // ======== EXCHANGE TAB (href="#") ========
    document.querySelectorAll('.nav-tabs a').forEach(link => {
        if (link.getAttribute('href') === '#') {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const text = link.textContent.trim();
                if (text === 'Exchange') {
                    showToast('Exchange feature coming soon! Stay tuned.', 'info');
                } else if (text === 'Terminal') {
                    showToast('You are on the Terminal view.', 'info');
                } else if (text === 'Insights') {
                    showToast('Insights feature coming soon!', 'info');
                } else {
                    showToast(`${text} — coming soon!`, 'info');
                }
            });
        }
    });

    // ======== HEATMAP SEARCH (no ID) ========
    const heatmapSearch = document.querySelector('.heatmap-container .search-bar input');
    if (heatmapSearch) {
        heatmapSearch.addEventListener('input', (e) => {
            const q = e.target.value.toLowerCase().trim();
            document.querySelectorAll('.heat-block').forEach(block => {
                const sym = block.querySelector('h1,h2,h3,h4,h5');
                if (!sym) return;
                block.style.opacity = (!q || sym.textContent.toLowerCase().includes(q)) ? '1' : '0.15';
            });
        });
    }
});

function openSettingsModal() {
    const settings = getCypherXSettings();
    const currency = settings.currency;
    const notif = settings.notifications;
    const chartStyle = settings.chartStyle;
    const refresh = settings.refresh;
    showGlobalModal('Settings', `
        <div class="settings-list">
            <div class="setting-row"><div><strong>Currency</strong><br><small style="color:var(--text-muted)">Display currency</small></div>
                <select id="set-currency" class="settings-select"><option value="USD" ${currency==='USD'?'selected':''}>USD ($)</option><option value="EUR" ${currency==='EUR'?'selected':''}>EUR (€)</option><option value="GBP" ${currency==='GBP'?'selected':''}>GBP (£)</option><option value="INR" ${currency==='INR'?'selected':''}>INR (₹)</option></select></div>
            <div class="setting-row"><div><strong>Notifications</strong><br><small style="color:var(--text-muted)">Price alerts & updates</small></div>
                <label class="toggle-switch"><input type="checkbox" id="set-notif" ${notif?'checked':''}><span class="toggle-slider"></span></label></div>
            <div class="setting-row"><div><strong>Chart Style</strong><br><small style="color:var(--text-muted)">Default chart type</small></div>
                <select id="set-chart" class="settings-select"><option value="line" ${chartStyle==='line'?'selected':''}>Line</option><option value="candle" ${chartStyle==='candle'?'selected':''}>Bar</option><option value="area" ${chartStyle==='area'?'selected':''}>Area</option></select></div>
            <div class="setting-row"><div><strong>Data Refresh</strong><br><small style="color:var(--text-muted)">Auto-refresh interval</small></div>
                <select id="set-refresh" class="settings-select"><option value="30" ${refresh==='30'?'selected':''}>30s</option><option value="60" ${refresh==='60'?'selected':''}>1 min</option><option value="300" ${refresh==='300'?'selected':''}>5 min</option></select></div>
        </div>
    `, [{ label: 'Save Settings', primary: true, onClick: () => {
        localStorage.setItem('cypherx_currency', document.getElementById('set-currency').value);
        localStorage.setItem('cypherx_notifications', document.getElementById('set-notif').checked);
        localStorage.setItem('cypherx_chart_style', document.getElementById('set-chart').value);
        localStorage.setItem('cypherx_refresh', document.getElementById('set-refresh').value);
        applyCypherXSettings();
        startCypherXRefreshTimer();
        window.dispatchEvent(new CustomEvent('cypherx:refresh'));
        showToast('Settings saved and applied', 'success');
    }}, { label: 'Cancel' }]);
}

// ======== SIP CALCULATOR ========
function openSIPCalculator() {
    showGlobalModal('SIP Calculator', `
        <p style="color:var(--text-muted);margin-bottom:20px;font-size:13px;">Calculate returns on your Systematic Investment Plan for crypto assets.</p>
        <div class="sip-form">
            <div class="sip-field">
                <label>Monthly Investment</label>
                <div class="sip-input-row">
                    <span class="sip-currency">₹</span>
                    <input type="number" id="sip-monthly" value="5000" min="100" step="500">
                </div>
                <input type="range" id="sip-monthly-range" min="500" max="100000" step="500" value="5000" class="sip-slider">
                <div class="sip-range-labels"><span>₹500</span><span>₹1,00,000</span></div>
            </div>
            <div class="sip-field">
                <label>Expected Annual Return (%)</label>
                <div class="sip-input-row">
                    <span class="sip-currency">%</span>
                    <input type="number" id="sip-rate" value="12" min="1" max="100" step="0.5">
                </div>
                <input type="range" id="sip-rate-range" min="1" max="50" step="0.5" value="12" class="sip-slider">
                <div class="sip-range-labels"><span>1%</span><span>50%</span></div>
            </div>
            <div class="sip-field">
                <label>Investment Duration (Years)</label>
                <div class="sip-input-row">
                    <span class="sip-currency"><i class="ph ph-calendar"></i></span>
                    <input type="number" id="sip-years" value="5" min="1" max="30" step="1">
                </div>
                <input type="range" id="sip-years-range" min="1" max="30" step="1" value="5" class="sip-slider">
                <div class="sip-range-labels"><span>1 yr</span><span>30 yrs</span></div>
            </div>
        </div>
        <div class="sip-results" id="sip-results">
            <div class="sip-result-card invested">
                <div class="sip-result-label">Invested Amount</div>
                <div class="sip-result-value" id="sip-invested">₹3,00,000</div>
            </div>
            <div class="sip-result-card returns">
                <div class="sip-result-label">Estimated Returns</div>
                <div class="sip-result-value" id="sip-returns">₹1,12,432</div>
            </div>
            <div class="sip-result-card total">
                <div class="sip-result-label">Total Value</div>
                <div class="sip-result-value" id="sip-total">₹4,12,432</div>
            </div>
            <div class="sip-bar-visual">
                <div class="sip-bar-invested" id="sip-bar-invested" style="width:73%;"></div>
                <div class="sip-bar-returns" id="sip-bar-returns" style="width:27%;"></div>
            </div>
            <div class="sip-bar-legend">
                <span><span class="sip-dot invested"></span> Invested</span>
                <span><span class="sip-dot returns"></span> Returns</span>
            </div>
        </div>
    `, [{ label: 'Close' }]);

    // Wire up live calculation
    setTimeout(() => {
        const monthlyInput = document.getElementById('sip-monthly');
        const rateInput = document.getElementById('sip-rate');
        const yearsInput = document.getElementById('sip-years');
        const monthlyRange = document.getElementById('sip-monthly-range');
        const rateRange = document.getElementById('sip-rate-range');
        const yearsRange = document.getElementById('sip-years-range');
        if (!monthlyInput) return;

        function syncAndCalc() {
            monthlyRange.value = monthlyInput.value;
            rateRange.value = rateInput.value;
            yearsRange.value = yearsInput.value;
            calcSIP();
        }
        monthlyInput.addEventListener('input', syncAndCalc);
        rateInput.addEventListener('input', syncAndCalc);
        yearsInput.addEventListener('input', syncAndCalc);
        monthlyRange.addEventListener('input', () => { monthlyInput.value = monthlyRange.value; calcSIP(); });
        rateRange.addEventListener('input', () => { rateInput.value = rateRange.value; calcSIP(); });
        yearsRange.addEventListener('input', () => { yearsInput.value = yearsRange.value; calcSIP(); });

        calcSIP(); // Initial calculation
    }, 100);
}

function calcSIP() {
    const M = parseFloat(document.getElementById('sip-monthly').value) || 0;
    const annualRate = parseFloat(document.getElementById('sip-rate').value) || 0;
    const years = parseFloat(document.getElementById('sip-years').value) || 0;
    const i = annualRate / 12 / 100; // monthly interest rate
    const n = years * 12; // total months
    const invested = M * n;

    let totalValue = 0;
    if (i > 0) {
        totalValue = M * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
    } else {
        totalValue = invested;
    }
    const returns = totalValue - invested;

    const fmt = (num) => '₹' + Math.round(num).toLocaleString('en-IN');
    document.getElementById('sip-invested').textContent = fmt(invested);
    document.getElementById('sip-returns').textContent = fmt(returns);
    document.getElementById('sip-total').textContent = fmt(totalValue);

    // Update bar visual
    const investedPct = totalValue > 0 ? (invested / totalValue) * 100 : 50;
    document.getElementById('sip-bar-invested').style.width = investedPct + '%';
    document.getElementById('sip-bar-returns').style.width = (100 - investedPct) + '%';
}
