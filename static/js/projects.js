// ==========================================================================================
// projects.js
// ==========================================================================================
// プロジェクト一覧画面用 JavaScript
//
// 主な処理：
// 1. FastAPIの /api/projects からプロジェクト一覧を取得する
// 2. 取得したプロジェクトをカード形式で画面に表示する
// 3. 検索欄に入力されたキーワードでプロジェクト一覧を絞り込む
// ==========================================================================================


// ==========================================================================================
// 定数
// ==========================================================================================

// プロジェクト一覧を取得するAPI
const PROJECTS_API_URL = "/api/projects";

// プロジェクト登録画面のURL
const PROJECT_CREATE_PAGE_URL = "/project-create-page";


// ==========================================================================================
// グローバル変数
// ==========================================================================================

// APIから取得した全プロジェクトを保存する配列
// 検索時に毎回APIを呼ばず、この配列を使って絞り込む
let allProjects = [];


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
// HTMLエスケープ用関数
// ==========================================================================================

/**
 * HTMLとして解釈される特殊文字を無害化する関数。
 *
 * APIから取得した文字列をinnerHTMLで表示する場合、
 * そのまま入れるとHTMLタグとして解釈される可能性がある。
 *
 * @param {string|number|null} value - 表示したい値
 * @returns {string} HTMLエスケープ済み文字列
 */
function escapeHtml(value) {
    if (value === null || value === undefined) {
        return "";
    }

    return String(value)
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
 * API取得時のエラーチェックをまとめて管理できる。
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
// 新規プロジェクト登録ボタン生成
// ==========================================================================================

/**
 * 新規プロジェクト登録ボタンを作成する関数。
 *
 * @returns {HTMLAnchorElement} 新規プロジェクト登録ボタン
 */
function createProjectCreateButton() {
    const createButton = document.createElement("a");

    createButton.href = PROJECT_CREATE_PAGE_URL;
    createButton.id = "project-create-btn";

    createButton.innerHTML = `
        <div class="project-create-btn">
            <img
                class="project-create-btn-img"
                src="../static/images/new-project-btn.png"
                alt="新規プロジェクト登録ボタン"
            >

            <p class="project-create-msg">
                新規プロジェクトを登録
            </p>
        </div>
    `;

    return createButton;
}


// ==========================================================================================
// プロジェクトカード生成
// ==========================================================================================

/**
 * プロジェクト1件分のカードHTMLを作成する関数。
 *
 * @param {Object} project - プロジェクトデータ
 * @returns {HTMLElement} プロジェクトカード要素
 */
function createProjectCard(project) {
    const card = document.createElement("article");

    card.className = "project-card";

    const projectId = escapeHtml(project.project_id);
    const projectName = escapeHtml(project.project_name);
    const projectOverview = escapeHtml(project.project_overview);
    const updatedAt = formatDate(project.updated_at);

    card.innerHTML = `
        <a class="project-card-link" href="/projects/${projectId}/page">
            詳細を見る
        </a>

        <div class="project-card-inner">
            <h2 class="project-card-title">${projectName}</h2>

            <p class="project-card-overview">${projectOverview}</p>

            <p class="project-card-date">更新日：${updatedAt}</p>
        </div>
    `;

    return card;
}


// ==========================================================================================
// 検索結果なしメッセージ生成
// ==========================================================================================

/**
 * 検索結果が0件の場合に表示するメッセージ要素を作成する関数。
 *
 * @returns {HTMLParagraphElement} 検索結果なしメッセージ
 */
function createNoProjectMessage() {
    const noResultMessage = document.createElement("p");

    noResultMessage.className = "no-project-message";
    noResultMessage.textContent = "該当するプロジェクトがありません。";

    return noResultMessage;
}


// ==========================================================================================
// 検索結果件数表示
// ==========================================================================================

/**
 * 検索結果メッセージを更新する関数。
 *
 * @param {number} visibleCount - 現在表示している件数
 */
function updateSearchResultMessage(visibleCount) {
    const searchResultMessage = getElement("search-result-message");

    if (!searchResultMessage) {
        return;
    }

    searchResultMessage.textContent = `全${allProjects.length}件中${visibleCount}件を表示しています。`;
}


// ==========================================================================================
// プロジェクト一覧描画
// ==========================================================================================

/**
 * 指定されたプロジェクト配列を画面に表示する関数。
 *
 * @param {Array} projects - 画面に表示したいプロジェクトの配列
 */
function renderProjects(projects) {
    const projectList = getElement("project-list");

    if (!projectList) {
        return;
    }

    // 現在表示されている内容を一度削除する
    projectList.innerHTML = "";

    // 新規プロジェクト登録ボタンは常に先頭に表示する
    projectList.appendChild(createProjectCreateButton());

    // 検索結果件数を表示する
    updateSearchResultMessage(projects.length);

    // 表示対象が0件の場合
    if (projects.length === 0) {
        projectList.appendChild(createNoProjectMessage());
        return;
    }

    // プロジェクトカードを1件ずつ作成して追加する
    projects.forEach(project => {
        const projectCard = createProjectCard(project);
        projectList.appendChild(projectCard);
    });
}


// ==========================================================================================
// 検索処理
// ==========================================================================================

/**
 * プロジェクト名・概要にキーワードが含まれるか判定する関数。
 *
 * @param {Object} project - プロジェクトデータ
 * @param {string} keyword - 検索キーワード
 * @returns {boolean} キーワードに一致する場合はtrue
 */
function isProjectMatched(project, keyword) {
    const projectName = project.project_name
        ? project.project_name.toLowerCase()
        : "";

    const projectOverview = project.project_overview
        ? project.project_overview.toLowerCase()
        : "";

    return (
        projectName.includes(keyword) ||
        projectOverview.includes(keyword)
    );
}


/**
 * 検索欄に入力されたキーワードでプロジェクト一覧を絞り込む関数。
 */
function searchProjects() {
    const searchInput = getElement("project-search");

    if (!searchInput) {
        return;
    }

    const keyword = searchInput.value.trim().toLowerCase();

    // キーワードが空の場合は全件表示する
    if (keyword === "") {
        renderProjects(allProjects);
        return;
    }

    // キーワードに一致するプロジェクトだけを抽出する
    const filteredProjects = allProjects.filter(project => {
        return isProjectMatched(project, keyword);
    });

    renderProjects(filteredProjects);
}


// ==========================================================================================
// プロジェクト一覧取得
// ==========================================================================================

/**
 * FastAPIからプロジェクト一覧を取得し、画面に表示する関数。
 */
async function loadProjects() {
    const projectList = getElement("project-list");

    try {
        const projects = await fetchJson(PROJECTS_API_URL);

        // APIから配列以外が返ってきた場合に備える
        if (!Array.isArray(projects)) {
            throw new Error("プロジェクト一覧の形式が正しくありません。");
        }

        // 取得したプロジェクト一覧を保存する
        allProjects = projects;

        // 初期表示では全プロジェクトを表示する
        renderProjects(allProjects);

    } catch (error) {
        console.error("プロジェクト一覧取得エラー:", error);

        if (projectList) {
            projectList.innerHTML = "";
            projectList.appendChild(createProjectCreateButton());

            const errorMessage = document.createElement("p");
            errorMessage.className = "no-project-message";
            errorMessage.textContent = "プロジェクト一覧の取得に失敗しました。";

            projectList.appendChild(errorMessage);
        }

        updateSearchResultMessage(0);
    }
}


// ==========================================================================================
// イベント設定
// ==========================================================================================

/**
 * 検索欄の入力イベントを設定する関数。
 */
function setupSearchEvent() {
    const searchInput = getElement("project-search");

    if (!searchInput) {
        return;
    }

    // 入力されるたびに検索処理を実行する
    searchInput.addEventListener("input", searchProjects);
}


// ==========================================================================================
// 初期化処理
// ==========================================================================================

/**
 * プロジェクト一覧画面を初期化する関数。
 *
 * ページ読み込み後に必要な処理をまとめて実行する。
 */
function initializeProjectsPage() {
    setupSearchEvent();
    loadProjects();
}


// HTMLの読み込みが完了してから初期化処理を実行する
document.addEventListener("DOMContentLoaded", initializeProjectsPage);