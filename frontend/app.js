// Elements
const apiEndpointInput = document.getElementById('apiEndpoint');
const navLinks = document.querySelectorAll('.nav-links li');
const sections = document.querySelectorAll('section');

// Live Stream Elements
const video = document.getElementById('videoElement');
const canvas = document.getElementById('canvasElement');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const liveLabels = document.getElementById('liveLabels');

// VOD Elements
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const uploadStatus = document.getElementById('uploadStatus');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');

// History Elements
const refreshBtn = document.getElementById('refreshBtn');
const historyTableBody = document.getElementById('historyTableBody');

let stream = null;
let analyzeInterval = null;

// --- Navigation Logic ---
navLinks.forEach(link => {
    link.addEventListener('click', () => {
        navLinks.forEach(l => l.classList.remove('active'));
        link.classList.add('active');
        
        const target = link.getAttribute('data-target');
        sections.forEach(sec => sec.classList.remove('active-section'));
        document.getElementById(target).classList.add('active-section');
        
        if(target !== 'live-stream-section') stopCamera();
        if(target === 'history-section') fetchHistory();
    });
});

// --- API Helper ---
const getApiUrl = () => {
    let url = apiEndpointInput.value.trim();
    if(url.endsWith('/')) url = url.slice(0, -1);
    return url;
};

// --- Live Stream Logic ---
startBtn.addEventListener('click', async () => {
    if(!getApiUrl()) {
        alert("Lütfen önce API Gateway URL'sini girin!");
        return;
    }

    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        video.srcObject = stream;
        startBtn.classList.add('hidden');
        stopBtn.classList.remove('hidden');
        
        // Start analyzing frames
        analyzeInterval = setInterval(analyzeFrame, 2000); // Every 2 seconds
        
    } catch (err) {
        console.error("Camera error:", err);
        alert("Kamera erişimi reddedildi veya kamera bulunamadı.");
    }
});

stopBtn.addEventListener('click', stopCamera);

function stopCamera() {
    if(stream) {
        stream.getTracks().forEach(track => track.stop());
        video.srcObject = null;
    }
    startBtn.classList.remove('hidden');
    stopBtn.classList.add('hidden');
    clearInterval(analyzeInterval);
    liveLabels.innerHTML = '<p class="empty-text">Kamera bekleniyor...</p>';
}

async function analyzeFrame() {
    if(!stream || !getApiUrl()) return;

    // Draw video frame to canvas
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Get base64 string
    const base64Image = canvas.toDataURL('image/jpeg', 0.8);
    
    try {
        const response = await fetch(`${getApiUrl()}/analyze-frame`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image: base64Image })
        });
        
        if(!response.ok) throw new Error("API hatası");
        
        const data = await response.json();
        renderLabels(data.labels);
    } catch (err) {
        console.error("Frame analysis error:", err);
    }
}

function renderLabels(labels) {
    if(!labels || labels.length === 0) {
        liveLabels.innerHTML = '<p class="empty-text">Nesne tespit edilemedi.</p>';
        return;
    }
    
    liveLabels.innerHTML = labels.map(label => `
        <div class="label-item">
            <span>${label.Name}</span>
            <span class="confidence">${label.Confidence.toFixed(1)}%</span>
        </div>
    `).join('');
}

// --- VOD Upload Logic ---
dropZone.addEventListener('click', () => fileInput.click());

dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
        handleUpload(e.dataTransfer.files[0]);
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleUpload(e.target.files[0]);
    }
});

async function handleUpload(file) {
    if(!getApiUrl()) {
        alert("Lütfen önce API Gateway URL'sini girin!");
        return;
    }
    
    if(file.type !== 'video/mp4') {
        alert("Lütfen sadece MP4 formatında video yükleyin.");
        return;
    }

    uploadStatus.classList.remove('hidden');
    progressFill.style.width = '10%';
    progressText.innerText = "Yükleme URL'si alınıyor...";

    try {
        // 1. Get Pre-signed URL
        const urlRes = await fetch(`${getApiUrl()}/upload-url`);
        if(!urlRes.ok) throw new Error("URL alınamadı");
        const { uploadUrl, fileName } = await urlRes.json();

        progressFill.style.width = '30%';
        progressText.innerText = `S3'e yükleniyor... (${fileName})`;

        // 2. Upload file to S3
        const uploadRes = await fetch(uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Type': 'video/mp4' },
            body: file
        });

        if(!uploadRes.ok) throw new Error("S3 Yükleme hatası");

        progressFill.style.width = '100%';
        progressText.innerText = "Yükleme Başarılı! Rekognition analizi arka planda başlatıldı.";
        
        setTimeout(() => {
            uploadStatus.classList.add('hidden');
            progressFill.style.width = '0%';
        }, 5000);

    } catch(err) {
        console.error(err);
        progressText.innerText = `Hata: ${err.message}`;
        progressFill.style.backgroundColor = 'var(--accent-danger)';
    }
}

// --- History Logic ---
refreshBtn.addEventListener('click', fetchHistory);

async function fetchHistory() {
    if(!getApiUrl()) return;
    
    historyTableBody.innerHTML = '<tr><td colspan="3" class="text-center">Yükleniyor...</td></tr>';
    
    try {
        const response = await fetch(`${getApiUrl()}/results`);
        if(!response.ok) throw new Error("API hatası");
        
        const data = await response.json();
        
        if(!data.results || data.results.length === 0) {
            historyTableBody.innerHTML = '<tr><td colspan="3" class="text-center">Henüz kayıt yok.</td></tr>';
            return;
        }

        historyTableBody.innerHTML = data.results.sort((a,b) => b.timestamp - a.timestamp).map(item => {
            const date = new Date(item.timestamp).toLocaleString('tr-TR');
            
            let labelsHtml = '';
            if(item.labels) {
                labelsHtml = item.labels.slice(0, 5).map(l => `<span class="label-pill">${l.Name}</span>`).join('');
            } else if (item.status) {
                labelsHtml = `<span class="label-pill" style="color:#fbbf24; border-color:#fbbf24">${item.status}</span>`;
            }

            return `
                <tr>
                    <td>${item.videoId.substring(0,20)}${item.videoId.length>20?'...':''}</td>
                    <td>${date}</td>
                    <td>${labelsHtml || '-'}</td>
                </tr>
            `;
        }).join('');

    } catch(err) {
        console.error(err);
        historyTableBody.innerHTML = '<tr><td colspan="3" class="text-center" style="color:var(--accent-danger)">Veriler alınamadı. URL doğru mu?</td></tr>';
    }
}
