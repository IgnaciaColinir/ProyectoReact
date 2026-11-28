import React, { useState, useEffect, useCallback } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import axios from "axios";
import "./global.css";
import { HomePage } from "./pages/HomePage";
import { ShopPage } from "./pages/ShopPage";
import { DetallePage } from "./pages/detalleProduct/DetallePage";
import { CarritoPage } from "./pages/Carrito/CarritoPage";
/* Login -Register -Contact */
import Login from "./pages/login/Login";
import Register from "./pages/register/Register";
import Contact from "./pages/contact/Contact";
import Admin from "./pages/admin/Admin";

import { TodosLosProductos } from "./mocks/productos";
import { mockCategorias } from "./mocks/categorias";
import { mockProductos } from "./mocks/mockProductos";

const API_BASE = "http://localhost:8080/api";

const obtenerId = (item, campoAlternativo) =>
  item?.id ?? item?.[campoAlternativo] ?? "";

const mapearProductosTienda = (
  productosApi = [],
  imagenesApi = [],
  categoriasApi = [],
  marcasApi = [],
) => {
  const imagenesPorProducto = new Map();

  for (const img of imagenesApi) {
    const prodId =
      img?.idProducto ?? img?.producto?.idProducto ?? img?.producto?.id;
    if (prodId == null) continue;
    const lista = imagenesPorProducto.get(String(prodId)) ?? [];
    lista.push(img);
    imagenesPorProducto.set(String(prodId), lista);
  }

  const categoriasPorId = new Map(
    categoriasApi.map((cat) => [
      String(obtenerId(cat, "idCategoria")),
      cat.nombre ?? cat.nombreCategoria ?? "",
    ]),
  );

  const marcasPorId = new Map(
    marcasApi.map((marca) => [
      String(obtenerId(marca, "idMarca")),
      marca.nombre ?? marca.nombreMarca ?? marca.descripcion ?? "",
    ]),
  );

  return productosApi.map((prod) => {
    const id = obtenerId(prod, "idProducto");
    const imgsOrdenadas = [
      ...(imagenesPorProducto.get(String(id)) ?? []),
    ].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));

    const principal =
      imgsOrdenadas.find((item) => Boolean(item.esPrincipal)) ??
      imgsOrdenadas[0];

    const idCat =
      prod.idCategoria ?? prod.categoria?.idCategoria ?? prod.categoria?.id ?? "";
    const idMar =
      prod.idMarca ?? prod.marca?.idMarca ?? prod.marca?.id ?? "";

    const nombreCategoria =
      prod.nombreCategoria ??
      prod.categoria?.nombre ??
      categoriasPorId.get(String(idCat)) ??
      prod.category ??
      "";

    const marcaDirecta =
      typeof prod.marca === "string"
        ? prod.marca
        : prod.marca?.nombre ??
          prod.marca?.nombreMarca ??
          prod.nombreMarca ??
          prod.marcaNombre ??
          prod.nombre_marca ??
          "";

    const marcaProducto =
      (typeof marcaDirecta === "string" ? marcaDirecta.trim() : "") ||
      marcasPorId.get(String(idMar)) ||
      "";

    const nombreProducto = prod.nombre ?? prod.name ?? prod.titulo ?? "";
    const precioProducto = Number(prod.precio ?? prod.price ?? 0);
    const imagenPrincipal =
      principal?.urlImagen ?? prod.image ?? imgsOrdenadas[0]?.urlImagen ?? "";
    const listaImagenes = imgsOrdenadas.map((item) => item.urlImagen);

    return {
      id,
      code: prod.codigoSku ?? prod.code ?? "",
      name: nombreProducto,
      titulo: nombreProducto,
      description: prod.descripcion ?? prod.description ?? "",
      price: precioProducto,
      precio: precioProducto,
      stock: prod.stock ?? 0,
      criticalStock: prod.stockCritico ?? prod.criticalStock ?? 0,
      idCategoria: idCat ? String(idCat) : "",
      idMarca: idMar ? String(idMar) : "",
      category: nombreCategoria,
      categoria: nombreCategoria,
      marca: marcaProducto,
      nombreMarca: marcaProducto,
      image: imagenPrincipal,
      imagenes:
        listaImagenes.length > 0
          ? listaImagenes
          : imagenPrincipal
            ? [imagenPrincipal]
            : [],
      visible: prod.visible !== undefined ? Boolean(prod.visible) : true,
    };
  });
};

function App() {
  const location = useLocation();

  const [productosCatalogo, setProductosCatalogo] =
    useState(TodosLosProductos);

  const [carrito, setCarrito] = useState(() => {
    const carritoGuardado = localStorage.getItem("velvetique_carrito");
    return carritoGuardado ? JSON.parse(carritoGuardado) : [];
  });

  const cargarProductosBackend = useCallback(async () => {
    try {
      const [resProd, resImg, resCat, resMarca] = await Promise.allSettled([
        axios.get(`${API_BASE}/productos`),
        axios.get(`${API_BASE}/imagenes-producto`),
        axios.get(`${API_BASE}/categorias`),
        axios.get(`${API_BASE}/marcas`),
      ]);

      const prods =
        resProd.status === "fulfilled" && Array.isArray(resProd.value.data)
          ? resProd.value.data
          : [];
      const imgs =
        resImg.status === "fulfilled" && Array.isArray(resImg.value.data)
          ? resImg.value.data
          : [];
      const cats =
        resCat.status === "fulfilled" && Array.isArray(resCat.value.data)
          ? resCat.value.data
          : [];
      const marcas =
        resMarca.status === "fulfilled" && Array.isArray(resMarca.value.data)
          ? resMarca.value.data
          : [];

      if (prods.length > 0) {
        setProductosCatalogo(
          mapearProductosTienda(prods, imgs, cats, marcas),
        );
      }
    } catch (error) {
      console.error("Error al cargar productos en la tienda:", error);
    }
  }, []);

  useEffect(() => {
    cargarProductosBackend();
  }, [cargarProductosBackend, location.pathname]);

  useEffect(() => {
    localStorage.setItem("velvetique_carrito", JSON.stringify(carrito));
  }, [carrito]);

  const agregarAlCarrito = (producto, cantidadSeleccionada) => {
    setCarrito((prevCarrito) => {
      const productoExistente = prevCarrito.find(
        (item) => item.id === producto.id,
      );

      if (productoExistente) {
        return prevCarrito.map((item) =>
          item.id === producto.id
            ? {
                ...item,
                cantidad: item.cantidad + Number(cantidadSeleccionada),
              }
            : item,
        );
      } else {
        return [
          ...prevCarrito,
          { ...producto, cantidad: Number(cantidadSeleccionada) },
        ];
      }
    });
    alert("¡Producto añadido al carrito con éxito!");
  };

  return (
    <Routes>
      <Route
        path="/"
        element={
          <HomePage
            productos={mockProductos}
            categorias={mockCategorias}
            todosLosProductos={productosCatalogo}
          />
        }
      />
      <Route
        path="/shop"
        element={<ShopPage todosLosProductos={productosCatalogo} />}
      />
      <Route
        path="/producto/:id"
        element={
          <DetallePage
            todosLosProductos={productosCatalogo}
            agregarAlCarrito={agregarAlCarrito}
          />
        }
      />
      <Route
        path="/carrito"
        element={<CarritoPage carrito={carrito} setCarrito={setCarrito} />}
      />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/admin" element={<Admin />} />
    </Routes>
  );
}

export default App;