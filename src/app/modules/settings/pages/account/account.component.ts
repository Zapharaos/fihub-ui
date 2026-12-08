import {Component, OnDestroy, OnInit, ViewChild} from '@angular/core';
import {Button} from "primeng/button";
import {Router} from "@angular/router";
import {AuthService} from "@core/services/auth.service";
import {NotificationService} from "@shared/services/notification.service";
import {TranslatePipe} from "@ngx-translate/core";
import {UserService, ModelsUser} from "@core/api";
import {handleErrors} from "@shared/utils/errors";
import {DialogMode, DialogService} from "@shared/services/dialog.service";
import {ConfirmService} from "@shared/services/confirm.service";
import {Dialog} from "primeng/dialog";
import {NgTemplateOutlet} from "@angular/common";
import {FormGroup, ReactiveFormsModule} from "@angular/forms";
import {AuthFormComponent, AuthFormFieldConfig} from "@shared/components/auth-form/auth-form.component";
import {FormService} from "@shared/services/form.service";
import {finalize} from "rxjs";
import {FormsModule} from "@angular/forms";
import {InputText} from "primeng/inputtext";

@Component({
    selector: 'app-account',
  imports: [
    Button,
    TranslatePipe,
    Dialog,
    ReactiveFormsModule,
    FormsModule,
    InputText,
    AuthFormComponent,
    NgTemplateOutlet,
  ],
    templateUrl: './account.component.html',
    styleUrl: './account.component.scss'
})
export class AccountComponent implements OnInit, OnDestroy {

  protected readonly formConfigUserDetails: AuthFormFieldConfig = {
    hasEmail: true,
    cssFormRaw: true,
    hideImage: true,
    hideActions: true,
  };

  @ViewChild(AuthFormComponent) authFormComponent!: AuthFormComponent;

  // Global
  loading = false;
  user = this.authService.currentUser;

  /** Names of the roles of the current user (shown as a badge). */
  get roleNames(): string[] {
    return (this.authService.currentUserRoles ?? []).map(r => r.name ?? '').filter(Boolean);
  }

  get initial(): string {
    return (this.user?.first_name || this.user?.email || '?').charAt(0);
  }

  // Names
  firstName = this.user?.first_name ?? '';
  lastName = this.user?.last_name ?? '';
  savingNames = false;

  // Avatar
  static readonly AVATAR_MAX_BYTES = 5 * 1024 * 1024;
  static readonly AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  avatarUrl: string | null = null;
  avatarBusy = false;

  ngOnInit() {
    this.loadAvatar();
  }

  ngOnDestroy() {
    this.revokeAvatarUrl();
  }

  private revokeAvatarUrl() {
    if (this.avatarUrl && typeof URL !== 'undefined') {
      URL.revokeObjectURL(this.avatarUrl);
    }
    this.avatarUrl = null;
  }

  private loadAvatar() {
    if (typeof URL === 'undefined' || !this.user?.has_avatar) {
      this.revokeAvatarUrl();
      return;
    }
    this.userService.getUserAvatar().subscribe({
      next: (blob: Blob) => {
        this.revokeAvatarUrl();
        this.avatarUrl = URL.createObjectURL(blob);
      },
      error: () => this.revokeAvatarUrl(),
    });
  }

  onAvatarSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    if (!AccountComponent.AVATAR_TYPES.includes(file.type)) {
      this.notificationService.showToastError('profile.account.picture.errors.type');
      return;
    }
    if (file.size > AccountComponent.AVATAR_MAX_BYTES) {
      this.notificationService.showToastError('profile.account.picture.errors.size');
      return;
    }
    this.avatarBusy = true;
    this.userService.uploadUserAvatar(file).pipe(finalize(() => (this.avatarBusy = false))).subscribe({
      next: (user: ModelsUser) => {
        this.setUser(user);
        this.loadAvatar();
        this.notificationService.showToastSuccess('profile.account.picture.updated');
      },
      error: (error: Error) => handleErrors(error, this.notificationService),
    });
  }

  removeAvatar() {
    this.avatarBusy = true;
    this.userService.deleteUserAvatar().pipe(finalize(() => (this.avatarBusy = false))).subscribe({
      next: () => {
        this.setUser({...this.user, has_avatar: false, avatar_updated_at: undefined});
        this.revokeAvatarUrl();
        this.notificationService.showToastSuccess('profile.account.picture.removed');
      },
      error: (error: Error) => handleErrors(error, this.notificationService),
    });
  }

  saveNames() {
    this.savingNames = true;
    this.userService.updateUserSelf({
      email: this.user?.email,
      first_name: this.firstName.trim(),
      last_name: this.lastName.trim(),
    }).pipe(finalize(() => (this.savingNames = false))).subscribe({
      next: (user: ModelsUser) => {
        this.setUser(user);
        this.notificationService.showToastSuccess('auth.messages.update-success');
      },
      error: (error: Error) => handleErrors(error, this.notificationService),
    });
  }

  private setUser(user: ModelsUser) {
    this.user = user;
    this.authService.currentUser = user;
    this.firstName = user.first_name ?? '';
    this.lastName = user.last_name ?? '';
  }

  // Dialog
  dialogVisible = false;

  constructor(
    private router: Router,
    private authService: AuthService,
    private userService: UserService,
    private confirmService: ConfirmService,
    private notificationService: NotificationService,
    protected dialogService: DialogService,
    protected formService: FormService,
  ) {

    this.dialogService.init([
      {
        status: DialogMode.UPDATE,
        titleLabel: 'settings.account.actions.update-details',
        submitLabel: 'actions.update',
        action: () => this.authFormComponent.onSubmitWrapper(),
      },
      {
        status: DialogMode.PASSWORD,
        titleLabel: 'settings.account.actions.change-password',
        submitLabel: 'actions.update',
        action: () => this.authFormComponent.onSubmitWrapper(),
      },
    ]);

    this.dialogService.dialogVisibilityChange.subscribe((isVisible: boolean) => {
      this.dialogVisible = isVisible;
    });
  }

  // Dialog

  closeDialog() {
    this.dialogService.close();
    this.formService.reset();
  }

  // Form

  submitForm(userForm: FormGroup) {
    if (this.dialogService.isActive(DialogMode.UPDATE)) {
      this.updateUserDetails(userForm);
    }
  }

  // Actions

  onEditUserDetails() {
    this.dialogService.open(DialogMode.UPDATE);
    this.authFormComponent.setConfig(this.formConfigUserDetails);
    this.authFormComponent.patchUserFormServiceValue(this.user!);
  }

  onDelete(event: Event) {
    this.confirmService.showDeleteConfirmation({
      event: event,
      accept: () => this.deleteAccount(),
    });
  }

  // User

  logout() {
    this.authService.logout().subscribe(() => {
      this.router.navigate(['/']).then(() => {
        this.notificationService.showToastSuccess('auth.messages.logout-success')
      });
    });
  }

  updateUserDetails(userForm: FormGroup) {
    this.authFormComponent.setLoading(true);

    // Calling service to update the user details
    this.userService.updateUserSelf({
      ...userForm.value,
      first_name: this.user?.first_name ?? '',
      last_name: this.user?.last_name ?? '',
    }).pipe(finalize(() => {
      // Call is over
      this.authFormComponent.setLoading(false)
    })).subscribe({
      next: (user: ModelsUser) => {
        // Update local user
        this.setUser(user);
        // Clean up
        this.notificationService.showToastSuccess('auth.messages.update-success')
        this.closeDialog();
      },
      error: (error: Error) => {
        this.authFormComponent.handleError(error)
      },
    })
  }

  deleteAccount() {
    this.userService.deleteUserSelf().subscribe({
      next: () => {
        this.authService.logout().subscribe(() => {
          this.router.navigate(['/']).then(() => {
            this.notificationService.showToastSuccess('auth.messages.delete-success')
          });
        });
      },
      error: (error: Error) => {
        handleErrors(error, this.notificationService);
      }
    });
  }
}
