import React from 'react';
import { ArrowLeft, ArrowRight, Check, Moon, Palette, Sparkles, Sun } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { DESIGNS } from '../designs/registry';
import { navigateTo } from '../lib/router';

const DesignsPage: React.FC = () => {
  const { design, setDesign, resolvedTheme, setTheme, lang, t, showToast } = useApp();
  const Arrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="wrap">
      <header className="page-header">
        <nav className="breadcrumbs" aria-label={t('مسار الصفحة', 'Breadcrumb')}>
          <a href="#home">{t('الرئيسية', 'Home')}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{t('اختيار التصميم', 'Design Studio')}</span>
        </nav>
        <h1>{t('اختر التصميم وتجربة الاستخدام التي تريحك', 'Choose the design & UX style that fits you best')}</h1>
        <p>
          {t(
            'أربع تجارب بصرية ومعمارية مختلفة تمامًا — كل منها يعيد تشكيل الصفحة الرئيسية والخطوط والألوان وتوزيع البطاقات عبر كل صفحات الدليل فورًا.',
            'Four completely distinct visual worlds and home experiences — switching instantly transforms typography, color architecture, layout rhythm, and card geometry across the entire app.',
          )}
        </p>
      </header>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          marginBottom: '22px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          >
            {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            <span>
              {resolvedTheme === 'dark'
                ? t('جرّب الوضع الفاتح', 'Preview Light Mode')
                : t('جرّب الوضع الداكن', 'Preview Dark Mode')}
            </span>
          </button>
          <a href="#home" className="btn btn-primary btn-sm">
            <span>{t('شاهد التصميم الحالي على الرئيسية', 'View active design on Home')}</span>
            <Arrow size={15} />
          </a>
        </div>
        <span style={{ fontSize: '13px', color: 'var(--ink-muted)' }}>
          {t('يُحفظ اختيارك تلقائيًا في المتصفح.', 'Your choice is saved automatically in your browser.')}
        </span>
      </div>

      <section
        aria-label={t('التصاميم المتاحة', 'Available designs')}
        className="designs-showcase-grid"
      >
        {DESIGNS.map((item) => {
          const isActive = design === item.id;
          return (
            <article
              key={item.id}
              style={{
                background: 'var(--bg-surface)',
                border: isActive ? '2px solid var(--accent-clay)' : '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                boxShadow: isActive ? 'var(--shadow-md)' : 'var(--shadow-sm)',
              }}
            >
              {/* Mini live visual swatch header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', gap: '6px' }} aria-hidden="true">
                  {item.swatches.map((hex) => (
                    <span
                      key={hex}
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '6px',
                        background: hex,
                        border: '1px solid rgba(15, 23, 42, 0.16)',
                      }}
                    />
                  ))}
                </div>
                {isActive && (
                  <span className="badge badge-ok">
                    <Check size={13} />
                    {t('مُفعّل الآن', 'Active')}
                  </span>
                )}
              </div>

              <div>
                <h2 style={{ fontSize: '19px', marginBottom: '4px' }}>{t(item.nameAr, item.nameEn)}</h2>
                <p style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--accent-clay)', marginBottom: '8px' }}>
                  {t(item.taglineAr, item.taglineEn)}
                </p>
                <p style={{ fontSize: '13.5px', color: 'var(--ink-secondary)', lineHeight: 1.7 }}>
                  {t(item.descAr, item.descEn)}
                </p>
              </div>

              <div style={{ fontSize: '12.5px', color: 'var(--ink-muted)' }}>
                <strong style={{ color: 'var(--ink-primary)' }}>{t('الخطوط:', 'Typography:')}</strong>{' '}
                <span lang="en" dir="ltr">
                  {item.fontsLabel}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: 'auto', paddingTop: '6px' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${isActive ? 'btn-accent' : 'btn-primary'}`}
                  style={{ flex: 1 }}
                  onClick={() => {
                    setDesign(item.id);
                    showToast(t(`تم تفعيل تصميم: ${item.nameAr}`, `Activated design: ${item.nameEn}`));
                  }}
                >
                  {isActive ? <Check size={15} /> : <Palette size={15} />}
                  <span>{isActive ? t('التصميم الحالي', 'Currently active') : t('تفعيل التصميم', 'Use this design')}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setDesign(item.id);
                    navigateTo('#home');
                  }}
                >
                  <span>{t('معاينة الرئيسية', 'Open Home')}</span>
                </button>
              </div>
            </article>
          );
        })}
      </section>

      <section
        className="notice-box"
        style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: '1 1 300px' }}>
          <Sparkles size={18} />
          <div>
            <strong style={{ color: 'var(--ink-primary)' }}>
              {t('جرّب التصميم الحالي عبر صفحات الدليل', 'Test the active design across every screen')}
            </strong>
            <div style={{ marginTop: '2px' }}>
              {t(
                'كل تصميم يعمل بالكامل على خريطة مصر، دليل الجامعات، ملف الجامعة، حاسبة السنة الأولى، والمقارنة.',
                'Every design styles the Egypt Campus Map, University Directory, University Profiles, Cost Estimator, and Comparison views.',
              )}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <a href="#universities" className="btn btn-secondary btn-sm">
            {t('الجامعات', 'Universities')}
          </a>
          <a href="#university/bue" className="btn btn-secondary btn-sm">
            {t('ملف جامعة', 'Profile')}
          </a>
          <a href="#map" className="btn btn-secondary btn-sm">
            {t('خريطة مصر', 'Map')}
          </a>
          <a href="#finder" className="btn btn-secondary btn-sm">
            {t('دليلك للاختيار', 'Finder')}
          </a>
        </div>
      </section>
    </div>
  );
};

export default DesignsPage;
