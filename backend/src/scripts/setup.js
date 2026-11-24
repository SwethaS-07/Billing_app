import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
const envPath = new URL('../../.env', import.meta.url)

if (existsSync(envPath)) {
  console.log('backend/.env already exists — leaving it unchanged.')
  process.exit(0)
}

const template = readFileSync(new URL('../../.env.example', import.meta.url), 'utf8')
const secret = randomBytes(48).toString('hex')
const contents = template
  .replace('DB_PASSWORD=your_mysql_password', 'DB_PASSWORD=')
  .replace('JWT_SECRET=replace_with_a_long_random_secret', `JWT_SECRET=${secret}`)

writeFileSync(envPath, contents)
console.log('Created backend/.env with a generated JWT_SECRET.')
console.log('Next: set DB_PASSWORD in backend/.env, then run `npm run migrate` and `npm run seed`.')
