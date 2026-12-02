// ==========================================================================================
// プロジェクト詳細画面用 JavaScript
// ==========================================================================================
// このファイルでは、プロジェクト詳細画面に必要なデータをFastAPIから取得し、
// HTMLに表示する処理を行う。
//
// 使用するAPI：
// GET /api/projects/{project_id}/detail
//
// 表示する内容：
// ・プロジェクト名
// ・概要
// ・作成日
// ・更新日
// ・関連判断ログ件数
// ・振り返り対象件数
// ・関連判断ログ一覧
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


// ==========================================================================================
// 1. プロジェクト詳細情報を取得する
// ==========================================================================================

// HTML側で定義した PROJECT_ID を使い、詳細APIのURLを作る
// 例：PROJECT_ID が 1 の場合、/api/projects/1/detail になる
const apiUrl = `/api/projects/${PROJECT_ID}/detail`;

// 現在表示しているプロジェクト情報を保存しておく変数
// 編集フォームを開くときに、この値を入力欄へ入れる
let currentProject = null;

// FastAPIのプロジェクト詳細APIにリクエストを送る
fetch(apiUrl)

    // FastAPIから返ってきたレスポンスをJSON形式に変換する
    .then(response => {

        // response.ok が false の場合は、400番台・500番台のエラー
        if (!response.ok) {

            // エラーとして処理する
            throw new Error("プロジェクト詳細の取得に失敗しました。");
        }

        // 成功している場合はJSONに変換する
        return response.json();
    })

    // JSONに変換されたプロジェクト詳細データを data という名前で受け取る
    .then(data => {

        // メッセージ表示エリアを取得する
        const message = document.getElementById("project-detail-message");

        // API側から「存在しません」メッセージが返ってきた場合の処理
        if (data.message) {

            // 画面にメッセージを表示する
            message.textContent = data.message;

            // 詳細表示エリアを非表示にする
            document.getElementById("project-detail").style.display = "none";

            // ここで処理を終了する
            return;
        }

        // 正常に取得できた場合、読み込み中メッセージを消す
        message.textContent = "";


        // ------------------------------------------------------------------
        // 取得したデータを分かりやすい変数に分ける
        // ------------------------------------------------------------------

        // プロジェクト基本情報
        const project = data.project;

        // 編集処理でも使えるように、取得したプロジェクト情報を保存しておく
        currentProject = project;

        // 集計情報
        const summary = data.summary;

        // 関連判断ログ一覧
        const decisionLogs = data.decision_logs || [];


        // ------------------------------------------------------------------
        // プロジェクト基本情報を表示する
        // ------------------------------------------------------------------

        // プロジェクト名を表示する
        document.getElementById("project-name").textContent = project.project_name;

        // プロジェクト概要を表示する
        document.getElementById("project-overview").textContent = project.project_overview;

        // 作成日を日付表記に変換して表示する
        document.getElementById("created-at").textContent = formatDate(project.created_at);

        // 更新日を日付表記に変換して表示する
        document.getElementById("updated-at").textContent = formatDate(project.updated_at);


        // ------------------------------------------------------------------
        // 集計情報を表示する
        // ------------------------------------------------------------------

        // 関連判断ログ件数を表示する
        document.getElementById("decision-log-count").textContent = summary.decision_log_count;

        // 振り返り対象件数を表示する
        document.getElementById("review-target-count").textContent = summary.review_target_count;


        // ------------------------------------------------------------------
        // 関連判断ログ一覧を表示する
        // ------------------------------------------------------------------

        // 関連判断ログを表示する場所を取得する
        const decisionLogList = document.getElementById("project-decision-logs");

        // 関連判断ログが0件だった場合
        if (decisionLogs.length === 0) {

            // 関連判断ログがないことを表示する
            decisionLogList.innerHTML =`
                <p class="project-decision-log-empty">
                    このプロジェクトに関連する判断ログはまだありません。
                    新規判断ログ登録から、最初の判断を記録できます。
                </p>
                `;

            // ここで処理を終了する
            return;
        }

        // 「読み込み中...」を消すために中身を空にする
        decisionLogList.innerHTML = "";

        // ------------------------------------------------------------
        // タイムラインとカード一覧の箱を作成する
        // ------------------------------------------------------------

        // 左側の丸を入れる箱
        const timeline = document.createElement("div");
        timeline.className = "project-decision-log-timeline";

        // 右側のカードを入れる箱
        const cardList = document.createElement("div");
        cardList.className = "project-decision-log-card-list";

        // 親要素の中に、タイムラインとカード一覧を追加する
        decisionLogList.appendChild(timeline);
        decisionLogList.appendChild(cardList);

        // ------------------------------------------------------------
        // 判断ログを1件ずつ取り出して、丸とカードを作成する
        // ------------------------------------------------------------
        decisionLogs.forEach((log, index) => {

            // --------------------------------------------------------
            // 左側の丸を作成する
            // --------------------------------------------------------
            const dot = document.createElement("button");
            dot.type = "button";
            dot.className = "project-decision-log-dot";

            // 何番目の丸かを保存する
            dot.dataset.index = index;

            // 最初の丸だけ初期状態で色を変える
            if (index === 0) {
                dot.classList.add("is-active");
            }

            // タイムラインに丸を追加する
            timeline.appendChild(dot);


            // --------------------------------------------------------
            // 右側のカードを作成する
            // --------------------------------------------------------

            // article要素を新しく作成する
            const item = document.createElement("article");

            // CSSでデザインを当てるときに使うクラス名
            item.className = "project-decision-log";

            // このカードが何番目かを保存する
            item.dataset.index = index;

            item.style.transitionDelay = `${index * 0.08}s`;

            // 納得度がnullの場合は「未設定」と表示する
            const satisfactionLevel = log.satisfaction_level ? log.satisfaction_level : "未設定";

            // 登録日を日付表記に変換する
            const registeredAt = formatDate(log.registered_at);

            // 関連判断ログ1件分のHTMLを作成する
            item.innerHTML = `

                <!-- 判断ログ詳細画面へのリンク -->
                <a
                    href="/decision-logs/${log.decision_log_id}/page"
                    class="project-decision-log-link"
                >
                    判断ログ詳細を見る
                </a>

                <div class="project-decision-log-section">
                    <!-- 判断タイトル -->
                    <h3 class="project-decision-log-title">
                        ${log.decision_title}
                    </h3>

                    <div class="project-decision-log-sub-title">

                        <!-- 納得度 -->
                        <p class="project-decision-log-satisfaction">
                            納得度：${satisfactionLevel}
                        </p>

                        <!-- 登録日 -->
                        <p class="project-decision-log-date">
                            登録日：${registeredAt}
                        </p>
                    </div>
                </div>

            `;

            // 作成した判断ログカードをカード一覧に追加する
            cardList.appendChild(item);
        });

        // ------------------------------------------------------------
        // スクロール位置に応じて、画面中央に近いカードを判定する
        // ------------------------------------------------------------

        // 作成したカードをすべて取得する
        const cards = Array.from(cardList.querySelectorAll(".project-decision-log"));

        // 作成した丸をすべて取得する
        const dots = Array.from(timeline.querySelectorAll(".project-decision-log-dot"));

        // ------------------------------------------------------------
        // カードが画面に入ったらフェードインさせる
        // ------------------------------------------------------------
        const fadeInObserver = new IntersectionObserver(
            entries => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        fadeInObserver.unobserve(entry.target);
                    }
                });
            },
            {
                root: null,
                rootMargin: "0px 0px -15% 0px",
                threshold: 0.15
            }
        );

        cards.forEach(card => {
            fadeInObserver.observe(card);
        });

        // ------------------------------------------------------------
        // 各丸を、対応するカードの中央高さに配置する
        // ------------------------------------------------------------
        function updateDotPositions() {
            const listRect = decisionLogList.getBoundingClientRect();

            cards.forEach((card, index) => {
                const cardRect = card.getBoundingClientRect();

                // project-decision-logs の中で見たカード中央位置
                const dotTop =
                    cardRect.top -
                    listRect.top +
                    cardRect.height / 2;

                dots[index].style.top = `${dotTop}px`;
            });

            // 線の高さをカード一覧に合わせる
            timeline.style.height = `${cardList.offsetHeight}px`;
        }


        // 画面中央に一番近いカードに対応する丸の色を変える関数
        function updateActiveDot() {

            // 画面の縦方向の中央位置
            const viewportCenter = window.innerHeight / 2;

            // 現在アクティブにするカード番号
            let activeIndex = 0;

            // 画面中央との距離
            let minDistance = Infinity;

            cards.forEach((card, index) => {

                // カードの位置情報を取得する
                const rect = card.getBoundingClientRect();

                // カードの中央位置
                const cardCenter = rect.top + rect.height / 2;

                // 画面中央とカード中央の距離
                const distance = Math.abs(cardCenter - viewportCenter);

                // これまでで一番中央に近ければ、そのカードを対象にする
                if (distance < minDistance) {
                    minDistance = distance;
                    activeIndex = index;
                }
            });

            // 対応する丸だけ is-active を付ける
            dots.forEach((dot, index) => {
                dot.classList.toggle("is-active", index === activeIndex);
            });
        }
        
        // スクロール中に何度も処理しすぎないようにする
        let isTicking = false;

        window.addEventListener("scroll", updateActiveDot);

        window.addEventListener("resize", () => {
            updateDotPositions();
            updateActiveDot();
        });

        updateDotPositions();
        updateActiveDot();

        // 丸をクリックしたら、対応するカードへスクロールする
        dots.forEach((dot, index) => {
            dot.addEventListener("click", () => {
                cards[index].scrollIntoView({
                    behavior: "smooth",
                    block: "center"
                });
            });
        });
    })

    // API通信やJSON変換の途中でエラーが起きた場合の処理
    .catch(error => {

        // 開発者ツールのコンソールにエラー内容を表示する
        console.error("プロジェクト詳細取得エラー:", error);

        // メッセージ表示エリアを取得する
        const message = document.getElementById("project-detail-message");

        // 画面上にエラーメッセージを表示する
        message.textContent = "プロジェクト詳細の取得に失敗しました。";

        // 詳細表示エリアを非表示にする
        document.getElementById("project-detail").style.display = "none";
    });

    // ==========================================================================================
    // 2. プロジェクト編集フォームの表示・非表示
    // ==========================================================================================

    // 編集ボタンを取得する
    const projectEditButton = document.getElementById("project-edit-button");

    // 編集フォームを取得する
    const projectEditForm = document.getElementById("project-edit-form");

    // キャンセルボタンを取得する
    const projectEditCancelButton = document.getElementById("project-edit-cancel-button");

    // 編集用のプロジェクト名入力欄を取得する
    const editProjectName = document.getElementById("edit-project-name");

    // 編集用のプロジェクト概要入力欄を取得する
    const editProjectOverview = document.getElementById("edit-project-overview");


    // ------------------------------------------------------------
    // 編集ボタンをクリックしたときの処理
    // ------------------------------------------------------------
    projectEditButton.addEventListener("click", () => {

        // プロジェクト情報の取得前に押された場合は何もしない
        if (!currentProject) {
            return;
        }

        // 現在表示しているプロジェクト名を入力欄に入れる
        editProjectName.value = currentProject.project_name;

        // 現在表示しているプロジェクト概要を入力欄に入れる
        editProjectOverview.value = currentProject.project_overview;

        // 編集フォームを表示する
        projectEditForm.hidden = false;
    });


    // ------------------------------------------------------------
    // キャンセルボタンをクリックしたときの処理
    // ------------------------------------------------------------
    projectEditCancelButton.addEventListener("click", () => {

        // 編集フォームを非表示にする
        projectEditForm.hidden = true;
    });

    // ==========================================================================================
    // 3. プロジェクト編集内容を保存する処理
    // ==========================================================================================

    // 編集フォームが送信されたときの処理
    projectEditForm.addEventListener("submit", event => {

        // HTMLフォームの通常送信を止める
        event.preventDefault();

        // 入力されたプロジェクト名を取得する
        const projectName = editProjectName.value.trim();

        // 入力されたプロジェクト概要を取得する
        const projectOverview = editProjectOverview.value.trim();

        // 未入力チェック
        if (projectName === "" || projectOverview === "") {
            alert("プロジェクト名と概要を入力してください。");
            return;
        }

        // FastAPIへ送るデータを作る
        const requestData = {
            project_name: projectName,
            project_overview: projectOverview
        };

        // プロジェクト更新APIへ送信する
        fetch(`/api/projects/${PROJECT_ID}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(requestData)
        })
            .then(response => {

                if (!response.ok) {
                    throw new Error("プロジェクト更新に失敗しました。");
                }

                return response.json();
            })
            .then(data => {

                // 画面上のプロジェクト名を更新する
                document.getElementById("project-name").textContent = projectName;

                // 画面上の概要を更新する
                document.getElementById("project-overview").textContent = projectOverview;

                // currentProjectも更新しておく
                currentProject.project_name = projectName;
                currentProject.project_overview = projectOverview;

                // 編集フォームを閉じる
                projectEditForm.hidden = true;

                // メッセージ表示
                const message = document.getElementById("project-detail-message");
                message.textContent = "プロジェクトを更新しました。";
            })
            .catch(error => {

                console.error("プロジェクト更新エラー:", error);

                const message = document.getElementById("project-detail-message");
                message.textContent = "プロジェクト更新に失敗しました。";
            });
    });