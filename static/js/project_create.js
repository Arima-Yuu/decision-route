// ==========================================================================================
// プロジェクト登録画面用 JavaScript
// ==========================================================================================
// このファイルでは、プロジェクト登録画面の処理を行う。
//
// 主な処理：
// 1. フォームに入力された内容を取得する
// 2. FastAPIの POST /api/projects に送信する
// 3. 登録成功後、プロジェクト一覧画面へ移動する
// ==========================================================================================


// HTML内の id="project-form" のフォームを取得する
const projectForm = document.getElementById("project-form");


// フォームが送信されたときの処理を設定する
projectForm.addEventListener("submit", event => {

    // HTMLフォームの通常送信を止める
    // これをしないとページが再読み込みされてしまう
    event.preventDefault();


    // メッセージ表示場所を取得する
    const formMessage = document.getElementById("form-message");

    // 登録処理中であることを画面に表示する
    formMessage.textContent = "登録中...";


    // ------------------------------------------------------------------
    // 入力値を取得する
    // ------------------------------------------------------------------

    // プロジェクト名を取得する
    const projectName = document.getElementById("project-name").value;

    // プロジェクト概要を取得する
    const projectOverview = document.getElementById("project-overview").value;


    // ------------------------------------------------------------------
    // FastAPIへ送るデータを作成する
    // ------------------------------------------------------------------
    // FastAPI側の ProjectCreate に合わせてJSONを作る
    const requestData = {

        // プロジェクト名
        project_name: projectName,

        // プロジェクト概要
        project_overview: projectOverview
    };


    // ------------------------------------------------------------------
    // FastAPIへPOST送信する
    // ------------------------------------------------------------------

    // FastAPIの /api/projects にPOSTリクエストを送る
    fetch("/api/projects", {

        // POSTで送信する
        method: "POST",

        // JSONを送ることをFastAPIに伝える
        headers: {
            "Content-Type": "application/json"
        },

        // JavaScriptのオブジェクトをJSON文字列に変換して送る
        body: JSON.stringify(requestData)
    })

        // レスポンスをJSON形式に変換する
        .then(response => {

            // response.ok が false の場合は、400番台・500番台のエラー
            if (!response.ok) {

                // エラーとして処理する
                throw new Error("プロジェクト登録に失敗しました。");
            }

            // 成功している場合はJSONに変換する
            return response.json();
        })

        // 登録成功時の処理
        .then(data => {

            // 登録成功メッセージを画面に表示する
            formMessage.textContent = "プロジェクトを登録しました。";

            // 0.5秒待ってからプロジェクト一覧画面へ移動する
            setTimeout(() => {

                // プロジェクト一覧画面へ遷移する
                window.location.href = "/projects-page";

            }, 500);
        })

        // 登録失敗時の処理
        .catch(error => {

            // 開発者ツールのコンソールにエラー内容を表示する
            console.error("プロジェクト登録エラー:", error);

            // 画面上にエラーメッセージを表示する
            formMessage.textContent = "プロジェクト登録に失敗しました。入力内容やMySQLの起動状態を確認してください。";
        });
});