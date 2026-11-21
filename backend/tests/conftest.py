import sys
from pathlib import Path

# backend 폴더를 import 경로에 추가 (main.py, samples/ 를 불러오기 위해)
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
