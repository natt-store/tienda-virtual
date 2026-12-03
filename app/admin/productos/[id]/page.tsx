"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/supabase";

function IconBack() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
      <path d="M19 12H5M11 6L5 12L11 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconUpload() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
      <path d="M12 16V4M7 9L12 4L17 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 17V19C4 20.1 4.9 21 6 21H18C19.1 21 20 20.1 20 19V17" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
      <path d="M5 7H19" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M9 7V5.5C9 4.67 9.67 4 10.5 4H13.5C14.33 4 15 4.67 15 5.5V7" stroke="currentColor" strokeWidth="1.7" />
      <path d="M7 7L8 20H16L17 7" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}

const SECCIONES_DISPONIBLES = ["Maquillaje", "Hogar", "Papelería", "Temporada", "Mascotas"];

export default function EditarProductoPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params?.id);

  const [form, setForm] = useState({
    name: "",
    section: [] as string[],
    category: "",
    price: "",
    precio_costo: "",
    stock: "0",
    stock_minimo: "5",
    description: "",
    badge: "",
    image: "",
    active: true,
    destacado: false,
    recomendado: false,
  });

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const isInitialLoaded = useRef(false);

  useEffect(() => {
    async function loadProduct() {
      if (!id) return;
      setLoading(true);

      const { data, error } = await supabase
        .from("productos")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error || !data) {
        setError("Producto no encontrado.");
        setLoading(false);
        return;
      }

      const seccionesArray = data.section
        ? data.section.split(",").map((s: string) => s.trim())
        : ["Maquillaje"];

      setForm({
        name: data.name || "",
        section: seccionesArray,
        category: data.category || "",
        price: String(data.price || ""),
        precio_costo: String(data.precio_costo || ""),
        stock: String(data.stock || "0"),
        stock_minimo: String(data.stock_minimo || "5"),
        description: data.description || "",
        badge: data.badge || "",
        image: data.image || "",
        active: data.active ?? true,
        destacado: data.destacado ?? false,
        recomendado: data.recomendado ?? false,
      });

      isInitialLoaded.current = true;
      setLoading(false);
    }

    loadProduct();
  }, [id]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value, type } = e.target as any;
    const checked = (e.target as HTMLInputElement).checked;

    setForm((f) => ({
      ...f,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSectionToggle = (secNombre: string) => {
    setForm((prev) => {
      const existe = prev.section.includes(secNombre);
      let nuevoArray = [...prev.section];
      if (existe) {
        if (nuevoArray.length > 1) {
          nuevoArray = nuevoArray.filter((s) => s !== secNombre);
        }
      } else {
        nuevoArray.push(secNombre);
      }
      return { ...prev, section: nuevoArray };
    });
  };

  const comprimirImagen = (file: File, maxAncho = 1400, calidad = 0.85): Promise<Blob | File> => {
    return new Promise((resolve) => {
      if (file.type === "image/gif" || file.size < 250 * 1024) {
        resolve(file);
        return;
      }

      const img = new Image();
      const url = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(url);

        let { width, height } = img;
        if (width > maxAncho) {
          height = Math.round((height * maxAncho) / width);
          width = maxAncho;
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) {
              resolve(file);
            } else {
              resolve(blob);
            }
          },
          "image/jpeg",
          calidad
        );
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(file);
      };

      img.src = url;
    });
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError("");

    try {
      const archivoOptimizado = await comprimirImagen(file);

      const formData = new FormData();
      formData.append("file", archivoOptimizado, file.name);
      formData.append("upload_preset", "natt_store_unsigned");
      formData.append("folder", "natt-store");

      const res = await fetch("https://api.cloudinary.com/v1_1/ng5fgcjv/image/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok || !data.secure_url) {
        setError("Error al subir a Cloudinary: " + (data.error?.message || "Intenta de nuevo"));
        setUploading(false);
        return;
      }

      const urlOptimizada = data.secure_url.replace(
        "/image/upload/",
        "/image/upload/f_auto,q_auto:best/"
      );

      setForm((f) => ({ ...f, image: urlOptimizada }));
    } catch (err: any) {
      setError("Error al subir la imagen: " + (err?.message || "Error inesperado"));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.name.trim()) {
      setError("Escribe el nombre del producto.");
      return;
    }
    if (!form.category.trim()) {
      setError("Escribe una categoría.");
      return;
    }
    if (!form.price || Number(form.price) <= 0) {
      setError("Escribe un precio válido.");
      return;
    }
    if (!form.image) {
      setError("Sube o pega una imagen del producto.");
      return;
    }

    setSaving(true);

    const seccionesTexto = form.section.join(", ");

    const { error: updateError } = await supabase
      .from("productos")
      .update({
        name: form.name.trim(),
        section: seccionesTexto,
        category: form.category.trim(),
        price: Number(form.price),
        precio_costo: Number(form.precio_costo) || 0,
        image: form.image,
        description: form.description.trim() || null,
        badge: form.badge.trim() || null,
        stock: Number(form.stock) || 0,
        stock_minimo: Number(form.stock_minimo) || 5,
        active: form.active,
        destacado: form.destacado,
        recomendado: form.recomendado,
      })
      .eq("id", id);

    setSaving(false);

    if (updateError) {
      setError("Error al guardar: " + updateError.message);
      return;
    }

    router.push("/admin/productos");
  };

  const handleDelete = async () => {
    const confirm = window.confirm(
      `¿Borrar "${form.name}"? Esta acción no se puede deshacer.`
    );
    if (!confirm) return;

    setDeleting(true);

    const { error } = await supabase.from("productos").delete().eq("id", id);

    setDeleting(false);

    if (error) {
      alert("Error al borrar: " + error.message);
      return;
    }

    router.push("/admin/productos");
  };

  const inputClass =
    "w-full rounded-2xl border border-[#24191f]/10 bg-[#f9f4f0] px-4 py-3 text-sm font-medium text-[#24191f] placeholder:text-[#24191f]/30 outline-none transition focus:border-[#ff1493]/40 focus:bg-white";

  const ganancia =
    Number(form.price) > 0 && Number(form.precio_costo) >= 0
      ? Number(form.price) - Number(form.precio_costo)
      : 0;

  const margen =
    Number(form.price) > 0
      ? Math.round((ganancia / Number(form.price)) * 100)
      : 0;

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-40 animate-pulse rounded-[30px] bg-[#f5eee7]" />
        <div className="h-72 animate-pulse rounded-[26px] bg-[#f5eee7]" />
      </div>
    );
  }

  if (error && !form.name) {
    return (
      <div className="rounded-[26px] border border-dashed border-[#ff1493]/30 bg-white/60 py-16 text-center">
        <p className="text-sm font-bold text-[#ff1493]">{error}</p>
        <Link
          href="/admin/productos"
          className="mt-4 inline-flex rounded-full bg-[#ff1493] px-6 py-3 text-xs font-black text-white"
        >
          Volver a productos
        </Link>
      </div>
    );
  }

  return (
    <div className="relative space-y-5">
      <div className="relative overflow-hidden rounded-[30px] border border-white/60 bg-[#f7eee7] px-7 py-7 shadow-[0_20px_55px_rgba(105,55,65,0.12)] sm:px-9 sm:py-8">
        <div className="pointer-events-none absolute -left-20 top-0 h-56 w-56 rounded-full bg-[#ff1493]/12 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 bottom-0 h-56 w-56 rounded-full bg-[#00d9d9]/12 blur-3xl" />

        <div
          className="absolute left-0 right-0 top-0 h-[3px]"
          style={{
            background: "linear-gradient(90deg, #ff1493, #a83cff, #00d9d9)",
          }}
        />

        <div className="relative">
          <Link
            href="/admin/productos"
            className="mb-4 inline-flex items-center gap-2 text-[11px] font-bold text-[#67545d] transition hover:text-[#ff1493]"
          >
            <IconBack />
            Volver a productos
          </Link>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#ff1493]">
                Editar producto · ID {id}
              </p>
              <h1 className="mt-2 text-3xl font-black tracking-[-0.03em] text-[#24191f] sm:text-4xl">
                {form.name || "Producto"}
              </h1>
              <p className="mt-1 text-sm text-[#67545d]">
                Modifica la información y guarda los cambios.
              </p>
            </div>

            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="flex items-center gap-2 rounded-full border border-[#ff1493]/25 bg-white px-5 py-3 text-xs font-black text-[#ff1493] transition hover:bg-[#ff1493]/8 disabled:opacity-60"
            >
              <IconTrash />
              {deleting ? "Borrando..." : "Borrar producto"}
            </button>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <Card title="Información básica">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre del producto">
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Ej: Paleta de sombras Rosé"
                className={inputClass}
              />
            </Field>

            <Field label="Categoría (Escribe Maquillaje o Cuidado Personal)">
              <input
                type="text"
                name="category"
                value={form.category}
                onChange={handleChange}
                placeholder="Ej: Maquillaje o Cuidado Personal"
                className={inputClass}
              />
            </Field>

            {/* SECCIONES MÚLTIPLES CON CHECKBOXES */}
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-[#008f91]">
                Secciones donde aparecerá (Puedes marcar varias)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 rounded-2xl border border-[#24191f]/10 bg-[#f9f4f0] p-4">
                {SECCIONES_DISPONIBLES.map((sec) => {
                  const seleccionado = form.section.includes(sec);
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => handleSectionToggle(sec)}
                      className={`flex items-center gap-3 rounded-xl px-4 py-3 text-xs font-bold transition ${
                        seleccionado
                          ? "bg-[#ff1493] text-white shadow-md"
                          : "bg-white border border-[#24191f]/10 text-[#67545d] hover:bg-gray-50"
                      }`}
                    >
                      <span className={`flex h-4 w-4 items-center justify-center rounded border ${seleccionado ? "border-white bg-white text-[#ff1493]" : "border-gray-300 bg-white"}`}>
                        {seleccionado && "✓"}
                      </span>
                      {sec}
                    </button>
                  );
                })}
              </div>
            </div>

            <Field label="Badge (opcional)">
              <select
                name="badge"
                value={form.badge}
                onChange={handleChange}
                className={inputClass}
              >
                <option value="">Sin badge</option>
                <option value="Nuevo">Nuevo</option>
                <option value="Favorito">Favorito</option>
                <option value="Más vendido">Más vendido</option>
                <option value="Halloween">Halloween</option>
                <option value="Temporada">Temporada</option>
                <option value="Recomendado">Recomendado</option>
              </select>
            </Field>

            <div className="sm:col-span-2">
              <Field label="Descripción">
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  rows={3}
                  placeholder="Describe el producto..."
                  className={inputClass + " resize-none"}
                />
              </Field>
            </div>
          </div>
        </Card>

        <Card title="Imagen del producto">
          <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[#24191f]/10 bg-[#f9f4f0] shadow-inner">
              {form.image ? (
                <img
                  src={form.image}
                  alt={form.name || "Vista previa"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-[#67545d]">
                  <IconUpload />
                  <p className="text-[11px] font-bold">Sin imagen</p>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <Field label="Subir nueva imagen">
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#ff1493]/25 bg-[#f9f4f0] px-4 py-4 text-xs font-bold text-[#ff1493] transition hover:border-[#ff1493]/50 hover:bg-[#ff1493]/5">
                  {uploading ? "Subiendo..." : "Seleccionar imagen"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleUpload}
                    className="hidden"
                    disabled={uploading}
                  />
                </label>
              </Field>

              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-[#24191f]/10" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#67545d]">
                  o
                </span>
                <span className="h-px flex-1 bg-[#24191f]/10" />
              </div>

              <Field label="Pegar URL de imagen">
                <input
                  type="text"
                  name="image"
                  value={form.image}
                  onChange={handleChange}
                  placeholder="https://..."
                  className={inputClass}
                />
              </Field>
            </div>
          </div>
        </Card>

        <Card title="Precio, costo y stock">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Precio de venta (COP)">
              <input
                type="number"
                name="price"
                value={form.price}
                onChange={handleChange}
                placeholder="0"
                className={inputClass}
              />
            </Field>

            <Field label="Precio de costo (COP)">
              <input
                type="number"
                name="precio_costo"
                value={form.precio_costo}
                onChange={handleChange}
                placeholder="0"
                className={inputClass}
              />
            </Field>

            <Field label="Stock">
              <input
                type="number"
                name="stock"
                value={form.stock}
                onChange={handleChange}
                placeholder="0"
                className={inputClass}
              />
            </Field>

            <Field label="Stock mínimo (alerta)">
              <input
                type="number"
                name="stock_minimo"
                value={form.stock_minimo}
                onChange={handleChange}
                placeholder="5"
                className={inputClass}
              />
            </Field>
          </div>

          {Number(form.price) > 0 && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#00bfc0]/25 bg-[#00bfc0]/5 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#008f91]">
                  Ganancia por unidad
                </p>
                <p className="mt-1 text-lg font-black text-[#008f91]">
                  {new Intl.NumberFormat("es-CO", {
                    style: "currency",
                    currency: "COP",
                    maximumFractionDigits: 0,
                  }).format(ganancia)}
                </p>
              </div>

              <div className="rounded-2xl border border-[#a83cff]/25 bg-[#a83cff]/5 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#a83cff]">
                  Margen de ganancia
                </p>
                <p className="mt-1 text-lg font-black text-[#a83cff]">
                  {margen}%
                </p>
              </div>
            </div>
          )}
        </Card>

        <Card title="Opciones">
          <div className="space-y-3">
            <Toggle
              label="Producto activo"
              hint="Visible en la tienda"
              name="active"
              checked={form.active}
              onChange={handleChange}
            />
            <Toggle
              label="Destacado"
              hint="Aparece en 'Los más vendidos' del Home"
              name="destacado"
              checked={form.destacado}
              onChange={handleChange}
            />
            <Toggle
              label="Recomendado"
              hint="Aparece en 'Recomendados' del Home"
              name="recomendado"
              checked={form.recomendado}
              onChange={handleChange}
            />
          </div>
        </Card>

        {error && (
          <div className="rounded-2xl border border-[#ff1493]/25 bg-[#ff1493]/8 px-5 py-4 text-sm font-bold text-[#ff1493]">
            {error}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          <Link
            href="/admin/productos"
            className="rounded-full border border-[#24191f]/10 bg-white px-6 py-3.5 text-sm font-bold text-[#67545d] transition hover:bg-[#f5eee7]"
          >
            Cancelar
          </Link>

          <button
            type="submit"
            disabled={saving || uploading}
            className="rounded-full bg-[#ff1493] px-8 py-3.5 text-sm font-black text-white shadow-[0_10px_25px_rgba(255,20,147,0.3)] transition hover:-translate-y-0.5 hover:bg-[#ff2fa4] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-[26px] border border-white/60 bg-white/80 p-6 backdrop-blur-md">
      <div
        className="absolute left-0 right-0 top-0 h-[3px]"
        style={{
          background: "linear-gradient(90deg, #ff1493, #a83cff, #00d9d9)",
        }}
      />
      <h2 className="mb-5 text-base font-black text-[#24191f]">{title}</h2>
      {children}
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-[#008f91]">
        {label}
      </label>
      {children}
    </div>
  );
}

function Toggle({
  label,
  hint,
  name,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  name: string;
  checked: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#24191f]/8 bg-[#f9f4f0] px-4 py-3 transition hover:bg-white">
      <div>
        <p className="text-xs font-bold text-[#24191f]">{label}</p>
        <p className="text-[10px] text-[#67545d]">{hint}</p>
      </div>
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={onChange}
        className="h-5 w-5 accent-[#ff1493]"
      />
    </label>
  );
}