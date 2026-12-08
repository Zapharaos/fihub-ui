import {describeUserAgent} from './sessions.component';
import {mcpTokenStatus} from './mcp.component';

describe('describeUserAgent', () => {
  it('summarizes browser and OS', () => {
    expect(describeUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36')).toBe('Chrome · Windows');
    expect(describeUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1')).toBe('Safari · iOS');
  });
  it('handles empty', () => {
    expect(describeUserAgent('')).toBe('—');
    expect(describeUserAgent(undefined)).toBe('—');
  });
});

describe('mcpTokenStatus', () => {
  const now = Date.parse('2026-12-08T00:00:00Z');
  it('detects revoked, expired and active', () => {
    expect(mcpTokenStatus({revoked_at: '2026-12-01T00:00:00Z'}, now)).toBe('revoked');
    expect(mcpTokenStatus({expires_at: '2026-12-07T00:00:00Z'}, now)).toBe('expired');
    expect(mcpTokenStatus({expires_at: '2027-01-01T00:00:00Z'}, now)).toBe('active');
    expect(mcpTokenStatus({}, now)).toBe('active');
  });
});
