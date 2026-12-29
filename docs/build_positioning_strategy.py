from pathlib import Path
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(r"C:\Users\19857\xunjian")
OUT = ROOT / "寻建_平台定位与三创赛策略.docx"

INK = RGBColor(0x1D, 0x25, 0x2E)
MUTED = RGBColor(0x64, 0x6B, 0x76)
BLUE = RGBColor(0x1B, 0x4F, 0xD8)
BLUE_DARK = RGBColor(0x13, 0x2C, 0x66)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
GOLD_DARK = RGBColor(0x8A, 0x4F, 0x14)

FONT = "微软雅黑"
BODY = 10.3
SOFT_BLUE = "EEF4FF"
SOFT_GREEN = "EEF8F1"
SOFT_GOLD = "FFF6E8"
SOFT_GRAY = "F7F5F0"
HEADER_FILL = "1B4FD8"


def run_font(run, size=BODY, color=INK, bold=False):
    run.font.name = FONT
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), FONT)
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color


def bottom_border(p, color="1B4FD8", size=12):
    pPr = p._p.get_or_add_pPr()
    pBdr = pPr.find(qn("w:pBdr"))
    if pBdr is None:
        pBdr = OxmlElement("w:pBdr")
        pPr.append(pBdr)
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), str(size))
    bottom.set(qn("w:space"), "5")
    bottom.set(qn("w:color"), color)
    pBdr.append(bottom)


def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tcPr.append(shd)


def margins(cell, top=80, start=110, bottom=80, end=110):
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


def para(text="", size=BODY, color=INK, bold=False, before=0, after=6, line=1.42, keep=False):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(before)
    p.paragraph_format.space_after = Pt(after)
    p.paragraph_format.line_spacing = line
    p.paragraph_format.keep_with_next = keep
    if text:
        run_font(p.add_run(text), size, color, bold)
    return p


def h1(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(15)
    p.paragraph_format.space_after = Pt(7)
    p.paragraph_format.line_spacing = 1.2
    p.paragraph_format.keep_with_next = True
    run_font(p.add_run(text), 16.5, BLUE_DARK, True)
    bottom_border(p, "D7E2F8", 7)
    return p


def h2(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(9)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.25
    p.paragraph_format.keep_with_next = True
    run_font(p.add_run(text), 11.8, BLUE_DARK, True)
    return p


def bullet(prefix, text):
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.38
    if prefix:
        run_font(p.add_run(prefix), 10.2, INK, True)
    run_font(p.add_run(text), 10.2, INK, False)
    return p


def callout(title, lines, fill=SOFT_BLUE, border="C8DAFB", title_color=BLUE_DARK):
    t = doc.add_table(rows=1, cols=1)
    t.autofit = False
    t.columns[0].width = Cm(16.2)
    cell = t.cell(0, 0)
    cell.width = Cm(16.2)
    shade(cell, fill)
    margins(cell, 130, 170, 130, 170)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(4)
    run_font(p.add_run(title), 10.2, title_color, True)
    for i, line in enumerate(lines):
        q = cell.add_paragraph()
        q.paragraph_format.space_after = Pt(0 if i == len(lines) - 1 else 3)
        q.paragraph_format.line_spacing = 1.42
        run_font(q.add_run(line), 9.9, INK)
    tcPr = cell._tc.get_or_add_tcPr()
    borders = OxmlElement("w:tcBorders")
    for edge in ("top", "left", "bottom", "right"):
        el = OxmlElement("w:" + edge)
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), "4")
        el.set(qn("w:color"), border)
        borders.append(el)
    tcPr.append(borders)
    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(2)
    spacer.paragraph_format.line_spacing = 0.7


def table(headers, rows, widths, font_size=8.8, fills=None):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = "Table Grid"
    t.autofit = False
    for i, w in enumerate(widths):
        t.columns[i].width = Cm(w)
    head = t.rows[0]
    for i, text in enumerate(headers):
        cell = head.cells[i]
        cell.width = Cm(widths[i])
        shade(cell, HEADER_FILL)
        margins(cell)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.keep_with_next = True
        run_font(p.add_run(text), font_size, WHITE, True)
    for ri, row in enumerate(rows):
        cells = t.add_row().cells
        for ci, value in enumerate(row):
            cell = cells[ci]
            cell.width = Cm(widths[ci])
            margins(cell)
            if fills and ri < len(fills) and fills[ri]:
                shade(cell, fills[ri])
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.32
            run_font(p.add_run(str(value)), font_size, INK, ci == 0 and len(headers) > 2)
    return t


doc = Document()
normal = doc.styles["Normal"]
normal.font.name = FONT
normal.font.size = Pt(BODY)
normal._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
normal.paragraph_format.space_after = Pt(5)

sec = doc.sections[0]
sec.page_width = Cm(21)
sec.page_height = Cm(29.7)
sec.left_margin = Cm(2.1)
sec.right_margin = Cm(2.1)
sec.top_margin = Cm(1.9)
sec.bottom_margin = Cm(1.8)
sec.footer.is_linked_to_previous = False

fp = sec.footer.paragraphs[0]
fp.paragraph_format.space_after = Pt(0)
run_font(fp.add_run("寻建 · 平台定位与三创赛策略 · 2026-12-25"), 8.2, MUTED)

p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(3)
run_font(p.add_run("寻建 XUNJIAN"), 15, BLUE_DARK, True)
p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(8)
run_font(p.add_run("参赛定位 / 竞品策略 / 两个月冲奖节奏"), 9, MUTED, True)
p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(3)
run_font(p.add_run("平台定位与三创赛策略"), 27, BLUE_DARK, True)
p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(9)
run_font(p.add_run("全品类建材 · 项目采购 · 多供应商报价 · 交易前信用服务"), 11.5, BLUE, False)
p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(5)
p.paragraph_format.space_after = Pt(11)
bottom_border(p, "1B4FD8", 12)

callout(
    "一句话定位",
    [
        "寻建是面向建筑项目的全品类建材 B2B 交易前撮合与信用服务平台：一个项目发布多项材料需求，多个供应商可以主动查找项目并提交报价；平台用风险分级、质量等级和信用信息降低选择成本。急售专区是特色创新场景，但不是平台主体。",
    ],
)

h1("一、平台是什么电子商务")
para("本平台最准确的归类，是“建筑建材垂直行业的 B2B 工业电子商务信息撮合与信用服务平台”，属于交易前服务型、中介型垂直电商，而不是交易型电商平台。")
bullet("按参赛主题：", "归入三创赛常规赛“工业电子商务”。建筑建材是工业生产资料，平台服务工程项目方与建材供应商，方向匹配。")
bullet("按交易主体：", "核心是 B2B（企业对企业），同时兼容少量个人项目方；不是面向个人消费者的 B2C 平台。")
bullet("按交易阶段：", "做交易前的需求拆解、搜索、匹配、询价报价、信用与风险提示；支付、物流、质检、售后和履约由买卖双方线下完成。")
bullet("按商业模式：", "平台型、垂直行业型、信息中介型；不持货、不碰资金、不做自营贸易。")
bullet("按行业范围：", "建筑建材垂直 B2B；覆盖钢材、混凝土、砂石、脚手架、防水、门窗等常用建材，后续再向小五金等长尾品类扩展。")

h1("二、与钢银、我的钢铁网的关系")
para("钢银、我的钢铁网与寻建有交集，但不应把寻建做成“另一个钢银”。更准确的竞品关系如下：")
table(
    ["维度", "钢银", "我的钢铁网", "寻建"],
    [
        ["侧重", "钢铁现货交易 / 供应链服务", "钢铁行业资讯 / 价格数据", "建筑项目全品类建材交易前撮合与信用服务"],
        ["核心用户", "钢铁产业链企业", "钢铁产业链企业、研究/资讯用户", "工程项目方、建材供应商"],
        ["核心品类", "以钢铁为主", "以钢铁为主", "钢材、混凝土、砂石、脚手架、防水、门窗等"],
        ["核心动作", "看价格、看资源、交易/供应链", "看行情、看资讯、查数据", "发项目、找货源、多供应商报价、看信用与风险"],
        ["资金边界", "可能涉及交易与供应链服务", "以资讯/数据服务为主", "不碰资金、不介入贸易"],
    ],
    [2.2, 4.0, 4.0, 5.6],
    font_size=8.5,
    fills=[None, SOFT_GRAY, None, SOFT_GRAY, None],
)
para("所以，寻建的竞争策略不是与钢银比价格数据，也不是复制一个钢铁资讯站，而是补上“项目采购端”的缺口：一个项目需要多种材料时，去哪里一次性找到多个供应商，如何比较，如何降低质量与信用风险。")

h1("三、全品类覆盖：优点与边界")
h2("3.1 为什么是优点")
bullet("真实采购天然跨品类：", "一个工程项目通常同时需要钢材、混凝土、砂石、脚手架、防水材料等，不可能只买一种材料。")
bullet("少切换平台：", "项目方一次发布多材料需求，多个供应商按品类响应，减少在钢铁平台、混凝土站、砂石群之间来回切换。")
bullet("特别适合长尾市场：", "大型平台更愿意服务标准化、大额钢铁交易；中小建企和小型供应商的多品类、小额、急单需求，反而更需要一站式撮合。")
bullet("更容易形成项目侧入口：", "从单一材料平台变成项目采购清单入口，用户粘性和扩展空间更大。")

h2("3.2 但全品类不等于每个品类都同样深")
bullet("当前平台已具备的品类基础：", "螺纹钢、热轧钢筋、商品混凝土、盘扣式脚手架、钢结构、彩涂卷、高强螺栓、防水卷材、断桥铝门窗、真石漆、水泥、砂石料、防水涂料等。")
bullet("建议优先做深的品类：", "钢材、混凝土、砂石、脚手架等高频、标准和金额较大的品类；先把规格、报价、交期和证据字段做实。")
bullet("不同品类的字段不能一刀切：", "钢材看批次和锈蚀，水泥看标号与保质期，混凝土看强度等级，砂石看粒径和含泥量，小五金看规格和镀层。")
bullet("马镫提醒：", "当前平台品类字典里还没有“马镫（马凳）”这一项。如果要在比赛中把它作为全品类例子，需要先把它加入品类字典和发布选项，否则会出现页面找不到该品类的问题。")

h1("四、多供应商报名 / 报价：实用价值所在")
para("“一个项目可以有多个供应商报名或报价”是平台最实际的功能之一，符合项目采购的真实决策方式：")
bullet("项目方：", "同一材料可以看到多家供应商的价格、交期、质量等级、可用量和信用信息，便于比价、比交期、比风险。")
bullet("供应商：", "可以主动搜索项目、提交报价，不必只等平台派单；对急货、库存、区域性供给更友好。")
bullet("平台：", "形成真实的供需双边数据；后续可用于价格参考、信用评价和更精准的匹配。")
bullet("风控规则：", "同一供应商对同一项目材料保留一条报价；高安全项目不能选择急售或经济型货源；急售和经济型会标记风险提示。")

h1("五、急售：加分项，不是主线")
para("团队对急售的定位是准确的：急售是创新加分项，不是平台必须依赖的主场景。")
bullet("保留急售的原因：", "建筑钢材等材料存在锈蚀、库存积压、资金周转、规格不符等急出需求；低风险项目、自建小工程存在合理的经济型采购需求。")
bullet("不能把急售做成主线的理由：", "质量判断难、平台不统一质检、责任边界复杂；如果只讲急售，容易把一个实用平台讲成“低价清库存”的小工具。")
bullet("建议呈现方式：", "急售放在“创新亮点/特色场景”一页，主叙事仍应是“全品类项目采购 + 多供应商报价 + 信用与风险”。")
bullet("平台已具备的急售控制：", "质量等级 A / B / C、急售原因、批次、仓库、使用限制、实物图片、人工核验；高安全项目自动屏蔽急售与经济型。")

h1("六、为什么这个平台有实际用处")
table(
    ["用户", "现在怎么做", "寻建提供什么", "价值"],
    [
        ["项目方", "一个项目要分别找钢材、混凝土、砂石等多个供应商；靠熟人、电话、微信群", "发布一个项目，拆成多材料清单；多个供应商主动响应", "减少寻找和来回沟通；更容易比较价格、交期、质量和信用"],
        ["中小供应商", "等业务员跑项目、靠熟人介绍；急货没有出口", "主动查看项目、提交报价；急售可以单独标识", "增加项目线索；急售有边界地获得曝光"],
        ["平台/行业", "价格、信用、质量信息分散；缺少交易前的信任基础设施", "信用档案、风险分级、价格异常提示、审核流程", "降低信息不对称和试错成本；不碰资金，边界清楚"],
    ],
    [2.2, 4.6, 5.0, 4.0],
    font_size=8.7,
    fills=[None, SOFT_GRAY, None, SOFT_GRAY],
)

h1("七、能不能拿奖：现实判断")
bullet("校赛：", "产品完成度高于多数纯 PPT 项目，已经具备线上可演示系统；如果材料、答辩和试点补齐，拿校赛奖项的机会较大。")
bullet("省赛：", "需要真实供应商、项目方、报价或访谈数据，以及更清楚的商业模型；只有功能展示不够稳。")
bullet("省赛以上/一等奖：", "需要真实试点、行业资源、可验证的运营数据和现场表现；当前最缺的是“真实使用证据”。")
bullet("最大风险：", "平台被评委看成“功能很多但没有用户”的课程项目；而不是“一个真正解决项目采购问题的平台”。")
bullet("核心建议：", "停止继续堆功能，把现有平台冻结为参赛版本；把未来两个月的重心转向真实试点、行业访谈、商业模式和答辩叙事。")

h1("八、两个月冲奖节奏")
para("按校内截止日倒排，八周为宜；前四周做验证，后四周做材料与答辩。")
table(
    ["阶段", "重点", "必须交付"],
    [
        ["第 1—2 周", "锁定定位、准备访谈与试点名单", "一页项目介绍、访谈提纲、试点名单"],
        ["第 3—4 周", "真实供应商入驻、真实项目方试用", "供应商账号、货源挂单、项目发布、报价/意向"],
        ["第 5—6 周", "用户反馈、商业模式、行业资源", "访谈记录、反馈汇总、收费方案、合作意向"],
        ["第 7 周", "重写计划书与 PPT，录制演示", "计划书终稿、PPT 终稿、演示视频、讲稿"],
        ["第 8 周", "模拟答辩、修正、提交", "Q&A 题库、备份演示、最终提交"],
    ],
    [2.2, 5.2, 8.4],
    font_size=8.8,
    fills=[None, SOFT_GRAY, None, SOFT_GRAY, None],
)
bullet("最低验证目标（数字待填）：", "真实供应商 XXX 家、真实项目方 XXX 家、真实货源 XXX 条、真实报价 XXX 条、深度访谈 XXX 份。")
bullet("输出物：", "真实使用截图、用户原话、试点数据汇总、1 份行业/企业访谈或合作意向；所有真实数字在 PPT 中用 XXX 占位，后续手动填写。")

h1("九、三创赛的叙事顺序")
para("参考三创赛获奖项目常用的路演逻辑，PPT 不按功能菜单讲，而按“问题—方案—验证—商业—团队—未来”讲：")
table(
    ["顺序", "内容", "目的"],
    [
        ["01", "项目概览与一句话定位", "让评委 30 秒知道你在做什么"],
        ["02", "行业背景与市场机会", "用 XXX 占位市场数据，说明为什么值得做"],
        ["03", "用户痛点与典型场景", "项目方 / 供应商两端痛点"],
        ["04", "解决方案与平台流程", "一个项目、多材料、多供应商、多报价"],
        ["05", "产品演示（项目 / 货源 / 报价 / 急售）", "用真实或演示截图证明产品已跑通"],
        ["06", "竞品与差异化", "与钢银、我的钢铁网比较；做项目采购入口"],
        ["07", "创新点与壁垒", "全品类 + 多供应商 + 风险/信用；急售加分"],
        ["08", "商业模式与运营", "谁付费、怎么获客、如何验证"],
        ["09", "试点/财务/团队/社会价值", "真实数据、团队分工、社会价值与未来"],
    ],
    [1.5, 7.3, 7.0],
    font_size=8.8,
    fills=[None, SOFT_GRAY, None, SOFT_GRAY, None, SOFT_GRAY, None, SOFT_GRAY, None],
)

h1("十、PPT 待填数据清单")
para("以下真实数字建议在 PPT 中统一用 XXX 占位，等真实数据出来后手工替换；不要把虚拟数据写成真实业绩。")
table(
    ["类别", "待填项目", "说明"],
    [
        ["市场", "建筑建材市场规模 XXX 亿元、目标区域市场 XXX 亿元、目标项目方 XXX 家", "需要可靠来源，并在 PPT 页脚标明出处和年份"],
        ["试点", "真实供应商 XXX 家、项目方 XXX 家、货源 XXX 条、报价 XXX 条、访谈 XXX 份", "必须能提供截图、记录或联系人，不用测试账号冒充"],
        ["财务", "客单价 XXX 元、年收入 XXX 万元、成本 XXX 万元、盈亏平衡 XXX 月", "与商业模式页保持一致，不能前后矛盾"],
        ["团队", "指导教师 / 行业顾问 XXX、团队成员真实分工", "如需补充，按真实信息填写"],
        ["融资", "资金需求 XXX 万元、用途比例 XXX%", "如不融资，可改为“暂无融资计划，资金来源为 XXX”"],
    ],
    [1.8, 8.4, 5.6],
    font_size=8.7,
    fills=[None, SOFT_GRAY, None, SOFT_GRAY, None],
)

doc.save(OUT)
print("saved:", OUT)
