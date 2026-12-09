import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Copy, Check, Bookmark, Eye, Plus, X, Sparkles, Zap, Command, Download, Calculator, Library, Compass, Wand2, Clock, Flame, CornerDownLeft } from 'lucide-react'
import { prompts as BUILT_IN, CATEGORIES, MODELS } from './data/promptsDatabase.js'

const TABS = [
  { id: 'studio', label: 'Studio', icon: Wand2 },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'vault', label: 'My Vault', icon: Library },
  { id: 'roi', label: 'ROI Calculator', icon: Calculator }
]

function useLS(key, init) {
  const [v, setV] = useState(() => {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : init } catch { return init }
  })
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* storage unavailable */ } }, [key, v])
  return [v, setV]
}

function Magnetic({ children, className = '', ...rest }) {
  const ref = useRef(null)
  const move = (e) => {
    const r = ref.current.getBoundingClientRect()
    ref.current.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.2}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`
  }
  const leave = () => { if (ref.current) ref.current.style.transform = '' }
  return <button ref={ref} onMouseMove={move} onMouseLeave={leave} style={{ transition: 'transform .2s ease-out' }} className={className} {...rest}>{children}</button>
}

function Modal({ open, onClose, children, wide }) {
  useEffect(() => {
    if (!open) return undefined
    const h = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm overflow-y-auto" onMouseDown={onClose}>
          <motion.div initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }} onMouseDown={(e) => e.stopPropagation()} className={`glass rounded-2xl w-full ${wide ? 'max-w-5xl' : 'max-w-xl'} bg-[#0b0b10]/90 my-auto`}>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function PromptCard({ p, saved, copied, onCopy, onSave, onInspect }) {
  const ref = useRef(null)
  const move = (e) => {
    const el = ref.current; const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height
    el.style.setProperty('--mx', `${x * 100}%`); el.style.setProperty('--my', `${y * 100}%`)
    el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 6}deg)`
  }
  const leave = () => { if (ref.current) ref.current.style.transform = '' }
  return (
    <div ref={ref} onMouseMove={move} onMouseLeave={leave} className="spot glass rounded-2xl p-5 flex flex-col gap-3 hover:border-cyan/40">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] px-2 py-1 rounded-md bg-violet/15 text-violet-300 text-violet-200 font-mono">{p.modelBadge}</span>
        <span className="text-[11px] text-emerald font-mono flex items-center gap-1"><Clock size={12} />{p.timeSaved} saved</span>
      </div>
      <h3 className="font-display text-lg font-semibold text-white leading-snug">{p.title}</h3>
      <p className="text-sm text-zinc-400 flex-1">{p.description}</p>
      <div className="flex items-center justify-between text-xs text-zinc-500">
        <span>{p.category}</span>
        <span className="flex items-center gap-1"><Flame size={12} />{p.usesCount.toLocaleString()}</span>
      </div>
      <div className="flex gap-2">
        <button onClick={() => onCopy(p)} className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-cyan/15 hover:bg-cyan/25 text-cyan py-2 text-sm font-medium transition">
          {copied ? <Check size={15} /> : <Copy size={15} />}{copied ? 'Copied' : 'Copy'}
        </button>
        <button onClick={() => onInspect(p)} aria-label="Inspect output" className="px-3 rounded-lg glass hover:bg-white/10 transition"><Eye size={15} /></button>
        <button onClick={() => onSave(p)} aria-label="Save to vault" className={`px-3 rounded-lg glass hover:bg-white/10 transition ${saved ? 'text-emerald' : ''}`}><Bookmark size={15} fill={saved ? 'currentColor' : 'none'} /></button>
      </div>
    </div>
  )
}

function Architect({ toast }) {
  const [goal, setGoal] = useState('Write a landing page that converts')
  const [model, setModel] = useState('Claude 3.7 Sonnet')
  const [tone, setTone] = useState('Confident & concise')
  const [level, setLevel] = useState('Advanced')
  const [phase, setPhase] = useState('idle')
  const [out, setOut] = useState('')
  const timers = useRef([])
  useEffect(() => () => timers.current.forEach((t) => { clearTimeout(t); clearInterval(t) }), [])
  const full = `# ROLE\nYou are a world-class specialist working inside ${model}.\n\n# GOAL\n${goal}\n\n# STYLE\nTone: ${tone}. Complexity: ${level}. Write for a smart reader with no time to waste.\n\n# PROCESS\n1. Ask up to 3 clarifying questions only if essential.\n2. Draft a short plan, then execute it step by step.\n3. Self-critique against the goal and revise once.\n\n# OUTPUT FORMAT\n- Lead with the result, no preamble.\n- Use headings and bullet points where helpful.\n- End with 3 ways to improve the result further.\n\n# CONSTRAINTS\nNo filler, no invented facts. State assumptions explicitly.`
  const run = () => {
    timers.current.forEach((t) => { clearTimeout(t); clearInterval(t) })
    setOut(''); setPhase('thinking')
    const t = setTimeout(() => {
      setPhase('typing'); let i = 0
      const iv = setInterval(() => {
        i += 4; setOut(full.slice(0, i))
        if (i >= full.length) { clearInterval(iv); setPhase('done'); toast('Master prompt ready') }
      }, 14)
      timers.current.push(iv)
    }, 1600)
    timers.current.push(t)
  }
  const copy = async () => { try { await navigator.clipboard.writeText(out); toast('Prompt copied to clipboard') } catch { toast('Copy failed — select the text manually') } }
  const sel = 'w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-cyan'
  return (
    <div className="glass rounded-3xl p-5 sm:p-7 grid lg:grid-cols-2 gap-6 shadow-[0_0_80px_-20px_rgba(6,182,212,0.35)]">
      <div className="space-y-4">
        <div className="flex items-center gap-2 font-display font-semibold text-white"><Sparkles size={18} className="text-cyan" />Live Prompt Architect</div>
        <label className="block text-xs text-zinc-400">Goal<input value={goal} onChange={(e) => setGoal(e.target.value)} className={`${sel} mt-1`} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs text-zinc-400">Target model
            <select value={model} onChange={(e) => setModel(e.target.value)} className={`${sel} mt-1`}>{MODELS.map((m) => <option key={m}>{m}</option>)}</select></label>
          <label className="block text-xs text-zinc-400">Complexity
            <select value={level} onChange={(e) => setLevel(e.target.value)} className={`${sel} mt-1`}>{['Beginner', 'Intermediate', 'Advanced', 'Expert'].map((m) => <option key={m}>{m}</option>)}</select></label>
        </div>
        <label className="block text-xs text-zinc-400">Tone / style
          <select value={tone} onChange={(e) => setTone(e.target.value)} className={`${sel} mt-1`}>{['Confident & concise', 'Friendly & warm', 'Academic & rigorous', 'Bold & provocative', 'Cinematic & vivid'].map((m) => <option key={m}>{m}</option>)}</select></label>
        <Magnetic onClick={run} disabled={phase === 'thinking' || phase === 'typing' || !goal.trim()} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-black bg-gradient-to-r from-cyan to-violet disabled:opacity-50 shadow-[0_0_30px_rgba(139,92,246,0.4)]">
          <Zap size={16} />Synthesize Master Prompt
        </Magnetic>
      </div>
      <div className="bg-black/50 border border-white/10 rounded-2xl p-4 min-h-[280px] font-mono text-[12.5px] text-zinc-300 relative overflow-auto max-h-[420px]">
        {phase === 'idle' && <p className="text-zinc-500">Your engineered prompt will appear here. Choose your settings and synthesize.</p>}
        {phase === 'thinking' && (
          <div className="space-y-2 text-cyan">
            {['Analyzing goal…', 'Mapping model strengths…', 'Structuring role, process and constraints…'].map((s, i) => (
              <motion.p key={s} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.45 }}>▸ {s}</motion.p>))}
          </div>
        )}
        {(phase === 'typing' || phase === 'done') && <pre className="whitespace-pre-wrap">{out}{phase === 'typing' && <span className="animate-pulse text-cyan">▌</span>}</pre>}
        {phase === 'done' && <button onClick={copy} className="sticky bottom-0 float-right mt-2 flex items-center gap-2 text-xs px-3 py-2 rounded-lg bg-emerald/20 text-emerald hover:bg-emerald/30"><Copy size={13} />Copy prompt</button>}
      </div>
    </div>
  )
}

function Roi() {
  const [team, setTeam] = useState(8)
  const [hrs, setHrs] = useState(10)
  const [rate, setRate] = useState(60)
  const monthly = Math.round(team * hrs * 0.45 * 4.33)
  const annual = monthly * 12 * rate
  const boost = Math.min(60, Math.round((hrs * 0.45 / 40) * 100 * 2.2))
  const Slider = ({ label, v, set, min, max, suffix }) => (
    <label className="block"><div className="flex justify-between text-sm mb-2"><span className="text-zinc-400">{label}</span><span className="font-mono text-cyan">{suffix === '$' ? '$' + v : v}{suffix !== '$' ? suffix : ''}</span></div>
      <input type="range" min={min} max={max} value={v} onChange={(e) => set(Number(e.target.value))} /></label>
  )
  const Bar = ({ label, pct, color }) => (
    <div><div className="flex justify-between text-xs text-zinc-400 mb-1"><span>{label}</span><span>{pct}%</span></div>
      <div className="h-2 rounded-full bg-white/10 overflow-hidden"><motion.div className="h-full rounded-full" style={{ background: color }} animate={{ width: `${pct}%` }} transition={{ type: 'spring', stiffness: 80, damping: 18 }} /></div></div>
  )
  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="glass rounded-3xl p-6 space-y-6">
        <Slider label="Team size" v={team} set={setTeam} min={1} max={200} suffix=" people" />
        <Slider label="Repetitive hours per person / week" v={hrs} set={setHrs} min={1} max={40} suffix=" h" />
        <Slider label="Hourly value" v={rate} set={setRate} min={15} max={300} suffix="$" />
        <p className="text-xs text-zinc-500">Assumes NEXUS workflows automate about 45% of repetitive work.</p>
      </div>
      <div className="glass rounded-3xl p-6 space-y-5">
        <div><p className="text-sm text-zinc-400">Hours saved / month</p><p className="font-display text-5xl font-bold grad-text">{monthly.toLocaleString()}</p></div>
        <div><p className="text-sm text-zinc-400">Annual savings</p><p className="font-display text-4xl font-bold text-emerald">${annual.toLocaleString()}</p></div>
        <Bar label="Productivity boost" pct={boost} color="linear-gradient(90deg,#06B6D4,#8B5CF6)" />
        <Bar label="Share of work automated" pct={45} color="#10B981" />
      </div>
    </div>
  )
}

export default function App() {
  const [tab, setTab] = useState('studio')
  const [custom, setCustom] = useLS('nexus.custom', [])
  const [savedIds, setSavedIds] = useLS('nexus.saved', [])
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('All')
  const [model, setModel] = useState('All')
  const [sort, setSort] = useState('popular')
  const [inspect, setInspect] = useState(null)
  const [create, setCreate] = useState(false)
  const [palette, setPalette] = useState(false)
  const [pq, setPq] = useState('')
  const [copiedId, setCopiedId] = useState(null)
  const [toasts, setToasts] = useState([])
  const [form, setForm] = useState({ title: '', category: CATEGORIES[0], model: MODELS[0], text: '' })

  const all = useMemo(() => [...custom, ...BUILT_IN], [custom])
  const toast = useCallback((msg) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, msg }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600)
  }, [])
  const go = (id) => { setTab(id); window.scrollTo({ top: 0, behavior: 'smooth' }) }

  useEffect(() => {
    const h = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((o) => !o); setPq('') } }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const copy = async (p) => {
    try { await navigator.clipboard.writeText(p.promptTemplate); setCopiedId(p.id); toast(`Copied “${p.title}”`); setTimeout(() => setCopiedId(null), 1600) } catch { toast('Copy failed — select the text manually') }
  }
  const toggleSave = (p) => {
    const has = savedIds.includes(p.id)
    setSavedIds(has ? savedIds.filter((i) => i !== p.id) : [...savedIds, p.id])
    toast(has ? 'Removed from vault' : 'Saved to vault')
  }
  const submit = () => {
    if (!form.title.trim() || !form.text.trim()) { toast('Add a title and prompt text first'); return }
    const p = { id: 'u' + Date.now(), title: form.title.trim(), category: form.category, modelBadge: form.model, difficulty: 'Custom', timeSaved: '1h', usesCount: 1, description: form.text.trim().slice(0, 110) + (form.text.length > 110 ? '…' : ''), promptTemplate: form.text.trim(), sampleOutput: 'Run this prompt in ' + form.model + ' to see your result. Custom prompts are stored in your browser.', added: Date.now(), builtIn: false }
    setCustom([p, ...custom]); setSavedIds([p.id, ...savedIds])
    setForm({ title: '', category: CATEGORIES[0], model: MODELS[0], text: '' }); setCreate(false)
    toast('Published to the feed'); go('explore')
  }
  const exportVault = () => {
    const data = all.filter((p) => savedIds.includes(p.id))
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = 'nexus-vault.json'; a.click(); URL.revokeObjectURL(url)
    toast(`Exported ${data.length} prompts`)
  }

  const filtered = useMemo(() => {
    const s = q.toLowerCase()
    const list = all.filter((p) => (cat === 'All' || p.category === cat) && (model === 'All' || p.modelBadge === model) && (!s || (p.title + p.description + p.category).toLowerCase().includes(s)))
    return list.sort((a, b) => (sort === 'popular' ? b.usesCount - a.usesCount : b.added - a.added))
  }, [all, q, cat, model, sort])
  const vault = all.filter((p) => savedIds.includes(p.id))

  const cmdItems = useMemo(() => {
    const nav = TABS.map((t) => ({ key: 'n' + t.id, label: `Go to ${t.label}`, run: () => go(t.id), icon: t.icon }))
    nav.push({ key: 'create', label: 'Create & publish a prompt', run: () => setCreate(true), icon: Plus })
    const ps = all.map((p) => ({ key: p.id, label: p.title, sub: p.category, run: () => setInspect(p), icon: Eye }))
    const s = pq.toLowerCase()
    return [...nav, ...ps].filter((i) => !s || (i.label + (i.sub || '')).toLowerCase().includes(s)).slice(0, 8)
  }, [all, pq])

  const renderGrid = (list, empty) => list.length === 0 ? (
    <div className="glass rounded-2xl p-10 text-center text-zinc-400">{empty}</div>
  ) : (
    <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
      {list.map((p) => <PromptCard key={p.id} p={p} saved={savedIds.includes(p.id)} copied={copiedId === p.id} onCopy={copy} onSave={toggleSave} onInspect={setInspect} />)}
    </div>
  )
  const pill = (active) => `px-3.5 py-1.5 rounded-full text-sm whitespace-nowrap border transition ${active ? 'bg-cyan/20 border-cyan text-cyan' : 'border-white/10 text-zinc-400 hover:text-white'}`
  const field = 'w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-cyan'

  return (
    <div className="min-h-screen relative">
      <div className="fixed inset-0 grid-bg pointer-events-none" />
      <div className="orb w-[460px] h-[460px] -top-24 -left-20 bg-cyan/20" />
      <div className="orb w-[520px] h-[520px] top-1/3 -right-32 bg-violet/20" style={{ animationDelay: '-6s' }} />
      <div className="orb w-[380px] h-[380px] bottom-0 left-1/3 bg-emerald/10" style={{ animationDelay: '-10s' }} />

      <header className="sticky top-0 z-50 glass border-x-0 border-t-0">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-3">
          <button onClick={() => go('studio')} className="font-display font-bold text-lg text-white flex items-center gap-2"><span className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan to-violet grid place-items-center"><Sparkles size={15} className="text-black" /></span>NEXUS<span className="grad-text">AI</span></button>
          <nav className="hidden md:flex ml-6 gap-1">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => go(t.id)} className={`relative px-3 py-2 text-sm rounded-lg ${tab === t.id ? 'text-white' : 'text-zinc-400 hover:text-white'}`}>
                {tab === t.id && <motion.span layoutId="tabline" className="absolute inset-x-2 -bottom-[13px] h-0.5 bg-cyan rounded" />}{t.label}
              </button>))}
          </nav>
          <span className="ml-auto hidden sm:inline text-xs font-mono px-2 py-1 rounded-md bg-emerald/15 text-emerald">{all.length} prompts</span>
          <button onClick={() => { setPalette(true); setPq('') }} className="flex items-center gap-2 glass rounded-lg px-3 py-2 text-sm text-zinc-400 hover:text-white"><Search size={14} /><span className="hidden sm:inline">Search</span><kbd className="hidden sm:inline text-[10px] font-mono border border-white/15 rounded px-1">Ctrl K</kbd></button>
          <Magnetic onClick={() => setCreate(true)} className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan to-violet text-black text-sm font-semibold px-3 py-2"><Plus size={15} /><span className="hidden sm:inline">Submit Prompt</span></Magnetic>
        </div>
        <div className="md:hidden flex overflow-x-auto px-3 pb-2 gap-1">
          {TABS.map((t) => <button key={t.id} onClick={() => go(t.id)} className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg whitespace-nowrap ${tab === t.id ? 'bg-white/10 text-white' : 'text-zinc-400'}`}><t.icon size={14} />{t.label}</button>)}
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-4 py-10 sm:py-14">
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
            {tab === 'studio' && (
              <div className="space-y-12">
                <section className="text-center max-w-3xl mx-auto">
                  <h1 className="font-display text-4xl sm:text-6xl font-bold leading-[1.05] text-white">Prompts and workflows that <span className="grad-text">ship real work</span></h1>
                  <p className="mt-5 text-zinc-400 text-lg">24 field-tested prompts across code, visuals, video, growth, agents and strategy. Build your own in seconds.</p>
                  <div className="mt-8 grid grid-cols-3 gap-3 max-w-xl mx-auto">
                    {[[all.length, 'Prompts'], [all.reduce((s, p) => s + p.usesCount, 0).toLocaleString(), 'Total uses'], [vault.length, 'In your vault']].map(([n, l]) => (
                      <div key={l} className="glass rounded-xl py-3"><p className="font-display text-2xl font-bold text-white">{n}</p><p className="text-xs text-zinc-500">{l}</p></div>))}
                  </div>
                </section>
                <Architect toast={toast} />
                <div className="text-center"><button onClick={() => go('explore')} className="glass rounded-xl px-5 py-3 text-sm text-white hover:border-cyan/50">Browse all prompts</button></div>
              </div>
            )}
            {tab === 'explore' && (
              <div className="space-y-6">
                <h2 className="font-display text-3xl font-bold text-white">Explore prompts</h2>
                <div className="glass rounded-2xl p-4 space-y-3">
                  <div className="flex flex-col md:flex-row gap-3">
                    <div className="relative flex-1"><Search size={15} className="absolute left-3 top-3 text-zinc-500" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search prompts…" className={`${field} pl-9`} /></div>
                    <select value={model} onChange={(e) => setModel(e.target.value)} className={`${field} md:w-52`}><option value="All">All models</option>{MODELS.map((m) => <option key={m}>{m}</option>)}</select>
                    <select value={sort} onChange={(e) => setSort(e.target.value)} className={`${field} md:w-44`}><option value="popular">Most popular</option><option value="newest">Newest</option></select>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">{['All', ...CATEGORIES].map((c) => <button key={c} onClick={() => setCat(c)} className={pill(cat === c)}>{c}</button>)}</div>
                </div>
                {renderGrid(filtered, 'No prompts match these filters. Clear the search or pick another category.')}
              </div>
            )}
            {tab === 'vault' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-3"><h2 className="font-display text-3xl font-bold text-white">My Vault</h2>
                  <button onClick={exportVault} disabled={!vault.length} className="ml-auto flex items-center gap-2 glass rounded-lg px-4 py-2 text-sm text-white disabled:opacity-40"><Download size={14} />Export vault as JSON</button></div>
                {renderGrid(vault, 'Your vault is empty. Tap the bookmark on any prompt to save it here.')}
              </div>
            )}
            {tab === 'roi' && (
              <div className="space-y-6"><h2 className="font-display text-3xl font-bold text-white">AI ROI and time saver</h2><Roi /></div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="relative z-10 border-t border-white/10 mt-10">
        <div className="max-w-7xl mx-auto px-4 py-8 flex flex-col md:flex-row gap-4 md:items-center justify-between text-sm text-zinc-500">
          <div className="flex gap-4 flex-wrap">{TABS.map((t) => <button key={t.id} onClick={() => go(t.id)} className="hover:text-white">{t.label}</button>)}</div>
          <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-emerald animate-pulse" />All AI Engines Operational</span>
          <span className="font-mono text-xs border border-white/10 rounded-full px-3 py-1">Built for the Awwwards challenge</span>
        </div>
      </footer>

      <Modal open={!!inspect} onClose={() => setInspect(null)} wide>
        {inspect && (
          <div className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3 mb-4"><div><h3 className="font-display text-xl font-bold text-white">{inspect.title}</h3><p className="text-xs text-zinc-500 mt-1">{inspect.modelBadge} · {inspect.difficulty} · {inspect.category}</p></div>
              <button onClick={() => setInspect(null)} aria-label="Close"><X size={18} /></button></div>
            <div className="grid md:grid-cols-2 gap-4">
              <div><p className="text-xs text-cyan mb-2">Prompt</p><pre className="whitespace-pre-wrap font-mono text-xs bg-black/50 border border-white/10 rounded-xl p-4 max-h-[50vh] overflow-auto text-zinc-300">{inspect.promptTemplate}</pre></div>
              <div><p className="text-xs text-emerald mb-2">Sample output</p><pre className="whitespace-pre-wrap font-mono text-xs bg-black/50 border border-white/10 rounded-xl p-4 max-h-[50vh] overflow-auto text-zinc-300">{inspect.sampleOutput}</pre></div>
            </div>
            <div className="flex gap-2 mt-4 justify-end">
              <button onClick={() => toggleSave(inspect)} className="glass rounded-lg px-4 py-2 text-sm text-white flex items-center gap-2"><Bookmark size={14} />{savedIds.includes(inspect.id) ? 'Remove from vault' : 'Save to vault'}</button>
              <button onClick={() => copy(inspect)} className="rounded-lg bg-cyan/20 text-cyan px-4 py-2 text-sm flex items-center gap-2"><Copy size={14} />Copy prompt</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={create} onClose={() => setCreate(false)}>
        <div className="p-5 sm:p-6 space-y-3">
          <div className="flex justify-between items-center"><h3 className="font-display text-xl font-bold text-white">Create and publish a prompt</h3><button onClick={() => setCreate(false)} aria-label="Close"><X size={18} /></button></div>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Title" className={field} />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={field}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
            <select value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} className={field}>{MODELS.map((c) => <option key={c}>{c}</option>)}</select>
          </div>
          <textarea value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} rows={7} placeholder="Prompt text" className={`${field} font-mono`} />
          <button onClick={submit} className="w-full py-3 rounded-xl font-semibold text-black bg-gradient-to-r from-cyan to-violet">Publish prompt</button>
        </div>
      </Modal>

      <Modal open={palette} onClose={() => setPalette(false)}>
        <div className="p-3">
          <div className="flex items-center gap-2 px-3 border-b border-white/10 pb-3"><Command size={16} className="text-cyan" />
            <input autoFocus value={pq} onChange={(e) => setPq(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && cmdItems[0]) { setPalette(false); cmdItems[0].run() } }} placeholder="Jump to a prompt or page…" className="flex-1 bg-transparent text-white text-sm focus:outline-none" /></div>
          <div className="pt-2 max-h-80 overflow-auto">
            {cmdItems.length === 0 && <p className="p-4 text-sm text-zinc-500">No results. Try a different word.</p>}
            {cmdItems.map((i, idx) => (
              <button key={i.key} onClick={() => { setPalette(false); i.run() }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-white/10 text-left">
                <i.icon size={15} className="text-violet-300" /><span className="text-sm text-white flex-1">{i.label}</span>
                {i.sub && <span className="text-xs text-zinc-500 hidden sm:inline">{i.sub}</span>}
                {idx === 0 && <CornerDownLeft size={13} className="text-zinc-500" />}
              </button>))}
          </div>
        </div>
      </Modal>

      <div className="fixed bottom-5 right-5 z-[70] space-y-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} className="glass bg-[#0b0b10]/90 rounded-xl px-4 py-3 text-sm text-white flex items-center gap-2 border-emerald/30"><Check size={15} className="text-emerald" />{t.msg}</motion.div>))}
        </AnimatePresence>
      </div>
    </div>
  )
}
