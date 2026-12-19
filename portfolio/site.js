const $ = (selector) => document.querySelector(selector)
const $$ = (selector) => [...document.querySelectorAll(selector)]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const github = 'https://github.com/BEYOND-sola/'
const details = {
  astro: {
    repo: 'BEYOND-sola.github.io',
    visit: 'https://beyond-sola.github.io/',
    action: ['体验星图', 'Explore the sky'],
    copy: [
      '这是为重庆邮电大学天文爱好者协会设计的交互网站。移动光标扫描旋臂，信号越强，离太阳就越近。进入太阳系后，可以拖动视角、锁定行星，或到协会页查看重庆今晚能见到的行星与月相。',
      'An interactive sky map for the Astronomy Club at Chongqing University of Posts and Telecommunications. Scan the spiral arms for the Sun, orbit the solar system, and zoom in on a planet. The club page also calculates the evening sky and Moon phase for Chongqing.',
    ],
  },
  wallpaper: {
    repo: 'codex-wallpaper-engine',
    visit: github + 'codex-wallpaper-engine/releases',
    action: ['下载与版本说明', 'Releases'],
    copy: [
      '在 Windows 版 Codex 里打开壁纸库，就能浏览本机的 Wallpaper Engine 作品。可以先预览动图，再选一张作为背景，或者勾选多张，每五分钟轮换一次。启动时的银河粒子与拖尾由 Direct3D 11 绘制。',
      'A wallpaper library for Codex on Windows. Preview your local Steam Wallpaper Engine collection, choose a background, or select several to rotate every five minutes. Direct3D 11 draws the galaxy and particle trails during startup.',
    ],
  },
  love: {
    repo: 'All-for-love',
    copy: [
      '「致热爱星空的你」是这个仓库的题记。这次实验基于个人主页模板，背景中的星轨由 Canvas 绘制，前景依次展示个人介绍、技能和常用链接。仓库里可以查看页面结构和动效脚本。',
      '“To those who love the stars.” This web experiment is based on a personal homepage template. Canvas draws a moving field of star trails behind a short introduction, skills, and a directory of links. The repository contains the layout and animation scripts.',
    ],
  },
}
const en = {
  home: 'Home',
  projects: 'Projects',
  about: 'About',
  audio: 'Ambient',
  dev: 'Developer',
  astro: 'Astronomy enthusiast',
  explore: 'View projects',
  profile: 'GitHub profile',
  scroll: 'Scroll down',
  chosen: 'Selected projects',
  all: 'All repositories',
  astroTitle: 'CQUPT Astronomy',
  astroDesc:
    'Find the Sun in a spiral arm, fly into the solar system, and pick a planet to explore up close.',
  wallDesc: 'Preview, switch, and rotate Steam Wallpaper Engine backgrounds in Codex for Windows.',
  loveDesc:
    'A personal homepage experiment with flowing Canvas star trails behind a profile, skills, and links.',
  bio1: 'I love astronomy and writing code. When I built the CQUPT astronomy site, I wanted you to start with a whole galaxy and end up close enough to see the line between day and night on a single planet.',
  bio2: 'I use JavaScript and WebGL for interactive sites and C# for Windows tools. One recent project lets me play my favorite animated wallpapers in the same window where I write code.',
  top: 'Back to top',
  code: 'Source code',
  nav: 'Main navigation',
  scenes: 'Background scenes',
  prev: 'Previous scene',
  next: 'Next scene',
  sound: 'Play ambient sound',
  close: 'Close',
}
const textNodes = $$('[data-i]')
const labelNodes = $$('[data-label]')
const zh = {}
for (const node of textNodes) zh[node.dataset.i] = node.textContent
for (const node of labelNodes) zh[node.dataset.label] = node.getAttribute('aria-label')
const language = $('.language')
const sound = $('#sound')
const scenes = [
  ['冰原曙光', 'Glacial dawn'],
  ['轨道之上', 'In orbit'],
  ['赤色荒原', 'Red frontier'],
]
const frames = $$('.frame')
const ticks = $$('.meter b')
let scene = 0
let english = false
const local = (pair) => pair[english ? 1 : 0]

function describeScene() {
  $('.scene-title').textContent = local(scenes[scene])
  ticks.forEach((tick, index) => tick.classList.toggle('chosen', scene === index))
}

function reflectSound() {
  const playing = sound.getAttribute('aria-pressed') === 'true'
  const label = playing ? local(['关闭环境音', 'Mute ambient sound']) : local([zh.sound, en.sound])
  sound.setAttribute('aria-label', label)
  sound.title = label
}

function setLanguage(useEnglish) {
  english = useEnglish
  const t = useEnglish ? en : zh
  document.documentElement.lang = local(['zh-CN', 'en'])
  document.title = local(['BEYOND · 个人主页', 'BEYOND · Portfolio'])
  textNodes.forEach((node) => (node.textContent = t[node.dataset.i]))
  labelNodes.forEach((node) => node.setAttribute('aria-label', t[node.dataset.label]))
  language.textContent = local(['EN', '中'])
  language.lang = local(['en', 'zh-CN'])
  language.setAttribute('aria-label', local(['Switch to English', '切换到中文']))
  $('.scroll').setAttribute('aria-label', t.scroll)
  describeScene()
  reflectSound()
}
try {
  english = localStorage.getItem('beyond-language') === 'en'
} catch {}
setLanguage(english)
language.addEventListener('click', () => {
  setLanguage(!english)
  try {
    localStorage.setItem('beyond-language', english ? 'en' : 'zh')
  } catch {}
})

let requested = 0
async function stepScene(change) {
  requested = (requested + change + frames.length) % frames.length
  const next = requested
  const frame = frames[next]
  if (!frame.src) frame.src = frame.dataset.src
  try {
    await frame.decode()
  } catch {
    if (requested === next) requested = scene
    return
  }
  if (requested !== next) return
  scene = next
  frames.forEach((image, index) => image.classList.toggle('current', index === scene))
  describeScene()
}
$('#prev').addEventListener('click', () => stepScene(-1))
$('#next').addEventListener('click', () => stepScene(1))
$('.reel').addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') stepScene(-1)
  if (event.key === 'ArrowRight') stepScene(1)
})
let swipeStart = null
$('.hero').addEventListener(
  'touchstart',
  (event) => {
    swipeStart = event.touches.length === 1 ? event.touches[0] : null
  },
  { passive: true },
)
$('.hero').addEventListener(
  'touchend',
  (event) => {
    if (!swipeStart) return
    const last = event.changedTouches[0]
    const dx = last.clientX - swipeStart.clientX
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(last.clientY - swipeStart.clientY) * 2) {
      stepScene(dx < 0 ? 1 : -1)
    }
    swipeStart = null
  },
  { passive: true },
)

// The ambient chord is synthesized locally and only starts after a click.
let context, master
function buildSound() {
  context = new AudioContext()
  master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)
  const tones = [73.42, 110, 146.83, 147.14, 220, 329.63, 440]
  tones.forEach((frequency, i) => {
    const oscillator = context.createOscillator()
    oscillator.frequency.value = frequency
    const gain = context.createGain()
    gain.gain.value = 0.075 / (1 + i * 0.42)
    const pulse = context.createOscillator()
    const depth = context.createGain()
    pulse.frequency.value = 0.028 + i * 0.007
    depth.gain.value = gain.gain.value * 0.83
    pulse.connect(depth).connect(gain.gain)
    oscillator.connect(gain).connect(master)
    pulse.start()
    oscillator.start()
  })
}
sound.addEventListener('click', async () => {
  try {
    if (!context) buildSound()
    const enable = sound.getAttribute('aria-pressed') !== 'true'
    if (enable) await context.resume()
    master.gain.setTargetAtTime(enable ? 0.68 : 0, context.currentTime, enable ? 0.7 : 0.12)
    sound.setAttribute('aria-pressed', String(enable))
    reflectSound()
  } catch {
    sound.hidden = true
  }
})
if (!window.AudioContext) sound.hidden = true
document.addEventListener('visibilitychange', () => {
  if (!context) return
  if (document.hidden) context.suspend()
  else if (sound.getAttribute('aria-pressed') === 'true') context.resume()
})

const modal = $('#project')
const preview = $('.detail-image')
$$('.open').forEach((button) =>
  button.addEventListener('click', () => {
    const project = details[button.dataset.project]
    const article = button.closest('article')
    const artwork = article.querySelector('.visual').cloneNode(true)
    const thumbnail = artwork.querySelector('canvas')
    if (thumbnail) {
      thumbnail.removeAttribute('id')
      thumbnail.getContext('2d').drawImage($('#trails'), 0, 0)
    }
    preview.replaceChildren(artwork)
    $('.detail-copy .tech').replaceChildren(...article.querySelector('.tech').cloneNode(true).childNodes)
    $('#detailTitle').textContent = button.innerText
    $('.detail-text').textContent = local(project.copy)
    $('.repo').href = github + project.repo
    const visit = $('.visit')
    visit.hidden = !project.visit
    if (project.visit) {
      visit.href = project.visit
      visit.textContent = local(project.action)
    }
    modal.showModal()
    modal.scrollTop = 0
  }),
)
$('.dismiss').addEventListener('click', () => modal.close())
modal.addEventListener('click', (event) => {
  if (event.target !== modal) return
  const rect = modal.getBoundingClientRect()
  if (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
    modal.close()
})

const links = $$('nav a')
const sections = links.map((link) => document.querySelector(link.hash))
const mast = $('.mast')
function trackSection() {
  mast.classList.toggle('solid', scrollY > 25)
  let index = sections.findLastIndex((section) => section.getBoundingClientRect().top <= innerHeight * 0.36)
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) index = 2
  links.forEach((link, i) => {
    if (i === index) link.setAttribute('aria-current', 'location')
    else link.removeAttribute('aria-current')
  })
}
window.addEventListener('scroll', trackSection, { passive: true })
window.addEventListener('resize', trackSection)
trackSection()

// A long exposure around the pole for the Canvas project cover.
function drawTrails() {
  const canvas = $('#trails')
  canvas.width = 1280
  canvas.height = 768
  const ctx = canvas.getContext('2d')
  const sky = ctx.createLinearGradient(0, 0, 0, 768)
  sky.addColorStop(0, '#090e20')
  sky.addColorStop(0.58, '#1c294d')
  sky.addColorStop(0.9, '#a35f5f')
  sky.addColorStop(1, '#fca66f')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 1280, 768)
  ctx.translate(770, 272)
  const palette = ['#b6d5ff', '#ffe6d3', '#7186d3', '#a1c4ff', '#c8d6ff']
  for (let i = 0; i < 2700; i++) {
    const radius = 5 + Math.random() ** 0.73 * 930
    const angle = Math.random() * Math.PI * 2
    const length = 0.17 + Math.random() * 0.62
    ctx.strokeStyle = palette[i % palette.length]
    ctx.lineWidth = Math.random() ** 4 * 1.6 + 0.55
    ctx.globalAlpha = 0.13 + Math.random() ** 3 * 0.74
    ctx.beginPath()
    ctx.arc(0, 0, radius, angle, angle + length)
    ctx.stroke()
  }
  ctx.resetTransform()
  ctx.globalAlpha = 1
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = ['#39344a', '#1b1c2c', '#090e19'][layer]
    ctx.beginPath()
    ctx.moveTo(0, 768)
    for (let x = 0; x <= 1284; x += 3) {
      const ridge =
        601 + layer * 50 + Math.sin(x / 139 + layer * 1.4) * 56 + Math.sin(x / 33 + layer * 18) * 11
      ctx.lineTo(x, ridge + Math.random() * 10)
    }
    ctx.lineTo(1284, 768)
    ctx.fill()
  }
}
drawTrails()

// Draw only a faint foreground layer. Pause it outside the opening shot.
const air = $('#air')
const ctx = air.getContext('2d')
const specks = Array.from({ length: 170 }, () => ({
  x: Math.random(),
  y: Math.random(),
  size: 0.35 + Math.random() ** 3 * 1.2,
  drift: 0.001 + Math.random() * 0.003,
  phase: Math.random() * Math.PI * 2,
}))
function sizeAir() {
  const ratio = Math.min(1.5, devicePixelRatio || 1)
  air.width = Math.round(air.clientWidth * ratio)
  air.height = Math.round(air.clientHeight * ratio)
  ctx.scale(ratio, ratio)
}
new ResizeObserver(sizeAir).observe(air)
let inView = false
let frameId = 0
function drift(now) {
  const t = now / 1000
  const w = air.clientWidth,
    h = air.clientHeight
  ctx.clearRect(0, 0, w, h)
  for (const mote of specks) {
    const x = ((mote.x + mote.drift * t) % 1) * w
    const y = ((((mote.y - mote.drift * t * 0.65) % 1) + 1) % 1) * h
    ctx.fillStyle = scene === 2 || y > h * 0.6 ? '#ffd2a5' : '#d8edff'
    ctx.globalAlpha = (0.26 + 0.23 * Math.sin(t * 0.8 + mote.phase)) * (mote.size > 1 ? 0.68 : 1)
    ctx.beginPath()
    ctx.arc(x, y, mote.size, 0, 2 * Math.PI)
    ctx.fill()
  }
  frameId = requestAnimationFrame(drift)
}
function updateAir() {
  cancelAnimationFrame(frameId)
  ctx.clearRect(0, 0, air.width, air.height)
  if (!reduced.matches && inView && !document.hidden) frameId = requestAnimationFrame(drift)
}
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting
  updateAir()
}).observe(air)
reduced.addEventListener('change', updateAir)
document.addEventListener('visibilitychange', updateAir)
