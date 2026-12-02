# ==========================================================================================
# future_reviews.py
# ==========================================================================================
# 振り返り関連APIを定義するファイル。
#
# 使用テーブル：
# ・t_future_reviews
#
# 判断ログ詳細画面の「振り返り」タブで使用する。
# ==========================================================================================

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.database import get_db
from app.schemas import FutureReviewCreate


router = APIRouter()


# ------------------------------------------------------------------------------
# 判断ログに紐づく振り返り一覧取得API
# ------------------------------------------------------------------------------
# URL例:
# http://127.0.0.1:8000/api/decision-logs/1/reviews
#
# 役割:
# 指定された判断ログに登録されている振り返り情報を取得する。
# ------------------------------------------------------------------------------
@router.get("/api/decision-logs/{decision_log_id}/reviews")
def get_future_reviews(
    decision_log_id: int,
    db: Session = Depends(get_db)
):
    """
    指定された判断ログに紐づく振り返り一覧を取得するAPI。

    Args:
        decision_log_id: URLから受け取る判断ログID。
        db: DB操作用セッション。

    Returns:
        振り返り一覧。
    """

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
    # 2. 振り返り一覧を取得する
    # ------------------------------------------------------------
    sql = text("""
        SELECT
            future_review_id,
            decision_log_id,
            result_text,
            unexpected_text,
            learning_text,
            next_improvement_text,
            reviewed_at
        FROM t_future_reviews
        WHERE decision_log_id = :decision_log_id
        ORDER BY reviewed_at DESC
    """)

    result = db.execute(
        sql,
        {"decision_log_id": decision_log_id}
    ).mappings().all()

    return list(result)


# ------------------------------------------------------------------------------
# 振り返り登録API
# ------------------------------------------------------------------------------
# URL例:
# http://127.0.0.1:8000/api/decision-logs/1/reviews
#
# 役割:
# 指定された判断ログに対して振り返りを新規登録する。
# ------------------------------------------------------------------------------
@router.post("/api/decision-logs/{decision_log_id}/reviews")
def create_future_review(
    decision_log_id: int,
    review: FutureReviewCreate,
    db: Session = Depends(get_db)
):
    """
    指定された判断ログに振り返りを登録するAPI。

    Args:
        decision_log_id: URLから受け取る判断ログID。
        review: リクエストボディから受け取る振り返り内容。
        db: DB操作用セッション。

    Returns:
        登録完了メッセージと登録された振り返りID。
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
        # 2. 振り返りを登録する
        # ------------------------------------------------------------
        sql = text("""
            INSERT INTO t_future_reviews (
                decision_log_id,
                result_text,
                unexpected_text,
                learning_text,
                next_improvement_text
            ) VALUES (
                :decision_log_id,
                :result_text,
                :unexpected_text,
                :learning_text,
                :next_improvement_text
            )
        """)

        result = db.execute(
            sql,
            {
                "decision_log_id": decision_log_id,
                "result_text": review.result_text,
                "unexpected_text": review.unexpected_text,
                "learning_text": review.learning_text,
                "next_improvement_text": review.next_improvement_text
            }
        )

        # AUTO_INCREMENTで発行されたfuture_review_idを取得する
        future_review_id = result.lastrowid

        # DBに確定する
        db.commit()

        return {
            "message": "振り返りを登録しました",
            "future_review_id": future_review_id,
            "decision_log_id": decision_log_id
        }

    except HTTPException:
        raise

    except Exception as e:
        db.rollback()

        print("振り返り登録エラー:", e)

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )