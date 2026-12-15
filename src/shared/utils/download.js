import { api } from '../api/client'

function fileNameFrom(response, fallback) {
  const header = response.headers['content-disposition'] ?? ''
  return /filename="?([^";]+)"?/i.exec(header)?.[1] ?? fallback
}

async function fetchFile(url, params) {
  const response = await api.get(url, { params, responseType: 'blob' })
  return { blob: response.data, response }
}

/** Downloads a file from the API (PDF, CSV). The login token is sent as usual. */
export async function downloadFile(url, { params, fallbackName = 'download' } = {}) {
  const { blob, response } = await fetchFile(url, params)
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = fileNameFrom(response, fallbackName)
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000)
}

/** Loads a PDF from the API into a hidden frame and opens the print dialog. */
export async function printPdf(url) {
  const { blob } = await fetchFile(url)
  const objectUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
  document.getElementById('print-frame')?.remove()
  const frame = document.createElement('iframe')
  frame.id = 'print-frame'
  frame.title = 'Print'
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  frame.onload = () => {
    try {
      frame.contentWindow.focus()
      frame.contentWindow.print()
    } catch {
      // Some browsers do not allow printing a PDF frame: open it in a tab instead.
      window.open(objectUrl, '_blank', 'noopener')
    }
  }
  frame.src = objectUrl
  document.body.append(frame)
  setTimeout(() => URL.revokeObjectURL(objectUrl), 5 * 60_000)
}
