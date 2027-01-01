import fs from 'node:fs';
import https from 'node:https';

const [, , keyFile, certFile, logFile] = process.argv;

const segment = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const accessToken = `${segment({ alg: 'none' })}.${segment({ sub: '1', exp: 4102444800 })}.ci`;
const tokens = { accessToken, refreshToken: 'ci-refresh' };

const routes = {
  'GET /api/v1/auth/providers': () => ({ providers: ['kakao', 'google'] }),
  'POST /api/v1/users/signup': () => null,
  'POST /api/v1/users/login': () => tokens,
  'POST /api/v1/auth/link-ticket': () => ({ ticket: 'ci-ticket' }),
  'POST /api/v1/auth/exchange': () => tokens,
  'POST /api/v1/auth/reissue': () => tokens,
  'POST /api/v1/share-invites/previews': ({ token }) => ({
    groupId: 1,
    groupName: `group-${token}`,
    memberCount: 2,
    alreadyMember: false,
    full: false,
    expiresAt: '2099-01-01T00:00:00Z',
    inviterName: 'CI',
  }),
};

https
  .createServer({ key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile) }, async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;

    const { pathname } = new URL(req.url, 'https://stub');
    const name = `${req.method} ${pathname}`;
    fs.appendFileSync(logFile, `${name} ${raw}\n`);

    if (pathname.startsWith('/oauth2/authorization/')) {
      res.writeHead(302, { Location: 'moneyminder://oauth?code=ci-code&link=linked' }).end();
      return;
    }

    const route = routes[name];
    res.writeHead(route ? 200 : 503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: route ? 200 : 503, message: '', data: route ? route(raw ? JSON.parse(raw) : {}) : null }));
  })
  .listen(443, '::');
