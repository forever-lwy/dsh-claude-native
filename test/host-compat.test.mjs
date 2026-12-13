import assert from 'node:assert/strict'
import test from 'node:test'
import { assertUsableApiKey } from '../lib/host-compat.js'
import { registerNativeFileTool, CLAUDE_NATIVE_FILE_TOOL as name } from '../lib/native-file-tool.js'
import { defaultProfile } from '../lib/config.js'

test('key validation trims padding and never includes invalid secrets in errors', () => {
  const check = value => assertUsableApiKey(value, 'test-provider', 'TEST_API_KEY')
  assert.equal(check(' \tvalue-123\n'), 'value-123')
  for (const input of ['  ', 'private value', 'private\nvalue', 'private密钥']) {
    assert.throws(() => check(input), error => error.code === 'INVALID_CREDENTIAL'
      && error.message.includes('TEST_API_KEY') && !error.message.includes('private'))
  }
})

const route = { provider: 'claude-native', model: 'claude-opus-5-5' }

function fixture() {
  const profile = defaultProfile()
  let source, enabled = true
  const ctx = {
    tools: { include(registry) { source = registry } },
  }
  registerNativeFileTool(ctx, { profile: () => profile, choices: () => ({ nativeFiles: enabled }) })
  return { source, disable() { enabled = false } }
}

test('0.3 scoped registry tracks the next model and shared file permission for declaration and dispatch', () => {
  const { source, disable } = fixture()
  let current
  const agent = { session: {}, model: { current: () => current } }
  assert.equal(source.get(name)?.name, name)
  assert.deepEqual(source.getAll({}), [])
  assert.deepEqual(source.getAll(agent), [])
  current = route
  assert.equal(source.get(name, agent)?.name, name)
  assert.deepEqual(source.getAll(agent), [source.get(name, agent)])
  assert.equal(source.get('unrelated', agent), undefined)
  current = { ...route, provider: 'other' }
  assert.equal(source.get(name, agent), undefined)
  current = route
  disable()
  assert.deepEqual(source.getAll(agent), [])
  assert.equal(source.get(name, agent), undefined)
})
