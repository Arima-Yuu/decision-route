// ==========================================================================================
// 判断ログ詳細画面用 JavaScript タブ＋振り返り登録版
// ==========================================================================================
// このファイルでは、判断ログ詳細画面の処理を行う。
//
// 主な処理：
// 1. タブメニューの切り替え
// 2. 判断ログの基本情報・補足情報を取得して表示する
// 3. 判断ログに紐づくタグを取得して表示する
// 4. 判断ログの詳細情報・影響情報を取得して表示する
// 5. 判断ログの振り返り一覧を取得して表示する
// 6. 振り返りフォームから新しい振り返りを登録する
// ==========================================================================================


// ==========================================================================================
// 1. 汎用関数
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
// 未入力表示用の関数
// ------------------------------------------------------------
// null / undefined / 空文字の場合に「未入力」と表示する
function displayOrEmpty(value) {
    if (value === null || value === undefined || String(value).trim() === "") {
        return "未入力";
    }

    return String(value).trim();
}


// ------------------------------------------------------------
// 空文字をnullに変換する関数
// ------------------------------------------------------------
// POST送信時に空文字ではなくnullを送りたいときに使う
function emptyToNull(value) {
    const trimmedValue = value.trim();

    if (trimmedValue === "") {
        return null;
    }

    return trimmedValue;
}


// ==========================================================================================
// 2. HTML要素を取得する
// ==========================================================================================

// 画面上部のメッセージ表示エリア
const detailMessage = document.getElementById("detail-message");


// タブボタンをすべて取得する
const tabButtons = document.querySelectorAll(".tab-button");


// タブ内容パネルをすべて取得する
const tabPanels = document.querySelectorAll(".tab-panel");


// 振り返りフォームを取得する
const reviewForm = document.getElementById("review-form");


// 振り返り登録メッセージ表示エリアを取得する
const reviewFormMessage = document.getElementById("review-form-message");
const aiReviewDraftButton = document.getElementById("ai-review-draft-button");
const aiReviewDraftMessage = document.getElementById("ai-review-draft-message");
const aiWeaknessCheckButton = document.getElementById("ai-weakness-check-button");
const aiWeaknessCheckMessage = document.getElementById("ai-weakness-check-message");
const aiWeaknessCheckResult = document.getElementById("ai-weakness-check-result");

// ==========================================================================================
// 3. タブ切り替え処理
// ==========================================================================================

// タブボタンを1つずつ処理する
tabButtons.forEach(button => {

    // タブボタンがクリックされたときの処理
    button.addEventListener("click", () => {

        // 押されたボタンの data-tab の値を取得する
        // 例：basic-tab / supplement-tab / tags-tab
        const targetTabId = button.dataset.tab;

        // すべてのタブボタンからactiveを外す
        tabButtons.forEach(tabButton => {
            tabButton.classList.remove("active");
        });

        // 押されたボタンだけactiveにする
        button.classList.add("active");

        // すべてのタブパネルを非表示にする
        tabPanels.forEach(panel => {
            panel.hidden = true;
        });

        // 対象のタブパネルだけ表示する
        document.getElementById(targetTabId).hidden = false;
    });
});


// ==========================================================================================
// 4. 判断ログ基本情報・補足情報を取得して表示する
// ==========================================================================================

function loadDecisionLogBasicInfo() {
    // 判断ログ詳細APIのURLを作成する
    const apiUrl = `/api/decision-logs/${DECISION_LOG_ID}`;

    // FastAPIの判断ログ詳細APIにリクエストを送る
    fetch(apiUrl)

        // レスポンスをJSONに変換する
        .then(response => {

            // エラーの場合
            if (!response.ok) {
                throw new Error("判断ログ詳細の取得に失敗しました。");
            }

            // 成功している場合はJSONに変換する
            return response.json();
        })

        // 取得した判断ログ情報を画面に表示する
        .then(log => {

            // API側から「存在しません」メッセージが返ってきた場合
            if (log.message) {
                detailMessage.textContent = log.message;
                return;
            }

            // 読み込みメッセージを消す
            detailMessage.textContent = "";

            // プロジェクト名がnullの場合は「未設定」と表示する
            const projectName = log.project_name ? log.project_name : "未設定";

            // 納得度がnullの場合は「未設定」と表示する
            const satisfactionLevel = log.satisfaction_level
                ? "★".repeat(Number(log.satisfaction_level)) + "☆".repeat(5 - Number(log.satisfaction_level))
                : "未設定";

            // 登録日を日付表記に変換する
            const registeredAt = formatDate(log.registered_at);

            // ------------------------------------------------------------
            // 基本情報タブに表示する内容
            // ------------------------------------------------------------

            // 判断タイトルを表示する
            document.getElementById("decision-title").textContent = displayOrEmpty(log.decision_title);

            // 関連プロジェクト名を表示する
            document.getElementById("project-name").textContent = projectName;

            // 登録日を表示する
            document.getElementById("registered-at").textContent = registeredAt;

            // 何を決めたかを表示する
            document.getElementById("decision-content").textContent = displayOrEmpty(log.decision_content);

            // なぜそう決めたかを表示する
            document.getElementById("decision-reason").textContent = displayOrEmpty(log.decision_reason);

            // ------------------------------------------------------------
            // 補足タブに表示する内容
            // ------------------------------------------------------------

            // 何に迷ったかを表示する
            document.getElementById("hesitation-text").textContent = displayOrEmpty(log.hesitation_text);

            // 次に何をするかを表示する
            document.getElementById("next-action-text").textContent = displayOrEmpty(log.next_action_text);

            // 納得度を表示する
            document.getElementById("satisfaction-level").textContent = satisfactionLevel;
        })

        // エラー処理
        .catch(error => {
            console.error("判断ログ詳細取得エラー:", error);
            detailMessage.textContent = "判断ログ詳細の取得に失敗しました。";
        });
}


// ==========================================================================================
// 5. 判断ログに紐づくタグを取得して表示する
// ==========================================================================================

function loadDecisionLogTags() {
    // タグ表示エリアを取得する
    const tagArea = document.getElementById("decision-log-tags");

    // 読み込み中メッセージを表示する
    tagArea.innerHTML = "<p>タグを読み込み中...</p>";

    // 判断ログタグ取得APIのURLを作成する
    const apiUrl = `/api/decision-logs/${DECISION_LOG_ID}/tags`;

    // FastAPIのタグ取得APIにリクエストを送る
    fetch(apiUrl)

        // レスポンスをJSONに変換する
        .then(response => {

            // エラーの場合
            if (!response.ok) {
                throw new Error("タグの取得に失敗しました。");
            }

            // 成功している場合はJSONに変換する
            return response.json();
        })

        // タグ一覧を画面に表示する
        .then(tags => {

            // タグが0件の場合
            if (tags.length === 0) {
                tagArea.innerHTML = "<p>タグは登録されていません。</p>";
                document.getElementById("tag-free-note").textContent = "未入力";
                return;
            }

            // タグ表示エリアを空にする
            tagArea.innerHTML = "";

            // カテゴリごとにまとめるためのオブジェクト
            const categoryMap = {};

            // free_noteを保持する
            // t_decision_log_tags はタグごとにfree_noteを持つため、
            // ここでは最初に見つかったfree_noteを表示用として使う
            let freeNote = "";

            // タグを1件ずつカテゴリに分ける
            tags.forEach(tag => {

                // カテゴリ名を取得する
                const categoryName = tag.category_name || "未分類";

                // まだカテゴリがなければ作る
                if (!categoryMap[categoryName]) {
                    categoryMap[categoryName] = [];
                }

                // タグをカテゴリに追加する
                categoryMap[categoryName].push(tag);

                // free_noteが入っていれば保持する
                if (!freeNote && tag.free_note) {
                    freeNote = tag.free_note;
                }
            });

            // カテゴリごとにHTMLを作る
            Object.keys(categoryMap).forEach(categoryName => {

                // カテゴリsectionを作成する
                const categorySection = document.createElement("section");

                // CSS用クラス名を付ける
                categorySection.className = "tag-category";

                // カテゴリ見出しを作成する
                const categoryTitle = document.createElement("h4");

                // カテゴリ名を表示する
                categoryTitle.textContent = categoryName;

                // タグリストを作成する
                const tagList = document.createElement("ul");

                // タグを1件ずつliにする
                categoryMap[categoryName].forEach(tag => {
                    const tagItem = document.createElement("li");

                    // descriptionがある場合は説明も表示する
                    if (tag.description) {
                        tagItem.textContent = `${tag.tag_name}：${tag.description}`;
                    } else {
                        tagItem.textContent = tag.tag_name;
                    }

                    tagList.appendChild(tagItem);
                });

                // sectionに見出しとリストを追加する
                categorySection.appendChild(categoryTitle);
                categorySection.appendChild(tagList);

                // タグ表示エリアに追加する
                tagArea.appendChild(categorySection);
            });

            // タグ補足メモを表示する
            document.getElementById("tag-free-note").textContent = displayOrEmpty(freeNote);
        })

        // エラー処理
        .catch(error => {
            console.error("タグ取得エラー:", error);
            tagArea.innerHTML = "<p>タグの取得に失敗しました。</p>";
            document.getElementById("tag-free-note").textContent = "取得失敗";
        });
}


// ==========================================================================================
// 6. 詳細情報・影響情報を取得して表示する
// ==========================================================================================

function loadDecisionLogDetails() {
    // 判断ログ詳細情報APIのURLを作成する
    const apiUrl = `/api/decision-logs/${DECISION_LOG_ID}/details`;

    // FastAPIの詳細情報取得APIにリクエストを送る
    fetch(apiUrl)

        // レスポンスをJSONに変換する
        .then(response => {

            // エラーの場合
            if (!response.ok) {
                throw new Error("詳細情報の取得に失敗しました。");
            }

            // 成功している場合はJSONに変換する
            return response.json();
        })

        // 詳細情報・影響情報を画面に表示する
        .then(detail => {

            // まだ詳細情報が登録されていない場合
            if (detail.message) {
                document.getElementById("candidate-plan").textContent = "未入力";
                document.getElementById("rejection-reason-text").textContent = "未入力";
                document.getElementById("constraints-text").textContent = "未入力";
                document.getElementById("risks-text").textContent = "未入力";
                document.getElementById("impacted-scope-text").textContent = "未入力";
                document.getElementById("note-text").textContent = "未入力";
                return;
            }

            // ------------------------------------------------------------
            // 詳細情報タブに表示する内容
            // ------------------------------------------------------------

            // 却下した代替案を表示する
            document.getElementById("candidate-plan").textContent = displayOrEmpty(detail.candidate_plan);

            // 却下理由を表示する
            document.getElementById("rejection-reason-text").textContent = displayOrEmpty(detail.rejection_reason_text);

            // 制約を表示する
            document.getElementById("constraints-text").textContent = displayOrEmpty(detail.constraints_text);

            // ------------------------------------------------------------
            // 影響タブに表示する内容
            // ------------------------------------------------------------

            // リスクを表示する
            document.getElementById("risks-text").textContent = displayOrEmpty(detail.risks_text);

            // 影響対象を表示する
            document.getElementById("impacted-scope-text").textContent = displayOrEmpty(detail.impacted_scope_text);

            // 補足メモを表示する
            document.getElementById("note-text").textContent = displayOrEmpty(detail.note_text);
        })

        // エラー処理
        .catch(error => {
            console.error("詳細情報取得エラー:", error);

            document.getElementById("candidate-plan").textContent = "取得失敗";
            document.getElementById("rejection-reason-text").textContent = "取得失敗";
            document.getElementById("constraints-text").textContent = "取得失敗";
            document.getElementById("risks-text").textContent = "取得失敗";
            document.getElementById("impacted-scope-text").textContent = "取得失敗";
            document.getElementById("note-text").textContent = "取得失敗";
        });
}


// ==========================================================================================
// 7. 振り返り一覧を取得して表示する
// ==========================================================================================

function loadFutureReviews() {
    // 振り返り一覧を表示する場所を取得する
    const reviewList = document.getElementById("review-list");

    // 読み込み中メッセージを表示する
    reviewList.innerHTML = "<p>振り返りを読み込み中...</p>";

    // 振り返り一覧取得APIのURLを作成する
    const apiUrl = `/api/decision-logs/${DECISION_LOG_ID}/reviews`;

    // FastAPIの振り返り取得APIにリクエストを送る
    fetch(apiUrl)

        // レスポンスをJSONに変換する
        .then(response => {

            // エラーの場合
            if (!response.ok) {
                throw new Error("振り返りの取得に失敗しました。");
            }

            // 成功している場合はJSONに変換する
            return response.json();
        })

        // 取得した振り返り一覧を表示する
        .then(reviews => {

            // 振り返り一覧を空にする
            reviewList.innerHTML = "";

            // 振り返りが0件の場合
            if (reviews.length === 0) {
                reviewList.innerHTML = "<p>振り返りはまだ登録されていません。</p>";
                return;
            }

            // 振り返りを1件ずつ表示する
            reviews.forEach(review => {

                // 1件分のarticleを作成する
                const reviewItem = document.createElement("article");

                // CSS用クラス名を付ける
                reviewItem.className = "review-item";

                // 振り返り日を日付表記にする
                const reviewedAt = formatDate(review.reviewed_at);

                // 振り返り1件分のHTMLを作成する
                reviewItem.innerHTML = `
                    <h5>振り返り日：${reviewedAt}</h5>

                    <dl class="review-info">
                        <dt>判断結果</dt>
                        <dd>${displayOrEmpty(review.result_text)}</dd>

                        <dt>想定外</dt>
                        <dd>${displayOrEmpty(review.unexpected_text)}</dd>

                        <dt>学び</dt>
                        <dd>${displayOrEmpty(review.learning_text)}</dd>

                        <dt>次回改善</dt>
                        <dd>${displayOrEmpty(review.next_improvement_text)}</dd>
                    </dl>
                `;

                // 振り返り一覧に追加する
                reviewList.appendChild(reviewItem);
            });
        })

        // エラー処理
        .catch(error => {
            console.error("振り返り取得エラー:", error);
            reviewList.innerHTML = "<p>振り返りの取得に失敗しました。</p>";
        });
}
// ==========================================================================================
// 8. AI判断弱点チェック処理
// ==========================================================================================

if (aiWeaknessCheckButton) {
    aiWeaknessCheckButton.addEventListener("click", () => {
        checkDecisionWeakness();
    });
}


function checkDecisionWeakness() {
    aiWeaknessCheckButton.disabled = true;
    aiWeaknessCheckMessage.textContent = "AIが判断ログをチェックしています...";

    if (aiWeaknessCheckResult) {
        aiWeaknessCheckResult.hidden = true;
        aiWeaknessCheckResult.innerHTML = "";
    }

    const apiUrl = `/api/decision-logs/${DECISION_LOG_ID}/ai-weakness-check`;

    fetch(apiUrl, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        }
    })

        .then(response => {
            return response.json().then(data => {
                if (!response.ok) {
                    throw new Error(data.detail || "AI判断チェックに失敗しました。");
                }

                return data;
            });
        })

        .then(checkResult => {
            renderWeaknessCheckResult(checkResult);
            aiWeaknessCheckMessage.textContent = "AI判断チェックが完了しました。";
        })

        .catch(error => {
            console.error("AI判断弱点チェックエラー:", error);
            aiWeaknessCheckMessage.textContent = error.message;
        })

        .finally(() => {
            aiWeaknessCheckButton.disabled = false;
        });
}


function renderWeaknessCheckResult(checkResult) {
    if (!aiWeaknessCheckResult) {
        return;
    }

    const levelLabelMap = {
        good: "良好",
        caution: "注意",
        improve: "要改善"
    };

    const levelLabel = levelLabelMap[checkResult.check_level] || "注意";
    const score = checkResult.score || 3;

    aiWeaknessCheckResult.hidden = false;

    aiWeaknessCheckResult.innerHTML = "";

    const summaryCard = document.createElement("section");
    summaryCard.className = `weakness-summary-card weakness-level-${checkResult.check_level || "caution"}`;

    summaryCard.innerHTML = `
        <div class="weakness-score-area">
            <span class="weakness-level-label">${levelLabel}</span>
            <span class="weakness-score">${score}/5</span>
        </div>

        <p>${escapeHtmlForWeaknessCheck(checkResult.summary || "チェック結果を表示しました。")}</p>
    `;

    aiWeaknessCheckResult.appendChild(summaryCard);

    aiWeaknessCheckResult.appendChild(
        createWeaknessBlock("良い点", checkResult.good_points)
    );

    aiWeaknessCheckResult.appendChild(
        createWeaknessBlock("弱点", checkResult.weak_points)
    );

    aiWeaknessCheckResult.appendChild(
        createWeaknessBlock("不足している情報", checkResult.missing_points)
    );

    aiWeaknessCheckResult.appendChild(
        createWeaknessBlock("改善案", checkResult.improvement_advice)
    );
}


function createWeaknessBlock(title, items) {
    const section = document.createElement("section");
    section.className = "weakness-result-block";

    const heading = document.createElement("h5");
    heading.textContent = title;

    const list = document.createElement("ul");

    const safeItems = Array.isArray(items) && items.length > 0
        ? items
        : ["特に大きな指摘はありません。"];

    safeItems.forEach(item => {
        const listItem = document.createElement("li");
        listItem.textContent = item;
        list.appendChild(listItem);
    });

    section.appendChild(heading);
    section.appendChild(list);

    return section;
}


function escapeHtmlForWeaknessCheck(value) {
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
// 9. AI振り返り候補生成処理
// ==========================================================================================

if (aiReviewDraftButton) {
    console.log("AI振り返り候補ボタンを検出しました。");

    aiReviewDraftButton.addEventListener("click", () => {
        console.log("AI振り返り候補ボタンが押されました。");
        createAIReviewDraft();
    });
} else {
    console.warn("AI振り返り候補ボタンが見つかりません。");
}


function createAIReviewDraft() {
    aiReviewDraftButton.disabled = true;
    aiReviewDraftMessage.textContent = "AIが振り返り候補を作成中...";

    const apiUrl = `/api/decision-logs/${DECISION_LOG_ID}/ai-review-draft`;

    fetch(apiUrl, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        }
    })

        .then(response => {
            return response.json().then(data => {
                if (!response.ok) {
                    throw new Error(data.detail || "AI振り返り候補の生成に失敗しました。");
                }

                return data;
            });
        })

        .then(draft => {
            document.getElementById("review-result-text").value = draft.result_text || "";
            document.getElementById("review-unexpected-text").value = draft.unexpected_text || "";
            document.getElementById("review-learning-text").value = draft.learning_text || "";
            document.getElementById("review-next-improvement-text").value = draft.next_improvement_text || "";

            aiReviewDraftMessage.textContent = "候補を入力しました。内容を確認して登録してください。";
        })

        .catch(error => {
            console.error("AI振り返り候補生成エラー:", error);
            aiReviewDraftMessage.textContent = error.message;
        })

        .finally(() => {
            aiReviewDraftButton.disabled = false;
        });
}
// ==========================================================================================
// 10. 振り返り登録処理
// ==========================================================================================

// 振り返りフォームが送信されたとき
reviewForm.addEventListener("submit", event => {

    // 通常のフォーム送信を止める
    event.preventDefault();

    // 入力値を取得する
    const resultText = document.getElementById("review-result-text").value;
    const unexpectedText = document.getElementById("review-unexpected-text").value;
    const learningText = document.getElementById("review-learning-text").value;
    const nextImprovementText = document.getElementById("review-next-improvement-text").value;

    // すべて空の場合は登録しない
    if (
        resultText.trim() === "" &&
        unexpectedText.trim() === "" &&
        learningText.trim() === "" &&
        nextImprovementText.trim() === ""
    ) {
        reviewFormMessage.textContent = "少なくとも1つは入力してください。";
        return;
    }

    // 登録中メッセージを表示する
    reviewFormMessage.textContent = "振り返りを登録中...";

    // 送信するデータを作成する
    const reviewData = {
        result_text: emptyToNull(resultText),
        unexpected_text: emptyToNull(unexpectedText),
        learning_text: emptyToNull(learningText),
        next_improvement_text: emptyToNull(nextImprovementText)
    };

    // 振り返り登録APIのURLを作成する
    const apiUrl = `/api/decision-logs/${DECISION_LOG_ID}/reviews`;

    // FastAPIの振り返り登録APIにPOST送信する
    fetch(apiUrl, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(reviewData)
    })

        // レスポンスをJSONに変換する
        .then(response => {

            // エラーの場合
            if (!response.ok) {
                throw new Error("振り返り登録に失敗しました。");
            }

            // 成功している場合はJSONに変換する
            return response.json();
        })

        // 登録成功時の処理
        .then(data => {

            // 完了メッセージを表示する
            reviewFormMessage.textContent = "振り返りを登録しました。";

            // フォームを空にする
            reviewForm.reset();

            // 振り返り一覧を再読み込みする
            loadFutureReviews();
        })

        // エラー処理
        .catch(error => {
            console.error("振り返り登録エラー:", error);
            reviewFormMessage.textContent = "振り返り登録に失敗しました。入力内容やAPIの状態を確認してください。";
        });
});


// ==========================================================================================
// 11. 初期表示処理
// ==========================================================================================

// 判断ログの基本情報・補足情報を読み込む
loadDecisionLogBasicInfo();


// タグ情報を読み込む
loadDecisionLogTags();


// 詳細情報・影響情報を読み込む
loadDecisionLogDetails();


// 振り返り一覧を読み込む
loadFutureReviews();