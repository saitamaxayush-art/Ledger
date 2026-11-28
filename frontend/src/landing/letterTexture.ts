/**
 * Draws the signed permission letter onto a canvas, for the moving 3D sheet.
 * The real text stays in the page as HTML for screen readers.
 */
import { LETTER_TEXT } from './letter'

export function drawLetter(aspect: number, signature: HTMLCanvasElement | null) {
  const W = 1024
  const H = Math.round(W / aspect)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const k = W / 500

  // Paper, with a faint fold shadow.
  const paper = ctx.createLinearGradient(0, 0, W, 0)
  paper.addColorStop(0, '#ffffff')
  paper.addColorStop(0.55, '#ffffff')
  paper.addColorStop(0.72, '#f1f1ee')
  paper.addColorStop(1, '#fafaf8')
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, W, H)

  ctx.save()
  ctx.translate(W / 2, H * 0.48)
  ctx.rotate(-0.42)
  ctx.fillStyle = 'rgba(23,25,27,0.055)'
  ctx.font = `${140 * k}px "Newsreader Variable", Georgia, serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('Demo', 0, 0)
  ctx.restore()

  const left = 40 * k
  const width = W - 2 * left
  let y = 40 * k
  ctx.fillStyle = '#45494d'
  ctx.font = `600 ${11 * k}px "Instrument Sans Variable", system-ui, sans-serif`
  ctx.fillText(LETTER_TEXT.notice, left, y)

  y += 30 * k
  ctx.fillStyle = '#17191b'
  ctx.font = `600 ${18 * k}px "Newsreader Variable", Georgia, serif`
  ctx.fillText(LETTER_TEXT.subject, left, y)

  y += 28 * k
  ctx.font = `${15.5 * k}px "Newsreader Variable", Georgia, serif`
  const words = LETTER_TEXT.body.split(' ')
  let line = ''
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > width && line) {
      ctx.fillText(line, left, y)
      line = word
      y += 24 * k
    } else line = test
  }
  ctx.fillText(line, left, y)

  const lineY = H - 44 * k
  if (signature && signature.width > 0) {
    const maxH = Math.min(70 * k, lineY - y - 20 * k)
    const scale = Math.min((width * 0.6) / signature.width, maxH / signature.height)
    ctx.drawImage(signature, left, lineY - 6 * k - signature.height * scale, signature.width * scale, signature.height * scale)
  }
  ctx.fillStyle = 'rgba(23,25,27,0.35)'
  ctx.fillRect(left, lineY, width, 1.4 * k)
  ctx.fillStyle = '#17191b'
  ctx.font = `${13 * k}px "Newsreader Variable", Georgia, serif`
  ctx.fillText(LETTER_TEXT.signedBy, left, lineY + 20 * k)

  return canvas
}
