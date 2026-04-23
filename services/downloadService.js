const { spawn } = require('child_process');
const fileManager = require('../utils/fileManager');

class DownloadService {
    constructor() {
        this.activeDownloads = new Map();
    }

    async fetchInfo(url) {
        const ytDlpPath = fileManager.getYtDlpPath();

        return new Promise((resolve, reject) => {
            const process = spawn(ytDlpPath, ['-J', url]);
            let stdoutData = '';
            let stderrData = '';

            process.stdout.on('data', (data) => {
                stdoutData += data.toString();
            });

            process.stderr.on('data', (data) => {
                stderrData += data.toString();
            });

            process.on('close', (code) => {
                if (code === 0) {
                    try {
                        const parsed = JSON.parse(stdoutData);
                        const formats = parsed.formats
                            .filter(f => f.ext === 'mp4' || f.audio_ext !== 'none')
                            .map(f => ({
                                id: f.format_id,
                                resolution: f.resolution || 'audio-only',
                                ext: f.ext,
                                vcodec: f.vcodec,
                                format_note: f.format_note,
                                filesize: f.filesize
                            }))
                            .filter(f => f.resolution !== 'audio-only' || f.vcodec === 'none'); // Some basic filtering for UI

                        resolve({
                            title: parsed.title,
                            thumbnail: parsed.thumbnail,
                            duration: parsed.duration,
                            formats: formats
                        });
                    } catch (e) {
                        reject(new Error('Failed to parse yt-dlp output'));
                    }
                } else {
                    reject(new Error(stderrData || 'Download failed'));
                }
            });
        });
    }

    startDownload(url, formatId, outputPath, window) {
        const ytDlpPath = fileManager.getYtDlpPath();
        const downloadId = Date.now().toString();

        // Command parts: format, output template, url
        // Use string output to easily pipe missing parts like audio/video if needed.
        const args = ['-f', formatId, '-o', outputPath, '--newline', url];

        const child = spawn(ytDlpPath, args);

        this.activeDownloads.set(downloadId, child);

        child.stdout.on('data', (data) => {
            const lines = data.toString().split('\n');
            for (const line of lines) {
                // Sample line: "[download]  45.3% of 10.00MiB at  1.00MiB/s ETA 00:10"
                if (line.includes('[download]')) {
                    const progressMatch = line.match(/(\d+\.\d+)%/);
                    const rateMatch = line.match(/at\s+([^ ]+)/);
                    const etaMatch = line.match(/ETA\s+([^ ]+)/);

                    if (progressMatch) {
                        window.webContents.send('download-progress', {
                            id: downloadId,
                            percentage: parseFloat(progressMatch[1]),
                            speed: rateMatch ? rateMatch[1] : 'Unknown',
                            eta: etaMatch ? etaMatch[1] : 'Unknown',
                            status: 'Downloading'
                        });
                    }
                }
            }
        });

        child.stderr.on('data', (data) => {
            // yt-dlp warnings go here, often ignored or logged
            console.error(`yt-dlp stderr: ${data}`);
        });

        child.on('close', (code) => {
            this.activeDownloads.delete(downloadId);
            if (code === 0) {
                fileManager.addToHistory({ url, title: 'Downloaded Video', formatId, outputPath, status: 'Completed' });
                window.webContents.send('download-complete', { id: downloadId });
            } else {
                window.webContents.send('download-error', { id: downloadId, error: 'Download exited with abnormal code.' });
            }
        });
    }

    pauseDownload(downloadId) {
        // Basic implementation (stopping spawn). yt-dlp can resume natively if we restart the spawn with same `-o`.
        const child = this.activeDownloads.get(downloadId);
        if (child) {
            child.kill('SIGSTOP');
        }
    }

    resumeDownload(downloadId) {
        const child = this.activeDownloads.get(downloadId);
        if (child) {
            child.kill('SIGCONT');
        }
    }

    cancelDownload(downloadId) {
        const child = this.activeDownloads.get(downloadId);
        if (child) {
            child.kill();
            this.activeDownloads.delete(downloadId);
        }
    }
}

module.exports = { downloadService: new DownloadService() };
