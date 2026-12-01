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

const normalizarTexto = (valor) =>
  typeof valor === "string" ? valor.trim() : "";

const normalizarId = (valor) =>
  valor !== undefined && valor !== null && String(valor).trim() !== ""
    ? String(valor).trim()
    : "";

const obtenerId = (item, campoAlternativo) =>
  normalizarId(
    item?.id ??
      item?.[campoAlternativo] ??
      item?.id_marca ??
      item?.id_categoria ??
      item?.id_producto,
  );

const mapearProductosTienda = (
  productosApi = [],
  imagenesApi = [],
  categoriasApi = [],
  marcasApi = [],
) => {
  const imagenesPorProducto = new Map();

  for (const img of imagenesApi) {
    const prodId = normalizarId(
      img?.idProducto ??
        img?.id_producto ??
        img?.producto?.idProducto ??
        img?.producto?.id_producto ??
        img?.producto?.id,
    );
    if (!prodId) continue;

    const lista = imagenesPorProducto.get(prodId) ?? [];
    lista.push(img);
    imagenesPorProducto.set(prodId, lista);
  }

  const categoriasPorId = new Map(
    categoriasApi.map((cat) => [
      obtenerId(cat, "idCategoria"),
      normalizarTexto(
        cat.nombre ?? cat.nombreCategoria ?? cat.nombre_categoria,
      ),
    ]),
  );

  const marcasPorId = new Map(
    marcasApi.map((marca) => [
      obtenerId(marca, "idMarca"),
      normalizarTexto(
        marca.nombre ??
          marca.nombreMarca ??
          marca.nombre_marca ??
          marca.descripcion,
      ),
    ]),
  );

  return productosApi.map((prod) => {
    const id = obtenerId(prod, "idProducto");
    const imgsOrdenadas = [...(imagenesPorProducto.get(id) ?? [])].sort(
      (a, b) => (a.orden ?? 0) - (b.orden ?? 0),
    );

    const principal =
      imgsOrdenadas.find(
        (item) => Boolean(item.esPrincipal ?? item.es_principal),
      ) ?? imgsOrdenadas[0];

    const idCat = normalizarId(
      prod.idCategoria ??
        prod.id_categoria ??
        prod.categoria?.idCategoria ??
        prod.categoria?.id_categoria ??
        prod.categoria?.id,
    );

    const idMar = normalizarId(
      prod.idMarca ??
        prod.id_marca ??
        prod.marca?.idMarca ??
        prod.marca?.id_marca ??
        prod.marca?.id,
    );

    const nombreCategoria =
      normalizarTexto(
        prod.nombreCategoria ??
          prod.nombre_categoria ??
          prod.categoria?.nombre ??
          prod.category,
      ) ||
      categoriasPorId.get(idCat) ||
      "";

    const marcaDirecta =
      typeof prod.marca === "string"
        ? prod.marca
        : (prod.marca?.nombre ??
          prod.marca?.nombreMarca ??
          prod.marca?.nombre_marca ??
          prod.nombreMarca ??
          prod.marcaNombre ??
          prod.nombre_marca ??
          "");

    const marcaProducto =
      normalizarTexto(marcaDirecta) || marcasPorId.get(idMar) || "";

    const nombreProducto = normalizarTexto(
      prod.nombre ?? prod.name ?? prod.titulo,
    );
    const precioProducto = Number(prod.precio ?? prod.price ?? 0);
    const imagenPrincipal =
      principal?.urlImagen ??
      principal?.url_imagen ??
      prod.image ??
      imgsOrdenadas[0]?.urlImagen ??
      imgsOrdenadas[0]?.url_imagen ??
      "";
    const listaImagenes = imgsOrdenadas
      .map((item) => item.urlImagen ?? item.url_imagen)
      .filter(Boolean);

    return {
      id,
      code: prod.codigoSku ?? prod.codigo_sku ?? prod.code ?? "",
      name: nombreProducto,
      titulo: nombreProducto,
      description: prod.descripcion ?? prod.description ?? "",
      price: precioProducto,
      precio: precioProducto,
      stock: prod.stock ?? 0,
      criticalStock:
        prod.stockCritico ?? prod.stock_critico ?? prod.criticalStock ?? 0,
      idCategoria: idCat,
      idMarca: idMar,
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

  const finalizarCompra = async (itemsComprados = carrito) => {
    if (!Array.isArray(itemsComprados) || itemsComprados.length === 0) return;

    const cantidadesPorId = new Map();
    for (const item of itemsComprados) {
      const idProd = String(item.id);
      const cant = Number(item.cantidad ?? 0);
      cantidadesPorId.set(idProd, (cantidadesPorId.get(idProd) ?? 0) + cant);
    }

    setProductosCatalogo((prevProductos) =>
      prevProductos.map((prod) => {
        const descontar = cantidadesPorId.get(String(prod.id)) ?? 0;
        if (descontar <= 0) return prod;

        const stockActual = Number(prod.stock ?? 0);
        return {
          ...prod,
          stock: Math.max(0, stockActual - descontar),
        };
      }),
    );

    const usuarioGuardado = JSON.parse(
      localStorage.getItem("velvetique_usuario") || "null",
    );
    const idUsuario =
      usuarioGuardado?.idUsuario ?? usuarioGuardado?.id ?? null;

    const total = itemsComprados.reduce(
      (acc, item) => acc + Number(item.precio ?? item.price ?? 0) * Number(item.cantidad ?? 0),
      0,
    );

    if (idUsuario) {
      try {
        await axios.post(`${API_BASE}/carritos/comprar`, {
          idUsuario: Number(idUsuario),
          idDireccion: null,
          fechaCompra: new Date().toISOString(),
          total,
          estado: "COMPRADO",
          metodoPago: "TARJETA",
          estadoPago: "PAGADO",
          items: itemsComprados.map((item) => ({
            idProducto: Number(item.id),
            cantidad: Number(item.cantidad ?? 0),
          })),
        });
        await cargarProductosBackend();
      } catch (error) {
        console.error("Error al registrar compra y descontar stock en backend:", error);
      }
    }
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
        element={
          <CarritoPage
            carrito={carrito}
            setCarrito={setCarrito}
            onFinalizarCompra={finalizarCompra}
          />
        }
      />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/admin" element={<Admin />} />
    </Routes>
  );
}

export default App;