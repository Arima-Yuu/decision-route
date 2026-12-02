// ==========================================================================================
// 判断ログ登録画面用 JavaScript 6STEP版
// ==========================================================================================
// このファイルでは、判断ログ登録画面の処理を行う。
//
// 主な処理：
// 1. プロジェクト一覧を取得して、selectタグに表示する
// 2. タグ一覧を取得して、カテゴリごとに表示する
// 3. ステップ式フォームを制御する
// 4. Step1の必須項目をチェックする
// 5. 納得度を★で選択できるようにする
// 6. タグを複数選択できるようにする
// 7. 確認画面に入力内容を表示する
// 8. FastAPIへ判断ログ本体・タグ・詳細情報を順番に登録する
// 9. 登録成功後、ホーム画面へ戻る
// ==========================================================================================


// ==========================================================================================
// 1. ステップ管理用の変数
// ==========================================================================================

// 現在のステップ番号を保存する
// 1: 基本情報
// 2: 補足
// 3: タグ
// 4: 詳細情報
// 5: 影響
// 6: 確認
let currentStep = 1;


// 選択されたタグIDを保存する配列
// 例：[1, 4, 9]
let selectedTagIds = [];


// 選択されたタグ名を保存する配列
// 確認画面に表示するために使う
let selectedTagNames = [];


// ==========================================================================================
// 2. HTML要素を取得する
// ==========================================================================================

// 判断ログ登録フォームを取得する
const decisionLogForm = document.getElementById("decision-log-form");


// 各ステップのsection要素を取得する
const step1 = document.getElementById("step-1");
const step2 = document.getElementById("step-2");
const step3 = document.getElementById("step-3");
const step4 = document.getElementById("step-4");
const step5 = document.getElementById("step-5");
const step6 = document.getElementById("step-6");


// ステップ表示ラベルを取得する
const stepLabel1 = document.getElementById("step-label-1");
const stepLabel2 = document.getElementById("step-label-2");
const stepLabel3 = document.getElementById("step-label-3");
const stepLabel4 = document.getElementById("step-label-4");
const stepLabel5 = document.getElementById("step-label-5");
const stepLabel6 = document.getElementById("step-label-6");


// 操作ボタンを取得する
const prevButton = document.getElementById("prev-button");
const skipButton = document.getElementById("skip-button");
const nextButton = document.getElementById("next-button");
const submitButton = document.getElementById("submit-button");


// メッセージ表示エリアを取得する
const formMessage = document.getElementById("form-message");


// 納得度のhidden inputを取得する
const satisfactionLevelInput = document.getElementById("satisfaction-level");


// 納得度の表示ラベルを取得する
const satisfactionLabel = document.getElementById("satisfaction-label");


// 星ボタンをすべて取得する
const starButtons = document.querySelectorAll(".star-button");


// ==========================================================================================
// 3. 汎用関数
// ==========================================================================================

// ------------------------------------------------------------
// 空文字をnullに変換する関数
// ------------------------------------------------------------
// DBに保存するとき、空文字 "" ではなく null にしたい項目で使う
function emptyToNull(value) {
    // 前後の空白を除いた値を取得する
    const trimmedValue = value.trim();

    // 空ならnullを返す
    if (trimmedValue === "") {
        return null;
    }

    // 空でなければそのまま返す
    return trimmedValue;
}


// ------------------------------------------------------------
// 未入力表示用の関数
// ------------------------------------------------------------
// 確認画面で空欄を「未入力」と表示するために使う
function displayOrEmpty(value) {
    // valueがない、または空文字の場合
    if (!value || value.trim() === "") {
        return "未入力";
    }

    // 入力がある場合はその値を返す
    return value.trim();
}


// ------------------------------------------------------------
// すべてのステップを配列として扱うための関数
// ------------------------------------------------------------
function getStepElements() {
    return [step1, step2, step3, step4, step5, step6];
}


// ------------------------------------------------------------
// すべてのステップラベルを配列として扱うための関数
// ------------------------------------------------------------
function getStepLabels() {
    return [stepLabel1, stepLabel2, stepLabel3, stepLabel4, stepLabel5, stepLabel6];
}


// ==========================================================================================
// 4. プロジェクト一覧を取得してselectに表示する
// ==========================================================================================

// FastAPIの /api/projects にリクエストを送る
fetch("/api/projects")

    // FastAPIから返ってきたレスポンスをJSON形式に変換する
    .then(response => response.json())

    // JSONに変換されたプロジェクト一覧を受け取る
    .then(projects => {

        // HTML内の id="project-id" のselect要素を取得する
        const projectSelect = document.getElementById("project-id");

        // プロジェクトが0件の場合
        if (projects.length === 0) {

            // option要素を作成する
            const option = document.createElement("option");

            // valueを空にする
            option.value = "";

            // 表示文字を設定する
            option.textContent = "登録済みプロジェクトがありません";

            // selectにoptionを追加する
            projectSelect.appendChild(option);

            // 処理を終了する
            return;
        }

        // プロジェクトを1件ずつ取り出してoptionを作成する
        projects.forEach(project => {

            // option要素を作成する
            const option = document.createElement("option");

            // valueにproject_idを入れる
            option.value = project.project_id;

            // 表示文字にproject_nameを入れる
            option.textContent = project.project_name;

            // selectにoptionを追加する
            projectSelect.appendChild(option);
        });
    })

    // プロジェクト一覧の取得に失敗した場合
    .catch(error => {

        // コンソールにエラーを表示する
        console.error("プロジェクト一覧取得エラー:", error);

        // 画面にメッセージを表示する
        formMessage.textContent = "プロジェクト一覧の取得に失敗しました。";
    });


// ==========================================================================================
// 5. タグ一覧を取得してカテゴリごとに表示する
// ==========================================================================================

// FastAPIの /api/tags にリクエストを送る
fetch("/api/tags")

    // FastAPIから返ってきたレスポンスをJSON形式に変換する
    .then(response => response.json())

    // JSONに変換されたタグカテゴリ一覧を受け取る
    .then(categories => {

        // タグカテゴリ一覧を表示する場所を取得する
        const tagCategoryList = document.getElementById("tag-category-list");

        // 一度「読み込み中」を消す
        tagCategoryList.innerHTML = "";

        // カテゴリが0件の場合
        if (categories.length === 0) {
            tagCategoryList.innerHTML = "<p>表示できるタグがありません。</p>";
            return;
        }

        // カテゴリを1件ずつ表示する
        categories.forEach(category => {

            // カテゴリ全体を囲むsectionを作成する
            const categorySection = document.createElement("section");

            // CSSでデザインを当てやすいようにクラス名を付ける
            categorySection.className = "tag-category";

            // カテゴリ名を表示する見出しを作成する
            const categoryTitle = document.createElement("h4");

            // カテゴリ名を入れる
            categoryTitle.textContent = category.category_name;

            // タグボタンを入れるdivを作成する
            const tagButtonArea = document.createElement("div");

            // CSS用のクラス名を付ける
            tagButtonArea.className = "tag-button-area";

            // タグが0件の場合
            if (category.tags.length === 0) {
                tagButtonArea.innerHTML = "<p>このカテゴリのタグはありません。</p>";
            }

            // タグを1件ずつボタンとして表示する
            category.tags.forEach(tag => {

                // タグ選択ボタンを作成する
                const tagButton = document.createElement("button");

                // type="button" にする
                // これをしないとフォーム送信扱いになる場合がある
                tagButton.type = "button";

                // CSS用のクラス名を付ける
                tagButton.className = "tag-button";

                // タグIDをdata属性に保存する
                tagButton.dataset.tagId = tag.tag_id;

                // タグ名をdata属性に保存する
                tagButton.dataset.tagName = tag.tag_name;

                // ボタンに表示する文字を設定する
                tagButton.textContent = tag.tag_name;

                // descriptionがある場合は、マウスを乗せたときの説明として使う
                if (tag.description) {
                    tagButton.title = tag.description;
                }

                // タグボタンがクリックされたときの処理を設定する
                tagButton.addEventListener("click", () => {

                    // タグの選択・解除を切り替える
                    toggleTag(tag.tag_id, tag.tag_name, tagButton);
                });

                // タグボタンを表示エリアに追加する
                tagButtonArea.appendChild(tagButton);
            });

            // カテゴリsectionにカテゴリ名を追加する
            categorySection.appendChild(categoryTitle);

            // カテゴリsectionにタグボタンエリアを追加する
            categorySection.appendChild(tagButtonArea);

            // 画面にカテゴリsectionを追加する
            tagCategoryList.appendChild(categorySection);
        });
    })

    // タグ一覧取得に失敗した場合
    .catch(error => {

        // コンソールにエラーを表示する
        console.error("タグ一覧取得エラー:", error);

        // タグ表示エリアにエラーメッセージを表示する
        const tagCategoryList = document.getElementById("tag-category-list");
        tagCategoryList.innerHTML = "<p>タグ一覧の取得に失敗しました。</p>";
    });


// ==========================================================================================
// 6. タグ選択処理
// ==========================================================================================

// ------------------------------------------------------------
// タグの選択・解除を切り替える関数
// ------------------------------------------------------------
function toggleTag(tagId, tagName, buttonElement) {

    // tagIdを数値に変換する
    const numericTagId = Number(tagId);

    // すでに選択済みかどうかを確認する
    const isSelected = selectedTagIds.includes(numericTagId);

    // すでに選択されている場合は解除する
    if (isSelected) {

        // selectedTagIdsから対象タグIDを取り除く
        selectedTagIds = selectedTagIds.filter(id => id !== numericTagId);

        // selectedTagNamesから対象タグ名を取り除く
        selectedTagNames = selectedTagNames.filter(name => name !== tagName);

        // ボタンの選択状態クラスを外す
        buttonElement.classList.remove("selected");

        // 処理を終了する
        return;
    }

    // 選択されていない場合は追加する
    selectedTagIds.push(numericTagId);
    selectedTagNames.push(tagName);

    // ボタンに選択状態クラスを付ける
    buttonElement.classList.add("selected");
}


// ==========================================================================================
// 7. 納得度 ★ 選択処理
// ==========================================================================================

// 星ボタンを1つずつ処理する
starButtons.forEach(button => {

    // 星ボタンがクリックされたときの処理
    button.addEventListener("click", () => {

        // data-valueから星の値を取得する
        const value = Number(button.dataset.value);

        // hidden inputに値を入れる
        satisfactionLevelInput.value = value;

        // 星の見た目を更新する
        updateStarDisplay(value);
    });
});


// ------------------------------------------------------------
// 星の表示を更新する関数
// ------------------------------------------------------------
function updateStarDisplay(value) {

    // 星ボタンを1つずつ処理する
    starButtons.forEach(button => {

        // 各ボタンの値を取得する
        const buttonValue = Number(button.dataset.value);

        // 選択された値以下なら★にする
        if (buttonValue <= value) {
            button.textContent = "★";
            button.classList.add("selected");
        }

        // 選択された値より大きければ☆にする
        else {
            button.textContent = "☆";
            button.classList.remove("selected");
        }
    });

    // 表示ラベルを更新する
    satisfactionLabel.textContent = `${value} / 5`;
}


// ==========================================================================================
// 8. ステップ表示を切り替える関数
// ==========================================================================================

function showStep(stepNumber) {

    // 現在のステップ番号を更新する
    currentStep = stepNumber;

    // 現在のSTEPをブラウザに一時保存
    sessionStorage.setItem("decisionLogCurrentStep", currentStep);

    // 全ステップを取得する
    const steps = getStepElements();

    // 全ステップラベルを取得する
    const labels = getStepLabels();

    // すべてのステップを非表示にする
    steps.forEach(step => {
        step.hidden = true;
    });

    // すべてのステップラベルからactiveを外す
    labels.forEach((label,index) => {
        label.classList.remove("active");
        label.classList.remove("completed");

        if (index < currentStep - 1) {
            label.classList.add("completed");
        }
    });

    // 今表示するステップだけ表示する
    steps[currentStep - 1].hidden = false;

    // 今表示するステップラベルだけactiveにする
    labels[currentStep - 1].classList.add("active");

    // メッセージを消す
    formMessage.textContent = "";

    // 戻るボタンはSTEP1以外で表示する
    prevButton.hidden = currentStep === 1;

    // スキップボタンはSTEP3〜STEP5だけ表示する
    skipButton.hidden = !(currentStep >= 3 && currentStep <= 5);

    // 次へボタンはSTEP6以外で表示する
    nextButton.hidden = currentStep === 6;

    // 登録ボタンはSTEP6だけ表示する
    submitButton.hidden = currentStep !== 6;

    // STEP6に来たときは確認画面を更新する
    if (currentStep === 6) {
        updateConfirmView();
    }
}


// ==========================================================================================
// 9. Step1の必須入力チェック
// ==========================================================================================

function validateStep1() {

    // 判断タイトルを取得し、前後の空白を取り除く
    const decisionTitle = document.getElementById("decision-title").value.trim();

    // 何を決めたかを取得し、前後の空白を取り除く
    const decisionContent = document.getElementById("decision-content").value.trim();

    // なぜそう決めたかを取得し、前後の空白を取り除く
    const decisionReason = document.getElementById("decision-reason").value.trim();

    // 判断タイトルが空の場合
    if (decisionTitle === "") {
        formMessage.textContent = "判断タイトルを入力してください。";
        return false;
    }

    // 何を決めたかが空の場合
    if (decisionContent === "") {
        formMessage.textContent = "何を決めたかを入力してください。";
        return false;
    }

    // なぜそう決めたかが空の場合
    if (decisionReason === "") {
        formMessage.textContent = "なぜそう決めたかを入力してください。";
        return false;
    }

    // すべて入力されていればtrueを返す
    return true;
}


// ==========================================================================================
// 10. 確認画面に入力内容を表示する関数
// ==========================================================================================

function updateConfirmView() {

    // STEP1の入力値を取得する
    const decisionTitle = document.getElementById("decision-title").value.trim();
    const decisionContent = document.getElementById("decision-content").value.trim();
    const decisionReason = document.getElementById("decision-reason").value.trim();

    // STEP2の入力値を取得する
    const hesitationText = document.getElementById("hesitation-text").value.trim();
    const nextActionText = document.getElementById("next-action-text").value.trim();
    const satisfactionLevelValue = document.getElementById("satisfaction-level").value;

    // STEP3の入力値を取得する
    const tagFreeNote = document.getElementById("tag-free-note").value.trim();

    // STEP4の入力値を取得する
    const candidatePlan = document.getElementById("candidate-plan").value.trim();
    const rejectionReasonText = document.getElementById("rejection-reason-text").value.trim();
    const constraintsText = document.getElementById("constraints-text").value.trim();

    // STEP5の入力値を取得する
    const risksText = document.getElementById("risks-text").value.trim();
    const impactedScopeText = document.getElementById("impacted-scope-text").value.trim();
    const noteText = document.getElementById("note-text").value.trim();

    // select要素を取得する
    const projectSelect = document.getElementById("project-id");

    // 選択中のプロジェクト名を取得する
    const projectName = projectSelect.value === ""
        ? "未設定"
        : projectSelect.options[projectSelect.selectedIndex].textContent;

    // 納得度の表示文字を作る
    const satisfactionText = satisfactionLevelValue === ""
        ? "未設定"
        : "★".repeat(Number(satisfactionLevelValue)) + "☆".repeat(5 - Number(satisfactionLevelValue));

    // 選択タグの表示文字を作る
    const selectedTagsText = selectedTagNames.length === 0
        ? "未選択"
        : selectedTagNames.join("、");

    // 確認画面に値を表示する
    document.getElementById("confirm-decision-title").textContent = decisionTitle;
    document.getElementById("confirm-decision-content").textContent = decisionContent;
    document.getElementById("confirm-decision-reason").textContent = decisionReason;
    document.getElementById("confirm-project-name").textContent = projectName;

    document.getElementById("confirm-hesitation-text").textContent = displayOrEmpty(hesitationText);
    document.getElementById("confirm-next-action-text").textContent = displayOrEmpty(nextActionText);
    document.getElementById("confirm-satisfaction-level").textContent = satisfactionText;

    document.getElementById("confirm-selected-tags").textContent = selectedTagsText;
    document.getElementById("confirm-tag-free-note").textContent = displayOrEmpty(tagFreeNote);

    document.getElementById("confirm-candidate-plan").textContent = displayOrEmpty(candidatePlan);
    document.getElementById("confirm-rejection-reason-text").textContent = displayOrEmpty(rejectionReasonText);
    document.getElementById("confirm-constraints-text").textContent = displayOrEmpty(constraintsText);

    document.getElementById("confirm-risks-text").textContent = displayOrEmpty(risksText);
    document.getElementById("confirm-impacted-scope-text").textContent = displayOrEmpty(impactedScopeText);
    document.getElementById("confirm-note-text").textContent = displayOrEmpty(noteText);
}


// ==========================================================================================
// 11. 次へ・戻る・スキップボタンの処理
// ==========================================================================================

// 次へボタンが押されたとき
nextButton.addEventListener("click", () => {

    // STEP1から進む場合は必須チェックを行う
    if (currentStep === 1) {

        // 必須チェックに失敗したら進まない
        if (!validateStep1()) {
            return;
        }
    }

    // STEP6より前なら次のステップへ進む
    if (currentStep < 6) {
        showStep(currentStep + 1);
    }
});


// 戻るボタンが押されたとき
prevButton.addEventListener("click", () => {

    // STEP1より後なら前のステップへ戻る
    if (currentStep > 1) {
        showStep(currentStep - 1);
    }
});


// スキップボタンが押されたとき
skipButton.addEventListener("click", () => {

    // STEP3〜STEP5だけスキップ可能
    if (currentStep >= 3 && currentStep <= 5) {
        showStep(currentStep + 1);
    }
});


// ==========================================================================================
// 12. 詳細情報・影響情報が入力されているか確認する関数
// ==========================================================================================

function hasDetailData() {

    // 詳細情報・影響情報の入力値を取得する
    const candidatePlan = document.getElementById("candidate-plan").value.trim();
    const rejectionReasonText = document.getElementById("rejection-reason-text").value.trim();
    const constraintsText = document.getElementById("constraints-text").value.trim();
    const risksText = document.getElementById("risks-text").value.trim();
    const impactedScopeText = document.getElementById("impacted-scope-text").value.trim();
    const noteText = document.getElementById("note-text").value.trim();

    // どれか1つでも入力されていればtrue
    return (
        candidatePlan !== "" ||
        rejectionReasonText !== "" ||
        constraintsText !== "" ||
        risksText !== "" ||
        impactedScopeText !== "" ||
        noteText !== ""
    );
}


// ==========================================================================================
// 13. 判断ログ登録フォームの送信処理
// ==========================================================================================

// フォームが送信されたとき
decisionLogForm.addEventListener("submit", event => {

    // HTMLフォームの通常送信を止める
    event.preventDefault();

    // 念のため、登録前にもSTEP1の必須入力チェックを行う
    if (!validateStep1()) {

        // 必須項目が足りない場合はSTEP1に戻す
        showStep(1);

        // 登録処理を止める
        return;
    }

    // 登録中メッセージを表示する
    formMessage.textContent = "登録中...";


    // ------------------------------------------------------------------
    // STEP1・STEP2の入力値を取得する
    // ------------------------------------------------------------------

    const decisionTitle = document.getElementById("decision-title").value.trim();
    const decisionContent = document.getElementById("decision-content").value.trim();
    const decisionReason = document.getElementById("decision-reason").value.trim();

    const hesitationText = document.getElementById("hesitation-text").value.trim();
    const nextActionText = document.getElementById("next-action-text").value.trim();
    const satisfactionLevelValue = document.getElementById("satisfaction-level").value;
    const projectIdValue = document.getElementById("project-id").value;


    // ------------------------------------------------------------------
    // 判断ログ本体登録用データを作成する
    // ------------------------------------------------------------------

    const decisionLogData = {
        decision_title: decisionTitle,
        decision_content: decisionContent,
        decision_reason: decisionReason,
        hesitation_text: hesitationText === "" ? null : hesitationText,
        next_action_text: nextActionText === "" ? null : nextActionText,
        satisfaction_level: satisfactionLevelValue === "" ? null : Number(satisfactionLevelValue),
        project_id: projectIdValue === "" ? null : Number(projectIdValue)
    };


    // ------------------------------------------------------------------
    // 1. 判断ログ本体を登録する
    // ------------------------------------------------------------------

    fetch("/api/decision-logs", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(decisionLogData)
    })

        // レスポンスをJSON形式に変換する
        .then(response => {

            // response.okがfalseの場合はエラーとして扱う
            if (!response.ok) {
                throw new Error("判断ログ登録に失敗しました。");
            }

            // 成功している場合はJSONに変換する
            return response.json();
        })

        // 判断ログ本体登録成功後の処理
        .then(data => {

            // 登録された判断ログIDを取得する
            const decisionLogId = data.decision_log_id;

            // decision_log_id が返ってこない場合はエラーにする
            if (!decisionLogId) {
                throw new Error("decision_log_id が取得できませんでした。");
            }

            // 次の処理へ渡すためにdecisionLogIdを返す
            return decisionLogId;
        })

        // ------------------------------------------------------------------
        // 2. タグを登録する
        // ------------------------------------------------------------------
        .then(decisionLogId => {

            // タグ補足メモを取得する
            const tagFreeNote = document.getElementById("tag-free-note").value.trim();

            // タグが選択されていない、かつ補足メモもない場合はタグ登録をスキップする
            if (selectedTagIds.length === 0 && tagFreeNote === "") {
                return decisionLogId;
            }

            // タグ登録用データを作成する
            const tagData = {
                tag_ids: selectedTagIds,
                free_note: tagFreeNote === "" ? null : tagFreeNote
            };

            // 判断ログタグ登録APIへ送信する
            return fetch(`/api/decision-logs/${decisionLogId}/tags`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(tagData)
            })

                // レスポンス確認
                .then(response => {

                    // 失敗した場合はエラーにする
                    if (!response.ok) {
                        throw new Error("タグ登録に失敗しました。");
                    }

                    // 成功時はJSONに変換する
                    return response.json();
                })

                // 次の処理へdecisionLogIdを渡す
                .then(() => decisionLogId);
        })

        // ------------------------------------------------------------------
        // 3. 詳細情報・影響情報を登録する
        // ------------------------------------------------------------------
        .then(decisionLogId => {

            // 詳細情報・影響情報が何も入力されていない場合はスキップする
            if (!hasDetailData()) {
                return decisionLogId;
            }

            // 詳細情報・影響情報の入力値を取得する
            const detailData = {
                candidate_plan: emptyToNull(document.getElementById("candidate-plan").value),
                rejection_reason_text: emptyToNull(document.getElementById("rejection-reason-text").value),
                constraints_text: emptyToNull(document.getElementById("constraints-text").value),
                risks_text: emptyToNull(document.getElementById("risks-text").value),
                impacted_scope_text: emptyToNull(document.getElementById("impacted-scope-text").value),
                note_text: emptyToNull(document.getElementById("note-text").value)
            };

            // 判断ログ詳細情報APIへ送信する
            return fetch(`/api/decision-logs/${decisionLogId}/details`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(detailData)
            })

                // レスポンス確認
                .then(response => {

                    // 失敗した場合はエラーにする
                    if (!response.ok) {
                        throw new Error("詳細情報登録に失敗しました。");
                    }

                    // 成功時はJSONに変換する
                    return response.json();
                })

                // 次の処理へdecisionLogIdを渡す
                .then(() => decisionLogId);
        })

        // ------------------------------------------------------------------
        // 4. すべての登録が成功した場合
        // ------------------------------------------------------------------
        .then(decisionLogId => {

            // 登録完了メッセージを表示する
            formMessage.textContent = "判断ログを登録しました。";

            sessionStorage.removeItem("decisionLogCurrentStep");

            // 0.5秒後にホーム画面へ移動する
            setTimeout(() => {
                window.location.href = "/home";
            }, 500);
        })

        // ------------------------------------------------------------------
        // 5. 登録処理中にエラーが起きた場合
        // ------------------------------------------------------------------
        .catch(error => {

            // コンソールにエラーを表示する
            console.error("判断ログ登録エラー:", error);

            // 画面にエラーメッセージを表示する
            formMessage.textContent = "判断ログ登録に失敗しました。入力内容やAPIの状態を確認してください。";
        });
});


// ==========================================================================================
// 14. 表示
// ==========================================================================================

const savedStep = sessionStorage.getItem("decisionLogCurrentStep");

if (savedStep) {
    showStep(Number(savedStep));
} else {
    showStep(1);
}

// ==========================================================================================
// AIモード：自由入力文から判断ログ項目を自動作成
// ==========================================================================================

const aiRawText = document.getElementById("ai-raw-text");
const aiDraftButton = document.getElementById("ai-draft-button");
const aiDraftMessage = document.getElementById("ai-draft-message");

if (aiDraftButton) {
    aiDraftButton.addEventListener("click", async () => {
        const rawText = aiRawText.value.trim();

        if (!rawText) {
            aiDraftMessage.textContent = "AIで整理する文章を入力してください。";
            return;
        }

        try {
            aiDraftButton.disabled = true;
            aiDraftMessage.textContent = "AIで整理中です...";

            const response = await fetch("/api/decision-logs/ai-draft", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    raw_text: rawText
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || "AI整理に失敗しました。");
            }

            // STEP1：基本情報に反映
            document.getElementById("decision-title").value =
                data.decision_title || "";

            document.getElementById("decision-content").value =
                data.decision_content || "";

            document.getElementById("decision-reason").value =
                data.decision_reason || "";

            // STEP2：補足に反映
            document.getElementById("hesitation-text").value =
                data.hesitation_text || "";

            document.getElementById("next-action-text").value =
                data.next_action_text || "";

            // 納得度を反映
            if (data.satisfaction_level) {
                setSatisfactionLevel(data.satisfaction_level);
            }

            aiDraftMessage.textContent = "AI整理が完了しました。内容を確認してください。";

        } catch (error) {
            console.error(error);
            aiDraftMessage.textContent = error.message;
        } finally {
            aiDraftButton.disabled = false;
        }
    });
}


// ==========================================================================================
// AIから返ってきた納得度を星表示に反映する
// ==========================================================================================
function setSatisfactionLevel(level) {
    const satisfactionInput = document.getElementById("satisfaction-level");
    const starButtons = document.querySelectorAll(".star-button");

    satisfactionInput.value = level;

    starButtons.forEach((button) => {
        const value = Number(button.dataset.value);

        if (value <= level) {
            button.textContent = "★";
            button.classList.add("active");
        } else {
            button.textContent = "☆";
            button.classList.remove("active");
        }
    });
}