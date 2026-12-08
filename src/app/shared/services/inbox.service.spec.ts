import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {provideRouter} from '@angular/router';
import {PLATFORM_ID} from '@angular/core';
import {BASE_PATH} from '@core/api';
import {AuthService} from '@core/services/auth.service';
import {InboxService} from './inbox.service';

const API = 'http://api.test';

function setup(platform: 'browser' | 'server') {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      {provide: BASE_PATH, useValue: API},
      {provide: PLATFORM_ID, useValue: platform},
    ],
  });
  return {
    auth: TestBed.inject(AuthService),
    inbox: TestBed.inject(InboxService),
    http: TestBed.inject(HttpTestingController),
  };
}

describe('InboxService', () => {
  it('fetches the unread count when a user signs in and resets on sign out', () => {
    const {auth, inbox, http} = setup('browser');
    auth.currentUser = {email: 'a@b.c'};
    TestBed.tick();
    http.expectOne(`${API}/api/v1/notification/unread-count`).flush({unread: 3});
    expect(inbox.unreadCount()).toBe(3);

    auth.currentUser = undefined;
    TestBed.tick();
    expect(inbox.unreadCount()).toBe(0);
  });

  it('does not call the API on the server', () => {
    const {auth, inbox, http} = setup('server');
    auth.currentUser = {email: 'a@b.c'};
    TestBed.tick();
    inbox.refresh();
    http.expectNone(`${API}/api/v1/notification/unread-count`);
    expect(inbox.unreadCount()).toBe(0);
  });

  it('clamps local adjustments at zero', () => {
    const {inbox} = setup('browser');
    inbox.setUnreadCount(-2);
    expect(inbox.unreadCount()).toBe(0);
  });
});
