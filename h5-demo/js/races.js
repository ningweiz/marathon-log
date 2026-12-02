/**
 * H5 参赛快照 —— 复制自 miniprogram/data/races.js（原样复制，未改动逻辑）
 * 参赛版冻结在此快照；小程序端继续迭代不影响本文件。
 */
defineModule('../data/races', function (module, exports, require) {
/**
 * 赛事库
 * ------------------------------------------------------------------
 * 选中赛事后，会自动带出：城市 / 起终点 / 累计爬升 / 赛道难度 / 赛道特点
 * 坐标用于「在地图上查看起终点」，格式 [纬度, 经度]
 *
 * grade = 比赛类别（中国田协路跑赛事认证等级）
 *   'A'  田协认证 A 类：赛道丈量、计时、裁判、医疗配置要求最严，
 *        多为世界田联标牌赛事与国内头部城市马
 *   'B'  田协认证 B 类：中型赛事，多为省会 / 地级市主办
 *   'C'  田协认证 C 类：小型、地方性赛事
 *   ''   不参与路跑认证（越野赛）或境外赛事
 *   说明：认证名单每年由中国田协公布并调整，这里按近两届名单整理，
 *   用于赛前判断赛事规格，具体以当年官方名单为准。
 *
 * 说明：赛道路线每年可能微调，爬升与描述为公开资料整理的参考值，
 * 你可以在「编辑记录」里手动改成本次实际数据。
 * ------------------------------------------------------------------
 */

const RACES = [
  // ============ 华北 ============
  {
    id: 'bj',
    name: '北京马拉松',
    alias: '北马',
    index: 'B',
    city: '北京',
    province: '北京',
    region: '华北',
    grade: 'A',
    types: ['full'],
    month: 10,
    since: 1981,
    start: '天安门广场',
    finish: '奥林匹克中心区景观大道',
    startLL: [39.9087, 116.3975],
    finishLL: [40.0009, 116.3875],
    gain: 95,
    difficulty: 2,
    altitude: 44,
    feature: '长安街直线开局，全程以城市干道与河堤为主。30 公里后进入奥森区域，有连续缓上坡，是全程最容易掉速的一段。秋季气温理想、观众密集，是国内公认容易出成绩的大赛。',
    tags: ['金标', 'PB友好', '老牌']
  },
  {
    id: 'bjhalf',
    name: '北京半程马拉松',
    alias: '北京半马',
    index: 'B',
    city: '北京',
    province: '北京',
    region: '华北',
    grade: 'A',
    types: ['half'],
    month: 4,
    since: 1956,
    start: '天安门广场',
    finish: '奥林匹克公园景观大道',
    startLL: [39.9087, 116.3975],
    finishLL: [40.0009, 116.3926],
    gain: 70,
    difficulty: 1,
    altitude: 44,
    feature: '与北马同起点的半程版本，长安街起步，后半程沿北四环与奥森外围，路面宽阔、几乎没有爬升，春季气温适宜。',
    tags: ['春季', 'PB友好']
  },
  {
    id: 'tj',
    name: '天津马拉松',
    alias: '天马',
    index: 'T',
    city: '天津',
    province: '天津',
    region: '华北',
    grade: 'A',
    types: ['full', 'half'],
    month: 10,
    since: 1981,
    start: '天津大礼堂',
    finish: '天津奥林匹克中心',
    startLL: [39.0901, 117.2098],
    finishLL: [39.0846, 117.1755],
    gain: 60,
    difficulty: 1,
    altitude: 5,
    feature: '海河两岸平路为主，桥面起伏不大，赛道整体海拔变化极小，是国内低调的快速赛道。',
    tags: ['平坦', 'PB友好']
  },
  {
    id: 'qhd',
    name: '秦皇岛马拉松',
    alias: '秦马',
    index: 'Q',
    city: '秦皇岛',
    province: '河北',
    region: '华北',
    grade: 'B',
    types: ['full', 'half'],
    month: 5,
    since: 2016,
    start: '奥体中心',
    finish: '奥体中心',
    startLL: [39.9353, 119.6006],
    finishLL: [39.9353, 119.6006],
    gain: 85,
    difficulty: 2,
    altitude: 10,
    feature: '沿海城市环形赛道，经过滨海大道与老龙头方向，海风是主要变量，顺风逆风段差异明显。',
    tags: ['滨海', '海风']
  },
  {
    id: 'ty',
    name: '太原马拉松',
    alias: '太马',
    index: 'T',
    city: '太原',
    province: '山西',
    region: '华北',
    grade: 'A',
    types: ['full', 'half'],
    month: 9,
    since: 2010,
    start: '长风商务区',
    finish: '长风商务区',
    startLL: [37.8203, 112.5262],
    finishLL: [37.8203, 112.5262],
    gain: 150,
    difficulty: 2,
    altitude: 800,
    feature: '汾河两岸往返，赛道平坦但海拔约 800 米，对平原跑者略有影响。9 月干燥凉爽，适合发挥。',
    tags: ['河畔', '亚高原']
  },
  {
    id: 'bt',
    name: '包头马拉松',
    alias: '包马',
    index: 'B',
    city: '包头',
    province: '内蒙古',
    region: '华北',
    grade: 'B',
    types: ['full', 'half'],
    month: 6,
    since: 2016,
    start: '赛汗塔拉城中草原',
    finish: '赛汗塔拉城中草原',
    startLL: [40.6572, 109.8402],
    finishLL: [40.6572, 109.8402],
    gain: 80,
    difficulty: 3,
    altitude: 1060,
    feature: '起点在城中草原，城市道路为主，6 月日照强、昼夜温差大，需注意补水与防晒。',
    tags: ['草原', '亚高原']
  },

  // ============ 华东 ============
  {
    id: 'sh',
    name: '上海马拉松',
    alias: '上马',
    index: 'S',
    city: '上海',
    province: '上海',
    region: '华东',
    grade: 'A',
    types: ['full'],
    month: 12,
    since: 1996,
    start: '外滩金牛广场',
    finish: '上海体育场',
    startLL: [31.2401, 121.4905],
    finishLL: [31.1830, 121.4370],
    gain: 65,
    difficulty: 1,
    altitude: 4,
    feature: '外滩起步，穿越静安、黄浦、徐汇，后半程进入徐汇滨江与龙腾大道，路面平整、爬升极小。12 月气温偏凉，是国内公认的顶级快速赛道。',
    tags: ['白金标', 'PB友好', '城市穿行']
  },
  {
    id: 'shhalf',
    name: '上海半程马拉松',
    alias: '上马半程',
    index: 'S',
    city: '上海',
    province: '上海',
    region: '华东',
    grade: 'A',
    types: ['half'],
    month: 4,
    since: 2015,
    start: '东方明珠',
    finish: '东方体育中心',
    startLL: [31.2397, 121.4998],
    finishLL: [31.1620, 121.4910],
    gain: 35,
    difficulty: 1,
    altitude: 4,
    feature: '浦东滨江一线，途经陆家嘴与前滩，几乎全平。春季赛事，气温通常在 12–18℃，出成绩概率高。',
    tags: ['滨江', 'PB友好']
  },
  {
    id: 'hz',
    name: '杭州马拉松',
    alias: '杭马',
    index: 'H',
    city: '杭州',
    province: '浙江',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 11,
    since: 1987,
    start: '黄龙体育中心',
    finish: '杭州奥体中心体育场',
    startLL: [30.2650, 120.1290],
    finishLL: [30.2280, 120.2270],
    gain: 205,
    difficulty: 3,
    altitude: 15,
    feature: '西湖段风景极佳但路面窄、有起伏，过钱塘江后进入滨江与奥体，桥面爬升明显。前半程偏慢、后半程可提速。',
    tags: ['西湖', '风景', '金标']
  },
  {
    id: 'wx',
    name: '无锡马拉松',
    alias: '锡马',
    index: 'W',
    city: '无锡',
    province: '江苏',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 3,
    since: 2014,
    start: '太湖大道隐秀路路口',
    finish: '无锡太湖国际博览中心',
    startLL: [31.5385, 120.2540],
    finishLL: [31.4600, 120.3390],
    gain: 45,
    difficulty: 1,
    altitude: 8,
    feature: '中国最著名的「PB 赛道」之一。蠡湖与太湖新城一线，全程几乎无坡，3 月气温 10℃ 左右，每年吸引大量跑者来此冲击个人最好成绩。',
    tags: ['PB圣地', '樱花', '金标']
  },
  {
    id: 'nj',
    name: '南京马拉松',
    alias: '南马',
    index: 'N',
    city: '南京',
    province: '江苏',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 11,
    since: 2015,
    start: '南京奥体中心',
    finish: '南京奥体中心',
    startLL: [32.0100, 118.7300],
    finishLL: [32.0100, 118.7300],
    gain: 180,
    difficulty: 3,
    altitude: 12,
    feature: '穿越明城墙、玄武湖与新街口，历史文化感强。城墙周边有连续缓坡，玄武湖段路面偏窄。',
    tags: ['历史', '城墙']
  },
  {
    id: 'su',
    name: '苏州马拉松',
    alias: '苏马',
    index: 'S',
    city: '苏州',
    province: '江苏',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 4,
    since: 2015,
    start: '金鸡湖',
    finish: '苏州奥体中心',
    startLL: [31.3120, 120.7050],
    finishLL: [31.2930, 120.7430],
    gain: 50,
    difficulty: 1,
    altitude: 5,
    feature: '环金鸡湖起步，园区道路宽阔平整，几乎没有爬升，春季气温舒适，是长三角快速赛道。',
    tags: ['湖景', 'PB友好']
  },
  {
    id: 'yz',
    name: '扬州鉴真半程马拉松',
    alias: '扬马',
    index: 'Y',
    city: '扬州',
    province: '江苏',
    region: '华东',
    grade: 'A',
    types: ['half'],
    month: 4,
    since: 2006,
    start: '宋夹城体育休闲公园',
    finish: '扬州体育公园',
    startLL: [32.4200, 119.4400],
    finishLL: [32.4050, 119.4100],
    gain: 40,
    difficulty: 1,
    altitude: 6,
    feature: '国内历史最久的半马之一，瘦西湖与古城一线，路面平坦，4 月烟花三月气候宜人，是国内半马出成绩的热门赛事。',
    tags: ['半马名赛', '金标', 'PB友好']
  },
  {
    id: 'qd',
    name: '青岛马拉松',
    alias: '青马',
    index: 'Q',
    city: '青岛',
    province: '山东',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 5,
    since: 2017,
    start: '五四广场',
    finish: '青岛体育中心',
    startLL: [36.0610, 120.3850],
    finishLL: [36.0900, 120.4400],
    gain: 350,
    difficulty: 4,
    altitude: 20,
    feature: '八大关、栈桥、海滨一线，风景一流但坡多且坡度陡，加上海风影响，是明显的「难度高于成绩」型赛道。适合想跑风景而非 PB 的人。',
    tags: ['滨海', '坡多', '风景']
  },
  {
    id: 'jn',
    name: '济南马拉松',
    alias: '济马',
    index: 'J',
    city: '济南',
    province: '山东',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 10,
    since: 2015,
    start: '济南奥体中心',
    finish: '大明湖',
    startLL: [36.6600, 117.1500],
    finishLL: [36.6800, 117.0200],
    gain: 165,
    difficulty: 3,
    altitude: 50,
    feature: '经泉城广场、趵突泉、大明湖，城市核心区穿行。部分路段窄、转弯多，10 月秋高气爽。',
    tags: ['泉城', '城市穿行']
  },
  {
    id: 'hf',
    name: '合肥马拉松',
    alias: '合马',
    index: 'H',
    city: '合肥',
    province: '安徽',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 11,
    since: 2014,
    start: '渡江战役纪念馆',
    finish: '滨湖新区',
    startLL: [31.7000, 117.3000],
    finishLL: [31.6900, 117.3200],
    gain: 80,
    difficulty: 2,
    altitude: 30,
    feature: '滨湖新区宽敞大道为主，路面平整、车流少，11 月气温适宜，是华东性价比很高的赛道。',
    tags: ['平坦', 'PB友好']
  },
  {
    id: 'fz',
    name: '福州马拉松',
    alias: '福马',
    index: 'F',
    city: '福州',
    province: '福建',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 12,
    since: 2015,
    start: '海峡奥体中心',
    finish: '海峡奥体中心',
    startLL: [26.0300, 119.3000],
    finishLL: [26.0300, 119.3000],
    gain: 150,
    difficulty: 3,
    altitude: 20,
    feature: '闽江两岸往返，有桥面爬升。12 月气温约 15℃，湿度偏高，体感偏闷。',
    tags: ['江畔', '高湿']
  },
  {
    id: 'nc',
    name: '南昌马拉松',
    alias: '南马（南昌）',
    index: 'N',
    city: '南昌',
    province: '江西',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 11,
    since: 2016,
    start: '八一广场',
    finish: '南昌国际体育中心',
    startLL: [28.6800, 115.8900],
    finishLL: [28.6300, 115.8200],
    gain: 90,
    difficulty: 2,
    altitude: 30,
    feature: '赣江两岸与红谷滩新区，路面宽阔，主要难度来自 11 月偶发的湿冷与江风。',
    tags: ['江畔', 'PB友好']
  },
  {
    id: 'qdh',
    name: '千岛湖马拉松',
    alias: '千岛湖马',
    index: 'Q',
    city: '杭州',
    province: '浙江',
    region: '华东',
    grade: 'C',
    types: ['full', 'half'],
    month: 11,
    since: 2016,
    start: '淳安千岛湖广场',
    finish: '淳安千岛湖广场',
    startLL: [29.6100, 119.0400],
    gain: 300,
    difficulty: 4,
    altitude: 110,
    feature: '环湖公路，山水极美，但连续起伏、坡度变化大，属于典型的风景型硬赛道，不建议冲 PB。',
    tags: ['湖景', '坡多', '风景']
  },

  {
    id: 'qt',
    name: '杭州钱塘女子半程马拉松',
    alias: '钱塘女马',
    index: 'Q',
    city: '杭州',
    province: '浙江',
    region: '华东',
    grade: 'A',
    types: ['half'],
    month: 11,
    since: 2017,
    start: '钱塘区6号大街×27号大街',
    finish: '钱塘区6号大街×27号大街',
    startLL: [30.3060, 120.3780],
    gain: 30,
    difficulty: 1,
    altitude: 8,
    feature: '纯女子半马（世界田联标牌、田协 A1），起点终点同址，沿 6 号大街与之江东路江畔折返，赛道平坦开阔，PB 友好；2026 年起改档 11 月 8 日举办（此前历届为 4 月），氛围粉嫩友好。',
    tags: ['女子赛', '平坦', 'PB友好', '沿江']
  },

  // ============ 华南 ============
  {
    id: 'gz',
    name: '广州马拉松',
    alias: '广马',
    index: 'G',
    city: '广州',
    province: '广东',
    region: '华南',
    grade: 'A',
    types: ['full'],
    month: 12,
    since: 2012,
    start: '天河体育中心南广场',
    finish: '海心沙亚运公园',
    startLL: [23.1405, 113.3245],
    finishLL: [23.1066, 113.3240],
    gain: 140,
    difficulty: 2,
    altitude: 10,
    feature: '珠江两岸穿行，途经猎德大桥、广州塔、二沙岛。桥面有爬升，12 月气温约 18℃，湿度大，体感偏热。',
    tags: ['金标', '珠江', '高湿']
  },
  {
    id: 'sz',
    name: '深圳马拉松',
    alias: '深马',
    index: 'S',
    city: '深圳',
    province: '广东',
    region: '华南',
    grade: 'A',
    types: ['full'],
    month: 12,
    since: 2013,
    start: '深圳市民中心',
    finish: '宝安海滨广场',
    startLL: [22.5455, 114.0545],
    finishLL: [22.5560, 113.8790],
    gain: 200,
    difficulty: 3,
    altitude: 12,
    feature: '深南大道开局，后半程沿海岸线至深圳湾。多座立交桥与地下通道形成反复升降，湿热是主要挑战。',
    tags: ['金标', '滨海', '起伏']
  },
  {
    id: 'nshalf',
    name: '深圳南山半程马拉松',
    alias: '南山半马',
    index: 'S',
    city: '深圳',
    province: '广东',
    region: '华南',
    grade: 'B',
    types: ['half'],
    month: 12,
    since: 2015,
    start: '深圳湾体育中心',
    finish: '深圳湾体育中心',
    startLL: [22.5120, 113.9430],
    finishLL: [22.5120, 113.9430],
    gain: 150,
    difficulty: 3,
    altitude: 10,
    feature: '深圳湾公园与科技园一线，风景好但 12 月仍偏热，沿海段逆风概率高。',
    tags: ['滨海', '湿热']
  },
  {
    id: 'xm',
    name: '厦门马拉松',
    alias: '厦马',
    index: 'X',
    city: '厦门',
    province: '福建',
    region: '华南',
    grade: 'A',
    types: ['full'],
    month: 1,
    since: 2003,
    start: '厦门国际会展中心',
    finish: '厦门国际会展中心',
    startLL: [24.5290, 118.1790],
    finishLL: [24.5290, 118.1790],
    gain: 120,
    difficulty: 2,
    altitude: 8,
    feature: '国内开年第一场大马，环岛路一线海景。演武大桥段有连续缓上坡与海风，1 月气温约 15℃，是国内冬季最好的赛道之一。',
    tags: ['白金标', '滨海', '开年首马']
  },
  {
    id: 'hk',
    name: '海口马拉松',
    alias: '海马',
    index: 'H',
    city: '海口',
    province: '海南',
    region: '华南',
    grade: 'B',
    types: ['full', 'half'],
    month: 12,
    since: 2015,
    start: '万绿园',
    finish: '万绿园',
    startLL: [20.0300, 110.3200],
    finishLL: [20.0300, 110.3200],
    gain: 60,
    difficulty: 4,
    altitude: 10,
    feature: '赛道本身平坦，但 12 月气温仍可达 25℃ 以上、湿度大，属于「赛道容易、天气难」的典型。',
    tags: ['热带', '高温高湿']
  },
  {
    id: 'sanya',
    name: '三亚马拉松',
    alias: '三亚马',
    index: 'S',
    city: '三亚',
    province: '海南',
    region: '华南',
    grade: 'C',
    types: ['full', 'half'],
    month: 3,
    since: 2016,
    start: '三亚湾',
    finish: '三亚湾',
    startLL: [18.2500, 109.5100],
    finishLL: [18.2500, 109.5100],
    gain: 50,
    difficulty: 4,
    altitude: 5,
    feature: '沿海椰梦长廊，路面平但 3 月已相当炎热，日照强烈，配速通常比平原赛事慢 15–30 秒/公里。',
    tags: ['滨海', '高温']
  },
  {
    id: 'gl',
    name: '桂林马拉松',
    alias: '桂马',
    index: 'G',
    city: '桂林',
    province: '广西',
    region: '华南',
    grade: 'B',
    types: ['full', 'half'],
    month: 11,
    since: 2016,
    start: '桂林中心广场',
    finish: '桂林体育中心',
    startLL: [25.2800, 110.2900],
    finishLL: [25.2700, 110.3100],
    gain: 120,
    difficulty: 3,
    altitude: 150,
    feature: '漓江与两江四湖一线，山水风景出色，城市道路有轻度起伏，11 月气候舒适。',
    tags: ['山水', '风景']
  },

  {
    id: 'nanning',
    name: '南宁马拉松',
    alias: '南马',
    index: 'N',
    city: '南宁',
    province: '广西',
    region: '华南',
    grade: 'A',
    types: ['full', 'half'],
    month: 12,
    since: 2006,
    start: '广西体育中心',
    finish: '民族广场',
    startLL: [22.7854, 108.3787],
    finishLL: [22.8156, 108.3272],
    gain: 40,
    difficulty: 1,
    altitude: 50,
    feature: '绿城南宁，赛道沿邕江与民族大道展开，路面宽阔、爬升极小，12 月气候温暖湿润，是华南冬季出成绩的好选择。',
    tags: ['绿城', '平坦']
  },
  {
    id: 'liuzhou',
    name: '柳州马拉松',
    alias: '柳马',
    index: 'L',
    city: '柳州',
    province: '广西',
    region: '华南',
    grade: 'B',
    types: ['full', 'half'],
    month: 3,
    since: 2017,
    start: '柳州市民服务中心',
    finish: '窑埠古镇',
    startLL: [24.3300, 109.4200],
    finishLL: [24.3000, 109.4300],
    gain: 40,
    difficulty: 1,
    altitude: 90,
    feature: '三月紫荆花季的柳州，赛道沿柳江与蟠龙山展开，半程多为平路，春季温度宜人，边跑边看紫荆花海是最大特色。',
    tags: ['紫荆花', '春季']
  },
  {
    id: 'zhuhai',
    name: '珠海马拉松',
    alias: '珠马',
    index: 'Z',
    city: '珠海',
    province: '广东',
    region: '华南',
    grade: 'B',
    types: ['full', 'half'],
    month: 12,
    since: 2019,
    start: '珠海大剧院（野狸岛）',
    finish: '横琴金融岛',
    startLL: [22.2690, 113.5760],
    finishLL: [22.1300, 113.5400],
    gain: 20,
    difficulty: 1,
    altitude: 10,
    feature: '情侣路、野狸岛与横琴一线，面朝大海，全程沿海岸线展开，地平路宽，12 月温暖少雨，是国内少有的海滨赛道。',
    tags: ['海滨', '风景']
  },
  {
    id: 'foshan',
    name: '佛山马拉松',
    alias: '佛马',
    index: 'F',
    city: '佛山',
    province: '广东',
    region: '华南',
    grade: 'B',
    types: ['full', 'half'],
    month: 11,
    since: 2016,
    start: '佛山世纪莲体育中心',
    finish: '佛山新城',
    startLL: [22.9900, 113.0900],
    finishLL: [22.9950, 113.0950],
    gain: 10,
    difficulty: 1,
    altitude: 10,
    feature: '佛山新城片区道路宽阔规整，爬升极小，11 月秋高气爽，是珠三角地区低调的快速赛道。',
    tags: ['平坦', 'PB友好']
  },
  // ============ 华中 ============
  {
    id: 'wh',
    name: '武汉马拉松',
    alias: '汉马',
    index: 'W',
    city: '武汉',
    province: '湖北',
    region: '华中',
    grade: 'A',
    types: ['full', 'half'],
    month: 3,
    since: 2016,
    start: '沿江大道三阳路口',
    finish: '青山江滩',
    startLL: [30.6020, 114.3080],
    finishLL: [30.6280, 114.4160],
    gain: 300,
    difficulty: 4,
    altitude: 25,
    feature: '「一城两江三镇四桥五湖」，赛道串起长江大桥、沙湖、东湖。多座大桥爬升明显，桥面风大，是国内风景与难度并存的名赛。',
    tags: ['金标', '长江大桥', '坡多', '风景']
  },
  {
    id: 'cs',
    name: '长沙马拉松',
    alias: '长马',
    index: 'C',
    city: '长沙',
    province: '湖南',
    region: '华中',
    grade: 'A',
    types: ['full', 'half'],
    month: 10,
    since: 2015,
    start: '贺龙体育场',
    finish: '贺龙体育场',
    startLL: [28.1900, 112.9800],
    finishLL: [28.1900, 112.9800],
    gain: 180,
    difficulty: 3,
    altitude: 45,
    feature: '湘江两岸与橘子洲头，赛道穿越城市核心，桥梁与地下通道形成起伏，10 月气温舒适。',
    tags: ['湘江', '城市穿行']
  },
  {
    id: 'zz',
    name: '郑州马拉松',
    alias: '郑马',
    index: 'Z',
    city: '郑州',
    province: '河南',
    region: '华中',
    grade: 'A',
    types: ['full', 'half'],
    month: 10,
    since: 2018,
    start: '郑东新区',
    finish: '郑州奥体中心',
    startLL: [34.7700, 113.7300],
    finishLL: [34.7300, 113.5300],
    gain: 85,
    difficulty: 2,
    altitude: 100,
    feature: '郑东新区宽阔大道为主，路面平整、爬升小，10 月秋高气爽，是中原地区最容易出成绩的赛道。',
    tags: ['平坦', 'PB友好']
  },

  {
    id: 'yichang',
    name: '宜昌马拉松',
    alias: '宜马',
    index: 'Y',
    city: '宜昌',
    province: '湖北',
    region: '华中',
    grade: 'B',
    types: ['full', 'half'],
    month: 11,
    since: 2018,
    start: '宜昌市滨江公园',
    finish: '三峡游客中心',
    startLL: [30.6900, 111.2900],
    finishLL: [30.7100, 111.3000],
    gain: 50,
    difficulty: 1,
    altitude: 80,
    feature: '长江之畔、三峡门户，赛道沿滨江大道展开，江水与桥景相伴，11 月秋意正浓，爬升平缓，适合边跑边览峡江风光。',
    tags: ['长江', '风景']
  },
  {
    id: 'luoyang',
    name: '洛阳马拉松',
    alias: '洛马',
    index: 'L',
    city: '洛阳',
    province: '河南',
    region: '华中',
    grade: 'B',
    types: ['full', 'half'],
    month: 4,
    since: 2019,
    start: '洛阳体育中心',
    finish: '龙门石窟',
    startLL: [34.6300, 112.4500],
    finishLL: [34.5600, 112.4700],
    gain: 60,
    difficulty: 2,
    altitude: 150,
    feature: '四月牡丹花城，赛道串起体育中心与龙门石窟，既有城市干道也有文化地标，轻微起伏，是中原地区风景与人文兼具的赛事。',
    tags: ['牡丹', '人文']
  },
  {
    id: 'xiangyang',
    name: '襄阳马拉松',
    alias: '襄马',
    index: 'X',
    city: '襄阳',
    province: '湖北',
    region: '华中',
    grade: 'B',
    types: ['full', 'half'],
    month: 10,
    since: 2018,
    start: '襄阳体育馆',
    finish: '汉江边（唐城）',
    startLL: [32.0100, 112.1300],
    finishLL: [32.0200, 112.1500],
    gain: 40,
    difficulty: 1,
    altitude: 70,
    feature: '汉江穿城而过，赛道沿汉江大道与古城墙展开，路面平整、爬升小，10 月气候舒适，历史名城跑感十足。',
    tags: ['古城', '平坦']
  },
  // ============ 西南 ============
  {
    id: 'cq',
    name: '重庆马拉松',
    alias: '重马',
    index: 'C',
    city: '重庆',
    province: '重庆',
    region: '西南',
    grade: 'A',
    types: ['full', 'half'],
    month: 3,
    since: 2011,
    start: '南滨路',
    finish: '南滨路',
    startLL: [29.5450, 106.5800],
    finishLL: [29.5450, 106.5800],
    gain: 250,
    difficulty: 3,
    altitude: 250,
    feature: '南滨路沿长江往返，山城地形带来连续缓坡与折返，3 月气温约 18℃，湿度偏高。',
    tags: ['金标', '江畔', '起伏']
  },
  {
    id: 'cd',
    name: '成都马拉松',
    alias: '成马',
    index: 'C',
    city: '成都',
    province: '四川',
    region: '西南',
    grade: 'A',
    types: ['full', 'half'],
    month: 10,
    since: 2017,
    start: '天府广场',
    finish: '世纪城新会展',
    startLL: [30.6570, 104.0660],
    finishLL: [30.5700, 104.0600],
    gain: 100,
    difficulty: 2,
    altitude: 500,
    feature: '天府大道直线贯穿城市中轴，路面极宽、爬升小。海拔约 500 米，对成绩影响很小，10 月气候温和。',
    tags: ['金标', '中轴大道', 'PB友好']
  },
  {
    id: 'gy',
    name: '贵阳马拉松',
    alias: '贵马',
    index: 'G',
    city: '贵阳',
    province: '贵州',
    region: '西南',
    grade: 'A',
    types: ['full', 'half'],
    month: 6,
    since: 2014,
    start: '观山湖公园',
    finish: '观山湖公园',
    startLL: [26.6200, 106.6300],
    finishLL: [26.6200, 106.6300],
    gain: 220,
    difficulty: 4,
    altitude: 1100,
    feature: '「爽爽的贵阳」，夏季凉爽是最大优势，但海拔约 1100 米、坡道多，6 月午后紫外线强。',
    tags: ['避暑', '亚高原', '坡多']
  },
  {
    id: 'km',
    name: '昆明高原半程马拉松',
    alias: '昆马',
    index: 'K',
    city: '昆明',
    province: '云南',
    region: '西南',
    grade: 'B',
    types: ['half'],
    month: 11,
    since: 2016,
    start: '滇池国际会展中心',
    finish: '滇池国际会展中心',
    startLL: [24.9600, 102.6800],
    finishLL: [24.9600, 102.6800],
    gain: 100,
    difficulty: 4,
    altitude: 1890,
    feature: '海拔近 1900 米的高原半马，初到者普遍配速慢 20–40 秒/公里。滇池边风景好，11 月气温适宜、日照强。',
    tags: ['高原', '滇池']
  },
  {
    id: 'xc',
    name: '西昌邛海湿地马拉松',
    alias: '西马',
    index: 'X',
    city: '西昌',
    province: '四川',
    region: '西南',
    grade: 'B',
    types: ['full', 'half'],
    month: 11,
    since: 2014,
    start: '邛海湿地公园',
    finish: '邛海湿地公园',
    startLL: [27.8600, 102.2800],
    finishLL: [27.8600, 102.2800],
    gain: 120,
    difficulty: 3,
    altitude: 1510,
    feature: '环邛海一圈，湖景开阔、路面平整，海拔约 1500 米，11 月阳光充足、早晚温差大。',
    tags: ['湖景', '亚高原']
  },

  // ============ 西北 / 东北 ============
  {
    id: 'lz',
    name: '兰州马拉松',
    alias: '兰马',
    index: 'L',
    city: '兰州',
    province: '甘肃',
    region: '西北',
    grade: 'A',
    types: ['full', 'half'],
    month: 5,
    since: 2011,
    start: '甘肃国际会展中心',
    finish: '甘肃国际会展中心',
    startLL: [36.0700, 103.8500],
    finishLL: [36.0700, 103.8500],
    gain: 160,
    difficulty: 4,
    altitude: 1520,
    feature: '黄河风情线两岸往返，沿途观众热情全国闻名。海拔 1520 米 + 5 月升温，是难度被低估的赛事。',
    tags: ['金标', '黄河', '亚高原']
  },
  {
    id: 'yc',
    name: '银川马拉松',
    alias: '银马',
    index: 'Y',
    city: '银川',
    province: '宁夏',
    region: '西北',
    grade: 'B',
    types: ['full', 'half'],
    month: 5,
    since: 2017,
    start: '人民广场',
    finish: '银川花博园',
    startLL: [38.4900, 106.2300],
    finishLL: [38.4900, 106.1700],
    gain: 60,
    difficulty: 2,
    altitude: 1110,
    feature: '「塞上江南」，赛道平直、车少人稀。海拔 1100 米，5 月干燥少雨，注意补水和防晒。',
    tags: ['平坦', '干燥']
  },
  {
    id: 'xa',
    name: '西安马拉松',
    alias: '西马（西安）',
    index: 'X',
    city: '西安',
    province: '陕西',
    region: '西北',
    grade: 'A',
    types: ['full', 'half'],
    month: 10,
    since: 2017,
    start: '永宁门',
    finish: '大明宫国家遗址公园',
    startLL: [34.2600, 108.9470],
    finishLL: [34.3000, 108.9600],
    gain: 130,
    difficulty: 2,
    altitude: 400,
    feature: '从城墙南门起跑，穿过钟楼、大雁塔、曲江，终点大明宫。城市道路平整，10 月气候干爽。',
    tags: ['金标', '古城', 'PB友好']
  },
  {
    id: 'dh',
    name: '敦煌双遗马拉松',
    alias: '敦煌马',
    index: 'D',
    city: '敦煌',
    province: '甘肃',
    region: '西北',
    grade: 'B',
    types: ['full', 'half'],
    month: 9,
    since: 2016,
    start: '鸣沙山月牙泉',
    finish: '莫高窟',
    startLL: [40.0900, 94.6600],
    gain: 110,
    difficulty: 4,
    altitude: 1140,
    feature: '从鸣沙山跑向莫高窟，戈壁公路，风景独一无二。极度干燥、日照强、补给点间距大，属于体验型赛事。',
    tags: ['戈壁', '风景', '干燥']
  },
  {
    id: 'yl',
    name: '杨凌农科城马拉松',
    alias: '杨马',
    index: 'Y',
    city: '杨凌',
    province: '陕西',
    region: '西北',
    grade: 'A',
    types: ['full', 'half'],
    month: 4,
    since: 2015,
    start: '杨凌农展广场',
    finish: '杨凌农展广场',
    // 神果路与产业路交叉口（腾讯地图 34.262954 / 108.10035）
    startLL: [34.2630, 108.1004],
    finishLL: [34.2630, 108.1004],
    gain: 70,
    difficulty: 2,
    altitude: 500,
    feature: '陕西第一场田协 A 类马拉松，4 月的关中平原，赛道穿过西北农林科技大学南校区与现代农业示范园区，路面平整、三级台地落差不到 100 米。半马终点在西农大南校区田径场，全马绕城一周回到农展广场。',
    tags: ['平坦', 'PB友好', '校园赛道']
  },
  {
    id: 'zy',
    name: '张掖临泽马拉松',
    alias: '临泽马',
    index: 'Z',
    city: '张掖',
    province: '甘肃',
    region: '西北',
    grade: '',
    types: ['full', 'half'],
    month: 6,
    since: 2016,
    start: '七彩镇广场',
    finish: '七彩镇广场',
    // 丹霞景区北入口七彩镇，紧邻景区北门（38.972267 / 100.064895）
    startLL: [38.9759, 100.0646],
    finishLL: [38.9759, 100.0646],
    gain: 300,
    difficulty: 3,
    altitude: 1480,
    feature: '沿七彩丹霞景区北缘跑，穿丹霞景观大道、康养谷健身步道与滨河南路。赛道最高 1781 米、最低 1482 米，整体缓坡，前段缓慢上升到后半程回落。6 月底日照强、部分路段补给间距大，注意补水防晒。',
    tags: ['丹霞', '风景', '缓坡']
  },
  {
    id: 'qh',
    name: '大美青海高原马拉松',
    alias: '青海高原马',
    index: 'D',
    city: '西宁',
    province: '青海',
    region: '西北',
    grade: '',
    types: ['full', 'half'],
    month: 9,
    since: 2025,
    start: '青海体育中心',
    finish: '青海体育中心',
    // 西宁市城西区五四西街 88 号（36.650451 / 101.699314）
    startLL: [36.6505, 101.6993],
    finishLL: [36.6505, 101.6993],
    gain: 220,
    difficulty: 5,
    altitude: 2260,
    feature: '全国海拔最高的省会全程马拉松，起终点都在青海体育中心，赛道沿湟水河串起唐道 637、莫家街、人民公园、湟水国家湿地公园。海拔 2260 米、含氧量只有平原的七成左右，前 10 公里务必压住配速；9 月白天 20℃ 上下，是国内最舒服的避暑赛道之一。',
    tags: ['高原', '避暑', '硬核']
  },
  {
    id: 'wlmq',
    name: '乌鲁木齐马拉松',
    alias: '乌马',
    index: 'W',
    city: '乌鲁木齐',
    province: '新疆',
    region: '西北',
    grade: '',
    types: ['full', 'half'],
    month: 9,
    since: 2023,
    start: '新疆冬季运动管理中心',
    finish: '新疆冬季运动管理中心',
    // 乌鲁木齐县水西沟镇，南山度假区（43.490451 / 87.453263）
    startLL: [43.4905, 87.4533],
    finishLL: [43.4905, 87.4533],
    gain: 380,
    difficulty: 4,
    altitude: 1650,
    feature: '起点在南山的新疆冬季运动管理中心，沿望峰南路往天山大峡谷游客中心折返，再原路回到起点。海拔 1650 米、连续起伏，是国内少有的亚高原城市马；9 月早晚温差大、紫外线强，中午升温快。冬季另有一场冰雪半马，就在同一条山谷里跑。',
    tags: ['亚高原', '南山', '起伏']
  },
  {
    id: 'xh',
    name: '夏河甘加秘境高原半程马拉松',
    alias: '夏河马',
    index: 'X',
    city: '夏河',
    province: '甘肃',
    region: '西北',
    grade: 'C',
    types: ['half'],
    month: 7,
    since: 2019,
    start: '甘加秘境景区游客服务中心',
    finish: '甘加秘境景区游客服务中心西 700 米',
    // 甘加镇甘加秘境景区，八角古城旁（35.3977 / 102.5757）；终点为服务中心向西约 700 米
    startLL: [35.3977, 102.5757],
    finishLL: [35.3977, 102.5680],
    gain: 360,
    difficulty: 5,
    altitude: 3000,
    feature: '甘加秘境景区环线，起终点都在游客服务中心一带，途经千年八角古城、白石崖寺与甘加镇。官方赛道图标注最高 3233 米、最低 2873 米，落差 360 米，平均海拔约 3000 米，前半程缓爬升、后半程下行。7 月草原只有 10–24℃，是国内少有的 3000 米级高原半马，建议提前 1–2 天到夏河适应海拔。',
    tags: ['高原', '藏地', '风景']
  },
  {
    id: 'sy',
    name: '沈阳马拉松',
    alias: '沈马',
    index: 'S',
    city: '沈阳',
    province: '辽宁',
    region: '东北',
    grade: 'A',
    types: ['full', 'half'],
    month: 9,
    since: 2015,
    start: '沈阳奥体中心',
    finish: '沈阳奥体中心',
    startLL: [41.7400, 123.4600],
    finishLL: [41.7400, 123.4600],
    gain: 75,
    difficulty: 2,
    altitude: 50,
    feature: '浑河两岸，路面宽阔平整，9 月气温约 20℃，是国内东北地区最成熟的赛道。',
    tags: ['平坦', 'PB友好']
  },
  {
    id: 'dl',
    name: '大连马拉松',
    alias: '大马',
    index: 'D',
    city: '大连',
    province: '辽宁',
    region: '东北',
    grade: 'A',
    types: ['full', 'half'],
    month: 4,
    since: 1987,
    start: '星海广场',
    finish: '星海广场',
    startLL: [38.8800, 121.5900],
    finishLL: [38.8800, 121.5900],
    gain: 400,
    difficulty: 5,
    altitude: 30,
    feature: '滨海路赛道，海景极美但连续长坡，累计爬升可达 400 米，是国内公认最难的赛道之一。想 PB 请绕行，想体验请一定来。',
    tags: ['滨海', '硬核', '坡多', '风景']
  },
  {
    id: 'cc',
    name: '长春净月潭马拉松',
    alias: '长马（长春）',
    index: 'C',
    city: '长春',
    province: '吉林',
    region: '东北',
    grade: 'C',
    types: ['full', 'half'],
    month: 5,
    since: 2015,
    start: '净月潭',
    finish: '净月潭',
    startLL: [43.7900, 125.4500],
    finishLL: [43.7900, 125.4500],
    gain: 250,
    difficulty: 4,
    altitude: 250,
    feature: '森林公园环潭赛道，林间空气极好，但有连续起伏与长坡，5 月早晚温差大。',
    tags: ['森林', '坡多']
  },
  {
    id: 'heb',
    name: '哈尔滨马拉松',
    alias: '哈马',
    index: 'H',
    city: '哈尔滨',
    province: '黑龙江',
    region: '东北',
    grade: 'A',
    types: ['full', 'half'],
    month: 8,
    since: 2016,
    start: '中央大街',
    finish: '太阳岛',
    startLL: [45.7700, 126.6200],
    finishLL: [45.7900, 126.5900],
    gain: 90,
    difficulty: 2,
    altitude: 150,
    feature: '中央大街、松花江、太阳岛一线，8 月是国内少有的凉爽赛事，路面平坦，适合夏季出成绩。',
    tags: ['凉爽', 'PB友好', '俄式风情']
  },
  {
    id: 'jilin',
    name: '吉林市马拉松',
    alias: '吉马',
    index: 'J',
    city: '吉林市',
    province: '吉林',
    region: '东北',
    grade: 'B',
    types: ['full', 'half'],
    month: 5,
    since: 2016,
    start: '吉林市人民广场',
    finish: '世纪广场',
    startLL: [43.8400, 126.5500],
    finishLL: [43.8300, 126.5600],
    gain: 30,
    difficulty: 1,
    altitude: 190,
    feature: '松花江畔、雾凇之都，5 月江风清凉，赛道沿松花江与临江门大桥展开，路面平坦，是东北夏季少有的清爽赛事。',
    tags: ['松花江', '夏季']
  },
  {
    id: 'mdj',
    name: '牡丹江马拉松',
    alias: '牡马',
    index: 'M',
    city: '牡丹江',
    province: '黑龙江',
    region: '东北',
    grade: 'B',
    types: ['full', 'half'],
    month: 9,
    since: 2018,
    start: '牡丹江体育场',
    finish: '牡丹广场',
    startLL: [44.5700, 129.6100],
    finishLL: [44.5700, 129.6000],
    gain: 30,
    difficulty: 1,
    altitude: 240,
    feature: '镜泊湖畔的北国江城，9 月秋色渐浓，赛道以城市主干道为主，爬升平缓，气温凉爽宜人。',
    tags: ['北国', '秋季']
  },
  {
    id: 'dq',
    name: '大庆马拉松',
    alias: '庆马',
    index: 'D',
    city: '大庆',
    province: '黑龙江',
    region: '东北',
    grade: 'B',
    types: ['full', 'half'],
    month: 9,
    since: 2019,
    start: '大庆市体育馆',
    finish: '铁人广场',
    startLL: [46.5900, 125.1000],
    finishLL: [46.6000, 125.1100],
    gain: 20,
    difficulty: 1,
    altitude: 150,
    feature: '石油之城，赛道以城市环路和湿地景观为主，地势极平、爬升很小，9 月天高云淡，是东北典型的快速平原赛道。',
    tags: ['平原', 'PB友好']
  },
  {
    id: 'hs',
    name: '衡水湖马拉松',
    alias: '衡马',
    index: 'H',
    city: '衡水',
    province: '河北',
    region: '华北',
    grade: 'A',
    types: ['full', 'half'],
    month: 9,
    since: 2012,
    start: '衡水湖马拉松广场',
    finish: '衡水湖马拉松广场',
    startLL: [37.6300, 115.6800],
    finishLL: [37.6300, 115.6800],
    gain: 30,
    difficulty: 1,
    altitude: 25,
    feature: '环湖平原赛道，累计爬升仅 30 米左右，是中国最平坦的马拉松之一。9 月气温适宜，长期作为国内专业队的达标赛场地。',
    tags: ['超平坦', 'PB圣地', '达标赛']
  },
  {
    id: 'dy',
    name: '黄河口（东营）马拉松',
    alias: '东马',
    index: 'D',
    city: '东营',
    province: '山东',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 10,
    since: 2008,
    start: '新世纪广场',
    finish: '新世纪广场',
    startLL: [37.4400, 118.6700],
    finishLL: [37.4400, 118.6700],
    gain: 40,
    difficulty: 1,
    altitude: 8,
    feature: '黄河入海口平原，赛道几乎没有爬升，10 月凉爽少雨，是公认的北方快速赛道。',
    tags: ['平坦', 'PB友好']
  },

  // ============ 海外大满贯 ============
  {
    id: 'berlin',
    name: '柏林马拉松',
    alias: '柏林马',
    index: 'B',
    city: '柏林',
    province: '德国',
    region: '海外',
    types: ['full'],
    month: 9,
    since: 1974,
    start: '蒂尔加滕公园',
    finish: '勃兰登堡门',
    startLL: [52.5145, 13.3501],
    finishLL: [52.5163, 13.3777],
    gain: 25,
    difficulty: 1,
    altitude: 35,
    feature: '世界纪录赛道，累计爬升约 25 米，几乎全程直线平路。9 月末气温 12–18℃，是全世界跑者心中的「最快赛道」。',
    tags: ['大满贯', '世界纪录', 'PB圣地']
  },
  {
    id: 'chicago',
    name: '芝加哥马拉松',
    alias: '芝马',
    index: 'C',
    city: '芝加哥',
    province: '美国',
    region: '海外',
    types: ['full'],
    month: 10,
    since: 1977,
    start: '格兰特公园',
    finish: '格兰特公园',
    startLL: [41.8756, -87.6244],
    finishLL: [41.8756, -87.6244],
    gain: 30,
    difficulty: 1,
    altitude: 180,
    feature: '城市环线，世界最平坦的赛道之一，10 月气温理想。赛道氛围极佳，观众几乎连续不断。',
    tags: ['大满贯', '超平坦', 'PB圣地']
  },
  {
    id: 'boston',
    name: '波士顿马拉松',
    alias: '波马',
    index: 'B',
    city: '波士顿',
    province: '美国',
    region: '海外',
    types: ['full'],
    month: 4,
    since: 1897,
    start: '霍普金顿',
    finish: '博伊尔斯顿街',
    startLL: [42.2135, -71.5226],
    finishLL: [42.3496, -71.0787],
    gain: 250,
    difficulty: 4,
    altitude: 40,
    feature: '世界最古老的年度马拉松，需要达标成绩才能报名。前 16 公里净下降，但 25–34 公里的牛顿四连坡（Heartbreak Hill）是著名的「碎心坡」。',
    tags: ['大满贯', '波士顿资格', '硬核']
  },
  {
    id: 'nyc',
    name: '纽约马拉松',
    alias: '纽马',
    index: 'N',
    city: '纽约',
    province: '美国',
    region: '海外',
    types: ['full'],
    month: 11,
    since: 1970,
    start: '韦拉扎诺海峡大桥',
    finish: '中央公园',
    startLL: [40.6060, -74.0450],
    finishLL: [40.7720, -73.9740],
    gain: 300,
    difficulty: 5,
    altitude: 20,
    feature: '穿越五个行政区，跨五座大桥，桥面长坡与桥头风是最大难点。11 月气温低，是「难度最高的大满贯」。',
    tags: ['大满贯', '五桥', '硬核']
  },
  {
    id: 'london',
    name: '伦敦马拉松',
    alias: '伦马',
    index: 'L',
    city: '伦敦',
    province: '英国',
    region: '海外',
    types: ['full'],
    month: 4,
    since: 1981,
    start: '格林威治',
    finish: '圣詹姆斯公园',
    startLL: [51.4826, -0.0077],
    finishLL: [51.5033, -0.1350],
    gain: 120,
    difficulty: 3,
    altitude: 20,
    feature: '从格林威治出发向东再折向西，跨过塔桥。赛道整体平缓，但 30 公里后有轻微起伏，4 月天气多变。',
    tags: ['大满贯', '慈善名额']
  },
  {
    id: 'tokyo',
    name: '东京马拉松',
    alias: '东马',
    index: 'D',
    city: '东京',
    province: '日本',
    region: '海外',
    types: ['full'],
    month: 3,
    since: 2007,
    start: '东京都厅',
    finish: '东京站',
    startLL: [35.6896, 139.6917],
    finishLL: [35.6812, 139.7671],
    gain: 60,
    difficulty: 2,
    altitude: 40,
    feature: '亚洲唯一大满贯，赛道平坦快速，3 月气温约 10℃。组织与观众服务被誉为世界顶级，中签率极低。',
    tags: ['大满贯', 'PB友好', '服务顶级']
  },

  // ============ 越野赛 ============
  // 越野的距离和爬升每年都在变，types 只是标记「这是越野」，
  // 实际距离请在录入页填写（50K / 100K / 168K…），PB 会按距离档位分开算。
  {
    id: 'utnh',
    name: '宁海越野挑战赛',
    alias: '宁海越野',
    index: 'N',
    city: '宁波',
    province: '浙江',
    region: '华东',
    types: ['trail'],
    month: 11,
    since: 2014,
    start: '宁海县跃龙街道',
    finish: '宁海县岔路镇',
    startLL: [29.2880, 121.4320],
    finishLL: [29.2270, 121.3260],
    gain: 3200,
    difficulty: 4,
    altitude: 120,
    feature: '江南丘陵茶山与技术性土路混合，雨天泥泞打滑是最大变数。50 公里组爬升约 3000 米，是国内 ITRA 积分赛事里组织口碑最好的一场。',
    tags: ['越野', 'ITRA', '江南茶山']
  },
  {
    id: 'tnf100bj',
    name: 'TNF100 北京国际越野挑战赛',
    alias: 'TNF100 北京',
    index: 'T',
    city: '北京',
    province: '北京',
    region: '华北',
    types: ['trail'],
    month: 5,
    since: 2009,
    start: '昌平区十三陵水库',
    finish: '居庸关长城',
    startLL: [40.2480, 116.2360],
    finishLL: [40.2880, 116.0690],
    gain: 3000,
    difficulty: 4,
    altitude: 300,
    feature: '国内最早的百公里越野之一。前半程沿十三陵水库与蟒山脊线，后半程连续上下坡接居庸关长城，夜跑段碎石多，头灯要够亮。',
    tags: ['越野', '百公里', '老牌']
  },
  {
    id: 'chongli168',
    name: '崇礼168超级越野赛',
    alias: '崇礼168',
    index: 'C',
    city: '张家口',
    province: '河北',
    region: '华北',
    types: ['trail'],
    month: 7,
    since: 2017,
    start: '崇礼区太舞滑雪小镇',
    finish: '崇礼区庆典广场',
    startLL: [40.9720, 115.4310],
    finishLL: [40.9760, 115.2820],
    gain: 5500,
    difficulty: 5,
    altitude: 1500,
    feature: '冬奥赛区山脊上的大爬升赛道，草甸、风车道与碎石路交替。168 公里组爬升过万，7 月午后雷阵雨频繁，是华北最硬的一场。',
    tags: ['越野', '168K', '高海拔爬升']
  },
  {
    id: 'hk100',
    name: '香港100越野赛',
    alias: 'HK100',
    index: 'H',
    city: '香港',
    province: '香港',
    region: '华南',
    types: ['trail'],
    month: 1,
    since: 2011,
    start: '西贡北潭涌',
    finish: '荃湾大帽山扶轮公园',
    startLL: [22.3930, 114.3280],
    finishLL: [22.4060, 114.1240],
    gain: 4500,
    difficulty: 5,
    altitude: 950,
    feature: '麦理浩径全程，100 公里爬升 4500 米。前 50 公里海景沙滩极美但台阶密集，后 50 公里四座大山连轴，1 月湿冷海风是隐藏难点。',
    tags: ['越野', '麦理浩径', '百公里']
  },
  {
    id: 'jn100',
    name: '江南100越野赛',
    alias: '江南100',
    index: 'J',
    city: '杭州',
    province: '浙江',
    region: '华东',
    types: ['trail'],
    month: 3,
    since: 2016,
    start: '临安区天目山',
    finish: '临安区青山湖',
    startLL: [30.3400, 119.4300],
    finishLL: [30.2450, 119.7250],
    gain: 4000,
    difficulty: 4,
    altitude: 300,
    feature: '天目山竹林与山脊防火道为主，3 月雨后湿滑，竹根和青石板是主要技术点。100 公里组爬升约 4000 米，关门时间相对宽松。',
    tags: ['越野', '竹林', '百公里']
  },
  {
    id: 'czts',
    name: '柴古唐斯括苍越野赛',
    alias: '柴古唐斯',
    index: 'C',
    city: '台州',
    province: '浙江',
    region: '华东',
    types: ['trail'],
    month: 10,
    since: 2015,
    start: '临海市古城墙',
    finish: '临海市括苍山',
    startLL: [28.8580, 121.1450],
    finishLL: [28.8080, 120.9250],
    gain: 5000,
    difficulty: 5,
    altitude: 200,
    feature: '从临海古城墙起步一路爬向括苍山风车阵，115 公里组爬升 6500 米。以「虐」著称，长陡坡连续不断，是国内完赛率偏低的硬赛道。',
    tags: ['越野', '硬核', '115K']
  },
  {
    id: 'mg100',
    name: '莫干山越野赛',
    alias: '莫干山',
    index: 'M',
    city: '湖州',
    province: '浙江',
    region: '华东',
    types: ['trail'],
    month: 10,
    since: 2018,
    start: '德清县莫干山镇',
    finish: '德清县莫干山风景区',
    startLL: [30.6100, 119.8680],
    finishLL: [30.6000, 119.8830],
    gain: 3500,
    difficulty: 3,
    altitude: 400,
    feature: '竹海与民国老别墅间的中等难度赛道，路况以土路和村落石阶为主，爬升分散。10 月气温舒适，适合第一次挑战 50 公里。',
    tags: ['越野', '入门友好', '竹海']
  },
  {
    id: 'sgn',
    name: '环四姑娘山超级越野跑',
    alias: '四姑娘山',
    index: 'S',
    city: '阿坝',
    province: '四川',
    region: '西南',
    types: ['trail'],
    month: 11,
    since: 2014,
    start: '小金县四姑娘山镇',
    finish: '小金县长坪村',
    startLL: [31.0790, 102.9020],
    finishLL: [31.0500, 102.8800],
    gain: 6500,
    difficulty: 5,
    altitude: 3200,
    feature: '全程在 3200—4600 米之间，高反是第一道门槛。雪线、碎石坡与高山草甸交替，11 月夜间可到零下十度，装备要求接近阿尔卑斯标准。',
    tags: ['越野', '高海拔', '雪山']
  },
  {
    id: 'dalian100',
    name: '大连100越野赛',
    alias: '大连100',
    index: 'D',
    city: '大连',
    province: '辽宁',
    region: '东北',
    types: ['trail'],
    month: 9,
    since: 2013,
    start: '金石滩黄金海岸',
    finish: '金石滩黄金海岸',
    startLL: [39.0720, 122.0110],
    finishLL: [39.0720, 122.0110],
    gain: 2800,
    difficulty: 3,
    altitude: 60,
    feature: '环金石滩海岸线与丘陵，爬升在百公里赛事里算温和，主要难点是海边礁石段和 9 月的日晒。适合做首个百公里。',
    tags: ['越野', '百公里', '海岸线']
  },
  {
    id: 'wulong',
    name: '武隆喀斯特越野赛',
    alias: '武隆越野',
    index: 'W',
    city: '重庆',
    province: '重庆',
    region: '西南',
    types: ['trail'],
    month: 10,
    since: 2017,
    start: '武隆区仙女山镇',
    finish: '武隆区天生三桥',
    startLL: [29.4650, 107.7400],
    finishLL: [29.4480, 107.7920],
    gain: 3800,
    difficulty: 4,
    altitude: 1200,
    feature: '天坑、地缝与喀斯特石林间的技术型赛道，湿滑石阶和垂直爬升多。10 月雾大，能见度低时要靠路标判断方向。',
    tags: ['越野', '喀斯特', '技术型']
  }
];

// 按 id 建索引，方便 O(1) 查找
const RACE_MAP = {};
RACES.forEach(r => { RACE_MAP[r.id] = r; });

// 项目类型字典
// trail（越野）的距离不固定，录入时自己填，PB 按距离档位分开算
const TYPES = [
  { key: 'full',  label: '全程马拉松', short: '全马', distance: 42.195 },
  { key: 'half',  label: '半程马拉松', short: '半马', distance: 21.0975 },
  { key: '10k',   label: '10 公里',    short: '10K',  distance: 10 },
  { key: 'ultra', label: '超级马拉松', short: '超马', distance: 50 },
  { key: 'trail', label: '越野赛',     short: '越野', distance: 50, customDistance: true },
  { key: 'other', label: '其他距离',   short: '其他', distance: 0, customDistance: true }
];

const TYPE_MAP = {};
TYPES.forEach(t => { TYPE_MAP[t.key] = t; });

// 地区顺序（用于赛事库分组展示）
const REGIONS = ['华北', '华东', '华南', '华中', '西南', '西北', '东北', '海外'];

/**
 * 比赛类别（中国田协路跑赛事认证等级）
 * 展示用：key 对应赛事对象的 grade 字段
 */
const GRADES = [
  {
    key: 'A',
    label: 'A 类',
    full: '中国田协 A 类认证',
    desc: '赛道丈量、计时、裁判与补给配置要求最高，通常是世界田联标牌赛事和一线城市马'
  },
  {
    key: 'B',
    label: 'B 类',
    full: '中国田协 B 类认证',
    desc: '中型赛事，多为省会 / 地级市主办，规格次之'
  },
  {
    key: 'C',
    label: 'C 类',
    full: '中国田协 C 类认证',
    desc: '小型、地方性赛事，认证门槛最低'
  }
];

const GRADE_MAP = {};
GRADES.forEach(function (g) {
  GRADE_MAP[g.key] = g;
});

/** 取等级展示文案：'A' -> 'A 类'；没有等级返回 '' */
function gradeLabel(key) {
  const g = GRADE_MAP[key];
  return g ? g.label : '';
}

/**
 * ============================================================
 *  起终点历史版本
 * ------------------------------------------------------------
 *  很多赛事每隔几年就会调整起终点。这里按「起始年份」倒序记录，
 *  录入时用 resolveRoute(赛事id, 比赛年份) 取该年份实际生效的路线。
 *
 *  字段：
 *    from      该路线开始生效的年份（含）
 *    start     起点名称
 *    finish    终点名称
 *    startLL   起点坐标 [纬度, 经度]
 *    finishLL  终点坐标 [纬度, 经度]
 *    note      变化说明（会显示在录入页）
 *
 *  未列在此处的赛事 = 起终点多年未变，直接用赛事本身的字段。
 *  数据核对时间：2026-10
 * ============================================================
 */
const ROUTE_HISTORY = {
  // 北京马拉松：2023 年起改走西三环—学院路—奥林西路，终点回到奥体中心区景观大道
  bj: [
    {
      from: 2023,
      start: '天安门广场', finish: '奥林匹克中心区景观大道',
      startLL: [39.9087, 116.3975], finishLL: [40.0009, 116.3875],
      note: '2023 年起改走西三环—学院路—奥林西路，30 公里后进入奥森，终点在景观大道'
    },
    {
      from: 1981,
      start: '天安门广场', finish: '奥林匹克公园庆典广场',
      startLL: [39.9087, 116.3975], finishLL: [40.0053, 116.3926],
      note: '2019 年及以前的老路线，终点在庆典广场'
    }
  ],

  // 上海马拉松：2020 年因上海体育场改造改到徐汇滨江，2025 年回归上海体育场
  sh: [
    {
      from: 2025,
      start: '外滩金牛广场', finish: '上海体育场',
      startLL: [31.2401, 121.4905], finishLL: [31.1830, 121.4370],
      note: '回归经典赛道，终点重回上海体育场'
    },
    {
      from: 2020,
      start: '外滩金牛广场', finish: '徐汇滨江西岸艺术中心',
      startLL: [31.2401, 121.4905], finishLL: [31.1720, 121.4620],
      note: '体育场改造期间，终点临时设于徐汇滨江西岸艺术中心'
    },
    {
      from: 1996,
      start: '外滩金牛广场', finish: '上海体育场',
      startLL: [31.2401, 121.4905], finishLL: [31.1830, 121.4370],
      note: '经典路线'
    }
  ],

  // 广州马拉松：2024 年起起点由花城广场改为天河体育中心
  gz: [
    {
      from: 2024,
      start: '天河体育中心南广场', finish: '海心沙亚运公园',
      startLL: [23.1405, 113.3245], finishLL: [23.1066, 113.3240],
      note: '起点迁至天河体育中心，沿「一江两岸」跑向海心沙'
    },
    {
      from: 2012,
      start: '花城广场', finish: '海心沙亚运公园',
      startLL: [23.1195, 113.3245], finishLL: [23.1066, 113.3240],
      note: '老路线，花城广场起跑'
    }
  ],

  // 无锡马拉松：2023 年起终点由无锡体育中心改为太湖国际博览中心
  wx: [
    {
      from: 2023,
      start: '太湖大道隐秀路路口', finish: '无锡太湖国际博览中心',
      startLL: [31.5385, 120.2540], finishLL: [31.4600, 120.3390],
      note: '全马终点改为太湖国际博览中心；半马终点为江南大学体育中心'
    },
    {
      from: 2014,
      start: '太湖大道', finish: '无锡体育中心',
      startLL: [31.5385, 120.2540], finishLL: [31.5680, 120.2900],
      note: '老路线，终点在无锡体育中心'
    }
  ],

  // 杭州马拉松：2019 年起终点由黄龙体育中心改为奥体中心体育场（大莲花）
  hz: [
    {
      from: 2019,
      start: '黄龙体育中心', finish: '杭州奥体中心体育场',
      startLL: [30.2650, 120.1290], finishLL: [30.2280, 120.2270],
      note: '终点为大莲花；半马终点市民广场。2026 年跨江改走彭埠大桥'
    },
    {
      from: 1987,
      start: '黄龙体育中心', finish: '黄龙体育中心',
      startLL: [30.2650, 120.1290], finishLL: [30.2650, 120.1290],
      note: '老路线，回到黄龙体育中心'
    }
  ],

  // 深圳马拉松：2023 年起终点由深圳湾体育中心改为宝安海滨广场
  sz: [
    {
      from: 2023,
      start: '深圳市民中心', finish: '宝安海滨广场',
      startLL: [22.5455, 114.0545], finishLL: [22.5560, 113.8790],
      note: '沿深南大道一路向西，终点设在宝安海滨广场'
    },
    {
      from: 2013,
      start: '深圳市民中心', finish: '深圳湾体育中心',
      startLL: [22.5455, 114.0545], finishLL: [22.5180, 113.9450],
      note: '老路线，终点在深圳湾体育中心'
    }
  ],

  // 武汉马拉松：2026 年全马终点首次改到青山江滩
  wh: [
    {
      from: 2026,
      start: '沿江大道三阳路口', finish: '青山江滩',
      startLL: [30.6020, 114.3080], finishLL: [30.6280, 114.4160],
      note: '全马终点首次落户青山江滩，首次串起武汉全部中心城区；半马终点省图书馆'
    },
    {
      from: 2016,
      start: '汉口江滩', finish: '武汉体育中心',
      startLL: [30.6020, 114.3080], finishLL: [30.5020, 114.1660],
      note: '老路线，终点在武汉体育中心'
    }
  ],

  // 张掖临泽马拉松：2026 年起起终点整体搬到丹霞景区北门的七彩镇广场
  zy: [
    {
      from: 2026,
      start: '七彩镇广场', finish: '七彩镇广场',
      startLL: [38.9759, 100.0646], finishLL: [38.9759, 100.0646],
      note: '2026 年起主场搬到七彩镇广场（丹霞景区北门），半马终点也回到了七彩镇'
    },
    {
      from: 2016,
      start: '丹霞广场', finish: '丹霞广场',
      startLL: [39.1520, 100.1640], finishLL: [39.1520, 100.1640],
      note: '早年在临泽县城的丹霞广场起跑，半马终点在丹霞口文旅小镇'
    }
  ]
};

/**
 * 取某场赛事在某一年实际使用的起终点
 * @param {string} raceId 赛事 id
 * @param {number} year   比赛年份
 * @returns {{start,finish,startLL,finishLL,note,from,hasHistory,isLatest}}
 */
function resolveRoute(raceId, year) {
  const race = RACE_MAP[raceId];
  const versions = ROUTE_HISTORY[raceId];
  const now = new Date().getFullYear();
  const y = Number(year) || now;

  if (!race) {
    return { start: '', finish: '', startLL: null, finishLL: null, note: '', from: y, hasHistory: false, isLatest: true };
  }

  if (!versions || !versions.length) {
    return {
      start: race.start, finish: race.finish,
      startLL: race.startLL, finishLL: race.finishLL,
      note: '', from: 0, hasHistory: false, isLatest: true
    };
  }

  // 版本按 from 倒序：找第一个 from <= y 的
  let hit = null;
  for (let i = 0; i < versions.length; i++) {
    if (versions[i].from <= y) { hit = versions[i]; break; }
  }
  // 比最早版本还早，就用最早版本并标注
  let tooEarly = false;
  if (!hit) {
    hit = versions[versions.length - 1];
    tooEarly = true;
  }

  return {
    start: hit.start,
    finish: hit.finish,
    startLL: hit.startLL,
    finishLL: hit.finishLL,
    note: hit.note || '',
    from: hit.from,
    hasHistory: true,
    isLatest: hit.from === versions[0].from,
    tooEarly: tooEarly
  };
}

/** 内置赛事库版本（云端下发的版本更高时会覆盖它） */
const BUILTIN_VERSION = '2026.18';
const BUILTIN_UPDATED = '2026-11-18';

/** 当前生效的赛事库元信息：source = builtin（内置）/ cache（本地缓存）/ cloud（云端） */
const libraryMeta = {
  version: BUILTIN_VERSION,
  updated: BUILTIN_UPDATED,
  source: 'builtin'
};

/** 兼容旧引用 */
const RACES_VERSION = BUILTIN_VERSION;
const RACES_UPDATED = BUILTIN_UPDATED;

/** 取当前生效赛事库的元信息 */
function getMeta() {
  return {
    version: libraryMeta.version,
    updated: libraryMeta.updated,
    source: libraryMeta.source,
    count: RACES.length
  };
}

/** 版本号逐段按数字比较：'2026.11' > '2026.9' */
function compareVersion(a, b) {
  const pa = String(a === undefined || a === null ? '0' : a).split(/[.\-_]/);
  const pb = String(b === undefined || b === null ? '0' : b).split(/[.\-_]/);
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const x = parseInt(pa[i], 10) || 0;
    const y = parseInt(pb[i], 10) || 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

/**
 * 用下发的赛事库替换内置数据
 * ------------------------------------------------------------------
 * 关键：原地修改 RACES / RACE_MAP / ROUTE_HISTORY，不重新赋值。
 * 因为各页面在模块加载时就 require 了这些对象，只有原地改才能让它们
 * 立刻看到新数据，否则会出现「赛事库更新了但列表还是旧的」。
 *
 * @param {{version,updated,races,routeHistory,source}} payload
 * @returns {boolean} 是否替换成功
 */
function replaceLibrary(payload) {
  if (!payload || !Array.isArray(payload.races) || !payload.races.length) return false;

  const nextRaces = [];
  const nextMap = {};
  payload.races.forEach(function (r) {
    if (!r || !r.id || !r.name) return;
    nextRaces.push(r);
    nextMap[r.id] = r;
  });
  if (!nextRaces.length) return false;

  RACES.length = 0;
  nextRaces.forEach(function (r) { RACES.push(r); });

  Object.keys(RACE_MAP).forEach(function (k) { delete RACE_MAP[k]; });
  Object.keys(nextMap).forEach(function (k) { RACE_MAP[k] = nextMap[k]; });

  const hist = payload.routeHistory || {};
  Object.keys(ROUTE_HISTORY).forEach(function (k) { delete ROUTE_HISTORY[k]; });
  Object.keys(hist).forEach(function (k) { ROUTE_HISTORY[k] = hist[k]; });

  libraryMeta.version = payload.version ? String(payload.version) : libraryMeta.version;
  libraryMeta.updated = payload.updated ? String(payload.updated) : libraryMeta.updated;
  libraryMeta.source = payload.source || 'cloud';
  return true;
}

module.exports = {
  RACES, RACE_MAP, ROUTE_HISTORY, resolveRoute,
  RACES_VERSION, RACES_UPDATED, getMeta, replaceLibrary, compareVersion,
  TYPES, TYPE_MAP, REGIONS,
  GRADES, GRADE_MAP, gradeLabel
};


});

defineModule('./races', function (module, exports, require) {
/**
 * 赛事库
 * ------------------------------------------------------------------
 * 选中赛事后，会自动带出：城市 / 起终点 / 累计爬升 / 赛道难度 / 赛道特点
 * 坐标用于「在地图上查看起终点」，格式 [纬度, 经度]
 *
 * grade = 比赛类别（中国田协路跑赛事认证等级）
 *   'A'  田协认证 A 类：赛道丈量、计时、裁判、医疗配置要求最严，
 *        多为世界田联标牌赛事与国内头部城市马
 *   'B'  田协认证 B 类：中型赛事，多为省会 / 地级市主办
 *   'C'  田协认证 C 类：小型、地方性赛事
 *   ''   不参与路跑认证（越野赛）或境外赛事
 *   说明：认证名单每年由中国田协公布并调整，这里按近两届名单整理，
 *   用于赛前判断赛事规格，具体以当年官方名单为准。
 *
 * 说明：赛道路线每年可能微调，爬升与描述为公开资料整理的参考值，
 * 你可以在「编辑记录」里手动改成本次实际数据。
 * ------------------------------------------------------------------
 */

const RACES = [
  // ============ 华北 ============
  {
    id: 'bj',
    name: '北京马拉松',
    alias: '北马',
    index: 'B',
    city: '北京',
    province: '北京',
    region: '华北',
    grade: 'A',
    types: ['full'],
    month: 11,
    since: 1981,
    start: '天安门广场',
    finish: '奥林匹克中心区景观大道',
    startLL: [39.9087, 116.3975],
    finishLL: [40.0009, 116.3875],
    gain: 95,
    difficulty: 2,
    altitude: 44,
    feature: '长安街直线开局，全程以城市干道与河堤为主。30 公里后进入奥森区域，有连续缓上坡，是全程最容易掉速的一段。秋季气温理想、观众密集，是国内公认容易出成绩的大赛。',
    tags: ['金标', 'PB友好', '老牌']
  },
  {
    id: 'bjhalf',
    name: '北京半程马拉松',
    alias: '北京半马',
    index: 'B',
    city: '北京',
    province: '北京',
    region: '华北',
    grade: 'A',
    types: ['half'],
    month: 4,
    since: 1956,
    start: '天安门广场',
    finish: '奥林匹克公园景观大道',
    startLL: [39.9087, 116.3975],
    finishLL: [40.0009, 116.3926],
    gain: 70,
    difficulty: 1,
    altitude: 44,
    feature: '与北马同起点的半程版本，长安街起步，后半程沿北四环与奥森外围，路面宽阔、几乎没有爬升，春季气温适宜。',
    tags: ['春季', 'PB友好']
  },
  {
    id: 'tj',
    name: '天津马拉松',
    alias: '天马',
    index: 'T',
    city: '天津',
    province: '天津',
    region: '华北',
    grade: 'A',
    types: ['full', 'half'],
    month: 10,
    since: 1981,
    start: '天津大礼堂',
    finish: '天津奥林匹克中心',
    startLL: [39.0901, 117.2098],
    finishLL: [39.0846, 117.1755],
    gain: 60,
    difficulty: 1,
    altitude: 5,
    feature: '海河两岸平路为主，桥面起伏不大，赛道整体海拔变化极小，是国内低调的快速赛道。',
    tags: ['平坦', 'PB友好']
  },
  {
    id: 'qhd',
    name: '秦皇岛马拉松',
    alias: '秦马',
    index: 'Q',
    city: '秦皇岛',
    province: '河北',
    region: '华北',
    grade: 'B',
    types: ['full', 'half'],
    month: 5,
    since: 2016,
    start: '奥体中心',
    finish: '奥体中心',
    startLL: [39.9353, 119.6006],
    finishLL: [39.9353, 119.6006],
    gain: 85,
    difficulty: 2,
    altitude: 10,
    feature: '沿海城市环形赛道，经过滨海大道与老龙头方向，海风是主要变量，顺风逆风段差异明显。',
    tags: ['滨海', '海风']
  },
  {
    id: 'ty',
    name: '太原马拉松',
    alias: '太马',
    index: 'T',
    city: '太原',
    province: '山西',
    region: '华北',
    grade: 'A',
    types: ['full', 'half'],
    month: 9,
    since: 2010,
    start: '长风商务区',
    finish: '长风商务区',
    startLL: [37.8203, 112.5262],
    finishLL: [37.8203, 112.5262],
    gain: 150,
    difficulty: 2,
    altitude: 800,
    feature: '汾河两岸往返，赛道平坦但海拔约 800 米，对平原跑者略有影响。9 月干燥凉爽，适合发挥。',
    tags: ['河畔', '亚高原']
  },
  {
    id: 'bt',
    name: '包头马拉松',
    alias: '包马',
    index: 'B',
    city: '包头',
    province: '内蒙古',
    region: '华北',
    grade: 'B',
    types: ['full', 'half'],
    month: 8,
    since: 2016,
    start: '赛汗塔拉城中草原',
    finish: '赛汗塔拉城中草原',
    startLL: [40.6572, 109.8402],
    finishLL: [40.6572, 109.8402],
    gain: 80,
    difficulty: 3,
    altitude: 1060,
    feature: '起点在城中草原，城市道路为主，6 月日照强、昼夜温差大，需注意补水与防晒。',
    tags: ['草原', '亚高原']
  },

  // ============ 华东 ============
  {
    id: 'sh',
    name: '上海马拉松',
    alias: '上马',
    index: 'S',
    city: '上海',
    province: '上海',
    region: '华东',
    grade: 'A',
    types: ['full'],
    month: 11,
    since: 1996,
    start: '外滩金牛广场',
    finish: '上海体育场',
    startLL: [31.2401, 121.4905],
    finishLL: [31.1830, 121.4370],
    gain: 65,
    difficulty: 1,
    altitude: 4,
    feature: '外滩起步，穿越静安、黄浦、徐汇，后半程进入徐汇滨江与龙腾大道，路面平整、爬升极小。12 月气温偏凉，是国内公认的顶级快速赛道。',
    tags: ['白金标', 'PB友好', '城市穿行']
  },
  {
    id: 'shhalf',
    name: '上海半程马拉松',
    alias: '上马半程',
    index: 'S',
    city: '上海',
    province: '上海',
    region: '华东',
    grade: 'A',
    types: ['half'],
    month: 4,
    since: 2015,
    start: '东方明珠',
    finish: '东方体育中心',
    startLL: [31.2397, 121.4998],
    finishLL: [31.1620, 121.4910],
    gain: 35,
    difficulty: 1,
    altitude: 4,
    feature: '浦东滨江一线，途经陆家嘴与前滩，几乎全平。春季赛事，气温通常在 12–18℃，出成绩概率高。',
    tags: ['滨江', 'PB友好']
  },
  {
    id: 'hz',
    name: '杭州马拉松',
    alias: '杭马',
    index: 'H',
    city: '杭州',
    province: '浙江',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 11,
    since: 1987,
    start: '黄龙体育中心',
    finish: '杭州奥体中心体育场',
    startLL: [30.2650, 120.1290],
    finishLL: [30.2280, 120.2270],
    gain: 205,
    difficulty: 3,
    altitude: 15,
    feature: '西湖段风景极佳但路面窄、有起伏，过钱塘江后进入滨江与奥体，桥面爬升明显。前半程偏慢、后半程可提速。',
    tags: ['西湖', '风景', '金标']
  },
  {
    id: 'wx',
    name: '无锡马拉松',
    alias: '锡马',
    index: 'W',
    city: '无锡',
    province: '江苏',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 3,
    since: 2014,
    start: '太湖大道隐秀路路口',
    finish: '无锡太湖国际博览中心',
    startLL: [31.5385, 120.2540],
    finishLL: [31.4600, 120.3390],
    gain: 45,
    difficulty: 1,
    altitude: 8,
    feature: '中国最著名的「PB 赛道」之一。蠡湖与太湖新城一线，全程几乎无坡，3 月气温 10℃ 左右，每年吸引大量跑者来此冲击个人最好成绩。',
    tags: ['PB圣地', '樱花', '金标']
  },
  {
    id: 'nj',
    name: '南京马拉松',
    alias: '南马',
    index: 'N',
    city: '南京',
    province: '江苏',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 11,
    since: 2015,
    start: '南京奥体中心',
    finish: '南京奥体中心',
    startLL: [32.0100, 118.7300],
    finishLL: [32.0100, 118.7300],
    gain: 180,
    difficulty: 3,
    altitude: 12,
    feature: '穿越明城墙、玄武湖与新街口，历史文化感强。城墙周边有连续缓坡，玄武湖段路面偏窄。',
    tags: ['历史', '城墙']
  },
  {
    id: 'su',
    name: '苏州马拉松',
    alias: '苏马',
    index: 'S',
    city: '苏州',
    province: '江苏',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 4,
    since: 2015,
    start: '金鸡湖',
    finish: '苏州奥体中心',
    startLL: [31.3120, 120.7050],
    finishLL: [31.2930, 120.7430],
    gain: 50,
    difficulty: 1,
    altitude: 5,
    feature: '环金鸡湖起步，园区道路宽阔平整，几乎没有爬升，春季气温舒适，是长三角快速赛道。',
    tags: ['湖景', 'PB友好']
  },
  {
    id: 'yz',
    name: '扬州鉴真半程马拉松',
    alias: '扬马',
    index: 'Y',
    city: '扬州',
    province: '江苏',
    region: '华东',
    grade: 'A',
    types: ['half'],
    month: 4,
    since: 2006,
    start: '宋夹城体育休闲公园',
    finish: '扬州体育公园',
    startLL: [32.4200, 119.4400],
    finishLL: [32.4050, 119.4100],
    gain: 40,
    difficulty: 1,
    altitude: 6,
    feature: '国内历史最久的半马之一，瘦西湖与古城一线，路面平坦，4 月烟花三月气候宜人，是国内半马出成绩的热门赛事。',
    tags: ['半马名赛', '金标', 'PB友好']
  },
  {
    id: 'qd',
    name: '青岛马拉松',
    alias: '青马',
    index: 'Q',
    city: '青岛',
    province: '山东',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 5,
    since: 2017,
    start: '五四广场',
    finish: '青岛体育中心',
    startLL: [36.0610, 120.3850],
    finishLL: [36.0900, 120.4400],
    gain: 350,
    difficulty: 4,
    altitude: 20,
    feature: '八大关、栈桥、海滨一线，风景一流但坡多且坡度陡，加上海风影响，是明显的「难度高于成绩」型赛道。适合想跑风景而非 PB 的人。',
    tags: ['滨海', '坡多', '风景']
  },
  {
    id: 'jn',
    name: '济南马拉松',
    alias: '济马',
    index: 'J',
    city: '济南',
    province: '山东',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 10,
    since: 2015,
    start: '济南奥体中心',
    finish: '大明湖',
    startLL: [36.6600, 117.1500],
    finishLL: [36.6800, 117.0200],
    gain: 165,
    difficulty: 3,
    altitude: 50,
    feature: '经泉城广场、趵突泉、大明湖，城市核心区穿行。部分路段窄、转弯多，10 月秋高气爽。',
    tags: ['泉城', '城市穿行']
  },
  {
    id: 'hf',
    name: '合肥马拉松',
    alias: '合马',
    index: 'H',
    city: '合肥',
    province: '安徽',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 11,
    since: 2014,
    start: '渡江战役纪念馆',
    finish: '滨湖新区',
    startLL: [31.7000, 117.3000],
    finishLL: [31.6900, 117.3200],
    gain: 80,
    difficulty: 2,
    altitude: 30,
    feature: '滨湖新区宽敞大道为主，路面平整、车流少，11 月气温适宜，是华东性价比很高的赛道。',
    tags: ['平坦', 'PB友好']
  },
  {
    id: 'fz',
    name: '福州马拉松',
    alias: '福马',
    index: 'F',
    city: '福州',
    province: '福建',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 12,
    since: 2015,
    start: '海峡奥体中心',
    finish: '海峡奥体中心',
    startLL: [26.0300, 119.3000],
    finishLL: [26.0300, 119.3000],
    gain: 150,
    difficulty: 3,
    altitude: 20,
    feature: '闽江两岸往返，有桥面爬升。12 月气温约 15℃，湿度偏高，体感偏闷。',
    tags: ['江畔', '高湿']
  },
  {
    id: 'nc',
    name: '南昌马拉松',
    alias: '南马（南昌）',
    index: 'N',
    city: '南昌',
    province: '江西',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 11,
    since: 2016,
    start: '八一广场',
    finish: '南昌国际体育中心',
    startLL: [28.6800, 115.8900],
    finishLL: [28.6300, 115.8200],
    gain: 90,
    difficulty: 2,
    altitude: 30,
    feature: '赣江两岸与红谷滩新区，路面宽阔，主要难度来自 11 月偶发的湿冷与江风。',
    tags: ['江畔', 'PB友好']
  },
  {
    id: 'qdh',
    name: '千岛湖马拉松',
    alias: '千岛湖马',
    index: 'Q',
    city: '杭州',
    province: '浙江',
    region: '华东',
    grade: 'C',
    types: ['full', 'half'],
    month: 11,
    since: 2016,
    start: '淳安千岛湖广场',
    finish: '淳安千岛湖广场',
    startLL: [29.6100, 119.0400],
    gain: 300,
    difficulty: 4,
    altitude: 110,
    feature: '环湖公路，山水极美，但连续起伏、坡度变化大，属于典型的风景型硬赛道，不建议冲 PB。',
    tags: ['湖景', '坡多', '风景']
  },

  {
    id: 'qt',
    name: '杭州钱塘女子半程马拉松',
    alias: '钱塘女马',
    index: 'Q',
    city: '杭州',
    province: '浙江',
    region: '华东',
    grade: 'A',
    types: ['half'],
    month: 4,
    since: 2017,
    start: '钱塘区6号大街×27号大街',
    finish: '钱塘区6号大街×27号大街',
    startLL: [30.3060, 120.3780],
    gain: 30,
    difficulty: 1,
    altitude: 8,
    feature: '纯女子半马（世界田联标牌、田协 A1），起点终点同址，沿 6 号大街与之江东路江畔折返，赛道平坦开阔，PB 友好；2026 年起改档 11 月 8 日举办（此前历届为 4 月），氛围粉嫩友好。',
    tags: ['女子赛', '平坦', 'PB友好', '沿江']
  },

  // ============ 华南 ============
  {
    id: 'gz',
    name: '广州马拉松',
    alias: '广马',
    index: 'G',
    city: '广州',
    province: '广东',
    region: '华南',
    grade: 'A',
    types: ['full'],
    month: 12,
    since: 2012,
    start: '天河体育中心南广场',
    finish: '海心沙亚运公园',
    startLL: [23.1405, 113.3245],
    finishLL: [23.1066, 113.3240],
    gain: 140,
    difficulty: 2,
    altitude: 10,
    feature: '珠江两岸穿行，途经猎德大桥、广州塔、二沙岛。桥面有爬升，12 月气温约 18℃，湿度大，体感偏热。',
    tags: ['金标', '珠江', '高湿']
  },
  {
    id: 'sz',
    name: '深圳马拉松',
    alias: '深马',
    index: 'S',
    city: '深圳',
    province: '广东',
    region: '华南',
    grade: 'A',
    types: ['full'],
    month: 12,
    since: 2013,
    start: '深圳市民中心',
    finish: '宝安海滨广场',
    startLL: [22.5455, 114.0545],
    finishLL: [22.5560, 113.8790],
    gain: 200,
    difficulty: 3,
    altitude: 12,
    feature: '深南大道开局，后半程沿海岸线至深圳湾。多座立交桥与地下通道形成反复升降，湿热是主要挑战。',
    tags: ['金标', '滨海', '起伏']
  },
  {
    id: 'nshalf',
    name: '深圳南山半程马拉松',
    alias: '南山半马',
    index: 'S',
    city: '深圳',
    province: '广东',
    region: '华南',
    grade: 'B',
    types: ['half'],
    month: 11,
    since: 2015,
    start: '深圳湾体育中心',
    finish: '深圳湾体育中心',
    startLL: [22.5120, 113.9430],
    finishLL: [22.5120, 113.9430],
    gain: 150,
    difficulty: 3,
    altitude: 10,
    feature: '深圳湾公园与科技园一线，风景好但 12 月仍偏热，沿海段逆风概率高。',
    tags: ['滨海', '湿热']
  },
  {
    id: 'xm',
    name: '厦门马拉松',
    alias: '厦马',
    index: 'X',
    city: '厦门',
    province: '福建',
    region: '华南',
    grade: 'A',
    types: ['full'],
    month: 1,
    since: 2003,
    start: '厦门国际会展中心',
    finish: '厦门国际会展中心',
    startLL: [24.5290, 118.1790],
    finishLL: [24.5290, 118.1790],
    gain: 120,
    difficulty: 2,
    altitude: 8,
    feature: '国内开年第一场大马，环岛路一线海景。演武大桥段有连续缓上坡与海风，1 月气温约 15℃，是国内冬季最好的赛道之一。',
    tags: ['白金标', '滨海', '开年首马']
  },
  {
    id: 'hk',
    name: '海口马拉松',
    alias: '海马',
    index: 'H',
    city: '海口',
    province: '海南',
    region: '华南',
    grade: 'B',
    types: ['full', 'half'],
    month: 12,
    since: 2015,
    start: '万绿园',
    finish: '万绿园',
    startLL: [20.0300, 110.3200],
    finishLL: [20.0300, 110.3200],
    gain: 60,
    difficulty: 4,
    altitude: 10,
    feature: '赛道本身平坦，但 12 月气温仍可达 25℃ 以上、湿度大，属于「赛道容易、天气难」的典型。',
    tags: ['热带', '高温高湿']
  },
  {
    id: 'sanya',
    name: '三亚马拉松',
    alias: '三亚马',
    index: 'S',
    city: '三亚',
    province: '海南',
    region: '华南',
    grade: 'C',
    types: ['full', 'half'],
    month: 3,
    since: 2016,
    start: '三亚湾',
    finish: '三亚湾',
    startLL: [18.2500, 109.5100],
    finishLL: [18.2500, 109.5100],
    gain: 50,
    difficulty: 4,
    altitude: 5,
    feature: '沿海椰梦长廊，路面平但 3 月已相当炎热，日照强烈，配速通常比平原赛事慢 15–30 秒/公里。',
    tags: ['滨海', '高温']
  },
  {
    id: 'gl',
    name: '桂林马拉松',
    alias: '桂马',
    index: 'G',
    city: '桂林',
    province: '广西',
    region: '华南',
    grade: 'B',
    types: ['full', 'half'],
    month: 11,
    since: 2016,
    start: '桂林中心广场',
    finish: '桂林体育中心',
    startLL: [25.2800, 110.2900],
    finishLL: [25.2700, 110.3100],
    gain: 120,
    difficulty: 3,
    altitude: 150,
    feature: '漓江与两江四湖一线，山水风景出色，城市道路有轻度起伏，11 月气候舒适。',
    tags: ['山水', '风景']
  },

  {
    id: 'nanning',
    name: '南宁马拉松',
    alias: '南马',
    index: 'N',
    city: '南宁',
    province: '广西',
    region: '华南',
    grade: 'A',
    types: ['full', 'half'],
    month: 12,
    since: 2006,
    start: '广西体育中心',
    finish: '民族广场',
    startLL: [22.7854, 108.3787],
    finishLL: [22.8156, 108.3272],
    gain: 40,
    difficulty: 1,
    altitude: 50,
    feature: '绿城南宁，赛道沿邕江与民族大道展开，路面宽阔、爬升极小，12 月气候温暖湿润，是华南冬季出成绩的好选择。',
    tags: ['绿城', '平坦']
  },
  {
    id: 'liuzhou',
    name: '柳州马拉松',
    alias: '柳马',
    index: 'L',
    city: '柳州',
    province: '广西',
    region: '华南',
    grade: 'B',
    types: ['full', 'half'],
    month: 3,
    since: 2017,
    start: '柳州市民服务中心',
    finish: '窑埠古镇',
    startLL: [24.3300, 109.4200],
    finishLL: [24.3000, 109.4300],
    gain: 40,
    difficulty: 1,
    altitude: 90,
    feature: '三月紫荆花季的柳州，赛道沿柳江与蟠龙山展开，半程多为平路，春季温度宜人，边跑边看紫荆花海是最大特色。',
    tags: ['紫荆花', '春季']
  },
  {
    id: 'zhuhai',
    name: '珠海马拉松',
    alias: '珠马',
    index: 'Z',
    city: '珠海',
    province: '广东',
    region: '华南',
    grade: 'B',
    types: ['full', 'half'],
    month: 12,
    since: 2019,
    start: '珠海大剧院（野狸岛）',
    finish: '横琴金融岛',
    startLL: [22.2690, 113.5760],
    finishLL: [22.1300, 113.5400],
    gain: 20,
    difficulty: 1,
    altitude: 10,
    feature: '情侣路、野狸岛与横琴一线，面朝大海，全程沿海岸线展开，地平路宽，12 月温暖少雨，是国内少有的海滨赛道。',
    tags: ['海滨', '风景']
  },
  {
    id: 'foshan',
    name: '佛山马拉松',
    alias: '佛马',
    index: 'F',
    city: '佛山',
    province: '广东',
    region: '华南',
    grade: 'B',
    types: ['full', 'half'],
    month: 11,
    since: 2016,
    start: '佛山世纪莲体育中心',
    finish: '佛山新城',
    startLL: [22.9900, 113.0900],
    finishLL: [22.9950, 113.0950],
    gain: 10,
    difficulty: 1,
    altitude: 10,
    feature: '佛山新城片区道路宽阔规整，爬升极小，11 月秋高气爽，是珠三角地区低调的快速赛道。',
    tags: ['平坦', 'PB友好']
  },
  // ============ 华中 ============
  {
    id: 'wh',
    name: '武汉马拉松',
    alias: '汉马',
    index: 'W',
    city: '武汉',
    province: '湖北',
    region: '华中',
    grade: 'A',
    types: ['full', 'half'],
    month: 4,
    since: 2016,
    start: '沿江大道三阳路口',
    finish: '青山江滩',
    startLL: [30.6020, 114.3080],
    finishLL: [30.6280, 114.4160],
    gain: 300,
    difficulty: 4,
    altitude: 25,
    feature: '「一城两江三镇四桥五湖」，赛道串起长江大桥、沙湖、东湖。多座大桥爬升明显，桥面风大，是国内风景与难度并存的名赛。',
    tags: ['金标', '长江大桥', '坡多', '风景']
  },
  {
    id: 'cs',
    name: '长沙马拉松',
    alias: '长马',
    index: 'C',
    city: '长沙',
    province: '湖南',
    region: '华中',
    grade: 'A',
    types: ['full', 'half'],
    month: 10,
    since: 2015,
    start: '贺龙体育场',
    finish: '贺龙体育场',
    startLL: [28.1900, 112.9800],
    finishLL: [28.1900, 112.9800],
    gain: 180,
    difficulty: 3,
    altitude: 45,
    feature: '湘江两岸与橘子洲头，赛道穿越城市核心，桥梁与地下通道形成起伏，10 月气温舒适。',
    tags: ['湘江', '城市穿行']
  },
  {
    id: 'zz',
    name: '郑州马拉松',
    alias: '郑马',
    index: 'Z',
    city: '郑州',
    province: '河南',
    region: '华中',
    grade: 'A',
    types: ['full', 'half'],
    month: 10,
    since: 2018,
    start: '郑东新区',
    finish: '郑州奥体中心',
    startLL: [34.7700, 113.7300],
    finishLL: [34.7300, 113.5300],
    gain: 85,
    difficulty: 2,
    altitude: 100,
    feature: '郑东新区宽阔大道为主，路面平整、爬升小，10 月秋高气爽，是中原地区最容易出成绩的赛道。',
    tags: ['平坦', 'PB友好']
  },

  {
    id: 'yichang',
    name: '宜昌马拉松',
    alias: '宜马',
    index: 'Y',
    city: '宜昌',
    province: '湖北',
    region: '华中',
    grade: 'B',
    types: ['full', 'half'],
    month: 10,
    since: 2018,
    start: '宜昌市滨江公园',
    finish: '三峡游客中心',
    startLL: [30.6900, 111.2900],
    finishLL: [30.7100, 111.3000],
    gain: 50,
    difficulty: 1,
    altitude: 80,
    feature: '长江之畔、三峡门户，赛道沿滨江大道展开，江水与桥景相伴，11 月秋意正浓，爬升平缓，适合边跑边览峡江风光。',
    tags: ['长江', '风景']
  },
  {
    id: 'luoyang',
    name: '洛阳马拉松',
    alias: '洛马',
    index: 'L',
    city: '洛阳',
    province: '河南',
    region: '华中',
    grade: 'B',
    types: ['full', 'half'],
    month: 4,
    since: 2019,
    start: '洛阳体育中心',
    finish: '龙门石窟',
    startLL: [34.6300, 112.4500],
    finishLL: [34.5600, 112.4700],
    gain: 60,
    difficulty: 2,
    altitude: 150,
    feature: '四月牡丹花城，赛道串起体育中心与龙门石窟，既有城市干道也有文化地标，轻微起伏，是中原地区风景与人文兼具的赛事。',
    tags: ['牡丹', '人文']
  },
  {
    id: 'xiangyang',
    name: '襄阳马拉松',
    alias: '襄马',
    index: 'X',
    city: '襄阳',
    province: '湖北',
    region: '华中',
    grade: 'B',
    types: ['full', 'half'],
    month: 10,
    since: 2018,
    start: '襄阳体育馆',
    finish: '汉江边（唐城）',
    startLL: [32.0100, 112.1300],
    finishLL: [32.0200, 112.1500],
    gain: 40,
    difficulty: 1,
    altitude: 70,
    feature: '汉江穿城而过，赛道沿汉江大道与古城墙展开，路面平整、爬升小，10 月气候舒适，历史名城跑感十足。',
    tags: ['古城', '平坦']
  },
  // ============ 西南 ============
  {
    id: 'cq',
    name: '重庆马拉松',
    alias: '重马',
    index: 'C',
    city: '重庆',
    province: '重庆',
    region: '西南',
    grade: 'A',
    types: ['full', 'half'],
    month: 3,
    since: 2011,
    start: '南滨路',
    finish: '南滨路',
    startLL: [29.5450, 106.5800],
    finishLL: [29.5450, 106.5800],
    gain: 250,
    difficulty: 3,
    altitude: 250,
    feature: '南滨路沿长江往返，山城地形带来连续缓坡与折返，3 月气温约 18℃，湿度偏高。',
    tags: ['金标', '江畔', '起伏']
  },
  {
    id: 'cd',
    name: '成都马拉松',
    alias: '成马',
    index: 'C',
    city: '成都',
    province: '四川',
    region: '西南',
    grade: 'A',
    types: ['full', 'half'],
    month: 10,
    since: 2017,
    start: '天府广场',
    finish: '世纪城新会展',
    startLL: [30.6570, 104.0660],
    finishLL: [30.5700, 104.0600],
    gain: 100,
    difficulty: 2,
    altitude: 500,
    feature: '天府大道直线贯穿城市中轴，路面极宽、爬升小。海拔约 500 米，对成绩影响很小，10 月气候温和。',
    tags: ['金标', '中轴大道', 'PB友好']
  },
  {
    id: 'gy',
    name: '贵阳马拉松',
    alias: '贵马',
    index: 'G',
    city: '贵阳',
    province: '贵州',
    region: '西南',
    grade: 'A',
    types: ['full', 'half'],
    month: 7,
    since: 2014,
    start: '观山湖公园',
    finish: '观山湖公园',
    startLL: [26.6200, 106.6300],
    finishLL: [26.6200, 106.6300],
    gain: 220,
    difficulty: 4,
    altitude: 1100,
    feature: '「爽爽的贵阳」，夏季凉爽是最大优势，但海拔约 1100 米、坡道多，6 月午后紫外线强。',
    tags: ['避暑', '亚高原', '坡多']
  },
  {
    id: 'km',
    name: '昆明高原半程马拉松',
    alias: '昆马',
    index: 'K',
    city: '昆明',
    province: '云南',
    region: '西南',
    grade: 'B',
    types: ['half'],
    month: 11,
    since: 2016,
    start: '滇池国际会展中心',
    finish: '滇池国际会展中心',
    startLL: [24.9600, 102.6800],
    finishLL: [24.9600, 102.6800],
    gain: 100,
    difficulty: 4,
    altitude: 1890,
    feature: '海拔近 1900 米的高原半马，初到者普遍配速慢 20–40 秒/公里。滇池边风景好，11 月气温适宜、日照强。',
    tags: ['高原', '滇池']
  },
  {
    id: 'xc',
    name: '西昌邛海湿地马拉松',
    alias: '西马',
    index: 'X',
    city: '西昌',
    province: '四川',
    region: '西南',
    grade: 'B',
    types: ['full', 'half'],
    month: 11,
    since: 2014,
    start: '邛海湿地公园',
    finish: '邛海湿地公园',
    startLL: [27.8600, 102.2800],
    finishLL: [27.8600, 102.2800],
    gain: 120,
    difficulty: 3,
    altitude: 1510,
    feature: '环邛海一圈，湖景开阔、路面平整，海拔约 1500 米，11 月阳光充足、早晚温差大。',
    tags: ['湖景', '亚高原']
  },

  // ============ 西北 / 东北 ============
  {
    id: 'lz',
    name: '兰州马拉松',
    alias: '兰马',
    index: 'L',
    city: '兰州',
    province: '甘肃',
    region: '西北',
    grade: 'A',
    types: ['full', 'half'],
    month: 6,
    since: 2011,
    start: '甘肃国际会展中心',
    finish: '甘肃国际会展中心',
    startLL: [36.0700, 103.8500],
    finishLL: [36.0700, 103.8500],
    gain: 160,
    difficulty: 4,
    altitude: 1520,
    feature: '黄河风情线两岸往返，沿途观众热情全国闻名。海拔 1520 米 + 5 月升温，是难度被低估的赛事。',
    tags: ['金标', '黄河', '亚高原']
  },
  {
    id: 'yc',
    name: '银川马拉松',
    alias: '银马',
    index: 'Y',
    city: '银川',
    province: '宁夏',
    region: '西北',
    grade: 'B',
    types: ['full', 'half'],
    month: 9,
    since: 2017,
    start: '人民广场',
    finish: '银川花博园',
    startLL: [38.4900, 106.2300],
    finishLL: [38.4900, 106.1700],
    gain: 60,
    difficulty: 2,
    altitude: 1110,
    feature: '「塞上江南」，赛道平直、车少人稀。海拔 1100 米，5 月干燥少雨，注意补水和防晒。',
    tags: ['平坦', '干燥']
  },
  {
    id: 'xa',
    name: '西安马拉松',
    alias: '西马（西安）',
    index: 'X',
    city: '西安',
    province: '陕西',
    region: '西北',
    grade: 'A',
    types: ['full', 'half'],
    month: 10,
    since: 2017,
    start: '永宁门',
    finish: '大明宫国家遗址公园',
    startLL: [34.2600, 108.9470],
    finishLL: [34.3000, 108.9600],
    gain: 130,
    difficulty: 2,
    altitude: 400,
    feature: '从城墙南门起跑，穿过钟楼、大雁塔、曲江，终点大明宫。城市道路平整，10 月气候干爽。',
    tags: ['金标', '古城', 'PB友好']
  },
  {
    id: 'dh',
    name: '敦煌双遗马拉松',
    alias: '敦煌马',
    index: 'D',
    city: '敦煌',
    province: '甘肃',
    region: '西北',
    grade: 'B',
    types: ['full', 'half'],
    month: 9,
    since: 2016,
    start: '鸣沙山月牙泉',
    finish: '莫高窟',
    startLL: [40.0900, 94.6600],
    gain: 110,
    difficulty: 4,
    altitude: 1140,
    feature: '从鸣沙山跑向莫高窟，戈壁公路，风景独一无二。极度干燥、日照强、补给点间距大，属于体验型赛事。',
    tags: ['戈壁', '风景', '干燥']
  },
  {
    id: 'yl',
    name: '杨凌农科城马拉松',
    alias: '杨马',
    index: 'Y',
    city: '杨凌',
    province: '陕西',
    region: '西北',
    grade: 'A',
    types: ['full', 'half'],
    month: 4,
    since: 2015,
    start: '杨凌农展广场',
    finish: '杨凌农展广场',
    // 神果路与产业路交叉口（腾讯地图 34.262954 / 108.10035）
    startLL: [34.2630, 108.1004],
    finishLL: [34.2630, 108.1004],
    gain: 70,
    difficulty: 2,
    altitude: 500,
    feature: '陕西第一场田协 A 类马拉松，4 月的关中平原，赛道穿过西北农林科技大学南校区与现代农业示范园区，路面平整、三级台地落差不到 100 米。半马终点在西农大南校区田径场，全马绕城一周回到农展广场。',
    tags: ['平坦', 'PB友好', '校园赛道']
  },
  {
    id: 'zy',
    name: '张掖临泽马拉松',
    alias: '临泽马',
    index: 'Z',
    city: '张掖',
    province: '甘肃',
    region: '西北',
    grade: '',
    types: ['full', 'half'],
    month: 6,
    since: 2016,
    start: '七彩镇广场',
    finish: '七彩镇广场',
    // 丹霞景区北入口七彩镇，紧邻景区北门（38.972267 / 100.064895）
    startLL: [38.9759, 100.0646],
    finishLL: [38.9759, 100.0646],
    gain: 300,
    difficulty: 3,
    altitude: 1480,
    feature: '沿七彩丹霞景区北缘跑，穿丹霞景观大道、康养谷健身步道与滨河南路。赛道最高 1781 米、最低 1482 米，整体缓坡，前段缓慢上升到后半程回落。6 月底日照强、部分路段补给间距大，注意补水防晒。',
    tags: ['丹霞', '风景', '缓坡']
  },
  {
    id: 'qh',
    name: '大美青海高原马拉松',
    alias: '青海高原马',
    index: 'D',
    city: '西宁',
    province: '青海',
    region: '西北',
    grade: '',
    types: ['full', 'half'],
    month: 9,
    since: 2025,
    start: '青海体育中心',
    finish: '青海体育中心',
    // 西宁市城西区五四西街 88 号（36.650451 / 101.699314）
    startLL: [36.6505, 101.6993],
    finishLL: [36.6505, 101.6993],
    gain: 220,
    difficulty: 5,
    altitude: 2260,
    feature: '全国海拔最高的省会全程马拉松，起终点都在青海体育中心，赛道沿湟水河串起唐道 637、莫家街、人民公园、湟水国家湿地公园。海拔 2260 米、含氧量只有平原的七成左右，前 10 公里务必压住配速；9 月白天 20℃ 上下，是国内最舒服的避暑赛道之一。',
    tags: ['高原', '避暑', '硬核']
  },
  {
    id: 'wlmq',
    name: '乌鲁木齐马拉松',
    alias: '乌马',
    index: 'W',
    city: '乌鲁木齐',
    province: '新疆',
    region: '西北',
    grade: '',
    types: ['full', 'half'],
    month: 5,
    since: 2023,
    start: '新疆冬季运动管理中心',
    finish: '新疆冬季运动管理中心',
    // 乌鲁木齐县水西沟镇，南山度假区（43.490451 / 87.453263）
    startLL: [43.4905, 87.4533],
    finishLL: [43.4905, 87.4533],
    gain: 380,
    difficulty: 4,
    altitude: 1650,
    feature: '起点在南山的新疆冬季运动管理中心，沿望峰南路往天山大峡谷游客中心折返，再原路回到起点。海拔 1650 米、连续起伏，是国内少有的亚高原城市马；9 月早晚温差大、紫外线强，中午升温快。冬季另有一场冰雪半马，就在同一条山谷里跑。',
    tags: ['亚高原', '南山', '起伏']
  },
  {
    id: 'xh',
    name: '夏河甘加秘境高原半程马拉松',
    alias: '夏河马',
    index: 'X',
    city: '夏河',
    province: '甘肃',
    region: '西北',
    grade: 'C',
    types: ['half'],
    month: 7,
    since: 2019,
    start: '甘加秘境景区游客服务中心',
    finish: '甘加秘境景区游客服务中心西 700 米',
    // 甘加镇甘加秘境景区，八角古城旁（35.3977 / 102.5757）；终点为服务中心向西约 700 米
    startLL: [35.3977, 102.5757],
    finishLL: [35.3977, 102.5680],
    gain: 360,
    difficulty: 5,
    altitude: 3000,
    feature: '甘加秘境景区环线，起终点都在游客服务中心一带，途经千年八角古城、白石崖寺与甘加镇。官方赛道图标注最高 3233 米、最低 2873 米，落差 360 米，平均海拔约 3000 米，前半程缓爬升、后半程下行。7 月草原只有 10–24℃，是国内少有的 3000 米级高原半马，建议提前 1–2 天到夏河适应海拔。',
    tags: ['高原', '藏地', '风景']
  },
  {
    id: 'sy',
    name: '沈阳马拉松',
    alias: '沈马',
    index: 'S',
    city: '沈阳',
    province: '辽宁',
    region: '东北',
    grade: 'A',
    types: ['full', 'half'],
    month: 9,
    since: 2015,
    start: '沈阳奥体中心',
    finish: '沈阳奥体中心',
    startLL: [41.7400, 123.4600],
    finishLL: [41.7400, 123.4600],
    gain: 75,
    difficulty: 2,
    altitude: 50,
    feature: '浑河两岸，路面宽阔平整，9 月气温约 20℃，是国内东北地区最成熟的赛道。',
    tags: ['平坦', 'PB友好']
  },
  {
    id: 'dl',
    name: '大连马拉松',
    alias: '大马',
    index: 'D',
    city: '大连',
    province: '辽宁',
    region: '东北',
    grade: 'A',
    types: ['full', 'half'],
    month: 5,
    since: 1987,
    start: '星海广场',
    finish: '星海广场',
    startLL: [38.8800, 121.5900],
    finishLL: [38.8800, 121.5900],
    gain: 400,
    difficulty: 5,
    altitude: 30,
    feature: '滨海路赛道，海景极美但连续长坡，累计爬升可达 400 米，是国内公认最难的赛道之一。想 PB 请绕行，想体验请一定来。',
    tags: ['滨海', '硬核', '坡多', '风景']
  },
  {
    id: 'cc',
    name: '长春净月潭马拉松',
    alias: '长马（长春）',
    index: 'C',
    city: '长春',
    province: '吉林',
    region: '东北',
    grade: 'C',
    types: ['full', 'half'],
    month: 9,
    since: 2015,
    start: '净月潭',
    finish: '净月潭',
    startLL: [43.7900, 125.4500],
    finishLL: [43.7900, 125.4500],
    gain: 250,
    difficulty: 4,
    altitude: 250,
    feature: '森林公园环潭赛道，林间空气极好，但有连续起伏与长坡，9 月早晚温差大。',
    tags: ['森林', '坡多']
  },
  {
    id: 'heb',
    name: '哈尔滨马拉松',
    alias: '哈马',
    index: 'H',
    city: '哈尔滨',
    province: '黑龙江',
    region: '东北',
    grade: 'A',
    types: ['full', 'half'],
    month: 8,
    since: 2016,
    start: '中央大街',
    finish: '太阳岛',
    startLL: [45.7700, 126.6200],
    finishLL: [45.7900, 126.5900],
    gain: 90,
    difficulty: 2,
    altitude: 150,
    feature: '中央大街、松花江、太阳岛一线，8 月是国内少有的凉爽赛事，路面平坦，适合夏季出成绩。',
    tags: ['凉爽', 'PB友好', '俄式风情']
  },
  {
    id: 'jilin',
    name: '吉林市马拉松',
    alias: '吉马',
    index: 'J',
    city: '吉林市',
    province: '吉林',
    region: '东北',
    grade: 'B',
    types: ['full', 'half'],
    month: 6,
    since: 2016,
    start: '吉林市人民广场',
    finish: '世纪广场',
    startLL: [43.8400, 126.5500],
    finishLL: [43.8300, 126.5600],
    gain: 30,
    difficulty: 1,
    altitude: 190,
    feature: '松花江畔、雾凇之都，5 月江风清凉，赛道沿松花江与临江门大桥展开，路面平坦，是东北夏季少有的清爽赛事。',
    tags: ['松花江', '夏季']
  },
  {
    id: 'mdj',
    name: '牡丹江马拉松',
    alias: '牡马',
    index: 'M',
    city: '牡丹江',
    province: '黑龙江',
    region: '东北',
    grade: 'B',
    types: ['full', 'half'],
    month: 9,
    since: 2018,
    start: '牡丹江体育场',
    finish: '牡丹广场',
    startLL: [44.5700, 129.6100],
    finishLL: [44.5700, 129.6000],
    gain: 30,
    difficulty: 1,
    altitude: 240,
    feature: '镜泊湖畔的北国江城，9 月秋色渐浓，赛道以城市主干道为主，爬升平缓，气温凉爽宜人。',
    tags: ['北国', '秋季']
  },
  {
    id: 'dq',
    name: '大庆马拉松',
    alias: '庆马',
    index: 'D',
    city: '大庆',
    province: '黑龙江',
    region: '东北',
    grade: 'B',
    types: ['full', 'half'],
    month: 9,
    since: 2019,
    start: '大庆市体育馆',
    finish: '铁人广场',
    startLL: [46.5900, 125.1000],
    finishLL: [46.6000, 125.1100],
    gain: 20,
    difficulty: 1,
    altitude: 150,
    feature: '石油之城，赛道以城市环路和湿地景观为主，地势极平、爬升很小，9 月天高云淡，是东北典型的快速平原赛道。',
    tags: ['平原', 'PB友好']
  },
  {
    id: 'hs',
    name: '衡水湖马拉松',
    alias: '衡马',
    index: 'H',
    city: '衡水',
    province: '河北',
    region: '华北',
    grade: 'A',
    types: ['full', 'half'],
    month: 9,
    since: 2012,
    start: '衡水湖马拉松广场',
    finish: '衡水湖马拉松广场',
    startLL: [37.6300, 115.6800],
    finishLL: [37.6300, 115.6800],
    gain: 30,
    difficulty: 1,
    altitude: 25,
    feature: '环湖平原赛道，累计爬升仅 30 米左右，是中国最平坦的马拉松之一。9 月气温适宜，长期作为国内专业队的达标赛场地。',
    tags: ['超平坦', 'PB圣地', '达标赛']
  },
  {
    id: 'dy',
    name: '黄河口（东营）马拉松',
    alias: '东马',
    index: 'D',
    city: '东营',
    province: '山东',
    region: '华东',
    grade: 'A',
    types: ['full', 'half'],
    month: 9,
    since: 2008,
    start: '新世纪广场',
    finish: '新世纪广场',
    startLL: [37.4400, 118.6700],
    finishLL: [37.4400, 118.6700],
    gain: 40,
    difficulty: 1,
    altitude: 8,
    feature: '黄河入海口平原，赛道几乎没有爬升，10 月凉爽少雨，是公认的北方快速赛道。',
    tags: ['平坦', 'PB友好']
  },

  // ============ 海外大满贯 ============
  {
    id: 'berlin',
    name: '柏林马拉松',
    alias: '柏林马',
    index: 'B',
    city: '柏林',
    province: '德国',
    region: '海外',
    types: ['full'],
    month: 9,
    since: 1974,
    start: '蒂尔加滕公园',
    finish: '勃兰登堡门',
    startLL: [52.5145, 13.3501],
    finishLL: [52.5163, 13.3777],
    gain: 25,
    difficulty: 1,
    altitude: 35,
    feature: '世界纪录赛道，累计爬升约 25 米，几乎全程直线平路。9 月末气温 12–18℃，是全世界跑者心中的「最快赛道」。',
    tags: ['大满贯', '世界纪录', 'PB圣地']
  },
  {
    id: 'chicago',
    name: '芝加哥马拉松',
    alias: '芝马',
    index: 'C',
    city: '芝加哥',
    province: '美国',
    region: '海外',
    types: ['full'],
    month: 10,
    since: 1977,
    start: '格兰特公园',
    finish: '格兰特公园',
    startLL: [41.8756, -87.6244],
    finishLL: [41.8756, -87.6244],
    gain: 30,
    difficulty: 1,
    altitude: 180,
    feature: '城市环线，世界最平坦的赛道之一，10 月气温理想。赛道氛围极佳，观众几乎连续不断。',
    tags: ['大满贯', '超平坦', 'PB圣地']
  },
  {
    id: 'boston',
    name: '波士顿马拉松',
    alias: '波马',
    index: 'B',
    city: '波士顿',
    province: '美国',
    region: '海外',
    types: ['full'],
    month: 4,
    since: 1897,
    start: '霍普金顿',
    finish: '博伊尔斯顿街',
    startLL: [42.2135, -71.5226],
    finishLL: [42.3496, -71.0787],
    gain: 250,
    difficulty: 4,
    altitude: 40,
    feature: '世界最古老的年度马拉松，需要达标成绩才能报名。前 16 公里净下降，但 25–34 公里的牛顿四连坡（Heartbreak Hill）是著名的「碎心坡」。',
    tags: ['大满贯', '波士顿资格', '硬核']
  },
  {
    id: 'nyc',
    name: '纽约马拉松',
    alias: '纽马',
    index: 'N',
    city: '纽约',
    province: '美国',
    region: '海外',
    types: ['full'],
    month: 11,
    since: 1970,
    start: '韦拉扎诺海峡大桥',
    finish: '中央公园',
    startLL: [40.6060, -74.0450],
    finishLL: [40.7720, -73.9740],
    gain: 300,
    difficulty: 5,
    altitude: 20,
    feature: '穿越五个行政区，跨五座大桥，桥面长坡与桥头风是最大难点。11 月气温低，是「难度最高的大满贯」。',
    tags: ['大满贯', '五桥', '硬核']
  },
  {
    id: 'london',
    name: '伦敦马拉松',
    alias: '伦马',
    index: 'L',
    city: '伦敦',
    province: '英国',
    region: '海外',
    types: ['full'],
    month: 4,
    since: 1981,
    start: '格林威治',
    finish: '圣詹姆斯公园',
    startLL: [51.4826, -0.0077],
    finishLL: [51.5033, -0.1350],
    gain: 120,
    difficulty: 3,
    altitude: 20,
    feature: '从格林威治出发向东再折向西，跨过塔桥。赛道整体平缓，但 30 公里后有轻微起伏，4 月天气多变。',
    tags: ['大满贯', '慈善名额']
  },
  {
    id: 'tokyo',
    name: '东京马拉松',
    alias: '东马',
    index: 'D',
    city: '东京',
    province: '日本',
    region: '海外',
    types: ['full'],
    month: 3,
    since: 2007,
    start: '东京都厅',
    finish: '东京站',
    startLL: [35.6896, 139.6917],
    finishLL: [35.6812, 139.7671],
    gain: 60,
    difficulty: 2,
    altitude: 40,
    feature: '亚洲唯一大满贯，赛道平坦快速，3 月气温约 10℃。组织与观众服务被誉为世界顶级，中签率极低。',
    tags: ['大满贯', 'PB友好', '服务顶级']
  },

  // ============ 越野赛 ============
  // 越野的距离和爬升每年都在变，types 只是标记「这是越野」，
  // 实际距离请在录入页填写（50K / 100K / 168K…），PB 会按距离档位分开算。
  {
    id: 'utnh',
    name: '宁海越野挑战赛',
    alias: '宁海越野',
    index: 'N',
    city: '宁波',
    province: '浙江',
    region: '华东',
    types: ['trail'],
    month: 4,
    since: 2014,
    start: '宁海县跃龙街道',
    finish: '宁海县岔路镇',
    startLL: [29.2880, 121.4320],
    finishLL: [29.2270, 121.3260],
    gain: 3200,
    difficulty: 4,
    altitude: 120,
    feature: '江南丘陵茶山与技术性土路混合，雨天泥泞打滑是最大变数。50 公里组爬升约 3000 米，是国内 ITRA 积分赛事里组织口碑最好的一场。',
    tags: ['越野', 'ITRA', '江南茶山']
  },
  {
    id: 'tnf100bj',
    name: 'TNF100 北京国际越野挑战赛',
    alias: 'TNF100 北京',
    index: 'T',
    city: '北京',
    province: '北京',
    region: '华北',
    types: ['trail'],
    month: 5,
    since: 2009,
    start: '昌平区十三陵水库',
    finish: '居庸关长城',
    startLL: [40.2480, 116.2360],
    finishLL: [40.2880, 116.0690],
    gain: 3000,
    difficulty: 4,
    altitude: 300,
    feature: '国内最早的百公里越野之一。前半程沿十三陵水库与蟒山脊线，后半程连续上下坡接居庸关长城，夜跑段碎石多，头灯要够亮。',
    tags: ['越野', '百公里', '老牌']
  },
  {
    id: 'chongli168',
    name: '崇礼168超级越野赛',
    alias: '崇礼168',
    index: 'C',
    city: '张家口',
    province: '河北',
    region: '华北',
    types: ['trail'],
    month: 7,
    since: 2017,
    start: '崇礼区太舞滑雪小镇',
    finish: '崇礼区庆典广场',
    startLL: [40.9720, 115.4310],
    finishLL: [40.9760, 115.2820],
    gain: 5500,
    difficulty: 5,
    altitude: 1500,
    feature: '冬奥赛区山脊上的大爬升赛道，草甸、风车道与碎石路交替。168 公里组爬升过万，7 月午后雷阵雨频繁，是华北最硬的一场。',
    tags: ['越野', '168K', '高海拔爬升']
  },
  {
    id: 'hk100',
    name: '香港100越野赛',
    alias: 'HK100',
    index: 'H',
    city: '香港',
    province: '香港',
    region: '华南',
    types: ['trail'],
    month: 1,
    since: 2011,
    start: '西贡北潭涌',
    finish: '荃湾大帽山扶轮公园',
    startLL: [22.3930, 114.3280],
    finishLL: [22.4060, 114.1240],
    gain: 4500,
    difficulty: 5,
    altitude: 950,
    feature: '麦理浩径全程，100 公里爬升 4500 米。前 50 公里海景沙滩极美但台阶密集，后 50 公里四座大山连轴，1 月湿冷海风是隐藏难点。',
    tags: ['越野', '麦理浩径', '百公里']
  },
  {
    id: 'jn100',
    name: '江南100越野赛',
    alias: '江南100',
    index: 'J',
    city: '杭州',
    province: '浙江',
    region: '华东',
    types: ['trail'],
    month: 3,
    since: 2016,
    start: '临安区天目山',
    finish: '临安区青山湖',
    startLL: [30.3400, 119.4300],
    finishLL: [30.2450, 119.7250],
    gain: 4000,
    difficulty: 4,
    altitude: 300,
    feature: '天目山竹林与山脊防火道为主，3 月雨后湿滑，竹根和青石板是主要技术点。100 公里组爬升约 4000 米，关门时间相对宽松。',
    tags: ['越野', '竹林', '百公里']
  },
  {
    id: 'czts',
    name: '柴古唐斯括苍越野赛',
    alias: '柴古唐斯',
    index: 'C',
    city: '台州',
    province: '浙江',
    region: '华东',
    types: ['trail'],
    month: 11,
    since: 2015,
    start: '临海市古城墙',
    finish: '临海市括苍山',
    startLL: [28.8580, 121.1450],
    finishLL: [28.8080, 120.9250],
    gain: 5000,
    difficulty: 5,
    altitude: 200,
    feature: '从临海古城墙起步一路爬向括苍山风车阵，115 公里组爬升 6500 米。以「虐」著称，长陡坡连续不断，是国内完赛率偏低的硬赛道。',
    tags: ['越野', '硬核', '115K']
  },
  {
    id: 'mg100',
    name: '莫干山越野赛',
    alias: '莫干山',
    index: 'M',
    city: '湖州',
    province: '浙江',
    region: '华东',
    types: ['trail'],
    month: 10,
    since: 2018,
    start: '德清县莫干山镇',
    finish: '德清县莫干山风景区',
    startLL: [30.6100, 119.8680],
    finishLL: [30.6000, 119.8830],
    gain: 3500,
    difficulty: 3,
    altitude: 400,
    feature: '竹海与民国老别墅间的中等难度赛道，路况以土路和村落石阶为主，爬升分散。10 月气温舒适，适合第一次挑战 50 公里。',
    tags: ['越野', '入门友好', '竹海']
  },
  {
    id: 'sgn',
    name: '环四姑娘山超级越野跑',
    alias: '四姑娘山',
    index: 'S',
    city: '阿坝',
    province: '四川',
    region: '西南',
    types: ['trail'],
    month: 11,
    since: 2014,
    start: '小金县四姑娘山镇',
    finish: '小金县长坪村',
    startLL: [31.0790, 102.9020],
    finishLL: [31.0500, 102.8800],
    gain: 6500,
    difficulty: 5,
    altitude: 3200,
    feature: '全程在 3200—4600 米之间，高反是第一道门槛。雪线、碎石坡与高山草甸交替，11 月夜间可到零下十度，装备要求接近阿尔卑斯标准。',
    tags: ['越野', '高海拔', '雪山']
  },
  {
    id: 'dalian100',
    name: '大连100越野赛',
    alias: '大连100',
    index: 'D',
    city: '大连',
    province: '辽宁',
    region: '东北',
    types: ['trail'],
    month: 9,
    since: 2013,
    start: '金石滩黄金海岸',
    finish: '金石滩黄金海岸',
    startLL: [39.0720, 122.0110],
    finishLL: [39.0720, 122.0110],
    gain: 2800,
    difficulty: 3,
    altitude: 60,
    feature: '环金石滩海岸线与丘陵，爬升在百公里赛事里算温和，主要难点是海边礁石段和 9 月的日晒。适合做首个百公里。',
    tags: ['越野', '百公里', '海岸线']
  },
  {
    id: 'wulong',
    name: '武隆喀斯特越野赛',
    alias: '武隆越野',
    index: 'W',
    city: '重庆',
    province: '重庆',
    region: '西南',
    types: ['trail'],
    month: 10,
    since: 2017,
    start: '武隆区仙女山镇',
    finish: '武隆区天生三桥',
    startLL: [29.4650, 107.7400],
    finishLL: [29.4480, 107.7920],
    gain: 3800,
    difficulty: 4,
    altitude: 1200,
    feature: '天坑、地缝与喀斯特石林间的技术型赛道，湿滑石阶和垂直爬升多。10 月雾大，能见度低时要靠路标判断方向。',
    tags: ['越野', '喀斯特', '技术型']
  }
];

// 按 id 建索引，方便 O(1) 查找
const RACE_MAP = {};
RACES.forEach(r => { RACE_MAP[r.id] = r; });

// 项目类型字典
// trail（越野）的距离不固定，录入时自己填，PB 按距离档位分开算
const TYPES = [
  { key: 'full',  label: '全程马拉松', short: '全马', distance: 42.195 },
  { key: 'half',  label: '半程马拉松', short: '半马', distance: 21.0975 },
  { key: '10k',   label: '10 公里',    short: '10K',  distance: 10 },
  { key: 'ultra', label: '超级马拉松', short: '超马', distance: 50 },
  { key: 'trail', label: '越野赛',     short: '越野', distance: 50, customDistance: true },
  { key: 'other', label: '其他距离',   short: '其他', distance: 0, customDistance: true }
];

const TYPE_MAP = {};
TYPES.forEach(t => { TYPE_MAP[t.key] = t; });

// 地区顺序（用于赛事库分组展示）
const REGIONS = ['华北', '华东', '华南', '华中', '西南', '西北', '东北', '海外'];

/**
 * 比赛类别（中国田协路跑赛事认证等级）
 * 展示用：key 对应赛事对象的 grade 字段
 */
const GRADES = [
  {
    key: 'A',
    label: 'A 类',
    full: '中国田协 A 类认证',
    desc: '赛道丈量、计时、裁判与补给配置要求最高，通常是世界田联标牌赛事和一线城市马'
  },
  {
    key: 'B',
    label: 'B 类',
    full: '中国田协 B 类认证',
    desc: '中型赛事，多为省会 / 地级市主办，规格次之'
  },
  {
    key: 'C',
    label: 'C 类',
    full: '中国田协 C 类认证',
    desc: '小型、地方性赛事，认证门槛最低'
  }
];

const GRADE_MAP = {};
GRADES.forEach(function (g) {
  GRADE_MAP[g.key] = g;
});

/** 取等级展示文案：'A' -> 'A 类'；没有等级返回 '' */
function gradeLabel(key) {
  const g = GRADE_MAP[key];
  return g ? g.label : '';
}

/**
 * ============================================================
 *  起终点历史版本
 * ------------------------------------------------------------
 *  很多赛事每隔几年就会调整起终点。这里按「起始年份」倒序记录，
 *  录入时用 resolveRoute(赛事id, 比赛年份) 取该年份实际生效的路线。
 *
 *  字段：
 *    from      该路线开始生效的年份（含）
 *    start     起点名称
 *    finish    终点名称
 *    startLL   起点坐标 [纬度, 经度]
 *    finishLL  终点坐标 [纬度, 经度]
 *    note      变化说明（会显示在录入页）
 *
 *  未列在此处的赛事 = 起终点多年未变，直接用赛事本身的字段。
 *  数据核对时间：2026-10
 * ============================================================
 */
const ROUTE_HISTORY = {
  // 北京马拉松：2023 年起改走西三环—学院路—奥林西路，终点回到奥体中心区景观大道
  bj: [
    {
      from: 2023,
      start: '天安门广场', finish: '奥林匹克中心区景观大道',
      startLL: [39.9087, 116.3975], finishLL: [40.0009, 116.3875],
      note: '2023 年起改走西三环—学院路—奥林西路，30 公里后进入奥森，终点在景观大道'
    },
    {
      from: 1981,
      start: '天安门广场', finish: '奥林匹克公园庆典广场',
      startLL: [39.9087, 116.3975], finishLL: [40.0053, 116.3926],
      note: '2019 年及以前的老路线，终点在庆典广场'
    }
  ],

  // 上海马拉松：2020 年因上海体育场改造改到徐汇滨江，2025 年回归上海体育场
  sh: [
    {
      from: 2025,
      start: '外滩金牛广场', finish: '上海体育场',
      startLL: [31.2401, 121.4905], finishLL: [31.1830, 121.4370],
      note: '回归经典赛道，终点重回上海体育场'
    },
    {
      from: 2020,
      start: '外滩金牛广场', finish: '徐汇滨江西岸艺术中心',
      startLL: [31.2401, 121.4905], finishLL: [31.1720, 121.4620],
      note: '体育场改造期间，终点临时设于徐汇滨江西岸艺术中心'
    },
    {
      from: 1996,
      start: '外滩金牛广场', finish: '上海体育场',
      startLL: [31.2401, 121.4905], finishLL: [31.1830, 121.4370],
      note: '经典路线'
    }
  ],

  // 广州马拉松：2024 年起起点由花城广场改为天河体育中心
  gz: [
    {
      from: 2024,
      start: '天河体育中心南广场', finish: '海心沙亚运公园',
      startLL: [23.1405, 113.3245], finishLL: [23.1066, 113.3240],
      note: '起点迁至天河体育中心，沿「一江两岸」跑向海心沙'
    },
    {
      from: 2012,
      start: '花城广场', finish: '海心沙亚运公园',
      startLL: [23.1195, 113.3245], finishLL: [23.1066, 113.3240],
      note: '老路线，花城广场起跑'
    }
  ],

  // 无锡马拉松：2023 年起终点由无锡体育中心改为太湖国际博览中心
  wx: [
    {
      from: 2023,
      start: '太湖大道隐秀路路口', finish: '无锡太湖国际博览中心',
      startLL: [31.5385, 120.2540], finishLL: [31.4600, 120.3390],
      note: '全马终点改为太湖国际博览中心；半马终点为江南大学体育中心'
    },
    {
      from: 2014,
      start: '太湖大道', finish: '无锡体育中心',
      startLL: [31.5385, 120.2540], finishLL: [31.5680, 120.2900],
      note: '老路线，终点在无锡体育中心'
    }
  ],

  // 杭州马拉松：2019 年起终点由黄龙体育中心改为奥体中心体育场（大莲花）
  hz: [
    {
      from: 2019,
      start: '黄龙体育中心', finish: '杭州奥体中心体育场',
      startLL: [30.2650, 120.1290], finishLL: [30.2280, 120.2270],
      note: '终点为大莲花；半马终点市民广场。2026 年跨江改走彭埠大桥'
    },
    {
      from: 1987,
      start: '黄龙体育中心', finish: '黄龙体育中心',
      startLL: [30.2650, 120.1290], finishLL: [30.2650, 120.1290],
      note: '老路线，回到黄龙体育中心'
    }
  ],

  // 深圳马拉松：2023 年起终点由深圳湾体育中心改为宝安海滨广场
  sz: [
    {
      from: 2023,
      start: '深圳市民中心', finish: '宝安海滨广场',
      startLL: [22.5455, 114.0545], finishLL: [22.5560, 113.8790],
      note: '沿深南大道一路向西，终点设在宝安海滨广场'
    },
    {
      from: 2013,
      start: '深圳市民中心', finish: '深圳湾体育中心',
      startLL: [22.5455, 114.0545], finishLL: [22.5180, 113.9450],
      note: '老路线，终点在深圳湾体育中心'
    }
  ],

  // 武汉马拉松：2026 年全马终点首次改到青山江滩
  wh: [
    {
      from: 2026,
      start: '沿江大道三阳路口', finish: '青山江滩',
      startLL: [30.6020, 114.3080], finishLL: [30.6280, 114.4160],
      note: '全马终点首次落户青山江滩，首次串起武汉全部中心城区；半马终点省图书馆'
    },
    {
      from: 2016,
      start: '汉口江滩', finish: '武汉体育中心',
      startLL: [30.6020, 114.3080], finishLL: [30.5020, 114.1660],
      note: '老路线，终点在武汉体育中心'
    }
  ],

  // 张掖临泽马拉松：2026 年起起终点整体搬到丹霞景区北门的七彩镇广场
  zy: [
    {
      from: 2026,
      start: '七彩镇广场', finish: '七彩镇广场',
      startLL: [38.9759, 100.0646], finishLL: [38.9759, 100.0646],
      note: '2026 年起主场搬到七彩镇广场（丹霞景区北门），半马终点也回到了七彩镇'
    },
    {
      from: 2016,
      start: '丹霞广场', finish: '丹霞广场',
      startLL: [39.1520, 100.1640], finishLL: [39.1520, 100.1640],
      note: '早年在临泽县城的丹霞广场起跑，半马终点在丹霞口文旅小镇'
    }
  ]
};

/**
 * 取某场赛事在某一年实际使用的起终点
 * @param {string} raceId 赛事 id
 * @param {number} year   比赛年份
 * @returns {{start,finish,startLL,finishLL,note,from,hasHistory,isLatest}}
 */
function resolveRoute(raceId, year) {
  const race = RACE_MAP[raceId];
  const versions = ROUTE_HISTORY[raceId];
  const now = new Date().getFullYear();
  const y = Number(year) || now;

  if (!race) {
    return { start: '', finish: '', startLL: null, finishLL: null, note: '', from: y, hasHistory: false, isLatest: true };
  }

  if (!versions || !versions.length) {
    return {
      start: race.start, finish: race.finish,
      startLL: race.startLL, finishLL: race.finishLL,
      note: '', from: 0, hasHistory: false, isLatest: true
    };
  }

  // 版本按 from 倒序：找第一个 from <= y 的
  let hit = null;
  for (let i = 0; i < versions.length; i++) {
    if (versions[i].from <= y) { hit = versions[i]; break; }
  }
  // 比最早版本还早，就用最早版本并标注
  let tooEarly = false;
  if (!hit) {
    hit = versions[versions.length - 1];
    tooEarly = true;
  }

  return {
    start: hit.start,
    finish: hit.finish,
    startLL: hit.startLL,
    finishLL: hit.finishLL,
    note: hit.note || '',
    from: hit.from,
    hasHistory: true,
    isLatest: hit.from === versions[0].from,
    tooEarly: tooEarly
  };
}

/** 内置赛事库版本（云端下发的版本更高时会覆盖它） */
const BUILTIN_VERSION = '2026.18';
const BUILTIN_UPDATED = '2026-11-18';

/** 当前生效的赛事库元信息：source = builtin（内置）/ cache（本地缓存）/ cloud（云端） */
const libraryMeta = {
  version: BUILTIN_VERSION,
  updated: BUILTIN_UPDATED,
  source: 'builtin'
};

/** 兼容旧引用 */
const RACES_VERSION = BUILTIN_VERSION;
const RACES_UPDATED = BUILTIN_UPDATED;

/** 取当前生效赛事库的元信息 */
function getMeta() {
  return {
    version: libraryMeta.version,
    updated: libraryMeta.updated,
    source: libraryMeta.source,
    count: RACES.length
  };
}

/** 版本号逐段按数字比较：'2026.11' > '2026.9' */
function compareVersion(a, b) {
  const pa = String(a === undefined || a === null ? '0' : a).split(/[.\-_]/);
  const pb = String(b === undefined || b === null ? '0' : b).split(/[.\-_]/);
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const x = parseInt(pa[i], 10) || 0;
    const y = parseInt(pb[i], 10) || 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

/**
 * 用下发的赛事库替换内置数据
 * ------------------------------------------------------------------
 * 关键：原地修改 RACES / RACE_MAP / ROUTE_HISTORY，不重新赋值。
 * 因为各页面在模块加载时就 require 了这些对象，只有原地改才能让它们
 * 立刻看到新数据，否则会出现「赛事库更新了但列表还是旧的」。
 *
 * @param {{version,updated,races,routeHistory,source}} payload
 * @returns {boolean} 是否替换成功
 */
function replaceLibrary(payload) {
  if (!payload || !Array.isArray(payload.races) || !payload.races.length) return false;

  const nextRaces = [];
  const nextMap = {};
  payload.races.forEach(function (r) {
    if (!r || !r.id || !r.name) return;
    nextRaces.push(r);
    nextMap[r.id] = r;
  });
  if (!nextRaces.length) return false;

  RACES.length = 0;
  nextRaces.forEach(function (r) { RACES.push(r); });

  Object.keys(RACE_MAP).forEach(function (k) { delete RACE_MAP[k]; });
  Object.keys(nextMap).forEach(function (k) { RACE_MAP[k] = nextMap[k]; });

  const hist = payload.routeHistory || {};
  Object.keys(ROUTE_HISTORY).forEach(function (k) { delete ROUTE_HISTORY[k]; });
  Object.keys(hist).forEach(function (k) { ROUTE_HISTORY[k] = hist[k]; });

  libraryMeta.version = payload.version ? String(payload.version) : libraryMeta.version;
  libraryMeta.updated = payload.updated ? String(payload.updated) : libraryMeta.updated;
  libraryMeta.source = payload.source || 'cloud';
  return true;
}

module.exports = {
  RACES, RACE_MAP, ROUTE_HISTORY, resolveRoute,
  RACES_VERSION, RACES_UPDATED, getMeta, replaceLibrary, compareVersion,
  TYPES, TYPE_MAP, REGIONS,
  GRADES, GRADE_MAP, gradeLabel
};


});