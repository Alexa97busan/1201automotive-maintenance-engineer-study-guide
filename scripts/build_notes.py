"""Convert the hand-built 네트워크통신·편의장치 정리노트 (index.html) into data/notes/notes.json.

Source: the single-file notes page (auto-network-electronics-notes/index.html).
Unit of output: one "card" (q-card). A card can hold several sub-questions (quiz-q)
that share one explanation, figure set and diagram.

Usage:
    python scripts/build_notes.py [path/to/index.html]

Side effects:
    - writes data/notes/notes.json
    - copies every referenced image into assets/notes/ (names kept as-is)
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SRC = Path.home() / "claude-work" / "auto-network-electronics-notes" / "index.html"
OUT_JSON = ROOT / "data" / "notes" / "notes.json"
ASSET_DIR = ROOT / "assets" / "notes"

PARTS = {
    "part1": ("1편", "네트워크통신장치정비 주관식 출제 예상문제"),
    "part2": ("2편", "네트워크통신장치정비 심화·고장진단편"),
    "part3": ("3편", "편의장치정비 주관식 출제 예상문제 모범답안"),
    "part4": ("4편", "전기·전자 장치 기초 객관식 문제"),
    "part5": ("5편", "배출가스장치정비 객관식 예상문제"),
}


def clean(text: str) -> str:
    return " ".join(text.split())


def inner_html(tag) -> str:
    return "".join(str(c) for c in tag.contents).strip()


def parse_question(quiz, index_in_card: int) -> dict:
    stem_el = quiz.select_one(".q-stem")
    if stem_el:
        for chip in stem_el.select(".lvl-chip"):
            chip.decompose()
        stem = clean(stem_el.get_text(" "))
    else:
        stem = ""

    choices = []
    for btn in quiz.select("button.choice-btn"):
        text_el = btn.select_one(".opt-text")
        choices.append(
            {
                "no": int(btn.get("data-c", len(choices))) + 1,
                "text": clean(text_el.get_text(" ")) if text_el else clean(btn.get_text(" ")),
                "correct": "correct-option" in (btn.get("class") or []),
                "wrong_reason": btn.get("data-wrong") or None,
            }
        )

    ans_el = quiz.select_one(".answer-text")
    answer = clean(ans_el.get_text(" ")) if ans_el else ""

    return {
        "sub_no": index_in_card + 1,
        "qid_source": quiz.get("data-qid"),
        "stem": stem,
        "type": "choice" if choices else "subjective",
        "choices": choices,
        "answer": answer,
        "correct_no": int(quiz["data-correct"]) + 1 if quiz.get("data-correct") not in (None, "") else None,
    }


def parse_card(card, part_key: str, card_index: int, copied: set[str], src_dir: Path) -> dict:
    num = card.select_one(".q-num")
    tag = card.select_one(".q-tag")

    figures = []
    for fig in card.select("figure.q-figure img"):
        src = fig.get("src", "")
        name = Path(src).name
        if name and (src_dir / src).exists():
            copied.add(src)
        figures.append({"src": f"assets/notes/{name}", "alt": fig.get("alt", "")})

    explanations = [inner_html(e) for e in card.select("div.explanation")]
    diagrams = [inner_html(d) for d in card.select("div.diagram-box")]

    questions = [
        parse_question(q, i) for i, q in enumerate(card.select("div.quiz-q"))
    ]

    return {
        "id": f"{part_key}-{card_index:03d}",
        "part": PARTS[part_key][0],
        "label": clean(num.get_text(" ")) if num else "",
        "topic": clean(tag.get_text(" ")) if tag else "",
        "questions": questions,
        "figures": figures,
        "explanation_html": "\n".join(explanations),
        "diagram_html": "\n".join(diagrams),
    }


def main() -> None:
    src_html = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SRC
    src_dir = src_html.parent
    soup = BeautifulSoup(src_html.read_text(encoding="utf-8"), "html.parser")

    copied: set[str] = set()
    cards = []
    for part_key in PARTS:
        section = soup.find("section", id=part_key)
        if section is None:
            raise SystemExit(f"section#{part_key} not found")
        for i, card in enumerate(section.select("div.q-card"), start=1):
            cards.append(parse_card(card, part_key, i, copied, src_dir))

    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    for src in sorted(copied):
        dst = ASSET_DIR / Path(src).name
        shutil.copy2(src_dir / src, dst)
        if dst.suffix.lower() == ".png" and shutil.which("pngquant"):
            # Near-lossless palette reduction (quality 90-100, fidelity measured ≥42 dB PSNR).
            subprocess.run(
                ["pngquant", "--quality=90-100", "--speed", "1", "--skip-if-larger", "--force",
                 "--output", str(dst), str(dst)],
                check=False,
            )

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "source": "auto-network-electronics-notes/index.html",
        "parts": [{"key": k, "part": v[0], "title": v[1]} for k, v in PARTS.items()],
        "cards": cards,
    }
    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    total_q = sum(len(c["questions"]) for c in cards)
    print(f"cards={len(cards)} sub_questions={total_q} images_copied={len(copied)}")
    for k in PARTS:
        pc = [c for c in cards if c["id"].startswith(k)]
        print(f"  {k}: cards={len(pc)} sub_questions={sum(len(c['questions']) for c in pc)}")


if __name__ == "__main__":
    main()
