const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    // Fetch video information
    fetchInfo: (url) => ipcRenderer.invoke('fetch-info', url),

    // Select download folder
    selectFolder: () => ipcRenderer.invoke('select-folder'),

    // Download controls
    startDownload: (data) => ipcRenderer.send('start-download', data),
    pauseDownload: (id) => ipcRenderer.send('pause-download', id),
    resumeDownload: (id) => ipcRenderer.send('resume-download', id),
    cancelDownload: (id) => ipcRenderer.send('cancel-download', id),

    // History management
    getHistory: () => ipcRenderer.invoke('get-history'),
    clearHistory: () => ipcRenderer.send('clear-history'),

    // Event Listeners for real-time updates
    onDownloadProgress: (callback) => {
        ipcRenderer.on('download-progress', (event, data) => callback(data));
    },
    onDownloadComplete: (callback) => {
        ipcRenderer.on('download-complete', (event, data) => callback(data));
    },
    onDownloadError: (callback) => {
        ipcRenderer.on('download-error', (event, data) => callback(data));
    },

    // Setup clean-up for listeners
    removeAllListeners: (channel) => {
        ipcRenderer.removeAllListeners(channel);
    }
});
