/** The sign-in's cryptography, on WebCrypto alone. */

const encoder = new TextEncoder()

const hex = (bytes: Uint8Array): string =>
  Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')

export async function sha256Hex(text: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))))
}

/** 32 random bytes as hex: a session's token. */
export function randomToken(): string {
  return hex(crypto.getRandomValues(new Uint8Array(32)))
}

/**
 * A test account's password, stretched (PBKDF2-SHA-256, salted with its email,
 * so the same pair always hashes alike), as hex. Workers cap PBKDF2 at 100 000
 * iterations.
 */
export async function passwordHash(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits'
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 100_000 },
    key,
    256
  )
  return hex(new Uint8Array(bits))
}

function base64url(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export const base64urlJson = (value: unknown): string =>
  base64url(encoder.encode(JSON.stringify(value)))

/** {@link base64urlJson} read back, or `null` for anything that is not one. */
export function fromBase64urlJson(text: string): unknown {
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, c => c.charCodeAt(0))))
  } catch {
    return null
  }
}
