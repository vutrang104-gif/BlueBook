import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../services/api';
import { adminApi } from '../../admin/api';
import type { Shipment } from '../../types/shipping';
import { shippingCreateFailure, shippingReadFailure } from './shippingPresentation';

export type ShipmentReadState = {
  kind: 'loading' | 'empty' | 'ready' | 'orderMissing' | 'unauthorized' | 'unavailable';
  shipment: Shipment | null;
  error: string;
};

export function useOrderShipment(orderId: number, context: 'admin' | 'customer', onOrderRefresh?: () => Promise<void>, onCreated?: () => void) {
  const [state, setState] = useState<ShipmentReadState>({ kind: 'loading', shipment: null, error: '' });
  const [creating, setCreating] = useState(false);
  const pending = useRef(false), generation = useRef(0), abort = useRef<AbortController>();
  const identity = `${context}:${orderId}`, currentIdentity = useRef(identity);
  currentIdentity.current = identity;
  const callbacks = useRef({ onOrderRefresh, onCreated });
  callbacks.current = { onOrderRefresh, onCreated };
  const run = useCallback(async (operation: 'read' | 'create', refreshOrder = false) => {
    if (pending.current || (operation === 'create' && context !== 'admin')) return;
    pending.current = true;
    const ticket = ++generation.current, key = `${context}:${orderId}`;
    const active = () => ticket === generation.current && key === currentIdentity.current;
    abort.current?.abort();
    const controller = new AbortController(); abort.current = controller;
    if (operation === 'create') { setCreating(true); setState(previous => ({ ...previous, error: '' })); }
    else setState({ kind: 'loading', shipment: null, error: '' });
    try {
      const [shipmentResult, orderResult] = await Promise.allSettled([
        operation === 'create' ? adminApi.createOrderShipment(orderId)
          : context === 'admin' ? adminApi.orderShipment(orderId, controller.signal) : api.orderShipping(orderId, controller.signal),
        refreshOrder ? callbacks.current.onOrderRefresh?.() : Promise.resolve(),
      ]);
      if (!active()) return;
      if (shipmentResult.status === 'rejected') throw shipmentResult.reason;
      setState({ kind: 'ready', shipment: shipmentResult.value, error: orderResult.status === 'rejected' ? 'Chưa cập nhật được chi tiết đơn hàng. Vui lòng thử lại hoặc tải lại trang.' : '' });
      if (operation === 'create') callbacks.current.onCreated?.();
    } catch (cause) {
      if (!active()) return;
      if (operation === 'create') setState(previous => ({ ...previous, error: shippingCreateFailure(cause) }));
      else { const failure = shippingReadFailure(cause); setState({ kind: failure.kind, shipment: null, error: failure.message }); }
    } finally {
      if (active()) { pending.current = false; setCreating(false); }
    }
  }, [orderId, context]);

  useEffect(() => {
    pending.current = false;
    setCreating(false);
    void run('read');
    return () => { generation.current++; abort.current?.abort(); pending.current = false; };
  }, [run]);

  return { state, creating, refresh: () => run('read', true), create: () => run('create') };
}
