#!/usr/bin/env python3
"""Step 2: Parse all Theory chapters (0~10, p.9~449) into data/theory.json."""

import glob
import json
import os
import re
import pymupdf

MARKER_RE = re.compile(r"⟦[^⟧]+⟧")
CH_MARKER_RE = re.compile(r"⟦c\s*h\s*([\d\s]+)⟧")
SEC_MARKER_RE = re.compile(r"⟦s\s*([\d\s]+)-\s*([\d\s]+)⟧")
END_MARKER_RE = re.compile(r"⟦e\s*([\d\s]+)⟧")
FOOTER_RE = re.compile(r"^자동차정비산업기사 이론·문제 총정리\s*·\s*\d+\s*$")

BLOCK_TYPES = {
    "핵심 한눈에",
    "원리 이해",
    "이야기로 이해",
    "시험 포인트",
    "주의",
    "보충",
    "정비 절차",
    "교차검증",
    "연계",
    "용어 풀이",
    "개념 깊이 보기",
    "그림 속 용어",
}


def main():
    pdf_path = glob.glob("*.pdf")[0]
    doc = pymupdf.open(pdf_path)

    manifest = {}
    if os.path.exists("data/image_manifest.json"):
        with open("data/image_manifest.json", "r", encoding="utf-8") as f:
            manifest = json.load(f)

    chapters = []
    sections = {}
    cur_ch = None
    cur_sec = None
    cur_block = None

    def flush_block():
        nonlocal cur_block
        if cur_sec is not None and cur_block is not None and cur_block["lines"]:
            cur_sec["blocks"].append(cur_block)
        cur_block = None

    def flush_sec(end_page: int):
        nonlocal cur_sec
        flush_block()
        if cur_sec is not None:
            cur_sec["end_page"] = max(cur_sec["start_page"], end_page)
            # Deduplicate images by path
            seen_paths = set()
            dedup_imgs = []
            for p in range(cur_sec["start_page"], cur_sec["end_page"] + 1):
                for img in manifest.get(str(p), []):
                    if img["path"] not in seen_paths:
                        seen_paths.add(img["path"])
                        dedup_imgs.append({"page": p, **img})
            cur_sec["images"] = dedup_imgs
            sections[cur_sec["section_id"]] = cur_sec
            if cur_ch is not None and cur_sec["section_id"] not in cur_ch["section_ids"]:
                cur_ch["section_ids"].append(cur_sec["section_id"])
        cur_sec = None

    # Pages 9..449 (0-based 8..449)
    for pno in range(8, 449):
        page_num = pno + 1
        page = doc[pno]
        blocks = sorted(page.get_text("blocks"), key=lambda b: (round(b[1], 1), b[0]))

        for x0, y0, x1, y1, txt, *_ in blocks:
            if y0 > 790:
                continue
            raw = txt.strip()
            if not raw or FOOTER_RE.match(raw):
                continue

            # Chapter start marker
            cm = CH_MARKER_RE.search(raw)
            if cm:
                flush_sec(page_num - 1)
                ch_id = cm.group(1).replace(" ", "")
                ch_title = MARKER_RE.sub("", raw).strip().replace("\n", " ")
                # Clean leading "N장" if duplicated
                ch_title = re.sub(rf"^{ch_id}장\s*", "", ch_title).strip()
                cur_ch = {
                    "chapter_id": ch_id,
                    "title": ch_title,
                    "start_page": page_num,
                    "section_ids": [],
                }
                chapters.append(cur_ch)
                continue

            # Section start marker
            sm = SEC_MARKER_RE.search(raw)
            if sm:
                flush_sec(page_num)
                c_num = sm.group(1).replace(" ", "")
                s_num = sm.group(2).replace(" ", "")
                sec_id = f"{c_num}-{s_num}"
                title = MARKER_RE.sub("", raw).strip().replace("\n", " ")
                cur_sec = {
                    "section_id": sec_id,
                    "chapter_id": c_num,
                    "title": title,
                    "textbook_ref": "",
                    "start_page": page_num,
                    "end_page": page_num,
                    "blocks": [],
                    "images": [],
                }
                continue

            # Chapter end marker
            if END_MARKER_RE.search(raw):
                flush_sec(page_num - 1)
                continue

            if cur_sec is None:
                continue

            cleaned = MARKER_RE.sub("", raw).strip()
            if not cleaned:
                continue

            if cleaned.startswith("교재\n") or cleaned == "교재":
                cur_sec["textbook_ref"] = cleaned.replace("교재\n", "").replace("\n", " / ").strip()
                continue

            if cleaned == cur_sec["section_id"]:
                continue

            lines = [ln.strip() for ln in cleaned.split("\n") if ln.strip()]
            if not lines:
                continue

            first = lines[0]
            if first in BLOCK_TYPES:
                flush_block()
                cur_block = {"type": first, "lines": lines[1:]}
            else:
                if cur_block is None:
                    cur_block = {"type": "본문", "lines": []}
                cur_block["lines"].extend(lines)

    if cur_sec is not None:
        flush_sec(449)

    os.makedirs("data", exist_ok=True)
    out_path = "data/theory.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"chapters": chapters, "sections": sections}, f, ensure_ascii=False, indent=2)

    size_kb = os.path.getsize(out_path) / 1024
    print(f"Built {len(chapters)} chapters, {len(sections)} sections -> {out_path} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
