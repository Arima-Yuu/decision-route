# ==========================================================================================
# decision_logs.py
# ==========================================================================================
# 判断ログ関連APIを定義するファイル。
# ・判断ログ一覧取得
# ・判断ログ詳細取得
# ・判断ログ登録
# ==========================================================================================

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.database import get_db
from app.schemas import DecisionLogCreate


router = APIRouter()


# ------------------------------------------------------------------------------
# 判断ログ一覧取得API
# ------------------------------------------------------------------------------
@router.get("/api/decision-logs")
def get_decision_logs(db: Session = Depends(get_db)):
    """
    判断ログ一覧を取得するAPI。
    """

    sql = text("""
        SELECT
            dl.decision_log_id,
            dl.decision_title,
            dl.decision_content,
            dl.decision_reason,
            dl.hesitation_text,
            dl.next_action_text,
            dl.satisfaction_level,
            dl.registered_at,
            dl.project_id,
            p.project_name
        FROM t_decision_logs dl
        LEFT JOIN t_projects p
            ON dl.project_id = p.project_id
        ORDER BY dl.registered_at DESC
    """)

    result = db.execute(sql).mappings().all()

    return list(result)


# ------------------------------------------------------------------------------
# 判断ログ詳細取得API
# ------------------------------------------------------------------------------
@router.get("/api/decision-logs/{decision_log_id}")
def get_decision_log(decision_log_id: int, db: Session = Depends(get_db)):
    """
    指定された decision_log_id の判断ログを1件取得するAPI。
    """

    sql = text("""
        SELECT
            dl.decision_log_id,
            dl.decision_title,
            dl.decision_content,
            dl.decision_reason,
            dl.hesitation_text,
            dl.next_action_text,
            dl.satisfaction_level,
            dl.registered_at,
            dl.project_id,
            p.project_name
        FROM t_decision_logs dl
        LEFT JOIN t_projects p
            ON dl.project_id = p.project_id
        WHERE dl.decision_log_id = :decision_log_id
    """)

    result = db.execute(
        sql,
        {"decision_log_id": decision_log_id}
    ).mappings().fetchone()

    if result is None:
        return {
            "message": "指定された判断ログは存在しません"
        }

    return dict(result)


# ------------------------------------------------------------------------------
# 判断ログ登録API
# ------------------------------------------------------------------------------
@router.post("/api/decision-logs")
def create_decision_log(log: DecisionLogCreate, db: Session = Depends(get_db)):
    """
    新しい判断ログを登録するAPI。
    """

    try:
        sql = text("""
            INSERT INTO t_decision_logs (
                decision_title,
                decision_content,
                decision_reason,
                hesitation_text,
                next_action_text,
                satisfaction_level,
                project_id
            ) VALUES (
                :decision_title,
                :decision_content,
                :decision_reason,
                :hesitation_text,
                :next_action_text,
                :satisfaction_level,
                :project_id
            )
        """)

        result = db.execute(sql, {
            "decision_title": log.decision_title,
            "decision_content": log.decision_content,
            "decision_reason": log.decision_reason,
            "hesitation_text": log.hesitation_text,
            "next_action_text": log.next_action_text,
            "satisfaction_level": log.satisfaction_level,
            "project_id": log.project_id
        })

        # AUTO_INCREMENTで発行された判断ログIDを取得する
        decision_log_id = result.lastrowid

        db.commit()

        return {
            "message": "判断ログを登録しました",
            "decision_log_id": decision_log_id,
            "decision_title": log.decision_title
        }

    except Exception as e:
        db.rollback()

        print("判断ログ登録エラー:", e)

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )