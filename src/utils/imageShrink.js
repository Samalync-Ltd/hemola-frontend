/**
 * Phone photos of documents are often 3–8 MB. Before uploading, a JPEG or PNG
 * larger than SHRINK_ABOVE is redrawn at most MAX_SIDE pixels on its long
 * side as a JPEG, which keeps papers readable at a fraction of the size.
 * PDFs, small images, and anything the browser can't decode go up unchanged.
 */
const SHRINK_ABOVE = 700 * 1024;
const MAX_SIDE = 2000;
const QUALITY = 0.82;

const loadImage = (file) => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode failed')); };
    img.src = url;
});

export const shrinkImage = async (file) => {
    if (!file || !/^image\/(jpeg|png)$/.test(file.type) || file.size <= SHRINK_ABOVE) return file;
    try {
        const img = await loadImage(file);
        const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; // a transparent PNG would turn black as JPEG
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
        if (!blob || blob.size >= file.size) return file;
        const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
        return new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() });
    } catch {
        return file;
    }
};
