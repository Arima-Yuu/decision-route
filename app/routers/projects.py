# ==========================================================================================
# projects.py
# ==========================================================================================
# プロジェクト関連APIを定義するファイル。
# ・プロジェクト一覧取得
# ・プロジェクト詳細取得
# ・プロジェクト詳細画面用データ取得
# ・プロジェクト登録
# ==========================================================================================

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.database import get_db
from app.schemas import ProjectCreate


# APIRouterを作成する
# このrouterにプロジェクト関連APIをまとめる
router = APIRouter()


# ------------------------------------------------------------------------------
# プロジェクト一覧取得API
# ------------------------------------------------------------------------------
@router.get("/api/projects")
def get_projects(db: Session = Depends(get_db)):
    """
    プロジェクト一覧を取得するAPI。
    """

    sql = text("""
        SELECT
            project_id,
            project_name,
            project_overview,
            created_at,
            updated_at
        FROM t_projects
        ORDER BY updated_at DESC
    """)

    result = db.execute(sql).mappings().all()

    return list(result)


# ------------------------------------------------------------------------------
# プロジェクト詳細取得API
# ------------------------------------------------------------------------------
@router.get("/api/projects/{project_id}")
def get_project(project_id: int, db: Session = Depends(get_db)):
    """
    指定された project_id のプロジェクトを1件取得するAPI。
    """

    sql = text("""
        SELECT
            project_id,
            project_name,
            project_overview,
            created_at,
            updated_at
        FROM t_projects
        WHERE project_id = :project_id
    """)

    result = db.execute(
        sql,
        {"project_id": project_id}
    ).mappings().fetchone()

    if result is None:
        return {
            "message": "指定されたプロジェクトは存在しません"
        }

    return dict(result)


# ------------------------------------------------------------------------------
# プロジェクト詳細画面用API
# ------------------------------------------------------------------------------
@router.get("/api/projects/{project_id}/detail")
def get_project_detail(project_id: int, db: Session = Depends(get_db)):
    """
    プロジェクト詳細画面で使うデータをまとめて取得するAPI。
    """

    # プロジェクト基本情報を取得する
    project_sql = text("""
        SELECT
            project_id,
            project_name,
            project_overview,
            created_at,
            updated_at
        FROM t_projects
        WHERE project_id = :project_id
    """)

    project = db.execute(
        project_sql,
        {"project_id": project_id}
    ).mappings().fetchone()

    if project is None:
        return {
            "message": "指定されたプロジェクトは存在しません"
        }

    # 関連判断ログ件数を取得する
    decision_log_count = db.execute(
        text("""
            SELECT COUNT(*)
            FROM t_decision_logs
            WHERE project_id = :project_id
        """),
        {"project_id": project_id}
    ).scalar()

    # 振り返り対象件数を取得する
    review_target_count = db.execute(
        text("""
            SELECT COUNT(*)
            FROM t_decision_logs dl
            LEFT JOIN t_future_reviews fr
                ON dl.decision_log_id = fr.decision_log_id
            WHERE dl.project_id = :project_id
            AND dl.registered_at <= DATE_SUB(NOW(), INTERVAL 7 DAY)
            AND fr.future_review_id IS NULL
        """),
        {"project_id": project_id}
    ).scalar()

    # 関連判断ログ一覧を取得する
    decision_logs_sql = text("""
        SELECT
            decision_log_id,
            decision_title,
            registered_at,
            satisfaction_level
        FROM t_decision_logs
        WHERE project_id = :project_id
        ORDER BY registered_at DESC
    """)

    decision_logs = db.execute(
        decision_logs_sql,
        {"project_id": project_id}
    ).mappings().all()

    return {
        "project": dict(project),
        "summary": {
            "decision_log_count": decision_log_count,
            "review_target_count": review_target_count
        },
        "decision_logs": list(decision_logs)
    }


# ------------------------------------------------------------------------------
# プロジェクト登録API
# ------------------------------------------------------------------------------
@router.post("/api/projects")
def create_project(project: ProjectCreate, db: Session = Depends(get_db)):
    """
    新しいプロジェクトを登録するAPI。
    """

    sql = text("""
        INSERT INTO t_projects (
            project_name,
            project_overview
        ) VALUES (
            :project_name,
            :project_overview
        )
    """)

    db.execute(sql, {
        "project_name": project.project_name,
        "project_overview": project.project_overview
    })

    db.commit()

    return {
        "message": "プロジェクトを登録しました",
        "project_name": project.project_name,
        "project_overview": project.project_overview
    }

# ------------------------------------------------------------------------------
# プロジェクト更新API
# ------------------------------------------------------------------------------
@router.put("/api/projects/{project_id}")
def update_project(project_id: int, project: ProjectCreate, db: Session = Depends(get_db)):
    """
    指定された project_id のプロジェクト名・概要を更新するAPI。
    """

    # ------------------------------------------------------------------
    # 更新対象のプロジェクトが存在するか確認する
    # ------------------------------------------------------------------
    check_sql = text("""
        SELECT
            project_id
        FROM t_projects
        WHERE project_id = :project_id
    """)

    existing_project = db.execute(
        check_sql,
        {"project_id": project_id}
    ).mappings().fetchone()

    if existing_project is None:
        return {
            "message": "指定されたプロジェクトは存在しません"
        }

    # ------------------------------------------------------------------
    # プロジェクト名・概要を更新する
    # ------------------------------------------------------------------
    update_sql = text("""
        UPDATE t_projects
        SET
            project_name = :project_name,
            project_overview = :project_overview,
            updated_at = NOW()
        WHERE project_id = :project_id
    """)

    db.execute(update_sql, {
        "project_id": project_id,
        "project_name": project.project_name,
        "project_overview": project.project_overview
    })

    db.commit()

    return {
        "message": "プロジェクトを更新しました",
        "project_id": project_id,
        "project_name": project.project_name,
        "project_overview": project.project_overview
    }