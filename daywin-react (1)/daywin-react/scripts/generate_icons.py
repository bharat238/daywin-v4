import base64
import os
import shutil
from PIL import Image, ImageDraw

def generate():
    src_path = r'c:\Users\Admin\Downloads\daywin-v4\DayWinAndroid\app\src\main\assets\daywin-icon-color.png'
    if not os.path.exists(src_path):
        raise FileNotFoundError(f"Source icon not found at {src_path}")
    
    src = Image.open(src_path).convert('RGBA')
    print(f"Loaded source image: {src.size}, {src.mode}")

    # Center is at (220.5, 206.5)
    # Crop a clean square of 410x410 centered at (220.5, 206.5)
    left = int(220.5 - 205)  # 15
    top = int(206.5 - 205)   # 1
    right = int(220.5 + 205) # 425
    bottom = int(206.5 + 205) # 411
    
    cropped = src.crop((left, top, right, bottom))
    # Supersample to 1024x1024 for pristine downscaling
    master = cropped.resize((1024, 1024), Image.Resampling.LANCZOS)
    
    # 1. Standard icon with curvy border radius (24% corner radius) on transparent canvas
    def make_curvy_icon(size):
        W = 1024
        pad = int(W * 0.02) # subtle 2% padding
        card_size = W - 2 * pad
        radius = int(card_size * 0.24)
        
        mask = Image.new('L', (W, W), 0)
        draw = ImageDraw.Draw(mask)
        draw.rounded_rectangle([pad, pad, pad + card_size, pad + card_size], radius=radius, fill=255)
        
        # Scale master to fit inside card
        card_img = master.resize((card_size, card_size), Image.Resampling.LANCZOS)
        
        im = Image.new('RGBA', (W, W), (0, 0, 0, 0))
        im.paste(card_img, (pad, pad), mask.crop((pad, pad, pad + card_size, pad + card_size)))
        
        # Subtle soft border
        border_mask = Image.new('L', (W, W), 0)
        bd = ImageDraw.Draw(border_mask)
        bd.rounded_rectangle([pad, pad, pad + card_size, pad + card_size], radius=radius, outline=255, width=4)
        im_draw = ImageDraw.Draw(im)
        im_draw.rounded_rectangle([pad, pad, pad + card_size, pad + card_size], radius=radius, outline=(230, 227, 220, 180), width=3)
        
        return im.resize((size, size), Image.Resampling.LANCZOS)

    # 2. Maskable icon: Full opaque background (#FFFFFF) with curvy card inside 80% safe zone
    def make_maskable_icon(size):
        W = 1024
        # Safe zone is 80% circle (diameter 0.8 * 1024 = 819 px)
        card_size = int(W * 0.78) # 798 px
        pad = (W - card_size) // 2
        radius = int(card_size * 0.24)
        
        mask = Image.new('L', (card_size, card_size), 0)
        draw = ImageDraw.Draw(mask)
        draw.rounded_rectangle([0, 0, card_size, card_size], radius=radius, fill=255)
        
        card_img = master.resize((card_size, card_size), Image.Resampling.LANCZOS)
        
        # Opaque white background
        im = Image.new('RGBA', (W, W), (255, 255, 255, 255))
        im.paste(card_img, (pad, pad), mask)
        
        # Subtle border for squircle card inside
        im_draw = ImageDraw.Draw(im)
        im_draw.rounded_rectangle([pad, pad, pad + card_size, pad + card_size], radius=radius, outline=(230, 227, 220, 220), width=3)
        
        return im.resize((size, size), Image.Resampling.LANCZOS)

    # 3. Apple Touch Icon: 180x180, solid white background with squircle
    def make_apple_touch_icon(size=180):
        W = 1024
        card_size = int(W * 0.92)
        pad = (W - card_size) // 2
        radius = int(card_size * 0.24)
        
        mask = Image.new('L', (card_size, card_size), 0)
        draw = ImageDraw.Draw(mask)
        draw.rounded_rectangle([0, 0, card_size, card_size], radius=radius, fill=255)
        
        card_img = master.resize((card_size, card_size), Image.Resampling.LANCZOS)
        im = Image.new('RGB', (W, W), (255, 255, 255))
        im.paste(card_img.convert('RGB'), (pad, pad), mask)
        
        return im.resize((size, size), Image.Resampling.LANCZOS)

    public_dir = os.path.abspath('public')
    icons_dir = os.path.join(public_dir, 'icons')
    os.makedirs(icons_dir, exist_ok=True)

    # Generate files
    icon_512 = make_curvy_icon(512)
    icon_192 = make_curvy_icon(192)
    icon_maskable_512 = make_maskable_icon(512)
    icon_maskable_192 = make_maskable_icon(192)
    apple_icon = make_apple_touch_icon(180)
    favicon_64 = make_curvy_icon(64)

    icon_512.save(os.path.join(icons_dir, 'icon-512.png'), 'PNG')
    icon_192.save(os.path.join(icons_dir, 'icon-192.png'), 'PNG')
    icon_maskable_512.save(os.path.join(icons_dir, 'icon-maskable-512.png'), 'PNG')
    icon_maskable_192.save(os.path.join(icons_dir, 'icon-maskable-192.png'), 'PNG')
    apple_icon.save(os.path.join(icons_dir, 'apple-touch-icon.png'), 'PNG')
    favicon_64.save(os.path.join(public_dir, 'favicon.png'), 'PNG')
    favicon_64.save(os.path.join(public_dir, 'favicon.ico'), 'ICO')

    # Copy source daywin-icon-color.png into public
    shutil.copyfile(src_path, os.path.join(public_dir, 'daywin-icon-color.png'))
    shutil.copyfile(src_path, os.path.join(icons_dir, 'daywin-icon-color.png'))

    # Generate favicon.svg embedding the exact icon
    with open(os.path.join(icons_dir, 'icon-192.png'), 'rb') as f:
        b64_icon = base64.b64encode(f.read()).decode('utf-8')

    svg_content = f'''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 192 192" width="192" height="192">
  <image width="192" height="192" href="data:image/png;base64,{b64_icon}" />
</svg>'''
    with open(os.path.join(public_dir, 'favicon.svg'), 'w', encoding='utf-8') as f:
        f.write(svg_content)

    print("All DayWin official icons generated successfully with curvy border radius!")

if __name__ == '__main__':
    generate()
