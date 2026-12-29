from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(r"C:\Users\19857\xunjian")
SHOTS = ROOT / "site" / "screenshots"
OUT = ROOT / "site" / "boards"
OUT.mkdir(parents=True, exist_ok=True)

W, H = 2400, 1680
MARGIN, GAP = 64, 40
CARD_W = (W - MARGIN * 2 - GAP * 3) // 4
IMG_W = CARD_W - 18
IMG_H = round(IMG_W * 844 / 390)
TOP = 292

BG = (244, 241, 235)
INK = (29, 37, 46)
MUTED = (104, 112, 122)
LINE = (221, 214, 203)
WHITE = (255, 255, 255)
BLUE = (27, 79, 216)
WARM = (181, 80, 46)

FONT_CN = r"C:\Windows\Fonts\msyh.ttc"
FONT_CN_BOLD = r"C:\Windows\Fonts\msyhbd.ttc"
FONT_EN = r"C:\Windows\Fonts\segoeui.ttf"


def font(path, size):
    return ImageFont.truetype(path, size)


cards = [
    ("01", "登录表单优先", "顶部切换企业 / 个人，登录 / 注册支持邮箱或手机号 + 密码、手机号验证码；个人注册可申请平台管理员，管理员与总管理使用个人账号登录。", "mobile-auth.png", BLUE),
    ("02", "项目筛选可折叠", "项目大厅的筛选项默认收起，需要时再展开，首屏更快看到项目列表。", "mobile-projects.png", WARM),
    ("03", "信用中心单列分批", "四个页签改为两列；企业目录改为单列，按 12 家一批加载，可继续显示更多。", "mobile-credit.png", BLUE),
    ("04", "管理员工作台", "待核验项目、供应商和信用线索按单列排列，通过 / 驳回操作保持在卡片内。", "mobile-workbench.png", BLUE),
]

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)
d.ellipse((1730, -380, 2600, 520), outline=(230, 223, 211), width=2)
d.ellipse((1900, -210, 2500, 390), outline=(234, 228, 217), width=2)
d.line((0, 146, W, 146), fill=LINE, width=1)

d.rounded_rectangle((64, 42, 100, 78), radius=11, fill=(13, 20, 30))
d.text((82, 59), "寻", font=font(FONT_CN_BOLD, 18), fill=(233, 165, 58), anchor="mm")
d.text((116, 43), "寻建 XUNJIAN", font=font(FONT_CN_BOLD, 19), fill=INK)
d.text((116, 69), "MOBILE READY / RESPONSIVE ADAPTATION", font=font(FONT_EN, 11), fill=MUTED)
d.text((W - 64, 50), "A 苍穹蓝 · 移动端", font=font(FONT_CN, 17), fill=MUTED, anchor="ra")
d.text((W - 64, 77), "手机 / 平板 / 桌面端自适应 · 管理端同步适配", font=font(FONT_CN, 12), fill=(143, 137, 128), anchor="ra")

d.text((64, 164), "手机端也能把流程走完。", font=font(FONT_CN_BOLD, 48), fill=INK)
d.text((66, 238), "登录、找项目、看信用、进入管理员工作台；不是把桌面页面等比缩小，而是按窄屏重新排列。", font=font(FONT_CN, 17), fill=MUTED)

for i, (no, title, desc, file, accent) in enumerate(cards):
    x = MARGIN + i * (CARD_W + GAP)
    y = TOP

    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((x + 6, y + 18, x + CARD_W - 6, y + IMG_H + 16), radius=22, fill=(58, 45, 30, 42))
    shadow = shadow.filter(ImageFilter.GaussianBlur(16))
    img.paste(shadow, (0, 0), shadow)

    d.rounded_rectangle((x, y, x + CARD_W, y + IMG_H), radius=20, fill=WHITE)
    d.rounded_rectangle((x, y, x + CARD_W, y + IMG_H), radius=20, outline=(224, 216, 204), width=1)

    shot = Image.open(SHOTS / file).convert("RGB").resize((IMG_W, IMG_H), Image.LANCZOS)
    mask = Image.new("L", (IMG_W, IMG_H), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle((0, 0, IMG_W, IMG_H), radius=15, fill=255)
    img.paste(shot, (x + 9, y + 9), mask)
    d.rounded_rectangle((x + 9, y + 9, x + IMG_W + 9, y + IMG_H + 9), radius=15, outline=(225, 219, 210), width=1)

    tx = x + 4
    ty = y + IMG_H + 24
    d.rounded_rectangle((tx, ty, tx + 42, ty + 34), radius=10, fill=accent)
    d.text((tx + 21, ty + 17), no, font=font(FONT_EN, 15), fill=(255, 255, 255), anchor="mm")
    d.text((tx + 52, ty - 5), title, font=font(FONT_CN_BOLD, 22), fill=INK)

    fnt = font(FONT_CN, 14)
    lines = []
    line = ""
    for ch in desc:
        if d.textlength(line + ch, font=fnt) > CARD_W - 8:
            lines.append(line)
            line = ch
        else:
            line += ch
    if line:
        lines.append(line)
    for j, line in enumerate(lines[:3]):
        d.text((tx, ty + 39 + j * 24), line, font=fnt, fill=MUTED)

note_y = H - 74
d.line((64, note_y, W - 64, note_y), fill=LINE, width=1)
d.text((64, note_y + 18), "线上：https://xunjian.wwyl-room.cn/ · 断点：390 / 768 · 登录、项目、智能匹配、信用中心、发布、工作台均已适配", font=font(FONT_CN, 13), fill=(139, 132, 122))
d.text((W - 64, note_y + 18), "管理员工作台截图取自线上空队列状态", font=font(FONT_CN, 13), fill=(139, 132, 122), anchor="ra")

out = OUT / "mobile-overview.png"
img.save(out, optimize=True)
print(out, img.size)
