export default defineAppConfig({
  ui: {
    colors: {
      // 项目主色是紫色（--primary: #9163c0 一族）。不配置的话 Nuxt UI 的
      // --ui-primary 落在默认绿色上，prose 标题锚点、行内 code hover 等
      // text-primary 工具类全都会闪绿色，和紫色调主题打架。
      primary: 'violet',
      neutral: 'slate'
    }
  }
})
