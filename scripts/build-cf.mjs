// Build the static copy of the site for Cloudflare Pages (out/), then, with --deploy, upload it.
//   npm run build:cf     build only
//   npm run deploy:cf    build + upload (needs `npx wrangler login` once on the machine)
// Cloudflare Pages is not connected to GitHub: run deploy:cf after every change to main.
import { execSync } from 'node:child_process'
import { copyFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PROJECT = 'temiloluwa-ajayi'
// the Cloudflare account the project lives in (an id, not a secret); CI=1 stops wrangler asking questions
const ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID || '1f473c1f05fdd6092b84a162ee408bc5'
const env = { ...process.env, STATIC_EXPORT: '1', CLOUDFLARE_ACCOUNT_ID: ACCOUNT, CI: '1' }
const run = (cmd) => execSync(cmd, { stdio: 'inherit', env })

run('npx next build')

// Next 16's static export writes a page's navigation data as  work/__next.work/__PAGE__.txt
// but the browser asks for                                     work/__next.work.__PAGE__.txt
// Copy each one to the name the browser asks for, so page changes stay instant.
let fixed = 0
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (!statSync(full).isDirectory()) continue
    if (name.startsWith('__next.'))
      for (const f of readdirSync(full)) if (f.endsWith('.txt')) (copyFileSync(join(full, f), join(dir, `${name}.${f}`)), fixed++)
    if (name !== '_next') walk(full)
  }
}
walk('out')
console.log(`segment files copied to their requested names: ${fixed}`)

// The link-preview image is exported as a file with no extension; without this Cloudflare
// serves it as application/octet-stream and WhatsApp/LinkedIn may skip the preview.
writeFileSync('out/_headers', '/opengraph-image\n  Content-Type: image/png\n')

// Cloudflare strips ".html" with a 308 redirect, but Google's ownership check wants the
// verification file at its exact name: serve it there directly (200 = rewrite, not redirect).
const googleFiles = readdirSync('out').filter((f) => /^google[0-9a-f]+\.html$/.test(f))
writeFileSync('out/_redirects', googleFiles.map((f) => `/${f} /${f.replace(/\.html$/, '')} 200`).join('\n') + '\n')
if (process.argv.includes('--deploy')) run(`npx -y wrangler@4 pages deploy out --project-name ${PROJECT} --branch main --commit-dirty=true`)
