/** Prints plain text from the website, without the page around it. Phones share the text instead. */
export function printText(title: string, text: string) {
  const f = document.createElement('iframe')
  f.style.cssText = 'position:fixed;width:0;height:0;border:0'
  document.body.append(f)
  const d = f.contentDocument!, body = d.createElement('pre')
  d.title = title
  body.style.cssText = 'font:16px/1.7 system-ui,sans-serif;white-space:pre-wrap'
  body.textContent = text
  d.body.append(body)
  f.contentWindow!.print()
  setTimeout(() => f.remove(), 1000)
}
