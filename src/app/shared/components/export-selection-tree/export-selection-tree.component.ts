import {Component, computed, effect, inject, input, OnInit, output, signal, untracked} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {forkJoin, map, of, switchMap} from 'rxjs';
import {TranslatePipe} from '@ngx-translate/core';
import {PrimeTemplate, TreeNode} from 'primeng/api';
import {Tree} from 'primeng/tree';
import {Button} from 'primeng/button';
import {Tag} from 'primeng/tag';
import {ExportService, ModelsBroker} from '@core/api';
import {BrokerImageService} from '@shared/services/broker-image.service';
import {NotificationService} from '@shared/services/notification.service';
import {EntityAvatarComponent} from '@shared/components/entity-avatar/entity-avatar.component';
import {accountTypeLabel} from '@shared/utils/accounts';
import {handleErrors} from '@shared/utils/errors';
import {buildExportNodes, checkNodes, ExportNodeData, ExportSelection, toExportSelection} from './export-selection';

/** Checkbox tree of the user's brokers → accounts → assets, to pick what to export. */
@Component({
  selector: 'app-export-selection-tree',
  imports: [FormsModule, TranslatePipe, Tree, PrimeTemplate, Button, Tag, EntityAvatarComponent],
  template: `
    <div class="flex flex-col gap-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs text-surface-500 dark:text-surface-400">
          <i class="pi pi-filter text-[10px] mr-1"></i>{{ 'export.tree.summary' | translate: summary() }}
        </span>
        <div class="flex gap-1">
          <p-button size="small" [text]="true" icon="pi pi-check-square" [label]="'export.tree.select-all' | translate" (onClick)="check(true)" />
          <p-button size="small" [text]="true" severity="secondary" icon="pi pi-stop" [label]="'export.tree.clear' | translate" (onClick)="check(false)" />
        </div>
      </div>
      <p-tree [value]="nodes()" selectionMode="checkbox" [selection]="selection()" (selectionChange)="onSelection($event)"
              [filter]="true" filterBy="label" [filterPlaceholder]="'export.tree.search' | translate" [loading]="loading()"
              [emptyMessage]="'export.tree.empty' | translate" scrollHeight="18rem"
              styleClass="!p-0 rounded-lg border border-surface-200 dark:border-surface-700">
        <ng-template pTemplate="default" let-node>
          <span class="inline-flex items-center gap-2 min-w-0 text-sm">
            @switch (node.data.level) {
              @case ('broker') { <app-entity-avatar [src]="node.data.logo" [name]="node.label" size="xs" shape="rounded" /> }
              @case ('account') { <i class="pi pi-wallet text-surface-500"></i> }
              @default { <app-entity-avatar [src]="node.data.logo" [name]="node.data.symbol || node.label" size="xs" /> }
            }
            <span class="truncate" [class.font-medium]="node.data.level === 'broker'">{{ node.label }}</span>
            @if (node.data.type) {
              <span class="text-xs text-surface-500 shrink-0">{{ accountTypeLabel(node.data.type) | translate }}</span>
            }
            @if (node.data.archived) {
              <p-tag severity="secondary" [value]="'export.tree.archived' | translate" styleClass="!text-[10px] !py-0" />
            }
          </span>
        </ng-template>
      </p-tree>
    </div>
  `,
})
export class ExportSelectionTreeComponent implements OnInit {
  private readonly exportService = inject(ExportService);
  private readonly brokerImageService = inject(BrokerImageService);
  private readonly notificationService = inject(NotificationService);

  /** Ids of brokers / accounts / assets to pre-check (all empty: everything). */
  readonly initial = input<{brokerIds?: string[]; accountIds?: string[]; assetIds?: string[]}>({});
  readonly selectionChange = output<ExportSelection>();

  protected readonly accountTypeLabel = accountTypeLabel;
  protected readonly loading = signal(true);
  protected readonly nodes = signal<TreeNode<ExportNodeData>[]>([]);
  protected readonly selection = signal<TreeNode<ExportNodeData>[]>([]);
  protected readonly value = computed(() => toExportSelection(this.nodes(), this.selection()));
  protected readonly summary = computed(() => {
    const v = this.value();
    return {brokers: v.brokerIds.length, accounts: v.accountIds.length, assets: v.assetIds.length};
  });

  constructor() {
    effect(() => {
      this.initial();
      untracked(() => this.applyInitial());
    });
  }

  ngOnInit(): void {
    this.exportService.getExportTree().pipe(
      switchMap(brokers => (brokers.length
        ? forkJoin(brokers.map(b => this.brokerImageService.getBrokerWithImage(b as ModelsBroker)))
        : of([])).pipe(map(images => {
        const nodes = buildExportNodes(brokers);
        nodes.forEach((n, i) => n.data!.logo = images[i]?.imageUrl);
        return nodes;
      }))),
    ).subscribe({
      next: nodes => {
        this.nodes.set(nodes);
        this.loading.set(false);
        this.applyInitial();
      },
      error: error => {
        this.loading.set(false);
        handleErrors(error, this.notificationService);
      },
    });
  }

  protected check(all: boolean): void {
    this.setSelection(checkNodes(this.nodes(), () => all));
  }

  protected onSelection(selection: TreeNode[] | TreeNode | null | undefined): void {
    this.setSelection(Array.isArray(selection) ? [...selection] as TreeNode<ExportNodeData>[] : []);
  }

  private applyInitial(): void {
    const {brokerIds = [], accountIds = [], assetIds = []} = this.initial();
    const ids = {broker: new Set(brokerIds), account: new Set(accountIds), asset: new Set(assetIds)};
    const everything = !brokerIds.length && !accountIds.length && !assetIds.length;
    this.setSelection(checkNodes(this.nodes(), n => everything || ids[n.data!.level].has(n.data!.id)));
  }

  private setSelection(selection: TreeNode<ExportNodeData>[]): void {
    this.selection.set(selection);
    this.selectionChange.emit(this.value());
  }
}
