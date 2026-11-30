// In-memory work in progress, cleared on logout/user change. Never stores credentials.
export const workspace = {
  customerId: null,
  cart: [],
  saleId: null,
  paymentMethod: 'CASH',
  discount: 0,
  customerCash: '',
  reset() { this.customerId = null; this.cart = []; this.saleId = null; this.paymentMethod = 'CASH'; this.discount = 0; this.customerCash = ''; }
};
