/**
 * 墨斗面板 · Host 侧
 *
 * 1) AI 通道：POST /plugin/modou/ai { prompt } -> { text }
 *    走 ctx.llm 直接请求模型，不创建会话、不写对话。
 *
 * 2) 创作模式草稿文件：
 *    POST   /plugin/modou/draft { cwd, novelId, chapterId, content } -> { path }
 *    GET    /plugin/modou/draft?cwd=&novelId=&chapterId=            -> { path, content, exists }
 *    DELETE /plugin/modou/draft?cwd=&novelId=&chapterId=            -> { ok }
 *
 *    草稿落在 <cwd>/.modou-drafts/<novelId>-<chapterId>.md，
 *    Agent 用自带的文件工具直接改这个文件；插件只负责编辑器与保存。
 */

import { promises as fs } from 'node:fs'
import path from 'node:path'

const MAX_BODY_BYTES = 4 * 1024 * 1024
const MAX_PROMPT_CHARS = 20000
const DRAFT_DIR = '.modou-drafts'

export const inject = ['llm', 'webServer']

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('请求体过大'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  })
  res.end(body)
}

function safeFileName(value) {
  const name = String(value || '').replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim()
  return name.slice(0, 120)
}

function draftPath(cwd, file) {
  if (!cwd || !path.isAbsolute(String(cwd))) throw new Error('缺少有效的 cwd')
  const name = safeFileName(file)
  if (!name || /[\\/]/.test(name) || name.indexOf('..') >= 0) throw new Error('非法文件名')
  if (!/\.md$/i.test(name)) throw new Error('草稿文件必须是 .md')
  return path.join(String(cwd), DRAFT_DIR, name)
}

function queryOf(req) {
  const url = new URL(req.url, 'http://127.0.0.1')
  return {
    cwd: url.searchParams.get('cwd') || '',
    file: url.searchParams.get('file') || ''
  }
}

/** 用部署的默认模型（agentDefaultModel），没有就报错 */
function currentModel(ctx) {
  const config = ctx.get('agentDefaultModel')
  if (!config || typeof config.currentSelection !== 'function') {
    throw new Error('没有找到默认模型配置')
  }
  const selection = config.currentSelection()
  if (!selection || !selection.provider || !selection.model) {
    throw new Error('默认模型配置为空')
  }
  return selection
}

// ---------------------------------------------------------------- 墨斗工具桥

const BRIDGE = {
  base: '',
  key: '',
  disposers: []
}

/** 书 + 角色的短缓存：同一章反复聊时少打几次墨斗 */
const CACHE = new Map()
const CACHE_TTL_MS = 60 * 1000
const CACHE_MAX = 40

async function cachedCall(name, args, key) {
  const hit = CACHE.get(key)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.text
  const text = await mcpToolCall(BRIDGE.base, BRIDGE.key, name, args)
  CACHE.set(key, { at: Date.now(), text: text })
  if (CACHE.size > CACHE_MAX) {
    const oldest = [...CACHE.entries()].sort((a, b) => a[1].at - b[1].at)[0]
    if (oldest) CACHE.delete(oldest[0])
  }
  return text
}

function clearCache() {
  CACHE.clear()
}

/** 插件自己的只读工具：让 DSH 的 Agent 能直接读墨斗 */
const BRIDGE_TOOLS = [
  {
    name: 'modou_get_book_context',
    description:
      '一次读取创作所需的全部背景：作品信息、角色设定，以及指定章节的正文。参数 novel_id，chapter_id 可选。优先用这个工具。',
    parameters: {
      type: 'object',
      properties: {
        novel_id: { type: 'string', description: '作品 ID' },
        chapter_id: { type: 'string', description: '章节 ID（可选；传了会一并返回本章正文）' }
      },
      required: ['novel_id'],
      additionalProperties: false
    },
    async execute(args) {
      const novelId = String(args.novel_id || '')
      if (!novelId) throw new Error('缺少 novel_id')
      const [novel, characters] = await Promise.all([
        cachedCall('get_novel', { novel_id: novelId }, 'novel:' + novelId),
        cachedCall('get_novel_characters', { novel_id: novelId }, 'chars:' + novelId)
      ])
      let chapter = ''
      if (args.chapter_id) {
        chapter = await mcpToolCall(BRIDGE.base, BRIDGE.key, 'get_chapter', {
          novel_id: novelId,
          chapter_id: String(args.chapter_id)
        })
      }
      return {
        text:
          '【作品】\n' + novel +
          '\n\n【角色】\n' + characters +
          (chapter ? '\n\n【本章】\n' + chapter : '')
      }
    }
  },
  {
    name: 'modou_get_novel',
    description: '读取墨斗里一部作品的信息与设定（书名、简介、类型、主角等）。参数 novel_id。',
    call: 'get_novel',
    parameters: {
      type: 'object',
      properties: { novel_id: { type: 'string', description: '作品 ID' } },
      required: ['novel_id'],
      additionalProperties: false
    }
  },
  {
    name: 'modou_get_novel_characters',
    description: '读取墨斗里一部作品的角色设定（姓名、性别、定位、性格、关系、成长线）。参数 novel_id。',
    call: 'get_novel_characters',
    parameters: {
      type: 'object',
      properties: { novel_id: { type: 'string', description: '作品 ID' } },
      required: ['novel_id'],
      additionalProperties: false
    }
  },
  {
    name: 'modou_list_chapters',
    description: '列出墨斗里一部作品的章节（序号、标题、字数、摘要）。参数 novel_id。',
    call: 'list_chapters',
    parameters: {
      type: 'object',
      properties: { novel_id: { type: 'string', description: '作品 ID' } },
      required: ['novel_id'],
      additionalProperties: false
    }
  },
  {
    name: 'modou_get_chapter',
    description: '读取墨斗里某一章的完整正文与摘要。参数 novel_id、chapter_id。',
    call: 'get_chapter',
    parameters: {
      type: 'object',
      properties: {
        novel_id: { type: 'string', description: '作品 ID' },
        chapter_id: { type: 'string', description: '章节 ID' }
      },
      required: ['novel_id', 'chapter_id'],
      additionalProperties: false
    }
  },
  {
    name: 'modou_get_writing_context',
    description: '读取墨斗里某一章的写作上下文（前文摘要、相关设定等）。参数 novel_id，可选 chapter_id。',
    call: 'get_writing_context',
    parameters: {
      type: 'object',
      properties: {
        novel_id: { type: 'string', description: '作品 ID' },
        chapter_id: { type: 'string', description: '章节 ID（可选）' }
      },
      required: ['novel_id'],
      additionalProperties: false
    }
  }
]

function disposeBridge() {
  BRIDGE.disposers.forEach((dispose) => {
    try {
      dispose()
    } catch (_) {
      // 忽略卸载异常
    }
  })
  BRIDGE.disposers = []
}

async function mcpToolCall(base, key, name, args) {
  const response = await fetch(base, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      Authorization: 'Bearer ' + key
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: { name: name, arguments: args || {} }
    })
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const message = payload && payload.error && payload.error.message
    throw new Error(message || '墨斗请求失败（HTTP ' + response.status + '）')
  }
  if (!payload) throw new Error('墨斗返回了无法解析的响应')
  if (payload.error) throw new Error(payload.error.message || '墨斗调用失败')
  const result = payload.result
  if (!result) throw new Error('墨斗返回了空结果')
  if (result.isError) {
    const text = result.content && result.content[0] && result.content[0].text
    throw new Error(text || '墨斗调用失败')
  }
  if (result.structuredContent) return JSON.stringify(result.structuredContent, null, 2)
  return (result.content && result.content[0] && result.content[0].text) || ''
}

/** 注册只读工具（幂等：已注册则跳过） */
function registerBridge(ctx) {
  if (BRIDGE.disposers.length) return
  const tools = ctx.get('tools')
  if (!tools || typeof tools.register !== 'function') return

  for (const definition of BRIDGE_TOOLS) {
    try {
      const dispose = tools.register({
        name: definition.name,
        description: definition.description,
        parameters: definition.parameters,
        output: {
          schema: {
            type: 'object',
            properties: { text: { type: 'string' } },
            required: ['text'],
            additionalProperties: false
          },
          render: (_args, value) => [{ type: 'text', text: String((value && value.text) || '') }]
        },
        async execute(args) {
          if (!BRIDGE.base || !BRIDGE.key) {
            throw new Error('墨斗连接未就绪：请先在墨斗插件里保存并连接')
          }
          if (typeof definition.execute === 'function') return definition.execute(args)
          const text = await mcpToolCall(BRIDGE.base, BRIDGE.key, definition.call, args)
          return { text: text }
        }
      })
      BRIDGE.disposers.push(dispose)
    } catch (error) {
      console.warn('[modou] 注册工具失败：' + definition.name, error)
    }
  }
}

export function apply(ctx) {
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: '/plugin/modou/ai',
        handler: async (req, res) => {
          if (req.method !== 'POST') {
            res.writeHead(405, { 'Content-Type': 'application/json', Allow: 'POST' })
            res.end(JSON.stringify({ error: '只支持 POST' }))
            return
          }

          try {
            const raw = await readBody(req)
            const payload = raw ? JSON.parse(raw) : {}
            const prompt = String(payload.prompt || '').slice(0, MAX_PROMPT_CHARS)
            if (!prompt.trim()) throw new Error('缺少 prompt')

            const selection = currentModel(ctx)
            let text = ''

            for await (const chunk of ctx.llm.stream({
              provider: selection.provider,
              model: selection.model,
              messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }]
            })) {
              if (!chunk) continue
              if (chunk.type === 'text-delta' || chunk.type === 'text') {
                const piece = typeof chunk.text === 'string' ? chunk.text : typeof chunk.delta === 'string' ? chunk.delta : ''
                if (piece) text += piece
              }
            }

            sendJson(res, 200, { text: text, provider: selection.provider, model: selection.model })
          } catch (error) {
            sendJson(res, 500, { error: (error && error.message) || '生成失败' })
          }
        }
      }),
    'modou: ai route'
  )

  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: '/plugin/modou/draft',
        handler: async (req, res) => {
          try {
            if (req.method === 'GET') {
              const { cwd, file } = queryOf(req)
              const target = draftPath(cwd, file)
              try {
                const content = await fs.readFile(target, 'utf8')
                sendJson(res, 200, { exists: true, path: target, content: content })
              } catch (error) {
                if (error && error.code === 'ENOENT') {
                  sendJson(res, 200, { exists: false, path: target, content: '' })
                  return
                }
                throw error
              }
              return
            }

            if (req.method === 'DELETE') {
              const { cwd, file } = queryOf(req)
              await fs.unlink(draftPath(cwd, file)).catch(() => {})
              sendJson(res, 200, { ok: true })
              return
            }

            if (req.method === 'POST') {
              const raw = await readBody(req)
              const payload = raw ? JSON.parse(raw) : {}
              const target = draftPath(payload.cwd, payload.file)
              const content = String(payload.content === undefined ? '' : payload.content)
              await fs.mkdir(path.dirname(target), { recursive: true })
              await fs.writeFile(target, content, 'utf8')
              sendJson(res, 200, { ok: true, path: target, bytes: Buffer.byteLength(content) })
              return
            }

            res.writeHead(405, { 'Content-Type': 'application/json', Allow: 'GET, POST, DELETE' })
            res.end(JSON.stringify({ error: '不支持的方法' }))
          } catch (error) {
            sendJson(res, 500, { error: (error && error.message) || '草稿操作失败' })
          }
        }
      }),
    'modou: draft route'
  )

  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: '/plugin/modou/bridge',
        handler: async (req, res) => {
          try {
            if (req.method === 'POST') {
              const raw = await readBody(req)
              const payload = raw ? JSON.parse(raw) : {}
              const base = String(payload.base || '').trim()
              const key = String(payload.key || '').trim()
              if (!base || !key) throw new Error('缺少 base / key')
              if (base !== BRIDGE.base || key !== BRIDGE.key) clearCache()
              BRIDGE.base = base
              BRIDGE.key = key
              registerBridge(ctx)
              sendJson(res, 200, {
                ok: true,
                tools: BRIDGE_TOOLS.map((item) => item.name),
                registered: BRIDGE.disposers.length
              })
              return
            }

            if (req.method === 'DELETE') {
              disposeBridge()
              clearCache()
              BRIDGE.base = ''
              BRIDGE.key = ''
              sendJson(res, 200, { ok: true })
              return
            }

            res.writeHead(405, { 'Content-Type': 'application/json', Allow: 'POST, DELETE' })
            res.end(JSON.stringify({ error: '不支持的方法' }))
          } catch (error) {
            sendJson(res, 500, { error: (error && error.message) || '工具桥接失败' })
          }
        }
      }),
    'modou: bridge route'
  )

  ctx.effect(() => () => disposeBridge(), 'modou: bridge cleanup')
}
