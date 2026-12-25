/**
 * Recognises text that carries a secret *value*. Text that only talks about a
 * secret ("the password is stored in 1Password") is exactly what operators are
 * asked to document, so a bare keyword never matches.
 */
const REDACTED = '[redacted]'

const keyword = String.raw`(?:pass(?:word|wd|phrase|code)|pwd|pw|wachtwoord|kennwort|mot de passe|(?:client[ _-]?)?secret|(?:access[ _-]?|api[ _-]?|auth[ _-]?)?token|(?:api|private|access|license|licence|shared|product)[ _-]?key|apikey|pin[ _-]?code|psk)`

/** `keyword: value`, `keyword=value`. */
const assignment = new RegExp(String.raw`(?<![\w-])(${keyword}["']?[ \t]*(?::|=)[ \t]*["']?)([^\s"']+)(["']?)(?=([^\r\n]*))`, 'gi')
/** `password is value`, `token value`. The value must look machine-made. */
const statement = new RegExp(String.raw`(?<![\w-])(${keyword}[ \t]+(?:is[ \t]+|was[ \t]+|wordt[ \t]+)?)([^\s"']+)`, 'gi')

const knownFormats = [
  /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----(?:[\s\S]*?-----END (?:[A-Z0-9]+ )*PRIVATE KEY-----)?/g,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|glpat-[A-Za-z0-9_-]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|sk-[A-Za-z0-9_-]{20,})/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+/g,
]
const bearer = /\b(bearer[ \t]+)((?=[a-z0-9._~+/-]*\d)[a-z0-9._~+/-]{8,}=*)/gi
const urlCredentials = /(\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@]+:)([^\s/@]+)(?=@)/gi

/** Words that open a pointer to where a secret lives rather than the secret. */
const pointer = /^(?:1password|lastpass|bitwarden|vaultwarden|keepass\w*|keeper|dashlane|passbolt|hudu|vault|see|stored?|saved|kept|held|managed|ask|contact|via|in|on|at|by|with|from|the|none|n\/a|na|unknown|not|no|required|rotat\w*|reset\w*|chang\w*|expir\w*|policy|location|zie|staat|opgeslagen|bewaard|vraag|bij|geen|onbekend|niet)$/i
/** Prefixes that services put in front of the keys they issue. */
const vendorKey = /^(?:sk|pk|rk|gh[pousr]|glpat|xox[abprs])[-_]/i
const placeholder = /^(?:\[redacted\]|<.*|\{\{.*|\$.*|%.*%|\*+|x{3,}|\.{3}|…|-+|_+)$/i

function bareValue(value: string) {
  return value.replace(/[.,;:)\]]+$/, '')
}

function isPointer(value: string) {
  const bare = bareValue(value)
  return !bare || pointer.test(bare) || placeholder.test(value) || placeholder.test(bare)
}

function isAssignedSecret(value: string, rest: string) {
  if (isPointer(value)) return false
  const bare = bareValue(value)
  if (/[\d!@#$%^&*~+=?]/.test(bare) || vendorKey.test(bare)) return true
  // A lone word after the separator is a value; a sentence is an explanation.
  return bare.length >= 4 && !/^[ \t]*[\p{L}>/]/u.test(rest)
}

function isStatedSecret(value: string) {
  const bare = value.replace(/[.,;:)\]]+$/, '')
  if (isPointer(value)) return false
  return bare.length >= 6 && /\d/.test(bare) && /[a-z]/.test(bare) && /^[\w!@#$%^&*~+=?.]+$/.test(bare)
}

export function redactSecretValues(text: string) {
  let result = text
  for (const format of knownFormats) result = result.replace(format, REDACTED)
  result = result.replace(bearer, `$1${REDACTED}`).replace(urlCredentials, `$1${REDACTED}`)
  result = result.replace(assignment, (match, prefix: string, value: string, quote: string, rest: string) =>
    isAssignedSecret(value, rest) ? `${prefix}${REDACTED}${quote}` : match)
  return result.replace(statement, (match, prefix: string, value: string) =>
    isStatedSecret(value) ? `${prefix}${REDACTED}` : match)
}

export function containsSecretValue(text: unknown) {
  if (typeof text !== 'string' || !text) return false
  return redactSecretValues(text) !== text
}
