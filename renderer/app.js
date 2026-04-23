// DOM Elements
const urlInput = document.getElementById('url-input');
const fetchBtn = document.getElementById('fetch-btn');
const errorMessage = document.getElementById('error-message');
const loadingSpinner = document.getElementById('loading-spinner');
const videoInfoSection = document.getElementById('video-info');
const videoThumbnail = document.getElementById('video-thumbnail');
const videoTitle = document.getElementById('video-title');
const formatSelect = document.getElementById('format-select');
const folderBtn = document.getElementById('folder-btn');
const folderPathDisplay = document.getElementById('folder-path');
const downloadBtn = document.getElementById('download-btn');
const progressContainer = document.getElementById('download-progress-container');
const progressBarFill = document.getElementById('progress-bar-fill');
const progressPercentage = document.getElementById('progress-percentage');
const progressSpeed = document.getElementById('progress-speed');
const progressEta = document.getElementById('progress-eta');
const pauseBtn = document.getElementById('pause-btn');
const resumeBtn = document.getElementById('resume-btn');
const cancelBtn = document.getElementById('cancel-btn');
const historyList = document.getElementById('history-list');
const clearHistoryBtn = document.getElementById('clear-history-btn');
const themeToggleBtn = document.getElementById('theme-toggle');

// State
let selectedFolder = null;
let currentFormats = [];
let currentDownloadId = null;

// Theme Initialization
if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    document.body.setAttribute('data-theme', 'dark');
}

themeToggleBtn.addEventListener('click', () => {
    const isDark = document.body.getAttribute('data-theme') === 'dark';
    document.body.setAttribute('data-theme', isDark ? 'light' : 'dark');
});

// Load History
async function loadHistory() {
    const history = await window.api.getHistory();
    historyList.innerHTML = '';
    history.forEach(item => {
        const li = document.createElement('li');
        li.className = 'history-item';
        li.innerHTML = `
      <div class="history-title">${item.title}</div>
      <div class="history-meta">${item.status} - ${new Date(item.timestamp).toLocaleString()}</div>
    `;
        historyList.appendChild(li);
    });
}

// Fetch Video Info
fetchBtn.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    if (!url) {
        showError('Please enter a YouTube URL');
        return;
    }

    hideError();
    videoInfoSection.classList.add('hidden');
    loadingSpinner.classList.remove('hidden');
    fetchBtn.disabled = true;

    try {
        const info = await window.api.fetchInfo(url);

        videoTitle.textContent = info.title;
        videoThumbnail.src = info.thumbnail;

        currentFormats = info.formats;
        formatSelect.innerHTML = '';

        info.formats.forEach(format => {
            const option = document.createElement('option');
            option.value = format.id;
            option.textContent = format.resolution === 'audio-only'
                ? `Audio Only (${format.ext})`
                : `${format.resolution} (${format.ext})`;
            formatSelect.appendChild(option);
        });

        loadingSpinner.classList.add('hidden');
        videoInfoSection.classList.remove('hidden');
    } catch (err) {
        loadingSpinner.classList.add('hidden');
        showError(err.message || 'Failed to fetch video information');
    } finally {
        fetchBtn.disabled = false;
    }
});

// Select Folder
folderBtn.addEventListener('click', async () => {
    const folder = await window.api.selectFolder();
    if (folder) {
        selectedFolder = folder;
        folderPathDisplay.textContent = folder;
        folderPathDisplay.title = folder; // tooltip
        checkDownloadReady();
    }
});

formatSelect.addEventListener('change', checkDownloadReady);

function checkDownloadReady() {
    if (selectedFolder && formatSelect.value) {
        downloadBtn.disabled = false;
    } else {
        downloadBtn.disabled = true;
    }
}

// Start Download
downloadBtn.addEventListener('click', () => {
    const url = urlInput.value.trim();
    const formatId = formatSelect.value;

    if (!url || !formatId || !selectedFolder) return;

    const selectedFormatInfo = currentFormats.find(f => f.id === formatId);
    const ext = selectedFormatInfo ? selectedFormatInfo.ext : 'mp4';

    // Create output path template for yt-dlp
    // We use Node path separator safely passed from main or just rely on OS string building later.
    // We'll pass the intended folder, and yt-dlp needs %(title)s.%(ext)s appended usually.
    const outputPath = `${selectedFolder}/%(title)s.%(ext)s`;

    window.api.startDownload({ url, formatId, outputPath });

    // UI Changes
    downloadBtn.disabled = true;
    progressContainer.classList.remove('hidden');
    pauseBtn.classList.remove('hidden');
    cancelBtn.classList.remove('hidden');
    resumeBtn.classList.add('hidden');

    progressBarFill.style.width = '0%';
    progressPercentage.textContent = '0%';
    progressSpeed.textContent = 'Starting...';
    progressEta.textContent = 'ETA --:--';
});

// Download Event Listeners
window.api.onDownloadProgress((data) => {
    currentDownloadId = data.id;
    progressBarFill.style.width = `${data.percentage}%`;
    progressPercentage.textContent = `${data.percentage}%`;
    progressSpeed.textContent = data.speed;
    progressEta.textContent = `ETA ${data.eta}`;
});

window.api.onDownloadComplete((data) => {
    progressSpeed.textContent = 'Completed';
    progressEta.textContent = '';
    progressBarFill.style.width = '100%';
    progressPercentage.textContent = '100%';

    pauseBtn.classList.add('hidden');
    resumeBtn.classList.add('hidden');
    cancelBtn.classList.add('hidden');
    downloadBtn.disabled = false;

    setTimeout(() => {
        progressContainer.classList.add('hidden');
    }, 3000);

    loadHistory();
});

window.api.onDownloadError((data) => {
    showError('Download error occurred.');
    pauseBtn.classList.add('hidden');
    resumeBtn.classList.add('hidden');
    cancelBtn.classList.add('hidden');
    downloadBtn.disabled = false;
});

// Control Actions
pauseBtn.addEventListener('click', () => {
    if (currentDownloadId) {
        window.api.pauseDownload(currentDownloadId);
        pauseBtn.classList.add('hidden');
        resumeBtn.classList.remove('hidden');
        progressSpeed.textContent = 'Paused';
    }
});

resumeBtn.addEventListener('click', () => {
    if (currentDownloadId) {
        window.api.resumeDownload(currentDownloadId);
        resumeBtn.classList.add('hidden');
        pauseBtn.classList.remove('hidden');
        progressSpeed.textContent = 'Resuming...';
    }
});

cancelBtn.addEventListener('click', () => {
    if (currentDownloadId) {
        window.api.cancelDownload(currentDownloadId);
        progressContainer.classList.add('hidden');
        pauseBtn.classList.add('hidden');
        resumeBtn.classList.add('hidden');
        cancelBtn.classList.add('hidden');
        downloadBtn.disabled = false;
    }
});

clearHistoryBtn.addEventListener('click', () => {
    window.api.clearHistory();
    loadHistory();
});

// Utils
function showError(msg) {
    errorMessage.textContent = msg;
    errorMessage.classList.remove('hidden');
}

function hideError() {
    errorMessage.classList.add('hidden');
    errorMessage.textContent = '';
}

// Initial pull
loadHistory();
