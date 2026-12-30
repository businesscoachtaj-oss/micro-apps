// ADDED (30 Dec 2026): someone was turned away 10 times because their email held a character the server
// refuses. Phone keyboards can add spaces and invisible marks, and Persian or Arabic keyboards type their
// own digits. Tidy what we safely can, and explain the rest before anything is sent.
export function cleanEmail(raw: string): string {
  return raw
    .normalize('NFKC')
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\s\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '')
    .toLowerCase()
}

/** What is wrong with an email, in plain words, or null when it is fine. Pass it through cleanEmail first. */
export function emailProblem(email: string): string | null {
  if (!email) return 'Enter your email address.'
  if (/[^\x21-\x7E]/.test(email)) return 'Type your email in English letters and numbers, like you@example.com.'
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(email)) return 'That is not a full email address. It should look like you@example.com.'
  return null
}
