const fs = require('fs')
const path = require('path')

const stripOuterQuotes = value => {
  const trimmed = String(value || '').trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

const loadEnvFile = file => {
  if (!file || !fs.existsSync(file)) return false

  const raw = fs.readFileSync(file, 'utf8')
  raw.split(/\r?\n/).forEach(line => {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) return

    const normalized = trimmed.startsWith('export ')
      ? trimmed.slice('export '.length).trim()
      : trimmed
    const splitAt = normalized.indexOf('=')
    if (splitAt <= 0) return

    const key = normalized.slice(0, splitAt).trim()
    const value = stripOuterQuotes(normalized.slice(splitAt + 1))
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return
    if (process.env[key] === undefined) process.env[key] = value
  })

  return true
}

const loadServerEnv = ({ cwd = path.resolve(__dirname, '..'), envFile = process.env.ADMIN_ENV_FILE } = {}) => {
  const files = envFile
    ? [path.resolve(envFile)]
    : [
        path.join(cwd, '.env'),
        path.join(cwd, '.env.local')
      ]

  return files.filter(loadEnvFile)
}

module.exports = {
  loadServerEnv
}
