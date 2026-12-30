# -*- coding: utf-8 -*-
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION_START
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(r"C:\Users\19857\xunjian")
ASSETS = ROOT / "docs" / "assets"
OUT = ROOT / "寻建_管理员手册.docx"

FONT_CN = "Microsoft YaHei"
FONT_CODE = "Consolas"
CONTENT_WIDTH = Cm(16.8)

NAVY = RGBColor(15, 30, 51)
INK = RGBColor(35, 48, 64)
MUTED = RGBColor(107, 124, 146)
BLUE = RGBColor(27, 79, 216)
BLUE_DARK = RGBColor(18, 53, 150)
AMBER = RGBColor(181, 111, 27)
WHITE = RGBColor(255, 255, 255)

FILL_NAVY = "0F1E33"
FILL_BLUE = "1B4FD8"
FILL_LIGHT_BLUE = "EEF4FF"
FILL_PALE_BLUE = "F7FAFF"
FILL_AMBER = "FFF7E8"
FILL_LIGHT_GRAY = "F5F7FA"
BORDER_GRAY = "D8E0EA"
BORDER_BLUE = "C9DBFF"
BORDER_AMBER = "F0D39A"

doc = Document()

# ---------------------------------------------------------
# Page and styles
# ---------------------------------------------------------
cover_section = doc.sections[0]
cover_section.page_width = Cm(21)
cover_section.page_height = Cm(29.7)
cover_section.top_margin = Cm(2.1)
cover_section.bottom_margin = Cm(1.9)
cover_section.left_margin = Cm(2.1)
cover_section.right_margin = Cm(2.1)
cover_section.header_distance = Cm(1.0)
cover_section.footer_distance = Cm(1.0)


def set_style_font(style, name, east_asia=FONT_CN):
    style.font.name = name
    style.element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), east_asia)


def set_style(style, *, size=None, bold=None, color=None, before=None, after=None, line=None, keep_with_next=None):
    if size is not None:
        style.font.size = Pt(size)
    if bold is not None:
        style.font.bold = bold
    if color is not None:
        style.font.color.rgb = color
    if before is not None:
        style.paragraph_format.space_before = Pt(before)
    if after is not None:
        style.paragraph_format.space_after = Pt(after)
    if line is not None:
        style.paragraph_format.line_spacing = line
    if keep_with_next is not None:
        style.paragraph_format.keep_with_next = keep_with_next


normal = doc.styles["Normal"]
set_style_font(normal, FONT_CN)
set_style(normal, size=10.5, color=INK, after=5, line=1.48)
normal.paragraph_format.keep_with_next = False

h1 = doc.styles["Heading 1"]
set_style_font(h1, FONT_CN)
set_style(h1, size=20, bold=True, color=NAVY, before=20, after=10, line=1.1, keep_with_next=True)

h2 = doc.styles["Heading 2"]
set_style_font(h2, FONT_CN)
set_style(h2, size=13.5, bold=True, color=BLUE_DARK, before=13, after=5, line=1.25, keep_with_next=True)

h3 = doc.styles["Heading 3"]
set_style_font(h3, FONT_CN)
set_style(h3, size=11.5, bold=True, color=INK, before=9, after=4, line=1.25, keep_with_next=True)

for style_name in ["List Bullet", "Caption"]:
    if style_name in [s.name for s in doc.styles]:
        set_style_font(doc.styles[style_name], FONT_CN)

if "Caption" in [s.name for s in doc.styles]:
    set_style(doc.styles["Caption"], size=9, color=MUTED, after=3, line=1.25)

# ---------------------------------------------------------
# Low-level helpers
# ---------------------------------------------------------
def set_run(run, *, size=None, bold=None, color=None, font=None):
    if font:
        run.font.name = font
        run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), FONT_CN)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.font.bold = bold
    if color is not None:
        run.font.color.rgb = color


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    for old in tc_pr.findall(qn("w:shd")):
        tc_pr.remove(old)
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def set_cell_width(cell, width):
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_w = tc_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        tc_pr.append(tc_w)
    tc_w.set(qn("w:type"), "dxa")
    tc_w.set(qn("w:w"), str(int(width.twips)))


def set_table_borders(table, color=BORDER_GRAY, size=4):
    tbl_pr = table._tbl.tblPr
    for old in tbl_pr.findall(qn("w:tblBorders")):
        tbl_pr.remove(old)
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        element = OxmlElement("w:" + edge)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), str(size))
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)
        borders.append(element)
    tbl_pr.append(borders)


def set_cell_margins(cell, top=80, bottom=80, left=110, right=110):
    tc_pr = cell._tc.get_or_add_tcPr()
    for old in tc_pr.findall(qn("w:tcMar")):
        tc_pr.remove(old)
    margins = OxmlElement("w:tcMar")
    for name, value in (("top", top), ("bottom", bottom), ("left", left), ("right", right)):
        element = OxmlElement("w:" + name)
        element.set(qn("w:w"), str(value))
        element.set(qn("w:type"), "dxa")
        margins.append(element)
    tc_pr.append(margins)


def set_repeat_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    element = OxmlElement("w:tblHeader")
    element.set(qn("w:val"), "true")
    tr_pr.append(element)


def set_row_cant_split(row):
    tr_pr = row._tr.get_or_add_trPr()
    if tr_pr.find(qn("w:cantSplit")) is None:
        element = OxmlElement("w:cantSplit")
        element.set(qn("w:val"), "true")
        tr_pr.append(element)


def set_table_column_widths(table, widths):
    table.autofit = False
    tbl_pr = table._tbl.tblPr
    tbl_w = tbl_pr.find(qn("w:tblW"))
    if tbl_w is None:
        tbl_w = OxmlElement("w:tblW")
        tbl_pr.append(tbl_w)
    tbl_w.set(qn("w:type"), "dxa")
    tbl_w.set(qn("w:w"), str(sum(width.twips for width in widths)))
    tbl_layout = tbl_pr.find(qn("w:tblLayout"))
    if tbl_layout is None:
        tbl_layout = OxmlElement("w:tblLayout")
        tbl_pr.append(tbl_layout)
    tbl_layout.set(qn("w:type"), "fixed")
    for index, width in enumerate(widths):
        table.columns[index].width = width
    for row in table.rows:
        for index, cell in enumerate(row.cells):
            cell.width = widths[index]


def remove_style_tabs(style_name):
    if style_name not in [style.name for style in doc.styles]:
        return
    p_pr = doc.styles[style_name].element.pPr
    if p_pr is None:
        return
    tabs = p_pr.find(qn("w:tabs"))
    if tabs is not None:
        p_pr.remove(tabs)


for style_name in ("Header", "Footer"):
    remove_style_tabs(style_name)


def style_cell_text(cell, text, *, size=9.2, bold=False, color=INK, align=None):
    cell.text = ""
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.line_spacing = 1.28
    if align:
        p.alignment = align
    run = p.add_run(str(text))
    set_run(run, size=size, bold=bold, color=color)


def add_body(text, *, after=5, before=0, indent=None, size=10.5, color=INK, keep_with_next=False):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(before)
    p.paragraph_format.space_after = Pt(after)
    p.paragraph_format.line_spacing = 1.48
    p.paragraph_format.keep_with_next = keep_with_next
    if indent is not None:
        p.paragraph_format.left_indent = Cm(indent)
    run = p.add_run(text)
    set_run(run, size=size, color=color)
    return p


def add_rich_body(parts, *, after=5, before=0, size=10.5, color=INK):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(before)
    p.paragraph_format.space_after = Pt(after)
    p.paragraph_format.line_spacing = 1.48
    for part in parts:
        text, bold, part_color = part
        run = p.add_run(text)
        set_run(run, size=size, bold=bold, color=part_color or color)
    return p


def add_bullet(text, *, bold_prefix=None, size=10.5):
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_after = Pt(2.5)
    p.paragraph_format.line_spacing = 1.4
    if bold_prefix:
        run = p.add_run(bold_prefix)
        set_run(run, size=size, bold=True, color=INK)
        text = text
    run = p.add_run(text)
    set_run(run, size=size, color=INK)
    return p


def add_h1(text):
    p = doc.add_paragraph(style="Heading 1")
    bar = p.add_run("▎")
    set_run(bar, size=18, bold=True, color=BLUE)
    run = p.add_run(text)
    set_run(run, size=20, bold=True, color=NAVY)
    return p


def add_h2(text):
    p = doc.add_paragraph(style="Heading 2")
    run = p.add_run(text)
    set_run(run, size=13.5, bold=True, color=BLUE_DARK)
    return p


def add_h3(text):
    p = doc.add_paragraph(style="Heading 3")
    run = p.add_run(text)
    set_run(run, size=11.5, bold=True, color=INK)
    return p


def add_data_table(headers, rows, widths, *, size=9.2, header_fill=FILL_BLUE, first_col_bold=False):
    table = doc.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_table_borders(table, color=BORDER_GRAY, size=4)
    header = table.rows[0]
    set_repeat_header(header)
    set_row_cant_split(header)
    for idx, header_text in enumerate(headers):
        cell = header.cells[idx]
        set_cell_width(cell, widths[idx])
        set_cell_shading(cell, header_fill)
        set_cell_margins(cell)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        style_cell_text(cell, header_text, size=size, bold=True, color=WHITE)
    for row_index, row_data in enumerate(rows):
        row = table.add_row()
        set_row_cant_split(row)
        for idx, value in enumerate(row_data):
            cell = row.cells[idx]
            set_cell_width(cell, widths[idx])
            set_cell_margins(cell)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
            if row_index % 2 == 1:
                set_cell_shading(cell, FILL_LIGHT_GRAY)
            style_cell_text(cell, value, size=size, bold=(first_col_bold and idx == 0))
    set_table_column_widths(table, widths)
    if len(rows) <= 6:
        for row in table.rows[:-1]:
            for cell in row.cells:
                for paragraph in cell.paragraphs:
                    paragraph.paragraph_format.keep_with_next = True
    doc.add_paragraph().paragraph_format.space_after = Pt(1)
    return table


def add_callout(title, text, *, fill=FILL_LIGHT_BLUE, border=BORDER_BLUE, title_color=BLUE_DARK):
    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_row_cant_split(table.rows[0])
    set_table_borders(table, color=border, size=4)
    cell = table.cell(0, 0)
    set_cell_width(cell, CONTENT_WIDTH)
    set_cell_margins(cell, top=120, bottom=120, left=160, right=160)
    set_cell_shading(cell, fill)
    cell.text = ""
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.35
    run = p.add_run(title)
    set_run(run, size=9.5, bold=True, color=title_color)
    p2 = cell.add_paragraph()
    p2.paragraph_format.space_after = Pt(0)
    p2.paragraph_format.line_spacing = 1.38
    run2 = p2.add_run(text)
    set_run(run2, size=9.5, color=INK)
    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(2)
    return table


def add_caption(text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(8)
    p.paragraph_format.line_spacing = 1.2
    run = p.add_run(text)
    set_run(run, size=8.5, color=MUTED)
    return p


def add_screenshot(image_path, width_cm, caption):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(5)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.keep_with_next = True
    run = p.add_run()
    run.add_picture(str(image_path), width=Cm(width_cm))
    add_caption(caption)


def add_step_table(rows):
    return add_data_table(["步骤", "操作"], rows, [Cm(1.4), Cm(15.4)])


def add_code_block(lines):
    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_row_cant_split(table.rows[0])
    set_table_borders(table, color=BORDER_GRAY, size=4)
    cell = table.cell(0, 0)
    set_cell_width(cell, CONTENT_WIDTH)
    set_cell_margins(cell, top=100, bottom=100, left=160, right=160)
    set_cell_shading(cell, "F3F6FB")
    cell.text = ""
    first = True
    for line in lines:
        p = cell.paragraphs[0] if first else cell.add_paragraph()
        first = False
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.25
        run = p.add_run(line)
        set_run(run, size=9, color=BLUE_DARK, font=FONT_CODE)
    doc.add_paragraph().paragraph_format.space_after = Pt(1)


def add_page_field(paragraph):
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instruction = OxmlElement("w:instrText")
    instruction.set(qn("xml:space"), "preserve")
    instruction.text = " PAGE "
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.append(begin)
    run._r.append(instruction)
    run._r.append(end)


# ---------------------------------------------------------
# Cover
# ---------------------------------------------------------
cover_brand = doc.add_paragraph()
cover_brand.paragraph_format.space_before = Pt(10)
cover_brand.paragraph_format.space_after = Pt(6)
cover_brand.paragraph_format.line_spacing = 1.0
run = cover_brand.add_run()
run.add_picture(str(ASSETS / "xunjian-mark.png"), width=Cm(1.18))

p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(0)
p.paragraph_format.line_spacing = 1.2
run = p.add_run("寻建 XUNJIAN")
set_run(run, size=15, bold=True, color=NAVY)

p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(0)
p.paragraph_format.line_spacing = 1.2
run = p.add_run("建筑建材智能撮合与信用背书平台")
set_run(run, size=9.5, color=MUTED)

for _ in range(2):
    sp = doc.add_paragraph()
    sp.paragraph_format.space_after = Pt(0)
    sp.paragraph_format.line_spacing = 0.7

p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(5)
p.paragraph_format.line_spacing = 1.05
run = p.add_run("ADMIN OPERATIONS MANUAL")
set_run(run, size=10, bold=True, color=BLUE)

p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(6)
p.paragraph_format.line_spacing = 1.0
run = p.add_run("管理员使用手册")
set_run(run, size=38, bold=True, color=NAVY)

p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(18)
p.paragraph_format.line_spacing = 1.25
run = p.add_run("平台工作台  ·  企业审核  ·  项目核验  ·  供应商入驻审核  ·  货源挂单核验  ·  报价与信用线索  ·  商会公告归档")
set_run(run, size=13, bold=True, color=BLUE_DARK)

# dark feature band
band = doc.add_table(rows=1, cols=1)
band.alignment = WD_TABLE_ALIGNMENT.CENTER
band.autofit = False
set_table_borders(band, color=FILL_NAVY, size=4)
cell = band.cell(0, 0)
set_cell_width(cell, CONTENT_WIDTH)
set_cell_margins(cell, top=180, bottom=180, left=220, right=220)
set_cell_shading(cell, FILL_NAVY)
cell.text = ""
bp = cell.paragraphs[0]
bp.paragraph_format.space_after = Pt(0)
bp.paragraph_format.line_spacing = 1.45
br = bp.add_run("企业审核  /  项目核验  /  供应商审核  /  货源挂单核验  /  报价与线索  /  商会公告归档")
set_run(br, size=11.5, bold=True, color=WHITE)

p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(26)
p.paragraph_format.space_after = Pt(6)
p.paragraph_format.line_spacing = 1.6
run = p.add_run("本手册面向平台总管理、平台管理员，说明管理员账号申请与审批、个人中心、企业身份切换、企业审核、工作台审核、项目风险分级、货源与急售治理、供应商报价、信用档案归档、平台边界与安全注意事项。管理员与总管理均使用个人账号登录；个人可在注册时或个人中心勾选申请平台管理员，由总管理审批。")
set_run(run, size=12.5, color=INK)

p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(0)
p.paragraph_format.line_spacing = 1.3
run = p.add_run("内部资料  ·  请勿外传")
set_run(run, size=9.5, bold=True, color=AMBER)

for _ in range(2):
    sp = doc.add_paragraph()
    sp.paragraph_format.space_after = Pt(0)
    sp.paragraph_format.line_spacing = 0.7

meta_items = [
    ("适用站点", "https://xunjian.wwyl-room.cn/"),
    ("登录入口", "https://xunjian.wwyl-room.cn/?view=auth"),
    ("文档版本", "v1.13"),
    ("更新日期", "2026-12-31"),
    ("适用对象", "平台总管理、平台管理员"),
    ("当前业务数据", "演示数据：项目 7、供应商 7、企业 7、报价 10、锁定 2、信用线索 4、急售货源 8"),
]
for label, value in meta_items:
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.3
    p.paragraph_format.tab_stops.add_tab_stop(Cm(2.7))
    r1 = p.add_run(label)
    set_run(r1, size=9.5, bold=True, color=MUTED)
    r2 = p.add_run("\t" + value)
    set_run(r2, size=9.5, color=INK)

# ---------------------------------------------------------
# Content section
# ---------------------------------------------------------
content_section = doc.add_section(WD_SECTION_START.NEW_PAGE)
content_section.page_width = Cm(21)
content_section.page_height = Cm(29.7)
content_section.top_margin = Cm(2.1)
content_section.bottom_margin = Cm(1.9)
content_section.left_margin = Cm(2.1)
content_section.right_margin = Cm(2.1)
content_section.header_distance = Cm(0.9)
content_section.footer_distance = Cm(0.9)

# Page numbering restarts at 1 in the content section.
sect_pr = content_section._sectPr
for old in sect_pr.findall(qn("w:pgNumType")):
    sect_pr.remove(old)
pg_num_type = OxmlElement("w:pgNumType")
pg_num_type.set(qn("w:start"), "1")
sect_pr.append(pg_num_type)

content_section.header.is_linked_to_previous = False
content_section.footer.is_linked_to_previous = False

header = content_section.header
hp = header.paragraphs[0]
hp.paragraph_format.space_after = Pt(0)
hp.paragraph_format.tab_stops.add_tab_stop(CONTENT_WIDTH, WD_TAB_ALIGNMENT.RIGHT)
r1 = hp.add_run("寻建 · 管理员使用手册")
set_run(r1, size=8.5, color=MUTED)
r2 = hp.add_run("\t内部资料")
set_run(r2, size=8.5, color=AMBER)

footer = content_section.footer
fp = footer.paragraphs[0]
fp.paragraph_format.space_before = Pt(0)
fp.paragraph_format.space_after = Pt(0)
fp.paragraph_format.tab_stops.add_tab_stop(CONTENT_WIDTH, WD_TAB_ALIGNMENT.RIGHT)
r1 = fp.add_run("内部资料  ·  请勿外传")
set_run(r1, size=8.2, color=MUTED)
r2 = fp.add_run("\t第 ")
set_run(r2, size=8.2, color=MUTED)
add_page_field(fp)
r3 = fp.add_run(" 页")
set_run(r3, size=8.2, color=MUTED)

# ---------------------------------------------------------
# 1. 文档说明
# ---------------------------------------------------------
add_h1("1  文档说明")
add_body("本手册是寻建平台管理员的操作依据，适用于线上服务版的工作台审核、信用档案归档和日常运营。手册所述“审核通过”是平台对提交材料的形式核验与信息展示结论，不代表对交易、质量、履约或法律责任的担保。")

add_h2("1.1  平台定位")
add_body("寻建是一个不做交易、只做精准对接的建筑建材信息平台。平台把项目需求拆成材料清单与进度，按供应规模、地区运距、报价、质量等级和资质进行匹配，并把资质、履约记录、属地商会荣誉评比和违规通报整理为可追溯的企业信用档案。", after=4)
add_bullet("平台不设支付、资金池、担保、履约托管或供应链金融；锁定供货与报价只记录合作意向和信息，不代表成交承诺。", bold_prefix="不碰资金：")
add_bullet("项目分为自建 / 小型、一般房建 / 市政、桥梁 / 隧道 / 主体结构三档；高安全项目自动屏蔽急售与经济型货源。货源进入平台前需管理员核验，但核验不等于平台质量担保。", bold_prefix="风险与质量：")
add_bullet("当前线上已插入一组演示数据；页面中的业务记录名称不代表真实主体，新提交仍按账号提交与管理员核验流程处理。", bold_prefix="重点说明：")

add_h2("1.2  当前数据规模")
add_body("当前线上已插入一组演示数据：项目 7（已核验 5 / 待核验 2）、供应商 7（已核验 5 / 待核验 2）、企业 7（已生效 5 / 待审核或评级 2）、报价 10、锁定供货 2、信用线索 4、黑名单 2；急售货源 8（在售 6 / 下架 1 / 申诉 1），并含咨询、联系、收藏、举报和 VIP 申请。账号共 18 个，保留原有 3 个管理员账号；另有 2 个演示账号可登录。企业负责人注册后仍先进入待平台审核；平台管理员审核通过并设置信用等级 / 评分前，企业功能保持关闭。后续个人可通过个人中心申请加入、接受企业邀请或由任一已生效企业负责人审批；企业审核与负责人审批互不替代。总管理手机号 / 邮箱只在服务器 .env 配置，由总管理本人注册个人账号后生效。")

add_h2("1.3  适用对象与前提")
add_bullet("平台负责人、平台管理员：负责日常审核、归档与问题上报。", bold_prefix="读者对象：")
add_bullet("推荐使用 Chrome / Edge 浏览器和桌面端操作；移动端可查看，但审核附件与长表格建议在电脑端完成。", bold_prefix="设备建议：")
add_bullet("线上版本使用服务端 SQLite 存储与登录会话，请以 https://xunjian.wwyl-room.cn/ 为准；离线单文件只用于线下演示。", bold_prefix="运行环境：")

add_h2("1.4  手册导航")
add_data_table(
    ["章节", "内容"],
    [
        ["2  角色与权限", "访客 / 个人 / 企业负责人 / 平台管理员 / 总管理的能力边界、管理员申请与撤销、个人中心与身份切换"],
        ["3  登录与退出", "管理员账号登录、申请状态、会话与失败限制"],
        ["4  工作台总览", "管理员申请、企业审核、项目与货源核验队列、经营状态与操作入口"],
        ["5  项目核验", "查看标书、核对项目、通过或驳回"],
        ["6  供应商与货源挂单审核", "核对供给能力、规格与图片；审核后续货源挂单与急售资料"],
        ["7  信用线索核验", "举报 / 更新线索的核验与状态变化"],
        ["8  商会公告归档", "原文链接解析、人工复核与信用档案归档"],
        ["9  审核标准与日常运营", "审核清单、日常节奏与禁止事项"],
        ["10  安全与运维提醒", "总管理账号、管理员账号、会话、数据与平台边界"],
        ["11  常见问题", "登录、审核、公告解析与数据重置问题"],
        ["附录 A", "总管理账号配置与维护说明"],
        ["附录 B", "状态与操作速查、修订记录"],
    ],
    [Cm(5.2), Cm(11.6)],
    first_col_bold=True,
)

add_callout("先记住这一条", "管理员与总管理都使用个人账号登录：个人注册时或在个人中心勾选“申请平台管理员”，由总管理审批；通过后使用同一手机号 / 邮箱 + 密码或短信验证码登录，页面顶部会出现“工作台”。管理员保留个人功能，但不能加入企业。系统不提供管理员代码入口。")

# ---------------------------------------------------------
# 2. 角色与权限
# ---------------------------------------------------------
add_h1("2  角色与权限")
add_h2("2.1  访客、个人、企业负责人、平台管理员与总管理")
add_data_table(
    ["角色", "登录方式", "可以做什么", "不能做什么"],
    [
        ["访客", "无需登录", "查看首页介绍、聚合数量和锁定提示；点击数据 / 详情入口会跳转登录", "查看具体项目、货源、企业、报价或信用记录；进入项目、货源大厅、匹配、信用等数据页面"],
        ["个人账号", "手机号 + 邮箱 + 密码注册；邮箱 / 手机号 + 密码或手机号 + 短信验证码登录", "查看数据、货源大厅及自己项目的报价；发布项目需求；提交信用线索；创建企业、申请加入、接受企业邀请", "直接使用企业共享工作区；企业审核与审批期间使用企业功能；未经总管理审批而进入工作台"],
        ["企业负责人", "手机号 / 邮箱 + 密码或手机号 + 短信验证码；必须是已生效企业成员", "企业审核通过后使用共享工作区；发布项目、供应商入驻、维护本企业货源、提交报价与信用线索、锁定供货；任一已生效负责人可审批加入 / 退出并发送邀请", "进入工作台；审核 / 驳回；导入商会公告；待审核 / 待评级 / 负责人待审批期间使用企业功能"],
        ["平台管理员", "个人注册时或在个人中心勾选“申请平台管理员”，总管理审批通过后用同一手机号 / 邮箱登录", "审核企业并设置信用等级 / 评分；审核项目、供应商、货源挂单、信用线索；归档商会公告；查看完整的工作台队列；保留个人发布项目、提交信用线索等个人功能", "加入或创建企业；被邀请加入企业；查看用户密码或验证码；替代企业作出交易承诺或资金操作"],
        ["总管理", "服务器 .env 配置的手机号 / 邮箱注册个人账号后自动获得", "审批平台管理员申请、撤销管理员；保留全部平台审核功能；查看完整工作台", "加入或创建企业；向企业提供交易、质量或付款担保；用管理员身份替代企业作出内部授权"],
    ],
    [Cm(1.9), Cm(4.0), Cm(5.4), Cm(4.9)],
)

add_h2("2.2  管理员账号、总管理与撤销")
add_bullet("个人注册时可勾选“申请平台管理员”；已注册的个人用户也可以在个人中心勾选“申请平台管理员”补申请，被驳回或撤销后可重新申请。企业注册和企业负责人不显示该申请入口。总管理在工作台“管理员申请与账号”中同意或驳回。", bold_prefix="申请入口：")
add_bullet("总管理由服务器 .env 的 XUNJIAN_SUPER_ADMIN_IDENTIFIERS 配置：手机号 / 邮箱的个人注册会自动成为总管理，且不能注册企业。", bold_prefix="总管理识别：")
add_bullet("审批通过后，管理员继续使用同一手机号 / 邮箱登录，自动拥有管理员页面；撤销后恢复普通个人账号并清理登录会话，已登录会话不能继续使用。", bold_prefix="审批与撤销：")
add_bullet("管理员只保留个人身份，不能加入企业、创建企业、接受邀请或被邀请；服务端在注册、申请、邀请、审批和创建企业时都会校验。", bold_prefix="管理员与企业：")
add_bullet("系统不提供管理员代码入口；管理员和总管理均使用已审批或由配置识别出的个人账号登录。", bold_prefix="登录入口：")

add_callout("权限提醒", "管理员身份只代表平台审核角色，不代表可以替代企业作出交易承诺；管理员保留个人功能，但不能加入企业。当前系统尚未接入管理员二次验证和逐条操作审计，建议在正式对外前补齐。", fill=FILL_AMBER, border=BORDER_AMBER, title_color=AMBER)

add_h2("2.3  个人中心与企业身份切换")
add_bullet("个人中心显示当前身份、平台管理员申请状态、企业身份、加入 / 退出申请和收到的企业邀请。", bold_prefix="入口：")
add_bullet("个人可创建企业并成为第一负责人，或填写企业名称与统一社会信用代码申请加入；企业也可按手机号 / 邮箱向个人发送邀请，个人接受后才成为企业负责人。", bold_prefix="进入企业：")
add_bullet("已加入企业的个人必须先退出当前企业，才能申请加入另一家企业或接受新邀请；管理员不能加入企业。", bold_prefix="换公司：")
add_bullet("非第一负责人可以申请退出企业，由其他已生效企业负责人审批；通过后恢复个人账号。第一负责人退出前必须在企业后台转交第一负责人。", bold_prefix="退出企业：")
add_bullet("待审核或被驳回企业的创建人可以取消企业注册并恢复个人身份；企业已有其他生效负责人时需先处理负责人关系。", bold_prefix="取消注册：")

add_h2("2.4  急售区入口与账号联动")
add_bullet("主站顶部导航提供“急售”按钮，进入 xunjian-jishou.wwyl-room.cn。", bold_prefix="入口：")
add_bullet("主站已登录时，系统使用 2 分钟有效的一次性令牌，将同一手机号 / 邮箱账号登录到急售区；未登录时直接进入急售区。", bold_prefix="账号：")
add_bullet("急售区与主站共用 users 账号表，账号密码一致；主站总管理 / 管理员或配置为急售区运营的手机号 / 邮箱，进入急售区后自动获得运营权限。", bold_prefix="权限：")
add_bullet("急售区返回主站“常规货源”时，通过反向一次性令牌自动登录主站；两端共享密钥必须一致。", bold_prefix="返回：")

add_h2("2.5  供应商资料、采购通道与运营看板")
add_bullet("供应商入驻新增经营地址、所在区县、营业执照号 / 统一社会信用代码和可服务区域；管理员在待核验供应商卡片中可直接核对。", bold_prefix="商家资料：")
add_bullet("项目发布新增采购通道：普通采购只匹配和允许报价常规货源，急售采购只匹配和允许报价急售货源；高安全项目不能选择急售通道。", bold_prefix="采购分流：")
add_bullet("工作台顶部新增运营数据看板，展示已核验项目、商家资料完整度、普通 / 急售采购单、急售在售、咨询 / 意向 / 回复 / 联系、同城可匹配需求及城市 / 品类分布。", bold_prefix="运营看板：")

add_h2("2.6  项目短信通知与偏好")
add_bullet("项目发布方或平台管理员可在项目详情的每项材料上点击“短信通知供应商”，选择“一家解决优先”或“就近优先”。", bold_prefix="入口：")
add_bullet("一家解决优先先找能一次性供齐当前缺口的 5 家供应商发送，最多两轮；仍无人响应后回退到就近 5 家。就近优先按距离由近到远每轮 5 家。", bold_prefix="排序：")
add_bullet("每轮最多 5 家；默认 5 分钟无响应后自动下一轮，也可手动立即发送下一轮或停止通知；短信含一次性确认链接，供应商提交报价或点击确认后自动停止后续轮次。", bold_prefix="轮次：")
add_bullet("当前验证码 / 项目通知复用同一个 XUNJIAN_OTP_MODE。demo 模式只生成短信内容并记录轮次，不会真实发送；aliyun 模式需另外配置项目通知模板 XUNJIAN_ALIYUN_SMS_NOTIFY_TEMPLATE_CODE。", bold_prefix="短信通道：")

# ---------------------------------------------------------
# 3. 登录与退出
# ---------------------------------------------------------
add_h1("3  登录与退出")
add_h2("3.1  登录前准备")
add_body("在地址栏打开 https://xunjian.wwyl-room.cn/?view=auth。个人和企业负责人均可使用手机号 / 邮箱 + 密码登录，或手机号 + 短信验证码登录；账号当前是个人还是企业负责人由服务端自动识别，不需要在登录页选择角色。注册需同时填写手机号、邮箱、手机验证码和密码；个人注册时可勾选“申请平台管理员”，已注册个人也可登录后在个人中心补申请。默认演示模式会在页面上直接显示验证码，接入真实阿里云短信后改为真实发送。同一浏览器同一时间只保留一个登录会话，切换身份前先退出当前账号。")

add_h2("3.2  管理员账号登录步骤")
add_step_table([
    ["1", "确认该个人账号已在注册时或个人中心提交“申请平台管理员”，并已被总管理审批通过。企业注册不能申请管理员。"],
    ["2", "在登录页选择“个人”，使用手机号 / 邮箱 + 密码，或手机号 + 短信验证码登录。"],
    ["3", "登录成功后，管理员账号会自动进入平台工作台或显示“工作台”导航；个人功能仍然保留。"],
    ["4", "总管理账号使用服务器 .env 配置的手机号 / 邮箱注册个人账号后登录，自动获得总管理权限。"],
    ["5", "如仍看不到工作台，返回个人中心确认管理员申请状态；只有“已通过”的账号才具备管理员页面。"],
])

add_screenshot(ASSETS / "auth-admin-crop.png", 14.0, "图 3-1  个人登录入口；管理员使用手机号 / 邮箱 + 密码或短信验证码登录（演示界面）")

add_h2("3.3  管理员申请状态")
add_bullet("个人注册或个人中心勾选“申请平台管理员”后，申请状态为待审批；审核完成前不能进入工作台，也不能加入企业。", bold_prefix="待审批：")
add_bullet("总管理同意后，管理员继续使用同一账号登录即可进入工作台，同时保留个人功能；不能加入或创建企业。", bold_prefix="已通过：")
add_bullet("总管理驳回后，账号仍是普通个人账号，可以从个人中心申请加入企业。", bold_prefix="已驳回：")
add_bullet("总管理撤销管理员后，账号恢复普通个人身份，登录会话会被清除，需要重新登录。", bold_prefix="已撤销：")
add_bullet("总管理账号由服务器 .env 的 XUNJIAN_SUPER_ADMIN_IDENTIFIERS 配置，不需要申请，也不提供管理员代码。", bold_prefix="总管理：")

add_h2("3.4  退出、切换与会话")
add_bullet("点击页面头部账号菜单中的“退出”。共享电脑使用结束必须退出。", bold_prefix="退出：")
add_bullet("管理员身份绑定在个人账号上；退出后使用原手机号 / 邮箱登录即可恢复。管理员账号仍可进入个人中心；不能通过管理员身份加入企业。", bold_prefix="切换：")
add_bullet("登录状态使用 HttpOnly Cookie；会话默认约 7 天有效，关闭浏览器不一定立即失效，公共设备请主动退出。", bold_prefix="会话：")

add_h2("3.5  登录失败与锁定")
add_bullet("管理员账号密码或验证码登录失败会触发普通账号限制，请稍后再试或通过绑定手机号重置密码。", bold_prefix="失败限制：")
add_bullet("如管理员申请长期处于待审批，请联系总管理；如系统未配置总管理标识，请联系系统维护人员检查 XUNJIAN_SUPER_ADMIN_IDENTIFIERS。", bold_prefix="申请无人审批：")
add_bullet("总管理账号忘记密码时，使用配置的手机号通过“忘记密码”验证绑定手机号后重置；总管理标识或普通管理员权限由系统维护人员和总管理维护。", bold_prefix="忘记密码：")

# ---------------------------------------------------------
# 4. 工作台总览
# ---------------------------------------------------------
add_h1("4  工作台总览")
add_h2("4.1  进入工作台")
add_body("平台管理员 / 总管理登录后，页面顶部导航出现“工作台”。普通个人账号和企业负责人看不到这个入口，直接输入带 view=workbench 的地址也会被带回登录页。总管理还会在工作台顶部看到“管理员申请与账号”面板，可审批管理员申请并撤销管理员。进入工作台后，可以处理所有企业提交的待审核数据。")
add_screenshot(ASSETS / "workbench-crop.png", 16.2, "图 4-1  平台工作台：企业审核与待核验队列（管理员视角）；总管理额外看到管理员申请与账号面板")

add_h2("4.2  页面区域")
add_data_table(
    ["区域", "内容", "管理员操作"],
    [
        ["管理员申请与账号", "仅总管理可见：待审批管理员申请、现有管理员列表", "审批或驳回管理员申请；撤销管理员；撤销后账号恢复个人身份"],
        ["待审核企业", "新注册或待评级企业，含企业名称、统一社会信用代码、企业创建人 / 第一负责人、城市、信用等级 / 评分", "核验企业身份与信用信息；审核通过并设置信用等级 / 评分，或驳回"],
        ["待核验项目", "企业新发布、尚未通过核验的项目，含业主、地区、材料、预算、提交时间、标书文件链接", "查看标书，核对信息；通过核验或驳回并移除"],
        ["待核验供应商", "企业提交的供应商入驻申请，含城市、主营材料、规格、月供、报价、成本、交期、资质与实物图片", "核对供给能力；通过核验或驳回并移除"],
        ["待核验货源", "已核验供应商新增或修改的货源挂单，含规格、报价、货源类型、质量等级、照片、急售原因、批次、仓库和使用限制", "核对图文、质量等级与急售证据；通过核验或驳回；驳回后企业可修改重提"],
        ["待核验线索", "企业发起的举报或信用档案更新申请", "核对证据与来源；核验通过或驳回"],
        ["最近归档", "最近通过“商会公告导入”保存的信用记录", "查看归档结果；到信用中心确认公开展示"],
        ["商会公告导入", "粘贴商会 / 协会公告链接，解析标题、日期、来源和摘要，人工复核后归档", "解析原文、人工补充、选择企业、保存归档"],
        ["状态卡片", "AI 状态、运行模式", "了解当前使用的是规则解析还是 AI 接口，以及服务端存储模式"],
    ],
    [Cm(2.8), Cm(8.2), Cm(5.8)],
)
add_bullet("报价信息：供应商提交的报价不在工作台单独设队列，项目方和管理员可在项目详情右侧“收到的报价”中查看；报价只作为信息参考，不涉及付款或担保。", bold_prefix="报价：")

add_h2("4.3  队列规则")
add_bullet("顶部小标签显示各队列的待处理数量；处理完成后数字会减少。", bold_prefix="数字：")
add_bullet("工作台初次加载时读取当前数据快照；其他企业刚提交的记录如未出现，先刷新浏览器页面。", bold_prefix="刷新：")
add_bullet("企业提交的未核验项目、未核验供应商和新货源不会进入项目大厅、货源大厅、匹配库或公开信用档案；审核通过后才对外展示。供应商通过核验时，其首批货源自动通过；后续新增或修改仍需在“待核验货源”中审核。", bold_prefix="可见性：")
add_bullet("企业审核队列在页面中异步加载；刚注册的企业如果未出现，请刷新浏览器或稍后再看。", bold_prefix="企业队列：")

add_h2("4.4  企业审核与负责人审批")
add_body("企业审核是企业能否使用企业工作区的前置条件。新注册企业当前统一进入 pending_review（待平台审核）；如果后续接入企业数据 API 并识别到信用异常，企业会进入 pending_rating（待评级）。两种状态的共同点是：企业功能保持关闭，企业负责人登录后只看到企业状态页，服务端不返回业务数据；审核通过后点击“刷新状态”即可进入企业后台。")
add_step_table([
    ["1", "在“待审核企业”卡片中核对：企业名称、统一社会信用代码、企业创建人 / 第一负责人、城市、当前信用等级 / 评分。"],
    ["2", "点击“审核通过”，在弹窗中选择信用等级（可留空）、填写信用评分（0–100，可留空）和审核备注。"],
    ["3", "点击“通过并激活”。企业状态变为 active 后，已通过审批的企业负责人才能进入企业工作区并使用企业功能。"],
    ["4", "如信息不通过，点击卡片上的“驳回”；企业功能继续关闭，负责人登录后看到审核未通过与审核备注。"],
])
add_bullet("平台管理员审核的是企业主体；后续个人加入企业由任一已生效企业负责人在“企业后台”或邀请确认流程中处理，平台管理员不代替企业审批。", bold_prefix="分工：")
add_bullet("所有企业负责人共享项目、供应商、货源、报价、锁定供货和信用线索记录，记录保留创建人；平台管理员审核企业后，企业功能对已通过审批的负责人开放。", bold_prefix="共享：")
add_bullet("个人可通过个人中心创建企业、填写企业名称和信用代码申请加入、接受或拒绝企业邀请；已加入企业的个人必须先退出当前企业，才能申请另一家或接受新邀请。", bold_prefix="个人中心：")
add_bullet("所有已生效企业负责人都可以审批加入 / 退出、发送邀请；第一负责人退出前必须先转交第一负责人；待审核 / 被驳回企业的创建人可取消企业注册。", bold_prefix="企业审批：")
add_bullet("待审核、待评级、负责人待审批或被驳回的企业账号，服务端不返回业务数据，上传、附件访问和标书识别也会被拒绝；审核通过后，负责人在企业状态页点击“刷新状态”即可加载共享数据。", bold_prefix="读取关闭：")
add_bullet("企业名称与统一社会信用代码当前由注册人手工填写；外部企业数据 API 尚未接入，名称与信用代码的自动互查、信用异常自动进入 pending_rating 等功能待接口资料到位后补齐。", bold_prefix="当前边界：")

add_h2("4.5  寻建小寻与审核提示")
add_body("页面右下角有“寻建小寻”三维 AI 角色形象，角色会在跳跃和摆手两个动作之间交替。管理员登录后在工作台打开助手，它会附带当前待审核队列摘要，可用于梳理审核顺序、提醒核对标书、企业资质、货源图片与急售证据。")
add_bullet("AI 只给建议，不会自动通过、驳回、修改数据或改变信用档案；最终审核仍由管理员人工确认。", bold_prefix="只做提示：")
add_bullet("AI 可能出错或遗漏，必须回到标书、营业执照、货源图片、检测说明、急售证据和平台规则本身复核。", bold_prefix="人工复核：")
add_bullet("AI 助手和货源描述润色使用服务端的 DeepSeek 配置；管理员不需要在页面填写 API Key，未配置时助手会明确提示。", bold_prefix="配置位置：")

# ---------------------------------------------------------
# 5. 项目核验
# ---------------------------------------------------------
add_h1("5  项目核验")
add_h2("5.1  待核验项目从何而来")
add_body("企业填写项目需求、材料清单并上传标书后，项目进入“待人工核验”状态，只出现在管理员工作台和企业自己的“我的提交”中。企业不能自行核验，绕过前端直接修改项目核验状态也会被服务端拒绝。")

add_h2("5.2  审核步骤")
add_step_table([
    ["1", "在“待核验项目”卡片查看项目名称、阶段、地区、业主、材料项数、预算、提交时间。"],
    ["2", "点击“查看标书”，确认上传文件可以打开，且文件内容与项目名称、业主、材料需求一致。"],
    ["3", "核对项目所在地、项目阶段、工程风险等级、预算、材料品类、数量和目标价是否互相矛盾。自建 / 小型、一般房建 / 市政、桥梁 / 隧道 / 主体结构三档会影响急售与经济型货源的可见性。"],
    ["4", "确认无误后点击“通过核验”；如材料缺失、文件无法打开、信息明显不实，点击“驳回并移除”。"],
])

add_h2("5.3  操作结果")
add_data_table(
    ["操作", "系统变化", "对外的效果"],
    [
        ["通过核验", "项目标记为已核验，写入核验日期；标书文件的核验标记同步更新", "项目进入项目大厅和智能匹配；企业“我的提交”显示“已核验上线”"],
        ["驳回并移除", "确认后删除该项目及与其关联的锁定供货记录", "项目不再出现在企业提交列表和公开页面；当前版本不记录驳回原因"],
    ],
    [Cm(3.4), Cm(7.2), Cm(6.2)],
)

add_h2("5.4  项目审核要点")
add_bullet("标书是首要凭证：文件无法打开、不是 PDF / DOC / DOCX / JPG / PNG、或内容与项目无关时，不要通过。", bold_prefix="标书：")
add_bullet("项目名称、业主名称与所在城市要一致；材料数量、单位、预算与项目阶段要合理。工程风险等级要与项目实际类型相符：自建 / 小型可接受经济型，一般房建 / 市政按常规质量，桥梁、隧道、主体结构选高安全等级。", bold_prefix="一致性：")
add_bullet("需求数量、目标价与截止日期明显异常时先退回；目前系统没有管理员内部备注栏，驳回理由需线下记录。", bold_prefix="异常值：")
add_callout("项目核验口诀", "先看标书，再核主体，最后看材料与数量；任何一项拿不准，都不要点“通过核验”。项目核验只表示平台记录已人工查看，不构成对项目真实性、付款能力或交易结果的保证。", fill=FILL_LIGHT_BLUE, border=BORDER_BLUE)

# ---------------------------------------------------------
# 6. 供应商入驻审核
# ---------------------------------------------------------
add_h1("6  供应商入驻与货源挂单审核")
add_h2("6.1  待核验供应商")
add_body("企业在“供应商入驻”表单提交企业名称、城市、主营材料、规格型号、月供能力、交期、成本价、报价、资质说明与实物图片后，记录进入“待核验供应商”。卡片同时显示关联的待启用信用档案。")

add_h2("6.2  审核内容")
add_data_table(
    ["字段", "核对内容"],
    [
        ["企业名称 / 城市", "与营业执照、实际经营地址一致；不要仅凭简称通过。"],
        ["主营材料 / 规格", "与资质范围匹配，例如商品混凝土需核对预拌混凝土相关资质；规格型号需与实物图片、报价口径一致。"],
        ["实物图片", "品类、规格和实物图片应相互一致；只有文件名字、没有图片或图片与品类明显不符时先退回。"],
        ["月供、报价、成本", "月供与项目规模是否匹配；报价是否高于成本；价格单位是否正确。"],
        ["预计交期", "是否与品类和运输方式相符；异常短或异常长时先退回。"],
        ["资质说明", "营业执照及行业资质是否完整、清晰；是否包含与本次供应品类相关的证明。"],
        ["关联信用档案", "当前版本同时启用一份基础信用档案；通过后系统会显示“已核验”和基础评分。"],
    ],
    [Cm(4.2), Cm(12.6)],
)

add_h2("6.3  操作结果")
add_data_table(
    ["操作", "系统变化", "对外的效果"],
    [
        ["通过核验", "供应商进入匹配库；关联企业档案转为已核验，系统设置基础信用分为 80，并按提交的资质生成证书列表；供应商首批货源自动通过", "供应商会出现在智能匹配中，首批货源进入货源大厅；企业进入公开信用中心"],
        ["驳回并移除", "确认后删除供应商申请及其关联的待启用公司档案，并清理相关锁定记录与报价（如有）", "供应商和待启用档案不再对外显示"],
    ],
    [Cm(3.2), Cm(8.0), Cm(5.6)],
)

add_h2("6.4  注意事项")
add_bullet("系统会在提交时拦截重复企业名称，但仍建议核对是否为同一实际控制主体。", bold_prefix="重复主体：")
add_bullet("供应商通过核验后，新增或修改的货源仍需要逐条核验；供应商同一材料品类和规格只允许保留一个有效挂单，系统会在提交时拦截重复。", bold_prefix="后续货源：")
add_bullet("资格、产能、报价和交期需要多头核对；通过核验不表示平台对供应商的履约能力作担保。", bold_prefix="审核边界：")
add_bullet("当前演示版通过核验后信用分统一为 80 分，后续没有自动动态评分；如正式运营，应另行设计评分与复核机制。", bold_prefix="评分说明：")

add_h2("6.5  货源挂单核验")
add_body("供应商通过入驻核验后，后续新增或修改货源会进入“待核验货源”队列。卡片显示供应商、材料、规格、报价、成本、可供数量、交期、货源类型、质量等级、实物图片、价格提示和急售证据。")
add_data_table(
    ["检查项", "核验要求"],
    [
        ["材料 / 规格 / 图片", "品类、规格、单位与实物图片一致；避免“标砂卖钢”或图文不符。"],
        ["常规 / 急售", "急售必须填写急售原因、批次号、仓库、适用说明或使用限制，并上传实物图片；未填或信息含糊不通过。"],
        ["质量等级", "A 优质 / B 合格 / C 经济型要与检测说明、资质、图片和报价信息相互支持；不能只凭供应商自评。"],
        ["价格异常提示", "同品类正常货源达到 3 条时参考中位价；不足时用申报成本兜底。提示为低价时，先看是否为合理急售或质量差异，不自动下架。"],
        ["重复挂单", "同一供应商同一材料品类和规格只保留一个待核验或已上线挂单；如已有待核验或已上线记录，应要求供应商编辑原挂单。"],
    ],
    [Cm(4.0), Cm(12.8)],
)
add_data_table(
    ["操作", "系统变化", "对外效果"],
    [
        ["通过核验", "挂单标记为已核验，写入核验时间；编辑后重新提交的挂单同样需要再次核验", "进入货源大厅与智能匹配；价格异常提示仍按当前数据动态显示"],
        ["驳回", "挂单标记为已驳回并保留平台说明；不会进入货源大厅", "企业可在“我的货源”中编辑后重新提交；驳回原因会显示给企业"],
    ],
    [Cm(3.0), Cm(8.0), Cm(5.8)],
)
add_callout("核验边界", "货源核验是平台对提交材料的形式核验和展示管理，不是实物抽检，也不构成质量、供货或付款担保。急售、经济型和价格异常提示必须让项目方在下单前自行确认。", fill=FILL_AMBER, border=BORDER_AMBER, title_color=AMBER)

# ---------------------------------------------------------
# 7. 信用线索核验
# ---------------------------------------------------------
add_h1("7  信用线索核验")
add_h2("7.1  线索来源")
add_body("登录企业在信用中心可以对某家企业发起“举报”，或提交“申请更新”，填写类型、情况说明、证据 / 来源说明及联系人。线索提交后进入“待核验线索”；线索内容不会在公开页面展示，提交人和管理员可在页面流程中查看。")

add_h2("7.2  线索卡片")
add_body("卡片显示线索类型（举报线索 / 信息更新）、问题类型、目标企业、提交时间、联系人、情况说明和证据 / 来源说明。")
add_h2("7.3  处理方式")
add_data_table(
    ["操作", "系统变化"],
    [
        ["核验通过", "线索状态改为“已核验”，记录核验时间。"],
        ["驳回", "线索状态改为“已驳回”，记录处理时间。"],
    ],
    [Cm(4.0), Cm(12.8)],
)

add_h2("7.4  重要说明")
add_bullet("当前版本核验通过只会改变线索状态，不会自动向企业档案添加荣誉 / 违规记录，不会自动加入黑名单，也不会重新计算信用分。要把荣誉或违规通报公开到信用档案，请使用第 8 章的“商会公告导入”。", bold_prefix="不等于公示：")
add_bullet("在作出核验结论前，尽量核对官方来源或要求补充证据；举报内容可能涉及名誉和隐私，不要在未核实时公开传播。", bold_prefix="证据：")
add_bullet("当前平台没有预置黑名单，工作台也没有新增或移除黑名单的界面；正式黑名单需要依据平台规则与人工复核，后续版本另行开发。", bold_prefix="黑名单：")

# ---------------------------------------------------------
# 8. 商会公告归档
# ---------------------------------------------------------
add_h1("8  商会公告归档")
add_h2("8.1  归档目标")
add_body("工作台右侧“商会公告导入”用于把属地商会、协会或监管部门公开的荣誉评比、违规通报整理进企业信用档案，并保留原文链接与归档时间。")

add_h2("8.2  操作步骤")
add_step_table([
    ["1", "在工作台右侧粘贴公告原文链接（以 http:// 或 https:// 开头），点击“解析原文”。"],
    ["2", "等待系统抓取。成功后自动填入标题、发布日期、来源和摘要；如果正文为空，手动粘贴摘要。"],
    ["3", "人工核对标题、日期、发布机构和关联企业。关联企业只能选择已核验企业。"],
    ["4", "选择记录类型（荣誉评比 / 违规通报）、状态、公示期或有效期，补充摘要。"],
    ["5", "点击“保存为档案记录”。记录进入“最近归档”，并在公开信用中心显示；如带原文链接，可打开原始公告。"],
])

add_h2("8.3  字段与填写要求")
add_data_table(
    ["字段", "要求"],
    [
        ["公告原文链接", "使用官方公开链接；仅 http / https 公网页面；原始公告以发布机构为准。"],
        ["公告标题 / 日期 / 来源", "与官方页面一致；解析结果必须人工复核，不要凭记忆补写。"],
        ["关联企业", "必须是已核验企业，且公告主体与企业法定名称一致。"],
        ["记录类型", "荣誉评比（honor）或违规通报（warning），按公告实际内容选择。"],
        ["公示期 / 有效期", "荣誉一般填写公示期截止日期；通报可为空，按公告填写。"],
        ["状态", "荣誉常用“已公示 / 有效”；通报常用“已通报 / 已整改”。以原文为准。"],
        ["摘要", "客观摘录公告要点，避免加入个人评价或未公开信息。"],
    ],
    [Cm(4.0), Cm(12.8)],
)

add_h2("8.4  解析与来源限制")
add_bullet("部分商会官网使用 JavaScript 动态加载正文，系统可能只解析出标题；此时请手动粘贴正文摘要。", bold_prefix="动态页面：")
add_bullet("抓取只接受公开的 HTML 页面，会拒绝本机、内网地址和超大页面，正常抓取设有超时限制。", bold_prefix="网络安全：")
add_bullet("当前没有指定商会的自动订阅或定时抓取；管理员需要主动粘贴公告链接。", bold_prefix="来源接入：")
add_bullet("同一公告重复导入时系统不会自动去重，保存前请先核对现有记录。", bold_prefix="重复记录：")

add_h2("8.5  归档后的效果与限制")
add_bullet("信用中心会按荣誉 / 违规通报分栏展示，并保留来源、日期与有效期。", bold_prefix="公开展示：")
add_bullet("导入公告只新增信用记录，当前版本不会自动调整信用分，也不会自动生成黑名单记录。", bold_prefix="不会自动评分：")
add_bullet("系统不会自动修改原始公告内容；如后续需要更正，应在新的公告或信用更新流程中记录。", bold_prefix="原文为准：")

add_callout("归档原则", "只归档公开信息，不把未公开的举报、聊天记录或未经核验的材料写入信用档案。公告标题、日期、发布机构和关联企业必须逐项人工核对。", fill=FILL_AMBER, border=BORDER_AMBER, title_color=AMBER)

# ---------------------------------------------------------
# 9. 审核标准与日常运营
# ---------------------------------------------------------
add_h1("9  审核标准与日常运营")
add_h2("9.1  四条审核底线")
add_bullet("提交内容不完整、主体不一致、关键材料无法核验，不通过。", bold_prefix="不通过：")
add_bullet("急售必须能说明原因、批次、仓库、使用限制并提供实物图片；质量等级、价格异常提示要与证据一致；无法解释的异常低价先不通过。", bold_prefix="急售与价格：")
add_bullet("只在平台内按流程处理，不以口头承诺、私下转账或“先通过后补材料”替代审核。", bold_prefix="不跳步：")
add_bullet("荣誉、违规和信用记录必须能对应到官方公开依据或可核验证据。", bold_prefix="有出处：")
add_bullet("举报、联系人和企业资料只用于核验，不随意外传。", bold_prefix="不外传：")

add_h2("9.2  日常推荐节奏")
add_data_table(
    ["时间", "建议动作"],
    [
        ["开始工作", "登录管理员；检查“待核验项目”“待核验供应商”“待核验货源”“待核验线索”的计数；查看最近归档。"],
        ["审核期间", "按第 5-8 章逐条处理；有疑问的条目暂不通过，先补充证据或请示平台负责人。"],
        ["结束工作", "确认所有已处理条目的状态；点击右上角“退出”；对当天拒绝或争议记录做好线下备注。"],
        ["每周", "抽查公开信用档案与原文链接；检查是否有重复或明显错误记录；提醒系统维护人员备份数据。"],
    ],
    [Cm(3.2), Cm(13.6)],
)

add_h2("9.3  禁止事项")
add_bullet("不要把管理员账号密码或验证码发给企业；不要用个人微信、邮件等渠道公开发送总管理标识配置。", bold_prefix="禁止泄露：")
add_bullet("不要用管理员身份为特定企业“背书”或承诺交易、付款、供货和履约。", bold_prefix="禁止背书：")
add_bullet("未核验的举报、争议和资料不得写入荣誉或违规记录。", bold_prefix="禁止先公示：")
add_bullet("不要在未确认的情况下删除项目、驳回供应商或清空业务数据。", bold_prefix="禁止误操作：")
add_bullet("同一企业不能重复发布同名同城市项目、同名同城市供应商或相同信用线索；发现重复时让企业修改原记录，不要为其绕过限制。", bold_prefix="禁止重复发布：")

# ---------------------------------------------------------
# 10. 安全与运维提醒
# ---------------------------------------------------------
add_h1("10  安全与运维提醒")
add_h2("10.1  总管理账号与管理员账号")
add_bullet("系统不提供管理员代码入口；管理员和总管理都使用个人账号登录，管理员申请由总管理审批，撤销管理员会清理其登录会话。", bold_prefix="账号体系：")
add_bullet("系统尚未接入管理员二次验证和逐条操作审计；正式运营前应补齐，并对管理员权限变更保留人工记录。", bold_prefix="审计限制：")
add_bullet("管理员只能审核企业主体并设置信用等级 / 评分；后续负责人由任一已生效企业负责人审批，管理员不应代替企业作出内部授权。", bold_prefix="企业授权边界：")
add_bullet("总管理手机号 / 邮箱由系统维护人员配置在服务端环境变量 XUNJIAN_SUPER_ADMIN_IDENTIFIERS 中；修改后需要重启 xunjian 服务。", bold_prefix="总管理配置：")

add_h2("10.2  会话和设备")
add_bullet("在公共电脑、展厅设备或他人浏览器上使用后，必须点击“退出”。", bold_prefix="退出：")
add_bullet("管理员会话由浏览器 Cookie 保存，关闭浏览器不保证立即失效；不要在共享设备保存密码或验证码。", bold_prefix="Cookie：")
add_bullet("管理员账号本质是个人账号，退出后可用原手机号 / 邮箱重新登录；总管理账号也使用配置的个人账号登录。", bold_prefix="会话切换：")

add_h2("10.3  数据与清空业务数据")
add_bullet("线上业务数据存放在服务端 SQLite：/opt/xunjian/server/data/xunjian.db；上传文件在 /opt/xunjian/server/uploads/。管理员不需要直接操作服务器文件。", bold_prefix="数据位置：")
add_bullet("管理员页脚的“清空业务数据”会清除项目、供应商、货源挂单、报价、企业、锁定记录、信用线索、公告归档与举报 / 更新等业务数据；账号不会被删除，上传目录中的历史文件也不会自动清理。", bold_prefix="清空业务：")
add_bullet("清空会覆盖当前所有业务数据，只在培训或明确的数据重置时使用；操作前请确认并通知相关人员。", bold_prefix="慎用：")

add_h2("10.4  系统维护边界")
add_bullet("管理员不应自行修改服务器、数据库、Nginx、证书或环境变量；如需变更，请联系平台系统维护人员。", bold_prefix="维护分工：")
add_bullet("出现管理员申请无人审批、服务无法访问、数据同步失败或页面长时间无响应时，记录时间和现象后联系系统维护人员。", bold_prefix="异常上报：")
add_bullet("AI 状态和运行模式显示在工作台侧栏；未配置 AI 接口时使用本地规则解析，管理员不需要在业务页面配置 API Key。", bold_prefix="AI / 运行模式：")

# ---------------------------------------------------------
# 11. 常见问题
# ---------------------------------------------------------
add_h1("11  常见问题")
add_data_table(
    ["问题", "处理方式"],
    [
        ["为什么登录页没有管理员代码入口？", "系统已移除管理员代码入口。管理员与总管理都使用个人账号登录：个人注册时或个人中心勾选“申请平台管理员”，由总管理审批。"],
        ["管理员申请如何提交？", "可在“注册个人”时勾选“申请平台管理员”，也可登录后在个人中心勾选并提交；企业注册和企业负责人不提供该选项；管理员账号不能加入或创建企业。被驳回或撤销后可重新申请。"],
        ["管理员申请多久能通过？", "由总管理在平台工作台“管理员申请与账号”中审批；通过后重新登录或刷新页面即可看到工作台。"],
        ["企业注册后为什么企业功能不可用？", "企业当前为 pending_review（待平台审核）或 pending_rating（待评级），也可能负责人仍在待企业负责人审批。请到“待审核企业”审核并激活；负责人加入由任一已生效企业负责人审批，平台管理员不代替审批。"],
        ["总管理账号如何获得？", "由系统维护人员在服务器 .env 配置手机号 / 邮箱，再用该手机号 / 邮箱注册个人账号即可自动成为总管理；不能使用企业账号。"],
        ["为什么登录成功后看不到工作台？", "确认该个人账号的管理员申请已被总管理审批通过；普通个人或企业负责人不会出现工作台入口；总管理账号由服务器 .env 配置的手机号 / 邮箱识别。"],
        ["工作台队列里看不到用户刚提交的数据？", "工作台读取的是页面加载时的数据快照，刷新浏览器后再查看。"],
        ["“解析原文”没有摘要，只有标题？", "原网站可能由 JavaScript 动态加载正文。请在摘要框手动粘贴正文摘要，并保留原始链接。"],
        ["线索核验通过后，信用档案为什么没有新增记录？", "线索核验只改变线索状态；荣誉或违规记录需要使用“商会公告导入”另行归档。"],
        ["导入公告后，企业信用分为什么没有变化？", "当前版本不会因导入公告自动重算信用分。"],
        ["黑名单在哪里添加或移除？", "当前工作台没有黑名单编辑入口，平台也没有预置黑名单；正式操作需按平台制度和后续版本执行。"],
        ["供应商提交了货源，为什么货源大厅没有显示？", "新货源或修改后的货源需要先在“待核验货源”中通过核验；未通过、待核验或已驳回的货源不会进入货源大厅与智能匹配。"],
        ["同类货源重复发布为什么会被拒绝？", "同一供应商、同一材料品类和同一规格只保留一个待核验或已上线挂单；系统会提示企业编辑原挂单，而不是重复发布。"],
        ["价格异常提示会自动下架吗？", "不会。价格提示只用于提醒管理员复核，不自动删除或下架；急售低价按急售标签展示，需结合急售原因、质量等级和图片人工判断。"],
        ["项目方在哪里看到供应商报价？", "项目方或管理员进入项目详情后，在右侧“收到的报价”区域查看；报价不涉及付款或交易担保。"],
        ["“清空业务数据”会删除企业账号吗？", "不会。它会清空项目、供应商、企业、锁定记录和线索等业务内容；账号保留，历史上传文件不会自动清理。"],
        ["总管理账号忘记密码怎么办？", "在登录页使用配置的手机号通过“忘记密码”验证绑定手机号后重置；管理员账号同样使用个人密码重置流程。"],
        ["总管理手机号 / 邮箱会显示在网页代码里吗？", "不会。总管理标识只配置在服务器 .env，网页只根据登录后的账号权限显示工作台。"],
        ["企业负责人退出企业后还能登录吗？", "可以。退出审批通过后账号恢复个人身份，登录仍使用原手机号 / 邮箱；需要重新加入时从个人中心申请或接受邀请。"],
        ["管理员为什么不能加入企业？", "平台管理员只保留个人身份和工作台权限，服务端在注册、加入、邀请、审批和创建企业时都会阻止；如需加入企业，应使用普通个人账号。"],
    ],
    [Cm(5.8), Cm(11.0)],
    size=9.0,
)

# ---------------------------------------------------------
# Appendix A
# ---------------------------------------------------------
doc.add_page_break()
add_h1("附录 A  总管理账号配置与维护")
add_body("总管理账号通过服务器 .env 的 XUNJIAN_SUPER_ADMIN_IDENTIFIERS 识别，不使用管理员代码。系统不再提供旧版管理员代码入口，管理员申请由总管理使用个人账号审批。")

add_h2("A.1  配置方式")
add_body("以下操作只由平台系统维护人员执行；管理员不需要登录服务器。填写总管理手机号或邮箱后，使用对应标识注册个人账号即可自动成为总管理。")
add_code_block([
    "# 在服务器上编辑 /opt/xunjian/server/.env",
    "XUNJIAN_SUPER_ADMIN_IDENTIFIERS=<总管理手机号或邮箱>",
    "systemctl restart xunjian",
])
add_body("多个总管理标识使用英文逗号分隔。修改后需要重启服务；建议同时检查管理员申请、现有管理员列表和总管理登录状态。", after=8)

add_h2("A.2  注意事项")
add_bullet("总管理必须用配置的手机号或邮箱注册个人账号；企业注册不能成为总管理，总管理也不能加入或创建企业。", bold_prefix="个人账号：")
add_bullet("总管理标识只配置在服务器 .env，不写入前端或本手册；管理员代码入口已移除，旧代码不再有效。", bold_prefix="不再使用代码：")
add_bullet("总管理撤销管理员后会清除该管理员的登录会话；如需撤销总管理权限，由系统维护人员处理服务器配置和账号权限。", bold_prefix="权限变更：")
add_bullet("离线单文件 site/xunjian.html 不提供管理员登录或工作台审批，只用于线下演示。", bold_prefix="离线演示：")

# ---------------------------------------------------------
# Appendix B
# ---------------------------------------------------------
add_h1("附录 B  状态与操作速查")
add_h2("B.1  常见状态")
add_data_table(
    ["对象", "状态", "含义"],
    [
        ["项目", "待人工核验", "企业或个人刚提交，只出现在工作台与“我的提交”中"],
        ["项目", "已核验上线", "管理员审核通过，可进入项目大厅与匹配库"],
        ["供应商", "待人工核验", "企业刚提交，未进入匹配库"],
        ["供应商", "已核验", "管理员审核通过，进入匹配库"],
        ["货源挂单", "待人工核验", "新增或修改后等待平台核验，不进入货源大厅与匹配"],
        ["货源挂单", "已上线", "管理员核验通过，进入货源大厅与匹配；急售 / 经济型有明确标记"],
        ["货源挂单", "已驳回", "未通过核验，企业可编辑后重新提交"],
        ["报价", "已报价", "企业供应商对项目材料提交的报价，项目方 / 管理员可见"],
        ["信用档案", "已核验 / 待启用", "企业对应的信用档案是否公开"],
        ["线索", "待核验 / 已核验 / 已驳回", "举报或更新申请的当前处理状态"],
        ["锁定供货", "已锁定", "企业提交的供货意向记录；不涉及付款"],
    ],
    [Cm(3.0), Cm(5.0), Cm(8.8)],
)

add_h2("B.2  管理员动作速查")
add_data_table(
    ["待处理对象", "通过核验的结果", "驳回 / 移除的结果"],
    [
        ["项目", "进入项目大厅与匹配；显示已核验", "从业务数据移除；不保存驳回原因"],
        ["供应商", "进入匹配库；关联公司的信用档案启用；首批货源自动通过", "移除供应商与待启用公司档案"],
        ["货源挂单", "进入货源大厅与匹配；价格异常提示继续动态显示", "标记已驳回并保留平台说明，企业可修改重提"],
        ["信用线索", "标记为已核验", "标记为已驳回"],
        ["商会公告", "保存后进入信用档案和最近归档", "当前版本无删除按钮，保存前请核对"],
    ],
    [Cm(3.8), Cm(6.6), Cm(6.4)],
)

add_h2("B.3  平台边界")
add_body("平台提供信息匹配、人工审核流程、货源信息展示与报价线索，不提供交易、支付、资金托管、担保或履约服务。管理员审核通过只是内部流程结果，不是对任何交易、项目、企业、货源质量或付款的背书；急售与质量等级由供应商申报，价格异常提示仅为规则判断。")

add_h2("B.4  文档修订记录")
add_body("v1.0（2026-12-20）初版；v1.1（2026-12-22）登录页拆分“企业 / 个人”，管理员复选框移入个人登录。", after=4)
add_body("v1.2（2026-12-24）登录 / 注册改为邮箱或手机号验证码；清空演示种子、业务数据与全部账号。", after=4)
add_body("v1.3（2026-12-24）增加项目风险分级、货源大厅、质量等级、急售证据、价格异常提示、防重复挂单与供应商报价；补充货源挂单核验流程。", after=4)
add_body("v1.4（2026-12-25）登录改为邮箱/手机号 + 密码与手机号 + 短信验证码，支持绑定手机重置密码；增加企业审核队列、企业信用等级 / 评分、企业负责人审批与共享企业工作区；管理员入口改到个人密码登录。", after=4)
add_body("v1.5（2026-12-25）增加寻建小寻 AI 助手、工作台待审核队列上下文和货源描述 AI 润色；AI 只做建议，不替代管理员人工审核。", after=4)
add_body("v1.6（2026-12-25）新增总管理账号、个人注册申请管理员、总管理审批与撤销；个人中心支持创建企业、申请加入、接受邀请和申请退出；所有已生效企业负责人均可审批加入 / 退出与发送邀请；第一负责人退出前需先转交。", after=4)
add_body("v1.7（2026-12-26）移除管理员代码登录及页面入口；管理员与总管理统一使用个人账号；删除旧版应急代码附录，更新总管理配置、安全与常见问题说明。", after=4)
add_body("v1.8（2026-12-26）个人中心增加“申请平台管理员”复选框，已注册个人可补申请或重新申请，提交后由总管理审批。", after=4)
add_body("v1.9（2026-12-30）增加同一企业重复发布限制：拦截同名同城市项目、同名同城市供应商和相同信用线索。", after=4)
add_body("v1.10（2026-12-30）主站顶部增加“急售”入口，已登录主站时通过一次性令牌联动登录急售区，并与急售区共用账号、密码和运营权限判断。", after=4)
add_body("v1.11（2026-12-30）增加供应商经营地址 / 营业执照号 / 可服务区域字段与校验，项目增加普通 / 急售采购通道，工作台增加运营数据看板；急售区货源展示增加风险摘要与咨询响应统计。", after=4)
add_body("v1.12（2026-12-30）项目详情增加短信通知供应商：一家解决优先 / 就近优先、每轮 5 家、两轮后兜底、自动与手动下一轮、响应链接与短信通道配置说明。", after=4)
add_body("v1.13（2026-12-31）更新当前数据规模与演示数据说明：主站项目、供应商、企业、报价、锁定、信用与急售数据，以及可登录演示账号说明。", after=4)

doc.core_properties.title = "寻建平台管理员使用手册"
doc.core_properties.subject = "管理员账号、平台工作台审核、企业身份切换、信用档案归档与权限说明"
doc.core_properties.author = "寻建"
doc.core_properties.keywords = "寻建, 管理员手册, 平台审核, 信用档案, 总管理"
doc.core_properties.comments = "内部资料，请勿外传。包含总管理账号配置与管理员操作说明，请按内部权限管理。"

OUT.parent.mkdir(parents=True, exist_ok=True)
doc.save(str(OUT))
print("saved:", OUT)
