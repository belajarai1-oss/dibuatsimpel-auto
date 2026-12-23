import os
import re
import sys
import math
import pymupdf
from PIL import Image

def audit_pdf(pdf_path, preview_dir, allow_ai_skills_closing=True):
    doc = pymupdf.open(pdf_path)
    n_pages = len(doc)
    print(f"=== PDF AUDIT: {os.path.basename(pdf_path)} ({n_pages} pages) ===")

    # 1. Vector / Shading / Transparency / SMask inspection across all PDF objects
    shading_count = 0
    transparency_group_count = 0
    smask_count = 0
    alpha_lt1_count = 0

    xref_len = doc.xref_length()
    for xref in range(1, xref_len):
        obj = doc.xref_object(xref, compressed=False)
        if not obj:
            continue
        if "/Shading" in obj or "/ShadingType" in obj:
            shading_count += 1
        if "/S /Transparency" in obj or "/S/Transparency" in obj:
            transparency_group_count += 1
        if re.search(r"/SMask\s+(?!\/None\b)", obj):
            smask_count += 1
        # Check ExtGState /CA or /ca values < 1
        for m in re.finditer(r"/(CA|ca)\s+([0-9]*\.?[0-9]+)", obj):
            val = float(m.group(2))
            if val < 0.999:
                alpha_lt1_count += 1

    print(f"  Shading objects       : {shading_count}")
    print(f"  Transparency Groups   : {transparency_group_count}")
    print(f"  SMask objects         : {smask_count}")
    print(f"  Alpha (<1) ExtGStates : {alpha_lt1_count}")

    # 2. Text / Forbidden words inspection
    forbidden = {
        "2027": re.compile(r"2027", re.IGNORECASE),
        ".md": re.compile(r"\.md\b", re.IGNORECASE),
        "Markdown": re.compile(r"\bmarkdown\b", re.IGNORECASE),
        "Context Engineering": re.compile(r"context\s+engineering", re.IGNORECASE),
    }
    ai_skills_re = re.compile(r"AI\s+Skills", re.IGNORECASE)

    text_issues = []
    ai_skills_pages = []
    for i, page in enumerate(doc, start=1):
        txt = page.get_text("text")
        for label, pat in forbidden.items():
            hits = pat.findall(txt)
            if hits:
                text_issues.append(f"Page {i}: forbidden '{label}' ({len(hits)}x)")
        if ai_skills_re.search(txt):
            ai_skills_pages.append(i)

    print(f"  Forbidden text hits   : {len(text_issues)}")
    for iss in text_issues:
        print(f"    ! {iss}")
    print(f"  'AI Skills' on pages  : {ai_skills_pages}")

    # 3. Render every page to PNG + build contact sheet(s)
    os.makedirs(preview_dir, exist_ok=True)
    page_imgs = []
    for i, page in enumerate(doc, start=1):
        pix = page.get_pixmap(dpi=130, alpha=False)
        out_png = os.path.join(preview_dir, f"page_{i:02d}.png")
        pix.save(out_png)
        page_imgs.append(out_png)

    # Create contact sheets (max 6 pages per sheet: 3 cols x 2 rows for crisp readability)
    per_sheet = 6
    cols = 3
    thumb_w, thumb_h = 520, 735
    pad = 20
    sheets = []
    for s_idx in range(0, len(page_imgs), per_sheet):
        chunk = page_imgs[s_idx:s_idx + per_sheet]
        rows = math.ceil(len(chunk) / cols)
        sheet = Image.new("RGB", (cols * thumb_w + (cols + 1) * pad, rows * thumb_h + (rows + 1) * pad), (30, 41, 59))
        for j, p_path in enumerate(chunk):
            im = Image.open(p_path).convert("RGB").resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
            r = j // cols
            c = j % cols
            x = pad + c * (thumb_w + pad)
            y = pad + r * (thumb_h + pad)
            sheet.paste(im, (x, y))
        sheet_path = os.path.join(preview_dir, f"contact_sheet_{(s_idx // per_sheet) + 1}.png")
        sheet.save(sheet_path, optimize=True)
        sheets.append(sheet_path)

    print(f"  Rendered {len(page_imgs)} pages & {len(sheets)} contact sheet(s) in {preview_dir}")

    ok = (
        shading_count == 0
        and transparency_group_count == 0
        and smask_count == 0
        and alpha_lt1_count == 0
        and len(text_issues) == 0
    )
    if not allow_ai_skills_closing and ai_skills_pages:
        ok = False
    if allow_ai_skills_closing and any(p < n_pages for p in ai_skills_pages):
        print("  ! WARNING: 'AI Skills' appeared before closing page!")
        ok = False

    print(f"  OVERALL TECHNICAL AUDIT: {'PASS' if ok else 'FAIL'}")
    return 0 if ok else 1

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python audit_pdf.py <file.pdf> <preview_dir> [allow_ai_skills_closing:1|0]")
        sys.exit(1)
    allow = (sys.argv[3] == "1") if len(sys.argv) > 3 else True
    sys.exit(audit_pdf(sys.argv[1], sys.argv[2], allow))
