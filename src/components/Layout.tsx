import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Compass,
  GitCompareArrows,
  Globe,
  GraduationCap,
  MapPin,
  Menu,
  Moon,
  Palette,
  Scale,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import type { RoutePage } from '../lib/router';
import { trapFocusInContainer } from '../lib/focusTrap';
import { DESIGNS } from '../designs/registry';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    route,
    lang,
    t,
    toggleLang,
    resolvedTheme,
    setTheme,
    design,
    setDesign,
    shortlistCount,
    compareCount,
    workspace,
    toastMessage,
    showToast,
    setCommandOpen,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [designMenuOpen, setDesignMenuOpen] = useState(false);
  const designMenuRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setDesignMenuOpen(false);
  }, [route.page, route.param]);

  useEffect(() => {
    if (!designMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (designMenuRef.current && !designMenuRef.current.contains(e.target as Node)) {
        setDesignMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDesignMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [designMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    drawerCloseRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMobileMenuOpen(false);
        return;
      }
      trapFocusInContainer(drawerRef.current, e);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      menuBtnRef.current?.focus?.();
    };
  }, [mobileMenuOpen]);

  const showDock = compareCount > 0 && route.page !== 'compare';

  useEffect(() => {
    document.body.classList.toggle('has-dock', showDock);
    return () => document.body.classList.remove('has-dock');
  }, [showDock]);

  const navItems: Array<{ id: RoutePage; ar: string; en: string; icon: React.ReactNode }> = [
    { id: 'finder', ar: 'دليلك للاختيار', en: 'Guided finder', icon: <Compass size={16} strokeWidth={1.75} /> },
    { id: 'universities', ar: 'الجامعات', en: 'Universities', icon: <GraduationCap size={16} strokeWidth={1.75} /> },
    { id: 'majors', ar: 'دليل البرامج', en: 'Programs', icon: <Sparkles size={16} strokeWidth={1.75} /> },
    { id: 'map', ar: 'خريطة مصر', en: 'Campus map', icon: <MapPin size={16} strokeWidth={1.75} /> },
    { id: 'compare', ar: 'قارن', en: 'Compare', icon: <Scale size={16} strokeWidth={1.75} /> },
  ];

  const isNavActive = (id: RoutePage) => {
    if (id === 'universities') return route.page === 'universities' || route.page === 'university';
    if (id === 'majors') return route.page === 'majors' || route.page === 'programs';
    return route.page === id;
  };

  return (
    <>
      <a href="#main" className="skip-link">
        {t('انتقل إلى المحتوى الرئيسي', 'Skip to main content')}
      </a>

      <header className="site-header">
        <div className="wrap header-inner">
          <a href="#home" className="brand" aria-label={t('مدار الرئيسية', 'Madar Home')}>
            <span className="brand-mark" aria-hidden="true">
              <Compass size={20} strokeWidth={2} />
            </span>
            <span className="brand-name">
              {t('مدار', 'Madar')}
              <span className="brand-dot">.</span>
            </span>
          </a>

          <nav className="main-nav" aria-label={t('التنقل الرئيسي', 'Main navigation')}>
            {navItems.map((item) => {
              const active = isNavActive(item.id);
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className={`nav-link ${active ? 'active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  {item.icon}
                  <span>{t(item.ar, item.en)}</span>
                </a>
              );
            })}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="icon-chip"
              onClick={() => setCommandOpen(true)}
              aria-label={t('بحث سريع في الدليل', 'Quick search directory')}
            >
              <Search size={16} strokeWidth={1.8} />
              <span className="kbd-hint">Ctrl K</span>
            </button>

            <div className="design-switcher-wrap" ref={designMenuRef}>
              <button
                type="button"
                className="icon-chip design-chip"
                onClick={() => setDesignMenuOpen((o) => !o)}
                aria-expanded={designMenuOpen}
                aria-haspopup="menu"
                aria-label={t('تبديل التصميم', 'Switch design')}
                title={t('جرّب التصاميم الأربعة', 'Switch between 4 designs')}
              >
                <Palette size={16} strokeWidth={1.8} />
                <span className="design-chip-label">{t('التصميم', 'Design')}</span>
              </button>
              {designMenuOpen && (
                <div className="design-popover" role="menu" aria-label={t('اختر التصميم', 'Choose a design')}>
                  <div className="design-popover-head">
                    <strong>{t('4 تجارب تصميم مختلفة', '4 distinct UX designs')}</strong>
                    <a href="#designs" className="inline-link" style={{ fontSize: '12px' }} onClick={() => setDesignMenuOpen(false)}>
                      {t('قارن الكل', 'Compare all')}
                    </a>
                  </div>
                  {DESIGNS.map((d) => {
                    const active = d.id === design;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        className={`design-option ${active ? 'active' : ''}`}
                        onClick={() => {
                          setDesign(d.id);
                          setDesignMenuOpen(false);
                          showToast(t(`تم تفعيل: ${d.nameAr}`, `Switched to: ${d.nameEn}`));
                        }}
                      >
                        <span className="design-swatches" aria-hidden="true">
                          {d.swatches.slice(2).map((hex) => (
                            <i key={hex} style={{ background: hex }} />
                          ))}
                        </span>
                        <span className="design-option-copy">
                          <strong>{t(d.nameAr, d.nameEn)}</strong>
                          <small>{t(d.taglineAr, d.taglineEn)}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              className="icon-chip"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label={
                resolvedTheme === 'dark'
                  ? t('التبديل للوضع الفاتح', 'Switch to light mode')
                  : t('التبديل للوضع الداكن', 'Switch to dark mode')
              }
              title={resolvedTheme === 'dark' ? t('وضع فاتح', 'Light mode') : t('وضع داكن', 'Dark mode')}
            >
              {resolvedTheme === 'dark' ? <Sun size={16} strokeWidth={1.8} /> : <Moon size={16} strokeWidth={1.8} />}
            </button>

            <button
              type="button"
              className="icon-chip lang-chip"
              onClick={toggleLang}
              aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
            >
              <Globe size={16} strokeWidth={1.8} />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>

            <a
              href="#shortlist"
              className="shortlist-pill"
              aria-label={`${t('قائمتي', 'My shortlist')} (${shortlistCount})`}
            >
              <Bookmark size={16} strokeWidth={1.9} />
              <span className="shortlist-pill-text">{t('قائمتي', 'Shortlist')}</span>
              <span className="count-badge tabular">{shortlistCount}</span>
            </a>

            <button
              ref={menuBtnRef}
              type="button"
              className="icon-chip mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t('افتح القائمة', 'Open menu')}
              aria-expanded={mobileMenuOpen}
            >
              <Menu size={18} strokeWidth={1.9} />
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          className="mobile-drawer-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside
            ref={drawerRef}
            className="mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t('قائمة التنقل', 'Navigation menu')}
          >
            <div className="mobile-drawer-head">
              <strong style={{ fontSize: '16px' }}>{t('استكشف مدار', 'Explore Madar')}</strong>
              <button
                ref={drawerCloseRef}
                type="button"
                className="btn-icon"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={t('إغلاق القائمة', 'Close menu')}
              >
                <X size={18} />
              </button>
            </div>
            <nav className="mobile-drawer-nav" onClick={() => setMobileMenuOpen(false)}>
              <a href="#home" className={`nav-link ${route.page === 'home' ? 'active' : ''}`}>
                {t('الرئيسية', 'Home')}
              </a>
              {navItems.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className={`nav-link ${isNavActive(item.id) ? 'active' : ''}`}
                >
                  {item.icon}
                  <span>{t(item.ar, item.en)}</span>
                </a>
              ))}
              <a href="#programs" className={`nav-link ${route.page === 'programs' ? 'active' : ''}`}>
                {t('سجلات الرسوم والقبول الموثقة', 'Verified fee & admissions records')}
              </a>
              <a href="#interests" className={`nav-link ${route.page === 'interests' ? 'active' : ''}`}>
                {t('ابدأ من اهتماماتك', 'Explore by interest')}
              </a>
              <a href="#shortlist" className={`nav-link ${route.page === 'shortlist' ? 'active' : ''}`}>
                {t('قائمتي وملاحظاتي', 'My shortlist & notes')} ({shortlistCount})
              </a>
              <a href="#designs" className={`nav-link ${route.page === 'designs' ? 'active' : ''}`}>
                <Palette size={16} strokeWidth={1.75} />
                <span>{t('تبديل التصميم (4 تصاميم)', 'Switch design (4 styles)')}</span>
              </a>
              <a href="#data" className={`nav-link ${route.page === 'data' ? 'active' : ''}`}>
                {t('المصادر والخصوصية والتصحيحات', 'Sources, privacy & corrections')}
              </a>
            </nav>
          </aside>
        </div>
      )}

      <div className="integrity-strip">
        <div className="wrap integrity-strip-inner">
          <span className="integrity-strip-lead">
            <span className="integrity-dot" aria-hidden="true" />
            <span>
              {t(
                'كل رقم ومعلومة مرتبطان بمصدر رسمي — تحقّق دائمًا من الجامعة قبل التقديم أو السداد.',
                'Every fact links to its official source — always confirm current fees and rules with the university.',
              )}
            </span>
          </span>
          <span>{t('دليل مفتوح لطلبة مصر', 'Built for students in Egypt')}</span>
        </div>
      </div>

      <main id="main" tabIndex={-1}>
        {children}
      </main>

      <footer className="site-footer">
        <div className="wrap footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <strong className="brand-name" style={{ fontSize: '20px' }}>
              {t('مدار', 'Madar')}
              <span className="brand-dot">.</span>
            </strong>
            <span>{t('خطوتك الجامعية الجاية، بوضوح ومن غير تخمين.', 'Your next university step — clear, sourced, and yours.')}</span>
          </div>
          <nav className="footer-links" aria-label={t('روابط الدليل', 'Directory links')}>
            <a href="#designs">{t('4 تصاميم', '4 Designs')}</a>
            <a href="#map">{t('خريطة الجامعات', 'Campus map')}</a>
            <a href="#interests">{t('ابدأ من اهتماماتك', 'By interest')}</a>
            <a href="#data">{t('المصادر والخصوصية', 'Sources & privacy')}</a>
            <a href="#data?section=correction">{t('أبلغ عن تصحيح', 'Report a correction')}</a>
          </nav>
        </div>
      </footer>

      {showDock && (
        <aside className="compare-dock" aria-label={t('شريط المقارنة', 'Comparison dock')}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <GitCompareArrows size={18} strokeWidth={1.9} />
            <span className="compare-dock-count tabular">{compareCount}</span>
          </span>
          <span className="compare-dock-sep" aria-hidden="true" />
          <span className="compare-dock-text" style={{ fontSize: '13px' }}>
            {workspace.comparedUniversities.length > 0 &&
              t(`${workspace.comparedUniversities.length} جامعات`, `${workspace.comparedUniversities.length} universities`)}
            {workspace.comparedUniversities.length > 0 && workspace.comparedPrograms.length > 0 ? ' · ' : ''}
            {workspace.comparedPrograms.length > 0 &&
              t(`${workspace.comparedPrograms.length} برامج`, `${workspace.comparedPrograms.length} programs`)}
          </span>
          <a href="#compare" className="btn btn-sm" style={{ background: 'var(--accent-lime)', color: 'var(--accent-lime-ink)' }}>
            {t('افتح المقارنة', 'Open compare')}
          </a>
        </aside>
      )}

      <div role="status" aria-live="polite" className={toastMessage ? 'toast-banner' : 'sr-only'}>
        {toastMessage}
      </div>
    </>
  );
};
