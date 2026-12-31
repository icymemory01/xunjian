from pathlib import Path
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.style import WD_STYLE_TYPE
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parent.parent
TEAL = "0F4C5C"
TEAL_DARK = "123B44"
ORANGE = "D9772E"
MUTED = "667085"
LIGHT = "F3F7F8"
PALE_ORANGE = "FDF1E8"
BORDER = "D0D5DD"
BODY_FONT = "宋体"
HEAD_FONT = "微软雅黑"


def set_font(style, name, size=None, bold=None, color=None):
    style.font.name = name
    if size is not None:
        style.font.size = Pt(size)
    if bold is not None:
        style.font.bold = bold
    if color is not None:
        style.font.color.rgb = RGBColor.from_string(color)
    rPr = style.element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.append(rFonts)
    rFonts.set(qn("w:ascii"), name)
    rFonts.set(qn("w:hAnsi"), name)
    rFonts.set(qn("w:eastAsia"), name)


def run_font(run, name, size=None, bold=None, color=None, italic=None):
    run.font.name = name
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.font.bold = bold
    if color is not None:
        run.font.color.rgb = RGBColor.from_string(color)
    if italic is not None:
        run.font.italic = italic
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.append(rFonts)
    rFonts.set(qn("w:ascii"), name)
    rFonts.set(qn("w:hAnsi"), name)
    rFonts.set(qn("w:eastAsia"), name)


def shade(cell, color):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = tcPr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tcPr.append(shd)
    shd.set(qn("w:fill"), color)


def repeat_header(row):
    trPr = row._tr.get_or_add_trPr()
    tblHeader = OxmlElement("w:tblHeader")
    tblHeader.set(qn("w:val"), "true")
    trPr.append(tblHeader)


def cant_split(row):
    trPr = row._tr.get_or_add_trPr()
    child = OxmlElement("w:cantSplit")
    trPr.append(child)


def set_cell_text(cell, text, bold=False, size=9.2, color=None, align=None):
    cell.text = ""
    p = cell.paragraphs[0]
    if align is not None:
        p.alignment = align
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(2)
    run = p.add_run(str(text))
    run_font(run, BODY_FONT, size=size, bold=bold, color=color)
    cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER


def add_page_number(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run("第 ")
    run_font(run, BODY_FONT, size=8.5, color=MUTED)
    field = OxmlElement("w:fldSimple")
    field.set(qn("w:instr"), "PAGE")
    paragraph._p.append(field)
    run2 = paragraph.add_run(" 页")
    run_font(run2, BODY_FONT, size=8.5, color=MUTED)


def setup_document(title, subtitle, meta_lines, footer=True):
    doc = Document()
    section = doc.sections[0]
    section.page_width = Cm(21)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.1)
    section.bottom_margin = Cm(2.0)
    section.left_margin = Cm(2.2)
    section.right_margin = Cm(2.2)

    normal = doc.styles["Normal"]
    set_font(normal, BODY_FONT, 10.5, False, TEAL_DARK)
    normal.paragraph_format.line_spacing = 1.45
    normal.paragraph_format.space_after = Pt(4)

    for style_name, size, color, before, after in [
        ("Heading 1", 15, TEAL, 14, 6),
        ("Heading 2", 12, TEAL, 10, 4),
        ("Heading 3", 11, ORANGE, 8, 3),
    ]:
        style = doc.styles[style_name]
        set_font(style, HEAD_FONT, size, True, color)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True

    title_style = doc.styles["Title"]
    set_font(title_style, HEAD_FONT, 21, True, TEAL_DARK)
    title_style.paragraph_format.space_before = Pt(8)
    title_style.paragraph_format.space_after = Pt(4)
    title_style.paragraph_format.line_spacing = 1.2

    for name, size, bold, color in [
        ("Question", 10.5, True, TEAL_DARK),
        ("Option", 10.2, False, TEAL_DARK),
        ("Note", 9, False, MUTED),
        ("Small", 8.5, False, MUTED),
    ]:
        if name not in doc.styles:
            style = doc.styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
        else:
            style = doc.styles[name]
        set_font(style, BODY_FONT, size, bold, color)
        style.paragraph_format.line_spacing = 1.35
        style.paragraph_format.space_before = Pt(2)
        style.paragraph_format.space_after = Pt(2)
    doc.styles["Question"].paragraph_format.space_before = Pt(7)
    doc.styles["Question"].paragraph_format.keep_with_next = True
    doc.styles["Option"].paragraph_format.left_indent = Cm(0.75)
    doc.styles["Option"].paragraph_format.space_after = Pt(1)
    doc.styles["Note"].paragraph_format.left_indent = Cm(0.15)

    header = section.header
    header.is_linked_to_previous = False
    hp = header.paragraphs[0]
    hp.text = ""
    hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    hr = hp.add_run("寻建  ·  三创赛调研资料")
    run_font(hr, BODY_FONT, size=8.5, color=MUTED)
    pPr = hp._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "4")
    bottom.set(qn("w:space"), "4")
    bottom.set(qn("w:color"), BORDER)
    pBdr.append(bottom)
    pPr.append(pBdr)

    if footer:
        f = section.footer
        f.is_linked_to_previous = False
        add_page_number(f.paragraphs[0])

    p = doc.add_paragraph(style="Title")
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(title)
    run_font(r, HEAD_FONT, size=21, bold=True, color=TEAL_DARK)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(8)
    r = p.add_run(subtitle)
    run_font(r, HEAD_FONT, size=11.5, bold=False, color=ORANGE)

    meta = "　｜　".join(meta_lines)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(12)
    r = p.add_run(meta)
    run_font(r, BODY_FONT, size=8.8, color=MUTED)

    return doc


def body(doc, text, style=None, bold_prefix=None):
    p = doc.add_paragraph(style=style) if style else doc.add_paragraph()
    if bold_prefix and text.startswith(bold_prefix):
        r = p.add_run(bold_prefix)
        run_font(r, BODY_FONT, size=10.5, bold=True, color=TEAL)
        r = p.add_run(text[len(bold_prefix):])
        run_font(r, BODY_FONT, size=10.5, color=TEAL_DARK)
    else:
        r = p.add_run(text)
        run_font(r, BODY_FONT, size=10.5, color=TEAL_DARK)
    return p


def bullet(doc, text, bold_prefix=None, level=0):
    p = doc.add_paragraph(style="List Bullet" if level == 0 else "List Bullet 2")
    if bold_prefix and text.startswith(bold_prefix):
        r = p.add_run(bold_prefix)
        run_font(r, BODY_FONT, size=10.5, bold=True, color=TEAL)
        r = p.add_run(text[len(bold_prefix):])
        run_font(r, BODY_FONT, size=10.5, color=TEAL_DARK)
    else:
        r = p.add_run(text)
        run_font(r, BODY_FONT, size=10.5, color=TEAL_DARK)
    return p


def add_table(doc, headers, rows, widths=None, header_fill=TEAL, font_size=9.2):
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    if widths:
        for i, width in enumerate(widths):
            table.columns[i].width = Cm(width)
    for i, h in enumerate(headers):
        cell = table.rows[0].cells[i]
        shade(cell, header_fill)
        set_cell_text(cell, h, bold=True, size=font_size, color="FFFFFF", align=WD_ALIGN_PARAGRAPH.CENTER)
        if widths:
            cell.width = Cm(widths[i])
    repeat_header(table.rows[0])
    cant_split(table.rows[0])
    for ri, row in enumerate(rows):
        table_row = table.add_row()
        cant_split(table_row)
        cells = table_row.cells
        for ci, value in enumerate(row):
            if widths:
                cells[ci].width = Cm(widths[ci])
            set_cell_text(cells[ci], value, size=font_size, align=WD_ALIGN_PARAGRAPH.LEFT if ci == 0 else WD_ALIGN_PARAGRAPH.CENTER)
            if ri % 2 == 1:
                shade(cells[ci], LIGHT)
    doc.add_paragraph().paragraph_format.space_after = Pt(1)
    return table


def add_matrix(doc, intro, statements, scale_note="1 = 没有帮助，7 = 帮助很大"):
    body(doc, intro, style="Question")
    note = doc.add_paragraph(style="Note")
    note.add_run(scale_note)
    table = doc.add_table(rows=1, cols=8)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    widths = [7.8, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]
    for i, width in enumerate(widths):
        table.columns[i].width = Cm(width)
    header = table.rows[0]
    set_cell_text(header.cells[0], "题项", bold=True, size=9.2, color="FFFFFF")
    shade(header.cells[0], TEAL)
    for i in range(1, 8):
        set_cell_text(header.cells[i], str(i), bold=True, size=9.2, color="FFFFFF", align=WD_ALIGN_PARAGRAPH.CENTER)
        shade(header.cells[i], TEAL)
    repeat_header(header)
    cant_split(header)
    for idx, statement in enumerate(statements, start=1):
        row = table.add_row()
        cant_split(row)
        set_cell_text(row.cells[0], f"{idx}. {statement}", size=9.2)
        for i in range(1, 8):
            set_cell_text(row.cells[i], "□", size=10, align=WD_ALIGN_PARAGRAPH.CENTER)
    doc.add_paragraph().paragraph_format.space_after = Pt(1)
    return table


def question(doc, number, text, tag="单选"):
    p = doc.add_paragraph(style="Question")
    r = p.add_run(f"Q{number}. ")
    run_font(r, BODY_FONT, size=10.5, bold=True, color=ORANGE)
    r = p.add_run(text)
    run_font(r, BODY_FONT, size=10.5, bold=True, color=TEAL_DARK)
    r = p.add_run(f"【{tag}】")
    run_font(r, BODY_FONT, size=9, bold=False, color=MUTED)
    return p


def options(doc, opts, multi=False):
    marker = "□" if multi else "○"
    for opt in opts:
        p = doc.add_paragraph(style="Option")
        r = p.add_run(marker + " ")
        run_font(r, BODY_FONT, size=10.2, color=TEAL)
        r = p.add_run(opt)
        run_font(r, BODY_FONT, size=10.2, color=TEAL_DARK)


def note(doc, text):
    p = doc.add_paragraph(style="Note")
    r = p.add_run(text)
    run_font(r, BODY_FONT, size=9, color=MUTED)
    return p


def page_break(doc):
    doc.add_page_break()


def add_questionnaire_intro(doc, audience_text, extra_notes=None):
    body(doc, audience_text)
    p = doc.add_paragraph(style="Note")
    p.add_run("填写说明：本问卷匿名填写，仅用于“三创赛”项目调研与统计分析；答案无对错，请按真实经历作答。预计用时 8—10 分钟。")
    if extra_notes:
        for item in extra_notes:
            p = doc.add_paragraph(style="Note")
            p.add_run(item)
    p = doc.add_paragraph()
    r = p.add_run("问卷编号（团队填写）：____________　　调研日期：______年____月____日")
    run_font(r, BODY_FONT, size=9, color=MUTED)


def add_questionnaire_end(doc):
    body(doc, "问卷到此结束。非常感谢您的参与！")


def build_research_plan():
    doc = setup_document(
        "寻建·三创赛调研方案",
        "建筑建材供需协同平台的需求、信任与付费意愿研究",
        ["项目：寻建", "赛事：全国大学生电子商务“创新、创意及创业”挑战赛", "版本：V1.0", "日期：2026年12月"],
    )
    body(doc, "本方案用于统一团队对调研目标、样本、问卷、访谈、原型测试和分析方法的理解。正式报告只写实际回收和访谈得到的结果，不预填结论。")
    p = doc.add_paragraph(style="Note")
    p.add_run("提示：本文件是调研执行底稿，不是调研结果；文中“建议样本量”为执行目标，最终以实际有效样本为准。")

    doc.add_heading("一、调研背景与问题", level=1)
    body(doc, "建筑建材采购具有金额大、参与方多、质量与履约风险高、急售和尾货信息真假难辨等特点。寻建尝试用项目需求、供应商核验、信用档案、报价与锁定、急售货源、短信分轮通知和 AI 助手，降低供需双方的信息不对称与沟通成本。")
    body(doc, "对三创赛而言，需要证明的不是“功能很多”，而是：这些功能是否对应真实痛点，用户是否愿意用、愿意为什么付费，以及平台机制能否在真实交易中成立。")

    doc.add_heading("二、调研目标", level=1)
    for item in [
        "识别建筑建材采购方与供应商当前的真实找货、获客和交易方式，以及最耗时的环节。",
        "判断信息不对称、质量与资质核验、信用与履约风险在交易中的相对重要性。",
        "验证项目需求、急售货源、报价锁定、短信分轮通知和 AI 助手等功能的使用价值。",
        "测试“一家解决优先 / 就近优先”短信机制在不同工期和距离条件下的用户偏好。",
        "评估会员、线索费、成交佣金、急售曝光等付费方式的可接受度。",
        "为商业计划书中的用户画像、价值主张、收入模式和下一步产品迭代提供证据。",
    ]:
        bullet(doc, item)

    doc.add_heading("三、研究假设", level=1)
    add_table(
        doc,
        ["编号", "假设内容", "主要验证方式"],
        [
            ["H1", "信息不对称与信任成本是建筑建材交易的主要痛点之一。", "痛点排序、访谈、最近一次交易复盘"],
            ["H2", "平台人工核验、企业信用档案、急售治理能提升陌生交易的意愿。", "信任机制矩阵、分组比较、访谈"],
            ["H3", "短信“一家解决优先 / 就近优先”的偏好受工期与距离影响。", "场景题 A/B、访谈追问、工期条件比较"],
            ["H4", "用户愿意为有效线索、曝光或信用信息付费，但对付费方式敏感。", "价格阶梯、付费方式选择、访谈"],
            ["H5", "需求侧更关注找货与核验，供给侧更关注获客、回款与曝光。", "两侧问卷对比、访谈编码"],
            ["H6", "AI 助手是辅助价值，不是用户使用平台的首要原因。", "功能矩阵、AI 单题、访谈"],
        ],
        widths=[1.3, 9.0, 5.4],
    )

    doc.add_heading("四、调研对象与样本设计", level=1)
    add_table(
        doc,
        ["对象", "具体人群", "建议样本", "作用"],
        [
            ["需求侧", "建筑企业采购经理、项目经理、材料员、个体项目方", "有效问卷 150—180 份", "验证找货、比价、核验与付费意愿"],
            ["供给侧", "建材供应商、经销商、贸易商、厂家业务员、急售货主", "有效问卷 90—120 份", "验证获客、曝光、报价与付费意愿"],
            ["行业访谈", "需求侧 8—10 人、供给侧 7—10 人", "15—20 人", "解释问卷背后的真实场景和决策链"],
            ["行业专家", "建材市场管理方、行业协会、平台运营人员", "2—3 人", "校验行业判断、渠道与合规风险"],
        ],
        widths=[2.0, 6.7, 3.7, 4.2],
    )
    body(doc, "建议最终有效问卷 250—300 份。若时间或资源有限，至少保证需求侧 120 份、供给侧 80 份，并在报告中如实说明样本局限。")

    doc.add_heading("五、调研方法组合", level=1)
    for item in [
        "问卷：验证痛点普遍性、功能接受度、使用意愿和付费意愿。",
        "深度访谈：还原最近一次真实交易，理解信任来源、决策人和拒绝理由。",
        "原型任务测试：让受访者在真实网页上完成找项目、看货源、打开短信通知等任务，记录完成率、耗时和卡点。",
        "二手资料：使用行业协会、公开报道、建材价格资料做背景补充；不使用无法核验的“市场规模”数字。",
    ]:
        bullet(doc, item)

    doc.add_heading("六、问卷设计", level=1)
    add_table(
        doc,
        ["模块", "内容", "需求侧", "供给侧", "目的"],
        [
            ["A 筛选与身份", "行业经历、角色、城市、企业类型、规模", "Q1—Q6", "Q1—Q6", "保证样本有效"],
            ["B 现有行为", "最近一次交易、渠道、找对方耗时、联系数量", "Q7—Q11", "Q7—Q11", "避免只问假设"],
            ["C 痛点", "最频繁问题、耗时环节、急售真假、信任来源", "Q12—Q16", "Q12—Q16", "找第一痛点"],
            ["D 信任与机制", "平台核验、信用档案、急售治理、资质授权", "Q14—Q16", "Q14—Q16", "验证信任机制"],
            ["E 功能场景", "智能匹配、急售、短信分轮、响应链接、AI", "Q17—Q24", "Q17—Q25", "验证产品方案"],
            ["F 意愿与付费", "使用意愿、会员、线索费、佣金、价值排序", "Q25—Q31", "Q26—Q32", "验证商业模式"],
            ["G 开放题", "改进建议、访谈邀约", "Q32—Q33", "Q33—Q34", "补充解释与后续约访"],
        ],
        widths=[2.3, 6.0, 2.2, 2.2, 3.9],
    )
    body(doc, "问卷设计原则：用最近一次真实交易代替空泛提问；先行为、后态度，再场景和付费；单题只问一件事；态度题使用 7 级量表；保留注意力检测和开放题；需求侧、供给侧分开发放，避免题目错配。")

    doc.add_heading("七、访谈设计", level=1)
    for item in [
        "采用半结构化访谈，每次 15—20 分钟；征得同意后录音或记录，匿名化引用。",
        "先请受访者复盘最近一次采购或销售，再追问痛点、信任、功能与付费。",
        "访谈中不向受访者解释“正确答案”，不使用诱导性问法。",
        "访谈对象尽量覆盖不同城市、不同企业规模、不同材料类别和不同角色。",
        "访谈结束后 24 小时内整理纪要，保留关键原话和相反的案例。",
    ]:
        bullet(doc, item)

    doc.add_heading("八、原型任务测试", level=1)
    body(doc, "请受访者使用实际页面完成以下任务，观察而不是提示；如卡住，记录卡点和原因。")
    add_table(
        doc,
        ["任务", "观察指标"],
        [
            ["查看一个已核验项目的材料需求", "完成率、耗时、是否找到目标信息"],
            ["搜索某类货源并判断是否可报价", "完成率、筛选路径、误解点"],
            ["打开“短信通知供应商”，查看分轮计划", "是否理解轮次、容量、距离和偏好"],
            ["查看一条急售货源的证据和风险提示", "是否注意到质量、锈蚀、批次等信息"],
            ["查看报价 / 锁定供货进度", "是否能说出当前进度和下一步"],
        ],
        widths=[8.7, 7.0],
    )

    doc.add_heading("九、发放与抽样计划", level=1)
    for item in [
        "线上：团队与企业联系人定向发送、行业协会 / 建材市场 / 校友群转发；记录来源渠道。",
        "线下：建材市场、建筑企业、项目现场拜访；每个渠道保留发放和回收记录。",
        "配额：控制需求侧与供给侧、城市、企业规模的比例，避免只由同学或单一企业填写。",
        "激励：可提供匿名研究报告或小礼品，但不以现金诱导填写。",
        "预测试：先找 20—30 人试填，检查题目理解、时长、逻辑跳转和选项缺失。",
    ]:
        bullet(doc, item)

    doc.add_heading("十、数据分析计划", level=1)
    for item in [
        "数据清洗：剔除未通过筛选题、答题时长过短、直线作答、注意力检测失败、逻辑矛盾和重复填写的样本。",
        "样本描述：需求侧 / 供给侧、城市、企业规模、角色、材料类别的频数和比例。",
        "痛点分析：均值、排序、选择比例；按角色、城市、企业规模分组比较。",
        "信度与效度：Cronbach's α、KMO、Bartlett 检验和探索性因子分析（样本量足够时）。",
        "差异检验：独立样本 t 检验、卡方检验、单因素方差分析。",
        "影响因素：使用意愿、付费意愿的线性回归或 Logistic 回归；报告系数方向和显著性。",
        "场景题：短信 A/B 选择比例，比较不同工期、距离和角色下的选择差异。",
        "访谈分析：主题编码，把“痛点—证据—产品动作—商业动作”对应起来。",
        "三角互证：问卷结果、访谈原话、原型测试数据相互印证；不支持的假设也要保留并解释。",
    ]:
        bullet(doc, item)

    doc.add_heading("十一、质量控制与伦理", level=1)
    for item in [
        "问卷开头说明调研目的、匿名性和预计时长；不收集与调研无关的敏感信息。",
        "访谈录音、联系方式仅用于调研，报告引用时使用编号，不出现真实姓名、手机号和公司敏感信息。",
        "同一账号、手机号、IP 限制重复填写；问卷平台开启逻辑跳转和必答设置。",
        "保留原始数据、清洗规则、发放记录和分析代码 / 表格，便于复核。",
        "不编造样本、不篡改数据、不把用户“愿意了解”写成“愿意付费”。",
    ]:
        bullet(doc, item)

    doc.add_heading("十二、时间计划", level=1)
    add_table(
        doc,
        ["阶段", "时间", "主要工作"],
        [
            ["准备", "第 1 周", "确定对象、完成访谈提纲、设计并预测试问卷、修订题目"],
            ["收集", "第 2 周", "正式发放问卷、完成访谈、开展原型任务测试、记录发放渠道"],
            ["分析", "第 3 周", "清洗数据、统计分析、访谈编码、制作图表、写调研报告"],
            ["打磨", "评审前", "核对数据与结论、补充局限、统一图表和引用、准备答辩问答"],
        ],
        widths=[2.3, 2.4, 11.0],
    )

    doc.add_heading("十三、预期成果", level=1)
    for item in [
        "一份 3000—6000 字的调研报告（含样本描述、结果、图表、结论和局限）。",
        "两份问卷：需求侧问卷与供给侧问卷，附原始数据导出文件和清洗说明。",
        "15—20 份访谈纪要（匿名）和 3—5 个典型用户画像。",
        "一份原型任务测试记录：任务完成率、耗时、卡点和可用性评分。",
        "一张“调研发现—产品动作—商业动作”对照表，直接用于商业计划书和路演。",
    ]:
        bullet(doc, item)

    doc.add_heading("十四、三创赛表达建议", level=1)
    for item in [
        "把调研当作证据链，而不是附件：每个核心功能至少对应一个痛点或访谈原话。",
        "明确区分“真实数据”“样本内发现”“行业推测”，不夸大代表性。",
        "报告里同时写“支持”和“不支持”的假设，比只写好结果更可信。",
        "商业计划书的收入模式要能追溯到付费题，不要只写“未来可以收佣金”。",
        "答辩准备 3 个问题：样本结构是否可信？竞品为什么替代不了？下一步如何验证？",
    ]:
        bullet(doc, item)
    doc.save(ROOT / "寻建_三创赛调研方案.docx")


def build_demand_questionnaire():
    doc = setup_document(
        "寻建·需求侧调研问卷",
        "建筑建材采购方与项目方使用意愿调查",
        ["项目：寻建", "对象：采购方 / 项目方 / 材料员", "预计用时：8—10 分钟", "版本：V1.0"],
    )
    add_questionnaire_intro(
        doc,
        "您好！我们是“寻建”项目团队，正在参加全国大学生电子商务“创新、创意及创业”挑战赛。本问卷希望了解建筑建材采购方如何找供应商、如何判断质量与信用，以及哪些平台功能真正有用。",
        ["本问卷不涉及任何交易承诺，也不会向第三方披露您的个人或企业信息。"],
    )
    page_break(doc)

    doc.add_heading("第一部分　行业经历与基本信息", level=1)
    question(doc, 1, "最近 12 个月，您是否参与过建筑或建材的采购、项目采购或材料管理？", "单选")
    options(doc, ["是", "否（请直接结束问卷，感谢参与）"])
    question(doc, 2, "您在本企业 / 项目中的主要角色是？", "单选")
    options(doc, ["企业采购负责人", "采购经理 / 采购员", "项目经理 / 技术负责人", "材料员", "个体项目方 / 自建房业主", "其他（请注明）：____________"])
    question(doc, 3, "您主要工作所在城市是？", "单选")
    options(doc, ["杭州", "宁波", "绍兴", "嘉兴", "湖州", "苏州", "上海", "其他（请注明）：____________"])
    question(doc, 4, "您所在企业 / 项目的主要类型是？", "单选")
    options(doc, ["房建工程", "市政工程", "装饰装修", "钢结构 / 工业厂房", "基础设施", "自建房 / 小型工程", "其他（请注明）：____________"])
    question(doc, 5, "您所在企业 / 项目最近一年的建材采购额约为？", "单选")
    options(doc, ["100 万元以下", "100—500 万元", "500—2000 万元", "2000—5000 万元", "5000 万元以上", "不便透露"])
    question(doc, 6, "您主要采购哪些材料？", "多选")
    options(doc, ["螺纹钢 / 热轧钢筋", "水泥", "砂石料", "商品混凝土", "防水材料", "钢结构", "门窗 / 幕墙", "其他（请注明）：____________"], multi=True)

    doc.add_heading("第二部分　当前找货方式与痛点", level=1)
    question(doc, 7, "您通常采用哪种采购方式？", "单选")
    options(doc, ["长期合作供应商", "项目临时找供应商", "招标 / 比价", "朋友或熟人介绍", "线上平台", "混合方式"])
    question(doc, 8, "最近一次采购，您主要通过哪些渠道找供应商？", "多选")
    options(doc, ["熟人 / 同行推荐", "电话联系", "微信群 / 朋友圈", "建材市场", "线上平台 / 小程序", "供应商上门", "其他（请注明）：____________"], multi=True)
    question(doc, 9, "最近一次采购，从发布需求到找到能报价的供应商，大约用了多久？", "单选")
    options(doc, ["1 天内", "1—3 天", "4—7 天", "1—2 周", "2 周以上"])
    question(doc, 10, "最近一次采购，您实际联系了几家供应商？", "单选")
    options(doc, ["1 家", "2—3 家", "4—5 家", "6—10 家", "10 家以上"])
    question(doc, 11, "找供应商时，您认为最费时间的环节是？", "单选")
    options(doc, ["描述清楚需求", "筛选供应商", "询价", "比价", "核验质量 / 资质", "等回复", "其他（请注明）：____________"])
    question(doc, 12, "过去一年，您遇到过的以下问题中，最频繁的 3 项是？", "多选，限 3 项")
    options(doc, ["价格不透明", "找不到合适货源", "质量 / 资质难核验", "急售信息真假难辨", "信用 / 履约风险", "沟通效率低", "距离 / 运输成本", "账期 / 回款", "其他（请注明）：____________"], multi=True)
    question(doc, 13, "以下哪种信息最能增加您与陌生供应商交易的意愿？请选择 3 项。", "多选，限 3 项")
    options(doc, ["平台人工核验", "企业信用档案", "黑名单公示", "行业协会背书", "熟人推荐", "历史交易评价", "可现场看货", "价格更低"], multi=True)

    doc.add_heading("第三部分　信任、核验与功能偏好", level=1)
    add_matrix(
        doc,
        "Q14. 以下平台机制对您与陌生供应商交易的帮助程度如何？",
        ["平台人工核验供应商和货源", "企业信用档案与履约记录", "黑名单 / 风险公示", "急售货源的锈蚀、批次和质量说明"],
        "1 = 没有帮助，4 = 一般，7 = 帮助很大",
    )
    question(doc, 15, "您是否愿意上传或授权平台核验企业资质、供货能力等信息？", "单选")
    options(doc, ["愿意", "看情况（例如只给平台看、不公开）", "不愿意"])
    question(doc, 16, "您愿意公开项目材料需求吗？", "单选")
    options(doc, ["愿意公开，接受平台匹配", "只愿意让平台内部匹配，不公开企业名称", "只愿意发给邀请的供应商", "不愿意公开"])
    add_matrix(
        doc,
        "Q17. 以下功能对您找货 / 采购的帮助程度如何？",
        ["智能匹配供应商", "急售 / 尾货专区", "短信分轮通知供应商", "短信中的确认 / 报价链接", "在线报价与锁定供货"],
        "1 = 没有帮助，4 = 一般，7 = 帮助很大",
    )
    question(doc, 18, "如果您查看急售货源，以下哪些条件最重要？", "多选")
    options(doc, ["价格折扣足够大", "可以现场看货", "提供质量检测 / 材质说明", "可以小批量试提", "可以开票", "有质保或售后", "距离近"], multi=True)
    question(doc, 19, "过去一年，您是否遇到过“急售信息描述与实物不符”的情况？", "单选")
    options(doc, ["经常遇到", "偶尔遇到", "很少遇到", "从未遇到"])
    question(doc, 20, "注意力检测：本题请选择“5（比较同意）”。", "单选，1—7")
    options(doc, ["1", "2", "3", "4", "5", "6", "7"])
    question(doc, 21, "某项目需要 100 吨螺纹钢。本地 5 家供应商分别可供 20、30、4、50、78 吨，外地 2 家可供 120、130 吨。平台可以按两种方式通知：", "单选")
    body(doc, "方案 A：先通知外地 2 家能一次供齐的供应商，两轮无人响应后再通知本地 5 家。")
    body(doc, "方案 B：直接按距离由近到远通知本地 5 家。")
    options(doc, ["更倾向方案 A", "更倾向方案 B", "两者无差别"])
    note(doc, "追问：如果项目工期只剩 5 天，您会改变选择吗？ □ 会　□ 不会　□ 不确定")
    question(doc, 22, "您能接受“每轮最多同时通知 5 家、两轮无响应后再回退就近 5 家”的规则吗？", "单选，1—7")
    options(doc, ["1", "2", "3", "4", "5", "6", "7"])
    note(doc, "1 = 完全不接受，4 = 一般，7 = 完全接受")
    question(doc, 23, "如果短信中包含一次性确认链接，您愿意点开并确认可供数量或提交报价吗？", "单选，1—7")
    options(doc, ["1", "2", "3", "4", "5", "6", "7"])
    note(doc, "1 = 完全不愿意，4 = 一般，7 = 非常愿意")
    question(doc, 24, "AI 助手为您提供选材、风险提示或需求描述润色，对您的帮助程度如何？", "单选，1—7")
    options(doc, ["1", "2", "3", "4", "5", "6", "7"])
    note(doc, "1 = 没有帮助，4 = 一般，7 = 帮助很大")

    doc.add_heading("第四部分　使用意愿与付费意愿", level=1)
    question(doc, 25, "未来 3 个月，您使用该平台找供应商或发布需求的可能性？", "单选，1—7")
    options(doc, ["1", "2", "3", "4", "5", "6", "7"])
    note(doc, "1 = 非常不可能，4 = 一般，7 = 非常可能")
    question(doc, 26, "如果平台收取年度会员费，您能接受的价格是？", "单选")
    options(doc, ["0 元", "99 元 / 年", "199 元 / 年", "399 元 / 年", "699 元 / 年", "999 元 / 年以上"])
    question(doc, 27, "如果平台按“有效线索”收费，您能接受的价格是？", "单选")
    options(doc, ["0 元", "10—50 元 / 条", "50—100 元 / 条", "100—300 元 / 条", "300 元以上 / 条"])
    question(doc, 28, "如果平台按成交金额抽佣，您能接受的比例是？", "单选")
    options(doc, ["0", "0.5%", "1%", "2%", "2% 以上"])
    question(doc, 29, "如果只能在以下一项上付费，您最愿意为哪项付费？", "单选")
    options(doc, ["有效需求 / 采购线索", "平台核验与信用档案", "急售 / 尾货曝光", "短信通知与报价工具", "在线报价 / 锁定供货", "AI 助手", "都不愿意付费"])
    question(doc, 30, "如果企业使用该平台，谁最可能做最终决定？", "单选")
    options(doc, ["我自己", "采购团队", "项目负责人", "老板 / 总经理", "老板与财务共同决定", "说不清"])
    question(doc, 31, "您向同行推荐该平台的可能性有多大？", "单选，0—10")
    options(doc, ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"])
    note(doc, "0 = 完全不会推荐，10 = 非常愿意推荐")
    question(doc, 32, "您对平台最希望改进的一点是什么？", "开放题")
    body(doc, "________________________________________________________________________________")
    body(doc, "________________________________________________________________________________")
    question(doc, 33, "是否愿意接受 15 分钟访谈？", "单选")
    options(doc, ["愿意（请留下微信 / 手机号：________________）", "不愿意"])
    add_questionnaire_end(doc)
    doc.save(ROOT / "寻建_需求侧调研问卷.docx")


def build_supply_questionnaire():
    doc = setup_document(
        "寻建·供给侧调研问卷",
        "建材供应商、经销商与贸易商使用意愿调查",
        ["项目：寻建", "对象：供应商 / 经销商 / 贸易商", "预计用时：8—10 分钟", "版本：V1.0"],
    )
    add_questionnaire_intro(
        doc,
        "您好！我们是“寻建”项目团队，正在参加全国大学生电子商务“创新、创意及创业”挑战赛。本问卷希望了解建材供应商如何获客、报价、处理库存与急售，以及哪些平台功能真正有用。",
        ["本问卷不涉及任何交易承诺，也不会向第三方披露您的个人或企业信息。"],
    )
    page_break(doc)

    doc.add_heading("第一部分　行业经历与基本信息", level=1)
    question(doc, 1, "最近 12 个月，您是否从事过建筑材料的销售、供应、经销或贸易？", "单选")
    options(doc, ["是", "否（请直接结束问卷，感谢参与）"])
    question(doc, 2, "您在本企业中的主要角色是？", "单选")
    options(doc, ["企业负责人 / 老板", "销售负责人", "业务员 / 销售", "经销商", "贸易商", "厂家代表", "其他（请注明）：____________"])
    question(doc, 3, "您主要经营所在城市是？", "单选")
    options(doc, ["杭州", "宁波", "绍兴", "嘉兴", "湖州", "苏州", "上海", "其他（请注明）：____________"])
    question(doc, 4, "您所在企业的类型是？", "单选")
    options(doc, ["生产厂家", "一级经销商", "二级经销商", "贸易商", "工程配套商", "其他（请注明）：____________"])
    question(doc, 5, "您所在企业最近一年的建材销售额约为？", "单选")
    options(doc, ["100 万元以下", "100—500 万元", "500—2000 万元", "2000—5000 万元", "5000 万元以上", "不便透露"])
    question(doc, 6, "您主要经营哪些材料？", "多选")
    options(doc, ["螺纹钢 / 热轧钢筋", "水泥", "砂石料", "商品混凝土", "防水材料", "钢结构", "门窗 / 幕墙", "其他（请注明）：____________"], multi=True)

    doc.add_heading("第二部分　当前获客与交易方式", level=1)
    question(doc, 7, "您的主要客户类型是？", "多选")
    options(doc, ["施工企业", "项目方 / 业主", "经销商 / 同行", "零售客户", "自建房 / 小型工程", "其他（请注明）：____________"], multi=True)
    question(doc, 8, "最近一次成交，客户主要通过什么渠道找到您？", "多选")
    options(doc, ["熟人 / 老客户介绍", "电话", "微信群 / 朋友圈", "建材市场", "线上平台 / 小程序", "业务员拜访", "其他（请注明）：____________"], multi=True)
    question(doc, 9, "最近一次成交，从接到询价到确认订单大约用了多久？", "单选")
    options(doc, ["1 天内", "1—3 天", "4—7 天", "1—2 周", "2 周以上"])
    question(doc, 10, "过去一周，您大约收到多少条有效询价？", "单选")
    options(doc, ["0 条", "1—3 条", "4—10 条", "11—30 条", "30 条以上"])
    question(doc, 11, "在获客和报价过程中，您认为最费时间的环节是？", "单选")
    options(doc, ["找新客户", "报价", "核验客户 / 项目资质", "等客户确认", "物流 / 送货协调", "对账 / 回款", "其他（请注明）：____________"])
    question(doc, 12, "过去一年，您遇到过的以下问题中，最频繁的 3 项是？", "多选，限 3 项")
    options(doc, ["获客成本高", "价格战 / 利润低", "账期 / 回款慢", "客户信任不足", "假询价 / 无效询价", "库存积压 / 急售", "物流 / 距离成本", "资质 / 投标资料繁琐", "其他（请注明）：____________"], multi=True)
    question(doc, 13, "您认为客户选择供应商时最看重什么？请选择 3 项。", "多选，限 3 项")
    options(doc, ["价格", "质量稳定", "供货速度", "资质齐全", "信用 / 履约记录", "能否开票", "账期", "熟人关系", "售后"], multi=True)

    doc.add_heading("第三部分　平台机制与功能偏好", level=1)
    add_matrix(
        doc,
        "Q14. 以下平台机制对您获取客户或成交的帮助程度如何？",
        ["平台人工核验供应商和货源", "企业信用档案与履约记录", "急售 / 尾货治理", "项目需求智能匹配"],
        "1 = 没有帮助，4 = 一般，7 = 帮助很大",
    )
    question(doc, 15, "您是否愿意上传或授权平台核验营业执照、资质、供货能力等信息？", "单选")
    options(doc, ["愿意", "看情况（例如只给平台看、不公开）", "不愿意"])
    question(doc, 16, "您愿意公开库存 / 可供数量吗？", "单选")
    options(doc, ["愿意公开", "只愿意让平台内部匹配，不公开", "只愿意给合作客户", "不愿意公开"])
    add_matrix(
        doc,
        "Q17. 以下功能对您获客 / 销售的帮助程度如何？",
        ["项目需求智能匹配", "急售 / 尾货曝光", "短信 / 链接接收需求", "在线报价与锁定供货", "信用档案展示"],
        "1 = 没有帮助，4 = 一般，7 = 帮助很大",
    )
    question(doc, 18, "您是否愿意将库存积压、项目余料或尾货放到急售区？", "单选，1—7")
    options(doc, ["1", "2", "3", "4", "5", "6", "7"])
    note(doc, "1 = 完全不愿意，4 = 一般，7 = 非常愿意")
    question(doc, 19, "如果参加急售，以下哪些条件最重要？", "多选")
    options(doc, ["可以接受的价格折扣", "可以现场看货", "能提供质量说明", "可以小批量出货", "可以开票", "可以接受账期", "平台能带来真实买家"], multi=True)
    question(doc, 20, "注意力检测：本题请选择“5（比较同意）”。", "单选，1—7")
    options(doc, ["1", "2", "3", "4", "5", "6", "7"])
    question(doc, 21, "您是否愿意接收平台发送的“项目需求 + 确认 / 报价链接”短信？", "单选，1—7")
    options(doc, ["1", "2", "3", "4", "5", "6", "7"])
    note(doc, "1 = 完全不愿意，4 = 一般，7 = 非常愿意")
    question(doc, 22, "某项目需要 100 吨，您最多能供 30 吨。平台先通知能一次供齐的供应商两轮，再通知您。您能接受这种规则吗？", "单选，1—7")
    options(doc, ["1", "2", "3", "4", "5", "6", "7"])
    note(doc, "1 = 完全不接受，4 = 一般，7 = 完全接受")
    question(doc, 23, "您能接受“每轮最多同时通知 5 家供应商”吗？", "单选，1—7")
    options(doc, ["1", "2", "3", "4", "5", "6", "7"])
    note(doc, "1 = 完全不接受，4 = 一般，7 = 完全接受")
    question(doc, 24, "如果短信中包含一次性链接，您愿意点击链接回复可供数量或报价吗？", "单选，1—7")
    options(doc, ["1", "2", "3", "4", "5", "6", "7"])
    note(doc, "1 = 完全不愿意，4 = 一般，7 = 非常愿意")
    question(doc, 25, "AI 助手帮您润色货源描述、整理资质或提示风险，对您的帮助程度如何？", "单选，1—7")
    options(doc, ["1", "2", "3", "4", "5", "6", "7"])
    note(doc, "1 = 没有帮助，4 = 一般，7 = 帮助很大")

    doc.add_heading("第四部分　使用意愿与付费意愿", level=1)
    question(doc, 26, "未来 3 个月，您使用该平台获取客户或展示货源的意愿？", "单选，1—7")
    options(doc, ["1", "2", "3", "4", "5", "6", "7"])
    note(doc, "1 = 完全不愿意，4 = 一般，7 = 非常愿意")
    question(doc, 27, "如果平台收取年度会员费，您能接受的价格是？", "单选")
    options(doc, ["0 元", "99 元 / 年", "199 元 / 年", "399 元 / 年", "699 元 / 年", "999 元 / 年以上"])
    question(doc, 28, "如果平台按“有效线索”收费，您能接受的价格是？", "单选")
    options(doc, ["0 元", "10—50 元 / 条", "50—100 元 / 条", "100—300 元 / 条", "300 元以上 / 条"])
    question(doc, 29, "如果平台按成交金额抽佣，您能接受的比例是？", "单选")
    options(doc, ["0", "0.5%", "1%", "2%", "2% 以上"])
    question(doc, 30, "如果只能在以下一项上付费，您最愿意为哪项付费？", "单选")
    options(doc, ["有效需求 / 客户线索", "急售 / 尾货曝光", "平台核验与信用档案", "短信通知与报价工具", "AI 助手", "都不愿意付费"])
    question(doc, 31, "如果企业使用该平台，谁最可能做最终决定？", "单选")
    options(doc, ["我自己", "销售团队", "老板 / 总经理", "老板与财务共同决定", "说不清"])
    question(doc, 32, "您向同行推荐该平台的可能性有多大？", "单选，0—10")
    options(doc, ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"])
    note(doc, "0 = 完全不会推荐，10 = 非常愿意推荐")
    question(doc, 33, "您对平台最希望改进的一点是什么？", "开放题")
    body(doc, "________________________________________________________________________________")
    body(doc, "________________________________________________________________________________")
    question(doc, 34, "是否愿意接受 15 分钟访谈？", "单选")
    options(doc, ["愿意（请留下微信 / 手机号：________________）", "不愿意"])
    add_questionnaire_end(doc)
    doc.save(ROOT / "寻建_供给侧调研问卷.docx")


def build_interview_and_report_outline():
    doc = setup_document(
        "寻建·三创赛访谈提纲与调研报告提纲",
        "15—20 分钟半结构化访谈 + 调研报告写作框架",
        ["项目：寻建", "用途：访谈执行 / 报告写作", "版本：V1.0", "日期：2026年12月"],
    )
    body(doc, "本文件用于访谈执行和调研报告写作。访谈以“最近一次真实交易”为主线，不诱导受访者给出团队想要的答案；报告只写实际数据。")

    doc.add_heading("一、访谈说明", level=1)
    for item in [
        "时长：15—20 分钟；开场先说明调研目的、匿名性和录音授权。",
        "对象：需求侧采购 / 项目经理 / 材料员；供给侧供应商 / 经销商 / 业务员；行业专家。",
        "原则：多问“上一次”“当时怎么做的”“为什么”，少问“你觉得好不好”。",
        "记录：征得同意后录音；24 小时内整理纪要，保留原话和相反案例。",
        "引用：报告中使用“需求侧-03”“供给侧-05”等编号，不出现真实姓名和敏感信息。",
    ]:
        bullet(doc, item)
    p = doc.add_paragraph(style="Note")
    p.add_run("知情同意示例：本次访谈用于“寻建”三创赛项目调研，约 15—20 分钟。我们不会记录您的敏感商业信息，报告引用会匿名化。是否同意录音？")

    doc.add_heading("二、需求侧访谈提纲（15 分钟）", level=1)
    add_table(
        doc,
        ["时间", "主题", "核心问题 / 追问"],
        [
            ["0—1 分钟", "开场", "介绍项目与调研目的；确认匿名和录音；询问是否可以开始。"],
            ["1—3 分钟", "背景", "您负责哪类采购？最近一年大概采购哪些材料、项目类型是什么？"],
            ["3—7 分钟", "最近一次交易复盘", "请回忆最近一次找供应商的过程：需求怎么描述、从哪里找、联系了几家、多久找到、最后为什么选它？"],
            ["7—10 分钟", "痛点与信任", "哪个环节最耗时？有没有遇到质量 / 资质 / 急售真假问题？您通常怎么判断一个陌生供应商可信？"],
            ["10—13 分钟", "功能与短信场景", "如果平台能按一家解决优先或就近优先分轮通知，您更倾向哪种？工期紧时会变吗？什么情况下愿意点短信链接？"],
            ["13—15 分钟", "付费与收尾", "您目前为找货花过什么钱？如果平台收费，什么价值值得付费？还有什么建议？"],
        ],
        widths=[2.3, 3.2, 10.2],
    )
    body(doc, "需求侧追问库：")
    for item in [
        "当时为什么没有选另一家？价格、距离、资质还是熟人关系？",
        "如果平台核验过，您还会要求看哪些资料？",
        "急售价格便宜多少，您才愿意接受锈蚀或尾货？",
        "您能接受平台每轮通知 5 家吗？为什么？",
        "如果平台收费，您会从哪个科目出这笔钱？",
    ]:
        bullet(doc, item)

    doc.add_heading("三、供给侧访谈提纲（15 分钟）", level=1)
    add_table(
        doc,
        ["时间", "主题", "核心问题 / 追问"],
        [
            ["0—1 分钟", "开场", "介绍项目与调研目的；确认匿名和录音；询问是否可以开始。"],
            ["1—3 分钟", "背景", "您经营哪些材料？主要客户是谁？最近一年销售情况如何？"],
            ["3—7 分钟", "最近一次成交复盘", "最近一次客户怎么找到您？从询价到成交用了多久？中间卡在哪里？"],
            ["7—10 分钟", "获客与信任", "现在获客成本高吗？客户最担心什么？您怎么证明质量、资质和供货能力？"],
            ["10—13 分钟", "急售与平台机制", "库存积压或项目余料怎么处理？愿意放到急售区吗？能接受平台分轮通知吗？"],
            ["13—15 分钟", "付费与收尾", "您愿意为线索、曝光、信用档案付费吗？最担心平台带来什么负担？"],
        ],
        widths=[2.3, 3.2, 10.2],
    )
    body(doc, "供给侧追问库：")
    for item in [
        "您愿不愿意让平台核验并展示资质？哪些资料不愿意公开？",
        "如果平台先通知能供齐的供应商，再通知您，您会觉得不公平吗？",
        "您更愿意接受会员费、线索费还是成交佣金？为什么？",
        "急售信息中，客户问得最多的是什么？",
        "您用过哪些线上渠道？为什么没有继续用？",
    ]:
        bullet(doc, item)

    doc.add_heading("四、行业专家 / 平台运营访谈提纲", level=1)
    for item in [
        "您观察到建筑建材供需双方当前最突出的信息不对称是什么？",
        "平台核验、信用档案、急售治理，哪一项最难落地？为什么？",
        "建材行业线上平台常见的失败原因是什么？获客、信任、交易闭环还是回款？",
        "如果平台从区域城市做起，您建议先做哪个品类、哪类客户？",
        "平台有哪些合规、质量责任或纠纷处理风险需要提前设计？",
    ]:
        bullet(doc, item)

    doc.add_heading("五、访谈记录模板", level=1)
    add_table(
        doc,
        ["字段", "填写内容"],
        [
            ["访谈编号", "需求侧-01 / 供给侧-01 / 专家-01"],
            ["受访者角色", "企业类型、城市、企业规模、主要材料"],
            ["最近一次交易", "需求、渠道、联系家数、耗时、成交 / 未成交原因"],
            ["关键痛点", "按受访者原话记录，不急于归纳"],
            ["信任来源", "熟人 / 核验 / 信用 / 价格 / 现场看货等"],
            ["功能反应", "智能匹配 / 急售 / 短信分轮 / 链接 / AI"],
            ["付费反应", "会员 / 线索 / 佣金 / 曝光；愿意 / 不愿意及原因"],
            ["关键原话", "保留 1—3 句可直接引用的原话"],
            ["团队结论", "对应哪个假设；支持 / 不支持 / 需补充"],
            ["后续动作", "是否愿意接受产品测试、转介绍或再次访谈"],
        ],
        widths=[3.6, 12.1],
    )

    doc.add_heading("六、调研报告提纲", level=1)
    report_items = [
        ("摘要", "用 300—500 字写调研目的、方法、样本量、3—4 个核心发现和结论。"),
        ("1 项目背景与问题", "建筑建材交易特点、信息不对称、急售与信用风险；引用公开资料并标注来源。"),
        ("2 调研目标与假设", "列出 H1—H6；说明每个假设对应哪道题 / 哪个访谈问题。"),
        ("3 调研方法", "问卷结构、样本对象、抽样方式、访谈数量、原型测试方法、时间。"),
        ("4 样本描述", "需求侧 / 供给侧、城市、企业规模、角色、材料类别；说明样本局限。"),
        ("5 需求侧发现", "找货方式、耗时、痛点排序、信任来源、功能偏好、付费意愿。"),
        ("6 供给侧发现", "获客方式、询价效率、急售意愿、平台机制接受度、付费意愿。"),
        ("7 机制验证", "核验、信用、急售、短信分轮、响应链接、AI；对照假设结论。"),
        ("8 用户画像", "3—5 个典型画像：角色、目标、痛点、现有替代方案、使用场景。"),
        ("9 产品与商业启示", "发现—证据—产品动作—商业动作；明确优先级和取舍。"),
        ("10 局限与下一步", "样本代表性、自报告偏差、区域限制、未来验证计划。"),
        ("附录", "问卷、访谈提纲、数据清洗规则、访谈纪要索引、原始数据说明。"),
    ]
    add_table(doc, ["章节", "写作要点"], [[a, b] for a, b in report_items], widths=[4.0, 11.7])

    doc.add_heading("七、报告写作检查清单", level=1)
    for item in [
        "样本量与抽样方式写清楚，不把 200 份便利样本说成“全国代表”。",
        "每个核心结论至少有一个数据或访谈原话支撑。",
        "区分“愿意了解”“愿意使用”“愿意付费”，不要混为一谈。",
        "报告不支持的假设也要写，并解释可能原因。",
        "图表标题、样本量、单位、数据来源齐全；图片清晰可读。",
        "把调研结论映射到商业计划书的用户画像、价值主张、收入模式和下一步实验。",
        "答辩准备：样本可信度、竞品差异、付费依据、数据局限四个问题。",
    ]:
        bullet(doc, item)

    doc.add_heading("八、答辩建议问题", level=1)
    for item in [
        "为什么选择建筑建材这条赛道？你们的数据能证明什么？",
        "需求侧和供给侧的样本结构是怎样的？是否存在只调查同学或单一企业的问题？",
        "平台核验、信用档案和急售治理如何落地？谁来承担成本？",
        "用户愿意付费的依据是什么？会员、线索费还是佣金更适合？",
        "如果大平台或线下熟人渠道进入，你们的差异化在哪里？",
        "目前哪些假设没有得到验证？下一步准备怎么做？",
    ]:
        bullet(doc, item)
    doc.save(ROOT / "寻建_访谈提纲与调研报告提纲.docx")


if __name__ == "__main__":
    build_research_plan()
    build_demand_questionnaire()
    build_supply_questionnaire()
    build_interview_and_report_outline()
    print("built 4 survey documents")
