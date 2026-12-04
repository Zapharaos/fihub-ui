import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {BASE_PATH} from '@core/api';
import {SyncService} from './sync.service';
import {isValidAddress, syncErrorKey} from './sync.utils';

describe('SyncService', () => {
  let service: SyncService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), {provide: BASE_PATH, useValue: 'http://api'}],
    });
    service = TestBed.inject(SyncService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should call the sync endpoints', () => {
    service.listSyncProviders().subscribe();
    http.expectOne({method: 'GET', url: 'http://api/api/v1/sync/providers'}).flush([]);

    service.getAccountSync('a/1').subscribe();
    http.expectOne({method: 'GET', url: 'http://api/api/v1/account/a%2F1/sync'}).flush({});

    const input = {provider: 'bitcoin', config: {addresses: ['bc1q']}, auto_sync: true};
    service.setAccountSync('a1', input).subscribe();
    const put = http.expectOne({method: 'PUT', url: 'http://api/api/v1/account/a1/sync'});
    expect(put.request.body).toEqual(input);
    put.flush({});

    service.deleteAccountSync('a1').subscribe();
    http.expectOne({method: 'DELETE', url: 'http://api/api/v1/account/a1/sync'}).flush(null);
    service.runAccountSync('a1').subscribe();
    http.expectOne({method: 'POST', url: 'http://api/api/v1/account/a1/sync/run'}).flush({});
    service.testAccountSync('a1').subscribe();
    http.expectOne({method: 'POST', url: 'http://api/api/v1/account/a1/sync/test'}).flush({ok: true});
    service.listAccountBalances('a1').subscribe();
    http.expectOne({method: 'GET', url: 'http://api/api/v1/account/a1/balances'}).flush([]);
  });

  it('should paginate the runs', () => {
    service.listAccountSyncRuns('a1', 2, 10).subscribe();
    const req = http.expectOne(r => r.url === 'http://api/api/v1/account/a1/sync/runs');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('page_size')).toBe('10');
    req.flush({items: [], total: 0});
  });
});

describe('sync utils', () => {
  it('should map error codes to translation keys', () => {
    expect(syncErrorKey('key-not-read-only')).toBe('accounts.sync.errors.key-not-read-only');
    expect(syncErrorKey('weird')).toBe('accounts.sync.errors.unknown');
    expect(syncErrorKey(null)).toBe('accounts.sync.errors.unknown');
  });

  it('should validate wallet address formats', () => {
    expect(isValidAddress('bitcoin', 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq')).toBe(true);
    expect(isValidAddress('bitcoin', '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')).toBe(true);
    expect(isValidAddress('bitcoin', '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy')).toBe(true);
    expect(isValidAddress('bitcoin', '0x52908400098527886E0F7030069857D2E4169EE7')).toBe(false);
    expect(isValidAddress('bitcoin', 'bc1qOOPS')).toBe(false);
    expect(isValidAddress('ethereum', '0x52908400098527886E0F7030069857D2E4169EE7')).toBe(true);
    expect(isValidAddress('ethereum', '0x123')).toBe(false);
    expect(isValidAddress('binance', 'anything')).toBe(true);
  });
});
