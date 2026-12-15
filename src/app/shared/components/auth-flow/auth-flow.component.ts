import {AfterViewInit, Component, EventEmitter, Input, OnInit, Output, signal, ViewChild} from '@angular/core';
import {Button} from 'primeng/button';
import {TranslatePipe} from '@ngx-translate/core';
import {AuthFormComponent, AuthFormFieldConfig} from "@shared/components/auth-form/auth-form.component";
import {FormGroup} from "@angular/forms";
import {AuthOtpStore, AuthRequestKey} from "@shared/stores/auth-otp.service";
import {Router} from "@angular/router";
import {NotificationService} from "@shared/services/notification.service";
import {ResponseError} from "@shared/utils/errors";

export interface AuthFlowStep {
  formConfig: AuthFormFieldConfig;
  onSubmit: (form: FormGroup) => Promise<void>;
  /** Optional step: skipped when this returns true at the time the previous step completes */
  skip?: () => boolean;
}

/**
 * Thrown by a step that already handled its failure (e.g. restarted the flow): no error is displayed.
 */
export class AuthFlowHandledError extends Error {}

@Component({
  selector: 'app-auth-flow',
  imports: [
    AuthFormComponent,
    Button,
    TranslatePipe,
  ],
  templateUrl: './auth-flow.component.html',
  styleUrl: './auth-flow.component.scss'
})
export class AuthFlowComponent implements OnInit, AfterViewInit {
  @Input() setup?: () => Promise<void>;
  @Input() title?: string | undefined;
  @Input() steps: AuthFlowStep[] = [];
  @Input() authRequestKey!: AuthRequestKey;
  /** Emitted when the user (or a step) restarts the flow, so that the page can reset its own state */
  @Output() restarted = new EventEmitter<void>();
  /** Index of the displayed step: past the first one, a "start over" link is shown so that no step is a dead end */
  readonly currentIndex = signal(0);
  currentStepFormConfig: AuthFormFieldConfig = {};
  readyForNextStep = true;

  @ViewChild(AuthFormComponent) authFormComponent!: AuthFormComponent;

  constructor(
    private authOtpStore: AuthOtpStore,
    private router: Router,
    private notificationService: NotificationService,
  ) {
  }

  ngOnInit(): void {

    // Not allowed to proceed to the next step until the setup is complete
    if (this.setup) {
      this.readyForNextStep = false;
    }

    // Subscribe to the request observable -> watch for changes in the request state
    this.authOtpStore.getAsObservable(this.authRequestKey)?.subscribe((request) => {
      // If there is a valid request, apply new step configuration
      if (request && this.readyForNextStep) {
        if (!request.currentStepIndex) {
          // If the current step index is not set, default to the first step
          request.currentStepIndex = 0;
        }
        this.readyForNextStep = false;
        this.applyStep(request.currentStepIndex);
      }
    });
  }

  async ngAfterViewInit(): Promise<void> {
    // Initialize the authOtpStore to set up the initial state
    this.authOtpStore.init(this.authRequestKey);

    // If the request was not initialized, force it to the first step
    if (!this.authOtpStore.get(this.authRequestKey)) {
      this.authOtpStore.set(this.authRequestKey, {
        currentStepIndex: 0,
      });
    }

    if (this.setup) {
      try {
        // Set to true before calling the setup function so that the observable subscription can react
        this.readyForNextStep = true;
        await this.setup();
      } catch(error: unknown) {
        // Reset the state to prevent further steps from being applied
        this.readyForNextStep = false;
        // Handle any errors that occur during form submission
        this.authFormComponent.handleError(error as ResponseError);
      }
    }
  }

  async submit(form: FormGroup) {
    // Retrieve the current step index from the authOtpStore
    const index = this.authOtpStore.get(this.authRequestKey)?.currentStepIndex;

    // Step conditions aren't met, handle the error
    if (index === undefined || index === null || index >= this.steps.length) {
      this.router.navigate(['/auth']).then(() => {
        this.notificationService.showToastError('error.default')
      })
      return;
    }

    // Check if the request is expired
    if (AuthOtpStore.isRequestExpired(this.authOtpStore.get(this.authRequestKey))) {
      this.authOtpStore.reset(this.authRequestKey)
      this.notificationService.showToastError('auth.otp-flow.messages.request-expired');
      return;
    }

    // Set the form into loading state
    this.authFormComponent.setLoading(true);

    try {
      // Attempt to submit the form using the current step's onSubmit method
      await this.steps[index].onSubmit(form)

      // Check if there is a next step (skipping the optional ones not needed) and move to it
      let next = index + 1;
      while (next < this.steps.length && this.steps[next].skip?.()) {
        next++;
      }
      if (next < this.steps.length) {
        this.readyForNextStep = true; // Allow the next step to be applied
        this.authOtpStore.set(this.authRequestKey, {
          ...this.authOtpStore.get(this.authRequestKey)!,
          currentStepIndex: next,
        });
      }
      else {
        // Finalize the request by resetting the authOtpStore
        this.authOtpStore.reset(this.authRequestKey);
      }
    } catch(error: unknown) {
      // Handle any errors that occur during form submission (unless the step already did)
      if (!(error instanceof AuthFlowHandledError)) {
        this.authFormComponent.handleError(error as ResponseError);
      }
    } finally {
      // Reset loading state regardless of success or failure
      this.authFormComponent.setLoading(false);
    }
  }

  /** Back to the first step, e.g. when the request expired */
  restart() {
    this.readyForNextStep = true;
    this.authOtpStore.set(this.authRequestKey, {currentStepIndex: 0});
    this.restarted.emit();
  }

  /** Back to an earlier step, keeping the request data (e.g. to type another address) */
  goToStep(index: number) {
    const request = this.authOtpStore.get(this.authRequestKey);
    this.readyForNextStep = true;
    this.authOtpStore.set(this.authRequestKey, {...request, currentStepIndex: index});
  }

  /** Re-applies the configuration of the current step (after the step changed its formConfig) */
  refreshStep() {
    const index = this.authOtpStore.get(this.authRequestKey)?.currentStepIndex ?? 0;
    this.applyStep(index);
  }

  private applyStep(index: number) {
    this.currentIndex.set(index);
    const nextStepFormConfig = this.steps[index]?.formConfig;
    setTimeout(() => {
      this.authFormComponent.setConfig(nextStepFormConfig);
      this.currentStepFormConfig = nextStepFormConfig;
    });
  }
}
