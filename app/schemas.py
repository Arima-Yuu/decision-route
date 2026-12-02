# ==========================================================================================
# schemas.py
# ==========================================================================================
# FastAPIで受け取るJSONデータの形を定義するファイル。
# PydanticのBaseModelを使うことで、入力内容を自動でチェックできる。
# ==========================================================================================

from pydantic import BaseModel, Field


# ------------------------------------------------------------------------------------------
# プロジェクト登録用モデル
# ------------------------------------------------------------------------------------------
class ProjectCreate(BaseModel):
    """
    プロジェクト登録時に受け取るデータの型。

    POST /api/projects で使用する。
    """

    # プロジェクト名
    project_name: str

    # プロジェクト概要
    project_overview: str


# ------------------------------------------------------------------------------------------
# 判断ログ登録用モデル
# ------------------------------------------------------------------------------------------
class DecisionLogCreate(BaseModel):
    """
    判断ログ登録時に受け取るデータの型。

    POST /api/decision-logs で使用する。
    """

    # 判断タイトル
    decision_title: str

    # 何を決めたか
    decision_content: str

    # なぜそう決めたか
    decision_reason: str

    # 何に迷ったか
    hesitation_text: str | None = None

    # 次に何をするか
    next_action_text: str | None = None

    # 納得度
    # 未入力はOK、入力する場合は1〜5のみ許可する
    satisfaction_level: int | None = Field(default=None, ge=1, le=5)

    # 関連プロジェクトID
    project_id: int | None = None

# ------------------------------------------------------------------------------------------
# 判断ログタグ登録用モデル
# ------------------------------------------------------------------------------------------
class DecisionLogTagUpdate(BaseModel):
    """
    判断ログに紐づけるタグID一覧を受け取るデータの型。

    POST /api/decision-logs/{decision_log_id}/tags で使用する。
    """

    # 選択されたタグIDのリスト
    # 例：[1, 4, 9]
    tag_ids: list[int]

    # タグ全体に対する自由記述メモ
    # t_decision_log_tags.free_note に入れる
    # 不要なら未入力でOK
    free_note: str | None = None


# ------------------------------------------------------------------------------------------
# 判断ログ詳細情報登録・更新用モデル
# ------------------------------------------------------------------------------------------
class DecisionLogDetailUpdate(BaseModel):
    """
    判断ログの詳細情報・影響情報を受け取るデータの型。

    POST /api/decision-logs/{decision_log_id}/details で使用する。
    """

    # 却下した代替案
    candidate_plan: str | None = None

    # 却下理由
    rejection_reason_text: str | None = None

    # 制約
    constraints_text: str | None = None

    # リスク
    risks_text: str | None = None

    # 影響対象
    impacted_scope_text: str | None = None

    # 補足メモ
    note_text: str | None = None

# ------------------------------------------------------------------------------------------
# 振り返り登録用モデル
# ------------------------------------------------------------------------------------------
class FutureReviewCreate(BaseModel):
    """
    判断ログに対する振り返り情報を受け取るデータの型。

    POST /api/decision-logs/{decision_log_id}/reviews で使用する。
    """

    # 判断結果
    # 例：実際にこの判断がどういう結果になったか
    result_text: str | None = None

    # 想定外
    # 例：当初想定していなかった問題や変化
    unexpected_text: str | None = None

    # 学び
    # 例：この判断から得られた気づき
    learning_text: str | None = None

    # 次回改善
    # 例：次に似た判断をするときに改善したいこと
    next_improvement_text: str | None = None

# ------------------------------------------------------------------------------------------
# AI判断ログ下書き作成用モデル
# ------------------------------------------------------------------------------------------
class DecisionLogAIDraftRequest(BaseModel):
    """
    AIモードで、ユーザーの自由入力文を受け取るデータの型。

    POST /api/decision-logs/ai-draft で使用する。
    """

    # ユーザーがざっくり書いた判断メモ
    raw_text: str


class DecisionLogAIDraftResponse(BaseModel):
    """
    AIが整理した判断ログ下書きの型。
    既存の判断ログ登録フォームにそのまま反映しやすい形にする。
    """

    decision_title: str = ""
    decision_content: str = ""
    decision_reason: str = ""
    hesitation_text: str | None = None
    next_action_text: str | None = None
    satisfaction_level: int | None = Field(default=None, ge=1, le=5)