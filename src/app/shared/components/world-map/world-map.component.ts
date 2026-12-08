import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  viewChild,
} from '@angular/core';
import type * as Leaflet from 'leaflet';

import {ThemeService} from '@shared/services/theme.service';
import {COUNTRY_CENTROIDS, countryName, flagUrl} from '@shared/utils/country';

const TILE_TEMPLATE = (style: 'light_all' | 'dark_all') =>
  `https://{s}.basemaps.cartocdn.com/${style}/{z}/{x}/{y}{r}.png`;

const ATTRIBUTION = '&copy; OpenStreetMap contributors &copy; CARTO';

/**
 * Interactive world map (Leaflet + CARTO basemaps, no API key). Renders a pin per country
 * and follows the app theme (light/dark basemaps).
 */
@Component({
  selector: 'app-world-map',
  host: {class: 'block'},
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #map
      class="w-full h-[22rem] rounded-xl overflow-hidden border border-surface-200 dark:border-surface-800 z-0"></div>
  `,
})
export class WorldMapComponent implements OnDestroy {
  private readonly theme = inject(ThemeService);

  readonly countries = input<string[]>([]);
  readonly lang = input<string>('en');

  private readonly mapEl = viewChild.required<ElementRef<HTMLElement>>('map');

  private L?: typeof Leaflet;
  private map?: Leaflet.Map;
  private tiles?: Leaflet.TileLayer;
  private markers?: Leaflet.LayerGroup;
  private resizeObs?: ResizeObserver;

  constructor() {
    afterNextRender(async () => {
      // Leaflet touches window at import time: load it lazily, in the browser only
      const L = (await import('leaflet')) as typeof Leaflet;
      this.L = L;
      const el = this.mapEl().nativeElement;
      this.map = L.map(el, {
        zoomControl: true,
        attributionControl: true,
        worldCopyJump: true,
        minZoom: 1,
        maxZoom: 12,
        scrollWheelZoom: false, // do not hijack the page scroll
      }).setView([25, 5], 2);

      this.markers = L.layerGroup().addTo(this.map);
      this.applyTiles();
      this.renderMarkers();

      // The container is often sized after init: keep Leaflet's size in sync
      this.resizeObs = new ResizeObserver(() => this.map?.invalidateSize());
      this.resizeObs.observe(el);
    });

    effect(() => {
      this.theme.isDark();
      if (this.map) {
        this.applyTiles();
      }
    });

    effect(() => {
      this.countries();
      this.lang();
      if (this.map) {
        this.renderMarkers();
      }
    });
  }

  private applyTiles(): void {
    if (!this.map || !this.L) {
      return;
    }
    if (this.tiles) {
      this.map.removeLayer(this.tiles);
    }
    const style = this.theme.isDark() ? 'dark_all' : 'light_all';
    this.tiles = this.L.tileLayer(TILE_TEMPLATE(style), {
      subdomains: 'abcd',
      maxZoom: 19,
      attribution: ATTRIBUTION,
    }).addTo(this.map);
  }

  private renderMarkers(): void {
    const L = this.L;
    if (!this.map || !L || !this.markers) {
      return;
    }
    this.markers.clearLayers();

    const seen = new Set<string>();
    const points: Leaflet.LatLngTuple[] = [];

    for (const raw of this.countries()) {
      const code = raw?.toUpperCase();
      if (!code || seen.has(code)) {
        continue;
      }
      seen.add(code);
      const centroid = COUNTRY_CENTROIDS[code];
      if (!centroid) {
        continue;
      }
      const [lon, lat] = centroid;
      const name = countryName(code, this.lang());
      const flag = flagUrl(code, '40x30');
      const icon = L.divIcon({
        className: 'lf-pin-wrap',
        html: '<span class="lf-pin"></span>',
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      // The popup is built from DOM nodes: the country name never goes through innerHTML
      const popup = document.createElement('div');
      popup.className = 'lf-popup';
      if (flag) {
        const img = document.createElement('img');
        img.src = flag;
        img.width = 22;
        img.height = 16;
        img.alt = '';
        popup.appendChild(img);
      }
      const label = document.createElement('span');
      label.textContent = name;
      popup.appendChild(label);

      L.marker([lat, lon], {icon, title: name}).bindPopup(popup).addTo(this.markers);
      points.push([lat, lon]);
    }

    if (points.length === 1) {
      this.map.setView(points[0], 4);
    } else if (points.length > 1) {
      this.map.fitBounds(L.latLngBounds(points).pad(0.4));
    }
  }

  ngOnDestroy(): void {
    this.resizeObs?.disconnect();
    this.map?.remove();
    this.map = undefined;
  }
}
