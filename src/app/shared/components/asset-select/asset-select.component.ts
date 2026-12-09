import {Component, forwardRef, Input} from '@angular/core';
import {EntityAvatarComponent} from "@shared/components/entity-avatar/entity-avatar.component";
import {ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR} from "@angular/forms";
import {TranslatePipe} from "@ngx-translate/core";
import {AutoComplete, AutoCompleteCompleteEvent} from "primeng/autocomplete";
import {Button} from "primeng/button";
import {finalize} from "rxjs";
import {AssetsService, HandlersAssetConflictResponse, ModelsAsset, ModelsAssetPage, ModelsAssetSearchResult} from "@core/api";
import {
  ASSET_SEARCH_MIN_LENGTH,
  AssetOption,
  AssetOptionGroup,
  buildAssetOptionGroups,
  candidateToAssetInput
} from "@shared/utils/asset-search";
import {NotificationService} from "@shared/services/notification.service";
import {handleErrors, ResponseError} from "@shared/utils/errors";
import {AssetCreateDialogComponent} from "@shared/components/asset-create-dialog/asset-create-dialog.component";

/**
 * Asset picker: autocomplete on `GET /asset?search=`, with an optional button to create a new asset.
 * With `providerSearch`, the search also queries the price providers (`GET /assets/search`): picking a provider
 * candidate creates the asset with its price mapping.
 * Value: the selected ModelsAsset (or null).
 */
@Component({
  selector: 'app-asset-select',
  imports: [FormsModule, TranslatePipe, AutoComplete, Button, AssetCreateDialogComponent, EntityAvatarComponent],
  templateUrl: './asset-select.component.html',
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => AssetSelectComponent),
    multi: true,
  }],
})
export class AssetSelectComponent implements ControlValueAccessor {

  @Input() inputId = 'asset';
  @Input() allowCreate = false;
  @Input() placeholder = 'assets.select.placeholder';
  /** Search the price providers too (Yahoo Finance, CoinGecko) and create the picked candidate. */
  @Input() providerSearch = false;

  value: ModelsAsset | null = null;
  suggestions: ModelsAsset[] = [];
  groups: AssetOptionGroup[] = [];
  creating = false;
  disabled = false;
  dialogVisible = false;
  lastQuery = '';

  private onChange: (value: ModelsAsset | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  constructor(private assetService: AssetsService, private notificationService: NotificationService) {}

  search(event: AutoCompleteCompleteEvent) {
    this.lastQuery = event.query;
    if (this.providerSearch) {
      this.searchProviders(event.query);
      return;
    }
    this.assetService.listAssets(event.query, undefined, 1, 20).subscribe({
      next: (page: ModelsAssetPage) => this.suggestions = page.items ?? [],
      error: () => this.suggestions = [],
    });
  }

  private searchProviders(query: string) {
    const q = query.trim();
    if (q.length < ASSET_SEARCH_MIN_LENGTH) {
      this.groups = [];
      return;
    }
    this.assetService.searchAssets(q).subscribe({
      next: (result: ModelsAssetSearchResult) => this.groups = buildAssetOptionGroups(result),
      error: () => this.groups = [],
    });
  }

  /** Provider mode: a local asset is selected as is, a candidate is created first. */
  onOptionChange(option: AssetOption | string | null) {
    if (option === null || typeof option !== 'object') {
      this.onModelChange(null);
      return;
    }
    if (option.asset) {
      this.onModelChange(option.asset);
      return;
    }
    if (!option.candidate) {
      return;
    }
    this.creating = true;
    this.assetService.createAsset(candidateToAssetInput(option.candidate)).pipe(finalize(() => {
      this.creating = false;
    })).subscribe({
      next: (asset: ModelsAsset) => {
        this.notificationService.showToastSuccess('assets.messages.create-success', {symbol: asset.symbol});
        this.onCreated(asset);
      },
      error: (error: ResponseError & {error?: HandlersAssetConflictResponse}) => {
        // Already known (e.g. created meanwhile): reuse the existing asset
        if (error.status === 409 && error.error?.asset?.id) {
          this.onCreated(error.error.asset);
          return;
        }
        this.onModelChange(null);
        handleErrors(error, this.notificationService, () => {
          this.notificationService.showToastError('assets.form.error.invalid', undefined, 'http.400.summary');
        });
      },
    });
  }

  onModelChange(value: ModelsAsset | string | null) {
    // While typing, the autocomplete emits the raw text: the value is only set on selection
    this.value = typeof value === 'object' ? value : null;
    this.onChange(this.value);
  }

  onCreated(asset: ModelsAsset) {
    this.value = asset;
    this.onChange(asset);
    this.onTouched();
  }

  openDialog() {
    this.dialogVisible = true;
  }

  blur() {
    this.onTouched();
  }

  // ControlValueAccessor

  writeValue(value: ModelsAsset | null): void {
    this.value = value ?? null;
  }

  registerOnChange(fn: (value: ModelsAsset | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }
}
