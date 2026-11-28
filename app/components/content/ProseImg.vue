<template>
  <div class="prose-img-wrapper">
    <div v-if="imageError" class="image-error" role="status">
      <span>图片加载失败</span>
      <button type="button" @click="retryImage">重试</button>
      <a :href="resolvedSrc" target="_blank" rel="noreferrer">打开原图</a>
    </div>
    <img
      v-else
      :src="resolvedSrc"
      :alt="alt"
      :title="title"
      class="prose-img"
      loading="lazy"
      decoding="async"
      @load="imageError = false"
      @error="imageError = true"
      @click="openLightbox"
    />
    <!-- 只在 alt 不是文件名时显示说明 -->
    <span v-if="alt && !isFileName(alt)" class="image-caption">{{ alt }}</span>

    <!-- 放大查看详情 -->
    <Teleport to="body">
      <!-- 开/关动画全部走 JS 钩子（FLIP：从缩略图矩形过渡到灯箱矩形，
           关闭时非线性缓动回到原图位置），不再用 CSS zoom keyframes。 -->
      <Transition name="lightbox-fade" @enter="onLightboxEnter" @leave="onLightboxLeave">
        <div v-if="isExpanded" class="lightbox-overlay" @click="closeLightbox">
          <div class="lightbox-container" @click.stop>
            <LiquidGlass class="lightbox-glass" preset="lightbox">
              <div
                ref="scrollWrapper"
                class="lightbox-content-wrapper"
                :class="{ 'is-zoomed': zoomed, 'is-portrait': isPortrait }"
              >
                <img
                  :src="resolvedSrc"
                  :alt="alt"
                  class="lightbox-img"
                  :class="{ 'is-zoomed': zoomed, 'is-portrait': isPortrait, 'is-zoomable': canZoom }"
                  :style="displaySize"
                  @load="onLightboxImgLoad"
                  @click.stop="toggleZoom"
                />
              </div>
            </LiquidGlass>
            <!-- 标题在灯箱矩形外面，不挤占玻璃面板内部空间 -->
            <div v-if="alt && !isFileName(alt)" class="lightbox-caption">{{ alt }}</div>
            <LiquidGlass
              as="button"
              type="button"
              class="lightbox-close"
              :class="{ 'is-dark-tone': closeTone === 'dark' }"
              aria-label="关闭"
              preset="iconButton"
              @click="closeLightbox"
            >
              <!-- 旋转放在这层 span 上：按钮本体不能 transform（会创建合成层
                   阻断玻璃采样），而 Icon 的 svg 有时在 shadow DOM 里选不中。 -->
              <span class="lightbox-close-icon">
                <Icon name="lucide:x" />
              </span>
            </LiquidGlass>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { useScrollLock, useEventListener, useWindowSize } from '@vueuse/core'
const props = defineProps({
  src: {
    type: String,
    default: ''
  },
  alt: {
    type: String,
    default: ''
  },
  title: {
    type: String,
    default: ''
  }
})

const route = useRoute()
const articleAssetDirectory = inject('articleAssetDirectory', null)
const isExpanded = ref(false)
const imageError = ref(false)
// 灯箱点击放大（在"适应屏幕"和"原始尺寸"之间切换）
const zoomed = ref(false)
// 放大态的滚动容器。放大后把视口放到图片中心：初始看到的是主体而不是左上角，
// 左右/上下仍可滚动查看边缘。布局用 flex-start + margin:auto 保证超宽图两侧都可达。
const scrollWrapper = ref(null)

// 图片原始尺寸。所有显示尺寸都由它算出，不再用一堆互相打架的 max-* CSS。
const natural = ref({ w: 0, h: 0 })
const { width: viewportWidth, height: viewportHeight } = useWindowSize()
// 竖图按宽度铺开，避免按高度贴合把图片压得比正文里还小。
const isPortrait = computed(() => {
  const { w, h } = natural.value
  return w > 0 && h / w > 1.25
})

// 只有长竖图才需要"放大看原图"：宽图适应屏幕已经比正文缩略图大，
// 放大到原尺寸只会引入横向滚动。普通图点击不做任何事，保持适应屏幕。
const canZoom = computed(() => isPortrait.value)

const toggleZoom = () => {
  if (!canZoom.value) return
  zoomed.value = !zoomed.value
  if (zoomed.value) centerZoomScroll()
}

// 放大后把视口放到图片中心，初始看到主体而不是左上角。
// 不用 watch：Teleport + Transition 下 ref 时序不稳，显式函数里等 DOM 更新即可。
const centerZoomScroll = () => {
  nextTick(() => setTimeout(() => {
    const w = scrollWrapper.value
    if (!w) return
    w.scrollLeft = (w.scrollWidth - w.clientWidth) / 2
    w.scrollTop = (w.scrollHeight - w.clientHeight) / 2
  }, 0))
}
// 灯箱里的实际显示尺寸：适应时等比缩小，但竖图只受宽度约束；点击后显示原图尺寸。
const displaySize = computed(() => {
  const { w, h } = natural.value
  if (!w || !h) return {}
  // Tailwind preflight 的 img { max-width:100% } 会把图片挤回滚动容器的宽度，
  // 放大后横向被压扁。所有尺寸已经按视口算好，两种状态都显式解除上限。
  if (zoomed.value) return { width: `${w}px`, height: `${h}px`, maxWidth: 'none', maxHeight: 'none' }
  const maxW = Math.max(280, viewportWidth.value * 0.92)
  const maxH = Math.max(280, viewportHeight.value * 0.88)
  const scale = isPortrait.value
    ? Math.min(maxW / w, 1)
    : Math.min(maxW / w, maxH / h, 1)
  return {
    width: `${Math.round(w * scale)}px`,
    height: `${Math.round(h * scale)}px`,
    maxWidth: 'none',
    maxHeight: 'none',
  }
})
// 关闭按钮叉的色调：亮图用深色叉，暗图用白色叉（按图片平均亮度取色）
const closeTone = ref('light')
// 打开灯箱时缩略图的矩形，FLIP 动画用
let originRect = null

// 响应式锁定滚动
const isLocked = useScrollLock(import.meta.client ? document.body : null)

const openLightbox = (event) => {
  if (imageError.value) return
  originRect = event?.currentTarget instanceof Element
    ? event.currentTarget.getBoundingClientRect()
    : null
  zoomed.value = false
  natural.value = { w: 0, h: 0 }
  closeTone.value = 'light'
  isExpanded.value = true
  isLocked.value = true
}

const closeLightbox = () => {
  if (!isExpanded.value) return
  // 收尾（解锁滚动、重置缩放）交给离场动画，避免动画中途页面跳动。
  isExpanded.value = false
}

// 兼容 ESC 等不带事件来源的关闭路径
const toggleExpand = closeLightbox

// FLIP 只动图片，不动玻璃面板：给带 backdrop-filter 的元素加 transform
// 会重建合成层，SVG 折射采样中断，动画里玻璃会突然变平。
const onLightboxEnter = async (el, done) => {
  const fade = el.animate(
    [{ opacity: 0 }, { opacity: 1 }],
    { duration: 240, easing: 'ease-out' },
  )
  const img = el.querySelector('.lightbox-img')
  if (img && originRect) {
    const to = img.getBoundingClientRect()
    if (to.width > 1 && to.height > 1) {
      const dx = (originRect.left + originRect.width / 2) - (to.left + to.width / 2)
      const dy = (originRect.top + originRect.height / 2) - (to.top + to.height / 2)
      const sx = originRect.width / to.width
      const sy = originRect.height / to.height
      const flip = img.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.4 },
          { transform: 'translate(0, 0) scale(1, 1)', opacity: 1 },
        ],
        { duration: 460, easing: 'cubic-bezier(0.22, 1.12, 0.36, 1)', fill: 'both' },
      )
      await flip.finished.catch(() => {})
      flip.cancel()
    }
  }
  await fade.finished.catch(() => {})
  done()
}

// FLIP 离场：非线性缓动回到缩略图原来的位置；动画结束前不解锁滚动、不重置缩放，
// 否则页面会在动画中途跳动、图片尺寸也会提前改变。
const onLightboxLeave = async (el, done) => {
  const fade = el.animate(
    [{ opacity: 1 }, { opacity: 0 }],
    { duration: 340, easing: 'ease-in', fill: 'both' },
  )
  const img = el.querySelector('.lightbox-img')
  if (img && originRect) {
    const from = img.getBoundingClientRect()
    if (from.width > 1 && from.height > 1) {
      const dx = (originRect.left + originRect.width / 2) - (from.left + from.width / 2)
      const dy = (originRect.top + originRect.height / 2) - (from.top + from.height / 2)
      const sx = originRect.width / from.width
      const sy = originRect.height / from.height
      const flip = img.animate(
        [
          { transform: 'translate(0, 0) scale(1, 1)', opacity: 1 },
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.4 },
        ],
        { duration: 420, easing: 'cubic-bezier(0.45, 0.05, 0.55, 0.95)', fill: 'both' },
      )
      await flip.finished.catch(() => {})
    }
  }
  await fade.finished.catch(() => {})
  zoomed.value = false
  isLocked.value = false
  done()
}

/* 按图片亮度给叉号选色：只看按钮实际压住的那块区域（右上角），
   整图平均亮度对"上暗下亮"的照片会给出错误结论。 */
const onLightboxImgLoad = (event) => {
  try {
    const img = event.target
    if (!img.naturalWidth) return
    natural.value = { w: img.naturalWidth, h: img.naturalHeight }
    const w = 32
    const h = Math.max(1, Math.round(32 * img.naturalHeight / img.naturalWidth))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(img, 0, 0, w, h)
    // 取右上角 1/3 × 1/3 区域（关闭按钮就在那里）
    const rw = Math.max(1, Math.round(w / 3))
    const rh = Math.max(1, Math.round(h / 3))
    const data = ctx.getImageData(w - rw, 0, rw, rh).data
    let r = 0, g = 0, b = 0
    const px = data.length / 4
    for (let i = 0; i < data.length; i += 4) {
      r += data[i]; g += data[i + 1]; b += data[i + 2]
    }
    const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / px
    closeTone.value = luminance > 150 ? 'dark' : 'light'
  } catch {
    closeTone.value = 'light'
  }
}

const retryImage = () => {
  imageError.value = false
  const image = new Image()
  image.onload = () => {
    imageError.value = false
  }
  image.onerror = () => {
    imageError.value = true
  }
  image.src = resolvedSrc.value
}

// 监听 ESC 键关闭
if (import.meta.client) {
  useEventListener(window, 'keydown', (e) => {
    if (e.key === 'Escape' && isExpanded.value) {
      toggleExpand()
    }
  })
}

// 检查 alt 是否看起来像文件名
const isFileName = (text) => {
  if (!text) return false
  // 如果包含文件扩展名或者是 "Pasted image" 开头，认为是文件名
  return /\.(png|jpg|jpeg|gif|svg|webp)$/i.test(text) || 
         /^Pasted image \d+$/i.test(text)
}

const resolvedSrc = computed(() => {
  if (!props.src) return ''
  
  // If it's already an absolute URL or a direct root path, leave it be
  if (props.src.startsWith('http') || props.src.startsWith('data:')) {
    return props.src
  }
  
  // If it starts with /, it's already a root path
  if (props.src.startsWith('/')) {
    return props.src
  }

  const sourceDirectory = unref(articleAssetDirectory)
  let baseSegments

  if (sourceDirectory) {
    baseSegments = sourceDirectory.split('/').filter(Boolean)
  } else {
    const currentPath = route.path || ''
    const cleanRoutePath = decodeURIComponent(currentPath.replace(/\/$/, ''))
    baseSegments = cleanRoutePath.split('/').filter(Boolean).filter(s => s !== 'blog' && s !== 'content')
    if (baseSegments.length > 0) baseSegments.pop()
  }
  
  // Clean up the src - decode first to handle %20 etc
  let cleanSrc = props.src.replace(/^\.\//, '')
  // Decode if it's already encoded
  try {
    cleanSrc = decodeURIComponent(cleanSrc)
  } catch (e) {
    // If decode fails, use as is
  }
  
  // WIKILINK FIX: If it's just a filename (no slash), assume it's in an 'assets' folder
  if (!cleanSrc.includes('/') && !cleanSrc.startsWith('assets/')) {
    cleanSrc = `assets/${cleanSrc}`
  }
  
  // Join segments for the final path - use public directory path
  // Use a more robust segment encoding approach
  const pathParts = baseSegments.length > 0 
    ? ['_blog_assets', ...baseSegments, cleanSrc]
    : ['_blog_assets', cleanSrc]
  
  // Create final path by joining and then encoding each segment specifically
  // This avoids double encoding while ensuring non-ASCII characters and spaces are handled
  const fullPath = '/' + pathParts
    .filter(Boolean)
    .join('/')
    .replace(/\/+/g, '/')
    .split('/')
    .filter(Boolean)
    .map(segment => {
      // Use NFC normalization to handle Unicode consistently (essential for macOS/Windows/Linux compatibility)
      try {
        const normalized = decodeURIComponent(segment).normalize('NFC')
        return encodeURIComponent(normalized)
      } catch (e) {
        return encodeURIComponent(segment.normalize('NFC'))
      }
    })
    .join('/')
  
  // Debug log - always log in development
  if (import.meta.dev) {
    console.log('ProseImg V3 Debug:', {
      original: props.src,
      fullPath: fullPath,
      segments: pathParts
    })
  }
  
  return fullPath
})
</script>

<style scoped>
.prose-img-wrapper {
  margin: 3.5rem 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.prose-img {
  max-width: 100%;
  height: auto;
  border-radius: 1.5rem;
  box-shadow: 0 25px 50px -12px var(--shadow-lg);
  border: 1px solid var(--border-light);
  transition: transform 0.3s ease, box-shadow 0.3s ease;
  cursor: zoom-in;
}

.prose-img:hover {
  transform: translateY(-4px) scale(1.02);
  box-shadow: 0 35px 60px -12px var(--shadow-xl);
}

.image-caption {
  margin-top: 1.5rem;
  font-size: 0.875rem;
  color: var(--text-secondary);
  font-weight: 500;
  letter-spacing: 0.02em;
  text-align: center;
  opacity: 0.8;
}

.image-error {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  width: min(100%, 36rem);
  padding: 1rem;
  color: var(--text-secondary);
  background: var(--glass-bg);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
}

.image-error button,
.image-error a {
  color: var(--primary);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

/* Lightbox Styles */
.lightbox-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(22, 16, 24, 0.72);
  backdrop-filter: blur(10px) saturate(125%);
  -webkit-backdrop-filter: blur(10px) saturate(125%);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: zoom-out;
  padding: 2rem;
  overflow: auto;
}

.lightbox-container {
  /* 宽度跟随图片实际尺寸，而不是一律撑满 1280px；只保留上限。
     小图就是小面板，大图才长到上限，玻璃紧贴图片四周。 */
  width: fit-content;
  max-width: min(94vw, 1280px);
  max-height: 94vh;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.lightbox-glass {
  width: fit-content;
  max-width: 100%;
  max-height: 88vh;
  border-radius: var(--radius-xl);
  overflow: hidden;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.32), rgba(235, 222, 250, 0.12));
  border: 1px solid rgba(255, 255, 255, 0.38);
  box-shadow:
    var(--shadow-2xl),
    inset 0 1px 0 rgba(255, 255, 255, 0.48),
    inset 0 -1px 0 rgba(145, 99, 192, 0.14);
}

:root.dark .lightbox-glass {
  background: linear-gradient(145deg, rgba(48, 36, 61, 0.64), rgba(25, 19, 34, 0.42));
  border-color: rgba(224, 204, 245, 0.18);
  box-shadow:
    var(--shadow-2xl),
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    inset 0 -1px 0 rgba(180, 151, 215, 0.1);
}

.lightbox-content-wrapper {
  padding: clamp(0.5rem, 1.4vw, 1.25rem);
  display: flex;
  flex-direction: column;
  /* 不用 align-items:center：超宽图片在居中 flex 容器里会左右同时溢出，
     左侧内容滚不到，看起来像被裁扁。margin:auto 在小图时居中、超宽时退化为 0。 */
  align-items: flex-start;
  position: relative;
  /* 具体尺寸由 JS 按原图比例算出，这里只负责溢出时滚动（竖图、放大后看原图） */
  width: fit-content;
  max-width: 94vw;
  max-height: 88vh;
  overflow: auto;
  overscroll-behavior: contain;
}

.lightbox-img {
  display: block;
  /* 宽高由 :style="displaySize" 给出，不再叠 max-* 规则互相打架。
     flex-shrink 必须为 0，否则放大到原图尺寸时会被面板宽度挤回去。
     margin:auto 让小图在 flex-start 容器里仍然水平居中。 */
  flex: 0 0 auto;
  margin-inline: auto;
  width: auto;
  height: auto;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
  cursor: default;
}

/* 只有长图能点开放大，光标才给提示 */
.lightbox-img.is-zoomable {
  cursor: zoom-in;
}

.lightbox-img.is-zoomed {
  cursor: zoom-out;
}

/* 标题在灯箱矩形外面 */
.lightbox-caption {
  margin-top: 1rem;
  /* 灯箱永远浮在深色遮罩上，标题不能用主题文字色——浅色主题下是深字压深底。 */
  color: rgba(255, 255, 255, 0.92);
  font-size: 0.9375rem;
  font-weight: 500;
  line-height: 1.5;
  text-align: center;
  padding: 0 1.5rem;
  letter-spacing: 0.01em;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
}

:root.dark .lightbox-caption {
  color: rgba(238, 232, 248, 0.94);
}

.lightbox-close {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  /* 只做 material dressing：淡紫渐变让背景透出来，LiquidGlass 注入的
     url(#...) SVG 折射才看得见。不要用 var(--glass-bg) 实色底，也别手写
     backdrop-filter —— 两者都会盖住引擎滤镜，退回旧毛玻璃。 */
  background: linear-gradient(180deg,
    rgba(180, 151, 215, 0.10) 0%,
    rgba(160, 130, 200, 0.18) 100%);
  border: 1px solid rgba(255, 255, 255, 0.28);
  /* 默认白色叉（暗色图片用）；亮色图片由 .is-dark-tone 换成深色叉。
     不能跟随主题色——浅色主题的 --text-primary 是近黑色。 */
  color: rgba(255, 255, 255, 0.92);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  /* 只过渡颜色与阴影：transition all 会把 transform 一起动画，触发合成层
     阻断玻璃采样背景。旋转交给下面的图标做。 */
  transition: background 0.3s ease, box-shadow 0.3s ease, color 0.3s ease;
  z-index: 10;
  box-shadow: var(--shadow-lg),
    inset 0 1px 0 rgba(255, 255, 255, 0.28),
    inset 0 0 0 1px rgba(255, 255, 255, 0.12);
}

/* 亮色图片：换浅底深叉，保证叉在亮背景上可见 */
.lightbox-close.is-dark-tone {
  color: rgba(38, 26, 52, 0.88);
  background: linear-gradient(180deg,
    rgba(255, 255, 255, 0.42) 0%,
    rgba(244, 238, 252, 0.28) 100%);
  border-color: rgba(45, 27, 61, 0.22);
  box-shadow: var(--shadow-lg),
    inset 0 1px 0 rgba(255, 255, 255, 0.5),
    inset 0 0 0 1px rgba(255, 255, 255, 0.25);
}

:root.dark .lightbox-close {
  background: linear-gradient(180deg,
    rgba(168, 144, 192, 0.12) 0%,
    rgba(120, 90, 160, 0.2) 100%);
  border-color: rgba(224, 204, 245, 0.18);
  box-shadow: var(--shadow-lg),
    inset 0 1px 0 rgba(255, 255, 255, 0.12),
    inset 0 0 0 1px rgba(255, 255, 255, 0.06);
}

.lightbox-close:hover {
  background: linear-gradient(180deg,
    rgba(180, 151, 215, 0.2) 0%,
    rgba(180, 151, 215, 0.3) 100%);
  box-shadow: var(--shadow-xl),
    inset 0 1px 0 rgba(255, 255, 255, 0.4),
    inset 0 0 0 1px rgba(255, 255, 255, 0.2);
}

.lightbox-close.is-dark-tone:hover {
  background: linear-gradient(180deg,
    rgba(255, 255, 255, 0.55) 0%,
    rgba(244, 238, 252, 0.4) 100%);
}

/* 旋转放到图标包装层上，按钮本体不 transform，避免合成层阻断折射采样。
   这是插槽内容，带父作用域标记，不需要 :deep。
   不要 will-change / drop-shadow —— hover 换背景时它们会重建合成层，
   让旋转动画被瞬间打断（上一版"旋转很快跳回"就是这两个属性引起的）。

   入场动画用 backwards 而不是 both：both 的 forwards 会把终态
   rotate(0) scale(1) 永久钉在 transform 上，优先级高于普通声明，
   导致 :hover 的旋转完全不生效（"旋转没了"的根因）。 */
.lightbox-close-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  /* 叉相对按钮加大：44px 按钮配 28px 叉 */
  font-size: 1.75rem;
  animation: close-icon-in 0.55s cubic-bezier(0.34, 1.4, 0.64, 1) backwards;
  transition: transform 0.45s cubic-bezier(0.34, 1.4, 0.64, 1);
}

/* 恢复原有的 hover 旋转：只在图标层转，按钮本体不参与，折射不受影响。 */
.lightbox-close:hover .lightbox-close-icon {
  transform: rotate(90deg) scale(1.08);
}

@keyframes close-icon-in {
  from {
    transform: rotate(-135deg) scale(0.6);
    opacity: 0;
  }
  to {
    transform: rotate(0deg) scale(1);
    opacity: 1;
  }
}

/* 开/关动画由 JS 钩子（Web Animations API）驱动：FLIP 从缩略图矩形
   过渡到灯箱矩形，关闭时非线性缓动回原位。这里只保留结构占位。 */

@media (max-width: 640px) {
  .lightbox-overlay {
    padding: 0.75rem;
  }

  .lightbox-container,
  .lightbox-glass,
  .lightbox-content-wrapper {
    max-width: 100%;
  }

  .lightbox-content-wrapper {
    padding: 0.65rem;
  }

  .lightbox-close {
    top: 0.45rem;
    right: 0.45rem;
  }
}

/* Dark mode adjustment for excessive brightness */
:root.dark .prose-img {
  opacity: 0.95;
  filter: brightness(0.9) contrast(1.05);
}

:root.dark .prose-img:hover {
  filter: brightness(1) contrast(1);
  opacity: 1;
}
</style>
