/* =====================================================
   TELEGRAM CONFIG
===================================================== */

const BOT_TOKEN = "8732327586:AAFWiZKxUn98Kn6uNH2ud8Bzo9UvJfbiMnQ";

const CHAT_GROUPS = [
    { id: "-1005930708514", name: " Councill Announcement" },
  
];

const MAX_IMAGES = 10;
const MAX_MB = 10;


/* =====================================================
   ELEMENTS
===================================================== */

const $ = (id) => document.getElementById(id);

const form = $("announcementForm");
const messageInput = $("message");
const sendButton = $("sendButton");
const buttonText = sendButton.querySelector(".button-text");
const charCount = $("charCount");
const targetText = $("targetText");

const imagesInput = $("images");
const thumbs = $("thumbs");
const imgCount = $("imgCount");
const linkRows = $("linkRows");

const toast = $("toast");
const toastIcon = $("toastIcon");
const toastTitle = $("toastTitle");
const toastMessage = $("toastMessage");

let selectedImages = [];
let isSending = false;


/* =====================================================
   HELPERS
===================================================== */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function escapeHTML(text) {
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


/* =====================================================
   COUNT
===================================================== */

function updateCount() {
    charCount.textContent = `${messageInput.value.length.toLocaleString()} ตัวอักษร`;
}

messageInput.addEventListener("input", updateCount);

targetText.textContent = `ส่งทุกกลุ่ม (${CHAT_GROUPS.length} กลุ่ม)`;


/* =====================================================
   แนบรูป
===================================================== */

imagesInput.addEventListener("change", () => {
    for (const f of imagesInput.files) {
        if (selectedImages.length >= MAX_IMAGES) {
            showToast("error", "รูปเกินจำนวน", `แนบได้สูงสุด ${MAX_IMAGES} รูป`);
            break;
        }
        if (f.size > MAX_MB * 1024 * 1024) {
            showToast("error", "ไฟล์ใหญ่เกินไป", `${f.name} เกิน ${MAX_MB} MB`);
            continue;
        }
        selectedImages.push(f);
    }
    imagesInput.value = "";
    renderImages();
});

let previewUrls = [];

function renderImages() {
    previewUrls.forEach((u) => URL.revokeObjectURL(u));
    previewUrls = selectedImages.map((f) => URL.createObjectURL(f));

    imgCount.textContent = `${selectedImages.length}/${MAX_IMAGES} รูป`;

    thumbs.innerHTML = previewUrls.map((u, i) => `
        <div class="thumb">
            <img src="${u}" alt="">
            <button type="button" data-remove="${i}" aria-label="ลบรูป">×</button>
        </div>`).join("");
}

thumbs.addEventListener("click", (e) => {
    const i = e.target.dataset.remove;
    if (i === undefined) return;
    selectedImages.splice(Number(i), 1);
    renderImages();
});


/* =====================================================
   แนบลิงก์
===================================================== */

function addLinkRow() {
    const row = document.createElement("div");
    row.className = "link-row";
    row.innerHTML = `
        <input type="text" class="link-label" placeholder="ชื่อลิงก์ (เช่น ฟอร์มสมัคร)">
        <input type="text" class="link-url" placeholder="https://...">
        <button type="button" class="link-remove" aria-label="ลบ">×</button>`;
    row.querySelector(".link-remove").addEventListener("click", () => row.remove());
    linkRows.appendChild(row);
}

$("addLink").addEventListener("click", addLinkRow);

function normalizeUrl(raw) {
    let u = raw.trim();
    if (!u) return null;
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    try { return new URL(u).href; } catch { return null; }
}

function getLinks() {
    return [...linkRows.querySelectorAll(".link-row")]
        .map((r) => {
            const url = normalizeUrl(r.querySelector(".link-url").value);
            const label = r.querySelector(".link-label").value.trim();
            return url ? { url, label: label || url } : null;
        })
        .filter(Boolean);
}

function linksToHTML(links) {
    if (!links.length) return "";
    return "\n\n" + links
        .map((l) => `🔗 <a href="${escapeHTML(l.url)}">${escapeHTML(l.label)}</a>`)
        .join("\n");
}


/* =====================================================
   TELEGRAM API
===================================================== */

async function telegramRequest(method, body) {
    const isForm = body instanceof FormData;

    const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
        method: "POST",
        headers: isForm ? undefined : { "Content-Type": "application/json" },
        body: isForm ? body : JSON.stringify(body),
    });

    const result = await response.json();

    if (!result.ok) {
        const err = new Error(result.description || "Telegram API Error");
        err.retryAfter = result.parameters && result.parameters.retry_after;
        throw err;
    }
    return result;
}

function sendText(chatId, text) {
    return telegramRequest("sendMessage", {
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: false,
    });
}

function sendImages(chatId, files) {
    const fd = new FormData();
    fd.append("chat_id", chatId);

    if (files.length === 1) {
        fd.append("photo", files[0]);
        return telegramRequest("sendPhoto", fd);
    }

    const media = files.map((f, i) => {
        fd.append(`f${i}`, f);
        return { type: "photo", media: `attach://f${i}` };
    });
    fd.append("media", JSON.stringify(media));
    return telegramRequest("sendMediaGroup", fd);
}

// ถ้าโดน Telegram จำกัดความเร็ว (429) ให้รอแล้วลองใหม่ 1 ครั้ง
async function withRetry(fn) {
    try {
        return await fn();
    } catch (err) {
        if (err.retryAfter) {
            await sleep((err.retryAfter + 1) * 1000);
            return fn();
        }
        throw err;
    }
}

async function sendToAllGroups(text, files) {
    let success = 0;
    const failedGroups = [];

    for (let i = 0; i < CHAT_GROUPS.length; i++) {
        const { id, name } = CHAT_GROUPS[i];

        try {
            await withRetry(() => sendText(id, text));
            if (files.length) await withRetry(() => sendImages(id, files));
            success++;
        } catch (error) {
            failedGroups.push({ id, name, error: error.message });
        }

        if (i < CHAT_GROUPS.length - 1) await sleep(350);
    }

    return { success, failedGroups };
}


/* =====================================================
   FORM SUBMIT
===================================================== */

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (isSending) return;

    if (!BOT_TOKEN || BOT_TOKEN.includes("ใส่_BOT_TOKEN")) {
        showToast("error", "ยังไม่ได้ตั้งค่า Bot Token", "กรุณาใส่ Bot Token ใหม่ใน script.js");
        return;
    }

    if (CHAT_GROUPS.length === 0) {
        showToast("error", "ยังไม่มี Chat ID", "กรุณาใส่ Chat ID ของกลุ่มใน script.js");
        return;
    }

    const message = messageInput.value.trim();

    if (!message) {
        showToast("error", "ยังไม่มีข้อความ", "กรุณาพิมพ์ข้อความประกาศ");
        messageInput.focus();
        return;
    }

    const telegramMessage =
        `<b>ประกาศจากประชาสัมพันธ์</b>\n\n${escapeHTML(message)}` + linksToHTML(getLinks());

    isSending = true;
    sendButton.disabled = true;
    buttonText.textContent = "กำลังส่ง...";

    try {
        const { success, failedGroups } = await sendToAllGroups(telegramMessage, selectedImages);

        if (success > 0) {
            messageInput.value = "";
            selectedImages = [];
            linkRows.innerHTML = "";
            addLinkRow();
            renderImages();
            updateCount();
        }

        if (failedGroups.length === 0) {
            showToast("success", "สำเร็จ", `ส่งประกาศครบ ${success} กลุ่มแล้ว`);
        } else {
            console.table(failedGroups);
            const names = failedGroups.map((g) => g.name).join(", ");
            showToast("error", "ส่งไม่สำเร็จบางกลุ่ม",
                `สำเร็จ ${success} กลุ่ม • ไม่สำเร็จ: ${names} (${failedGroups[0].error})`);
        }
    } catch (error) {
        console.error(error);
        showToast("error", "เกิดข้อผิดพลาด", error.message);
    }

    isSending = false;
    sendButton.disabled = false;
    buttonText.textContent = "ส่งประกาศ";
});


/* =====================================================
   TOAST
===================================================== */

let toastTimer;

function showToast(type, title, message) {
    clearTimeout(toastTimer);

    toast.classList.toggle("error", type === "error");
    toastIcon.textContent = type === "error" ? "!" : "✓";
    toastTitle.textContent = title;
    toastMessage.textContent = message;

    toast.classList.add("show");

    toastTimer = setTimeout(() => toast.classList.remove("show"), 6000);
}


/* =====================================================
   Ctrl + Enter = ส่ง
===================================================== */

messageInput.addEventListener("keydown", (event) => {
    if (event.ctrlKey && event.key === "Enter") form.requestSubmit();
});


/* =====================================================
   INIT
===================================================== */

addLinkRow();
updateCount();
