// Main app — SPA routing, tweaks, theming
const { useState: uS, useEffect: uE, useMemo: uM } = React;

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "theme": "mono",
  "bigscreen": false,
  "density": "comfortable",
  "showHistoryStrip": true
}/*EDITMODE-END*/;

function App() {
  const data = window.HIPO_DATA;
  // 初始路由：支持 #/part1_sub3 hash 直链；否则首页
  const [route, setRoute] = uS(() => {
    const h = (window.location.hash || '').replace(/^#\/?/, '');
    return h && data.findPage(h) ? h : 'home';
  });
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  // tick：loadPage 完成后 +1，触发 App 重渲染以刷新 crumbs/topbar 标题
  const [loadTick, setLoadTick] = uS(0);
  const [runState, setRunState] = uS(() => {
    // seed with the simulated 'today' history
    const m = {};
    data.today.forEach(r => { m[r.pageId] = { status: r.status, duration: r.duration }; });
    return m;
  });

  // apply theme on root
  uE(() => {
    document.documentElement.setAttribute('data-theme', t.theme);
  }, [t.theme]);

  // 路由变化：同步 hash + 异步 loadPage
  uE(() => {
    if (route === 'home') {
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      return;
    }
    window.history.replaceState(null, '', window.location.pathname + window.location.search + '#/' + route);
    let cancelled = false;
    data.loadPage(route).then(() => {
      if (!cancelled) setLoadTick(x => x + 1);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [route]);

  // 浏览器前进后退
  uE(() => {
    const onHash = () => {
      const h = (window.location.hash || '').replace(/^#\/?/, '');
      const next = h && data.findPage(h) ? h : 'home';
      setRoute(next);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (id) => {
    setRoute(id);
    // scroll main to top
    requestAnimationFrame(() => {
      const m = document.querySelector('.main');
      if (m) m.scrollTop = 0;
    });
  };

  const pageRef = route !== 'home' ? data.findPage(route) : null;
  const partIdx = pageRef ? data.parts.findIndex(p => p.id === pageRef.part.id) : -1;

  // Crumbs
  const crumbs = (() => {
    if (route === 'home') return [{ label: '总览看板', here: true }];
    if (!pageRef) return [{ label: '未找到', here: true }];
    return [
      { label: '总览看板', click: () => navigate('home') },
      { label: pageRef.part.shortTitle },
      { label: pageRef.page.title, here: true, pid: pageRef.page.id },
    ];
  })();

  return (
    <div className="app" data-bigscreen={t.bigscreen ? '1' : '0'}>
      <Sidebar data={data} route={route} navigate={navigate} runState={runState} />
      <div className="main">
        <div className="topbar">
          <div className="crumbs">
            {crumbs.map((c, i) => (
              <React.Fragment key={i}>
                {i > 0 && <span className="sep">/</span>}
                <span
                  className={c.here ? 'here' : ''}
                  onClick={c.click}
                  style={{ cursor: c.click ? 'pointer' : 'default' }}>
                  {c.label}
                </span>
                {c.pid && <span className="pid">{c.pid}</span>}
              </React.Fragment>
            ))}
          </div>
          <div className="tb-tools">
            <button
              className="tb-btn"
              onClick={() => setTweak('bigscreen', !t.bigscreen)}
              title="评审大屏模式：放大字号、隐藏侧栏">
              <Icon name="fullscreen" size={13} />
              {t.bigscreen ? '退出大屏' : '评审大屏'}
            </button>
            <button className="tb-btn">
              <Icon name="settings" size={13} />设置
            </button>
            <div className="tag accent mono"><Icon name="shield" size={11} />/excute · SSE</div>
          </div>
        </div>

        {route === 'home'
          ? <HomePage data={data} navigate={navigate} runState={runState} />
          : pageRef
            ? <PageTemplate
                page={pageRef.page}
                part={pageRef.part}
                partIdx={partIdx}
                data={data}
                navigate={navigate}
                runState={runState}
                setRunState={setRunState}
              />
            : (
              <div className="content">
                <div className="card">未找到路由：{route}</div>
              </div>
            )}
      </div>

      {/* Tweaks panel */}
      <TweaksPanel title="Tweaks · 设计方向探索">
        <TweakSection label="设计方向" />
        <TweakRadio
          label="主题风格"
          value={t.theme}
          onChange={v => setTweak('theme', v)}
          options={[
            { value: 'operator', label: '操作台' },
            { value: 'aurora',   label: '极光' },
            { value: 'mono',     label: '极简' },
          ]}
        />
        <div style={{ fontSize: 11, color: 'var(--twk-mute, #6b7280)', lineHeight: 1.55, padding: '4px 14px 8px' }}>
          <strong>操作台</strong>：深色高密度（默认）<br/>
          <strong>极光</strong>：浅色主区 + 深色侧栏<br/>
          <strong>极简</strong>：墨黑学术海报风
        </div>

        <TweakSection label="演示场景" />
        <TweakToggle
          label="评审大屏模式"
          value={t.bigscreen}
          onChange={v => setTweak('bigscreen', v)}
        />

        <TweakSection label="快速跳转" />
        <TweakButton label="① 首页 / 总览看板" onClick={() => navigate('home')} />
        <TweakButton label="② part1.3 · 性能事件采样" onClick={() => navigate('part1_sub3')} />
        <TweakButton label="③ part2.6 · 计算性能调优" onClick={() => navigate('part2_sub6')} />
        <TweakButton label="④ part3.3 · 通信分析" onClick={() => navigate('part3_sub3')} />

        <TweakSection label="运行状态模拟" />
        <TweakButton label="重置所有运行历史" onClick={() => setRunState({})} />
        <TweakButton label="当前页 → 标记失败" onClick={() => {
          if (route !== 'home') setRunState(s => ({ ...s, [route]: { status: 'failed', duration: 7 } }));
        }} />
        <TweakButton label="当前页 → 标记成功" onClick={() => {
          if (route !== 'home') setRunState(s => ({ ...s, [route]: { status: 'success', duration: 42 } }));
        }} />
      </TweaksPanel>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
