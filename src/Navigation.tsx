import { tr } from './language.ts'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Archive, BookOpen, ScanSearch, ArrowLeft, Box, CircuitBoard, Database, FileQuestion, FlaskConical, Gauge, HardDrive, Keyboard, Menu, Monitor, Expand, Moon, Sun, Network, PanelLeftClose, PanelLeftOpen, RefreshCcw, ServerCrash, SlidersHorizontal, Waypoints, X } from 'lucide-react'
import { LanguageSwitch } from './LanguageSwitch.tsx'
import { href, mapHref } from './navigation.ts'
import type { Location, Section } from './navigation.ts'
import { experiments } from './labs/experiments.ts'
import { overview } from './overview.ts'

export const catalog = { 'toan-canh': [overview], 'tinh-huong': experiments }
const tabs = [
  ['toan-canh', tr('Toàn cảnh', 'Overview'), Network],
  ['tinh-huong', tr('Tình huống', 'Scenarios'), FlaskConical],
] as const

interface TopProps {
  open: boolean
  compact: boolean
  presenting: boolean
  toggleNav: () => void
  togglePresent: () => void
  help: () => void
  position: Location
  last: Record<Section, string>
}

export function Header(props: TopProps | { view: 'intro' | 'scale' }) {
  const view = 'view' in props ? props.view : undefined
  const { open, compact, presenting, toggleNav, togglePresent, help, position, last } = 'view' in props ? {} : props
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  function theme() {
    const next = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#fbfaf9' : '#0b0c11')
    setDark(!dark)
    try { localStorage.setItem('pbl4:vector-lab:theme', next) } catch { /* Private session. */ }
  }
  const Toggle = compact ? (open ? X : Menu) : open ? PanelLeftClose : PanelLeftOpen
  return <header className="mast">
    <div className="mast-brand">
      {!view && !presenting && <button data-testid="toggle-nav" className="icon nav-toggle" onClick={toggleNav} aria-expanded={open} aria-controls="drawer"
        aria-label={open ? tr('Thu mục lục', 'Hide contents') : tr('Mở mục lục', 'Show contents')} title={open ? tr('Thu mục lục', 'Hide contents') : tr('Mở mục lục', 'Show contents')}><Toggle size={19} /></button>}
      <a className="brand" href="/"><img src="./mark.svg" alt="" width="30" height="30" />Vector Lab</a>
    </div>
    <nav aria-label={tr('Góc nhìn', 'Views')} className="sections">
      <a href="/" aria-current={view === 'intro' ? 'page' : undefined}><BookOpen size={17}/>{tr('Giới thiệu', 'Introduction')}</a>
      {tabs.map(([key, label, Icon]) => <a key={key} href={last?.[key] ?? '/' + href(key, catalog[key][0].id)} aria-current={key === position?.section ? 'page' : undefined}>
        <Icon size={17}/>{label}</a>)}
      <a href="/?scale=1" aria-current={view === 'scale' ? 'page' : undefined}><Waypoints size={17}/>{tr('Mở rộng', 'Scaling')}</a>
    </nav>
    <div className="mast-buttons">
      <LanguageSwitch />
      <button data-testid="theme" className="icon" title={dark ? tr('Chuyển sang nền sáng', 'Switch to light theme') : tr('Chuyển sang nền tối', 'Switch to dark theme')}
        aria-label={dark ? tr('Chuyển sang nền sáng', 'Switch to light theme') : tr('Chuyển sang nền tối', 'Switch to dark theme')} onClick={theme}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button>
      {help && <button data-testid="help" className="icon" title={tr('Phím tắt (?)', 'Shortcuts (?)')} aria-label={tr('Phím tắt và thao tác', 'Keyboard shortcuts and controls')} onClick={help}><Keyboard size={19}/></button>}
      {togglePresent && <button data-testid="present" className="present" onClick={togglePresent} aria-pressed={presenting}
        aria-label={presenting ? tr('Thu lại', 'Exit') : tr('Trình chiếu', 'Present')}>
        {presenting ? <ArrowLeft size={17}/> : <Expand size={17}/>}<span>{presenting ? tr('Thu lại', 'Exit') : tr('Trình chiếu', 'Present')}</span>
      </button>}
    </div>
  </header>
}

const areaIcons = [Network, Monitor, SlidersHorizontal, HardDrive, CircuitBoard]
const labIcons = { scan: ScanSearch, backup: Archive, load: Gauge, routing: SlidersHorizontal, offline: ServerCrash, cache: Database, empty: FileQuestion, recovery: RefreshCcw }

export function Drawer({ position, close }: {position: Location; close: () => void}) {
  const { section, id, step } = position
  const [expanded, expand] = useState<string | null>(id)
  useEffect(() => { expand(id) }, [id, section, step])
  const scrollArea = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const active = scrollArea.current?.querySelector('.case-link[aria-current], a.destination[aria-current]')
    if (active) active.scrollIntoView({ block: 'nearest' })
  }, [id, section, step, expanded])

  const areas = section === 'toan-canh'
  const title = areas ? tr('Khu vực', 'Area') : tr('Nhóm tình huống', 'Scenario groups')
  return <aside id="drawer" data-testid="drawer" className="drawer" aria-label={title}>
    <div className="drawer-title">{title}<span>{String(areas ? overview.steps.length : experiments.length).padStart(2, '0')}</span></div>
    <div className="drawer-list" ref={scrollArea}>
      {areas && overview.steps.map((item, i) => {
        const Icon = areaIcons[i] ?? Box
        return <a className="destination" href={mapHref(position.hop, i)} key={item.name} aria-current={i === step ? 'step' : undefined} onClick={close}>
          <Icon size={18}/>{item.name}</a>
      })}
      {section === 'tinh-huong' && experiments.map(lab => {
        const Icon = labIcons[lab.lab!]
        const open = expanded === lab.id
        return <div className="case-group" key={lab.id}>
          <button className="destination" data-lab={lab.id} aria-expanded={open} aria-controls={'cases-' + lab.id}
            aria-current={lab.id === id ? 'true' : undefined} onClick={() => expand(open ? null : lab.id)}>
            <Icon size={17}/><span>{lab.title}</span><ChevronDown size={15}/>
          </button>
          <div className="case-list" id={'cases-' + lab.id} hidden={!open}>
            {lab.steps.map((item, i) => <a className="case-link" key={i} href={href(section, lab.id, i)}
              aria-current={lab.id === id && step === i ? 'step' : undefined} onClick={close}>
              <span>{String(i + 1).padStart(2, '0')}</span>{item.name}
            </a>)}
          </div>
        </div>
      })}
    </div>
    <div className="simulation-info"><FlaskConical size={17}/>{tr('Mô phỏng cục bộ. Thao tác ở đây không thay đổi cụm thật.', 'Local simulation. These controls leave the live cluster untouched.')}</div>
  </aside>
}
