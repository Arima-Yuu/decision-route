# ==========================================================================================
# home.py
# ==========================================================================================
# ホーム画面用APIを定義するファイル。
# ・判断ログ件数
# ・振り返り対象件数
# ・プロジェクト数
# ・直近の判断ログ3件
# ==========================================================================================

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.database import get_db


router = APIRouter()


# ------------------------------------------------------------------------------
# ホーム画面 集計情報取得API
# ------------------------------------------------------------------------------
@router.get("/api/home/summary")
def get_home_summary(db: Session = Depends(get_db)):
    """
    ホーム画面に表示する集計情報を取得するAPI。
    """

    decision_log_count = db.execute(
        text("""
            SELECT COUNT(*)
            FROM t_decision_logs
        """)
    ).scalar()

    project_count = db.execute(
        text("""
            SELECT COUNT(*)
            FROM t_projects
        """)
    ).scalar()

    review_target_count = db.execute(
        text("""
            SELECT COUNT(*)
            FROM t_decision_logs
            WHERE registered_at <= DATE_SUB(NOW(), INTERVAL 7 DAY)
        """)
    ).scalar()

    return {
        "decision_log_count": decision_log_count,
        "review_target_count": review_target_count,
        "project_count": project_count
    }


# ------------------------------------------------------------------------------
# ホーム画面 直近判断ログ取得API
# ------------------------------------------------------------------------------
@router.get("/api/home/recent-decision-logs")
def get_recent_decision_logs(db: Session = Depends(get_db)):
    """
    ホーム画面に表示する直近3件の判断ログを取得するAPI。
    """

    sql = text("""
        SELECT
            dl.decision_log_id,
            dl.decision_title,
            p.project_name,
            dl.registered_at,
            dl.satisfaction_level
        FROM t_decision_logs dl
        LEFT JOIN t_projects p
            ON dl.project_id = p.project_id
        ORDER BY dl.registered_at DESC
        LIMIT 3
    """)

    result = db.execute(sql).mappings().all()

    return list(result)