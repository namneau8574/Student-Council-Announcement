/* =====================================================
   TELEGRAM CONFIG
===================================================== */

// ⚠️ ใส่ BOT TOKEN ใหม่ของคุณตรงนี้
const BOT_TOKEN = "8732327586:AAFWiZKxUn98Kn6uNH2ud8Bzo9UvJfbiMnQ";


/* =====================================================
   TELEGRAM GROUPS
===================================================== */

// ใส่ Chat ID ของทุกระดับชั้น


const CHAT_IDS = [

    "-5464766792",
    "-5542374688",
    

    // เพิ่มต่อไปเรื่อย ๆ

];


/* =====================================================
   ELEMENTS
===================================================== */

const form =
    document.getElementById("announcementForm");

const messageInput =
    document.getElementById("message");

const sendButton =
    document.getElementById("sendButton");

const charCount =
    document.getElementById("charCount");

const previewMessage =
    document.getElementById("previewMessage");

const previewTime =
    document.getElementById("previewTime");

const totalGroups =
    document.getElementById("totalGroups");

const toast =
    document.getElementById("toast");

const toastIcon =
    document.getElementById("toastIcon");

const toastTitle =
    document.getElementById("toastTitle");

const toastMessage =
    document.getElementById("toastMessage");


/* =====================================================
   INITIALIZE
===================================================== */

if (totalGroups) {

    totalGroups.textContent =
        CHAT_IDS.length;

}


/* =====================================================
   CHARACTER COUNT
===================================================== */

messageInput.addEventListener(
    "input",
    () => {

        const length =
            messageInput.value.length;

        charCount.textContent =
            `${length.toLocaleString()} ตัวอักษร`;

    }
);


/* =====================================================
   LIVE PREVIEW - MESSAGE
===================================================== */

messageInput.addEventListener(
    "input",
    updatePreview
);


function updatePreview() {

    const message =
        messageInput.value.trim();

    previewMessage.textContent =
        message ||
        "ข้อความประกาศของคุณจะแสดงตรงนี้...";

}


/* =====================================================
   CURRENT TIME
===================================================== */

function updateTime() {

    const now = new Date();

    const time =
        now.toLocaleTimeString(
            "th-TH",
            {
                hour: "2-digit",
                minute: "2-digit"
            }
        );

    previewTime.textContent =
        time;

}

updateTime();

setInterval(
    updateTime,
    30000
);


/* =====================================================
   ESCAPE HTML
===================================================== */

function escapeHTML(text) {

    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

}


/* =====================================================
   SEND TO TELEGRAM
===================================================== */

async function sendToTelegram(
    chatId,
    message
) {

    const url =
        `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;

    const response =
        await fetch(
            url,
            {
                method: "POST",

                headers: {
                    "Content-Type":
                        "application/json"
                },

                body: JSON.stringify({

                    chat_id:
                        chatId,

                    text:
                        message,

                    parse_mode:
                        "HTML",

                    disable_web_page_preview:
                        true

                })
            }
        );

    const result =
        await response.json();

    if (!result.ok) {

        throw new Error(
            result.description ||
            "Telegram API Error"
        );

    }

    return result;

}


/* =====================================================
   SEND TO ALL GROUPS
===================================================== */

async function sendToAllGroups(
    message
) {

    let success = 0;
    let failed = 0;

    const failedGroups = [];


    for (
        let i = 0;
        i < CHAT_IDS.length;
        i++
    ) {

        const chatId =
            CHAT_IDS[i];

        try {

            await sendToTelegram(
                chatId,
                message
            );

            success++;

            console.log(
                `✅ ส่งสำเร็จ ${i + 1}/${CHAT_IDS.length}`
            );

        }

        catch (error) {

            failed++;

            failedGroups.push({
                chatId,
                error:
                    error.message
            });

            console.error(
                `❌ ส่งไม่สำเร็จ: ${chatId}`,
                error.message
            );

        }


        /*
         * เว้นระยะระหว่างแต่ละกลุ่ม
         * ลดโอกาสโดน Telegram จำกัดการส่ง
         */

        if (
            i <
            CHAT_IDS.length - 1
        ) {

            await sleep(350);

        }

    }


    return {
        success,
        failed,
        failedGroups
    };

}


/* =====================================================
   SLEEP
===================================================== */

function sleep(ms) {

    return new Promise(
        resolve =>
            setTimeout(
                resolve,
                ms
            )
    );

}


/* =====================================================
   FORM SUBMIT
===================================================== */

form.addEventListener(
    "submit",
    async (event) => {

        event.preventDefault();


        /* -----------------------------
           CHECK BOT TOKEN
        ----------------------------- */

        if (
            !BOT_TOKEN ||
            BOT_TOKEN.includes(
                "ใส่_BOT_TOKEN"
            )
        ) {

            showToast(
                "error",
                "ยังไม่ได้ตั้งค่า Bot Token",
                "กรุณาใส่ Bot Token ใหม่ใน script.js"
            );

            return;

        }


        /* -----------------------------
           CHECK GROUP
        ----------------------------- */

        if (
            CHAT_IDS.length === 0
        ) {

            showToast(
                "error",
                "ยังไม่มี Chat ID",
                "กรุณาใส่ Chat ID ของกลุ่มใน script.js"
            );

            return;

        }


        /* -----------------------------
           GET DATA
        ----------------------------- */

        const message =
            messageInput.value.trim();


        if (!message) {

            showToast(
                "error",
                "ยังไม่มีข้อความ",
                "กรุณาพิมพ์ข้อความประกาศ"
            );

            messageInput.focus();

            return;

        }


        /* -----------------------------
           TELEGRAM MESSAGE
        ----------------------------- */

        const telegramMessage =

`<b>📢 ประกาศจากประชาสัมพันธ์</b>

${escapeHTML(message)}`;


        /* -----------------------------
           BUTTON LOADING
        ----------------------------- */

        const originalButton =
            sendButton.innerHTML;

        sendButton.disabled =
            true;

        sendButton.innerHTML = `
            <span class="send-icon">
                ⏳
            </span>

            <span>
                กำลังส่ง ${CHAT_IDS.length} กลุ่ม...
            </span>
        `;


        try {

            /* -------------------------
               SEND
            ------------------------- */

            const result =
                await sendToAllGroups(
                    telegramMessage
                );


            /* -------------------------
               RESULT
            ------------------------- */

            if (
                result.failed === 0
            ) {

                showToast(
                    "success",
                    "ส่งประกาศสำเร็จ 🎉",
                    `ส่งครบ ${result.success} กลุ่ม`
                );

            }

            else {

                showToast(
                    "error",
                    "ส่งเสร็จแล้ว",
                    `สำเร็จ ${result.success} กลุ่ม • ไม่สำเร็จ ${result.failed} กลุ่ม`
                );

            }


            /* -------------------------
               CLEAR
            ------------------------- */

            if (
                result.success > 0
            ) {

                messageInput.value =
                    "";

                updatePreview();

                charCount.textContent =
                    "0 ตัวอักษร";

            }


            /* -------------------------
               LOG FAILED
            ------------------------- */

            if (
                result.failedGroups.length > 0
            ) {

                console.table(
                    result.failedGroups
                );

            }

        }

        catch (error) {

            console.error(error);

            showToast(
                "error",
                "เกิดข้อผิดพลาด",
                error.message
            );

        }


        /* -----------------------------
           RESET BUTTON
        ----------------------------- */

        sendButton.disabled =
            false;

        sendButton.innerHTML =
            originalButton;

    }
);


/* =====================================================
   TOAST
===================================================== */

let toastTimer;


function showToast(
    type,
    title,
    message
) {

    clearTimeout(
        toastTimer
    );


    toast.classList.remove(
        "error"
    );


    if (
        type === "error"
    ) {

        toast.classList.add(
            "error"
        );

        toastIcon.textContent =
            "!";
            
    }

    else {

        toastIcon.textContent =
            "✓";

    }


    toastTitle.textContent =
        title;

    toastMessage.textContent =
        message;


    toast.classList.add(
        "show"
    );


    toastTimer =
        setTimeout(
            () => {

                toast.classList.remove(
                    "show"
                );

            },
            5000
        );

}


/* =====================================================
   ENTER / CTRL + ENTER
===================================================== */

messageInput.addEventListener(
    "keydown",
    event => {

        /*
         * Ctrl + Enter
         * = ส่งประกาศ
         */

        if (
            event.ctrlKey &&
            event.key === "Enter"
        ) {

            form.requestSubmit();

        }

    }
);
