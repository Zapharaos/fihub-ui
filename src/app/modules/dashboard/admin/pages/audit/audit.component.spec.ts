import {TestBed} from '@angular/core/testing';
import {BehaviorSubject, of} from 'rxjs';
import {convertToParamMap, ActivatedRoute, Router} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {AuditService} from '@core/api';
import {LanguageService} from '@shared/services/language.service';
import {NotificationService} from '@shared/services/notification.service';
import {ThemeService} from '@shared/services/theme.service';
import {AuditComponent} from './audit.component';

describe('AuditComponent', () => {
  let api: { listAuditEvents: jest.Mock; listSuspiciousLogins: jest.Mock; listLoginCountries: jest.Mock };
  let router: { navigate: jest.Mock };
  let params$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let component: AuditComponent;
  let internals: any; // eslint-disable-line @typescript-eslint/no-explicit-any

  const create = (query: Record<string, string> = {}) => {
    params$ = new BehaviorSubject(convertToParamMap(query));
    TestBed.configureTestingModule({
      providers: [
        {provide: AuditService, useValue: api},
        {provide: Router, useValue: router},
        {provide: ActivatedRoute, useValue: {queryParamMap: params$.asObservable()}},
        {provide: NotificationService, useValue: {showToastError: jest.fn()}},
        {provide: LanguageService, useValue: {language: {code: 'en'}}},
        {provide: ThemeService, useValue: {isDark: () => false}},
        {provide: TranslateService, useValue: {instant: (k: string) => k, onLangChange: of()}},
      ],
    });
    component = TestBed.runInInjectionContext(() => new AuditComponent());
    internals = component;
    component.ngOnInit();
  };

  beforeEach(() => {
    api = {
      listAuditEvents: jest.fn().mockReturnValue(of({items: [{id: 'e1'}], total: 1})),
      listSuspiciousLogins: jest.fn().mockReturnValue(of({items: [], total: 0})),
      listLoginCountries: jest.fn().mockReturnValue(of([{country_code: 'FR', count: 3, suspicious_count: 1}])),
    };
    router = {navigate: jest.fn().mockResolvedValue(true)};
  });

  it('should load the history by default', () => {
    create();
    expect(api.listAuditEvents).toHaveBeenCalledWith(undefined, undefined, undefined, undefined, undefined, undefined, 1, 25);
    expect(internals.items().length).toBe(1);
    expect(internals.total()).toBe(1);
  });

  it('should open the view and the user given by the deep link', () => {
    create({view: 'countries', user: 'u1'});
    expect(api.listLoginCountries).toHaveBeenCalledWith('u1');
    expect(internals.totals()).toEqual([
      {key: 'totalLogins', value: 3}, {key: 'totalSuspicious', value: 1}, {key: 'totalCountries', value: 1},
    ]);
  });

  it('should load the suspicious logins', () => {
    create({view: 'suspicious'});
    expect(api.listSuspiciousLogins).toHaveBeenCalledWith(undefined, undefined, 1, 25);
  });

  it('should send the filters and go back to the first page', () => {
    create();
    internals.page.set(3);
    internals.types.set(['login_failure']);
    internals.status.set('failure');
    internals.search.set(' bob ');
    internals.applyHistoryFilters();
    expect(api.listAuditEvents).toHaveBeenLastCalledWith(undefined, ['login_failure'], 'failure', undefined, undefined, 'bob', 1, 25);
  });

  it('should paginate', () => {
    create();
    internals.onPage({page: 2});
    expect(api.listAuditEvents).toHaveBeenLastCalledWith(undefined, undefined, undefined, undefined, undefined, undefined, 3, 25);
  });

  it('should keep the url as source of truth when changing view or user', () => {
    create();
    internals.selectView('suspicious');
    expect(router.navigate).toHaveBeenCalledWith([], expect.objectContaining({queryParams: {view: 'suspicious', user: null}}));
    internals.filterUser('u9');
    expect(router.navigate).toHaveBeenLastCalledWith([], expect.objectContaining({queryParams: {view: null, user: 'u9'}}));
  });

  it('should pick a severity from the event', () => {
    create();
    expect(internals.severity({event_type: 'login_suspicious'})).toBe('warn');
    expect(internals.severity({event_type: 'login_failure', status: 'failure'})).toBe('danger');
    expect(internals.severity({event_type: 'login_success'})).toBe('success');
    expect(internals.severity({event_type: 'transaction_create'})).toBe('secondary');
  });
});
