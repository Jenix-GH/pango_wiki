import { randomUUID } from 'node:crypto'
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { problem } from './licenseDelivery.mjs'

const defaults = [
  '高校学生请使用学校邮箱重新提交申请，请勿填写个人邮箱，联系人和渠道商信息留空即可。',
  '您填写的 MAC 地址重复，仅保留第一条申请。第一条申请将在今日内处理。',
  '高校学生未填写教育邮箱。',
  '未填写公司邮箱，或使用个人邮箱时未填写 FAE 负责人姓名或渠道商名称。',
  '渠道商信息仅限渠道客户填写。'
]

function presetPath(configPath) {
  return join(dirname(configPath), 'license-rejection-presets.json')
}

function validate(items) {
  if (!Array.isArray(items)) throw problem('常用理由列表格式错误')
  const reasons = items.map(item => {
    if (typeof item !== 'string' || !item.trim() || item.trim().length > 2000 || item.includes('\0')) {
      throw problem('每条常用理由需填写 1–2000 字')
    }
    return item.trim().replace(/\r\n?/g, '\n')
  })
  if (new Set(reasons).size !== reasons.length) throw problem('常用理由重复，请合并后保存')
  return reasons
}

export function readRejectionPresets(configPath) {
  try {
    const stored = JSON.parse(readFileSync(presetPath(configPath), 'utf8'))
    if (!stored.revision) throw new Error('缺少版本信息')
    return { revision: stored.revision, items: validate(stored.items) }
  } catch (error) {
    if (error.code === 'ENOENT') return { revision: 'initial', items: [...defaults] }
    throw problem('常用理由配置读取失败，请联系管理员检查配置文件', 500)
  }
}

export function saveRejectionPresets(configPath, body, actor) {
  // Keep the version check and atomic replacement together in the console process.
  const items = validate(body.items)
  if (body.revision !== readRejectionPresets(configPath).revision) {
    throw problem('常用理由已被其他管理员更新，请重新打开后再编辑', 409)
  }
  const next = { revision: randomUUID(), items }
  const path = presetPath(configPath)
  const temporary = path + '.' + next.revision + '.tmp'
  try {
    const stored = { ...next, updatedBy: actor, updatedAt: new Date().toISOString() }
    writeFileSync(temporary, JSON.stringify(stored, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
    renameSync(temporary, path)
  } catch {
    throw problem('常用理由保存失败，请检查配置目录写入权限', 500)
  } finally {
    rmSync(temporary, { force: true })
  }
  return next
}
