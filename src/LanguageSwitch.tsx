import { en } from './language.ts'

export function LanguageSwitch() {
  const url = new URL(location.href)
  url.searchParams.set('lang', en ? 'vi' : 'en')
  const label = en ? 'Chuyển sang tiếng Việt' : 'Switch to English'
  return <a lang={en ? 'vi' : 'en'} className="icon language-switch" href={url.href} title={label}
    aria-label={label} hrefLang={en ? 'vi' : 'en'}>{en ? 'VI' : 'EN'}</a>
}
