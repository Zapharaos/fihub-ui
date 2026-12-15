import {Component, inject, input} from '@angular/core';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {Message} from 'primeng/message';
import {NotificationService} from '@shared/services/notification.service';

/** Builds the text file offered to download the recovery codes. */
export function recoveryCodesFile(codes: string[], issuer = 'Fihub'): string {
  return [`${issuer} recovery codes`, '', ...codes, '', 'Each code can be used once.', ''].join('\n');
}

/** Recovery codes, shown once (after enabling two-factor authentication or regenerating them), with copy and download. */
@Component({
  selector: 'app-recovery-codes',
  imports: [TranslatePipe, Button, Message],
  template: `
    <div class="flex flex-col gap-4">
      <p-message severity="warn" icon="pi pi-exclamation-triangle">{{ 'profile.two-factor.recovery.save-warning' | translate }}</p-message>
      <ul class="grid grid-cols-2 gap-x-6 gap-y-2 list-none m-0 p-4 rounded-lg bg-surface-100 dark:bg-surface-800 font-mono text-sm text-center"
          data-testid="recovery-codes">
        @for (code of codes(); track code) {
          <li>{{ code }}</li>
        }
      </ul>
      <div class="flex flex-wrap gap-2">
        <p-button size="small" severity="secondary" icon="pi pi-copy" (onClick)="copy()" [label]="'profile.two-factor.recovery.copy' | translate"/>
        <p-button size="small" severity="secondary" icon="pi pi-download" (onClick)="download()" [label]="'profile.two-factor.recovery.download' | translate"/>
      </div>
    </div>
  `,
})
export class RecoveryCodesComponent {
  private readonly toast = inject(NotificationService);
  readonly codes = input.required<string[]>();

  protected copy(): void {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(this.codes().join('\n')).then(() => this.toast.showToastSuccess('profile.two-factor.messages.copied'));
  }

  protected download(): void {
    if (typeof document === 'undefined') return;
    const url = URL.createObjectURL(new Blob([recoveryCodesFile(this.codes())], {type: 'text/plain'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fihub-recovery-codes.txt';
    link.click();
    URL.revokeObjectURL(url);
  }
}
