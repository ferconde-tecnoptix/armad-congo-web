const JS_VERSION = "2.5.0";
const appFollowApp = 'https://script.google.com/macros/s/AKfycbxpiAuw_K8GgqkL7aNJyEO2feUfKT4ArMuARtHLwB_g4md18i1ucEwKt8g6khCKE2mRKw/exec';

// Índices y Estructuras de Hojas
const contactoSU = { ind: 0, nombre: 1, apellido: 2, cargo: 3, indEmpresa: 4 };
const empresaSU = { ind: 0, nombre: 1, descripcion: 2, ciudad: 3, departamento: 4, pais: 5, tipoId: 6, id: 7 };
const seguimientoSU = { ind: 0, indContacto: 1, fecha: 2, registro: 3 };
const tareaSU = { ind: 0, indContacto: 1, fechaEjecucion: 2, descripcion: 3, estado: 4, prioridad: 5 };
const datoContactoSU = { ind: 0, indContacto: 1, tipoDato: 2, dato: 3 };

const proveedorSU = { ind: 0, nombre: 1, direccion: 2, personaContacto: 3, correo: 4, whatsApp: 5, cuentaPago: 6, banco: 7, swift: 8, direccionBanco: 9 };
const listaPreciosSU = { ind: 0, indProveedor: 1, consecutivoLista: 2, nombreLista: 3, fechaEmision: 4 };
const productoListaSU = { ind: 0, indListaPrecios: 1, referencia: 2, nombreProducto: 3, descripcion: 4, precioProveedor: 5 };
const ordenCompraSU = { ind: 0, indProveedor: 1, indListaPrecios: 2, consecutivoOrden: 3, fechaOrden: 4, incluyeFlete: 5, observaciones: 6, valorTotal: 7 };
const detalleOrdenSU = { ind: 0, indOrdenCompra: 1, posicion: 2, referencia: 3, nombreProducto: 4, cantidad: 5, precioUnitario: 6, valorTotal: 7 };

const prioridades = ["Baja", "Media", "Alta", "Máxima"];

var contactos = [], empresas = [], datosContacto = [], seguimiento = [], tareas = [];
var proveedores = [], listasPrecios = [], productosLista = [], ordenesCompra = [], detalleOrdenes = [], usuarios = [];
var itemsPOActual = [];
var usuarioSesion = null;

// Constantes de acciones API
const CARGAR_INFO = 0;
const ESCRIBIR_REGISTRO = 1;
const ESCRIBE_CONTACTO = 2;
const GUARDAR_ORDEN_COMPLETA = 3;
const LOGIN_USUARIO = 4;
const GUARDAR_USUARIO = 5;
const REPROGRAMAR_TAREAS_MASIVO = 6;

var ventanaEmpresa = {};
var ventanaContacto = {};
var ventanaInicio = {};
var ventanaProveedor = {};
var ventanaOrden = {};
var ventanaUsuario = {};

function getVal(obj, ...possibleKeys) {
    if (!obj || typeof obj !== 'object') return "";
    for (let key of possibleKeys) {
        if (obj[key] !== undefined && obj[key] !== null) return String(obj[key]);
    }
    for (let key of possibleKeys) {
        let cleanKey = String(key).toLowerCase().replace(/\s+/g, "");
        for (let k in obj) {
            if (String(k).toLowerCase().replace(/\s+/g, "") === cleanKey) {
                if (obj[k] !== undefined && obj[k] !== null) return String(obj[k]);
            }
        }
    }
    return "";
}

function showToast(mensaje, tipo = 'info') {
    let container = document.getElementById('toastContainer');
    if (!container) return;
    let toast = document.createElement('div');
    toast.className = `toast-message toast-${tipo}`;
    toast.innerHTML = `<span>${mensaje}</span> <span style="cursor:pointer;margin-left:10px;" onclick="this.parentElement.remove()">✖</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        if (toast.parentElement) toast.remove();
    }, 4000);
}

function showLoader(show, mensaje) {
    let loader = document.getElementById('loader');
    if (loader) loader.style.display = show ? 'flex' : 'none';
    let txt = document.getElementById("textoLoader");
    if (txt) txt.innerHTML = mensaje || "Procesando...";
}

function FechaEnInput(fecha) {
    if (!fecha) return "";
    var d = new Date(fecha);
    if (isNaN(d.getTime())) return String(fecha).slice(0, 10);
    var mes = '' + (d.getMonth() + 1);
    var dia = '' + d.getDate();
    var anio = d.getFullYear();
    if (mes.length < 2) mes = '0' + mes;
    if (dia.length < 2) dia = '0' + dia;
    return [anio, mes, dia].join('-');
}

function AbrirSeccion(seccionId, botonId) {
    let secciones = document.getElementsByClassName("seccion");
    for (let i = 0; i < secciones.length; i++) {
        secciones[i].style.display = "none";
    }

    let botones = document.getElementsByClassName("navegacion");
    for (let i = 0; i < botones.length; i++) {
        botones[i].classList.remove("w3-theme-d1", "w3-teal");
    }

    let sec = document.getElementById(seccionId);
    if (sec) sec.style.display = "block";

    let btn = document.getElementById(botonId);
    if (btn) btn.classList.add("w3-theme-d1", "w3-teal");
}

function controlarBotonBorrado(inputElement, botonId) {
    let btn = document.getElementById(botonId);
    if (btn) {
        btn.style.display = inputElement.value.trim().length > 0 ? "block" : "none";
    }
}

function limpiarCampo(inputId, botonId) {
    let input = document.getElementById(inputId);
    let btn = document.getElementById(botonId);
    if (input) {
        input.value = "";
        input.focus();
    }
    if (btn) btn.style.display = "none";

    if (inputId.includes("Empresa")) ListarEmpresas();
    else if (inputId.includes("Contacto")) ListarContactos();
    else if (inputId.includes("Proveedor")) ListarProveedores();
    else if (inputId.includes("Orden")) ListarOrdenes();
}

function IniciarSesion() {
    let userVal = document.getElementById("login_usuario").value;
    let passVal = document.getElementById("login_clave").value;

    if (!userVal || !passVal) {
        showToast("Ingrese usuario y contraseña", "error");
        return;
    }

    showLoader(true, "Verificando credenciales...");
    fetch(appFollowApp, {
        method: 'POST',
        body: JSON.stringify({ accion: LOGIN_USUARIO, usuario: userVal, clave: passVal })
    })
    .then(res => res.text())
    .then(text => {
        showLoader(false);
        try {
            let info = JSON.parse(text);
            if (info.status === "OK") {
                usuarioSesion = info.usuario;
                sessionStorage.setItem("followapp_session", JSON.stringify(usuarioSesion));
                AplicarSesion();
                CargarTodo();
                showToast(`Bienvenido ${usuarioSesion.nombre}`, "success");
            } else {
                showToast(info.message || "Credenciales incorrectas", "error");
            }
        } catch (e) {
            showToast("Error de respuesta del servidor", "error");
        }
    })
    .catch(err => {
        showLoader(false);
        showToast("Error de conexión al servidor", "error");
    });
}

function CerrarSesion() {
    usuarioSesion = null;
    sessionStorage.removeItem("followapp_session");
    AplicarSesion();
    showToast("Sesión cerrada correctamente", "info");
}

function AplicarSesion() {
    if (usuarioSesion) {
        document.getElementById("modalLogin").style.display = "none";
        document.getElementById("badgeUsuario").style.display = "block";
        document.getElementById("lblNombreUsuario").innerText = usuarioSesion.nombre || usuarioSesion.usuario;
        document.getElementById("lblRolUsuario").innerText = usuarioSesion.rol || "Usuario";

        let btnU = document.getElementById("busuarios");
        if (btnU) {
            btnU.style.display = (usuarioSesion.rol === "Administrador") ? "inline-block" : "none";
        }
        AplicarPermisosUI();
    } else {
        document.getElementById("modalLogin").style.display = "flex";
        document.getElementById("badgeUsuario").style.display = "none";
    }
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

function AtenderTarea(ind) {
    ventanaInicio.ind = ind;
    let tarea = Array.isArray(tareas) ? tareas.find(t => Number(getVal(t, 'ind')) === Number(ind)) : null;
    if (!tarea) return;
    let indContacto = Number(getVal(tarea, 'indContacto'));
    let contacto = Array.isArray(contactos) ? contactos.find(c => Number(getVal(c, 'ind')) === indContacto) : null;
    
    document.getElementById("i_verContacto").onclick = () => VerContacto(indContacto);
    if (contacto) {
        document.getElementById("i_nombre").innerHTML = getVal(contacto, 'nombre');
        document.getElementById("i_apellido").innerHTML = getVal(contacto, 'apellido');
        document.getElementById("i_cargo").innerHTML = getVal(contacto, 'cargo');
        let emp = Array.isArray(empresas) ? empresas.find(e => Number(getVal(e, 'ind')) === Number(getVal(contacto, 'indEmpresa'))) : null;
        document.getElementById("i_empresa").innerHTML = emp ? getVal(emp, 'nombre') : "";
    }
    
    let desc = document.getElementById("i_descripcion");
    let est = document.getElementById("i_estadoTarea");
    let fec = document.getElementById("i_fechaTarea");
    let pri = document.getElementById("i_prioridadTarea");
    let btnAct = document.getElementById("actualizarTarea");

    desc.value = getVal(tarea, 'descripcion');
    est.value = getVal(tarea, 'estado');
    fec.value = FechaEnInput(getVal(tarea, 'fechaEjecucion'));
    pri.value = getVal(tarea, 'prioridad');

    let esConsulta = (usuarioSesion && usuarioSesion.rol === "Consulta");
    desc.disabled = esConsulta;
    est.disabled = esConsulta;
    fec.disabled = esConsulta;
    pri.disabled = esConsulta;
    if (btnAct) btnAct.style.display = esConsulta ? "none" : "block";

    let tabla = document.getElementById("i_listaDC");
    if (tabla) {
        tabla.innerHTML = "";
        for (let i = 0; i < datosContacto.length; i++) {
            let d = datosContacto[i];
            if (!d) continue;
            let vals = Object.values(d);
            let indD = Number(getVal(d, 'ind', 'Ind') || vals[0] || 0);
            if (indD === 0) continue;

            let idC = Number(getVal(d, 'indContacto', 'IndContacto', 'indcontacto', 'contacto', 'Contacto', 'idContacto') || vals[1] || -1);
            if (idC === indContacto) {
                let tipo = getVal(d, 'tipoDato', 'TipoDato', 'tipodato', 'tipo', 'Tipo', 'nombreDato', 'NombreDato') || (vals[2] !== undefined ? String(vals[2]) : "");
                let valor = getVal(d, 'dato', 'Dato', 'valor', 'Valor') || (vals[3] !== undefined ? String(vals[3]) : "");

                let fila = document.createElement("tr");
                let celda1 = document.createElement("td");
                celda1.style.wordBreak = "break-word";
                celda1.innerText = tipo;

                let celda2 = document.createElement("td");
                celda2.style.wordBreak = "break-all";
                celda2.style.overflowWrap = "anywhere";
                celda2.style.maxWidth = "0";
                celda2.innerText = valor;

                fila.appendChild(celda1);
                fila.appendChild(celda2);
                tabla.appendChild(fila);
            }
        }
    }
    document.getElementById("modalInicio").style.display = "block";
}

function FiltroInicioPrioridad(tarea) {
    let maxima = document.getElementById("p_maxima").checked;
    let alta = document.getElementById("p_alta").checked;
    let media = document.getElementById("p_media").checked;
    let baja = document.getElementById("p_baja").checked;
    let prio = Number(getVal(tarea, 'prioridad'));
    if (maxima && prio === 3) return true;
    if (alta && prio === 2) return true;
    if (media && prio === 1) return true;
    if (baja && prio === 0) return true;
    return false;
}

function FiltroInicioEstado(tarea) {
    let est = getVal(tarea, 'estado');
    if (document.getElementById("e_noIniciada").checked && est === "No iniciada") return true;
    if (document.getElementById("e_iniciada").checked && est === "Iniciada") return true;
    if (document.getElementById("e_terminada").checked && est === "Terminada") return true;
    if (document.getElementById("e_suspendida").checked && est === "Suspendida") return true;
    if (document.getElementById("e_cancelada").checked && est === "Cancelada") return true;
    return false;
}

function FiltroInicioUrgencia(tarea) {
    let filtro = document.getElementById("filtroUrgencia").value;
    let fechaEjecucion = FechaEnInput(getVal(tarea, 'fechaEjecucion'));
    let dias = DiasRestantes(fechaEjecucion);
    if (filtro === "unDia" && dias <= 1) return true;
    if (filtro === "unaSemana" && dias <= 8) return true;
    if (filtro === "unaQuincena" && dias <= 15) return true;
    if (filtro === "unMes" && dias <= 30) return true;
    if (filtro === "cualquierMomento") return true;
    return false;
}

function calcularUrgencia(fechaStr) {
    if (!fechaStr) return 0;
    let dias = DiasRestantes(fechaStr);
    if (dias <= 0) return 100;
    if (dias >= 30) return 5;
    return Math.round(100 - ((dias / 30) * 95));
}

function DiasRestantes(fechaStr) {
    if (!fechaStr) return 999;
    let partes = fechaStr.split('-');
    if (partes.length !== 3) return 999;
    let fechaTarea = new Date(partes[0], partes[1] - 1, partes[2]);
    let hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    let diffMs = fechaTarea.getTime() - hoy.getTime();
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

// Renderizado de tabla y canvas de Tareas en Inicio con selección múltiple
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


function FiltraNombreEmpresa(emp) {
    let f = document.getElementById("filtroNombreEmpresa");
    if (!f || !f.value) return true;
    return getVal(emp, 'nombre').toLowerCase().includes(f.value.toLowerCase());
}
function FiltraCiudadEmpresa(emp) {
    let f = document.getElementById("filtroCiudadEmpresa");
    if (!f || !f.value) return true;
    return getVal(emp, 'ciudad').toLowerCase().includes(f.value.toLowerCase());
}
function FiltraDepartamentoEmpresa(emp) {
    let f = document.getElementById("filtroDepartamentoEmpresa");
    if (!f || !f.value) return true;
    return getVal(emp, 'departamento').toLowerCase().includes(f.value.toLowerCase());
}
function FiltraPaisEmpresa(emp) {
    let f = document.getElementById("filtroPaisEmpresa");
    if (!f || !f.value) return true;
    return getVal(emp, 'pais').toLowerCase().includes(f.value.toLowerCase());
}
function FiltraIdentificacionEmpresa(emp) {
    let f = document.getElementById("filtroIdentificacionEmpresa");
    if (!f || !f.value) return true;
    return getVal(emp, 'id').toLowerCase().includes(f.value.toLowerCase());
}

function ListarEmpresas() {
    let tabla = document.getElementById("bodyEmpresas");
    if (!tabla) return;
    tabla.innerHTML = "";

    if (!Array.isArray(empresas) || empresas.length <= 1) return;

    let esConsulta = (usuarioSesion && usuarioSesion.rol === "Consulta");
    let contador = 0;
    for (let i = 1; i < empresas.length; i++) {
        let emp = empresas[i];
        if (emp && FiltraNombreEmpresa(emp) && FiltraCiudadEmpresa(emp) && FiltraDepartamentoEmpresa(emp) && FiltraPaisEmpresa(emp) && FiltraIdentificacionEmpresa(emp)) {
            contador++;
            let ind = Number(getVal(emp, 'ind'));
            let fila = document.createElement("tr");

            let c1 = document.createElement("td"); c1.innerHTML = getVal(emp, 'nombre'); fila.appendChild(c1);
            let c2 = document.createElement("td"); c2.innerHTML = getVal(emp, 'ciudad'); fila.appendChild(c2);
            let c3 = document.createElement("td"); c3.innerHTML = getVal(emp, 'departamento'); fila.appendChild(c3);
            let c4 = document.createElement("td"); c4.innerHTML = getVal(emp, 'pais'); fila.appendChild(c4);
            let c5 = document.createElement("td"); c5.innerHTML = getVal(emp, 'id'); fila.appendChild(c5);

            let c6 = document.createElement("td"); c6.className = "w3-center";
            let btn = document.createElement("button");
            btn.innerHTML = esConsulta ? "Ver" : "Editar";
            btn.className = esConsulta ? "w3-button w3-blue w3-tiny" : "w3-button w3-teal w3-tiny";
            btn.onclick = () => EditarEmpresa(ind);
            c6.appendChild(btn);
            fila.appendChild(c6);

            tabla.appendChild(fila);
        }
    }

    let filtroIcon = document.getElementById("filtroEmpresas");
    let agregarBtn = document.getElementById("agregarEmpresa");
    if (filtroIcon && agregarBtn) {
        filtroIcon.style.display = contador > 0 ? "inline-block" : "none";
        agregarBtn.style.display = (contador === 0 && !esConsulta) ? "inline-block" : "none";
    }
}

function AgregarEmpresa() {
    EditarEmpresa(-1);
    let fNom = document.getElementById("filtroNombreEmpresa");
    if (fNom && fNom.value) document.getElementById("e_nombre").value = fNom.value;
    let fCiu = document.getElementById("filtroCiudadEmpresa");
    if (fCiu && fCiu.value) document.getElementById("e_ciudad").value = fCiu.value;
    let fDep = document.getElementById("filtroDepartamentoEmpresa");
    if (fDep && fDep.value) document.getElementById("e_departamento").value = fDep.value;
    let fPai = document.getElementById("filtroPaisEmpresa");
    if (fPai && fPai.value) document.getElementById("e_pais").value = fPai.value;
    let fId = document.getElementById("filtroIdentificacionEmpresa");
    if (fId && fId.value) document.getElementById("e_identificacion").value = fId.value;
}

function EditarEmpresa(ind) {
    CerrarContactos();
    ventanaEmpresa.ind = ind;
    let controles = document.getElementsByClassName("modalEmpresa");
    let boton = document.getElementById("guardarEmpresa");
    let esConsulta = (usuarioSesion && usuarioSesion.rol === "Consulta");

    if (ind !== -1) {
        let emp = Array.isArray(empresas) ? empresas.find(e => Number(getVal(e, 'ind')) === Number(ind)) : null;
        if (emp) {
            document.getElementById("e_nombre").value = getVal(emp, 'nombre');
            document.getElementById("e_descripcion").value = getVal(emp, 'descripcion');
            document.getElementById("e_pais").value = getVal(emp, 'pais');
            document.getElementById("e_departamento").value = getVal(emp, 'departamento');
            document.getElementById("e_ciudad").value = getVal(emp, 'ciudad');
            document.getElementById("e_direccion").value = getVal(emp, 'direccion');
            document.getElementById("e_tipoID").value = getVal(emp, 'tipoID');
            document.getElementById("e_identificacion").value = getVal(emp, 'id');
        }
        for (let i = 0; i < controles.length; i++) controles[i].disabled = true;
        if (boton) {
            boton.style.display = esConsulta ? "none" : "block";
            boton.innerHTML = "Editar";
            boton.onclick = () => HabilitarEmpresa(ind);
        }
        ListarContactosEmpresa(ind);
    } else {
        if (esConsulta) return;
        for (let i = 0; i < controles.length; i++) {
            controles[i].value = "";
            controles[i].disabled = false;
        }
        if (boton) {
            boton.style.display = "block";
            boton.innerHTML = "Guardar";
            boton.onclick = () => GuardarEmpresa(-1);
        }
    }
    document.getElementById("modalEmpresa").style.display = "block";
}

function HabilitarEmpresa(ind) {
    let controles = document.getElementsByClassName("modalEmpresa");
    for (let i = 0; i < controles.length; i++) controles[i].disabled = false;
    let boton = document.getElementById("guardarEmpresa");
    boton.innerHTML = "Actualizar";
    boton.onclick = () => GuardarEmpresa(ind);
}

function AbrirContactos() {
    document.getElementById('panelContactos').style.width = "500px";
    document.getElementById("cancelarEmpresa").disabled = true;
    document.getElementById("guardarEmpresa").disabled = true;
}

function CerrarContactos() {
    document.getElementById('panelContactos').style.width = "0";
    document.getElementById("cancelarEmpresa").disabled = false;
    document.getElementById("guardarEmpresa").disabled = false;
}

function ListarContactosEmpresa(indEmpresa) {
    let tabla = document.getElementById("e_listaC");
    if (!tabla) return;
    tabla.innerHTML = "";
    if (!Array.isArray(contactos)) return;

    for (let i = 1; i < contactos.length; i++) {
        let c = contactos[i];
        if (Number(getVal(c, 'indEmpresa')) === Number(indEmpresa)) {
            let indC = Number(getVal(c, 'ind'));
            let fila = document.createElement("tr");

            let c1 = document.createElement("td"); c1.innerHTML = getVal(c, 'nombre'); fila.appendChild(c1);
            let c2 = document.createElement("td"); c2.innerHTML = getVal(c, 'apellido'); fila.appendChild(c2);
            let c3 = document.createElement("td"); c3.innerHTML = getVal(c, 'cargo'); fila.appendChild(c3);

            let c4 = document.createElement("td"); c4.className = "w3-center";
            let btn = document.createElement("button");
            btn.innerHTML = "Ver";
            btn.className = "w3-button w3-teal w3-tiny";
            btn.onclick = () => VerContacto(indC);
            c4.appendChild(btn);
            fila.appendChild(c4);

            tabla.appendChild(fila);
        }
    }
}

function VerContacto(ind) {
    EditarContacto(ind);
    if (ind === -1) {
        document.getElementById("c_empresa").value = ventanaEmpresa.ind;
    }
}

function FiltraNombreContacto(c) {
    let f = document.getElementById("filtroNombreContacto");
    if (!f || !f.value) return true;
    return getVal(c, 'nombre').toLowerCase().includes(f.value.toLowerCase());
}
function FiltraApellidoContacto(c) {
    let f = document.getElementById("filtroApellidoContacto");
    if (!f || !f.value) return true;
    return getVal(c, 'apellido').toLowerCase().includes(f.value.toLowerCase());
}
function FiltraCargoContacto(c) {
    let f = document.getElementById("filtroCargoContacto");
    if (!f || !f.value) return true;
    return getVal(c, 'cargo').toLowerCase().includes(f.value.toLowerCase());
}
function FiltraEmpresaContacto(c) {
    let f = document.getElementById("filtroEmpresaContacto");
    if (!f || !f.value) return true;
    let indE = Number(getVal(c, 'indEmpresa'));
    let emp = Array.isArray(empresas) ? empresas.find(e => Number(getVal(e, 'ind')) === indE) : null;
    let nombreEmp = emp ? getVal(emp, 'nombre') : "";
    return nombreEmp.toLowerCase().includes(f.value.toLowerCase());
}

function ListarContactos() {
    let tabla = document.getElementById("bodyContactos");
    if (!tabla) return;
    tabla.innerHTML = "";

    if (!Array.isArray(contactos) || contactos.length <= 1) return;

    let esConsulta = (usuarioSesion && usuarioSesion.rol === "Consulta");
    let contador = 0;
    for (let i = 1; i < contactos.length; i++) {
        let c = contactos[i];
        if (c && FiltraNombreContacto(c) && FiltraApellidoContacto(c) && FiltraCargoContacto(c) && FiltraEmpresaContacto(c)) {
            contador++;
            let ind = Number(getVal(c, 'ind'));
            let indE = Number(getVal(c, 'indEmpresa'));
            let emp = Array.isArray(empresas) ? empresas.find(e => Number(getVal(e, 'ind')) === indE) : null;
            let nombreEmp = emp ? getVal(emp, 'nombre') : "N/A";

            let fila = document.createElement("tr");
            let c1 = document.createElement("td"); c1.innerHTML = getVal(c, 'nombre'); fila.appendChild(c1);
            let c2 = document.createElement("td"); c2.innerHTML = getVal(c, 'apellido'); fila.appendChild(c2);
            let c3 = document.createElement("td"); c3.innerHTML = getVal(c, 'cargo'); fila.appendChild(c3);
            let c4 = document.createElement("td"); c4.innerHTML = nombreEmp; fila.appendChild(c4);

            let c5 = document.createElement("td"); c5.className = "w3-center";
            let btn = document.createElement("button");
            btn.innerHTML = esConsulta ? "Ver" : "Editar";
            btn.className = esConsulta ? "w3-button w3-blue w3-tiny" : "w3-button w3-teal w3-tiny";
            btn.onclick = () => EditarContacto(ind);
            c5.appendChild(btn);
            fila.appendChild(c5);

            tabla.appendChild(fila);
        }
    }

    let filtroIcon = document.getElementById("filtroContactos");
    let agregarBtn = document.getElementById("agregarContacto");
    if (filtroIcon && agregarBtn) {
        filtroIcon.style.display = contador > 0 ? "inline-block" : "none";
        agregarBtn.style.display = (contador === 0 && !esConsulta) ? "inline-block" : "none";
    }
}

function AgregarContacto() {
    EditarContacto(-1);
    let fNom = document.getElementById("filtroNombreContacto");
    if (fNom && fNom.value) document.getElementById("c_nombre").value = fNom.value;
    let fApe = document.getElementById("filtroApellidoContacto");
    if (fApe && fApe.value) document.getElementById("c_apellido").value = fApe.value;
    let fCar = document.getElementById("filtroCargoContacto");
    if (fCar && fCar.value) document.getElementById("c_cargo").value = fCar.value;
}

function EditarContacto(ind) {
    contactoActualInd = ind;
    CerrarPanel();

    let selEmp = document.getElementById("c_empresa");
    selEmp.innerHTML = `<option value="-1">-- Independiente / Sin Empresa --</option>`;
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

    if (ind === -1) {
        document.getElementById("tituloModalContacto").innerText = "Nuevo Contacto";
        document.getElementById("c_nombre").value = "";
        document.getElementById("c_apellido").value = "";
        document.getElementById("c_cargo").value = "";
        document.getElementById("c_esEmpresa").checked = false;
        selEmp.value = "-1";
        selEmp.disabled = esLectura;
        document.getElementById("controlPanel").style.display = "none";
    } else {
        let c = contactosGlobal.find(x => Number(getVal(x, 'ind', 'Ind')) === Number(ind));
        if (!c) return;
        document.getElementById("tituloModalContacto").innerText = esLectura ? "Detalle del Contacto" : "Editar Contacto";
        document.getElementById("c_nombre").value = getVal(c, 'nombre', 'Nombre');
        document.getElementById("c_apellido").value = getVal(c, 'apellido', 'Apellido');
        document.getElementById("c_cargo").value = getVal(c, 'cargo', 'Cargo');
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
        EditarEmpresa(idEmp);
    } else {
        showToast("Este contacto no tiene una empresa asociada.", "info");
    }
}

function HabilitarContacto(ind) {
    let controles = document.getElementsByClassName("modalContacto");
    for (let i = 0; i < controles.length; i++) controles[i].disabled = false;
    let controlesPanel = document.getElementsByClassName("c_controlPanel");
    for (let i = 0; i < controlesPanel.length; i++) controlesPanel[i].disabled = true;
    let boton = document.getElementById("guardarContacto");
    boton.innerHTML = "Actualizar";
    boton.onclick = () => GuardarContacto(ind);
}

function EsEmpresa() {
    let selector = document.getElementById("c_empresa");
    if (document.getElementById("c_esEmpresa").checked) {
        selector.disabled = true;
        selector.value = "";
    } else {
        selector.disabled = false;
        selector.value = -1;
    }
}

function CargarEmpresas(selector) {
    if (!selector) return;
    selector.innerHTML = "<option value='-1'>Seleccione la empresa</option>";
    if (!Array.isArray(empresas)) return;
    for (let i = 1; i < empresas.length; i++) {
        let ind = Number(getVal(empresas[i], 'ind'));
        let nom = getVal(empresas[i], 'nombre');
        selector.innerHTML += `<option value="${ind}">${nom}</option>`;
    }
}

function AbrirPanel(tipo) {
    const panel = document.getElementById('panelLateral');
    const titulo = document.getElementById('tituloPanel');
    const datosPorTipo = {
        'datos': { titulo: 'Datos de Contacto', html: 'c_panelDatos' },
        'seguimiento': { titulo: 'Historial de Seguimiento', html: 'c_panelSeguimiento' },
        'tareas': { titulo: 'Tareas Pendientes', html: 'c_panelTareas' }
    };
    titulo.innerText = datosPorTipo[tipo].titulo;
    let paneles = document.getElementsByClassName("c_panelLateral");
    for (let i = 0; i < paneles.length; i++) paneles[i].style.display = "none";
    document.getElementById(datosPorTipo[tipo].html).style.display = "block";
    document.getElementById("c_botonCancelar").disabled = true;
    document.getElementById("guardarContacto").disabled = true;
    panel.style.width = "500px";
}

function CerrarPanel() {
    document.getElementById('panelLateral').style.width = "0";
    document.getElementById("c_botonCancelar").disabled = false;
    document.getElementById("guardarContacto").disabled = false;
}

function ListarTiposDato() {
    let lista = document.getElementById("listaTiposDato");
    if (!lista || !Array.isArray(datosContacto)) return;
    lista.innerHTML = "";
    const tiposUnicos = [...new Set(datosContacto.map(d => getVal(d, 'tipoDato')))];
    tiposUnicos.forEach(tipo => {
        if (tipo) {
            const opcion = document.createElement("option");
            opcion.value = tipo;
            lista.appendChild(opcion);
        }
    });
}

function ListarDatosContacto(indContacto) {
    let tabla = document.getElementById("c_listaDC");
    if (!tabla || !Array.isArray(datosContacto)) return;
    tabla.innerHTML = "";
    let esConsulta = (usuarioSesion && usuarioSesion.rol === "Consulta");

    for (let i = 0; i < datosContacto.length; i++) {
        let d = datosContacto[i];
        if (!d) continue;
        let vals = Object.values(d);
        let indD = Number(getVal(d, 'ind', 'Ind') || vals[0] || 0);
        if (indD === 0) continue;

        let idC = Number(getVal(d, 'indContacto', 'IndContacto', 'indcontacto', 'contacto', 'Contacto', 'idContacto') || vals[1] || -1);
        if (idC === Number(indContacto)) {
            let tipo = getVal(d, 'tipoDato', 'TipoDato', 'tipodato', 'tipo', 'Tipo', 'nombreDato', 'NombreDato') || (vals[2] !== undefined ? String(vals[2]) : "");
            let valor = getVal(d, 'dato', 'Dato', 'valor', 'Valor') || (vals[3] !== undefined ? String(vals[3]) : "");

            let tr = document.createElement("tr");
            
            let tdTipo = document.createElement("td");
            tdTipo.id = "tipoDato" + indD;
            tdTipo.style.wordBreak = "break-word";
            tdTipo.innerText = tipo;

            let tdDato = document.createElement("td");
            tdDato.id = "dato" + indD;
            tdDato.style.wordBreak = "break-all";
            tdDato.innerText = valor;

            let tdBtn = document.createElement("td");
            tdBtn.id = "bDatosContacto" + indD;
            tdBtn.className = "w3-center";

            if (!esConsulta) {
                let btn = document.createElement("button");
                btn.className = "w3-button w3-teal w3-tiny datoContacto";
                btn.innerText = "Editar";
                btn.onclick = () => EditarDatoContacto(indD);
                tdBtn.appendChild(btn);
            } else {
                tdBtn.innerText = "-";
            }

            tr.appendChild(tdTipo);
            tr.appendChild(tdDato);
            tr.appendChild(tdBtn);
            tabla.appendChild(tr);
        }
    }
}

function EditarDatoContacto(ind) {
    let celdaTipo = document.getElementById("tipoDato" + ind);
    let celdaDato = document.getElementById("dato" + ind);
    let celdaBoton = document.getElementById("bDatosContacto" + ind);
    if (!celdaTipo || !celdaDato || !celdaBoton) return;

    let valTipo = celdaTipo.innerText;
    let valDato = celdaDato.innerText;

    celdaTipo.innerHTML = `<input type="text" list="listaTiposDato" id="editaTipoDato" class="w3-input w3-border" value="${valTipo.replace(/"/g, '&quot;')}">`;
    celdaDato.innerHTML = `<input type="text" id="editaDato" class="w3-input w3-border" value="${valDato.replace(/"/g, '&quot;')}">`;
    celdaBoton.innerHTML = `
        <button class="w3-button w3-green w3-tiny" onclick="GuardarDatoContacto(${ind})">✓</button>
        <button class="w3-button w3-red w3-tiny" onclick="ListarDatosContacto(${ventanaContacto.ind})">✕</button>`;
}

function LimpiaDatosContacto() {
    document.getElementById("nuevoTipoDato").value = "";
    document.getElementById("nuevoDato").value = "";
    document.getElementById("botonAgregrarDatoContacto").disabled = true;
}

function ValidarDatoContacto(ind = -1) {
    if (ind === -1) {
        let t = document.getElementById("nuevoTipoDato").value;
        let d = document.getElementById("nuevoDato").value;
        document.getElementById("botonAgregrarDatoContacto").disabled = !(t !== "" && d !== "");
    }
}

function ListarSeguimiento(indContacto) {
    let panel = document.getElementById("listaRegistrosSeguimiento");
    if (!panel || !Array.isArray(seguimiento)) return;
    panel.innerHTML = "";
    for (let i = seguimiento.length - 1; i >= 1; i--) {
        let s = seguimiento[i];
        if (Number(getVal(s, 'indContacto')) === Number(indContacto)) {
            let indS = Number(getVal(s, 'ind'));
            let fechaStr = String(getVal(s, 'fecha')).slice(0, 10);
            let item = `<div class="panel-item-card" id="celdaSeguimiento${indS}">
                <div class="w3-row">
                    <div class="w3-col s9" style="word-break: break-word;">
                        <span class="w3-tag w3-teal w3-round w3-tiny">${fechaStr}</span>
                        <p style="margin: 6px 0 0 0; white-space: pre-wrap;">${getVal(s, 'registro')}</p>
                    </div>
                    <div class="w3-col s3 w3-right-align">
                        <button class="w3-button w3-teal w3-tiny w3-round" onclick="EditarSeguimiento(${i})">Editar</button>
                    </div>
                </div>
            </div>`;
            panel.innerHTML += item;
        }
    }
}

function EditarSeguimiento(i) {
    let s = seguimiento[i];
    let indS = Number(getVal(s, 'ind'));
    let celda = document.getElementById("celdaSeguimiento" + indS);
    if (!celda) return;
    celda.innerHTML = `
        <div class="w3-row-padding" style="margin: 0 -8px;">
            <div class="w3-col s12 w3-margin-bottom">
                <textarea id="actualizacionSeguimiento" class="w3-input w3-border w3-round" rows="3" style="width:100%; box-sizing:border-box;">${getVal(s, 'registro')}</textarea>
            </div>
            <div class="w3-col s12 w3-right-align">
                <button class="w3-button w3-green w3-tiny w3-round" onclick="GuardarSeguimiento(${i})">✓ Guardar</button>
                <button class="w3-button w3-red w3-tiny w3-round" onclick="ListarSeguimiento(${ventanaContacto.ind})">✕ Cancelar</button>
            </div>
        </div>`;
}

function LimpiaSeguimiento() {
    document.getElementById("fechaRegistroSeguimiento").value = "";
    document.getElementById("registroSeguimiento").value = "";
    document.getElementById("botonGuardarSeguimiento").disabled = true;
}

function ValidarSeguimiento() {
    let f = document.getElementById("fechaRegistroSeguimiento").value;
    let r = document.getElementById("registroSeguimiento").value;
    document.getElementById("botonGuardarSeguimiento").disabled = !(f !== "" && r !== "");
}

function ListarTareas(indContacto) {
    let panel = document.getElementById("listaTareas");
    if (!panel || !Array.isArray(tareas)) return;
    panel.innerHTML = "";
    const badgeColors = ["w3-blue", "w3-green", "w3-orange", "w3-red"];
    let esConsulta = (usuarioSesion && usuarioSesion.rol === "Consulta");

    for (let i = tareas.length - 1; i >= 0; i--) {
        let t = tareas[i];
        if (!t) continue;
        let indT = Number(getVal(t, 'ind', 'Ind'));
        if (indT === 0) continue;

        if (Number(getVal(t, 'indContacto', 'IndContacto', 'indcontacto')) === Number(indContacto)) {
            let fechaStr = FechaEnInput(getVal(t, 'fechaEjecucion', 'FechaEjecucion', 'fecha'));
            let prioNum = Number(getVal(t, 'prioridad', 'Prioridad')) || 0;
            let prioStr = prioridades[prioNum] || "Baja";
            let color = badgeColors[prioNum] || "w3-grey";
            let desc = getVal(t, 'descripcion', 'Descripcion');
            let est = getVal(t, 'estado', 'Estado');

            let card = document.createElement("div");
            card.className = "panel-item-card";
            card.id = "filaTarea" + indT;

            let row = document.createElement("div");
            row.className = "w3-row";

            let colInfo = document.createElement("div");
            colInfo.className = esConsulta ? "w3-col s12" : "w3-col s9";
            colInfo.style.wordBreak = "break-word";
            colInfo.innerHTML = `
                <span class="w3-badge ${color} w3-tiny">${prioStr}</span>
                <span class="w3-text-grey w3-tiny w3-margin-left"><i class="fa fa-calendar"></i> ${fechaStr}</span>
                <p style="margin: 4px 0; font-weight: bold; white-space: pre-wrap;">${desc}</p>
                <small class="w3-text-teal">Estado: ${est}</small>`;

            row.appendChild(colInfo);

            if (!esConsulta) {
                let colBtn = document.createElement("div");
                colBtn.className = "w3-col s3 w3-right-align";
                let btnEdit = document.createElement("button");
                btnEdit.className = "w3-button w3-teal w3-tiny w3-round";
                btnEdit.innerText = "Editar";
                btnEdit.onclick = () => EditarTarea(i);
                colBtn.appendChild(btnEdit);
                row.appendChild(colBtn);
            }

            card.appendChild(row);
            panel.appendChild(card);
        }
    }
}

function EditarTarea(i) {
    let t = tareas[i];
    if (!t) return;
    let indT = Number(getVal(t, 'ind', 'Ind'));
    let fila = document.getElementById("filaTarea" + indT);
    if (!fila) return;

    let descVal = getVal(t, 'descripcion', 'Descripcion');
    let estVal = getVal(t, 'estado', 'Estado') || "No iniciada";
    let prioVal = getVal(t, 'prioridad', 'Prioridad') || "0";
    let fechaVal = FechaEnInput(getVal(t, 'fechaEjecucion', 'FechaEjecucion', 'fecha'));

    fila.innerHTML = `
        <div class="w3-row-padding" style="margin: 0 -8px;">
            <div class="w3-col s12 w3-margin-bottom">
                <label class="w3-tiny w3-text-teal"><b>Descripción:</b></label>
                <textarea id="e_descripcionTarea_${indT}" class="w3-input w3-border w3-round" rows="2" style="width:100%; box-sizing:border-box;">${descVal}</textarea>
            </div>
            <div class="w3-col s6 w3-margin-bottom">
                <label class="w3-tiny w3-text-teal"><b>Estado:</b></label>
                <select id="e_estadoTarea_${indT}" class="w3-select w3-border w3-round">
                    <option value="No iniciada">No iniciada</option>
                    <option value="Iniciada">Iniciada</option>
                    <option value="Terminada">Terminada</option>
                    <option value="Suspendida">Suspendida</option>
                    <option value="Cancelada">Cancelada</option>
                </select>
            </div>
            <div class="w3-col s6 w3-margin-bottom">
                <label class="w3-tiny w3-text-teal"><b>Prioridad:</b></label>
                <select id="e_prioridadTarea_${indT}" class="w3-select w3-border w3-round">
                    <option value="0">Baja</option>
                    <option value="1">Media</option>
                    <option value="2">Alta</option>
                    <option value="3">Máxima</option>
                </select>
            </div>
            <div class="w3-col s12 w3-margin-bottom">
                <label class="w3-tiny w3-text-teal"><b>Fecha:</b></label>
                <input type="date" id="e_fechaTarea_${indT}" class="w3-input w3-border w3-round" value="${fechaVal}">
            </div>
            <div class="w3-col s12 w3-right-align">
                <button type="button" class="w3-button w3-green w3-tiny w3-round" onclick="GuardarTarea(${i})">✓ Guardar</button>
                <button type="button" class="w3-button w3-red w3-tiny w3-round" onclick="ListarTareas(${ventanaContacto.ind})">✕ Cancelar</button>
            </div>
        </div>`;
    document.getElementById(`e_estadoTarea_${indT}`).value = estVal;
    document.getElementById(`e_prioridadTarea_${indT}`).value = String(prioVal);
}

function LimpiaTareas() {
    document.getElementById("descripcionTarea").value = "";
    document.getElementById("estadoTarea").value = "No iniciada";
    document.getElementById("fechaTarea").value = "";
    document.getElementById("prioridadTarea").value = "0";
    document.getElementById("botonGuardarTarea").disabled = true;
}

function ValidarTarea() {
    let d = document.getElementById("descripcionTarea").value;
    let e = document.getElementById("estadoTarea").value;
    let f = document.getElementById("fechaTarea").value;
    let p = document.getElementById("prioridadTarea").value;
    document.getElementById("botonGuardarTarea").disabled = !(d !== "" && e !== "" && f !== "" && p !== "");
}

function FiltraNombreProveedor(p) {
    let f = document.getElementById("filtroNombreProveedor");
    if (!f || !f.value) return true;
    return getVal(p, 'nombre').toLowerCase().includes(f.value.toLowerCase());
}
function FiltraContactoProveedor(p) {
    let f = document.getElementById("filtroContactoProveedor");
    if (!f || !f.value) return true;
    return getVal(p, 'personaContacto', 'contacto').toLowerCase().includes(f.value.toLowerCase());
}
function FiltraCorreoProveedor(p) {
    let f = document.getElementById("filtroCorreoProveedor");
    if (!f || !f.value) return true;
    return getVal(p, 'correo', 'email').toLowerCase().includes(f.value.toLowerCase());
}
function FiltraWhatsAppProveedor(p) {
    let f = document.getElementById("filtroWhatsAppProveedor");
    if (!f || !f.value) return true;
    return getVal(p, 'whatsApp', 'whatsapp', 'telefono').toLowerCase().includes(f.value.toLowerCase());
}
function FiltraBancoProveedor(p) {
    let f = document.getElementById("filtroBancoProveedor");
    if (!f || !f.value) return true;
    return getVal(p, 'banco').toLowerCase().includes(f.value.toLowerCase());
}

function ListarProveedores() {
    let tabla = document.getElementById("bodyProveedores");
    if (!tabla) return;
    tabla.innerHTML = "";

    if (!Array.isArray(proveedores) || proveedores.length <= 1) return;

    let esConsulta = (usuarioSesion && usuarioSesion.rol === "Consulta");
    let contador = 0;
    for (let i = 1; i < proveedores.length; i++) {
        let p = proveedores[i];
        if (p && FiltraNombreProveedor(p) && FiltraContactoProveedor(p) && FiltraCorreoProveedor(p) && FiltraWhatsAppProveedor(p) && FiltraBancoProveedor(p)) {
            contador++;
            let ind = Number(getVal(p, 'ind'));

            let fila = document.createElement("tr");

            let c1 = document.createElement("td"); c1.innerHTML = getVal(p, 'nombre'); fila.appendChild(c1);
            let c2 = document.createElement("td"); c2.innerHTML = getVal(p, 'personaContacto', 'contacto'); fila.appendChild(c2);
            let c3 = document.createElement("td"); c3.innerHTML = getVal(p, 'correo', 'email'); fila.appendChild(c3);
            let c4 = document.createElement("td"); c4.innerHTML = getVal(p, 'whatsApp', 'whatsapp'); fila.appendChild(c4);
            let c5 = document.createElement("td"); c5.innerHTML = getVal(p, 'banco'); fila.appendChild(c5);

            let c6 = document.createElement("td"); c6.className = "w3-center";
            
            let btnEdit = document.createElement("button");
            btnEdit.innerHTML = esConsulta ? "Ver" : "Editar";
            btnEdit.className = esConsulta ? "w3-button w3-blue w3-tiny" : "w3-button w3-teal w3-tiny";
            btnEdit.onclick = function() { EditarProveedor(ind); };
            c6.appendChild(btnEdit);

            let btnListas = document.createElement("button");
            btnListas.innerHTML = "Listas de Precios";
            btnListas.className = "w3-button w3-teal w3-tiny w3-margin-left";
            btnListas.onclick = function() { GestionarListasProveedor(ind); };
            c6.appendChild(btnListas);

            fila.appendChild(c6);
            tabla.appendChild(fila);
        }
    }

    let filtroIcon = document.getElementById("filtroProveedores");
    let agregarBtn = document.getElementById("agregarProveedor");
    if (filtroIcon && agregarBtn) {
        filtroIcon.style.display = contador > 0 ? "inline-block" : "none";
        agregarBtn.style.display = (contador === 0 && !esConsulta) ? "inline-block" : "none";
    }
}

function AgregarProveedor() {
    EditarProveedor(-1);
    let fNom = document.getElementById("filtroNombreProveedor");
    if (fNom && fNom.value) document.getElementById("p_nombre").value = fNom.value;
    let fCon = document.getElementById("filtroContactoProveedor");
    if (fCon && fCon.value) document.getElementById("p_personaContacto").value = fCon.value;
    let fCor = document.getElementById("filtroCorreoProveedor");
    if (fCor && fCor.value) document.getElementById("p_correo").value = fCor.value;
}

function EditarProveedor(ind) {
    ventanaProveedor.ind = ind;
    let controles = document.getElementsByClassName("modalProveedor");
    let boton = document.getElementById("guardarProveedor");
    let esConsulta = (usuarioSesion && usuarioSesion.rol === "Consulta");

    if (ind !== -1) {
        let p = Array.isArray(proveedores) ? proveedores.find(item => Number(getVal(item, 'ind')) === Number(ind)) : null;
        if (p) {
            document.getElementById("p_nombre").value = getVal(p, 'nombre');
            document.getElementById("p_direccion").value = getVal(p, 'direccion');
            document.getElementById("p_personaContacto").value = getVal(p, 'personaContacto', 'contacto');
            document.getElementById("p_correo").value = getVal(p, 'correo', 'email');
            document.getElementById("p_whatsApp").value = getVal(p, 'whatsApp', 'whatsapp');
            document.getElementById("p_cuentaPago").value = getVal(p, 'cuentaPago');
            document.getElementById("p_banco").value = getVal(p, 'banco');
            document.getElementById("p_swift").value = getVal(p, 'swift');
            document.getElementById("p_direccionBanco").value = getVal(p, 'direccionBanco');
        }
        for (let i = 0; i < controles.length; i++) controles[i].disabled = true;
        if (boton) {
            boton.style.display = esConsulta ? "none" : "block";
            boton.innerHTML = "Editar";
            boton.onclick = () => HabilitarContacto(ind);
        }
        AbrirPanel('datos');
    } else {
        if (esConsulta) return;
        for (let i = 0; i < controles.length; i++) {
            controles[i].value = "";
            controles[i].disabled = false;
        }
        if (boton) {
            boton.style.display = "block";
            boton.innerHTML = "Guardar";
            boton.onclick = () => GuardarProveedor(-1);
        }
    }
    document.getElementById("modalProveedor").style.display = "block";
}

function HabilitarProveedor(ind) {
    let controles = document.getElementsByClassName("modalProveedor");
    for (let i = 0; i < controles.length; i++) controles[i].disabled = false;
    let boton = document.getElementById("guardarProveedor");
    boton.innerHTML = "Actualizar";
    boton.onclick = () => GuardarProveedor(ind);
}

function AbrirListasPrecios() {
    if (ventanaProveedor.ind && ventanaProveedor.ind !== -1) {
        GestionarListasProveedor(ventanaProveedor.ind);
    } else {
        showToast("Seleccione o guarde un proveedor primero.", "error");
    }
}

function GestionarListasProveedor(indProveedor) {
    ventanaProveedor.ind = indProveedor;
    let p = Array.isArray(proveedores) ? proveedores.find(item => Number(getVal(item, 'ind')) === Number(indProveedor)) : null;
    let nomP = p ? getVal(p, 'nombre') : "";
    let esConsulta = (usuarioSesion && usuarioSesion.rol === "Consulta");
    
    document.getElementById("tituloModalListasPrecios").innerHTML = `<i class="fa fa-list-alt"></i> Listas de Precios y Productos - ${nomP}`;
    document.getElementById("modalListasPrecios").style.display = "block";
    
    document.getElementById("lp_fecha").value = FechaEnInput(new Date());
    document.getElementById("lp_nombre").value = "";

    let boxCrearLista = document.querySelector("#modalListasPrecios .w3-card:nth-child(1)");
    if (boxCrearLista) boxCrearLista.style.display = esConsulta ? "none" : "block";
    
    CargarSelectorListasProveedor();
}

function CargarSelectorListasProveedor() {
    let selector = document.getElementById("lp_selectorLista");
    if (!selector) return;
    selector.innerHTML = "<option value=''>-- Seleccionar Lista --</option>";
    
    let indP = Number(ventanaProveedor.ind);
    if (Array.isArray(listasPrecios)) {
        for (let i = 1; i < listasPrecios.length; i++) {
            let lp = listasPrecios[i];
            if (!lp) continue;
            if (Number(getVal(lp, 'ind')) === 0) continue;
            
            if (Number(getVal(lp, 'indProveedor', 'indproveedor')) === indP) {
                let indLP = Number(getVal(lp, 'ind'));
                let nomLP = getVal(lp, 'nombreLista', 'nombrelista', 'consecutivoLista');
                selector.innerHTML += `<option value="${indLP}">${nomLP}</option>`;
            }
        }
    }
    CargarProductosDeLista();
}

function GuardarListaPrecios() {
    let nom = document.getElementById("lp_nombre").value;
    let fec = document.getElementById("lp_fecha").value;
    let indP = ventanaProveedor.ind;

    if (!nom || !fec || indP === -1) {
        showToast("Complete el nombre y la fecha de la lista", "error");
        return;
    }

    let consec = new Date().getFullYear() + "-LP-" + (listasPrecios.length);
    let vector = [-1, indP, consec, nom, fec];

    showLoader(true, "Guardando Lista de Precios...");
    let datos = { accion: ESCRIBIR_REGISTRO, hoja: "ListasPrecios", pos: -1, vector: vector };

    fetch(appFollowApp, { method: 'POST', body: JSON.stringify(datos) })
        .then(res => res.text())
        .then(text => {
            showLoader(false);
            try {
                let info = JSON.parse(text);
                if (info.status === "OK") {
                    listasPrecios = Array.isArray(info.matriz) ? info.matriz : [];
                    document.getElementById("lp_nombre").value = "";
                    showToast("Lista de Precios guardada", "success");
                    
                    CargarSelectorListasProveedor();
                    let nuevoInd = Number(info.ind);
                    if (nuevoInd > 0) {
                        document.getElementById("lp_selectorLista").value = nuevoInd;
                        CargarProductosDeLista();
                    }
                }
            } catch (e) {
                showToast("Error al procesar respuesta de lista de precios", "error");
            }
        })
        .catch(err => {
            showLoader(false);
            showToast("Error de conexión al servidor", "error");
        });
}

function CargarProductosDeLista() {
    let idLP = document.getElementById("lp_selectorLista").value;
    let box = document.getElementById("boxAgregarProducto");
    let tabla = document.getElementById("bodyProductosLista");
    if (!tabla) return;
    tabla.innerHTML = "";

    let esConsulta = (usuarioSesion && usuarioSesion.rol === "Consulta");

    if (!idLP) {
        if (box) box.style.display = "none";
        return;
    }

    if (box) box.style.display = esConsulta ? "none" : "block";

    if (Array.isArray(productosLista)) {
        for (let i = 1; i < productosLista.length; i++) {
            let pr = productosLista[i];
            if (!pr) continue;
            
            let indP = Number(getVal(pr, 'ind', 'Ind'));
            if (indP === 0) continue;

            let parentLP = Number(getVal(pr, 'indListaPrecios', 'indlistaprecios', 'IndListaPrecios', 'indLista'));
            
            if (parentLP === Number(idLP)) {
                let fila = document.createElement("tr");

                let c1 = document.createElement("td"); c1.innerHTML = `<b>${getVal(pr, 'referencia', 'Referencia')}</b>`; fila.appendChild(c1);
                let c2 = document.createElement("td"); c2.innerHTML = getVal(pr, 'nombreProducto', 'nombreproducto', 'NombreProducto', 'nombre'); fila.appendChild(c2);
                let c3 = document.createElement("td"); c3.innerHTML = getVal(pr, 'descripcion', 'Descripcion'); fila.appendChild(c3);
                
                let precioVal = Number(getVal(pr, 'precioProveedor', 'precioproveedor', 'PrecioProveedor', 'precio'));
                let c4 = document.createElement("td"); c4.innerHTML = `$${precioVal.toFixed(2)}`; fila.appendChild(c4);

                tabla.appendChild(fila);
            }
        }
    }
}

function AgregarProductoLista() {
    let idLP = document.getElementById("lp_selectorLista").value;
    let ref = document.getElementById("pr_referencia").value;
    let nom = document.getElementById("pr_nombre").value;
    let pre = document.getElementById("pr_precio").value;
    let desc = document.getElementById("pr_descripcion").value;

    if (!idLP || !ref || !nom || !pre) {
        showToast("Complete los campos obligatorios del producto", "error");
        return;
    }

    let vector = [-1, idLP, ref, nom, desc, parseFloat(pre)];
    showLoader(true, "Registrando Producto...");

    let datos = { accion: ESCRIBIR_REGISTRO, hoja: "ProductosLista", pos: -1, vector: vector };
    fetch(appFollowApp, { method: 'POST', body: JSON.stringify(datos) })
        .then(res => res.text())
        .then(text => {
            showLoader(false);
            try {
                let info = JSON.parse(text);
                if (info.status === "OK") {
                    productosLista = Array.isArray(info.matriz) ? info.matriz : [];
                    document.getElementById("pr_referencia").value = "";
                    document.getElementById("pr_nombre").value = "";
                    document.getElementById("pr_precio").value = "";
                    document.getElementById("pr_descripcion").value = "";
                    showToast("Producto agregado a la lista", "success");
                    CargarProductosDeLista();
                }
            } catch (e) {
                showToast("Error de servidor al guardar producto", "error");
            }
        })
        .catch(err => {
            showLoader(false);
            showToast("Error de conexión al servidor", "error");
        });
}

function FiltraConsecutivoOrden(o) {
    let f = document.getElementById("filtroConsecutivoOrden");
    if (!f || !f.value) return true;
    return getVal(o, 'consecutivoOrden', 'consecutivo').toLowerCase().includes(f.value.toLowerCase());
}
function FiltraProveedorOrden(o) {
    let f = document.getElementById("filtroProveedorOrden");
    if (!f || !f.value) return true;
    let indP = Number(getVal(o, 'indProveedor'));
    let p = Array.isArray(proveedores) ? proveedores.find(item => Number(getVal(item, 'ind')) === indP) : null;
    let nomP = p ? getVal(p, 'nombre') : "";
    return nomP.toLowerCase().includes(f.value.toLowerCase());
}
function FiltraFechaOrden(o) {
    let f = document.getElementById("filtroFechaOrden");
    if (!f || !f.value) return true;
    return getVal(o, 'fechaOrden', 'fecha').toLowerCase().includes(f.value.toLowerCase());
}
function FiltraFleteOrden(o) {
    let f = document.getElementById("filtroFleteOrden");
    if (!f || !f.value) return true;
    return getVal(o, 'incluyeFlete').toLowerCase() === f.value.toLowerCase();
}
function FiltraValorOrden(o) {
    let f = document.getElementById("filtroValorOrden");
    if (!f || !f.value) return true;
    return getVal(o, 'valorTotal', 'valor').toLowerCase().includes(f.value.toLowerCase());
}

function ListarOrdenes() {
    let tabla = document.getElementById("bodyOrdenes");
    if (!tabla) return;
    tabla.innerHTML = "";

    if (!Array.isArray(ordenesCompra) || ordenesCompra.length <= 1) return;

    let esConsulta = (usuarioSesion && usuarioSesion.rol === "Consulta");
    let contador = 0;
    for (let i = 1; i < ordenesCompra.length; i++) {
        let o = ordenesCompra[i];
        if (o && FiltraConsecutivoOrden(o) && FiltraProveedorOrden(o) && FiltraFechaOrden(o) && FiltraFleteOrden(o) && FiltraValorOrden(o)) {
            contador++;
            let ind = Number(getVal(o, 'ind'));
            let indP = Number(getVal(o, 'indProveedor'));
            let p = Array.isArray(proveedores) ? proveedores.find(item => Number(getVal(item, 'ind')) === indP) : null;
            let nomP = p ? getVal(p, 'nombre') : "N/A";
            let val = Number(getVal(o, 'valorTotal')).toFixed(2);

            let fila = document.createElement("tr");

            let c1 = document.createElement("td"); c1.innerHTML = getVal(o, 'consecutivoOrden'); fila.appendChild(c1);
            let c2 = document.createElement("td"); c2.innerHTML = nomP; fila.appendChild(c2);
            let c3 = document.createElement("td"); c3.innerHTML = getVal(o, 'fechaOrden'); fila.appendChild(c3);
            let c4 = document.createElement("td"); c4.innerHTML = getVal(o, 'incluyeFlete'); fila.appendChild(c4);
            let c5 = document.createElement("td"); c5.innerHTML = "$" + val; fila.appendChild(c5);

            let c6 = document.createElement("td"); c6.className = "w3-center";
            
            let btnEdit = document.createElement("button");
            btnEdit.innerHTML = esConsulta ? "Ver" : "Editar";
            btnEdit.className = esConsulta ? "w3-button w3-blue w3-tiny" : "w3-button w3-teal w3-tiny";
            btnEdit.onclick = () => EditarOrden(ind);
            c6.appendChild(btnEdit);

            let btnPrint = document.createElement("button");
            btnPrint.innerHTML = "Imprimir PO";
            btnPrint.className = "w3-button w3-teal w3-tiny w3-margin-left";
            btnPrint.onclick = () => ImprimirOrden(ind);
            c6.appendChild(btnPrint);

            fila.appendChild(c6);
            tabla.appendChild(fila);
        }
    }

    let filtroIcon = document.getElementById("filtroOrdenes");
    let agregarBtn = document.getElementById("agregarOrden");
    if (filtroIcon && agregarBtn) {
        filtroIcon.style.display = contador > 0 ? "inline-block" : "none";
        agregarBtn.style.display = (contador === 0 && !esConsulta) ? "inline-block" : "none";
    }
}

function AgregarOrden() {
    EditarOrden(-1);
}

function CargarListasProveedor() {
    let idP = document.getElementById("po_proveedor").value;
    let selLP = document.getElementById("po_listaPrecios");
    selLP.innerHTML = "<option value=''>-- Seleccionar Lista --</option>";
    document.getElementById("po_selectorProducto").innerHTML = "";
    document.getElementById("po_selectorProducto").disabled = true;
    document.getElementById("btnAgregarItemPO").disabled = true;

    if (!idP) return;

    if (Array.isArray(listasPrecios)) {
        for (let i = 1; i < listasPrecios.length; i++) {
            let lp = listasPrecios[i];
            if (!lp) continue;
            if (Number(getVal(lp, 'ind')) === 0) continue;

            if (Number(getVal(lp, 'indProveedor', 'indproveedor')) === Number(idP)) {
                let indLP = Number(getVal(lp, 'ind'));
                let nomLP = getVal(lp, 'nombreLista', 'consecutivoLista');
                selLP.innerHTML += `<option value="${indLP}">${nomLP}</option>`;
            }
        }
    }
}

function HabilitarSelectorProductos() {
    let idLP = document.getElementById("po_listaPrecios").value;
    let selPr = document.getElementById("po_selectorProducto");
    let btnAg = document.getElementById("btnAgregarItemPO");

    selPr.innerHTML = "<option value=''>-- Seleccionar Producto --</option>";

    if (!idLP) {
        selPr.disabled = true;
        btnAg.disabled = true;
        return;
    }

    let count = 0;
    if (Array.isArray(productosLista)) {
        for (let i = 1; i < productosLista.length; i++) {
            let pr = productosLista[i];
            if (!pr) continue;
            if (Number(getVal(pr, 'ind')) === 0) continue;

            if (Number(getVal(pr, 'indListaPrecios', 'indlistaprecios', 'indLista')) === Number(idLP)) {
                count++;
                let ref = getVal(pr, 'referencia');
                let nom = getVal(pr, 'nombreProducto');
                let pre = Number(getVal(pr, 'precioProveedor')).toFixed(2);
                let jsonStr = JSON.stringify({ referencia: ref, nombreProducto: nom, precioUnitario: Number(pre) });
                selPr.innerHTML += `<option value='${jsonStr}'>[${ref}] ${nom} - $${pre}</option>`;
            }
        }
    }

    selPr.disabled = (count === 0);
    btnAg.disabled = (count === 0);
}

function AgregarItemAOrden() {
    let selPr = document.getElementById("po_selectorProducto").value;
    let cant = parseInt(document.getElementById("po_cantidadProducto").value);

    if (!selPr || isNaN(cant) || cant <= 0) {
        showToast("Seleccione un producto y una cantidad válida", "error");
        return;
    }

    let itemObj = JSON.parse(selPr);
    itemObj.cantidad = cant;
    itemObj.valorTotal = itemObj.precioUnitario * cant;

    itemsPOActual.push(itemObj);
    RenderizarItemsPO();
}

function EditarOrden(ind) {
    ventanaOrden.ind = ind;
    itemsPOActual = [];
    let esConsulta = (usuarioSesion && usuarioSesion.rol === "Consulta");

    let selProv = document.getElementById("po_proveedor");
    selProv.innerHTML = "<option value=''>-- Seleccionar Proveedor --</option>";
    if (Array.isArray(proveedores) && proveedores.length > 1) {
        for (let i = 1; i < proveedores.length; i++) {
            let p = proveedores[i];
            if (!p) continue;
            let indP = Number(getVal(p, 'ind'));
            selProv.innerHTML += `<option value="${indP}">${getVal(p, 'nombre')}</option>`;
        }
    }

    let btnEmitir = document.querySelector("#modalOrden footer .w3-button.w3-teal");
    let boxAgregarItem = document.querySelector("#modalOrden .w3-col.m7 .w3-card");

    if (ind !== -1) {
        let o = Array.isArray(ordenesCompra) ? ordenesCompra.find(item => Number(getVal(item, 'ind')) === Number(ind)) : null;
        if (o) {
            selProv.value = getVal(o, 'indProveedor');
            CargarListasProveedor();

            let selLP = document.getElementById("po_listaPrecios");
            selLP.value = getVal(o, 'indListaPrecios');
            HabilitarSelectorProductos();

            document.getElementById("po_consecutivo").value = getVal(o, 'consecutivoOrden');
            document.getElementById("po_fecha").value = FechaEnInput(getVal(o, 'fechaOrden'));
            document.getElementById("po_incluyeFlete").checked = getVal(o, 'incluyeFlete') === "SI";
            document.getElementById("po_observaciones").value = getVal(o, 'observaciones');

            if (Array.isArray(detalleOrdenes)) {
                for (let i = 0; i < detalleOrdenes.length; i++) {
                    let d = detalleOrdenes[i];
                    if (!d) continue;
                    if (Number(getVal(d, 'ind', 'Ind')) === 0) continue;
                    if (Number(getVal(d, 'indOrdenCompra', 'indordencompra', 'IndOrdenCompra', 'indOrden')) === Number(ind)) {
                        itemsPOActual.push({
                            referencia: getVal(d, 'referencia'),
                            nombreProducto: getVal(d, 'nombreProducto'),
                            cantidad: Number(getVal(d, 'cantidad')),
                            precioUnitario: Number(getVal(d, 'precioUnitario')),
                            valorTotal: Number(getVal(d, 'valorTotal'))
                        });
                    }
                }
            }
        }
    } else {
        if (esConsulta) return;
        document.getElementById("po_listaPrecios").innerHTML = "<option value=''>-- Seleccionar Lista --</option>";
        document.getElementById("po_selectorProducto").innerHTML = "";
        document.getElementById("po_selectorProducto").disabled = true;
        document.getElementById("btnAgregarItemPO").disabled = true;
        document.getElementById("po_consecutivo").value = "PO-" + new Date().getFullYear() + "-" + (ordenesCompra.length);
        document.getElementById("po_fecha").value = FechaEnInput(new Date());
        document.getElementById("po_incluyeFlete").checked = false;
        document.getElementById("po_observaciones").value = "";
    }

    selProv.disabled = esConsulta;
    document.getElementById("po_listaPrecios").disabled = esConsulta;
    document.getElementById("po_consecutivo").disabled = esConsulta;
    document.getElementById("po_fecha").disabled = esConsulta;
    document.getElementById("po_incluyeFlete").disabled = esConsulta;
    document.getElementById("po_observaciones").disabled = esConsulta;

    if (btnEmitir) btnEmitir.style.display = esConsulta ? "none" : "inline-block";
    if (boxAgregarItem) boxAgregarItem.style.display = esConsulta ? "none" : "block";

    RenderizarItemsPO();
    document.getElementById("modalOrden").style.display = "block";
}

function RenderizarItemsPO() {
    let tabla = document.getElementById("bodyItemsPO");
    if (!tabla) return;
    tabla.innerHTML = "";
    let sumaTotal = 0;
    let esConsulta = (usuarioSesion && usuarioSesion.rol === "Consulta");

    itemsPOActual.forEach((item, index) => {
        sumaTotal += item.valorTotal;
        let accionBtn = esConsulta ? "-" : `<button class="w3-button w3-red w3-tiny" onclick="EliminarItemPO(${index})">✕</button>`;
        let fila = `<tr>
            <td>${index + 1}</td>
            <td>${item.referencia}</td>
            <td>${item.nombreProducto}</td>
            <td>${item.cantidad}</td>
            <td>$${item.precioUnitario.toFixed(2)}</td>
            <td>$${item.valorTotal.toFixed(2)}</td>
            <td class="w3-center">${accionBtn}</td>
        </tr>`;
        tabla.innerHTML += fila;
    });

    document.getElementById("totalMontoPO").innerHTML = `<b>$${sumaTotal.toFixed(2)}</b>`;
}

function EliminarItemPO(index) {
    itemsPOActual.splice(index, 1);
    RenderizarItemsPO();
}

function GuardarOrdenCompra() {
    let idProv = document.getElementById("po_proveedor").value;
    let idLP = document.getElementById("po_listaPrecios").value;
    let consec = document.getElementById("po_consecutivo").value;
    let fecha = document.getElementById("po_fecha").value;
    let flete = document.getElementById("po_incluyeFlete").checked ? "SI" : "NO";
    let obs = document.getElementById("po_observaciones").value;

    if (!idProv || !idLP || !consec || !fecha || itemsPOActual.length === 0) {
        showToast("Complete todos los campos obligatorios y agregue al menos un producto.", "error");
        return;
    }

    let sumaTotal = itemsPOActual.reduce((acc, item) => acc + item.valorTotal, 0);
    let indOrden = ventanaOrden.ind;
    let vectorOrden = [indOrden, idProv, idLP, consec, fecha, flete, obs, sumaTotal];

    showLoader(true, indOrden !== -1 ? "Actualizando Orden de Compra..." : "Guardando Orden de Compra...");
    let datos = {
        accion: GUARDAR_ORDEN_COMPLETA,
        pos: indOrden,
        orden: vectorOrden,
        detalles: itemsPOActual
    };

    fetch(appFollowApp, { method: 'POST', body: JSON.stringify(datos) })
        .then(res => res.text())
        .then(text => {
            showLoader(false);
            try {
                let info = JSON.parse(text);
                if (info.status === "OK") {
                    ordenesCompra = Array.isArray(info.ordenesCompra) ? info.ordenesCompra : [];
                    detalleOrdenes = Array.isArray(info.detalleOrdenes) ? info.detalleOrdenes : [];
                    document.getElementById("modalOrden").style.display = "none";
                    showToast("Orden de compra guardada con éxito", "success");
                    ListarOrdenes();
                    ImprimirOrden(info.indOrden);
                } else {
                    showToast("Error al guardar la orden: " + (info.message || info.status), "error");
                }
            } catch (e) {
                showToast("Respuesta del servidor no válida al guardar la orden.", "error");
            }
        })
        .catch(err => {
            showLoader(false);
            showToast("Error de conexión al servidor: " + err, "error");
        });
}

function ImprimirOrden(indOrden) {
    let o = Array.isArray(ordenesCompra) ? ordenesCompra.find(item => Number(getVal(item, 'ind')) === Number(indOrden)) : null;
    if (!o) return;

    let p = Array.isArray(proveedores) ? proveedores.find(item => Number(getVal(item, 'ind')) === Number(getVal(o, 'indProveedor'))) : null;
    let lp = Array.isArray(listasPrecios) ? listasPrecios.find(item => Number(getVal(item, 'ind')) === Number(getVal(o, 'indListaPrecios'))) : null;

    document.getElementById("print_po_number").innerText = getVal(o, 'consecutivoOrden');
    document.getElementById("print_po_date").innerText = getVal(o, 'fechaOrden');

    let vInfo = p ? `<b>${getVal(p, 'nombre')}</b><br>
        Attn: ${getVal(p, 'personaContacto', 'contacto')}<br>
        Email: ${getVal(p, 'correo', 'email')}<br>
        Phone/WhatsApp: ${getVal(p, 'whatsApp', 'whatsapp')}<br>
        Address: ${getVal(p, 'direccion')}` : "N/A";
    document.getElementById("print_po_vendor_info").innerHTML = vInfo;

    let bInfo = p ? `Bank: ${getVal(p, 'banco')}<br>
        Account #: ${getVal(p, 'cuentaPago')}<br>
        SWIFT/BIC: ${getVal(p, 'swift')}<br>
        Bank Address: ${getVal(p, 'direccionBanco')}` : "N/A";
    document.getElementById("print_po_bank_info").innerHTML = bInfo;

    document.getElementById("print_po_pricelist_ref").innerText = lp ? (getVal(lp, 'nombreLista') || getVal(lp, 'consecutivoLista')) : "N/A";
    document.getElementById("print_po_freight_status").innerText = getVal(o, 'incluyeFlete') === "SI" ? "INCLUDES FREIGHT" : "EXCLUDES FREIGHT (EXW / FOB)";

    let tabla = document.getElementById("print_po_items_body");
    tabla.innerHTML = "";
    let posCount = 1;
    let sumaTotal = 0;

    if (Array.isArray(detalleOrdenes)) {
        for (let i = 0; i < detalleOrdenes.length; i++) {
            let d = detalleOrdenes[i];
            if (!d) continue;
            if (Number(getVal(d, 'ind', 'Ind')) === 0) continue;
            if (Number(getVal(d, 'indOrdenCompra', 'indordencompra', 'IndOrdenCompra', 'indOrden')) === Number(indOrden)) {
                let cant = Number(getVal(d, 'cantidad'));
                let pu = Number(getVal(d, 'precioUnitario'));
                let vt = Number(getVal(d, 'valorTotal'));
                sumaTotal += vt;

                let fila = `<tr>
                    <td style="text-align:center;">${posCount++}</td>
                    <td>${getVal(d, 'referencia')}</td>
                    <td>${getVal(d, 'nombreProducto')}</td>
                    <td style="text-align:center;">${cant}</td>
                    <td style="text-align:right;">$${pu.toFixed(2)}</td>
                    <td style="text-align:right;">$${vt.toFixed(2)}</td>
                </tr>`;
                tabla.innerHTML += fila;
            }
        }
    }

    document.getElementById("print_po_total_amount").innerText = `$${sumaTotal.toFixed(2)}`;
    document.getElementById("print_po_notes").innerText = getVal(o, 'observaciones') || "N/A";

    document.getElementById("modalImpresionPO").style.display = "block";
}

function ListarUsuarios() {
    let tabla = document.getElementById("bodyUsuarios");
    if (!tabla) return;
    tabla.innerHTML = "";

    if (!Array.isArray(usuarios) || usuarios.length <= 1) return;

    for (let i = 1; i < usuarios.length; i++) {
        let u = usuarios[i];
        if (!u) continue;
        let ind = Number(getVal(u, 'ind'));
        if (ind === 0) continue;

        let fila = document.createElement("tr");

        let c1 = document.createElement("td"); c1.innerHTML = `<b>${getVal(u, 'usuario')}</b>`; fila.appendChild(c1);
        let c2 = document.createElement("td"); c2.innerHTML = getVal(u, 'nombre'); fila.appendChild(c2);
        let c3 = document.createElement("td"); c3.innerHTML = `<span class="w3-tag w3-teal w3-round">${getVal(u, 'rol')}</span>`; fila.appendChild(c3);
        
        let est = getVal(u, 'estado') || "Activo";
        let c4 = document.createElement("td"); 
        c4.innerHTML = `<span class="w3-badge ${est === 'Activo' ? 'w3-green' : 'w3-red'}">${est}</span>`; 
        fila.appendChild(c4);

        let c5 = document.createElement("td"); c5.className = "w3-center";
        let btn = document.createElement("button");
        btn.innerHTML = "Editar";
        btn.className = "w3-button w3-teal w3-tiny";
        btn.onclick = () => EditarUsuario(ind);
        c5.appendChild(btn);
        fila.appendChild(c5);

        tabla.appendChild(fila);
    }
}

function EditarUsuario(ind) {
    ventanaUsuario.ind = ind;
    if (ind !== -1) {
        let u = Array.isArray(usuarios) ? usuarios.find(item => Number(getVal(item, 'ind')) === Number(ind)) : null;
        if (u) {
            document.getElementById("u_usuario").value = getVal(u, 'usuario');
            document.getElementById("u_clave").value = getVal(u, 'clave');
            document.getElementById("u_nombre").value = getVal(u, 'nombre');
            document.getElementById("u_rol").value = getVal(u, 'rol');
            document.getElementById("u_estado").value = getVal(u, 'estado') || "Activo";
        }
        document.getElementById("tituloModalUsuario").innerText = "Editar Usuario";
    } else {
        document.getElementById("u_usuario").value = "";
        document.getElementById("u_clave").value = "";
        document.getElementById("u_nombre").value = "";
        document.getElementById("u_rol").value = "Operativo";
        document.getElementById("u_estado").value = "Activo";
        document.getElementById("tituloModalUsuario").innerText = "Nuevo Usuario";
    }
    document.getElementById("modalGestionUsuario").style.display = "block";
}

function GuardarUsuario() {
    let uUser = document.getElementById("u_usuario").value;
    let uPass = document.getElementById("u_clave").value;
    let uNom = document.getElementById("u_nombre").value;
    let uRol = document.getElementById("u_rol").value;
    let uEst = document.getElementById("u_estado").value;

    if (!uUser || !uPass || !uNom) {
        showToast("Complete los campos obligatorios del usuario", "error");
        return;
    }

    let ind = ventanaUsuario.ind;
    showLoader(true, ind !== -1 ? "Actualizando usuario..." : "Creando usuario...");

    let vector = [ind, uUser, uPass, uNom, uRol, uEst];
    let datos = { accion: GUARDAR_USUARIO, pos: ind, vector: vector };

    fetch(appFollowApp, { method: 'POST', body: JSON.stringify(datos) })
        .then(res => res.text())
        .then(text => {
            showLoader(false);
            try {
                let info = JSON.parse(text);
                if (info.status === "OK") {
                    usuarios = Array.isArray(info.matriz) ? info.matriz : [];
                    document.getElementById("modalGestionUsuario").style.display = "none";
                    showToast("Usuario guardado con éxito", "success");
                    ListarUsuarios();
                } else {
                    showToast("Error al guardar usuario", "error");
                }
            } catch (e) {
                showToast("Respuesta del servidor no válida", "error");
            }
        })
        .catch(err => {
            showLoader(false);
            showToast("Error de conexión al servidor", "error");
        });
}

function RegistrosCargados(valor) {
    showLoader(false);
    try {
        let info = JSON.parse(valor);
        if (info.status === "OK") {
            contactos = Array.isArray(info.contactos) ? info.contactos : [];
            empresas = Array.isArray(info.empresas) ? info.empresas : [];
            seguimiento = Array.isArray(info.seguimiento) ? info.seguimiento : [];
            tareas = Array.isArray(info.tareas) ? info.tareas : [];
            datosContacto = Array.isArray(info.datosContacto) ? info.datosContacto : [];
            proveedores = Array.isArray(info.proveedores) ? info.proveedores : [];
            listasPrecios = Array.isArray(info.listasPrecios) ? info.listasPrecios : [];
            productosLista = Array.isArray(info.productosLista) ? info.productosLista : [];
            ordenesCompra = Array.isArray(info.ordenesCompra) ? info.ordenesCompra : [];
            detalleOrdenes = Array.isArray(info.detalleOrdenes) ? info.detalleOrdenes : [];
            usuarios = Array.isArray(info.usuarios) ? info.usuarios : [];

            ListarEmpresas();
            ListarContactos();
            ListarProveedores();
            ListarOrdenes();
            ListarUsuarios();
            ListarTiposDato();
            renderizarInterfaz();
            AbrirSeccion("inicio", "binicio");
        }
    } catch (e) {
        showToast("Error al cargar registros desde Google: " + e.message, "error");
    }
}

function CargarTodo() {
    showLoader(true, "Conectando con Google...");
    fetch(appFollowApp, {
        method: 'POST',
        body: JSON.stringify({ accion: CARGAR_INFO })
    })
    .then(res => res.text())
    .then(text => RegistrosCargados(text))
    .catch(err => {
        showLoader(false);
        showToast("Error de conexión al servidor: " + err, "error");
    });
}

function GuardarEmpresa(ind) {
    showLoader(true, ind !== -1 ? "Actualizando Empresa..." : "Registrando Empresa...");
    let vector = [
        ind,
        document.getElementById("e_nombre").value,
        document.getElementById("e_descripcion").value,
        document.getElementById("e_ciudad").value,
        document.getElementById("e_departamento").value,
        document.getElementById("e_pais").value,
        document.getElementById("e_direccion").value,
        document.getElementById("e_tipoID").value,
        document.getElementById("e_identificacion").value
    ];
    let datos = { accion: ESCRIBIR_REGISTRO, hoja: "Empresas", pos: ind, vector: vector };
    fetch(appFollowApp, { method: 'POST', body: JSON.stringify(datos) })
        .then(res => res.text())
        .then(text => RespuestaGuardarEmpresa(text));
}

function RespuestaGuardarEmpresa(valor) {
    showLoader(false);
    try {
        let info = JSON.parse(valor);
        if (info.status === "OK") {
            empresas = Array.isArray(info.matriz) ? info.matriz : [];
            ListarEmpresas();
            showToast("Empresa guardada correctamente", "success");
            EditarEmpresa(Number(info.ind));
        }
    } catch (e) {
        showToast("Error al guardar empresa: " + e.message, "error");
    }
}

function GuardarContacto(ind) {
    showLoader(true, ind !== -1 ? "Actualizando Contacto..." : "Registrando Contacto...");
    let esEmpresa = document.getElementById("c_esEmpresa").checked;
    let indEmpresa = esEmpresa ? -1 : document.getElementById("c_empresa").value;
    let vector = [
        ind,
        document.getElementById("c_nombre").value,
        document.getElementById("c_apellido").value,
        document.getElementById("c_cargo").value,
        indEmpresa
    ];
    let datos = { accion: ESCRIBE_CONTACTO, contacto: vector, pos: ind };
    fetch(appFollowApp, { method: 'POST', body: JSON.stringify(datos) })
        .then(res => res.text())
        .then(text => RespuestaGuardarContacto(text));
}

function RespuestaGuardarContacto(valor) {
    showLoader(false);
    try {
        let info = JSON.parse(valor);
        if (info.status === "OK") {
            empresas = Array.isArray(info.empresas) ? info.empresas : [];
            contactos = Array.isArray(info.contactos) ? info.contactos : [];
            ListarEmpresas();
            ListarContactos();
            showToast("Contacto guardado correctamente", "success");
            EditarContacto(Number(info.ind));
        }
    } catch (e) {
        showToast("Error al guardar contacto: " + e.message, "error");
    }
}

function GuardarProveedor(ind) {
    showLoader(true, ind !== -1 ? "Actualizando Proveedor..." : "Registrando Proveedor...");
    let vector = [
        ind,
        document.getElementById("p_nombre").value,
        document.getElementById("p_direccion").value,
        document.getElementById("p_personaContacto").value,
        document.getElementById("p_correo").value,
        document.getElementById("p_whatsApp").value,
        document.getElementById("p_cuentaPago").value,
        document.getElementById("p_banco").value,
        document.getElementById("p_swift").value,
        document.getElementById("p_direccionBanco").value
    ];
    let datos = { accion: ESCRIBIR_REGISTRO, hoja: "Proveedores", pos: ind, vector: vector };
    fetch(appFollowApp, { method: 'POST', body: JSON.stringify(datos) })
        .then(res => res.text())
        .then(text => RespuestaGuardarProveedor(text));
}

function RespuestaGuardarProveedor(valor) {
    showLoader(false);
    try {
        let info = JSON.parse(valor);
        if (info.status === "OK") {
            proveedores = Array.isArray(info.matriz) ? info.matriz : [];
            ListarProveedores();
            showToast("Proveedor guardado correctamente", "success");
            EditarProveedor(Number(info.ind));
        }
    } catch (e) {
        showToast("Error al guardar proveedor: " + e.message, "error");
    }
}

function AgregarDatoContacto() {
    showLoader(true, "Agregando Dato...");
    let vector = [-1, ventanaContacto.ind, document.getElementById("nuevoTipoDato").value, document.getElementById("nuevoDato").value];
    let datos = { accion: ESCRIBIR_REGISTRO, hoja: "DatosContacto", pos: -1, vector: vector };
    fetch(appFollowApp, { method: 'POST', body: JSON.stringify(datos) })
        .then(res => res.text())
        .then(text => {
            showLoader(false);
            let info = JSON.parse(text);
            if (info.status === "OK") {
                datosContacto = Array.isArray(info.matriz) ? info.matriz : [];
                LimpiaDatosContacto();
                ListarDatosContacto(ventanaContacto.ind);
            }
        });
}

function GuardarDatoContacto(ind) {
    showLoader(true, "Actualizando Dato...");
    let vector = [ind, ventanaContacto.ind, document.getElementById("editaTipoDato").value, document.getElementById("editaDato").value];
    let datos = { accion: ESCRIBIR_REGISTRO, hoja: "DatosContacto", pos: ind, vector: vector };
    fetch(appFollowApp, { method: 'POST', body: JSON.stringify(datos) })
        .then(res => res.text())
        .then(text => {
            showLoader(false);
            let info = JSON.parse(text);
            if (info.status === "OK") {
                datosContacto = Array.isArray(info.matriz) ? info.matriz : [];
                ListarDatosContacto(ventanaContacto.ind);
            }
        });
}

function GuardarSeguimiento(i) {
    showLoader(true, i === -1 ? "Guardando Registro..." : "Actualizando Registro...");
    let pos = i === -1 ? -1 : getVal(seguimiento[i], 'ind');
    let fecha = i === -1 ? document.getElementById("fechaRegistroSeguimiento").value : getVal(seguimiento[i], 'fecha');
    let reg = i === -1 ? document.getElementById("registroSeguimiento").value : document.getElementById("actualizacionSeguimiento").value;

    let vector = [pos, ventanaContacto.ind, fecha, reg];
    let datos = { accion: ESCRIBIR_REGISTRO, hoja: "Seguimiento", pos: pos, vector: vector };
    fetch(appFollowApp, { method: 'POST', body: JSON.stringify(datos) })
        .then(res => res.text())
        .then(text => {
            showLoader(false);
            let info = JSON.parse(text);
            if (info.status === "OK") {
                seguimiento = Array.isArray(info.matriz) ? info.matriz : [];
                LimpiaSeguimiento();
                ListarSeguimiento(ventanaContacto.ind);
            }
        });
}

function GuardarTarea(i) {
    let pos = -1;
    let f = "", d = "", e = "", p = "";

    if (i === -1) {
        f = document.getElementById("fechaTarea").value;
        d = document.getElementById("descripcionTarea").value;
        e = document.getElementById("estadoTarea").value;
        p = document.getElementById("prioridadTarea").value;
    } else {
        let t = tareas[i];
        pos = Number(getVal(t, 'ind', 'Ind'));
        f = document.getElementById(`e_fechaTarea_${pos}`).value;
        d = document.getElementById(`e_descripcionTarea_${pos}`).value;
        e = document.getElementById(`e_estadoTarea_${pos}`).value;
        p = document.getElementById(`e_prioridadTarea_${pos}`).value;
    }

    if (!d || !f) {
        showToast("Complete la descripción y la fecha de la tarea", "error");
        return;
    }

    showLoader(true, i === -1 ? "Guardando Tarea..." : "Actualizando Tarea...");
    let vector = [pos, Number(ventanaContacto.ind), f, d, e, Number(p)];
    let datos = { accion: ESCRIBIR_REGISTRO, hoja: "Tareas", pos: pos, vector: vector };

    fetch(appFollowApp, { method: 'POST', body: JSON.stringify(datos) })
        .then(res => res.text())
        .then(text => {
            showLoader(false);
            try {
                let info = JSON.parse(text);
                if (info.status === "OK") {
                    tareas = Array.isArray(info.matriz) ? info.matriz : [];
                    LimpiaTareas();
                    ListarTareas(ventanaContacto.ind);
                    renderizarInterfaz();
                    showToast(i === -1 ? "Tarea creada con éxito" : "Tarea actualizada con éxito", "success");
                } else {
                    showToast("Error al guardar tarea: " + (info.message || info.status), "error");
                }
            } catch (err) {
                showToast("Error al procesar respuesta del servidor", "error");
            }
        })
        .catch(err => {
            showLoader(false);
            showToast("Error de conexión al servidor", "error");
        });
}

function ActualizarTarea() {
    showLoader(true, "Actualizando Tarea...");
    let ind = ventanaInicio.ind;
    let t = Array.isArray(tareas) ? tareas.find(item => Number(getVal(item, 'ind')) === Number(ind)) : null;
    let indC = t ? getVal(t, 'indContacto') : -1;

    let vector = [
        ind,
        indC,
        document.getElementById("i_fechaTarea").value,
        document.getElementById("i_descripcion").value,
        document.getElementById("i_estadoTarea").value,
        document.getElementById("i_prioridadTarea").value
    ];
    let datos = { accion: ESCRIBIR_REGISTRO, hoja: "Tareas", pos: ind, vector: vector };
    fetch(appFollowApp, { method: 'POST', body: JSON.stringify(datos) })
        .then(res => res.text())
        .then(text => {
            showLoader(false);
            let info = JSON.parse(text);
            if (info.status === "OK") {
                tareas = Array.isArray(info.matriz) ? info.matriz : [];
                renderizarInterfaz();
                document.getElementById("modalInicio").style.display = "none";
            }
        });
}

function MostrarVersiones() {
    let htmlVer = document.body ? (document.body.getAttribute("data-html-version") || "2.5.0") : "2.5.0";
    let textoVersion = "HTML: v" + htmlVer + " | JS: v" + JS_VERSION;
    let footerEl = document.getElementById("footerVersionInfo");
    let loginEl = document.getElementById("loginVersionInfo");
    if (footerEl) footerEl.innerText = textoVersion;
    if (loginEl) loginEl.innerText = textoVersion;
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", MostrarVersiones);
} else {
    MostrarVersiones();
}

function AlInicio() {
    MostrarVersiones();
    let saved = sessionStorage.getItem("followapp_session");
    if (saved) {
        try {
            usuarioSesion = JSON.parse(saved);
        } catch(e) { usuarioSesion = null; }
    }

    if (usuarioSesion) {
        AplicarSesion();
        CargarTodo();
    } else {
        document.getElementById("modalLogin").style.display = "flex";
        document.getElementById("badgeUsuario").style.display = "none";
    }
}

window.onload = AlInicio;
