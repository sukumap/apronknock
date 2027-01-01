/** Prints something from the website, without the page around it. Phones share the text instead. */
function print(title: string, fill: (d: Document) => void) {
  const f = document.createElement('iframe')
  f.style.cssText = 'position:fixed;width:0;height:0;border:0'
  document.body.append(f)
  const d = f.contentDocument!
  d.title = title
  fill(d)
  f.contentWindow!.print()
  setTimeout(() => f.remove(), 1000)
}
export const printText = (title: string, text: string) => print(title, d => {
  const body = d.createElement('pre')
  body.style.cssText = 'font:16px/1.7 system-ui,sans-serif;white-space:pre-wrap'
  body.textContent = text
  d.body.append(body)
})
/** Two labels next to each other, with a line to cut along. A label is never split over two pages. */
export const printLabels = (title: string, labels: { title: string; lines: string[] }[], foot: string) => print(title, d => {
  const add = (to: HTMLElement, tag: string, css: string, text = '') => { const e = d.createElement(tag); e.style.cssText = css; e.textContent = text; to.append(e); return e }
  const grid = add(d.body, 'div', 'font:13px/1.45 system-ui,sans-serif;color:#000')
  for (const l of labels) {
    const box = add(grid, 'div', 'display:inline-block;vertical-align:top;box-sizing:border-box;width:48%;margin:0 1% 12px 0;min-height:170px;padding:12px;border:1px dashed #555;break-inside:avoid')
    add(box, 'div', 'font-weight:700;font-size:18px;margin-bottom:4px', l.title)
    for (const x of l.lines) add(box, 'div', 'margin-bottom:4px', x)
    add(box, 'div', 'font-size:10px;color:#444', foot)
  }
})
