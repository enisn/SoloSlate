import assert from 'node:assert/strict'

export async function verifyReadAloud(browser, url, shots) {
  const page = await browser.newPage({ viewport: { width: 1240, height: 800 } })
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e))
  // Headless browsers often have no installed voices. Control delivery of
  // boundary/end events to exercise playback without audio or timing races.
  await page.addInitScript(() => {
    const engine = Object.assign(new EventTarget(), {
      voices: [{ name: 'Cloud', voiceURI: 'cloud', lang: 'en-US', localService: false, default: true }],
      getVoices() {
        return this.voices
      },
      speak(speech) {
        this.current = speech
      },
      finish() {
        const speech = this.current
        this.current = null
        speech.onend()
      },
      cancel() {
        this.current?.onerror?.({ error: 'canceled' })
        this.previous = this.current
        this.current = null
      },
    })
    Object.defineProperty(window, 'speechSynthesis', { value: engine })
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text
      }
    }
  })
  await page.goto(url)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const highlight = (name = 'passage') =>
    page.evaluate((key) => {
      const mark = CSS.highlights.get(key)
      return mark && [...mark][0].toString()
    }, name)
  const position = page.getByRole('slider', { name: 'Reading position' })
  const current = () => page.evaluate(() => speechSynthesis.current?.text)
  await page.getByText('Reading sample', { exact: true }).click()
  await button('Read aloud').press('Enter')
  await page.getByText(/No local voices/).waitFor()
  assert.equal(await button('Play').count(), 0)
  await page.evaluate(() => {
    speechSynthesis.voices.push(
      { name: 'English', voiceURI: 'en', lang: 'en-US', localService: true },
      { name: 'Türkçe', voiceURI: 'tr', lang: 'tr-TR', localService: true },
    )
    speechSynthesis.dispatchEvent(new Event('voiceschanged'))
  })
  const voice = page.getByLabel('Local voice')
  await voice.waitFor()
  assert.equal(await voice.locator('option').count(), 1)
  await page.getByLabel('Voice language').selectOption('tr')
  assert.equal(await voice.inputValue(), 'tr')
  await page.getByLabel('Reading speed').selectOption('1.5')
  await button('Play').press('Enter')
  assert.equal(await current(), 'Reading sample')
  assert.deepEqual(
    await page.evaluate(() => {
      const { voice, lang, rate } = speechSynthesis.current
      return [voice.voiceURI, lang, rate]
    }),
    ['tr', 'tr-TR', 1.5],
  )
  if (shots) await page.screenshot({ path: shots + '/reader.png' })
  await page.evaluate(() => speechSynthesis.current.onboundary({ charIndex: 8 }))
  assert.equal(await highlight(), 'Reading sample')
  assert.equal(await highlight('spoken-word'), 'sample')
  await button('Pause').click()
  await page.evaluate(() => speechSynthesis.previous.onend?.())
  assert.equal(await current(), undefined)
  await button('Resume').click()
  assert.equal(await current(), 'sample')
  await page.evaluate(() => speechSynthesis.finish())
  await page.waitForFunction(() => speechSynthesis.current?.text === 'Read plan')
  await page.setViewportSize({ width: 360, height: 680 })
  if (shots) await page.screenshot({ path: shots + '/reader-mobile.png' })
  assert(await page.locator('.surface').evaluate((el) => el.scrollWidth <= el.clientWidth))
  await button('Next passage').click()
  assert((await current()).startsWith('Uzun bir cümle.'))
  await button('Previous passage').click()
  assert.equal(await current(), 'Read plan')
  const scroll = () => page.locator('.surface').evaluate((el) => el.scrollTop)
  await page.getByLabel('Auto-scroll').uncheck()
  const before = await scroll()
  await position.press('End')
  assert.equal(await current(), 'Son paragraf.')
  assert.equal(await scroll(), before)
  await page.getByLabel('Auto-scroll').check()
  assert((await scroll()) > before)
  assert(
    await page.evaluate(() => {
      const rect = [...CSS.highlights.get('passage')][0].getBoundingClientRect()
      return (
        rect.top >= document.querySelector('.read-aloud').getBoundingClientRect().bottom &&
        rect.bottom <= innerHeight
      )
    }),
  )
  await position.press('Home')
  assert.equal(await current(), 'Reading sample')
  const box = await position.boundingBox()
  await page.mouse.move(box.x + 8, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width - 8, box.y + box.height / 2, { steps: 5 })
  await page.mouse.up()
  await page.waitForFunction(() => speechSynthesis.current?.text === 'Son paragraf.')
  const chosen = page.locator('article strong').last()
  await chosen.evaluate((el) => {
    const text = el.firstChild
    getSelection().setBaseAndExtent(text, text.length, text, 7)
  })
  await button('Read from here').click()
  assert.equal(await current(), 'burada devam ediyor.')
  assert.equal(await highlight(), await current())
  assert.equal(Number(await position.inputValue()), Number(await position.getAttribute('max')) - 1)
  await page.getByLabel('Reading speed').selectOption('2.5')
  assert.equal(await page.evaluate(() => speechSynthesis.current.rate), 2.5)
  await button('Stop').click()
  assert.equal(await highlight(), undefined)
  assert.equal(await current(), undefined)
  await button('Play').click()
  assert.equal(await current(), 'Reading sample')
  await page.evaluate(() => speechSynthesis.current.onerror())
  await page.getByText(/Could not read aloud/).waitFor()
  await button('Play').click()
  const spoken = []
  while (await current()) {
    const part = await current()
    assert(part.length <= 160 && part.isWellFormed())
    spoken.push(part)
    assert(spoken.length < 20, 'Playback should reach the end of the sample')
    await page.evaluate(() => speechSynthesis.finish())
    await page.waitForFunction(
      () => speechSynthesis.current || document.querySelector('.read-aloud [role="status"]').innerText,
    )
  }
  await page.getByText('Finished reading.').waitFor()
  const normalize = (text) => text.replace(/\s+/g, '')
  assert.equal(normalize(spoken.join('')), normalize(await page.locator('article').innerText()))
  await button('Play').click()
  await page.keyboard.press('Escape')
  assert(await button('Read aloud').evaluate((el) => el === document.activeElement))
  assert.equal(await current(), undefined)
  await button('Read aloud').click()
  await button('Play').click()
  await page.getByText('Read plan', { exact: true }).click()
  await page.locator('article h1').getByText('Search across field notes').waitFor()
  assert.equal(await current(), undefined)
  await button('Read aloud').click()
  await button('Play').click()
  await button('Source').click()
  assert.equal(await current(), undefined)
  assert.equal(await button('Read aloud').count(), 0)
  await button('Preview').click()
  await button('Read aloud').click()
  await button('Play').click()
  await button('Edit document').click()
  assert.equal(await current(), undefined)
  assert.deepEqual(errors, [])
  await page.close()
  console.log('Browser: local voices, long document playback, recovery and navigation passed')
}
