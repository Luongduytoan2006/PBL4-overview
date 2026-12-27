const params = new URLSearchParams(globalThis.location?.search)
let saved: string | null = null
try { saved = globalThis.localStorage?.getItem('pbl4-language') } catch { /* Storage is optional. */ }
export const en = (params.get('lang') ?? saved) === 'en'
if (typeof document !== 'undefined') {
  document.documentElement.lang = en ? 'en' : 'vi'
  if (params.has('lang')) {
    try { localStorage.setItem('pbl4-language', document.documentElement.lang) } catch { /* URL only */ }
  }
  if (en) {
    document.title = 'Vector Lab · Distributed Vector Database'
    document.querySelector('meta[name="description"]')?.setAttribute('content',
      'An interactive tour of distributed vector search for Vietnamese legislation. A PBL4 project at the University of Danang – University of Science and Technology.')
  }
}
export function tr(vi: string, english: string): string {
  return en ? english : vi
}
