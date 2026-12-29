from pathlib import Path
from PIL import Image
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.ns import qn
from lxml import etree

ROOT = Path(r"C:\Users\19857\xunjian")
ASSETS = ROOT / "docs" / "assets" / "competition"
PPT_ASSETS = ASSETS
OUT = ROOT / "寻建_三创赛路演PPT_初稿.pptx"

SW, SH = 13.333, 7.5
FONT = "微软雅黑"

NAVY = RGBColor(0x0B, 0x1F, 0x3A)
DEEP = RGBColor(0x06, 0x18, 0x2E)
BLUE = RGBColor(0x1B, 0x4F, 0xD8)
BLUE_LIGHT = RGBColor(0x45, 0x8D, 0xFF)
GOLD = RGBColor(0xE9, 0xA5, 0x3A)
GOLD_DARK = RGBColor(0xB8, 0x77, 0x19)
INK = RGBColor(0x15, 0x23, 0x35)
MUTED = RGBColor(0x62, 0x72, 0x87)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
WHITE_SOFT = RGBColor(0xD7, 0xE6, 0xFF)
CARD = RGBColor(0xFF, 0xFF, 0xFF)
SOFT_BLUE = RGBColor(0xEC, 0xF3, 0xFF)
SOFT_BLUE_2 = RGBColor(0xE5, 0xEE, 0xFF)
SOFT_GOLD = RGBColor(0xFF, 0xF5, 0xE4)
SOFT_GREEN = RGBColor(0xEC, 0xF8, 0xF1)
GREEN = RGBColor(0x1F, 0x7A, 0x4D)
LINE = RGBColor(0xDD, 0xE6, 0xF3)
SOFT_GRAY = RGBColor(0xF3, 0xF6, 0xFB)

prs = Presentation()
prs.slide_width = Inches(SW)
prs.slide_height = Inches(SH)
prs._element.sldSz.set("type", "screen16x9")
prs.core_properties.title = "寻建 · 三创赛项目路演"
prs.core_properties.author = "金逸寻建"
prs.core_properties.subject = "建筑建材全品类 B2B 交易前撮合与信用服务平台"

blank = prs.slide_layouts[6]


def add_slide(dark=False):
    slide = prs.slides.add_slide(blank)
    bg = PPT_ASSETS / ("bg-dark.png" if dark else "bg-light.png")
    slide.shapes.add_picture(str(bg), 0, 0, width=prs.slide_width, height=prs.slide_height)
    return slide


def no_line(shape):
    shape.line.fill.background()


def rect(slide, x, y, w, h, fill, line=None, rounded=False, radius=0.10):
    kind = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    shape = slide.shapes.add_shape(kind, Inches(x), Inches(y), Inches(w), Inches(h))
    if rounded:
        try:
            shape.adjustments[0] = radius
        except Exception:
            pass
    if fill is None:
        shape.fill.background()
    else:
        shape.fill.solid()
        shape.fill.fore_color.rgb = fill
    if line is None:
        no_line(shape)
    else:
        shape.line.color.rgb = line
        shape.line.width = Pt(0.8)
    try:
        shape.shadow.inherit = False
    except Exception:
        pass
    return shape


def text(slide, x, y, w, h, value, size=14, color=INK, bold=False,
         align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.TOP, margin=0,
         line_spacing=1.05, font=FONT):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.clear()
    tf.word_wrap = True
    tf.margin_left = Inches(margin)
    tf.margin_right = Inches(margin)
    tf.margin_top = Inches(margin)
    tf.margin_bottom = Inches(margin)
    tf.vertical_anchor = valign
    p = tf.paragraphs[0]
    p.alignment = align
    p.line_spacing = line_spacing
    p.space_after = Pt(0)
    r = p.add_run()
    r.text = str(value)
    r.font.name = font
    r.font.size = Pt(size)
    r.font.bold = bold
    r.font.color.rgb = color
    return tb


def bullets(slide, x, y, w, h, items, size=12.5, color=INK, accent=BLUE,
            gap=6, line_spacing=1.08, bullet_size=0.55):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.clear()
    tf.word_wrap = True
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.line_spacing = line_spacing
        p.space_after = Pt(gap)
        r = p.add_run()
        r.text = "● "
        r.font.name = FONT
        r.font.size = Pt(size * bullet_size)
        r.font.color.rgb = accent
        if isinstance(item, tuple):
            lead, body = item
            if lead:
                rr = p.add_run()
                rr.text = lead
                rr.font.name = FONT
                rr.font.size = Pt(size)
                rr.font.bold = True
                rr.font.color.rgb = color
            rr = p.add_run()
            rr.text = body
            rr.font.name = FONT
            rr.font.size = Pt(size)
            rr.font.color.rgb = color
        else:
            rr = p.add_run()
            rr.text = str(item)
            rr.font.name = FONT
            rr.font.size = Pt(size)
            rr.font.color.rgb = color
    return tb


def brand_mark(slide, x=0.66, y=0.30, size=0.30):
    rect(slide, x, y, size, size, BLUE, rounded=True, radius=0.28)
    text(slide, x, y + 0.01, size, size - 0.02, "寻", 8.5, WHITE, True,
         PP_ALIGN.CENTER, MSO_ANCHOR.MIDDLE)


def header(slide, eyebrow, title, subtitle=None):
    brand_mark(slide)
    text(slide, 1.08, 0.35, 9.8, 0.24, eyebrow, 9.3, BLUE, True)
    text(slide, 0.66, 0.61, 12.0, 0.68, title, 23.2, NAVY, True, line_spacing=0.98)
    rect(slide, 0.66, 1.34, 0.55, 0.045, GOLD)
    if subtitle:
        text(slide, 0.66, 1.43, 12.0, 0.33, subtitle, 11.6, MUTED, line_spacing=1.0)


def footer(slide, number, total=17, dark=False):
    if dark:
        return
    rect(slide, 0.66, 7.12, 12.0, 0.012, LINE)
    text(slide, 0.66, 7.19, 6.0, 0.2, "寻建 XUNJIAN · 三创赛项目路演", 8.0,
         RGBColor(0x8A, 0x98, 0xAB))
    text(slide, 11.0, 7.19, 1.66, 0.2, f"{number:02d} / {total:02d}", 8.0,
         RGBColor(0x8A, 0x98, 0xAB), align=PP_ALIGN.RIGHT)


def caption(slide, x, y, w, value="界面截图为本地虚拟演示数据 · 品牌与页面均为寻建"):
    text(slide, x, y, w, 0.2, value, 7.9, RGBColor(0x8A, 0x98, 0xAB))


def add_picture_fit(slide, path, x, y, max_w, max_h, align="left", valign="top"):
    with Image.open(path) as im:
        iw, ih = im.size
    scale = min(max_w / iw, max_h / ih)
    w = iw * scale
    h = ih * scale
    if align == "center":
        x = x + (max_w - w) / 2
    elif align == "right":
        x = x + (max_w - w)
    if valign == "center":
        y = y + (max_h - h) / 2
    elif valign == "bottom":
        y = y + (max_h - h)
    slide.shapes.add_picture(str(path), Inches(x), Inches(y), width=Inches(w), height=Inches(h))
    return x, y, w, h


def pill(slide, x, y, w, h, label, fill, color, size=9.2, bold=True, border=None):
    rect(slide, x, y, w, h, fill, line=border, rounded=True, radius=0.5)
    text(slide, x + 0.04, y, w - 0.08, h, label, size, color, bold,
         PP_ALIGN.CENTER, MSO_ANCHOR.MIDDLE)


def number_badge(slide, x, y, label, fill=BLUE, size=0.45, color=WHITE):
    rect(slide, x, y, size, size, fill, rounded=True, radius=0.5)
    text(slide, x, y + 0.005, size, size - 0.01, label, 10.5 if len(label) < 3 else 8.5,
         color, True, PP_ALIGN.CENTER, MSO_ANCHOR.MIDDLE)


def add_notes(slide, value):
    slide.notes_slide.notes_text_frame.text = value


def table(slide, x, y, w, h, rows, col_widths, header_row=True, font_size=9.8,
          header_size=10.2, first_col_bold=True, highlight_col=None,
          row_height=None):
    shape = slide.shapes.add_table(len(rows), len(rows[0]), Inches(x), Inches(y), Inches(w), Inches(h))
    tbl = shape.table
    for i, cw in enumerate(col_widths):
        tbl.columns[i].width = Inches(cw)
    if row_height:
        for i, rh in enumerate(row_height):
            tbl.rows[i].height = Inches(rh)
    for ri, row in enumerate(rows):
        for ci, value in enumerate(row):
            cell = tbl.cell(ri, ci)
            cell.margin_left = Inches(0.07)
            cell.margin_right = Inches(0.06)
            cell.margin_top = Inches(0.035)
            cell.margin_bottom = Inches(0.035)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.fill.solid()
            if ri == 0 and header_row:
                cell.fill.fore_color.rgb = NAVY
                color, bold, size = WHITE, True, header_size
            else:
                if ci == highlight_col:
                    cell.fill.fore_color.rgb = SOFT_BLUE_2
                    color, bold, size = NAVY, True, font_size
                else:
                    cell.fill.fore_color.rgb = CARD if ri % 2 == 1 else SOFT_GRAY
                    color, bold, size = INK, first_col_bold and ci == 0, font_size
            tf = cell.text_frame
            tf.word_wrap = True
            tf.clear()
            p = tf.paragraphs[0]
            p.line_spacing = 1.0
            p.space_after = Pt(0)
            r = p.add_run()
            r.text = str(value)
            r.font.name = FONT
            r.font.size = Pt(size)
            r.font.bold = bold
            r.font.color.rgb = color
    return tbl


# ------------------------------------------------------------
# 01 Cover
# ------------------------------------------------------------
slide = add_slide(True)
text(slide, 0.68, 0.80, 6.2, 0.32,
     "第十七届全国大学生电子商务“创新、创意及创业”挑战赛", 9.9, WHITE_SOFT)
text(slide, 0.68, 1.18, 4.2, 0.28, "常规赛 · 工业电子商务", 10.0, GOLD, True)
text(slide, 0.55, 1.58, 5.6, 1.1, "寻建", 61, WHITE, True, line_spacing=0.9)
text(slide, 0.68, 2.66, 5.0, 0.30, "XUNJIAN", 13.5, RGBColor(0xA9, 0xCB, 0xFF), True)
text(slide, 0.68, 3.16, 5.85, 0.92,
     "建筑建材全品类 B2B\n交易前撮合与信用服务平台", 17.8, WHITE, True, line_spacing=1.02)
text(slide, 0.68, 4.18, 5.8, 0.55, "不作交易，只做精准对接。", 22.0, GOLD, True)
rect(slide, 0.68, 4.94, 0.70, 0.045, GOLD)
text(slide, 0.68, 5.20, 5.7, 0.32, "项目路演  ｜  2026.12", 11.0, WHITE_SOFT)
text(slide, 0.68, 6.16, 6.2, 0.30,
     "参赛团队：金逸寻建  ｜  浙江工业大学", 10.5, WHITE_SOFT)
add_picture_fit(slide, ASSETS / "supply.png", 6.95, 1.15, 5.8, 5.25, align="center")
text(slide, 7.18, 6.55, 5.35, 0.20, "页面截图为本地虚拟演示数据", 7.9, WHITE_SOFT)
add_notes(slide,
          "开场：寻建不是一个交易平台，而是建筑项目采购前的全品类撮合与信用服务。先把这句话说清楚，后面所有功能都为它服务。")

# ------------------------------------------------------------
# 02 One-pager
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "01 / PROJECT AT A GLANCE", "一个项目，一张清单，多个供应商",
       "寻建不是另一个钢铁交易平台，而是建筑项目的全品类采购入口。")
card_specs = [
    ("我们做什么", "把项目需求拆成多材料清单，让多个供应商主动搜索项目并提交报价。", SOFT_BLUE),
    ("我们不做", "不碰资金、不做自营、不做担保；交易与履约留给买卖双方。", SOFT_GOLD),
    ("为什么不同", "全品类覆盖 × 多供应商报价 × 风险与信用；平台做交易前的“找”和“信”。", SOFT_GREEN),
]
for i, (label, body, fill) in enumerate(card_specs):
    y = 1.88 + i * 1.40
    rect(slide, 0.66, y, 5.8, 1.22, fill, rounded=True, radius=0.10)
    text(slide, 0.88, y + 0.16, 2.0, 0.23, label, 9.3, BLUE if i != 1 else GOLD_DARK, True)
    text(slide, 0.88, y + 0.49, 5.25, 0.64, body, 11.2, INK, line_spacing=1.10)
text(slide, 0.68, 6.22, 5.7, 0.25, "平台已上线：xunjian.wwyl-room.cn", 9.4, MUTED)
add_picture_fit(slide, ASSETS / "home.png", 6.92, 1.82, 5.72, 4.45)
caption(slide, 6.92, 6.34, 5.7, "首页截图 · 本地虚拟演示数据")
footer(slide, 2)
add_notes(slide,
          "一页看懂：全品类、多供应商、风险与信用。我们不做资金和交易，做的是采购前的信息撮合和信任建设。")

# ------------------------------------------------------------
# 03 Market
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "02 / MARKET", "建材采购的下一站，是项目侧的全品类入口",
       "钢铁平台已经成熟，但一个项目要买的不止钢铁。")
market_cards = [
    ("01", "品类分散", "一个项目同时需要钢材、混凝土、砂石、脚手架、防水等，跨平台找供应商。"),
    ("02", "决策分散", "多家询价、电话和微信沟通，价格、交期、质量很难放在一张表里比较。"),
    ("03", "信任分散", "资质、履约与属地信用分散，采购前缺少可核验的信用依据。"),
]
for i, (num, label, body) in enumerate(market_cards):
    y = 1.88 + i * 1.36
    rect(slide, 0.66, y, 6.05, 1.18, CARD, line=LINE, rounded=True, radius=0.08)
    text(slide, 0.88, y + 0.16, 0.42, 0.32, num, 13.5, GOLD_DARK, True)
    text(slide, 1.35, y + 0.16, 4.9, 0.25, label, 11.2, NAVY, True)
    text(slide, 1.35, y + 0.47, 4.95, 0.56, body, 10.6, INK, line_spacing=1.08)
metrics = [
    ("全国建材市场规模", "XXX", "亿元", "来源：XXX（待补）"),
    ("目标区域市场", "XXX", "亿元", "来源：XXX（待补）"),
    ("目标项目方", "XXX", "家", "来源：XXX（待补）"),
]
for i, (label, value, unit, source) in enumerate(metrics):
    y = 1.88 + i * 1.31
    rect(slide, 7.05, y, 5.62, 1.10, CARD, line=LINE, rounded=True, radius=0.08)
    text(slide, 7.26, y + 0.14, 3.6, 0.22, label, 9.4, MUTED)
    text(slide, 7.26, y + 0.39, 1.75, 0.56, value, 27.0, GOLD_DARK, True)
    text(slide, 8.62, y + 0.55, 0.8, 0.3, unit, 11.0, INK, True)
    text(slide, 9.72, y + 0.47, 2.75, 0.36, source, 8.7, RGBColor(0x8A, 0x98, 0xAB), align=PP_ALIGN.RIGHT)
rect(slide, 0.66, 6.00, 12.0, 0.60, SOFT_BLUE, rounded=True, radius=0.2)
text(slide, 0.90, 6.11, 11.5, 0.30,
     "钢银 / 我的钢铁网覆盖钢铁；寻建补的是项目采购跨品类的匹配与信用层。", 10.8, BLUE, True)
text(slide, 0.68, 6.78, 5.8, 0.2, "XXX 为待补真实数据；来源与年份由团队补充。", 8.2, RGBColor(0x8A, 0x98, 0xAB))
footer(slide, 3)
add_notes(slide,
          "市场页把重点放在结构变化：钢铁平台解决的是钢铁，但项目采购天然跨品类。这里的市场规模、区域市场和目标用户数，全部用 XXX 占位，等你们补充可靠来源和年份。")

# ------------------------------------------------------------
# 04 Pain points
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "03 / PAIN POINTS", "两类用户，一个共同的难题：找到对的人，判断能不能信",
       "项目方要“找得多、比得快”；供应商要“被看见、被信任”。")
buyer_card = [
    "一个项目要跨多个品类找供应商",
    "报价口径不一，电话微信难比较",
    "质量与信用靠经验、靠熟人",
    "急货、库存风险难判断",
]
supplier_card = [
    "项目线索分散，业务员靠一家家跑",
    "急货、库存缺少规范出口",
    "报价和信用展示没有统一载体",
    "中小供应商难被项目方看见",
]
for idx, (title, items, fill, accent) in enumerate([
    ("项目方", buyer_card, SOFT_BLUE, BLUE),
    ("供应商", supplier_card, SOFT_GREEN, GREEN),
]):
    x = 0.66 + idx * 6.14
    rect(slide, x, 1.84, 5.84, 3.55, fill, rounded=True, radius=0.07)
    pill(slide, x + 0.28, 1.98, 1.15, 0.32, title, CARD, accent, size=9.2)
    bullets(slide, x + 0.30, 2.53, 5.20, 2.05, items, size=11.4, color=INK, accent=accent, gap=8)
    scenario = "典型场景：一个项目同时采购钢材、混凝土、砂石。" if idx == 0 else "典型场景：一批急货，找不到合适的项目。"
    text(slide, x + 0.30, 4.80, 5.15, 0.28, scenario, 9.3, accent, True)
rect(slide, 0.66, 5.64, 12.0, 0.92, CARD, line=LINE, rounded=True, radius=0.12)
text(slide, 0.90, 5.80, 11.5, 0.26, "现有流程", 8.8, MUTED, True)
text(slide, 0.90, 6.07, 11.3, 0.30,
     "熟人介绍 / 电话 / 微信群  →  多个平台切换  →  线下凭经验判断", 10.8, NAVY, True)
text(slide, 0.68, 6.73, 7.0, 0.22, "用户访谈与调研样本：XXX 份（待补）", 8.2, RGBColor(0x8A, 0x98, 0xAB))
footer(slide, 4)
add_notes(slide,
          "痛点要从两边讲：项目方找得累、比得慢；供应商有货有产能，却很难被项目方看见。寻建切入的是交易前这一段。")

# ------------------------------------------------------------
# 05 Solution flow
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "04 / SOLUTION", "把项目需求，变成一张多个供应商都能响应的清单",
       "平台做交易前服务：不碰资金，不替代买卖双方成交。")
steps = [
    ("01", "项目发布", "多材料 / 风险等级 / 交期"),
    ("02", "平台拆解", "品类 / 规格 / 数量 / 目标价"),
    ("03", "多供应商响应", "搜索项目 / 报名 / 报价"),
    ("04", "比较与选择", "价格 / 交期 / 质量 / 信用"),
    ("05", "线下对接", "平台不碰资金"),
]
card_w = 2.15
card_gap = 0.22
start_x = 0.80
for i, (num, label, body) in enumerate(steps):
    x = start_x + i * (card_w + card_gap)
    rect(slide, x, 1.88, card_w, 2.55, CARD, line=LINE, rounded=True, radius=0.09)
    number_badge(slide, x + 0.18, 2.05, num, BLUE, 0.40)
    text(slide, x + 0.18, 2.65, card_w - 0.30, 0.48, label, 12.0, NAVY, True, line_spacing=1.0)
    text(slide, x + 0.18, 3.24, card_w - 0.30, 0.63, body, 9.8, MUTED, line_spacing=1.1)
    if i < 4:
        arrow = slide.shapes.add_shape(MSO_SHAPE.CHEVRON, Inches(x + card_w + 0.03), Inches(2.98), Inches(0.17), Inches(0.30))
        arrow.fill.solid(); arrow.fill.fore_color.rgb = GOLD
        no_line(arrow)
        try:
            arrow.shadow.inherit = False
        except Exception:
            pass
highlights = [
    ("全品类", "钢材 / 混凝土 / 砂石 / 脚手架 / 防水 / 门窗"),
    ("多供应商", "一个项目、多个供应商、多个报价"),
    ("交易前信用", "风险分级 / 质量等级 / 信用档案"),
]
for i, (label, body) in enumerate(highlights):
    x = 0.80 + i * 4.06
    fill = SOFT_GOLD if i == 1 else SOFT_BLUE
    rect(slide, x, 4.94, 3.80, 1.15, fill, rounded=True, radius=0.10)
    text(slide, x + 0.22, 5.12, 3.35, 0.25, label, 10.3, GOLD_DARK if i == 1 else BLUE, True)
    text(slide, x + 0.22, 5.44, 3.30, 0.45, body, 9.7, INK, line_spacing=1.05)
text(slide, 0.82, 6.40, 8.6, 0.25, "平台只做交易前；交易、付款、履约由买卖双方线下完成。", 9.5, MUTED)
footer(slide, 5)
add_notes(slide,
          "五步流程：发布、拆解、响应、比较、线下对接。这里要强调两个点：一个项目可以有多个供应商响应；平台不碰资金。")

# ------------------------------------------------------------
# 06 Product risk
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "05 / PRODUCT · RISK", "场景一：高安全项目，自动屏蔽急售与经济型",
       "风险等级不是展示标签，而是匹配规则的一部分。")
add_picture_fit(slide, ASSETS / "match-high.png", 0.62, 1.78, 5.75, 4.86)
caption(slide, 0.72, 6.69, 5.45, "智能匹配：高安全项目只显示高品质常规货源 · 本地演示数据")
risk_blocks = [
    ("风险分级", "自建 / 小型 · 一般房建 / 市政 · 桥梁 / 隧道 / 主体结构"),
    ("高安全项目", "急售、经济型自动屏蔽；只展示高品质常规货源"),
    ("低 / 中风险项目", "可看急售 / 经济型，但必须显示质量等级、使用限制与价格提示"),
]
for i, (label, body) in enumerate(risk_blocks):
    y = 1.82 + i * 1.20
    rect(slide, 6.60, y, 6.05, 1.00, CARD, line=LINE, rounded=True, radius=0.08)
    text(slide, 6.82, y + 0.14, 2.0, 0.23, label, 9.5, BLUE, True)
    text(slide, 6.82, y + 0.43, 5.54, 0.44, body, 10.7, INK, line_spacing=1.05)
rect(slide, 6.60, 5.55, 6.05, 0.78, SOFT_BLUE, rounded=True, radius=0.16)
text(slide, 6.82, 5.70, 5.6, 0.44,
     "匹配评分：规模 25% · 运距 15% · 报价 25% · 质量 15% · 资质 20%", 9.5, BLUE, True)
footer(slide, 6)
add_notes(slide,
          "这一页直接展示产品：高安全项目只展示高品质常规货源，急售和经济型会被自动屏蔽。风险等级不是装饰，是规则。")

# ------------------------------------------------------------
# 07 Product full category
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "06 / PRODUCT · FULL CATEGORY", "场景二：全品类货源大厅，一条项目清单找到多种供给",
       "从钢材到混凝土、砂石、脚手架；常用建材，一站匹配。")
add_picture_fit(slide, ASSETS / "supply.png", 0.62, 1.78, 5.75, 4.86)
caption(slide, 0.72, 6.69, 5.45, "货源大厅：品类筛选 + 常规 / 急售分区 · 本地演示数据")
full_items = [
    ("多品类", "钢材、混凝土、砂石、脚手架、防水、门窗等常用建材"),
    ("多供应商", "同一材料，多家供应商可选、可比"),
    ("证据化", "批次、仓库、生产日期、检测说明、实物图片"),
    ("分区清晰", "常规 / 急售分区；质量 A / B / C 分级"),
]
for i, (label, body) in enumerate(full_items):
    y = 1.86 + i * 1.07
    rect(slide, 6.58, y, 6.07, 0.88, CARD, line=LINE, rounded=True, radius=0.08)
    text(slide, 6.80, y + 0.12, 1.55, 0.22, label, 9.4, BLUE, True)
    text(slide, 6.80, y + 0.37, 5.55, 0.40, body, 10.5, INK, line_spacing=1.0)
text(slide, 6.62, 6.27, 6.0, 0.25,
     "搜索 / 筛选：品类 · 地区 · 急售 · 质量等级", 9.2, MUTED)
footer(slide, 7)
add_notes(slide,
          "这一页是全品类和更多供应商的集中展示。货源大厅的品类筛选、批次证据和质量等级，是我们和钢铁垂直平台真正的差异。")

# ------------------------------------------------------------
# 08 Product quotes
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "07 / PRODUCT · QUOTES", "场景三：一个项目，多家供应商报价，直接比较",
       "把电话和微信里的报价，变成一张项目方可比较的表。")
add_picture_fit(slide, ASSETS / "project-quotes.png", 0.62, 1.78, 5.55, 5.02)
caption(slide, 0.72, 6.85, 5.6, "项目详情：多家供应商对同一材料报价 · 本地演示数据")
quote_items = [
    ("多供应商", "多家供应商可对同一项目、同一材料提交报价"),
    ("可比较", "价格、交期、质量等级、供应商信用同屏"),
    ("有规则", "同一供应商同一材料保留 1 条报价；高安全项目屏蔽急售 / 经济型"),
    ("实际价值", "项目方少打电话、少做表，供应商多一条项目线索"),
]
for i, (label, body) in enumerate(quote_items):
    y = 1.86 + i * 1.06
    rect(slide, 6.50, y, 6.13, 0.88, CARD, line=LINE, rounded=True, radius=0.08)
    text(slide, 6.72, y + 0.12, 1.55, 0.22, label, 9.4, BLUE, True)
    text(slide, 6.72, y + 0.37, 5.62, 0.40, body, 10.4, INK, line_spacing=1.0)
text(slide, 6.55, 6.28, 6.0, 0.25, "报价是信息，不是交易；平台不碰资金。", 9.2, MUTED)
footer(slide, 8)
add_notes(slide,
          "多供应商报名和报价，是这个平台最实际的价值之一。项目方可以比较；供应商可以主动找项目。平台只提供报价信息，不碰资金。")

# ------------------------------------------------------------
# 09 Urgent
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "08 / PRODUCT · URGENT", "急售专区：创新加分项，不是主故事",
       "这是差异化的特色场景，不是平台唯一卖点。")
pill(slide, 11.34, 1.34, 1.25, 0.32, "加分项", SOFT_GOLD, GOLD_DARK, size=9.0)
add_picture_fit(slide, ASSETS / "supply-urgent.png", 0.62, 1.78, 5.75, 4.86)
caption(slide, 0.72, 6.69, 5.45, "急售货源：原因、批次、使用限制与质量提示 · 本地演示数据")
urgent_items = [
    ("为什么存在", "锈蚀、库存、资金周转、规格不符，产生“急出”需求"),
    ("如何控制", "急售原因、批次、仓库、生产日期、使用限制、实物图片、人工核验"),
    ("如何展示", "非高安全项目（低 / 中风险）可见；必须带质量提示；高安全项目自动屏蔽"),
    ("平台边界", "不统一质检；价格异常只提示、不自动下架；交易与责任由双方确认"),
]
for i, (label, body) in enumerate(urgent_items):
    y = 1.84 + i * 1.07
    rect(slide, 6.58, y, 6.05, 0.89, CARD, line=LINE, rounded=True, radius=0.08)
    text(slide, 6.80, y + 0.12, 1.55, 0.22, label, 9.4, GOLD_DARK, True)
    text(slide, 6.80, y + 0.37, 5.55, 0.44, body, 10.4, INK, line_spacing=1.0)
footer(slide, 9)
add_notes(slide,
          "急售是创新亮点，但不要讲成主线。它必须和质量分级、项目风险、证据、人工核验一起讲，否则就会被误解成清库存或低价甩卖。")

# ------------------------------------------------------------
# 10 Competition
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "09 / COMPETITION", "不是另一个钢银，而是项目采购的全品类入口",
       "竞品不是替代关系，而是不同入口。")
comp_rows = [
    ["维度", "钢银", "我的钢铁网", "寻建"],
    ["侧重", "钢铁现货交易 / 供应链服务", "钢铁行业资讯 / 价格数据", "建筑项目全品类交易前撮合与信用服务"],
    ["核心品类", "以钢铁为主", "以钢铁为主", "钢材、混凝土、砂石、脚手架、防水、门窗等"],
    ["用户动作", "看价格、找资源、交易", "看行情、查数据、读资讯", "发项目、找货源、多供应商报价、看信用"],
    ["资金边界", "交易 / 供应链服务", "资讯 / 数据服务", "不碰资金、不介入贸易"],
]
table(slide, 0.66, 1.86, 12.0, 3.62, comp_rows, [1.25, 3.35, 3.35, 4.05],
      highlight_col=3, font_size=9.6, header_size=10.0,
      row_height=[0.55, 0.79, 0.79, 0.79, 0.79])
rect(slide, 0.66, 5.82, 12.0, 0.80, SOFT_BLUE, rounded=True, radius=0.18)
text(slide, 0.92, 5.96, 11.4, 0.46,
     "钢银 / 我的钢铁网解决“钢铁怎么交易、价格怎么看”；寻建解决“项目要买多种建材时找谁、怎么比、怎么信”。", 10.7, BLUE, True, line_spacing=1.0)
text(slide, 0.68, 6.77, 6.5, 0.20, "公开资料整理，具体以各平台实际服务为准。", 8.1, RGBColor(0x8A, 0x98, 0xAB))
footer(slide, 10)
add_notes(slide,
          "竞品页要把两个平台分开看：钢银偏钢铁现货交易和供应链，我的钢铁网偏钢铁资讯和价格数据。我们不是在钢铁交易上正面竞争，而是在项目采购的全品类入口上补位。")

# ------------------------------------------------------------
# 11 Innovation
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "10 / INNOVATION", "三个创新点，全部围绕“实际有用”",
       "不追逐“最低价竞拍”，先把项目采购的真实流程做顺。")
innovations = [
    ("01", "全品类项目清单", "从钢铁单品类，走向项目多品类；项目方一次发布，多类材料一起被看见。", "全品类"),
    ("02", "一项目多供应商", "多家供应商对同一项目材料报价；价格、交期、质量、信用同屏比较。", "多供应商"),
    ("03", "风险 / 质量 / 信用", "高安全项目不看急售 / 经济型；急售必须有证据；供应商信用可查。", "加分项：急售"),
]
for i, (num, title, body, tag) in enumerate(innovations):
    x = 0.66 + i * 4.01
    rect(slide, x, 1.86, 3.80, 3.55, CARD, line=LINE, rounded=True, radius=0.08)
    text(slide, x + 0.22, 2.04, 0.8, 0.50, num, 24.0, GOLD if i == 2 else BLUE, True)
    text(slide, x + 0.22, 2.68, 3.25, 0.28, title, 12.0, NAVY, True)
    text(slide, x + 0.22, 3.10, 3.20, 1.15, body, 10.4, INK, line_spacing=1.10)
    pill(slide, x + 0.22, 4.63, 1.45 if i == 2 else 1.05, 0.30, tag,
         SOFT_GOLD if i == 2 else SOFT_BLUE, GOLD_DARK if i == 2 else BLUE, size=8.5)
rect(slide, 0.66, 5.66, 12.0, 0.78, SOFT_GREEN, rounded=True, radius=0.18)
text(slide, 0.90, 5.80, 11.5, 0.42,
     "壁垒（早期）：项目侧数据结构 + 供应商审核与信用记录 + 双边网络；越用越准。", 10.4, GREEN, True)
footer(slide, 11)
add_notes(slide,
          "三个创新点其实是一条链：全品类项目清单、多供应商报价、风险质量和信用。急售只是这条链上的一个小场景，是加分项，不要让它盖过主线。")

# ------------------------------------------------------------
# 12 Business model
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "11 / BUSINESS MODEL", "先做撮合与信用，再收服务费；不靠交易抽佣",
       "基础撮合免费，先跑通双边网络；付费点在“可信”与“效率”。")
revenues = [
    ("01", "供应商认证 / 会员", "XXX 元/年", "认证、信用展示、项目线索"),
    ("02", "增值曝光 / 推荐", "XXX / 次", "优先展示、项目推荐"),
    ("03", "企业信用 / 数据服务", "XXX / 份", "信用报告、行业数据"),
    ("04", "检测 / 质检合作导流", "XXX%", "与检测 / 质检机构合作分成"),
]
for i, (num, title, price, body) in enumerate(revenues):
    x = 0.66 + i * 3.02
    rect(slide, x, 1.86, 2.80, 2.45, CARD, line=LINE, rounded=True, radius=0.08)
    number_badge(slide, x + 0.20, 2.02, num, BLUE, 0.36)
    text(slide, x + 0.20, 2.56, 2.38, 0.50, title, 10.5, NAVY, True, line_spacing=0.98)
    text(slide, x + 0.20, 3.15, 2.35, 0.40, price, 17.5, GOLD_DARK, True)
    text(slide, x + 0.20, 3.66, 2.30, 0.50, body, 9.0, MUTED, line_spacing=1.05)
rect(slide, 0.66, 4.68, 5.86, 1.12, SOFT_GREEN, rounded=True, radius=0.10)
text(slide, 0.88, 4.86, 5.3, 0.24, "三不", 10.0, GREEN, True)
text(slide, 0.88, 5.17, 5.35, 0.38, "不碰交易资金   /   不自营贸易   /   不做资金池", 10.4, INK, True)
rect(slide, 6.74, 4.68, 5.90, 1.12, SOFT_BLUE, rounded=True, radius=0.10)
text(slide, 6.96, 4.86, 5.3, 0.24, "先验证什么", 10.0, BLUE, True)
text(slide, 6.96, 5.17, 5.35, 0.38, "付费意愿   /   客单价 XXX   /   毛利率 XXX%", 10.4, INK, True)
text(slide, 0.68, 6.10, 11.5, 0.26,
     "收费方式与金额待真实试点验证；先免费积累双边网络，再验证认证、曝光与数据服务。", 9.3, MUTED)
footer(slide, 12)
add_notes(slide,
          "商业模式我们刻意不写交易抽佣，因为平台不碰资金。收入来自服务：认证会员、增值曝光、信用数据、检测导流；但收费方式和单价全部待试点验证，PPT 里用 XXX 占位。")

# ------------------------------------------------------------
# 13 Traction / 60 days
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "12 / TRACTION & NEXT 60 DAYS", "两个月验证：把“能用”变成“有人在用”",
       "产品闭环已经跑通；接下来的 60 天，只做真实用户与真实数据。")
add_picture_fit(slide, ASSETS / "workbench.png", 0.62, 1.80, 5.15, 4.38)
caption(slide, 0.72, 6.23, 5.2, "平台工作台：项目 / 供应商 / 货源核验闭环 · 本地演示数据")
rect(slide, 5.98, 1.84, 6.64, 1.22, CARD, line=LINE, rounded=True, radius=0.08)
text(slide, 6.20, 2.00, 1.0, 0.25, "现在", 9.4, BLUE, True)
text(slide, 6.20, 2.30, 6.15, 0.58,
     "平台已上线：项目 / 货源 / 匹配 / 信用 / 审核 / 报价闭环已跑通。", 10.7, INK, True, line_spacing=1.05)
timeline = [
    ("W1—2", "访谈与定位", "真实用户访谈、锁定试点名单"),
    ("W3—4", "真实试点", "供应商入驻、项目方试用、真实报价"),
    ("W5—6", "数据复盘", "线下成交 / 意向、反馈、商业模式与收费验证"),
    ("W7—8", "材料答辩", "计划书 / PPT / 演示视频 / 模拟答辩"),
]
for i, (week, label, body) in enumerate(timeline):
    y = 3.34 + i * 0.67
    rect(slide, 6.02, y, 6.52, 0.54, CARD if i % 2 == 0 else SOFT_GRAY, line=LINE if i % 2 != 0 else None, rounded=True, radius=0.12)
    text(slide, 6.18, y + 0.12, 0.62, 0.24, week, 8.8, GOLD_DARK, True)
    text(slide, 6.90, y + 0.12, 1.35, 0.24, label, 9.4, NAVY, True)
    text(slide, 8.30, y + 0.12, 3.95, 0.24, body, 9.0, MUTED)
text(slide, 6.02, 6.05, 4.0, 0.22, "只验证三件事：有人用、有反馈、有付费意愿。", 8.9, MUTED)
traction_metrics = [
    ("供应商", "XXX", "家"),
    ("项目方", "XXX", "家"),
    ("货源", "XXX", "条"),
    ("报价", "XXX", "条"),
    ("访谈", "XXX", "份"),
]
for i, (label, value, unit) in enumerate(traction_metrics):
    x = 0.66 + i * 2.42
    rect(slide, x, 6.48, 2.22, 0.48, SOFT_BLUE, rounded=True, radius=0.20)
    text(slide, x + 0.12, 6.59, 1.0, 0.20, label, 8.4, BLUE, True)
    text(slide, x + 0.87, 6.54, 0.65, 0.26, value, 11.2, GOLD_DARK, True)
    text(slide, x + 1.56, 6.59, 0.45, 0.20, unit, 8.4, BLUE)
footer(slide, 13)
add_notes(slide,
          "这一页是给团队的实话：产品已经完成，但真实数据还是 XXX。两个月里只做三件事：真实用户、真实反馈、真实付费意愿。")

# ------------------------------------------------------------
# 14 Financials
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "13 / FINANCIALS", "财务预测：轻资产、服务收费、现金流优先",
       "不靠交易抽佣；所有金额待真实试点后填写。")
fin_rows = [
    ["指标", "第 1 年", "第 2 年", "第 3 年"],
    ["营业收入（万元）", "XXX", "XXX", "XXX"],
    ["营业成本（万元）", "XXX", "XXX", "XXX"],
    ["净利润（万元）", "XXX", "XXX", "XXX"],
    ["付费供应商（家）", "XXX", "XXX", "XXX"],
    ["毛利率", "XXX%", "XXX%", "XXX%"],
]
table(slide, 0.66, 1.86, 7.05, 3.80, fin_rows, [2.05, 1.66, 1.67, 1.67],
      font_size=10.0, header_size=10.2, row_height=[0.55, 0.65, 0.65, 0.65, 0.65, 0.65])
rect(slide, 8.08, 1.86, 4.55, 1.62, CARD, line=LINE, rounded=True, radius=0.08)
text(slide, 8.30, 2.03, 4.0, 0.24, "收入结构（待试点验证）", 9.4, BLUE, True)
text(slide, 8.30, 2.40, 4.0, 0.90,
     "会员 / 认证  XXX%\n增值服务  XXX%\n数据 / 检测  XXX%", 10.2, INK, line_spacing=1.25)
rect(slide, 8.08, 3.72, 4.55, 1.80, CARD, line=LINE, rounded=True, radius=0.08)
text(slide, 8.30, 3.89, 4.0, 0.24, "资金需求（若融资）", 9.4, BLUE, True)
text(slide, 8.30, 4.22, 4.0, 1.10,
     "XXX 万元\n产品研发 XXX%\n市场拓展 XXX%\n行业合作 XXX%", 10.2, INK, line_spacing=1.22)
rect(slide, 0.66, 5.95, 12.0, 0.62, SOFT_GOLD, rounded=True, radius=0.20)
text(slide, 0.90, 6.10, 11.5, 0.30,
     "成本以研发、服务器、人工审核与行业合作获客为主；不碰资金，不承担贸易和履约风险。", 10.3, GOLD_DARK, True)
text(slide, 0.68, 6.78, 8.0, 0.20, "XXX 为待补真实数据；财务预测请与真实试点、收费方案保持一致。", 8.2, RGBColor(0x8A, 0x98, 0xAB))
footer(slide, 14)
add_notes(slide,
          "财务页所有数字都用 XXX 占位，不编造。我们想表达的是模式：轻资产、服务收费、不碰资金、不承担贸易风险；具体数字等试点之后填。")

# ------------------------------------------------------------
# 15 Team
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "14 / TEAM", "一支能开发、能调研、能落地的跨学科团队",
       "技术 + 商业 + 工程 / 供应链：三个人，三条线。")
team = [
    ("王", "王吴宇霖", "队长 / 产品与技术", "教育学院\n计算机科学与技术（师范）", "产品设计、前后端开发、项目统筹", BLUE),
    ("张", "张馨月", "成员 / 行业调研", "教育学院\n机械工程（师范）", "行业调研、供应链资源、内容与运营", RGBColor(0x2E, 0x6F, 0x9F)),
    ("方", "方雅琳", "成员 / 商业分析", "管理学院\n工商管理", "市场调研、商业模式、用户增长", GOLD_DARK),
]
for i, (initial, name, role, major, duty, accent) in enumerate(team):
    x = 0.66 + i * 4.01
    rect(slide, x, 1.86, 3.80, 3.62, CARD, line=LINE, rounded=True, radius=0.08)
    rect(slide, x + 0.28, 2.08, 0.66, 0.66, accent, rounded=True, radius=0.5)
    text(slide, x + 0.28, 2.17, 0.66, 0.44, initial, 19.0, WHITE, True, PP_ALIGN.CENTER, MSO_ANCHOR.MIDDLE)
    text(slide, x + 1.10, 2.14, 2.40, 0.28, name, 11.6, NAVY, True)
    text(slide, x + 1.10, 2.45, 2.40, 0.25, role, 8.8, accent, True)
    text(slide, x + 0.30, 3.00, 3.15, 0.62, major, 9.6, MUTED, line_spacing=1.05)
    text(slide, x + 0.30, 3.88, 3.18, 0.70, duty, 9.7, INK, line_spacing=1.05)
    ability = ["产品 / 全栈", "调研 / 供应链", "商业 / 增长"][i]
    pill(slide, x + 0.28, 4.96, 1.95, 0.28, ability, SOFT_BLUE, BLUE, size=8.3)
rect(slide, 0.66, 5.84, 12.0, 0.66, SOFT_BLUE, rounded=True, radius=0.18)
text(slide, 0.90, 5.98, 11.4, 0.36,
     "团队名：金逸寻建  ｜  指导教师 / 行业顾问：XXX（待补充）", 10.3, BLUE, True)
text(slide, 0.68, 6.78, 8.0, 0.20, "成员分工为当前方案，可按实际贡献调整。", 8.2, RGBColor(0x8A, 0x98, 0xAB))
footer(slide, 15)
add_notes(slide,
          "团队是跨学院跨专业的组合：计算机负责产品和实现，工商管理负责商业与市场，机械工程负责行业和供应链视角。指导老师或行业顾问暂时用 XXX 占位。")

# ------------------------------------------------------------
# 16 Social value & roadmap
# ------------------------------------------------------------
slide = add_slide(False)
header(slide, "15 / SOCIAL VALUE & ROADMAP", "让每一批建材，都经得起一轮轮检查",
       "先做项目采购的信任层，再做建材产业的连接层。")
value_cards = [
    ("项目方", "少跑几家、少踩坑；采购更透明，选择更有依据。", SOFT_BLUE, BLUE),
    ("中小供应商", "多一条项目线索；急货和库存有边界地获得曝光。", SOFT_GREEN, GREEN),
    ("行业", "推动建材采购数字化、信用化；不碰资金，降低金融风险。", SOFT_GOLD, GOLD_DARK),
]
for i, (label, body, fill, accent) in enumerate(value_cards):
    y = 1.86 + i * 1.43
    rect(slide, 0.66, y, 5.84, 1.22, fill, rounded=True, radius=0.10)
    text(slide, 0.90, y + 0.16, 2.0, 0.24, label, 9.7, accent, True)
    text(slide, 0.90, y + 0.50, 5.25, 0.60, body, 10.7, INK, line_spacing=1.10)
text(slide, 6.82, 1.88, 3.0, 0.24, "路线图", 9.6, BLUE, True)
roadmap = [
    ("近期（2 个月）", "钢材 / 混凝土 / 砂石试点；真实数据；完成参赛材料"),
    ("中期", "扩展到全品类（含小五金 / 马镫等）；商会 / 检测合作；信用报告"),
    ("长期", "区域建材交易前服务网络；数据服务"),
]
for i, (label, body) in enumerate(roadmap):
    y = 2.20 + i * 1.23
    rect(slide, 6.82, y, 5.80, 0.98, CARD, line=LINE, rounded=True, radius=0.08)
    text(slide, 7.02, y + 0.12, 2.0, 0.22, label, 9.2, GOLD_DARK, True)
    text(slide, 7.02, y + 0.38, 5.18, 0.44, body, 10.0, INK, line_spacing=1.0)
rect(slide, 0.66, 6.20, 12.0, 0.62, NAVY, rounded=True, radius=0.22)
text(slide, 0.92, 6.33, 11.4, 0.34,
     "从“找钢”到“找项目供应商”，再到“找可信的供应链”。", 11.0, WHITE, True)
footer(slide, 16)
add_notes(slide,
          "社会价值不是空话：项目方少踩坑，中小供应商多一条线索，行业多一层交易前的信用基础设施。路线图从 2 个月试点，到全品类，再到区域服务网络。")

# ------------------------------------------------------------
# 17 Closing
# ------------------------------------------------------------
slide = add_slide(True)
text(slide, 0.70, 0.86, 6.2, 0.26, "寻建 XUNJIAN", 12.0, GOLD, True)
text(slide, 0.62, 1.66, 11.8, 0.72, "让卖不出去的和买不到的人，", 34.0, WHITE, True)
text(slide, 0.62, 2.38, 11.8, 0.85, "取得联系。", 43.0, GOLD, True)
rect(slide, 0.68, 3.55, 1.15, 0.055, GOLD)
text(slide, 0.70, 3.93, 11.2, 0.46,
     "建筑建材全品类 B2B 交易前撮合与信用服务平台", 16.0, WHITE_SOFT)
text(slide, 0.70, 5.34, 6.0, 0.34, "谢谢聆听  /  Q&A", 17.0, WHITE, True)
text(slide, 0.70, 6.18, 8.0, 0.30,
     "金逸寻建  ｜  浙江工业大学  ｜  xunjian.wwyl-room.cn", 10.8, WHITE_SOFT)
text(slide, 0.70, 6.74, 8.0, 0.26, "页面截图使用本地虚拟演示数据。", 8.0,
     RGBColor(0x97, 0xB8, 0xE6))
add_notes(slide,
          "收尾：回到用户价值——让卖不出去的和买不到的人取得联系。谢谢评委，进入问答。")

# Save
prs.save(OUT)
print("saved:", OUT)
print("slides:", len(prs.slides))
