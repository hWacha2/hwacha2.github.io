import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import {closeSync, existsSync, openSync, readSync, readdirSync, statSync} from 'node:fs'
import {join, resolve, sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {IMAGE_EXT_RE, VIDEO_EXT_RE, parseArchiveFilename} from './src/data/archiveTags.js'

const PUBLIC_DIR = fileURLToPath(new URL('./public', import.meta.url))
const MEDIA_DIRS = {
  arts: join(PUBLIC_DIR, 'arts'),
  memes: join(PUBLIC_DIR, 'memes'),
  videos: join(PUBLIC_DIR, 'videos'),
}
const THUMB_DIRS = {
  arts: join(MEDIA_DIRS.arts, 'thumbs'),
  memes: join(MEDIA_DIRS.memes, 'thumbs'),
  videos: join(MEDIA_DIRS.videos, 'thumbs'),
}

function readAt(fd, length, position) {
  const buffer = Buffer.alloc(length)
  const bytes = readSync(fd, buffer, 0, length, position)
  return bytes === length ? buffer : buffer.subarray(0, bytes)
}

function readBoxHeader(fd, position, end) {
  if (position + 8 > end) return null
  const header = readAt(fd, 8, position)
  if (header.length < 8) return null
  let size = header.readUInt32BE(0)
  const type = header.toString('ascii', 4, 8)
  let headerSize = 8
  if (size === 1) {
    if (position + 16 > end) return null
    const ext = readAt(fd, 8, position + 8)
    size = Number(ext.readBigUInt64BE(0))
    headerSize = 16
  } else if (size === 0) {
    size = end - position
  }
  if (size < headerSize || position + size > end) return null
  return {type, start: position, end: position + size, headerSize}
}

function findBox(fd, start, end, type) {
  let pos = start
  while (pos < end) {
    const box = readBoxHeader(fd, pos, end)
    if (!box) return null
    if (box.type === type) return box
    pos = box.end
  }
  return null
}

function parseTkhd(buf) {
  if (buf.length < 8) return null
  const version = buf[0]
  // version 0: 4+4+4+4+4+8+8+4+4+36+8+8+8+4 = 92; width/height at offsets 76..84
  // version 1: 4+4+4+4+8+8+8+8+4+4+16+8+8+8+4 = 104; width/height at offsets 88..96
  const offset = version === 1 ? 88 : 76
  if (buf.length < offset + 8) return null
  const width = buf.readUInt32BE(offset) / 65536
  const height = buf.readUInt32BE(offset + 4) / 65536
  return width > 0 && height > 0 ? {width: Math.round(width), height: Math.round(height)} : null
}

function readVideoDimensions(file) {
  let fd
  try {
    fd = openSync(file, 'r')
    const total = statSync(file).size
    const moov = findBox(fd, 0, total, 'moov')
    if (!moov) return null
    let pos = moov.start + moov.headerSize
    while (pos < moov.end) {
      const trak = readBoxHeader(fd, pos, moov.end)
      if (!trak) break
      if (trak.type === 'trak') {
        const tkhd = findBox(fd, trak.start + trak.headerSize, trak.end, 'tkhd')
        if (tkhd) {
          const payload = readAt(fd, tkhd.end - tkhd.start - tkhd.headerSize, tkhd.start + tkhd.headerSize)
          const dims = parseTkhd(payload)
          if (dims) return dims
        }
      }
      pos = trak.end
    }
    return null
  } catch {
    return null
  } finally {
    if (fd !== undefined) closeSync(fd)
  }
}

function readPngDimensions(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null
  return {width: buf.readUInt32BE(16), height: buf.readUInt32BE(20)}
}

function readGifDimensions(buf) {
  if (buf.length < 10 || buf.toString('ascii', 0, 3) !== 'GIF') return null
  return {width: buf.readUInt16LE(6), height: buf.readUInt16LE(8)}
}

function readJpegDimensions(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null
  let offset = 2
  const sofMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf])
  while (offset + 4 <= buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1
      continue
    }
    const marker = buf[offset + 1]
    if (marker === 0xff) {
      offset += 1
      continue
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2
      continue
    }
    if (marker === 0xd9 || marker === 0xda) break
    const length = buf.readUInt16BE(offset + 2)
    if (length < 2) break
    if (sofMarkers.has(marker) && offset + 9 <= buf.length) {
      return {height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7)}
    }
    offset += 2 + length
  }
  return null
}

function readWebpDimensions(buf) {
  if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null
  const chunk = buf.toString('ascii', 12, 16)
  if (chunk === 'VP8X') {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16))
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16))
    return {width, height}
  }
  if (chunk === 'VP8 ') {
    const width = buf.readUInt16LE(26) & 0x3fff
    const height = buf.readUInt16LE(28) & 0x3fff
    return width > 0 && height > 0 ? {width, height} : null
  }
  if (chunk === 'VP8L') {
    const b0 = buf[21]
    const b1 = buf[22]
    const b2 = buf[23]
    const b3 = buf[24]
    const width = 1 + (b0 | ((b1 & 0x3f) << 8))
    const height = 1 + ((b1 >> 6) | (b2 << 2) | ((b3 & 0x0f) << 10))
    return {width, height}
  }
  return null
}

function readImageDimensions(file) {
  let fd
  try {
    fd = openSync(file, 'r')
    const total = Math.min(statSync(file).size, 512 * 1024)
    const buf = readAt(fd, total, 0)
    return readPngDimensions(buf)
      || readGifDimensions(buf)
      || readJpegDimensions(buf)
      || readWebpDimensions(buf)
  } catch {
    return null
  } finally {
    if (fd !== undefined) closeSync(fd)
  }
}

function listFiles(dir, pattern) {
  try {
    return readdirSync(dir, {withFileTypes: true})
      .filter((entry) => entry.isFile() && pattern.test(entry.name))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b, 'en', {numeric: true}))
  } catch {
    return []
  }
}

function describeFile(file) {
  const parsed = parseArchiveFilename(file)
  return {
    file,
    date: parsed.date,
    types: parsed.types,
    tags: parsed.tags,
    warnings: parsed.warnings,
  }
}

function archiveManifest() {
  const virtualId = 'virtual:archive'
  const resolvedId = '\0' + virtualId
  return {
    name: 'archive-manifest',
    resolveId(id) {
      if (id === virtualId) return resolvedId
    },
    load(id) {
      if (id !== resolvedId) return

      const describeDir = (dirName, pattern, readDimensions) => listFiles(MEDIA_DIRS[dirName], pattern).map((file) => {
        const meta = describeFile(file)
        for (const warning of meta.warnings) {
          console.warn(`[archive] ${dirName}/${file}: ${warning}`)
        }
        const thumbName = file.replace(/\.[^.]+$/, '.webp')
        const thumb = THUMB_DIRS[dirName] && existsSync(join(THUMB_DIRS[dirName], thumbName))
          ? thumbName
          : ''
        const previewName = file.replace(/\.[^.]+$/, '.webm')
        const preview = dirName === 'videos' && THUMB_DIRS.videos && existsSync(join(THUMB_DIRS.videos, previewName))
          ? previewName
          : ''
        return {
          ...meta,
          ...(readDimensions ? readDimensions(join(MEDIA_DIRS[dirName], file)) || {} : {}),
          ...(thumb ? {thumb} : {}),
          ...(preview ? {preview} : {}),
        }
      })

      const data = {
        arts: describeDir('arts', IMAGE_EXT_RE, readImageDimensions),
        memes: describeDir('memes', IMAGE_EXT_RE, readImageDimensions),
        videos: describeDir('videos', VIDEO_EXT_RE, readVideoDimensions),
      }
      return `export default ${JSON.stringify(data)}`
    },
    configureServer(server) {
      if (!existsSync(PUBLIC_DIR)) return
      const dirs = [...Object.values(MEDIA_DIRS), ...Object.values(THUMB_DIRS)]

      server.watcher.add(PUBLIC_DIR)
      for (const dir of Object.values(THUMB_DIRS)) {
        if (existsSync(dir)) server.watcher.add(dir)
      }
      const onFileChange = (file) => {
        const fullPath = resolve(file)
        if (!dirs.some((dir) => fullPath.startsWith(dir + sep))) return
        // Превью в arts/thumbs и memes/thumbs не попадают в манифест как работы
        const isThumb = Object.values(THUMB_DIRS).some((dir) => fullPath.startsWith(dir + sep))
        if (!isThumb && !IMAGE_EXT_RE.test(fullPath) && !VIDEO_EXT_RE.test(fullPath)) return

        const mod = server.moduleGraph.getModuleById(resolvedId)
        if (mod) server.moduleGraph.invalidateModule(mod)
        server.ws.send({type: 'full-reload'})
      }
      server.watcher.on('add', onFileChange)
      server.watcher.on('unlink', onFileChange)
    },
  }
}

export default defineConfig({
  plugins: [vue(), archiveManifest()],
  base: '/',
})
