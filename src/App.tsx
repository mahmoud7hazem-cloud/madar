import React, { Component, lazy, Suspense, useEffect } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { AppProvider, useApp } from './state/AppContext';
import { Layout } from './components/Layout';
import { CommandSearch } from './components/CommandSearch';
import { DetailModals } from './components/DetailModals';
import { pickText } from './lib/text';

const HomePage = lazy(() => import('./pages/HomePage'));
const DesignsPage = lazy(() => import('./pages/DesignsPage'));
const UniversitiesPage = lazy(() => import('./pages/UniversitiesPage'));
const UniversityProfilePage = lazy(() => import('./pages/UniversityProfilePage'));
const MajorsPage = lazy(() => import('./pages/MajorsPage'));
const ProgramsPage = lazy(() => import('./pages/ProgramsPage'));
const FinderPage = lazy(() => import('./pages/FinderPage'));
const MapPage = lazy(() => import('./pages/MapPage'));
const ComparePage = lazy(() => import('./pages/ComparePage'));
const ShortlistPage = lazy(() => import('./pages/ShortlistPage'));
const SharedShortlistPage = lazy(() => import('./pages/SharedShortlistPage'));
const InterestsPage = lazy(() => import('./pages/InterestsPage'));
const DataPolicyPage = lazy(() => import('./pages/DataPolicyPage'));

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  private handleHashReset = () => {
    if (this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  };

  componentDidMount() {
    window.addEventListener('hashchange', this.handleHashReset);
  }

  componentWillUnmount() {
    window.removeEventListener('hashchange', this.handleHashReset);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="wrap" style={{ paddingBlock: '64px' }}>
          <div className="empty-state" role="alert">
            <AlertTriangle size={36} />
            <h3>حدث خطأ غير متوقع / Something went wrong</h3>
            <p>{this.state.message}</p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => window.location.reload()}
              >
                <RotateCcw size={16} />
                <span>تحديث الصفحة / Reload page</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.hash = '#home';
                }}
              >
                <span>العودة للرئيسية / Return home</span>
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const PageLoader: React.FC = () => (
  <div className="wrap" style={{ paddingBlock: '40px' }}>
    <div className="skeleton" style={{ height: '42px', width: '48%', marginBottom: '18px' }} />
    <div className="skeleton" style={{ height: '180px', marginBottom: '18px' }} />
    <div className="card-grid">
      <div className="skeleton" style={{ height: '240px' }} />
      <div className="skeleton" style={{ height: '240px' }} />
      <div className="skeleton" style={{ height: '240px' }} />
    </div>
  </div>
);

const RouteSwitch: React.FC = () => {
  const { route, lang, universityMap, t } = useApp();

  // Dynamic page titles per route for accessibility & SEO
  useEffect(() => {
    const titles: Record<string, [string, string]> = {
      home: ['مدار — اختار طريقك الجامعي في مصر', 'Madar — Egyptian University & Program Guide'],
      designs: ['استوديو التصاميم وتجربة الاستخدام — مدار', 'Design Studio — Madar'],
      finder: ['دليلك للاختيار — مدار', 'Guided Finder — Madar'],
      universities: ['دليل الجامعات المصرية — مدار', 'Egyptian Universities Directory — Madar'],
      majors: ['دليل البرامج والتخصصات — مدار', 'Program Directory — Madar'],
      programs: ['سجلات الرسوم والقبول الموثقة — مدار', 'Verified Fees & Admissions — Madar'],
      map: ['خريطة الجامعات المصرية — مدار', 'Egypt Campus Map — Madar'],
      compare: ['قارن الجامعات والبرامج — مدار', 'Compare Universities & Programs — Madar'],
      shortlist: ['قائمتي وملاحظاتي — مدار', 'My Shortlist & Notes — Madar'],
      shared: ['قائمة اختيارات مشاركة — مدار', 'Shared Shortlist — Madar'],
      interests: ['ابدأ من اهتماماتك — مدار', 'Explore by Interest — Madar'],
      data: ['المصادر والخصوصية والتصحيحات — مدار', 'Sources, Privacy & Corrections — Madar'],
    };

    if (route.page === 'university' && route.param) {
      const u = universityMap.get(route.param);
      if (u) {
        document.title = `${pickText(lang, u.nameAr, u.nameEn)} — ${t('مدار', 'Madar')}`;
        return;
      }
    }
    const pair = titles[route.page] || titles.home!;
    document.title = t(pair[0], pair[1]);
  }, [route.page, route.param, lang, universityMap, t]);

  const renderPage = () => {
    switch (route.page) {
      case 'designs':
        return <DesignsPage />;
      case 'finder':
        return <FinderPage />;
      case 'universities':
        return <UniversitiesPage />;
      case 'university':
        return <UniversityProfilePage />;
      case 'majors':
        return <MajorsPage />;
      case 'programs':
        return <ProgramsPage />;
      case 'map':
        return <MapPage />;
      case 'compare':
        return <ComparePage />;
      case 'shortlist':
        return <ShortlistPage />;
      case 'shared':
        return <SharedShortlistPage />;
      case 'interests':
        return <InterestsPage />;
      case 'data':
        return <DataPolicyPage />;
      case 'home':
      default:
        return <HomePage />;
    }
  };

  return (
    <Layout>
      <Suspense fallback={<PageLoader />}>{renderPage()}</Suspense>
      <CommandSearch />
      <DetailModals />
    </Layout>
  );
};

export const App: React.FC = () => (
  <AppErrorBoundary>
    <AppProvider>
      <RouteSwitch />
    </AppProvider>
  </AppErrorBoundary>
);

export default App;
