# ==========================================================================================
# pages.py
# ==========================================================================================
# HTML画面を表示するためのルートを定義するファイル。
# APIとは違い、JSONではなくHTMLファイルを返す。
# ==========================================================================================

from fastapi import APIRouter, Request
from fastapi.templating import Jinja2Templates


router = APIRouter()

# templatesフォルダ内のHTMLファイルを使えるようにする
templates = Jinja2Templates(directory="templates")


# ------------------------------------------------------------------------------
# ホーム画面
# ------------------------------------------------------------------------------
@router.get("/home")
def home_page(request: Request):
    """
    ホーム画面を表示する。
    """

    return templates.TemplateResponse(
        request=request,
        name="home.html",
        context={}
    )

# ------------------------------------------------------------------------------
# プロジェクト登録画面
# ------------------------------------------------------------------------------
# URL:
# http://127.0.0.1:8000/project-create-page
#
# 役割:
# プロジェクト登録画面を表示する。
# 入力された内容は JavaScript から POST /api/projects に送信する。
@router.get("/project-create-page")
def project_create_page(request: Request):
    """
    プロジェクト登録画面を表示する。

    URL:
        GET /project-create-page

    Args:
        request: ブラウザからのリクエスト情報。

    Returns:
        templates/project_create.html。
    """

    return templates.TemplateResponse(
        request=request,
        name="project_create.html",
        context={}
    )

# ------------------------------------------------------------------------------
# プロジェクト一覧画面
# ------------------------------------------------------------------------------
@router.get("/projects-page")
def projects_page(request: Request):
    """
    プロジェクト一覧画面を表示する。
    """

    return templates.TemplateResponse(
        request=request,
        name="projects.html",
        context={}
    )


# ------------------------------------------------------------------------------
# プロジェクト詳細画面
# ------------------------------------------------------------------------------
@router.get("/projects/{project_id}/page")
def project_detail_page(request: Request, project_id: int):
    """
    プロジェクト詳細画面を表示する。
    """

    return templates.TemplateResponse(
        request=request,
        name="project_detail.html",
        context={
            "project_id": project_id
        }
    )


# ------------------------------------------------------------------------------
# 判断ログ一覧画面
# ------------------------------------------------------------------------------
@router.get("/decision-logs-page")
def decision_logs_page(request: Request):
    """
    判断ログ一覧画面を表示する。
    """

    return templates.TemplateResponse(
        request=request,
        name="decision_logs.html",
        context={}
    )


# ------------------------------------------------------------------------------
# 判断ログ登録画面
# ------------------------------------------------------------------------------
@router.get("/decision-log-create-page")
def decision_log_create_page(request: Request):
    """
    判断ログ登録画面を表示する。
    """

    return templates.TemplateResponse(
        request=request,
        name="decision_log_create.html",
        context={}
    )


# ------------------------------------------------------------------------------
# 判断ログ詳細画面
# ------------------------------------------------------------------------------
@router.get("/decision-logs/{decision_log_id}/page")
def decision_log_detail_page(request: Request, decision_log_id: int):
    """
    判断ログ詳細画面を表示する。
    """

    return templates.TemplateResponse(
        request=request,
        name="decision_log_detail.html",
        context={
            "decision_log_id": decision_log_id
        }
    )

# ------------------------------------------------------------------------------
# AI判断航路マップ画面
# ------------------------------------------------------------------------------
@router.get("/decision-route-map-page")
def decision_route_map_page(request: Request):
    """
    AI判断航路マップ画面を表示する。
    """

    return templates.TemplateResponse(
        request=request,
        name="decision_route_map.html",
        context={}
    )