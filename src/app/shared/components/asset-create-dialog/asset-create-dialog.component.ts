import {Component, EventEmitter, Input, Output} from '@angular/core';
import {FormBuilder, FormGroup, ReactiveFormsModule, Validators} from "@angular/forms";
import {TranslatePipe} from "@ngx-translate/core";
import {Dialog} from "primeng/dialog";
import {InputText} from "primeng/inputtext";
import {Select} from "primeng/select";
import {Button} from "primeng/button";
import {Message} from "primeng/message";
import {finalize} from "rxjs";
import {AssetsService, HandlersAssetConflictResponse, ModelsAsset, ModelsAssetInput, ModelsAssetType} from "@core/api";
import {isinValidator} from "@shared/validators/decimal";
import {NotificationService} from "@shared/services/notification.service";
import {handleErrors, ResponseError} from "@shared/utils/errors";

/**
 * Dialog to create a new asset (symbol, name, type, optional ISIN).
 * Emits the created asset (or the existing one if the API reports a duplicate with the asset in the body).
 */
@Component({
  selector: 'app-asset-create-dialog',
  imports: [ReactiveFormsModule, TranslatePipe, Dialog, InputText, Select, Button, Message],
  templateUrl: './asset-create-dialog.component.html',
})
export class AssetCreateDialogComponent {

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() created = new EventEmitter<ModelsAsset>();

  protected readonly assetTypes = Object.values(ModelsAssetType);
  loading = false;
  form: FormGroup;

  constructor(
    private fb: FormBuilder,
    private assetService: AssetsService,
    private notificationService: NotificationService,
  ) {
    this.form = this.fb.group({
      symbol: ['', [Validators.required, Validators.maxLength(32)]],
      name: ['', [Validators.required, Validators.maxLength(255)]],
      type: [ModelsAssetType.AssetOther, Validators.required],
      isin: ['', [isinValidator()]],
    });
  }

  /** Prefills the symbol (e.g. with the text typed in the autocomplete). */
  @Input() set initialSymbol(value: string | null | undefined) {
    if (value) {
      this.form.patchValue({symbol: value.toUpperCase()});
    }
  }

  hasError(field: string, error: string): boolean {
    const ctrl = this.form.get(field);
    return !!ctrl && ctrl.invalid && (ctrl.touched || ctrl.dirty) && !!ctrl.errors?.[error];
  }

  close() {
    this.visible = false;
    this.visibleChange.emit(false);
  }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.value;
    const input: ModelsAssetInput = {
      symbol: value.symbol.trim().toUpperCase(),
      name: value.name.trim(),
      type: value.type,
      isin: value.isin ? value.isin.trim().toUpperCase() : undefined,
    };

    this.loading = true;
    this.assetService.createAsset(input).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: (asset: ModelsAsset) => {
        this.notificationService.showToastSuccess('assets.messages.create-success', {symbol: asset.symbol});
        this.created.emit(asset);
        this.form.reset({symbol: '', name: '', type: ModelsAssetType.AssetOther, isin: ''});
        this.close();
      },
      error: (error: ResponseError & {error?: HandlersAssetConflictResponse}) => {
        // Duplicate: reuse the existing asset when the API sends it back
        if (error.status === 409) {
          if (error.error?.asset?.id) {
            this.created.emit(error.error.asset);
            this.close();
            return;
          }
          this.form.get('symbol')?.setErrors({exists: true});
          return;
        }
        handleErrors(error, this.notificationService, () => {
          this.notificationService.showToastError('assets.form.error.invalid', undefined, 'http.400.summary');
        });
      }
    });
  }
}
