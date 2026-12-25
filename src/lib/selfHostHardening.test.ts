import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()

describe('self-host release hardening', () => {
  it('serves the static app with conservative security headers', () => {
    const nginx = read('nginx.conf')

    expect(nginx).toContain('X-Content-Type-Options "nosniff"')
    expect(nginx).toContain('Referrer-Policy "no-referrer"')
    expect(nginx).toContain('Permissions-Policy "camera=(self), microphone=(), geolocation=(), payment=()"')
    expect(nginx).toContain('X-Frame-Options "DENY"')
    expect(nginx).toContain('Strict-Transport-Security "max-age=31536000" always;')
    // Whether other hosts under the domain need HTTPS is not up to this application.
    expect(nginx).not.toContain('includeSubDomains')
    expect(nginx).toContain("Content-Security-Policy \"default-src 'self';")
    expect(nginx).toContain("object-src 'none'")
    expect(nginx).toContain("frame-ancestors 'none'")
    expect(nginx).toContain("img-src 'self' https: data: blob:")
    expect(nginx).toContain('location = /sw.js')
    expect(nginx).toContain('Cache-Control "no-cache, no-store, must-revalidate"')
  })

  it('ships as one application container with same-container API routing', () => {
    const compose = read('docker-compose.yml')
    const dockerfile = read('Dockerfile')
    const nginx = read('nginx.conf')

    const serviceSection = compose.replaceAll('\r\n', '\n').split('\nvolumes:')[0]
    expect(serviceSection.match(/^  [a-z][a-z0-9-]+:$/gm)).toEqual(['  infrabinder:', '  predeploy-backup:'])
    const [app, backup] = serviceSection.split('\n  predeploy-backup:\n')
    expect(app).toContain('    restart: unless-stopped')
    expect(app).toContain('    depends_on:\n      predeploy-backup:\n        condition: service_completed_successfully')
    expect(backup).toContain('    restart: "no"')
    expect(backup).toContain('    network_mode: none')
    expect(backup).toContain('    healthcheck:\n      disable: true')
    expect(backup).toContain('    entrypoint: ["node", "/app/server/src/predeploy-backup.mjs"]')
    expect(backup).not.toMatch(/^    ports:/m)
    for (const service of [app, backup]) expect(service).toContain('      - infrabinder-auth-state:/data')
    expect(compose).not.toContain('container_name: ${AUTH_APP_NAME')
    expect(dockerfile).toContain('supervisord')
    expect(dockerfile).toContain('USER 10001:10001')
    expect(dockerfile).toContain('node:24-alpine@sha256:')
    expect(dockerfile).toContain('npm ci --omit=dev')
    expect(dockerfile).toContain('COPY --chown=10001:10001')
    expect(dockerfile).not.toContain('RUN chown -R 10001:10001')
    expect(dockerfile).toContain('rm -rf /usr/local/lib/node_modules/npm /opt/yarn-v*')
    expect(nginx).toContain('proxy_pass http://127.0.0.1:4000;')
    expect(nginx).toContain('listen 8080;')
    expect(read('docker/nginx.conf')).toContain('client_max_body_size 3m;')
    expect(nginx).toContain('location = /api')
    expect(nginx).toContain('proxy_set_header X-Forwarded-For $remote_addr;')
    expect(nginx).not.toContain('proxy_set_header X-Forwarded-For $http_x_forwarded_for;')
    expect(nginx).toContain('error_page 413 = @api_payload_too_large;')
    expect(nginx).toContain('"code":"PAYLOAD_TOO_LARGE"')
    expect(compose).toContain('user: "10001:10001"')
    expect(compose).toContain('read_only: true')
    expect(compose).toContain('no-new-privileges:true')
    expect(compose).toContain('cap_drop:')
    expect(compose).toContain('- ALL')
    expect(compose).toContain('${HOST_PORT:-1215}:8080')
    expect(compose).toContain('net.unraid.docker.icon: "https://infrabinder.itworx.tech/infrabinder-dockerman.png"')
    expect(compose).toContain('ALLOW_DEMO_ENTRA: "true"')
  })

  it('keeps the public demo entrypoint available as a permanent product requirement', () => {
    const loginScreen = read('src/auth/LoginScreen.tsx')
    const authContext = read('src/auth/AuthContext.tsx')

    const compose = read('docker-compose.yml')
    const config = read('server/src/config.ts')
    expect(compose).toContain('ALLOW_DEMO_ENTRA: "true"')
    expect(config).toContain('const allowDemoEntra = true')
    expect(loginScreen).toContain('data-testid="enter-demo"')
    expect(authContext).not.toContain('if (!serverConfig?.allowDemoEntra) return')
    expect(authContext).toContain("sessionStorage.getItem(DEMO_MODE_KEY) === '1'")
  })

  it('purges cached Homelab records before repository data reaches the UI', () => {
    const appState = read('src/app/useInfraBinderAppState.ts')
    const purgeIndex = appState.indexOf('if (!canAccessHomelab) await clearRestrictedWorkspace(currentBrowserStorageScope())')
    const loadIndex = appState.indexOf('await store.session.load()')

    expect(purgeIndex).toBeGreaterThan(-1)
    expect(loadIndex).toBeGreaterThan(purgeIndex)
    // The session fills the state, and only after that load; nothing else may write records into it.
    // Following another tab starts when the first load is done.
    expect(appState.indexOf('store.session.load()')).toBeGreaterThan(purgeIndex)
    expect(appState).toMatch(/if \(!dataReady\) return\s+const refresh = \(\) => \{ void store\.session\.load\(\)/)
    expect(appState.split('store.session.load()')).toHaveLength(3)
    expect(appState).not.toMatch(/\bsetState\(/)
  })

  it('keeps Homelab records out of the generic client demo seed at source', () => {
    const mockData = read('src/data/mockData.ts')
    const demoSeed = read('src/lib/demoSeed.ts')

    expect(mockData).not.toContain("'ws-homelab'")
    expect(mockData).not.toContain('12U Wall Rack')
    expect(demoSeed).not.toMatch(/from ['"]\.\.\/data\/homelab/)
  })
})

function read(path: string) {
  return readFileSync(join(root, path), 'utf8')
}
