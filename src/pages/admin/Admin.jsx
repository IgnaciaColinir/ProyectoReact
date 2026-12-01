import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { validarProducto } from "../../services/validarProducto";
import { validarUsuario } from "../../services/validarUsuario";
import "./Admin.scss";
import {
  adminStorage,
  productosIniciales,
  usuariosIniciales,
} from "../../services/adminStorage";

const API_BASE = "http://localhost:8080/api";
const IMGBB_API_KEY =
  import.meta.env?.VITE_IMGBB_API_KEY || "443194d9957621c84e3d1cabb29cf4b3";

const productoVacio = {
  id: "",
  code: "",
  name: "",
  description: "",
  price: "",
  stock: "",
  criticalStock: "",
  category: "",
  idCategoria: "",
  idMarca: "",
  image: "",
};

const usuarioVacio = {
  id: "",
  run: "",
  name: "",
  lastname: "",
  email: "",
  birthdate: "",
  role: "",
  region: "",
  commune: "",
  address: "",
};

const obtenerId = (item, campoAlternativo) =>
  item?.id ?? item?.[campoAlternativo] ?? "";

const generarSiguienteCodigoProducto = (listaProductos = [], prefijo = "VLQ") => {
  const regex = new RegExp(`^${prefijo}[-_]?(\\d+)$`, "i");

  let maxNumero = 0;
  for (const prod of listaProductos) {
    const codigoActual = String(prod?.code ?? prod?.codigoSku ?? "").trim();
    const match = codigoActual.match(regex);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!Number.isNaN(num) && num > maxNumero) {
        maxNumero = num;
      }
    }
  }

  const siguienteNumero = String(maxNumero + 1).padStart(3, "0");
  return `${prefijo}-${siguienteNumero}`;
};

const mapearProductosConImagenes = (
  productosApi = [],
  imagenesApi = [],
  categoriasApi = [],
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
      cat.nombre,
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

    return {
      id,
      code: prod.codigoSku ?? prod.code ?? "",
      name: prod.nombre ?? prod.name ?? "",
      description: prod.descripcion ?? prod.description ?? "",
      price: prod.precio ?? prod.price ?? 0,
      stock: prod.stock ?? 0,
      criticalStock: prod.stockCritico ?? prod.criticalStock ?? 0,
      idCategoria: idCat ? String(idCat) : "",
      idMarca: idMar ? String(idMar) : "",
      category:
        prod.nombreCategoria ??
        prod.categoria?.nombre ??
        categoriasPorId.get(String(idCat)) ??
        prod.category ??
        "",
      image: principal?.urlImagen ?? prod.image ?? "",
      imagenes: imgsOrdenadas.map((item) => item.urlImagen),
      visible: prod.visible !== undefined ? Boolean(prod.visible) : true,
    };
  });
};

const subirImagenOUrlAImgBB = async (origen) => {
  if (!origen) return "";

  if (typeof origen === "string") {
    const limpia = origen.trim();
    if (!limpia) return "";
    if (limpia.startsWith("https://i.ibb.co/")) {
      return limpia;
    }

    const formData = new FormData();
    formData.append("image", limpia);

    const respuesta = await axios.post(
      `https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`,
      formData,
    );

    if (respuesta.data?.success && respuesta.data?.data?.url) {
      return respuesta.data.data.url;
    }
    throw new Error("ImgBB no devolvió una URL válida para el enlace.");
  }

  const formData = new FormData();
  formData.append("image", origen);

  const respuesta = await axios.post(
    `https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`,
    formData,
  );

  if (respuesta.data?.success && respuesta.data?.data?.url) {
    return respuesta.data.data.url;
  }
  throw new Error("ImgBB no devolvió una URL válida para el archivo.");
};

const Admin = () => {
  const navigate = useNavigate();

  const [vista, setVista] = useState("inicio");
  const [productos, setProductos] = useState(() =>
    adminStorage.get("velvetique_productos", productosIniciales),
  );
  const [usuarios, setUsuarios] = useState(() =>
    adminStorage.get("velvetique_usuarios", usuariosIniciales),
  );
  const [categoriasApi, setCategoriasApi] = useState([]);
  const [marcasApi, setMarcasApi] = useState([]);

  const [formProducto, setFormProducto] = useState(null);
  const [errorProducto, setErrorProducto] = useState("");
  const [formUsuario, setFormUsuario] = useState(null);
  const [errorUsuario, setErrorUsuario] = useState("");
  const [subiendoImg, setSubiendoImg] = useState(false);
  const [guardandoProducto, setGuardandoProducto] = useState(false);

  let sesion = null;
  try {
    sesion = JSON.parse(sessionStorage.getItem("velvetique_admin"));
  } catch (error) {
    sesion = null;
  }

  const persistirProductos = useCallback((nuevos) => {
    setProductos(nuevos);
    adminStorage.set("velvetique_productos", nuevos);
  }, []);

  const cargarDatosBackend = useCallback(async () => {
    try {
      const [resCat, resMarca, resProd, resImg] = await Promise.all([
        axios.get(`${API_BASE}/categorias`),
        axios.get(`${API_BASE}/marcas`),
        axios.get(`${API_BASE}/productos`),
        axios.get(`${API_BASE}/imagenes-producto`),
      ]);

      const cats = Array.isArray(resCat.data) ? resCat.data : [];
      const marcas = Array.isArray(resMarca.data) ? resMarca.data : [];
      const prods = Array.isArray(resProd.data) ? resProd.data : [];
      const imgs = Array.isArray(resImg.data) ? resImg.data : [];

      setCategoriasApi(cats);
      setMarcasApi(marcas);

      if (prods.length > 0) {
        persistirProductos(mapearProductosConImagenes(prods, imgs, cats));
      }
    } catch (error) {
      console.error("Error al cargar datos desde el backend:", error);
    }
  }, [persistirProductos]);

  useEffect(() => {
    cargarDatosBackend();
  }, [cargarDatosBackend]);

  const productosCriticos = productos.filter(
    (producto) => producto.stock <= producto.criticalStock,
  ).length;

  const titulo = vista.charAt(0).toUpperCase() + vista.slice(1);

  const cerrarSesion = () => {
    sessionStorage.removeItem("velvetique_admin");
    navigate("/login");
  };

  // ---------- Subir Imagen a ImgBB (Archivo o URL) ----------
  const manejarSubidaImagenAdmin = async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;

    setSubiendoImg(true);
    setErrorProducto("");

    try {
      const urlPublica = await subirImagenOUrlAImgBB(archivo);
      setFormProducto((prev) => ({
        ...prev,
        image: urlPublica,
      }));
    } catch (error) {
      console.error("Error al subir archivo a ImgBB:", error);
      setErrorProducto("No se pudo subir el archivo a ImgBB.");
    } finally {
      setSubiendoImg(false);
      e.target.value = "";
    }
  };

  const manejarSubidaUrlImgBB = async () => {
    const urlActual = formProducto?.image?.trim();
    if (!urlActual) {
      setErrorProducto("Pega primero el enlace de la imagen.");
      return;
    }

    setSubiendoImg(true);
    setErrorProducto("");

    try {
      const urlImgBB = await subirImagenOUrlAImgBB(urlActual);
      setFormProducto((prev) => ({
        ...prev,
        image: urlImgBB,
      }));
    } catch (error) {
      console.error("Error al subir enlace a ImgBB:", error);
      setErrorProducto(
        "No se pudo subir el enlace a ImgBB. Verifica que sea una URL directa de imagen.",
      );
    } finally {
      setSubiendoImg(false);
    }
  };

  // ---------- Productos ----------
  const nuevoProducto = () => {
    const primeraCategoria = categoriasApi[0]
      ? String(obtenerId(categoriasApi[0], "idCategoria"))
      : "";
    const primeraMarca = marcasApi[0]
      ? String(obtenerId(marcasApi[0], "idMarca"))
      : "";
    const nombrePrimeraCategoria = categoriasApi[0]?.nombre ?? "";
    const codigoAutogenerado = generarSiguienteCodigoProducto(productos, "VLQ");

    setFormProducto({
      ...productoVacio,
      code: codigoAutogenerado,
      idCategoria: primeraCategoria,
      idMarca: primeraMarca,
      category: nombrePrimeraCategoria,
    });
    setErrorProducto("");
  };

  const editarProducto = (producto) => {
    const categoriaCoincidente = categoriasApi.find(
      (c) =>
        String(obtenerId(c, "idCategoria")) === String(producto.idCategoria) ||
        c.nombre === producto.category,
    );
    const marcaCoincidente = marcasApi.find(
      (m) => String(obtenerId(m, "idMarca")) === String(producto.idMarca),
    );

    setFormProducto({
      ...productoVacio,
      ...producto,
      idCategoria: producto.idCategoria
        ? String(producto.idCategoria)
        : categoriaCoincidente
          ? String(obtenerId(categoriaCoincidente, "idCategoria"))
          : "",
      idMarca: producto.idMarca
        ? String(producto.idMarca)
        : marcaCoincidente
          ? String(obtenerId(marcaCoincidente, "idMarca"))
          : "",
    });
    setErrorProducto("");
  };

  const cancelarProducto = () => {
    setFormProducto(null);
    setErrorProducto("");
  };

  const cambiarProducto = (event) => {
    const { name, value } = event.target;

    if (name === "idCategoria") {
      const catSeleccionada = categoriasApi.find(
        (c) => String(obtenerId(c, "idCategoria")) === String(value),
      );
      setFormProducto((prev) => ({
        ...prev,
        idCategoria: value,
        category: catSeleccionada?.nombre ?? prev.category,
      }));
      return;
    }

    setFormProducto((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const guardarProducto = async (event) => {
    event.preventDefault();

    if (subiendoImg || guardandoProducto) return;

    const codigoLimpio =
      formProducto.code.trim() ||
      (!formProducto.id ? generarSiguienteCodigoProducto(productos, "VLQ") : "");

    const productoParaValidar = {
      ...formProducto,
      code: codigoLimpio,
    };

    const mensaje = validarProducto(productoParaValidar);
    if (mensaje) {
      setErrorProducto(mensaje);
      return;
    }

    if (!formProducto.idCategoria || !formProducto.idMarca) {
      setErrorProducto("Debes seleccionar una categoría y una marca.");
      return;
    }

    setGuardandoProducto(true);
    setErrorProducto("");

    const existente = formProducto.id
      ? productos.find((producto) => producto.id === formProducto.id)
      : null;

    const payloadProducto = {
      codigoSku: codigoLimpio,
      nombre: formProducto.name.trim(),
      descripcion: formProducto.description.trim(),
      precio: Number(formProducto.price),
      stock: Number(formProducto.stock),
      stockCritico:
        formProducto.criticalStock === ""
          ? 0
          : Number(formProducto.criticalStock),
      visible: existente ? Boolean(existente.visible) : true,
      idCategoria: Number(formProducto.idCategoria),
      idMarca: Number(formProducto.idMarca),
    };

    try {
      let urlImagenFinal = formProducto.image.trim();
      if (urlImagenFinal && !urlImagenFinal.startsWith("https://i.ibb.co/")) {
        urlImagenFinal = await subirImagenOUrlAImgBB(urlImagenFinal);
      }

      const esEdicionBackend =
        Boolean(formProducto.id) && !String(formProducto.id).startsWith("p-");

      const resProducto = esEdicionBackend
        ? await axios.put(
            `${API_BASE}/productos/${formProducto.id}`,
            payloadProducto,
          )
        : await axios.post(`${API_BASE}/productos`, payloadProducto);

      const productoRespuesta = resProducto.data;
      const idBackend =
        obtenerId(productoRespuesta, "idProducto") || formProducto.id;

      if (idBackend && urlImagenFinal) {
        await axios.post(`${API_BASE}/imagenes-producto`, {
          idProducto: Number(idBackend),
          urlImagen: urlImagenFinal,
          esPrincipal: true,
          orden: 1,
        });
      }

      await cargarDatosBackend();
      cancelarProducto();
    } catch (error) {
      console.error("Error al guardar producto:", error);
      const detalle =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "No se pudo guardar el producto en el servidor.";
      setErrorProducto(detalle);
    } finally {
      setGuardandoProducto(false);
    }
  };

  const eliminarProducto = async (id) => {
    if (!window.confirm("¿Eliminar este producto?")) return;

    try {
      if (id && !String(id).startsWith("p-")) {
        await axios.delete(`${API_BASE}/productos/${id}`);
      }
      persistirProductos(productos.filter((producto) => producto.id !== id));
    } catch (error) {
      console.error("Error al eliminar producto en backend:", error);
      alert("No se pudo eliminar el producto en el servidor.");
    }
  };

  // ---------- Usuarios ----------
  const persistirUsuarios = (nuevos) => {
    setUsuarios(nuevos);
    adminStorage.set("velvetique_usuarios", nuevos);
  };

  const nuevoUsuario = () => {
    setFormUsuario({ ...usuarioVacio });
    setErrorUsuario("");
  };

  const editarUsuario = (usuario) => {
    setFormUsuario({ ...usuarioVacio, ...usuario });
    setErrorUsuario("");
  };

  const cancelarUsuario = () => {
    setFormUsuario(null);
    setErrorUsuario("");
  };

  const cambiarUsuario = (event) => {
    setFormUsuario({
      ...formUsuario,
      [event.target.name]: event.target.value,
    });
  };

  const guardarUsuario = (event) => {
    event.preventDefault();

    const mensaje = validarUsuario(formUsuario);
    if (mensaje) {
      setErrorUsuario(mensaje);
      return;
    }

    const id = formUsuario.id || `u-${Date.now()}`;

    const usuario = {
      id,
      run: formUsuario.run.trim().toUpperCase(),
      name: formUsuario.name.trim(),
      lastname: formUsuario.lastname.trim(),
      email: formUsuario.email.trim().toLowerCase(),
      birthdate: formUsuario.birthdate.trim(),
      role: formUsuario.role,
      region: formUsuario.region.trim(),
      commune: formUsuario.commune.trim(),
      address: formUsuario.address.trim(),
    };

    const existe = usuarios.some((item) => item.id === id);
    const nuevos = existe
      ? usuarios.map((item) => (item.id === id ? usuario : item))
      : [...usuarios, usuario];

    persistirUsuarios(nuevos);
    cancelarUsuario();
  };

  const eliminarUsuario = (id) => {
    if (!window.confirm("¿Eliminar este usuario?")) return;
    persistirUsuarios(usuarios.filter((usuario) => usuario.id !== id));
  };

  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <Link className="brand" to="/admin">
          VELVETIQUE <small>ADMIN</small>
        </Link>
        <nav className="admin-nav" aria-label="Menú administrativo">
          <button
            type="button"
            className={vista === "inicio" ? "active" : ""}
            onClick={() => setVista("inicio")}
          >
            Inicio
          </button>
          <button
            type="button"
            className={vista === "productos" ? "active" : ""}
            onClick={() => setVista("productos")}
          >
            Productos
          </button>
          <button
            type="button"
            className={vista === "usuarios" ? "active" : ""}
            onClick={() => setVista("usuarios")}
          >
            Usuarios
          </button>
        </nav>
        <button type="button" className="logout" onClick={cerrarSesion}>
          Cerrar sesión
        </button>
      </aside>

      <main className="admin-main">
        <header className="admin-header">
          <div>
            <p className="eyebrow">Panel de control</p>
            <h1>{titulo}</h1>
          </div>
          <span className="session-badge">
            {sesion ? `${sesion.email} · ${sesion.role}` : ""}
          </span>
        </header>

        {vista === "inicio" && (
          <section className="admin-view">
            <div className="welcome">
              <p className="eyebrow">Gestión Velvetique</p>
              <h2>Todo bajo control.</h2>
              <p>
                Administra el catálogo, los perfiles y el contenido de tu tienda
                desde un solo lugar.
              </p>
            </div>
            <div className="stats-grid">
              <article>
                <span>Productos</span>
                <strong>{productos.length}</strong>
              </article>
              <article>
                <span>Usuarios</span>
                <strong>{usuarios.length}</strong>
              </article>
              <article>
                <span>Stock crítico</span>
                <strong>{productosCriticos}</strong>
              </article>
            </div>
          </section>
        )}

        {vista === "productos" && (
          <section className="admin-view">
            <div className="section-heading">
              <h2>Catálogo</h2>
              <button className="primary" type="button" onClick={nuevoProducto}>
                + Nuevo producto
              </button>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Categoría</th>
                    <th>Precio</th>
                    <th>Stock</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {productos.map((producto) => {
                    const critico = producto.stock <= producto.criticalStock;
                    return (
                      <tr key={producto.id}>
                        <td>
                          <div className="product-cell">
                            {producto.image && (
                              <img
                                className="product-thumb"
                                src={producto.image}
                                alt={producto.name}
                              />
                            )}
                            <div>
                              <strong>{producto.name}</strong>
                              <br />
                              <small>{producto.code}</small>
                            </div>
                          </div>
                        </td>
                        <td>{producto.category}</td>
                        <td>
                          ${Number(producto.price).toLocaleString("es-CL")}
                        </td>
                        <td className={critico ? "low-stock" : ""}>
                          {producto.stock}
                          {critico ? " · Stock crítico" : ""}
                        </td>
                        <td>{producto.visible ? "Publicado" : "Oculto"}</td>
                        <td>
                          <button
                            type="button"
                            onClick={() => editarProducto(producto)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => eliminarProducto(producto.id)}
                          >
                            Eliminar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {formProducto && (
              <form
                className="admin-form"
                noValidate
                onSubmit={guardarProducto}
              >
                <h3>
                  {formProducto.id ? "Editar producto" : "Nuevo producto"}
                </h3>
                <div className="form-grid">
                  <label>
                    Código *
                    <input
                      name="code"
                      type="text"
                      value={formProducto.code}
                      onChange={cambiarProducto}
                    />
                  </label>
                  <label>
                    Nombre *
                    <input
                      name="name"
                      type="text"
                      maxLength="100"
                      value={formProducto.name}
                      onChange={cambiarProducto}
                    />
                  </label>
                  <label className="wide">
                    Descripción
                    <textarea
                      name="description"
                      maxLength="500"
                      value={formProducto.description}
                      onChange={cambiarProducto}
                    />
                  </label>
                  <label>
                    Precio *
                    <input
                      name="price"
                      type="number"
                      min="0"
                      step="0.01"
                      value={formProducto.price}
                      onChange={cambiarProducto}
                    />
                  </label>
                  <label>
                    Stock *
                    <input
                      name="stock"
                      type="number"
                      min="0"
                      step="1"
                      value={formProducto.stock}
                      onChange={cambiarProducto}
                    />
                  </label>
                  <label>
                    Stock crítico
                    <input
                      name="criticalStock"
                      type="number"
                      min="0"
                      step="1"
                      value={formProducto.criticalStock}
                      onChange={cambiarProducto}
                    />
                  </label>
                  <label>
                    Categoría *
                    <select
                      name="idCategoria"
                      value={formProducto.idCategoria}
                      onChange={cambiarProducto}
                    >
                      <option value="">Selecciona una categoría</option>
                      {categoriasApi.map((cat) => {
                        const idCat = obtenerId(cat, "idCategoria");
                        return (
                          <option key={idCat} value={idCat}>
                            {cat.nombre}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                  <label>
                    Marca *
                    <select
                      name="idMarca"
                      value={formProducto.idMarca}
                      onChange={cambiarProducto}
                    >
                      <option value="">Selecciona una marca</option>
                      {marcasApi.map((marca) => {
                        const idMar = obtenerId(marca, "idMarca");
                        return (
                          <option key={idMar} value={idMar}>
                            {marca.nombre}
                          </option>
                        );
                      })}
                    </select>
                  </label>

                  <label className="wide">
                    Imagen del producto
                    <div className="image-url-row">
                      <input
                        name="image"
                        type="url"
                        placeholder="https://... (pega un enlace directo de imagen)"
                        value={formProducto.image}
                        onChange={cambiarProducto}
                      />
                      <button
                        type="button"
                        className="secondary"
                        onClick={manejarSubidaUrlImgBB}
                        disabled={subiendoImg || !formProducto.image.trim()}
                      >
                        {subiendoImg ? "Subiendo..." : "Subir enlace a ImgBB"}
                      </button>
                    </div>

                    <div className="file-upload-box">
                      <span className="file-upload-label">
                        {subiendoImg
                          ? "Subiendo a ImgBB..."
                          : "O subir imagen desde el equipo:"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={manejarSubidaImagenAdmin}
                        disabled={subiendoImg}
                      />
                    </div>

                    {formProducto.image && (
                      <div className="image-preview-wrap">
                        <img
                          className="image-preview"
                          src={formProducto.image}
                          alt="Vista previa"
                        />
                      </div>
                    )}
                  </label>
                </div>

                <p className="form-alert" role="alert">
                  {errorProducto}
                </p>
                <div className="form-actions">
                  <button
                    type="button"
                    className="secondary"
                    onClick={cancelarProducto}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="primary"
                    disabled={subiendoImg || guardandoProducto}
                  >
                    {guardandoProducto ? "Guardando..." : "Guardar producto"}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {vista === "usuarios" && (
          <section className="admin-view">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Accesos</p>
                <h2>Mantenedor de usuarios</h2>
              </div>
              <button className="primary" type="button" onClick={nuevoUsuario}>
                + Nuevo usuario
              </button>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>RUN</th>
                    <th>Nombre</th>
                    <th>Correo</th>
                    <th>Perfil</th>
                    <th>Ubicación</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {usuarios.map((usuario) => (
                    <tr key={usuario.id}>
                      <td>{usuario.run}</td>
                      <td>
                        {usuario.name} {usuario.lastname}
                      </td>
                      <td>{usuario.email}</td>
                      <td>{usuario.role}</td>
                      <td>
                        {usuario.commune}, {usuario.region}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => editarUsuario(usuario)}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => eliminarUsuario(usuario.id)}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {formUsuario && (
              <form className="admin-form" noValidate onSubmit={guardarUsuario}>
                <h3>{formUsuario.id ? "Editar usuario" : "Nuevo usuario"}</h3>
                <div className="form-grid">
                  <label>
                    RUN *
                    <input
                      name="run"
                      type="text"
                      placeholder="19011022K"
                      maxLength="9"
                      value={formUsuario.run}
                      onChange={cambiarUsuario}
                    />
                  </label>
                  <label>
                    Nombre *
                    <input
                      name="name"
                      type="text"
                      maxLength="50"
                      value={formUsuario.name}
                      onChange={cambiarUsuario}
                    />
                  </label>
                  <label>
                    Apellidos *
                    <input
                      name="lastname"
                      type="text"
                      maxLength="100"
                      value={formUsuario.lastname}
                      onChange={cambiarUsuario}
                    />
                  </label>
                  <label>
                    Correo electrónico *
                    <input
                      name="email"
                      type="email"
                      maxLength="100"
                      value={formUsuario.email}
                      onChange={cambiarUsuario}
                    />
                  </label>
                  <label>
                    Fecha de nacimiento
                    <input
                      name="birthdate"
                      type="text"
                      placeholder="DD/MM/AAAA"
                      value={formUsuario.birthdate}
                      onChange={cambiarUsuario}
                    />
                  </label>
                  <label>
                    Tipo de usuario *
                    <select
                      name="role"
                      value={formUsuario.role}
                      onChange={cambiarUsuario}
                    >
                      <option value="">Selecciona un perfil</option>
                      <option>Administrador</option>
                      <option>Vendedor</option>
                      <option>Cliente</option>
                    </select>
                  </label>
                  <label>
                    Región *
                    <input
                      name="region"
                      type="text"
                      placeholder="Ejemplo: Metropolitana"
                      value={formUsuario.region}
                      onChange={cambiarUsuario}
                    />
                  </label>
                  <label>
                    Comuna *
                    <input
                      name="commune"
                      type="text"
                      placeholder="Ejemplo: Santiago"
                      value={formUsuario.commune}
                      onChange={cambiarUsuario}
                    />
                  </label>
                  <label className="wide">
                    Dirección *
                    <textarea
                      name="address"
                      maxLength="300"
                      value={formUsuario.address}
                      onChange={cambiarUsuario}
                    />
                  </label>
                </div>
                <p className="form-alert" role="alert">
                  {errorUsuario}
                </p>
                <div className="form-actions">
                  <button
                    type="button"
                    className="secondary"
                    onClick={cancelarUsuario}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="primary">
                    Guardar usuario
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default Admin;