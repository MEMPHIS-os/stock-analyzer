import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './context';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import MobileNav from './components/MobileNav';
import TickerBand from './components/TickerBand';
import type { TickerItem } from './components/TickerBand';
import Dashboard from './pages/Dashboard';
import StockDetail from './pages/StockDetail';
import ComparisonView from './components/ComparisonView';
import KeyboardShortcuts from './components/KeyboardShortcuts';
import CommandPalette from './components/CommandPalette';
import AlertsPanel from './components/AlertsPanel';
import ToastContainer from './components/Toast';
import SettingsPanel from './components/SettingsPanel';
import LoadingSpinner from './components/LoadingSpinner';
import UpdateBanner from './components/UpdateBanner';
import ErrorBoundary from './components/ErrorBoundary';
import { fetchQuotes } from './api';
import { useMarketAlerts, loadMarketAlertsEnabled } from './hooks/useMarketAlerts';

const MarketDesk = lazy(() => import('./pages/MarketDesk'));
const Heatmap = lazy(() => import('./pages/Heatmap'));
const Screener = lazy(() => import('./pages/Screener'));
const MultiChart = lazy(() => import('./pages/MultiChart'));
const Portfolio = lazy(() => import('./pages/Portfolio'));
const GlobalMarkets = lazy(() => import('./pages/GlobalMarkets'));
const Forecast = lazy(() => import('./pages/Forecast'));
const Backtesting = lazy(() => import('./pages/Backtesting'));
const Funds = lazy(() => import('./pages/Funds'));
const Hotlists = lazy(() => import('./pages/Hotlists'));
const MacroCalendar = lazy(() => import('./pages/MacroCalendar'));
const News = lazy(() => import('./pages/News'));
const UpcomingEvents = lazy(() => import('./pages/UpcomingEvents'));

const TICKER_SYMBOLS = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA', 'META', 'NVDA', 'NFLX', 'JPM', 'V'];

function AppShell() {
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [tickerItems, setTickerItems] = useState<TickerItem[]>([]);
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const onDesk = location.pathname === '/kurstafel';
  const [tickerHidden, setTickerHidden] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const {
    setSidebarOpen, sidebarOpen,
    alerts, activeAlerts, triggeredAlerts,
    addAlert, removeAlert, toggleAlert, clearTriggered,
    alertsPanelOpen, setAlertsPanelOpen,
    settingsPanelOpen, setSettingsPanelOpen,
    t, locale, showToast,
  } = useApp();

  // Market open alerts
  const [marketAlertsEnabled] = useState(() => loadMarketAlertsEnabled());
  useMarketAlerts(showToast, locale, marketAlertsEnabled);

  // Auto-close sidebar on mobile when route changes
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    setTickerHidden(false);
    setShowScrollTop(false);
    const isMobile = window.matchMedia('(max-width: 1023px)').matches;
    if (isMobile) {
      setSidebarOpen(false);
    }
  }, [location.pathname, setSidebarOpen]);

  // Load ticker data
  useEffect(() => {
    let cancelled = false;
    let pending = false;
    const load = async () => {
      if (pending) return;
      pending = true;
      try {
        const data = await fetchQuotes(TICKER_SYMBOLS);
        if (!cancelled) {
          setTickerItems(
            data.map((q) => ({
              symbol: q.symbol,
              price: q.regularMarketPrice,
              changePercent: q.regularMarketChangePercent,
              currency: q.currency || '',
              stale: q.stale,
            }))
          );
        }
      } catch {
        if (!cancelled) setTickerItems(previous => previous.map(item => ({ ...item, stale: true })));
      } finally {
        pending = false;
      }
    };
    load();
    const iv = setInterval(load, 30_000);
    return () => { cancelled = true; clearInterval(iv); };
  }, []);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable=true]')) return;

      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
      }
      if (e.key === 'Escape') setShowShortcuts(false);
      if (e.key === 'w' || e.key === 'W') {
        // Only toggle sidebar if not on a page where W might conflict
        if (!(e.target as HTMLElement).closest('[data-no-w-shortcut]')) {
          setSidebarOpen(!sidebarOpen);
        }
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [setSidebarOpen, sidebarOpen]);

  // Command palette: Ctrl/Cmd+K toggles it (works even from inside inputs)
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // Auto-hide ticker band & show scroll-to-top on scroll
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    function handleScroll() {
      const scrollTop = el!.scrollTop;
      // Hysteresis is wider than the 36 px tape. Otherwise a short page
      // can alternate between showing and hiding the tape at the bottom.
      setTickerHidden(wasHidden => scrollTop > (wasHidden ? 8 : 56));
      setShowScrollTop(scrollTop > 300);
    }
    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="h-screen flex flex-col overflow-hidden app-bg">
      <UpdateBanner />
      <div className={`motion-safe:transition-[height] duration-200 shrink-0 overflow-hidden ${tickerHidden || !tickerItems.length ? 'h-0 invisible' : 'h-9'}`}>
        <TickerBand items={tickerItems} hidden={tickerHidden} />
      </div>
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main ref={mainRef} className={`flex-1 min-w-0 overflow-y-auto relative ${onDesk ? 'pb-14 md:pb-0' : 'p-4 lg:p-6 pb-20 md:pb-4 lg:pb-6'}`}>
          <ErrorBoundary key={location.pathname}>
            <Suspense fallback={<LoadingSpinner text={t('general.loading')} />}>
              <div className={onDesk ? 'h-full' : 'animate-page-enter'}>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/kurstafel" element={<MarketDesk />} />
                  <Route path="/stock/:symbol" element={<StockDetail />} />
                  <Route path="/compare" element={<ComparisonView />} />
                  <Route path="/heatmap" element={<Heatmap />} />
                  <Route path="/screener" element={<Screener />} />
                  <Route path="/multi" element={<MultiChart />} />
                  <Route path="/portfolio" element={<Portfolio />} />
                  <Route path="/global" element={<GlobalMarkets />} />
                  <Route path="/forecast" element={<Forecast />} />
                  <Route path="/backtesting" element={<Backtesting />} />
                  <Route path="/funds" element={<Funds />} />
                  <Route path="/hotlists" element={<Hotlists />} />
                  <Route path="/calendar" element={<MacroCalendar />} />
                  <Route path="/news" element={<News />} />
                  <Route path="/upcoming" element={<UpcomingEvents />} />
                </Routes>
              </div>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      <MobileNav />
      <KeyboardShortcuts
        open={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      {alertsPanelOpen && (
        <AlertsPanel
          alerts={alerts}
          activeAlerts={activeAlerts}
          triggeredAlerts={triggeredAlerts}
          onAdd={addAlert}
          onRemove={removeAlert}
          onToggle={toggleAlert}
          onClearTriggered={clearTriggered}
          onClose={() => setAlertsPanelOpen(false)}
        />
      )}
      {settingsPanelOpen && (
        <SettingsPanel onClose={() => setSettingsPanelOpen(false)} />
      )}
      {showScrollTop && (
        <button
          onClick={() => mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-20 md:bottom-6 right-6 z-40 w-11 h-11 rounded-2xl text-white flex items-center justify-center hover:shadow-glow transition-all duration-300 animate-fade-in active:scale-90"
          style={{
            background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-hover) 100%)',
            boxShadow: '0 4px 16px -4px rgb(var(--accent-rgb) / 0.4)',
          }}
          title={locale === 'de' ? 'Nach oben' : 'Scroll to top'}
          aria-label="Scroll to top"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
          </svg>
        </button>
      )}
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </BrowserRouter>
  );
}
