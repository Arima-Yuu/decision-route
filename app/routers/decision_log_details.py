# ==========================================================================================
# decision_log_details.py
# ==========================================================================================
# 判断ログ詳細情報APIを定義するファイル。
#
# 使用テーブル：
# ・t_decision_log_details
#
# このテーブルには、STEP4「詳細情報」とSTEP5「影響」の内容を保存する。
# ==========================================================================================

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.database import get_db
from app.schemas import DecisionLogDetailUpdate


router = APIRouter()


# ------------------------------------------------------------------------------
# 判断ログ詳細情報取得API
# ------------------------------------------------------------------------------
# URL例:
# http://127.0.0.1:8000/api/decision-logs/1/details
#
# 役割:
# 判断ログ詳細画面で、補足的な詳細情報・影響情報を取得する。
# ------------------------------------------------------------------------------
@router.get("/api/decision-logs/{decision_log_id}/details")
def get_decision_log_details(
    decision_log_id: int,
    db: Session = Depends(get_db)
):
    """
    指定された判断ログの詳細情報を取得するAPI。
    """

    sql = text("""
        SELECT
            decision_log_id,
            candidate_plan,
            rejection_reason_text,
            constraints_text,
            risks_text,
            impacted_scope_text,
            note_text
        FROM t_decision_log_details
        WHERE decision_log_id = :decision_log_id
    """)

    result = db.execute(
        sql,
        {"decision_log_id": decision_log_id}
    ).mappings().fetchone()

    if result is None:
        return {
            "message": "詳細情報はまだ登録されていません",
            "decision_log_id": decision_log_id
        }

    return dict(result)


# ------------------------------------------------------------------------------
# 判断ログ詳細情報登録・更新API
# ------------------------------------------------------------------------------
# URL例:
# http://127.0.0.1:8000/api/decision-logs/1/details
#
# 役割:
# STEP4「詳細情報」とSTEP5「影響」の内容を登録・更新する。
#
# 仕様:
# ・すでに詳細情報がある場合 → UPDATE
# ・まだ詳細情報がない場合 → INSERT
# ------------------------------------------------------------------------------
@router.post("/api/decision-logs/{decision_log_id}/details")
def upsert_decision_log_details(
    decision_log_id: int,
    data: DecisionLogDetailUpdate,
    db: Session = Depends(get_db)
):
    """
    指定された判断ログの詳細情報を登録・更新するAPI。
    """

    try:
        # ------------------------------------------------------------
        # 1. 判断ログが存在するか確認する
        # ------------------------------------------------------------
        decision_log = db.execute(
            text("""
                SELECT decision_log_id
                FROM t_decision_logs
                WHERE decision_log_id = :decision_log_id
            """),
            {"decision_log_id": decision_log_id}
        ).fetchone()

        if decision_log is None:
            raise HTTPException(
                status_code=404,
                detail="指定された判断ログは存在しません"
            )

        # ------------------------------------------------------------
        # 2. すでに詳細情報が登録されているか確認する
        # ------------------------------------------------------------
        existing_detail = db.execute(
            text("""
                SELECT decision_log_id
                FROM t_decision_log_details
                WHERE decision_log_id = :decision_log_id
            """),
            {"decision_log_id": decision_log_id}
        ).fetchone()

        # ------------------------------------------------------------
        # 3-A. すでにある場合はUPDATE
        # ------------------------------------------------------------
        if existing_detail is not None:
            db.execute(
                text("""
                    UPDATE t_decision_log_details
                    SET
                        candidate_plan = :candidate_plan,
                        rejection_reason_text = :rejection_reason_text,
                        constraints_text = :constraints_text,
                        risks_text = :risks_text,
                        impacted_scope_text = :impacted_scope_text,
                        note_text = :note_text
                    WHERE decision_log_id = :decision_log_id
                """),
                {
                    "decision_log_id": decision_log_id,
                    "candidate_plan": data.candidate_plan,
                    "rejection_reason_text": data.rejection_reason_text,
                    "constraints_text": data.constraints_text,
                    "risks_text": data.risks_text,
                    "impacted_scope_text": data.impacted_scope_text,
                    "note_text": data.note_text
                }
            )

        # ------------------------------------------------------------
        # 3-B. まだない場合はINSERT
        # ------------------------------------------------------------
        else:
            db.execute(
                text("""
                    INSERT INTO t_decision_log_details (
                        decision_log_id,
                        candidate_plan,
                        rejection_reason_text,
                        constraints_text,
                        risks_text,
                        impacted_scope_text,
                        note_text
                    ) VALUES (
                        :decision_log_id,
                        :candidate_plan,
                        :rejection_reason_text,
                        :constraints_text,
                        :risks_text,
                        :impacted_scope_text,
                        :note_text
                    )
                """),
                {
                    "decision_log_id": decision_log_id,
                    "candidate_plan": data.candidate_plan,
                    "rejection_reason_text": data.rejection_reason_text,
                    "constraints_text": data.constraints_text,
                    "risks_text": data.risks_text,
                    "impacted_scope_text": data.impacted_scope_text,
                    "note_text": data.note_text
                }
            )

        db.commit()

        return {
            "message": "判断ログ詳細情報を登録・更新しました",
            "decision_log_id": decision_log_id
        }

    except HTTPException:
        raise

    except Exception as e:
        db.rollback()

        print("判断ログ詳細情報登録エラー:", e)

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )