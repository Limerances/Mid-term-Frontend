// 首页 · 总览看板
//   - 欢迎条 + 全局 KPI
//   - 三大模块进度卡
//   - 集群拓扑可视化 (SVG)
//   - 最近运行流（含 running 状态）

function HomePage({ data, navigate, runState }) {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 6 ? '凌晨' : hour < 12 ? '上午' : hour < 18 ? '下午' : '晚上';
  const totalPages = data.parts.reduce((a, p) => a + p.pages.length, 0);

  // aggregated module stats — derived from runState
  const stats = data.parts.map(p => {
    let ok = 0, fail = 0, run = 0;
    p.pages.forEach(pg => {
      const s = runState?.[pg.id]?.status;
      if (s === 'success') ok++;
      else if (s === 'failed') fail++;
      else if (s === 'running') run++;
    });
    return { id: p.id, title: p.title, short: p.shortTitle, total: p.pages.length, ok, fail, run };
  });
  const okAll = stats.reduce((a, s) => a + s.ok, 0);
  const failAll = stats.reduce((a, s) => a + s.fail, 0);
  const runAll = stats.reduce((a, s) => a + s.run, 0);

  // Recent runs derived from data.today (with statuses overridden by runState)
  const recent = data.today.map(r => {
    const live = runState?.[r.pageId];
    return { ...r, status: live?.status || r.status, duration: live?.duration ?? r.duration };
  });

  return (
    <div className="content home">
      {/* hero */}
      <div className="home-hero">
        <div className="home-greet">
          <span className="eyebrow"><span className="dot"></span>{greeting}好 · 演示系统在线</span>
          <h1>面向新一代国产超算系统的<br/>性能分析与调试调优软件工具</h1>
          <p>中期演示控制台 · 三大子模块 · 35 个演示子页面 · 8 个 SSH 连接池 · 远端集群命令实时编排</p>
        </div>
        <div className="home-overview">
          <div className="ov-row">
            <div className="ov-card">
              <div className="label">演示子页面</div>
              <div className="big">{totalPages}<span className="unit">/ 35</span></div>
              <div className="delta">part1·9 · part2·17 · part3·9</div>
            </div>
            <div className="ov-card">
              <div className="label">今日已运行</div>
              <div className="big">{okAll + failAll + runAll}<span className="unit">次</span></div>
              <div className="delta">↑ 23% vs 昨日</div>
            </div>
          </div>
          <div className="ov-row">
            <div className="ov-card">
              <div className="label">成功 · 进行中 · 失败</div>
              <div className="big">
                <span style={{ color: 'var(--ok)' }}>{okAll}</span>
                <span style={{ color: 'var(--text-dim)', fontSize: 22, margin: '0 6px' }}>·</span>
                <span style={{ color: 'var(--accent)' }}>{runAll}</span>
                <span style={{ color: 'var(--text-dim)', fontSize: 22, margin: '0 6px' }}>·</span>
                <span style={{ color: 'var(--danger)' }}>{failAll}</span>
              </div>
              <div className="delta">最近 24h 累计</div>
            </div>
            <div className="ov-card">
              <div className="label">在线 SSH 池</div>
              <div className="big">{data.pools.filter(p => p.status === 'online').length}<span className="unit">/ {data.pools.length}</span></div>
              <div className="delta">平均时延 {Math.round(data.pools.reduce((a,p)=>a+p.latency,0)/data.pools.length)} ms</div>
            </div>
          </div>
        </div>
      </div>

      {/* Three big modules */}
      <div className="section-h">
        <div>
          <div className="l">01 · 演示模块进度</div>
          <h2>三大子模块完成情况</h2>
        </div>
        <div style={{ display:'flex', gap: 8 }}>
          <button className="tb-btn"><Icon name="refresh" size={13} />刷新</button>
          <button className="tb-btn"><Icon name="download" size={13} />导出 CSV</button>
        </div>
      </div>
      <div className="modgrid">
        {stats.map((s, idx) => (
          <div key={s.id} className={`modcard p${idx + 1}`}>
            <div className="mh">
              <div>
                <div className="lbl">{`第${['一','二','三'][idx]}部分`}</div>
                <h3>{s.short}</h3>
                <div className="sub" style={{ marginTop: 4 }}>{s.title}</div>
              </div>
              <div className="pct">{Math.round((s.ok / s.total) * 100)}<span className="u">%</span></div>
            </div>
            <div className="lbar"><div className="fill" style={{ width: `${(s.ok / s.total) * 100}%` }}></div></div>
            <div className="stats">
              <div className="st"><div className={`v ok`}>{s.ok}</div><div className="l">成功</div></div>
              <div className="st"><div className={`v run`}>{s.run}</div><div className="l">运行中</div></div>
              <div className="st"><div className={`v fail`}>{s.fail}</div><div className="l">失败</div></div>
            </div>
            <div className="open" onClick={() => navigate(data.parts[idx].pages[0].id)}>
              进入模块 <Icon name="arrow" size={13} />
            </div>
          </div>
        ))}
      </div>

      {/* Topology + Recent runs */}
      <div className="section-h">
        <div>
          <div className="l">02 · 系统视图</div>
          <h2>SSH 连接池 → 远端集群拓扑</h2>
        </div>
        <div className="tag accent"><Icon name="network" size={12} />8 个连接池 / 4 个集群</div>
      </div>

      <div className="home-grid">
        <div className="topo">
          <ClusterTopology pools={data.pools} />
          <div className="topo-legend">
            <span className="it"><span className="swatch" style={{background:'var(--ok)'}}></span>online</span>
            <span className="it"><span className="swatch" style={{background:'var(--warn)'}}></span>busy</span>
            <span className="it"><span className="swatch" style={{background:'var(--danger)'}}></span>offline</span>
          </div>
        </div>

        <div className="recent">
          <div className="recent-h">
            <span className="ttl">最近运行</span>
            <span className="live">LIVE</span>
          </div>
          <div className="recent-list">
            {recent.map((r, i) => {
              const meta = data.findPage(r.pageId);
              const pool = data.pools.find(p => p.id === r.pool);
              if (!meta) return null;
              return (
                <div key={i} className="r-item" onClick={() => navigate(r.pageId)}>
                  <div className={`badge ${r.status === 'success' ? 'ok' : r.status === 'failed' ? 'fail' : 'run'}`}>
                    <Icon name={r.status === 'success' ? 'play' : r.status === 'failed' ? 'alert' : 'pulse'} size={13} />
                  </div>
                  <div className="info">
                    <div className="t">{meta.page.title}</div>
                    <div className="m">{pool?.cluster || ''} · {pool?.user || ''} · {meta.page.scale}</div>
                  </div>
                  <div className="dur">{r.status === 'running' ? '运行中…' : `${r.duration}s`}</div>
                  <div className="time">{r.time}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// SVG topology: browser → backend → 8 pools → 4 clusters
function ClusterTopology({ pools }) {
  const clusters = [
    { id: 'tianhe', name: '天河 / 迈创', host: '192.168.10.x', y: 60 },
    { id: 'haiguang', name: '海光', host: '60.245.128.14', y: 160 },
    { id: 'iop', name: '419 / IOP', host: '内网', y: 240 },
    { id: 'gpu7', name: 'GPU7', host: '10.254.46.25', y: 320 },
  ];
  // map pool → cluster
  const poolCluster = (p) => {
    if (p.id.startsWith('pool_th')) return 'tianhe';
    if (p.id === 'pool_hg_dtune') return 'iop'; // dtune routes to 419/IOP for demo
    if (p.id.startsWith('pool_hg')) return 'haiguang';
    if (p.id === 'pool_gpu7') return 'gpu7';
    return 'haiguang';
  };

  const statusColor = (s) => s === 'online' ? 'var(--ok)' : s === 'busy' ? 'var(--warn)' : 'var(--danger)';

  return (
    <svg viewBox="0 0 760 380" className="topo-svg" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id="flow" x1="0" x2="1">
          <stop offset="0" stopColor="oklch(0.68 0.18 285 / 0)" />
          <stop offset="0.5" stopColor="oklch(0.68 0.18 285 / 0.8)" />
          <stop offset="1" stopColor="oklch(0.68 0.18 285 / 0)" />
        </linearGradient>
        <marker id="dot" viewBox="0 0 6 6" markerWidth="6" markerHeight="6" refX="3" refY="3">
          <circle cx="3" cy="3" r="2" fill="var(--primary)" />
        </marker>
      </defs>

      {/* Frontend block */}
      <g>
        <rect x="20" y="160" width="130" height="64" rx="10" fill="var(--bg-2)" stroke="var(--line)" />
        <text x="85" y="186" textAnchor="middle" fontSize="13" fill="var(--text-mute)" fontFamily="var(--font-mono)">FRONTEND</text>
        <text x="85" y="208" textAnchor="middle" fontSize="15" fill="var(--text)" fontWeight="600">浏览器 SPA</text>
      </g>

      {/* Backend block */}
      <g>
        <rect x="220" y="160" width="130" height="64" rx="10" fill="var(--bg-2)" stroke="var(--primary-line)" />
        <text x="285" y="186" textAnchor="middle" fontSize="12" fill="var(--primary)" fontFamily="var(--font-mono)">DJANGO · SSH POOL</text>
        <text x="285" y="208" textAnchor="middle" fontSize="15" fill="var(--text)" fontWeight="600">AES-CBC 命令网关</text>
      </g>

      {/* Connection front → back */}
      <line x1="150" y1="192" x2="220" y2="192" stroke="url(#flow)" strokeWidth="2" />
      <text x="185" y="182" textAnchor="middle" fontSize="12" fill="var(--text-dim)" fontFamily="var(--font-mono)">SSE</text>

      {/* Pool nodes */}
      {pools.map((p, i) => {
        const x = 420;
        const y = 24 + i * 44;
        return (
          <g key={p.id}>
            <line x1="350" y1="192" x2={x} y2={y + 16} stroke="var(--line-2)" strokeDasharray="2 3" strokeWidth="1" />
            <rect x={x} y={y} width="160" height="32" rx="6" fill="var(--bg-2)" stroke="var(--line)" />
            <circle cx={x + 12} cy={y + 16} r="4.5" fill={statusColor(p.status)} />
            <text x={x + 23} y={y + 20} fontSize="12" fill="var(--text-2)" fontFamily="var(--font-mono)">{p.id.replace('pool_', '')}</text>
            <text x={x + 152} y={y + 20} fontSize="11.5" textAnchor="end" fill="var(--text-dim)" fontFamily="var(--font-mono)">{p.latency}ms</text>
            {/* line to cluster */}
            <line
              x1={x + 160} y1={y + 16}
              x2={620} y2={clusters.find(c => c.id === poolCluster(p)).y + 26}
              stroke="var(--line-2)" strokeDasharray="2 3" strokeWidth="1"
            />
          </g>
        );
      })}

      {/* Cluster nodes */}
      {clusters.map(c => (
        <g key={c.id}>
          <rect x="620" y={c.y} width="140" height="54" rx="8" fill="var(--panel-2)" stroke="var(--primary-line)" />
          <text x="690" y={c.y + 22} textAnchor="middle" fontSize="14" fill="var(--text)" fontWeight="600">{c.name}</text>
          <text x="690" y={c.y + 40} textAnchor="middle" fontSize="11.5" fill="var(--text-dim)" fontFamily="var(--font-mono)">{c.host}</text>
        </g>
      ))}
    </svg>
  );
}

window.HomePage = HomePage;
