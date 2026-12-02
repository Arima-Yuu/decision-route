// ==========================================================================================
// home.js
// ==========================================================================================
// ホーム画面用 JavaScript
//
// 主な処理：
// 1. ホーム画面の集計情報を取得して表示する
//    - 判断ログ件数
//    - 振り返り対象件数
//    - プロジェクト数
//
// 2. 直近の判断ログ3件を取得して表示する
//
// 3. スクロール時に要素をフェードイン表示する
// ==========================================================================================


// ==========================================================================================
// 定数
// ==========================================================================================

// ホーム集計情報を取得するAPI
const SUMMARY_API_URL = "/api/home/summary";

// 直近の判断ログを取得するAPI
const RECENT_LOGS_API_URL = "/api/home/recent-decision-logs";


// ==========================================================================================
// DOM取得用関数
// ==========================================================================================

/**
 * 指定したidのHTML要素を取得する関数。
 *
 * document.getElementByIdを毎回直接書くと長くなるため、
 * 短く使えるように関数化している。
 *
 * @param {string} id - 取得したいHTML要素のid
 * @returns {HTMLElement|null} 指定したidのHTML要素
 */
function getElement(id) {
    return document.getElementById(id);
}


// ==========================================================================================
// 日付表示用関数
// ==========================================================================================

/**
 * 日時文字列を「2026年5月18日」のような日本語の日付表記に変換する関数。
 *
 * APIから返ってくる日時は、
 * 例：「2026-05-18T14:18:24」
 * のような形式になっている。
 *
 * @param {string|null} dateTimeText - APIから取得した日時文字列
 * @returns {string} 画面に表示する日付文字列
 */
function formatDate(dateTimeText) {
    // 日時が未設定の場合
    if (!dateTimeText) {
        return "未設定";
    }

    const date = new Date(dateTimeText);

    // 不正な日付だった場合
    if (Number.isNaN(date.getTime())) {
        return "未設定";
    }

    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();

    return `${year}年${month}月${day}日`;
}


// ==========================================================================================
// 納得度表示用関数
// ==========================================================================================

/**
 * 納得度の数値を星表示に変換する関数。
 *
 * 例：
 * 5 → ★★★★★
 * 3 → ★★★☆☆
 * 未設定 → ☆☆☆☆☆
 *
 * @param {number|string|null} level - 納得度
 * @returns {string} 星で表した納得度
 */
function createStars(level) {
    const numberLevel = Number(level);

    // 1〜5以外の場合は未設定扱い
    if (!Number.isInteger(numberLevel) || numberLevel < 1 || numberLevel > 5) {
        return "☆☆☆☆☆";
    }

    const filledStars = "★".repeat(numberLevel);
    const emptyStars = "☆".repeat(5 - numberLevel);

    return filledStars + emptyStars;
}


// ==========================================================================================
// HTMLエスケープ用関数
// ==========================================================================================

/**
 * HTMLとして解釈される特殊文字を無害化する関数。
 *
 * APIから取得した文字列をinnerHTMLで表示する場合、
 * そのまま入れるとHTMLタグとして解釈される可能性がある。
 *
 * 例：
 * <script> → &lt;script&gt;
 *
 * @param {string|null} text - 表示したい文字列
 * @returns {string} HTMLエスケープ済み文字列
 */
function escapeHtml(text) {
    if (text === null || text === undefined) {
        return "";
    }

    return String(text)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}


// ==========================================================================================
// API通信共通関数
// ==========================================================================================

/**
 * APIからJSONデータを取得する関数。
 *
 * fetch処理を共通化することで、
 * 各処理で同じようなコードを何度も書かなくて済む。
 *
 * @param {string} url - 取得先APIのURL
 * @returns {Promise<any>} APIから取得したJSONデータ
 */
async function fetchJson(url) {
    const response = await fetch(url);

    // HTTPステータスが200番台以外の場合
    if (!response.ok) {
        throw new Error(`API取得に失敗しました。URL: ${url}`);
    }

    return response.json();
}


// ==========================================================================================
// ホーム集計情報の表示
// ==========================================================================================

/**
 * ホーム画面の集計情報を取得して表示する関数。
 *
 * 表示対象：
 * - 判断ログ件数
 * - 振り返り対象件数
 * - プロジェクト数
 */
async function loadHomeSummary() {
    const decisionLogCountElement = getElement("decision-log-count");
    const reviewTargetCountElement = getElement("review-target-count");
    const projectCountElement = getElement("project-count");

    try {
        const summary = await fetchJson(SUMMARY_API_URL);

        decisionLogCountElement.textContent = summary.decision_log_count;
        reviewTargetCountElement.textContent = summary.review_target_count;
        projectCountElement.textContent = summary.project_count;

    } catch (error) {
        console.error("ホーム集計情報取得エラー:", error);

        decisionLogCountElement.textContent = "取得失敗";
        reviewTargetCountElement.textContent = "取得失敗";
        projectCountElement.textContent = "取得失敗";
    }
}


// ==========================================================================================
// 直近の判断ログ表示
// ==========================================================================================

/**
 * 判断ログ1件分のHTMLを作成する関数。
 *
 * @param {Object} log - 判断ログデータ
 * @returns {string} table内に入れるtr要素のHTML文字列
 */
function createRecentLogRowHtml(log) {
    const decisionLogId = escapeHtml(log.decision_log_id);
    const decisionTitle = escapeHtml(log.decision_title);
    const projectName = escapeHtml(log.project_name || "未設定");
    const registeredAt = formatDate(log.registered_at);
    const stars = createStars(log.satisfaction_level);

    return `
        <tr>
            <td>
                <a href="/decision-logs/${decisionLogId}/page" class="recent-log-title">
                    ${decisionTitle}
                </a>
            </td>

            <td>
                <span class="project-label">${projectName}</span>
            </td>

            <td>${registeredAt}</td>

            <td class="satisfaction-stars">${stars}</td>
        </tr>
    `;
}


/**
 * 直近の判断ログ一覧テーブルを作成する関数。
 *
 * @param {Array} logs - 判断ログの配列
 * @returns {string} 判断ログテーブルのHTML文字列
 */
function createRecentLogsTableHtml(logs) {
    const rowsHtml = logs
        .map(log => createRecentLogRowHtml(log))
        .join("");

    return `
        <table class="recent-log-table">
            <thead>
                <tr>
                    <th>判断タイトル</th>
                    <th>プロジェクト</th>
                    <th>登録日</th>
                    <th>納得度</th>
                </tr>
            </thead>

            <tbody>
                ${rowsHtml}
            </tbody>
        </table>
    `;
}


/**
 * 直近の判断ログ3件を取得して表示する関数。
 */
async function loadRecentDecisionLogs() {
    const recentDecisionLogsElement = getElement("recent-decision-logs");

    try {
        const logs = await fetchJson(RECENT_LOGS_API_URL);

        // 判断ログが1件もない場合
        if (!Array.isArray(logs) || logs.length === 0) {
            recentDecisionLogsElement.innerHTML = "<p>判断ログはまだ登録されていません。</p>";
            return;
        }

        recentDecisionLogsElement.innerHTML = createRecentLogsTableHtml(logs);

    } catch (error) {
        console.error("直近判断ログ取得エラー:", error);

        recentDecisionLogsElement.innerHTML = "<p>直近の判断ログ取得に失敗しました。</p>";
    }
}


// ==========================================================================================
// スクロール時フェードイン
// ==========================================================================================

/**
 * スクロール時に対象要素をフェードイン表示する関数。
 *
 * .fade-in-target が画面内に入ると、
 * .is-visible を追加する。
 *
 * 実際のアニメーションはSCSS側で制御する。
 */
function setupFadeInAnimation() {
    const fadeInTargets = document.querySelectorAll(".fade-in-target");

    // 対象が存在しない場合は何もしない
    if (fadeInTargets.length === 0) {
        return;
    }

    const fadeInObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) {
                return;
            }

            entry.target.classList.add("is-visible");

            // 一度表示された要素は監視を終了する
            fadeInObserver.unobserve(entry.target);
        });
    }, {
        threshold: 0.2
    });

    fadeInTargets.forEach(target => {
        fadeInObserver.observe(target);
    });
}


// ==========================================================================================
// 初期化処理
// ==========================================================================================

/**
 * ホーム画面を初期化する関数。
 *
 * ページ読み込み後に必要な処理をまとめて実行する。
 */
function initializeHomePage() {
    loadHomeSummary();
    loadRecentDecisionLogs();
    setupFadeInAnimation();
}


// HTMLの読み込みが完了してから初期化処理を実行する
document.addEventListener("DOMContentLoaded", initializeHomePage);