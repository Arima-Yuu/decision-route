# ==========================================================================================
# 判断航路 FastAPI main.py
# ==========================================================================================
# FastAPIアプリ本体を作成し、各機能ごとのrouterを読み込むファイル。
# API本体の処理は routers/ 配下のファイルに分割している。
# ==========================================================================================

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

# 機能ごとに分けたrouterを読み込む
from app.routers import pages
from app.routers import projects
from app.routers import decision_logs
from app.routers import home
from app.routers import tags
from app.routers import decision_log_details
from app.routers import future_reviews
from app.routers import ai_assist
from app.routers import ai_route_map
from app.routers import ai_review
from app.routers import ai_decision_check

# FastAPIアプリ本体を作成する
app = FastAPI()


# staticフォルダ内のCSS・JavaScriptをブラウザから読み込めるようにする
app.mount("/static", StaticFiles(directory="static"), name="static")


# ------------------------------------------------------------------------------
# 各routerをFastAPI本体に登録する
# ------------------------------------------------------------------------------

# HTML画面表示ルート
app.include_router(pages.router)

# プロジェクト関連API
app.include_router(projects.router)

# 判断ログ関連API
app.include_router(decision_logs.router)

# AI入力補助API
app.include_router(ai_assist.router)

# ホーム画面用API
app.include_router(home.router)

# タグ関連API
app.include_router(tags.router)

# 判断ログ詳細情報API
app.include_router(decision_log_details.router)

# 振り返り関連API
app.include_router(future_reviews.router)
# AI振り返り候補生成API
app.include_router(ai_review.router)

# AI判断航路マップAPI
app.include_router(ai_route_map.router)

# 判断ログの弱点チェックをAIで行うAPI
app.include_router(ai_decision_check.router)

# ------------------------------------------------------------------------------
# 起動確認用API
# ------------------------------------------------------------------------------
@app.get("/")
def read_root():
    """
    FastAPIの起動確認用API。
    """

    return {
        "message": "判断航路 API 起動中"
    }