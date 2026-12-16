import { brandById } from '../shared/brands'
import { brandsInHostname } from '../shared/domain'
import type { Message } from '../shared/messages'
import type { Signal, Verdict } from '../shared/types'
import { decideWarning, type Dismissed, type WarningView } from './decide'
import { sendSafely } from './guard'

type ShownView = Exclude<WarningView, 'none'>

const MAX_SIGNALS = 4

// Inline !important beats any page stylesheet; the observer below restores it if a script changes it.
const HOST_BASE = 'all:initial!important;position:fixed!important;z-index:2147483647!important;display:block!important;'
const HOST_STYLE: Record<ShownView, string> = {
  block: `${HOST_BASE}inset:0!important;`,
  banner: `${HOST_BASE}top:0!important;left:0!important;right:0!important;pointer-events:none!important;`,
}

// Web fonts cannot be loaded inside a shadow root: the character comes from scale and weight.
const CSS = `
  :host {
    --veil: rgb(15 23 42 / 0.72);
    --sheet: #ffffff;
    --ink: #1d2433;
    --muted: #5b6475;
    --line: #e4e7ec;
    --danger: #d92d20;
    --danger-soft: #fef3f2;
    --warn: #b54708;
    --warn-soft: #fffaeb;
    --focus: #2e5bff;
  }
  /* Not on :host: the host's inline "all: initial !important" would reset inherited font and color. */
  .ui {
    font: 15px/1.55 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    color: var(--ink);
    -webkit-font-smoothing: antialiased;
    text-align: left;
  }
  @media (prefers-color-scheme: dark) {
    :host {
      --sheet: #1b2130; --ink: #eef0f4; --muted: #a3abbb; --line: #2d3546;
      --danger: #f97066; --danger-soft: #2b1d22; --warn: #fdb022; --warn-soft: #2a2418; --focus: #84a9ff;
    }
  }
  * { box-sizing: border-box; }
  button { font: inherit; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }

  /* ---------- blocking view ---------- */
  .veil {
    position: absolute; inset: 0; overflow: auto;
    background: var(--veil);
    backdrop-filter: blur(14px) saturate(0.6);
    -webkit-backdrop-filter: blur(14px) saturate(0.6);
    display: grid; place-items: center; padding: 24px 16px;
    animation: fade 180ms ease-out;
  }
  .sheet {
    width: min(100%, 520px);
    background: var(--sheet);
    border-radius: 20px;
    padding: 32px 32px 24px;
    box-shadow: 0 24px 64px rgb(0 0 0 / 0.35);
    animation: rise 220ms cubic-bezier(.2, .8, .2, 1);
  }
  .caught { display: flex; align-items: center; gap: 10px; color: var(--muted); font-size: 13px; margin-bottom: 20px; }
  .caught svg { flex: none; }
  h1 { font-size: 26px; line-height: 1.2; font-weight: 650; letter-spacing: -0.01em; margin: 0 0 8px; }
  .lede { margin: 0 0 22px; color: var(--muted); }

  .specimen {
    border: 1px solid var(--line); border-radius: 12px;
    padding: 14px 16px; margin-bottom: 22px;
    display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 16px;
  }
  .host { font-size: 18px; font-weight: 600; overflow-wrap: anywhere; }
  .host mark {
    background: none; color: inherit;
    text-decoration: underline wavy var(--danger);
    text-decoration-thickness: 1.5px; text-underline-offset: 5px;
  }
  .imitates { font-size: 13px; color: var(--danger); font-weight: 600; white-space: nowrap; }

  h2 { font-size: 13px; font-weight: 600; color: var(--muted); margin: 0 0 8px; }
  .signals { list-style: none; margin: 0 0 26px; padding: 0; }
  .signals li { display: flex; gap: 12px; align-items: flex-start; padding: 7px 0; font-size: 14px; }
  .signals li + li { border-top: 1px solid var(--line); }
  .sev { flex: none; display: flex; gap: 3px; padding-top: 7px; }
  .sev i { width: 6px; height: 6px; border-radius: 50%; background: var(--line); }
  .sev[data-level="3"] i, .sev[data-level="2"] i:nth-child(-n+2), .sev[data-level="1"] i:first-child { background: var(--danger); }

  .actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
  .primary {
    background: var(--danger); color: #fff; border: 0; border-radius: 10px;
    padding: 11px 22px; font-weight: 600;
  }
  .primary:hover { filter: brightness(1.06); }
  .quiet { background: none; border: 0; color: var(--muted); padding: 8px 4px; font-size: 13px; text-decoration: underline; text-underline-offset: 3px; }
  .quiet:hover { color: var(--ink); }

  /* ---------- banner view ---------- */
  .toast {
    pointer-events: auto;
    width: min(calc(100% - 24px), 640px); margin: 12px auto 0;
    background: var(--sheet); color: var(--ink);
    border: 1px solid var(--line); border-radius: 14px;
    box-shadow: 0 10px 30px rgb(15 23 42 / 0.18);
    padding: 12px 12px 12px 16px;
    animation: drop 200ms cubic-bezier(.2, .8, .2, 1);
  }
  .toast-row { display: flex; align-items: center; gap: 12px; }
  .toast-icon { flex: none; width: 28px; height: 28px; border-radius: 8px; background: var(--warn-soft); color: var(--warn); display: grid; place-items: center; }
  .toast-text { flex: 1; font-size: 14px; }
  .toast-text strong { font-weight: 600; }
  .toast button.link { background: none; border: 0; color: var(--ink); font-size: 13px; font-weight: 600; padding: 6px 8px; border-radius: 8px; }
  .toast button.link:hover { background: var(--line); }
  .toast .close { background: none; border: 0; color: var(--muted); width: 30px; height: 30px; border-radius: 8px; font-size: 18px; line-height: 1; }
  .toast .close:hover { background: var(--line); color: var(--ink); }
  .toast .signals { margin: 10px 0 0 40px; }

  @keyframes fade { from { opacity: 0; } }
  @keyframes rise { from { opacity: 0; transform: translateY(12px) scale(.985); } }
  @keyframes drop { from { opacity: 0; transform: translateY(-8px); } }
  @media (prefers-reduced-motion: reduce) { .veil, .sheet, .toast { animation: none; } }
  @media (max-width: 480px) {
    .sheet { padding: 24px 20px 18px; border-radius: 16px; }
    h1 { font-size: 22px; }
    .actions { flex-direction: column-reverse; align-items: stretch; }
  }
`

// The Hookwise hook, drawn for the danger context.
const HOOK_SVG = `<svg width="28" height="28" viewBox="0 0 128 128" aria-hidden="true">
  <rect x="4" y="4" width="120" height="120" rx="34" fill="#d92d20"/>
  <circle cx="72" cy="27" r="8" fill="none" stroke="#fff" stroke-width="7"/>
  <path d="M72 38 V76 A20 20 0 0 1 32 76 V58 L48 70" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`

const WARN_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
  <path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 10v4.5"/><path d="M12 17.5h.01"/>
</svg>`

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

/** Static markup only (our own SVG constants): never page-derived text. */
function svg(markup: string): Element {
  const span = document.createElement('span')
  span.innerHTML = markup
  return span.firstElementChild!
}

/** 3 dots for strong evidence, 1 for weak: the rules' weights, made readable. */
function severity(signal: Signal): HTMLElement {
  const level = signal.weight >= 40 ? 3 : signal.weight >= 20 ? 2 : 1
  const dots = el('span', { className: 'sev' }, el('i'), el('i'), el('i'))
  dots.dataset.level = String(level)
  dots.setAttribute('aria-label', ['weak', 'moderate', 'strong'][level - 1] + ' signal')
  return dots
}

/** Signal messages contain page-derived text (domains, brands): always set as textContent. */
function signalList(verdict: Verdict): HTMLUListElement {
  const sorted = [...verdict.signals].sort((a, b) => b.weight - a.weight).slice(0, MAX_SIGNALS)
  return el('ul', { className: 'signals' }, ...sorted.map((s) => el('li', {}, severity(s), el('span', { textContent: s.message }))))
}

/** The hostname with the imitated brand's keyword marked, e.g. <mark>google</mark>cloudinvitation.com. */
function specimenHost(hostname: string): { node: HTMLElement; brand?: string } {
  const host = el('span', { className: 'host' })
  const brand = brandsInHostname(hostname)[0]
  const keyword = brand?.keywords.find((k) => hostname.toLowerCase().includes(k))
  if (!brand || !keyword) {
    host.textContent = hostname
    return { node: host }
  }
  const i = hostname.toLowerCase().indexOf(keyword)
  host.append(
    hostname.slice(0, i),
    el('mark', { textContent: hostname.slice(i, i + keyword.length) }),
    hostname.slice(i + keyword.length),
  )
  return { node: host, brand: brand.name }
}

export class PageWarning {
  private host: HTMLElement | null = null
  private root: ShadowRoot | null = null
  private view: WarningView = 'none'
  private verdict: Verdict | null = null
  private brandMentions: string[] = []
  // Lives in the content script's isolated world: page scripts cannot pre-dismiss the warning.
  private readonly dismissed: Dismissed = { block: false, banner: false }
  private readonly guard = new MutationObserver(() => this.enforce())

  constructor(private readonly hostname: string = location.hostname) {}

  /** Brands the page talks about, used when the hostname itself names none. */
  setBrandMentions(ids: string[]): void {
    this.brandMentions = ids
  }

  update(verdict: Verdict): void {
    this.verdict = verdict
    this.show(decideWarning(verdict.level, this.dismissed))
  }

  /** Removes the warning and stops watching the page. */
  dispose(): void {
    this.teardown()
  }

  private show(view: WarningView): void {
    if (view === this.view) {
      // Same view, new evidence: refresh the content.
      if (view !== 'none') this.draw(view)
      return
    }
    this.teardown()
    if (view === 'none') return

    this.view = view
    this.host = document.createElement('hookwise-warning')
    // A closed shadow root is unreachable from page scripts.
    this.root = this.host.attachShadow({ mode: 'closed' })
    this.draw(view)
    document.documentElement.append(this.host)
    this.enforce()
    this.guard.observe(document.documentElement, { childList: true })
    this.guard.observe(this.host, { attributes: true })
    if (document.body) this.guard.observe(document.body, { attributes: true, attributeFilter: ['inert'] })
    if (view === 'block') this.root.querySelector<HTMLButtonElement>('.primary')?.focus()
  }

  private draw(view: ShownView): void {
    if (!this.root || !this.verdict) return
    const body = view === 'block' ? this.blockView(this.verdict) : this.bannerView(this.verdict)
    this.root.replaceChildren(el('style', { textContent: CSS }), body)
  }

  private blockView(verdict: Verdict): HTMLElement {
    const back = el('button', { className: 'primary', textContent: 'Back to safety' })
    back.addEventListener('click', () => void sendSafely({ type: 'leave-page' } satisfies Message))

    const proceed = el('button', { className: 'quiet', textContent: 'Continue to this site anyway' })
    proceed.addEventListener('click', () => {
      this.dismissed.block = true
      this.show('none')
    })

    const { node: hostNode, brand: hostBrand } = specimenHost(this.hostname)
    const brand = hostBrand ?? this.brandMentions.map((id) => brandById(id)?.name).find(Boolean)
    const specimen = el('div', { className: 'specimen' }, hostNode)
    if (brand) specimen.append(el('span', { className: 'imitates', textContent: `Imitates ${brand}` }))

    const title = el('h1', { id: 'hw-title', textContent: 'This looks like a phishing page' })
    const sheet = el(
      'div',
      { className: 'sheet' },
      el('div', { className: 'caught' }, svg(HOOK_SVG), el('span', { textContent: 'Hookwise stopped this page before you entered anything' })),
      title,
      el('p', {
        className: 'lede',
        textContent: 'It may be built to steal your password, sign-in codes or payment details. Don’t enter anything here.',
      }),
      specimen,
      el('h2', { textContent: 'Why it was flagged' }),
      signalList(verdict),
      el('div', { className: 'actions' }, back, proceed),
    )
    sheet.setAttribute('role', 'alertdialog')
    sheet.setAttribute('aria-modal', 'true')
    sheet.setAttribute('aria-labelledby', 'hw-title')
    return el('div', { className: 'ui veil' }, sheet)
  }

  private bannerView(verdict: Verdict): HTMLElement {
    const details = signalList(verdict)
    details.hidden = true
    const toggle = el('button', { className: 'link', textContent: 'Why?' })
    toggle.setAttribute('aria-expanded', 'false')
    toggle.addEventListener('click', () => {
      details.hidden = !details.hidden
      toggle.setAttribute('aria-expanded', String(!details.hidden))
      toggle.textContent = details.hidden ? 'Why?' : 'Hide'
    })
    const close = el('button', { className: 'close', textContent: '×', title: 'Dismiss' })
    close.setAttribute('aria-label', 'Dismiss warning')
    close.addEventListener('click', () => {
      this.dismissed.banner = true
      this.show('none')
    })

    const text = el('div', { className: 'toast-text' }, el('strong', { textContent: 'Be careful on this site.' }), ' Hookwise found signs it may not be what it claims.')
    const toast = el(
      'div',
      { className: 'ui toast' },
      el('div', { className: 'toast-row' }, el('div', { className: 'toast-icon' }, svg(WARN_SVG)), text, toggle, close),
      details,
    )
    toast.setAttribute('role', 'alert')
    return toast
  }

  /** Puts the warning back if the page removed it, restyled it or re-enabled the form behind it. */
  private enforce(): void {
    if (!this.host || this.view === 'none') return
    const style = HOST_STYLE[this.view]
    if (this.host.getAttribute('style') !== style) this.host.setAttribute('style', style)
    // Re-attach only when removed. Fighting over "last child" with another script would loop forever.
    if (this.host.parentNode !== document.documentElement) document.documentElement.append(this.host)
    if (this.view === 'block' && document.body && !document.body.inert) document.body.inert = true
  }

  private teardown(): void {
    this.guard.disconnect()
    if (this.view === 'block' && document.body) document.body.inert = false
    this.host?.remove()
    this.host = null
    this.root = null
    this.view = 'none'
  }
}
