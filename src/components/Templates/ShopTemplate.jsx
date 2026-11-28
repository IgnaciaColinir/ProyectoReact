import React, { useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { Header } from "../organisms/Header";
import { Footer } from "../organisms/Footer";
import { ProductCard } from "../molecules/ProductCard";

const obtenerCategoriaProducto = (producto) => {
  const raw =
    producto?.category ??
    producto?.categoria?.nombre ??
    producto?.nombreCategoria ??
    producto?.categoria ??
    "";
  return typeof raw === "string" ? raw.trim() : "";
};

const obtenerMarcaProducto = (producto) => {
  const raw =
    producto?.marca ??
    producto?.nombreMarca ??
    producto?.marca?.nombre ??
    producto?.marca?.nombreMarca ??
    producto?.marcaNombre ??
    producto?.nombre_marca ??
    "";
  return typeof raw === "string" ? raw.trim() : "";
};

const normalizarClaveCategoria = (nombreCategoria) =>
  nombreCategoria.trim().toLowerCase();

export const ShopTemplate = ({ todosLosProductos = [] }) => {
  const location = useLocation();

  const productosVisibles = useMemo(() => {
    if (!Array.isArray(todosLosProductos)) return [];
    return todosLosProductos.filter(
      (prod) => prod && (prod.visible === undefined || Boolean(prod.visible)),
    );
  }, [todosLosProductos]);

  const categorias = useMemo(() => {
    const mapaCategorias = new Map();

    for (const prod of productosVisibles) {
      const catNombre = obtenerCategoriaProducto(prod);
      if (!catNombre) continue;

      const clave = normalizarClaveCategoria(catNombre);
      if (!mapaCategorias.has(clave)) {
        mapaCategorias.set(clave, catNombre);
      }
    }

    return Array.from(mapaCategorias.values());
  }, [productosVisibles]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const categoryParam = params.get("category");

    if (!categoryParam) return;

    const objetivo = normalizarClaveCategoria(categoryParam.replace(/-/g, " "));
    const seccionCoincidente = categorias.find(
      (cat) => normalizarClaveCategoria(cat) === objetivo,
    );

    const idCandidato = seccionCoincidente
      ? `section-${normalizarClaveCategoria(seccionCoincidente)}`
      : `section-${objetivo}`;

    const sectionElement =
      document.getElementById(idCandidato) ||
      document.getElementById(
        `section-${categoryParam.replace(/-/g, " ").toUpperCase()}`,
      );

    if (sectionElement) {
      sectionElement.scrollIntoView({ behavior: "smooth" });
    }
  }, [location.search, categorias]);

  return (
    <div className="home-layout">
      <Header />

      <main className="shop-container">
        {categorias.length === 0 ? (
          <section className="shop-category-section">
            <p className="shop-empty-message">
              No hay productos disponibles por el momento.
            </p>
          </section>
        ) : (
          categorias.map((catName) => {
            const claveCat = normalizarClaveCategoria(catName);
            const categoriaProductos = productosVisibles.filter(
              (p) =>
                normalizarClaveCategoria(obtenerCategoriaProducto(p)) ===
                claveCat,
            );
            const sectionId = `section-${claveCat}`;

            return (
              <section
                key={claveCat}
                id={sectionId}
                className="shop-category-section"
              >
                <div className="category-header">
                  <h2 className="category-header-title">{catName}</h2>
                  <hr className="category-header-line" />
                </div>

                <div className="shop-product-grid">
                  {categoriaProductos.map((producto, index) => {
                    const keyProducto =
                      producto.id ??
                      producto.idProducto ??
                      producto.code ??
                      `${claveCat}-${index}`;

                    const imagenes =
                      Array.isArray(producto.imagenes) &&
                      producto.imagenes.length > 0
                        ? producto.imagenes
                        : producto.image
                          ? [producto.image]
                          : [];

                    return (
                      <ProductCard
                        key={keyProducto}
                        id={producto.id ?? producto.idProducto}
                        image={producto.image ?? imagenes[0] ?? ""}
                        imagenes={imagenes}
                        titulo={
                          producto.titulo ?? producto.name ?? producto.nombre ?? ""
                        }
                        marca={obtenerMarcaProducto(producto)}
                        precio={producto.precio ?? producto.price ?? 0}
                      />
                    );
                  })}
                </div>
              </section>
            );
          })
        )}
      </main>

      <Footer />
    </div>
  );
};