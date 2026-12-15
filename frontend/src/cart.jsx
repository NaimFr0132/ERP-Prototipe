import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
const KEY = 'rk_cart_v2'; // v2: one line per variant (size + color); old carts are ignored

function readCart() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

// Holds only what the visitor picked; prices and stock are re-checked by Odoo at review and submit.
export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(items)), [items]);

  const value = useMemo(() => ({
    items,
    count: items.reduce((n, i) => n + i.quantity, 0),
    // line: { variantId, productId, name, option, price, imageVersion }
    add(line, quantity) {
      setItems((list) => {
        const found = list.find((i) => i.variantId === line.variantId);
        if (found) return list.map((i) => (i === found ? { ...i, quantity: Math.min(999, i.quantity + quantity) } : i));
        return [...list, { ...line, quantity }];
      });
    },
    update(variantId, quantity) {
      setItems((list) => list.map((i) => (i.variantId === variantId ? { ...i, quantity } : i)));
    },
    remove(variantId) {
      setItems((list) => list.filter((i) => i.variantId !== variantId));
    },
    clear() {
      setItems([]);
    },
  }), [items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
