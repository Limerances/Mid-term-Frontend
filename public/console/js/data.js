// 35 子页 + 集群池 + 全局状态数据

window.HIPO_DATA = (function () {
  const pools = [
    { id: 'pool_th_yanghailong', cluster: '天河', host: '192.168.10.x', user: 'yanghailong', status: 'online', latency: 12 },
    { id: 'pool_th_xjtu_cx',     cluster: '迈创', host: '192.168.10.x', user: 'xjtu_cx',     status: 'online', latency: 18 },
    { id: 'pool_th_penglin',     cluster: '迈创', host: '192.168.10.x', user: 'penglin_lxx', status: 'online', latency: 21 },
    { id: 'pool_hg_buaa',        cluster: '海光', host: '60.245.128.14:65010', user: 'buaa_hipo', status: 'online', latency: 64 },
    { id: 'pool_hg_dtune',       cluster: '海光', host: '60.245.128.14:65010', user: 'dtune',     status: 'online', latency: 67 },
    { id: 'pool_hg_wangxg',      cluster: '海光', host: '60.245.128.14:65010', user: 'wangxg',    status: 'busy',   latency: 71 },
    { id: 'pool_hg_wangjh',      cluster: '海光', host: '60.245.128.14:65010', user: 'wangjh',    status: 'online', latency: 69 },
    { id: 'pool_gpu7',           cluster: 'GPU7', host: '10.254.46.25',        user: 'huoda',     status: 'online', latency: 8  },
  ];

  // 程序条目：name, cmdHint, results[] (image|text)
  const P = (name, results) => ({ name, results });

  const part1 = [
    { id: 'part1_sub1', title: '海光统一采集接口', platform: '东方', app: 'MISA-MD', scale: '2N · 8DCU · 2112核', pool: 'pool_hg_buaa',
      desc: {
        考核: '统一接口子模块实现性能数据采集功能',
        中期: '在海光平台上完成统一接口的实现与功能验证',
        完成: '统一接口在海光平台稳定运行 ≥ 100h，覆盖 PMU / SVE / 内存事件',
        简介: '通过统一封装的 perf-pool 接口在海光 DCU 上采集应用的性能事件、调用栈与硬件计数器',
        演示: '演示平台 东方 · 演示规模 2 节点 8 DCU 2112 核 · 演示应用 MISA-MD',
      },
      programs: [
        P('海光统一采集 · 默认事件集', [
          { type: 'text', label: '采集事件摘要', file: 'summary.txt' },
          { type: 'image', label: '事件计数柱状图', file: 'events_bar.png' },
        ]),
        P('海光统一采集 · 自定义事件', [
          { type: 'text', label: '原始 perf 输出', file: 'perf_raw.txt' },
          { type: 'image', label: '事件分布饼图', file: 'events_pie.png' },
        ]),
      ],
    },
    { id: 'part1_sub2', title: '迈创统一采集接口', platform: '天河', app: 'MISA-MD', scale: '2N · 8DSP · 3296核', pool: 'pool_th_yanghailong',
      desc: { 考核:'迈创平台统一接口实现性能采集功能', 中期:'完成迈创 DSP 上 perf 适配', 完成:'稳定运行 ≥ 100h，事件类型 ≥ 40', 简介:'通过 perf-pool 接口在迈创 DSP 上采集事件、调用栈、显存读写', 演示:'演示平台 天河 · 2 节点 8 DSP 3296 核 · MISA-MD' },
      programs: [P('迈创统一采集', [{type:'text',label:'采集摘要',file:'summary.txt'},{type:'image',label:'DSP 利用率',file:'dsp_util.png'}])],
    },
    { id: 'part1_sub3', title: '性能事件采样', platform: '迈创', app: 'MISA-MD', scale: '2N · 8DSP · 3296核', pool: 'pool_th_xjtu_cx',
      desc: { 考核:'统一接口子模块实现性能数据采集的功能', 中期:'完成性能事件采样及读取', 完成:'采样开销 ≤ 5%，事件 ≥ 21 类', 简介:'采集应用性能事件数据以及性能轨迹，并对性能事件数据进行读取与收集', 演示:'演示平台 迈创 · 2 节点 8 DSP 3296 核 · MISA-MD' },
      programs: [
        P('Sampling 性能事件采样及读取', [{type:'text',label:'MPI 读取结果',file:'mpi_read.txt'},{type:'image',label:'通信热力图',file:'comm_heat.png'}]),
        P('全节点性能轨迹', [{type:'text',label:'轨迹概要',file:'trace.log'},{type:'image',label:'轨迹甘特图',file:'gantt.png'}]),
      ],
    },
    { id: 'part1_sub4', title: '自适应进程采样', platform: '迈创', app: 'MISA-MD', scale: '10N · 40DSP · 16480核', pool: 'pool_th_xjtu_cx',
      desc: { 考核:'实现自适应采样减少冗余数据', 中期:'采样率自适应算法落地', 完成:'相比固定采样数据量减少 ≥ 60% 且关键事件无丢失', 简介:'依据进程行为相似度动态调整采样频率', 演示:'演示平台 迈创 · 10 节点 40 DSP 16480 核 · MISA-MD' },
      programs: [P('自适应采样', [{type:'text',label:'采样率变化',file:'rate.log'},{type:'image',label:'数据量对比',file:'cmp.png'}])],
    },
    { id: 'part1_sub5', title: '性能数据裁剪', platform: '迈创', app: 'MISA-MD', scale: '10N · 40DSP · 16480核', pool: 'pool_th_penglin',
      desc: { 考核:'实现性能数据规模可控', 中期:'冗余数据裁剪算法上线', 完成:'裁剪率 ≥ 70%，无损还原误差 ≤ 2%', 简介:'基于相似性与重要性指标裁剪冗余进程数据', 演示:'演示平台 迈创 · 10 节点 40 DSP 16480 核 · MISA-MD' },
      programs: [P('数据裁剪', [{type:'text',label:'裁剪报告',file:'trim.txt'},{type:'image',label:'前后体积对比',file:'size_cmp.png'}])],
    },
    { id: 'part1_sub6', title: '高效数据表示', platform: '迈创', app: 'MISA-MD', scale: '50N · 200DSP · 82400核', pool: 'pool_th_penglin',
      desc: { 考核:'实现高效压缩格式', 中期:'列存 + 字典编码方案', 完成:'压缩比 ≥ 5×，读取吞吐 ≥ 1GB/s', 简介:'采用面向 HPC 性能数据特征的列式存储与字典编码', 演示:'演示平台 迈创 · 50 节点 200 DSP 82400 核 · MISA-MD' },
      programs: [P('高效表示', [{type:'text',label:'压缩元数据',file:'meta.txt'},{type:'image',label:'压缩比分布',file:'ratio.png'}])],
    },
    { id: 'part1_sub7', title: '统一接口技术功能', platform: '迈创', app: 'MISA-MD', scale: '8N · 32DSP · 13184核', pool: 'pool_th_yanghailong',
      desc: { 考核:'多平台统一 API', 中期:'迈创/海光双适配', 完成:'同一份代码三平台运行', 简介:'统一接口对上层调优工具屏蔽底层差异', 演示:'演示平台 迈创 · 8 节点 32 DSP 13184 核 · MISA-MD' },
      programs: [P('统一接口验证', [{type:'text',label:'接口测试',file:'api.log'}])],
    },
    { id: 'part1_sub8', title: 'IOP 采集功能', platform: '419', app: 'IOP', scale: '3N · 3DCU · 864核', pool: 'pool_hg_dtune',
      desc: { 考核:'I/O 性能采集', 中期:'IOP 接口集成', 完成:'IOPS / 带宽 / 延迟三类全采', 简介:'IOP 工具采集分布式 I/O 性能事件', 演示:'演示平台 419 · 3 节点 3 DCU 864 核 · IOP' },
      programs: [P('IOP 采集', [{type:'text',label:'I/O 统计',file:'io.txt'},{type:'image',label:'IOPS 曲线',file:'iops.png'}])],
    },
    { id: 'part1_sub9', title: '数据提取', platform: '迈创', app: 'MISA-MD', scale: '50N · 200DSP · 82400核', pool: 'pool_th_penglin',
      desc: { 考核:'按需提取', 中期:'索引化提取', 完成:'任意时间窗 < 200ms 取回', 简介:'对采集后的大规模数据按时间/进程/事件维度索引提取', 演示:'演示平台 迈创 · 50 节点 200 DSP 82400 核 · MISA-MD' },
      programs: [P('数据提取', [{type:'text',label:'提取日志',file:'extract.log'}])],
    },
  ];

  const part2 = [
    { id:'part2_sub1', title:'程序调试信息获取', platform:'海光', app:'调用栈测试程序', scale:'1N · 4DCU · 1056核', pool:'pool_hg_buaa',
      desc:{考核:'调试信息获取',中期:'符号、行号、栈帧三类信息',完成:'覆盖 ≥ 95% 调试场景',简介:'获取程序调试信息（符号表、行号、栈帧）',演示:'1节点 4DCU 1056核'},
      programs:[P('调试信息获取',[{type:'text',label:'调试输出',file:'dbg.txt'}])] },
    { id:'part2_sub2', title:'技术开销轻量级测试', platform:'海光', app:'基础并行 π 计算', scale:'4N · 16DCU · 4224核', pool:'pool_hg_buaa',
      desc:{考核:'监测开销 ≤ 5%',中期:'pi 计算 baseline',完成:'≤ 3%',简介:'与无监测下运行进行对比测试',演示:'4节点 16DCU 4224核'},
      programs:[P('开销测试',[{type:'text',label:'对比报告',file:'cost.txt'},{type:'image',label:'开销柱状图',file:'cost.png'}])] },
    { id:'part2_sub3', title:'程序挂起监测', platform:'海光', app:'矩阵乘运算', scale:'4N · 16DCU · 4224核', pool:'pool_hg_dtune',
      desc:{考核:'挂起检测',中期:'死锁/活锁监测',完成:'误报率 ≤ 5%',简介:'实时监测程序运行状态，识别挂起场景',演示:'4N 16DCU 4224核'},
      programs:[P('挂起监测',[{type:'text',label:'监测日志',file:'hang.log'}])] },
    { id:'part2_sub4', title:'I/O 预测功能', platform:'419', app:'IOP', scale:'4N · 4DCU · 1134核', pool:'pool_hg_dtune',
      desc:{考核:'I/O 预测',中期:'回归模型 baseline',完成:'误差 ≤ 15%',简介:'对未来 I/O 行为进行预测',演示:'4N 4DCU 1134核'},
      programs:[P('I/O 预测',[{type:'image',label:'预测 vs 实际',file:'pred.png'}])] },
    { id:'part2_sub5', title:'编译器自动调优', platform:'海光', app:'DQMC_MPI', scale:'1N · 64核', pool:'pool_hg_wangxg',
      desc:{考核:'编译参数自动搜索',中期:'参数空间 ≥ 100',完成:'加速比 ≥ 1.5×',简介:'对编译参数空间自动调优',演示:'1N 64核'},
      programs:[P('编译器调优',[{type:'text',label:'参数搜索日志',file:'cc.log'},{type:'image',label:'性能收敛',file:'cc.png'}])] },
    { id:'part2_sub6', title:'计算性能自动调优', platform:'海光', app:'X-BLUE', scale:'2N · 8DCU · 2112核', pool:'pool_hg_buaa',
      desc:{考核:'计算调优',中期:'kernel 参数搜索',完成:'加速比 ≥ 1.8×',简介:'核函数计算性能自动调优',演示:'2N 8DCU 2112核'},
      programs:[P('计算调优',[{type:'text',label:'调优报告',file:'tune.txt'}])] },
    { id:'part2_sub7', title:'核函数计算性能自动建模', platform:'海光', app:'X-BLUE', scale:'1N · 1DCU · 288核', pool:'pool_hg_buaa',
      desc:{考核:'kernel 建模',中期:'分析模型落地',完成:'预测误差 ≤ 10%',简介:'对核函数性能自动建模',演示:'1N 1DCU 288核'},
      programs:[P('kernel 建模',[{type:'image',label:'模型拟合',file:'model.png'}])] },
    { id:'part2_sub8', title:'通信建模', platform:'迈创', app:'IMB MPI', scale:'16N · 1024核', pool:'pool_th_yanghailong',
      desc:{考核:'通信建模',中期:'LogGP 等模型',完成:'误差 ≤ 10%',简介:'对集合通信/点对点建模',演示:'16N 1024核'},
      programs:[P('通信建模',[{type:'image',label:'带宽模型',file:'bw.png'}])] },
    { id:'part2_sub9', title:'通信调优', platform:'迈创', app:'MISA-MD', scale:'16N · 1024核', pool:'pool_th_yanghailong',
      desc:{考核:'通信调优',中期:'集合通信替换',完成:'通信时间 ↓ ≥ 20%',简介:'依据建模结果替换更优通信原语',演示:'16N 1024核'},
      programs:[P('通信调优',[{type:'text',label:'调优记录',file:'comm.txt'}])] },
    { id:'part2_sub10', title:'IO 建模', platform:'迈创', app:'LAMMPS', scale:'16N · 1024核', pool:'pool_th_penglin',
      desc:{考核:'IO 建模',中期:'读写模式聚类',完成:'误差 ≤ 12%',简介:'对应用 I/O 行为建模',演示:'16N 1024核'},
      programs:[P('IO 建模',[{type:'image',label:'IO 时序',file:'io.png'}])] },
    { id:'part2_sub11', title:'IO 模型调优（一）', platform:'迈创', app:'LAMMPS', scale:'16N · 1024核', pool:'pool_th_penglin',
      desc:{考核:'调优',中期:'条带大小调优',完成:'IO 时间 ↓ ≥ 15%',简介:'依据 IO 模型调整 Lustre 条带',演示:'16N 1024核'},
      programs:[P('IO 调优一',[{type:'text',label:'调优结果',file:'io1.txt'}])] },
    { id:'part2_sub12', title:'IO 模型调优（二）', platform:'迈创', app:'LAMMPS', scale:'16N · 1024核', pool:'pool_th_penglin',
      desc:{考核:'调优',中期:'缓冲层级调优',完成:'IO 时间 ↓ ≥ 25%',简介:'引入聚合 I/O 与缓存',演示:'16N 1024核'},
      programs:[P('IO 调优二',[{type:'text',label:'调优结果',file:'io2.txt'}])] },
    { id:'part2_sub13', title:'性能监测统一接口', platform:'迈创', app:'处理器性能监测', scale:'1N · 1DSP · 409核', pool:'pool_th_xjtu_cx',
      desc:{考核:'统一接口',中期:'PAPI 适配',完成:'覆盖 100% 通用事件',简介:'对处理器性能监测统一接口',演示:'1N 1DSP 409核'},
      programs:[P('监测接口',[{type:'text',label:'接口测试',file:'mon.log'}])] },
    { id:'part2_sub14', title:'轻量级性能监测技术', platform:'迈创', app:'通信元数据工具', scale:'16N · 256核', pool:'pool_th_yanghailong',
      desc:{考核:'轻量化',中期:'元数据采集',完成:'开销 ≤ 3%',简介:'通信元数据的轻量监测',演示:'16N 256核'},
      programs:[P('轻量监测',[{type:'text',label:'元数据',file:'meta.txt'}])] },
    { id:'part2_sub15', title:'轻量级并行调试 & 失效定位', platform:'迈创', app:'栈合并工具', scale:'8N · 32核', pool:'pool_th_xjtu_cx',
      desc:{考核:'并行调试',中期:'栈合并',完成:'定位准确率 ≥ 90%',简介:'多进程栈合并定位失效进程',演示:'8N 32核'},
      programs:[P('并行调试',[{type:'text',label:'合并栈',file:'stack.txt'},{type:'image',label:'栈树',file:'tree.png'}])] },
    { id:'part2_sub16', title:'通用域性能监测接口测试', platform:'海光', app:'PAPI 通用域', scale:'1N · 1核', pool:'pool_hg_wangjh',
      desc:{考核:'通用域',中期:'PAPI 适配',完成:'通过率 100%',简介:'通用域性能监测接口测试',演示:'1N 1核'},
      programs:[P('通用域',[{type:'text',label:'测试报告',file:'papi.txt'}])] },
    { id:'part2_sub17', title:'加速域性能监测接口测试', platform:'海光', app:'PAPI 加速域', scale:'1N · 1DCU · 288核', pool:'pool_hg_wangjh',
      desc:{考核:'加速域',中期:'PAPI-ROCm 适配',完成:'通过率 100%',简介:'加速域性能监测接口测试',演示:'1N 1DCU 288核'},
      programs:[P('加速域',[{type:'text',label:'测试报告',file:'papi_acc.txt'}])] },
  ];

  const part3 = [
    { id:'part3_sub1', title:'内存分析功能测试', platform:'迈创', app:'MISA-MD（图）', scale:'8N · 32DSP · 13184核', pool:'pool_th_xjtu_cx',
      desc:{考核:'内存分析',中期:'内存事件聚合',完成:'热点识别准确率 ≥ 90%',简介:'内存访问行为分析',演示:'8N 32DSP 13184核'},
      programs:[P('内存分析',[{type:'image',label:'内存热点图',file:'mem.png'},{type:'text',label:'分析摘要',file:'mem.txt'}])] },
    { id:'part3_sub2', title:'性能轨迹分析功能测试', platform:'迈创', app:'MISA-MD', scale:'50N · 200DSP · 82400核', pool:'pool_th_penglin',
      desc:{考核:'轨迹分析',中期:'时空轨迹聚类',完成:'异常进程定位 ≥ 95%',简介:'性能轨迹聚类与可视化',演示:'50N 200DSP 82400核'},
      programs:[P('轨迹分析',[{type:'image',label:'轨迹甘特',file:'trace.png'}])] },
    { id:'part3_sub3', title:'通信分析', platform:'迈创', app:'MISA-MD（热力图）', scale:'50N · 200DSP · 82400核', pool:'pool_th_penglin',
      desc:{考核:'通信分析',中期:'热力图生成',完成:'识别瓶颈 ≥ 90%',简介:'进程间通信行为分析',演示:'50N 200DSP 82400核'},
      programs:[P('通信分析',[{type:'image',label:'通信热力图',file:'heat.png'}])] },
    { id:'part3_sub4', title:'噪音检测', platform:'迈创', app:'注入噪音 MISA-MD', scale:'50N · 200DSP · 82400核', pool:'pool_th_penglin',
      desc:{考核:'噪音检测',中期:'噪音注入实验',完成:'识别率 ≥ 95%',简介:'通过注入噪音验证系统噪音检测能力',演示:'50N 200DSP 82400核'},
      programs:[P('噪音检测',[{type:'text',label:'噪音报告',file:'noise.txt'},{type:'image',label:'噪音分布',file:'noise.png'}])] },
    { id:'part3_sub5', title:'可拓展性瓶颈检测', platform:'迈创', app:'MISA-MD', scale:'50N · 200DSP · 82400核', pool:'pool_th_penglin',
      desc:{考核:'可扩展性',中期:'弱/强扩展曲线',完成:'瓶颈识别 ≥ 90%',简介:'分析应用扩展性瓶颈',演示:'50N 200DSP 82400核'},
      programs:[P('扩展性检测',[{type:'image',label:'扩展曲线',file:'scale.png'}])] },
    { id:'part3_sub6', title:'低效行为报告', platform:'迈创', app:'MISA-MD', scale:'50N · 200DSP · 82400核', pool:'pool_th_penglin',
      desc:{考核:'低效行为',中期:'报告自动生成',完成:'覆盖 ≥ 20 类低效模式',简介:'自动识别低效行为并生成报告',演示:'50N 200DSP 82400核'},
      programs:[P('低效行为',[{type:'text',label:'低效报告',file:'ineff.txt'}])] },
    { id:'part3_sub7', title:'故障定位', platform:'迈创', app:'注入故障 MISA-MD', scale:'10N · 40DSP · 16480核', pool:'pool_th_xjtu_cx',
      desc:{考核:'故障定位',中期:'故障注入',完成:'定位准确率 ≥ 95%',简介:'故障注入与自动定位',演示:'10N 40DSP 16480核'},
      programs:[P('故障定位',[{type:'text',label:'定位日志',file:'fault.txt'}])] },
    { id:'part3_sub8', title:'热点分析', platform:'迈创', app:'MISA-MD', scale:'8N · 32DSP · 13184核', pool:'pool_th_xjtu_cx',
      desc:{考核:'热点分析',中期:'函数级热点',完成:'top10 函数识别 ≥ 95%',简介:'识别函数级、循环级热点',演示:'8N 32DSP 13184核'},
      programs:[P('热点分析',[{type:'image',label:'热点火焰图',file:'flame.png'},{type:'text',label:'热点列表',file:'hot.txt'}])] },
    { id:'part3_sub9', title:'I/O 诊断功能', platform:'419', app:'IOP', scale:'1N · 1DCU · 264核', pool:'pool_hg_dtune',
      desc:{考核:'I/O 诊断',中期:'IO 模式识别',完成:'瓶颈识别 ≥ 90%',简介:'I/O 瓶颈识别与诊断',演示:'1N 1DCU 264核'},
      programs:[P('IO 诊断',[{type:'text',label:'诊断报告',file:'iodiag.txt'}])] },
  ];

  // 模拟「今天的运行历史」用作首页看板
  const today = [
    { pageId:'part1_sub3', status:'success', duration:42, time:'09:14', pool:'pool_th_xjtu_cx' },
    { pageId:'part2_sub6', status:'success', duration:127, time:'09:48', pool:'pool_hg_buaa' },
    { pageId:'part3_sub3', status:'failed',  duration:18, time:'10:21', pool:'pool_th_penglin' },
    { pageId:'part2_sub9', status:'success', duration:64, time:'10:55', pool:'pool_th_yanghailong' },
    { pageId:'part3_sub8', status:'running', duration:0,  time:'11:32', pool:'pool_th_xjtu_cx' },
    { pageId:'part1_sub5', status:'success', duration:33, time:'11:48', pool:'pool_th_penglin' },
  ];

  const DATA = {
    pools,
    parts: [
      { id:'part1', title:'性能数据采集与存储',         shortTitle:'性能采集', pages: part1 },
      { id:'part2', title:'轻量级调试与性能自动调优',   shortTitle:'调试调优', pages: part2 },
      { id:'part3', title:'性能数据智能分析诊断与优化', shortTitle:'智能诊断', pages: part3 },
    ],
    today,

    // -- 已加载/已合并的 page id 集合（避免重复 fetch）
    _loaded: Object.create(null),
    _pending: Object.create(null),

    /**
     * 整理所有 page 的索引（同步，仅返回内置元数据）。
     * 与原 bundle 行为一致 —— 调用方拿到 ref 后可继续操作。
     */
    findPage(id) {
      for (const p of this.parts) {
        const f = p.pages.find(pg => pg.id === id);
        if (f) return { part: p, page: f };
      }
      return null;
    },

    /**
     * 异步：从后端 /getPageInfo 拉真实数据并合并进内存 page 对象。
     *
     *   - 已经 loadPage 过的 id 直接 resolve；
     *   - 同一 id 并发只发一次请求；
     *   - 后端失败时回 fallback：返回 bundle 内置占位文案，让 UI 仍可工作（仅 desc / programs 为占位）。
     *
     * 返回值：与 findPage(id).page 同一对象引用（已就地 merge）。
     */
    async loadPage(id) {
      const ref = this.findPage(id);
      if (!ref) throw new Error('未知页面 id: ' + id);
      if (this._loaded[id]) return ref.page;
      if (this._pending[id]) { await this._pending[id]; return ref.page; }

      const task = (async () => {
        try {
          const info = await window.HIPO_API.getPageInfo(id);
          const adapted = window.HIPO_API.adaptPageInfo(info);
          // 合并：后端覆盖占位
          Object.assign(ref.page, adapted);
          this._loaded[id] = true;
        } catch (err) {
          console.warn('[HIPO_DATA] loadPage("' + id + '") 失败，使用占位：', err);
          this._loaded[id] = 'fallback';
        }
      })();
      this._pending[id] = task;
      try { await task; } finally { delete this._pending[id]; }
      return ref.page;
    },
  };

  return DATA;
})();
