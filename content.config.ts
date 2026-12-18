import { defineContentConfig, defineCollection, z } from '@nuxt/content'

export default defineContentConfig({
  collections: {
    content: defineCollection({
      type: 'page',
      // JSON 数据文件（software.json、friends.json）由 useContentJson 直接读取，
      // 不作为 Nuxt Content 页面索引，避免被 schema 校验或生成多余路由
      source: {
        include: '**',
        exclude: ['**/*.json'],
      },
      schema: z.object({
        id: z.string(),
        collection: z.string(),
        title: z.string(),
        author: z.string().optional(),
        dynasty: z.string().optional(),
        date: z.string().optional(),
        tags: z.array(z.string()).optional(),
      }),
    }),
  },
})
