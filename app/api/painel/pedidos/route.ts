import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { isOrderStatus } from '@/lib/orders'
import { canUserSell } from '@/lib/products'
import { getSession, TOKEN_COOKIE } from '@/lib/session'

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export async function PATCH(request: Request) {
  const session = await getSession()
  if (!session) return NextResponse.json({ message: 'Sessão expirada. Faça login novamente.' }, { status: 401 })
  if (!canUserSell(session.user)) return NextResponse.json({ message: 'Acesso permitido somente a usuários com permissão para vender.' }, { status: 403 })

  const token = (await cookies()).get(TOKEN_COOKIE)?.value
  if (!token) return NextResponse.json({ message: 'Sessão sem token de autenticação. Faça login novamente.' }, { status: 401 })

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ message: 'Os dados do pedido são inválidos.' }, { status: 400 })
  }

  if (!isRecord(payload)) {
    return NextResponse.json({ message: 'Os dados do pedido são inválidos.' }, { status: 400 })
  }

  const rawId = payload.id
  const parsedId = typeof rawId === 'number' ? rawId : typeof rawId === 'string' && rawId.trim() ? Number(rawId.trim()) : Number.NaN
  if (!Number.isInteger(parsedId) || parsedId < 1) {
    return NextResponse.json({ message: 'Informe um ID de pedido válido.' }, { status: 400 })
  }

  const status = typeof payload.status === 'string' ? payload.status.trim().toLowerCase() : ''
  if (!isOrderStatus(status)) {
    return NextResponse.json({ message: 'Status inválido. Escolha entre Pendente, Enviado, Concluído ou Cancelado.' }, { status: 400 })
  }

  const baseUrl = (process.env.API_BASE_URL || process.env.N8N_WEBHOOK_BASE_URL)?.replace(/\/+$/, '')
  if (!baseUrl) return NextResponse.json({ message: 'O endpoint de pedidos não está configurado.' }, { status: 500 })

  try {
    const response = await fetch(`${baseUrl}/pedidos-fornecedor`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ id: parsedId, status }),
      cache: 'no-store',
    })

    const contentType = response.headers.get('content-type') ?? ''
    const result = contentType.includes('application/json') ? await response.json() : { message: await response.text() }
    return NextResponse.json(result, { status: response.status })
  } catch {
    return NextResponse.json({ message: 'Não foi possível atualizar o pedido.' }, { status: 502 })
  }
}
