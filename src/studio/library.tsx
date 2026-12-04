import { useEffect, useMemo, useState } from 'react'
import { Heart, Search, Upload } from 'lucide-react'
import { libraryChoice, parseSvg, SvgIcon } from './icons.tsx'
import type { LibraryIcon } from './icons.tsx'
import type { Design, IconChoice } from '../design.ts'

type IconEntry = { id: string; choice: IconChoice }
const families = ['lucide', 'tabler', 'ph', 'material-symbols', 'heroicons', 'ri']
const memory = (key: string): IconEntry[] => {
  try { return JSON.parse(localStorage.getItem(`elnox-ui:${key}`) ?? '[]') } catch { return [] }
}

export function Library({ assets, onApply, onUpload, onError }: {
  assets: Design['assets']; onApply: (icon: IconChoice) => void;
  onUpload: (icon: IconChoice) => void; onError: (message: string) => void
}) {
  const [query, setQuery] = useState('')
  const [family, setFamily] = useState('')
  const [variant, setVariant] = useState('')
  const [scope, setScope] = useState('library')
  const [rows, setRows] = useState<IconEntry[]>([])
  const [favorites, setFavorites] = useState(() => memory('favorites'))
  const [recent, setRecent] = useState(() => memory('recent'))
  const [compared, setCompared] = useState<IconEntry[]>([])
  const [previewSize, setPreviewSize] = useState(22)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (scope !== 'library') return
    const abort = new AbortController()
    setLoading(true)
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q: query, family, variant })
      void fetch(`/api/icons?${params}`, { signal: abort.signal }).then(async response => {
        if (!response.ok) throw new Error('Icon catalog unavailable.')
        return response.json() as Promise<LibraryIcon[]>
      }).then(found => {
        const supported = found.flatMap(icon => {
          try { return [{ id: icon.id, choice: libraryChoice(icon) }] } catch { return [] }
        })
        setRows(supported)
        setError('')
      }).catch(error => { if (!abort.signal.aborted) setError(error.message) })
        .finally(() => { if (!abort.signal.aborted) setLoading(false) })
    }, 140)
    return () => { clearTimeout(timer); abort.abort() }
  }, [query, family, variant, scope])

  const entries = useMemo(() => scope === 'favorites' ? favorites : scope === 'recent' ? recent : scope === 'uploads'
    ? Object.entries(assets).map(([id, choice]) => ({ id, choice })) : rows, [scope, favorites, recent, assets, rows])
  function apply(entry: IconEntry) {
    const next = [entry, ...recent.filter(item => item.id !== entry.id)].slice(0, 20)
    setRecent(next)
    localStorage.setItem('elnox-ui:recent', JSON.stringify(next))
    onApply(entry.choice)
  }
  function favorite(entry: IconEntry) {
    const exist = favorites.some(item => item.id === entry.id)
    const next = exist ? favorites.filter(item => item.id !== entry.id) : [...favorites, entry].slice(-60)
    setFavorites(next)
    localStorage.setItem('elnox-ui:favorites', JSON.stringify(next))
  }

  return <section className="asset-library" aria-label="Icon library">
    <div className="panel-heading">Icon library
      <label className="upload-button" title="Upload SVG"><Upload size={13}/><span>SVG</span>
        <input type="file" aria-label="Upload SVG" accept=".svg,image/svg+xml" onChange={async event => {
          const file = event.currentTarget.files?.[0]
          if (!file) return
          try {
            if (file.size > 100000) throw new Error('SVG exceeds the 100 kB asset limit.')
            onUpload({ name: file.name.replace(/\.svg$/i, '').slice(0, 120), collection: 'Custom', license: 'Owner supplied', asset: parseSvg(await file.text()) })
            setScope('uploads')
          } catch (error) { onError(error instanceof Error ? error.message : 'SVG unsupported.') }
        }}/></label>
    </div>
    <label className="search-box"><Search size={15}/><input aria-label="Search icons" placeholder="Search brain, book…" value={query} maxLength={80}
      onChange={event => { setQuery(event.target.value); setScope('library') }}/></label>
    <div className="library-filters">
      <select aria-label="Icon collection" value={family} onChange={event => { setFamily(event.target.value); setScope('library') }}>
        <option value="">All families</option>{families.map(name => <option key={name}>{name}</option>)}</select>
      <select aria-label="Icon variant" value={variant} onChange={event => { setVariant(event.target.value); setScope('library') }}>
        <option value="">All styles</option>{['outline', 'filled', 'light', 'bold', 'duotone'].map(name => <option key={name}>{name}</option>)}</select>
    </div>
    <div className="mini-tabs">
      {['library','favorites','recent','uploads'].map(value => <button key={value} aria-pressed={scope === value}
        onClick={() => setScope(value)}>{value}</button>)}
    </div>
    {error && scope === 'library' && <p className="panel-empty" role="alert">{error}</p>}
    {!error && loading && scope === 'library' && <p className="panel-empty" role="status">Searching collections…</p>}
    {entries.length === 0 && (!loading || scope !== 'library') && <p className="panel-empty">No compatible icons.</p>}
    <div className="icon-grid">
      {entries.map(entry => <div className="icon-card" key={entry.id}>
        <button className="icon-main" aria-label={`Apply ${entry.choice.name} (${entry.choice.collection})`}
          title={`${entry.choice.name} · ${entry.choice.collection} · ${entry.choice.license}`} onClick={() => apply(entry)}>
          <SvgIcon icon={entry.choice.asset} style={{ width: Math.min(previewSize, 30), height: Math.min(previewSize, 30) }}/>
          <small>{entry.choice.name}</small>
        </button>
        <button className="icon-favorite" aria-label={`Favorite ${entry.choice.name}`}
          aria-pressed={favorites.some(item => item.id === entry.id)} onClick={() => favorite(entry)}><Heart size={11}/></button>
        <button className="icon-compare" aria-label={`Compare ${entry.choice.name}`} onClick={() => setCompared(current =>
          current.some(other => other.id === entry.id) ? current.filter(other => other.id !== entry.id) : [...current.slice(-2), entry])}>+</button>
      </div>)}
    </div>
    {compared.length > 0 && <div className="compare-tray">
      <label>Compare at <input type="number" aria-label="Icon preview size" min={8} max={72} value={previewSize} onChange={event => {
        const value = event.target.valueAsNumber
        if (value >= 8 && value <= 72) setPreviewSize(value)
      }}/> px</label>
      <div>{compared.map(entry => <button title={entry.choice.name} aria-label={`Apply compared ${entry.choice.name}`} key={entry.id} onClick={() => apply(entry)}>
        <SvgIcon icon={entry.choice.asset} style={{ width: previewSize, height: previewSize }}/></button>)}</div>
    </div>}
  </section>
}
