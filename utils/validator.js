const urlRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.?be)\/.+$/;

const validator = {
    isValidYouTubeUrl: (url) => {
        if (!url || typeof url !== 'string') return false;
        return urlRegex.test(url);
    },

    sanitizeFilename: (filename) => {
        // Basic sanitization replacing invalid windows/unix path chars
        return filename.replace(/[<>:"/\\|?*]+/g, '_').trim();
    }
};

module.exports = validator;
