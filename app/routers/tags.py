# ==========================================================================================
# tags.py
# ==========================================================================================
# タグ関連APIを定義するファイル。
#
# 使用テーブル：
# ・t_tag_categories
# ・t_tags
# ・t_decision_log_tags
# ==========================================================================================

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.database import get_db
from app.schemas import DecisionLogTagUpdate


router = APIRouter()


# ------------------------------------------------------------------------------
# カテゴリごとのタグ一覧取得API
# ------------------------------------------------------------------------------
# URL:
# http://127.0.0.1:8000/api/tags
#
# 役割:
# 判断ログ登録画面のSTEP3で表示するタグ一覧を取得する。
# カテゴリごとにタグをまとめて返す。
# ------------------------------------------------------------------------------
@router.get("/api/tags")
def get_tags(db: Session = Depends(get_db)):
    """
    カテゴリごとのタグ一覧を取得するAPI。

    Returns:
        タグカテゴリと、そのカテゴリに属するタグ一覧。
    """

    # タグカテゴリとタグをまとめて取得するSQL
    # is_active = TRUE のタグだけを表示対象にする
    sql = text("""
        SELECT
            tc.tag_category_id,
            tc.category_name,
            tc.display_order AS category_display_order,
            t.tag_id,
            t.tag_name,
            t.description,
            t.display_order AS tag_display_order,
            t.is_active
        FROM t_tag_categories tc
        LEFT JOIN t_tags t
            ON tc.tag_category_id = t.tag_category_id
            AND t.is_active = TRUE
        ORDER BY
            tc.display_order ASC,
            t.display_order ASC,
            t.tag_id ASC
    """)

    rows = db.execute(sql).mappings().all()

    # カテゴリごとにまとめるための辞書
    categories_dict = {}

    for row in rows:
        category_id = row["tag_category_id"]

        # まだカテゴリを追加していない場合
        if category_id not in categories_dict:
            categories_dict[category_id] = {
                "tag_category_id": category_id,
                "category_name": row["category_name"],
                "display_order": row["category_display_order"],
                "tags": []
            }

        # タグが存在する場合だけ追加する
        if row["tag_id"] is not None:
            categories_dict[category_id]["tags"].append({
                "tag_id": row["tag_id"],
                "tag_name": row["tag_name"],
                "description": row["description"],
                "display_order": row["tag_display_order"]
            })

    return list(categories_dict.values())


# ------------------------------------------------------------------------------
# 判断ログに紐づくタグ取得API
# ------------------------------------------------------------------------------
# URL例:
# http://127.0.0.1:8000/api/decision-logs/1/tags
#
# 役割:
# 判断ログ詳細画面などで、その判断ログに紐づいているタグを取得する。
# ------------------------------------------------------------------------------
@router.get("/api/decision-logs/{decision_log_id}/tags")
def get_decision_log_tags(
    decision_log_id: int,
    db: Session = Depends(get_db)
):
    """
    指定された判断ログに紐づくタグ一覧を取得するAPI。
    """

    sql = text("""
        SELECT
            dlt.decision_log_tag_id,
            dlt.decision_log_id,
            dlt.tag_id,
            dlt.free_note,
            dlt.created_at,
            t.tag_name,
            t.description,
            tc.tag_category_id,
            tc.category_name
        FROM t_decision_log_tags dlt
        INNER JOIN t_tags t
            ON dlt.tag_id = t.tag_id
        INNER JOIN t_tag_categories tc
            ON t.tag_category_id = tc.tag_category_id
        WHERE dlt.decision_log_id = :decision_log_id
        ORDER BY
            tc.display_order ASC,
            t.display_order ASC,
            t.tag_id ASC
    """)

    result = db.execute(
        sql,
        {"decision_log_id": decision_log_id}
    ).mappings().all()

    return list(result)


# ------------------------------------------------------------------------------
# 判断ログタグ登録・更新API
# ------------------------------------------------------------------------------
# URL例:
# http://127.0.0.1:8000/api/decision-logs/1/tags
#
# 役割:
# 判断ログに紐づけるタグを登録・更新する。
# 既存の紐づけを一度削除してから、選択されたタグを登録し直す。
# ------------------------------------------------------------------------------
@router.post("/api/decision-logs/{decision_log_id}/tags")
def update_decision_log_tags(
    decision_log_id: int,
    data: DecisionLogTagUpdate,
    db: Session = Depends(get_db)
):
    """
    指定された判断ログにタグを登録・更新するAPI。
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
        # 2. 既存のタグ紐づけを削除する
        # ------------------------------------------------------------
        db.execute(
            text("""
                DELETE FROM t_decision_log_tags
                WHERE decision_log_id = :decision_log_id
            """),
            {"decision_log_id": decision_log_id}
        )

        # ------------------------------------------------------------
        # 3. 選択されたタグを登録する
        # ------------------------------------------------------------
        for tag_id in data.tag_ids:
            db.execute(
                text("""
                    INSERT INTO t_decision_log_tags (
                        decision_log_id,
                        tag_id,
                        free_note
                    ) VALUES (
                        :decision_log_id,
                        :tag_id,
                        :free_note
                    )
                """),
                {
                    "decision_log_id": decision_log_id,
                    "tag_id": tag_id,
                    "free_note": data.free_note
                }
            )

        db.commit()

        return {
            "message": "判断ログにタグを登録しました",
            "decision_log_id": decision_log_id,
            "tag_ids": data.tag_ids,
            "free_note": data.free_note
        }

    except HTTPException:
        raise

    except Exception as e:
        db.rollback()

        print("判断ログタグ登録エラー:", e)

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )