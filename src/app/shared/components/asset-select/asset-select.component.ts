import {Component, forwardRef, Input} from '@angular/core';
import {ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR} from "@angular/forms";
import {TranslatePipe} from "@ngx-translate/core";
import {AutoComplete, AutoCompleteCompleteEvent} from "primeng/autocomplete";
import {Button} from "primeng/button";
import {AssetsService, ModelsAsset, ModelsAssetPage} from "@core/api";
import {AssetCreateDialogComponent} from "@shared/components/asset-create-dialog/asset-create-dialog.component";

/**
 * Asset picker: autocomplete on `GET /asset?search=`, with an optional button to create a new asset.
 * Value: the selected ModelsAsset (or null).
 */
@Component({
  selector: 'app-asset-select',
  imports: [FormsModule, TranslatePipe, AutoComplete, Button, AssetCreateDialogComponent],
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

  value: ModelsAsset | null = null;
  suggestions: ModelsAsset[] = [];
  disabled = false;
  dialogVisible = false;
  lastQuery = '';

  private onChange: (value: ModelsAsset | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  constructor(private assetService: AssetsService) {}

  search(event: AutoCompleteCompleteEvent) {
    this.lastQuery = event.query;
    this.assetService.listAssets(event.query, undefined, 1, 20).subscribe({
      next: (page: ModelsAssetPage) => this.suggestions = page.items ?? [],
      error: () => this.suggestions = [],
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
