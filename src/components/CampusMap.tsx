import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Language, UniversitySummary } from '../types/catalog';
import { pickText } from '../lib/text';

export const KIND_COLORS: Record<string, string> = {
  Public: '#133833',
  National: '#2a7b6f',
  Private: '#b53816',
  'Government technological': '#3b6ea5',
  'Private technological': '#5f7fa8',
  'Foreign university branch': '#7e4a9e',
  'International agreement': '#b87618',
  'Special nature university': '#1c8a59',
};

interface CampusMapProps {
  universities: UniversitySummary[];
  lang: Language;
  selectedId?: string | null;
  onSelectUniversity?: (id: string) => void;
  compact?: boolean;
  singleZoom?: number;
}

export const CampusMap: React.FC<CampusMapProps> = ({
  universities,
  lang,
  selectedId,
  onSelectUniversity,
  compact = false,
  singleZoom = 14,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Map<string, { marker: L.CircleMarker; color: string; lat: number; lon: number }>>(new Map());
  const onSelectRef = useRef(onSelectUniversity);
  onSelectRef.current = onSelectUniversity;

  // Initialize Leaflet map once + observe container resizes cleanly
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;
    const map = L.map(el, {
      center: [28.6, 31.1],
      zoom: 6,
      scrollWheelZoom: !compact,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
      });
      observer.observe(el);
    }

    return () => {
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markersRef.current.clear();
    };
  }, [compact]);

  // Build markers only when universities list or language changes (NOT on every selection click)
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersRef.current.clear();

    const mapped = universities.filter(
      (u): u is UniversitySummary & { latitude: number; longitude: number } =>
        typeof u.latitude === 'number' && typeof u.longitude === 'number',
    );
    if (mapped.length === 0) return;

    const bounds: L.LatLngExpression[] = [];

    for (const u of mapped) {
      const color = KIND_COLORS[u.kindEn] || '#133833';
      const marker = L.circleMarker([u.latitude, u.longitude], {
        radius: compact ? 9 : 7.5,
        fillColor: color,
        color: '#fffef9',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.94,
      });

      const popupEl = document.createElement('div');
      popupEl.className = 'map-popup-box';
      popupEl.dir = lang === 'ar' ? 'rtl' : 'ltr';

      const titleEl = document.createElement('div');
      titleEl.className = 'map-popup-title';
      titleEl.textContent = pickText(lang, u.nameAr, u.nameEn);
      popupEl.appendChild(titleEl);

      const metaEl = document.createElement('div');
      metaEl.className = 'map-popup-meta';
      metaEl.textContent = `${pickText(lang, u.kindAr, u.kindEn)} · ${pickText(lang, u.cityAr, u.cityEn)}`;
      popupEl.appendChild(metaEl);

      if (u.catalogProgramCount + u.verifiedProgramCount > 0) {
        const progEl = document.createElement('div');
        progEl.className = 'map-popup-meta';
        const total = u.catalogProgramCount + u.verifiedProgramCount;
        progEl.textContent =
          lang === 'ar' ? `${total} برنامج منشور بمصدر` : `${total} source-linked programs`;
        popupEl.appendChild(progEl);
      }

      if (!compact) {
        const linkEl = document.createElement('a');
        linkEl.className = 'map-popup-link';
        linkEl.href = `#university/${encodeURIComponent(u.id)}`;
        linkEl.textContent = lang === 'ar' ? 'افتح ملف الجامعة' : 'Open university profile';
        popupEl.appendChild(linkEl);
      }

      marker.bindPopup(popupEl);
      marker.on('click', () => onSelectRef.current?.(u.id));
      marker.addTo(layer);
      markersRef.current.set(u.id, { marker, color, lat: u.latitude, lon: u.longitude });
      bounds.push([u.latitude, u.longitude]);
    }

    if (mapped.length === 1) {
      map.setView([mapped[0]!.latitude, mapped[0]!.longitude], singleZoom, { animate: false });
    } else if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [32, 32], maxZoom: 12 });
    }
  }, [universities, lang, compact, singleZoom]);

  // Lightweight selection highlight & pan without rebuilding markers or resetting zoom on deselect
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const [id, item] of markersRef.current.entries()) {
      const isSelected = id === selectedId;
      item.marker.setStyle({
        radius: isSelected ? 10 : compact ? 9 : 7.5,
        fillColor: isSelected ? '#e8ed8e' : item.color,
        color: isSelected ? '#133833' : '#fffef9',
        weight: isSelected ? 3 : 2,
      });
      if (isSelected) {
        item.marker.bringToFront();
        map.invalidateSize({ animate: false });
        map.setView([item.lat, item.lon], Math.max(map.getZoom(), 11), { animate: true });
        item.marker.openPopup();
      }
    }
  }, [selectedId, compact]);

  return (
    <div
      ref={containerRef}
      className={`map-canvas ${compact ? 'compact' : ''}`}
      role="region"
      aria-label={lang === 'ar' ? 'خريطة الجامعات المصرية' : 'Interactive map of Egyptian universities'}
    />
  );
};
