const fs = require('fs-extra');
const path = require('path');
const os = require('os');
const axios = require('axios');
const { app } = require('electron');

const userDataPath = app.getPath('userData');
const ytDlpDir = path.join(userDataPath, 'bin');
const historyFile = path.join(userDataPath, 'history.json');

const ytDlpExt = process.platform === 'win32' ? '.exe' : '';
const ytDlpPath = path.join(ytDlpDir, `yt-dlp${ytDlpExt}`);

class FileManager {
    async init() {
        await fs.ensureDir(ytDlpDir);
        await fs.ensureFile(historyFile);
        if ((await fs.readFile(historyFile, 'utf8')).trim() === '') {
            await fs.writeJson(historyFile, []);
        }
        await this.checkAndDownloadYtDlp();
    }

    async checkAndDownloadYtDlp() {
        if (await fs.pathExists(ytDlpPath)) {
            const stats = await fs.stat(ytDlpPath);
            if (stats.size > 5000000) { // Should be > 5MB
                return;
            }
            console.log('Existing yt-dlp is too small (corrupt), redownloading...');
            await fs.remove(ytDlpPath);
        }

        try {
            console.log('Downloading yt-dlp...');
            let downloadUrl = '';
            if (process.platform === 'win32') {
                downloadUrl = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe';
            } else if (process.platform === 'darwin') {
                downloadUrl = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos';
            } else {
                downloadUrl = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp';
            }

            const https = require('https');

            await new Promise((resolve, reject) => {
                const download = (url) => {
                    https.get(url, (response) => {
                        if (response.statusCode === 301 || response.statusCode === 302) {
                            return download(response.headers.location);
                        }
                        if (response.statusCode !== 200) {
                            return reject(new Error(`Failed to download: ${response.statusCode}`));
                        }

                        // Wait to resolve only after stream finishes writing fully
                        const writer = fs.createWriteStream(ytDlpPath);
                        response.pipe(writer);
                        writer.on('finish', () => {
                            writer.close();
                            resolve();
                        });
                        writer.on('error', reject);
                    }).on('error', reject);
                };
                download(downloadUrl);
            });

            if (process.platform !== 'win32') {
                await fs.chmod(ytDlpPath, 0o755);
            }
            console.log('yt-dlp downloaded successfully.');
        } catch (error) {
            console.error('Error downloading yt-dlp:', error);
            if (await fs.pathExists(ytDlpPath)) {
                await fs.remove(ytDlpPath);
            }
            throw error;
        }
    }

    getYtDlpPath() {
        return ytDlpPath;
    }

    async getHistory() {
        try {
            return await fs.readJson(historyFile);
        } catch {
            return [];
        }
    }

    async addToHistory(entry) {
        const history = await this.getHistory();
        history.unshift({ ...entry, timestamp: Date.now() });
        await fs.writeJson(historyFile, history.slice(0, 100)); // Keep last 100
    }

    async clearHistory() {
        await fs.writeJson(historyFile, []);
    }
}

module.exports = new FileManager();
