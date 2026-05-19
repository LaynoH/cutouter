const upload = document.getElementById('upload');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const colorPicker = document.getElementById('colorPicker');
const toleranceSlider = document.getElementById('tolerance');
const featherSlider = document.getElementById('feather');
const tolVal = document.getElementById('tolVal');
const featherVal = document.getElementById('featherVal');
const downloadBtn = document.getElementById('downloadBtn');

let originalImage = null;

// Load image onto canvas
upload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        originalImage = new Image();
        originalImage.onload = () => {
            canvas.width = originalImage.width;
            canvas.height = originalImage.height;
            processImage();
            downloadBtn.disabled = false;
        };
        originalImage.src = event.target.result;
    };
    reader.readAsDataURL(file);
});

// Hex to RGB helper
function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : { r: 0, g: 255, b: 0 };
}

// Core Chroma Key Processing
function processImage() {
    if (!originalImage) return;

    // Reset canvas to original image
    ctx.drawImage(originalImage, 0, 0);

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    const targetColor = hexToRgb(colorPicker.value);
    const tolerance = parseInt(toleranceSlider.value);
    const feather = parseInt(featherSlider.value);

    for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        // Color distance calculation (Euclidean distance)
        const distance = Math.sqrt(
            Math.pow(r - targetColor.r, 2) +
            Math.pow(g - targetColor.g, 2) +
            Math.pow(b - targetColor.b, 2)
        );

        if (distance < tolerance) {
            // Fully transparent if within absolute tolerance
            data[i + 3] = 0;
        } else if (distance < tolerance + feather && feather > 0) {
            // Gradient transparency (feathering) for smooth edges
            const factor = (distance - tolerance) / feather;
            data[i + 3] = Math.min(data[i + 3], factor * 255);
        }
    }

    ctx.putImageData(imgData, 0, 0);
}

// Sample color by clicking on the canvas
canvas.addEventListener('mousedown', (e) => {
    if (!originalImage) return;

    // Get correct coordinates accounting for scaling
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) * (canvas.width / rect.width));
    const y = Math.floor((e.clientY - rect.top) * (canvas.height / rect.height));

    // Temporary canvas read to get original pixel before keying
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const tempCtx = tempCanvas.getContext('2d');
    tempCtx.drawImage(originalImage, 0, 0);
    
    const pixel = tempCtx.getImageData(x, y, 1, 1).data;
    
    // Convert to Hex and update UI
    const hex = "#" + (("1000000" + ((pixel[0] << 16) + (pixel[1] << 8) + pixel[2]).toString(16)).slice(-6));
    colorPicker.value = hex;
    
    processImage();
});

// Real-time slider updates
toleranceSlider.addEventListener('input', (e) => { tolVal.textContent = e.target.value; processImage(); });
featherSlider.addEventListener('input', (e) => { featherVal.textContent = e.target.value; processImage(); });
colorPicker.addEventListener('input', processImage);

// Download Handler
// Download / iOS Share Handler
downloadBtn.addEventListener('click', async () => {
    // Generate the data URL from the canvas
    const dataUrl = canvas.toDataURL('image/png');
    // 1. Check if the browser supports native sharing (Safari / Mobile Chrome)
    if (navigator.share && navigator.canShare) {
        try {
            // Convert Data URL to a File blob object for sharing
            const response = await fetch(dataUrl);
            const blob = await response.blob();
            const file = new File([blob], 'cutouter-image.png', { type: 'image/png' });
            // If the browser can share files, open native iOS Share Sheet
            if (navigator.canShare({ files: [file] })) {
                await navigator.share({
                    files: [file],
                    title: 'Cutouter PNG',
                    text: 'Your transparent cutout screenshot'
                });
                return; // Stop here if share sheet opened successfully
            }
        } catch (err) {
            console.log("Share failed, falling back to download link:", err);
        }
    }
    // 2. Fallback for Desktop Browsers (Standard automatic download)
    const link = document.createElement('a');
    link.download = 'chroma-keyed-screenshot.png';
    link.href = dataUrl;
    link.click();
});

// Add this right under the canvas 'mousedown' event block to support smooth phone taps
canvas.addEventListener('touchstart', (e) => {
    e.preventDefault(); // Stop screen from scrolling while tapping canvas
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((touch.clientX - rect.left) * (canvas.width / rect.width));
    const y = Math.floor((touch.clientY - rect.top) * (canvas.height / rect.height));

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const tempCtx = tempCanvas.getContext('2d');
    tempCtx.drawImage(originalImage, 0, 0);
    
    const pixel = tempCtx.getImageData(x, y, 1, 1).data;
    const hex = "#" + (("1000000" + ((pixel[0] << 16) + (pixel[1] << 8) + pixel[2]).toString(16)).slice(-6));
    colorPicker.value = hex;
    
    processImage();
}, { passive: false });