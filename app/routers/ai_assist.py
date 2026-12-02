# ==========================================================================================
# ai_assist.py
# ==========================================================================================
# OpenLLM / LM Studio を使って、判断ログ入力を補助するAPI。
# ユーザーの自由入力文を、判断ログ登録フォームの各項目に分解する。
# ==========================================================================================

from fastapi import APIRouter, HTTPException
import httpx
import json
import os

from app.schemas import DecisionLogAIDraftRequest, DecisionLogAIDraftResponse


router = APIRouter()


# LM Studio の OpenAI互換APIのURL
# .env に LLM_API_URL があればそれを使う
# なければ LM Studio の標準的なローカルURLを使う
LLM_API_URL = os.getenv(
    "LLM_API_URL",
    "http://localhost:1234/v1/chat/completions"
)

# 使用するモデル名
# LM Studioでダウンロードしたモデル名に合わせる
LLM_MODEL = os.getenv(
    "LLM_MODEL",
    "gemma-4-E4B-it"
)


def extract_json(text: str) -> dict:
    """
    LLMの回答からJSON部分だけを取り出す。
    ```json などが付いた場合にも対応する。
    """

    cleaned = text.strip()

    if cleaned.startswith("```json"):
        cleaned = cleaned.replace("```json", "", 1).strip()

    if cleaned.startswith("```"):
        cleaned = cleaned.replace("```", "", 1).strip()

    if cleaned.endswith("```"):
        cleaned = cleaned[:-3].strip()

    return json.loads(cleaned)


@router.post("/api/decision-logs/ai-draft", response_model=DecisionLogAIDraftResponse)
def create_ai_decision_log_draft(request: DecisionLogAIDraftRequest):
    """
    ユーザーの自由入力文をAIで整理し、
    判断ログ登録フォームに入れやすい形で返すAPI。
    """

    if not request.raw_text.strip():
        raise HTTPException(
            status_code=400,
            detail="AIで整理する文章を入力してください"
        )

    prompt = f"""
あなたは意思決定記録システム「判断航路」の入力補助AIです。

ユーザーの自由入力文を、判断ログ登録フォームの項目に整理してください。

必ずJSONのみで回答してください。
説明文、Markdown、コードブロックは出力しないでください。

出力形式:
{{
  "decision_title": "判断タイトル",
  "decision_content": "何を決めたか",
  "decision_reason": "なぜそう決めたか",
  "hesitation_text": "何に迷ったか",
  "next_action_text": "次に何をするか",
  "satisfaction_level": 1
}}

ルール:
- ユーザーが書いていない事実は追加しない
- 不明な項目は空文字にする
- decision_title は30文字以内
- decision_content と decision_reason は必ず埋める努力をする
- satisfaction_level は、文面から判断できる場合のみ1〜5で入れる
- 判断できない場合、satisfaction_level は null にする
- 文章は短く、登録フォームに入れやすい形に整える

ユーザーの入力:
{request.raw_text}
"""

    try:
        response = httpx.post(
            LLM_API_URL,
            json={
                "model": LLM_MODEL,
                "messages": [
                    {
                        "role": "system",
                        "content": "あなたは日本語の入力内容を整理する補助AIです。"
                    },
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                "temperature": 0.2
            },
            timeout=60
        )

        response.raise_for_status()

        data = response.json()
        ai_text = data["choices"][0]["message"]["content"]

        draft = extract_json(ai_text)

        return DecisionLogAIDraftResponse(
            decision_title=draft.get("decision_title", ""),
            decision_content=draft.get("decision_content", ""),
            decision_reason=draft.get("decision_reason", ""),
            hesitation_text=draft.get("hesitation_text") or None,
            next_action_text=draft.get("next_action_text") or None,
            satisfaction_level=draft.get("satisfaction_level")
        )

    except httpx.ConnectError:
        raise HTTPException(
            status_code=500,
            detail="LM Studioに接続できません。LM StudioのLocal Serverを起動してください。"
        )

    except Exception as e:
        print("AI下書き作成エラー:", e)

        raise HTTPException(
            status_code=500,
            detail="AI下書きの作成に失敗しました"
        )