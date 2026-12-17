import test from 'node:test'
import assert from 'node:assert/strict'
import { isEmailAllowed } from './allowed-email'

const D = 'empresa.test, socio.test'

test('entran los dominios permitidos, sin distinguir mayúsculas', () => {
  assert.equal(isEmailAllowed('ana@empresa.test', D, ''), true)
  assert.equal(isEmailAllowed('Ana@Socio.TEST', D, ''), true)
})
test('no entran otros dominios, subdominios ni parecidos', () => {
  for (const e of ['ana@gmail.com', 'ana@x.empresa.test', 'ana@miempresa.test', 'ana@empresa.test.otro.com', 'empresa.test', '@empresa.test', '', null]) {
    assert.equal(isEmailAllowed(e, D, ''), false, String(e))
  }
})
test('un correo suelto entra solo si está en la lista', () => {
  assert.equal(isEmailAllowed('ana@gmail.com', D, 'ana@gmail.com'), true)
  assert.equal(isEmailAllowed('eva@gmail.com', D, 'ana@gmail.com'), false)
})
test('sin configurar no entra nadie', () => {
  assert.equal(isEmailAllowed('ana@empresa.test', '', ''), false)
})
