// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { collectPageFacts } from '../src/content/collect'
import { evaluate } from '../src/rules'
import { aiBrandImitation } from '../src/rules/aiBrandImitation'

const network = { exfilRequests: [] }
const FORM = '<form><input type="email"><input type="password"><button>Log in</button></form>'
const words = (chars: number) => 'lorem '.repeat(Math.ceil(chars / 6)).slice(0, chars - 1) + '.'

function factsOf(title: string, body: string, url = 'https://site.example.org/') {
  document.title = title
  document.body.innerHTML = body
  return { ...collectPageFacts(document, new URL(url) as unknown as Location), exfilCodeHits: [] }
}
const brands = (title: string, body: string) => factsOf(title, body).loginBrands

// Trimmed from https://www.b2beurodiscountshop.it (31 Dec 2026), an Apple reseller. The closed
// login menu is transparent and parked off screen, which checkVisibility() reports as visible.
const RESELLER_TITLE = 'Apple Mac Studio M5 Max 64Gb-Ram 2Tb-SSD 18-Cpu 40-Gpu - Italia'
const RESELLER = `
  <div class="main-wrapper"><header><div class="container"><ul><li><div class="dd-over" style="opacity:0;position:absolute">
    <form class="main-header-login-form"><input type="text" name="uemail"><input type="password" name="upassword">
      <button>LOGIN</button> <a href="/r">Sei nuovo ? Registrati</a></form></div></li></ul></div></header>
  <h1>${RESELLER_TITLE}</h1><p>Marca Apple. Processore Apple M5 Max.</p><p>${words(3000)}</p></div>`

describe('brand of the login: legitimate sites that name a brand', () => {
  it('does not flag a reseller for the brand of its products', () => {
    const page = factsOf(RESELLER_TITLE, RESELLER, 'https://www.b2beurodiscountshop.it/it/apple-mac-studio/')
    expect(page.asksForPassword).toBe(true)
    expect(page.loginBrands).toEqual([])
    expect(evaluate({ page, network })).toMatchObject({ level: 'safe', score: 0 })
  })

  it('does not depend on how the login is built or where it sits', () => {
    const article = `<h1>Microsoft and Apple results</h1><p>Google too. ${words(3000)}</p>`
    for (const body of [
      `<header>${FORM}</header>${article}`,
      `<div>${FORM}</div>${article}`,
      `${article}<footer>${FORM}</footer>`,
      `<aside>${FORM}</aside>${article}`,
      `<div role="dialog">${FORM}</div>${article}`,
      `<form>${article}<div><input type="password"></div></form>`,
    ]) {
      expect(brands('Apple beats Microsoft - Daily News', body), body.slice(0, 40)).toEqual([])
    }
  })

  it('does not flag a short page whose login is in the site chrome', () => {
    expect(brands('Apple news - Blog', `<header>${FORM}</header><h1>Apple</h1><p>${words(300)}</p>`)).toEqual([])
  })

  it('does not flag a short text among hundreds of links: a shop menu', () => {
    expect(brands('Login', `${'<a href="/c">.</a>'.repeat(200)}<a href="/apple">Apple</a>${FORM}`)).toEqual([])
  })
})

describe('brand of the login: short pages that present themselves under their own name', () => {
  // Trimmed from https://giustopc.com/account (31 Dec 2026): 1,251 characters and 32 links.
  const ACCOUNT = `<nav><a href="/iphone">iPhone</a> <a href="/mac">MacBook Air</a></nav>
    <main><h1>Il mio account</h1><div><h2>Accedi</h2>${FORM}<a href="/reset">Password dimenticata?</a></div></main>
    <footer><p>Il tuo rivenditore di prodotti Apple originali con garanzia Italia.</p></footer>`
  const at = (title: string, url: string, body = ACCOUNT) => factsOf(title, body, url).loginBrands

  it('does not flag a reseller for its tagline', () => {
    const page = factsOf('Il mio account | GiustoPc', ACCOUNT, 'https://giustopc.com/account')
    expect(page.loginBrands).toEqual([])
    expect(evaluate({ page, network }).level).toBe('safe')
  })

  it('recognizes the name however the title writes it', () => {
    expect(at('GiustoPC - Accedi', 'https://www.giustopc.com/')).toEqual([])
    expect(at('Login — Giusto PC', 'https://shop.giusto-pc.co.uk/')).toEqual([])
    expect(at('Accedi ‹ macitynet.it — WordPress', 'https://www.macitynet.it/')).toEqual([])
    expect(at('Home · Tacti.Club', 'https://tacti.club/')).toEqual([])
    expect(at('Account | Caffè Più', 'https://caffepiu.it/')).toEqual([])
  })

  it('still flags a page that does not name itself', () => {
    expect(at('Sign in', 'https://giustopc.com/')).toEqual(['apple'])
    expect(at('Apple Account | Sign in', 'https://giustopc.com/')).toEqual(['apple'])
  })

  it('does not take a title that repeats the bait in the domain for a site name', () => {
    expect(at('Secure Login', 'https://secure-login.com/')).toEqual(['apple'])
  })

  it('does not take the name of a free hosting service for that of the site', () => {
    expect(at('Sign in | Pages', 'https://a1b2.pages.dev/')).toEqual(['apple'])
  })

  it('still flags a brand next to the login', () => {
    expect(at('Accedi | GiustoPc', 'https://giustopc.com/', `<div><h2>Apple Account</h2>${FORM}</div>`)).toEqual(['apple'])
  })
})

describe('brand of the login: imitations', () => {
  it('finds a brand next to the login on a page of any length', () => {
    for (const card of [
      `<div><h2>Sign in to Microsoft</h2>${FORM}</div>`,
      `<div role="dialog"><h2>Microsoft</h2>${FORM}</div>`,
      `<div><div><h2>Microsoft</h2></div><div><div>${FORM}</div></div></div>`,
    ]) {
      expect(brands('Document', `<p>${words(3000)}</p>${card}`), card).toEqual(['microsoft'])
    }
  })

  it('finds a brand anywhere on a page that is little more than a login', () => {
    for (const [title, body] of [
      ['Sign in - Google Accounts', FORM],
      ['Sign in', `<header>Google</header><main>${FORM}</main>`],
      ['Sign in', `<main>${FORM}</main><footer><a href="#">Google</a></footer>`],
      // PayPal's own login has 39 links and Apple's 27: a clone keeps them.
      ['Sign in', `<main>${FORM}</main><footer>Google ${'<a href="#">Help</a> '.repeat(39)}</footer>`],
    ] as const) {
      expect(brands(title, body), body).toEqual(['google'])
    }
  })

  it('finds a brand in a main element that only holds the login', () => {
    expect(brands('Document', `<main><h2>Sign in to Microsoft</h2>${FORM}</main><p>${words(3000)}</p>`)).toEqual(['microsoft'])
  })

  it('finds a brand when the whole page is inside a header', () => {
    expect(brands('Google Accounts', `<header>${FORM}</header>`)).toEqual(['google'])
  })

  it('finds a brand at the user name step, before the password shows', () => {
    const steps = '<form><input type="text" name="loginfmt"><div style="display:none"><input type="password"></div></form>'
    const page = factsOf('Apple news', `<p>${words(3000)}</p><div><h2>Microsoft</h2>${steps}</div>`)
    expect(page.loginBrands).toEqual(['microsoft'])
    expect(evaluate({ page, network }).level).toBe('suspicious')
  })

  it('does not read the text of a hidden login', () => {
    const hidden = '<div style="display:none">Microsoft<input type="password"></div>'
    expect(brands('News', `<form><input type="email"></form><p>${words(3000)}</p>${hidden}`)).toEqual([])
  })

  it('checks every login form, not only the first', () => {
    const hidden = '<div style="display:none"><form><input type="password"></form></div>'
    expect(brands('Document', `${hidden}<p>${words(3000)}</p><div><h2>Okta</h2>${FORM}</div>`)).toEqual(['okta'])
  })

  it('stops looking at the whole page above 1,500 characters', () => {
    const page = (chars: number) => `<main>${FORM}</main><section><p>${words(chars)}</p></section>`
    expect(brands('Google', page(1400))).toEqual(['google'])
    expect(brands('Google', page(1600))).toEqual([])
  })
})

describe('AI on a page that names a brand away from its login', () => {
  it('is weak evidence: the logo is that of a product', () => {
    const page = { ...factsOf(RESELLER_TITLE, RESELLER), hasVisibleCredentialField: true }
    const ai = { url: page.url, brandId: 'apple', asksForCredentials: true, confidence: 0.9 }
    expect(aiBrandImitation({ page, network, ai })?.weight).toBe(10)
  })

  it('is weak evidence for a product behind a login dialog too', () => {
    const body = `<h1>Apple iPhone</h1><p>${words(3000)}</p><div role="dialog">${FORM}</div>`
    const page = { ...factsOf('Shop', body), hasVisibleCredentialField: true }
    const ai = { url: page.url, brandId: 'apple', asksForCredentials: true, confidence: 0.9 }
    expect(aiBrandImitation({ page, network, ai })?.weight).toBe(10)
  })
})
