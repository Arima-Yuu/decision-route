# ==========================================================================================
# ai_decision_check.py
# ==========================================================================================
# OpenLLMを使って、判断ログの弱点チェックを行うAPI。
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
# AI判断弱点チェックAPI
# ------------------------------------------------------------------------------
@router.post("/api/decision-logs/{decision_log_id}/ai-weakness-check")
def check_decision_log_weakness(
    decision_log_id: int,
    db: Session = Depends(get_db)
):
    """
    判断ログ1件の内容をもとに、AIが判断記録の弱点をチェックする。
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
以下の判断ログをもとに、判断記録としての弱点をチェックしてください。

出力は必ずJSONのみ。
説明文は禁止です。
判断そのものを否定するのではなく、記録として不足している点や改善できる点を指摘してください。
判断ログに書かれていない事実を断定しないでください。

JSON形式:
{{
  "check_level": "good | caution | improve",
  "score": 1,
  "summary": "全体評価",
  "good_points": [
    "良い点1",
    "良い点2"
  ],
  "weak_points": [
    "弱点1",
    "弱点2"
  ],
  "missing_points": [
    "不足している情報1",
    "不足している情報2"
  ],
  "improvement_advice": [
    "改善案1",
    "改善案2"
  ]
}}

分類ルール:
- check_level は以下のどれかにしてください。
  - good: 記録が十分で、後から見返しやすい
  - caution: 一部不足があるが、判断の流れは分かる
  - improve: 情報不足が多く、後から見返しにくい

score:
- 1〜5の整数で評価してください。
- 5: とても良い
- 4: 良い
- 3: 普通
- 2: やや不足
- 1: 不足が多い

チェック観点:
- 何を決めたかが具体的か
- なぜそう決めたかが書かれているか
- 迷った点が書かれているか
- 次にやることが明確か
- 却下した代替案があるか
- 制約が書かれているか
- リスクが書かれているか
- 影響範囲が書かれているか
- 納得度が低い場合に理由や改善につながる情報があるか

各文章は60文字以内にしてください。
配列はそれぞれ1〜3個にしてください。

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
                        "content": "あなたは意思決定ログの記録品質をチェックするAIです。JSONだけを返してください。"
                    },
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                "temperature": 0.2,
                "max_tokens": 900,
                "response_format": {
                    "type": "json_schema",
                    "json_schema": {
                        "name": "decision_weakness_check",
                        "schema": {
                            "type": "object",
                            "properties": {
                                "check_level": {"type": "string"},
                                "score": {"type": "integer"},
                                "summary": {"type": "string"},
                                "good_points": {
                                    "type": "array",
                                    "items": {"type": "string"}
                                },
                                "weak_points": {
                                    "type": "array",
                                    "items": {"type": "string"}
                                },
                                "missing_points": {
                                    "type": "array",
                                    "items": {"type": "string"}
                                },
                                "improvement_advice": {
                                    "type": "array",
                                    "items": {"type": "string"}
                                }
                            },
                            "required": [
                                "check_level",
                                "score",
                                "summary",
                                "good_points",
                                "weak_points",
                                "missing_points",
                                "improvement_advice"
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

        print("========== AI WEAKNESS CHECK MESSAGE ==========")
        print(json.dumps(message, ensure_ascii=False, indent=2))
        print("==============================================")

        if not ai_text.strip():
            raise HTTPException(
                status_code=500,
                detail="AIの最終回答 content が空です。LM Studio側のReasoning設定を確認してください。"
            )

        check_result = extract_json(ai_text)

        return {
            "check_level": check_result.get("check_level", "caution"),
            "score": check_result.get("score", 3),
            "summary": check_result.get("summary", ""),
            "good_points": check_result.get("good_points", []),
            "weak_points": check_result.get("weak_points", []),
            "missing_points": check_result.get("missing_points", []),
            "improvement_advice": check_result.get("improvement_advice", [])
        }

    except HTTPException:
        raise

    except Exception as e:
        print("AI判断弱点チェックエラー:", repr(e))

        raise HTTPException(
            status_code=500,
            detail=f"AI判断弱点チェックに失敗しました: {repr(e)}"
        )