"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/lib/supabase";
import type { Product } from "@/lib/useProducts";

type FavoritesContextType = {
  favorites: Product[];
  favoriteIds: number[];
  totalFavorites: number;
  isFavorite: (productId: number) => boolean;
  toggleFavorite: (product: Product) => void;
  removeFavorite: (productId: number) => void;
  clearFavorites: () => void;
};

const FavoritesContext = createContext<FavoritesContextType | undefined>(
  undefined
);

const FAVORITES_STORAGE_KEY = "natt-store-favoritos";

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [favorites, setFavorites] = useState<Product[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Cargar favoritos del localStorage y validarlos contra Supabase
  useEffect(() => {
    let isMounted = true;

    async function loadAndValidateFavorites() {
      try {
        const savedFavorites = window.localStorage.getItem(
          FAVORITES_STORAGE_KEY
        );

        if (!savedFavorites) {
          if (isMounted) setFavorites([]);
          return;
        }

        const parsedFavorites = JSON.parse(savedFavorites);

        if (!Array.isArray(parsedFavorites) || parsedFavorites.length === 0) {
          if (isMounted) setFavorites([]);
          return;
        }

        const ids = parsedFavorites
          .map((p: Partial<Product>) => Number(p.id))
          .filter((id) => !Number.isNaN(id));

        if (ids.length === 0) {
          if (isMounted) setFavorites([]);
          return;
        }

        const { data, error } = await supabase
          .from("productos")
          .select("*")
          .in("id", ids)
          .eq("active", true);

        if (error || !data) {
          if (isMounted) {
            setFavorites(parsedFavorites as Product[]);
          }
          return;
        }

        const validProducts: Product[] = data.map((p: Product) => ({
          ...p,
          href: `/tienda/producto/${p.id}`,
        }));

        if (isMounted) {
          setFavorites(validProducts);
        }
      } catch {
        if (isMounted) setFavorites([]);
      } finally {
        if (isMounted) setIsLoaded(true);
      }
    }

    loadAndValidateFavorites();

    return () => {
      isMounted = false;
    };
  }, []);

  // Guardar en localStorage cada vez que cambien los favoritos
  useEffect(() => {
    if (!isLoaded) return;

    try {
      window.localStorage.setItem(
        FAVORITES_STORAGE_KEY,
        JSON.stringify(favorites)
      );
    } catch {
      // Los favoritos siguen funcionando durante la sesión.
    }
  }, [favorites, isLoaded]);

  const isFavorite = (productId: number) => {
    return favorites.some((product) => product.id === productId);
  };

  const toggleFavorite = (product: Product) => {
    setFavorites((currentFavorites) => {
      const alreadyFavorite = currentFavorites.some(
        (item) => item.id === product.id
      );

      if (alreadyFavorite) {
        return currentFavorites.filter((item) => item.id !== product.id);
      }

      return [
        ...currentFavorites,
        {
          ...product,
          href: product.href || `/tienda/producto/${product.id}`,
        },
      ];
    });
  };

  const removeFavorite = (productId: number) => {
    setFavorites((currentFavorites) =>
      currentFavorites.filter((item) => item.id !== productId)
    );
  };

  const clearFavorites = () => {
    setFavorites([]);
  };

  const favoriteIds = useMemo(
    () => favorites.map((product) => product.id),
    [favorites]
  );

  const value = {
    favorites,
    favoriteIds,
    totalFavorites: favorites.length,
    isFavorite,
    toggleFavorite,
    removeFavorite,
    clearFavorites,
  };

  return (
    <FavoritesContext.Provider value={value}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const context = useContext(FavoritesContext);

  if (!context) {
    throw new Error(
      "useFavorites debe utilizarse dentro de FavoritesProvider"
    );
  }

  return context;
}