const upload = document.getElementById('upload');
const canvas = document.getElementById('canvas'); // Hidden canvas for pixel processing
const ctx = canvas.getContext('2d');
const outputImage = document.getElementById('outputImage'); // The new visible img tag
const colorPicker = document.getElementById('colorPicker');
const toleranceSlider = document.getElementById('tolerance');
const featherSlider = document.getElementById('feather');
const tolVal = document.getElementById('tolVal');
const featherVal = document.getElementById('featherVal');
const downloadBtn = document.getElementById('downloadBtn');
const mobileTip = document.getElementById('mobileTip');

let originalImage = null;

// Detect device architecture early
const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

// Initialize button visual states for mobile users
if (isMobile) {
    downloadBtn.textContent = "📤 Save to Photos";
    mobileTip.innerHTML = "💡 Tap the button above and choose <strong>'Save Image'</strong> to keep transparency!";
    mobileTip.style.color = "#007acc";
}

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
            if (downloadBtn) downloadBtn.disabled = false;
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

        const distance = Math.sqrt(
            Math.pow(r - targetColor.r, 2) +
            Math.pow(g - targetColor.g, 2) +
            Math.pow(b - targetColor.b, 2)
        );

        if (distance < tolerance) {
            data[i + 3] = 0;
        } else if (distance < tolerance + feather && feather > 0) {
            const factor = (distance - tolerance) / feather;
            data[i + 3] = Math.min(data[i + 3], factor * 255);
        }
    }

    ctx.putImageData(imgData, 0, 0);

    // Push the modified canvas data straight into the visible image tag
    outputImage.src = canvas.toDataURL('image/png');
}

// Sample color by clicking on the visible image (Desktop)
outputImage.addEventListener('mousedown', (e) => {
    if (!originalImage) return;

    const rect = outputImage.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) * (canvas.width / rect.width));
    const y = Math.floor((e.clientY - rect.top) * (canvas.height / rect.height));

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const tempCtx = tempCanvas.getContext('2d');
    tempCtx.drawImage(originalImage, 0, 0);
    
    const pixel = tempCtx.getImageData(x, y, 1, 1).data;
    const hex = "#" + (("1000000" + ((pixel[0] << 16) + (pixel[1] << 8) + pixel[2]).toString(16)).slice(-6));
    colorPicker.value = hex;
    
    processImage();
});

// Sample color by tapping on the visible image (Mobile)
outputImage.addEventListener('touchstart', (e) => {
    if (!originalImage) return;
    
    const touch = e.touches[0];
    const rect = outputImage.getBoundingClientRect();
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
}, { passive: true });

// Real-time slider updates
toleranceSlider.addEventListener('input', (e) => { tolVal.textContent = e.target.value; processImage(); });
featherSlider.addEventListener('input', (e) => { featherVal.textContent = e.target.value; processImage(); });
colorPicker.addEventListener('input', processImage);


// --- TRANSPARENT SAFE DOWNLOAD AND SHARE CONTROLLER ---
if (downloadBtn) {
    downloadBtn.addEventListener('click', async () => {
        const dataUrl = canvas.toDataURL('image/png');

        // Dynamic Native iOS Share Sheet invocation system
        if (isMobile && navigator.share) {
            try {
                // Fetch base64 data link stream and wrap it natively into a strict binary Blob array 
                const response = await fetch(dataUrl);
                const blob = await response.blob();
                
                // Instatitate a hard File asset to force iOS to recognize it as an immutable source image
                const file = new File([blob], 'cutouter-transparent.png', { type: 'image/png' });

                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    await navigator.share({
                        files: [file],
                        title: 'Transparent Cutout',
                    });
                    return; // End thread cleanly if natively shared
                }
            } catch (err) {
                console.error("iOS Share interface execution error, using local download pipeline fallback:", err);
            }
        }

        // Standard local pipeline download system for Desktop client setups
        const link = document.createElement('a');
        link.download = 'cutouter-screenshot.png';
        link.href = dataUrl;
        link.click();
    });
}