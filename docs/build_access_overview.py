from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(r"C:\Users\19857\xunjian")
SHOTS = ROOT / "site" / "screenshots"
OUT = ROOT / "site" / "boards"
OUT.mkdir(parents=True, exist_ok=True)

W, H = 2400, 1050
MARGIN, GAP = 64, 28
CARD_W = (W - MARGIN * 2 - GAP * 3) // 4
IMG_W = CARD_W - 16
IMG_H = round(IMG_W * 1000 / 1440)
TOP = 286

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
FONT_EN_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"


def font(path, size):
    return ImageFont.truetype(path, size)


def wrap(draw, text, fnt, max_width, max_lines=3):
    lines = []
    line = ""
    for ch in text:
        if draw.textlength(line + ch, font=fnt) > max_width and line:
            lines.append(line)
            line = ch
        else:
            line += ch
    if line:
        lines.append(line)
    return lines[:max_lines]


cards = [
    ("01", "访客首页锁定", "首页隐藏项目名称、企业名称与信用记录；点击项目大厅、信用中心或任意详情入口都会转跳登录。", "guest-home.png", BLUE),
    ("02", "企业登录 / 注册", "企业负责人使用邮箱 / 手机号 + 密码或短信验证码登录；可发布项目、提交供应商入驻与信用线索、锁定供货。", "auth-enterprise.png", WARM),
    ("03", "个人登录与管理员申请", "个人使用邮箱 / 手机号 + 密码或短信验证码登录；个人注册可勾选申请平台管理员，由总管理审批。", "auth-admin.png", BLUE),
    ("04", "平台工作台", "工作台只对平台管理员 / 总管理开放；企业 / 个人都看不到入口，直接访问也会被带回登录。", "workbench-admin.png", WARM),
]

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)
d.ellipse((1730, -380, 2600, 520), outline=(230, 223, 211), width=2)
d.ellipse((1900, -210, 2500, 390), outline=(234, 228, 217), width=2)
d.line((0, 146, W, 146), fill=LINE, width=1)

d.rounded_rectangle((64, 42, 100, 78), radius=11, fill=(13, 20, 30))
d.text((82, 59), "寻", font=font(FONT_CN_BOLD, 18), fill=(233, 165, 58), anchor="mm")
d.text((116, 43), "寻建 XUNJIAN", font=font(FONT_CN_BOLD, 19), fill=INK)
d.text((116, 69), "AUTH / ROLES / ACCESS CONTROL", font=font(FONT_EN, 11), fill=MUTED)
d.text((W - 64, 49), "A 苍穹蓝 · 账号与权限", font=font(FONT_CN, 17), fill=MUTED, anchor="ra")
d.text((W - 64, 76), "访客 / 个人 / 企业负责人 / 平台管理员 · 总管理", font=font(FONT_CN, 12), fill=(143, 137, 128), anchor="ra")

d.text((64, 164), "账号与权限已分层。", font=font(FONT_CN_BOLD, 48), fill=INK)
d.text((66, 236), "访客首页隐藏具体数据；个人和企业负责人使用账号登录；管理员由总管理审批，使用个人账号进入工作台。", font=font(FONT_CN, 16), fill=MUTED)

for i, (no, title, desc, file, accent) in enumerate(cards):
    x = MARGIN + i * (CARD_W + GAP)
    y = TOP

    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((x + 6, y + 14, x + CARD_W - 6, y + IMG_H + 12), radius=20, fill=(58, 45, 30, 38))
    shadow = shadow.filter(ImageFilter.GaussianBlur(14))
    img.paste(shadow, (0, 0), shadow)

    d.rounded_rectangle((x, y, x + CARD_W, y + IMG_H), radius=18, fill=WHITE)
    d.rounded_rectangle((x, y, x + CARD_W, y + IMG_H), radius=18, outline=(224, 216, 204), width=1)

    shot = Image.open(SHOTS / file).convert("RGB").resize((IMG_W, IMG_H), Image.LANCZOS)
    mask = Image.new("L", (IMG_W, IMG_H), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle((0, 0, IMG_W, IMG_H), radius=13, fill=255)
    img.paste(shot, (x + 8, y + 8), mask)
    d.rounded_rectangle((x + 8, y + 8, x + IMG_W + 8, y + IMG_H + 8), radius=13, outline=(225, 219, 210), width=1)

    tx = x + 4
    ty = y + IMG_H + 18
    d.rounded_rectangle((tx, ty, tx + 38, ty + 31), radius=9, fill=accent)
    d.text((tx + 19, ty + 16), no, font=font(FONT_EN_BOLD, 14), fill=(255, 255, 255), anchor="mm")
    d.text((tx + 48, ty - 3), title, font=font(FONT_CN_BOLD, 20), fill=INK)

    fnt = font(FONT_CN, 13)
    for j, line in enumerate(wrap(d, desc, fnt, CARD_W - 8)):
        d.text((tx, ty + 38 + j * 22), line, font=fnt, fill=MUTED)

footer_y = H - 66
d.line((64, footer_y, W - 64, footer_y), fill=LINE, width=1)
d.text((64, footer_y + 17), "线上：https://xunjian.wwyl-room.cn/ · 访客只看到聚合与锁定提示；企业 / 个人登录后才能进入项目、匹配与信用数据", font=font(FONT_CN, 13), fill=(139, 132, 122))
d.text((W - 64, footer_y + 17), "管理员与总管理均使用个人账号登录 · 系统不提供管理员代码入口", font=font(FONT_CN, 13), fill=(139, 132, 122), anchor="ra")

out = OUT / "access-overview.png"
img.save(out, optimize=True)
print(out, img.size)
