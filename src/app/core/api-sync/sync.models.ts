/**
 * Phase 2 (automatic sync) API models.
 *
 * HAND-WRITTEN, in the style of the openapi-generator client under `@core/api`, because the backend
 * swagger does not expose the sync endpoints yet. Delete this folder once the client is regenerated
 * (the regenerated `SyncService` / `ModelsSync*` should be drop-in replacements).
 */
import {ModelsAccount, ModelsAccountType, ModelsAsset} from '@core/api';

export type ModelsSyncRunStatus = 'queued' | 'running' | 'success' | 'error';
export type ModelsSyncRunTrigger = 'manual' | 'schedule';

export interface ModelsSyncProviderConfig {
    needs_credentials?: boolean;
    needs_addresses?: boolean;
}

export interface ModelsSyncProvider {
    id?: string;
    name?: string;
    account_types?: ModelsAccountType[];
    config?: ModelsSyncProviderConfig;
    available?: boolean;
}

export interface ModelsSyncConfig {
    addresses?: string[];
    chains?: string[];
}

export interface ModelsSyncSettingsInput {
    provider: string;
    config: ModelsSyncConfig;
    auto_sync: boolean;
}

export interface ModelsSyncRun {
    id?: string;
    account_id?: string;
    status?: ModelsSyncRunStatus;
    trigger?: ModelsSyncRunTrigger;
    started_at?: string | null;
    finished_at?: string | null;
    imported?: number;
    duplicates?: number;
    error_code?: string | null;
    attempt?: number;
    created_at?: string;
}

export interface ModelsSyncRunPage {
    items?: ModelsSyncRun[];
    page?: number;
    page_size?: number;
    total?: number;
}

export interface ModelsSyncSettings {
    provider?: string | null;
    config?: ModelsSyncConfig;
    auto_sync?: boolean;
    last_success_at?: string | null;
    last_run?: ModelsSyncRun | null;
    running?: boolean;
}

export interface ModelsSyncTestResult {
    ok?: boolean;
}

export interface ModelsAccountBalance {
    asset?: ModelsAsset;
    quantity?: string;
    as_of?: string;
    source?: string;
}

/** Phase 2 fields added to `ModelsAccount`. */
export interface ModelsAccountSyncFields {
    sync_provider?: string | null;
    auto_sync?: boolean;
    last_sync_at?: string | null;
    last_sync_status?: ModelsSyncRunStatus | null;
}

export type ModelsAccountWithSync = ModelsAccount & ModelsAccountSyncFields;
