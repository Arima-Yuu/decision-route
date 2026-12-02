// ==========================================================================================
// 判断ログ一覧画面用 JavaScript
// ==========================================================================================
// このファイルでは、判断ログ一覧画面の処理を行う。
//
// 主な処理：
// 1. FastAPIの /api/decision-logs から判断ログ一覧を取得する
// 2. 取得した判断ログを画面に表示する
// 3. 検索欄に入力されたキーワードで表示を絞り込む
// ==========================================================================================


// ==========================================================================================
// 1. 日付表示用の関数
// ==========================================================================================

// ------------------------------------------------------------
// 日時を「2026年5月18日」のような日付表記に変換する関数
// ------------------------------------------------------------
function formatDate(dateTimeText) {
    // 日時が入っていない場合は「未設定」と表示する
    if (!dateTimeText) {
        return "未設定";
    }

    // "2026-05-18T14:18:24" のような文字列をDate型に変換する
    const date = new Date(dateTimeText);

    // 年を取得する
    const year = date.getFullYear();

    // 月を取得する
    // getMonth() は0から始まるので、+1する
    const month = date.getMonth() + 1;

    // 日を取得する
    const day = date.getDate();

    // 表示用の日付文字列を返す
    return `${year}年${month}月${day}日`;
}

// ------------------------------------------------------------
// 納得度を星表示に変換する関数
// ------------------------------------------------------------
function createStars(level) {
    // 数値に変換する
    const numberLevel = Number(level);

    // 納得度が未設定の場合
    if (!numberLevel) {
        return "☆☆☆☆☆";
    }

    // 選択された数だけ★、残りを☆にする
    return "★".repeat(numberLevel) + "☆".repeat(5 - numberLevel);
}

// ==========================================================================================
// 2. 判断ログ一覧データを保存する変数
// ==========================================================================================

// APIから取得した判断ログ一覧を保存しておく配列
// 検索するたびにAPIを呼ぶのではなく、この配列を使って絞り込む
let allDecisionLogs = [];


// ==========================================================================================
// 3. 判断ログ一覧を画面に表示する関数
// ==========================================================================================

// ------------------------------------------------------------
// 指定された判断ログ配列を画面に表示する関数
// ------------------------------------------------------------
// decisionLogs: 画面に表示したい判断ログの配列
function renderDecisionLogs(decisionLogs) {
    // HTML内の id="decision-log-list" の要素を取得する
    const decisionLogList = document.getElementById("decision-log-list");

    // 検索結果メッセージを表示する要素を取得する
    const searchResultMessage = document.getElementById("search-result-message");

    // 一度、現在表示されている判断ログ一覧を空にする
    decisionLogList.innerHTML = "";

    // 表示対象の判断ログが0件だった場合
    if (decisionLogs.length === 0) {
        // 判断ログ一覧エリアにメッセージを表示する
        decisionLogList.innerHTML = "<p>該当する判断ログがありません。</p>";

        // 検索結果メッセージを表示する
        searchResultMessage.textContent = `全${allDecisionLogs.length}件中0件を表示しています。`;

        // ここで処理を終了する
        return;
    }

    // 検索結果メッセージを表示する
    searchResultMessage.textContent = `全${allDecisionLogs.length}件中${decisionLogs.length}件を表示しています。`;

    // 判断ログを1件ずつ取り出して表示する
    decisionLogs.forEach(log => {
        // article要素を新しく作成する
        // 1件分の判断ログカードとして使う
        const card = document.createElement("article");

        // CSSでデザインを当てるときに使うクラス名
        card.className = "decision-log-card";

        // project_name が null の場合に備えて表示内容を調整する
        const projectName = log.project_name ? log.project_name : "未設定";

        // 納得度を星表示に変換する
        const stars = createStars(log.satisfaction_level);

        // 登録日を日付表記に変換する
        const registeredAt = formatDate(log.registered_at);

        // 判断ログカードのHTMLを作成する
        card.innerHTML = `
            <!-- 判断ログ詳細画面へのリンク -->
            <a href="/decision-logs/${log.decision_log_id}/page" class="decision-log-page-link-btn">
                詳細を見る
            </a>
            
            <div class="log-list-inner">

                <h2>${log.decision_title}</h2>

                <dl class="log-info">

                    <dt>何を決めたか</dt>
                    <dd>${log.decision_content}</dd>

                    <dt>なぜそう決めたか</dt>
                    <dd>${log.decision_reason}</dd>

                    <dt>何に迷ったか</dt>
                    <dd>${log.hesitation_text || "未入力"}</dd>

                    <dt>次に何をするか</dt>
                    <dd>${log.next_action_text || "未入力"}</dd>

                    <dt>納得度</dt>
                    <dd class="satisfaction-stars">${stars}</dd>

                    <dt>関連プロジェクト</dt>
                    <dd>${projectName}</dd>
                </dl>

                <p class="date">登録日：${registeredAt}</p>
            </div>
        `;

        // 作成した判断ログカードを画面に追加する
        decisionLogList.appendChild(card);

    });
}


// ==========================================================================================
// 4. 検索処理
// ==========================================================================================

// ------------------------------------------------------------
// 入力されたキーワードで判断ログ一覧を絞り込む関数
// ------------------------------------------------------------
function searchDecisionLogs() {
    // 検索入力欄を取得する
    const searchInput = document.getElementById("decision-log-search");

    // 入力されたキーワードを取得する
    // trim() で前後の空白を取り除く
    // toLowerCase() で英字の大文字・小文字の差をなくす
    const keyword = searchInput.value.trim().toLowerCase();

    // キーワードが空の場合は、全件表示する
    if (keyword === "") {
        renderDecisionLogs(allDecisionLogs);
        return;
    }

    // 判断タイトル・内容・理由・迷い・次行動・プロジェクト名のどれかに
    // キーワードが含まれる判断ログだけを残す
    const filteredLogs = allDecisionLogs.filter(log => {
        // 判断タイトル
        const title = log.decision_title ? log.decision_title.toLowerCase() : "";

        // 何を決めたか
        const content = log.decision_content ? log.decision_content.toLowerCase() : "";

        // なぜそう決めたか
        const reason = log.decision_reason ? log.decision_reason.toLowerCase() : "";

        // 何に迷ったか
        const hesitation = log.hesitation_text ? log.hesitation_text.toLowerCase() : "";

        // 次に何をするか
        const nextAction = log.next_action_text ? log.next_action_text.toLowerCase() : "";

        // プロジェクト名
        const projectName = log.project_name ? log.project_name.toLowerCase() : "";

        // どれか1つでもキーワードを含んでいれば表示対象にする
        return (
            title.includes(keyword) ||
            content.includes(keyword) ||
            reason.includes(keyword) ||
            hesitation.includes(keyword) ||
            nextAction.includes(keyword) ||
            projectName.includes(keyword)
        );
    });

    // 絞り込んだ判断ログ一覧を画面に表示する
    renderDecisionLogs(filteredLogs);
}


// ==========================================================================================
// 5. FastAPIから判断ログ一覧を取得する
// ==========================================================================================

// FastAPIの /api/decision-logs にリクエストを送る
// このAPIは、MySQLの t_decision_logs テーブルから判断ログ一覧を取得して返す
fetch("/api/decision-logs")

    // FastAPIから返ってきたレスポンスをJSON形式に変換する
    .then(response => response.json())

    // JSONに変換された判断ログ一覧データを受け取る
    .then(decisionLogs => {
        // 取得した判断ログ一覧を allDecisionLogs に保存する
        allDecisionLogs = decisionLogs;

        // 最初は全判断ログを表示する
        renderDecisionLogs(allDecisionLogs);

        // 検索入力欄を取得する
        const searchInput = document.getElementById("decision-log-search");

        // 検索クリアボタンを取得する
        const searchClearButton = document.getElementById("search-clear-button");
        
        // 検索欄に文字が入力されるたびに検索処理を実行する
        searchInput.addEventListener("input", searchDecisionLogs);

        // クリアボタンが押されたら検索欄を空にして全件表示する
        if (searchClearButton) {
            searchClearButton.addEventListener("click", () => {
                searchInput.value = "";
                renderDecisionLogs(allDecisionLogs);
                searchInput.focus();
            });
        }

    })


    // fetchやJSON変換、画面表示の途中でエラーが起きた場合の処理
    .catch(error => {
        // 開発者ツールのコンソールにエラー内容を表示する
        console.error("判断ログ取得エラー:", error);

        // HTML内にある id="decision-log-list" の要素を取得する
        const decisionLogList = document.getElementById("decision-log-list");

        // 画面上にエラーメッセージを表示する
        decisionLogList.innerHTML = "<p>判断ログ一覧の取得に失敗しました。</p>";
    });