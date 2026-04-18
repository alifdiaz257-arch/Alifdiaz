// ============================================
// ZEX WEB SCRAPER - ULTIMATE EDITION
// WITH CHECKMARK & ERROR ANIMATIONS
// ============================================

// DOM Elementn
const urlInput = document.getElementById('urlInput');
const scrapeBtn = document.getElementById('scrapeBtn');
const resultsContainer = document.getElementById('resultsContainer');
const filterSelect = document.getElementById('filterSelect');
const searchInput = document.getElementById('searchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const copyAllBtn = document.getElementById('copyAllBtn');
const downloadTxtBtn = document.getElementById('downloadTxtBtn');
const downloadJsonBtn = document.getElementById('downloadJsonBtn');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const historyList = document.getElementById('historyList');
const progressSection = document.getElementById('progressSection');
const statusText = document.getElementById('statusText');
const progressBar = document.getElementById('progressBar');
const loadingSpinner = document.getElementById('loadingSpinner');
const totalScriptsSpan = document.getElementById('totalScripts');
const externalCountSpan = document.getElementById('externalCount');
const inlineCountSpan = document.getElementById('inlineCount');
const modal = document.getElementById('modal');
const modalContent = document.getElementById('modalContent');
const modalCloseBtn = document.getElementById('modalCloseBtn');
const modalCopyBtn = document.getElementById('modalCopyBtn');
const notification = document.getElementById('notification');

// Overlay Elements
const successOverlay = document.getElementById('successOverlay');
const errorOverlay = document.getElementById('errorOverlay');
const successDetail = document.getElementById('successDetail');
const errorTitleElem = document.getElementById('errorTitle');
const errorMessageElem = document.getElementById('errorMessage');
const errorCloseBtn = document.getElementById('errorCloseBtn');

let scrapedData = [];
let currentModalScript = '';

// ========== PROXY SERVICES ==========
const PROXY_SERVICES = [
    {
        name: 'AllOrigins',
        buildUrl: (url) => `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`,
        parse: (data) => typeof data === 'object' ? data.contents : data
    },
    {
        name: 'CORS Proxy.io',
        buildUrl: (url) => `https://corsproxy.io/?url=${encodeURIComponent(url)}`,
        parse: (data) => typeof data === 'string' ? data : (data.contents || data)
    },
    {
        name: 'CORS Anywhere',
        buildUrl: (url) => `https://cors-anywhere.herokuapp.com/${url}`,
        parse: (data) => typeof data === 'string' ? data : (data.contents || data)
    },
    {
        name: 'ThingProxy',
        buildUrl: (url) => `https://thingproxy.freeboard.io/fetch/${encodeURIComponent(url)}`,
        parse: (data) => typeof data === 'string' ? data : (data.contents || data)
    },
    {
        name: 'CodeTabs',
        buildUrl: (url) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
        parse: (data) => typeof data === 'string' ? data : (data.contents || data)
    },
    {
        name: 'CORS.sh',
        buildUrl: (url) => `https://proxy.cors.sh/${url}`,
        parse: (data) => typeof data === 'string' ? data : (data.contents || data)
    }
];

const USER_AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Firefox/121.0',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
];

// ========== UTILITIES ==========
function showNotification(message, isError = false) {
    const msgSpan = document.getElementById('notificationMsg');
    const icon = notification.querySelector('i');
    msgSpan.textContent = message;
    if (isError) {
        icon.className = 'fas fa-exclamation-triangle';
        notification.style.background = 'rgba(220,53,69,0.95)';
    } else {
        icon.className = 'fas fa-check-circle';
        notification.style.background = 'rgba(45,127,158,0.95)';
    }
    notification.classList.add('show');
    setTimeout(() => notification.classList.remove('show'), 2500);
}

async function copyToClipboard(text, successMsg = 'Tersalin!') {
    try {
        await navigator.clipboard.writeText(text);
        showNotification(successMsg);
    } catch (err) {
        showNotification('Gagal menyalin', true);
    }
}

function updateStats() {
    totalScriptsSpan.textContent = scrapedData.length;
    externalCountSpan.textContent = scrapedData.filter(s => s.type === 'external').length;
    inlineCountSpan.textContent = scrapedData.filter(s => s.type === 'inline').length;
}

// ========== SHOW SUCCESS CHECKMARK ==========
function showSuccessOverlay(scriptCount) {
    successDetail.textContent = `${scriptCount} script berhasil diekstrak!`;
    successOverlay.style.display = 'flex';
    
    // Auto hide after 2.5 seconds with smooth fade
    setTimeout(() => {
        successOverlay.style.animation = 'fadeOutScale 0.5s ease-out forwards';
        setTimeout(() => {
            successOverlay.style.display = 'none';
            successOverlay.style.animation = '';
        }, 500);
    }, 2500);
}

// ========== SHOW ERROR OVERLAY ==========
function showErrorOverlay(message) {
    errorMessageElem.textContent = message;
    errorOverlay.style.display = 'flex';
}

function hideErrorOverlay() {
    errorOverlay.style.animation = 'fadeOutScale 0.3s ease-out forwards';
    setTimeout(() => {
        errorOverlay.style.display = 'none';
        errorOverlay.style.animation = '';
    }, 300);
}

errorCloseBtn.addEventListener('click', hideErrorOverlay);
errorOverlay.addEventListener('click', (e) => {
    if (e.target === errorOverlay) hideErrorOverlay();
});

// ========== ULTIMATE FETCH ==========
async function fetchWithUltimateProxy(url, retryCount = 0) {
    for (let i = 0; i < PROXY_SERVICES.length; i++) {
        const proxy = PROXY_SERVICES[i];
        try {
            console.log(`🔄 Trying proxy [${i+1}/${PROXY_SERVICES.length}]: ${proxy.name}`);
            
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 25000);
            
            const proxyUrl = proxy.buildUrl(url);
            const randomUA = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
            
            const response = await fetch(proxyUrl, {
                signal: controller.signal,
                headers: { 'User-Agent': randomUA }
            });
            
            clearTimeout(timeoutId);
            
            if (!response.ok) {
                console.warn(`⚠️ Proxy ${proxy.name} returned ${response.status}`);
                continue;
            }
            
            let data;
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                data = await response.json();
            } else {
                data = await response.text();
            }
            
            const html = proxy.parse(data);
            
            if (html && typeof html === 'string' && html.length > 100) {
                console.log(`✅ SUCCESS with ${proxy.name}! (${html.length} bytes)`);
                return html;
            }
        } catch (err) {
            console.warn(`❌ Proxy ${proxy.name} failed:`, err.message);
        }
        
        await new Promise(r => setTimeout(r, 500));
    }
    
    try {
        console.log('🔄 Trying direct fetch...');
        const directResponse = await fetch(url, {
            headers: { 'User-Agent': USER_AGENTS[0] }
        });
        if (directResponse.ok) {
            const html = await directResponse.text();
            if (html.length > 100) return html;
        }
    } catch (e) {}
    
    throw new Error('CORS Error: Semua proxy gagal. Install CORS extension atau gunakan Live Server.');
}

// ========== EXTRACT SCRIPTS ==========
function extractScripts(html, baseUrl) {
    const scripts = [];
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    
    doc.querySelectorAll('script[src]').forEach(script => {
        let src = script.getAttribute('src');
        if (src) {
            try {
                if (!src.startsWith('http')) {
                    const urlObj = new URL(src, baseUrl);
                    src = urlObj.href;
                }
                scripts.push({ type: 'external', src: src, content: null });
            } catch (e) {
                scripts.push({ type: 'external', src: src, content: null });
            }
        }
    });
    
    doc.querySelectorAll('script:not([src])').forEach(script => {
        const content = script.innerHTML;
        if (content && content.trim().length > 0) {
            scripts.push({ type: 'inline', src: null, content: content.trim() });
        }
    });
    
    return scripts;
}

async function fetchExternalContent(scriptUrl) {
    try {
        const content = await fetchWithUltimateProxy(scriptUrl);
        return content.length > 10000 ? content.substring(0, 10000) + '\n... (truncated)' : content;
    } catch (err) {
        return `// Failed to fetch: ${err.message}`;
    }
}

// ========== MAIN SCRAPE FUNCTION ==========
async function scrapeWebsite() {
    const url = urlInput.value.trim();
    
    if (!url) {
        showNotification('Masukkan URL terlebih dahulu!', true);
        return;
    }
    
    if (!url.startsWith('http')) {
        showNotification('URL harus dimulai dengan http:// atau https://', true);
        return;
    }
    
    progressSection.style.display = 'block';
    resultsContainer.innerHTML = '';
    loadingSpinner.style.display = 'flex';
    progressBar.style.width = '0%';
    
    const steps = ['Membuka koneksi...', 'Mengambil HTML...', 'Parsing script...', 'Menganalisis...', 'Selesai!'];
    let stepIndex = 0;
    
    const stepInterval = setInterval(() => {
        if (stepIndex < steps.length) {
            statusText.textContent = steps[stepIndex];
            stepIndex++;
        }
    }, 800);
    
    try {
        progressBar.style.width = '30%';
        const html = await fetchWithUltimateProxy(url);
        
        progressBar.style.width = '60%';
        const scripts = extractScripts(html, url);
        
        progressBar.style.width = '75%';
        statusText.textContent = 'Mengambil konten script...';
        
        for (let i = 0; i < scripts.length; i++) {
            if (scripts[i].type === 'external') {
                scripts[i].content = await fetchExternalContent(scripts[i].src);
            }
            const percent = 75 + (i / scripts.length) * 25;
            progressBar.style.width = `${percent}%`;
        }
        
        scrapedData = scripts;
        updateStats();
        saveToHistory(url);
        renderCards();
        
        progressBar.style.width = '100%';
        statusText.textContent = 'Selesai!';
        
        // SHOW SUCCESS CHECKMARK WITH BLUR!
        showSuccessOverlay(scrapedData.length);
        showNotification(`✅ Berhasil! ${scrapedData.length} script ditemukan`);
        
        setTimeout(() => {
            progressSection.style.display = 'none';
        }, 1500);
        
    } catch (error) {
        console.error('Scrape error:', error);
        
        // SHOW ERROR OVERLAY WITH X MARK!
        showErrorOverlay(error.message);
        showNotification(`❌ ${error.message}`, true);
        
        progressSection.style.display = 'none';
        
        console.log('%c🔧 CORS SOLUTION:', 'color: #ff6600; font-size: 16px');
        console.log('1. Install extension "CORS Unblock" di Chrome');
        console.log('2. Gunakan Live Server (bukan file://)');
        console.log('3. Jalankan Chrome dengan --disable-web-security');
    } finally {
        clearInterval(stepInterval);
        loadingSpinner.style.display = 'none';
    }
}

// ========== RENDER FUNCTIONS ==========
function renderCards() {
    let filtered = [...scrapedData];
    
    const filter = filterSelect.value;
    if (filter === 'external') filtered = filtered.filter(s => s.type === 'external');
    if (filter === 'inline') filtered = filtered.filter(s => s.type === 'inline');
    
    const search = searchInput.value.toLowerCase();
    if (search) {
        filtered = filtered.filter(s => 
            (s.src && s.src.toLowerCase().includes(search)) ||
            (s.content && s.content.toLowerCase().includes(search))
        );
    }
    
    if (filtered.length === 0) {
        resultsContainer.innerHTML = `<div class="stat-card" style="grid-column:1/-1;text-align:center;"><i class="fas fa-inbox"></i><p>Tidak ada script ditemukan</p></div>`;
        return;
    }
    
    resultsContainer.innerHTML = filtered.map((s, i) => `
        <div class="script-card" style="animation-delay: ${i * 0.05}s">
            <div class="card-header">
                <div class="script-type ${s.type}">
                    <i class="fas ${s.type === 'external' ? 'fa-external-link-alt' : 'fa-file-code'}"></i>
                    ${s.type === 'external' ? 'EXTERNAL' : 'INLINE'}
                </div>
            </div>
            ${s.type === 'external' ? `
                <div class="script-url">
                    <i class="fas fa-link"></i> 
                    <a href="${s.src}" target="_blank">${escapeHtml(s.src)}</a>
                </div>
            ` : ''}
            <div class="script-content">
                <code>${escapeHtml(s.content || (s.type === 'external' ? '// Klik preview untuk melihat konten' : '// Kosong'))}</code>
            </div>
            <div class="card-actions">
                <button class="btn-small" onclick="window.previewScript(${i})">
                    <i class="fas fa-eye"></i> Preview
                </button>
                <button class="btn-small" onclick="window.copySingleScript(${i})">
                    <i class="fas fa-copy"></i> Copy
                </button>
            </div>
        </div>
    `).join('');
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

window.previewScript = (index) => {
    let filtered = [...scrapedData];
    const filter = filterSelect.value;
    const search = searchInput.value.toLowerCase();
    
    if (filter === 'external') filtered = filtered.filter(s => s.type === 'external');
    if (filter === 'inline') filtered = filtered.filter(s => s.type === 'inline');
    if (search) {
        filtered = filtered.filter(s => 
            (s.src && s.src.toLowerCase().includes(search)) ||
            (s.content && s.content.toLowerCase().includes(search))
        );
    }
    
    const script = filtered[index];
    if (script) {
        currentModalScript = script.content || (script.type === 'external' ? `// External Script\n// URL: ${script.src}` : '// Kosong');
        modalContent.querySelector('code').textContent = currentModalScript;
        modal.style.display = 'flex';
    }
};

window.copySingleScript = (index) => {
    let filtered = [...scrapedData];
    const filter = filterSelect.value;
    const search = searchInput.value.toLowerCase();
    
    if (filter === 'external') filtered = filtered.filter(s => s.type === 'external');
    if (filter === 'inline') filtered = filtered.filter(s => s.type === 'inline');
    if (search) {
        filtered = filtered.filter(s => 
            (s.src && s.src.toLowerCase().includes(search)) ||
            (s.content && s.content.toLowerCase().includes(search))
        );
    }
    
    const script = filtered[index];
    if (script) {
        const content = script.content || (script.type === 'external' ? `// URL: ${script.src}` : '');
        copyToClipboard(content, 'Script tersalin!');
    }
};

function copyAllScripts() {
    let allContent = '';
    scrapedData.forEach((script, i) => {
        allContent += `=== Script ${i + 1} (${script.type.toUpperCase()}) ===\n`;
        if (script.type === 'external') allContent += `URL: ${script.src}\n`;
        allContent += `${script.content || '// No content'}\n\n`;
    });
    copyToClipboard(allContent, `${scrapedData.length} script tersalin!`);
}

function downloadTXT() {
    let content = 'ZEX WEB SCRAPER - Script Extraction Report\n';
    content += `URL: ${urlInput.value}\n`;
    content += `Total Scripts: ${scrapedData.length}\n`;
    content += `Date: ${new Date().toLocaleString()}\n`;
    content += '='.repeat(60) + '\n\n';
    
    scrapedData.forEach((script, i) => {
        content += `[${i + 1}] ${script.type.toUpperCase()}\n`;
        if (script.type === 'external') content += `Source: ${script.src}\n`;
        content += `${script.content || '// No content'}\n`;
        content += '-'.repeat(40) + '\n\n';
    });
    
    const blob = new Blob([content], { type: 'text/plain' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `scripts_${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(link.href);
    showNotification('File TXT siap download!');
}

function downloadJSON() {
    const exportData = {
        url: urlInput.value,
        timestamp: new Date().toISOString(),
        totalScripts: scrapedData.length,
        scripts: scrapedData
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `scripts_${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    showNotification('File JSON siap download!');
}

// ========== HISTORY ==========
function saveToHistory(url) {
    let history = JSON.parse(localStorage.getItem('scrapeHistory') || '[]');
    history = history.filter(h => h !== url);
    history.unshift(url);
    if (history.length > 5) history.pop();
    localStorage.setItem('scrapeHistory', JSON.stringify(history));
    loadHistory();
}

function loadHistory() {
    const history = JSON.parse(localStorage.getItem('scrapeHistory') || '[]');
    if (history.length === 0) {
        historyList.innerHTML = '<span style="opacity:0.5;">Belum ada history</span>';
        return;
    }
    historyList.innerHTML = history.map(url => `
        <div class="history-item" data-url="${url}">
            <i class="fas fa-history"></i> ${url.length > 50 ? url.substring(0, 50) + '...' : url}
        </div>
    `).join('');
    
    document.querySelectorAll('.history-item').forEach(item => {
        item.addEventListener('click', () => {
            urlInput.value = item.dataset.url;
            scrapeWebsite();
        });
    });
}

function clearHistory() {
    localStorage.removeItem('scrapeHistory');
    loadHistory();
    showNotification('History dibersihkan!');
}

// ========== MODAL ==========
function closeModal() {
    modal.style.display = 'none';
}

modalCloseBtn.addEventListener('click', closeModal);
modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
});
modalCopyBtn.addEventListener('click', () => {
    copyToClipboard(currentModalScript, 'Kode tersalin!');
});

// ========== EVENT LISTENERS ==========
scrapeBtn.addEventListener('click', scrapeWebsite);
urlInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') scrapeWebsite();
});

filterSelect.addEventListener('change', renderCards);
searchInput.addEventListener('input', renderCards);
clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    renderCards();
});
copyAllBtn.addEventListener('click', copyAllScripts);
downloadTxtBtn.addEventListener('click', downloadTXT);
downloadJsonBtn.addEventListener('click', downloadJSON);
clearHistoryBtn.addEventListener('click', clearHistory);

// ========== INIT ==========
loadHistory();
console.log('✅ ZEX Web Scraper Ultimate Ready | XOXO Activated');
console.log('🎯 Fitur: Centang Hijau + Blur Background + Animasi Smooth');
