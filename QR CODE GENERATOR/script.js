// ── DOM elements ─────────────────────────────────────────────────────────────
const qrCodeSettings   = document.getElementById("qrcode-settings");
const qrcodeContainer  = document.getElementById("qrcode");
const downloadSection  = document.getElementById("download-section");
const downloadBtn      = document.getElementById("download-btn");
const copyBtn          = document.getElementById("copy-btn");
const shareBtn         = document.getElementById("share-btn");
const printBtn         = document.getElementById("print-btn");
const downloadFormat   = document.getElementById("downloadFormat");
const darkModeBtn      = document.getElementById("dark-mode-btn");
const livePreviewChk   = document.getElementById("livePreview");
const qrcodeTextEl     = document.getElementById("qrcodeText");
const charCountEl      = document.getElementById("charCount");
const tabs             = document.querySelectorAll(".tab");

const tabContents = {
    text:  document.getElementById("text-tab-content"),
    wifi:  document.getElementById("wifi-tab-content"),
    vcard: document.getElementById("vcard-tab-content"),
    email: document.getElementById("email-tab-content"),
    sms:   document.getElementById("sms-tab-content"),
};

let currentTab    = "text";
let debounceTimer = null;

// ── Dark mode ─────────────────────────────────────────────────────────────────
if (localStorage.getItem("qr-theme") === "dark") applyDark();

darkModeBtn.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    const isDark = document.body.classList.contains("dark");
    darkModeBtn.textContent = isDark ? "\u2600\ufe0f Light Mode" : "\uD83C\uDF19 Dark Mode";
    localStorage.setItem("qr-theme", isDark ? "dark" : "light");
});

function applyDark() {
    document.body.classList.add("dark");
    darkModeBtn.textContent = "\u2600\ufe0f Light Mode";
}

// ── Tab switching ─────────────────────────────────────────────────────────────
tabs.forEach(tab => {
    tab.addEventListener("click", function () {
        tabs.forEach(t => t.classList.remove("active"));
        this.classList.add("active");
        currentTab = this.getAttribute("data-tab");
        Object.keys(tabContents).forEach(key => {
            tabContents[key].classList.toggle("hidden", key !== currentTab);
        });
    });
});

// ── Character counter ─────────────────────────────────────────────────────────
function updateCharCount() {
    charCountEl.textContent = qrcodeTextEl.value.length;
}
qrcodeTextEl.addEventListener("input", () => {
    updateCharCount();
    if (livePreviewChk.checked) scheduleGenerate();
});
updateCharCount();

// ── Live preview ──────────────────────────────────────────────────────────────
function scheduleGenerate() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(generateQRCode, 600);
}

// Watch all relevant inputs for live preview
[
    "wifiSSID", "wifiPassword", "wifiEncryption", "wifiHidden",
    "vcardName", "vcardPhone", "vcardEmail", "vcardOrg",
    "vcardTitle", "vcardUrl", "vcardAddress",
    "emailTo", "emailSubject", "emailBody",
    "smsNumber", "smsMessage",
    "errorCorrectionLevel", "bgColor", "txtColor",
    "qrcodeWidth", "isTransparent", "logoBg"
].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    ["input", "change"].forEach(evt =>
        el.addEventListener(evt, () => { if (livePreviewChk.checked) scheduleGenerate(); })
    );
});

// ── QR string generators ──────────────────────────────────────────────────────
function generateWiFiString(ssid, password, encryption, hidden) {
    let s = `WIFI:T:${encryption};S:${ssid};`;
    if (password && encryption !== "nopass") s += `P:${password};`;
    s += `H:${hidden ? "true" : "false"};;`;
    return s;
}

function generateVCardString(name, phone, email, org, title, url, address) {
    let v = "BEGIN:VCARD\nVERSION:3.0\n";
    if (name) {
        v += `FN:${name}\n`;
        const parts = name.trim().split(/\s+/);
        const last  = parts.length > 1 ? parts.pop() : "";
        v += `N:${last};${parts.join(" ")};;;\n`;
    }
    if (phone)   v += `TEL;TYPE=CELL:${phone}\n`;
    if (email)   v += `EMAIL:${email}\n`;
    if (org)     v += `ORG:${org}\n`;
    if (title)   v += `TITLE:${title}\n`;
    if (url)     v += `URL:${url}\n`;
    if (address) v += `ADR:;;${address};;;;\n`;
    v += "END:VCARD";
    return v;
}

function generateEmailString(to, subject, body) {
    let mailto = `mailto:${to}`;
    const params = [];
    if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
    if (body)    params.push(`body=${encodeURIComponent(body)}`);
    if (params.length) mailto += `?${params.join("&")}`;
    return mailto;
}

function generateSMSString(number, message) {
    let sms = `sms:${number}`;
    if (message) sms += `?body=${encodeURIComponent(message)}`;
    return sms;
}

function getCorrectLevel(level) {
    return ({ L: 1, M: 0, Q: 3, H: 2 })[level] ?? 0;
}

// ── Core QR generation ────────────────────────────────────────────────────────
function generateQRCode() {
    const formData = new FormData(qrCodeSettings);
    const inputs   = {};
    for (const [key, value] of formData) inputs[key] = value;

    let qrText;
    switch (currentTab) {
        case "wifi":
            qrText = generateWiFiString(
                inputs.wifiSSID || "",
                inputs.wifiPassword || "",
                inputs.wifiEncryption || "WPA",
                inputs.wifiHidden === "on"
            );
            break;
        case "vcard":
            qrText = generateVCardString(
                inputs.vcardName    || "",
                inputs.vcardPhone   || "",
                inputs.vcardEmail   || "",
                inputs.vcardOrg     || "",
                inputs.vcardTitle   || "",
                inputs.vcardUrl     || "",
                inputs.vcardAddress || ""
            );
            break;
        case "email":
            qrText = generateEmailString(
                inputs.emailTo      || "",
                inputs.emailSubject || "",
                inputs.emailBody    || ""
            );
            break;
        case "sms":
            qrText = generateSMSString(
                inputs.smsNumber  || "",
                inputs.smsMessage || ""
            );
            break;
        default:
            qrText = inputs.text || "";
    }

    if (!qrText.trim()) {
        alert("Please enter some content to generate a QR code.");
        return;
    }

    qrcodeContainer.innerHTML = "";

    const settings = {
        text:         qrText,
        width:        parseInt(inputs.qrcodeWidth) || 256,
        height:       parseInt(inputs.qrcodeWidth) || 256,
        correctLevel: getCorrectLevel(inputs.errorCorrectionLevel),
        colorDark:    inputs.txtColor,
        colorLight:   inputs.bgColor,
        quietZone:    10,
        quietZoneColor: inputs.bgColor,
    };

    // Logo (only when a file was actually chosen)
    const logoFile = document.getElementById("customLogo").files[0];
    if (logoFile) {
        settings.logo                    = URL.createObjectURL(logoFile);
        settings.logoBackgroundColor     = inputs.logoBg;
        settings.logoBackgroundTransparent = inputs.isTransparent === "on";
        settings.logoWidth               = parseInt(inputs.logoWidth) || 70;
        settings.logoHeight              = parseInt(inputs.logoWidth) || 70;
    }

    new QRCode(qrcodeContainer, settings);
    downloadSection.classList.remove("hidden");
}

qrCodeSettings.addEventListener("submit", function (e) {
    e.preventDefault();
    generateQRCode();
});

// ── Helpers: get canvas ───────────────────────────────────────────────────────
function getCanvas() {
    return document.querySelector("#qrcode canvas");
}

// ── Download ──────────────────────────────────────────────────────────────────
downloadBtn.addEventListener("click", () => {
    const canvas = getCanvas();
    if (!canvas) return;
    const fmt = downloadFormat.value;
    const ext = { "image/jpeg": "jpg", "image/webp": "webp" }[fmt] || "png";
    const a   = document.createElement("a");
    a.href     = canvas.toDataURL(fmt);
    a.download = `qrcode_${new Date().toISOString().slice(0, 10)}.${ext}`;
    a.click();
});

// ── Copy to clipboard ─────────────────────────────────────────────────────────
copyBtn.addEventListener("click", () => {
    const canvas = getCanvas();
    if (!canvas) { alert("Generate a QR code first!"); return; }
    canvas.toBlob(blob => {
        try {
            navigator.clipboard.write([new ClipboardItem({ "image/png": blob })])
                .then(() => {
                    const orig = copyBtn.textContent;
                    copyBtn.textContent = "\u2705 Copied!";
                    setTimeout(() => { copyBtn.textContent = orig; }, 2000);
                })
                .catch(() => alert("Copy failed \u2014 your browser may not support copying images."));
        } catch {
            alert("Clipboard API is not supported in this browser.");
        }
    });
});

// ── Share ─────────────────────────────────────────────────────────────────────
shareBtn.addEventListener("click", () => {
    const canvas = getCanvas();
    if (!canvas) { alert("Generate a QR code first!"); return; }
    canvas.toBlob(async blob => {
        const file = new File([blob], "qrcode.png", { type: "image/png" });
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
                await navigator.share({ title: "QR Code", files: [file] });
            } catch (err) {
                if (err.name !== "AbortError") alert("Sharing failed.");
            }
        } else {
            alert("Web Share is not supported in this browser. Use Download instead.");
        }
    });
});

// ── Print ─────────────────────────────────────────────────────────────────────
printBtn.addEventListener("click", () => {
    const canvas = getCanvas();
    if (!canvas) { alert("Generate a QR code first!"); return; }
    const data = canvas.toDataURL("image/png");
    const win  = window.open("", "_blank");
    win.document.write(`
        <!DOCTYPE html><html><head><title>QR Code</title>
        <style>body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;}</style>
        </head><body><img src="${data}" alt="QR Code"></body></html>
    `);
    win.document.close();
    win.onload = () => { win.print(); win.close(); };
});
