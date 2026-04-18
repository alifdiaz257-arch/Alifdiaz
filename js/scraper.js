// DOM Elements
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

// Global Variables
let scrapedData = [];
let currentModalScript = '';

// Proxy URLs
const PROXY_URLS = [
    'https://api.allorigins.win/get?url=',
    'https://corsproxy.io/?url='
];

// Status Messages
const statusMessages = [
    'Membuka koneksi...',
    'Mengambil HTML...',
    'Parsing script...',
    'Selesai!'
];

// Utility Functions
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
    setTimeout(() => {
        notification.classList.remove('show');
    }, 2500);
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
    const total = scrapedData.length;
    const external = scrapedData.filter(s => s.type === 'external').length;
    const inline = scrapedData.filter(s => s.type === 'inline').length;
    totalScriptsSpan.textContent = total;
    externalCountSpan.textContent = external;
    inlineCountSpan.textContent = inline;
}

// Typing Effect
async function updateStatusWithTyping(index) {
    const text = statusMessages[index];
    statusText.style.animation = 'none';
    statusText.offsetHeight;
    statusText.style.animation = 'typing 0.8s steps(30, end)';
    statusText.textContent = text;
    await new Promise(resolve => setTimeout(resolve, 800));
}

// Progress Bar Update
function updateProgress(percent) {
    progressBar.style.width = `${percent}%`;
}

// Fetch with Proxy
async function fetchWithProxy(url, retryCount = 0) {
    for (let i = 0; i < PROXY_URLS.length; i++) {
        try {
            const proxyUrl = PROXY_URLS[i] + encodeURIComponent(url);
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 30000);
            
            const response = await fetch(proxyUrl, { signal: controller.signal });
            clearTimeout(timeoutId);
            
            if (!response.ok) continue;
            
            const data = await response.json();
            if (data.contents) {
                return data.contents;
            }
        } catch (err) {
            console.warn(`Proxy ${i + 1} failed:`, err);
        }
    }
    throw new Error('Semua proxy gagal. CORS error atau website tidak merespon.');
}

// Extract Scripts from HTML
function extractScripts(html) {
    const scripts = [];
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    
    // External scripts
    const externalScripts = doc.querySelectorAll('script[src]');
    externalScripts.forEach(script => {
        let src = script.getAttribute('src');
        if (src && !src.startsWith('http')) {
            // Resolve relative URLs (simplified)
            src = new URL(src, urlInput.value).href;
        }
        scripts.push({
            type: 'external',
            src: src,
            content: null
        });
    });
    
    // Inline scripts
    const inlineScripts = doc.querySelectorAll('script:not([src])');
    inlineScripts.forEach(script => {
        const content = script.innerHTML;
        if (content && content.trim().length > 0) {
            scripts.push({
                type: 'inline',
                src: null,
                content: content.trim()
            });
        }
    });
    
    return scripts;
}

// Fetch External Script Content
async function fetchScriptContent(scriptUrl) {
    try {
        const content = await fetchWithProxy(scriptUrl);
        return content.length > 10000 ? content.substring(0, 10000) + '\n... (truncated)' : content;
    } catch (err) {
        return `// Gagal mengambil konten: ${err.message}`;
    }
}

// Main Scrape Function
async function scrapeWebsite() {
    const url = urlInput.value.trim();
    
    if (!url) {
        showNotification('Masukkan URL terlebih dahulu!', true);
        return;
    }
    
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        showNotification('URL harus dimulai dengan http:// atau https://', true);
        return;
    }
    
    // Show progress
    progressSection.style.display = 'block';
    resultsContainer.innerHTML = '';
    loadingSpinner.style.display = 'flex';
    updateProgress(0);
    
    try {
        // Step 1: Opening connection
        await updateStatusWithTyping(0);
        updateProgress(20);
        
        // Step 2: Fetch HTML
        await updateStatusWithTyping(1);
        updateProgress(50);
        const html = await fetchWithProxy(url);
        
        // Step 3: Parse scripts
        await updateStatusWithTyping(2);
        updateProgress(75);
        const scripts = extractScripts(html);
        
        // Fetch external script contents
        let processedCount = 0;
        for (let i = 0; i < scripts.length; i++) {
            if (scripts[i].type === 'external') {
                scripts[i].content = await fetchScriptContent(scripts[i].src);
            }
            processedCount++;
            updateProgress(75 + (processedCount / scripts.length) * 25);
        }
        
        scrapedData = scripts;
        updateStats();
        saveToHistory(url);
        renderCards();
        
        // Step 4: Complete
        await updateStatusWithTyping(3);
        updateProgress(100);
        showNotification(`Berhasil mengekstrak ${scrapedData.length} script!`);
        
        setTimeout(() => {
            progressSection.style.display = 'none';
        }, 1500);
        
    } catch (error) {
        console.error('Scrape error:', error);
        showNotification(`Error: ${error.message}`, true);
        progressSection.style.display = 'none';
        
        if (error.message.includes('CORS') || error.message.includes('proxy')) {
            showNotification('CORS Error: Coba gunakan website yang mendukung CORS atau gunakan VPN', true);
        }
    } finally {
        loadingSpinner.style.display = 'none';
    }
}

// Render Cards with Filter & Search
function renderCards() {
    let filteredData = [...scrapedData];
    
    // Filter
    const filter = filterSelect.value;
    if (filter === 'external') {
        filteredData = filteredData.filter(s => s.type === 'external');
    } else if (filter === 'inline') {
        filteredData = filteredData.filter(s => s.type === 'inline');
    }
    
    // Search
    const searchTerm = searchInput.value.toLowerCase();
    if (searchTerm) {
        filteredData = filteredData.filter(s => {
            const urlMatch = s.src && s.src.toLowerCase().includes(searchTerm);
            const contentMatch = s.content && s.content.toLowerCase().includes(searchTerm);
            return urlMatch || contentMatch;
        });
    }
    
    if (filteredData.length === 0) {
        resultsContainer.innerHTML = `
            <div class="stat-card" style="grid-column:1/-1; text-align:center;">
                <i class="fas fa-inbox"></i>
                <p>Tidak ada script yang ditemukan</p>
            </div>
        `;
        return;
    }
    
    resultsContainer.innerHTML = filteredData.map((script, idx) => `
        <div class="script-card" style="animation-delay: ${idx * 0.05}s">
            <div class="card-header">
                <div class="script-type ${script.type}">
                    <i class="fas ${script.type === 'external' ? 'fa-external-link-alt' : 'fa-file-code'}"></i>
                    ${script.type === 'external' ? 'EXTERNAL' : 'INLINE'}
                </div>
            </div>
            ${script.type === 'external' ? `
                <div class="script-url">
                    <i class="fas fa-link"></i> 
                    <a href="${script.src}" target="_blank">${script.src}</a>
                </div>
            ` : ''}
            <div class="script-content">
                <code>${escapeHtml(script.content || (script.type === 'external' ? '// Klik preview untuk melihat konten' : '// Kosong'))}</code>
            </div>
            <div class="card-actions">
                <button class="btn-small" onclick="window.previewScript(${idx})">
                    <i class="fas fa-eye"></i> Preview
                </button>
                <button class="btn-small" onclick="window.copySingleScript(${idx})">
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

// Global Functions for Cards
window.previewScript = (index) => {
    let filteredData = [...scrapedData];
    const filter = filterSelect.value;
    const searchTerm = searchInput.value.toLowerCase();
    
    if (filter === 'external') filteredData = filteredData.filter(s => s.type === 'external');
    if (filter === 'inline') filteredData = filteredData.filter(s => s.type === 'inline');
    if (searchTerm) {
        filteredData = filteredData.filter(s => {
            const urlMatch = s.src && s.src.toLowerCase().includes(searchTerm);
            const contentMatch = s.content && s.content.toLowerCase().includes(searchTerm);
            return urlMatch || contentMatch;
        });
    }
    
    const script = filteredData[index];
    if (script) {
        currentModalScript = script.content || (script.type === 'external' ? `// External Script\n// URL: ${script.src}\n// Konten tidak tersedia, coba fetch langsung` : '// Kosong');
        modalContent.querySelector('code').textContent = currentModalScript;
        modal.style.display = 'flex';
    }
};

window.copySingleScript = (index) => {
    let filteredData = [...scrapedData];
    const filter = filterSelect.value;
    const searchTerm = searchInput.value.toLowerCase();
    
    if (filter === 'external') filteredData = filteredData.filter(s => s.type === 'external');
    if (filter === 'inline') filteredData = filteredData.filter(s => s.type === 'inline');
    if (searchTerm) {
        filteredData = filteredData.filter(s => {
            const urlMatch = s.src && s.src.toLowerCase().includes(searchTerm);
            const contentMatch = s.content && s.content.toLowerCase().includes(searchTerm);
            return urlMatch || contentMatch;
        });
    }
    
    const script = filteredData[index];
    if (script) {
        const content = script.content || (script.type === 'external' ? `// URL: ${script.src}` : '');
        copyToClipboard(content, 'Script tersalin!');
    }
};

// Copy All Scripts
function copyAllScripts() {
    let allContent = '';
    scrapedData.forEach((script, i) => {
        allContent += `=== Script ${i + 1} (${script.type.toUpperCase()}) ===\n`;
        if (script.type === 'external') allContent += `URL: ${script.src}\n`;
        allContent += `${script.content || '// No content'}\n\n`;
    });
    copyToClipboard(allContent, `${scrapedData.length} script tersalin!`);
}

// Download TXT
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

// Download JSON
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

// History Functions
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

// Modal Functions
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

// Event Listeners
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

// Initial Load
loadHistory();

// Enter key for search
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') renderCards();
});

console.log('ZEX Web Scraper Ready | XOXO Activated');
