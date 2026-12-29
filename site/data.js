/* =========================================================
   寻建 · 基础字典与空业务数据容器
   初始业务数据为空，项目、供应商、企业与信用记录由用户提交后进入候选队列。
   ========================================================= */

const XUNJIAN_CATALOG = {
  '螺纹钢': {
    unit: '吨',
    freightRate: 0.35,
    keywords: ['螺纹钢', 'HRB400', 'HRB400E', '盘螺']
  },
  '热轧钢筋': {
    unit: '吨',
    freightRate: 0.35,
    keywords: ['热轧钢筋', 'HRB400E', '直条钢筋']
  },
  '商品混凝土': {
    unit: 'm³',
    freightRate: 1.2,
    keywords: ['商品混凝土', '混凝土', 'C30', 'C35', 'C40', 'C50']
  },
  '盘扣式脚手架': {
    unit: '吨',
    freightRate: 0.55,
    keywords: ['盘扣式脚手架', '盘扣', '脚手架']
  },
  '钢结构': {
    unit: '吨',
    freightRate: 0.45,
    keywords: ['钢结构', '门式刚架', '钢梁', '钢柱']
  },
  '彩涂卷': {
    unit: '㎡',
    freightRate: 0.08,
    keywords: ['彩涂卷', '彩钢板', '压型钢板', '彩涂板']
  },
  '高强螺栓': {
    unit: '套',
    freightRate: 0.004,
    keywords: ['高强螺栓', '高强度螺栓', '螺栓']
  },
  '防水卷材': {
    unit: '㎡',
    freightRate: 0.06,
    keywords: ['防水卷材', 'SBS', '改性沥青卷材', '防水']
  },
  '断桥铝门窗': {
    unit: '㎡',
    freightRate: 0.08,
    keywords: ['断桥铝门窗', '断桥铝', '铝合金门窗', '门窗']
  },
  '真石漆': {
    unit: '㎡',
    freightRate: 0.04,
    keywords: ['真石漆', '外墙涂料']
  },
  '水泥': {
    unit: '吨',
    freightRate: 0.33,
    keywords: ['水泥', 'P.O 42.5', 'P.O42.5']
  },
  '砂石料': {
    unit: '吨',
    freightRate: 0.22,
    keywords: ['砂石料', '机制砂', '碎石', '砂石']
  },
  '防水涂料': {
    unit: '吨',
    freightRate: 0.4,
    keywords: ['防水涂料']
  }
};

const XUNJIAN_CITIES = {
  '杭州': {
    province: '浙江',
    coords: [120.1551, 30.2741],
    districts: ['临平', '余杭', '萧山', '钱塘', '富阳']
  },
  '宁波': {
    province: '浙江',
    coords: [121.5503, 29.8746],
    districts: ['北仑', '鄞州', '镇海', '海曙', '象山']
  },
  '绍兴': {
    province: '浙江',
    coords: [120.5820, 30.0303],
    districts: ['柯桥', '越城', '上虞', '诸暨']
  },
  '嘉兴': {
    province: '浙江',
    coords: [120.7555, 30.7461],
    districts: ['南湖', '秀洲', '嘉善', '海宁']
  },
  '湖州': {
    province: '浙江',
    coords: [120.0868, 30.8943],
    districts: ['吴兴', '南浔', '德清', '长兴']
  },
  '苏州': {
    province: '江苏',
    coords: [120.5853, 31.2989],
    districts: ['吴中', '工业园区', '相城', '昆山']
  },
  '上海': {
    province: '上海',
    coords: [121.4737, 31.2304],
    districts: ['青浦', '松江', '嘉定', '浦东', '闵行']
  }
};

const XUNJIAN_PROVINCES = ['浙江', '江苏', '上海'];
const XUNJIAN_STAGES = ['基础施工', '主体施工', '钢结构安装', '装饰装修', '其他'];

const XUNJIAN_RISK_LEVELS = {
  low: {
    label: '自建 / 小型工程',
    short: '经济型可接受',
    hint: '可接受经济型或急售材料，但仍需自行核验质量'
  },
  medium: {
    label: '一般房建 / 市政工程',
    short: '常规质量要求',
    hint: '按常规质量标准匹配；急售材料会明确标记'
  },
  high: {
    label: '桥梁 / 隧道 / 主体结构',
    short: '高安全等级',
    hint: '仅匹配高品质常规货源，自动屏蔽急售与经济型'
  }
};

const XUNJIAN_LISTING_TYPES = {
  normal: {
    label: '常规供货',
    hint: '正常供货，按约定质量标准验收'
  },
  urgent: {
    label: '急售 / 急出',
    hint: '可能因锈蚀、库存、资金或项目变化低价出售，需要核对质量证据'
  }
};

const XUNJIAN_QUALITY_GRADES = {
  A: {
    label: '优质',
    score: 100,
    hint: '资料齐全，适合高要求项目'
  },
  B: {
    label: '合格',
    score: 82,
    hint: '常规工程可用，按标准验收'
  },
  C: {
    label: '经济型',
    score: 60,
    hint: '仅建议低要求项目使用，使用前请确认质量'
  }
};

const XUNJIAN_URGENT_REASONS = ['库存积压', '资金周转', '临近保质期', '表面锈蚀 / 外观问题', '项目取消', '规格不符', '其他'];

const XUNJIAN_SEED = {
  schemaVersion: 2,
  projects: [],
  suppliers: [],
  companies: [],
  blacklist: [],
  deals: [],
  creditSubmissions: [],
  quotes: []
};

const XUNJIAN_EXPORT = {
  catalog: XUNJIAN_CATALOG,
  cities: XUNJIAN_CITIES,
  provinces: XUNJIAN_PROVINCES,
  stages: XUNJIAN_STAGES,
  riskLevels: XUNJIAN_RISK_LEVELS,
  listingTypes: XUNJIAN_LISTING_TYPES,
  qualityGrades: XUNJIAN_QUALITY_GRADES,
  urgentReasons: XUNJIAN_URGENT_REASONS,
  seed: XUNJIAN_SEED
};

if (typeof window !== 'undefined') {
  window.XUNJIAN = XUNJIAN_EXPORT;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = XUNJIAN_EXPORT;
}
