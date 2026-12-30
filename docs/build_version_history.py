from pathlib import Path
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.enum.section import WD_SECTION_START
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(r"C:\Users\19857\xunjian")
OUT = ROOT / "寻建_版本修改记录.docx"

INK = RGBColor(0x1D, 0x25, 0x2E)
MUTED = RGBColor(0x64, 0x6B, 0x76)
BLUE = RGBColor(0x1B, 0x4F, 0xD8)
BLUE_DARK = RGBColor(0x13, 0x2C, 0x66)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
GOLD = RGBColor(0xC8, 0x8A, 0x2A)

HEADER_FILL = "1B4FD8"
SOFT_BLUE = "EDF3FF"
SOFT_GRAY = "F6F4EF"
LINE = "DCD6CA"

BODY_FONT = "微软雅黑"
BODY_SIZE = 10.5


def font(run, size=BODY_SIZE, color=INK, bold=False, name=BODY_FONT):
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), name)
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color


def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tcPr.append(shd)


def set_cell_margins(cell, top=80, start=110, bottom=80, end=110):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = tcPr.find(qn("w:tcMar"))
    if tcMar is None:
        tcMar = OxmlElement("w:tcMar")
        tcPr.append(tcMar)
    for tag, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tcMar.find(qn("w:" + tag))
        if node is None:
            node = OxmlElement("w:" + tag)
            tcMar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def bottom_border(paragraph, color="1B4FD8", size=12):
    pPr = paragraph._p.get_or_add_pPr()
    pBdr = pPr.find(qn("w:pBdr"))
    if pBdr is None:
        pBdr = OxmlElement("w:pBdr")
        pPr.append(pBdr)
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), str(size))
    bottom.set(qn("w:space"), "4")
    bottom.set(qn("w:color"), color)
    pBdr.append(bottom)


def add_page_field(paragraph):
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.append(begin)
    run._r.append(instr)
    run._r.append(end)
    font(run, 8.5, MUTED)


def para(text="", size=BODY_SIZE, color=INK, bold=False, before=0, after=6, align=None, line=1.45, keep=False):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(before)
    pf.space_after = Pt(after)
    pf.line_spacing = line
    pf.keep_with_next = keep
    if align is not None:
        p.alignment = align
    if text:
        font(p.add_run(text), size, color, bold)
    return p


def h1(text):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(15)
    pf.space_after = Pt(8)
    pf.line_spacing = 1.25
    pf.keep_with_next = True
    font(p.add_run(text), 17.5, BLUE_DARK, True)
    bottom_border(p, "D7E2F8", 6)
    return p


def h2(text):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(11)
    pf.space_after = Pt(4)
    pf.line_spacing = 1.25
    pf.keep_with_next = True
    font(p.add_run(text), 12.5, BLUE_DARK, True)
    return p


def bullet(prefix, text):
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.4
    if prefix:
        font(p.add_run(prefix), 10.5, INK, True)
    font(p.add_run(text), 10.5, INK, False)
    return p


def body(text):
    return para(text, after=6)


def callout(title, text, fill=SOFT_BLUE, border="C7D9F8"):
    table = doc.add_table(rows=1, cols=1)
    table.autofit = False
    table.columns[0].width = Cm(16.2)
    cell = table.cell(0, 0)
    cell.width = Cm(16.2)
    shade(cell, fill)
    set_cell_margins(cell, 140, 180, 140, 180)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(3)
    font(p.add_run(title), 10.5, BLUE_DARK, True)
    p2 = cell.add_paragraph()
    p2.paragraph_format.space_after = Pt(0)
    p2.paragraph_format.line_spacing = 1.45
    font(p2.add_run(text), 10, INK)
    # outer border
    tcPr = cell._tc.get_or_add_tcPr()
    borders = OxmlElement("w:tcBorders")
    for edge in ("top", "left", "bottom", "right"):
        el = OxmlElement("w:" + edge)
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), "4")
        el.set(qn("w:color"), border)
        borders.append(el)
    tcPr.append(borders)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def table(headers, rows, widths, head_fill=HEADER_FILL, font_size=9.3, row_fills=None):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = "Table Grid"
    t.autofit = False
    for i, width in enumerate(widths):
        t.columns[i].width = Cm(width)
    head = t.rows[0]
    trPr = head._tr.get_or_add_trPr()
    tblHeader = OxmlElement("w:tblHeader")
    tblHeader.set(qn("w:val"), "true")
    trPr.append(tblHeader)
    cantSplitHeader = OxmlElement("w:cantSplit")
    cantSplitHeader.set(qn("w:val"), "true")
    trPr.append(cantSplitHeader)
    for i, text in enumerate(headers):
        cell = head.cells[i]
        cell.width = Cm(widths[i])
        shade(cell, head_fill)
        set_cell_margins(cell)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        font(p.add_run(text), font_size, WHITE, True)
    for ri, row in enumerate(rows):
        row_obj = t.add_row()
        tr_pr = row_obj._tr.get_or_add_trPr()
        cant_split = OxmlElement("w:cantSplit")
        cant_split.set(qn("w:val"), "true")
        tr_pr.append(cant_split)
        cells = row_obj.cells
        for ci, value in enumerate(row):
            cell = cells[ci]
            cell.width = Cm(widths[ci])
            set_cell_margins(cell)
            if row_fills and ri < len(row_fills) and row_fills[ri]:
                shade(cell, row_fills[ri])
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.35
            font(p.add_run(str(value)), font_size, INK, ci == 0)
    return t


doc = Document()
normal = doc.styles["Normal"]
normal.font.name = BODY_FONT
normal.font.size = Pt(BODY_SIZE)
normal._element.rPr.rFonts.set(qn("w:eastAsia"), BODY_FONT)
normal.paragraph_format.space_after = Pt(6)

cover = doc.sections[0]
cover.page_width = Cm(21)
cover.page_height = Cm(29.7)
cover.left_margin = Cm(2.2)
cover.right_margin = Cm(2.2)
cover.top_margin = Cm(2.1)
cover.bottom_margin = Cm(1.9)

# ---------------- Cover ----------------
for _ in range(2):
    para("", after=0, line=0.7)
p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(0)
font(p.add_run("寻建 XUNJIAN"), 18, BLUE_DARK, True)
p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(8)
font(p.add_run("建筑建材智能撮合与信用背书平台"), 10.5, MUTED)
p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(10)
p.paragraph_format.space_after = Pt(28)
bottom_border(p, "1B4FD8", 14)

para("VERSION HISTORY / ITERATION LOG", 10, BLUE, True, before=4, after=8)
para("版本修改记录", 32, BLUE_DARK, True, after=8, line=1.1)
para("第一版完成后的每一次迭代与交付", 15, BLUE, False, after=14)
para("记录自第一版可交互站点完成以来，平台在服务端、数据、权限、登录、界面与交付材料方面的修改。", 11, MUTED, after=0, line=1.6)

for _ in range(2):
    para("", after=0, line=0.7)

meta = [
    ("作品名称", "寻建"),
    ("团队名称", "金逸寻建"),
    ("所在学院", "教育学院 / 管理学院"),
    ("团队负责人", "王吴宇霖"),
    ("记录日期", "2026 年 12 月 25 日"),
    ("记录状态", "持续更新"),
]
meta_table = doc.add_table(rows=0, cols=2)
meta_table.autofit = False
meta_table.columns[0].width = Cm(3.0)
meta_table.columns[1].width = Cm(9.0)
for label, value in meta:
    cells = meta_table.add_row().cells
    cells[0].width = Cm(3.0)
    cells[1].width = Cm(9.0)
    p1 = cells[0].paragraphs[0]
    p1.paragraph_format.space_after = Pt(0)
    font(p1.add_run(label), 9.5, MUTED, True)
    p2 = cells[1].paragraphs[0]
    p2.paragraph_format.space_after = Pt(0)
    font(p2.add_run(value), 9.5, INK)
    for cell in cells:
        for edge in ("top", "left", "bottom", "right"):
            tcPr = cell._tc.get_or_add_tcPr()
            borders = tcPr.find(qn("w:tcBorders"))
            if borders is None:
                borders = OxmlElement("w:tcBorders")
                tcPr.append(borders)
            el = OxmlElement("w:" + edge)
            el.set(qn("w:val"), "nil")
            borders.append(el)

para("", after=0, line=0.8)
p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(10)
p.paragraph_format.space_after = Pt(0)
bottom_border(p, "DCD6CA", 6)
para("内部资料 · 随项目迭代持续追加", 9, MUTED, False, before=8, after=0)

# ---------------- Content section ----------------
content = doc.add_section(WD_SECTION_START.NEW_PAGE)
content.page_width = Cm(21)
content.page_height = Cm(29.7)
content.left_margin = Cm(2.2)
content.right_margin = Cm(2.2)
content.top_margin = Cm(2.0)
content.bottom_margin = Cm(1.9)
content.header_distance = Cm(0.9)
content.footer_distance = Cm(0.9)
content.header.is_linked_to_previous = False
content.footer.is_linked_to_previous = False
sectPr = content._sectPr
for old in sectPr.findall(qn("w:pgNumType")):
    sectPr.remove(old)
pgNum = OxmlElement("w:pgNumType")
pgNum.set(qn("w:start"), "1")
sectPr.append(pgNum)

hp = content.header.paragraphs[0]
hp.paragraph_format.space_after = Pt(0)
hp.paragraph_format.tab_stops.add_tab_stop(Cm(16.2), WD_TAB_ALIGNMENT.RIGHT)
font(hp.add_run("寻建 · 版本修改记录"), 8.5, MUTED)
font(hp.add_run("\t第一版完成后"), 8.5, MUTED)

fp = content.footer.paragraphs[0]
fp.paragraph_format.space_before = Pt(0)
fp.paragraph_format.space_after = Pt(0)
fp.paragraph_format.tab_stops.add_tab_stop(Cm(16.2), WD_TAB_ALIGNMENT.RIGHT)
font(fp.add_run("内部资料 · 持续更新"), 8.5, MUTED)
font(fp.add_run("\t第 "), 8.5, MUTED)
add_page_field(fp)
font(fp.add_run(" 页"), 8.5, MUTED)

h1("1  记录说明")
body("本记录以 2026 年 12 月 18 日完成的第一版 A 苍穹蓝可交互站点为起点，记录第一版完成后平台在功能、数据、访问权限、登录方式、界面适配、文档与竞赛材料方面的每次修改。")
bullet("", "记录范围：平台功能与数据变更、账号与权限、密码与企业工作区、验证码登录、货源与质量治理、供应商报价、移动端适配、生产部署、管理员手册、README、截图与竞赛材料。")
bullet("", "版本编号：V1.1 至 V2.8 为本记录按功能阶段整理的迭代编号，不代表代码内部已存在正式版本号。")
bullet("", "记录方式：同一版本中的多次小修合并记录；日期依据项目首版截图时间、管理员手册版本日期、线上部署与验证记录整理。")
bullet("", "安全边界：本记录不包含管理员代码、登录验证码、备份恢复密钥等敏感信息。")

h1("2  第一版基线")
callout("第一版完成基线 · 2026-12-18", "第一版以 A 苍穹蓝为主视觉，完成从项目需求展示、材料清单拆解、供需匹配到信用档案查看的核心交互流程，形成可演示的完整前端站点。")
body("第一版截图时间为 2026 年 12 月 18 日 23:58—23:59；本记录不改变第一版，仅记录其后的迭代。")
bullet("", "完成首页、项目大厅、项目详情、智能匹配、信用中心、发布项目等核心页面。")
bullet("", "项目需求以材料清单和进度条拆解，支持按地区、材料、阶段等条件查看和筛选。")
bullet("", "信用中心展示企业档案、商会荣誉与违规通报、黑名单等信用信息。")
bullet("", "数据主要保存在浏览器或前端演示数据中，尚未形成 Node / SQLite 多用户服务端闭环。")

h1("3  版本总览")
table(
    ["版本", "日期", "阶段主题", "主要修改"],
    [
        ["V1.1", "2026-12-19", "服务端化与审核工作台", "Node + SQLite、上传、供应商入驻、商会公告抓取、AI 接口、工作台"],
        ["V1.2", "2026-12-20", "演示数据、管理员手册与移动端", "100/1000/1000 演示数据、管理员手册 v1.0、移动端与进度条修复"],
        ["V1.3", "2026-12-22", "访客保护与企业 / 个人角色", "访客数据隐藏、登录页分层、个人账号、企业专属操作限制"],
        ["V1.4", "2026-12-24", "邮箱 / 手机号验证码登录", "取消密码流程、验证码请求与校验、演示 / webhook 发送模式"],
        ["V1.5", "2026-12-24", "全量清空数据与空数据体验", "清空业务数据、账号与上传文件，移除种子数据，补齐空状态"],
        ["V1.6", "2026-12-24", "文档、材料与修改记录", "README、管理员手册 v1.2、总览图、竞赛确认表、本记录"],
        ["V1.7", "2026-12-24", "货源治理、风险分级与报价", "项目风险等级、货源大厅、质量分级与急售证据、图片核验、去重、价格异常、供应商报价"],
        ["V1.8", "2026-12-25", "账号密码体系与企业工作区", "手机号 + 邮箱 + 密码注册、密码 / 短信登录、短信重置密码、企业负责人审批与共享数据、管理员企业审核"],
        ["V1.9", "2026-12-25", "寻建小寻、品牌视觉与 DeepSeek 接入", "右下角 AI 角色形象、页面上下文问答、管理员审核提示、货源描述润色、站点图标与深青灰 / 橙色配色、DeepSeek 真实对话验证"],
        ["V1.10", "2026-12-25", "首页三卡精选轮播", "三张同尺寸卡片、主卡轮换、滚轮 / 方向键 / 标签切换、3 秒自动轮换、登录前锁定、登录后精选项目 / 供应商 / 热卖建材"],
        ["V2.0", "2026-12-25", "总管理、管理员账号与企业身份切换", "总管理手机号注册、个人注册申请管理员、总管理审批与撤销、个人中心、企业邀请 / 加入 / 退出、所有企业负责人审批、第一负责人转交、待审核企业取消注册"],
        ["V2.1", "2026-12-26", "移除管理员代码入口", "删除管理员代码登录接口、环境变量和页面入口；清理旧版管理员会话；管理员与总管理统一使用个人账号"],
        ["V2.2", "2026-12-26", "个人中心补申请管理员", "个人中心增加申请复选框；已注册个人可补申请或重新申请；总管理审批；新增接口与回归测试"],
        ["V2.3", "2026-12-29", "首页文案精简", "删除首页英雄区眉标与说明、信任条、轮播提示、平台边界条和底部 CTA 说明；保留主标题与按钮"],
        ["V2.4", "2026-12-30", "同一企业重复发布限制", "拦截同一企业同名同城市项目、同名同城市供应商和相同信用线索；前后端双重校验"],
        ["V2.5", "2026-12-30", "急售区入口与账号联动", "主站顶部急售按钮、一次性签名令牌、共享用户表同账号登录、急售区运营权限延续"],
        ["V2.6", "2026-12-30", "商家资质、采购分流与运营看板", "供应商地址 / 营业执照号 / 可服务区域、普通 / 急售采购通道、急售展示统计、运营数据看板"],
        ["V2.7", "2026-12-30", "项目短信通知与分轮偏好", "一家解决优先 / 就近优先、每轮 5 家、两轮后兜底、自动下一轮、响应链接与停止"],
        ["V2.8", "2026-12-31", "演示数据补充", "主站项目 / 供应商 / 企业 / 报价 / 锁定 / 信用 / 黑名单与急售、咨询、收藏、举报、VIP 演示数据"],
    ],
    [1.5, 2.5, 4.2, 8.0],
    font_size=9.0,
    row_fills=[None, SOFT_GRAY, None, SOFT_GRAY, None, SOFT_GRAY, None, SOFT_GRAY, None, SOFT_GRAY, None, SOFT_GRAY, None, SOFT_GRAY, None],
)

h1("4  详细修改记录")
h2("4.1  V1.1 服务端化与审核工作台（2026-12-19）")
bullet("服务端：", "新增 Node.js 24 内置 HTTP 与 node:sqlite 服务，项目、供应商、企业、锁定记录和信用线索持久化到服务端。")
bullet("账号与认证：", "增加企业账号注册 / 登录、HttpOnly 会话 Cookie 与管理员代码登录；管理员代码由服务端环境变量配置，支持 3–32 位字母、数字、下划线或短横线。")
bullet("文件与上传：", "增加标书上传、扩展名校验与 10MB 限制，上传文件由服务端提供访问。")
bullet("审核工作台：", "增加管理员工作台，处理待核验项目、供应商、信用线索和黑名单等业务队列。")
bullet("供应商入驻：", "企业可提交主营材料、月供能力、成本、报价、交期和资质；管理员审核通过后进入匹配库和信用档案。")
bullet("商会公告：", "增加公开公告链接抓取、标题 / 日期 / 来源 / 摘要解析与人工归档。")
bullet("AI 能力：", "增加 OpenAI 兼容接口的大模型解析入口；未配置 API Key 时自动回退本地规则。")
bullet("权限校验：", "增加服务端状态变更校验，普通账号不能修改审核结果、供应链关系或黑名单；公告抓取仅管理员可用。")
bullet("修复：", "修正管理员代码校验规则，使字母数字混合代码可用；旧的纯数字演示代码不再作为线上管理员凭证。")

h2("4.2  V1.2 演示数据、管理员手册与移动端（2026-12-20）")
bullet("演示数据：", "生成 100 个示例项目、1000 家虚拟供应商和 1000 家虚拟公司，均标记为演示数据；修复数据生成循环条件，确保数量准确。")
bullet("管理员手册：", "制作《寻建_管理员手册》v1.0，共 17 页，包含管理员登录、工作台审核、信用线索、公告归档、安全与常见问题。")
bullet("移动端布局：", "窄屏登录页优先展示登录卡片；登录页顶部区分企业 / 个人，管理员复选框与管理员代码输入行保持清晰。")
bullet("项目筛选：", "移动端项目筛选默认折叠，可展开 / 收起，减少首屏占用。")
bullet("信用中心：", "窄屏下页签改为两列，企业目录由横向滑动改为单列并分批加载，每批 12 家。")
bullet("工作台：", "移动端待核验队列改为单列展示，工作量统计和审核按钮保持可用。")
bullet("进度条：", "针对旧版移动 WebView 不支持 color-mix() 的问题，为进度条增加纯色背景回退、渐变回退和行内宽度，确保填充可见。")
bullet("文档与截图：", "更新桌面端 / 移动端截图、移动端总览图与 README 说明。")

h2("4.3  V1.3 访客保护与企业 / 个人角色（2026-12-22）")
bullet("访客数据保护：", "访客首页只保留平台介绍、聚合数量和锁定提示，隐藏具体项目、企业和信用详情。")
bullet("入口拦截：", "点击项目大厅、项目详情、智能匹配、信用中心、发布项目或详情卡片时跳转登录；直接输入数据页面地址同样被拦截。")
bullet("登录后回跳：", "登录成功后自动回到登录前想访问的页面；项目 / 信用详情等路径保留目标信息。")
bullet("登录页分层：", "登录页顶部改为“企业 / 个人”切换；管理员复选框仅在个人登录中出现，企业登录不再显示管理员复选框。")
bullet("管理员入口：", "勾选管理员后隐藏邮箱 / 验证码字段，显示管理员代码输入行，管理员可只填代码登录；原管理员代码继续有效。")
bullet("个人账号：", "新增个人账号注册 / 登录与 individual 角色；个人可查看数据、发布项目、提交信用线索。")
bullet("权限限制：", "个人不能提交供应商入驻、锁定供货或进入工作台；相关按钮隐藏，服务端同时校验角色，防止绕过页面。")
bullet("企业账号：", "保留项目发布、供应商入驻、锁定供货能力；访客和企业专属按钮对个人隐藏。")
bullet("文件权限：", "附件下载需要登录；公告抓取接口仍只对管理员开放。")
bullet("管理员手册：", "发布管理员手册 v1.1，补充访客 / 企业 / 个人 / 管理员的能力边界。")

h2("4.4  V1.4 邮箱 / 手机号验证码登录（2026-12-24）")
bullet("登录改造：", "取消密码注册 / 登录，企业、个人账号统一使用邮箱或 11 位手机号 + 6 位验证码；账号字段不再接受密码登录。")
bullet("验证码接口：", "新增请求验证码接口和验证码校验；验证码 5 分钟有效，单个邮箱 / 手机号 60 秒内不能重复获取，验证码最多尝试 5 次。")
bullet("安全限制：", "验证码哈希保存；限制请求 IP 频率与登录失败次数；登录后仍使用 HttpOnly Cookie 会话，管理员代码登录保留独立失败限制。")
bullet("注册字段：", "企业注册需填写企业名称、城市、联系人和邮箱 / 手机号；个人注册需填写姓名、城市和邮箱 / 手机号。")
bullet("登录界面：", "登录 / 注册表单增加获取验证码按钮、倒计时和演示验证码提示；个人登录勾选管理员后隐藏联系方式和验证码字段。")
bullet("发送模式：", "默认 demo 模式在页面直接显示验证码；增加 XUNJIAN_OTP_MODE=webhook、XUNJIAN_OTP_WEBHOOK_URL 等配置，用于接入真实邮箱 / 短信网关。")
bullet("离线模式：", "离线单文件也支持本地验证码注册 / 登录，本地存储键升级到 v2，旧账号数据不沿用。")
bullet("验证：", "完成 API 与页面回归，覆盖企业 / 个人验证码注册登录、错误验证码、跨角色登录拦截、管理员代码登录和离线模式。")

h2("4.5  V1.5 全量清空数据与空数据体验（2026-12-24）")
bullet("清空业务数据：", "按项目负责人要求清空全部业务数据、账号、会话、验证码记录与上传文件；清理前在服务器私有目录保留备份。")
bullet("移除种子数据：", "从 site/data.js 和离线 site/xunjian.html 移除演示项目、供应商、企业和信用种子数据，初始业务数据为空。")
bullet("空数据首页：", "访客首页显示 0 项目、0 企业档案等聚合数据和锁定提示；登录后首页、项目大厅、智能匹配、信用中心、发布页和工作台显示空状态说明。")
bullet("空数据修复：", "修复首个项目上线但尚无企业信用档案时的首页信用浮窗取数问题；修复无企业档案时信用弹窗无法选择企业的问题。")
bullet("文案调整：", "移除“演示数据”“示例企业”等数据性文案；管理员页脚按钮由“重置演示数据”改为“清空业务数据”。")
bullet("生产状态：", "清理后线上业务表与账号表均为 0；管理员代码保持不变；兼容的备份用于必要时恢复。")
bullet("管理员手册：", "发布管理员手册 v1.2，更新为邮箱 / 手机号验证码、清空数据与空数据操作说明。")
bullet("验证：", "验证保存后的空数据库重启不会重新生成演示数据；线上注册登录接口、首页和登录页在空数据状态下正常。")

h2("4.6  V1.6 文档、材料与修改记录（2026-12-24）")
bullet("README：", "更新根目录与站点 README，记录验证码模式、验证码有效期、初始数据为空、管理员代码配置和 webhook 接入方式。")
bullet("配置示例：", "在 server/.env.example 增加验证码 demo / webhook 配置项；说明演示模式的安全边界。")
bullet("总览图：", "更新账号与权限总览图、移动端总览图及桌面 / 移动端认证截图，使其对应验证码登录与空数据首页。")
bullet("竞赛材料：", "根据报名表和项目计划书填写《竞赛作品关键信息确认表》：作品名称“寻建”、主题“工业电子商务”、430 字以内具体描述、团队负责人签字与日期。")
bullet("本次记录：", "创建本《寻建_版本修改记录》，作为第一版完成后迭代过程的持续记录文件。")

h2("4.7  V1.7 货源治理、风险分级与报价（2026-12-24）")
bullet("产品依据：", "按照《寻建_优化方向与建议_讨论稿》中“先做基础治理、再试点急售、竞价和 VIP 后置”的建议实施；本阶段不做公开最低价竞拍、不做平台统一质检、不开启 VIP。")
bullet("项目风险分级：", "发布项目新增“工程风险等级”，分为自建 / 小型工程、一般房建 / 市政工程、桥梁 / 隧道 / 主体结构；项目大厅增加风险筛选，项目卡片、详情和匹配页显示风险标签。")
bullet("匹配评分：", "从 4 个维度调整为 5 个维度：供应规模 25%、地区运距 15%、报价竞争力 25%、质量等级 15%、资质达标 20%；高安全项目自动屏蔽急售与经济型货源。")
bullet("货源挂单字段：", "供应商货源增加规格型号、货源类型（常规 / 急售）、质量等级（A 优质 / B 合格 / C 经济型）、实物图片、急售原因、批次、仓库、生产日期、使用限制、检测说明与审核状态。")
bullet("供应商入驻：", "新增规格型号和实物图片必填项；首批货源随供应商核验通过，后续新增或修改货源需单独进入“待核验货源”队列。")
bullet("货源大厅：", "新增“货源大厅”页面，支持材料、地区、货源类型、质量等级筛选与关键词搜索、价格排序；卡片展示实物图片、急售原因、批次、仓库、使用限制、质量等级和价格异常提示。")
bullet("入口与移动端：", "顶部导航、页脚增加货源大厅入口，首页“找材料”搜索改为进入货源大厅；移动端筛选可折叠，货源卡片改为纵向布局。")
bullet("防重复上架：", "同一供应商、同一材料品类和同一规格只保留一个待核验或已上线挂单；前端在提交前提示，服务端以 409 拒绝重复；编辑原挂单并重新提交，不生成新挂单。")
bullet("人工核验：", "管理员工作台增加“待核验货源”队列，展示供应商、材料、规格、报价、成本、可供量、交期、图片、急售证据与价格异常提示；支持通过核验和驳回，驳回后企业可编辑重提。")
bullet("价格异常提示：", "同品类正常货源达到 3 条时使用中位价作为参考，不足 3 条时使用供应商申报成本兜底；只做提示和人工复核，不自动下架；急售低价不作为普通异常低价处理，对外不展示成本金额。")
bullet("图文一致性：", "所有新增或修改的货源至少上传一张实物图片，并要求品类、规格、图片一致；当前采用人工核验，AI 识图与现场抽检后续再做。")
bullet("供应商报价：", "新增 quotes 集合与数据库表。企业可用本企业已核验、已通过的货源向项目材料报价；同一供应商对同一项目材料保留一条报价；高安全项目不能报急售或经济型货源；项目方和管理员在项目详情右侧查看“收到的报价”，平台不碰资金、不设公开竞价。")
bullet("信用与权限：", "信用档案显示平台已核验货源数量；非供应商本人或管理员不再看到供应商毛利；服务端校验企业只能维护自己供应商的货源、只能用自己的货源报价；个人账号只能查看货源与自己项目的报价，不能维护货源或报价。")
bullet("验证：", "本地通过 12 项 API 规则测试（供应商创建、货源新增、重复 409、急售缺证据 400、急售完整、管理员核验、低风险可报急售、高安全拒绝急售、高安全允许高品质常规、非所有者改货源被拒等）；浏览器完成货源新增、供应商入驻、报价更新的界面回归；桌面 1440 / 1024 与移动端 390 页面截图检查通过。")
bullet("生产部署：", "改动已上传到 /opt/xunjian 并重启 xunjian 服务；本地与线上 README、site 文件、server.js 共 8 个文件的 SHA256 一致；/api/health 正常；项目、供应商、企业、货源、报价、锁定供货、信用线索、账号、会话与验证码表均为 0；线上 XUNJIAN_OTP_MODE 保持 demo，管理员代码配置未改，部署前已生成服务器私有备份。")
bullet("暂缓与边界：", "公开最低价竞拍、VIP 收费、第三方质检合作、外部价格数据接入和 AI 图文识别暂缓；急售质量等级与证据仍由供应商申报、平台人工核验，不构成质量担保。")

h2("4.8  V1.8 账号密码体系与企业工作区（2026-12-25）")
bullet("注册字段：", "企业注册新增企业名称、统一社会信用代码、负责人姓名、城市、手机号、邮箱、手机验证码和密码；个人注册需姓名、城市、手机号、邮箱、手机验证码和密码；手机号和邮箱均必填，验证码只发送到手机号。")
bullet("登录方式：", "新增邮箱或手机号 + 密码登录，保留手机号 + 短信验证码登录；邮箱只用于登录识别，不发送验证码或邮件。")
bullet("密码与重置：", "密码 8–64 位且同时包含字母和数字；服务端使用加盐 scrypt 哈希保存。忘记密码支持输入邮箱或手机号，验证码发送到绑定手机号后设置新密码；密码登录失败增加按 IP 与账号的限制。")
bullet("企业实体与状态：", "新增 enterprises 表与用户企业成员字段；企业使用统一社会信用代码作为唯一识别，状态包括 pending_review（待平台审核）、pending_rating（待评级）、active（已通过）和 rejected（审核未通过）。企业非 active 或负责人 pending/rejected 时，服务端拒绝企业数据写入。")
bullet("负责人体系：", "第一位注册企业的负责人为 primary；后续负责人以相同企业名称和统一社会信用代码注册时进入 pending，由第一负责人同意或驳回；管理员新增待审核企业队列，可审核通过并设置信用等级和评分。")
bullet("共享企业工作区：", "企业的项目、供应商、货源、报价、锁定供货和信用线索使用企业 workspaceId 作为 ownerId，所有负责人共同查看和管理；新增 createdBy / createdByName 字段保留创建人，项目、货源、报价页面显示创建人。")
bullet("前端：", "重写登录 / 注册 / 找回密码页面；新增企业状态页、负责人审批卡片与管理员企业审核弹窗；顶部身份改为姓名 + 企业名称两行，点击进入企业后台；待审核 / 待审批账号被拦在企业状态页。")
bullet("读取过滤：", "待审核 / 待评级 / 负责人待审批 / 被驳回企业账号访问 /api/bootstrap 时返回空业务集合，上传、附件访问与标书识别接口同时拒绝；登录、退出和“刷新状态”时前端重新拉取 bootstrap，审核通过后无需整页刷新即可加载共享项目数据；接口测试对受限账号返回空项目集合进行断言。")
bullet("离线模式：", "离线单文件同步支持本地密码注册 / 登录和企业工作区；离线演示不模拟企业审核与负责人审批，数据只保存在本机浏览器。")
bullet("阿里云短信：", "新增无第三方依赖的阿里云 Dysmsapi 2017-05-25 OpenAPI V3 签名与 SendSms 适配，已用官方签名示例校验；生产环境尚未配置 AccessKey、签名和模板，XUNJIAN_OTP_MODE 仍为 demo。")
bullet("企业数据 API：", "尚未接入外部企业数据接口；当前企业注册以人工填写名称与统一社会信用代码进入 pending_review，由平台管理员手工审核，未实现名称与信用代码自动互查和信用异常自动进入 pending_rating。")
bullet("验证：", "本地完成认证 / 企业 / 管理员接口回归与页面回归：密码和短信登录、验证码登录、绑定手机重置密码、企业注册、负责人审批、企业共享项目写入、管理员企业审核、待审核账号读写关闭均已验证；浏览器验证未审批负责人业务数据为空、审批后点击“刷新状态”即可看到共享项目；浏览器检查生产登录页加载正常且无控制台错误。")
bullet("自动化回归：", "新增 tests/auth-enterprise.test.mjs，服务端支持 XUNJIAN_DATA_DIR / XUNJIAN_UPLOADS_DIR 隔离数据；测试使用临时 SQLite 目录与随机端口，覆盖企业待审核读写关闭、管理员审核、第一负责人审批、非第一负责人越权拦截、共享项目 / 供应商 / 货源 / 报价 / 锁定 / 信用线索写入、密码/短信登录、绑定手机重置密码和驳回企业，本地与生产主机隔离执行均为 8 项全部通过。")
bullet("生产部署：", "代码已部署到 /opt/xunjian，重启 xunjian 服务；部署前备份位于 /opt/xunjian/backups/pre-auth-workspace-20261225-140330；测试隔离配置与自动化测试部署前备份位于 /opt/xunjian/backups/pre-test-infra-20261225-141230；待审核账号读取过滤部署前备份位于 /opt/xunjian/backups/pre-read-filter-20261225-141611；生产数据库 users / enterprises / sessions / otp_codes 以及项目、供应商、企业、货源、报价、锁定和信用线索表均为 0；生产密码登录页与健康检查正常。")
bullet("当前边界：", "企业数据 API 与阿里云短信配置仍是待接入项；待审核企业账号的读写已关闭，但访客与活跃账号的整站状态同步架构仍待进一步读取裁剪；企业注册后的管理员审核与第一负责人审批已可用，但尚未接入自动核验。")

h2("4.9  V1.9 寻建小寻、品牌视觉与 DeepSeek 接入（2026-12-25）")
bullet("后端接口：", "新增 POST /api/ai/chat，复用 XUNJIAN_AI_BASE_URL / XUNJIAN_AI_API_KEY / XUNJIAN_AI_MODEL；支持普通问答和货源描述润色两类任务，保留最近 8 条历史消息，限制输入长度与按 IP 频率限制；AI 只返回建议，不写数据库。")
bullet("平台问答：", "系统提示覆盖平台注册、企业第一负责人、共享企业工作区、项目发布、货源大厅、智能匹配、信用中心、风险等级、考核规则与管理边界；未配置 Key 时返回明确错误，不把 Key 下发前端。")
bullet("页面上下文：", "项目详情页携带材料清单、剩余量、风险等级和状态；管理员工作台携带待审核企业 / 项目 / 供应商 / 货源 / 信用线索摘要；货源大厅保留企业自己的货源摘要；未登录不发送上下文，管理员队列只对管理员开放。")
bullet("货源润色：", "货源挂单编辑框新增“AI 润色描述”按钮，只填写备注字段，不修改价格、数量、成本、资质或核验状态，不自动保存或提交；企业待审核时不能使用。")
bullet("前端：", "右下角新增“寻建小寻”三维角色形象和聊天面板，角色在“跳一跳”和“摆摆手”两个动作间循环切换；支持快捷问题、历史消息、状态提示、移动端布局；AI 回答标注为辅助建议，不替代人工审核。")
bullet("品牌视觉：", "使用“寻建小寻”三维角色作为 AI 形象，替换网站图标与浏览器 favicon；全站配色从蓝色切换为深青灰 + 橙色，首页、导航、按钮、卡片、弹窗、AI 助手和离线单文件同步更新。")
bullet("DeepSeek 配置：", "生产 AI 地址设为 https://api.deepseek.com/v1，模型设为 deepseek-chat；DeepSeek API Key 只写入服务器 server/.env，不写入文档和前端；/api/health 的 ai.mode 由 rules 切换为 llm。")
bullet("验证：", "本地使用 OpenAI 兼容 mock 服务验证普通问答、管理员上下文和货源润色；浏览器验证悬浮球、聊天面板、快捷提问和货源润色；生产环境真实 DeepSeek 对话返回成功。")
bullet("边界：", "AI 不直接修改项目、企业、货源、报价、锁定或信用数据，不自动通过 / 驳回审核；AI 不构成交易、质量或付款担保；平台管理员仍承担最终审核责任。")
bullet("部署：", "已部署到生产并在配置 DeepSeek Key 后重启；部署前备份位于 /opt/xunjian/backups/pre-ai-assistant-20261225-184619。")

h2("4.10  V1.10 首页三卡精选轮播（2026-12-25）")
bullet("三张同尺寸卡片：", "首页右侧改为“01 火热项目”“02 精选供应商”“03 热卖建材”三张等尺寸卡片，主显示一张，另外两张在左右后方做低透明度预览，形成类似游戏武器选择的轮播。")
bullet("切换方式：", "鼠标滚轮、左右方向键和底部三个标签都可以切换；手动切换后重新计算 3 秒自动轮换。系统开启“减少动画”时不会自动轮换，但仍可手动切换。")
bullet("登录控制：", "未登录时三张卡片全部锁定，只显示标签、锁图标和登录提示，不渲染任何项目、供应商或货源数据；登录后每张卡片展示一个精选条目。")
bullet("精选逻辑：", "火热项目优先取平台已核验、未完成且带热门标记的项目；精选供应商取热卖货源所属供应商，无货源时回退到已核验供应商；热卖建材按质量评分、可供数量和时间排序取一条已核验且审核通过的货源。")
bullet("验证：", "本地浏览器验证未登录锁定、管理员登录后的三张精选卡、滚轮切换、3 秒自动轮换和移动端布局；生产环境验证锁定状态、滚轮切换、自动轮换和卡片等尺寸。")
bullet("部署：", "已部署到生产；部署前备份位于 /opt/xunjian/backups/pre-hero-carousel-20261225-193037。")

h2("4.11  V2.0 总管理、管理员账号与企业身份切换（2026-12-25）")
bullet("总管理账号：", "新增 XUNJIAN_SUPER_ADMIN_IDENTIFIERS 配置，填写个人注册手机号或邮箱；匹配的个人注册自动获得总管理权限，不能注册或加入企业。总管理可在工作台审批管理员申请、撤销管理员，并保留全部平台审核功能。")
bullet("管理员账号：", "个人注册时增加“申请平台管理员”勾选框；企业注册不显示该选项。管理员申请状态为 pending，由总管理同意或驳回；通过后管理员继续使用同一手机号 / 邮箱登录，自动拥有工作台入口，同时保留个人项目、信用线索等个人功能。撤销后恢复普通个人身份并清理登录会话。")
bullet("管理员与企业的边界：", "管理员只保留个人身份，不能创建企业、加入企业、接受企业邀请或被邀请；服务端在注册、申请、邀请、审批和创建企业时统一校验。旧的管理员代码保留为“总管理代码（应急入口）”。")
bullet("个人中心：", "新增个人中心页面，显示身份、管理员申请状态、企业身份、加入 / 退出申请和收到的企业邀请；个人可创建企业、申请加入、接受或拒绝邀请，企业负责人可申请退出。")
bullet("企业审批：", "新增企业加入 / 邀请 / 退出申请表和接口；所有已生效的企业负责人都可以审批加入 / 退出、发送邀请。第一负责人退出前必须先把第一负责人转交给另一位已生效负责人；待审核或被驳回企业的创建人可取消企业注册并恢复个人身份。")
bullet("登录识别：", "手机号 / 邮箱登录与验证码登录改为服务端自动识别账号当前角色；企业负责人退出后变回个人，再次用原账号登录时不再受原登录标签限制。")
bullet("界面与测试：", "新增个人中心导航、账号页、管理员申请与撤销面板、企业邀请 / 审批 / 第一负责人转交界面；新增 tests/role-model.test.mjs。认证与企业回归测试共 11 项通过。")
bullet("部署：", "已部署到生产；部署前备份位于 /opt/xunjian/backups/pre-role-system-20261225-204558。")

h2("4.12  V2.1 移除管理员代码入口（2026-12-26）")
bullet("服务端：", "删除管理员代码登录接口、XUNJIAN_ADMIN_CODES / XUNJIAN_ADMIN_CODE 配置和旧的管理员会话分支；启动时清理角色为 admin 或 user_id 为空的旧会话。")
bullet("前端：", "删除个人密码登录中的管理员复选框、管理员代码输入框和本地离线管理员代码 246810；管理员与总管理均使用个人账号登录。")
bullet("总管理：", "继续通过 XUNJIAN_SUPER_ADMIN_IDENTIFIERS 识别总管理个人账号，负责审批管理员申请与撤销管理员；系统不再提供共享管理员代码。")
bullet("文档与验证：", "删除管理员手册中的代码附录和应急代码说明；回归测试改为注册总管理个人账号，并新增“旧管理员代码入口已移除”测试。生产 /api/auth/admin-login 返回 404，页面不包含管理员代码控件。")
bullet("部署：", "已部署到生产；部署前备份位于 /opt/xunjian/backups/pre-remove-admin-code-20261226-002610。")

h2("4.13  V2.2 个人中心补申请管理员（2026-12-26）")
bullet("个人中心：", "未加入企业的个人账号在“平台权限”中看到“申请平台管理员”复选框和提交按钮；申请被驳回或管理员权限被撤销后可以重新勾选提交。")
bullet("总管理审批：", "个人中心提交后账号进入 pending 状态，总管理在平台工作台“管理员申请与账号”中审批；审批通过后管理员继续使用同一手机号 / 邮箱登录。")
bullet("接口与页面：", "新增 POST /api/account/admin-apply；个人中心显示“管理员申请审核中”，审批期间不能加入或创建企业。工作台打开时强制刷新管理员申请列表，便于总管理及时看到新申请。")
bullet("验证：", "新增“个人用户可在个人中心补申请管理员，由总管理审批”回归测试，总计 13 项测试通过；本地浏览器验证复选框、提交和提交后的审核中状态。")
bullet("部署：", "已部署到生产；部署前备份位于 /opt/xunjian/backups/pre-account-admin-apply-20261226-003954。")

h2("4.14  V2.3 首页文案精简（2026-12-29）")
bullet("首页英雄区：", "删除主标题上方的“建筑建材智能撮合与信用背书平台”眉标和主标题下方的长段业务说明，保留“不做交易，只做精准对接。”主标题与两个行动按钮。")
bullet("信任条与轮播提示：", "删除“标书人工核验 / 商会信用归档 / 平台不碰资金”三枚信任标识条，以及卡片下方“滚轮 / 方向键切换 · 每 3 秒自动轮换”的可见提示；轮播的滚轮、方向键和自动切换功能保留。")
bullet("平台边界条：", "删除首页“平台边界 / 只做撮合与信用展示，不碰交易资金”整条说明区和四项标签；页面其他位置的边界提示保留。")
bullet("底部 CTA：", "删除“先做浙江，再复制到更多区域……”说明，保留标题和两个按钮。")
bullet("验证与部署：", "本地浏览器验证首页已无上述可见文案，布局正常；线上静态页面检查通过；部署前备份位于 /opt/xunjian/backups/pre-home-copy-trim-20261229-234625。")

h2("4.15  V2.4 同一企业重复发布限制（2026-12-30）")
bullet("项目：", "同一企业账号不能重复发布同名同城市项目；服务端按企业归属检查，前端在发布前提示。")
bullet("供应商：", "同一企业账号不能重复提交同名同城市供应商；前端保留重复名称拦截，服务端增加同企业校验。")
bullet("信用线索：", "同一企业账号不能重复提交相同类型、相同目标企业、相同情况说明的信用线索；已驳回的线索不参与拦截，允许修正后重新提交。")
bullet("体验与验证：", "服务端同步拒绝 409 时，前端直接展示服务端错误原因；新增同一企业重复项目 / 供应商 / 信用线索测试，总计 14 项通过。")
bullet("部署：", "已部署到生产；部署前备份位于 /opt/xunjian/backups/pre-duplicate-publish-20261230-000518。")

h2("4.16  V2.5 急售区入口与账号联动（2026-12-30）")
bullet("急售按钮：", "主站顶部导航增加“急售”按钮，点击进入 https://xunjian-jishou.wwyl-room.cn/；未登录时直接进入急售区。")
bullet("登录联动：", "主站已登录时，服务端签发 2 分钟有效的一次性 HMAC 令牌；急售区验证后按同一手机号 / 邮箱找到共享账号，并建立急售区自己的登录会话；令牌不可重放。")
bullet("账号与权限：", "急售区改为与主站共用 users 表、密码哈希格式一致；同一手机号 / 邮箱和密码在主站与急售区通用；主站总管理 / 管理员进入急售区后自动成为平台运营。")
bullet("验证与部署：", "主站测试增加急售令牌用例，共 15 项通过；急售区共享数据库与冒烟测试通过，并增加 SSO 令牌、账号匹配与防重放测试；本地浏览器验证点击按钮后自动登录同一账号。生产部署前备份位于 /opt/xunjian/backups/pre-jishou-sso-20261230-115432 与 /opt/xunjian-jishou/backups/pre-sso-20261230-115432。")

h2("4.17  V2.6 商家资质、采购分流与运营看板（2026-12-30）")
bullet("供应商资料：", "供应商入驻新增经营地址、所在区县、营业执照号 / 统一社会信用代码和可服务区域；资料字段不完整时拒绝写入，管理员待核验卡片和信用档案展示资料。")
bullet("采购分流：", "项目新增普通采购 / 急售采购通道；普通单只匹配常规货源，急售单只匹配急售货源；前端匹配结果、报价选项和后端报价校验保持一致；高安全项目不能选择急售通道。")
bullet("急售展示：", "急售货源卡片和详情增加风险摘要、无质保 / 锈蚀 / 无编号标识，以及浏览、咨询、意向、已回复和联系卖家统计；首页显示急售在售、卖家、咨询 / 意向。")
bullet("运营看板：", "管理员工作台顶部新增运营数据看板，汇总已核验项目、商家资料完整度、普通 / 急售采购单、急售在售与咨询响应、同城可匹配需求、城市和品类分布。")
bullet("验证：", "主站自动化测试 16 项通过；急售区冒烟与共享数据库测试通过；本地浏览器验证采购通道匹配结果、供应商入驻字段和运营看板显示。")
bullet("部署：", "已部署到生产；部署前主站备份位于 /opt/xunjian/backups/pre-feature-20261230-234058，急售区备份位于 /opt/xunjian-jishou/backups/pre-feature-20261230-234058。")

h2("4.18  V2.7 项目短信通知与分轮偏好（2026-12-30）")
bullet("入口：", "项目详情的每项材料增加“短信通知供应商”，项目发布方或平台管理员可打开发送计划弹窗。")
bullet("偏好：", "一家解决优先先找能一次性供齐当前缺口的 5 家供应商，最多两轮；无人响应后回退就近 5 家。就近优先按距离由近到远每轮 5 家。")
bullet("轮次与响应：", "每轮最多 5 家，默认 5 分钟自动下一轮，也可手动立即下一轮或停止；短信含一次性确认链接，供应商提交报价或点击链接后自动停止后续轮次。")
bullet("短信通道：", "复用验证码的 demo / webhook / aliyun 模式；demo 只生成短信内容并记录轮次；aliyun 需另配项目通知模板 XUNJIAN_ALIYUN_SMS_NOTIFY_TEMPLATE_CODE。")
bullet("验证：", "主站自动化测试 17 项通过，新增短信计划、两轮优先、就近兜底、自动下一轮、响应链接停止与防止重复发送等用例；浏览器验证弹窗计划、发送和轮次进度。")
bullet("部署：", "已部署到生产；部署前主站备份位于 /opt/xunjian/backups/pre-sms-20261230-235950。")

h2("4.19  V2.8 演示数据补充（2026-12-31）")
bullet("主站数据：", "已插入 7 个项目（5 个已核验、2 个待核验，覆盖普通 / 急售采购与低 / 中 / 高安全）、7 家供应商（5 家已核验、2 家待核验）、7 家企业（5 家已生效、2 家待审核或评级）、10 条报价、2 条锁定供货、4 条信用线索和 2 条黑名单。")
bullet("急售数据：", "已插入 8 条急售货源（6 条在售、1 条下架、1 条申诉中），并补充 4 条咨询、4 条联系、4 条收藏、2 条举报、2 条 VIP 申请和 1 条信用违规记录。")
bullet("账号：", "新增 15 个演示账号，覆盖 5 家已生效企业、2 家待审核企业、个人项目方、待审批管理员申请和企业加入 / 邀请 / 退出请求；保留原有 3 个管理员账号。")
bullet("验证：", "生产接口核对主站项目、供应商、企业、报价、锁定、信用与急售数量；验证 2 个演示登录账号和急售卖家登录。")
bullet("部署：", "数据备份位于 /opt/xunjian/backups/pre-seed-20261231-004355.db。")

h1("5  当前版本状态")
table(
    ["项目", "当前状态"],
    [
        ["访问地址", "https://xunjian.wwyl-room.cn/"],
        ["业务数据", "项目 7（已核验 5 / 待核验 2）、供应商 7（已核验 5 / 待核验 2）、企业 7（已生效 5 / 待审核或评级 2）、货源挂单 8（在售 6 / 下架 1 / 申诉 1）、报价 10、锁定 2、信用线索 4、黑名单 2、急售咨询 4、联系 4、收藏 4、举报 2、VIP 申请 2"],
        ["账号与会话", "业务账号 18（总管理 1、平台管理员 2、演示账号 15，其中 2 个演示账号可登录）；急售区与主站共用 users 表，主站已登录时点击急售按钮自动登录同一账号"],
        ["登录方式", "邮箱或手机号 + 密码；手机号 + 6 位短信验证码；忘记密码通过绑定手机验证码重置；主站顶部急售按钮支持 2 分钟一次性令牌联动"],
        ["验证码模式", "默认 demo 模式，页面直接显示验证码；阿里云短信适配已实现，待配置 AccessKey、签名、模板后切换真实短信"],
        ["项目短信通知", "项目详情按一家解决优先 / 就近优先分轮通知供应商；每轮 5 家、两轮后兜底、自动与手动下一轮、响应链接停止；当前沿用 demo 模式，真实发送需另配项目通知模板"],
        ["权限模型", "访客（数据锁定）/ 个人（发布项目、提交线索、查看货源与自有项目报价）/ 企业负责人（共享企业工作区）/ 平台管理员（企业审核、项目与货源核验、公告归档；个人账号上的附加权限，不能加入企业）/ 总管理（审批和撤销管理员，保留全部平台审核功能）"],
        ["企业机制", "企业以统一社会信用代码识别；个人可创建企业、申请加入、接受邀请；所有已生效企业负责人均可审批加入 / 退出与发送邀请；第一负责人退出前先转交；待审核 / 被驳回企业的创建人可取消注册；企业项目、供应商、货源、报价、锁定和信用线索共享并保留创建人"],
        ["风险与质量", "项目低 / 中 / 高三档，高安全项目屏蔽急售与经济型；货源 A / B / C 质量分级，急售需原因、批次、仓库、使用限制和实物图片；匹配 5 维评分"],
        ["货源与报价", "货源挂单需人工核验、同供应商同品类同规格去重；价格异常仅提示复核；企业用已核验货源报价，项目方查看收到的报价"],
        ["管理员入口", "个人注册时或个人中心勾选“申请平台管理员”，总管理审批后使用该手机号 / 邮箱登录；系统不提供管理员代码入口"],
        ["首页轮播", "三张同尺寸卡片：火热项目 / 精选供应商 / 热卖建材；主卡轮换、滚轮 / 方向键 / 标签切换、每 3 秒自动轮换；未登录全部锁定，登录后每张一个精选条目"],
        ["运营数据看板", "管理员工作台展示项目、商家资料完整度、普通 / 急售采购单、急售在售与咨询响应、同城可匹配需求、城市和品类分布"],
        ["AI 助手", "右下角寻建小寻角色、聊天面板、项目上下文、管理员审核提示、货源描述润色；AI 只读建议，不直接写数据或自动审核"],
        ["AI 模型", "DeepSeek：https://api.deepseek.com/v1 / deepseek-chat；生产 /api/health ai.mode=llm；API Key 仅保存在服务器 .env"],
        ["外部接口", "企业数据 API 尚未接入；企业名称 / 统一社会信用代码自动互查与信用异常自动分级待接口资料；阿里云短信待生产配置"],
        ["生产部署", "systemd 服务 xunjian；Node 24；SQLite；Nginx + HTTPS；最近数据备份 pre-seed-20261231-004355.db"],
    ],
    [3.1, 12.9],
    font_size=9.4,
    row_fills=[SOFT_GRAY, None, SOFT_GRAY, None, SOFT_GRAY, None, SOFT_GRAY, None, SOFT_GRAY, None],
)

h1("6  配套文档与竞赛材料")
table(
    ["文档 / 材料", "版本 / 日期", "内容"],
    [
        ["寻建_管理员手册", "v1.0 / 2026-12-20", "管理员登录、工作台审核、信用线索、公告归档、安全与常见问题"],
        ["寻建_管理员手册", "v1.1 / 2026-12-22", "登录页企业 / 个人分层、管理员复选框移入个人登录、角色权限说明"],
        ["寻建_管理员手册", "v1.2 / 2026-12-24", "邮箱 / 手机号验证码、清空数据、空数据操作与当前状态"],
        ["寻建_管理员手册", "v1.3 / 2026-12-24", "风险分级、货源挂单核验、质量与急售证据、价格异常提示、报价信息与 FAQ 更新"],
        ["寻建_管理员手册", "v1.4 / 2026-12-25", "账号密码与短信登录、企业审核、负责人审批、共享企业工作区与管理员入口说明"],
        ["寻建_管理员手册", "v1.5 / 2026-12-25", "寻建小寻 AI 助手、工作台待审核队列上下文、AI 审核建议与人工复核边界"],
        ["寻建_管理员手册", "v1.6 / 2026-12-25", "总管理账号、个人注册申请管理员、总管理审批与撤销、个人中心与全部企业负责人审批"],
        ["寻建_管理员手册", "v1.7 / 2026-12-26", "移除管理员代码入口与旧代码附录，管理员和总管理统一使用个人账号"],
        ["寻建_管理员手册", "v1.8 / 2026-12-26", "个人中心增加申请平台管理员复选框，支持补申请与重新申请"],
        ["寻建_管理员手册", "v1.13 / 2026-12-31", "更新当前数据规模、演示账号与主站 / 急售数据说明"],
        ["竞赛作品关键信息确认表", "2026-12-24", "作品名称、主题、团队信息、430 字描述、负责人签字与日期"],
        ["寻建_优化方向与建议_讨论稿", "2026-12-24", "团队群聊归纳、疑虑、逐项可行性与 MVP 建议；本轮实施的依据"],
        ["README / .env.example", "2026-12-25", "账号密码、企业工作区、企业审核、短信配置、AI 助手、首页三卡轮播、DeepSeek 配置、空数据状态和边界说明"],
        ["access-overview / mobile-overview", "2026-12-24", "账号权限与移动端适配总览图"],
        ["本修改记录", "v2.3 / 2026-12-31", "第一版完成后的版本迭代记录（新增 V2.8）"],
    ],
    [4.3, 3.3, 8.4],
    font_size=9.0,
    row_fills=[SOFT_GRAY, None, SOFT_GRAY, None, SOFT_GRAY, None, SOFT_GRAY, None, SOFT_GRAY, None],
)

h1("7  说明")
body("本记录依据项目首版截图、页面与服务器文件、管理员手册版本、生产环境验收记录和竞赛材料整理。版本号按功能阶段归档，便于持续追加；后续修改建议继续按“版本 / 日期 / 修改内容 / 验证”追加记录。")
body("V1.7 的急售质量等级、价格异常提示与报价均为规则和人工审核结果，不等于平台质量检测、成交承诺或付款担保；急售证据、检测和费用仍由买卖双方确认。公开最低价竞拍、VIP 收费和第三方质检合作仍在后续评估范围。")
body("V1.8 已实现密码、短信登录、绑定手机重置密码、企业负责人审批、共享企业工作区和管理员企业审核；但企业数据 API 与阿里云短信生产配置尚未接入。企业注册当前统一进入 pending_review，由管理员手动审核；企业名称与统一社会信用代码的自动互查和企业信用异常自动分级将在接口资料到位后补齐。")
body("V1.9 已接入寻建小寻和真实 DeepSeek 对话：右下角角色形象、聊天面板、项目 / 管理员上下文、货源描述 AI 润色已上线；站点图标和全站配色切换为深青灰 + 橙色。生产 `XUNJIAN_AI_BASE_URL=https://api.deepseek.com/v1`、`XUNJIAN_AI_MODEL=deepseek-chat`，API Key 仅写入服务器 `.env`。AI 只做信息和审核辅助，不直接写数据库，也不替管理员作出审核结论。")
body("V1.10 将首页右侧三张浮动卡片改为“火热项目 / 精选供应商 / 热卖建材”三张同尺寸卡片的轮播：未登录时全部锁定，登录后每张显示一个精选条目；支持滚轮、左右方向键和底部标签切换，无操作每 3 秒自动轮换，并保留移动端适配与减少动画模式。")
body("V2.0 把管理员从共享代码入口升级为个人账号权限：总管理通过 XUNJIAN_SUPER_ADMIN_IDENTIFIERS 识别，个人注册可申请管理员并由总管理审批、撤销；管理员保留个人身份但不能加入企业。个人中心支持创建企业、申请加入、接受邀请和退出；所有已生效企业负责人均可审批加入 / 退出与发送邀请；第一负责人转交后才能退出。生产总管理手机号仅在服务器 .env 中配置，不写入文档。")
body("V2.1 已移除管理员代码入口：删除服务端旧登录接口、环境变量配置、前端管理员复选框、代码输入框和离线管理员代码；旧版管理员会话在启动时清理。管理员与总管理统一使用个人账号，管理员申请仍由总管理审批与撤销。")
body("V2.2 在个人中心增加“申请平台管理员”复选框，已注册且未加入企业的个人可补申请或重新申请管理员；提交后进入待审批，由总管理在工作台审批。申请期间不能加入或创建企业，审批通过后继续使用同一账号登录。")
body("V2.3 精简首页文案：删除英雄区眉标与长说明、信任标识条、轮播切换提示、平台边界条和底部 CTA 说明，仅保留主标题、按钮、轮播本身与关键业务说明。")
body("V2.4 增加同一企业重复发布限制：同名同城市项目、同名同城市供应商、相同目标企业 / 类型 / 说明的信用线索均会被拦截；已驳回的信用线索允许修正后重新提交。")
callout("当前安全提醒", "生产验证码目前仍为演示模式，会在页面上直接显示；正式对外使用前应切换到 XUNJIAN_OTP_MODE=aliyun 并填写阿里云 AccessKey、签名和模板。总管理账号与服务器备份应继续按内部资料管理。")

# Remove a trailing empty paragraph so the final callout table does not create an extra blank page.
body = doc.element.body
children = list(body)
sect = next((child for child in reversed(children) if child.tag == qn("w:sectPr")), None)
if sect is not None:
    while True:
        current = list(body)
        try:
            index = current.index(sect)
        except ValueError:
            break
        if index == 0:
            break
        previous = current[index - 1]
        if previous.tag == qn("w:p") and not "".join(previous.itertext()).strip():
            body.remove(previous)
        else:
            break

doc.save(OUT)
print("saved:", OUT)
