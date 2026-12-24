import { formatDateTime, formatRupiah } from '../../lib/format';
import type { PublicOrder } from '../../lib/lookup';
import { ORDER_LABEL, ORDER_STEPS, PAYMENT_LABEL } from './publicCopy';

function Progress({ status }: { status: PublicOrder['orderStatus'] }) {
  if (status === 'Cancelled') {
    return <p className="rb-progress__cancelled rb-red">{ORDER_LABEL.Cancelled}</p>;
  }
  const current = ORDER_STEPS.indexOf(status);
  return (
    <ol className="rb-progress" aria-label="Tahap pesanan">
      {ORDER_STEPS.map((step, i) => (
        <li
          key={step}
          className={i === current ? 'is-current' : i < current ? 'is-done' : undefined}
          aria-current={i === current ? 'step' : undefined}
        >
          {ORDER_LABEL[step]}
        </li>
      ))}
    </ol>
  );
}

export function OrderResult({ order }: { order: PublicOrder }) {
  // Delivery fee or discount: without this row the lines do not add up to the total.
  const adjustment = order.totalAmount - order.items.reduce((sum, it) => sum + it.qty * it.price, 0);
  return (
    <section className="rb-section rb-section--last rb-order" aria-label={`Pesanan ${order.orderId}`}>
      <div className="rb-container rb-order__grid">
        <div className="rb-order__head">
          <h2 className="num">{order.orderId}</h2>
          <p className="rb-order__who">{order.customerName}</p>
          {order.createdAt && <p className="rb-order__when">Dipesan {formatDateTime(order.createdAt)}</p>}
        </div>
        <div className="rb-order__body">
          <Progress status={order.orderStatus} />
          <dl className="rb-rows">
            <div>
              <dt>Status</dt>
              <dd>{ORDER_LABEL[order.orderStatus]}</dd>
            </div>
            <div>
              <dt>Pembayaran</dt>
              <dd>{PAYMENT_LABEL[order.paymentStatus]}</dd>
            </div>
          </dl>
          <table className="rb-items">
            <caption className="visually-hidden">Isi pesanan</caption>
            <thead>
              <tr>
                <th scope="col">Menu</th>
                <th scope="col" className="num">Jumlah</th>
                <th scope="col" className="num">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((it) => (
                <tr key={`${it.name}-${it.price}`}>
                  <th scope="row">{it.name}</th>
                  <td className="num">{it.qty}</td>
                  <td className="num">{formatRupiah(it.qty * it.price)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              {adjustment !== 0 && (
                <tr>
                  <th scope="row" colSpan={2}>{adjustment > 0 ? 'Ongkir / biaya lain' : 'Potongan'}</th>
                  <td className="num">{formatRupiah(adjustment)}</td>
                </tr>
              )}
              <tr>
                <th scope="row" colSpan={2}>
                  Total
                </th>
                <td className="num rb-items__total">{formatRupiah(order.totalAmount)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
}
