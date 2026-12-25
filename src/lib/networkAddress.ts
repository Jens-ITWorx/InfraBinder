type ParsedCidr = { family: 4 | 6; prefix: number; start: bigint; end: bigint }

const ipv4Pattern = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/

function toNumber(parts: string[], radix: number, bits: bigint) {
  return parts.reduce((total, part) => (total << bits) + BigInt(Number.parseInt(part, radix)), 0n)
}

function parseIp(input: string): { family: 4 | 6; value: bigint } | undefined {
  const text = input.trim()
  if (ipv4Pattern.test(text)) return { family: 4, value: toNumber(text.split('.'), 10, 8n) }
  if (!text.includes(':')) return undefined
  const tail = text.slice(text.lastIndexOf(':') + 1)
  let groups = text
  if (tail.includes('.')) {
    if (!ipv4Pattern.test(tail)) return undefined
    const value = toNumber(tail.split('.'), 10, 8n)
    groups = `${text.slice(0, -tail.length)}${(value >> 16n).toString(16)}:${(value & 0xffffn).toString(16)}`
  }
  const halves = groups.split('::')
  if (halves.length > 2) return undefined
  const [head, rest] = halves.map((half) => half ? half.split(':') : [])
  const all = [...head, ...(rest ?? [])]
  if (all.some((group) => !/^[0-9a-f]{1,4}$/i.test(group)) || (rest ? all.length > 7 : all.length !== 8)) return undefined
  return { family: 6, value: toNumber([...head, ...Array<string>(8 - all.length).fill('0'), ...(rest ?? [])], 16, 16n) }
}

/** Reads an address range strictly: exactly one address, one slash and one whole prefix length. */
export function parseCidr(input: string): ParsedCidr | undefined {
  const match = /^([^/\s]+)\/(\d{1,3})$/.exec(input.trim())
  const ip = match && parseIp(match[1])
  if (!match || !ip) return undefined
  const size = ip.family === 4 ? 32 : 128
  const prefix = Number(match[2])
  if (prefix > size) return undefined
  const span = 1n << BigInt(size - prefix)
  const start = ip.value - (ip.value % span)
  return { family: ip.family, prefix, start, end: start + span - 1n }
}

export function validateIpv4(value: string) {
  return ipv4Pattern.test(value.trim())
}

export function validateIp(value: string) {
  return Boolean(parseIp(value))
}

export function validateCidr(value: string) {
  return Boolean(parseCidr(value))
}

/** One spelling per address: 2001:DB8::1 and 2001:db8:0::1 are the same machine. */
export function ipKey(value: string) {
  const ip = parseIp(value)
  return ip ? `${ip.family}:${ip.value}` : value.trim().toLowerCase()
}

export function cidrContains(cidr: string, ipAddress: string) {
  const range = parseCidr(cidr)
  const ip = parseIp(ipAddress)
  return Boolean(range && ip && range.family === ip.family && ip.value >= range.start && ip.value <= range.end)
}

/** Two ranges are equal, nested or separate; they can never overlap halfway. */
export function cidrRelation(left: string, right: string) {
  const [a, b] = [parseCidr(left), parseCidr(right)]
  if (!a || !b || a.family !== b.family) return undefined
  if (a.start === b.start && a.end === b.end) return 'same'
  if (a.start <= b.start && a.end >= b.end) return 'contains'
  return b.start <= a.start && b.end >= a.end ? 'inside' : undefined
}

/** Usable IPv4 hosts. IPv6 ranges return 0: a share of 2^64 addresses says nothing. */
export function subnetCapacity(cidr: string) {
  const range = parseCidr(cidr)
  if (!range || range.family === 6) return 0
  return range.prefix >= 31 ? 33 - range.prefix : 2 ** (32 - range.prefix) - 2
}
