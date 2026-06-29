const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

/* ── Tabs ──────────────────────────────────────────────── */
$$(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
        $$(".tab").forEach((t) => t.classList.remove("active"));
        $$(".tab-content").forEach((c) => c.classList.remove("active"));
        tab.classList.add("active");
        $(`#tab-${tab.dataset.tab}`).classList.add("active");
    });
});

/* ── Theme Toggle ──────────────────────────────────────── */
const savedTheme = localStorage.getItem("smsb-theme") || "dark";
document.documentElement.setAttribute("data-theme", savedTheme);

$("#btn-theme").addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("smsb-theme", next);
});

/* ── Language Toggle ───────────────────────────────────── */
$("#btn-lang").addEventListener("click", () => {
    const next = currentLang === "en" ? "fa" : "en";
    applyLang(next);
});

/* ── Connection Check ──────────────────────────────────── */
async function checkConnection() {
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3000);
        const res = await fetch("/api/health", { signal: controller.signal });
        clearTimeout(timer);
        if (res.ok) {
            updateConnStatus(true);
            loadServiceCount();
            return true;
        }
    } catch {}
    updateConnStatus(false);
    return false;
}

async function loadServiceCount() {
    try {
        const res = await fetch("/api/services");
        const data = await res.json();
        const el = $("#service-count");
        if (el && data.count) {
            el.textContent = `${data.count} ${currentLang === "fa" ? "سرویس تایید شده" : "verified service endpoints"}`;
        }
    } catch {}
}

checkConnection();
setInterval(checkConnection, 10000);

/* ── Helpers ───────────────────────────────────────────── */
function getActiveTab() {
    return $(".tab.active").dataset.tab;
}

function getParams() {
    const tab = getActiveTab();
    const isSimple = tab === "simple";

    const numbersStr = $(isSimple ? "#simple-numbers" : "#adv-numbers").value.trim();
    const numbers = numbersStr.split(/\s+/).filter(Boolean);

    return {
        numbers,
        rounds: parseInt($(isSimple ? "#simple-rounds" : "#adv-rounds").value) || 1,
        threads: parseInt($(isSimple ? "#simple-threads" : "#adv-threads").value) || 10,
        timeout: isSimple ? 5 : (parseInt($("#adv-timeout").value) || 5),
        delay: isSimple ? 0.05 : (parseFloat($("#adv-delay").value) || 0.05),
        pause: isSimple ? 1.0 : (parseFloat($("#adv-pause").value) || 1.0),
    };
}

function logLine(text, cls = "") {
    const el = $("#log-output");
    const span = document.createElement("span");
    span.className = `log-line ${cls}`;
    span.textContent = text;
    el.appendChild(span);
    el.scrollTop = el.scrollHeight;
}

function updateStats(sent, success, failed) {
    $("#stat-sent").textContent = sent;
    $("#stat-success").textContent = success;
    $("#stat-failed").textContent = failed;
    $("#stat-rate").textContent = sent > 0 ? `${((success / sent) * 100).toFixed(1)}%` : "0%";
}

let liveStats = { sent: 0, success: 0, failed: 0 };

/* ── Start Button ──────────────────────────────────────── */
$("#btn-start").addEventListener("click", async () => {
    const params = getParams();
    if (params.numbers.length === 0) {
        alert(I18N[currentLang].alert_no_numbers);
        return;
    }

    // Check connection first
    const connected = await checkConnection();
    if (!connected) {
        const panel = $("#results-panel");
        panel.classList.remove("hidden");
        $("#log-output").innerHTML = "";
        logLine(I18N[currentLang].error_connection + " " + I18N[currentLang].disconnected, "fail");
        logLine(I18N[currentLang].server_down_msg + " python backend/server.py " + I18N[currentLang].server_down_msg2, "dim");
        return;
    }

    const btnStart = $("#btn-start");
    const btnStop = $("#btn-stop");
    btnStart.classList.add("hidden");
    btnStop.classList.remove("hidden");

    const panel = $("#results-panel");
    panel.classList.remove("hidden");
    $("#number-results").classList.add("hidden");
    $("#number-results").innerHTML = "";
    $("#log-output").innerHTML = "";
    updateStats(0, 0, 0);
    liveStats = { sent: 0, success: 0, failed: 0 };

    const statusEl = $("#job-status");
    statusEl.textContent = I18N[currentLang].status_running;
    statusEl.classList.remove("done");

    const lang = currentLang;
    logLine(`${I18N[lang].status_running.replace("...", "").trim()} ${params.numbers.length} ${lang === "fa" ? "شماره" : "number(s)"}`, "info");
    logLine(`Rounds: ${params.rounds} | Threads: ${params.threads} | Timeout: ${params.timeout}s`, "dim");
    logLine("\u2500".repeat(50), "dim");

    try {
        const res = await fetch("/api/start", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(params),
        });
        const data = await res.json();
        if (data.error) {
            alert(data.error);
            resetUI();
            return;
        }
        streamResults(data.job_id);
    } catch (err) {
        logLine(`${I18N[currentLang].error_connection} ${err.message}`, "fail");
        logLine(`${I18N[currentLang].server_down_msg} python backend/server.py`, "dim");
        resetUI();
    }
});

/* ── Stop Button ───────────────────────────────────────── */
let currentEventSource = null;

$("#btn-stop").addEventListener("click", () => {
    if (currentEventSource) {
        currentEventSource.close();
        currentEventSource = null;
    }
    logLine("\n" + I18N[currentLang].stopped, "fail");
    resetUI();
});

/* ── SSE Stream ────────────────────────────────────────── */
function streamResults(jobId) {
    const es = new EventSource(`/api/stream/${jobId}`);
    currentEventSource = es;

    es.onmessage = (evt) => {
        const msg = JSON.parse(evt.data);

        if (msg.type === "log") {
            const trimmed = msg.text.trim();
            if (!trimmed) return;

            if (trimmed.startsWith("[+]")) {
                logLine(trimmed, "success");
                liveStats.sent++;
                liveStats.success++;
            } else if (trimmed.startsWith("[-]")) {
                logLine(trimmed, "fail");
                liveStats.sent++;
                liveStats.failed++;
            } else if (trimmed.startsWith("---") || trimmed.startsWith("Round") || trimmed.startsWith(">>>")) {
                logLine(trimmed, "info");
            } else if (/^[=\u2550\u2500\u2550]/.test(trimmed)) {
                logLine(trimmed, "dim");
            } else if (trimmed.startsWith("  Total") || trimmed.startsWith("  Success") || trimmed.startsWith("  Failed")) {
                logLine(trimmed, "info");
            } else {
                logLine(trimmed);
            }
            updateStats(liveStats.sent, liveStats.success, liveStats.failed);

        } else if (msg.type === "done") {
            es.close();
            currentEventSource = null;

            const statusEl = $("#job-status");
            statusEl.textContent = I18N[currentLang].status_completed;
            statusEl.classList.add("done");

            if (msg.results && msg.results.length > 0) {
                const L = I18N[currentLang];
                logLine("\n" + "\u2550".repeat(50), "dim");
                logLine(L.final_summary, "info");
                logLine("\u2550".repeat(50), "dim");

                let grandSent = 0, grandOk = 0, grandFail = 0;
                const container = $("#number-results");
                container.innerHTML = "";
                container.classList.remove("hidden");

                msg.results.forEach((r) => {
                    logLine(`  ${r.number.padStart(15)}  |  Sent: ${r.sent}, OK: ${r.success}, Fail: ${r.failed}`);
                    grandSent += r.sent;
                    grandOk += r.success;
                    grandFail += r.failed;

                    const rate = r.sent > 0 ? ((r.success / r.sent) * 100).toFixed(1) : "0";
                    const card = document.createElement("div");
                    card.className = "number-result-card";
                    card.innerHTML = `
                        <span class="number">${r.number}</span>
                        <div class="result-meta">
                            <span class="ok">OK: ${r.success}</span>
                            <span class="fail">Fail: ${r.failed}</span>
                            <span class="rate">${rate}%</span>
                        </div>`;
                    container.appendChild(card);
                });

                logLine("\u2500".repeat(50), "dim");
                logLine(`  ${L.total.padStart(15)}  |  Sent: ${grandSent}, OK: ${grandOk}, Fail: ${grandFail}`);
                if (grandSent > 0) {
                    logLine(`  ${"".padStart(15)}  |  ${L.success_rate}: ${((grandOk / grandSent) * 100).toFixed(1)}%`);
                }
                logLine("\u2550".repeat(50), "dim");

                updateStats(grandSent, grandOk, grandFail);
            }

            resetUI();
        }
    };

    es.onerror = () => {
        es.close();
        currentEventSource = null;
        logLine(I18N[currentLang].error_lost, "fail");
        resetUI();
    };
}

/* ── Reset UI ──────────────────────────────────────────── */
function resetUI() {
    $("#btn-start").classList.remove("hidden");
    $("#btn-stop").classList.add("hidden");
}
