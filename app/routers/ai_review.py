# ==========================================================================================
# ai_review.py
# ==========================================================================================
# OpenLLMを使って、判断ログの振り返り候補を生成するAPI。
# ==========================================================================================

import os
import json

import httpx
from dotenv import load_dotenv

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.database import get_db


load_dotenv()

router = APIRouter()

LLM_API_URL = os.getenv("LLM_API_URL")
LLM_MODEL = os.getenv("LLM_MODEL")


# ------------------------------------------------------------------------------
# LLMの回答からJSONだけを取り出す関数
# ------------------------------------------------------------------------------
def extract_json(text_value: str) -> dict:
    """
    LLMの回答からJSON部分だけを取り出す。
    Markdownや説明文が混ざった場合でも、最初の { から最後の } までを抽出する。
    """

    cleaned = text_value.strip()

    cleaned = cleaned.replace("```json", "")
    cleaned = cleaned.replace("```", "")
    cleaned = cleaned.strip()

    start_index = cleaned.find("{")
    end_index = cleaned.rfind("}")

    if start_index == -1 or end_index == -1:
        raise json.JSONDecodeError(
            "JSON object not found",
            cleaned,
            0
        )

    json_text = cleaned[start_index:end_index + 1]

    return json.loads(json_text)


# ------------------------------------------------------------------------------
# AI振り返り候補生成API
# ------------------------------------------------------------------------------
@router.post("/api/decision-logs/{decision_log_id}/ai-review-draft")
def create_ai_review_draft(
    decision_log_id: int,
    db: Session = Depends(get_db)
):
    """
    判断ログ1件の内容をもとに、振り返り候補をAIで生成する。
    """

    if not LLM_API_URL or not LLM_MODEL:
        raise HTTPException(
            status_code=500,
            detail="LLM_API_URL または LLM_MODEL が設定されていません。"
        )

    # --------------------------------------------------------------------------
    # 判断ログ本体を取得
    # --------------------------------------------------------------------------
    log_sql = text("""
        SELECT
            dl.decision_log_id,
            dl.decision_title,
            dl.decision_content,
            dl.decision_reason,
            dl.hesitation_text,
            dl.next_action_text,
            dl.satisfaction_level,
            dl.registered_at,
            p.project_name
        FROM t_decision_logs dl
        LEFT JOIN t_projects p
            ON dl.project_id = p.project_id
        WHERE dl.decision_log_id = :decision_log_id
    """)

    log = db.execute(
        log_sql,
        {"decision_log_id": decision_log_id}
    ).mappings().first()

    if not log:
        raise HTTPException(
            status_code=404,
            detail="指定された判断ログが見つかりません。"
        )

    # --------------------------------------------------------------------------
    # 詳細情報・影響情報を取得
    # --------------------------------------------------------------------------
    detail_sql = text("""
        SELECT
            candidate_plan,
            rejection_reason_text,
            constraints_text,
            risks_text,
            impacted_scope_text,
            note_text
        FROM t_decision_log_details
        WHERE decision_log_id = :decision_log_id
    """)

    detail = db.execute(
        detail_sql,
        {"decision_log_id": decision_log_id}
    ).mappings().first()

    log_data = dict(log)
    detail_data = dict(detail) if detail else {}

    prompt = f"""
    以下の判断ログをもとに、振り返り候補を作成してください。

    出力は必ずJSONのみ。
    説明文は禁止です。
    判断ログにない内容を断定しないでください。
    実際の結果が不明な場合は、「〜の可能性があります」「確認するとよさそうです」のように候補として書いてください。

    JSON形式:
    {{
    "result_text": "判断結果の候補",
    "unexpected_text": "想定外の候補",
    "learning_text": "学びの候補",
    "next_improvement_text": "次回改善の候補"
    }}

    作成ルール:
    - result_text: この判断によって起きそうな結果、確認すべき結果を書く
    - unexpected_text: 起きる可能性がある想定外、注意点を書く
    - learning_text: この判断から得られそうな気づきや学びを書く
    - next_improvement_text: 次に似た判断をするときの改善案を書く
    - 各項目は80文字以内
    - 空欄にせず、自然な日本語で書く

    判断ログ:
    {json.dumps(log_data, ensure_ascii=False, default=str)}

    詳細情報:
    {json.dumps(detail_data, ensure_ascii=False, default=str)}
    """

    try:
        response = httpx.post(
            LLM_API_URL,
            json={
                "model": LLM_MODEL,
                "messages": [
                    {
                        "role": "system",
                        "content": "あなたは意思決定ログの振り返り候補をJSONだけで作成するAIです。"
                    },
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                "temperature": 0.2,
                "max_tokens": 700,
                "response_format": {
                    "type": "json_schema",
                    "json_schema": {
                        "name": "review_draft",
                        "schema": {
                            "type": "object",
                            "properties": {
                                "result_text": {"type": "string"},
                                "unexpected_text": {"type": "string"},
                                "learning_text": {"type": "string"},
                                "next_improvement_text": {"type": "string"}
                            },
                            "required": [
                                "result_text",
                                "unexpected_text",
                                "learning_text",
                                "next_improvement_text"
                            ]
                        }
                    }
                }
            },
            timeout=180
        )

        response.raise_for_status()

        data = response.json()
        message = data["choices"][0]["message"]

        ai_text = message.get("content") or ""

        print("========== AI REVIEW MESSAGE ==========")
        print(json.dumps(message, ensure_ascii=False, indent=2))
        print("=======================================")

        if not ai_text.strip():
            raise HTTPException(
                status_code=500,
                detail="AIの最終回答 content が空です。LM Studio側のReasoning設定を確認してください。"
            )

        draft = extract_json(ai_text)

        return {
            "result_text": draft.get("result_text", ""),
            "unexpected_text": draft.get("unexpected_text", ""),
            "learning_text": draft.get("learning_text", ""),
            "next_improvement_text": draft.get("next_improvement_text", "")
        }

    except HTTPException:
        raise

    except Exception as e:
        print("AI振り返り候補生成エラー:", repr(e))

        raise HTTPException(
            status_code=500,
            detail=f"AI振り返り候補の生成に失敗しました: {repr(e)}"
        )