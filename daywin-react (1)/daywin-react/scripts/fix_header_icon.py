"""
Create a crisp, perfectly square header icon from the original DayWin icon.
- Pads the shorter side to make it square
- Outputs at 256x256 for sharp 2x/3x rendering at ~52-58px display size
- Preserves PNG transparency/quality with LANCZOS resampling
"""
from PIL import Image
import os

src = r"c:\Users\Admin\Downloads\daywin-v4\DayWinAndroid\app\src\main\assets\daywin-icon-color.png"
dst = r"c:\Users\Admin\Downloads\daywin-v4\daywin-react (1)\daywin-react\public\daywin-icon-header.png"

img = Image.open(src).convert("RGBA")
w, h = img.size
print(f"Original: {w}x{h}")

# Make it square by padding shorter side with white
side = max(w, h)
square = Image.new("RGBA", (side, side), (255, 255, 255, 255))
offset_x = (side - w) // 2
offset_y = (side - h) // 2
square.paste(img, (offset_x, offset_y), img if img.mode == "RGBA" else None)

# Resize to 256x256 for crisp rendering on high-DPI screens
final = square.resize((256, 256), Image.LANCZOS)
final.save(dst, "PNG", optimize=True)
print(f"Saved {dst} at {final.size}")
