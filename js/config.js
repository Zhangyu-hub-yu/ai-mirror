/* ============================================================
   AI智能镜 · 评价体系配置（config.js）
   4 张评分表结构化录入 + Sheet4 逐字话术库
   加载方式：普通 <script> 顺序加载，单一全局命名空间 window.AIM
   双击 index.html（file://）即可直接运行，无需本地服务器 / ES module
   ============================================================ */
window.AIM = window.AIM || {};
(function (AIM) {
  'use strict';

  /* ==================== 后台阈值配置（对齐 4 张评分表） ==================== */
const TH_DEFAULT = {
  /* 面部神态识别阈值 */
  smileBand1: 60, smileBand2: 45, smileBand3: 30, smileBand4: 15,   // 微笑占比档位边界%
  headDownBand1: 10, headDownBand2: 25, headDownBand3: 40, headDownBand4: 55,
  tenseBand1: 15, tenseBand2: 30, tenseBand3: 50, tenseBand4: 70,
  faceCamBand1: 85, faceCamBand2: 70, faceCamBand3: 55, faceCamBand4: 40,
  /* 教学交互识别阈值 */
  gazeStay: 0.8,                         // 环视有效切换停留时长（秒）
  turnAngle: 45,                         // 转向板书角阈值（度）
  leanAngle: 12,                         // 提问前倾角度阈值（度）
  /* 肢体手势识别阈值 */
  gestureAmpMin: 8,                      // 有效手势幅度下限（cm）
  badPostureBand1: 5, badPostureBand2: 15, badPostureBand3: 30, badPostureBand4: 50,
  jitterBand1: 5, jitterBand2: 15, jitterBand3: 30, jitterBand4: 50,
  /* 躯体姿态稳定性识别阈值 */
  swayBand1: 3, swayBand2: 6, swayBand3: 10, swayBand4: 15,          // 重心波动 cm
  headJitBand1: 0.5, headJitBand2: 1.0, headJitBand3: 1.8, headJitBand4: 2.5,
  swayPctBand1: 5, swayPctBand2: 15, swayPctBand3: 30, swayPctBand4: 50,
  footBand1: 5, footBand2: 10, footBand3: 20, footBand4: 30,         // 站位偏移 cm
  walkMask: 1.5,                         // 主动走位剔除窗口（秒）
  /* 改进度 & 校验 */
  improveStep: 10,                       // 改善幅度阈值(%)
  relapseMax: 2,                         // 旧问题复发判定次数
  scoreDrop: 5,                          // 得分回落阈值(分)
  minDuration: 120,                      // 最低有效试讲时长（秒）
  validTeachMin: 72                      // 有效教学行为占比达标线(%)
};
const TH_META = [
  ['smileBand1','微笑占比 · 优秀档（≥）',30,80,5,'%'],
  ['headDownBand1','低头看稿 · 满分档（≤）',5,20,1,'%'],
  ['tenseBand1','面部紧绷 · 满分档（≤）',5,25,1,'%'],
  ['faceCamBand1','面向镜头 · 满分档（≥）',70,95,5,'%'],
  ['gazeStay','环视有效切换停留时长',0.4,1.5,0.1,'秒'],
  ['leanAngle','提问前倾角度阈值',6,25,1,'°'],
  ['gestureAmpMin','有效手势幅度下限',4,15,1,'cm'],
  ['badPostureBand2','不良体态 · 第二档边界',8,25,1,'%'],
  ['jitterBand2','无意识抖动 · 第二档边界',8,25,1,'%'],
  ['swayBand2','重心波动 · 第二档边界',4,12,1,'cm'],
  ['headJitBand2','头部抖动频率 · 第二档边界',0.6,1.6,0.1,'次/秒'],
  ['footBand2','站位偏移 · 第二档边界',6,16,1,'cm'],
  ['walkMask','主动走位剔除窗口',0.5,3,0.5,'秒'],
  ['improveStep','改进度 · 改善幅度阈值',3,30,1,'%'],
  ['relapseMax','改进度 · 旧问题复发判定',1,6,1,'次'],
  ['scoreDrop','改进度 · 得分回落阈值',2,15,1,'分'],
  ['minDuration','最低有效试讲时长门槛',30,300,10,'秒'],
  ['validTeachMin','有效教学行为占比达标线',40,95,5,'%']
];

  /* ==================== 五大模块定义（顺序即权重顺序） ==================== */
const DIMS = [
  { key: 'S', name: '面部神态行为', icon: '☺', color: '#38C976', bg: '#E4F8ED',
    basis: '人脸表情识别 + 头部姿态检测 + 目标区域映射',
    intro: '采集微笑持续占比、低头看稿帧占比、面部紧绷时长占比、面向镜头时间占比，四项档位分直接相加，满分 100。' },
  { key: 'I', name: '教学交互行为', icon: '◉', color: '#3EBFF5', bg: '#E4F5FF',
    basis: '头部朝向欧拉角 + 躯干关键点 + 模拟学生区映射',
    intro: '采集环视切换频次、转向板书动作、提问前倾占比，含环视覆盖方位与转身完整性两项修正，修正只扣分不加分。' },
  { key: 'L', name: '肢体手势行为', icon: '✦', color: '#FF786B', bg: '#FFECE9',
    basis: '肩肘腕髋关键点序列 + 语义节点对齐',
    intro: '采集有效教学手势频次、不良体态占比、前倾倾听占比、无意识抖动占比，含手势幅度修正；主动走位不计入抖动。' },
  { key: 'T', name: '躯体姿态稳定性', icon: '◈', color: '#F5B73B', bg: '#FFF5DC',
    basis: '髋–肩–头关键点时序 + 抖动 / 位移分析',
    intro: '全为物理量：重心波动幅度、头部抖动频率、不必要晃动占比、站位偏移距离，含无意识挪步修正；走位先剔除。' },
  { key: 'M', name: '训练改进度', icon: '↗', color: '#A78BFA', bg: '#F1ECFE',
    basis: '跨场次纵向对比 · 不计入综合总分',
    intro: '不做单视频独立打分，依赖历史多轮原始指标库，展示本周 vs 上周对比与「已改善 / 仍待改 / 新出现」问题清单。' }
];
const LEVEL = [
  { cn: '优秀', cls: 'lv-ex', min: 85, tone: '肯定为主，点明可保持的习惯' },
  { cn: '良好', cls: 'lv-gd', min: 70, tone: '先肯定，再给 1 项具体调整动作' },
  { cn: '合格', cls: 'lv-ps', min: 60, tone: '温和提示，给 2 项可操作建议' },
  { cn: '待改进', cls: 'lv-wk', min: 0,  tone: '鼓励式引导，聚焦 1 个最关键动作' }
];

  /* ==================== 名师对标库（仅用指令指定的三位特级教师及课例） ==================== */
const MASTERS = {
  S: [
    { who:'于永正《珍珠鸟》', tag:'微笑 / 神态松弛', seg:'全程神态 / 提问环节', min:'约 03:00-05:00（提问环节）',
      key:'于永正 珍珠鸟 公开课',
      desc:'全程神态松弛温和，提问时面带浅笑，不刻意、不夸张，用平和神态降低学生紧张感。',
      point:'观察他提问时嘴角与眉眼的松弛状态，对照自己是否全程面部紧绷、持续皱眉。' },
    { who:'窦桂梅《秋天的怀念》', tag:'环视 / 目光分配', seg:'课堂互动环节', min:'约 05:00-08:00（互动问答）',
      key:'窦桂梅 秋天的怀念 公开课',
      desc:'依次看向不同位置学生，目光停留、呼应发言者，不盯教案，形成对话感。',
      point:'观察视线落点的切换与停留，练习在模拟学生区预设 3 个视线落点有序移动。' }
  ],
  I: [
    { who:'窦桂梅《秋天的怀念》', tag:'环视 / 目光分配', seg:'课堂互动环节', min:'约 05:00-08:00（互动问答）',
      key:'窦桂梅 秋天的怀念 公开课',
      desc:'课堂互动依次看向不同位置学生，停留、呼应发言者，不盯教案。',
      point:'看她如何把目光分给左 / 中 / 右三个方位，每次停留足够时间再切换。' },
    { who:'王崧舟《长相思》', tag:'倾听体态 / 前倾', seg:'学生发言环节', min:'约 06:00-09:00（品读交流）',
      key:'王崧舟 长相思 公开课',
      desc:'学生发言时微微俯身、上身前倾，肢体传递接纳感；提问后安静等待，不急着自问自答。',
      point:'观察他抛问后上身前倾并停两秒的动作，模仿"等你说"的姿态。' },
    { who:'于永正课例', tag:'板书转身', seg:'板书讲解环节', min:'约 08:00-10:00（板书处）',
      key:'于永正 板书 公开课',
      desc:'转身板书与讲解同步，写完即回身面向学生，髋肩同步整体转身。',
      point:'看转身是否整体到位、写完是否立刻回身，避免侧身代转。' }
  ],
  L: [
    { who:'于永正《珍珠鸟》', tag:'手势随语义', seg:'讲到鸟的动作时', min:'约 04:00-06:00（动作描写处）',
      key:'于永正 珍珠鸟 公开课',
      desc:'讲到鸟的动作时手势随语义落下，以肘部带动、不过胸过肩，自然不夸张。',
      point:'观察手势与关键词的对齐时机，以及手势停在胸前区域的克制幅度。' },
    { who:'王崧舟《长相思》', tag:'倾听体态 / 前倾', seg:'学生发言环节', min:'约 06:00-09:00（品读交流）',
      key:'王崧舟 长相思 公开课',
      desc:'开口手自然垂放，身体正对倾听对象；学生发言时微微俯身、上身前倾，姿态稳定。',
      point:'看双手自然垂放与前倾倾听的配合，对照自己是否抱臂或左右晃动。' }
  ],
  T: [
    { who:'于永正《珍珠鸟》', tag:'重心稳定', seg:'全程站立讲解', min:'约 02:00-05:00（讲读段）',
      key:'于永正 珍珠鸟 公开课',
      desc:'重心落在两脚之间，前倾只出现在倾听时，原地讲解身体安定无多余起伏。',
      point:'观察双脚支撑与重心位置，体会"脚下有根、膝盖微松"的稳定感。' },
    { who:'窦桂梅课例', tag:'站位稳定 / 走位时机', seg:'开口与提问 / 环节转换', min:'约 01:00-03:00（导入与过渡）',
      key:'窦桂梅 秋天的怀念 公开课',
      desc:'开口与提问时站位固定，走位只发生在环节转换处，不无意识后撤或换脚。',
      point:'区分"有意识走位"与"无意识挪步"，看她走位都发生在什么时机。' }
  ],
  M: [
    { who:'于永正《珍珠鸟》课堂实录', tag:'鼓励性评价语', seg:'学生发言后的评价', min:'约 05:00-07:00（评价处）',
      key:'于永正 珍珠鸟 课堂实录',
      desc:'「你能想到这一点，很了不起，谁愿意再补充？」以肯定与邀请代替否定式用语。',
      point:'回看自己前后两轮录像，对照是否减少了否定式表述、增加了鼓励性回应。' }
  ]
};

const MSTR = {
  smileGood: MASTERS.S[0], smileBad: MASTERS.S[0],
  headGood: MASTERS.S[1], headBad: MASTERS.S[1],
  tenseGood: MASTERS.S[0], tenseBad: MASTERS.S[0],
  camGood: MASTERS.S[1], camBad: MASTERS.S[1],
  gazeGood: MASTERS.I[0], gazeBad: MASTERS.I[0],
  turnGood: MASTERS.I[2], turnBad: MASTERS.I[2],
  askGood: MASTERS.I[1], askBad: MASTERS.I[1],
  gestGood: MASTERS.L[0], gestBad: MASTERS.L[0],
  postureGood: MASTERS.L[1], postureBad: MASTERS.L[1],
  listenGood: MASTERS.L[1], listenBad: MASTERS.L[1],
  jitterGood: MASTERS.L[1], jitterBad: MASTERS.L[1],
  swayGood: MASTERS.T[0], swayBad: MASTERS.T[0],
  headjGood: MASTERS.T[0], headjBad: MASTERS.T[0],
  bodysGood: MASTERS.T[0], bodysBad: MASTERS.T[0],
  footGood: MASTERS.T[1], footBad: MASTERS.T[1]
};

  /* ==================== 逐字话术库（Sheet4） ==================== */
  /* 4 张表 Sheet4 · 反馈话术库：31 行 × 3 套 = 93 条，逐字复制，未改一字
     时间戳占位符 【XX:XX-XX:XX】 原样保留，运行时 fillVer 替换为实际片段时间 */
  const SPEECH = {
    "S-01": { name:"正向表情（微笑）持续占比", v:["【XX:XX-XX:XX】神态柔和，微笑自然，有助于拉近与学生的距离。", "【XX:XX-XX:XX】你的面部状态松弛温和，自然的微笑能缓解学生答题的紧张。", "【XX:XX-XX:XX】柔和舒展的神态，更容易让学生愿意主动表达想法。"], trigger:"微笑占比 ≥ 45%", master:"于永正《珍珠鸟》：全程神态松弛温和，提问时面带浅笑，不刻意不夸张。" },
    "S-01-": { name:"正向表情不足（未达标触发）", v:["【XX:XX-XX:XX】本段表情偏平淡，可适当加入自然微笑。", "【XX:XX-XX:XX】这一段面部比较平，讲到提问和鼓励时可以稍微放松嘴角。", "【XX:XX-XX:XX】亲和不是刻意大笑，松弛自然的状态就足够拉近距离。"], trigger:"微笑占比 < 30%", master:"对照于永正课例：亲和是松弛有温度的状态，不是夸张表演。" },
    "S-02": { name:"低头看稿帧占比", v:["【XX:XX-XX:XX】本段目光与“学生”的连接较好，基本脱稿。", "【XX:XX-XX:XX】你能抬头看向学生区，眼神交流带来的对话感很明显。", "【XX:XX-XX:XX】目光投向学生的那一刻，课堂就变成了交流而不是宣讲。"], trigger:"低头占比 ≤ 25%", master:"窦桂梅《秋天的怀念》：依次看向不同位置学生，形成对话感。" },
    "S-02-": { name:"低头看稿过多（预警触发）", v:["【XX:XX-XX:XX】长时间低头看稿，缺少眼神互动，建议增加环视。", "【XX:XX-XX:XX】本段低头时间偏长，可以再熟悉一下内容，适当抬眼环视。", "【XX:XX-XX:XX】试着把关键句背下来，抬头看向“学生”，他们会更投入。"], trigger:"低头占比 > 40%", master:"对照窦桂梅课堂：优秀教师靠记忆与目光建立连接，不持续盯稿。" },
    "S-03": { name:"面部紧绷（无表情）时长占比", v:["【XX:XX-XX:XX】面部保持松弛，情绪随内容自然变化，状态良好。", "【XX:XX-XX:XX】讲到不同环节时，你的表情有跟着变化，这是很好的课堂节奏。", "【XX:XX-XX:XX】表情有起伏，学生能感受到你对内容的投入。"], trigger:"紧绷占比 ≤ 30%", master:"对照于永正课例：表情随内容自然流动，而非全程一个状态。" },
    "S-03-": { name:"面部紧绷过多（预警触发）", v:["【XX:XX-XX:XX】本段表情偏紧，可放松面部、放缓语速。", "【XX:XX-XX:XX】这一段面部有些绷，讲完一句可以停半秒，让表情松下来。", "【XX:XX-XX:XX】深呼吸一下，肩膀放松，脸上的紧张感会跟着消失。"], trigger:"紧绷占比 > 50%", master:"对照特级课例：紧绷会让学生不敢发言，松弛才有安全感。" },
    "S-04": { name:"面向镜头（模拟学生区）时间占比", v:["【XX:XX-XX:XX】目光覆盖学生区域均衡，具备课堂交流感。", "【XX:XX-XX:XX】你把视线分配给不同位置，让每个“学生”都有被关注的感觉。", "【XX:XX-XX:XX】有意识地面向学生区讲话，体现了面向全体的教学意识。"], trigger:"朝向占比 ≥ 70%", master:"窦桂梅课例：目光停留、呼应发言者，兼顾全场。" },
    "S-04-": { name:"朝向偏离过多（预警触发）", v:["【XX:XX-XX:XX】视线偏离学生区较多，建议面向模拟学生区域表达。", "【XX:XX-XX:XX】本段侧头、仰头偏多，可以把身体和头部一起转向学生区。", "【XX:XX-XX:XX】讲课时把镜头当作最后一排的学生，抬头说话会更有对象感。"], trigger:"朝向占比 < 55%", master:"对照常态课：长期侧对或背对，课堂对象感会丢失。" },
    "I-01": { name:"环视覆盖到位", v:["【XX:XX-XX:XX】环视有序，覆盖不同方位，课堂交流感明显。", "【XX:XX-XX:XX】你依次看向左、中、右，每个“学生”都被叫到过。", "【XX:XX-XX:XX】目光扫过全场的那一刻，课堂就活了。"], trigger:"≥4 次/分钟且覆盖 3 方位", master:"窦桂梅《秋天的怀念》：依次看向不同位置学生，停留、呼应发言者。" },
    "I-01-": { name:"环视不足（预警触发）", v:["【XX:XX-XX:XX】目光固定在一处，建议提问后看向其他方位。", "【XX:XX-XX:XX】这一段基本只看向一个方向，可以把视线往左右各挪一挪。", "【XX:XX-XX:XX】每抛一个问题，就换一个方向看，像真的在点人回答。"], trigger:"<2 次/分钟或仅覆盖 1 方位", master:"对照常态课：长期只看一处，学生会觉得与自己无关。" },
    "I-02": { name:"板书转向自然", v:["【XX:XX-XX:XX】转身指向板书区完整，讲解与板书联动。", "【XX:XX-XX:XX】你整体转身写板书，动作很干净，学生视线能跟上。", "【XX:XX-XX:XX】转身到位，黑板就真正成了课堂的一部分。"], trigger:"≥2 次且整体转身", master:"于永正课例：转身板书与讲解同步，写完即回身面向学生。" },
    "I-02-": { name:"缺少转向或侧身代转（预警触发）", v:["【XX:XX-XX:XX】板书动作不足或侧身代转，建议整体转身、写完回身。", "【XX:XX-XX:XX】可以整个人转过去写，写完再转回来，别侧着身子将就。", "【XX:XX-XX:XX】转身不用快，转稳再写，学生看得清，你也显得从容。"], trigger:"<1 次或无整体转身", master:"对照常态课：侧身板书会让背对学生的时段拉长，交流被打断。" },
    "I-03": { name:"提问前倾等待到位", v:["【XX:XX-XX:XX】提问后上前倾等待，姿态有邀请感。", "【XX:XX-XX:XX】你抛完问题身体往前送了一点，那一下就能让学生愿意开口。", "【XX:XX-XX:XX】前倾等于说“我在等你回答”，这个动作很有力量。"], trigger:"前倾占比 ≥50%", master:"王崧舟《长相思》：提问后上身前倾，安静等待，不急着自问自答。" },
    "I-03-": { name:"提问无前倾（预警触发）", v:["【XX:XX-XX:XX】提问时身体偏直，可适度前倾增强等待感。", "【XX:XX-XX:XX】问题抛出后，试着往前送一点上身，再停两秒。", "【XX:XX-XX:XX】不用弯腰，前倾一点、停一下，等待感就出来了。"], trigger:"前倾占比 <30%", master:"对照王崧舟课例：直立抛问加立刻接话，会取消学生的思考时间。" },
    "L-01": { name:"有效教学手势充足", v:["【XX:XX-XX:XX】手势指向清晰，和讲解内容同步，教学动作到位。", "【XX:XX-XX:XX】你在强调重点时配合了手势，学生更容易跟上你的思路。", "【XX:XX-XX:XX】有手势的课堂更有画面感，学生看得见你讲的内容。"], trigger:"≥2.0 次/分钟且幅度适中", master:"于永正《珍珠鸟》：讲到鸟的动作时，手势随语义落下，自然不夸张。" },
    "L-01-": { name:"教学手势偏少（预警触发）", v:["【XX:XX-XX:XX】本段手势偏少，可配合重点内容加入指向或摊手动作。", "【XX:XX-XX:XX】这一段主要靠语言推进，讲到关键词时可以抬手示意一下。", "【XX:XX-XX:XX】不用大幅动作，讲到“这里”“这样”时手轻轻一抬就够。"], trigger:"<1.0 次/分钟", master:"对照常态课：全程贴身垂手，讲解会显得静态、缺少画面感。" },
    "L-01b": { name:"手势幅度不当", v:["【XX:XX-XX:XX】手势幅度偏小或偏大，建议以肘部带动、不过肩为度。", "【XX:XX-XX:XX】动作可以再自然一点，用手肘带动，不要只动手腕或甩手臂。", "【XX:XX-XX:XX】让手势停在胸前这一块区域，观感最舒服，也不抢内容。"], trigger:"幅度判定为偏小或偏大", master:"对照特级课例：手势幅度克制，服务于语义，不做表演。" },
    "L-02": { name:"体态开阔稳定", v:["【XX:XX-XX:XX】体态开阔自然，没有抱臂、耸肩或左右晃动。", "【XX:XX-XX:XX】你站得稳、肩膀放得平，学生看着会有安全感。", "【XX:XX-XX:XX】稳定的站姿本身就是课堂秩序的一部分。"], trigger:"不良体态 ≤5%", master:"王崧舟《长相思》：开口手自然垂放，身体正对倾听对象，姿态稳定。" },
    "L-02-": { name:"封闭或晃动体态（预警触发）", v:["【XX:XX-XX:XX】出现抱臂/耸肩/左右晃动，建议调整为开放站姿。", "【XX:XX-XX:XX】这一段身体有点晃，可以双脚稍分开、重心放稳，肩放松。", "【XX:XX-XX:XX】把双手自然垂在身前，肩膀往下沉一点，整个人会松下来。"], trigger:"不良体态 >15%", master:"对照王崧舟倾听姿态：抱臂在特级公开课中极少出现，开放才有接纳感。" },
    "L-03": { name:"前倾倾听到位", v:["【XX:XX-XX:XX】倾听时上身前倾，传递出愿意接纳学生想法的态度。", "【XX:XX-XX:XX】学生发言时你身体微微向前，这个动作很有回应感。", "【XX:XX-XX:XX】前倾一点，学生就知道“老师在认真听我”。"], trigger:"前倾占比 ≥35%", master:"王崧舟《长相思》：学生发言时微微俯身、上身前倾，肢体传递接纳感。" },
    "L-03-": { name:"前倾不足（预警触发）", v:["【XX:XX-XX:XX】倾听环节身体偏直，可适度前倾增强回应感。", "【XX:XX-XX:XX】模拟学生回答时，试着把上身向前送一点，别站得太直。", "【XX:XX-XX:XX】不用弯腰，只需前倾十几度，学生就能感到被重视。"], trigger:"前倾占比 <20%", master:"对照王崧舟课例：直立倾听会削弱对话感，前倾才有陪伴姿态。" },
    "L-04": { name:"上身稳定，无多余小动作", v:["【XX:XX-XX:XX】上身稳定，无无意识抖动，画面干净。", "【XX:XX-XX:XX】你站得很稳，镜头里没有多余的小动作，观感舒服。", "【XX:XX-XX:XX】稳定的身体状态，会让课堂节奏也跟着稳下来。"], trigger:"抖动占比 ≤5%", master:"对照特级课例：稳定重心是无意识紧张感的第一道关。" },
    "L-04-": { name:"无意识抖动（预警触发）", v:["【XX:XX-XX:XX】出现高频小幅抖动，建议放松肩部、稳定重心。", "【XX:XX-XX:XX】肩膀有点小抖，可以先深呼吸，把重心落到双脚上。", "【XX:XX-XX:XX】微微抖动很常见，站稳、手放松，几次课就能改过来。"], trigger:"抖动占比 >15%", master:"对照常态课：紧张造成的小抖会被镜头放大，需先稳住重心。" },
    "T-01": { name:"重心稳定", v:["【XX:XX-XX:XX】重心稳定，站姿扎实，画面安定。", "【XX:XX-XX:XX】你站得很稳，身体没有多余的前后起伏。", "【XX:XX-XX:XX】稳定的重心让课堂显得从容，这是很扎实的基本功。"], trigger:"波动 ≤ 6cm", master:"于永正《珍珠鸟》：全程重心落在两脚之间，前倾只出现在倾听时。" },
    "T-01-": { name:"重心漂移（预警触发）", v:["【XX:XX-XX:XX】躯干重心摆动偏大，建议双脚分开、重心下沉。", "【XX:XX-XX:XX】这一段身体前后晃得比较多，把重心放到两脚中间会稳很多。", "【XX:XX-XX:XX】想象脚下有根，膝盖别锁死，微微松弛反而更稳。"], trigger:"波动 > 10cm", master:"对照常态课：重心漂移会让人显得紧张，也削弱课堂掌控感。" },
    "T-02": { name:"头部安定", v:["【XX:XX-XX:XX】头部平稳，无多余点动，观感自然。", "【XX:XX-XX:XX】你的头部很稳，视线落在学生身上时显得很专注。", "【XX:XX-XX:XX】头稳、眼稳，学生更容易跟着你的视线走。"], trigger:"抖动 ≤ 0.5次/秒", master:"王崧舟《长相思》：讲到情感处头部微动，但无持续晃动。" },
    "T-02-": { name:"头部抖动（预警触发）", v:["【XX:XX-XX:XX】头部小幅抖动偏多，建议放松颈部、稳定视线。", "【XX:XX-XX:XX】这一段头有点小晃，先把视线定在学生区，头就不容易跟着动。", "【XX:XX-XX:XX】看完一句再抬眼，视线有落点，头自然就稳了。"], trigger:"抖动 > 1.0次/秒", master:"对照常态课：频繁点头或晃头会分散学生对内容的注意。" },
    "T-03": { name:"无多余晃动", v:["【XX:XX-XX:XX】无多余身体晃动，讲解节奏清晰。", "【XX:XX-XX:XX】原地讲解时身体很安定，学生的注意力更容易留在内容上。", "【XX:XX-XX:XX】身体安定，语言的节奏就显出来了。"], trigger:"晃动占比 ≤ 5%", master:"于永正课例：讲读环节身体安坐或稳立，动作只服务语义。" },
    "T-03-": { name:"身体晃动（预警触发）", v:["【XX:XX-XX:XX】身体左右晃动偏多，建议原地讲解时收住上身。", "【XX:XX-XX:XX】这一段上身一直在摇，可以试试把双手轻搭身前，人自然就稳了。", "【XX:XX-XX:XX】想动的时候，把动作改成向前一步走近学生，比原地摇更自然。"], trigger:"晃动占比 > 16%", master:"对照特级课例：身体稳定与语言节奏配合，晃动会让课堂显松散。" },
    "T-04": { name:"站位稳定", v:["【XX:XX-XX:XX】站位稳定，双脚有支撑，没有下意识后撤。", "【XX:XX-XX:XX】你站的位置很稳，能感觉到讲台的支撑。", "【XX:XX-XX:XX】站定之后再开口，气场会明显不一样。"], trigger:"偏移 ≤ 5cm", master:"窦桂梅课例：开口与提问时站位固定，走位只发生在环节转换处。" },
    "T-04-": { name:"站位漂移（预警触发）", v:["【XX:XX-XX:XX】站位偏移偏大，建议在讲台标记基准点、原地讲解时站定。", "【XX:XX-XX:XX】这一段你不自觉往后挪了，可以在讲台贴个小标记提醒自己。", "【XX:XX-XX:XX】需要距离时往前一步走近学生，比不断后撤更有掌控感。"], trigger:"偏移 > 10cm 或挪步 > 2次/分钟", master:"对照窦桂梅课例：走位是有意识的调度，不是无意识后退。" },
  };

  /* ==================== 4 张评分表：档位 + 3 套话术库 ====================
     计分：按实测值落入哪一档直接取档位分，连续取档不叠加扣分；
     修正项只对已得档位分扣减，不额外加分，合计下限截断为 0。
     dir:'up' 表示值越大越好（>= 边界取该档，边界降序）；
     dir:'down' 表示值越小越好（<= 边界取该档，边界升序）。
     每指标：code / nm / weight / key(信号字段名) / unit / dir / tiers[[边界,档位分,判定说明]]
     sig: AI 原始信号说明；pos/neg: 3 套逐字话术 + 触发条件 + 名师对标 + 可执行动作
     ============================================================ */
const TABLES = {
  S: [
    { code:'S-01', nm:'正向表情（微笑）持续占比', weight:30, key:'smile', unit:'%', dir:'up',
      sig:'人脸表情识别：微笑持续帧数 / 总有效帧（浅笑、松弛有温度均计入）',
      tiers:[[60,30,'微笑自然贯穿课堂，亲和感稳定'],[45,24,'多数时段有微笑，个别段落表情回落'],[30,18,'偶有微笑，整体面部偏平淡'],[15,10,'面部表达稀少，学生难以感到温度'],[0,4,'几乎全程无积极表情，距离感明显']],
      pos:{ when:(v,t)=>v>=45, trigger:SPEECH["S-01"].trigger, master:MSTR.smileGood,
        v:SPEECH["S-01"].v },
      neg:{ when:(v,t)=>v<30, trigger:SPEECH["S-01-"].trigger, master:MSTR.smileBad,
        tip:'讲到提问与鼓励时主动放松嘴角，保持浅笑即可，无需刻意大笑。',
        v:SPEECH["S-01-"].v } },
    { code:'S-02', nm:'低头看稿帧占比', weight:25, key:'headDown', unit:'%', dir:'down',
      sig:'头部俯仰角度检测 + 视线落点判定（俯仰角低于阈值、视线落向稿件记为低头）',
      tiers:[[10,25,'基本脱稿，目光自由，交流感好'],[25,20,'偶尔看稿，属正常参考行为'],[40,14,'看稿偏多，抬眼交流断续'],[55,8,'长时间低头，学生视角只见头顶'],[999,2,'念稿式试讲，课堂对话感基本丢失']],
      pos:{ when:(v,t)=>v<=25, trigger:SPEECH["S-02"].trigger, master:MSTR.headGood,
        v:SPEECH["S-02"].v },
      neg:{ when:(v,t)=>v>40, trigger:SPEECH["S-02-"].trigger, master:MSTR.headBad,
        tip:'把开场与关键句背熟，讲这几句时抬头看向模拟学生区，减少盯稿。',
        v:SPEECH["S-02-"].v } },
    { code:'S-03', nm:'面部紧绷（无表情）时长占比', weight:25, key:'tense', unit:'%', dir:'down',
      sig:'人脸关键点位移 + 表情置信度（眉下压、口闭合无起伏、肌肉僵持记为紧绷）',
      tiers:[[15,25,'神态松弛，情绪随内容自然变化'],[30,20,'少数段落偏紧，可主动放松'],[50,14,'约半数时间表情固化，亲和感打折'],[70,8,'长期紧绷，容易让学生不敢发言'],[999,2,'表情几乎无变化，明显拉开师生距离']],
      pos:{ when:(v,t)=>v<=30, trigger:SPEECH["S-03"].trigger, master:MSTR.tenseGood,
        v:SPEECH["S-03"].v },
      neg:{ when:(v,t)=>v>50, trigger:SPEECH["S-03-"].trigger, master:MSTR.tenseBad,
        tip:'讲完一句停半秒、肩颈放松再接下一句，让表情随内容松下来。',
        v:SPEECH["S-03-"].v } },
    { code:'S-04', nm:'面向镜头（模拟学生区）时间占比', weight:20, key:'faceCam', unit:'%', dir:'up',
      sig:'头部朝向欧拉角 + 目标区域映射（朝向落在预设模拟学生区内记为面向）',
      tiers:[[85,20,'目光与"学生"连接充分'],[70,16,'大部分时间面向学生，偶有偏移'],[55,11,'朝向不稳，交流对象感偏弱'],[40,6,'频繁侧头或仰头，忽视学生区'],[0,1,'长期背对或侧对镜头，课堂对象感缺失']],
      pos:{ when:(v,t)=>v>=70, trigger:SPEECH["S-04"].trigger, master:MSTR.camGood,
        v:SPEECH["S-04"].v },
      neg:{ when:(v,t)=>v<55, trigger:SPEECH["S-04-"].trigger, master:MSTR.camBad,
        tip:'把身体与头部一起转向模拟学生区，把镜头当作最后一排学生。',
        v:SPEECH["S-04-"].v } }
  ],
  I: [
    { code:'I-01', nm:'头部环视切换频次（次/分，停留>0.8s 才计一次）', weight:35, key:'gazeFreq', unit:'次/分', dir:'up',
      sig:'头部朝向欧拉角 + 分区驻留时长（左 / 中 / 右切换，停留超过 0.8 秒计一次）',
      tiers:[[6,35,'环视频繁且覆盖不同方位，交流感强'],[4,28,'环视有序，个别环节停留偏长'],[2,20,'环视偏少，多数时间面向同一方向'],[1,11,'偶尔抬眼，基本单向输出'],[0,3,'几乎没有看向不同位置的动作']],
      pos:{ when:(v,t)=>v>=4, trigger:SPEECH["I-01"].trigger, master:MSTR.gazeGood,
        v:SPEECH["I-01"].v },
      neg:{ when:(v,t)=>v<2, trigger:SPEECH["I-01-"].trigger, master:MSTR.gazeBad,
        tip:'每抛出一个问题就换一个方位看，停留超过 0.8 秒再切换。',
        v:SPEECH["I-01-"].v } },
    { code:'I-02', nm:'身体转向板书动作次数（次/10分钟）', weight:30, key:'turnCount', unit:'次', dir:'up',
      sig:'躯干转向角度 + 手臂动作识别（须有真实转身，仅抬手比划不计）',
      tiers:[[3,30,'讲解与板书区联动自然，转身到位'],[2,24,'板书动作存在，频次略少'],[1,16,'仅一次转向，板书环节偏弱'],[0.5,10,'有动作但均为侧身代转，观感局促'],[0,4,'全程正对镜头，与黑板完全脱节']],
      pos:{ when:(v,t)=>v>=2, trigger:SPEECH["I-02"].trigger, master:MSTR.turnGood,
        v:SPEECH["I-02"].v },
      neg:{ when:(v,t)=>v<1, trigger:SPEECH["I-02-"].trigger, master:MSTR.turnBad,
        tip:'设计 1-2 处板书环节，整个人转过去写、写完立刻转回来面向学生。',
        v:SPEECH["I-02-"].v } },
    { code:'I-03', nm:'提问时身体前倾占比', weight:35, key:'leanAsk', unit:'%', dir:'up',
      sig:'躯干前倾角度（脊柱关键点连线）+ 提问环节标注对齐',
      tiers:[[70,35,'抛问后主动前倾等待，姿态有邀请感'],[50,28,'多数提问环节有前倾'],[30,20,'前倾不稳定，等待姿态偏弱'],[15,11,'极少前倾，提问后多为直立'],[0,4,'提问时后仰或后退，缺少等待感']],
      pos:{ when:(v,t)=>v>=50, trigger:SPEECH["I-03"].trigger, master:MSTR.askGood,
        v:SPEECH["I-03"].v },
      neg:{ when:(v,t)=>v<30, trigger:SPEECH["I-03-"].trigger, master:MSTR.askBad,
        tip:'抛出问题后上身向前送一点并停两秒，再接话，给学生思考时间。',
        v:SPEECH["I-03-"].v } }
  ],
  L: [
    { code:'L-01', nm:'有效教学手势频次（次/分）', weight:30, key:'gestureFreq', unit:'次/分', dir:'up',
      sig:'手腕 / 肘关节关键点位移序列 + 语义节点时间对齐（排除无意识抖手）',
      tiers:[[3,30,'手势与讲解同步，指向明确，节奏舒服'],[2,24,'手势较充分，个别环节可再配合语义'],[1,18,'有手势但偏少，讲解略显静态'],[0.5,11,'偶尔抬手，基本靠语言推进'],[0,4,'几乎无有效手势，画面缺少教学动作']],
      pos:{ when:(v,t)=>v>=2, trigger:SPEECH["L-01"].trigger, master:MSTR.gestGood,
        v:SPEECH["L-01"].v },
      neg:{ when:(v,t)=>v<1, trigger:SPEECH["L-01-"].trigger, master:MSTR.gestBad,
        tip:'讲到"这里 / 这样 / 重点"等关键词时抬手示意一下，以肘部带动。',
        v:SPEECH["L-01-"].v } },
    { code:'L-02', nm:'不良体态累计占比（抱臂+耸肩+左右晃）', weight:25, key:'badPosture', unit:'%', dir:'down',
      sig:'肩–肘–腕相对角度 + 髋部中心横向位移（抱臂 / 耸肩 / 躯干左右摆动）',
      tiers:[[5,25,'体态开阔稳定，无封闭或晃动动作'],[15,20,'偶有抱臂或耸肩，很快自行打开'],[30,14,'约四分之一时间体态偏紧或摆动'],[50,7,'较长时间封闭或晃动，观感明显'],[999,2,'体态持续松垮或紧绷，削弱课堂信任感']],
      pos:{ when:(v,t)=>v<=5, trigger:SPEECH["L-02"].trigger, master:MSTR.postureGood,
        v:SPEECH["L-02"].v },
      neg:{ when:(v,t)=>v>15, trigger:SPEECH["L-02-"].trigger, master:MSTR.postureBad,
        tip:'双脚稍分开、重心放稳，双手自然垂在身前，肩膀往下沉。',
        v:SPEECH["L-02-"].v } },
    { code:'L-03', nm:'身体前倾倾听姿态占比', weight:25, key:'leanListen', unit:'%', dir:'up',
      sig:'躯干前倾角度（脊柱关键点连线）+ 倾听环节标注对齐',
      tiers:[[50,25,'倾听时主动前倾，姿态温和有回应'],[35,20,'多数倾听环节有前倾动作'],[20,14,'前倾不稳定，回应感偏弱'],[10,8,'极少前倾，倾听多为直立倾听'],[0,3,'倾听时后仰或后退，缺少接纳姿态']],
      pos:{ when:(v,t)=>v>=35, trigger:SPEECH["L-03"].trigger, master:MSTR.listenGood,
        v:SPEECH["L-03"].v },
      neg:{ when:(v,t)=>v<20, trigger:SPEECH["L-03-"].trigger, master:MSTR.listenBad,
        tip:'模拟学生回答时把上身向前送十几度，不要站得太直或后仰。',
        v:SPEECH["L-03-"].v } },
    { code:'L-04', nm:'无意识抖动时长占比（过滤移步后）', weight:20, key:'jitter', unit:'%', dir:'down',
      sig:'肩部关键点高频抖动 + 髋部重心位移判定过滤（主动移步不计入）',
      tiers:[[5,20,'上半身稳定，无多余小动作'],[15,16,'偶有微抖，紧张感轻微'],[30,11,'小抖可被察觉，略显局促'],[50,5,'持续抖动，画面不够安定'],[999,1,'全程不稳，严重影响观感']],
      pos:{ when:(v,t)=>v<=5, trigger:SPEECH["L-04"].trigger, master:MSTR.jitterGood,
        v:SPEECH["L-04"].v },
      neg:{ when:(v,t)=>v>15, trigger:SPEECH["L-04-"].trigger, master:MSTR.jitterBad,
        tip:'先深呼吸，把重心落到双脚、肩膀放松，几次练习就能稳住。',
        v:SPEECH["L-04-"].v } }
  ],
  T: [
    { code:'T-01', nm:'躯干重心波动幅度（cm，剔除走位后）', weight:30, key:'swayCm', unit:'cm', dir:'down',
      sig:'髋部中心坐标时序 + 移动窗口标准差（只统计原地讲解时段，走位剔除）',
      tiers:[[3,30,'重心几乎不动，站姿扎实'],[6,24,'轻微调整，属自然生理摆动'],[10,17,'身体开始前后俯仰或侧移'],[15,9,'摆动明显，画面不稳'],[999,3,'大幅漂移，学生注意力被动作带走']],
      pos:{ when:(v,t)=>v<=6, trigger:SPEECH["T-01"].trigger, master:MSTR.swayGood,
        v:SPEECH["T-01"].v },
      neg:{ when:(v,t)=>v>10, trigger:SPEECH["T-01-"].trigger, master:MSTR.swayBad,
        tip:'双脚分开与肩同宽、重心放两脚中间，膝盖微松别锁死。',
        v:SPEECH["T-01-"].v } },
    { code:'T-02', nm:'头部关键点抖动频率（次/秒）', weight:20, key:'headJitter', unit:'次/秒', dir:'down',
      sig:'鼻尖 / 双耳关键点高频位移频次 + 主方向过滤（主动转头、点头不计）',
      tiers:[[0.5,20,'头部安定，无多余点动'],[1.0,16,'偶有微动，几乎不影响观感'],[1.8,11,'小幅晃动可被察觉'],[2.5,5,'持续抖头，画面明显不稳'],[999,1,'高频晃动，影响观看舒适度']],
      pos:{ when:(v,t)=>v<=0.5, trigger:SPEECH["T-02"].trigger, master:MSTR.headjGood,
        v:SPEECH["T-02"].v },
      neg:{ when:(v,t)=>v>1.0, trigger:SPEECH["T-02-"].trigger, master:MSTR.headjBad,
        tip:'先把视线定在模拟学生区，看完一句再抬眼，头就不容易跟着晃。',
        v:SPEECH["T-02-"].v } },
    { code:'T-03', nm:'不必要身体晃动占比', weight:30, key:'bodySway', unit:'%', dir:'down',
      sig:'躯干角速度 + 语义节点对齐（无讲解语义、无移动意图的摆动时长占比）',
      tiers:[[5,30,'基本无多余晃动'],[15,24,'局部片段有摇摆，很快收住'],[30,17,'约四分之一时间在晃'],[50,9,'较长时间晃动，节奏被打散'],[999,2,'全程摇摆，课堂观感松散']],
      pos:{ when:(v,t)=>v<=5, trigger:SPEECH["T-03"].trigger, master:MSTR.bodysGood,
        v:SPEECH["T-03"].v },
      neg:{ when:(v,t)=>v>16, trigger:SPEECH["T-03-"].trigger, master:MSTR.bodysBad,
        tip:'原地讲解时双手轻搭身前收住上身；想动就向前一步走近学生，别原地摇。',
        v:SPEECH["T-03-"].v } },
    { code:'T-04', nm:'双脚站位偏移距离（cm）', weight:20, key:'footOffset', unit:'cm', dir:'down',
      sig:'脚踝关键点坐标 + 重心投影比对（双脚落点中心相对基准位的偏移）',
      tiers:[[5,20,'站位稳定，双脚有支撑'],[10,16,'轻微调整站位，可接受'],[20,11,'站位明显漂移'],[30,5,'不断后撤或侧移'],[999,1,'站不住固定位置，画面失衡']],
      pos:{ when:(v,t)=>v<=5, trigger:SPEECH["T-04"].trigger, master:MSTR.footGood,
        v:SPEECH["T-04"].v },
      neg:{ when:(v,t)=>v>10, trigger:SPEECH["T-04-"].trigger, master:MSTR.footBad,
        tip:'在讲台贴个小标记提醒自己站定；需要距离时主动前进一步，不要无意识后撤。',
        v:SPEECH["T-04-"].v } }
  ]
};

  /* ==================== 修正项：只对已得档位分扣减，不额外加分 ==================== */
const FIXES = {
  I: [
    { code:'I-01b', nm:'环视覆盖方位修正', key:'gazeDirs',
      calc:(g)=> g.gazeDirs>=3 ? 0 : g.gazeDirs===2 ? -4 : -8,
      desc:(g)=> '覆盖 ' + g.gazeDirs + ' 个方位（左/中/右）',
      sig:'头部朝向分区驻留：覆盖左 / 中 / 右方位数' },
    { code:'I-02b', nm:'转身完整性修正', key:'turnFull',
      calc:(g)=> g.turnFull ? 0 : -5,
      desc:(g)=> g.turnFull ? '整体转身（髋肩同步）' : '仅转上半身 / 侧身代转',
      sig:'躯干转向角度 + 髋肩同步性判定' }
  ],
  L: [
    { code:'L-01b', nm:'手势幅度修正', key:'gestureAmp',
      calc:(g)=> g.gestureAmp==='适中' ? 0 : -4,
      desc:(g)=> '手势幅度：' + g.gestureAmp,
      sig:'肘–腕连线位移量（适中=肘部带动不过胸过肩）',
      v:SPEECH['L-01b'].v, trigger:SPEECH['L-01b'].trigger }
  ],
  T: [
    { code:'T-04b', nm:'无意识挪步 / 换重心次数修正', key:'stepCount',
      calc:(g)=> g.stepCount<=2 ? 0 : g.stepCount<=5 ? -3 : -6,
      desc:(g)=> '无意识挪步 ' + g.stepCount + ' 次/分钟',
      sig:'原地换脚 / 换重心高频次数（走位剔除后）' }
  ]
};

  /* ==================== 评语时间戳定位策略 ==================== */
const SEEK = {
  'S-01':['smile','max'], 'S-02':['headDown','max'], 'S-03':['tense','max'], 'S-04':['faceCam','min'],
  'I-01':['gazeFreq','min'], 'I-02':['turnCount','min'], 'I-03':['leanAsk','min'],
  'L-01':['gestureFreq','min'], 'L-02':['badPosture','max'], 'L-03':['leanListen','min'], 'L-04':['jitter','max'],
  'T-01':['swayCm','max'], 'T-02':['headJitter','max'], 'T-03':['bodySway','max'], 'T-04':['footOffset','max']
};

  AIM.CONFIG = {
    TH_DEFAULT: TH_DEFAULT, TH_META: TH_META,
    DIMS: DIMS, LEVEL: LEVEL, MASTERS: MASTERS, MSTR: MSTR,
    SPEECH: SPEECH, TABLES: TABLES, FIXES: FIXES, SEEK: SEEK
  };
})(window.AIM);
