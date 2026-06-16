// --- Application State ---
let state = {
    releases: [],
    filteredReleases: [],
    selectedUpdate: null, // { id, type, date, link, text, html }
    searchQuery: '',
    typeFilter: 'all',
    isLoading: false,
    tweetTemplateStyle: 0 // 0: Professional, 1: Enthusiastic / Promotional
};

// --- DOM Elements ---
const refreshBtn = document.getElementById('refresh-btn');
const spinnerIcon = refreshBtn.querySelector('.spinner-icon');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const typeFilterSelect = document.getElementById('type-filter');
const resultsCount = document.getElementById('results-count');
const lastUpdatedTime = document.getElementById('last-updated-time');
const timelineList = document.getElementById('timeline-list');
const feedLoading = document.getElementById('feed-loading');
const feedError = document.getElementById('feed-error');
const feedEmpty = document.getElementById('feed-empty');
const retryBtn = document.getElementById('retry-btn');

// X Editor Elements
const tweetModeIndicator = document.getElementById('tweet-mode-indicator');
const sourcePreview = document.getElementById('source-preview');
const tweetTextarea = document.getElementById('tweet-textarea');
const resetDraftBtn = document.getElementById('reset-draft-btn');
const templateBtn = document.getElementById('template-btn');
const charProgress = document.getElementById('char-progress');
const charCount = document.getElementById('char-count');
const copyClipboardBtn = document.getElementById('copy-clipboard-btn');
const tweetBtn = document.getElementById('tweet-btn');
const toastContainer = document.getElementById('toast-container');

// --- Event Listeners ---
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
    
    // Wire up listeners
    refreshBtn.addEventListener('click', () => fetchReleases(true));
    retryBtn.addEventListener('click', () => fetchReleases(true));
    
    searchInput.addEventListener('input', handleSearchInput);
    clearSearchBtn.addEventListener('click', handleClearSearch);
    typeFilterSelect.addEventListener('change', handleTypeFilterChange);
    
    tweetTextarea.addEventListener('input', handleTweetTextareaInput);
    resetDraftBtn.addEventListener('click', resetTweetDraft);
    templateBtn.addEventListener('click', toggleTweetTemplate);
    copyClipboardBtn.addEventListener('click', copyTweetToClipboard);
    tweetBtn.addEventListener('click', postTweetToX);
});

// --- Fetch Data ---
async function fetchReleases(forceRefresh = false) {
    if (state.isLoading) return;
    
    setLoadingState(true);
    
    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            state.releases = result.data;
            lastUpdatedTime.textContent = `Last checked: ${new Date().toLocaleTimeString()}`;
            applyFiltersAndRender();
            showToast('Feed loaded successfully!', 'success');
        } else {
            throw new Error(result.error || 'Unknown error occurred');
        }
    } catch (error) {
        console.error('Failed to fetch release notes:', error);
        showErrorState(true);
        showToast('Failed to fetch release notes.', 'error');
    } finally {
        setLoadingState(false);
    }
}

function setLoadingState(isLoading) {
    state.isLoading = isLoading;
    if (isLoading) {
        spinnerIcon.classList.add('spinning');
        refreshBtn.disabled = true;
        feedLoading.style.display = 'flex';
        feedError.style.display = 'none';
        feedEmpty.style.display = 'none';
        timelineList.style.display = 'none';
    } else {
        spinnerIcon.classList.remove('spinning');
        refreshBtn.disabled = false;
        feedLoading.style.display = 'none';
    }
}

function showErrorState(show) {
    feedError.style.display = show ? 'flex' : 'none';
    timelineList.style.display = show ? 'none' : 'block';
}

// --- Filtering & Rendering ---
function handleSearchInput(e) {
    state.searchQuery = e.target.value.toLowerCase().trim();
    clearSearchBtn.style.display = state.searchQuery.length > 0 ? 'block' : 'none';
    applyFiltersAndRender();
}

function handleClearSearch() {
    searchInput.value = '';
    state.searchQuery = '';
    clearSearchBtn.style.display = 'none';
    applyFiltersAndRender();
}

function handleTypeFilterChange(e) {
    state.typeFilter = e.target.value;
    applyFiltersAndRender();
}

function applyFiltersAndRender() {
    let filtered = [];
    let totalUpdatesCount = 0;
    
    state.releases.forEach(entry => {
        // Filter updates inside the entry
        const matchingUpdates = entry.updates.filter(update => {
            const matchesSearch = update.text.toLowerCase().includes(state.searchQuery) || 
                                  entry.date.toLowerCase().includes(state.searchQuery) ||
                                  update.type.toLowerCase().includes(state.searchQuery);
            const matchesType = state.typeFilter === 'all' || 
                                update.type.toLowerCase() === state.typeFilter.toLowerCase();
            return matchesSearch && matchesType;
        });
        
        if (matchingUpdates.length > 0) {
            filtered.push({
                ...entry,
                updates: matchingUpdates
            });
            totalUpdatesCount += matchingUpdates.length;
        }
    });
    
    state.filteredReleases = filtered;
    resultsCount.textContent = `Showing ${totalUpdatesCount} update${totalUpdatesCount === 1 ? '' : 's'}`;
    
    renderTimeline(totalUpdatesCount);
}

function renderTimeline(totalCount) {
    if (totalCount === 0) {
        feedEmpty.style.display = 'flex';
        timelineList.innerHTML = '';
        timelineList.style.display = 'none';
        return;
    }
    
    feedEmpty.style.display = 'none';
    timelineList.style.display = 'block';
    
    timelineList.innerHTML = '';
    
    state.filteredReleases.forEach(entry => {
        const groupEl = document.createElement('div');
        groupEl.className = 'timeline-group';
        
        const headerEl = document.createElement('div');
        headerEl.className = 'timeline-date-header';
        
        const titleEl = document.createElement('h3');
        titleEl.textContent = entry.date;
        
        const linkEl = document.createElement('a');
        linkEl.className = 'timeline-date-link';
        linkEl.href = entry.link;
        linkEl.target = '_blank';
        linkEl.rel = 'noopener noreferrer';
        linkEl.title = 'Open official release notes web page';
        linkEl.innerHTML = '<i class="fa-solid fa-arrow-up-right-from-square"></i>';
        
        headerEl.appendChild(titleEl);
        headerEl.appendChild(linkEl);
        groupEl.appendChild(headerEl);
        
        const cardListEl = document.createElement('div');
        cardListEl.className = 'timeline-card-list';
        
        entry.updates.forEach(update => {
            const cardEl = document.createElement('div');
            const typeClass = `type-${update.type.toLowerCase()}`;
            cardEl.className = `update-card ${typeClass}`;
            if (state.selectedUpdate && state.selectedUpdate.id === update.id) {
                cardEl.classList.add('active');
            }
            
            cardEl.innerHTML = `
                <div class="card-header">
                    <span class="badge badge-${update.type.toLowerCase()}">${update.type}</span>
                    <span class="selection-indicator"><i class="fa-solid fa-circle-check"></i></span>
                </div>
                <div class="card-content">
                    ${update.html}
                </div>
            `;
            
            // Selection event listener
            cardEl.addEventListener('click', () => selectUpdate({
                id: update.id,
                type: update.type,
                date: entry.date,
                link: entry.link,
                text: update.text,
                html: update.html
            }, cardEl));
            
            cardListEl.appendChild(cardEl);
        });
        
        groupEl.appendChild(cardListEl);
        timelineList.appendChild(groupEl);
    });
}

// --- Selection & Tweet Composition ---
function selectUpdate(update, cardElement) {
    // Toggle active state in UI
    document.querySelectorAll('.update-card').forEach(el => el.classList.remove('active'));
    cardElement.classList.add('active');
    
    state.selectedUpdate = update;
    
    // Enable controls
    tweetTextarea.disabled = false;
    resetDraftBtn.disabled = false;
    templateBtn.disabled = false;
    copyClipboardBtn.disabled = false;
    tweetBtn.disabled = false;
    
    // Update indicator
    tweetModeIndicator.className = `badge badge-${update.type.toLowerCase()}`;
    tweetModeIndicator.textContent = `${update.type}`;
    
    // Render preview
    const previewContentBox = sourcePreview.querySelector('.preview-content-box');
    const previewPlaceholder = sourcePreview.querySelector('.preview-placeholder');
    const previewDate = sourcePreview.querySelector('.preview-date');
    const previewTypeBadge = sourcePreview.querySelector('.preview-type-badge');
    const previewTextSnippet = sourcePreview.querySelector('.preview-text-snippet');
    
    previewPlaceholder.style.display = 'none';
    previewContentBox.style.display = 'block';
    previewDate.textContent = update.date;
    previewTypeBadge.textContent = update.type;
    previewTypeBadge.className = `preview-type-badge type-${update.type.toLowerCase()}`;
    previewTextSnippet.textContent = update.text;
    
    // Generate draft text
    generateTweetDraft();
}

function generateTweetDraft() {
    if (!state.selectedUpdate) return;
    
    const update = state.selectedUpdate;
    let draft = "";
    
    // Limit snippet to make sure tweet fits
    let snippet = update.text;
    const maxSnippetLen = 140;
    if (snippet.length > maxSnippetLen) {
        snippet = snippet.substring(0, maxSnippetLen - 3) + "...";
    }
    
    if (state.tweetTemplateStyle === 0) {
        // Style 0: Professional / Informative
        const typeEmoji = getEmojiForType(update.type);
        draft = `${typeEmoji} BigQuery Release (${update.date}): ${snippet}\n\nRead more details here: ${update.link} #BigQuery #GoogleCloud`;
    } else {
        // Style 1: Enthusiastic / Highlights
        const typeEmoji = getEmojiForType(update.type);
        draft = `🚀 New in #BigQuery!\n\n${typeEmoji} ${update.type} (${update.date}): ${snippet}\n\n🔗 Release documentation: ${update.link} #DataAnalytics`;
    }
    
    tweetTextarea.value = draft;
    updateCharacterCount();
}

function getEmojiForType(type) {
    switch(type.toLowerCase()) {
        case 'feature': return '✨';
        case 'issue': return '⚠️';
        case 'announcement': return '📢';
        case 'change': return '🔄';
        case 'breaking': return '💥';
        default: return '💡';
    }
}

function handleTweetTextareaInput() {
    updateCharacterCount();
}

function updateCharacterCount() {
    const text = tweetTextarea.value;
    const count = text.length;
    charCount.textContent = `${count} / 280`;
    
    // Calculate percentage
    const pct = Math.min((count / 280) * 100, 100);
    charProgress.style.width = `${pct}%`;
    
    // Reset classes
    charProgress.className = 'progress-bar';
    charCount.className = '';
    tweetBtn.disabled = count === 0 || count > 280;
    
    if (count > 280) {
        charProgress.classList.add('danger');
        charCount.classList.add('danger');
    } else if (count > 240) {
        charProgress.classList.add('warning');
    }
}

function resetTweetDraft() {
    if (!state.selectedUpdate) return;
    generateTweetDraft();
    showToast('Draft reset to default style.', 'success');
}

function toggleTweetTemplate() {
    if (!state.selectedUpdate) return;
    state.tweetTemplateStyle = state.tweetTemplateStyle === 0 ? 1 : 0;
    generateTweetDraft();
}

// --- Share Actions ---
async function copyTweetToClipboard() {
    const text = tweetTextarea.value;
    if (!text) return;
    
    try {
        await navigator.clipboard.writeText(text);
        showToast('Copied draft to clipboard!', 'success');
    } catch (err) {
        console.error('Could not copy text: ', err);
        showToast('Failed to copy to clipboard.', 'error');
    }
}

function postTweetToX() {
    const text = tweetTextarea.value;
    if (!text || text.length > 280) return;
    
    // Open X Intent URL
    const xIntentUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(xIntentUrl, '_blank', 'noopener,noreferrer');
}

// --- Toast Notification System ---
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconClass = 'fa-solid fa-circle-check';
    if (type === 'error') {
        iconClass = 'fa-solid fa-circle-exclamation';
    }
    
    toast.innerHTML = `<i class="${iconClass}"></i><span>${message}</span>`;
    toastContainer.appendChild(toast);
    
    // Automatically remove toast after 3 seconds
    setTimeout(() => {
        toast.remove();
    }, 3000);
}
