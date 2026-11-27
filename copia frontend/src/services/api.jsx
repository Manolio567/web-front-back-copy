const API_BASE = "/api";

function convertirErrorEnTexto(contenido) {
  if (typeof contenido === "string") {
    return contenido;
  }

  if (Array.isArray(contenido)) {
    return contenido.map(convertirErrorEnTexto).join(" ");
  }

  if (contenido && typeof contenido === "object") {
    return Object.entries(contenido)
      .map(([campo, mensajes]) => {
        const texto = convertirErrorEnTexto(mensajes);

        if (campo === "detail" || campo === "non_field_errors") {
          return texto;
        }

        return `${campo}: ${texto}`;
      })
      .join(" ");
  }

  return "No fue posible completar la operación.";
}

export async function solicitar(
  ruta,
  { method = "GET", datos, signal } = {}
) {
  let respuesta;
  const token = localStorage.getItem("token");
  let carrito = localStorage.getItem('carrito_id');
  if (!carrito) { carrito = crypto.randomUUID(); localStorage.setItem('carrito_id', carrito); }

  try {
    respuesta = await fetch(`${API_BASE}${ruta}`, {
      method,
      signal,
      headers: {
        Accept: "application/json",
        'X-Carrito': carrito,
        ...(token ? { Authorization: `Token ${token}` } : {}),
        ...(datos !== undefined
          ? { "Content-Type": "application/json" }
          : {}),
      },
      ...(datos !== undefined
        ? { body: JSON.stringify(datos) }
        : {}),
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw error;
    }

    throw new Error(
      "No se pudo contactar con la API. Comprueba que Vite y Django estén ejecutándose."
    );
  }

  if (respuesta.status === 204) {
    return null;
  }

  const texto = await respuesta.text();
  let contenido = null;

  if (texto) {
    try {
      contenido = JSON.parse(texto);
    } catch {
      throw new Error(
        `La API devolvió una respuesta que no es JSON. Código HTTP: ${respuesta.status}.`
      );
    }
  }

  if (!respuesta.ok) {
    const error = new Error(
      contenido
        ? convertirErrorEnTexto(contenido)
        : `La operación falló. Código HTTP: ${respuesta.status}.`
    );
    error.campos = contenido;
    error.status = respuesta.status;
    throw error;
  }

  return contenido;
}

// CONEXIONES CON LOGIN

export async function iniciarSesion(email, password) {
  const datos = await solicitar("/login/", {
    method: "POST",
    datos: { email, password },
  });

  if (datos?.token) {
    localStorage.setItem("token", datos.token);
  }

  return datos;
}
export async function RegistrarUsuario(email, password, username) {
  const datos = await solicitar("/register/", {
    method: "POST",
    datos: { email, password ,username },
  });

  if (datos?.token) {
    localStorage.setItem("token", datos.token);
  }

  return datos;
}

export async function cerrarSesion() {
  try { await solicitar('/logout/', { method: 'POST', datos: {} }); }
  catch (error) { if (error.status !== 401) throw error; }
  localStorage.removeItem('token');
}

export function obtenerPerfil() {
  return solicitar("/profile/");
}

export async function listarRegistros(entidad, signal) {
  const contenido = await solicitar(`/${entidad}/`, {
    signal,
  });

  if (!Array.isArray(contenido)) {
    throw new Error(
      "Se esperaba un listado sin paginación. Revisa la configuración de la API."
    );
  }

  return contenido;
}

export function crearRegistro(entidad, datos) {
  return solicitar(`/${entidad}/`, {
    method: "POST",
    datos,
  });
}

