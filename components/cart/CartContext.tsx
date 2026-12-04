"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export type CartProduct = {
  id: number;
  name: string;
  category: string;
  price: number;
  image: string;
  quantity: number;
};

type CartContextType = {
  items: CartProduct[];
  totalItems: number;
  subtotal: number;
  addToCart: (product: Omit<CartProduct, "quantity">, quantity?: number) => void;
  removeFromCart: (productId: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = "natt-store-carrito";

function optimizeCloudinaryUrl(url?: string | null): string {
  if (!url || typeof url !== "string") {
    return "/placeholder.png";
  }

  const cleanUrl = url.trim();
  if (!cleanUrl) return "/placeholder.png";

  if (
    cleanUrl.includes("res.cloudinary.com") &&
    cleanUrl.includes("/image/upload/") &&
    !cleanUrl.includes("f_auto,q_auto:best")
  ) {
    return cleanUrl.replace(
      "/image/upload/",
      "/image/upload/f_auto,q_auto:best/"
    );
  }

  return cleanUrl;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartProduct[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Estado para la notificación flotante (Toast)
  const [toastProduct, setToastProduct] = useState<CartProduct | null>(null);

  // Cargar el carrito del localStorage y validarlo contra Supabase
  useEffect(() => {
    let isMounted = true;

    async function loadAndValidateCart() {
      try {
        const savedCart = window.localStorage.getItem(CART_STORAGE_KEY);

        if (!savedCart) {
          if (isMounted) setItems([]);
          return;
        }

        const parsedCart = JSON.parse(savedCart);

        if (!Array.isArray(parsedCart) || parsedCart.length === 0) {
          if (isMounted) setItems([]);
          return;
        }

        const normalizedSaved: CartProduct[] = parsedCart.map((p: CartProduct) => ({
          ...p,
          id: Number(p.id),
          price: Number(p.price) || 0,
          quantity: Math.max(1, Number(p.quantity) || 1),
          image: optimizeCloudinaryUrl(p.image),
        }));

        const ids = normalizedSaved
          .map((p) => p.id)
          .filter((id) => !Number.isNaN(id));

        if (ids.length === 0) {
          if (isMounted) setItems([]);
          return;
        }

        const { data, error } = await supabase
          .from("productos")
          .select("id, name, category, price, image, active, stock")
          .in("id", ids)
          .eq("active", true);

        if (error || !data) {
          if (isMounted) setItems(normalizedSaved);
          return;
        }

        const activeProductsMap = new Map(
          data.map((p: { id: number | string }) => [Number(p.id), p])
        );

        const validItems: CartProduct[] = normalizedSaved
          .filter((item) => activeProductsMap.has(Number(item.id)))
          .map((item) => {
            const freshData = activeProductsMap.get(Number(item.id)) as {
              name?: string;
              price?: number | string;
              image?: string;
              category?: string;
            };
            return {
              ...item,
              name: freshData.name || item.name,
              price:
                freshData.price !== undefined && freshData.price !== null
                  ? Number(freshData.price) || item.price
                  : item.price,
              image: optimizeCloudinaryUrl(freshData.image || item.image),
              category: freshData.category || item.category,
            };
          });

        if (isMounted) {
          setItems(validItems);
        }
      } catch {
        if (isMounted) setItems([]);
      } finally {
        if (isMounted) setIsLoaded(true);
      }
    }

    loadAndValidateCart();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) return;

    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Manejo seguro si el almacenamiento falla
    }
  }, [items, isLoaded]);

  const addToCart = (
    product: Omit<CartProduct, "quantity">,
    quantity = 1
  ) => {
    const safeQuantity = Math.max(1, quantity);
    const optimizedImage = optimizeCloudinaryUrl(product.image);
    const normalizedProduct: Omit<CartProduct, "quantity"> = {
      ...product,
      id: Number(product.id),
      price: Number(product.price) || 0,
      image: optimizedImage,
    };

    setItems((currentItems) => {
      const existingProduct = currentItems.find(
        (item) => Number(item.id) === normalizedProduct.id
      );

      if (existingProduct) {
        return currentItems.map((item) =>
          Number(item.id) === normalizedProduct.id
            ? { ...item, quantity: item.quantity + safeQuantity }
            : item
        );
      }

      return [...currentItems, { ...normalizedProduct, quantity: safeQuantity }];
    });

    const toastItem: CartProduct = {
      ...normalizedProduct,
      quantity: safeQuantity,
    };

    setToastProduct(toastItem);

    setTimeout(() => {
      setToastProduct((current) =>
        current?.id === toastItem.id ? null : current
      );
    }, 5000);
  };

  const removeFromCart = (productId: number) => {
    setItems((currentItems) =>
      currentItems.filter((item) => Number(item.id) !== Number(productId))
    );
  };

  const updateQuantity = (productId: number, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }

    setItems((currentItems) =>
      currentItems.map((item) =>
        Number(item.id) === Number(productId) ? { ...item, quantity } : item
      )
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalItems = useMemo(
    () => items.reduce((total, item) => total + item.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () =>
      items.reduce(
        (total, item) => total + item.price * item.quantity,
        0
      ),
    [items]
  );

  const value = {
    items,
    totalItems,
    subtotal,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(price);
  };

  return (
    <CartContext.Provider value={value}>
      {children}

      {/* =========================================================
          NOTIFICACIÓN FLOTANTE (TOAST) ELEGANTE
      ========================================================= */}
      {toastProduct && (
        <div className="fixed bottom-6 right-6 z-[100] max-w-sm w-full animate-in fade-in slide-in-from-bottom-5 duration-300">
          <div className="relative overflow-hidden rounded-[24px] border border-white/80 bg-[#fffaf5] p-4 shadow-[0_20px_50px_rgba(70,45,35,0.18)] backdrop-blur-md">
            <div
              className="absolute left-0 right-0 top-0 h-[3px]"
              style={{
                background: "linear-gradient(90deg, #ff1493, #00d9d9)",
              }}
            />

            <div className="flex items-start gap-3">
              {/* Miniatura del producto */}
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#24191f]/10 bg-[#efe4da]">
                <img
                  src={optimizeCloudinaryUrl(toastProduct.image)}
                  alt={toastProduct.name}
                  onError={(e) => {
                    e.currentTarget.src = "/placeholder.png";
                  }}
                  className="h-full w-full object-cover"
                />
              </div>

              {/* Información */}
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#ff1493]">
                  ¡Agregado al carrito!
                </p>
                <h4 className="text-xs font-black text-[#24191f] truncate mt-0.5">
                  {toastProduct.name}
                </h4>
                <p className="text-xs font-bold text-[#67545d] mt-0.5">
                  {formatPrice(toastProduct.price)} ({toastProduct.quantity} ud)
                </p>
              </div>

              {/* Botón cerrar */}
              <button
                type="button"
                onClick={() => setToastProduct(null)}
                className="text-[#67545d] hover:text-[#24191f] p-1"
                aria-label="Cerrar notificación"
              >
                ✕
              </button>
            </div>

            {/* Botones de acción */}
            <div className="mt-3 flex items-center gap-2 pt-2 border-t border-[#24191f]/6">
              <button
                type="button"
                onClick={() => setToastProduct(null)}
                className="flex-1 rounded-full border border-[#24191f]/10 bg-white py-2 text-center text-xs font-bold text-[#67545d] transition hover:bg-[#f5eee7]"
              >
                Seguir comprando
              </button>

              <Link
                href="/carrito"
                onClick={() => setToastProduct(null)}
                className="flex-1 rounded-full bg-[#ff1493] py-2 text-center text-xs font-black text-white shadow-[0_5px_15px_rgba(255,20,147,0.3)] transition hover:bg-[#ff2fa4]"
              >
                Ver carrito / Pagar
              </Link>
            </div>
          </div>
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart debe utilizarse dentro de CartProvider");
  }

  return context;
}