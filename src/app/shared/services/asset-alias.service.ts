import {Inject, Injectable, Optional, signal} from '@angular/core';
import {HttpClient} from "@angular/common/http";
import {BASE_PATH, ModelsAsset} from "@core/api";
import {Observable, tap} from "rxjs";

/**
 * Custom names the user gives to the assets (the assets are shared, the alias is personal).
 * The aliases are loaded once, then kept in sync by `set`; `name()` gives the name to display.
 */
@Injectable({providedIn: 'root'})
export class AssetAliasService {

  /** Assets named by the user, by asset ID (alias set). */
  readonly assets = signal<Map<string, ModelsAsset>>(new Map());
  private loaded = false;
  private readonly basePath: string;

  constructor(private http: HttpClient, @Optional() @Inject(BASE_PATH) basePath?: string | string[]) {
    this.basePath = (Array.isArray(basePath) ? basePath[0] : basePath) ?? '';
  }

  /** Loads the aliases (once; `force` reloads, e.g. after a login). */
  load(force = false): void {
    if (this.loaded && !force) {
      return;
    }
    this.loaded = true;
    this.http.get<ModelsAsset[]>(`${this.basePath}/api/v1/asset/aliases`).subscribe({
      next: assets => this.assets.set(new Map((assets ?? []).filter(a => a.id && a.alias).map(a => [a.id!, a]))),
      error: () => this.loaded = false,
    });
  }

  /** Alias of an asset, if the user named it. */
  alias(assetId: string | null | undefined): string | undefined {
    this.load();
    return assetId ? this.assets().get(assetId)?.alias : undefined;
  }

  /** Name to display: the alias, else the given name. */
  name(assetId: string | null | undefined, name: string | null | undefined): string {
    return this.alias(assetId) ?? name ?? '';
  }

  /** Named assets whose alias contains the query (case and accents ignored). */
  search(query: string): ModelsAsset[] {
    this.load();
    const q = normalize(query);
    if (!q) {
      return [];
    }
    return [...this.assets().values()].filter(a => normalize(a.alias ?? '').includes(q));
  }

  /** Sets the alias of an asset (an empty alias removes it). */
  set(asset: ModelsAsset, alias: string): Observable<{alias?: string}> {
    return this.http.put<{alias?: string}>(`${this.basePath}/api/v1/asset/${asset.id}/alias`, {alias: alias.trim()}).pipe(
      tap(response => {
        const next = new Map(this.assets());
        if (response.alias) {
          next.set(asset.id!, {...asset, alias: response.alias});
        } else {
          next.delete(asset.id!);
        }
        this.assets.set(next);
      }),
    );
  }
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
