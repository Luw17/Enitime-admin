'use client'

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ChevronDown, Pencil, X } from 'lucide-react'
import { getOrderStatusLabel, isOrderStatus, ORDER_STATUS_OPTIONS, type OrderRecord, type OrderStatus } from '@/lib/orders'

function displayValue(value: unknown) {
  if (value === null || value === undefined || value === '') return 'Não informado'
  return String(value)
}

function formatDate(value: unknown) {
  if (typeof value !== 'string') return 'Não informado'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Não informado'
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date)
}

function formatDistance(value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Não informado'
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km`
}

function statusClassName(value: unknown) {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (isOrderStatus(normalized)) return `order-status-badge order-status-badge--${normalized}`
  return 'order-status-badge'
}

function defaultSelectStatus(value: unknown): OrderStatus {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return isOrderStatus(normalized) ? normalized : 'pendente'
}

export function OrderList({ initialOrders }: { initialOrders: OrderRecord[] }) {
  const [orders, setOrders] = useState(initialOrders)
  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null)
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus>('pendente')
  const [isUpdating, setIsUpdating] = useState(false)
  const [updateError, setUpdateError] = useState('')
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    if (!editingOrder) return
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isUpdating) setEditingOrder(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [editingOrder, isUpdating])

  function openEditModal(order: OrderRecord) {
    setUpdateError('')
    setSelectedStatus(defaultSelectStatus(order.status))
    setEditingOrder(order)
  }

  async function handleUpdateOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingOrder || (typeof editingOrder.id !== 'string' && typeof editingOrder.id !== 'number')) return

    setIsUpdating(true)
    setUpdateError('')

    try {
      const response = await fetch('/api/painel/pedidos', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editingOrder.id, status: selectedStatus }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) {
        const message = typeof result?.message === 'string'
          ? result.message
          : typeof result?.mensagem === 'string'
            ? result.mensagem
            : 'Não foi possível atualizar o pedido.'
        throw new Error(message)
      }

      const updatedOrder = result && typeof result.pedido === 'object' && result.pedido !== null ? result.pedido as OrderRecord : null
      setOrders((current) => current.map((order) => String(order.id) === String(editingOrder.id)
        ? { ...order, ...(updatedOrder ?? {}), status: selectedStatus }
        : order))

      const notified = result?.notificacao_enviada === true
      const statusLabel = getOrderStatusLabel(selectedStatus)
      setFeedback(
        notified
          ? `Pedido #${editingOrder.id} atualizado para "${statusLabel}". O comprador foi notificado no Telegram.`
          : `Pedido #${editingOrder.id} atualizado para "${statusLabel}".`,
      )
      setEditingOrder(null)
    } catch (reason) {
      setUpdateError(reason instanceof Error ? reason.message : 'Não foi possível atualizar o pedido.')
    } finally {
      setIsUpdating(false)
    }
  }

  return <>
    {feedback && <p className="orders-feedback" role="status">{feedback}</p>}
    <div className="products-table-wrap">
      <table className="products-table">
        <thead>
          <tr>
            <th>Pedido</th>
            <th>Recebido em</th>
            <th>Comprador</th>
            <th>Telefone</th>
            <th>Peça</th>
            <th>Qtd.</th>
            <th>Distância</th>
            <th>Status</th>
            <th>Observação</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order, index) => {
            const hasId = typeof order.id === 'string' || typeof order.id === 'number'
            return (
              <tr key={String(order.id ?? index)}>
                <td>#{displayValue(order.id)}</td>
                <td>{formatDate(order.criado_em)}</td>
                <td>{displayValue(order.comprador_nome)}</td>
                <td>{displayValue(order.comprador_telefone)}</td>
                <td>{displayValue(order.descricao_peca)}</td>
                <td>{displayValue(order.quantidade)}</td>
                <td>{formatDistance(order.distancia_km)}</td>
                <td><span className={statusClassName(order.status)}>{getOrderStatusLabel(order.status)}</span></td>
                <td>{displayValue(order.observacao)}</td>
                <td>
                  <button
                    aria-label={`Editar pedido #${displayValue(order.id)}`}
                    className="icon-action-button"
                    disabled={!hasId}
                    onClick={() => openEditModal(order)}
                    title={hasId ? 'Alterar status do pedido' : 'Pedido sem ID para edição'}
                    type="button"
                  >
                    <Pencil aria-hidden="true" size={15} />
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>

    {editingOrder && (
      <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isUpdating) setEditingOrder(null) }}>
        <section aria-labelledby="edit-order-title" aria-modal="true" className="create-user-modal" role="dialog">
          <header className="create-user-modal__header">
            <div>
              <p className="eyebrow">Pedido #{displayValue(editingOrder.id)}</p>
              <h2 id="edit-order-title">Atualizar status do pedido</h2>
            </div>
            <button aria-label="Fechar" className="modal-close-button" disabled={isUpdating} onClick={() => setEditingOrder(null)} type="button">
              <X aria-hidden="true" size={18} />
            </button>
          </header>

          <form className="create-user-form" onSubmit={handleUpdateOrder}>
            <label className="create-user-field">
              <span>Comprador</span>
              <input disabled value={displayValue(editingOrder.comprador_nome)} />
            </label>
            <label className="create-user-field">
              <span>Quantidade</span>
              <input disabled value={displayValue(editingOrder.quantidade)} />
            </label>
            <label className="create-user-field create-user-field--full">
              <span>Peça</span>
              <input disabled value={displayValue(editingOrder.descricao_peca)} />
            </label>
            <label className="create-user-field create-user-field--full">
              <span>Status do pedido <b>*</b></span>
              <span className="create-user-select">
                <select
                  name="status"
                  onChange={(event) => setSelectedStatus(event.target.value as OrderStatus)}
                  required
                  value={selectedStatus}
                >
                  {ORDER_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" className="create-user-select__icon" size={16} />
              </span>
            </label>
            {updateError && <p className="create-user-error" role="alert">{updateError}</p>}
            <footer className="create-user-modal__footer">
              <span className="required-note">O comprador será avisado no Telegram ao alterar o status</span>
              <div>
                <button className="refresh-button" disabled={isUpdating} onClick={() => setEditingOrder(null)} type="button">Cancelar</button>
                <button className="create-user-button" disabled={isUpdating} type="submit">{isUpdating ? 'Salvando...' : 'Salvar alterações'}</button>
              </div>
            </footer>
          </form>
        </section>
      </div>
    )}
  </>
}
