import os
from PIL import Image

ROOT = r"D:\Internet\01_DIBUATSIMPEL"
LOGO_SRC = os.path.join(ROOT, "01-branding", "logo_aku.png")
AVATAR_SRC = os.path.join(ROOT, "01-branding", "avatar_aku.png")
OUT_DIR = os.path.join(ROOT, "tools", "flat_assets")
os.makedirs(OUT_DIR, exist_ok=True)

BACKGROUNDS = {
    "navy900": (10, 19, 38),     # #0A1326
    "navy800": (17, 34, 64),     # #112240
    "navy950": (7, 14, 29),      # #070E1D
    "white":   (255, 255, 255),  # #FFFFFF
    "surface": (245, 247, 250),  # #F5F7FA
    "mint":    (230, 250, 247),  # #E6FAF7
}

def flatten_image(src_path, prefix, size):
    img = Image.open(src_path).convert("RGBA")
    img = img.resize((size, size), Image.Resampling.LANCZOS)
    for name, rgb in BACKGROUNDS.items():
        bg = Image.new("RGB", (size, size), rgb)
        bg.paste(img, (0, 0), img)
        out_path = os.path.join(OUT_DIR, f"{prefix}_{name}.png")
        # Save as pure RGB PNG (no alpha channel -> guarantees SMask=0 in PDF!)
        bg.save(out_path, format="PNG", optimize=True)
        # Verify mode
        check = Image.open(out_path)
        assert check.mode == "RGB", f"Expected RGB, got {check.mode}"

flatten_image(LOGO_SRC, "logo", 256)
flatten_image(AVATAR_SRC, "avatar", 360)
print("Flattened solid-RGB assets created in:", OUT_DIR)
for fn in sorted(os.listdir(OUT_DIR)):
    p = os.path.join(OUT_DIR, fn)
    im = Image.open(p)
    print(f"  {fn}: {im.size} mode={im.mode}")
