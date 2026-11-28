<template>
  <div class="blog-layout">
    <!-- 阅读进度条 -->
    <ClientOnly>
      <ReadingProgress />
    </ClientOnly>



    <div class="container page-container" :class="{ 'has-sidebar': tocLinks.length > 0 }">
      <!-- 侧边栏目录 -->
      <ClientOnly>
        <aside v-if="tocLinks.length" class="sidebar">
          <LiquidGlass class="toc-wrapper" preset="subtle">
            <div class="toc-header">
              <Icon name="lucide:list" class="toc-icon" />
              <span class="toc-title">目录</span>
            </div>
            <nav class="toc">
              <div 
                class="active-indicator" 
                :style="{ transform: `translateY(${indicatorOffset}px)` }"
              ></div>
              
              <ul class="toc-list">
                <li 
                  v-for="link in tocLinks" 
                  :key="link.id" 
                  :class="{ active: activeId === link.id }"
                  :style="{ paddingLeft: `${(link.depth - 1) * 0.75}rem` }"
                  :id="`toc-${link.id}`"
                >
                  <a :href="`#${link.id}`" @click.prevent="scrollTo(link.id)" class="toc-link">
                    {{ link.text }}
                  </a>
                </li>
              </ul>
            </nav>
          </LiquidGlass>
        </aside>
      </ClientOnly>

      <!-- 主内容区 -->
      <main class="main-content" :class="{ 'no-sidebar': !tocLinks.length }">
        <article v-if="article">
          <header class="article-header">
            <div class="header-meta">
              <NuxtLink to="/blog" class="back-link">
                <Icon name="lucide:chevron-left" />
                返回文章列表
              </NuxtLink>
            </div>
            <h1 class="article-title">{{ articleTitle }}</h1>
            <p v-if="articleModifiedAt" class="article-date">
              <Icon name="lucide:calendar-days" aria-hidden="true" />
              <span>{{ articleDatePrefix }}</span>
              <time :datetime="articleModifiedAt.toISOString()">{{ articleModifiedLabel }}</time>
            </p>
            <LiquidGlass
              v-if="tocLinks.length"
              as="details"
              class="mobile-toc"
              preset="panel"
            >
              <summary>
                <Icon name="lucide:list" />
                文章目录
              </summary>
              <nav aria-label="文章目录">
                <ul>
                  <li v-for="link in tocLinks" :key="link.id" :style="{ paddingLeft: `${(link.depth - 1) * 0.75}rem` }">
                    <a :href="`#${link.id}`" @click.prevent="scrollTo(link.id)">{{ link.text }}</a>
                  </li>
                </ul>
              </nav>
            </LiquidGlass>
            <div class="article-meta" v-if="getTags(article).length">
              <NuxtLink
                v-for="tag in getTags(article)"
                :key="tag"
                :to="{ path: '/blog', query: { tag } }"
                class="tag-chip"
              >#{{ tag }}</NuxtLink>
            </div>

            <!-- AI 摘要 -->
            <AiSummary 
              v-if="article" 
              :content="article.body" 
              :article-id="article.id" 
            />
          </header>
          
          <div class="article-body">
            <ContentRenderer :value="article" />
          </div>

          <!-- 文章导航（上一篇/下一篇） -->
          <ArticleNavigation :current-path="article.path" />

          <!-- 相关文章推荐 -->
          <RelatedArticles :article="article" :max-items="3" />

          <ClientOnly>
            <CwdComments :slug="article.path" />
          </ClientOnly>
        </article>
        
        <div v-else class="not-found">
          <div class="empty-icon-wrapper">
            <Icon name="lucide:ghost" class="empty-icon" />
          </div>
          <h1>内容未找到</h1>
          <p>您查找的内容不存在或已移动</p>
          <NuxtLink to="/blog" class="btn btn-primary">返回博客</NuxtLink>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' })

const activeId = ref('')
const indicatorOffset = ref(0)
const route = useRoute()

// 修复尾部斜杠问题：/blog/ 或 /blog// 应该重定向到 /blog
if (route.path === '/blog/' || route.path === '/blog//') {
  navigateTo('/blog', { redirectCode: 301 })
}

const { data: article } = await useAsyncData(`article-v22-${route.path}`, async () => {
  const all = await queryCollection('content').all()
  
  const normalize = (p) => {
    if (!p) return ''
    try {
      return decodeURIComponent(p)
        .normalize('NFC')
        .replace(/\/+/g, '/')
        .replace(/\/$/, '')
        .replace(/^\//, '')
    } catch (e) {
      return p.replace(/\/+/g, '/').replace(/\/$/, '').replace(/^\//, '')
    }
  }

  const cleanRoute = normalize(route.path)
  const relativeRoute = cleanRoute.replace(/^blog\//, '')

  if (cleanRoute === 'blog' || cleanRoute === '') {
    return null
  }

  let found = all.find(item => {
    const itemId = item.id.replace(/\.md$/, '').normalize('NFC')
    return itemId === relativeRoute || itemId === cleanRoute
  })

  if (!found) {
    found = all.find(item => {
      const itemPath = normalize(item.path)
      return itemPath === cleanRoute || itemPath === relativeRoute
    })
  }

  if (!found) {
    const routeStem = cleanRoute.split('/').pop()
    found = all.find(item => {
      const s = normalize(item.stem || item.path?.split('/').pop() || '')
      return s === routeStem || normalize(item.title) === routeStem
    })
  }

  return found || null
})

const articleAssetDirectory = computed(() => {
  const sourceId = String(article.value?.id || '')
    .replace(/^content\//, '')
    .replace(/^blog\//, '')
    .replace(/\.md$/, '')

  return sourceId.split('/').slice(0, -1).join('/')
})

provide('articleAssetDirectory', articleAssetDirectory)

const articleDatePrefix = computed(() => {
  const art = article.value
  return art?.lastModified || art?.meta?.lastModified ? '最后更新' : '发布日期'
})

const articleModifiedAt = computed(() => {
  const raw = article.value?.lastModified || article.value?.meta?.lastModified
    || article.value?.date || article.value?.meta?.date
  if (!raw) return null
  const date = new Date(raw)
  return Number.isNaN(date.getTime()) ? null : date
})

const articleModifiedLabel = computed(() => {
  if (!articleModifiedAt.value) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Shanghai',
  }).format(articleModifiedAt.value)
})

// 设置 SEO 元数据与页头标题
const articleTitle = computed(() => {
  const art = article.value
  if (!art) return ''

  const source = art.id || art.path || ''
  const name = source.replace(/\.md$/, '').split('/').pop() || ''
  let stem = name
  try {
    stem = decodeURIComponent(name)
  } catch {
    stem = name
  }

  // 约定：中文笔记的文件名本身就是标题，直接用文件名（标签页与文件一一对应）。
  // docs 这类英文 slug 文件则回退到 frontmatter 的 title，否则页头会显示
  // "liquid-glass" 这种文件名而不是「液态玻璃 Liquid Glass」。
  const isCjkStem = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(stem)
  const frontmatterTitle = art.title || art.meta?.title || ''
  const resolved = isCjkStem ? stem : (frontmatterTitle || stem)

  return resolved.trim() || stem
})

useSeoMeta({
  title: () => articleTitle.value || 'Loading...',
  ogTitle: () => articleTitle.value,
  description: () => article.value?.description
})

const tocLinks = computed(() => {
  const rawLinks = article.value?.body?.toc?.links || []
  const links = []
  const flatten = (items) => {
    items.forEach(i => {
      links.push(i)
      if (i.children) flatten(i.children)
    })
  }
  flatten(rawLinks)
  return links
})

const getTags = (art) => {
  const tags = art.tags || art.meta?.tags || []
  return Array.isArray(tags) ? tags : []
}

const scrollTo = (id) => {
  const el = document.getElementById(id)
  if (el) {
    window.scrollTo({
      top: el.offsetTop - 100,
      behavior: 'smooth'
    })
  }
}

const updateActiveHeading = () => {
  const headings = Array.from(document.querySelectorAll('h1, h2, h3'))
  const scrollPosition = window.scrollY + 150
  let currentId = ''

  for (const heading of headings) {
    if (heading.offsetTop <= scrollPosition) {
      if (heading.id) currentId = heading.id
    } else {
      break
    }
  }

  if (currentId && currentId !== activeId.value) {
    activeId.value = currentId
    nextTick(() => {
      const activeTocItem = document.getElementById(`toc-${activeId.value}`)
      if (activeTocItem) {
        indicatorOffset.value = activeTocItem.offsetTop
      }
    })
  }
}

onMounted(() => {
  window.addEventListener('scroll', updateActiveHeading)
  
  // 使用插件渲染 MathJax。插件内部已串行化，这里只需在内容挂载后触发一次。
  const { $renderMathJax } = useNuxtApp()
  if ($renderMathJax) {
    nextTick(() => {
      $renderMathJax()
    })
  }
  
  setTimeout(updateActiveHeading, 600)
  
  // 处理 GitHub Alert - 客户端转换
  nextTick(() => {
    const processAlerts = () => {
      const blockquotes = document.querySelectorAll('.article-body blockquote')
      
      blockquotes.forEach(bq => {
        // 跳过已处理的
        if (bq.classList.contains('markdown-alert')) return
        
        const firstP = bq.querySelector('p:first-child')
        if (!firstP) return
        
        const text = firstP.textContent?.trim() || ''
        
        // Alert 类型映射
        const alertMap = {
          '[!NOTE]': { type: 'note', icon: 'ℹ️', title: 'Note' },
          '[!TIP]': { type: 'tip', icon: '💡', title: 'Tip' },
          '[!IMPORTANT]': { type: 'important', icon: '❗', title: 'Important' },
          '[!WARNING]': { type: 'warning', icon: '⚠️', title: 'Warning' },
          '[!CAUTION]': { type: 'caution', icon: '🚨', title: 'Caution' }
        }
        
        for (const [marker, config] of Object.entries(alertMap)) {
          if (text.startsWith(marker)) {
            // 转换为 GitHub Alert 结构
            bq.classList.add('markdown-alert', `markdown-alert-${config.type}`)
            
            // 创建标题
            const title = document.createElement('p')
            title.className = 'markdown-alert-title'
            title.innerHTML = `${config.icon} ${config.title}`
            
            // 移除 marker 并保留内容
            const content = text.replace(marker, '').trim()
            firstP.textContent = content
            
            // 插入标题
            bq.insertBefore(title, firstP)
            
            break
          }
        }
      })
    }
    
    // 处理图片尺寸和对齐
    const processImages = () => {
      const images = document.querySelectorAll('.article-body img')
      if (images.length === 0) return

      images.forEach(img => {
        const alt = img.getAttribute('alt')?.trim() || img.alt?.trim()
        if (alt && /^\d+$/.test(alt)) {
          // 1. 强制设置宽度
          img.style.setProperty('width', alt + 'px', 'important')
          img.style.setProperty('max-width', '100%', 'important')
          img.style.setProperty('display', 'inline-block', 'important')
          img.style.setProperty('vertical-align', 'middle', 'important')
          img.setAttribute('alt', '')
          
          // 2. 向上处理容器对齐
          let parent = img.parentElement
          while (parent && !parent.classList.contains('article-body')) {
            parent.style.setProperty('text-align', 'left', 'important')
            
            // 如果段落内容基本只有图片（或者是我们要隐藏的数字），则允许行内排列
            if (parent.tagName === 'P' || parent.tagName === 'DIV') {
              const text = parent.textContent.trim()
              if (text === '' || text === alt) {
                parent.style.setProperty('display', 'inline-block', 'important')
                parent.style.setProperty('vertical-align', 'middle', 'important')
                parent.style.setProperty('margin-right', '1rem', 'important')
              } else {
                parent.style.setProperty('display', 'block', 'important')
              }
            }
            parent = parent.parentElement
          }
          
          // 3. 递归查找并隐藏数字标题
          const hideNumeric = (el) => {
            if (!el) return false
            if (el.textContent.trim() === alt) {
              el.style.setProperty('display', 'none', 'important')
              return true
            }
            return false
          }

          // 检查同级元素
          let nextSib = img.nextElementSibling
          while (nextSib) {
            if (hideNumeric(nextSib)) break
            nextSib = nextSib.nextElementSibling
          }

          // 检查父级的同级元素
          let p = img.parentElement
          while (p && !p.classList.contains('article-body')) {
            let nextP = p.nextElementSibling
            if (hideNumeric(nextP)) break
            p = p.parentElement
          }
        }
      })
    }

    // 立即处理
    processAlerts()
    processImages()
    
    // 启动一个短期定时器，确保动态内容也被处理
    const timer = setInterval(processImages, 300)
    setTimeout(() => clearInterval(timer), 8000)
    
    // 监听内容变化
    const observer = new MutationObserver(() => {
      processAlerts()
      processImages()
    })
    const articleBody = document.querySelector('.article-body')
    if (articleBody) {
      observer.observe(articleBody, { childList: true, subtree: true })
    }
  })
})

onUnmounted(() => {
  window.removeEventListener('scroll', updateActiveHeading)
})
</script>

<style scoped>
/* === Page Entrance === */
.article-header {
  animation: article-enter 0.6s cubic-bezier(0.165, 0.84, 0.44, 1) 0.1s both;
}

.article-body {
  animation: article-enter 0.6s cubic-bezier(0.165, 0.84, 0.44, 1) 0.2s both;
}

@keyframes article-enter {
  from {
    opacity: 0;
    transform: translateY(16px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.blog-layout {
  min-height: 100vh;
  background: var(--bg-primary);
  color: var(--text-primary);
  position: relative;
}



/* === 布局 === */
.page-container {
  padding: var(--space-3xl) var(--space-lg);
  position: relative;
  z-index: 2;
}

.page-container.has-sidebar {
  display: grid;
  grid-template-columns: 260px 1fr;
  gap: var(--space-3xl);
  align-items: start;
}

/* === 侧边栏 === */
.sidebar {
  position: sticky;
  top: calc(70px + var(--space-lg));
  height: fit-content;
  max-height: calc(100vh - 70px - var(--space-2xl));
  overflow-y: auto;
  background: transparent;
  scrollbar-width: none; /* Firefox */
  -ms-overflow-style: none; /* IE/Edge */
}

.sidebar::-webkit-scrollbar {
  display: none; /* Chrome/Safari */
}

.toc-wrapper {
  padding: var(--space-lg);
  position: relative;
  overflow: hidden;
  background: linear-gradient(180deg,
    rgba(255, 255, 255, 0.08),
    rgba(255, 255, 255, 0.03));
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-xl),
              inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

.toc-wrapper::before {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(
    circle at top right,
    rgba(180, 151, 215, 0.06) 0%,
    rgba(194, 169, 228, 0.03) 35%,
    transparent 65%
  );
  border-radius: var(--radius-xl);
  pointer-events: none;
  z-index: 0;
}

:root.dark .toc-wrapper {
  background: linear-gradient(180deg,
    rgba(30, 22, 45, 0.35),
    rgba(30, 22, 45, 0.18));
  box-shadow: var(--shadow-xl),
              inset 0 1px 1px rgba(255, 255, 255, 0.08);
}

.toc-header {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  margin-bottom: var(--space-md);
  padding-bottom: var(--space-sm);
  border-bottom: 1px solid var(--border-light);
}

.toc-icon {
  color: var(--primary);
  font-size: var(--text-lg);
}

.toc-title {
  font-family: var(--font-display);
  font-size: var(--text-xs);
  text-transform: uppercase;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--text-secondary);
}

.toc {
  position: relative;
}

.active-indicator {
  position: absolute;
  left: 0;
  width: 3px;
  height: 24px;
  background: linear-gradient(180deg, #b497d7, #9163c0);
  box-shadow: 0 0 12px rgba(180, 151, 215, 0.6);
  transition: transform var(--duration-normal) var(--ease-out);
  border-radius: var(--radius-sm);
}

.toc-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.toc-link {
  display: block;
  padding: var(--space-xs) var(--space-sm);
  padding-left: var(--space-md);
  color: var(--text-secondary);
  text-decoration: none;
  font-size: var(--text-sm);
  line-height: 1.5;
  transition: all var(--duration-fast);
  border-radius: var(--radius-sm);
}

.toc-link:hover {
  color: var(--text-primary);
  background: var(--bg-secondary);
}

.toc-list li.active .toc-link {
  color: var(--primary);
  font-weight: 600;
  text-shadow: 0 0 8px rgba(180, 151, 215, 0.3);
}

/* === 主内容 === */
.main-content {
  min-width: 0;
  padding: var(--space-2xl);
  background: linear-gradient(180deg,
    rgba(255, 255, 255, 0.06),
    rgba(255, 255, 255, 0.02));
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-lg),
              inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

:root.dark .main-content {
  background: linear-gradient(180deg,
    rgba(30, 22, 45, 0.25),
    rgba(30, 22, 45, 0.12));
  box-shadow: var(--shadow-lg),
              inset 0 1px 1px rgba(255, 255, 255, 0.06);
}

.main-content.no-sidebar {
  max-width: 800px;
  margin: 0 auto;
}

/* === 文章头部 === */
.article-header {
  margin-bottom: var(--space-3xl);
}

.header-meta {
  margin-bottom: var(--space-lg);
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  text-decoration: none;
  color: var(--text-secondary);
  font-size: var(--text-sm);
  font-weight: 600;
  transition: all var(--duration-fast);
  padding: var(--space-xs) var(--space-sm);
  border-radius: var(--radius-sm);
}

.back-link:hover {
  color: var(--primary);
  background: var(--bg-secondary);
}

.article-title {
  font-family: var(--font-display);
  /* 恢复原版：文件名即标题，字号 5xl + 800，保持大标题的视觉分量。 */
  font-size: var(--text-5xl);
  line-height: 1.1;
  margin-bottom: var(--space-lg);
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--text-primary);
  position: relative;
}

.article-title::after {
  content: '';
  position: absolute;
  bottom: -8px;
  left: 0;
  width: min(320px, 60%);
  height: 3px;
  background: linear-gradient(90deg, 
    #b497d7 0%,
    #c2a9e4 40%,
    transparent 100%
  );
  border-radius: var(--radius-sm);
  /* 原来 16px 的光晕太重，标题下方像在发光；收小到几乎只是描边 */
  box-shadow: 0 0 6px rgba(180, 151, 215, 0.3);
}

.article-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: var(--space-md);
}

.article-date {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0.1rem 0 0;
  color: var(--text-secondary);
  font-size: 0.875rem;
  line-height: 1.5;
}

.article-date :deep(svg) {
  width: 1rem;
  height: 1rem;
  color: var(--primary);
}

/* 与列表页卡片的 .tag-chip 保持一致：小圆角、紧凑内边距，不再是又大又圆的胶囊 */
.tag-chip {
  display: inline-block;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--primary);
  background: linear-gradient(135deg,
    rgba(180, 151, 215, 0.1),
    rgba(194, 169, 228, 0.15)
  );
  border: 1px solid var(--border-light);
  padding: 0.3rem 0.75rem;
  border-radius: 0.5rem;
  line-height: 1.2;
  text-decoration: none;
  transition: all 0.3s;
}

.tag-chip:hover {
  background: var(--primary);
  color: white;
  box-shadow: 0 4px 12px rgba(180, 151, 215, 0.4);
  transform: translateY(-2px);
}

/* === 文章内容 === */
.article-body {
  font-size: var(--text-lg);
  line-height: 1.8;
  color: var(--text-primary);
}

/* 各级标题：字号交给下面唯一的阶梯表，颜色统一 --text-primary。
   不再叠 Nuxt UI prose 的 text-* 工具类 —— 之前两套字号来源打架，
   就是"标题大小混乱"的根源。 */
.article-body :deep(h1),
.article-body :deep(h2),
.article-body :deep(h3),
.article-body :deep(h4),
.article-body :deep(h5),
.article-body :deep(h6) {
  font-family: var(--font-display);
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.02em;
  line-height: 1.35;
  scroll-margin-top: 100px;
}

/* 头部已经渲染了文章标题，正文里 md 自带的第一个 # 标题不要再显示一次。
   Nuxt Content 把正文包在 <div data-content-id> 里，所以 targeting 该容器的首个 h1。
   （正文大标题已从 md 里移除，这条只兜底历史内容。） */
.article-body :deep([data-content-id] > h1:first-child) {
  display: none;
}

/* 清爽的标题阶梯（正文 1.125rem）：h2 1.5rem → h3 1.25rem → h4 1.125rem 加粗 */
.article-body :deep(h1) {
  /* 兜底历史文章：正文里还留着 # 标题时，最多按 h2 显示，不能再抢页头 */
  font-size: var(--text-2xl);
  margin-top: var(--space-2xl);
  margin-bottom: var(--space-md);
}

.article-body :deep(h2) {
  font-size: var(--text-2xl);
  margin-top: var(--space-2xl);
  margin-bottom: var(--space-md);
}

.article-body :deep(h3) {
  font-size: var(--text-xl);
  margin-top: var(--space-xl);
  margin-bottom: var(--space-sm);
}

.article-body :deep(h4),
.article-body :deep(h5),
.article-body :deep(h6) {
  font-size: var(--text-lg);
  margin-top: var(--space-lg);
  margin-bottom: var(--space-sm);
}

.article-body :deep(p) {
  margin-bottom: var(--space-lg);
  color: var(--text-secondary);
}

/* 强调只加粗、不换色。Nuxt UI 的 prose 把 strong 涂成 --ui-primary（默认绿），
   在紫色主题里非常突兀 —— 强调靠字重表达就够了。 */
.article-body :deep(strong),
.article-body :deep(b) {
  color: var(--text-primary);
  font-weight: 700;
}

.article-body :deep(a) {
  color: var(--link);
  text-decoration: none;
  border-bottom: 1px solid transparent;
  transition: all var(--duration-fast);
  position: relative;
  background: linear-gradient(
    to right,
    var(--primary-glow),
    var(--primary-glow)
  );
  background-size: 0% 100%;
  background-repeat: no-repeat;
  background-position: left bottom;
}

.article-body :deep(a:hover) {
  border-bottom-color: var(--link);
  background-size: 100% 100%;
  color: var(--link-hover);
}

/* Nuxt UI 会给 h2/h3/h4 的文字包一层锚点 <a href="#...">，
   不覆盖的话标题会继承链接色和链接的悬停效果（高亮底 + 变色），
   而不是标题自己该有的颜色。 */
.article-body :deep(h1 a),
.article-body :deep(h2 a),
.article-body :deep(h3 a),
.article-body :deep(h4 a) {
  color: inherit;
  background: none;
  border-bottom: none;
}

.article-body :deep(blockquote) {
  border-left: 3px solid var(--primary);
  /* 原来叠了 4 段渐变 + 双层投影 + 整段斜体；改成平底 + 左竖线，
     斜体在中文长引用里可读性差，投影也和其它卡片的层次重复 */
  background: var(--bg-secondary);
  padding: var(--space-lg) var(--space-xl);
  border-radius: 0 var(--radius-md) var(--radius-md) 0;
  margin: var(--space-xl) 0;
  color: var(--text-secondary);
  position: relative;
  overflow: hidden;
}

.article-body :deep(blockquote)::before {
  content: '"';
  position: absolute;
  top: -10px;
  left: 20px;
  font-size: 80px;
  color: var(--primary);
  opacity: 0.08;
  font-family: Georgia, serif;
  line-height: 1;
}

.article-body :deep(code:not(pre code)) {
  font-family: var(--font-mono);
  font-size: 0.84em;
  font-weight: 500;
  color: var(--inline-code-text);
  background: var(--inline-code-bg);
  padding: 0.12em 0.38em;
  border: 0;
  border-radius: 0.35em;
  box-shadow: none;
}

/* 代码块样式统一由 app/components/content/ProsePre.vue 负责。
   这里只兜底 markdown 里直接书写的原生 <pre>，避免两处重复定义后互相用 !important 压制 */
.article-body :deep(pre:not(.vf-code)) {
  background: var(--code-bg);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  padding: var(--space-lg);
  margin: var(--space-xl) 0;
  overflow-x: auto;
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  line-height: 1.7;
  white-space: pre; /* 保留换行和空格 */
  position: relative;
}

.article-body :deep(pre:not(.vf-code) code) {
  background: transparent;
  padding: 0;
  border: none;
  font-size: inherit;
  font-weight: normal;
  display: block;
  color: var(--code-text);
  white-space: pre;
  overflow-wrap: normal;
  word-break: normal;
}

.article-body :deep(ul),
.article-body :deep(ol) {
  margin: var(--space-lg) 0;
  padding-left: var(--space-xl);
  list-style-position: outside;
}

.article-body :deep(ul) {
  list-style-type: disc;
}

.article-body :deep(ol) {
  list-style-type: decimal;
}

.article-body :deep(li) {
  margin-bottom: var(--space-sm);
  padding-left: var(--space-xs);
}

.article-body :deep(ul ul) {
  list-style-type: circle;
  margin-top: var(--space-xs);
}

.article-body :deep(ul ul ul) {
  list-style-type: square;
}

.article-body :deep(img) {
  max-width: 100%;
  height: auto;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md),
              0 0 30px var(--primary-glow);
  margin: 0.5rem 0;
  display: inline-block;
  border: 1px solid var(--border-light);
  transition: all var(--duration-normal);
  vertical-align: middle;
}

.article-body :deep(img:hover) {
  transform: scale(1.02);
  box-shadow: var(--shadow-lg),
              0 0 50px var(--primary-glow);
}

/* 优化图片下方的文字（如标题/描述）间距 */
.article-body :deep(p:has(img)),
.article-body :deep(li:has(img)),
.article-body :deep(div:has(img)) {
  margin-bottom: 0.25rem;
  text-align: left !important;
}

.article-body :deep(p:has(img) + p) {
  margin-top: 0;
  font-size: 0.9em;
  color: var(--text-secondary);
  text-align: left !important; 
}

.article-body :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin: var(--space-xl) 0;
  font-size: var(--text-base);
}

.article-body :deep(th),
.article-body :deep(td) {
  padding: var(--space-sm) var(--space-md);
  border: 1px solid var(--border-light);
  text-align: left;
}

.article-body :deep(th) {
  background: var(--bg-secondary);
  font-weight: 600;
  color: var(--text-primary);
}

/* GitHub Alert 样式 */
.article-body :deep(.markdown-alert) {
  padding: 0.75rem 1rem;
  margin: 1.5rem 0;
  border-left: 0.25rem solid;
  border-radius: 0.375rem;
  background: var(--bg-secondary);
}

.article-body :deep(.markdown-alert-title) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 600;
  margin-bottom: 0.5rem;
}

.article-body :deep(.markdown-alert-note) {
  border-left-color: #0969da;
  background: rgba(9, 105, 218, 0.05);
}

.article-body :deep(.markdown-alert-note .markdown-alert-title) {
  color: #0969da;
}

.article-body :deep(.markdown-alert-tip) {
  border-left-color: #1a7f37;
  background: rgba(26, 127, 55, 0.05);
}

.article-body :deep(.markdown-alert-tip .markdown-alert-title) {
  color: #1a7f37;
}

.article-body :deep(.markdown-alert-important) {
  border-left-color: #8250df;
  background: rgba(130, 80, 223, 0.05);
}

.article-body :deep(.markdown-alert-important .markdown-alert-title) {
  color: #8250df;
}

.article-body :deep(.markdown-alert-warning) {
  border-left-color: #d97706;
  background: rgba(217, 119, 6, 0.05);
}

.article-body :deep(.markdown-alert-warning .markdown-alert-title) {
  color: #d97706;
}

.article-body :deep(.markdown-alert-caution) {
  border-left-color: #cf222e;
  background: rgba(207, 34, 46, 0.05);
}

.article-body :deep(.markdown-alert-caution .markdown-alert-title) {
  color: #cf222e;
}

/* 暗色模式 */
:root.dark .article-body :deep(.markdown-alert-note) {
  border-left-color: #539bf5;
  background: rgba(83, 155, 245, 0.1);
}

:root.dark .article-body :deep(.markdown-alert-note .markdown-alert-title) {
  color: #539bf5;
}

:root.dark .article-body :deep(.markdown-alert-tip) {
  border-left-color: #3fb950;
  background: rgba(63, 185, 80, 0.1);
}

:root.dark .article-body :deep(.markdown-alert-tip .markdown-alert-title) {
  color: #3fb950;
}

:root.dark .article-body :deep(.markdown-alert-important) {
  border-left-color: #a371f7;
  background: rgba(163, 113, 247, 0.1);
}

:root.dark .article-body :deep(.markdown-alert-important .markdown-alert-title) {
  color: #a371f7;
}

:root.dark .article-body :deep(.markdown-alert-warning) {
  border-left-color: #f59e0b;
  background: rgba(245, 158, 11, 0.1);
}

:root.dark .article-body :deep(.markdown-alert-warning .markdown-alert-title) {
  color: #f59e0b;
}

:root.dark .article-body :deep(.markdown-alert-caution) {
  border-left-color: #f85149;
  background: rgba(248, 81, 73, 0.1);
}

:root.dark .article-body :deep(.markdown-alert-caution .markdown-alert-title) {
  color: #f85149;
}

/* === 404 页面 === */
.not-found {
  text-align: center;
  padding: var(--space-3xl) 0;
}

.empty-icon-wrapper {
  width: 100px;
  height: 100px;
  background: var(--bg-secondary);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto var(--space-xl);
}

.empty-icon {
  font-size: 3rem;
  opacity: 0.3;
}

.not-found h1 {
  font-family: var(--font-display);
  font-size: var(--text-4xl);
  margin-bottom: var(--space-md);
}

.not-found p {
  color: var(--text-secondary);
  margin-bottom: var(--space-xl);
}

/* === 响应式设计 === */
.mobile-toc {
  display: none;
}

@media (max-width: 1024px) {
  .page-container.has-sidebar {
    grid-template-columns: 1fr;
    gap: var(--space-xl);
  }

  .article-title {
    font-size: var(--text-4xl);
  }

  .sidebar {
    position: relative;
    top: 0;
    max-height: none;
    order: 2;
  }
  
  .main-content {
    order: 1;
  }
}

@media (max-width: 768px) {
  .nav {
    display: none;
  }
  
  .mobile-menu-btn {
    display: flex;
  }
  
  .page-container {
    padding: var(--space-2xl) var(--space-md);
  }
  
  .article-title {
    font-size: var(--text-3xl);
    overflow-wrap: anywhere;
  }
  
  .article-body {
    font-size: var(--text-base);
  }
  
  .sidebar {
    display: none;
  }

  .main-content {
    padding: var(--space-lg);
  }

  .mobile-toc {
    display: block;
    margin: 1rem 0 1.5rem;
    border: 1px solid var(--border-light);
    border-radius: var(--radius-lg);
    background: var(--glass-bg);
    backdrop-filter: blur(16px) saturate(150%);
    -webkit-backdrop-filter: blur(16px) saturate(150%);
  }

  .mobile-toc summary {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.85rem 1rem;
    color: var(--text-primary);
    font-weight: 650;
    cursor: pointer;
    list-style: none;
  }

  .mobile-toc summary::-webkit-details-marker {
    display: none;
  }

  .mobile-toc summary::after {
    content: '+';
    margin-left: auto;
    color: var(--primary);
    font-size: 1.25rem;
  }

  .mobile-toc[open] summary::after {
    content: '−';
  }

  .mobile-toc ul {
    display: grid;
    gap: 0.35rem;
    margin: 0;
    padding: 0 1rem 1rem;
    list-style: none;
  }

  .mobile-toc a {
    display: block;
    padding: 0.35rem 0.5rem;
    color: var(--text-secondary);
    overflow-wrap: anywhere;
  }

  .mobile-toc a:hover {
    color: var(--primary);
  }
}

:root.dark .article-body :deep(p) {
  color: var(--text-secondary);
}

@media (max-width: 640px) {
  .header {
    height: 60px;
  }

  .article-title {
    font-size: var(--text-2xl);
  }
  
  .logo {
    font-size: var(--text-lg);
  }
  
  .page-container {
    padding: var(--space-xl) var(--space-sm);
  }
  
  .article-body :deep(blockquote) {
    padding: var(--space-md) var(--space-lg);
  }
  
  .article-body :deep(pre) {
    font-size: var(--text-xs);
    padding: var(--space-md);
  }
}
</style>
