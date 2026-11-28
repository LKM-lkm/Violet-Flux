<template>
  <div class="violet-flux-layout">
    <!-- Premium Environment: Dynamic Ambient Lights & Masked Grid -->
    <div class="ambient-background">
      <div class="ambient-orb orb-1"></div>
      <div class="ambient-orb orb-2"></div>
      <div class="ambient-orb orb-3"></div>
      <div class="noise-overlay"></div>
    </div>

    <!-- Global Header -->
    <header class="header">
      <div class="container header-container">
        <NuxtLink to="/" class="logo-link">
          <h1 class="logo">Violet Flux</h1>
        </NuxtLink>
        <button
          class="mobile-menu-btn"
          type="button"
          aria-controls="site-navigation"
          :aria-expanded="mobileNavOpen"
          :aria-label="mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'"
          @click="mobileNavOpen = !mobileNavOpen"
        >
          <Icon :name="mobileNavOpen ? 'lucide:x' : 'lucide:menu'" />
        </button>
        <nav class="desktop-nav">
          <NuxtLink to="/" class="nav-link" @click="mobileNavOpen = false">Home</NuxtLink>
          <NuxtLink to="/blog" class="nav-link" @click="mobileNavOpen = false">Blog</NuxtLink>
          <NuxtLink to="/about" class="nav-link" @click="mobileNavOpen = false">About</NuxtLink>
          <div class="nav-divider"></div>
          <button @click="toggleDark()" class="theme-toggle">
            <Icon :name="isDark ? 'lucide:sun' : 'lucide:moon'" />
          </button>
        </nav>
      </div>
    </header>

    <Teleport to="body">
      <LiquidGlass
        as="nav"
        id="site-navigation"
        class="mobile-nav"
        :class="{ 'is-open': mobileNavOpen }"
        aria-label="Site navigation"
        preset="menu"
      >
        <NuxtLink to="/" class="nav-link" @click="mobileNavOpen = false">Home</NuxtLink>
        <NuxtLink to="/blog" class="nav-link" @click="mobileNavOpen = false">Blog</NuxtLink>
        <NuxtLink to="/about" class="nav-link" @click="mobileNavOpen = false">About</NuxtLink>
        <div class="nav-divider"></div>
        <button @click="toggleDark()" class="theme-toggle">
          <Icon :name="isDark ? 'lucide:sun' : 'lucide:moon'" />
        </button>
      </LiquidGlass>
    </Teleport>

    <!-- Page Content Slot -->
    <div class="page-wrapper">
      <!-- 内容区域的网格背景 -->
      <div class="content-grid"></div>
      <slot />
    </div>

    <!-- Global Footer -->
    <footer class="footer">
      <div class="container footer-container">
        <div class="footer-left">
          <p>&copy; {{ currentYear }} Violet Flux. Engineered for elegance.</p>
        </div>
        <div class="footer-right">
          <div class="signature-tag">
            <Icon name="lucide:fingerprint" class="signature-icon" />
            <span>Designed by Likem</span>
          </div>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { isDark, toggleDark } from '~/composables/useTheme'
const mobileNavOpen = ref(false)
const route = useRoute()
const currentYear = new Date().getFullYear();

watch(() => route.path, () => {
  mobileNavOpen.value = false
})
</script>

<style scoped>
/* =========================================
   Base Layout
   ========================================= */
.violet-flux-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  position: relative;
  background: var(--bg-primary);
  color: var(--text-primary);
}

.page-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  position: relative;
  z-index: 1;
}

/* =========================================
   内容区域网格 - 跟随内容滚动
   ========================================= */
.content-grid {
  position: absolute;
  inset: 0;
  background-image: 
    linear-gradient(rgba(180, 151, 215, 0.22) 1px, transparent 1px),
    linear-gradient(90deg, rgba(180, 151, 215, 0.22) 1px, transparent 1px),
    radial-gradient(circle 1px at center, rgba(180, 151, 215, 0.35) 0%, transparent 100%);
  background-size: 50px 50px, 50px 50px, 50px 50px;
  pointer-events: none;
  z-index: 0;
  animation: grid-breathe 8s ease-in-out infinite;
  mask-image: 
    radial-gradient(ellipse 70% 50% at center, black 15%, rgba(0,0,0,0.85) 40%, transparent 75%),
    linear-gradient(to bottom, transparent 0%, black 8%, black 92%, transparent 100%);
  -webkit-mask-image: 
    radial-gradient(ellipse 70% 50% at center, black 15%, rgba(0,0,0,0.85) 40%, transparent 75%),
    linear-gradient(to bottom, transparent 0%, black 8%, black 92%, transparent 100%);
  mask-composite: intersect;
  -webkit-mask-composite: source-in;
}

@keyframes grid-breathe {
  0%, 100% { opacity: 0.8; }
  50% { opacity: 1; }
}

/* 暗色主题下网格更柔和 */
html.dark .content-grid, [data-theme='dark'] .content-grid {
  background-image: 
    linear-gradient(rgba(180, 151, 215, 0.12) 1px, transparent 1px),
    linear-gradient(90deg, rgba(180, 151, 215, 0.12) 1px, transparent 1px),
    radial-gradient(circle 1px at center, rgba(180, 151, 215, 0.2) 0%, transparent 100%);
}

.container {
  max-width: 1400px;
  margin: 0 auto;
  padding: 0 2rem;
  width: 100%;
}

/* =========================================
   Premium Ambient Background
   ========================================= */
.ambient-background {
  position: fixed;
  inset: 0;
  overflow: hidden;
  z-index: 0;
  pointer-events: none;
  background-color: var(--bg-primary);
  /* 注意：不能在此元素上使用 transform/will-change/filter，
     否则会创建独立合成层，导致子元素的 backdrop-filter 无法采样到背景 */
}

.ambient-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(120px);
  opacity: 0.35;
  animation: orb-float 20s infinite alternate ease-in-out;
}

html.dark .ambient-orb, [data-theme='dark'] .ambient-orb {
  opacity: 0.25;
}

.orb-1 {
  width: 800px;
  height: 800px;
  background: radial-gradient(circle, #b497d7 0%, transparent 60%);
  top: -200px;
  left: -200px;
}

.orb-2 {
  width: 600px;
  height: 600px;
  background: radial-gradient(circle, #7a4ba3 0%, transparent 60%);
  bottom: -100px;
  right: -100px;
  animation-delay: -5s;
  animation-duration: 25s;
}

.orb-3 {
  width: 700px;
  height: 700px;
  background: radial-gradient(circle, #9163c0 0%, transparent 60%);
  top: 40%;
  left: 60%;
  transform: translate(-50%, -50%);
  animation-delay: -10s;
  animation-duration: 30s;
}

@keyframes orb-float {
  0% { transform: translate(0, 0) scale(1); }
  50% { transform: translate(60px, 80px) scale(1.1); }
  100% { transform: translate(-40px, -40px) scale(0.9); }
}

.noise-overlay {
  position: absolute;
  inset: 0;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E");
  opacity: 0.04;
  mix-blend-mode: overlay;
  pointer-events: none;
}

/* =========================================
   Header Navbar
   ========================================= */
.header {
  height: 80px;
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--border-light);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  z-index: 999;
  flex-shrink: 0;
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
}

.header-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
}

.logo-link {
  text-decoration: none;
  color: inherit;
  transition: opacity 0.2s ease;
}

.logo-link:hover {
  opacity: 0.7;
}

.logo { font-family: var(--font-display); font-size: 1.5rem; font-weight: 800; color: inherit; letter-spacing: normal; margin: 0; }
.desktop-nav { display: flex; gap: 0.5rem; align-items: center; }

.mobile-menu-btn {
  display: none;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-primary);
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.nav-link {
  position: relative;
  color: var(--text-secondary);
  text-decoration: none;
  font-size: 0.9375rem;
  font-weight: 500;
  padding: 0.5rem 1rem;
  border-radius: 0.625rem;
  transition: color 0.25s ease, background 0.25s ease;
}

.nav-link:hover {
  color: var(--text-primary);
  background: rgba(180, 151, 215, 0.06);
}

.nav-link.router-link-active {
  color: var(--primary);
  font-weight: 600;
}

.nav-link.router-link-active::after {
  content: '';
  position: absolute;
  bottom: 2px;
  left: 50%;
  transform: translateX(-50%);
  width: 20px;
  height: 2px;
  background: var(--primary);
  border-radius: 1px;
  box-shadow: 0 0 8px var(--primary-glow);
  animation: indicator-in 0.3s cubic-bezier(0.165, 0.84, 0.44, 1);
}

@keyframes indicator-in {
  from { width: 0; opacity: 0; }
  to { width: 20px; opacity: 1; }
}

.nav-divider {
  width: 1px;
  height: 20px;
  background: var(--border-light);
  margin: 0 0.5rem;
}

.theme-toggle {
  background: var(--bg-secondary);
  border: 1px solid var(--border-light);
  width: 36px;
  height: 36px;
  border-radius: 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-primary);
  outline: none;
  transition: all 0.25s ease;
}

.theme-toggle:hover {
  background: rgba(180, 151, 215, 0.1);
  border-color: var(--border-medium);
  transform: scale(1.05);
}

/* =========================================
   Footer
   ========================================= */
.footer {
  padding: 3rem 0;
  border-top: 1px solid rgba(180, 151, 215, 0.1);
  position: relative;
  z-index: 1;
  background: transparent;
  flex-shrink: 0;
}

.footer-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: var(--text-muted);
  font-size: 0.95rem;
}

.signature-tag {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 1rem;
  background: rgba(180, 151, 215, 0.05);
  border-radius: 9999px;
  border: 1px solid rgba(180, 151, 215, 0.1);
}

.signature-icon {
  color: var(--primary);
  font-size: 1.1rem;
}

/* 桌面端不渲染。之前没有这条基础规则：1280 宽时 .mobile-nav 会作为普通 block
   出现在页面最底部，而且 LiquidGlass 会先按 1280x82 烘一遍滤镜，等切到窄屏
   再按 200x240 重烘一次 —— 既多一段无用渲染，也让"桌面模拟手机"这一幕
   显得折射失灵。 */
.mobile-nav {
  display: none;
}

@media (max-width: 768px) {
  .header {
    height: 64px;
  }
  .header-container {
    padding-inline: 1rem;
  }

  .mobile-menu-btn {
    display: inline-flex;
  }

  .desktop-nav {
    display: none;
  }

  .mobile-nav {
    display: flex;
    position: fixed;
    top: 72px;
    right: 1rem;
    z-index: 2000;
    min-width: 200px;
    max-width: calc(100vw - 2rem);
    padding: 0.75rem;
    flex-direction: column;
    align-items: stretch;
    gap: 0.25rem;
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-lg);
    /* 只做 material dressing：淡紫底色 + 镜面高光 + 细描边。
       不要手写 backdrop-filter —— LiquidGlass 组件会注入 url(#...) SVG 折射滤镜，
       手写的 blur() 会把折射盖掉，退回旧毛玻璃。 */
    background: linear-gradient(180deg,
      rgba(180, 151, 215, 0.10) 0%,
      rgba(160, 130, 200, 0.16) 100%);
    box-shadow: var(--shadow-xl),
      inset 0 1px 0 rgba(255, 255, 255, 0.28),
      inset 0 0 0 1px rgba(255, 255, 255, 0.16);
    visibility: hidden;
    opacity: 0;
    pointer-events: none;
    transform: translateY(-0.35rem);
    transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s;
  }

  .mobile-nav.is-open {
    visibility: visible;
    opacity: 1;
    pointer-events: auto;
    transform: translateY(0);
  }

  .mobile-nav > * {
    position: relative;
    z-index: 1;
  }

  .mobile-nav .nav-link {
    padding: 0.75rem 1rem;
  }

  .mobile-nav .nav-link.router-link-active::after {
    display: none;
  }

  .mobile-nav .nav-divider {
    width: 100%;
    height: 1px;
    margin: 0.35rem 0;
  }

  .mobile-nav .theme-toggle {
    width: 100%;
    height: 42px;
  }

  :root.dark .mobile-nav,
  [data-theme='dark'] .mobile-nav {
    background: linear-gradient(180deg,
      rgba(168, 144, 192, 0.12) 0%,
      rgba(120, 90, 160, 0.20) 100%);
    box-shadow: var(--shadow-xl),
      inset 0 1px 0 rgba(255, 255, 255, 0.10),
      inset 0 0 0 1px rgba(255, 255, 255, 0.06);
  }

  .footer-container {
    flex-direction: column;
    gap: 1.5rem;
    text-align: center;
  }

  .footer {
    padding: 2rem 0;
  }
}

</style>
