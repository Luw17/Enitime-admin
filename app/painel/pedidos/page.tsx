import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { LogoutButton } from '@/components/logout-button'
import { OrderList } from '@/components/order-list'
import { PainelSidebar } from '@/components/painel-sidebar'
import { canUserSell } from '@/lib/products'
import { fetchSellerOrders } from '@/lib/orders'
import { getSession, TOKEN_COOKIE } from '@/lib/session'

export default async function OrdersPage() {
  const session = await getSession()
  if (!session) redirect('/')
  if (session.user.is_admin) redirect('/admin')
  if (!canUserSell(session.user)) redirect('/painel')

  const id = session.user.id
  const userId = typeof id === 'string' || typeof id === 'number' ? String(id).trim() : ''
  const token = (await cookies()).get(TOKEN_COOKIE)?.value
  const result = userId
    ? await fetchSellerOrders(userId, token)
    : { orders: [], error: 'Não foi possível identificar o ID da sua conta.' }

  return (
    <main className="admin-layout">
      <PainelSidebar active="orders" />
      <section className="admin-content">
        <header className="admin-header">
          <div><p className="eyebrow">Vendas da loja</p><h1>Pedidos</h1><p>Acompanhe e atualize o status dos pedidos enviados para sua loja.</p></div>
          <LogoutButton />
        </header>

        <section aria-labelledby="orders-list-title" className="users-card products-table-card">
          <header className="users-card__header"><div><h2 id="orders-list-title">Pedidos recebidos</h2><p>{result.error ? 'Não foi possível atualizar a lista' : `${result.orders.length} pedido${result.orders.length === 1 ? '' : 's'}`}</p></div></header>
          {result.error
            ? <p className="products-state products-state--error" role="alert">{result.error}</p>
            : result.orders.length === 0
              ? <p className="products-state">Nenhum pedido encontrado.</p>
              : <OrderList initialOrders={result.orders} />}
        </section>
      </section>
    </main>
  )
}
