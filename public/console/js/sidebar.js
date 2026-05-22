// 侧边栏：分组折叠 + 搜索 + 实时运行状态指示
const { useState, useMemo } = React;

const PART_ICONS = { part1: 'database', part2: 'beaker', part3: 'pulse' };

function Sidebar({ data, route, navigate, runState }) {
  const [open, setOpen] = useState({ part1: true, part2: route?.startsWith('part2'), part3: route?.startsWith('part3') });
  const [q, setQ] = useState('');

  // open the group containing the active page automatically
  React.useEffect(() => {
    if (!route || route === 'home') return;
    const pid = route.split('_')[0];
    setOpen(prev => prev[pid] ? prev : { ...prev, [pid]: true });
  }, [route]);

  const filter = q.trim().toLowerCase();
  const matches = (page) =>
    !filter ||
    page.title.toLowerCase().includes(filter) ||
    page.id.toLowerCase().includes(filter) ||
    page.app.toLowerCase().includes(filter) ||
    page.platform.toLowerCase().includes(filter);

  // global stats for each page based on runState (simulated history)
  const pageStatus = (id) => runState?.[id]?.status || null; // 'success' | 'failed' | 'running' | null

  return (
    <aside className="sidebar">
      <div className="sb-brand">
        <div className="sb-mark">HP</div>
        <div className="sb-name">
          <strong>HiPo Console</strong>
          性能分析与调试调优工具
        </div>
      </div>

      <div className="sb-search">
        <Icon name="search" size={14} />
        <input placeholder="搜索子页面 / 应用…" value={q} onChange={e => setQ(e.target.value)} />
        <span className="kbd">/</span>
      </div>

      <nav className="sb-nav">
        <div className="sb-section">概览</div>
        <div className={`sb-item ${route === 'home' ? 'active' : ''}`} onClick={() => navigate('home')}>
          <span className="ic"><Icon name="home" /></span>
          <span>总览看板</span>
        </div>

        <div className="sb-section">演示模块</div>
        {data.parts.map((p, gi) => {
          const visiblePages = p.pages.filter(matches);
          if (filter && visiblePages.length === 0) return null;
          const isOpen = open[p.id] || !!filter;
          return (
            <div key={p.id} className={`sb-group ${isOpen ? 'open' : ''}`}>
              <div className="sb-group-head" onClick={() => setOpen(o => ({ ...o, [p.id]: !o[p.id] }))}>
                <span className="ic"><Icon name={PART_ICONS[p.id]} /></span>
                <span>{`第${['一','二','三'][gi]}部分 · ${p.shortTitle}`}</span>
                <span className="count">{p.pages.length}</span>
                <Icon name="chevron" size={14} className="caret" />
              </div>
              {isOpen && (
                <div className="sb-group-body">
                  {visiblePages.map((pg, i) => {
                    const status = pageStatus(pg.id);
                    return (
                      <div
                        key={pg.id}
                        className={`sb-sub ${route === pg.id ? 'active' : ''}`}
                        onClick={() => navigate(pg.id)}
                        title={pg.title}
                      >
                        <span className="idx">{(gi + 1) + '.' + (p.pages.indexOf(pg) + 1)}</span>
                        <span>
                          <div>{pg.title}</div>
                          <div className="meta">{pg.platform} · {pg.app}</div>
                        </span>
                        <span className={`dot ${status === 'success' ? 'ok' : status === 'failed' ? 'fail' : status === 'running' ? 'run' : ''}`}></span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="sb-foot">
        <div style={{ fontSize: 10.5, color: 'var(--text-dim)', fontFamily:'var(--font-mono)', letterSpacing:'0.10em', textTransform:'uppercase' }}>
          SSH 连接池 · {data.pools.length}
        </div>
        {data.pools.slice(0, 4).map(p => (
          <div className="sb-pool" key={p.id}>
            <span className={`pdot ${p.status === 'busy' ? 'busy' : p.status === 'off' ? 'off' : ''}`}></span>
            <span>{p.cluster} · {p.user}</span>
            <span className="lat">{p.latency}ms</span>
          </div>
        ))}
      </div>
    </aside>
  );
}

window.Sidebar = Sidebar;
