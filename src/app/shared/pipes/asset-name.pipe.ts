import {Pipe, PipeTransform} from '@angular/core';
import {AssetAliasService} from "@shared/services/asset-alias.service";

/**
 * Name of an asset as the user sees it: its custom name (alias) if any, else its name.
 * Usage: `{{ asset.name | assetName: asset.id }}`. Impure so that it follows the alias changes.
 */
@Pipe({
  name: 'assetName',
  standalone: true,
  pure: false,
})
export class AssetNamePipe implements PipeTransform {
  constructor(private aliases: AssetAliasService) {}

  transform(name: string | null | undefined, assetId: string | null | undefined): string {
    return this.aliases.name(assetId, name);
  }
}
