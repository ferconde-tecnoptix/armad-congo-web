// ============================================================================
// FRONTEND JAVASCRIPT - FOLLOWAPP (v2.5.9 - Soporte TipoPersona y Profesión/Cargo)
// ============================================================================
const JS_VERSION = "2.5.9";
const appFollowApp = 'https://script.google.com/macros/s/AKfycbxpiAuw_K8GgqkL7aNJyEO2feUfKT4ArMuARtHLwB_g4md18i1ucEwKt8g6khCKE2mRKw/exec';

// Constantes de acciones API
const CARGAR_INFO = 0;
const ESCRIBIR_REGISTRO = 1;
const ESCRIBE_CONTACTO = 2;
const GUARDAR_ORDEN_COMPLETA = 3;
const LOGIN_USUARIO = 4;
const GUARDAR_USUARIO = 5;
const REPROGRAMAR_TAREAS_MASIVO = 6;

// Almacenamiento global en memoria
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

// Variables de estado de edición
let usuarioActual = null;
let empresaActualInd = -1;
let contactoActualInd = -1;
let tareaActualInicioInd = -1;
let proveedorActualInd = -1;
let ordenActualInd = -1;
let usuarioEditandoInd = -1;
let datoContactoEditandoInd = -1;
let itemsOrdenActual = [];

// ============================================================================
// UTILIDADES DE INTERFAZ Y LECTURA SEGURA
// ============================================================================
function normalizarClave(str) {
    return String(str || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function getVal(obj, ...keys) {
    if (!obj) return "";
    for (let k of keys) {
        if (obj[k] !== undefined && obj[k] !== null) return obj[k];
    }
    let objKeys = Object.keys(obj);
    for (let k of keys) {
        let target = normalizarClave(k);
        let found = objKeys.find(ok => normalizarClave(ok) === target);
        if (found && obj[found] !== undefined && obj[found] !== null) return obj[found];
    }
    return "";
}

function mostrarLoader(texto = "Procesando...") {
    let loader = document.getElementById("loader");
    let txt = document.getElementById("textoLoader");
    if (txt) txt.innerText = texto;
    if (loader) loader.style.display = "flex";
}

function ocultarLoader() {
    let loader = document.getElementById("loader");
    if (loader) loader.style.display = "none";
}

function showToast(mensaje, tipo = "info") {
    let container = document.getElementById("toastContainer");
    if (!container) return;
    let toast = document.createElement("div");
    toast.className = `toast-message toast-${tipo}`;
    toast.innerHTML = `<span>${mensaje}</span><span style="margin-left:12px; cursor:pointer; font-weight:bold;" onclick="this.parentElement.remove()">×</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        if (toast.parentElement) toast.remove();
    }, 5000);
}

function MostrarVersiones() {
    let htmlVer = document.body ? (document.body.getAttribute("data-html-version") || "2.5.0") : "2.5.0";
    let textoVersion = "HTML: v" + htmlVer + " | JS: v" + JS_VERSION;
    let footerEl = document.getElementById("footerVersionInfo");
    let loginEl = document.getElementById("loginVersionInfo");
    if (footerEl) footerEl.innerText = textoVersion;
    if (loginEl) loginEl.innerText = textoVersion;
}

// ============================================================================
// CONTROL DE ACCESO, SESIÓN Y PERMISOS
// ============================================================================
function EsSoloLectura() {
    if (!usuarioActual) return true;
    return String(usuarioActual.rol || "").toLowerCase() === "consulta";
}

function EsAdministrador() {
    if (!usuarioActual) return false;
    return String(usuarioActual.rol || "").toLowerCase() === "administrador";
}

function AplicarPermisosUI() {
    let esLectura = EsSoloLectura();
    let esAdmin = EsAdministrador();

    let btnUsuarios = document.getElementById("busuarios");
    if (btnUsuarios) btnUsuarios.style.display = esAdmin ? "inline-block" : "none";

    let botonesCrear = ["btnNuevaEmpresa", "btnNuevoContacto", "btnNuevoProveedor", "btnNuevaOrden", "barraReprogramacionMasiva"];
    botonesCrear.forEach(id => {
        let el = document.getElementById(id);
        if (el) el.style.display = esLectura ? "none" : (id === "barraReprogramacionMasiva" ? "flex" : "inline-block");
    });
}

async function IniciarSesion() {
    let user = document.getElementById("login_usuario")?.value.trim();
    let pass = document.getElementById("login_clave")?.value.trim();
    if (!user || !pass) {
        showToast("Ingresa usuario y contraseña.", "error");
        return;
    }

    mostrarLoader("Verificando credenciales...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: LOGIN_USUARIO, usuario: user, clave: pass })
        });
        const texto = await res.text();
        let data;
        try {
            data = JSON.parse(texto);
        } catch (parseErr) {
            throw new Error("Respuesta no válida del servidor (verifica permisos de Apps Script).");
        }

        if (data.status === "OK" && data.usuario) {
            usuarioActual = data.usuario;
            sessionStorage.setItem("followapp_user", JSON.stringify(usuarioActual));
            ActivarSesionEnUI();
            await CargarDatosIniciales();
        } else {
            showToast(data.message || "Credenciales inválidas.", "error");
        }
    } catch (e) {
        console.error(e);
        showToast("Error de conexión con el servidor: " + e.message, "error");
    } finally {
        ocultarLoader();
    }
}

function ActivarSesionEnUI() {
    if (!usuarioActual) return;
    let modalLogin = document.getElementById("modalLogin");
    if (modalLogin) modalLogin.style.display = "none";

    let badge = document.getElementById("badgeUsuario");
    if (badge) badge.style.display = "block";

    let lblNombre = document.getElementById("lblNombreUsuario");
    let lblRol = document.getElementById("lblRolUsuario");
    if (lblNombre) lblNombre.innerText = usuarioActual.nombre || usuarioActual.usuario;
    if (lblRol) lblRol.innerText = usuarioActual.rol || "Operativo";

    AplicarPermisosUI();
}

function CerrarSesion() {
    usuarioActual = null;
    sessionStorage.removeItem("followapp_user");
    location.reload();
}

async function CargarDatosIniciales() {
    mostrarLoader("Cargando base de datos...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: CARGAR_INFO })
        });
        const texto = await res.text();
        let data;
        try {
            data = JSON.parse(texto);
        } catch (parseErr) {
            throw new Error("El servidor devolvió HTML en lugar de JSON. Verifica la implementación del Apps Script.");
        }

        if (data.status === "OK") {
            contactosGlobal = Array.isArray(data.contactos) ? data.contactos : [];
            empresasGlobal = Array.isArray(data.empresas) ? data.empresas : [];
            seguimientoGlobal = Array.isArray(data.seguimiento) ? data.seguimiento : [];
            tareasGlobal = Array.isArray(data.tareas) ? data.tareas : [];
            datosContactoGlobal = Array.isArray(data.datosContacto) ? data.datosContacto : [];
            proveedoresGlobal = Array.isArray(data.proveedores) ? data.proveedores : [];
            listasPreciosGlobal = Array.isArray(data.listasPrecios) ? data.listasPrecios : [];
            productosListaGlobal = Array.isArray(data.productosLista) ? data.productosLista : [];
            ordenesCompraGlobal = Array.isArray(data.ordenesCompra) ? data.ordenesCompra : [];
            detalleOrdenesGlobal = Array.isArray(data.detalleOrdenes) ? data.detalleOrdenes : [];
            usuariosGlobal = Array.isArray(data.usuarios) ? data.usuarios : [];

            renderizarInterfaz();
            ListarEmpresas();
            ListarContactos();
            ListarProveedores();
            ListarOrdenes();
            if (EsAdministrador()) ListarUsuarios();
            showToast("Datos sincronizados correctamente.", "success");
        } else {
            showToast("Error del servidor: " + (data.message || data.status), "error");
        }
    } catch (e) {
        console.error("Fallo en CargarDatosIniciales:", e);
        showToast("Error al cargar datos: " + e.message, "error");
    } finally {
        ocultarLoader();
    }
}

window.addEventListener("DOMContentLoaded", () => {
    MostrarVersiones();
    let saved = sessionStorage.getItem("followapp_user");
    if (saved) {
        try {
            usuarioActual = JSON.parse(saved);
            ActivarSesionEnUI();
            CargarDatosIniciales();
        } catch (e) {
            sessionStorage.removeItem("followapp_user");
        }
    }
});

// ============================================================================
// NAVEGACIÓN Y FILTROS GENERALES
// ============================================================================
function AbrirSeccion(idSeccion, idBoton) {
    document.querySelectorAll(".seccion").forEach(sec => sec.style.display = "none");
    document.querySelectorAll(".navegacion").forEach(btn => btn.classList.remove("w3-teal"));

    let sec = document.getElementById(idSeccion);
    if (sec) sec.style.display = "block";

    let btn = document.getElementById(idBoton);
    if (btn) btn.classList.add("w3-teal");

    if (idSeccion === "inicio") renderizarInterfaz();
    if (idSeccion === "empresas") ListarEmpresas();
    if (idSeccion === "contactos") ListarContactos();
    if (idSeccion === "proveedores") ListarProveedores();
    if (idSeccion === "ordenes") ListarOrdenes();
    if (idSeccion === "usuarios") ListarUsuarios();
}

function controlarBotonBorrado(input, idBoton) {
    let btn = document.getElementById(idBoton);
    if (!btn) return;
    btn.style.display = input.value.length > 0 ? "block" : "none";
}

function limpiarCampo(idInput, idBoton) {
    let inp = document.getElementById(idInput);
    let btn = document.getElementById(idBoton);
    if (inp) {
        inp.value = "";
        inp.dispatchEvent(new Event("keyup"));
    }
    if (btn) btn.style.display = "none";
}

// ============================================================================
// INICIO: MATRIZ DE PRIORIDAD VS URGENCIA Y REPROGRAMACIÓN MASIVA
// ============================================================================
function DiasRestantes(fechaStr) {
    if (!fechaStr) return 999;
    let partes = String(fechaStr).split("-");
    if (partes.length !== 3) return 999;
    let fechaObj = new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]));
    let hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return Math.round((fechaObj - hoy) / (1000 * 60 * 60 * 24));
}

function calcularUrgencia(fechaStr) {
    let dias = DiasRestantes(fechaStr);
    if (dias <= 0) return 95;
    if (dias >= 30) return 10;
    return Math.round(95 - (dias / 30) * 85);
}

function renderizarInterfaz() {
    let contenedorLista = document.getElementById("i_listaTareas");
    let canvas = document.getElementById("canvasTareas");
    if (!contenedorLista || !canvas) return;

    contenedorLista.innerHTML = "";
    canvas.innerHTML = "";

    let chkAll = document.getElementById("chkSeleccionarTodasTareas");
    if (chkAll) chkAll.checked = false;

    let fMax = document.getElementById("p_maxima")?.checked;
    let fAlt = document.getElementById("p_alta")?.checked;
    let fMed = document.getElementById("p_media")?.checked;
    let fBaj = document.getElementById("p_baja")?.checked;

    let eNoIni = document.getElementById("e_noIniciada")?.checked;
    let eIni = document.getElementById("e_iniciada")?.checked;
    let eTer = document.getElementById("e_terminada")?.checked;
    let eSus = document.getElementById("e_suspendida")?.checked;
    let eCan = document.getElementById("e_cancelada")?.checked;

    let filtroUrg = document.getElementById("filtroUrgencia")?.value || "cualquierMomento";
    let esLectura = EsSoloLectura();

    let htmlTabla = `
        <table class="w3-table-all w3-hoverable w3-small">
            <thead>
                <tr class="w3-teal">
                    ${!esLectura ? '<th style="width:32px;" class="w3-center">Sel.</th>' : ''}
                    <th>Contacto / Empresa</th>
                    <th>Descripción Tarea</th>
                    <th>Fecha</th>
                    <th>Prioridad</th>
                    <th>Estado</th>
                    <th class="w3-center">Acción</th>
                </tr>
            </thead>
            <tbody>
    `;

    let hayTareas = false;

    for (let i = 0; i < tareasGlobal.length; i++) {
        let t = tareasGlobal[i];
        let indT = Number(getVal(t, 'ind', 'Ind'));
        if (!indT || indT === 0) continue;

        let prio = Number(getVal(t, 'prioridad', 'Prioridad') || 0);
        if (isNaN(prio) || prio < 0) prio = 0;
        if (prio > 3) prio = 3;

        let est = String(getVal(t, 'estado', 'Estado') || "No iniciada");
        let fechaEj = String(getVal(t, 'fechaEjecucion', 'FechaEjecucion') || "");
        let desc = String(getVal(t, 'descripcion', 'Descripcion') || "");
        let indCont = Number(getVal(t, 'indContacto', 'IndContacto') || 0);

        if (prio === 3 && !fMax) continue;
        if (prio === 2 && !fAlt) continue;
        if (prio === 1 && !fMed) continue;
        if (prio === 0 && !fBaj) continue;

        if (est === "No iniciada" && !eNoIni) continue;
        if (est === "Iniciada" && !eIni) continue;
        if (est === "Terminada" && !eTer) continue;
        if (est === "Suspendida" && !eSus) continue;
        if (est === "Cancelada" && !eCan) continue;

        let dias = DiasRestantes(fechaEj);
        if (filtroUrg === "unDia" && dias > 1) continue;
        if (filtroUrg === "unaSemana" && dias > 7) continue;
        if (filtroUrg === "unaQuincena" && dias > 15) continue;
        if (filtroUrg === "unMes" && dias > 30) continue;

        hayTareas = true;

        let contacto = contactosGlobal.find(c => Number(getVal(c, 'ind', 'Ind')) === indCont);
        let nombreContacto = contacto ? `${getVal(contacto, 'nombre', 'Nombre')} ${getVal(contacto, 'apellido', 'Apellido')}` : "Sin contacto";
        let indEmp = contacto ? Number(getVal(contacto, 'indEmpresa', 'IndEmpresa') || 0) : 0;
        let empresa = empresasGlobal.find(e => Number(getVal(e, 'ind', 'Ind')) === indEmp);
        let nombreEmpresa = empresa ? getVal(empresa, 'nombre', 'Nombre') : "";

        let etiquetasPrio = ["Baja", "Media", "Alta", "Máxima"];
        let coloresPrio = ["#2196F3", "#4CAF50", "#FF9800", "#F44336"];

        let urgenciaPct = calcularUrgencia(fechaEj);
        let prioridadPct = ((prio + 0.5) / 4) * 100;

        let posX = Math.max(5, Math.min(90, urgenciaPct));
        let posY = Math.max(5, Math.min(90, prioridadPct));

        let punto = document.createElement("div");
        punto.style.position = "absolute";
        punto.style.left = posX + "%";
        punto.style.bottom = posY + "%";
        punto.style.transform = "translate(-50%, 50%)";
        punto.style.width = "14px";
        punto.style.height = "14px";
        punto.style.borderRadius = "50%";
        punto.style.backgroundColor = coloresPrio[prio];
        punto.style.border = "2px solid #fff";
        punto.style.boxShadow = "0 1px 4px rgba(0,0,0,0.5)";
        punto.style.cursor = "pointer";
        punto.style.zIndex = "2";
        punto.title = `${nombreContacto} - ${desc} (Vence: ${fechaEj || 'Sin fecha'} | ${dias < 0 ? 'Vencida hace ' + Math.abs(dias) + 'd' : 'En ' + dias + 'd'})`;
        punto.onclick = () => AtenderTarea(indT);
        canvas.appendChild(punto);

        htmlTabla += `
            <tr>
                ${!esLectura ? `<td class="w3-center"><input type="checkbox" class="w3-check chk-tarea-masiva" value="${indT}" onclick="ActualizarContadorTareasSeleccionadas()"></td>` : ''}
                <td><b>${nombreContacto}</b><br><span class="w3-tiny w3-text-grey">${nombreEmpresa}</span></td>
                <td>${desc}</td>
                <td style="white-space:nowrap;">${fechaEj}</td>
                <td><span class="w3-tag w3-round" style="background-color:${coloresPrio[prio]}">${etiquetasPrio[prio]}</span></td>
                <td>${est}</td>
                <td class="w3-center">
                    <button class="w3-button w3-tiny w3-teal w3-round" onclick="AtenderTarea(${indT})">
                        ${esLectura ? 'Ver' : 'Atender'}
                    </button>
                </td>
            </tr>
        `;
    }

    htmlTabla += `</tbody></table>`;
    if (!hayTareas) {
        contenedorLista.innerHTML = `<div class="w3-panel w3-pale-yellow w3-border w3-round w3-padding">No hay tareas pendientes con los filtros seleccionados.</div>`;
    } else {
        contenedorLista.innerHTML = htmlTabla;
    }
    ActualizarContadorTareasSeleccionadas();
}

function ToggleSeleccionarTodasTareas(marcar) {
    let checkboxes = document.querySelectorAll(".chk-tarea-masiva");
    checkboxes.forEach(cb => cb.checked = marcar);
    ActualizarContadorTareasSeleccionadas();
}

function ActualizarContadorTareasSeleccionadas() {
    let seleccionados = document.querySelectorAll(".chk-tarea-masiva:checked").length;
    let lbl = document.getElementById("lblContadorTareasSel");
    if (lbl) lbl.innerText = seleccionados;
}

async function ReprogramarTareasSeleccionadas() {
    if (EsSoloLectura()) return;

    let checkboxes = document.querySelectorAll(".chk-tarea-masiva:checked");
    if (checkboxes.length === 0) {
        showToast("Selecciona al menos una tarea para correr la fecha.", "error");
        return;
    }

    let nuevaFecha = document.getElementById("fechaReprogramacionMasiva")?.value;
    if (!nuevaFecha) {
        showToast("Selecciona la nueva fecha destino.", "error");
        return;
    }

    let indices = Array.from(checkboxes).map(cb => Number(cb.value));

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
            showToast(`${indices.length} tarea(s) movidas al ${nuevaFecha}.`, "success");
        } else {
            showToast(data.message || "Error al reprogramar tareas.", "error");
        }
    } catch (e) {
        console.error(e);
        showToast("Error de red al reprogramar tareas.", "error");
    } finally {
        ocultarLoader();
    }
}

function AtenderTarea(indT) {
    tareaActualInicioInd = Number(indT);
    let t = tareasGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === tareaActualInicioInd);
    if (!t) return;

    let indCont = Number(getVal(t, 'indContacto', 'IndContacto') || 0);
    let c = contactosGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === indCont);
    let indEmp = c ? Number(getVal(c, 'indEmpresa', 'IndEmpresa') || 0) : 0;
    let e = empresasGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === indEmp);

    document.getElementById("i_nombre").innerText = c ? getVal(c, 'nombre', 'Nombre') : "N/A";
    document.getElementById("i_apellido").innerText = c ? getVal(c, 'apellido', 'Apellido') : "";
    document.getElementById("i_cargo").innerText = c ? getVal(c, 'cargo', 'Cargo', 'profesion', 'Profesión', 'Profesión/Cargo', 'profesion/cargo', 'puesto', 'ocupacion') : "";
    document.getElementById("i_empresa").innerText = e ? getVal(e, 'nombre', 'Nombre') : "Independiente";

    let btnVerC = document.getElementById("i_verContacto");
    if (btnVerC) {
        btnVerC.onclick = () => {
            document.getElementById("modalInicio").style.display = "none";
            AbrirSeccion('contactos', 'bcontactos');
            EditarContacto(indCont);
        };
    }

    let tbody = document.getElementById("i_listaDC");
    tbody.innerHTML = "";
    datosContactoGlobal.forEach(dc => {
        let vals = Object.values(dc);
        let idC = Number(getVal(dc, 'indContacto', 'IndContacto', 'contacto', 'Contacto') || vals[1] || 0);
        let idReg = Number(getVal(dc, 'ind', 'Ind') || vals[0] || 0);
        if (idReg !== 0 && idC === indCont) {
            let tr = document.createElement("tr");
            let td1 = document.createElement("td");
            td1.style.fontWeight = "bold";
            td1.innerText = getVal(dc, 'tipoDato', 'TipoDato', 'tipo', 'Tipo') || vals[2] || "";
            let td2 = document.createElement("td");
            td2.style.wordBreak = "break-all";
            td2.style.overflowWrap = "anywhere";
            td2.innerText = getVal(dc, 'dato', 'Dato', 'valor', 'Valor') || vals[3] || "";
            tr.appendChild(td1);
            tr.appendChild(td2);
            tbody.appendChild(tr);
        }
    });

    document.getElementById("i_descripcion").value = getVal(t, 'descripcion', 'Descripcion');
    document.getElementById("i_estadoTarea").value = getVal(t, 'estado', 'Estado') || "No iniciada";
    document.getElementById("i_fechaTarea").value = getVal(t, 'fechaEjecucion', 'FechaEjecucion');
    document.getElementById("i_prioridadTarea").value = String(getVal(t, 'prioridad', 'Prioridad') || "0");

    let esLectura = EsSoloLectura();
    document.getElementById("i_descripcion").disabled = esLectura;
    document.getElementById("i_estadoTarea").disabled = esLectura;
    document.getElementById("i_fechaTarea").disabled = esLectura;
    document.getElementById("i_prioridadTarea").disabled = esLectura;
    let btnAct = document.getElementById("actualizarTarea");
    if (btnAct) btnAct.style.display = esLectura ? "none" : "block";

    document.getElementById("modalInicio").style.display = "block";
}

async function ActualizarTarea() {
    if (EsSoloLectura()) return;
    let t = tareasGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === tareaActualInicioInd);
    if (!t) return;

    // Enviamos objeto nombrado para que el servidor escriba exactamente debajo de cada encabezado
    let datosTarea = {
        ind: tareaActualInicioInd,
        indContacto: Number(getVal(t, 'indContacto', 'IndContacto')),
        descripcion: document.getElementById("i_descripcion").value,
        fechaEjecucion: document.getElementById("i_fechaTarea").value,
        estado: document.getElementById("i_estadoTarea").value,
        prioridad: Number(document.getElementById("i_prioridadTarea").value)
    };

    mostrarLoader("Actualizando tarea...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: ESCRIBIR_REGISTRO, hoja: "Tareas", pos: tareaActualInicioInd, vector: datosTarea })
        });
        const data = await res.json();
        if (data.status === "OK") {
            tareasGlobal = data.matriz || tareasGlobal;
            document.getElementById("modalInicio").style.display = "none";
            renderizarInterfaz();
            showToast("Tarea actualizada correctamente.", "success");
        }
    } catch (e) {
        showToast("Error al actualizar tarea.", "error");
    } finally {
        ocultarLoader();
    }
}

// ============================================================================
// EMPRESAS
// ============================================================================
function ListarEmpresas() {
    let tbody = document.getElementById("bodyEmpresas");
    if (!tbody) return;
    tbody.innerHTML = "";

    let fNom = (document.getElementById("filtroNombreEmpresa")?.value || "").toLowerCase();
    let fCiu = (document.getElementById("filtroCiudadEmpresa")?.value || "").toLowerCase();
    let fDep = (document.getElementById("filtroDepartamentoEmpresa")?.value || "").toLowerCase();
    let fPai = (document.getElementById("filtroPaisEmpresa")?.value || "").toLowerCase();
    let fId = (document.getElementById("filtroIdentificacionEmpresa")?.value || "").toLowerCase();

    let esLectura = EsSoloLectura();
    let coincidencias = 0;

    for (let i = 0; i < empresasGlobal.length; i++) {
        let e = empresasGlobal[i];
        let ind = Number(getVal(e, 'ind', 'Ind'));
        if (!ind || ind === 0) continue;

        let nom = String(getVal(e, 'nombre', 'Nombre'));
        let ciu = String(getVal(e, 'ciudad', 'Ciudad'));
        let dep = String(getVal(e, 'departamento', 'Departamento'));
        let pai = String(getVal(e, 'pais', 'País', 'country'));
        let ident = String(getVal(e, 'id', 'Id', 'identificacion', 'Identificación'));

        if (fNom && !nom.toLowerCase().includes(fNom)) continue;
        if (fCiu && !ciu.toLowerCase().includes(fCiu)) continue;
        if (fDep && !dep.toLowerCase().includes(fDep)) continue;
        if (fPai && !pai.toLowerCase().includes(fPai)) continue;
        if (fId && !ident.toLowerCase().includes(fId)) continue;

        coincidencias++;
        let tr = document.createElement("tr");
        tr.innerHTML = `
            <td><b>${nom}</b></td>
            <td>${ciu}</td>
            <td>${dep}</td>
            <td>${pai}</td>
            <td>${ident}</td>
            <td class="w3-center">
                <button class="w3-button w3-tiny w3-teal w3-round" onclick="EditarEmpresa(${ind})">${esLectura ? 'Ver' : 'Editar'}</button>
            </td>
        `;
        tbody.appendChild(tr);
    }

    let btnAg = document.getElementById("agregarEmpresa");
    let icoF = document.getElementById("filtroEmpresas");
    if (btnAg && icoF) {
        let mostrarCrear = (!esLectura && coincidencias === 0 && fNom.length > 0);
        btnAg.style.display = mostrarCrear ? "inline-block" : "none";
        icoF.style.display = mostrarCrear ? "none" : "inline-block";
    }
}

function AgregarEmpresa() {
    EditarEmpresa(-1);
    document.getElementById("e_nombre").value = document.getElementById("filtroNombreEmpresa")?.value || "";
    document.getElementById("e_ciudad").value = document.getElementById("filtroCiudadEmpresa")?.value || "";
    document.getElementById("e_departamento").value = document.getElementById("filtroDepartamentoEmpresa")?.value || "";
    document.getElementById("e_pais").value = document.getElementById("filtroPaisEmpresa")?.value || "";
    document.getElementById("e_identificacion").value = document.getElementById("filtroIdentificacionEmpresa")?.value || "";
}

function EditarEmpresa(ind) {
    empresaActualInd = Number(ind);
    CerrarContactos();

    let esLectura = EsSoloLectura();
    document.querySelectorAll(".modalEmpresa").forEach(el => el.disabled = esLectura);
    let btnG = document.getElementById("guardarEmpresa");
    if (btnG) btnG.style.display = esLectura ? "none" : "block";

    if (empresaActualInd === -1) {
        document.getElementById("tituloModalEmpresa").innerText = "Nueva Empresa";
        ["e_nombre", "e_descripcion", "e_ciudad", "e_departamento", "e_pais", "e_tipoID", "e_identificacion", "e_direccion"].forEach(id => {
            let el = document.getElementById(id);
            if (el) el.value = "";
        });
        document.getElementById("controlPanelContactos").style.display = "none";
    } else {
        let e = empresasGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === empresaActualInd);
        if (!e) return;
        document.getElementById("tituloModalEmpresa").innerText = esLectura ? "Detalle de Empresa" : "Editar Empresa";
        document.getElementById("e_nombre").value = getVal(e, 'nombre', 'Nombre');
        document.getElementById("e_descripcion").value = getVal(e, 'descripcion', 'Descripción');
        document.getElementById("e_ciudad").value = getVal(e, 'ciudad', 'Ciudad');
        document.getElementById("e_departamento").value = getVal(e, 'departamento', 'Departamento');
        document.getElementById("e_pais").value = getVal(e, 'pais', 'País', 'country');
        document.getElementById("e_tipoID").value = getVal(e, 'tipoPersona', 'TipoPersona', 'tipoId', 'TipoId', 'tipoID', 'TipoID');
        document.getElementById("e_identificacion").value = getVal(e, 'id', 'Id', 'identificacion', 'Identificación');
        document.getElementById("e_direccion").value = getVal(e, 'direccion', 'Dirección');
        document.getElementById("controlPanelContactos").style.display = "block";
    }
    document.getElementById("modalEmpresa").style.display = "block";
}

async function GuardarEmpresa() {
    if (EsSoloLectura()) return;
    let nombre = document.getElementById("e_nombre").value.trim();
    if (!nombre) {
        showToast("El nombre de la empresa es obligatorio.", "error");
        return;
    }

    // Enviamos objeto nombrado para que el backend mapee cada dato según el encabezado real de la hoja Empresas
    // Orden real: Ind | Nombre | Descripcion | Ciudad | Departamento | País | Dirección | TipoPersona | Identificación | Estado
    let datosEmpresa = {
        ind: empresaActualInd,
        nombre: nombre,
        descripcion: document.getElementById("e_descripcion").value,
        ciudad: document.getElementById("e_ciudad").value,
        departamento: document.getElementById("e_departamento").value,
        pais: document.getElementById("e_pais").value,
        direccion: document.getElementById("e_direccion").value,
        tipoPersona: document.getElementById("e_tipoID").value,
        identificacion: document.getElementById("e_identificacion").value,
        estado: "Activo"
    };

    mostrarLoader("Guardando empresa...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: ESCRIBIR_REGISTRO, hoja: "Empresas", pos: empresaActualInd, vector: datosEmpresa })
        });
        const data = await res.json();
        if (data.status === "OK") {
            empresasGlobal = data.matriz || empresasGlobal;
            if (data.ind !== undefined && Number(data.ind) > 0) {
                empresaActualInd = Number(data.ind);
                document.getElementById("tituloModalEmpresa").innerText = "Editar Empresa";
                document.getElementById("controlPanelContactos").style.display = "block";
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
    let panel = document.getElementById("panelContactos");
    if (panel) panel.style.width = "450px";
    let tbody = document.getElementById("e_listaC");
    if (!tbody) return;
    tbody.innerHTML = "";
    contactosGlobal.forEach(c => {
        let ind = Number(getVal(c, 'ind', 'Ind'));
        let indEmp = Number(getVal(c, 'indEmpresa', 'IndEmpresa'));
        if (ind > 0 && indEmp === empresaActualInd) {
            let tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${getVal(c, 'nombre', 'Nombre')}</td>
                <td>${getVal(c, 'apellido', 'Apellido')}</td>
                <td>${getVal(c, 'cargo', 'Cargo')}</td>
                <td class="w3-center"><button class="w3-button w3-tiny w3-teal" onclick="VerContacto(${ind})">Abrir</button></td>
            `;
            tbody.appendChild(tr);
        }
    });
}

function CerrarContactos() {
    let panel = document.getElementById("panelContactos");
    if (panel) panel.style.width = "0";
}

function VerContacto(ind) {
    document.getElementById("modalEmpresa").style.display = "none";
    AbrirSeccion('contactos', 'bcontactos');
    EditarContacto(ind);
    if (ind === -1 && empresaActualInd > 0) {
        document.getElementById("c_empresa").value = empresaActualInd;
        ActualizarBotonVerEmpresa();
    }
}

// ============================================================================
// CONTACTOS, DATOS DE CONTACTO, SEGUIMIENTO Y TAREAS
// ============================================================================
function ListarContactos() {
    let tbody = document.getElementById("bodyContactos");
    if (!tbody) return;
    tbody.innerHTML = "";

    let fNom = (document.getElementById("filtroNombreContacto")?.value || "").toLowerCase();
    let fApe = (document.getElementById("filtroApellidoContacto")?.value || "").toLowerCase();
    let fCar = (document.getElementById("filtroCargoContacto")?.value || "").toLowerCase();
    let fEmp = (document.getElementById("filtroEmpresaContacto")?.value || "").toLowerCase();

    let esLectura = EsSoloLectura();
    let coincidencias = 0;

    for (let i = 0; i < contactosGlobal.length; i++) {
        let c = contactosGlobal[i];
        let ind = Number(getVal(c, 'ind', 'Ind'));
        if (!ind || ind === 0) continue;

        let nom = String(getVal(c, 'nombre', 'Nombre'));
        let ape = String(getVal(c, 'apellido', 'Apellido'));
        let car = String(getVal(c, 'cargo', 'Cargo', 'profesion', 'Profesión', 'Profesión/Cargo', 'profesion/cargo', 'puesto', 'ocupacion'));
        let indEmp = Number(getVal(c, 'indEmpresa', 'IndEmpresa') || -1);
        let empObj = empresasGlobal.find(e => Number(getVal(e, 'ind', 'Ind')) === indEmp);
        let nomEmp = empObj ? String(getVal(empObj, 'nombre', 'Nombre')) : "Independiente";

        if (fNom && !nom.toLowerCase().includes(fNom)) continue;
        if (fApe && !ape.toLowerCase().includes(fApe)) continue;
        if (fCar && !car.toLowerCase().includes(fCar)) continue;
        if (fEmp && !nomEmp.toLowerCase().includes(fEmp)) continue;

        coincidencias++;
        let tr = document.createElement("tr");
        tr.innerHTML = `
            <td><b>${nom}</b></td>
            <td>${ape}</td>
            <td>${car}</td>
            <td>${nomEmp}</td>
            <td class="w3-center">
                <button class="w3-button w3-tiny w3-teal w3-round" onclick="EditarContacto(${ind})">${esLectura ? 'Ver' : 'Editar'}</button>
            </td>
        `;
        tbody.appendChild(tr);
    }

    let btnAg = document.getElementById("agregarContacto");
    let icoF = document.getElementById("filtroContactos");
    if (btnAg && icoF) {
        let mostrarCrear = (!esLectura && coincidencias === 0 && (fNom.length > 0 || fApe.length > 0));
        btnAg.style.display = mostrarCrear ? "inline-block" : "none";
        icoF.style.display = mostrarCrear ? "none" : "inline-block";
    }
}

function AgregarContacto() {
    EditarContacto(-1);
    document.getElementById("c_nombre").value = document.getElementById("filtroNombreContacto")?.value || "";
    document.getElementById("c_apellido").value = document.getElementById("filtroApellidoContacto")?.value || "";
    document.getElementById("c_cargo").value = document.getElementById("filtroCargoContacto")?.value || "";
}

function EsEmpresa() {
    let chk = document.getElementById("c_esEmpresa")?.checked;
    let sel = document.getElementById("c_empresa");
    if (sel) {
        if (chk) sel.value = "-1";
        sel.disabled = chk || EsSoloLectura();
    }
    ActualizarBotonVerEmpresa();
}

function EditarContacto(ind) {
    contactoActualInd = Number(ind);
    datoContactoEditandoInd = -1;
    CancelarEdicionDatoContacto();
    CerrarPanel();

    let selEmp = document.getElementById("c_empresa");
    selEmp.innerHTML = `<option value="-1">-- Independiente / Crear Empresa Propia --</option>`;
    empresasGlobal.forEach(e => {
        let idE = Number(getVal(e, 'ind', 'Ind'));
        if (idE > 0) {
            let opt = document.createElement("option");
            opt.value = idE;
            opt.text = getVal(e, 'nombre', 'Nombre');
            selEmp.appendChild(opt);
        }
    });

    let esLectura = EsSoloLectura();
    document.querySelectorAll(".modalContacto").forEach(el => el.disabled = esLectura);
    let btnGuardar = document.getElementById("guardarContacto");
    if (btnGuardar) btnGuardar.style.display = esLectura ? "none" : "block";

    if (contactoActualInd === -1) {
        document.getElementById("tituloModalContacto").innerText = "Nuevo Contacto";
        document.getElementById("c_nombre").value = "";
        document.getElementById("c_apellido").value = "";
        document.getElementById("c_cargo").value = "";
        document.getElementById("c_esEmpresa").checked = false;
        selEmp.value = "-1";
        selEmp.disabled = esLectura;
        document.getElementById("controlPanel").style.display = "none";
    } else {
        let c = contactosGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === contactoActualInd);
        if (!c) return;
        document.getElementById("tituloModalContacto").innerText = esLectura ? "Detalle del Contacto" : "Editar Contacto";
        document.getElementById("c_nombre").value = getVal(c, 'nombre', 'Nombre');
        document.getElementById("c_apellido").value = getVal(c, 'apellido', 'Apellido');
        document.getElementById("c_cargo").value = getVal(c, 'cargo', 'Cargo', 'profesion', 'Profesión', 'Profesión/Cargo', 'profesion/cargo', 'puesto', 'ocupacion');
        let idEmp = Number(getVal(c, 'indEmpresa', 'IndEmpresa') || -1);
        document.getElementById("c_esEmpresa").checked = (idEmp === -1);
        selEmp.value = idEmp;
        selEmp.disabled = esLectura || (idEmp === -1);
        document.getElementById("controlPanel").style.display = "block";
        AbrirPanel('datos');
    }

    ActualizarBotonVerEmpresa();
    document.getElementById("modalContacto").style.display = "block";
}

function ActualizarBotonVerEmpresa() {
    let selEmp = document.getElementById("c_empresa");
    let btn = document.getElementById("btnAbrirEmpresaDesdeContacto");
    if (!selEmp || !btn) return;
    let idEmp = Number(selEmp.value);
    btn.style.display = (idEmp > 0) ? "inline-block" : "none";
}

function AbrirEmpresaDesdeContacto() {
    let selEmp = document.getElementById("c_empresa");
    if (!selEmp) return;
    let idEmp = Number(selEmp.value);
    if (idEmp > 0) {
        document.getElementById("modalContacto").style.display = "none";
        EditarEmpresa(idEmp);
    } else {
        showToast("Este contacto no tiene una empresa asociada.", "info");
    }
}

async function GuardarContacto() {
    if (EsSoloLectura()) return;
    let nom = document.getElementById("c_nombre").value.trim();
    if (!nom) {
        showToast("El nombre del contacto es obligatorio.", "error");
        return;
    }

    let vector = [
        contactoActualInd,
        nom,
        document.getElementById("c_apellido").value.trim(),
        document.getElementById("c_cargo").value.trim(),
        Number(document.getElementById("c_empresa").value)
    ];

    mostrarLoader("Guardando contacto...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: ESCRIBE_CONTACTO, pos: contactoActualInd, contacto: vector })
        });
        const data = await res.json();
        if (data.status === "OK") {
            empresasGlobal = data.empresas || empresasGlobal;
            contactosGlobal = data.contactos || contactosGlobal;
            if (data.ind !== undefined && Number(data.ind) > 0) {
                contactoActualInd = Number(data.ind);
                document.getElementById("tituloModalContacto").innerText = "Editar Contacto";
                document.getElementById("controlPanel").style.display = "block";
            }
            ListarContactos();
            ListarEmpresas();
            showToast("Contacto guardado.", "success");
        }
    } catch (e) {
        showToast("Error al guardar contacto.", "error");
    } finally {
        ocultarLoader();
    }
}

function AbrirPanel(tipo) {
    let panel = document.getElementById("panelLateral");
    if (panel) panel.style.width = "500px";

    document.querySelectorAll(".c_panelLateral").forEach(p => p.style.display = "none");

    if (tipo === "datos") {
        document.getElementById("tituloPanel").innerText = "Datos de Contacto";
        document.getElementById("c_panelDatos").style.display = "block";
        ListarDatosContacto(contactoActualInd);
    } else if (tipo === "seguimiento") {
        document.getElementById("tituloPanel").innerText = "Historial de Seguimiento";
        document.getElementById("c_panelSeguimiento").style.display = "block";
        document.getElementById("fechaRegistroSeguimiento").value = new Date().toISOString().split("T")[0];
        ListarSeguimiento(contactoActualInd);
    } else if (tipo === "tareas") {
        document.getElementById("tituloPanel").innerText = "Tareas del Contacto";
        document.getElementById("c_panelTareas").style.display = "block";
        ListarTareas(contactoActualInd);
    }
}

function CerrarPanel() {
    let panel = document.getElementById("panelLateral");
    if (panel) panel.style.width = "0";
}

function ListarDatosContacto(indContacto) {
    let tbody = document.getElementById("c_listaDC");
    if (!tbody) return;
    tbody.innerHTML = "";

    let dl = document.getElementById("listaTiposDato");
    if (dl) {
        let tiposUnicos = new Set(["Correo", "Teléfono", "WhatsApp", "LinkedIn", "Dirección"]);
        datosContactoGlobal.forEach(d => {
            let t = getVal(d, 'tipoDato', 'TipoDato', 'tipo', 'Tipo');
            if (t) tiposUnicos.add(t);
        });
        dl.innerHTML = Array.from(tiposUnicos).map(t => `<option value="${t}">`).join("");
    }

    let esLectura = EsSoloLectura();
    datosContactoGlobal.forEach(dc => {
        let vals = Object.values(dc);
        let idReg = Number(getVal(dc, 'ind', 'Ind') || vals[0] || 0);
        let idCont = Number(getVal(dc, 'indContacto', 'IndContacto', 'contacto', 'Contacto') || vals[1] || 0);
        if (idReg !== 0 && idCont === Number(indContacto)) {
            let tr = document.createElement("tr");
            let tdTipo = document.createElement("td");
            tdTipo.innerText = getVal(dc, 'tipoDato', 'TipoDato', 'tipo', 'Tipo') || vals[2] || "";
            let tdDato = document.createElement("td");
            tdDato.style.wordBreak = "break-all";
            tdDato.innerText = getVal(dc, 'dato', 'Dato', 'valor', 'Valor') || vals[3] || "";
            let tdAcc = document.createElement("td");
            tdAcc.className = "w3-center";
            tdAcc.style.whiteSpace = "nowrap";

            let btnCopiar = document.createElement("button");
            btnCopiar.className = "w3-button w3-tiny w3-teal w3-round";
            btnCopiar.style.marginRight = "4px";
            btnCopiar.title = "Copiar dato";
            btnCopiar.innerText = "Copiar";
            btnCopiar.onclick = () => {
                navigator.clipboard?.writeText(tdDato.innerText);
                showToast("Copiado al portapapeles", "info");
            };
            tdAcc.appendChild(btnCopiar);

            if (!esLectura) {
                let btnEditar = document.createElement("button");
                btnEditar.className = "w3-button w3-tiny w3-blue w3-round";
                btnEditar.title = "Editar dato";
                btnEditar.innerText = "Editar";
                btnEditar.onclick = () => EditarDatoContacto(idReg, tdTipo.innerText, tdDato.innerText);
                tdAcc.appendChild(btnEditar);
            }

            tr.appendChild(tdTipo);
            tr.appendChild(tdDato);
            tr.appendChild(tdAcc);
            tbody.appendChild(tr);
        }
    });
}

function EditarDatoContacto(indDato, tipo, dato) {
    if (EsSoloLectura()) return;
    datoContactoEditandoInd = Number(indDato);
    let inpTipo = document.getElementById("nuevoTipoDato");
    let inpDato = document.getElementById("nuevoDato");
    let btnAgregar = document.getElementById("botonAgregrarDatoContacto");

    if (inpTipo) inpTipo.value = tipo;
    if (inpDato) {
        inpDato.value = dato;
        inpDato.focus();
    }
    if (btnAgregar) {
        btnAgregar.innerText = "Actualizar";
        btnAgregar.classList.remove("w3-teal");
        btnAgregar.classList.add("w3-blue");
    }
}

function CancelarEdicionDatoContacto() {
    datoContactoEditandoInd = -1;
    let inpTipo = document.getElementById("nuevoTipoDato");
    let inpDato = document.getElementById("nuevoDato");
    let btnAgregar = document.getElementById("botonAgregrarDatoContacto");

    if (inpTipo) inpTipo.value = "";
    if (inpDato) inpDato.value = "";
    if (btnAgregar) {
        btnAgregar.innerText = "Agregar";
        btnAgregar.classList.remove("w3-blue");
        btnAgregar.classList.add("w3-teal");
    }
}

function ValidarDatoContacto() {}

async function AgregarDatoContacto() {
    if (EsSoloLectura()) return;
    let tipo = document.getElementById("nuevoTipoDato").value.trim();
    let dato = document.getElementById("nuevoDato").value.trim();
    if (!tipo || !dato) {
        showToast("Completa el tipo y el dato.", "error");
        return;
    }

    let posEscribir = datoContactoEditandoInd > 0 ? datoContactoEditandoInd : -1;
    let vector = [posEscribir, contactoActualInd, tipo, dato];
    mostrarLoader(posEscribir > 0 ? "Actualizando dato..." : "Agregando dato...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: ESCRIBIR_REGISTRO, hoja: "DatosContacto", pos: posEscribir, vector: vector })
        });
        const data = await res.json();
        if (data.status === "OK") {
            datosContactoGlobal = data.matriz || datosContactoGlobal;
            CancelarEdicionDatoContacto();
            ListarDatosContacto(contactoActualInd);
            showToast(posEscribir > 0 ? "Dato actualizado." : "Dato agregado.", "success");
        }
    } catch (e) {
        showToast("Error al guardar dato.", "error");
    } finally {
        ocultarLoader();
    }
}

function ListarSeguimiento(indContacto) {
    let cont = document.getElementById("listaRegistrosSeguimiento");
    if (!cont) return;
    cont.innerHTML = "";

    let registros = seguimientoGlobal.filter(s => {
        let idR = Number(getVal(s, 'ind', 'Ind'));
        let idC = Number(getVal(s, 'indContacto', 'IndContacto'));
        return idR > 0 && idC === Number(indContacto);
    }).reverse();

    if (registros.length === 0) {
        cont.innerHTML = `<p class="w3-text-grey w3-center">No hay registros de seguimiento aún.</p>`;
        return;
    }

    registros.forEach(r => {
        let card = document.createElement("div");
        card.className = "panel-item-card";
        card.innerHTML = `
            <div class="w3-tiny w3-text-teal"><b><i class="fa fa-calendar"></i> ${getVal(r, 'fecha', 'Fecha')}</b></div>
            <div style="margin-top:4px; white-space: pre-wrap;">${getVal(r, 'registro', 'Registro')}</div>
        `;
        cont.appendChild(card);
    });
}

function ValidarSeguimiento() {}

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
    let cont = document.getElementById("listaTareas");
    if (!cont) return;
    cont.innerHTML = "";

    let tareas = tareasGlobal.filter(t => {
        let idT = Number(getVal(t, 'ind', 'Ind'));
        let idC = Number(getVal(t, 'indContacto', 'IndContacto'));
        return idT > 0 && idC === Number(indContacto);
    });

    if (tareas.length === 0) {
        cont.innerHTML = `<p class="w3-text-grey w3-center">No hay tareas registradas para este contacto.</p>`;
        return;
    }

    let esLectura = EsSoloLectura();
    let etiquetasPrio = ["Baja", "Media", "Alta", "Máxima"];

    tareas.forEach(t => {
        let indT = Number(getVal(t, 'ind', 'Ind'));
        let desc = getVal(t, 'descripcion', 'Descripcion');
        let fecha = getVal(t, 'fechaEjecucion', 'FechaEjecucion');
        let est = getVal(t, 'estado', 'Estado') || "No iniciada";
        let prio = Number(getVal(t, 'prioridad', 'Prioridad') || 0);

        let card = document.createElement("div");
        card.className = "panel-item-card";
        card.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="w3-tiny w3-text-teal"><b>Vence: ${fecha || 'Sin fecha'}</b> • Prio: ${etiquetasPrio[prio] || 'Baja'}</span>
                <span class="w3-tag w3-tiny w3-round w3-light-grey">${est}</span>
            </div>
            <div style="margin:6px 0; white-space: pre-wrap;">${desc}</div>
            ${!esLectura ? `<button class="w3-button w3-tiny w3-teal w3-round" onclick="document.getElementById('modalContacto').style.display='none'; AtenderTarea(${indT});"><i class="fa fa-edit"></i> Editar / Atender</button>` : ''}
        `;
        cont.appendChild(card);
    });
}

function ValidarTarea() {}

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
    let tbody = document.getElementById("bodyProveedores");
    if (!tbody) return;
    tbody.innerHTML = "";

    let fNom = (document.getElementById("filtroNombreProveedor")?.value || "").toLowerCase();
    let fCon = (document.getElementById("filtroContactoProveedor")?.value || "").toLowerCase();
    let fCor = (document.getElementById("filtroCorreoProveedor")?.value || "").toLowerCase();
    let fWha = (document.getElementById("filtroWhatsAppProveedor")?.value || "").toLowerCase();
    let fBan = (document.getElementById("filtroBancoProveedor")?.value || "").toLowerCase();

    let esLectura = EsSoloLectura();
    let coincidencias = 0;

    for (let i = 0; i < proveedoresGlobal.length; i++) {
        let p = proveedoresGlobal[i];
        let ind = Number(getVal(p, 'ind', 'Ind'));
        if (!ind || ind === 0) continue;

        let nom = String(getVal(p, 'nombre', 'Nombre'));
        let con = String(getVal(p, 'personaContacto', 'PersonaContacto'));
        let cor = String(getVal(p, 'correo', 'Correo'));
        let wha = String(getVal(p, 'whatsApp', 'WhatsApp'));
        let ban = String(getVal(p, 'banco', 'Banco'));

        if (fNom && !nom.toLowerCase().includes(fNom)) continue;
        if (fCon && !con.toLowerCase().includes(fCon)) continue;
        if (fCor && !cor.toLowerCase().includes(fCor)) continue;
        if (fWha && !wha.toLowerCase().includes(fWha)) continue;
        if (fBan && !ban.toLowerCase().includes(fBan)) continue;

        coincidencias++;
        let tr = document.createElement("tr");
        tr.innerHTML = `
            <td><b>${nom}</b></td>
            <td>${con}</td>
            <td>${cor}</td>
            <td>${wha}</td>
            <td>${ban}</td>
            <td class="w3-center">
                <button class="w3-button w3-tiny w3-teal w3-round" onclick="EditarProveedor(${ind})">${esLectura ? 'Ver' : 'Editar'}</button>
            </td>
        `;
        tbody.appendChild(tr);
    }

    let btnAg = document.getElementById("agregarProveedor");
    let icoF = document.getElementById("filtroProveedores");
    if (btnAg && icoF) {
        let mostrarCrear = (!esLectura && coincidencias === 0 && fNom.length > 0);
        btnAg.style.display = mostrarCrear ? "inline-block" : "none";
        icoF.style.display = mostrarCrear ? "none" : "inline-block";
    }
}

function AgregarProveedor() {
    EditarProveedor(-1);
    document.getElementById("p_nombre").value = document.getElementById("filtroNombreProveedor")?.value || "";
}

function EditarProveedor(ind) {
    proveedorActualInd = Number(ind);
    let esLectura = EsSoloLectura();
    document.querySelectorAll(".modalProveedor").forEach(el => el.disabled = esLectura);
    let btnG = document.getElementById("guardarProveedor");
    if (btnG) btnG.style.display = esLectura ? "none" : "block";

    if (proveedorActualInd === -1) {
        document.getElementById("tituloModalProveedor").innerText = "Nuevo Proveedor";
        ["p_nombre", "p_direccion", "p_personaContacto", "p_correo", "p_whatsApp", "p_cuentaPago", "p_banco", "p_swift", "p_direccionBanco"].forEach(id => {
            let el = document.getElementById(id);
            if (el) el.value = "";
        });
    } else {
        let p = proveedoresGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === proveedorActualInd);
        if (!p) return;
        document.getElementById("tituloModalProveedor").innerText = esLectura ? "Detalle Proveedor" : "Editar Proveedor";
        document.getElementById("p_nombre").value = getVal(p, 'nombre', 'Nombre');
        document.getElementById("p_direccion").value = getVal(p, 'direccion', 'Direccion');
        document.getElementById("p_personaContacto").value = getVal(p, 'personaContacto', 'PersonaContacto');
        document.getElementById("p_correo").value = getVal(p, 'correo', 'Correo');
        document.getElementById("p_whatsApp").value = getVal(p, 'whatsApp', 'WhatsApp');
        document.getElementById("p_cuentaPago").value = getVal(p, 'cuentaPago', 'CuentaPago');
        document.getElementById("p_banco").value = getVal(p, 'banco', 'Banco');
        document.getElementById("p_swift").value = getVal(p, 'swift', 'Swift');
        document.getElementById("p_direccionBanco").value = getVal(p, 'direccionBanco', 'DireccionBanco');
    }
    document.getElementById("modalProveedor").style.display = "block";
}

async function GuardarProveedor() {
    if (EsSoloLectura()) return;
    let nom = document.getElementById("p_nombre").value.trim();
    if (!nom) {
        showToast("El nombre del proveedor es obligatorio.", "error");
        return;
    }

    let vector = [
        proveedorActualInd,
        nom,
        document.getElementById("p_direccion").value,
        document.getElementById("p_personaContacto").value,
        document.getElementById("p_correo").value,
        document.getElementById("p_whatsApp").value,
        document.getElementById("p_cuentaPago").value,
        document.getElementById("p_banco").value,
        document.getElementById("p_swift").value,
        document.getElementById("p_direccionBanco").value
    ];

    mostrarLoader("Guardando proveedor...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: ESCRIBIR_REGISTRO, hoja: "Proveedores", pos: proveedorActualInd, vector: vector })
        });
        const data = await res.json();
        if (data.status === "OK") {
            proveedoresGlobal = data.matriz || proveedoresGlobal;
            ListarProveedores();
            document.getElementById("modalProveedor").style.display = "none";
            showToast("Proveedor guardado.", "success");
        }
    } catch (e) {
        showToast("Error al guardar proveedor.", "error");
    } finally {
        ocultarLoader();
    }
}

function AbrirListasPrecios() {
    if (proveedorActualInd <= 0) {
        showToast("Guarda primero el proveedor antes de gestionar sus listas.", "info");
        return;
    }
    document.getElementById("lp_fecha").value = new Date().toISOString().split("T")[0];
    CargarSelectorListasProveedor();
    document.getElementById("modalListasPrecios").style.display = "block";
}

function CargarSelectorListasProveedor() {
    let sel = document.getElementById("lp_selectorLista");
    if (!sel) return;
    sel.innerHTML = `<option value="-1">-- Seleccione una Lista --</option>`;

    listasPreciosGlobal.forEach(lp => {
        let ind = Number(getVal(lp, 'ind', 'Ind'));
        let indProv = Number(getVal(lp, 'indProveedor', 'IndProveedor'));
        if (ind > 0 && indProv === proveedorActualInd) {
            let opt = document.createElement("option");
            opt.value = ind;
            opt.text = `${getVal(lp, 'consecutivoLista', 'ConsecutivoLista')} - ${getVal(lp, 'nombreLista', 'NombreLista')}`;
            sel.appendChild(opt);
        }
    });
    CargarProductosDeLista();
}

async function GuardarListaPrecios() {
    if (EsSoloLectura()) return;
    let nom = document.getElementById("lp_nombre").value.trim();
    let fecha = document.getElementById("lp_fecha").value;
    if (!nom || !fecha) {
        showToast("Completa nombre y fecha de la lista.", "error");
        return;
    }

    let consecutivo = `LP-${proveedorActualInd}-${listasPreciosGlobal.length + 1}`;
    let vector = [-1, proveedorActualInd, consecutivo, nom, fecha];

    mostrarLoader("Creando lista...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: ESCRIBIR_REGISTRO, hoja: "ListasPrecios", pos: -1, vector: vector })
        });
        const data = await res.json();
        if (data.status === "OK") {
            listasPreciosGlobal = data.matriz || listasPreciosGlobal;
            document.getElementById("lp_nombre").value = "";
            CargarSelectorListasProveedor();
            showToast("Lista de precios creada.", "success");
        }
    } catch (e) {
        showToast("Error al crear lista.", "error");
    } finally {
        ocultarLoader();
    }
}

function CargarProductosDeLista() {
    let indLista = Number(document.getElementById("lp_selectorLista")?.value || -1);
    let box = document.getElementById("boxAgregarProducto");
    let tbody = document.getElementById("bodyProductosLista");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (box) box.style.display = (indLista > 0 && !EsSoloLectura()) ? "block" : "none";
    if (indLista <= 0) return;

    productosListaGlobal.forEach(pr => {
        let ind = Number(getVal(pr, 'ind', 'Ind'));
        let indL = Number(getVal(pr, 'indListaPrecios', 'IndListaPrecios'));
        if (ind > 0 && indL === indLista) {
            let tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${getVal(pr, 'referencia', 'Referencia')}</td>
                <td><b>${getVal(pr, 'nombreProducto', 'NombreProducto')}</b></td>
                <td>${getVal(pr, 'descripcion', 'Descripcion')}</td>
                <td>$${Number(getVal(pr, 'precioProveedor', 'PrecioProveedor') || 0).toFixed(2)}</td>
            `;
            tbody.appendChild(tr);
        }
    });
}

async function AgregarProductoLista() {
    if (EsSoloLectura()) return;
    let indLista = Number(document.getElementById("lp_selectorLista")?.value || -1);
    let ref = document.getElementById("pr_referencia").value.trim();
    let nom = document.getElementById("pr_nombre").value.trim();
    let desc = document.getElementById("pr_descripcion").value.trim();
    let precio = Number(document.getElementById("pr_precio").value || 0);

    if (indLista <= 0 || !nom) {
        showToast("Selecciona una lista e ingresa el nombre del producto.", "error");
        return;
    }

    let vector = [-1, indLista, ref, nom, desc, precio];
    mostrarLoader("Agregando producto...");
    try {
        const res = await fetch(appFollowApp, {
            method: "POST",
            body: JSON.stringify({ accion: ESCRIBIR_REGISTRO, hoja: "ProductosLista", pos: -1, vector: vector })
        });
        const data = await res.json();
        if (data.status === "OK") {
            productosListaGlobal = data.matriz || productosListaGlobal;
            document.getElementById("pr_referencia").value = "";
            document.getElementById("pr_nombre").value = "";
            document.getElementById("pr_descripcion").value = "";
            document.getElementById("pr_precio").value = "";
            CargarProductosDeLista();
            showToast("Producto agregado a la lista.", "success");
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
function FiltraConsecutivoOrden(o) {
    let f = (document.getElementById("filtroConsecutivoOrden")?.value || "").toLowerCase();
    return !f || String(getVal(o, 'consecutivoOrden', 'ConsecutivoOrden')).toLowerCase().includes(f);
}
function FiltraProveedorOrden(o) {
    let f = (document.getElementById("filtroProveedorOrden")?.value || "").toLowerCase();
    if (!f) return true;
    let indP = Number(getVal(o, 'indProveedor', 'IndProveedor'));
    let p = proveedoresGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === indP);
    let nomP = p ? String(getVal(p, 'nombre', 'Nombre')) : "";
    return nomP.toLowerCase().includes(f);
}
function FiltraFechaOrden(o) {
    let f = (document.getElementById("filtroFechaOrden")?.value || "").toLowerCase();
    return !f || String(getVal(o, 'fechaOrden', 'FechaOrden')).toLowerCase().includes(f);
}
function FiltraFleteOrden(o) {
    let f = document.getElementById("filtroFleteOrden")?.value || "";
    return !f || String(getVal(o, 'incluyeFlete', 'IncluyeFlete')).toUpperCase() === f.toUpperCase();
}
function FiltraValorOrden(o) {
    let f = (document.getElementById("filtroValorOrden")?.value || "").toLowerCase();
    return !f || String(getVal(o, 'valorTotal', 'ValorTotal')).toLowerCase().includes(f);
}

function ListarOrdenes() {
    let tbody = document.getElementById("bodyOrdenes");
    if (!tbody) return;
    tbody.innerHTML = "";

    let esLectura = EsSoloLectura();
    let coincidencias = 0;

    for (let i = 0; i < ordenesCompraGlobal.length; i++) {
        let o = ordenesCompraGlobal[i];
        let ind = Number(getVal(o, 'ind', 'Ind'));
        if (!ind || ind === 0) continue;

        if (!FiltraConsecutivoOrden(o)) continue;
        if (!FiltraProveedorOrden(o)) continue;
        if (!FiltraFechaOrden(o)) continue;
        if (!FiltraFleteOrden(o)) continue;
        if (!FiltraValorOrden(o)) continue;

        coincidencias++;
        let indP = Number(getVal(o, 'indProveedor', 'IndProveedor'));
        let p = proveedoresGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === indP);
        let nomP = p ? getVal(p, 'nombre', 'Nombre') : "Proveedor N/A";
        let val = Number(getVal(o, 'valorTotal', 'ValorTotal') || 0);

        let tr = document.createElement("tr");
        tr.innerHTML = `
            <td><b>${getVal(o, 'consecutivoOrden', 'ConsecutivoOrden')}</b></td>
            <td>${nomP}</td>
            <td>${getVal(o, 'fechaOrden', 'FechaOrden')}</td>
            <td>${getVal(o, 'incluyeFlete', 'IncluyeFlete')}</td>
            <td>$${val.toFixed(2)}</td>
            <td class="w3-center">
                <button class="w3-button w3-tiny w3-teal w3-round" onclick="EditarOrden(${ind})">${esLectura ? 'Ver' : 'Editar'}</button>
                <button class="w3-button w3-tiny w3-blue w3-round" onclick="ImprimirOrden(${ind})"><i class="fa fa-print"></i> PO</button>
            </td>
        `;
        tbody.appendChild(tr);
    }

    let btnAg = document.getElementById("agregarOrden");
    let icoF = document.getElementById("filtroOrdenes");
    if (btnAg && icoF) {
        btnAg.style.display = "none";
        icoF.style.display = "inline-block";
    }
}

function AgregarOrden() {
    EditarOrden(-1);
}

function EditarOrden(ind) {
    ordenActualInd = Number(ind);
    itemsOrdenActual = [];

    let selProv = document.getElementById("po_proveedor");
    selProv.innerHTML = `<option value="-1">-- Seleccione Proveedor --</option>`;
    proveedoresGlobal.forEach(p => {
        let idP = Number(getVal(p, 'ind', 'Ind'));
        if (idP > 0) {
            let opt = document.createElement("option");
            opt.value = idP;
            opt.text = getVal(p, 'nombre', 'Nombre');
            selProv.appendChild(opt);
        }
    });

    if (ordenActualInd === -1) {
        let anio = new Date().getFullYear();
        document.getElementById("po_consecutivo").value = `PO-${anio}-${String(ordenesCompraGlobal.length + 1).padStart(3, '0')}`;
        document.getElementById("po_fecha").value = new Date().toISOString().split("T")[0];
        document.getElementById("po_incluyeFlete").checked = false;
        document.getElementById("po_observaciones").value = "";
        CargarListasProveedor();
    } else {
        let o = ordenesCompraGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === ordenActualInd);
        if (!o) return;
        selProv.value = getVal(o, 'indProveedor', 'IndProveedor');
        CargarListasProveedor();
        document.getElementById("po_listaPrecios").value = getVal(o, 'indListaPrecios', 'IndListaPrecios');
        HabilitarSelectorProductos();
        document.getElementById("po_consecutivo").value = getVal(o, 'consecutivoOrden', 'ConsecutivoOrden');
        document.getElementById("po_fecha").value = getVal(o, 'fechaOrden', 'FechaOrden');
        document.getElementById("po_incluyeFlete").checked = (String(getVal(o, 'incluyeFlete', 'IncluyeFlete')).toUpperCase() === "SI");
        document.getElementById("po_observaciones").value = getVal(o, 'observaciones', 'Observaciones');

        detalleOrdenesGlobal.forEach(d => {
            let idReg = Number(getVal(d, 'ind', 'Ind'));
            let idOrd = Number(getVal(d, 'indOrdenCompra', 'IndOrdenCompra', 'indordencompra', 'indOrden'));
            if (idReg !== 0 && idOrd === ordenActualInd) {
                itemsOrdenActual.push({
                    referencia: getVal(d, 'referencia', 'Referencia'),
                    nombreProducto: getVal(d, 'nombreProducto', 'NombreProducto'),
                    cantidad: Number(getVal(d, 'cantidad', 'Cantidad') || 0),
                    precioUnitario: Number(getVal(d, 'precioUnitario', 'PrecioUnitario') || 0),
                    valorTotal: Number(getVal(d, 'valorTotal', 'ValorTotal') || 0)
                });
            }
        });
    }
    RenderizarItemsOrden();
    document.getElementById("modalOrden").style.display = "block";
}

function CargarListasProveedor() {
    let indProv = Number(document.getElementById("po_proveedor")?.value || -1);
    let selLP = document.getElementById("po_listaPrecios");
    if (!selLP) return;
    selLP.innerHTML = `<option value="-1">-- Seleccione Lista de Precios --</option>`;

    listasPreciosGlobal.forEach(lp => {
        let idL = Number(getVal(lp, 'ind', 'Ind'));
        let idP = Number(getVal(lp, 'indProveedor', 'IndProveedor'));
        if (idL > 0 && idP === indProv) {
            let opt = document.createElement("option");
            opt.value = idL;
            opt.text = `${getVal(lp, 'consecutivoLista', 'ConsecutivoLista')} - ${getVal(lp, 'nombreLista', 'NombreLista')}`;
            selLP.appendChild(opt);
        }
    });
    HabilitarSelectorProductos();
}

function HabilitarSelectorProductos() {
    let indLista = Number(document.getElementById("po_listaPrecios")?.value || -1);
    let selProd = document.getElementById("po_selectorProducto");
    let btnAdd = document.getElementById("btnAgregarItemPO");
    if (!selProd || !btnAdd) return;

    selProd.innerHTML = `<option value="-1">-- Seleccione Producto --</option>`;
    if (indLista <= 0) {
        selProd.disabled = true;
        btnAdd.disabled = true;
        return;
    }

    productosListaGlobal.forEach(pr => {
        let idPr = Number(getVal(pr, 'ind', 'Ind'));
        let idL = Number(getVal(pr, 'indListaPrecios', 'IndListaPrecios'));
        if (idPr > 0 && idL === indLista) {
            let opt = document.createElement("option");
            opt.value = idPr;
            opt.text = `[${getVal(pr, 'referencia', 'Referencia')}] ${getVal(pr, 'nombreProducto', 'NombreProducto')} - $${Number(getVal(pr, 'precioProveedor', 'PrecioProveedor') || 0).toFixed(2)}`;
            selProd.appendChild(opt);
        }
    });

    selProd.disabled = false;
    btnAdd.disabled = EsSoloLectura();
}

function AgregarItemAOrden() {
    let idProd = Number(document.getElementById("po_selectorProducto")?.value || -1);
    let cant = Number(document.getElementById("po_cantidadProducto")?.value || 1);
    if (idProd <= 0 || cant <= 0) {
        showToast("Selecciona un producto y una cantidad válida.", "error");
        return;
    }

    let prod = productosListaGlobal.find(p => Number(getVal(p, 'ind', 'Ind')) === idProd);
    if (!prod) return;

    let pUnit = Number(getVal(prod, 'precioProveedor', 'PrecioProveedor') || 0);
    itemsOrdenActual.push({
        referencia: getVal(prod, 'referencia', 'Referencia'),
        nombreProducto: getVal(prod, 'nombreProducto', 'NombreProducto'),
        cantidad: cant,
        precioUnitario: pUnit,
        valorTotal: cant * pUnit
    });

    RenderizarItemsOrden();
}

function EliminarItemOrden(idx) {
    itemsOrdenActual.splice(idx, 1);
    RenderizarItemsOrden();
}

function RenderizarItemsOrden() {
    let tbody = document.getElementById("bodyItemsPO");
    if (!tbody) return;
    tbody.innerHTML = "";
    let total = 0;

    itemsOrdenActual.forEach((it, idx) => {
        total += Number(it.valorTotal || 0);
        let tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${idx + 1}</td>
            <td>${it.referencia}</td>
            <td>${it.nombreProducto}</td>
            <td>${it.cantidad}</td>
            <td>$${Number(it.precioUnitario).toFixed(2)}</td>
            <td>$${Number(it.valorTotal).toFixed(2)}</td>
            <td><button class="w3-button w3-tiny w3-red w3-round" onclick="EliminarItemOrden(${idx})">✖</button></td>
        `;
        tbody.appendChild(tr);
    });

    let lblTotal = document.getElementById("totalMontoPO");
    if (lblTotal) lblTotal.innerHTML = `<b>$${total.toFixed(2)}</b>`;
}

async function GuardarOrdenCompra() {
    if (EsSoloLectura()) return;
    let indProv = Number(document.getElementById("po_proveedor")?.value || -1);
    let indLista = Number(document.getElementById("po_listaPrecios")?.value || -1);
    let consecutivo = document.getElementById("po_consecutivo").value.trim();
    let fecha = document.getElementById("po_fecha").value;
    let flete = document.getElementById("po_incluyeFlete").checked ? "SI" : "NO";
    let obs = document.getElementById("po_observaciones").value;

    if (indProv <= 0 || !consecutivo || itemsOrdenActual.length === 0) {
        showToast("Selecciona proveedor, consecutivo y agrega al menos un producto.", "error");
        return;
    }

    let totalOrden = itemsOrdenActual.reduce((acc, it) => acc + Number(it.valorTotal || 0), 0);
    let vectorOrden = [ordenActualInd, indProv, indLista, consecutivo, fecha, flete, obs, totalOrden];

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
            showToast("Orden de compra emitida correctamente.", "success");
            if (data.indOrden) ImprimirOrden(data.indOrden);
        } else {
            showToast(data.message || "Error al emitir la orden.", "error");
        }
    } catch (e) {
        showToast("Error de red al emitir la orden.", "error");
    } finally {
        ocultarLoader();
    }
}

function ImprimirOrden(indOrden) {
    let o = ordenesCompraGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === Number(indOrden));
    if (!o) return;

    let indP = Number(getVal(o, 'indProveedor', 'IndProveedor'));
    let p = proveedoresGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === indP);

    let indL = Number(getVal(o, 'indListaPrecios', 'IndListaPrecios'));
    let lp = listasPreciosGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === indL);

    document.getElementById("print_po_number").innerText = getVal(o, 'consecutivoOrden', 'ConsecutivoOrden');
    document.getElementById("print_po_date").innerText = getVal(o, 'fechaOrden', 'FechaOrden');

    document.getElementById("print_po_vendor_info").innerHTML = p ? `
        <b>${getVal(p, 'nombre', 'Nombre')}</b><br>
        Attn: ${getVal(p, 'personaContacto', 'PersonaContacto')}<br>
        Address: ${getVal(p, 'direccion', 'Direccion')}<br>
        Email: ${getVal(p, 'correo', 'Correo')} | Phone: ${getVal(p, 'whatsApp', 'WhatsApp')}
    ` : "N/A";

    document.getElementById("print_po_bank_info").innerHTML = p ? `
        <b>Bank:</b> ${getVal(p, 'banco', 'Banco')}<br>
        <b>Account / IBAN:</b> ${getVal(p, 'cuentaPago', 'CuentaPago')}<br>
        <b>SWIFT / BIC:</b> ${getVal(p, 'swift', 'Swift')}<br>
        <b>Bank Address:</b> ${getVal(p, 'direccionBanco', 'DireccionBanco')}
    ` : "N/A";

    document.getElementById("print_po_pricelist_ref").innerText = lp ? `${getVal(lp, 'consecutivoLista', 'ConsecutivoLista')} (${getVal(lp, 'nombreLista', 'NombreLista')})` : "Standard";
    let flete = String(getVal(o, 'incluyeFlete', 'IncluyeFlete')).toUpperCase() === "SI";
    document.getElementById("print_po_freight_status").innerText = flete ? "FREIGHT INCLUDED (CIF / DDP)" : "EX-WORKS / FREIGHT EXCLUDED";

    let tbody = document.getElementById("print_po_items_body");
    tbody.innerHTML = "";
    let total = 0;
    let pos = 1;

    detalleOrdenesGlobal.forEach(d => {
        let idReg = Number(getVal(d, 'ind', 'Ind'));
        let idOrd = Number(getVal(d, 'indOrdenCompra', 'IndOrdenCompra', 'indordencompra', 'indOrden'));
        if (idReg !== 0 && idOrd === Number(indOrden)) {
            let sub = Number(getVal(d, 'valorTotal', 'ValorTotal') || 0);
            total += sub;
            let tr = document.createElement("tr");
            tr.innerHTML = `
                <td style="text-align:center;">${pos++}</td>
                <td>${getVal(d, 'referencia', 'Referencia')}</td>
                <td>${getVal(d, 'nombreProducto', 'NombreProducto')}</td>
                <td style="text-align:center;">${getVal(d, 'cantidad', 'Cantidad')}</td>
                <td style="text-align:right;">$${Number(getVal(d, 'precioUnitario', 'PrecioUnitario') || 0).toFixed(2)}</td>
                <td style="text-align:right;">$${sub.toFixed(2)}</td>
            `;
            tbody.appendChild(tr);
        }
    });

    document.getElementById("print_po_total_amount").innerText = `$${total.toFixed(2)}`;
    document.getElementById("print_po_notes").innerText = getVal(o, 'observaciones', 'Observaciones') || "None.";
    document.getElementById("modalImpresionPO").style.display = "block";
}

// ============================================================================
// GESTIÓN DE USUARIOS (ADMINISTRADOR)
// ============================================================================
function ListarUsuarios() {
    let tbody = document.getElementById("bodyUsuarios");
    if (!tbody) return;
    tbody.innerHTML = "";

    usuariosGlobal.forEach(u => {
        let ind = Number(getVal(u, 'ind', 'Ind'));
        if (!ind || ind === 0) return;
        let tr = document.createElement("tr");
        tr.innerHTML = `
            <td><b>${getVal(u, 'usuario', 'Usuario')}</b></td>
            <td>${getVal(u, 'nombre', 'Nombre')}</td>
            <td><span class="w3-tag w3-teal w3-round">${getVal(u, 'rol', 'Rol')}</span></td>
            <td>${getVal(u, 'estado', 'Estado')}</td>
            <td class="w3-center">
                <button class="w3-button w3-tiny w3-teal w3-round" onclick="EditarUsuario(${ind})">Editar</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function EditarUsuario(ind) {
    usuarioEditandoInd = Number(ind);
    if (usuarioEditandoInd === -1) {
        document.getElementById("tituloModalUsuario").innerText = "Nuevo Usuario";
        document.getElementById("u_usuario").value = "";
        document.getElementById("u_clave").value = "";
        document.getElementById("u_nombre").value = "";
        document.getElementById("u_rol").value = "Operativo";
        document.getElementById("u_estado").value = "Activo";
    } else {
        let u = usuariosGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === usuarioEditandoInd);
        if (!u) return;
        document.getElementById("tituloModalUsuario").innerText = "Editar Usuario";
        document.getElementById("u_usuario").value = getVal(u, 'usuario', 'Usuario');
        document.getElementById("u_clave").value = getVal(u, 'clave', 'Clave');
        document.getElementById("u_nombre").value = getVal(u, 'nombre', 'Nombre');
        document.getElementById("u_rol").value = getVal(u, 'rol', 'Rol') || "Operativo";
        document.getElementById("u_estado").value = getVal(u, 'estado', 'Estado') || "Activo";
    }
    document.getElementById("modalGestionUsuario").style.display = "block";
}

async function GuardarUsuario() {
    if (!EsAdministrador()) return;
    let vector = [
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
            body: JSON.stringify({ accion: GUARDAR_USUARIO, pos: usuarioEditandoInd, vector: vector })
        });
        const data = await res.json();
        if (data.status === "OK") {
            usuariosGlobal = data.matriz || usuariosGlobal;
            ListarUsuarios();
            document.getElementById("modalGestionUsuario").style.display = "none";
            showToast("Usuario actualizado.", "success");
        }
    } catch (e) {
        showToast("Error al guardar usuario.", "error");
    } finally {
        ocultarLoader();
    }
}
