// 通用子页面模板：描述卡 → 运行+Terminal → 结果网格
//   完整状态机：idle → preparing → running → fetching-results → success | failed
//   全部交互真实模拟：SSE 行流式追加、终端自动滚到底、结果加载骨架、可中止、可重放

const { useState: usePT, useEffect: useEPT, useRef: useRPT, useMemo: useMPT } = React;

/* ---------- 模拟终端输出脚本（按 page id 生成不同的真实日志） ---------- */
function buildScript(page, programIdx) {
  const program = page.programs[programIdx];
  const cluster = page.platform;
  const app = page.app;
  const scale = page.scale;

  const lines = [
    { t: 0,    cls: 'in',   text: `$ bash /public/buaa_hipo/mid/${page.id}/run.sh -p ${cluster} -n ${scale.split(' ')[0]}` },
    { t: 200,  cls: 'dim',  text: `[hipo] aes-cbc decrypted command (256 bytes)` },
    { t: 350,  cls: 'dim',  text: `[ssh ] ${cluster.toLowerCase()} :: connection established (${page.pool})` },
    { t: 500,  cls: '',     text: `[srun] Submitted batch job ${1024 + Math.floor(Math.random()*900)}` },
    { t: 800,  cls: 'dim',  text: `[hipo] allocating: ${scale}` },
    { t: 1100, cls: 'dim',  text: `[hipo] loading module : ${app.toLowerCase()}/1.7 mpi/3.1 hipo-tools/3.2` },
    { t: 1400, cls: '',     text: `[hipo] >>> ${program.name}` },
    { t: 1700, cls: '',     text: `[hipo] init perf-pool, events = 21, period = 1ms` },
    { t: 2100, cls: 'dim',  text: `[hipo] node00 [######------] 35%   t=00:00:08` },
    { t: 2500, cls: 'dim',  text: `[hipo] node00 [##########--] 67%   t=00:00:16` },
    { t: 2900, cls: 'dim',  text: `[hipo] node00 [############] 100%  t=00:00:24` },
    { t: 3200, cls: '',     text: `[hipo] gathering 8 collectives ...` },
    { t: 3500, cls: '',     text: `[hipo] performance trace captured (${(Math.random()*1.4+0.4).toFixed(2)} GB)` },
    { t: 3800, cls: 'dim',  text: `[hipo] writing results to /public/buaa_hipo/mid/${page.id}/out/` },
    { t: 4100, cls: 'warn', text: `[hipo] note: 2 ranks took >2σ longer than median (rank 17, 42)` },
    { t: 4400, cls: '',     text: `[done] elapsed = ${Math.floor(Math.random()*30+30)}s · exit = 0` },
  ];
  return lines;
}

/* ---------- 单个 Result 卡（图 / 文）---------- */
//   item.content 由 fetchResults() 填充：
//     image → Blob URL（由 HIPO_API.getImage 创建）
//     text  → 后端文本
//   item.error / item.errMsg → 该项加载失败时的提示
function ResultCard({ item, page, loading }) {
  const [zoom, setZoom] = usePT(false);
  const hasContent = !!item.content && !item.error;
  return (
    <div className="result">
      <div className="result-head">
        <div>
          <div className="l">{item.type === 'image' ? 'IMAGE' : 'TEXT'}</div>
          <div className="lbl">{item.label}</div>
        </div>
        <div className="acts">
          {item.type === 'image' && hasContent && (
            <a className="iconbtn" title="下载" href={item.content} download={item.label + '.png'}><Icon name="download" size={13} /></a>
          )}
          {item.type === 'image' && (
            <button title="放大" disabled={!hasContent} onClick={() => setZoom(z => !z)}><Icon name="fullscreen" size={13} /></button>
          )}
          {item.type === 'text' && hasContent && (
            <button title="复制" onClick={() => navigator.clipboard && navigator.clipboard.writeText(item.content)}><Icon name="copy" size={13} /></button>
          )}
        </div>
      </div>
      {item.type === 'image' ? (
        <div className="result-body image-wrap" onClick={() => hasContent && setZoom(z => !z)} style={{ cursor: hasContent ? 'zoom-in' : 'default' }}>
          {loading ? (
            <div className="skeleton"></div>
          ) : item.error ? (
            <div style={{ padding: 16, color: 'var(--danger)', fontSize: 12.5, lineHeight: 1.5 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, marginBottom: 4 }}>图片获取失败</div>
              <div style={{ color: 'var(--text-mute)' }}>{item.errMsg || '请检查后端 /getImage 与 SSH 连接'}</div>
            </div>
          ) : hasContent ? (
            <img src={item.content} alt={item.label} style={{ maxWidth:'100%', maxHeight:'100%', objectFit:'contain' }} />
          ) : (
            <div className="skeleton"></div>
          )}
        </div>
      ) : (
        <div className="result-body text">
          {loading
            ? '正在从远端 scp 文本结果…\n[hipo] please wait'
            : item.error
              ? '[error] ' + (item.errMsg || '文本获取失败')
              : (item.content || '（空）')}
        </div>
      )}

      {/* 简易放大蒙层 */}
      {zoom && item.type === 'image' && hasContent && (
        <div
          onClick={() => setZoom(false)}
          style={{ position:'fixed', inset:0, background:'oklch(0 0 0 / 0.78)', zIndex: 9000, display:'grid', placeItems:'center', cursor:'zoom-out', padding: 40 }}>
          <img src={item.content} alt={item.label}
            style={{ maxWidth:'92vw', maxHeight:'92vh', borderRadius: 6, boxShadow:'0 24px 64px -16px oklch(0 0 0 / 0.6)' }} />
        </div>
      )}
    </div>
  );
}

/* ---------- 用于占位的真假数据可视化 ---------- */
function FakeViz({ seed, kind }) {
  // 选择可视化类型：根据 label 关键词
  const k = (kind || '').toLowerCase();
  if (k.includes('热力图') || k.includes('heat')) return <Heatmap seed={seed} />;
  if (k.includes('柱') || k.includes('bar') || k.includes('对比') || k.includes('cmp')) return <BarChart seed={seed} />;
  if (k.includes('曲线') || k.includes('iops') || k.includes('curve') || k.includes('预测')) return <LineChart seed={seed} />;
  if (k.includes('饼') || k.includes('pie')) return <PieChart seed={seed} />;
  if (k.includes('火焰') || k.includes('flame')) return <FlameGraph seed={seed} />;
  if (k.includes('扩展') || k.includes('收敛') || k.includes('scale')) return <LineChart seed={seed} dual />;
  if (k.includes('甘特') || k.includes('gantt') || k.includes('轨迹')) return <Gantt seed={seed} />;
  if (k.includes('模型') || k.includes('拟合') || k.includes('model')) return <LineChart seed={seed} dual />;
  if (k.includes('栈树') || k.includes('tree')) return <CallTree seed={seed} />;
  return <BarChart seed={seed} />;
}
function rng(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); return ((h >>> 0) % 1000) / 1000; };
}
function Heatmap({ seed }) {
  const r = rng(seed);
  const n = 14;
  const cells = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) cells.push({ x, y, v: r() });
  return (
    <div className="viz">
      <svg viewBox={`0 0 ${n * 18} ${n * 18}`}>
        {cells.map((c, i) => (
          <rect key={i} x={c.x * 18} y={c.y * 18} width="17" height="17" rx="2"
            fill={`oklch(${0.32 + c.v * 0.5} ${0.06 + c.v * 0.16} ${275 - c.v * 80})`} />
        ))}
      </svg>
    </div>
  );
}
function BarChart({ seed }) {
  const r = rng(seed);
  const bars = Array.from({ length: 12 }, () => r() * 0.85 + 0.1);
  const max = Math.max(...bars);
  return (
    <div className="viz">
      <svg viewBox="0 0 360 220" preserveAspectRatio="none">
        <line x1="30" y1="200" x2="350" y2="200" stroke="var(--line-2)" />
        <line x1="30" y1="20" x2="30" y2="200" stroke="var(--line-2)" />
        {bars.map((b, i) => {
          const h = (b / max) * 160;
          return (
            <g key={i}>
              <rect x={30 + 4 + i * 27} y={200 - h} width="22" height={h} rx="2"
                fill={`oklch(0.68 0.18 ${260 + i * 8} / ${0.6 + b * 0.4})`} />
              <text x={30 + 15 + i * 27} y="215" textAnchor="middle" fontSize="11" fill="var(--text-dim)" fontFamily="var(--font-mono)">{`r${i}`}</text>
            </g>
          );
        })}
        <text x="30" y="14" fontSize="11" fill="var(--text-dim)" fontFamily="var(--font-mono)">×10⁹ cycles</text>
      </svg>
    </div>
  );
}
function LineChart({ seed, dual }) {
  const r = rng(seed);
  const n = 24;
  const a = Array.from({ length: n }, (_, i) => 0.3 + r() * 0.6 + Math.sin(i / 3) * 0.1);
  const b = dual ? Array.from({ length: n }, (_, i) => 0.4 + r() * 0.5 + Math.cos(i / 4) * 0.12) : null;
  const path = (arr) => arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${30 + i * 14} ${200 - v * 160}`).join(' ');
  const area = (arr) => path(arr) + ` L ${30 + (n - 1) * 14} 200 L 30 200 Z`;
  return (
    <div className="viz">
      <svg viewBox="0 0 360 220" preserveAspectRatio="none">
        {[0,1,2,3,4].map(g => (
          <line key={g} x1="30" y1={40 + g * 32} x2="350" y2={40 + g * 32} stroke="var(--line)" strokeDasharray="2 3"/>
        ))}
        <path d={area(a)} fill="var(--primary-soft)" />
        <path d={path(a)} fill="none" stroke="var(--primary)" strokeWidth="2"/>
        {b && <path d={path(b)} fill="none" stroke="var(--accent)" strokeWidth="2" strokeDasharray="4 3"/>}
      </svg>
    </div>
  );
}
function PieChart({ seed }) {
  const r = rng(seed);
  const slices = [r(), r(), r(), r(), r()];
  const sum = slices.reduce((a, b) => a + b, 0);
  let acc = 0;
  const cx = 110, cy = 110, R = 80;
  const arcs = slices.map((s, i) => {
    const a0 = (acc / sum) * Math.PI * 2 - Math.PI / 2; acc += s;
    const a1 = (acc / sum) * Math.PI * 2 - Math.PI / 2;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    return {
      d: `M ${cx} ${cy} L ${cx + Math.cos(a0) * R} ${cy + Math.sin(a0) * R} A ${R} ${R} 0 ${large} 1 ${cx + Math.cos(a1) * R} ${cy + Math.sin(a1) * R} Z`,
      fill: `oklch(0.68 0.18 ${250 + i * 25})`,
    };
  });
  return (
    <div className="viz">
      <svg viewBox="0 0 360 220">
        {arcs.map((a, i) => <path key={i} d={a.d} fill={a.fill} stroke="var(--panel)" strokeWidth="2" />)}
        {arcs.map((a, i) => (
          <g key={'l' + i} transform={`translate(230 ${30 + i * 30})`}>
            <rect width="12" height="12" rx="2" fill={a.fill}/>
            <text x="18" y="11" fontSize="12.5" fontFamily="var(--font-mono)" fill="var(--text-2)">event_{i}</text>
            <text x="120" y="11" fontSize="12.5" fontFamily="var(--font-mono)" fill="var(--text-mute)" textAnchor="end">{Math.round((slices[i]/sum)*100)}%</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
function FlameGraph({ seed }) {
  const r = rng(seed);
  const rows = 6;
  const items = [];
  for (let y = 0; y < rows; y++) {
    let x = 0;
    while (x < 320) {
      const w = 20 + r() * 80;
      items.push({ x: 20 + x, y: 30 + y * 26, w, h: 22, l: y });
      x += w + 1;
    }
  }
  return (
    <div className="viz">
      <svg viewBox="0 0 360 220">
        {items.map((i, k) => (
          <g key={k}>
            <rect x={i.x} y={i.y} width={i.w} height={i.h}
              fill={`oklch(${0.62 - i.l * 0.04} 0.16 ${50 - i.l * 8})`} stroke="oklch(0 0 0 / 0.15)" />
            {i.w > 38 && <text x={i.x + 5} y={i.y + 15} fontSize="11" fontFamily="var(--font-mono)" fill="oklch(0 0 0 / 0.6)">fn_{k}</text>}
          </g>
        ))}
      </svg>
    </div>
  );
}
function Gantt({ seed }) {
  const r = rng(seed);
  const lanes = 10;
  return (
    <div className="viz">
      <svg viewBox="0 0 360 220" preserveAspectRatio="none">
        {Array.from({ length: lanes }).map((_, l) => {
          const blocks = [];
          let x = 0;
          while (x < 320) {
            const w = 8 + r() * 40;
            blocks.push({ x: 30 + x, w, fill: r() > 0.7 ? 'var(--accent)' : r() > 0.5 ? 'var(--primary)' : 'var(--warn)' });
            x += w + 2 + r() * 8;
          }
          return (
            <g key={l}>
              <text x="0" y={28 + l * 18} fontSize="11" fontFamily="var(--font-mono)" fill="var(--text-dim)">p{l}</text>
              {blocks.map((b, i) => <rect key={i} x={b.x} y={22 + l * 18} width={b.w} height="12" rx="2" fill={b.fill} opacity="0.75"/>)}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
function CallTree({ seed }) {
  const r = rng(seed);
  return (
    <div className="viz">
      <svg viewBox="0 0 360 220">
        <g fontFamily="var(--font-mono)" fontSize="12" fill="var(--text-2)">
          <rect x="140" y="15" width="80" height="22" rx="4" fill="var(--primary-soft)" stroke="var(--primary-line)" />
          <text x="180" y="30" textAnchor="middle" fill="var(--primary)">main</text>
          {[0,1,2,3].map(i => (
            <g key={i}>
              <line x1="180" y1="37" x2={50 + i * 86} y2="65" stroke="var(--line-2)" />
              <rect x={20 + i * 86} y="65" width="68" height="20" rx="4" fill="var(--bg-2)" stroke="var(--line)" />
              <text x={54 + i * 86} y="79" textAnchor="middle">fn_l1_{i}</text>
              {[0,1].map(j => (
                <g key={j}>
                  <line x1={54 + i * 86} y1="85" x2={32 + i * 86 + j * 30} y2="115" stroke="var(--line-2)" />
                  <rect x={20 + i * 86 + j * 30} y="115" width="24" height="18" rx="3"
                    fill={r() > 0.7 ? 'var(--danger-soft)' : 'var(--bg-2)'} stroke="var(--line)" />
                </g>
              ))}
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
function fakeText(page, item) {
  const lbl = (item.label || '').toLowerCase();
  if (lbl.includes('mpi')) {
    return `# ${item.label} · pageId=${page.id}\n# 演示规模 ${page.scale}\n` +
      Array.from({ length: 8 }, (_, i) =>
        `rank=${i}  cycles=${(1 + Math.random() * 0.3).toFixed(2)}e9  inst=${(7 + Math.random() * 2).toFixed(2)}e8  ipc=${(0.6 + Math.random() * 0.3).toFixed(3)}`
      ).join('\n');
  }
  if (lbl.includes('调优') || lbl.includes('tune')) {
    return `# Auto-tuning report\n` +
      `target = ${page.app}\n` +
      `iter=01  param={tile:128,unroll:4}   time=12.34s\n` +
      `iter=02  param={tile:256,unroll:4}   time=10.81s   ↓ 12.4%\n` +
      `iter=03  param={tile:256,unroll:8}   time=09.27s   ↓ 24.9%  ★ best\n` +
      `iter=04  param={tile:512,unroll:8}   time=09.55s   ↓ 22.6%\n` +
      `iter=05  param={tile:256,unroll:16}  time=09.31s   ↓ 24.6%\n` +
      `\nspeedup vs baseline = 1.84×\nconverged in 5 iters`;
  }
  if (lbl.includes('栈') || lbl.includes('stack') || lbl.includes('trace')) {
    return `#0 0x7ffd  in __libc_recv ()\n#1 0x404a  in mpi_recv_impl  hipo.c:142\n#2 0x4131  in misa::comm::Halo::recv  halo.cpp:78\n#3 0x4520  in misa::core::Step::compute  step.cpp:212\n#4 0x4612  in main  main.cpp:38\n\n[fault] rank 17 stuck on recv > 12s\n[hint]  ranks {17, 42} share neighbor rank 23 which has high CPU load`;
  }
  if (lbl.includes('低效') || lbl.includes('ineff')) {
    return `# Low-efficiency behavior report\n[h1] load imbalance  ··  ranks {0,8,16,24} 22% slower\n[h2] late sender    ··  rank 17 -> rank 5  avg wait 3.4ms\n[h3] short message  ··  4231 sends < 64B (40% total)\n[h4] mpi_allreduce  ··  3 calls/loop, could be batched`;
  }
  return `# ${item.label}\n# pageId=${page.id}\nstatus = ok\nelapsed = ${Math.floor(Math.random() * 60 + 20)}s\noutput = /public/buaa_hipo/mid/${page.id}/out/${item.file || 'result.txt'}`;
}

/* ---------- 主组件 ---------- */
function PageTemplate({ page, part, partIdx, data, navigate, runState, setRunState }) {
  const [programIdx, setProgramIdx] = usePT(0);
  const [open, setOpen] = usePT(false);
  // state: 'idle' | 'running' | 'fetching' | 'success' | 'failed'
  const [phase, setPhase] = usePT(runState[page.id]?.status === 'success' ? 'success' : 'idle');
  const [lines, setLines] = usePT([]);
  const [t0, setT0] = usePT(null);
  const [elapsed, setElapsed] = usePT(0);
  const [progress, setProgress] = usePT(0);
  // resolvedResults 由 fetchResults() 填充；为 null 时下层用 page.programs[idx].results（无 content）渲染骨架
  const [resolvedResults, setResolvedResults] = usePT(null);
  // 切到新页时 page.programs 可能尚未由 loadPage 合并完成，这里跟踪一下加载态
  const [pageReady, setPageReady] = usePT(!!(page && page.programs && page.programs[0] && page.programs[0].cmd !== undefined));
  const termRef = useRPT(null);
  const tickerRef = useRPT(null);
  const abortRef = useRPT(null);    // 当前 SSE 的中止函数

  const program = page.programs[programIdx] || { name: '', results: [], cmd: '' };
  const pool = data.pools.find(p => p.id === page.pool);

  // reset when navigating to a new page —— 也异步触发 data.loadPage 拉真实后端数据
  useEPT(() => {
    cleanup();
    setProgramIdx(0); setLines([]); setProgress(0); setElapsed(0);
    setResolvedResults(null);
    setPhase(runState[page.id]?.status === 'success' ? 'success' : 'idle');

    // 异步加载真实 desc / programs
    setPageReady(false);
    let cancelled = false;
    data.loadPage(page.id).then(() => { if (!cancelled) setPageReady(true); })
      .catch(() => { if (!cancelled) setPageReady(true); });
    return () => { cancelled = true; cleanup(); };
  // eslint-disable-next-line
  }, [page.id]);

  function cleanup() {
    if (abortRef.current) { try { abortRef.current(); } catch (e) {} abortRef.current = null; }
    if (tickerRef.current) clearInterval(tickerRef.current);
    tickerRef.current = null;
  }
  useEPT(() => cleanup, []);

  // auto-scroll terminal
  useEPT(() => {
    if (termRef.current) termRef.current.scrollTop = termRef.current.scrollHeight;
  }, [lines]);

  /**
   * 拉取一组 result 的真实内容（image → Blob URL；text → 文本）
   * pathKey: 'path' (运行后) | 'backPath' (结果展示回放)
   */
  async function fetchResults(pathKey) {
    const items = program.results || [];
    if (items.length === 0) {
      setResolvedResults([]);
      return true;
    }
    setResolvedResults(items.map(r => ({ ...r, content: null })));  // 骨架

    const out = await Promise.all(items.map(async (r) => {
      const target = r[pathKey] || r.path || r.backPath;
      if (!target) return { ...r, error: true, errMsg: '路径未配置' };
      try {
        if (r.type === 'image') {
          const url = await window.HIPO_API.getImage(target, page.pool);
          return { ...r, content: url };
        } else if (r.type === 'text') {
          const text = await window.HIPO_API.getText(target, page.pool);
          return { ...r, content: text };
        }
        return { ...r, content: '(不支持的类型 ' + r.type + ')' };
      } catch (err) {
        return { ...r, error: true, errMsg: err.message };
      }
    }));
    setResolvedResults(out);
    return out.every(x => !x.error);
  }

  /**
   * 真实执行：
   *   replay=false → 通过 SSE 触发后端 /excute/{pool}/{aes(cmd)}/，逐行写入 Terminal，结束后拉 path
   *   replay=true  → 跳过执行，直接拉 backPath（演示回放）
   */
  function start(replay = false) {
    cleanup();
    setLines([]); setProgress(0); setElapsed(0);
    setResolvedResults(null);

    if (replay) {
      setPhase('fetching');
      setT0(Date.now());
      // 回放也跑一下 elapsed
      tickerRef.current = setInterval(() => setElapsed(e => e + 0.1), 100);
      setRunState(s => ({ ...s, [page.id]: { status: 'running', duration: 0 } }));
      fetchResults('backPath').then((ok) => {
        cleanup();
        setProgress(100);
        if (ok) {
          setPhase('success');
          setRunState(s => ({ ...s, [page.id]: { status: 'success', duration: Math.round((Date.now() - (t0 || Date.now())) / 1000) } }));
        } else {
          setPhase('failed');
          setRunState(s => ({ ...s, [page.id]: { status: 'failed', duration: 0 } }));
        }
      });
      setLines([{ text: '[replay] 跳过执行，直接从 backPath 加载缓存结果…', cls: 'dim' }]);
      return;
    }

    if (!program.cmd) {
      setPhase('failed');
      setLines([{ text: '[error] 当前程序无 cmd（后端 pageinfo 未配置）', cls: 'err' }]);
      setRunState(s => ({ ...s, [page.id]: { status: 'failed', duration: 0 } }));
      return;
    }

    setPhase('running');
    setT0(Date.now());
    setRunState(s => ({ ...s, [page.id]: { status: 'running', duration: 0 } }));

    // 前置日志
    setLines([
      { text: '$ bash ' + program.cmd, cls: 'in' },
      { text: '[hipo] AES-CBC encrypting command…', cls: 'dim' },
      { text: '[ssh ] connecting pool ' + page.pool + ' (' + (pool ? pool.host : '?') + ')', cls: 'dim' },
    ]);

    // elapsed tick
    tickerRef.current = setInterval(() => setElapsed(e => e + 0.1), 100);

    let lineCount = 0;
    abortRef.current = window.HIPO_API.streamExecute(page.pool, program.cmd, {
      onLine: (line) => {
        lineCount++;
        setLines(prev => [...prev, { text: line, cls: '' }]);
        // 简单进度估算：靠行数（0~95%）
        setProgress(Math.min(95, lineCount * 2));
      },
      onDone: () => {
        cleanup();
        setProgress(98);
        setPhase('fetching');
        setLines(prev => [...prev, { text: '[hipo] command finished, fetching results…', cls: '' }]);
        fetchResults('path').then((ok) => {
          setProgress(100);
          if (ok) {
            setPhase('success');
            const dur = Math.round((Date.now() - (t0 || Date.now())) / 1000);
            setRunState(s => ({ ...s, [page.id]: { status: 'success', duration: dur } }));
          } else {
            setPhase('failed');
            setLines(prev => [...prev, { text: '[error] 部分结果获取失败，查看上方各卡片', cls: 'err' }]);
            setRunState(s => ({ ...s, [page.id]: { status: 'failed', duration: 0 } }));
          }
        });
      },
      onError: (msg) => {
        cleanup();
        setPhase('failed');
        setLines(prev => [...prev, { text: msg || '[error] 执行失败', cls: 'err' }]);
        setRunState(s => ({ ...s, [page.id]: { status: 'failed', duration: Math.round(elapsed) } }));
      },
    });
  }

  function stop() {
    cleanup();
    setPhase('failed');
    setLines(l => [...l, { text: '[error] aborted by user (SIGINT)', cls: 'err' }]);
    setRunState(s => ({ ...s, [page.id]: { status: 'failed', duration: Math.round(elapsed) } }));
  }

  function reset() {
    cleanup();
    setLines([]); setProgress(0); setElapsed(0); setPhase('idle');
    setResolvedResults(null);
  }

  // KPI fields from description
  const descKeys = ['考核', '中期', '完成'];
  const desc = page.desc;

  return (
    <div className="content">
      {/* Header */}
      <div className="page-h">
        <div>
          <div className="eyebrow">
            <span>{`第${['一','二','三'][partIdx]}部分 · ${part.shortTitle}`}</span>
            <span style={{ color: 'var(--text-dim)' }}>/</span>
            <span style={{ color: 'var(--text-2)' }}>{page.id}</span>
          </div>
          <h1>{page.title}</h1>
          <p className="sub">{desc['简介']}</p>
        </div>
        <div className="page-h-side">
          <span className={`tag ${phase === 'success' ? 'ok' : phase === 'failed' ? 'danger' : phase === 'running' ? 'accent' : ''}`}>
            <Icon name={phase === 'success' ? 'play' : phase === 'failed' ? 'alert' : phase === 'running' ? 'pulse' : 'pulse'} size={11} />
            {phase === 'idle' ? '待运行' : phase === 'running' ? '运行中' : phase === 'fetching' ? '获取结果' : phase === 'success' ? '运行成功' : '运行失败'}
          </span>
        </div>
      </div>

      {/* KPI strip - 三大指标 */}
      <div className="kpis">
        {descKeys.map(k => (
          <div className="kpi" key={k}>
            <div className="label">
              <span>{k === '考核' ? '考核指标' : k === '中期' ? '中期指标' : '完成指标'}</span>
              {k === '中期' && <span className="pin"></span>}
            </div>
            <div className="val">{desc[k]}</div>
          </div>
        ))}
        <div className="kpi full alt">
          <div className="label">演示设置</div>
          <div className="setup-chips">
            <span className="s-chip"><span className="k">演示平台</span><span className="v">{page.platform}</span></span>
            <span className="s-chip"><span className="k">演示规模</span><span className="v">{page.scale}</span></span>
            <span className="s-chip"><span className="k">演示应用</span><span className="v">{page.app}</span></span>
            <span className="s-chip"><span className="k">连接池</span><span className="v">{pool?.id.replace('pool_', '')}</span></span>
          </div>
        </div>
      </div>

      {/* Run + Terminal */}
      <div className="run">
        <div className="card pane" style={{ padding: 0 }}>
          <div className="run-head">
            <div className="ttl"><Icon name="play" size={12} />运行测试程序</div>
            <div className="right">
              <span className="tag">{page.programs.length} 个程序</span>
            </div>
          </div>
          <div className="run-body">
            <div className="field">
              <label>选择测试程序</label>
              <div className="select" onClick={() => setOpen(o => !o)}>
                <div className="pname">{program.name}</div>
                <div className="phint">{program.results.length} 个结果输出 · {program.results.map(r => r.type).join(' / ')}</div>
                <Icon name="chevron" size={14} className="caret" style={{ transform: 'rotate(90deg)' }} />
                {open && (
                  <div className="select-list" onClick={e => e.stopPropagation()}>
                    {page.programs.map((p, i) => (
                      <div key={i} className="opt" onClick={() => { setProgramIdx(i); setOpen(false); reset(); }}>
                        <div>{p.name}</div>
                        <div className="ph">{p.results.length} 输出</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="btn-row">
              {phase === 'running' ? (
                <button className="btn danger" onClick={stop}><Icon name="stop" size={13} />中止运行</button>
              ) : (
                <button className="btn" onClick={() => start(false)}><Icon name="play" size={13} />运行</button>
              )}
              <button
                className="btn ghost"
                disabled={phase === 'running' || phase === 'fetching'}
                aria-disabled={phase === 'running' || phase === 'fetching'}
                onClick={() => start(true)}>
                <Icon name="replay" size={13} />结果展示
              </button>
            </div>

            <div className="run-meta">
              <div className="row"><span className="k">Pool</span><span className="v">{page.pool}</span></div>
              <div className="row"><span className="k">Host</span><span className="v">{pool?.host}</span></div>
              <div className="row"><span className="k">Elapsed</span><span className="v">{elapsed.toFixed(1)}s</span></div>
              <div className="row"><span className="k">Progress</span><span className="v">{progress}%</span></div>
              <div className="row" style={{ gridColumn: '1 / -1' }}>
                <div className="lbar" style={{ width: '100%' }}>
                  <div className="fill" style={{ width: `${progress}%` }}></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="card pane" style={{ padding: 0 }}>
          <div className="run-head">
            <div className="ttl"><Icon name="terminal" size={12} />Terminal · SSE Stream</div>
            <div className="right">
              <span className="tag mono">{page.pool}</span>
            </div>
          </div>
          <div className="term" style={{ borderTop: 0 }}>
            <div className="term-bar">
              <div style={{ display:'flex', alignItems:'center', gap: 10 }}>
                <div className="dots"><span></span><span></span><span></span></div>
                <span className="mono">{`hipo@${pool?.cluster || ''} :: ${page.id}`}</span>
              </div>
              <div className="right">
                <span className="status">
                  <span className={`status-dot ${phase === 'running' || phase === 'fetching' ? 'run' : phase === 'success' ? 'ok' : phase === 'failed' ? 'fail' : ''}`}></span>
                  {phase === 'running' ? 'streaming' : phase === 'fetching' ? 'fetching' : phase === 'success' ? 'completed' : phase === 'failed' ? 'errored' : 'idle'}
                </span>
              </div>
            </div>
            <div className="term-body" ref={termRef}>
              {lines.length === 0 && phase === 'idle' && (
                <div className="term-empty">点击「运行」开始执行。输出会通过 SSE 实时流入终端，结束后自动拉取图像/文本结果。</div>
              )}
              {lines.map((ln, i) => (
                <div key={i} className={`term-line ${ln.cls || ''}`}>
                  <span className="t">{i === 0 ? '$' : '·'}</span>
                  <span className="m">{ln.text}</span>
                </div>
              ))}
              {(phase === 'running' || phase === 'fetching') && (
                <div className="term-line"><span className="t">·</span><span className="m term-cursor"></span></div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="results">
        <div className="results-head">
          <div className="h">结果展示 · {program.results.length} 项输出</div>
          {phase === 'success' && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="tb-btn"><Icon name="download" size={13} />打包下载</button>
              <button className="tb-btn"><Icon name="copy" size={13} />复制路径</button>
            </div>
          )}
        </div>
        {(phase === 'idle' || (phase === 'failed' && !resolvedResults)) ? (
          <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text-mute)' }}>
            <div style={{ display:'inline-grid', placeItems:'center', width: 56, height: 56, borderRadius: 14, background:'var(--bg-2)', border:'1px solid var(--line)', marginBottom: 12 }}>
              <Icon name={phase === 'failed' ? 'alert' : 'image'} size={22} stroke={1.4} />
            </div>
            <div style={{ fontSize: 14, color: 'var(--text-2)' }}>
              {phase === 'failed' ? '运行失败 · 结果未生成' : '尚未运行 · 结果将在执行结束后从远端 scp 回本地展示'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 6, fontFamily: 'var(--font-mono)' }}>
              {phase === 'failed' ? '使用「运行」重试，或「结果展示」加载 backPath 演示数据' : '点击「运行」(走真实 SSE) 或「结果展示」(走 backPath)'}
            </div>
          </div>
        ) : (
          <div className="results-grid">
            {(resolvedResults || program.results).map((it, i) => (
              <ResultCard key={i} item={it} page={page} loading={phase === 'fetching' && !it.content && !it.error} />
            ))}
          </div>
        )}
      </div>

      {/* Recent history strip */}
      <div className="history-strip">
        <div className="hl">RECENT RUNS</div>
        <div className="items">
          {data.today.map((r, i) => {
            const meta = data.findPage(r.pageId);
            const status = runState[r.pageId]?.status || r.status;
            return (
              <div
                key={i}
                className={`hi ${status}`}
                onClick={() => navigate(r.pageId)}
                style={{ cursor:'pointer' }}>
                <span className="dot"></span>
                <span>{meta?.page.title}</span>
                <span style={{ color: 'var(--text-dim)' }}>· {r.time}</span>
              </div>
            );
          })}
        </div>
        <button className="tb-btn" onClick={() => navigate('home')}><Icon name="home" size={13} />返回看板</button>
      </div>
    </div>
  );
}

window.PageTemplate = PageTemplate;
