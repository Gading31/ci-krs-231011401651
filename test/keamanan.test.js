// Regresi keamanan (P12): header keamanan HTTP, validasi input berbahaya (XSS/SQLi),
// batas ukuran payload (413), dan penolakan JSON rusak / rute tidak sah.
const { createApp } = require('../src/app');
const { createRepo } = require('../src/repo');
const { createKrsService } = require('../src/krsService');

describe('Regresi keamanan API & Web KRS', () => {
  let server, base;

  beforeAll((done) => {
    server = createApp(createKrsService(createRepo())).listen(0, () => {
      base = `http://localhost:${server.address().port}`;
      done();
    });
  });

  afterAll((done) => {
    server.closeAllConnections();
    server.close(done);
  });

  test('header keamanan aktif dan input berbahaya (XSS/SQLi) ditolak tanpa refleksi', async () => {
    const appRes = await fetch(`${base}/app`);
    expect(appRes.status).toBe(200);
    expect(appRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(appRes.headers.get('x-frame-options')).toBe('DENY');
    expect(appRes.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(appRes.headers.get('x-powered-by')).toBeNull();

    const xssPayload = '<script>alert(1)</script>';
    const xssRes = await fetch(`${base}/krs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nim: '221011400001', kodeMk: xssPayload }),
    });
    const xssBody = await xssRes.text();
    expect(xssRes.status).toBe(404);
    expect(xssBody).not.toContain(xssPayload);

    const sqliPayload = "221011400001' OR '1'='1";
    const sqliPost = await fetch(`${base}/krs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nim: sqliPayload, kodeMk: 'TI701' }),
    });
    const sqliBody = await sqliPost.text();
    expect(sqliPost.status).toBe(404);
    expect(sqliBody).not.toContain("OR '1'='1");

    const sqliGet = await fetch(`${base}/krs/${encodeURIComponent("221011400001' OR 1=1--")}`);
    expect(sqliGet.status).toBe(404);
  });

  test('payload rusak, ukuran body > 100 KiB (413), dan akses/rute tidak sah ditolak aman', async () => {
    const malformed = await fetch(`${base}/krs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"nim": ',
    });
    const malformedText = await malformed.text();
    expect(malformed.status).toBe(400);
    expect(malformedText).not.toMatch(/at .*\.js/);

    const oversized = JSON.stringify({ nim: 'X'.repeat(150 * 1024), kodeMk: 'TI701' });
    const oversizedRes = await fetch(`${base}/krs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: oversized,
    });
    expect(oversizedRes.status).toBe(413);
    expect((await oversizedRes.json()).error).toBe('Body terlalu besar');

    const delUnknown = await fetch(`${base}/krs/999999999999/TI701`, { method: 'DELETE' });
    expect(delUnknown.status).toBe(404);

    const unknownRoute = await fetch(`${base}/admin/config`);
    expect(unknownRoute.status).toBe(404);
  });
});
