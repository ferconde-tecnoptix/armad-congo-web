// ============================================================================
// FRONTEND JAVASCRIPT - FOLLOWAPP (v2.6.2)
// ============================================================================
const JS_VERSION = "2.6.2";
const appFollowApp = 'https://script.google.com/macros/s/AKfycbxpiAuw_K8GgqkL7aNJyEO2feUfKT4ArMuARtHLwB_g4md18i1ucEwKt8g6khCKE2mRKw/exec';

// Acciones API
const CARGAR_INFO = 0;
const ESCRIBIR_REGISTRO = 1;
const ESCRIBE_CONTACTO = 2;
const GUARDAR_ORDEN_COMPLETA = 3;
const LOGIN_USUARIO = 4;
const GUARDAR_USUARIO = 5;
const REPROGRAMAR_TAREAS_MASIVO = 6;

// Estado Global
let usuarioActual = null;
let contactosGlobal = [];
let empresasGlobal = [];
let seguimientoGlobal = [];
let tareasGlobal = [];
let datosContactoGlobal = [];
let proveedoresGlobal = [];
let listasPreciosGlobal = [];
let productosListaGlobal = [];
let ordenesCompraGlobal = [];
let detalleOrdenesGlobal = [];
let usuariosGlobal = [];

let contactoActualInd = -1;
let empresaActualInd = -1;
let proveedorActualInd = -1;
let ordenActualInd = -1;
let tareaEnAtencionInd = -1;
let datoContactoEditandoInd = -1;
let itemsOrdenActual = [];
let usuarioEditandoInd = -1;

// ============================================================================
// INICIALIZACIÓN Y VERSIONES
// ============================================================================
function MostrarVersiones() {
    const htmlVer = document.body ? (document.body.getAttribute("data-html-version") || "2.5.0") : "2.5.0";
    const texto = `HTML: v${htmlVer} | JS: v${JS_VERSION}`;
    const elFooter = document.getElementById("footerVersionInfo");
    const elLogin = document.getElementById("loginVersionInfo");
    if (elFooter) elFooter.textContent = texto;
    if (elLogin) elLogin.textContent = texto;
}

window.addEventListener("DOMContentLoaded", () => {
    MostrarVersiones();
    const hoy = new Date().toISOString().split("T")[0];
    if (document.getElementById("fechaRegistroSeguimiento")) document.getElementById("fechaRegistroSeguimiento").value = hoy;
    if (document.getElementById("fechaTarea")) document.getElementById("fechaTarea").value = hoy;
    if (document.getElementById("fechaReprogramacionMasiva")) document.getElementById("fechaReprogramacionMasiva").value = hoy;
    if (document.getElementById("po_fecha")) document.getElementById("po_fecha").value = hoy;
    if (document.getElementById("lp_fecha")) document.getElementById("lp_fecha").value = hoy;
});

// ============================================================================
// UTILIDADES GENERALES Y LECTURA TOLERANTE A TILDES / ENCABEZADOS
// ============================================================================
function normalizarClave(str) {
    return String(str || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function getVal(obj, keys, fallbackIndex = -1) {
    if (!obj || typeof obj !== "object") return "";
    const objKeys = Object.keys(obj);
    for (let k of keys) {
        if (obj[k] !== undefined && obj[k] !== null && obj[k] !== "") return obj[k];
        const target = normalizarClave(k);
        const found = objKeys.find(ok => normalizarClave(ok) === target);
        if (found !== undefined && obj[found] !== undefined && obj[found] !== null && obj[found] !== "") {
            return obj[found];
        }
    }
    if (fallbackIndex >= 0) {
        const vals = Object.values(obj);
        if (fallbackIndex < vals.length && vals[fallbackIndex] !== undefined && vals[fallbackIndex] !== null) {
            return vals[fallbackIndex];
        }
    }
    return "";
}

function formatearFechaInput(fechaStr) {
    if (!fechaStr) return "";
    const s = String(fechaStr).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = new Date(s);
    if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
    return s;
}

function mostrarLoader(texto = "Procesando...") {
    const loader = document.getElementById("loader");
    const txt = document.getElementById("textoLoader");
    if (txt) txt.textContent = texto;
    if (loader) loader.style.display = "flex";
}

function ocultarLoader() {
    const loader = document.getElementById("loader");
    if (loader) loader.style.display = "none";
}

function showToast(mensaje, tipo = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = `toast-message toast-${tipo}`;
    toast.innerHTML = `<span>${mensaje}</span><span style="cursor:pointer; margin-left:12px;" onclick="this.parentElement.remove()">&times;</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        if (toast.parentElement) toast.remove();
    }, 3500);
}

function EsSoloLectura() {
    return usuarioActual && String(usuarioActual.rol || "").toLowerCase() === "consulta";
}

function controlarBotonBorrado(input, btnId) {
    const btn = document.getElementById(btnId);
    if (btn) btn.style.display = input.value ? "block" : "none";
}

function limpiarCampo(inputId, btnId) {
    const input = document.getElementById(inputId);
    if (input) {
        input.value = "";
        controlarBotonBorrado(input, btnId);
        input.focus();
        if (inputId.includes("Empresa")) ListarEmpresas();
        else if (inputId.includes("Contacto")) ListarContactos();
        else if (inputId.includes("Proveedor")) ListarProveedores();
        else if (inputId.includes("Orden")) ListarOrdenes();
    }
}

// ============================================================================
// AUTENTICACIÓN Y NAVEGACIÓN
// ============================================================================
async function IniciarSesion() {
    const usuario = document.getElementById("login_usuario").value.trim();
    const clave = document.getElementById("login_clave").value.trim();
    if (!usuario || !clave) return;

    mostrarLoader("Verificando credenciales...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: LOGIN_USUARIO, usuario, clave })
        });
        const data = await res.json();
        if (data.status === "OK") {
            usuarioActual = data.usuario;
            document.getElementById("modalLogin").style.display = "none";
            document.getElementById("badgeUsuario").style.display = "block";
            document.getElementById("lblNombreUsuario").textContent = usuarioActual.nombre;
            document.getElementById("lblRolUsuario").textContent = usuarioActual.rol;

            const esAdmin = String(usuarioActual.rol || "").toLowerCase() === "administrador";
            document.getElementById("busuarios").style.display = esAdmin ? "inline-block" : "none";

            const soloLectura = EsSoloLectura();
            const barraReprog = document.getElementById("barraReprogramacionMasiva");
            if (barraReprog) barraReprog.style.display = soloLectura ? "none" : "flex";

            await CargarDatosIniciales();
            showToast(`Bienvenido, ${usuarioActual.nombre}`, "success");
        } else {
            showToast(data.message || "Credenciales inválidas.", "error");
        }
    } catch (e) {
        showToast("Error de conexión con el servidor al iniciar sesión.", "error");
    } finally {
        ocultarLoader();
    }
}

function CerrarSesion() {
    usuarioActual = null;
    document.getElementById("badgeUsuario").style.display = "none";
    document.getElementById("login_clave").value = "";
    document.getElementById("modalLogin").style.display = "flex";
}

function AbrirSeccion(idSeccion, idBoton) {
    document.querySelectorAll(".seccion").forEach(s => s.style.display = "none");
    document.querySelectorAll(".navegacion").forEach(b => b.classList.remove("w3-teal"));
    const sec = document.getElementById(idSeccion);
    const btn = document.getElementById(idBoton);
    if (sec) sec.style.display = "block";
    if (btn) btn.classList.add("w3-teal");

    if (idSeccion === "inicio") renderizarInterfaz();
    else if (idSeccion === "empresas") ListarEmpresas();
    else if (idSeccion === "contactos") ListarContactos();
    else if (idSeccion === "proveedores") ListarProveedores();
    else if (idSeccion === "ordenes") ListarOrdenes();
    else if (idSeccion === "usuarios") ListarUsuarios();
}

async function CargarDatosIniciales() {
    mostrarLoader("Cargando datos del sistema...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: CARGAR_INFO })
        });
        const data = await res.json();
        if (data.status === "OK") {
            contactosGlobal = data.contactos || [];
            empresasGlobal = data.empresas || [];
            seguimientoGlobal = data.seguimiento || [];
            tareasGlobal = data.tareas || [];
            datosContactoGlobal = data.datosContacto || [];
            proveedoresGlobal = data.proveedores || [];
            listasPreciosGlobal = data.listasPrecios || [];
            productosListaGlobal = data.productosLista || [];
            ordenesCompraGlobal = data.ordenesCompra || [];
            detalleOrdenesGlobal = data.detalleOrdenes || [];
            usuariosGlobal = data.usuarios || [];

            LlenarDatalistTiposDato();
            renderizarInterfaz();
            ListarEmpresas();
            ListarContactos();
            ListarProveedores();
            ListarOrdenes();
            if (document.getElementById("busuarios").style.display !== "none") ListarUsuarios();
        } else {
            showToast(data.message || "Error al cargar los datos.", "error");
        }
    } catch (e) {
        showToast("Error de servidor al cargar datos iniciales.", "error");
    } finally {
        ocultarLoader();
    }
}

// ============================================================================
// INICIO: MATRIZ DE PRIORIDAD VS URGENCIA Y REPROGRAMACIÓN MASIVA
// ============================================================================
function renderizarInterfaz() {
    const listaEl = document.getElementById("i_listaTareas");
    const canvasEl = document.getElementById("canvasTareas");
    if (!listaEl || !canvasEl) return;

    const pMax = document.getElementById("p_maxima").checked;
    const pAlta = document.getElementById("p_alta").checked;
    const pMedia = document.getElementById("p_media").checked;
    const pBaja = document.getElementById("p_baja").checked;

    const eNoIni = document.getElementById("e_noIniciada").checked;
    const eIni = document.getElementById("e_iniciada").checked;
    const eTer = document.getElementById("e_terminada").checked;
    const eSus = document.getElementById("e_suspendida").checked;
    const eCan = document.getElementById("e_cancelada").checked;

    const filtroUrg = document.getElementById("filtroUrgencia").value;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const tareasFiltradas = tareasGlobal.filter(t => {
        const ind = Number(getVal(t, ["ind", "Ind"], 0));
        if (!ind || ind === 0) return false;

        const prio = Number(getVal(t, ["prioridad", "Prioridad"], 5));
        if (prio === 3 && !pMax) return false;
        if (prio === 2 && !pAlta) return false;
        if (prio === 1 && !pMedia) return false;
        if (prio === 0 && !pBaja) return false;

        const est = normalizarClave(getVal(t, ["estado", "Estado"], 4));
        if (est === "no iniciada" && !eNoIni) return false;
        if (est === "iniciada" && !eIni) return false;
        if (est === "terminada" && !eTer) return false;
        if (est === "suspendida" && !eSus) return false;
        if (est === "cancelada" && !eCan) return false;

        const fStr = formatearFechaInput(getVal(t, ["fechaEjecucion", "FechaEjecucion"], 3));
        if (fStr && filtroUrg !== "cualquierMomento") {
            const fTarea = new Date(fStr + "T00:00:00");
            const diffDias = (fTarea - hoy) / (1000 * 60 * 60 * 24);
            if (filtroUrg === "unDia" && diffDias > 1) return false;
            if (filtroUrg === "unaSemana" && diffDias > 7) return false;
            if (filtroUrg === "unaQuincena" && diffDias > 15) return false;
            if (filtroUrg === "unMes" && diffDias > 30) return false;
        }
        return true;
    });

    listaEl.innerHTML = "";
    canvasEl.innerHTML = "";

    const soloLectura = EsSoloLectura();
    const coloresPrio = ["#4caf50", "#2196f3", "#ff9800", "#f44336"];
    const textosPrio = ["Baja", "Media", "Alta", "Máxima"];

    tareasFiltradas.forEach(t => {
        const ind = Number(getVal(t, ["ind", "Ind"], 0));
        const indC = Number(getVal(t, ["indContacto", "IndContacto"], 1));
        const desc = getVal(t, ["descripcion", "Descripcion"], 2);
        const fEj = formatearFechaInput(getVal(t, ["fechaEjecucion", "FechaEjecucion"], 3));
        const est = getVal(t, ["estado", "Estado"], 4);
        const prio = Number(getVal(t, ["prioridad", "Prioridad"], 5));

        const contacto = contactosGlobal.find(c => Number(getVal(c, ["ind", "Ind"], 0)) === indC);
        const nombreC = contacto ? `${getVal(contacto, ["nombre", "Nombre"])} ${getVal(contacto, ["apellido", "Apellido"])}` : `Contacto #${indC}`;

        // Tarjeta en lista
        const card = document.createElement("div");
        card.className = "panel-item-card w3-small";
        card.style.borderLeftColor = coloresPrio[prio] || "#008080";
        card.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                <div style="display:flex; align-items:flex-start; gap:8px; flex:1;">
                    ${!soloLectura ? `<input type="checkbox" class="w3-check chk-tarea-masiva" value="${ind}" onchange="ActualizarContadorTareasSel()" style="top:2px;">` : ""}
                    <div>
                        <b class="w3-text-teal">${nombreC}</b>
                        <span class="w3-tag w3-tiny w3-round w3-margin-left" style="background:${coloresPrio[prio] || "#008080"}">${textosPrio[prio] || "Normal"}</span>
                        <span class="w3-tag w3-tiny w3-round w3-light-grey">${est}</span><br>
                        <div style="margin-top:4px; white-space:pre-wrap;">${desc}</div>
                        <small class="w3-text-grey"><i class="fa fa-calendar"></i> ${fEj || "Sin fecha"}</small>
                    </div>
                </div>
                <button class="w3-button w3-teal w3-tiny w3-round" onclick="AtenderTarea(${ind})">Atender</button>
            </div>
        `;
        listaEl.appendChild(card);

        // Punto en matriz (z-index bajo para no tapar modales)
        const fTarea = fEj ? new Date(fEj + "T00:00:00") : hoy;
        const diffDias = (fTarea - hoy) / (1000 * 60 * 60 * 24);
        let xPct = 90 - Math.max(-5, Math.min(30, diffDias)) * 2.5;
        xPct = Math.max(5, Math.min(90, xPct));
        const yPct = 90 - ((prio / 3) * 80);

        const dot = document.createElement("div");
        dot.title = `${nombreC}: ${desc} (${fEj})`;
        dot.style.position = "absolute";
        dot.style.left = `${xPct}%`;
        dot.style.top = `${yPct}%`;
        dot.style.width = "14px";
        dot.style.height = "14px";
        dot.style.borderRadius = "50%";
        dot.style.backgroundColor = coloresPrio[prio] || "#008080";
        dot.style.border = "2px solid white";
        dot.style.boxShadow = "0 1px 4px rgba(0,0,0,0.3)";
        dot.style.cursor = "pointer";
        dot.style.zIndex = "2";
        dot.onclick = () => AtenderTarea(ind);
        canvasEl.appendChild(dot);
    });

    const chkAll = document.getElementById("chkSeleccionarTodasTareas");
    if (chkAll) chkAll.checked = false;
    ActualizarContadorTareasSel();
}

function ToggleSeleccionarTodasTareas(marcar) {
    document.querySelectorAll(".chk-tarea-masiva").forEach(chk => chk.checked = marcar);
    ActualizarContadorTareasSel();
}

function ActualizarContadorTareasSel() {
    const sel = document.querySelectorAll(".chk-tarea-masiva:checked").length;
    const lbl = document.getElementById("lblContadorTareasSel");
    if (lbl) lbl.textContent = sel;
}

async function ReprogramarTareasSeleccionadas() {
    if (EsSoloLectura()) return;
    const indices = Array.from(document.querySelectorAll(".chk-tarea-masiva:checked")).map(c => Number(c.value));
    const nuevaFecha = document.getElementById("fechaReprogramacionMasiva").value;

    if (indices.length === 0) {
        showToast("Selecciona al menos una tarea.", "error");
        return;
    }
    if (!nuevaFecha) {
        showToast("Selecciona la nueva fecha destino.", "error");
        return;
    }

    mostrarLoader(`Reprogramando ${indices.length} tarea(s)...`);
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({
                accion: REPROGRAMAR_TAREAS_MASIVO,
                indices: indices,
                nuevaFecha: nuevaFecha
            })
        });
        const data = await res.json();
        if (data.status === "OK") {
            tareasGlobal = data.tareas || tareasGlobal;
            renderizarInterfaz();
            showToast("Tareas reprogramadas exitosamente.", "success");
        } else {
            showToast(data.message || "No se pudieron reprogramar las tareas.", "error");
        }
    } catch (e) {
        showToast("Error de servidor al reprogramar tareas.", "error");
    } finally {
        ocultarLoader();
    }
}

function AtenderTarea(indTarea) {
    const t = tareasGlobal.find(x => Number(getVal(x, ["ind", "Ind"], 0)) === Number(indTarea));
    if (!t) return;

    tareaEnAtencionInd = Number(indTarea);
    const indC = Number(getVal(t, ["indContacto", "IndContacto"], 1));
    const c = contactosGlobal.find(x => Number(getVal(x, ["ind", "Ind"], 0)) === indC);

    document.getElementById("i_nombre").textContent = c ? getVal(c, ["nombre", "Nombre"]) : "";
    document.getElementById("i_apellido").textContent = c ? getVal(c, ["apellido", "Apellido"]) : "";
    document.getElementById("i_cargo").textContent = c ? getVal(c, ["Profesión/Cargo", "profesion/cargo", "profesion", "cargo"]) : "";

    let nombreEmp = "";
    if (c) {
        const indE = Number(getVal(c, ["indEmpresa", "IndEmpresa"]));
        const emp = empresasGlobal.find(e => Number(getVal(e, ["ind", "Ind"], 0)) === indE);
        nombreEmp = emp ? getVal(emp, ["nombre", "Nombre"]) : "";
    }
    document.getElementById("i_empresa").textContent = nombreEmp;

    document.getElementById("i_verContacto").onclick = () => {
        document.getElementById("modalInicio").style.display = "none";
        EditarContacto(indC);
    };

    // Tabla de datos de contacto con ajuste para correos largos
    const tbodyDC = document.getElementById("i_listaDC");
    tbodyDC.innerHTML = "";
    datosContactoGlobal.forEach(d => {
        const indReg = Number(getVal(d, ["ind", "Ind"], 0));
        if (!indReg) return;
        const idC = Number(getVal(d, ["indContacto", "IndContacto", "contacto", "idContacto"], 1));
        if (idC === indC) {
            const tr = document.createElement("tr");
            const tdTipo = document.createElement("td");
            tdTipo.textContent = getVal(d, ["tipoDato", "TipoDato", "tipo", "nombreDato"], 2);
            const tdDato = document.createElement("td");
            tdDato.style.wordBreak = "break-all";
            tdDato.style.overflowWrap = "anywhere";
            tdDato.textContent = getVal(d, ["dato", "Dato", "valor"], 3);
            tr.appendChild(tdTipo);
            tr.appendChild(tdDato);
            tbodyDC.appendChild(tr);
        }
    });

    document.getElementById("i_descripcion").value = getVal(t, ["descripcion", "Descripcion"], 2);
    document.getElementById("i_fechaTarea").value = formatearFechaInput(getVal(t, ["fechaEjecucion", "FechaEjecucion"], 3));
    document.getElementById("i_estadoTarea").value = getVal(t, ["estado", "Estado"], 4) || "No iniciada";
    document.getElementById("i_prioridadTarea").value = String(getVal(t, ["prioridad", "Prioridad"], 5) || "0");

    const soloLectura = EsSoloLectura();
    document.getElementById("actualizarTarea").style.display = soloLectura ? "none" : "block";
    document.getElementById("modalInicio").style.display = "block";
}

async function ActualizarTarea() {
    if (EsSoloLectura() || tareaEnAtencionInd === -1) return;
    const tActual = tareasGlobal.find(x => Number(getVal(x, ["ind", "Ind"], 0)) === tareaEnAtencionInd);
    const indC = tActual ? Number(getVal(tActual, ["indContacto", "IndContacto"], 1)) : 0;

    const datosTarea = {
        ind: tareaEnAtencionInd,
        indContacto: indC,
        descripcion: document.getElementById("i_descripcion").value.trim(),
        fechaEjecucion: document.getElementById("i_fechaTarea").value,
        estado: document.getElementById("i_estadoTarea").value,
        prioridad: Number(document.getElementById("i_prioridadTarea").value)
    };

    mostrarLoader("Actualizando tarea...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({
                accion: ESCRIBIR_REGISTRO,
                hoja: "Tareas",
                pos: tareaEnAtencionInd,
                vector: datosTarea
            })
        });
        const data = await res.json();
        if (data.status === "OK") {
            tareasGlobal = data.matriz || tareasGlobal;
            renderizarInterfaz();
            if (contactoActualInd === indC) ListarTareas(contactoActualInd);
            document.getElementById("modalInicio").style.display = "none";
            showToast("Tarea actualizada correctamente.", "success");
        } else {
            showToast(data.message || "Error al actualizar tarea.", "error");
        }
    } catch (e) {
        showToast("Error de conexión al actualizar tarea.", "error");
    } finally {
        ocultarLoader();
    }
}

// ============================================================================
// EMPRESAS
// ============================================================================
function ListarEmpresas() {
    const tbody = document.getElementById("bodyEmpresas");
    if (!tbody) return;
    const fNom = normalizarClave(document.getElementById("filtroNombreEmpresa")?.value || "");
    const fCiu = normalizarClave(document.getElementById("filtroCiudadEmpresa")?.value || "");
    const fDep = normalizarClave(document.getElementById("filtroDepartamentoEmpresa")?.value || "");
    const fPai = normalizarClave(document.getElementById("filtroPaisEmpresa")?.value || "");
    const fId = normalizarClave(document.getElementById("filtroIdentificacionEmpresa")?.value || "");

    tbody.innerHTML = "";
    empresasGlobal.forEach(e => {
        const ind = Number(getVal(e, ["ind", "Ind"], 0));
        if (!ind) return;
        const nom = String(getVal(e, ["nombre", "Nombre"]));
        const ciu = String(getVal(e, ["ciudad", "Ciudad"]));
        const dep = String(getVal(e, ["departamento", "Departamento"]));
        const pai = String(getVal(e, ["pais", "País"]));
        const iden = String(getVal(e, ["identificacion", "Identificación", "id"]));

        if (fNom && !normalizarClave(nom).includes(fNom)) return;
        if (fCiu && !normalizarClave(ciu).includes(fCiu)) return;
        if (fDep && !normalizarClave(dep).includes(fDep)) return;
        if (fPai && !normalizarClave(pai).includes(fPai)) return;
        if (fId && !normalizarClave(iden).includes(fId)) return;

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${nom}</td>
            <td>${ciu}</td>
            <td>${dep}</td>
            <td>${pai}</td>
            <td>${iden}</td>
            <td class="w3-center">
                <button class="w3-button w3-tiny w3-teal w3-round" onclick="EditarEmpresa(${ind})"><i class="fa fa-edit"></i> Ver / Editar</button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    // Mostrar botón rápido "Agregar" si hay filtros activos y no hay coincidencias
    const hayFiltrosEmp = Boolean(fNom || fCiu || fDep || fPai || fId);
    const btnAgregarEmp = document.getElementById("agregarEmpresa");
    const icoFiltroEmp = document.getElementById("filtroEmpresas");
    if (btnAgregarEmp && icoFiltroEmp) {
        const mostrarAgregar = hayFiltrosEmp && tbody.children.length === 0 && !EsSoloLectura();
        btnAgregarEmp.style.display = mostrarAgregar ? "inline-block" : "none";
        icoFiltroEmp.style.display = mostrarAgregar ? "none" : "inline-block";
    }
}

function AgregarEmpresa() {
    EditarEmpresa(-1);
}

function EditarEmpresa(ind) {
    empresaActualInd = Number(ind);
    CerrarContactos();

    if (empresaActualInd === -1) {
        document.getElementById("tituloModalEmpresa").textContent = "Nueva Empresa";
        ["e_nombre", "e_descripcion", "e_tipoID", "e_identificacion", "e_pais", "e_departamento", "e_ciudad", "e_direccion"]
            .forEach(id => document.getElementById(id).value = "");

        // Prellenar con los criterios actuales de búsqueda para evitar duplicados y ahorrar tiempo
        document.getElementById("e_nombre").value = (document.getElementById("filtroNombreEmpresa")?.value || "").trim();
        document.getElementById("e_ciudad").value = (document.getElementById("filtroCiudadEmpresa")?.value || "").trim();
        document.getElementById("e_departamento").value = (document.getElementById("filtroDepartamentoEmpresa")?.value || "").trim();
        document.getElementById("e_pais").value = (document.getElementById("filtroPaisEmpresa")?.value || "").trim();
        document.getElementById("e_identificacion").value = (document.getElementById("filtroIdentificacionEmpresa")?.value || "").trim();
    } else {
        const e = empresasGlobal.find(x => Number(getVal(x, ["ind", "Ind"], 0)) === empresaActualInd);
        if (!e) return;
        document.getElementById("tituloModalEmpresa").textContent = "Editar Empresa";
        document.getElementById("e_nombre").value = getVal(e, ["nombre", "Nombre"]);
        document.getElementById("e_descripcion").value = getVal(e, ["descripcion", "Descripcion"]);
        document.getElementById("e_tipoID").value = getVal(e, ["TipoPersona", "tipoPersona", "tipoId", "tipoID"]);
        document.getElementById("e_identificacion").value = getVal(e, ["Identificación", "identificacion", "id"]);
        document.getElementById("e_pais").value = getVal(e, ["País", "pais"]);
        document.getElementById("e_departamento").value = getVal(e, ["Departamento", "departamento"]);
        document.getElementById("e_ciudad").value = getVal(e, ["Ciudad", "ciudad"]);
        document.getElementById("e_direccion").value = getVal(e, ["Dirección", "direccion"]);
    }

    document.getElementById("guardarEmpresa").style.display = EsSoloLectura() ? "none" : "block";
    document.getElementById("modalEmpresa").style.display = "block";
}

async function GuardarEmpresa() {
    if (EsSoloLectura()) return;
    const datosEmpresa = {
        ind: empresaActualInd,
        nombre: document.getElementById("e_nombre").value.trim(),
        descripcion: document.getElementById("e_descripcion").value.trim(),
        ciudad: document.getElementById("e_ciudad").value.trim(),
        departamento: document.getElementById("e_departamento").value.trim(),
        pais: document.getElementById("e_pais").value.trim(),
        direccion: document.getElementById("e_direccion").value.trim(),
        tipoPersona: document.getElementById("e_tipoID").value.trim(),
        identificacion: document.getElementById("e_identificacion").value.trim(),
        estado: "Activa"
    };

    if (!datosEmpresa.nombre) {
        showToast("El nombre de la empresa es obligatorio.", "error");
        return;
    }

    mostrarLoader("Guardando empresa...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({
                accion: ESCRIBIR_REGISTRO,
                hoja: "Empresas",
                pos: empresaActualInd,
                vector: datosEmpresa
            })
        });
        const data = await res.json();
        if (data.status === "OK") {
            empresasGlobal = data.matriz || empresasGlobal;
            if (empresaActualInd === -1 && data.ind) {
                empresaActualInd = Number(data.ind);
                document.getElementById("tituloModalEmpresa").textContent = "Editar Empresa";
            }
            ListarEmpresas();
            showToast("Empresa guardada correctamente.", "success");
        }
    } catch (e) {
        showToast("Error al guardar empresa.", "error");
    } finally {
        ocultarLoader();
    }
}

function AbrirContactos() {
    if (empresaActualInd === -1) {
        showToast("Guarda primero la empresa para ver sus contactos.", "info");
        return;
    }
    const tbody = document.getElementById("e_listaC");
    tbody.innerHTML = "";
    contactosGlobal.forEach(c => {
        const ind = Number(getVal(c, ["ind", "Ind"], 0));
        if (!ind) return;
        if (Number(getVal(c, ["indEmpresa", "IndEmpresa"])) === empresaActualInd) {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${getVal(c, ["nombre", "Nombre"])}</td>
                <td>${getVal(c, ["apellido", "Apellido"])}</td>
                <td>${getVal(c, ["Profesión/Cargo", "profesion/cargo", "cargo"])}</td>
                <td class="w3-center"><button class="w3-button w3-tiny w3-teal w3-round" onclick="VerContacto(${ind})">Abrir</button></td>
            `;
            tbody.appendChild(tr);
        }
    });
    document.getElementById("panelContactos").style.width = "450px";
}

function CerrarContactos() {
    document.getElementById("panelContactos").style.width = "0";
}

function VerContacto(indC) {
    const empOrigenInd = (Number(indC) === -1 && empresaActualInd > 0) ? empresaActualInd : -1;
    document.getElementById("modalEmpresa").style.display = "none";
    EditarContacto(indC, empOrigenInd);
}

// ============================================================================
// CONTACTOS, DATOS DE CONTACTO, SEGUIMIENTO Y TAREAS
// ============================================================================
function ListarContactos() {
    const tbody = document.getElementById("bodyContactos");
    if (!tbody) return;
    const fNom = normalizarClave(document.getElementById("filtroNombreContacto")?.value || "");
    const fApe = normalizarClave(document.getElementById("filtroApellidoContacto")?.value || "");
    const fCar = normalizarClave(document.getElementById("filtroCargoContacto")?.value || "");
    const fEmp = normalizarClave(document.getElementById("filtroEmpresaContacto")?.value || "");

    tbody.innerHTML = "";
    contactosGlobal.forEach(c => {
        const ind = Number(getVal(c, ["ind", "Ind"], 0));
        if (!ind) return;
        const nom = String(getVal(c, ["nombre", "Nombre"]));
        const ape = String(getVal(c, ["apellido", "Apellido"]));
        const car = String(getVal(c, ["Profesión/Cargo", "profesion/cargo", "profesion", "cargo"]));
        const indE = Number(getVal(c, ["indEmpresa", "IndEmpresa"]));
        const emp = empresasGlobal.find(e => Number(getVal(e, ["ind", "Ind"], 0)) === indE);
        const nomEmp = emp ? String(getVal(emp, ["nombre", "Nombre"])) : "";

        if (fNom && !normalizarClave(nom).includes(fNom)) return;
        if (fApe && !normalizarClave(ape).includes(fApe)) return;
        if (fCar && !normalizarClave(car).includes(fCar)) return;
        if (fEmp && !normalizarClave(nomEmp).includes(fEmp)) return;

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${nom}</td>
            <td>${ape}</td>
            <td>${car}</td>
            <td>${nomEmp}</td>
            <td class="w3-center">
                <button class="w3-button w3-tiny w3-teal w3-round" onclick="EditarContacto(${ind})"><i class="fa fa-edit"></i> Ver / Editar</button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    // Mostrar botón rápido "Agregar" si hay filtros activos y no hay coincidencias
    const hayFiltrosCon = Boolean(fNom || fApe || fCar || fEmp);
    const btnAgregarCon = document.getElementById("agregarContacto");
    const icoFiltroCon = document.getElementById("filtroContactos");
    if (btnAgregarCon && icoFiltroCon) {
        const mostrarAgregar = hayFiltrosCon && tbody.children.length === 0 && !EsSoloLectura();
        btnAgregarCon.style.display = mostrarAgregar ? "inline-block" : "none";
        icoFiltroCon.style.display = mostrarAgregar ? "none" : "inline-block";
    }
}

function AgregarContacto() {
    EditarContacto(-1);
}

function CargarSelectorEmpresas(seleccion = -1) {
    const sel = document.getElementById("c_empresa");
    if (!sel) return;
    sel.innerHTML = `<option value="-1">-- Ninguna / Nueva Empresa Propia --</option>`;
    empresasGlobal.forEach(e => {
        const ind = Number(getVal(e, ["ind", "Ind"], 0));
        if (!ind) return;
        const opt = document.createElement("option");
        opt.value = ind;
        opt.textContent = getVal(e, ["nombre", "Nombre"]);
        if (ind === Number(seleccion)) opt.selected = true;
        sel.appendChild(opt);
    });
    ActualizarBotonVerEmpresa();
}

function ActualizarBotonVerEmpresa() {
    const btn = document.getElementById("btnAbrirEmpresaDesdeContacto");
    const sel = document.getElementById("c_empresa");
    if (!btn || !sel) return;
    btn.style.display = Number(sel.value) > 0 ? "inline-block" : "none";
}

function AbrirEmpresaDesdeContacto() {
    const indE = Number(document.getElementById("c_empresa").value);
    if (indE > 0) {
        document.getElementById("modalContacto").style.display = "none";
        EditarEmpresa(indE);
    }
}

function EsEmpresa() {
    const chk = document.getElementById("c_esEmpresa").checked;
    document.getElementById("c_empresa").disabled = chk;
}

function EditarContacto(ind, indEmpresaPreseleccionada = -1) {
    contactoActualInd = Number(ind);
    datoContactoEditandoInd = -1;
    CerrarPanel();

    // Limpiar campos de borrador de paneles laterales al cambiar de contacto
    if (document.getElementById("registroSeguimiento")) document.getElementById("registroSeguimiento").value = "";
    if (document.getElementById("descripcionTarea")) document.getElementById("descripcionTarea").value = "";
    if (document.getElementById("nuevoTipoDato")) document.getElementById("nuevoTipoDato").value = "";
    if (document.getElementById("nuevoDato")) document.getElementById("nuevoDato").value = "";
    const btnDato = document.getElementById("botonAgregrarDatoContacto");
    if (btnDato) btnDato.textContent = "Agregar";

    if (contactoActualInd === -1) {
        document.getElementById("tituloModalContacto").textContent = "Nuevo Contacto";
        document.getElementById("c_nombre").value = (document.getElementById("filtroNombreContacto")?.value || "").trim();
        document.getElementById("c_apellido").value = (document.getElementById("filtroApellidoContacto")?.value || "").trim();
        document.getElementById("c_cargo").value = (document.getElementById("filtroCargoContacto")?.value || "").trim();
        document.getElementById("c_esEmpresa").checked = false;
        // Priorizar la empresa desde la que se creó el contacto; si no, intentar con el filtro de texto
        let empPreseleccionada = Number(indEmpresaPreseleccionada) > 0 ? Number(indEmpresaPreseleccionada) : -1;
        if (empPreseleccionada === -1) {
            const fEmpTxt = normalizarClave(document.getElementById("filtroEmpresaContacto")?.value || "");
            if (fEmpTxt) {
                const empMatch = empresasGlobal.find(e => normalizarClave(getVal(e, ["nombre", "Nombre"])).includes(fEmpTxt));
                if (empMatch) empPreseleccionada = Number(getVal(empMatch, ["ind", "Ind"], 0));
            }
        }
        CargarSelectorEmpresas(empPreseleccionada);
    } else {
        const c = contactosGlobal.find(x => Number(getVal(x, ["ind", "Ind"], 0)) === contactoActualInd);
        if (!c) return;
        document.getElementById("tituloModalContacto").textContent = "Editar Contacto";
        document.getElementById("c_nombre").value = getVal(c, ["nombre", "Nombre"]);
        document.getElementById("c_apellido").value = getVal(c, ["apellido", "Apellido"]);
        document.getElementById("c_cargo").value = getVal(c, ["Profesión/Cargo", "profesion/cargo", "profesion", "cargo"]);
        const indE = Number(getVal(c, ["indEmpresa", "IndEmpresa"]));
        document.getElementById("c_esEmpresa").checked = false;
        document.getElementById("c_empresa").disabled = false;
        CargarSelectorEmpresas(indE);
        AbrirPanel("datos");
    }

    document.getElementById("guardarContacto").style.display = EsSoloLectura() ? "none" : "block";
    document.getElementById("modalContacto").style.display = "block";
}

async function GuardarContacto() {
    if (EsSoloLectura()) return;
    const nombre = document.getElementById("c_nombre").value.trim();
    const apellido = document.getElementById("c_apellido").value.trim();
    const cargo = document.getElementById("c_cargo").value.trim();
    const esEmp = document.getElementById("c_esEmpresa").checked;
    const indEmpresa = esEmp ? -1 : Number(document.getElementById("c_empresa").value);

    if (!nombre) {
        showToast("El nombre del contacto es obligatorio.", "error");
        return;
    }

    const vectorContacto = [contactoActualInd, nombre, apellido, cargo, indEmpresa];
    mostrarLoader("Guardando contacto...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({
                accion: ESCRIBE_CONTACTO,
                pos: contactoActualInd,
                contacto: vectorContacto
            })
        });
        const data = await res.json();
        if (data.status === "OK") {
            contactosGlobal = data.contactos || contactosGlobal;
            empresasGlobal = data.empresas || empresasGlobal;
            if (contactoActualInd === -1 && data.ind) {
                contactoActualInd = Number(data.ind);
                document.getElementById("tituloModalContacto").textContent = "Editar Contacto";
                AbrirPanel("datos");
            }
            ListarContactos();
            ListarEmpresas();
            showToast("Contacto guardado correctamente.", "success");
        }
    } catch (e) {
        showToast("Error al guardar contacto.", "error");
    } finally {
        ocultarLoader();
    }
}

function AbrirPanel(tipo) {
    if (contactoActualInd === -1) {
        showToast("Guarda primero el contacto.", "info");
        return;
    }
    document.querySelectorAll(".c_panelLateral").forEach(p => p.style.display = "none");
    if (tipo === "datos") {
        document.getElementById("tituloPanel").textContent = "Datos de Contacto";
        document.getElementById("c_panelDatos").style.display = "block";
        ListarDatosContacto(contactoActualInd);
    } else if (tipo === "seguimiento") {
        document.getElementById("tituloPanel").textContent = "Historial de Seguimiento";
        document.getElementById("c_panelSeguimiento").style.display = "block";
        ListarSeguimiento(contactoActualInd);
    } else if (tipo === "tareas") {
        document.getElementById("tituloPanel").textContent = "Tareas Pendientes";
        document.getElementById("c_panelTareas").style.display = "block";
        ListarTareas(contactoActualInd);
    }
    document.getElementById("panelLateral").style.width = "500px";
}

function CerrarPanel() {
    document.getElementById("panelLateral").style.width = "0";
}

function LlenarDatalistTiposDato() {
    const dl = document.getElementById("listaTiposDato");
    if (!dl) return;
    const tipos = new Set(["Correo", "Teléfono", "Celular", "WhatsApp", "Dirección", "LinkedIn"]);
    datosContactoGlobal.forEach(d => {
        const t = getVal(d, ["tipoDato", "TipoDato", "tipo", "nombreDato"], 2);
        if (t) tipos.add(String(t));
    });
    dl.innerHTML = "";
    tipos.forEach(t => {
        const opt = document.createElement("option");
        opt.value = t;
        dl.appendChild(opt);
    });
}

function ListarDatosContacto(indContacto) {
    const tbody = document.getElementById("c_listaDC");
    if (!tbody) return;
    tbody.innerHTML = "";
    const soloLectura = EsSoloLectura();

    datosContactoGlobal.forEach(d => {
        const indReg = Number(getVal(d, ["ind", "Ind"], 0));
        if (!indReg) return;
        const idC = Number(getVal(d, ["indContacto", "IndContacto", "contacto", "idContacto"], 1));
        if (idC === Number(indContacto)) {
            const tipo = String(getVal(d, ["tipoDato", "TipoDato", "tipo", "nombreDato"], 2));
            const dato = String(getVal(d, ["dato", "Dato", "valor"], 3));

            const tr = document.createElement("tr");
            const tdTipo = document.createElement("td");
            tdTipo.textContent = tipo;
            const tdDato = document.createElement("td");
            tdDato.style.wordBreak = "break-all";
            tdDato.textContent = dato;

            const tdAcc = document.createElement("td");
            tdAcc.className = "w3-center";
            const btnCopiar = document.createElement("button");
            btnCopiar.className = "w3-button w3-tiny w3-light-grey w3-round";
            btnCopiar.innerHTML = `<i class="fa fa-copy"></i>`;
            btnCopiar.title = "Copiar";
            btnCopiar.onclick = () => CopiarTexto(dato);
            tdAcc.appendChild(btnCopiar);

            if (!soloLectura) {
                const btnEditar = document.createElement("button");
                btnEditar.className = "w3-button w3-tiny w3-teal w3-round w3-margin-left";
                btnEditar.innerHTML = `<i class="fa fa-edit"></i>`;
                btnEditar.title = "Editar";
                btnEditar.onclick = () => EditarDatoContacto(indReg, tipo, dato);
                tdAcc.appendChild(btnEditar);
            }

            tr.appendChild(tdTipo);
            tr.appendChild(tdDato);
            tr.appendChild(tdAcc);
            tbody.appendChild(tr);
        }
    });
}

function EditarDatoContacto(indReg, tipo, dato) {
    datoContactoEditandoInd = Number(indReg);
    document.getElementById("nuevoTipoDato").value = tipo;
    document.getElementById("nuevoDato").value = dato;
    document.getElementById("botonAgregrarDatoContacto").textContent = "Actualizar";
}

function ValidarDatoContacto() {}
function ValidarSeguimiento() {}
function ValidarTarea() {}

async function AgregarDatoContacto() {
    if (EsSoloLectura() || contactoActualInd === -1) return;
    const tipo = document.getElementById("nuevoTipoDato").value.trim();
    const dato = document.getElementById("nuevoDato").value.trim();
    if (!tipo || !dato) {
        showToast("Ingresa tipo y valor del dato.", "error");
        return;
    }

    const pos = datoContactoEditandoInd !== -1 ? datoContactoEditandoInd : -1;
    const vector = [pos, contactoActualInd, tipo, dato];

    mostrarLoader("Guardando dato de contacto...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: ESCRIBIR_REGISTRO, hoja: "DatosContacto", pos, vector })
        });
        const data = await res.json();
        if (data.status === "OK") {
            datosContactoGlobal = data.matriz || datosContactoGlobal;
            datoContactoEditandoInd = -1;
            document.getElementById("nuevoTipoDato").value = "";
            document.getElementById("nuevoDato").value = "";
            document.getElementById("botonAgregrarDatoContacto").textContent = "Agregar";
            LlenarDatalistTiposDato();
            ListarDatosContacto(contactoActualInd);
            showToast("Dato guardado.", "success");
        }
    } catch (e) {
        showToast("Error al guardar dato.", "error");
    } finally {
        ocultarLoader();
    }
}

function CopiarTexto(texto) {
    const temp = document.createElement("textarea");
    temp.value = texto;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand("copy");
    document.body.removeChild(temp);
    showToast("Copiado al portapapeles.", "info");
}

function ListarSeguimiento(indContacto) {
    const cont = document.getElementById("listaRegistrosSeguimiento");
    if (!cont) return;
    cont.innerHTML = "";
    const registros = seguimientoGlobal
        .filter(s => Number(getVal(s, ["ind", "Ind"], 0)) > 0 && Number(getVal(s, ["indContacto", "IndContacto"], 1)) === Number(indContacto))
        .reverse();

    registros.forEach(s => {
        const card = document.createElement("div");
        card.className = "panel-item-card w3-small";
        card.innerHTML = `
            <div class="w3-text-grey w3-tiny"><i class="fa fa-calendar"></i> ${formatearFechaInput(getVal(s, ["fecha", "Fecha"], 2))}</div>
            <div style="margin-top:4px; white-space:pre-wrap;">${getVal(s, ["registro", "Registro"], 3)}</div>
        `;
        cont.appendChild(card);
    });
}

async function GuardarSeguimiento(pos) {
    if (EsSoloLectura()) return;
    let fecha = document.getElementById("fechaRegistroSeguimiento").value;
    let texto = document.getElementById("registroSeguimiento").value.trim();
    if (!fecha || !texto) {
        showToast("Ingresa fecha y descripción del seguimiento.", "error");
        return;
    }

    let vector = [pos, contactoActualInd, fecha, texto];
    mostrarLoader("Guardando seguimiento...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: ESCRIBIR_REGISTRO, hoja: "Seguimiento", pos: pos, vector: vector })
        });
        const data = await res.json();
        if (data.status === "OK") {
            seguimientoGlobal = data.matriz || seguimientoGlobal;
            document.getElementById("registroSeguimiento").value = "";
            if (typeof ValidarSeguimiento === "function") ValidarSeguimiento();
            ListarSeguimiento(contactoActualInd);
            showToast("Seguimiento registrado.", "success");
        }
    } catch (e) {
        showToast("Error al guardar seguimiento.", "error");
    } finally {
        ocultarLoader();
    }
}

function ListarTareas(indContacto) {
    const cont = document.getElementById("listaTareas");
    if (!cont) return;
    cont.innerHTML = "";
    const coloresPrio = ["#4caf50", "#2196f3", "#ff9800", "#f44336"];
    const textosPrio = ["Baja", "Media", "Alta", "Máxima"];

    const tareas = tareasGlobal.filter(t => Number(getVal(t, ["ind", "Ind"], 0)) > 0 && Number(getVal(t, ["indContacto", "IndContacto"], 1)) === Number(indContacto));
    tareas.forEach(t => {
        const indT = Number(getVal(t, ["ind", "Ind"], 0));
        const prio = Number(getVal(t, ["prioridad", "Prioridad"], 5));
        const card = document.createElement("div");
        card.className = "panel-item-card w3-small";
        card.style.borderLeftColor = coloresPrio[prio] || "#008080";
        card.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                    <span class="w3-tag w3-tiny w3-round" style="background:${coloresPrio[prio] || "#008080"}">${textosPrio[prio] || "Normal"}</span>
                    <span class="w3-tag w3-tiny w3-round w3-light-grey">${getVal(t, ["estado", "Estado"], 4)}</span>
                    <div style="margin-top:4px; white-space:pre-wrap;">${getVal(t, ["descripcion", "Descripcion"], 2)}</div>
                    <small class="w3-text-grey"><i class="fa fa-calendar"></i> ${formatearFechaInput(getVal(t, ["fechaEjecucion", "FechaEjecucion"], 3))}</small>
                </div>
                <button class="w3-button w3-tiny w3-teal w3-round" onclick="document.getElementById('modalContacto').style.display='none'; AtenderTarea(${indT});">Editar / Atender</button>
            </div>
        `;
        cont.appendChild(card);
    });
}

async function GuardarTarea(pos) {
    if (EsSoloLectura()) return;
    let desc = document.getElementById("descripcionTarea").value.trim();
    let fecha = document.getElementById("fechaTarea").value;
    let prio = Number(document.getElementById("prioridadTarea").value || 0);
    let est = document.getElementById("estadoTarea").value || "No iniciada";

    if (!desc || !fecha) {
        showToast("Ingresa descripción y fecha de ejecución.", "error");
        return;
    }

    let hoy = new Date().toISOString().split("T")[0];
    let datosTarea = {
        ind: Number(pos),
        indContacto: contactoActualInd,
        fechaInicio: hoy,
        descripcion: desc,
        fechaEjecucion: fecha,
        estado: est,
        prioridad: prio
    };

    mostrarLoader("Guardando tarea...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: ESCRIBIR_REGISTRO, hoja: "Tareas", pos: Number(pos), vector: datosTarea })
        });
        const data = await res.json();
        if (data.status === "OK") {
            tareasGlobal = data.matriz || tareasGlobal;
            document.getElementById("descripcionTarea").value = "";
            document.getElementById("prioridadTarea").value = "1";
            document.getElementById("estadoTarea").value = "No iniciada";
            if (typeof ValidarTarea === "function") ValidarTarea();
            ListarTareas(contactoActualInd);
            renderizarInterfaz();
            showToast("Tarea guardada.", "success");
        }
    } catch (e) {
        showToast("Error al guardar tarea.", "error");
    } finally {
        ocultarLoader();
    }
}

// ============================================================================
// PROVEEDORES Y LISTAS DE PRECIOS
// ============================================================================
function ListarProveedores() {
    const tbody = document.getElementById("bodyProveedores");
    if (!tbody) return;
    tbody.innerHTML = "";
    proveedoresGlobal.forEach(p => {
        const ind = Number(getVal(p, ["ind", "Ind"], 0));
        if (!ind) return;
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${getVal(p, ["nombre", "Nombre"])}</td>
            <td>${getVal(p, ["personaContacto", "PersonaContacto"])}</td>
            <td>${getVal(p, ["correo", "Correo"])}</td>
            <td>${getVal(p, ["whatsApp", "WhatsApp"])}</td>
            <td>${getVal(p, ["banco", "Banco"])}</td>
            <td class="w3-center"><button class="w3-button w3-tiny w3-teal w3-round" onclick="EditarProveedor(${ind})">Ver / Editar</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function EditarProveedor(ind) {
    proveedorActualInd = Number(ind);
    if (proveedorActualInd === -1) {
        document.getElementById("tituloModalProveedor").textContent = "Nuevo Proveedor";
        ["p_nombre", "p_personaContacto", "p_correo", "p_whatsApp", "p_direccion", "p_banco", "p_cuentaPago", "p_swift", "p_direccionBanco"]
            .forEach(id => document.getElementById(id).value = "");
    } else {
        const p = proveedoresGlobal.find(x => Number(getVal(x, ["ind", "Ind"], 0)) === proveedorActualInd);
        if (!p) return;
        document.getElementById("tituloModalProveedor").textContent = "Editar Proveedor";
        document.getElementById("p_nombre").value = getVal(p, ["nombre", "Nombre"]);
        document.getElementById("p_personaContacto").value = getVal(p, ["personaContacto", "PersonaContacto"]);
        document.getElementById("p_correo").value = getVal(p, ["correo", "Correo"]);
        document.getElementById("p_whatsApp").value = getVal(p, ["whatsApp", "WhatsApp"]);
        document.getElementById("p_direccion").value = getVal(p, ["direccion", "Dirección"]);
        document.getElementById("p_banco").value = getVal(p, ["banco", "Banco"]);
        document.getElementById("p_cuentaPago").value = getVal(p, ["cuentaPago", "CuentaPago"]);
        document.getElementById("p_swift").value = getVal(p, ["swift", "Swift"]);
        document.getElementById("p_direccionBanco").value = getVal(p, ["direccionBanco", "DireccionBanco"]);
    }
    document.getElementById("guardarProveedor").style.display = EsSoloLectura() ? "none" : "block";
    document.getElementById("modalProveedor").style.display = "block";
}

async function GuardarProveedor() {
    if (EsSoloLectura()) return;
    const vector = [
        proveedorActualInd,
        document.getElementById("p_nombre").value.trim(),
        document.getElementById("p_direccion").value.trim(),
        document.getElementById("p_personaContacto").value.trim(),
        document.getElementById("p_correo").value.trim(),
        document.getElementById("p_whatsApp").value.trim(),
        document.getElementById("p_cuentaPago").value.trim(),
        document.getElementById("p_banco").value.trim(),
        document.getElementById("p_swift").value.trim(),
        document.getElementById("p_direccionBanco").value.trim()
    ];
    mostrarLoader("Guardando proveedor...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: ESCRIBIR_REGISTRO, hoja: "Proveedores", pos: proveedorActualInd, vector })
        });
        const data = await res.json();
        if (data.status === "OK") {
            proveedoresGlobal = data.matriz || proveedoresGlobal;
            if (proveedorActualInd === -1 && data.ind) proveedorActualInd = Number(data.ind);
            ListarProveedores();
            showToast("Proveedor guardado.", "success");
        }
    } catch (e) {
        showToast("Error al guardar proveedor.", "error");
    } finally {
        ocultarLoader();
    }
}

function AbrirListasPrecios() {
    if (proveedorActualInd === -1) {
        showToast("Guarda primero el proveedor.", "info");
        return;
    }
    const sel = document.getElementById("lp_selectorLista");
    sel.innerHTML = `<option value="-1">-- Selecciona una lista --</option>`;
    listasPreciosGlobal
        .filter(l => Number(getVal(l, ["indProveedor", "IndProveedor"])) === proveedorActualInd)
        .forEach(l => {
            const opt = document.createElement("option");
            opt.value = getVal(l, ["ind", "Ind"]);
            opt.textContent = `${getVal(l, ["nombreLista", "NombreLista"])} (${formatearFechaInput(getVal(l, ["fechaEmision", "FechaEmision"]))})`;
            sel.appendChild(opt);
        });
    document.getElementById("bodyProductosLista").innerHTML = "";
    document.getElementById("boxAgregarProducto").style.display = "none";
    document.getElementById("modalListasPrecios").style.display = "block";
}

async function GuardarListaPrecios() {
    if (EsSoloLectura()) return;
    const nombre = document.getElementById("lp_nombre").value.trim();
    const fecha = document.getElementById("lp_fecha").value;
    if (!nombre || !fecha) return;
    const vector = [-1, proveedorActualInd, `LP-${Date.now()}`, nombre, fecha];
    mostrarLoader("Creando lista...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: ESCRIBIR_REGISTRO, hoja: "ListasPrecios", pos: -1, vector })
        });
        const data = await res.json();
        if (data.status === "OK") {
            listasPreciosGlobal = data.matriz || listasPreciosGlobal;
            document.getElementById("lp_nombre").value = "";
            AbrirListasPrecios();
            showToast("Lista de precios creada.", "success");
        }
    } catch (e) {
        showToast("Error al crear lista.", "error");
    } finally {
        ocultarLoader();
    }
}

function CargarProductosDeLista() {
    const indL = Number(document.getElementById("lp_selectorLista").value);
    document.getElementById("boxAgregarProducto").style.display = indL > 0 && !EsSoloLectura() ? "block" : "none";
    const tbody = document.getElementById("bodyProductosLista");
    tbody.innerHTML = "";
    productosListaGlobal
        .filter(p => Number(getVal(p, ["indListaPrecios", "IndListaPrecios"])) === indL)
        .forEach(p => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${getVal(p, ["referencia", "Referencia"])}</td>
                <td>${getVal(p, ["nombreProducto", "NombreProducto"])}</td>
                <td>${getVal(p, ["descripcion", "Descripcion"])}</td>
                <td>$${Number(getVal(p, ["precioProveedor", "PrecioProveedor"]) || 0).toFixed(2)}</td>
            `;
            tbody.appendChild(tr);
        });
}

async function AgregarProductoLista() {
    if (EsSoloLectura()) return;
    const indL = Number(document.getElementById("lp_selectorLista").value);
    const ref = document.getElementById("pr_referencia").value.trim();
    const nom = document.getElementById("pr_nombre").value.trim();
    const desc = document.getElementById("pr_descripcion").value.trim();
    const pre = Number(document.getElementById("pr_precio").value || 0);
    if (!ref || !nom || indL <= 0) return;

    const vector = [-1, indL, ref, nom, desc, pre];
    mostrarLoader("Agregando producto...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: ESCRIBIR_REGISTRO, hoja: "ProductosLista", pos: -1, vector })
        });
        const data = await res.json();
        if (data.status === "OK") {
            productosListaGlobal = data.matriz || productosListaGlobal;
            document.getElementById("pr_referencia").value = "";
            document.getElementById("pr_nombre").value = "";
            document.getElementById("pr_descripcion").value = "";
            document.getElementById("pr_precio").value = "";
            CargarProductosDeLista();
            showToast("Producto agregado.", "success");
        }
    } catch (e) {
        showToast("Error al agregar producto.", "error");
    } finally {
        ocultarLoader();
    }
}

// ============================================================================
// ÓRDENES DE COMPRA E IMPRESIÓN EN INGLÉS
// ============================================================================
function ListarOrdenes() {
    const tbody = document.getElementById("bodyOrdenes");
    if (!tbody) return;
    tbody.innerHTML = "";
    ordenesCompraGlobal.forEach(o => {
        const ind = Number(getVal(o, ["ind", "Ind"], 0));
        if (!ind) return;
        const indP = Number(getVal(o, ["indProveedor", "IndProveedor"]));
        const prov = proveedoresGlobal.find(p => Number(getVal(p, ["ind", "Ind"], 0)) === indP);
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${getVal(o, ["consecutivoOrden", "ConsecutivoOrden"])}</td>
            <td>${prov ? getVal(prov, ["nombre", "Nombre"]) : ""}</td>
            <td>${formatearFechaInput(getVal(o, ["fechaOrden", "FechaOrden"]))}</td>
            <td>${getVal(o, ["incluyeFlete", "IncluyeFlete"])}</td>
            <td>$${Number(getVal(o, ["valorTotal", "ValorTotal"]) || 0).toFixed(2)}</td>
            <td class="w3-center">
                <button class="w3-button w3-tiny w3-blue w3-round" onclick="ImprimirOrden(${ind})"><i class="fa fa-print"></i> PO</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function EditarOrden(ind) {
    ordenActualInd = Number(ind);
    itemsOrdenActual = [];
    const selP = document.getElementById("po_proveedor");
    selP.innerHTML = `<option value="-1">-- Selecciona Proveedor --</option>`;
    proveedoresGlobal.forEach(p => {
        const idP = Number(getVal(p, ["ind", "Ind"], 0));
        if (!idP) return;
        const opt = document.createElement("option");
        opt.value = idP;
        opt.textContent = getVal(p, ["nombre", "Nombre"]);
        selP.appendChild(opt);
    });
    document.getElementById("po_listaPrecios").innerHTML = "";
    document.getElementById("po_consecutivo").value = `PO-${new Date().getFullYear()}-${String(ordenesCompraGlobal.length + 1).padStart(3, "0")}`;
    RenderizarItemsPO();
    document.getElementById("modalOrden").style.display = "block";
}

function CargarListasProveedor() {
    const indP = Number(document.getElementById("po_proveedor").value);
    const selL = document.getElementById("po_listaPrecios");
    selL.innerHTML = `<option value="-1">-- Selecciona Lista --</option>`;
    listasPreciosGlobal
        .filter(l => Number(getVal(l, ["indProveedor", "IndProveedor"])) === indP)
        .forEach(l => {
            const opt = document.createElement("option");
            opt.value = getVal(l, ["ind", "Ind"]);
            opt.textContent = getVal(l, ["nombreLista", "NombreLista"]);
            selL.appendChild(opt);
        });
}

function HabilitarSelectorProductos() {
    const indL = Number(document.getElementById("po_listaPrecios").value);
    const selPr = document.getElementById("po_selectorProducto");
    const btn = document.getElementById("btnAgregarItemPO");
    selPr.innerHTML = "";
    const prods = productosListaGlobal.filter(p => Number(getVal(p, ["indListaPrecios", "IndListaPrecios"])) === indL);
    prods.forEach(p => {
        const opt = document.createElement("option");
        opt.value = getVal(p, ["ind", "Ind"]);
        opt.textContent = `${getVal(p, ["referencia", "Referencia"])} - ${getVal(p, ["nombreProducto", "NombreProducto"])} ($${getVal(p, ["precioProveedor", "PrecioProveedor"])})`;
        selPr.appendChild(opt);
    });
    selPr.disabled = prods.length === 0;
    btn.disabled = prods.length === 0;
}

function AgregarItemAOrden() {
    const indPr = Number(document.getElementById("po_selectorProducto").value);
    const cant = Number(document.getElementById("po_cantidadProducto").value || 1);
    const prod = productosListaGlobal.find(p => Number(getVal(p, ["ind", "Ind"])) === indPr);
    if (!prod || cant <= 0) return;

    const unit = Number(getVal(prod, ["precioProveedor", "PrecioProveedor"]) || 0);
    itemsOrdenActual.push({
        referencia: getVal(prod, ["referencia", "Referencia"]),
        nombreProducto: getVal(prod, ["nombreProducto", "NombreProducto"]),
        cantidad: cant,
        precioUnitario: unit,
        valorTotal: unit * cant
    });
    RenderizarItemsPO();
}

function RenderizarItemsPO() {
    const tbody = document.getElementById("bodyItemsPO");
    tbody.innerHTML = "";
    let total = 0;
    itemsOrdenActual.forEach((it, idx) => {
        total += it.valorTotal;
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${idx + 1}</td>
            <td>${it.referencia}</td>
            <td>${it.nombreProducto}</td>
            <td>${it.cantidad}</td>
            <td>$${it.precioUnitario.toFixed(2)}</td>
            <td>$${it.valorTotal.toFixed(2)}</td>
            <td><button class="w3-button w3-tiny w3-red w3-round" onclick="itemsOrdenActual.splice(${idx},1); RenderizarItemsPO();">&times;</button></td>
        `;
        tbody.appendChild(tr);
    });
    document.getElementById("totalMontoPO").innerHTML = `<b>$${total.toFixed(2)}</b>`;
}

async function GuardarOrdenCompra() {
    if (EsSoloLectura()) return;
    const indP = Number(document.getElementById("po_proveedor").value);
    const indL = Number(document.getElementById("po_listaPrecios").value);
    const cons = document.getElementById("po_consecutivo").value.trim();
    const fecha = document.getElementById("po_fecha").value;
    const flete = document.getElementById("po_incluyeFlete").checked ? "SI" : "NO";
    const obs = document.getElementById("po_observaciones").value.trim();
    const total = itemsOrdenActual.reduce((acc, i) => acc + i.valorTotal, 0);

    if (indP <= 0 || itemsOrdenActual.length === 0) {
        showToast("Selecciona proveedor y agrega al menos un producto.", "error");
        return;
    }

    const vectorOrden = [ordenActualInd, indP, indL, cons, fecha, flete, obs, total];
    mostrarLoader("Emitiendo orden de compra...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({
                accion: GUARDAR_ORDEN_COMPLETA,
                pos: ordenActualInd,
                orden: vectorOrden,
                detalles: itemsOrdenActual
            })
        });
        const data = await res.json();
        if (data.status === "OK") {
            ordenesCompraGlobal = data.ordenesCompra || ordenesCompraGlobal;
            detalleOrdenesGlobal = data.detalleOrdenes || detalleOrdenesGlobal;
            ListarOrdenes();
            document.getElementById("modalOrden").style.display = "none";
            showToast("Orden de compra emitida.", "success");
        }
    } catch (e) {
        showToast("Error al emitir orden.", "error");
    } finally {
        ocultarLoader();
    }
}

function ImprimirOrden(indOrden) {
    const o = ordenesCompraGlobal.find(x => Number(getVal(x, ["ind", "Ind"], 0)) === Number(indOrden));
    if (!o) return;
    const p = proveedoresGlobal.find(x => Number(getVal(x, ["ind", "Ind"], 0)) === Number(getVal(o, ["indProveedor", "IndProveedor"])));
    const l = listasPreciosGlobal.find(x => Number(getVal(x, ["ind", "Ind"], 0)) === Number(getVal(o, ["indListaPrecios", "IndListaPrecios"])));
    const items = detalleOrdenesGlobal.filter(d => Number(getVal(d, ["indOrdenCompra", "IndOrdenCompra"])) === Number(indOrden));

    document.getElementById("print_po_number").textContent = getVal(o, ["consecutivoOrden", "ConsecutivoOrden"]);
    document.getElementById("print_po_date").textContent = formatearFechaInput(getVal(o, ["fechaOrden", "FechaOrden"]));
    document.getElementById("print_po_vendor_info").innerHTML = p ? `<b>${getVal(p, ["nombre", "Nombre"])}</b><br>${getVal(p, ["direccion", "Dirección"])}<br>Contact: ${getVal(p, ["personaContacto", "PersonaContacto"])}<br>${getVal(p, ["correo", "Correo"])}` : "";
    document.getElementById("print_po_bank_info").innerHTML = p ? `Bank: ${getVal(p, ["banco", "Banco"])}<br>Account: ${getVal(p, ["cuentaPago", "CuentaPago"])}<br>SWIFT: ${getVal(p, ["swift", "Swift"])}<br>${getVal(p, ["direccionBanco", "DireccionBanco"])}` : "";
    document.getElementById("print_po_pricelist_ref").textContent = l ? getVal(l, ["nombreLista", "NombreLista"]) : "N/A";
    document.getElementById("print_po_freight_status").textContent = getVal(o, ["incluyeFlete", "IncluyeFlete"]) === "SI" ? "INCLUDES FREIGHT" : "EXCLUDES FREIGHT";
    document.getElementById("print_po_notes").textContent = getVal(o, ["observaciones", "Observaciones"]);

    const tbody = document.getElementById("print_po_items_body");
    tbody.innerHTML = "";
    items.forEach((it, idx) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${idx + 1}</td>
            <td>${getVal(it, ["referencia", "Referencia"])}</td>
            <td>${getVal(it, ["nombreProducto", "NombreProducto"])}</td>
            <td style="text-align:center;">${getVal(it, ["cantidad", "Cantidad"])}</td>
            <td style="text-align:right;">$${Number(getVal(it, ["precioUnitario", "PrecioUnitario"]) || 0).toFixed(2)}</td>
            <td style="text-align:right;">$${Number(getVal(it, ["valorTotal", "ValorTotal"]) || 0).toFixed(2)}</td>
        `;
        tbody.appendChild(tr);
    });
    document.getElementById("print_po_total_amount").textContent = `$${Number(getVal(o, ["valorTotal", "ValorTotal"]) || 0).toFixed(2)}`;
    document.getElementById("modalImpresionPO").style.display = "block";
}

// ============================================================================
// GESTIÓN DE USUARIOS
// ============================================================================
function ListarUsuarios() {
    const tbody = document.getElementById("bodyUsuarios");
    if (!tbody) return;
    tbody.innerHTML = "";
    usuariosGlobal.forEach(u => {
        const ind = Number(getVal(u, ["ind", "Ind"], 0));
        if (!ind) return;
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${getVal(u, ["usuario", "Usuario"])}</td>
            <td>${getVal(u, ["nombre", "Nombre"])}</td>
            <td>${getVal(u, ["rol", "Rol"])}</td>
            <td>${getVal(u, ["estado", "Estado"])}</td>
            <td class="w3-center"><button class="w3-button w3-tiny w3-teal w3-round" onclick="EditarUsuario(${ind})">Editar</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function EditarUsuario(ind) {
    usuarioEditandoInd = Number(ind);
    if (usuarioEditandoInd === -1) {
        document.getElementById("u_usuario").value = "";
        document.getElementById("u_clave").value = "";
        document.getElementById("u_nombre").value = "";
        document.getElementById("u_rol").value = "Operativo";
        document.getElementById("u_estado").value = "Activo";
    } else {
        const u = usuariosGlobal.find(x => Number(getVal(x, ["ind", "Ind"], 0)) === usuarioEditandoInd);
        if (!u) return;
        document.getElementById("u_usuario").value = getVal(u, ["usuario", "Usuario"]);
        document.getElementById("u_clave").value = getVal(u, ["clave", "Clave"]);
        document.getElementById("u_nombre").value = getVal(u, ["nombre", "Nombre"]);
        document.getElementById("u_rol").value = getVal(u, ["rol", "Rol"]);
        document.getElementById("u_estado").value = getVal(u, ["estado", "Estado"]);
    }
    document.getElementById("modalGestionUsuario").style.display = "block";
}

async function GuardarUsuario() {
    const vector = [
        usuarioEditandoInd,
        document.getElementById("u_usuario").value.trim(),
        document.getElementById("u_clave").value.trim(),
        document.getElementById("u_nombre").value.trim(),
        document.getElementById("u_rol").value,
        document.getElementById("u_estado").value
    ];
    mostrarLoader("Guardando usuario...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: GUARDAR_USUARIO, pos: usuarioEditandoInd, vector })
        });
        const data = await res.json();
        if (data.status === "OK") {
            usuariosGlobal = data.matriz || usuariosGlobal;
            ListarUsuarios();
            document.getElementById("modalGestionUsuario").style.display = "none";
            showToast("Usuario guardado.", "success");
        }
    } catch (e) {
        showToast("Error al guardar usuario.", "error");
    } finally {
        ocultarLoader();
    }
}
