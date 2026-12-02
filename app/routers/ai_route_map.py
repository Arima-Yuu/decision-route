# ==========================================================================================
# ai_route_map.py
# ==========================================================================================
# AI判断航路マップ関連APIを定義するファイル。
# 登録済みの判断ログをOpenLLM / LM Studioへ渡し、
# 判断ログ同士のつながりを航路マップとして生成する。
# ==========================================================================================

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text

import os
import json
import httpx

from app.database import get_db


router = APIRouter()


# LM Studio のOpenAI互換API
LLM_API_URL = os.getenv(
    "LLM_API_URL",
    "http://localhost:1234/v1/chat/completions"
)

# LM Studioで読み込んでいるモデル名
LLM_MODEL = os.getenv(
    "LLM_MODEL",
    "google/gemma-4-e4b"
)


def extract_json(text_value: str) -> dict:
    """
    LLMの回答からJSON部分だけを取り出す。
    説明文やMarkdownが混ざっても、最初の { から最後の } までを抽出する。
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


@router.post("/api/ai/decision-route-map")
def create_ai_decision_route_map(db: Session = Depends(get_db)):
    """
    登録済みの判断ログをAIで分析し、
    判断の流れを航路マップとして返すAPI。
    """

    # ----------------------------------------------------------------------
    # 1. DBから判断ログ一覧を取得
    # ----------------------------------------------------------------------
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

            dld.candidate_plan,
            dld.rejection_reason_text,
            dld.constraints_text,
            dld.risks_text,
            dld.impacted_scope_text,
            dld.note_text
        FROM t_decision_logs dl
        LEFT JOIN t_decision_log_details dld
            ON dl.decision_log_id = dld.decision_log_id
        ORDER BY dl.registered_at ASC
        LIMIT 5
    """)

    logs = db.execute(sql).mappings().all()
    log_list = [dict(log) for log in logs]

    # ----------------------------------------------------------------------
    # hoverポップアップ用に、判断ログIDごとの詳細情報を作る
    # ----------------------------------------------------------------------
    detail_map = {}

    for log in log_list:
        decision_log_id = int(log["decision_log_id"])

        detail_map[decision_log_id] = {
            "decision_content": log.get("decision_content"),
            "decision_reason": log.get("decision_reason"),
            "hesitation_text": log.get("hesitation_text"),
            "next_action_text": log.get("next_action_text"),
            "satisfaction_level": log.get("satisfaction_level"),
            "candidate_plan": log.get("candidate_plan"),
            "rejection_reason_text": log.get("rejection_reason_text"),
            "constraints_text": log.get("constraints_text"),
            "risks_text": log.get("risks_text"),
            "impacted_scope_text": log.get("impacted_scope_text"),
            "note_text": log.get("note_text")
        }
    if len(log_list) == 0:
        return {
            "nodes": [],
            "edges": [],
            "message": "判断ログがまだ登録されていません"
        }

    # ----------------------------------------------------------------------
    # 2. LLMに渡すプロンプトを作成
    # ----------------------------------------------------------------------
    prompt = f"""
    以下の判断ログを分析し、判断ログ同士のつながりと、判断全体の内容傾向をJSONで返してください。

    出力は必ずJSONのみ。
    説明文は禁止です。
    Markdownは禁止です。

    あなたの役割:
    - 判断ログ同士の関係を航路として整理する
    - 判断ログ全体から、よく出るテーマ・迷い・価値観・次に意識すべきことを分析する
    - 判断そのものを評価・否定するのではなく、記録された内容の傾向を見える化する

    JSON形式:
    {{
    "overall_summary": "判断ログ全体の傾向を100文字以内で要約",
    "main_themes": [
        {{
        "theme": "テーマ名",
        "summary": "そのテーマの説明を60文字以内"
        }}
    ],
    "common_hesitations": [
        "よく出る迷いを60文字以内"
    ],
    "decision_values": [
        "判断で重視している価値観"
    ],
    "next_focus": [
        "次に意識すると良いこと"
    ],
    "nodes": [
        {{
        "id": 1,
        "title": "30文字以内",
        "summary": "60文字以内",
        "type": "normal",
        "theme": "この判断ログのテーマ"
        }}
    ],
    "edges": [
        {{
        "from": 1,
        "to": 2,
        "reason": "40文字以内"
        }}
    ]
    }}

    type の分類:
    - normal: 通常の判断
    - hesitation: 迷い・比較・分岐が強い判断
    - next_action: 次の行動が明確な判断
    - low_satisfaction: 納得度が低く、再検討が必要そうな判断
    - risk: リスク・制約・不安・懸念が強い判断

    type の優先順位:
    1. low_satisfaction
    2. risk
    3. hesitation
    4. next_action
    5. normal

    傾向分析ルール:
    - main_themes は2〜5個にしてください
    - common_hesitations は2〜5個にしてください
    - decision_values は2〜5個にしてください
    - next_focus は2〜5個にしてください
    - 判断ログに根拠がない内容は断定しないでください
    - 件数だけではなく、内容の傾向を言語化してください
    - theme は「UI改善」「入力負担の軽減」「AI機能」「保守性」「リスク対策」など短い言葉にしてください

    判断ログ:
    {json.dumps(log_list, ensure_ascii=False, default=str)}
    """
    # ----------------------------------------------------------------------
    # 3. LM Studioへリクエスト
    # ----------------------------------------------------------------------
    try:
        response = httpx.post(
        LLM_API_URL,
        json={
            "model": LLM_MODEL,
            "messages": [
                {
                    "role": "system",
                    "content": "あなたはJSONだけを返すAIです。説明文や思考過程は出力しません。"
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            "temperature": 0.1,
            "max_tokens": 2000,
            "response_format": {
                "type": "json_schema",
                "json_schema": {
                    "name": "decision_route_map_with_trends",
                    "schema": {
                        "type": "object",
                        "properties": {
                            "overall_summary": {
                                "type": "string"
                            },
                            "main_themes": {
                                "type": "array",
                                "items": {
                                    "type": "object",
                                    "properties": {
                                        "theme": {"type": "string"},
                                        "summary": {"type": "string"}
                                    },
                                    "required": ["theme", "summary"]
                                }
                            },
                            "common_hesitations": {
                                "type": "array",
                                "items": {"type": "string"}
                            },
                            "decision_values": {
                                "type": "array",
                                "items": {"type": "string"}
                            },
                            "next_focus": {
                                "type": "array",
                                "items": {"type": "string"}
                            },
                            "nodes": {
                                "type": "array",
                                "items": {
                                    "type": "object",
                                    "properties": {
                                        "id": {"type": "integer"},
                                        "title": {"type": "string"},
                                        "summary": {"type": "string"},
                                        "type": {"type": "string"},
                                        "theme": {"type": "string"}
                                    },
                                    "required": ["id", "title", "summary", "type", "theme"]
                                }
                            },
                            "edges": {
                                "type": "array",
                                "items": {
                                    "type": "object",
                                    "properties": {
                                        "from": {"type": "integer"},
                                        "to": {"type": "integer"},
                                        "reason": {"type": "string"}
                                    },
                                    "required": ["from", "to", "reason"]
                                }
                            }
                        },
                        "required": [
                            "overall_summary",
                            "main_themes",
                            "common_hesitations",
                            "decision_values",
                            "next_focus",
                            "nodes",
                            "edges"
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

        print("========== AI MESSAGE ==========")
        print(json.dumps(message, ensure_ascii=False, indent=2))
        print("================================")

        if not ai_text.strip():
            raise HTTPException(
                status_code=500,
                detail=(
                    "AIの最終回答 content が空です。"
                    "LM Studio側でThink/ReasoningをOFFにするか、"
                    "非Reasoning系のInstructモデルを使用してください。"
                )
            )

        route_map = extract_json(ai_text)

        # ------------------------------------------------------------------
        # AIが返したnodesに、DB由来の詳細情報を追加する
        # ------------------------------------------------------------------
        nodes = route_map.get("nodes", [])

        for node in nodes:
            node_id = node.get("id")

            try:
                node_id = int(node_id)
            except (TypeError, ValueError):
                node["detail"] = {}
                continue

            node["detail"] = detail_map.get(node_id, {})

        return {
            "overall_summary": route_map.get("overall_summary", ""),
            "main_themes": route_map.get("main_themes", []),
            "common_hesitations": route_map.get("common_hesitations", []),
            "decision_values": route_map.get("decision_values", []),
            "next_focus": route_map.get("next_focus", []),
            "nodes": nodes,
            "edges": route_map.get("edges", [])
        }


    except httpx.ConnectError:
        raise HTTPException(
            status_code=500,
            detail="LM Studioに接続できません。Local Serverが起動しているか確認してください。"
        )

    except json.JSONDecodeError:
        raise HTTPException(
            status_code=500,
            detail="AIの出力をJSONとして解析できませんでした。"
        )

    except Exception as e:
        print("AI判断航路マップ生成エラー:", e)

        raise HTTPException(
            status_code=500,
            detail=f"AI判断航路マップの生成に失敗しました: {repr(e)}"
        )