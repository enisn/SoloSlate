const command = document.querySelector('.command code')
const copy = document.querySelector('.command button')
const status = document.querySelector('[role=status]')
let reset
copy.hidden = false
copy.addEventListener('click', async () => {
  clearTimeout(reset)
  try {
    await navigator.clipboard.writeText(command.textContent)
    copy.classList.add('done')
    status.textContent = copy.dataset.success
  } catch {
    const range = document.createRange()
    range.selectNodeContents(command)
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    status.textContent = copy.dataset.failure
  }
  reset = setTimeout(() => {
    status.textContent = ''
    copy.classList.remove('done')
  }, 3600)
})

// Plain links still open screenshots without JavaScript.
const preview = document.querySelector('.preview .shot')
const choices = document.querySelectorAll('.choices a')
choices.forEach((link, index) => {
  const button = document.createElement('button')
  button.append(...link.childNodes)
  button.setAttribute('aria-pressed', index === 0)
  button.addEventListener('click', () => {
    document.querySelector('.choices [aria-pressed=true]').setAttribute('aria-pressed', false)
    button.setAttribute('aria-pressed', true)
    preview.href = link.href
    const image = preview.querySelector('img')
    image.alt = link.dataset.alt
    image.src = link.href
  })
  link.replaceWith(button)
})

document.querySelectorAll('.language').forEach(link => {
  const url = link.href
  const sync = () => {link.href = url + location.hash}
  window.addEventListener('hashchange', sync)
  sync()
})
