/**
 * Phase 2 (automatic sync) API client.
 *
 * HAND-WRITTEN, mirrors what openapi-generator (typescript-angular) produces under `@core/api`
 * (same base path / configuration, paths under /api/v1). Replace by the regenerated service.
 * Auth cookie and CSRF header are added by the auth interceptor.
 */
import {Inject, Injectable, Optional} from '@angular/core';
import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {BASE_PATH, Configuration} from '@core/api';
import {
    ModelsAccountBalance,
    ModelsSyncProvider,
    ModelsSyncRun,
    ModelsSyncRunPage,
    ModelsSyncSettings,
    ModelsSyncSettingsInput,
    ModelsSyncTestResult,
} from './sync.models';

@Injectable({
    providedIn: 'root'
})
export class SyncService {

    protected basePath = 'http://localhost:8080';

    constructor(protected httpClient: HttpClient, @Optional() @Inject(BASE_PATH) basePath: string | string[], @Optional() configuration: Configuration) {
        const configured = configuration?.basePath;
        const injected = Array.isArray(basePath) ? basePath[0] : basePath;
        this.basePath = typeof configured === 'string' ? configured : (typeof injected === 'string' ? injected : this.basePath);
    }

    private url(path: string): string {
        return `${this.basePath}/api/v1${path}`;
    }

    private account(id: string): string {
        if (id === null || id === undefined) {
            throw new Error('Required parameter id was null or undefined.');
        }
        return this.url(`/account/${encodeURIComponent(String(id))}`);
    }

    /** List the sync providers (with their availability). */
    public listSyncProviders(): Observable<ModelsSyncProvider[]> {
        return this.httpClient.get<ModelsSyncProvider[]>(this.url('/sync/providers'));
    }

    /** Get the sync settings / state of an account. */
    public getAccountSync(id: string): Observable<ModelsSyncSettings> {
        return this.httpClient.get<ModelsSyncSettings>(`${this.account(id)}/sync`);
    }

    /** Configure (or replace) the sync of an account. */
    public setAccountSync(id: string, settings: ModelsSyncSettingsInput): Observable<ModelsSyncSettings> {
        return this.httpClient.put<ModelsSyncSettings>(`${this.account(id)}/sync`, settings);
    }

    /** Disable the sync of an account (transactions are kept). */
    public deleteAccountSync(id: string): Observable<void> {
        return this.httpClient.delete<void>(`${this.account(id)}/sync`);
    }

    /** Enqueue a manual sync run (202). */
    public runAccountSync(id: string): Observable<ModelsSyncRun> {
        return this.httpClient.post<ModelsSyncRun>(`${this.account(id)}/sync/run`, {});
    }

    /** Test the configured connection. */
    public testAccountSync(id: string): Observable<ModelsSyncTestResult> {
        return this.httpClient.post<ModelsSyncTestResult>(`${this.account(id)}/sync/test`, {});
    }

    /** Paginated history of the sync runs. */
    public listAccountSyncRuns(id: string, page?: number, pageSize?: number): Observable<ModelsSyncRunPage> {
        let params = new HttpParams();
        if (page != null) {
            params = params.set('page', page);
        }
        if (pageSize != null) {
            params = params.set('page_size', pageSize);
        }
        return this.httpClient.get<ModelsSyncRunPage>(`${this.account(id)}/sync/runs`, {params});
    }

    /** Latest balances snapshot of an account. */
    public listAccountBalances(id: string): Observable<ModelsAccountBalance[]> {
        return this.httpClient.get<ModelsAccountBalance[]>(`${this.account(id)}/balances`);
    }
}
