# SQLAlchemyの｢データベース接続エンジン｣を作るための関数を読み込む
from sqlalchemy import create_engine

# SQLAlchemyでDB操作用のセッションを作るための機能を読み込む
from sqlalchemy.orm import sessionmaker

# .envファイルの内容をPythonで読み込めるようにする関数を読み込む
from dotenv import load_dotenv

# OSの環境変数を取得するための標準ライブラリを読み込む
import os

# .envファイルを読み込む
load_dotenv()
# .envに記述したDB_USERの値を取得する
DB_USER = os.getenv("DB_USER")
# .envに記述したDB_PASSWORDの値を取得する
DB_PASSWORD = os.getenv("DB_PASSWORD")
# .envに記述したDB_HOSTの値を取得する
DB_HOST = os.getenv("DB_HOST")
# .envに記述したDB_PORTの値を取得する
DB_PORT = os.getenv("DB_PORT")
# .envに記述したDB_NAMEの値を取得する
DB_NAME = os.getenv("DB_NAME")

# SQLAlchemyでMySQLに接続するためのURLを作成
DATABASE_URL = (
    # mysql+pymysql://ユーザー名:パスワード の部分を作成
    f"mysql+pymysql://{DB_USER}:{DB_PASSWORD}"
    # @ホスト名:ポート番号/データベース名?文字コード の部分を作成
    f"@{DB_HOST}:{DB_PORT}/{DB_NAME}?charset=utf8mb4"
)

# DB接続用のエンジンを作成
# echo=Trueにすると実行されたSQLがターミナルに表示される
engine = create_engine(DATABASE_URL, echo=True)

# DB接続用のセッションを作る設定
SessionLocal = sessionmaker(
    # 自動コミットをしない設定
    # INSERTやUPDATE後は自分で db.commit() を呼ぶ
    autocommit=False,
    
    # 自動でDBへ反映しない設定
    # 必要なタイミングで明示的に処理する
    autoflush=False,

    # どのDB接続エンジンを使うか指定する
    bind=engine
)

# FastAPIを各APIでDB接続を使うための関数
def get_db():
    # DBセッションを作成する
    db = SessionLocal()

    # ここからDBセッションをAPI側へ私
    try:
        # API処理側にDBセッションを渡す
        yield db

    # API処理が終了後必ず実行される
    finally:
        # DB接続を閉じる
        db.close()