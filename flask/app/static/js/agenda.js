(function () {
    "use strict";

    const API_URL = "/api/agenda/compromissos";
    const DOCS_API_URL = "/api/agenda/documentacao";
    const DOCTORS_API_URL = "/api/agenda/medicos";
    const MINUTES_API_URL = "/api/agenda/atas";
    const EMAIL_SETTINGS_API_URL = "/api/configuracoes/avisos-documentacao";
    const EVALUATIONS_API_URL = "/api/avaliacoes";
    const NEXT_VISITS_API_URL = "/api/agenda/proximas-visitas";
    // series do grafico de status do dashboard — ordem categorica fixa (nunca reordenar
    // por filtro), cores definidas como variaveis CSS para acompanhar o tema claro/escuro
    const DASHBOARD_STATUS_SERIES = [
        { key: "adesao", label: "Adesão", color: "var(--viz-cat-1)" },
        { key: "naoAdesao", label: "Não adesão", color: "var(--viz-cat-2)" },
        { key: "naoPosicionaram", label: "Não se posicionaram", color: "var(--viz-cat-3)" },
        { key: "semVisita", label: "Sem visita", color: "var(--viz-cat-4)" },
        { key: "visitaSemDocumento", label: "Visita sem documento", color: "var(--viz-cat-5)" },
        { key: "atendimentoCentroMedico", label: "Atendimento Centro médico/EVB", color: "var(--viz-cat-6)" },
    ];
    // series do grafico de estrelas — escala divergente centrada entre 02 e 03 estrelas
    const DASHBOARD_STARS_NEGATIVE_SERIES = [
        { key: "estrelas2", label: "02 estrelas", color: "var(--viz-star-2)" },
        { key: "estrelas1", label: "01 estrela", color: "var(--viz-star-1)" },
        { key: "estrelas0", label: "00 estrelas", color: "var(--viz-star-0)" },
    ];
    const DASHBOARD_STARS_POSITIVE_SERIES = [
        { key: "estrelas3", label: "03 estrelas", color: "var(--viz-star-3)" },
        { key: "estrelas4", label: "04 estrelas", color: "var(--viz-star-4)" },
        { key: "estrelas5", label: "05 estrelas", color: "var(--viz-star-5)" },
    ];
    const THEME_KEY = "theme";
    const DOW = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
    const WEEKDAY_FULL = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
    const STATUS_LABELS = {
        agendado: "Agendado",
        andamento: "Em andamento",
        cancelado: "Cancelado",
        concluido: "Concluído",
    };
    const DOCTOR_TYPE_LABELS = {
        credenciado: "Méd. credenciado",
        cooperado: "Méd. cooperado",
        laboratorio: "Laboratório",
        hospital: "Hospital",
        diagnostico: "Diagnóstico",
    };

    let state = {
        compromissos: [],
        responsaveisDisponiveis: [],
        calendarCursor: new Date(),
        selectedDate: toISODate(new Date()),
        deletingId: null,
        activeView: "agenda",
        documentacao: null,
        docsLoading: false,
        docsAlterados: new Map(),
        docsSalvando: new Set(),
        docsSaveTimers: new Map(),
        docsErros: new Set(),
        docsPage: 1,
        docsPageSize: 20,
        statusEditingId: null,
        disaccreditDoctor: null,
        atas: [],
        atasAnos: [],
        atasCarregadas: false,
        atasLoading: false,
        emailNotificationsEnabled: null,
        emailNotificationsLoading: false,
        avaliacoes: [],
        avaliacoesCarregadas: false,
        avaliacoesLoading: false,
        avaliacoesPagina: 1,
        avaliacoesTotalPaginas: 1,
        avaliacoesPorPagina: 20,
        avaliacaoSelecionada: null,
        termoAdesao: null,
        checklistsAvaliacao: [],
        checklistExpandedId: null,
        feedbackChecklistId: null,
        dashboardCarregado: false,
        dashboardLoading: false,
        dashboardDetalhesRegistros: [],
        dashboardDetalhesLoading: false,
        dashboardDetalhesPagina: 1,
        dashboardDetalhesTotalPaginas: 1,
        dashboardDetalhesPorPagina: 20,
        dashboardDetalhesAno: null,
        atasPagina: 1,
        atasTotalPaginas: 1,
        atasPorPagina: 20,
        atasTotalGeral: 0,
        proximasVisitas: [],
        proximasVisitasCarregadas: false,
        proximasVisitasLoading: false,
        proximasVisitasPagina: 1,
        proximasVisitasTotalPaginas: 1,
        proximasVisitasPorPagina: 20,
        checklistConfigCategoriasCarregadas: false,
        checklistConfigLoading: false,
        checklistConfigSaving: false,
        checklistConfig: null,
        checklistConfigSecoes: [],
    };

    const el = {
        agendaTabs: document.querySelectorAll(".agenda-tab"),
        agendaView: document.getElementById("agendaView"),
        documentacaoView: document.getElementById("documentacaoView"),
        atasView: document.getElementById("atasView"),
        minutesOverlay: document.getElementById("minutesOverlay"),
        minutesForm: document.getElementById("minutesForm"),
        minutesFile: document.getElementById("minutesFile"),
        minutesFileName: document.getElementById("minutesFileName"),
        cancelMinutesBtn: document.getElementById("cancelMinutesBtn"),
        secondaryCancelMinutesBtn: document.getElementById("secondaryCancelMinutesBtn"),
        minutesTotal: document.getElementById("minutesTotal"),
        minutesLastUpdate: document.getElementById("minutesLastUpdate"),
        minutesSearch: document.getElementById("minutesSearch"),
        minutesYearFilter: document.getElementById("minutesYearFilter"),
        minutesTypeFilter: document.getElementById("minutesTypeFilter"),
        minutesOrder: document.getElementById("minutesOrder"),
        minutesList: document.getElementById("minutesList"),
        minutesPagination: document.getElementById("minutesPagination"),
        minutesPrevPage: document.getElementById("minutesPrevPage"),
        minutesNextPage: document.getElementById("minutesNextPage"),
        minutesPageInfo: document.getElementById("minutesPageInfo"),
        minutesFormError: document.getElementById("minutesFormError"),
        themeToggle: document.getElementById("themeToggle"),
        themeIconSun: document.getElementById("iconSun"),
        themeIconMoon: document.getElementById("iconMoon"),
        themeLabel: document.getElementById("themeLabel"),
        exportMonthPdfBtn: document.getElementById("exportMonthPdfBtn"),
        newApptBtn: document.getElementById("newApptBtn"),
        calMonthLabel: document.getElementById("calMonthLabel"),
        calGrid: document.getElementById("calGrid"),
        prevMonth: document.getElementById("prevMonth"),
        nextMonth: document.getElementById("nextMonth"),
        myPicker: document.getElementById("myPicker"),
        myYearLabel: document.getElementById("myYearLabel"),
        myGrid: document.getElementById("myGrid"),
        myPrevYear: document.getElementById("myPrevYear"),
        myNextYear: document.getElementById("myNextYear"),
        filterResponsavel: document.getElementById("filterResponsavel"),
        filterStatus: document.getElementById("filterStatus"),
        selectedDateTitle: document.getElementById("selectedDateTitle"),
        selectedDateSub: document.getElementById("selectedDateSub"),
        daySummary: document.getElementById("daySummary"),
        apptList: document.getElementById("apptList"),
        searchInput: document.getElementById("searchInput"),
        feedback: document.getElementById("feedbackMessage"),
        modalOverlay: document.getElementById("modalOverlay"),
        modalTitle: document.getElementById("modalTitle"),
        apptForm: document.getElementById("apptForm"),
        apptFormError: document.getElementById("apptFormError"),
        apptId: document.getElementById("apptId"),
        fTitulo: document.getElementById("fTitulo"),
        fData: document.getElementById("fData"),
        fHoraInicio: document.getElementById("fHoraInicio"),
        fHoraFim: document.getElementById("fHoraFim"),
        fResponsavel: document.getElementById("fResponsavel"),
        fLocal: document.getElementById("fLocal"),
        fStatus: document.getElementById("fStatus"),
        fDescricao: document.getElementById("fDescricao"),
        respList: document.getElementById("respList"),
        cancelModalBtn: document.getElementById("cancelModalBtn"),
        secondaryCancelModalBtn: document.getElementById("secondaryCancelModalBtn"),
        confirmOverlay: document.getElementById("confirmOverlay"),
        cancelDeleteBtn: document.getElementById("cancelDeleteBtn"),
        confirmDeleteBtn: document.getElementById("confirmDeleteBtn"),
        statusOverlay: document.getElementById("statusOverlay"),
        cancelStatusBtn: document.getElementById("cancelStatusBtn"),
        doctorOverlay: document.getElementById("doctorOverlay"),
        doctorForm: document.getElementById("doctorForm"),
        doctorName: document.getElementById("doctorName"),
        doctorType: document.getElementById("doctorType"),
        doctorEmail: document.getElementById("doctorEmail"),
        doctorFormError: document.getElementById("doctorFormError"),
        cancelDoctorBtn: document.getElementById("cancelDoctorBtn"),
        secondaryCancelDoctorBtn: document.getElementById("secondaryCancelDoctorBtn"),
        newDocsBtn: document.getElementById("newDocsBtn"),
        docsEmailGlobalControl: document.getElementById("docsEmailGlobalControl"),
        docsEmailGlobalStatus: document.getElementById("docsEmailGlobalStatus"),
        docsEmailGlobalButton: document.getElementById("docsEmailGlobalButton"),
        docsDirtyCount: document.getElementById("docsDirtyCount"),
        docsPercentText: document.getElementById("docsPercentText"),
        docsSummary: document.getElementById("docsSummary"),
        docsExpiryAlert: document.getElementById("docsExpiryAlert"),
        docsCategoryFilter: document.getElementById("docsCategoryFilter"),
        docsStatusFilter: document.getElementById("docsStatusFilter"),
        docsSearchInput: document.getElementById("docsSearchInput"),
        docsResultCount: document.getElementById("docsResultCount"),
        docsDoctorsList: document.getElementById("docsDoctorsList"),
        docsPagination: document.getElementById("docsPagination"),
        docsPrevPage: document.getElementById("docsPrevPage"),
        docsNextPage: document.getElementById("docsNextPage"),
        docsPageInfo: document.getElementById("docsPageInfo"),
        disaccreditOverlay: document.getElementById("disaccreditOverlay"),
        disaccreditForm: document.getElementById("disaccreditForm"),
        disaccreditDoctorName: document.getElementById("disaccreditDoctorName"),
        disaccreditReason: document.getElementById("disaccreditReason"),
        disaccreditFile: document.getElementById("disaccreditFile"),
        disaccreditFormError: document.getElementById("disaccreditFormError"),
        cancelDisaccreditBtn: document.getElementById("cancelDisaccreditBtn"),
        secondaryCancelDisaccreditBtn: document.getElementById("secondaryCancelDisaccreditBtn"),
        evaluationNewTrigger: document.getElementById("evaluationNewTrigger"),
        evaluationNewOverlay: document.querySelector(".evaluation-new-overlay"),
        evaluationModalCloseButtons: document.querySelectorAll("[data-evaluation-modal-close]"),
        evaluationProcessItems: document.getElementById("evaluationProcessItems"),
        evaluationFilterSearch: document.getElementById("evaluationFilterSearch"),
        evaluationFilterStage: document.getElementById("evaluationFilterStage"),
        evaluationFilterCategory: document.getElementById("evaluationFilterCategory"),
        evaluationAreaDashboard: document.getElementById("evaluationAreaDashboard"),
        evaluationDashboardYear: document.getElementById("evaluationDashboardYear"),
        evaluationDashboardTableBody: document.getElementById("evaluationDashboardTableBody"),
        evaluationDashboardTableFoot: document.getElementById("evaluationDashboardTableFoot"),
        evaluationDashboardAdhesionAvg: document.getElementById("evaluationDashboardAdhesionAvg"),
        evaluationDashboardExport: document.getElementById("evaluationDashboardExport"),
        evaluationChartStatus: document.getElementById("evaluationChartStatus"),
        evaluationChartStatusLegend: document.getElementById("evaluationChartStatusLegend"),
        evaluationChartStars: document.getElementById("evaluationChartStars"),
        evaluationChartStarsLegend: document.getElementById("evaluationChartStarsLegend"),
        evaluationDashboardDetailsBody: document.getElementById("evaluationDashboardDetailsBody"),
        evaluationDashboardSearch: document.getElementById("evaluationDashboardSearch"),
        evaluationDashboardDetailsPagination: document.getElementById("evaluationDashboardDetailsPagination"),
        evaluationDashboardDetailsPrevPage: document.getElementById("evaluationDashboardDetailsPrevPage"),
        evaluationDashboardDetailsNextPage: document.getElementById("evaluationDashboardDetailsNextPage"),
        evaluationDashboardDetailsPageInfo: document.getElementById("evaluationDashboardDetailsPageInfo"),
        evaluationProcessPagination: document.getElementById("evaluationProcessPagination"),
        evaluationProcessPrevPage: document.getElementById("evaluationProcessPrevPage"),
        evaluationProcessNextPage: document.getElementById("evaluationProcessNextPage"),
        evaluationProcessPageInfo: document.getElementById("evaluationProcessPageInfo"),
        evaluationProcessList: document.getElementById("evaluationProcessList"),
        evaluationProcessDetail: document.getElementById("evaluationProcessDetail"),
        evaluationProviderSelect: document.getElementById("evaluationProviderSelect"),
        evaluationNewYear: document.getElementById("evaluationNewYear"),
        evaluationStartButton: document.getElementById("evaluationStartButton"),
        evaluationNewError: document.getElementById("evaluationNewError"),
        evaluationSelectedAvatar: document.getElementById("evaluationSelectedAvatar"),
        evaluationSelectedName: document.getElementById("evaluationSelectedName"),
        evaluationSelectedSubtitle: document.getElementById("evaluationSelectedSubtitle"),
        evaluationSelectedStage: document.getElementById("evaluationSelectedStage"),
        evaluationStepTerm: document.getElementById("evaluationStepTerm"),
        evaluationStepChecklist: document.getElementById("evaluationStepChecklist"),
        evaluationStepFeedback: document.getElementById("evaluationStepFeedback"),
        evaluationTermStatus: document.getElementById("evaluationTermStatus"),
        evaluationTermFile: document.getElementById("evaluationTermFile"),
        evaluationTermFileName: document.getElementById("evaluationTermFileName"),
        evaluationTermDownload: document.getElementById("evaluationTermDownload"),
        evaluationFeedbackDocuments: document.getElementById("evaluationFeedbackDocuments"),
        evaluationFeedbackReportDownload: document.getElementById("evaluationFeedbackReportDownload"),
        evaluationFeedbackCertificateDownload: document.getElementById("evaluationFeedbackCertificateDownload"),
        evaluationFeedbackSendEmailButton: document.getElementById("evaluationFeedbackSendEmailButton"),
        evaluationTermMessage: document.getElementById("evaluationTermMessage"),
        evaluationTermSaveButton: document.getElementById("evaluationTermSaveButton"),
        evaluationTermUploadHint: document.getElementById("evaluationTermUploadHint"),
        evaluationTermPositions: document.querySelectorAll('[name="evaluationTermPosition"]'),
        evaluationChecklistAddButton: document.getElementById("evaluationChecklistAddButton"),
        evaluationChecklistsMessage: document.getElementById("evaluationChecklistsMessage"),
        evaluationChecklistsList: document.getElementById("evaluationChecklistsList"),
        evaluationFeedbackStatus: document.getElementById("evaluationFeedbackStatus"),
        evaluationFeedbackChecklistSelect: document.getElementById("evaluationFeedbackChecklistSelect"),
        evaluationFeedbackContent: document.getElementById("evaluationFeedbackContent"),
        evaluationFeedbackMessage: document.getElementById("evaluationFeedbackMessage"),
        evaluationFeedbackSaveButton: document.getElementById("evaluationFeedbackSaveButton"),
        evaluationFeedbackCompleteButton: document.getElementById("evaluationFeedbackCompleteButton"),
        evaluationFeedbackFinalize: document.getElementById("evaluationFeedbackFinalize"),
        evaluationFinalizeButton: document.getElementById("evaluationFinalizeButton"),
        evaluationAreaChecklistConfig: document.getElementById("evaluationAreaChecklistConfig"),
        checklistConfigCategory: document.getElementById("checklistConfigCategory"),
        checklistConfigYear: document.getElementById("checklistConfigYear"),
        checklistConfigMessage: document.getElementById("checklistConfigMessage"),
        checklistConfigStatus: document.getElementById("checklistConfigStatus"),
        checklistConfigCopyBanner: document.getElementById("checklistConfigCopyBanner"),
        checklistConfigCopySuffix: document.getElementById("checklistConfigCopySuffix"),
        checklistConfigCopyButton: document.getElementById("checklistConfigCopyButton"),
        checklistConfigCopyYearLabel: document.getElementById("checklistConfigCopyYearLabel"),
        checklistConfigStartBlankButton: document.getElementById("checklistConfigStartBlankButton"),
        checklistConfigSections: document.getElementById("checklistConfigSections"),
        checklistConfigAddSection: document.getElementById("checklistConfigAddSection"),
        checklistConfigSaveButton: document.getElementById("checklistConfigSaveButton"),
        checklistConfigPublishButton: document.getElementById("checklistConfigPublishButton"),
        nextVisitsSearchInput: document.getElementById("nextVisitsSearchInput"),
        nextVisitsResultCount: document.getElementById("nextVisitsResultCount"),
        nextVisitsList: document.getElementById("nextVisitsList"),
        nextVisitsPagination: document.getElementById("nextVisitsPagination"),
        nextVisitsPrevPage: document.getElementById("nextVisitsPrevPage"),
        nextVisitsNextPage: document.getElementById("nextVisitsNextPage"),
        nextVisitsPageInfo: document.getElementById("nextVisitsPageInfo"),
    };

    function toISODate(date) {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    }

    function adicionarDiasDataISO(valor, dias) {
        const [ano, mes, dia] = (valor || "").split("-").map(Number);
        if (!ano || !mes || !dia) return "";
        const data = new Date(Date.UTC(ano, mes - 1, dia));
        data.setUTCDate(data.getUTCDate() + dias);
        return data.toISOString().slice(0, 10);
    }

    function parseISODate(value) {
        const [year, month, day] = value.split("-").map(Number);
        return new Date(year, month - 1, day);
    }

    // Evita o problema de "YYYY-MM-DD" ser lido como meia-noite UTC e cair um dia
    // antes ao exibir em fusos negativos (como o do Brasil). Datas com horário
    // (ex.: criado_em) continuam usando o parsing padrão do JavaScript.
    function parseDisplayDate(value) {
        if (!value) return null;
        if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return parseISODate(value);
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? null : date;
    }

    function escapeHtml(value) {
        const div = document.createElement("div");
        div.textContent = value == null ? "" : String(value);
        return div.innerHTML;
    }

    // atrasa a execucao de fn ate o usuario parar de digitar — usado nos campos
    // de busca que agora disparam uma nova consulta ao servidor (paginacao no servidor)
    function debounce(fn, wait = 350) {
        let timer = null;
        return (...args) => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => fn(...args), wait);
        };
    }

    // monta a querystring a partir de um objeto, ignorando valores vazios/nulos
    function buildQueryString(params) {
        const query = new URLSearchParams();
        Object.entries(params || {}).forEach(([chave, valor]) => {
            if (valor === null || valor === undefined || valor === "") return;
            query.set(chave, valor);
        });
        const texto = query.toString();
        return texto ? `?${texto}` : "";
    }

    // atualiza uma barra de paginacao generica (anterior/proxima + "Página X de Y"),
    // usada pelas listas paginadas no servidor
    function renderPaginationBar(containerEl, infoEl, prevBtn, nextBtn, pagina, totalPaginas, totalRegistros) {
        if (!containerEl) return;
        const paginas = Math.max(1, Number(totalPaginas) || 1);
        const atual = Math.min(Math.max(Number(pagina) || 1, 1), paginas);
        if (infoEl) infoEl.textContent = `Página ${atual} de ${paginas}`;
        if (prevBtn) prevBtn.disabled = atual <= 1;
        if (nextBtn) nextBtn.disabled = atual >= paginas;
        containerEl.classList.toggle("hidden", !totalRegistros);
    }

    function showFeedback(message, type = "success") {
        el.feedback.textContent = message;
        el.feedback.className = `feedback ${type}`;
        window.clearTimeout(showFeedback.timer);
        showFeedback.timer = window.setTimeout(() => {
            el.feedback.className = "feedback hidden";
        }, 4200);
    }

    function limparErroCompromisso() {
        el.apptFormError.textContent = "";
        el.apptFormError.classList.add("hidden");
    }

    function mostrarErroCompromisso(message) {
        el.apptFormError.textContent = message;
        el.apptFormError.classList.remove("hidden");
    }

    function switchView(view) {
        state.activeView = view;
        el.agendaTabs.forEach((tab) => {
            tab.classList.toggle("active", tab.dataset.view === view);
        });
        el.agendaView.classList.toggle("active", view === "agenda");
        el.documentacaoView.classList.toggle("active", view === "documentacao");
        el.atasView.classList.toggle("active", view === "atas");

        if (view === "documentacao" && !state.documentacao && !state.docsLoading) {
            carregarDocumentacao();
        }
        if (view === "documentacao" && state.emailNotificationsEnabled === null && !state.emailNotificationsLoading) {
            carregarEstadoAvisosGlobais();
        }
        if (view === "atas" && !state.atasCarregadas && !state.atasLoading) {
            carregarAtas();
        }
        if (view === "avaliacao" && !state.avaliacoesCarregadas && !state.avaliacoesLoading) {
            carregarAvaliacoes();
        }
        if (view === "avaliacao") {
            popularAnoDashboard();
            if (el.evaluationAreaDashboard?.checked) carregarDashboardAvaliacoes();
        }
        if (view === "proximas-visitas" && !state.proximasVisitasCarregadas && !state.proximasVisitasLoading) {
            carregarProximasVisitas();
        }
    }

    function definirModoModalAta(editando) {
        el.minutesOverlay.querySelector(".modal-head h2").textContent = editando ? "Editar ata" : "Adicionar nova ata";
        el.minutesForm.querySelector('button[type="submit"]').textContent = editando ? "Salvar alterações" : "Adicionar ata";
        el.minutesFile.required = !editando;
    }

    function abrirFormularioAta() {
        state.atasEditandoId = null;
        el.minutesForm.reset();
        el.minutesFileName.textContent = "PDF, DOC ou DOCX";
        definirModoModalAta(false);
        el.minutesOverlay.classList.add("open");
        window.setTimeout(() => document.getElementById("minutesNumber")?.focus(), 50);
    }

    function abrirEdicaoAta(id) {
        const ata = state.atas.find((item) => item.id === id);
        if (!ata) return;
        state.atasEditandoId = id;
        el.minutesForm.reset();
        document.getElementById("minutesNumber").value = ata.numero || "";
        document.getElementById("minutesDate").value = ata.data || "";
        document.getElementById("minutesType").value = ata.tipo || "";
        document.getElementById("minutesAgenda").value = ata.pauta || "";
        document.getElementById("minutesParticipants").value = ata.participantes || "";
        el.minutesFileName.textContent = ata.arquivo?.nome
            ? `Atual: ${ata.arquivo.nome} (selecione outro só para substituir)`
            : "PDF, DOC ou DOCX";
        definirModoModalAta(true);
        el.minutesOverlay.classList.add("open");
    }

    function fecharFormularioAta() {
        state.atasEditandoId = null;
        el.minutesOverlay.classList.remove("open");
        el.minutesFormError.textContent = "";
        el.minutesFormError.classList.add("hidden");
    }

    function filtrarAtas() {
        state.atasPagina = 1;
        carregarAtas(true);
    }

    function normalizarBuscaAta(valor) {
        return String(valor || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase();
    }

    async function carregarAtas(force = false) {
        if (state.atasLoading) return;
        if (state.atasCarregadas && !force) {
            renderAtas();
            return;
        }
        state.atasLoading = true;
        el.minutesList.innerHTML = '<div class="minutes-empty"><p>Carregando atas...</p></div>';
        try {
            const query = buildQueryString({
                pagina: state.atasPagina,
                porPagina: state.atasPorPagina,
                busca: el.minutesSearch.value.trim(),
                ano: el.minutesYearFilter.value,
                tipo: el.minutesTypeFilter.value,
                ordem: el.minutesOrder.value,
            });
            const dados = await requestJson(`${MINUTES_API_URL}${query}`);
            state.atas = dados.registros || [];
            state.atasAnos = dados.anos || [];
            state.atasTotalGeral = dados.totalGeral || 0;
            state.atasPagina = dados.pagina || 1;
            state.atasTotalPaginas = dados.totalPaginas || 1;
            state.atasCarregadas = true;
            el.minutesTotal.textContent = String(dados.totalGeral || 0);
            el.minutesLastUpdate.textContent = dados.ultimaAtualizacao || "Nenhuma";
            atualizarFiltroAnosAtas();
            renderAtas();
        } catch (error) {
            el.minutesList.innerHTML = `<div class="minutes-empty"><h3>Não foi possível carregar as atas</h3><p>${escapeHtml(error.message)}</p></div>`;
        } finally {
            state.atasLoading = false;
        }
    }

    function atualizarFiltroAnosAtas() {
        const atual = el.minutesYearFilter.value;
        el.minutesYearFilter.innerHTML = '<option value="">Todos os anos</option>' +
            state.atasAnos.map((ano) => `<option value="${ano}">${ano}</option>`).join("");
        if (state.atasAnos.map(String).includes(atual)) el.minutesYearFilter.value = atual;
    }

    function renderAtas() {
        const atas = state.atas;
        renderPaginationBar(
            el.minutesPagination,
            el.minutesPageInfo,
            el.minutesPrevPage,
            el.minutesNextPage,
            state.atasPagina,
            state.atasTotalPaginas,
            atas.length,
        );
        if (!atas.length) {
            const temAtas = state.atasTotalGeral > 0;
            el.minutesList.innerHTML = `
                <div class="minutes-empty">
                    <span class="minutes-empty-icon">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M6 3h9l3 3v15H6V3Zm8 0v4h4M9 12h6M9 16h4"/>
                        </svg>
                    </span>
                    <h3>${temAtas ? "Nenhuma ata encontrada" : "Nenhuma ata anexada"}</h3>
                    <p>${temAtas ? "Ajuste os filtros para encontrar outros registros." : "Quando as atas forem adicionadas, elas aparecerão organizadas neste espaço."}</p>
                    ${temAtas ? "" : '<button class="btn" data-action="open-minutes-form" type="button">Anexar primeira ata</button>'}
                </div>`;
        } else {
            el.minutesList.innerHTML = atas.map((ata) => `
                <article class="minutes-card" data-id="${ata.id}">
                    <div class="minutes-card-icon">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M6 3h9l3 3v15H6V3Zm8 0v4h4M9 12h6M9 16h4"/>
                        </svg>
                    </div>
                    <div class="minutes-card-content">
                        <div class="minutes-card-top">
                            <span class="minutes-type-badge">${escapeHtml(ata.tipoTexto)}</span>
                            <time datetime="${escapeHtml(ata.data)}">${escapeHtml(ata.dataTexto)}</time>
                        </div>
                        <h3>Ata nº ${escapeHtml(ata.numero)}</h3>
                        <p class="minutes-card-agenda">${escapeHtml(ata.pauta)}</p>
                        <p class="minutes-card-participants"><strong>Participantes:</strong> ${escapeHtml(ata.participantes)}</p>
                        <span class="minutes-card-file">${escapeHtml(ata.arquivo?.nome || "")}</span>
                    </div>
                    <div class="minutes-card-actions">
                        <a class="btn" href="${escapeHtml(ata.arquivo?.url || "#")}">Baixar</a>
                        <button class="minutes-delete-btn" data-action="delete-minute" data-id="${ata.id}" type="button" aria-label="Apagar ata" title="Apagar ata">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l1 2h4v2H4V5h4l1-2Zm-2 6h10l-1 11H8L7 9Z"/></svg>
                        </button>
                        <button class="btn" data-action="edit-minute" data-id="${ata.id}" type="button">Editar</button>
                    </div>
                </article>
            `).join("");
        }

        el.minutesList.querySelectorAll('[data-action="open-minutes-form"]').forEach((button) => {
            button.addEventListener("click", abrirFormularioAta);
        });
        el.minutesList.querySelectorAll('[data-action="delete-minute"]').forEach((button) => {
            button.addEventListener("click", () => excluirAta(Number(button.dataset.id)));
        });
        el.minutesList.querySelectorAll('[data-action="edit-minute"]').forEach((button) => {
            button.addEventListener("click", () => abrirEdicaoAta(Number(button.dataset.id)));
        });
    }

    function filtrarProximasVisitas() {
        state.proximasVisitasPagina = 1;
        carregarProximasVisitas(true);
    }

    // busca a lista de proximas visitas (data ja calculada pelo servidor a
    // partir do ultimo feedback concluido de cada prestador) com busca e
    // paginacao no servidor
    async function carregarProximasVisitas(force = false) {
        if (state.proximasVisitasLoading) return;
        if (state.proximasVisitasCarregadas && !force) {
            renderProximasVisitas();
            return;
        }
        state.proximasVisitasLoading = true;
        el.nextVisitsList.innerHTML = `<div class="docs-empty">Carregando próximas visitas...</div>`;
        try {
            const query = buildQueryString({
                pagina: state.proximasVisitasPagina,
                porPagina: state.proximasVisitasPorPagina,
                busca: el.nextVisitsSearchInput.value.trim(),
            });
            const dados = await requestJson(`${NEXT_VISITS_API_URL}${query}`);
            state.proximasVisitas = dados.registros || [];
            state.proximasVisitasPagina = dados.pagina || 1;
            state.proximasVisitasTotalPaginas = dados.totalPaginas || 1;
            state.proximasVisitasTotal = dados.total || 0;
            state.proximasVisitasCarregadas = true;
            renderProximasVisitas();
        } catch (error) {
            el.nextVisitsList.innerHTML = `<div class="docs-empty">Não foi possível carregar as próximas visitas: ${escapeHtml(error.message)}</div>`;
        } finally {
            state.proximasVisitasLoading = false;
        }
    }

    function renderProximasVisitas() {
        const registros = state.proximasVisitas;
        const total = state.proximasVisitasTotal || 0;

        el.nextVisitsResultCount.textContent = `${total} prestador${total === 1 ? "" : "es"} com próxima visita prevista.`;
        renderPaginationBar(
            el.nextVisitsPagination,
            el.nextVisitsPageInfo,
            el.nextVisitsPrevPage,
            el.nextVisitsNextPage,
            state.proximasVisitasPagina,
            state.proximasVisitasTotalPaginas,
            total,
        );

        if (!registros.length) {
            el.nextVisitsList.innerHTML = `<div class="docs-empty">Nenhuma próxima visita encontrada. Prestadores só aparecem aqui depois do primeiro feedback concluído.</div>`;
            return;
        }

        el.nextVisitsList.innerHTML = registros.map((item) => {
            const dias = item.diasRestantes;
            const urgencia = dias === null || dias === undefined ? "normal" : dias < 0 ? "atrasada" : dias <= 30 ? "proxima" : "normal";
            const tempoTexto = dias === null || dias === undefined
                ? "--"
                : dias < 0
                    ? `Atrasada há ${Math.abs(dias)} dia${Math.abs(dias) === 1 ? "" : "s"}`
                    : dias === 0
                        ? "Vence hoje"
                        : `Em ${dias} dia${dias === 1 ? "" : "s"}`;

            return `
                <article class="next-visit-card">
                    <div class="next-visit-main">
                        <strong>${escapeHtml(item.prestadorNome)}</strong>
                        <span class="next-visit-category">${escapeHtml(item.categoria || "")}</span>
                    </div>
                    <div class="next-visit-meta">
                        <span class="next-visit-date">${escapeHtml(formatChecklistShortDate(item.proximaVisitaEm))}</span>
                        <span class="next-visit-badge ${urgencia}">${tempoTexto}</span>
                    </div>
                </article>
            `;
        }).join("");
    }

    async function salvarAta(event) {
        event.preventDefault();
        el.minutesFormError.textContent = "";
        el.minutesFormError.classList.add("hidden");

        const editandoId = state.atasEditandoId;
        const submit = el.minutesForm.querySelector('button[type="submit"]');
        const formData = new FormData();
        formData.append("numero", document.getElementById("minutesNumber").value.trim());
        formData.append("data", document.getElementById("minutesDate").value);
        formData.append("tipo", document.getElementById("minutesType").value);
        formData.append("pauta", document.getElementById("minutesAgenda").value.trim());
        formData.append("participantes", document.getElementById("minutesParticipants").value.trim());

        const arquivo = el.minutesFile.files[0];
        if (arquivo) formData.append("arquivo", arquivo);

        submit.disabled = true;
        submit.textContent = editandoId ? "Salvando..." : "Adicionando...";
        try {
            const url = editandoId ? `${MINUTES_API_URL}/${editandoId}` : MINUTES_API_URL;
            const response = await fetch(url, {
                method: editandoId ? "PUT" : "POST",
                headers: { Accept: "application/json" },
                body: formData,
            });
            const ata = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(ata.erro || (editandoId
                    ? "Não foi possível atualizar a ata."
                    : "Não foi possível adicionar a ata."));
            }

            el.minutesForm.reset();
            el.minutesFileName.textContent = "PDF, DOC ou DOCX";
            fecharFormularioAta();
            if (!editandoId) state.atasPagina = 1;
            await carregarAtas(true);
            showFeedback(editandoId ? "Ata atualizada com sucesso." : "Ata adicionada com sucesso.");
        } catch (error) {
            el.minutesFormError.textContent = error.message;
            el.minutesFormError.classList.remove("hidden");
        } finally {
            submit.disabled = false;
            submit.textContent = state.atasEditandoId ? "Salvar alterações" : "Adicionar ata";
        }
    }

    async function excluirAta(id) {
        if (!window.confirm("Deseja apagar esta ata e o arquivo anexado?")) return;
        try {
            await requestJson(`${MINUTES_API_URL}/${id}`, { method: "DELETE" });
            await carregarAtas(true);
            showFeedback("Ata apagada com sucesso.");
        } catch (error) {
            showFeedback(error.message, "error");
        }
    }

    function atualizarControleTema(theme) {
        const usarModoClaro = theme === "dark";
        el.themeIconSun.hidden = !usarModoClaro;
        el.themeIconMoon.hidden = usarModoClaro;
        el.themeLabel.textContent = usarModoClaro ? "Modo claro" : "Modo escuro";
        el.themeToggle.setAttribute("aria-label", usarModoClaro
            ? "Alternar para o modo claro"
            : "Alternar para o modo escuro");
        el.themeToggle.title = usarModoClaro ? "Modo claro" : "Modo escuro";
    }

    function initTheme() {
        const saved = localStorage.getItem(THEME_KEY) || "dark";
        document.documentElement.setAttribute("data-theme", saved);
        atualizarControleTema(saved);
    }

    function toggleTheme() {
        const current = document.documentElement.getAttribute("data-theme") || "dark";
        const next = current === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem(THEME_KEY, next);
        atualizarControleTema(next);
    }

    async function requestJson(url, options = {}) {
        const response = await fetch(url, {
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
            },
            ...options,
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.erro || data.error || "Não foi possível concluir a ação.");
        }

        return data;
    }

    const EVALUATION_STAGE_LABELS = {
        termo_adesao: "Termo de adesão",
        checklist: "Checklist",
        feedback: "Feedback",
        concluida: "Concluída",
        concluido: "Concluída",
    };

    // etapa_atual não é atualizada na recusa, na falta de posicionamento nem na conclusão,
    // então o status manda nesses casos
    function evaluationStageLabel(item) {
        if (item.status === "recusada") return "Recusado";
        if (item.status === "sem_posicionamento") return "Sem posicionamento";
        if (item.status === "sem_visita") return "Sem visita";
        if (item.status === "atendimento_centro_medico") return "Atendimento Centro médico/EVB";
        if (item.status === "concluida" || item.status === "concluido") return "Concluída";
        return EVALUATION_STAGE_LABELS[item.etapaAtual] || item.etapaAtual;
    }

    function evaluationInitials(name) {
        return String(name || "")
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0].toUpperCase())
            .join("") || "--";
    }

    function evaluationProgress(item) {
        if (item.status === "recusada") return { percent: 100, text: "Processo encerrado" };
        if (item.status === "sem_posicionamento") return { percent: 100, text: "Encerrado (pode reabrir)" };
        if (item.status === "sem_visita") return { percent: 100, text: "Encerrado (pode reabrir)" };
        if (item.status === "atendimento_centro_medico") return { percent: 100, text: "Processo encerrado" };
        if (item.status === "concluida" || item.status === "concluido") return { percent: 100, text: "3 de 3 etapas" };
        if (item.etapaAtual === "feedback") return { percent: 100, text: "3 de 3 etapas" };
        if (item.etapaAtual === "checklist") return { percent: 66, text: "2 de 3 etapas" };
        return { percent: 33, text: "1 de 3 etapas" };
    }

    function formatEvaluationDate(value) {
        const date = parseDisplayDate(value);
        if (!date) return "Sem atualização";
        return new Intl.DateTimeFormat("pt-BR", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        }).format(date);
    }

    function formatChecklistShortDate(value) {
        const date = parseDisplayDate(value);
        if (!date) return "sem data";
        return new Intl.DateTimeFormat("pt-BR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
        }).format(date);
    }

    function setEvaluationMessage(element, message = "", type = "error") {
        if (!element) return;
        element.textContent = message;
        element.className = `evaluation-form-message ${type}`;
        element.classList.toggle("hidden", !message);
    }

    // Preenche o filtro de categoria com as categorias que possuem avaliação —
    // a lista vem do servidor (categoriasDisponiveis), independente da página/filtro
    // atual, para não "sumir" opções conforme o usuário navega pelas páginas
    function popularFiltroCategoriaAvaliacao(categorias) {
        if (!el.evaluationFilterCategory) return;
        const atual = el.evaluationFilterCategory.value;
        const lista = (categorias || []).slice().sort((a, b) => a.localeCompare(b, "pt-BR"));
        el.evaluationFilterCategory.innerHTML = '<option value="">Todas as categorias</option>'
            + lista.map((nome) => `<option value="${escapeHtml(nome)}"${nome === atual ? " selected" : ""}>${escapeHtml(nome)}</option>`).join("");
    }

    // "Concluída" agrupa concluida/concluido; as demais etapas usam o valor cru de etapaAtual
    function evaluationFilterStageValue(item) {
        if (item.status === "recusada") return "recusada";
        if (item.status === "sem_posicionamento") return "sem_posicionamento";
        if (item.status === "sem_visita") return "sem_visita";
        if (item.status === "atendimento_centro_medico") return "atendimento_centro_medico";
        if (item.status === "concluida" || item.status === "concluido") return "concluida";
        return item.etapaAtual;
    }

    // A busca/etapa/categoria e a paginação já são aplicadas no servidor —
    // state.avaliacoes contém exatamente os registros da página atual.
    function renderAvaliacoes() {
        if (!el.evaluationProcessItems) return;
        const visiveis = state.avaliacoes;
        renderPaginationBar(
            el.evaluationProcessPagination,
            el.evaluationProcessPageInfo,
            el.evaluationProcessPrevPage,
            el.evaluationProcessNextPage,
            state.avaliacoesPagina,
            state.avaliacoesTotalPaginas,
            visiveis.length,
        );
        if (!visiveis.length) {
            const semFiltro = !(el.evaluationFilterSearch?.value || el.evaluationFilterStage?.value || el.evaluationFilterCategory?.value);
            el.evaluationProcessItems.innerHTML = semFiltro
                ? '<div class="evaluation-list-message">Nenhuma avaliação iniciada. Clique em “Iniciar nova avaliação” para começar.</div>'
                : '<div class="evaluation-list-message">Nenhuma avaliação encontrada para os filtros atuais.</div>';
            return;
        }

        el.evaluationProcessItems.innerHTML = visiveis.map((item) => {
            // "sem_posicionamento"/"sem_visita" encerram o fluxo visualmente, mas continuam
            // editáveis a qualquer momento — por isso não entram no grupo de recusada/concluída
            const waiting = item.status === "sem_posicionamento" || item.status === "sem_visita";
            const terminal = item.status !== "em_andamento" && !waiting;
            const editable = item.status === "em_andamento" || waiting;
            const rejected = item.status === "recusada";
            const progress = evaluationProgress(item);
            return `
                <article class="evaluation-process-item${terminal ? " is-complete" : ""}${rejected ? " is-rejected" : ""}${waiting ? " is-waiting" : ""}">
                    <div class="evaluation-process-provider"><i>${escapeHtml(evaluationInitials(item.prestadorNome))}</i><span><strong>${escapeHtml(item.prestadorNome)}</strong><small>${escapeHtml(item.categoriaNome || "Sem categoria")} • ${escapeHtml(item.anoReferencia || "Sem ano")}</small></span></div>
                    <span class="evaluation-process-stage${rejected ? " is-rejected" : waiting ? "" : terminal ? " is-complete" : item.etapaAtual === "checklist" ? " is-progress" : ""}">${escapeHtml(evaluationStageLabel(item))}</span>
                    <div class="evaluation-process-progress"><span><i style="width: ${progress.percent}%"></i></span><small>${progress.text}</small></div>
                    <time>${escapeHtml(formatEvaluationDate(item.atualizadoEm || item.iniciadoEm))}</time>
                    <button class="btn evaluation-continue-button" type="button" data-evaluation-open="${Number(item.id)}">${editable ? "Continuar" : "Visualizar"}</button>
                </article>`;
        }).join("");
    }

    // Busca/etapa/categoria e paginação são aplicadas no servidor — força uma
    // nova consulta sempre que chamada (mudou filtro, mudou página, ou reload)
    async function carregarAvaliacoes(force = false) {
        if (state.avaliacoesLoading) return;
        if (state.avaliacoesCarregadas && !force) {
            renderAvaliacoes();
            return;
        }
        state.avaliacoesLoading = true;
        if (!state.avaliacoesCarregadas && el.evaluationProcessItems) {
            el.evaluationProcessItems.innerHTML = '<div class="evaluation-list-message">Carregando avaliações...</div>';
        }
        try {
            const query = buildQueryString({
                pagina: state.avaliacoesPagina,
                porPagina: state.avaliacoesPorPagina,
                busca: el.evaluationFilterSearch?.value?.trim(),
                etapa: el.evaluationFilterStage?.value,
                categoria: el.evaluationFilterCategory?.value,
            });
            const data = await requestJson(`${EVALUATIONS_API_URL}${query}`);
            state.avaliacoes = Array.isArray(data.registros) ? data.registros : [];
            state.avaliacoesPagina = data.pagina || 1;
            state.avaliacoesTotalPaginas = data.totalPaginas || 1;
            state.avaliacoesCarregadas = true;
            popularFiltroCategoriaAvaliacao(data.categoriasDisponiveis);
            renderAvaliacoes();
        } catch (error) {
            if (el.evaluationProcessItems) el.evaluationProcessItems.innerHTML = `<div class="evaluation-list-message is-error">${escapeHtml(error.message)}</div>`;
        } finally {
            state.avaliacoesLoading = false;
        }
    }

    // Preenche o seletor de ano do dashboard (ano atual + 1 até 4 anos atrás)
    function popularAnoDashboard() {
        if (!el.evaluationDashboardYear || el.evaluationDashboardYear.options.length) return;
        const anoAtual = new Date().getFullYear();
        const anos = [];
        for (let ano = anoAtual + 1; ano >= anoAtual - 4; ano -= 1) anos.push(ano);
        el.evaluationDashboardYear.innerHTML = anos
            .map((ano) => `<option value="${ano}"${ano === anoAtual ? " selected" : ""}>${ano}</option>`)
            .join("");
    }

    const CHECKLIST_CONFIG_API_URL = `${EVALUATIONS_API_URL}/checklist-config`;

    // Preenche o seletor de ano da configuração de checklist (ano atual + 2
    // até 3 anos atrás — cobre tanto configurar o próximo ano com antecedência
    // quanto revisar anos já encerrados)
    function popularAnoChecklistConfig() {
        if (!el.checklistConfigYear || el.checklistConfigYear.options.length) return;
        const anoAtual = new Date().getFullYear();
        const anos = [];
        for (let ano = anoAtual + 2; ano >= anoAtual - 3; ano -= 1) anos.push(ano);
        el.checklistConfigYear.innerHTML = anos
            .map((ano) => `<option value="${ano}"${ano === anoAtual ? " selected" : ""}>${ano}</option>`)
            .join("");
    }

    // Carrega a lista de categorias uma única vez e preenche o seletor
    async function carregarCategoriasChecklistConfig() {
        if (state.checklistConfigCategoriasCarregadas || !el.checklistConfigCategory) return;
        try {
            const data = await requestJson(`${CHECKLIST_CONFIG_API_URL}/categorias`);
            const categorias = Array.isArray(data.registros) ? data.registros : [];
            el.checklistConfigCategory.innerHTML = categorias
                .map((categoria) => `<option value="${Number(categoria.id)}">${escapeHtml(categoria.nome)}</option>`)
                .join("");
            state.checklistConfigCategoriasCarregadas = true;
        } catch (error) {
            setEvaluationMessage(el.checklistConfigMessage, error.message);
        }
    }

    // Remove os identificadores do servidor da estrutura, deixando só o que
    // é editável — o PUT não precisa (nem aceita) ids de volta
    function clonarEstruturaChecklistConfig(secoes) {
        return (secoes || []).map((secao) => ({
            nome: secao.nome || "",
            perguntas: (secao.perguntas || []).map((pergunta) => ({
                pergunta: pergunta.pergunta || "",
                permiteObservacao: Boolean(pergunta.permiteObservacao),
            })),
        }));
    }

    function escapeAttr(value) {
        return escapeHtml(value).replace(/`/g, "&#96;");
    }

    // Desenha as seções/perguntas em edição (state.checklistConfigSecoes)
    function renderChecklistConfigSections() {
        if (!el.checklistConfigSections) return;
        const secoes = state.checklistConfigSecoes;
        if (!secoes.length) {
            el.checklistConfigSections.innerHTML = '<p class="checklist-config-status-note">Nenhuma seção ainda. Clique em "Adicionar seção" para começar.</p>';
            return;
        }
        el.checklistConfigSections.innerHTML = secoes.map((secao, secaoIndex) => `
            <div class="checklist-config-section" data-section-index="${secaoIndex}">
                <div class="checklist-config-section-head">
                    <input type="text" class="checklist-config-section-name" value="${escapeAttr(secao.nome)}" placeholder="Nome da seção">
                    <div class="checklist-config-section-actions">
                        <button type="button" data-action="move-section-up" ${secaoIndex === 0 ? "disabled" : ""} title="Mover seção para cima">↑</button>
                        <button type="button" data-action="move-section-down" ${secaoIndex === secoes.length - 1 ? "disabled" : ""} title="Mover seção para baixo">↓</button>
                        <button type="button" data-action="remove-section" title="Remover seção">×</button>
                    </div>
                </div>
                <div class="checklist-config-questions">
                    ${secao.perguntas.map((pergunta, perguntaIndex) => `
                        <div class="checklist-config-question" data-question-index="${perguntaIndex}">
                            <textarea class="checklist-config-question-text" placeholder="Texto da pergunta">${escapeHtml(pergunta.pergunta)}</textarea>
                            <label class="checklist-config-question-obs">
                                <input type="checkbox" class="checklist-config-question-checkbox" ${pergunta.permiteObservacao ? "checked" : ""}>
                                Permite observação
                            </label>
                            <div class="checklist-config-question-actions">
                                <button type="button" data-action="move-question-up" ${perguntaIndex === 0 ? "disabled" : ""} title="Mover pergunta para cima">↑</button>
                                <button type="button" data-action="move-question-down" ${perguntaIndex === secao.perguntas.length - 1 ? "disabled" : ""} title="Mover pergunta para baixo">↓</button>
                                <button type="button" data-action="remove-question" title="Remover pergunta">×</button>
                            </div>
                        </div>
                    `).join("")}
                </div>
                <button type="button" class="btn checklist-config-add-question" data-action="add-question">+ Pergunta</button>
            </div>
        `).join("");
    }

    // Lê os valores atuais do DOM de volta para state.checklistConfigSecoes —
    // chamado antes de qualquer mutação estrutural (adicionar/remover/mover) e
    // antes de salvar, para não perder o que o usuário já digitou
    function sincronizarChecklistConfigSecoesComDom() {
        if (!el.checklistConfigSections) return;
        const secaoElements = el.checklistConfigSections.querySelectorAll(".checklist-config-section");
        state.checklistConfigSecoes = Array.from(secaoElements).map((secaoEl) => {
            const nome = secaoEl.querySelector(".checklist-config-section-name")?.value || "";
            const perguntaElements = secaoEl.querySelectorAll(".checklist-config-question");
            const perguntas = Array.from(perguntaElements).map((perguntaEl) => ({
                pergunta: perguntaEl.querySelector(".checklist-config-question-text")?.value || "",
                permiteObservacao: Boolean(perguntaEl.querySelector(".checklist-config-question-checkbox")?.checked),
            }));
            return { nome, perguntas };
        });
    }

    function adicionarSecaoChecklistConfig() {
        sincronizarChecklistConfigSecoesComDom();
        state.checklistConfigSecoes.push({ nome: "", perguntas: [{ pergunta: "", permiteObservacao: false }] });
        renderChecklistConfigSections();
    }

    function removerSecaoChecklistConfig(indice) {
        sincronizarChecklistConfigSecoesComDom();
        state.checklistConfigSecoes.splice(indice, 1);
        renderChecklistConfigSections();
    }

    function moverSecaoChecklistConfig(indice, direcao) {
        sincronizarChecklistConfigSecoesComDom();
        const destino = indice + direcao;
        if (destino < 0 || destino >= state.checklistConfigSecoes.length) return;
        const [secao] = state.checklistConfigSecoes.splice(indice, 1);
        state.checklistConfigSecoes.splice(destino, 0, secao);
        renderChecklistConfigSections();
    }

    function adicionarPerguntaChecklistConfig(secaoIndice) {
        sincronizarChecklistConfigSecoesComDom();
        state.checklistConfigSecoes[secaoIndice]?.perguntas.push({ pergunta: "", permiteObservacao: false });
        renderChecklistConfigSections();
    }

    function removerPerguntaChecklistConfig(secaoIndice, perguntaIndice) {
        sincronizarChecklistConfigSecoesComDom();
        state.checklistConfigSecoes[secaoIndice]?.perguntas.splice(perguntaIndice, 1);
        renderChecklistConfigSections();
    }

    function moverPerguntaChecklistConfig(secaoIndice, perguntaIndice, direcao) {
        sincronizarChecklistConfigSecoesComDom();
        const perguntas = state.checklistConfigSecoes[secaoIndice]?.perguntas;
        if (!perguntas) return;
        const destino = perguntaIndice + direcao;
        if (destino < 0 || destino >= perguntas.length) return;
        const [pergunta] = perguntas.splice(perguntaIndice, 1);
        perguntas.splice(destino, 0, pergunta);
        renderChecklistConfigSections();
    }

    // Mostra o selo de status (publicado/rascunho + em uso) e o banner de
    // "copiar do ano anterior" quando a categoria+ano ainda não tem nada
    function renderChecklistConfigStatus() {
        const config = state.checklistConfig;
        if (!config) return;

        if (!config.configurado) {
            el.checklistConfigStatus?.classList.add("hidden");
            el.checklistConfigCopyBanner?.classList.remove("hidden");
            if (el.checklistConfigCopyButton) {
                const temSugestao = config.anoSugeridoParaCopia !== null && config.anoSugeridoParaCopia !== undefined;
                el.checklistConfigCopyButton.classList.toggle("hidden", !temSugestao);
                if (el.checklistConfigCopyYearLabel) el.checklistConfigCopyYearLabel.textContent = temSugestao ? config.anoSugeridoParaCopia : "";
            }
            return;
        }

        el.checklistConfigCopyBanner?.classList.add("hidden");
        if (el.checklistConfigStatus) {
            el.checklistConfigStatus.classList.remove("hidden");
            el.checklistConfigStatus.classList.toggle("is-publicado", config.publicado);
            el.checklistConfigStatus.classList.toggle("is-rascunho", !config.publicado);
            const situacao = config.publicado ? "Publicado" : "Rascunho (ainda não é usado em novos checklists)";
            const emUso = config.emUso ? " · Em uso — editar aqui criará automaticamente uma nova versão" : "";
            el.checklistConfigStatus.innerHTML = `<span>${escapeHtml(situacao)}</span><span class="checklist-config-status-note">${escapeHtml(`v${config.versao}${emUso}`)}</span>`;
        }
    }

    // Busca a configuração da categoria+ano selecionados e atualiza a tela
    async function carregarConfiguracaoChecklist() {
        if (!el.checklistConfigCategory || !el.checklistConfigYear) return;
        const categoriaId = el.checklistConfigCategory.value;
        const ano = el.checklistConfigYear.value;
        if (!categoriaId || !ano) return;

        state.checklistConfigLoading = true;
        setEvaluationMessage(el.checklistConfigMessage);
        if (el.checklistConfigSections) el.checklistConfigSections.innerHTML = '<p class="checklist-config-status-note">Carregando configuração...</p>';
        try {
            const query = buildQueryString({ categoriaId, ano });
            const config = await requestJson(`${CHECKLIST_CONFIG_API_URL}${query}`);
            state.checklistConfig = config;
            state.checklistConfigSecoes = clonarEstruturaChecklistConfig(config.secoes);
            renderChecklistConfigStatus();
            renderChecklistConfigSections();
        } catch (error) {
            if (el.checklistConfigSections) el.checklistConfigSections.innerHTML = "";
            setEvaluationMessage(el.checklistConfigMessage, error.message);
        } finally {
            state.checklistConfigLoading = false;
        }
    }

    // Busca a estrutura de outro ano (sugerido pelo servidor) e a traz para
    // edição no ano atual, sem salvar — o usuário ainda precisa clicar em Salvar
    async function copiarConfiguracaoChecklistDeOutroAno() {
        const config = state.checklistConfig;
        if (!config || config.anoSugeridoParaCopia === null || config.anoSugeridoParaCopia === undefined) return;
        setEvaluationMessage(el.checklistConfigMessage);
        try {
            const query = buildQueryString({ categoriaId: config.categoriaId, ano: config.anoSugeridoParaCopia });
            const origem = await requestJson(`${CHECKLIST_CONFIG_API_URL}${query}`);
            state.checklistConfigSecoes = clonarEstruturaChecklistConfig(origem.secoes);
            renderChecklistConfigSections();
            setEvaluationMessage(el.checklistConfigMessage, `Perguntas de ${config.anoSugeridoParaCopia} copiadas. Revise e clique em "Salvar" para confirmar.`, "success");
        } catch (error) {
            setEvaluationMessage(el.checklistConfigMessage, error.message);
        }
    }

    function comecarChecklistConfigEmBranco() {
        state.checklistConfigSecoes = [{ nome: "", perguntas: [{ pergunta: "", permiteObservacao: false }] }];
        renderChecklistConfigSections();
    }

    // Salva (cria/edita/gera nova versão conforme o backend decidir) a
    // estrutura em edição
    async function salvarConfiguracaoChecklist() {
        const config = state.checklistConfig;
        if (!config || state.checklistConfigSaving) return;
        sincronizarChecklistConfigSecoesComDom();
        state.checklistConfigSaving = true;
        setEvaluationMessage(el.checklistConfigMessage);
        if (el.checklistConfigSaveButton) el.checklistConfigSaveButton.disabled = true;
        try {
            const atualizado = await requestJson(CHECKLIST_CONFIG_API_URL, {
                method: "PUT",
                body: JSON.stringify({
                    categoriaId: config.categoriaId,
                    ano: config.ano,
                    secoes: state.checklistConfigSecoes,
                }),
            });
            state.checklistConfig = atualizado;
            state.checklistConfigSecoes = clonarEstruturaChecklistConfig(atualizado.secoes);
            renderChecklistConfigStatus();
            renderChecklistConfigSections();
            setEvaluationMessage(el.checklistConfigMessage, "Configuração salva.", "success");
        } catch (error) {
            setEvaluationMessage(el.checklistConfigMessage, error.message);
        } finally {
            state.checklistConfigSaving = false;
            if (el.checklistConfigSaveButton) el.checklistConfigSaveButton.disabled = false;
        }
    }

    // Publica a configuração — a partir disso, novos checklists da
    // categoria+ano passam a usar essas perguntas
    async function publicarConfiguracaoChecklist() {
        const config = state.checklistConfig;
        if (!config) return;
        setEvaluationMessage(el.checklistConfigMessage);
        if (el.checklistConfigPublishButton) el.checklistConfigPublishButton.disabled = true;
        try {
            const atualizado = await requestJson(`${CHECKLIST_CONFIG_API_URL}/publicar`, {
                method: "POST",
                body: JSON.stringify({ categoriaId: config.categoriaId, ano: config.ano }),
            });
            state.checklistConfig = atualizado;
            state.checklistConfigSecoes = clonarEstruturaChecklistConfig(atualizado.secoes);
            renderChecklistConfigStatus();
            renderChecklistConfigSections();
            setEvaluationMessage(el.checklistConfigMessage, "Configuração publicada. Novos checklists desta categoria/ano já usam estas perguntas.", "success");
        } catch (error) {
            setEvaluationMessage(el.checklistConfigMessage, error.message);
        } finally {
            if (el.checklistConfigPublishButton) el.checklistConfigPublishButton.disabled = false;
        }
    }

    // Primeira vez que a aba "Configurar checklists" é aberta: carrega as
    // categorias e, assim que tiver uma selecionada, a configuração
    async function abrirAbaChecklistConfig() {
        popularAnoChecklistConfig();
        await carregarCategoriasChecklistConfig();
        carregarConfiguracaoChecklist();
    }

    function formatDashboardPercent(value) {
        return `${Number(value || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
    }

    function formatDashboardDateTime(value) {
        const date = parseDisplayDate(value);
        if (!date) return "—";
        return new Intl.DateTimeFormat("pt-BR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        }).format(date);
    }

    // "Iniciado em" agora pode vir de um campo so-data (data da visita digitada
    // no checklist, "YYYY-MM-DD") ou de um timestamp (criado_em/iniciado_em) —
    // exibe sem hora quando for so-data, para nao mostrar "00:00" enganoso.
    function formatDashboardIniciadoEm(value) {
        if (!value) return "—";
        const somenteData = /^\d{4}-\d{2}-\d{2}$/.test(String(value));
        if (!somenteData) return formatDashboardDateTime(value);
        const date = parseDisplayDate(value);
        if (!date) return "—";
        return new Intl.DateTimeFormat("pt-BR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
        }).format(date);
    }

    function renderDashboardAvaliacoes(dashboard) {
        const categorias = Array.isArray(dashboard.categorias) ? dashboard.categorias : [];
        const totais = dashboard.totais || {};

        if (el.evaluationDashboardTableBody) {
            el.evaluationDashboardTableBody.innerHTML = categorias.length
                ? categorias.map((item) => `
                    <tr>
                        <td>${escapeHtml(item.categoriaNome)}: ${Number(item.totalPrestadores)}</td>
                        <td>${Number(item.adesao)}</td>
                        <td>${Number(item.naoAdesao)}</td>
                        <td>${Number(item.naoPosicionaram)}</td>
                        <td>${Number(item.semVisita)}</td>
                        <td>${Number(item.atendimentoCentroMedico)}</td>
                        <td>${Number(item.visitaSemDocumento)}</td>
                        <td>${Number(item.estrelas5)}</td>
                        <td>${Number(item.estrelas4)}</td>
                        <td>${Number(item.estrelas3)}</td>
                        <td>${Number(item.estrelas2)}</td>
                        <td>${Number(item.estrelas1)}</td>
                        <td>${Number(item.estrelas0)}</td>
                    </tr>`).join("")
                : '<tr><td colspan="13" class="evaluation-dashboard-loading">Nenhum prestador cadastrado.</td></tr>';
        }

        if (el.evaluationDashboardTableFoot) {
            el.evaluationDashboardTableFoot.innerHTML = `
                <tr>
                    <td>TOTAL: ${Number(totais.totalPrestadores || 0)}</td>
                    <td>${Number(totais.adesao || 0)}</td>
                    <td>${Number(totais.naoAdesao || 0)}</td>
                    <td>${Number(totais.naoPosicionaram || 0)}</td>
                    <td>${Number(totais.semVisita || 0)}</td>
                    <td>${Number(totais.atendimentoCentroMedico || 0)}</td>
                    <td>${Number(totais.visitaSemDocumento || 0)}</td>
                    <td>${Number(totais.estrelas5 || 0)}</td>
                    <td>${Number(totais.estrelas4 || 0)}</td>
                    <td>${Number(totais.estrelas3 || 0)}</td>
                    <td>${Number(totais.estrelas2 || 0)}</td>
                    <td>${Number(totais.estrelas1 || 0)}</td>
                    <td>${Number(totais.estrelas0 || 0)}</td>
                </tr>`;
        }

        if (el.evaluationDashboardAdhesionAvg) {
            el.evaluationDashboardAdhesionAvg.textContent = formatDashboardPercent(dashboard.mediaAdesaoPercentual);
        }
    }

    // monta um grafico de barras horizontais empilhadas (100%) por categoria — usado
    // para o grafico de status do processo (categorico, ordem fixa das series)
    function renderStackedBarChart(container, legendEl, categorias, series) {
        if (!container) return;

        if (legendEl) {
            legendEl.innerHTML = series.map((item) => `
                <span class="evaluation-chart-legend-item">
                    <span class="evaluation-chart-legend-dot" style="background:${item.color}"></span>
                    ${escapeHtml(item.label)}
                </span>`).join("");
        }

        if (!categorias.length) {
            container.innerHTML = '<p class="evaluation-chart-empty">Sem dados para o período selecionado.</p>';
            return;
        }

        container.innerHTML = categorias.map((categoria) => {
            const total = series.reduce((sum, item) => sum + (Number(categoria[item.key]) || 0), 0);

            const segments = series.map((item) => {
                const value = Number(categoria[item.key]) || 0;
                if (!value || !total) return "";
                const percent = (value / total) * 100;
                const showLabel = percent >= 8;
                return `<span class="evaluation-chart-segment" tabindex="0" style="width:${percent.toFixed(2)}%; background:${item.color}" data-tooltip="${escapeHtml(item.label)}: ${value} (${percent.toFixed(1)}%)">${showLabel ? value : ""}</span>`;
            }).join("");

            return `
                <div class="evaluation-chart-row">
                    <div class="evaluation-chart-row-label">
                        <span>${escapeHtml(categoria.categoriaNome)}</span>
                        <small>${total} prestador(es)</small>
                    </div>
                    <div class="evaluation-chart-track">${total ? segments : '<span class="evaluation-chart-track-empty">Sem registros</span>'}</div>
                </div>`;
        }).join("");
    }

    // monta o grafico divergente de distribuicao de estrelas por categoria, centrado
    // entre 02 e 03 estrelas (braço negativo á esquerda, positivo á direita)
    function renderDivergingStarsChart(container, legendEl, categorias) {
        if (!container) return;

        const allSeries = [...DASHBOARD_STARS_NEGATIVE_SERIES, ...DASHBOARD_STARS_POSITIVE_SERIES]
            .slice()
            .sort((a, b) => Number(a.key.replace("estrelas", "")) - Number(b.key.replace("estrelas", "")));

        if (legendEl) {
            legendEl.innerHTML = allSeries.map((item) => `
                <span class="evaluation-chart-legend-item">
                    <span class="evaluation-chart-legend-dot" style="background:${item.color}"></span>
                    ${escapeHtml(item.label)}
                </span>`).join("");
        }

        if (!categorias.length) {
            container.innerHTML = '<p class="evaluation-chart-empty">Sem dados para o período selecionado.</p>';
            return;
        }

        const arm = (categoria, seriesList) => seriesList.reduce((sum, item) => sum + (Number(categoria[item.key]) || 0), 0);
        const maxArm = categorias.reduce((max, categoria) => Math.max(
            max,
            arm(categoria, DASHBOARD_STARS_NEGATIVE_SERIES),
            arm(categoria, DASHBOARD_STARS_POSITIVE_SERIES),
        ), 0) || 1;

        const buildSegments = (categoria, seriesList) => seriesList.map((item) => {
            const value = Number(categoria[item.key]) || 0;
            if (!value) return "";
            const percent = (value / maxArm) * 100;
            const showLabel = percent >= 12;
            return `<span class="evaluation-chart-segment" tabindex="0" style="width:${percent.toFixed(2)}%; background:${item.color}" data-tooltip="${escapeHtml(item.label)}: ${value}">${showLabel ? value : ""}</span>`;
        }).join("");

        container.innerHTML = categorias.map((categoria) => {
            const negativeTotal = arm(categoria, DASHBOARD_STARS_NEGATIVE_SERIES);
            const positiveTotal = arm(categoria, DASHBOARD_STARS_POSITIVE_SERIES);

            return `
                <div class="evaluation-chart-row">
                    <div class="evaluation-chart-row-label">
                        <span>${escapeHtml(categoria.categoriaNome)}</span>
                        <small>${negativeTotal + positiveTotal} checklist(s) concluído(s)</small>
                    </div>
                    <div class="evaluation-chart-track evaluation-chart-track-diverging">
                        <div class="evaluation-chart-half evaluation-chart-half-negative">${buildSegments(categoria, DASHBOARD_STARS_NEGATIVE_SERIES)}</div>
                        <div class="evaluation-chart-half evaluation-chart-half-positive">${buildSegments(categoria, DASHBOARD_STARS_POSITIVE_SERIES)}</div>
                    </div>
                </div>`;
        }).join("");
    }

    function renderDashboardCharts(dashboard) {
        const categorias = Array.isArray(dashboard.categorias) ? dashboard.categorias : [];
        renderStackedBarChart(el.evaluationChartStatus, el.evaluationChartStatusLegend, categorias, DASHBOARD_STATUS_SERIES);
        renderDivergingStarsChart(el.evaluationChartStars, el.evaluationChartStarsLegend, categorias);
    }

    function renderDashboardDetails(registros) {
        if (!el.evaluationDashboardDetailsBody) return;

        if (!registros.length) {
            el.evaluationDashboardDetailsBody.innerHTML = '<tr><td colspan="9" class="evaluation-dashboard-loading">Nenhum registro encontrado.</td></tr>';
            return;
        }

        el.evaluationDashboardDetailsBody.innerHTML = registros.map((item) => `
            <tr>
                <td>${escapeHtml(item.categoriaNome)}</td>
                <td>${escapeHtml(item.prestadorNome)}</td>
                <td>${escapeHtml(item.statusAdesao)}</td>
                <td>${escapeHtml(item.statusAvaliacao)}</td>
                <td>${item.teveVisita === null || item.teveVisita === undefined ? "—" : (item.teveVisita ? "Sim" : "Não")}</td>
                <td>${item.estrelas === null || item.estrelas === undefined ? "—" : `${String(item.estrelas).padStart(2, "0")} ★`}</td>
                <td>${item.resultadoPercentual === null || item.resultadoPercentual === undefined ? "—" : formatDashboardPercent(item.resultadoPercentual)}</td>
                <td>${formatDashboardIniciadoEm(item.iniciadoEm)}</td>
                <td>${formatDashboardDateTime(item.concluidoEm)}</td>
            </tr>`).join("");
    }

    // busca/paginação da tabela detalhada agora acontecem no servidor — volta pra
    // página 1 e refaz a consulta com o termo atual
    function filtrarDashboardDetalhes() {
        state.dashboardDetalhesPagina = 1;
        carregarDashboardDetalhesAvaliacoes(state.dashboardDetalhesAno, true);
    }

    async function carregarDashboardDetalhesAvaliacoes(ano, force = false) {
        if (!el.evaluationDashboardDetailsBody || (state.dashboardDetalhesLoading && !force)) return;
        state.dashboardDetalhesAno = ano;
        state.dashboardDetalhesLoading = true;
        el.evaluationDashboardDetailsBody.innerHTML = '<tr><td colspan="9" class="evaluation-dashboard-loading">Carregando dados...</td></tr>';
        try {
            const query = buildQueryString({
                ano,
                pagina: state.dashboardDetalhesPagina,
                porPagina: state.dashboardDetalhesPorPagina,
                busca: el.evaluationDashboardSearch?.value?.trim(),
            });
            const detalhes = await requestJson(`${EVALUATIONS_API_URL}/dashboard/detalhado${query}`);
            state.dashboardDetalhesRegistros = Array.isArray(detalhes.registros) ? detalhes.registros : [];
            state.dashboardDetalhesPagina = detalhes.pagina || 1;
            state.dashboardDetalhesTotalPaginas = detalhes.totalPaginas || 1;
            renderDashboardDetails(state.dashboardDetalhesRegistros);
            renderPaginationBar(
                el.evaluationDashboardDetailsPagination,
                el.evaluationDashboardDetailsPageInfo,
                el.evaluationDashboardDetailsPrevPage,
                el.evaluationDashboardDetailsNextPage,
                state.dashboardDetalhesPagina,
                state.dashboardDetalhesTotalPaginas,
                state.dashboardDetalhesRegistros.length,
            );
        } catch (error) {
            el.evaluationDashboardDetailsBody.innerHTML = `<tr><td colspan="9" class="evaluation-dashboard-loading is-error">${escapeHtml(error.message)}</td></tr>`;
        } finally {
            state.dashboardDetalhesLoading = false;
        }
    }

    function atualizarLinkExportacaoDashboard(ano) {
        if (!el.evaluationDashboardExport) return;
        el.evaluationDashboardExport.href = `${EVALUATIONS_API_URL}/dashboard/exportar${ano ? `?ano=${encodeURIComponent(ano)}` : ""}`;
    }

    async function carregarDashboardAvaliacoes(force = false) {
        if (!el.evaluationDashboardTableBody) return;
        if (state.dashboardLoading || (state.dashboardCarregado && !force)) return;
        state.dashboardLoading = true;
        el.evaluationDashboardTableBody.innerHTML = '<tr><td colspan="13" class="evaluation-dashboard-loading">Carregando indicadores...</td></tr>';
        try {
            const ano = el.evaluationDashboardYear?.value || "";
            atualizarLinkExportacaoDashboard(ano);
            const dashboard = await requestJson(`${EVALUATIONS_API_URL}/dashboard${ano ? `?ano=${encodeURIComponent(ano)}` : ""}`);
            state.dashboardCarregado = true;
            renderDashboardAvaliacoes(dashboard);
            renderDashboardCharts(dashboard);
            state.dashboardDetalhesPagina = 1;
            carregarDashboardDetalhesAvaliacoes(ano, true);
        } catch (error) {
            el.evaluationDashboardTableBody.innerHTML = `<tr><td colspan="13" class="evaluation-dashboard-loading is-error">${escapeHtml(error.message)}</td></tr>`;
        } finally {
            state.dashboardLoading = false;
        }
    }

    function closeEvaluationModal() {
        el.evaluationNewOverlay?.classList.remove("open");
        document.body.classList.remove("modal-open");
        setEvaluationMessage(el.evaluationNewError);
    }

    // preenche o ano de referencia da nova avaliacao — mesmo intervalo usado no
    // filtro do dashboard, sempre reiniciando no ano atual a cada abertura do modal
    function popularAnoNovaAvaliacao() {
        if (!el.evaluationNewYear) return;
        const anoAtual = new Date().getFullYear();
        const anos = [];
        for (let ano = anoAtual + 1; ano >= anoAtual - 4; ano -= 1) anos.push(ano);
        el.evaluationNewYear.innerHTML = anos
            .map((ano) => `<option value="${ano}"${ano === anoAtual ? " selected" : ""}>${ano}</option>`)
            .join("");
    }

    async function openEvaluationModal() {
        if (!el.evaluationNewOverlay) return;
        el.evaluationNewOverlay.classList.add("open");
        document.body.classList.add("modal-open");
        setEvaluationMessage(el.evaluationNewError);
        popularAnoNovaAvaliacao();
        el.evaluationProviderSelect.disabled = true;
        el.evaluationStartButton.disabled = true;
        el.evaluationProviderSelect.innerHTML = '<option value="">Carregando cadastros...</option>';
        try {
            const data = await requestJson(`${EVALUATIONS_API_URL}/cadastros-disponiveis`);
            const providers = Array.isArray(data.registros) ? data.registros : [];
            el.evaluationProviderSelect.innerHTML = providers.length
                ? '<option value="">Selecione um cadastro</option>' + providers.map((provider) => `<option value="${Number(provider.id)}">${escapeHtml(provider.nome)} — ${escapeHtml(provider.categoriaNome || "Sem categoria")}</option>`).join("")
                : '<option value="">Nenhum cadastro disponível</option>';
            el.evaluationProviderSelect.disabled = !providers.length;
        } catch (error) {
            el.evaluationProviderSelect.innerHTML = '<option value="">Não foi possível carregar</option>';
            setEvaluationMessage(el.evaluationNewError, error.message);
        }
    }

    async function iniciarAvaliacao() {
        const providerId = Number(el.evaluationProviderSelect?.value);
        if (!providerId) {
            setEvaluationMessage(el.evaluationNewError, "Selecione um cadastro para iniciar a avaliação.");
            return;
        }
        const anoReferencia = Number(el.evaluationNewYear?.value) || undefined;
        el.evaluationStartButton.disabled = true;
        el.evaluationStartButton.textContent = "Iniciando...";
        try {
            const evaluation = await requestJson(EVALUATIONS_API_URL, {
                method: "POST",
                body: JSON.stringify({
                    prestadorId: providerId,
                    anoReferencia,
                }),
            });
            closeEvaluationModal();
            state.avaliacoesCarregadas = false;
            await carregarAvaliacoes(true);
            await abrirAvaliacao(evaluation.id);
            showFeedback("Avaliação iniciada com sucesso.");
        } catch (error) {
            setEvaluationMessage(el.evaluationNewError, error.message);
        } finally {
            el.evaluationStartButton.textContent = "Iniciar avaliação";
            el.evaluationStartButton.disabled = !el.evaluationProviderSelect?.value;
        }
    }

    function renderTermoAdesao() {
        const term = state.termoAdesao;
        el.evaluationTermPositions.forEach((input) => {
            input.checked = term?.posicionamento === input.value;
        });
        el.evaluationTermFile.value = "";
        el.evaluationTermFileName.textContent = term?.arquivo?.nome || "Nenhum arquivo selecionado";
        el.evaluationTermStatus.textContent = term ? "Termo registrado" : "Aguardando preenchimento";
        if (term?.arquivo?.url) {
            el.evaluationTermDownload.href = term.arquivo.url;
            el.evaluationTermDownload.classList.remove("hidden");
        } else {
            el.evaluationTermDownload.href = "#";
            el.evaluationTermDownload.classList.add("hidden");
        }
        setEvaluationMessage(el.evaluationTermMessage);
        atualizarDicaTermoAdesao();
    }

    // Ajusta o texto do documento e do botão de acordo com o posicionamento selecionado,
    // já que "Sem posicionamento" pode ser salvo sem anexar arquivo
    function atualizarDicaTermoAdesao() {
        const position = Array.from(el.evaluationTermPositions).find((input) => input.checked)?.value;
        if (el.evaluationTermUploadHint) {
            el.evaluationTermUploadHint.textContent = position === "sem_posicionamento"
                ? "Opcional para “Sem posicionamento” — pode salvar sem anexar nada."
                : position === "atendimento_centro_medico"
                    ? "Obrigatório — anexe o comprovante do atendimento pelo Centro médico/EVB. Ao salvar, o atendimento é encerrado."
                    : "Anexe o termo assinado ou o documento relacionado ao posicionamento.";
        }
        if (el.evaluationTermSaveButton) {
            el.evaluationTermSaveButton.textContent = position === "sem_posicionamento"
                ? "Salvar sem posicionamento"
                : position === "atendimento_centro_medico"
                    ? "Salvar e encerrar atendimento"
                    : "Salvar e continuar";
        }
    }

    function checklistDateValue(value) {
        if (!value) return "";
        if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value);
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "";
        return date.toISOString().slice(0, 10);
    }

    function updateChecklistProgress() {
        if (!el.evaluationChecklistQuestions) return;
        const total = el.evaluationChecklistQuestions.querySelectorAll(".evaluation-checklist-question").length;
        const answered = el.evaluationChecklistQuestions.querySelectorAll('.evaluation-checklist-question input[type="radio"]:checked').length;
        el.evaluationChecklistProgress.textContent = `${answered} de ${total}`;
        el.evaluationChecklistStatus.textContent = total && answered === total
            ? "Preenchimento completo"
            : answered
                ? "Preenchimento em andamento"
                : "Aguardando preenchimento";

        const canComplete = Boolean(
            total
            && answered === total
            && state.avaliacaoSelecionada?.status === "em_andamento"
            && state.avaliacaoSelecionada?.etapaAtual === "checklist"
            && state.checklistAvaliacao?.status !== "concluido"
        );
        el.evaluationChecklistCompleteButton.disabled = !canComplete;
    }

    function renderChecklist() {
        const checklist = state.checklistAvaliacao;
        if (!checklist || !el.evaluationChecklistQuestions) return;

        el.evaluationChecklistTitle.textContent = checklist.modelo?.nome || "Checklist de avaliação";
        el.evaluationChecklistDescription.textContent = `Critérios aplicáveis a ${checklist.cadastro?.categoriaNome || "esta categoria"}.`;
        el.evaluationChecklistModel.textContent = `${checklist.modelo?.nome || "--"} — versão ${checklist.modelo?.versao || "--"}`;
        el.evaluationChecklistYear.textContent = checklist.anoReferencia || "--";
        const hasResult = checklist.resultadoPercentual !== null && checklist.resultadoPercentual !== undefined;
        const stars = Number(checklist.classificacaoEstrelas);
        el.evaluationChecklistResult.textContent = hasResult
            ? `${Number(checklist.resultadoPercentual).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
            : "--";
        el.evaluationChecklistStars.textContent = hasResult && Number.isInteger(stars)
            ? `${"★".repeat(Math.max(0, Math.min(5, stars)))}${"☆".repeat(Math.max(0, 5 - Math.min(5, stars)))}`
            : "--";
        el.evaluationChecklistStars.setAttribute(
            "aria-label",
            hasResult && Number.isInteger(stars)
                ? `${stars} de 5 estrelas`
                : "Classificação ainda não calculada"
        );
        el.evaluationChecklistVisitDate.value = checklistDateValue(checklist.dataVisita);
        el.evaluationChecklistReportDate.value = checklistDateValue(checklist.dataEntregaRelatorio);
        el.evaluationChecklistGeneralNotes.value = checklist.observacoesGerais || "";
        setEvaluationMessage(el.evaluationChecklistMessage);

        const sections = Array.isArray(checklist.secoes) ? checklist.secoes : [];
        if (!sections.length) {
            el.evaluationChecklistQuestions.innerHTML = '<div class="evaluation-checklist-loading is-error">Este modelo não possui perguntas configuradas.</div>';
            el.evaluationChecklistSaveButton.disabled = true;
            updateChecklistProgress();
            return;
        }

        const answerOptions = [
            ["conforme", "Conforme"],
            ["parcialmente_conforme", "Parcialmente conforme"],
            ["nao_conforme", "Não conforme"],
            ["nao_se_aplica", "Não se aplica"],
        ];

        el.evaluationChecklistQuestions.innerHTML = sections.map((section) => `
            <section class="evaluation-checklist-section">
                <header><h4>${escapeHtml(section.nome)}</h4><span>${section.perguntas.length} ${section.perguntas.length === 1 ? "pergunta" : "perguntas"}</span></header>
                <div class="evaluation-checklist-section-items">
                    ${section.perguntas.map((question) => `
                        <article class="evaluation-checklist-question" data-checklist-question="${Number(question.id)}">
                            <span class="evaluation-checklist-question-number">${escapeHtml(question.numero)}</span>
                            <div class="evaluation-checklist-question-copy"><p>${escapeHtml(question.pergunta)}</p></div>
                            <div class="evaluation-checklist-answer">
                                <div class="evaluation-checklist-answer-options">
                                    ${answerOptions.map(([value, label]) => `
                                        <label data-answer="${value}">
                                            <input type="radio" name="checklistQuestion${Number(question.id)}" value="${value}"${question.resposta === value ? " checked" : ""}>
                                            <span>${label}</span>
                                        </label>`).join("")}
                                </div>
                            </div>
                            ${question.permiteObservacao ? `<textarea class="evaluation-checklist-observation" rows="2" placeholder="Observação opcional">${escapeHtml(question.observacao || "")}</textarea>` : ""}
                        </article>`).join("")}
                </div>
            </section>`).join("");

        el.evaluationChecklistSaveButton.disabled = state.avaliacaoSelecionada?.status !== "em_andamento";
        updateChecklistProgress();
        renderChecklistHistory();
    }

    function renderChecklistHistory() {
        if (!el.evaluationChecklistHistory || !state.avaliacaoSelecionada) return;
        const providerId = Number(state.avaliacaoSelecionada.prestadorId);
        const history = state.avaliacoes
            .filter((item) => (
                Number(item.prestadorId) === providerId
                && Number(item.id) !== Number(state.avaliacaoSelecionada.id)
                && item.etapaAtual !== "termo_adesao"
            ))
            .sort((a, b) => Number(b.anoReferencia || 0) - Number(a.anoReferencia || 0));

        el.evaluationChecklistHistory.innerHTML = history.length
            ? history.map((item) => {
                const selected = Number(item.id) === Number(state.avaliacaoSelecionada.id);
                return `<button class="evaluation-checklist-history-item${selected ? " is-current" : ""}" type="button" data-checklist-history-open="${Number(item.id)}">
                    <span><strong>${escapeHtml(item.anoReferencia || "Sem ano")}</strong><small>${escapeHtml(EVALUATION_STAGE_LABELS[item.etapaAtual] || item.etapaAtual)}</small></span>
                    <time>${escapeHtml(formatEvaluationDate(item.atualizadoEm || item.iniciadoEm))}</time>
                    <i>${selected ? "Aberto" : "Visualizar"}</i>
                </button>`;
            }).join("")
            : '<p class="evaluation-checklist-history-empty">Nenhum checklist anterior para este cadastro.</p>';
    }

    function toggleChecklist() {
        state.checklistCollapsed = !state.checklistCollapsed;
        el.evaluationChecklistExpandable.hidden = state.checklistCollapsed;
        el.evaluationChecklistCollapseButton.title = state.checklistCollapsed ? "Expandir checklist" : "Recolher checklist";
        el.evaluationChecklistCollapseButton.setAttribute("aria-expanded", String(!state.checklistCollapsed));
    }

    function checklistPayload() {
        const answers = Array.from(el.evaluationChecklistQuestions.querySelectorAll(".evaluation-checklist-question"))
            .map((question) => {
                const selected = question.querySelector('input[type="radio"]:checked');
                if (!selected) return null;
                return {
                    perguntaId: Number(question.dataset.checklistQuestion),
                    resposta: selected.value,
                    observacao: question.querySelector(".evaluation-checklist-observation")?.value.trim() || null,
                };
            })
            .filter(Boolean);

        return {
            dataVisita: el.evaluationChecklistVisitDate.value || null,
            dataEntregaRelatorio: el.evaluationChecklistReportDate.value || null,
            observacoesGerais: el.evaluationChecklistGeneralNotes.value.trim() || null,
            respostas: answers,
        };
    }

    async function salvarChecklistRascunho() {
        const evaluation = state.avaliacaoSelecionada;
        if (!evaluation) return;
        el.evaluationChecklistSaveButton.disabled = true;
        el.evaluationChecklistSaveButton.textContent = "Salvando...";
        setEvaluationMessage(el.evaluationChecklistMessage);
        try {
            const checklist = await requestJson(`${EVALUATIONS_API_URL}/${evaluation.id}/checklist`, {
                method: "PUT",
                body: JSON.stringify(checklistPayload()),
            });
            state.checklistAvaliacao = checklist;
            renderChecklist();
            showFeedback("Rascunho do checklist salvo com sucesso.");
        } catch (error) {
            setEvaluationMessage(el.evaluationChecklistMessage, error.message);
        } finally {
            el.evaluationChecklistSaveButton.textContent = "Salvar rascunho";
            el.evaluationChecklistSaveButton.disabled = state.avaliacaoSelecionada?.status !== "em_andamento";
        }
    }

    async function concluirChecklist() {
        const evaluation = state.avaliacaoSelecionada;
        if (!evaluation) return;

        const total = el.evaluationChecklistQuestions.querySelectorAll(".evaluation-checklist-question").length;
        const answered = el.evaluationChecklistQuestions.querySelectorAll('.evaluation-checklist-question input[type="radio"]:checked').length;
        if (!total || answered !== total) {
            setEvaluationMessage(el.evaluationChecklistMessage, "Responda todas as perguntas antes de concluir o checklist.");
            return;
        }

        if (!window.confirm("Deseja concluir o checklist? Depois da conclusão, a avaliação seguirá para o feedback.")) return;

        el.evaluationChecklistSaveButton.disabled = true;
        el.evaluationChecklistCompleteButton.disabled = true;
        el.evaluationChecklistCompleteButton.textContent = "Concluindo...";
        setEvaluationMessage(el.evaluationChecklistMessage);

        try {
            await requestJson(`${EVALUATIONS_API_URL}/${evaluation.id}/checklist`, {
                method: "PUT",
                body: JSON.stringify(checklistPayload()),
            });

            const checklist = await requestJson(`${EVALUATIONS_API_URL}/${evaluation.id}/checklist/concluir`, {
                method: "POST",
            });

            state.checklistAvaliacao = checklist;
            state.avaliacaoSelecionada.etapaAtual = "feedback";
            renderAvaliacaoSelecionada();
            el.evaluationStepFeedback.checked = true;
            state.avaliacoesCarregadas = false;
            await carregarAvaliacoes(true);
            showFeedback(`Checklist concluído: ${checklist.resultadoPercentual}% • ${checklist.classificacaoEstrelas} estrela(s).`);
        } catch (error) {
            setEvaluationMessage(el.evaluationChecklistMessage, error.message);
            updateChecklistProgress();
        } finally {
            el.evaluationChecklistCompleteButton.textContent = "Concluir checklist";
            el.evaluationChecklistSaveButton.disabled = state.avaliacaoSelecionada?.status !== "em_andamento"
                || state.checklistAvaliacao?.status === "concluido";
            updateChecklistProgress();
        }
    }

    function checklistCardPayload(card) {
        const answers = Array.from(card.querySelectorAll("[data-checklist-question]"))
            .map((question) => {
                const selected = question.querySelector('input[type="radio"]:checked');
                if (!selected) return null;
                return {
                    perguntaId: Number(question.dataset.checklistQuestion),
                    resposta: selected.value,
                    observacao: question.querySelector("[data-checklist-observation]")?.value.trim() || null,
                };
            })
            .filter(Boolean);
        return {
            nome: card.querySelector('[data-checklist-field="nome"]')?.value.trim() || null,
            dataVisita: card.querySelector('[data-checklist-field="dataVisita"]')?.value || null,
            teveVisita: card.querySelector('[data-checklist-field="teveVisita"]')?.checked ?? true,
            dataEntregaRelatorio: card.querySelector('[data-checklist-field="dataEntregaRelatorio"]')?.value || null,
            observacoesGerais: card.querySelector('[data-checklist-field="observacoesGerais"]')?.value.trim() || null,
            respostas: answers,
        };
    }

    function checklistCardProgress(checklist) {
        const questions = (checklist.secoes || []).flatMap((section) => section.perguntas || []);
        const answered = questions.filter((question) => question.resposta).length;
        return { total: questions.length, answered };
    }

    function renderChecklistCards() {
        if (!el.evaluationChecklistsList) return;
        const checklists = state.checklistsAvaliacao || [];
        el.evaluationChecklistAddButton.disabled = (
            state.avaliacaoSelecionada?.status !== "em_andamento"
            || state.avaliacaoSelecionada?.etapaAtual === "termo_adesao"
        );
        if (!checklists.length) {
            el.evaluationChecklistsList.innerHTML = '<div class="evaluation-checklist-loading">Nenhum checklist criado. Clique em “Novo checklist” para iniciar.</div>';
            return;
        }

        el.evaluationChecklistsList.innerHTML = checklists.map((checklist) => {
            const expanded = Number(state.checklistExpandedId) === Number(checklist.checklistId);
            const completed = checklist.status === "concluido";
            const progress = checklistCardProgress(checklist);
            const hasResult = checklist.resultadoPercentual !== null && checklist.resultadoPercentual !== undefined;
            const stars = Number(checklist.classificacaoEstrelas || 0);
            const result = hasResult
                ? `${Number(checklist.resultadoPercentual).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
                : "--";
            const starsText = hasResult ? `${"★".repeat(stars)}${"☆".repeat(5 - stars)}` : "--";
            // O checklist concluído não trava mais: continua editável enquanto a avaliação
            // estiver em andamento — salvar de novo devolve o checklist para "em_preenchimento".
            // "sem_visita" também continua editável: salvar reabre o atendimento automaticamente
            const isSemVisita = state.avaliacaoSelecionada?.status === "sem_visita";
            const evaluationEditable = state.avaliacaoSelecionada?.status === "em_andamento" || isSemVisita;
            const disabled = evaluationEditable ? "" : " disabled";
            const answerOptions = [
                ["conforme", "Conforme"],
                ["parcialmente_conforme", "Parcialmente conforme"],
                ["nao_conforme", "Não conforme"],
                ["nao_se_aplica", "Não se aplica"],
            ];
            return `<article class="evaluation-checklist-card${expanded ? " is-open" : ""}" data-checklist-card="${Number(checklist.checklistId)}">
                <header class="evaluation-checklist-card-head">
                    <button type="button" class="evaluation-checklist-card-main" data-action="toggle-checklist" data-id="${Number(checklist.checklistId)}">
                        <span><small>Checklist ${Number(checklist.numero)}</small><strong>${escapeHtml(checklist.nome || checklist.modelo?.nome || "Sem nome")}</strong></span>
                        <span class="evaluation-checklist-card-meta"><b class="${completed ? "is-complete" : ""}">${completed ? "Concluído" : `${progress.answered} de ${progress.total}`}</b><time>${escapeHtml(formatEvaluationDate(checklist.dataVisita || checklist.criadoEm))}</time></span>
                    </button>
                    <button type="button" class="evaluation-checklist-card-toggle" data-action="toggle-checklist" data-id="${Number(checklist.checklistId)}" aria-expanded="${expanded}" aria-label="Abrir ou fechar checklist">▼</button>
                </header>
                <div class="evaluation-checklist-card-body"${expanded ? "" : " hidden"}>
                    <div class="evaluation-checklist-summary">
                        <div><span>Modelo</span><strong>${escapeHtml(checklist.modelo?.nome || "--")} — versão ${escapeHtml(checklist.modelo?.versao || "--")}</strong></div>
                        <div><span>Criado em</span><strong>${escapeHtml(formatEvaluationDate(checklist.criadoEm))}</strong></div>
                        <div><span>Progresso</span><strong>${progress.answered} de ${progress.total}</strong></div>
                        <div><span>Resultado</span><strong>${result}</strong></div>
                        <div><span>Classificação</span><strong class="evaluation-checklist-stars">${starsText}</strong></div>
                    </div>
                    <div class="evaluation-checklist-general">
                        <label class="evaluation-checklist-general-wide"><span>Nome do checklist *</span><input data-checklist-field="nome" type="text" maxlength="150" placeholder="Ex.: Visita de renovação" value="${escapeHtml(checklist.nome || "")}"${disabled}></label>
                        <label><span>Data da visita</span><input data-checklist-field="dataVisita" type="date" value="${checklistDateValue(checklist.dataVisita)}"${checklist.teveVisita === false ? " disabled" : disabled}></label>
                        <label><span>Data de criação do checklist</span><input data-checklist-field="dataEntregaRelatorio" type="date" value="${checklistDateValue(checklist.dataEntregaRelatorio)}"${disabled}></label>
                        <label class="evaluation-checklist-toggle-field evaluation-checklist-general-wide">
                            <span class="evaluation-checklist-toggle-label"><strong>Teve visita</strong><small>Desative se a visita não chegou a acontecer</small></span>
                            <span class="evaluation-checklist-toggle">
                                <input data-checklist-field="teveVisita" type="checkbox"${checklist.teveVisita !== false ? " checked" : ""}${disabled}>
                                <span class="evaluation-checklist-toggle-track"><span class="evaluation-checklist-toggle-thumb"></span></span>
                                <b class="evaluation-checklist-toggle-state">${checklist.teveVisita !== false ? "Ativado" : "Desativado"}</b>
                            </span>
                        </label>
                        ${(evaluationEditable && !completed && !isSemVisita) ? `<div class="evaluation-checklist-close-visit-action evaluation-checklist-general-wide"${checklist.teveVisita === false ? "" : " hidden"}><button class="btn btn-warning-outline" type="button" data-action="close-without-visit">Encerrar atendimento</button></div>` : ""}
                        <label class="evaluation-checklist-general-wide"><span>Observações gerais</span><textarea data-checklist-field="observacoesGerais" rows="4"${disabled}>${escapeHtml(checklist.observacoesGerais || "")}</textarea></label>
                    </div>
                    <div class="evaluation-checklist-questions">
                        ${(checklist.secoes || []).map((section) => `<section class="evaluation-checklist-section">
                            <header><h4>${escapeHtml(section.nome)}</h4><span>${section.perguntas.length} perguntas</span></header>
                            <div class="evaluation-checklist-section-items">${section.perguntas.map((question) => `<article class="evaluation-checklist-question" data-checklist-question="${Number(question.id)}">
                                <span class="evaluation-checklist-question-number">${escapeHtml(question.numero)}</span>
                                <div class="evaluation-checklist-question-copy"><p>${escapeHtml(question.pergunta)}</p></div>
                                <div class="evaluation-checklist-answer"><div class="evaluation-checklist-answer-options">${answerOptions.map(([value, label]) => `<label data-answer="${value}"><input type="radio" name="checklist${Number(checklist.checklistId)}Question${Number(question.id)}" value="${value}"${question.resposta === value ? " checked" : ""}${disabled}><span>${label}</span></label>`).join("")}</div></div>
                                ${question.permiteObservacao ? `<textarea data-checklist-observation class="evaluation-checklist-observation" rows="2" placeholder="Observação opcional"${disabled}>${escapeHtml(question.observacao || "")}</textarea>` : ""}
                            </article>`).join("")}</div>
                        </section>`).join("")}
                    </div>
                    <p class="evaluation-form-message hidden" data-checklist-message></p>
                    <div class="evaluation-stage-actions">
                        <button class="btn" type="button" data-action="save-checklist"${disabled}>Salvar rascunho</button>
                        <button class="btn btn-primary" type="button" data-action="complete-checklist"${(evaluationEditable && progress.total && progress.answered === progress.total && checklist.nome) ? "" : " disabled"}>Concluir checklist</button>
                    </div>
                    ${completed ? `<div class="evaluation-stage-actions"><span class="evaluation-feedback-state">${checklist.feedback?.status === "concluido" ? "Feedback concluído" : "Feedback pendente"}</span><button class="btn btn-primary" type="button" data-action="open-feedback">${checklist.feedback?.status === "concluido" ? "Visualizar feedback" : "Abrir feedback"}</button></div>` : ""}
                </div>
            </article>`;
        }).join("");
    }

    async function criarNovoChecklist() {
        const evaluation = state.avaliacaoSelecionada;
        if (!evaluation) return;
        el.evaluationChecklistAddButton.disabled = true;
        setEvaluationMessage(el.evaluationChecklistsMessage);
        try {
            const checklist = await requestJson(`${EVALUATIONS_API_URL}/${evaluation.id}/checklists`, { method: "POST" });
            state.checklistsAvaliacao.unshift(checklist);
            state.checklistExpandedId = checklist.checklistId;
            renderChecklistCards();
            showFeedback(`Checklist ${checklist.numero} criado com sucesso.`);
        } catch (error) {
            setEvaluationMessage(el.evaluationChecklistsMessage, error.message);
        } finally {
            el.evaluationChecklistAddButton.disabled = false;
        }
    }

    async function salvarChecklistCard(card, conclude = false) {
        const evaluation = state.avaliacaoSelecionada;
        const checklistId = Number(card.dataset.checklistCard);
        const message = card.querySelector("[data-checklist-message]");
        setEvaluationMessage(message);
        try {
            let checklist = await requestJson(`${EVALUATIONS_API_URL}/${evaluation.id}/checklists/${checklistId}`, {
                method: "PUT",
                body: JSON.stringify(checklistCardPayload(card)),
            });
            // "sem_visita" reabre sozinho ao salvar — o backend avisa pelo avaliacaoStatus
            const reopened = checklist.avaliacaoStatus === "em_andamento";
            if (conclude) {
                checklist = await requestJson(`${EVALUATIONS_API_URL}/${evaluation.id}/checklists/${checklistId}/concluir`, { method: "POST" });
            }
            state.checklistsAvaliacao = state.checklistsAvaliacao.map((item) => item.checklistId === checklistId ? checklist : item);
            if (reopened) {
                state.avaliacaoSelecionada.status = "em_andamento";
                state.avaliacaoSelecionada.etapaAtual = "checklist";
                renderAvaliacaoSelecionada();
                state.avaliacoesCarregadas = false;
                await carregarAvaliacoes(true);
            } else {
                renderChecklistCards();
            }
            if (conclude) {
                state.feedbackChecklistId = checklistId;
                renderFeedbackStage();
                el.evaluationStepFeedback.checked = true;
            }
            showFeedback(conclude
                ? `Checklist concluído: ${checklist.resultadoPercentual}% • ${checklist.classificacaoEstrelas} estrela(s).`
                : reopened
                    ? "Rascunho salvo. O atendimento foi reaberto e pode ser continuado."
                    : "Rascunho salvo com sucesso.");
        } catch (error) {
            setEvaluationMessage(message, error.message);
        }
    }

    // Encerra o atendimento quando a visita não aconteceu, mesmo sem ter passado pelo feedback
    async function encerrarAtendimentoSemVisita(card) {
        const evaluation = state.avaliacaoSelecionada;
        const checklistId = Number(card.dataset.checklistCard);
        const message = card.querySelector("[data-checklist-message]");
        setEvaluationMessage(message);
        try {
            // Salva o rascunho primeiro: "teve visita" desmarcado só existe no formulário
            // até aqui — sem isso o backend ainda vê o valor antigo salvo e recusa o pedido
            await requestJson(`${EVALUATIONS_API_URL}/${evaluation.id}/checklists/${checklistId}`, {
                method: "PUT",
                body: JSON.stringify(checklistCardPayload(card)),
            });
            const checklist = await requestJson(`${EVALUATIONS_API_URL}/${evaluation.id}/checklists/${checklistId}/encerrar-sem-visita`, {
                method: "POST",
            });
            state.checklistsAvaliacao = state.checklistsAvaliacao.map((item) => item.checklistId === checklistId ? checklist : item);
            state.avaliacaoSelecionada.status = checklist.avaliacaoStatus || state.avaliacaoSelecionada.status;
            renderAvaliacaoSelecionada();
            state.avaliacoesCarregadas = false;
            await carregarAvaliacoes(true);
            showFeedback("Atendimento encerrado sem visita. O processo pode ser reaberto e editado quando quiser.");
        } catch (error) {
            setEvaluationMessage(message, error.message);
        }
    }

    async function dispararEmailFeedback() {
        const evaluation = state.avaliacaoSelecionada;
        const checklistId = Number(state.feedbackChecklistId);
        if (!evaluation || !checklistId) return;
        if (!window.confirm("Deseja enviar o relatório e o certificado por e-mail para este prestador?")) return;
        setEvaluationMessage(el.evaluationFeedbackMessage);
        try {
            await requestJson(`${EVALUATIONS_API_URL}/${evaluation.id}/checklists/${checklistId}/feedback/enviar-email`, {
                method: "POST",
            });
            showFeedback("E-mail enviado com sucesso.");
        } catch (error) {
            setEvaluationMessage(el.evaluationFeedbackMessage, error.message);
        }
    }

    function renderFeedbackStage() {
        const evaluation = state.avaliacaoSelecionada;
        const completed = state.checklistsAvaliacao.filter((item) => item.status === "concluido");
        if (!completed.some((item) => item.checklistId === state.feedbackChecklistId)) {
            state.feedbackChecklistId = completed[0]?.checklistId || null;
        }
        el.evaluationFeedbackChecklistSelect.innerHTML = completed.length
            ? completed.map((item) => `<option value="${Number(item.checklistId)}"${item.checklistId === state.feedbackChecklistId ? " selected" : ""}>${escapeHtml(item.nome || `Checklist ${Number(item.numero)}`)}</option>`).join("")
            : '<option value="">Nenhum checklist concluído</option>';

        const checklist = completed.find((item) => item.checklistId === state.feedbackChecklistId);
        const feedbackCompleted = checklist?.feedback?.status === "concluido";
        el.evaluationFeedbackChecklistSelect.disabled = !completed.length;
        el.evaluationFeedbackContent.value = checklist?.feedback?.conteudo || "";
        el.evaluationFeedbackContent.disabled = !checklist || feedbackCompleted;
        el.evaluationFeedbackSaveButton.disabled = !checklist || feedbackCompleted;
        el.evaluationFeedbackCompleteButton.disabled = !checklist || feedbackCompleted;
        el.evaluationFeedbackStatus.textContent = !checklist
            ? "Aguardando checklist concluído"
            : feedbackCompleted
                ? "Feedback concluído"
                : `Checklist ${checklist.numero} selecionado`;

        if (feedbackCompleted && checklist.feedback?.arquivoRelatorioId) {
            el.evaluationFeedbackReportDownload.href = `${EVALUATIONS_API_URL}/${evaluation.id}/checklists/${checklist.checklistId}/feedback/relatorio`;
            el.evaluationFeedbackReportDownload.classList.remove("hidden");
        } else {
            el.evaluationFeedbackReportDownload.href = "#";
            el.evaluationFeedbackReportDownload.classList.add("hidden");
        }

        if (feedbackCompleted && checklist.feedback?.arquivoCertificadoId) {
            el.evaluationFeedbackCertificateDownload.href = `${EVALUATIONS_API_URL}/${evaluation.id}/checklists/${checklist.checklistId}/feedback/certificado`;
            el.evaluationFeedbackCertificateDownload.classList.remove("hidden");
        } else {
            el.evaluationFeedbackCertificateDownload.href = "#";
            el.evaluationFeedbackCertificateDownload.classList.add("hidden");
        }

        el.evaluationFeedbackDocuments.classList.toggle("hidden", !feedbackCompleted);
        el.evaluationFeedbackSendEmailButton.disabled = !feedbackCompleted;

        // Mostra o aviso de finalizar quando todo checklist concluído já tem feedback concluído
        const podeFinalizar = evaluation?.status === "em_andamento"
            && completed.length > 0
            && completed.every((item) => item.feedback?.status === "concluido");
        if (el.evaluationFeedbackFinalize) {
            el.evaluationFeedbackFinalize.classList.toggle("hidden", !podeFinalizar);
        }

        setEvaluationMessage(el.evaluationFeedbackMessage);
    }

    function abrirFeedback(checklistId) {
        state.feedbackChecklistId = checklistId;
        renderFeedbackStage();
        el.evaluationStepFeedback.checked = true;
    }

    async function salvarFeedback(conclude = false) {
        const evaluation = state.avaliacaoSelecionada;
        const checklistId = Number(state.feedbackChecklistId);
        if (!evaluation || !checklistId) return;
        const content = el.evaluationFeedbackContent.value.trim();
        setEvaluationMessage(el.evaluationFeedbackMessage);
        try {
            const suffix = conclude ? "/feedback/concluir" : "/feedback";
            const feedback = await requestJson(`${EVALUATIONS_API_URL}/${evaluation.id}/checklists/${checklistId}${suffix}`, {
                method: conclude ? "POST" : "PUT",
                body: JSON.stringify({ conteudo: content }),
            });
            state.checklistsAvaliacao = state.checklistsAvaliacao.map((item) => item.checklistId === checklistId ? { ...item, feedback } : item);
            renderChecklistCards();
            renderFeedbackStage();
            showFeedback(conclude ? "Feedback concluído com sucesso." : "Feedback salvo com sucesso.");
        } catch (error) {
            setEvaluationMessage(el.evaluationFeedbackMessage, error.message);
        }
    }

    async function finalizarAvaliacao() {
        const evaluation = state.avaliacaoSelecionada;
        if (!evaluation || !el.evaluationFinalizeButton) return;
        el.evaluationFinalizeButton.disabled = true;
        el.evaluationFinalizeButton.textContent = "Finalizando...";
        setEvaluationMessage(el.evaluationFeedbackMessage);
        try {
            const updated = await requestJson(`${EVALUATIONS_API_URL}/${evaluation.id}/concluir`, {
                method: "POST",
            });
            state.avaliacaoSelecionada = updated;
            renderAvaliacaoSelecionada();
            state.avaliacoesCarregadas = false;
            await carregarAvaliacoes(true);
            showFeedback("Avaliação finalizada com sucesso.");
        } catch (error) {
            setEvaluationMessage(el.evaluationFeedbackMessage, error.message);
        } finally {
            el.evaluationFinalizeButton.disabled = false;
            el.evaluationFinalizeButton.textContent = "Finalizar avaliação";
        }
    }

    function renderAvaliacaoSelecionada() {
        const item = state.avaliacaoSelecionada;
        if (!item) return;
        el.evaluationSelectedAvatar.textContent = evaluationInitials(item.prestadorNome);
        el.evaluationSelectedName.textContent = item.prestadorNome;
        const statusText = item.status === "recusada"
            ? "Processo encerrado (termo recusado)"
            : item.status === "sem_posicionamento"
                ? "Processo encerrado (sem posicionamento) — pode ser reaberto a qualquer momento"
                : item.status === "sem_visita"
                    ? "Processo encerrado (sem visita) — pode ser reaberto a qualquer momento"
                    : item.status === "atendimento_centro_medico"
                        ? "Processo encerrado (atendimento pelo Centro médico/EVB)"
                        : item.status === "em_andamento"
                            ? "Processo em andamento"
                            : "Processo concluído";
        el.evaluationSelectedSubtitle.textContent = `${item.categoriaNome || "Sem categoria"} • Avaliação ${item.anoReferencia} • ${statusText}`;
        el.evaluationSelectedStage.textContent = evaluationStageLabel(item);
        el.evaluationSelectedStage.classList.toggle("is-rejected", item.status === "recusada");
        el.evaluationSelectedStage.classList.toggle("is-waiting", item.status === "sem_posicionamento" || item.status === "sem_visita");
        renderTermoAdesao();
        renderChecklistCards();
        renderFeedbackStage();
    }

    async function abrirAvaliacao(id) {
        try {
            const [evaluation, termData, checklistData] = await Promise.all([
                requestJson(`${EVALUATIONS_API_URL}/${id}`),
                requestJson(`${EVALUATIONS_API_URL}/${id}/termo`),
                requestJson(`${EVALUATIONS_API_URL}/${id}/checklists`),
            ]);
            state.avaliacaoSelecionada = evaluation;
            state.termoAdesao = termData.termo || null;
            state.checklistsAvaliacao = checklistData.checklists || [];
            state.checklistExpandedId = state.checklistsAvaliacao[0]?.checklistId || null;
            renderAvaliacaoSelecionada();
            el.evaluationProcessDetail.checked = true;
            if (evaluation.etapaAtual !== "termo_adesao") el.evaluationStepChecklist.checked = true;
            else el.evaluationStepTerm.checked = true;
        } catch (error) {
            showFeedback(error.message, "error");
        }
    }

    async function salvarTermoAdesao() {
        const evaluation = state.avaliacaoSelecionada;
        const position = Array.from(el.evaluationTermPositions).find((input) => input.checked)?.value;
        if (!evaluation) return;
        if (!position) {
            setEvaluationMessage(el.evaluationTermMessage, "Selecione o posicionamento do cadastro.");
            return;
        }
        const file = el.evaluationTermFile.files?.[0];
        // "Sem posicionamento" pode ser salvo sem anexar o documento do termo
        if (position !== "sem_posicionamento" && !file && !state.termoAdesao?.arquivo) {
            setEvaluationMessage(el.evaluationTermMessage, "Anexe o documento do termo de adesão.");
            return;
        }
        const formData = new FormData();
        formData.append("posicionamento", position);
        if (file) formData.append("arquivo", file);
        el.evaluationTermSaveButton.disabled = true;
        el.evaluationTermSaveButton.textContent = "Salvando...";
        setEvaluationMessage(el.evaluationTermMessage);
        try {
            const response = await fetch(`${EVALUATIONS_API_URL}/${evaluation.id}/termo`, {
                method: "PUT",
                headers: { Accept: "application/json" },
                body: formData,
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.erro || "Não foi possível salvar o termo.");
            state.termoAdesao = data;
            state.avaliacaoSelecionada.etapaAtual = data.avaliacaoEtapaAtual || "checklist";
            state.avaliacaoSelecionada.status = data.avaliacaoStatus || state.avaliacaoSelecionada.status;
            renderAvaliacaoSelecionada();
            state.avaliacoesCarregadas = false;
            await carregarAvaliacoes(true);
            if (data.avaliacaoStatus === "recusada") {
                showFeedback("Termo de adesão recusado. O processo foi encerrado.", "error");
            } else if (data.avaliacaoStatus === "sem_posicionamento") {
                showFeedback("Registrado sem posicionamento. O processo foi encerrado, mas pode ser reaberto e editado quando quiser.");
            } else if (data.avaliacaoStatus === "atendimento_centro_medico") {
                showFeedback("Atendimento pelo Centro médico/EVB registrado. O processo foi encerrado.");
            } else {
                el.evaluationStepChecklist.checked = true;
                showFeedback("Termo de adesão salvo com sucesso.");
            }
        } catch (error) {
            setEvaluationMessage(el.evaluationTermMessage, error.message);
        } finally {
            el.evaluationTermSaveButton.disabled = false;
            atualizarDicaTermoAdesao();
        }
    }

    function renderEstadoAvisosGlobais() {
        if (!el.docsEmailGlobalControl) return;

        const enabled = state.emailNotificationsEnabled;
        const loading = state.emailNotificationsLoading;
        el.docsEmailGlobalControl.classList.toggle("is-active", enabled === true);
        el.docsEmailGlobalControl.classList.toggle("is-paused", enabled === false);
        el.docsEmailGlobalButton.disabled = loading;

        if (loading) {
            el.docsEmailGlobalStatus.textContent = "Consultando envios...";
            el.docsEmailGlobalButton.textContent = "Aguarde...";
            return;
        }

        if (enabled === null) {
            el.docsEmailGlobalStatus.textContent = "Não foi possível consultar os envios";
            el.docsEmailGlobalButton.textContent = "Tentar novamente";
            return;
        }

        el.docsEmailGlobalStatus.textContent = enabled
            ? "Envios automáticos ativos"
            : "Todos os envios estão pausados";
        el.docsEmailGlobalButton.textContent = enabled
            ? "Pausar todos"
            : "Ativar todos";
    }

    async function carregarEstadoAvisosGlobais() {
        state.emailNotificationsLoading = true;
        renderEstadoAvisosGlobais();

        try {
            const result = await requestJson(EMAIL_SETTINGS_API_URL);
            state.emailNotificationsEnabled = Boolean(result.ativo);
        } catch (error) {
            state.emailNotificationsEnabled = null;
            showFeedback(error.message, "error");
        } finally {
            state.emailNotificationsLoading = false;
            renderEstadoAvisosGlobais();
        }
    }

    async function alternarAvisosGlobais() {
        if (state.emailNotificationsEnabled === null) {
            await carregarEstadoAvisosGlobais();
            return;
        }

        const enabled = !state.emailNotificationsEnabled;
        if (!enabled && !window.confirm("Deseja pausar os avisos de documentação para todos os cadastros?")) return;

        state.emailNotificationsLoading = true;
        renderEstadoAvisosGlobais();
        try {
            const result = await requestJson(EMAIL_SETTINGS_API_URL, {
                method: "PATCH",
                body: JSON.stringify({ ativo: enabled }),
            });
            state.emailNotificationsEnabled = Boolean(result.ativo);
            showFeedback(result.ativo
                ? "Os avisos de documentação foram ativados para todos."
                : "Os avisos de documentação foram pausados para todos.");
        } catch (error) {
            showFeedback(error.message, "error");
        } finally {
            state.emailNotificationsLoading = false;
            renderEstadoAvisosGlobais();
        }
    }

    async function enviarArquivoDocumentacao(id, input) {
        const arquivo = input.files?.[0];
        if (!arquivo) return;

        const area = input.closest(".docs-file-area");
        const botao = area.querySelector(".docs-file-button");
        const formData = new FormData();
        formData.append("arquivo", arquivo);
        botao.classList.add("uploading");
        botao.textContent = "Enviando...";
        input.disabled = true;

        try {
            const response = await fetch(`${DOCS_API_URL}/${id}/arquivo`, {
                method: "POST",
                headers: { Accept: "application/json" },
                body: formData,
            });
            const documento = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(documento.erro || "Não foi possível anexar o arquivo.");
            }

            aplicarDocumentoSalvo(documento);
            area.querySelector(".docs-file-name").textContent = documento.arquivo.nome;
            const download = area.querySelector(".docs-file-download");
            download.href = documento.arquivo.url;
            download.classList.remove("hidden");
            botao.textContent = "Substituir arquivo";
            showFeedback("Arquivo anexado com sucesso.");
        } catch (error) {
            botao.textContent = area.dataset.hasFile === "true" ? "Substituir arquivo" : "Anexar arquivo";
            showFeedback(error.message, "error");
        } finally {
            area.dataset.hasFile = area.querySelector(".docs-file-download").classList.contains("hidden") ? "false" : "true";
            botao.classList.remove("uploading");
            input.disabled = false;
            input.value = "";
        }
    }

    // busca somente os compromissos do periodo exibido na grade do calendario
    // (mes visivel + dias esmaecidos do mes anterior/seguinte), em vez da agenda
    // inteira — refeita sempre que o mes visivel muda
    async function carregarCompromissos() {
        try {
            const query = buildQueryString({
                ano: state.calendarCursor.getFullYear(),
                mes: state.calendarCursor.getMonth() + 1,
            });
            const dados = await requestJson(`${API_URL}${query}`);
            state.compromissos = Array.isArray(dados.registros) ? dados.registros : [];
            state.responsaveisDisponiveis = Array.isArray(dados.responsaveis) ? dados.responsaveis : [];
            refreshResponsavelFilter();
            renderCalendar();
            renderDay();
        } catch (error) {
            showFeedback(error.message, "error");
        }
    }

    // busca/status/categoria e paginação (por prestador) agora acontecem no
    // servidor — volta pra página 1 e refaz a consulta com os filtros atuais
    function filtrarDocumentacao() {
        state.docsPage = 1;
        carregarDocumentacao(true);
    }

    async function carregarDocumentacao(force = false) {
        if (state.documentacao && !force) {
            renderDocumentacao();
            return;
        }

        state.docsLoading = true;
        el.docsDoctorsList.innerHTML = `<div class="docs-empty">Carregando documentação...</div>`;

        try {
            const query = buildQueryString({
                pagina: state.docsPage,
                porPagina: state.docsPageSize,
                busca: el.docsSearchInput.value.trim(),
                status: el.docsStatusFilter.value,
                categoria: el.docsCategoryFilter.value,
            });
            state.documentacao = await requestJson(`${DOCS_API_URL}${query}`);
            state.docsPage = state.documentacao.pagina || 1;
            state.docsAlterados.clear();
            renderDocumentacao();
        } catch (error) {
            el.docsDoctorsList.innerHTML = `<div class="docs-empty">${escapeHtml(error.message)}</div>`;
        } finally {
            state.docsLoading = false;
        }
    }

    function documentosFiltrados() {
        const dados = state.documentacao?.registros || [];
        const status = el.docsStatusFilter.value;
        const busca = el.docsSearchInput.value.trim().toLowerCase();

        return dados.filter((item) => {
            const statusItem = (item.status || "").trim().toUpperCase();
            if (status && statusItem !== status) return false;
            if (!busca) return true;

            return [
                item.medico,
                item.nome,
                ...(item.valores || []),
            ].join(" ").toLowerCase().includes(busca);
        });
    }

    function medicosFiltrados() {
        const grupos = new Map();
        const statusFiltro = el.docsStatusFilter.value;
        const busca = el.docsSearchInput.value.trim().toLowerCase();
        const categoria = el.docsCategoryFilter.value;
        const mostrarDescredenciados = categoria === "descredenciados";
        const catalogo = new Map(
            (state.documentacao?.medicos || []).map((medico) => [medico.nome.toLowerCase(), medico])
        );

        if (!statusFiltro) {
            (state.documentacao?.medicos || []).forEach((medico) => {
                if (Boolean(medico.descredenciado) !== mostrarDescredenciados) return;
                if (!mostrarDescredenciados && categoria !== "todos" && (medico.tipo || "credenciado") !== categoria) return;
                if (busca && !medico.nome.toLowerCase().includes(busca)) return;
                grupos.set(medico.nome, {
                    id: medico.id,
                    nome: medico.nome,
                    tipo: medico.tipo || "credenciado",
                    descredenciado: Boolean(medico.descredenciado),
                    emailNotificacao: medico.emailNotificacao || "",
                    receberAvisos: Boolean(medico.receberAvisos),
                    motivoDescredenciamento: medico.motivoDescredenciamento || "",
                    arquivoDescredenciamento: medico.arquivoDescredenciamento || null,
                    documentos: [],
                    conformes: 0,
                    pendentes: 0,
                    notificados: 0,
                    naoIndicados: 0,
                });
            });
        }

        documentosFiltrados().forEach((item) => {
            const medico = item.medico || item.nome || "Sem médico informado";
            const cadastro = catalogo.get(medico.toLowerCase());
            const tipo = cadastro?.tipo || "credenciado";
            if (Boolean(cadastro?.descredenciado) !== mostrarDescredenciados) return;
            if (!mostrarDescredenciados && categoria !== "todos" && tipo !== categoria) return;
            if (!grupos.has(medico)) {
                grupos.set(medico, {
                    id: cadastro?.id || null,
                    nome: medico,
                    tipo,
                    descredenciado: Boolean(cadastro?.descredenciado),
                    emailNotificacao: cadastro?.emailNotificacao || "",
                    receberAvisos: Boolean(cadastro?.receberAvisos),
                    motivoDescredenciamento: cadastro?.motivoDescredenciamento || "",
                    arquivoDescredenciamento: cadastro?.arquivoDescredenciamento || null,
                    documentos: [],
                    conformes: 0,
                    pendentes: 0,
                    notificados: 0,
                });
            }

            const grupo = grupos.get(medico);
            grupo.documentos.push(item);
            if (item.naoIndicado) {
                grupo.naoIndicados += 1;
                return;
            }
            const status = (item.status || "").trim().toUpperCase();
            if (status === "CONFORME") grupo.conformes += 1;
            if (status === "PENDENTE") grupo.pendentes += 1;
            if (status === "NOTIFICADO") grupo.notificados += 1;
        });

        return Array.from(grupos.values()).sort((a, b) => a.nome.localeCompare(b.nome));
    }

    function atualizarContadorAlteracoes() {
        el.docsDirtyCount.classList.remove("saving", "saved", "error");

        if (state.docsSalvando.size > 0 || state.docsSaveTimers.size > 0) {
            el.docsDirtyCount.textContent = "Salvando...";
            el.docsDirtyCount.classList.add("saving");
        } else if (state.docsErros.size > 0) {
            el.docsDirtyCount.textContent = "Erro ao salvar — tente novamente";
            el.docsDirtyCount.classList.add("error");
        } else if (state.docsAlterados.size > 0) {
            el.docsDirtyCount.textContent = "Alterações pendentes...";
            el.docsDirtyCount.classList.add("saving");
        } else {
            el.docsDirtyCount.textContent = "Alterações salvas automaticamente";
            el.docsDirtyCount.classList.add("saved");
        }
    }

    function registrarAlteracaoDocumento(id, payload, row) {
        const atual = state.docsAlterados.get(id) || {};
        state.docsAlterados.set(id, { ...atual, ...payload });
        state.docsErros.delete(id);
        if (row) row.classList.add("edited");
        atualizarContadorAlteracoes();
    }

    function agendarSalvamentoDocumento(id, delay = 700) {
        const timerAnterior = state.docsSaveTimers.get(id);
        if (timerAnterior) clearTimeout(timerAnterior);

        const timer = window.setTimeout(() => {
            state.docsSaveTimers.delete(id);
            salvarDocumentoAutomaticamente(id);
        }, delay);

        state.docsSaveTimers.set(id, timer);
        atualizarContadorAlteracoes();
    }

    function salvarDocumentoAgora(id) {
        const timer = state.docsSaveTimers.get(id);
        if (timer) {
            clearTimeout(timer);
            state.docsSaveTimers.delete(id);
        }
        atualizarContadorAlteracoes();
        return salvarDocumentoAutomaticamente(id);
    }

    function aplicarDocumentoSalvo(documento) {
        const registros = state.documentacao?.registros || [];
        const index = registros.findIndex((item) => item.id === documento.id);
        if (index >= 0) registros[index] = documento;
        const resumo = state.documentacao?.resumo;
        if (resumo) {
            const avaliados = registros.filter((item) => !item.naoIndicado);
            resumo.total = avaliados.length;
            resumo.naoIndicados = registros.length - avaliados.length;
            resumo.conformes = avaliados.filter((item) => item.status === "CONFORME").length;
            resumo.pendentes = avaliados.filter((item) => item.status === "PENDENTE").length;
            resumo.notificados = avaliados.filter((item) => item.status === "NOTIFICADO").length;
            state.documentacao.percentualTexto = resumo.total
                ? `${(resumo.conformes / resumo.total * 100).toFixed(2).replace(".", ",")}%`
                : "0,00%";
            renderResumoDocumentacao();
        }

        const row = el.docsDoctorsList.querySelector(`[data-id="${documento.id}"]`);
        const statusButton = row?.querySelector('[data-action="choose-status"]');
        if (statusButton) {
            statusButton.textContent = documento.status || "-";
            statusButton.className = `docs-status-cell ${normalizarClasseStatus(documento.status)}`;
        }
        const naoIndicadoInput = row?.querySelector('input[data-field="naoIndicado"]');
        if (naoIndicadoInput) {
            naoIndicadoInput.checked = Boolean(documento.naoIndicado);
            row.classList.toggle("is-not-indicated", Boolean(documento.naoIndicado));
        }
    }

    async function salvarDocumentoAutomaticamente(id) {
        if (state.docsSalvando.has(id) || !state.docsAlterados.has(id)) return;

        state.docsSalvando.add(id);
        atualizarContadorAlteracoes();

        try {
            while (state.docsAlterados.has(id)) {
                const payload = state.docsAlterados.get(id);
                state.docsAlterados.delete(id);

                try {
                    const documentoSalvo = await requestJson(`${DOCS_API_URL}/${id}`, {
                        method: "PATCH",
                        body: JSON.stringify(payload),
                        keepalive: true,
                    });
                    aplicarDocumentoSalvo(documentoSalvo);
                    state.docsErros.delete(id);
                } catch (error) {
                    const maisRecentes = state.docsAlterados.get(id) || {};
                    state.docsAlterados.set(id, { ...payload, ...maisRecentes });
                    throw error;
                }
            }

            const row = el.docsDoctorsList.querySelector(`[data-id="${id}"]`);
            if (row) row.classList.remove("edited");
        } catch (error) {
            state.docsErros.add(id);
            showFeedback(`Não foi possível salvar automaticamente: ${error.message}`, "error");
        } finally {
            state.docsSalvando.delete(id);
            atualizarContadorAlteracoes();
        }
    }

    async function tentarSalvarDocumentosPendentes() {
        const ids = Array.from(state.docsAlterados.keys());
        await Promise.all(ids.map((id) => salvarDocumentoAutomaticamente(id)));
    }

    // O resumo (contadores/percentual/alerta de vencimento) vem pronto do
    // servidor — já considera a categoria selecionada, mas não a busca/status/
    // página atual, então não muda só porque o usuário navega entre páginas
    function renderResumoDocumentacao() {
        const resumo = state.documentacao?.resumo || {
            total: 0, conformes: 0, pendentes: 0, notificados: 0, naoIndicados: 0,
        };
        const total = resumo.total;
        const percentualStatus = (quantidade) => total
            ? `${((quantidade || 0) / total * 100).toFixed(2).replace(".", ",")}%`
            : "0,00%";
        const percentual = state.documentacao?.percentualTexto || percentualStatus(resumo.conformes);
        const metaIndicador = 75;
        const percentualNumerico = total ? (resumo.conformes / total) * 100 : 0;
        const metaAtingida = percentualNumerico >= metaIndicador;
        el.docsPercentText.innerHTML = `
            <span>Meta do indicador: <strong>${metaIndicador}%</strong></span>
            <span>Resultado geral: <strong>${percentual}</strong></span>
            <span class="docs-goal-status ${metaAtingida ? "is-achieved" : "is-pending"}">
                ${metaAtingida ? "Meta atingida" : "Meta não atingida"}
            </span>
        `;

        const cards = [
            ["Registros", resumo.total || 0, "total"],
            ["CONFORME", resumo.conformes || 0, "conforme"],
            ["PENDENTE", resumo.pendentes || 0, "pendente"],
            ["NOTIFICADO", resumo.notificados || 0, "notificado"],
            ["NÃO INDICADOS", resumo.naoIndicados || 0, "nao-indicado"],
            ["CONFORMES (%)", percentual, "conforme"],
            ["PENDENTES (%)", percentualStatus(resumo.pendentes), "pendente"],
            ["NOTIFICADOS (%)", percentualStatus(resumo.notificados), "notificado"],
        ];

        el.docsSummary.innerHTML = cards.map(([label, value, status]) => `
            <div class="docs-summary-card ${status}">
                <span>${label}</span>
                <strong>${value}</strong>
            </div>
        `).join("");

        renderAvisoVencimentoDocumentos(state.documentacao?.avisoVencimento || []);
    }

    function diasAteVencimento(valor) {
        const [ano, mes, dia] = String(valor || "").split("-").map(Number);
        if (!ano || !mes || !dia) return null;
        const vencimento = Date.UTC(ano, mes - 1, dia);
        const agora = new Date();
        const hoje = Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate());
        return Math.ceil((vencimento - hoje) / 86400000);
    }

    function renderAvisoVencimentoDocumentos(registros) {
        const proximos = registros
            .filter((item) => !item.naoIndicado && !item.semValidade)
            .map((item) => ({
                item,
                dias: diasAteVencimento(item.valores?.[2]),
            }))
            .filter(({ dias }) => dias !== null && dias >= 0 && dias <= 60)
            .sort((a, b) => a.dias - b.dias);

        if (!proximos.length) {
            el.docsExpiryAlert.classList.add("hidden");
            el.docsExpiryAlert.innerHTML = "";
            return;
        }

        const itens = proximos.slice(0, 5).map(({ item, dias }) => {
            const nome = item.medico || item.nome || item.valores?.[0] || "Cadastro sem nome";
            const documento = item.documento || item.valores?.[1] || "Documento";
            const prazo = dias === 0 ? "vence hoje" : `vence em ${dias} dia${dias === 1 ? "" : "s"}`;
            return `<li><strong>${escapeHtml(documento)}</strong> — ${escapeHtml(nome)} <span>${prazo}</span></li>`;
        }).join("");
        const restantes = proximos.length - 5;

        el.docsExpiryAlert.innerHTML = `
            <span class="docs-expiry-icon" aria-hidden="true">!</span>
            <div>
                <strong>${proximos.length} documento${proximos.length === 1 ? "" : "s"} próximo${proximos.length === 1 ? "" : "s"} do vencimento</strong>
                <p>Documentos com vencimento previsto para os próximos 60 dias:</p>
                <ul>${itens}</ul>
                ${restantes > 0 ? `<small>Mais ${restantes} documento${restantes === 1 ? "" : "s"} nessa situação.</small>` : ""}
            </div>
        `;
        el.docsExpiryAlert.classList.remove("hidden");
    }

    // busca/status/categoria e paginação (por prestador) já vêm aplicadas do
    // servidor — medicosFiltrados() só reagrupa os documentos da página atual
    function renderDocumentacao() {
        renderResumoDocumentacao();
        const medicosPagina = medicosFiltrados();
        const totalDocs = medicosPagina.reduce((total, medico) => total + medico.documentos.length, 0);
        const totalPrestadores = state.documentacao?.totalPrestadores ?? medicosPagina.length;
        const totalPaginas = state.documentacao?.totalPaginas || 1;

        atualizarContadorAlteracoes();
        el.docsResultCount.textContent = `${totalPrestadores} cadastro${totalPrestadores === 1 ? "" : "s"} e ${totalDocs} documento${totalDocs === 1 ? "" : "s"} encontrados.`;
        renderPaginationBar(el.docsPagination, el.docsPageInfo, el.docsPrevPage, el.docsNextPage, state.docsPage, totalPaginas, totalPrestadores);

        if (medicosPagina.length === 0) {
            el.docsDoctorsList.innerHTML = `<div class="docs-empty">Nenhum registro encontrado para os filtros atuais.</div>`;
            return;
        }

        el.docsDoctorsList.innerHTML = medicosPagina.map((medico, index) => renderMedicoCard(medico, index)).join("");

        el.docsDoctorsList.querySelectorAll('[contenteditable="true"]').forEach((cell) => {
            cell.addEventListener("input", () => {
                const row = cell.closest(".docs-document-row");
                const id = Number(row.dataset.id);
                const field = cell.dataset.field;
                registrarAlteracaoDocumento(id, { [field]: cell.textContent.trim() }, row);
                agendarSalvamentoDocumento(id);
                if (cell.classList.contains("docs-status-cell")) {
                    cell.className = `docs-status-cell ${normalizarClasseStatus(cell.textContent)}`;
                    cell.dataset.label = cell.textContent.trim() || "-";
                }
            });
            cell.addEventListener("blur", () => {
                const row = cell.closest(".docs-document-row");
                salvarDocumentoAgora(Number(row.dataset.id));
            });
        });

        el.docsDoctorsList.querySelectorAll('input[data-field]').forEach((input) => {
            input.addEventListener("change", () => {
                const row = input.closest(".docs-document-row");
                const id = Number(row.dataset.id);
                const current = {
                    [input.dataset.field]: input.type === "checkbox" ? input.checked : input.value,
                };

                if (input.dataset.field === "semValidade") {
                    const dateInput = row.querySelector('input[data-field="data_vencimento"]');
                    const notificationInput = row.querySelector('input[data-field="data_maxima_notificacao"]');
                    dateInput.disabled = input.checked;
                    if (input.checked) {
                        dateInput.value = "";
                        notificationInput.value = "";
                        current.data_vencimento = "";
                        current.data_maxima_notificacao = "";
                    }
                }

                if (input.dataset.field === "data_vencimento") {
                    const semValidadeInput = row.querySelector('input[data-field="semValidade"]');
                    const notificationInput = row.querySelector('input[data-field="data_maxima_notificacao"]');
                    const semValidadeAutomatica = !input.value;
                    const dataNotificacao = adicionarDiasDataISO(input.value, 60);
                    semValidadeInput.checked = semValidadeAutomatica;
                    notificationInput.value = dataNotificacao;
                    input.disabled = semValidadeAutomatica;
                    current.semValidade = semValidadeAutomatica;
                    current.data_maxima_notificacao = dataNotificacao;
                }

                if (input.dataset.field === "naoIndicado") {
                    row.classList.toggle("is-not-indicated", input.checked);
                }

                registrarAlteracaoDocumento(id, current, row);
                salvarDocumentoAutomaticamente(id);
            });
        });

        el.docsDoctorsList.querySelectorAll(".docs-file-input").forEach((input) => {
            input.addEventListener("change", () => {
                const row = input.closest(".docs-document-row");
                enviarArquivoDocumentacao(Number(row.dataset.id), input);
            });
        });

        el.docsDoctorsList.querySelectorAll('[data-action="toggle-doctor"]').forEach((button) => {
            button.addEventListener("click", () => {
                const card = button.closest(".docs-doctor-card");
                const open = card.classList.toggle("open");
                button.setAttribute("aria-expanded", String(open));
                button.title = open ? "Fechar documentos" : "Abrir documentos";
            });
        });

        el.docsDoctorsList.querySelectorAll('[data-action="add-doc"]').forEach((button) => {
            button.addEventListener("click", () => criarDocumentoParaMedico(button.dataset.medico));
        });

        el.docsDoctorsList.querySelectorAll('[data-action="save-provider-email"]').forEach((button) => {
            button.addEventListener("click", () => salvarEmailMedico(button));
        });

        el.docsDoctorsList.querySelectorAll('[data-action="toggle-provider-notifications"]').forEach((button) => {
            button.addEventListener("click", () => alternarAvisosMedico(button));
        });

        el.docsDoctorsList.querySelectorAll('[data-action="delete-docs"]').forEach((button) => {
            button.addEventListener("click", () => excluirRegistroDocumentacao(Number(button.dataset.id)));
        });

        el.docsDoctorsList.querySelectorAll('[data-action="delete-doctor"]').forEach((button) => {
            button.addEventListener("click", () => {
                const medico = medicosPagina[Number(button.dataset.index)];
                if (medico) excluirMedicoCredenciado(medico);
            });
        });

        el.docsDoctorsList.querySelectorAll('[data-action="toggle-disaccredited"]').forEach((button) => {
            button.addEventListener("click", () => {
                const medico = medicosPagina[Number(button.dataset.index)];
                if (medico) alterarSituacaoCredenciamento(medico);
            });
        });

        el.docsDoctorsList.querySelectorAll('[data-action="choose-status"]').forEach((button) => {
            button.addEventListener("click", () => abrirSeletorStatus(Number(button.dataset.id)));
        });

    }

    function renderMedicoCard(medico, index) {
        const total = medico.documentos.length;
        const firstStatuses = [
            medico.notificados ? `<span class="docs-status-badge notificado">${medico.notificados} notificado${medico.notificados === 1 ? "" : "s"}</span>` : "",
            medico.pendentes ? `<span class="docs-status-badge pendente">${medico.pendentes} pendente${medico.pendentes === 1 ? "" : "s"}</span>` : "",
            medico.conformes ? `<span class="docs-status-badge conforme">${medico.conformes} conforme${medico.conformes === 1 ? "" : "s"}</span>` : "",
            medico.naoIndicados ? `<span class="docs-status-badge nao-indicado">${medico.naoIndicados} não indicado${medico.naoIndicados === 1 ? "" : "s"}</span>` : "",
        ].filter(Boolean).join("");

        return `
            <article class="docs-doctor-card${medico.descredenciado ? " is-disaccredited" : ""}">
                <div class="docs-doctor-head">
                    <div>
                        <h3>${escapeHtml(medico.nome)}</h3>
                        <span class="docs-doctor-type">${DOCTOR_TYPE_LABELS[medico.tipo] || "Méd. credenciado"}</span>
                        <p>${total} documento${total === 1 ? "" : "s"} cadastrado${total === 1 ? "" : "s"}</p>
                        <div class="docs-provider-email">
                            <label for="provider-email-${medico.id}">E-mail para avisos</label>
                            <div>
                                <input id="provider-email-${medico.id}" type="email" maxlength="255" value="${escapeHtml(medico.emailNotificacao || "")}" placeholder="medico@exemplo.com.br">
                                <button class="btn" data-action="save-provider-email" data-id="${medico.id}" type="button">Salvar e-mail</button>
                            </div>
                            <div class="docs-provider-notification-control${medico.receberAvisos ? " is-active" : " is-paused"}">
                                <span>${!medico.emailNotificacao
                                    ? "Cadastre um e-mail para ativar os avisos"
                                    : medico.receberAvisos
                                        ? "Avisos ativos para este cadastro"
                                        : "Avisos pausados para este cadastro"}</span>
                                <button class="docs-provider-notification-button" data-action="toggle-provider-notifications" data-id="${medico.id}" data-enabled="${medico.receberAvisos ? "true" : "false"}" type="button" ${medico.emailNotificacao ? "" : "disabled"}>
                                    ${medico.receberAvisos ? "Pausar" : "Ativar"}
                                </button>
                            </div>
                        </div>
                        ${medico.descredenciado ? `
                            <div class="docs-disaccredit-details">
                                <strong>Motivo:</strong>
                                <span>${escapeHtml(medico.motivoDescredenciamento || "Não informado")}</span>
                                ${medico.arquivoDescredenciamento ? `<a href="${escapeHtml(medico.arquivoDescredenciamento.url)}">Baixar documento do descredenciamento</a>` : ""}
                            </div>
                        ` : ""}
                        <div class="docs-doctor-statuses">${firstStatuses}</div>
                    </div>
                    <div class="docs-doctor-actions">
                        <button class="docs-disaccredit-btn${medico.descredenciado ? " is-restore" : ""}" data-action="toggle-disaccredited" data-index="${index}" type="button">
                            ${medico.descredenciado ? "Recredenciar" : "Descredenciar"}
                        </button>
                        <button class="docs-doctor-delete" data-action="delete-doctor" data-index="${index}" type="button" title="Apagar cadastro e todos os documentos" aria-label="Apagar ${escapeHtml(medico.nome)} e todos os documentos">🗑</button>
                        <button class="docs-doctor-toggle" data-action="toggle-doctor" type="button" title="Abrir documentos" aria-label="Abrir ou fechar documentos" aria-expanded="false">▼</button>
                    </div>
                </div>
                <div class="docs-documents">
                    <div class="docs-expanded-actions">
                        <button class="docs-add-document-btn" data-action="add-doc" data-medico="${escapeHtml(medico.nome)}" type="button">
                            <span aria-hidden="true">+</span>
                            Adicionar documento
                        </button>
                    </div>
                    <div class="docs-documents-head">
                        <span>Documento</span>
                        <span>Vencimento</span>
                        <span>Notificação</span>
                        <span>Status</span>
                        <span>Documentação</span>
                        <span>Ações</span>
                    </div>
                    ${medico.documentos.map((item) => renderDocumentoRow(item, medico.nome)).join("")}
                </div>
            </article>
        `;
    }

    function renderDocumentoRow(item, medicoNome) {
        const valores = item.valores || [];
        const pendente = state.docsAlterados.get(item.id) || {};
        const documento = pendente.documento ?? valores[1] ?? "";
        const dataVencimento = pendente.data_vencimento ?? valores[2] ?? "";
        const dataNotificacao = pendente.data_maxima_notificacao ?? valores[3] ?? "";
        const status = pendente.status ?? valores[4] ?? "";
        const documentacao = pendente.documentacao ?? valores[7] ?? "";
        const semValidade = pendente.semValidade ?? (item.semValidade || !dataVencimento);
        const naoIndicado = pendente.naoIndicado ?? Boolean(item.naoIndicado);
        const arquivo = item.arquivo || null;

        return `
            <div class="docs-document-row${state.docsAlterados.has(item.id) ? " edited" : ""}${naoIndicado ? " is-not-indicated" : ""}" data-id="${item.id}">
                <div class="docs-document-name" contenteditable="true" data-field="documento" spellcheck="false">${escapeHtml(documento)}</div>
                <div class="docs-file-area" data-has-file="${arquivo ? "true" : "false"}">
                    <input class="docs-file-input" id="docsFile${item.id}" type="file">
                    <span class="docs-file-name" title="${arquivo ? escapeHtml(arquivo.nome) : "Nenhum arquivo anexado"}">${arquivo ? escapeHtml(arquivo.nome) : "Nenhum arquivo anexado"}</span>
                    <div class="docs-file-actions">
                        <label class="docs-file-button" for="docsFile${item.id}">${arquivo ? "Substituir" : "Anexar arquivo"}</label>
                        <a class="docs-file-download${arquivo ? "" : " hidden"}" href="${arquivo ? escapeHtml(arquivo.url) : "#"}">Baixar</a>
                    </div>
                </div>
                <div class="docs-date-field">
                    <input type="date" data-field="data_vencimento" value="${escapeHtml(dataVencimento)}" ${semValidade ? "disabled" : ""}>
                    <label><input type="checkbox" data-field="semValidade" ${semValidade ? "checked" : ""}> Sem validade</label>
                </div>
                <input class="docs-date-input" type="date" data-field="data_maxima_notificacao" value="${escapeHtml(dataNotificacao)}">
                <button class="docs-status-cell ${normalizarClasseStatus(status)}" data-action="choose-status" data-id="${item.id}" type="button" title="Clique para alterar o status">${escapeHtml(status || "-")}</button>
                <label class="docs-not-indicated-field">
                    <input type="checkbox" data-field="naoIndicado" ${naoIndicado ? "checked" : ""}>
                    Não indicado
                </label>
                <div class="docs-documentation-field">
                    <div contenteditable="true" data-field="documentacao" spellcheck="false">${escapeHtml(documentacao)}</div>
                </div>
                <div class="docs-action-cell">
                    <button class="docs-delete-btn" data-action="delete-docs" data-id="${item.id}" type="button" title="Apagar documento" aria-label="Apagar documento">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l1 2h4v2H4V5h4l1-2Zm-2 6h10l-1 11H8L7 9Zm3 2v7h2v-7h-2Zm4 0v7h2v-7h-2Z"/></svg>
                        <span>Apagar</span>
                    </button>
                </div>
            </div>
        `;
    }

    function normalizarClasseStatus(valor) {
        return (valor || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-");
    }

    function abrirModalMedico() {
        el.doctorForm.reset();
        el.doctorFormError.textContent = "";
        el.doctorFormError.classList.add("hidden");
        el.doctorOverlay.classList.add("open");
        window.setTimeout(() => el.doctorName.focus(), 50);
    }

    function fecharModalMedico() {
        el.doctorOverlay.classList.remove("open");
    }

    async function criarRegistroDocumentacao(event) {
        event.preventDefault();
        const nome = el.doctorName.value.trim();
        const tipo = el.doctorType.value;
        const emailNotificacao = el.doctorEmail.value.trim();
        if (!nome) return;

        try {
            const novo = await requestJson(DOCTORS_API_URL, {
                method: "POST",
                body: JSON.stringify({ nome, tipo, emailNotificacao }),
            });

            fecharModalMedico();
            el.docsCategoryFilter.value = tipo;
            state.docsPage = 1;
            await carregarDocumentacao(true);
            showFeedback("Cadastro adicionado. Abra a seta para incluir documentos.");

            window.setTimeout(() => {
                const medicos = medicosFiltrados();
                const index = medicos.findIndex((item) => item.id === novo.id);
                if (index >= 0) {
                    state.docsPage = Math.floor(index / state.docsPageSize) + 1;
                    renderDocumentacao();
                }
            }, 120);
        } catch (error) {
            el.doctorFormError.textContent = error.message;
            el.doctorFormError.classList.remove("hidden");
            showFeedback(error.message, "error");
        }
    }

    async function salvarEmailMedico(button) {
        const providerId = Number(button.dataset.id);
        const container = button.closest(".docs-provider-email");
        const input = container.querySelector('input[type="email"]');
        const emailNotificacao = input.value.trim();
        const medico = state.documentacao?.medicos?.find((item) => Number(item.id) === providerId);
        const receberAvisos = medico?.emailNotificacao
            ? Boolean(medico.receberAvisos)
            : Boolean(emailNotificacao);
        button.disabled = true;
        button.textContent = "Salvando...";

        try {
            await requestJson(`${DOCTORS_API_URL}/${providerId}`, {
                method: "PATCH",
                body: JSON.stringify({
                    emailNotificacao,
                    receberAvisos: emailNotificacao ? receberAvisos : false,
                }),
            });
            await carregarDocumentacao(true);
            showFeedback(emailNotificacao ? "E-mail de avisos atualizado." : "E-mail de avisos removido.");
        } catch (error) {
            showFeedback(error.message, "error");
            button.disabled = false;
            button.textContent = "Salvar e-mail";
        }
    }

    async function alternarAvisosMedico(button) {
        const providerId = Number(button.dataset.id);
        const medico = state.documentacao?.medicos?.find((item) => Number(item.id) === providerId);
        if (!medico?.emailNotificacao) {
            showFeedback("Cadastre um e-mail antes de ativar os avisos.", "error");
            return;
        }

        const enabled = button.dataset.enabled !== "true";
        button.disabled = true;
        button.textContent = enabled ? "Ativando..." : "Pausando...";

        try {
            await requestJson(`${DOCTORS_API_URL}/${providerId}`, {
                method: "PATCH",
                body: JSON.stringify({
                    emailNotificacao: medico.emailNotificacao,
                    receberAvisos: enabled,
                }),
            });
            await carregarDocumentacao(true);
            showFeedback(enabled
                ? `Avisos ativados para ${medico.nome}.`
                : `Avisos pausados para ${medico.nome}.`);
        } catch (error) {
            button.disabled = false;
            button.textContent = enabled ? "Ativar" : "Pausar";
            showFeedback(error.message, "error");
        }
    }

    async function alterarSituacaoCredenciamento(medico) {
        if (!medico.descredenciado) {
            abrirFormularioDescredenciamento(medico);
            return;
        }

        const confirmar = window.confirm(
            `Deseja recredenciar o cadastro “${medico.nome}”? Nenhum documento será apagado.`
        );
        if (!confirmar) return;

        try {
            await requestJson(`${DOCTORS_API_URL}/${medico.id}`, {
                method: "PATCH",
                body: JSON.stringify({ descredenciado: false }),
            });
            await carregarDocumentacao(true);
            showFeedback("Cadastro recredenciado com sucesso.");
        } catch (error) {
            showFeedback(error.message, "error");
        }
    }

    function abrirFormularioDescredenciamento(medico) {
        state.disaccreditDoctor = medico;
        el.disaccreditForm.reset();
        el.disaccreditDoctorName.textContent = medico.nome;
        el.disaccreditFormError.textContent = "";
        el.disaccreditFormError.classList.add("hidden");
        el.disaccreditOverlay.classList.add("open");
        window.setTimeout(() => el.disaccreditReason.focus(), 50);
    }

    function fecharFormularioDescredenciamento() {
        state.disaccreditDoctor = null;
        el.disaccreditOverlay.classList.remove("open");
        el.disaccreditForm.reset();
    }

    async function salvarDescredenciamento(event) {
        event.preventDefault();
        const medico = state.disaccreditDoctor;
        const motivo = el.disaccreditReason.value.trim();
        if (!medico || !motivo) return;

        const formData = new FormData();
        formData.append("descredenciado", "true");
        formData.append("motivo", motivo);
        const arquivo = el.disaccreditFile.files?.[0];
        if (arquivo) formData.append("arquivo", arquivo);

        try {
            const response = await fetch(`${DOCTORS_API_URL}/${medico.id}`, {
                method: "PATCH",
                headers: { Accept: "application/json" },
                body: formData,
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.erro || "Não foi possível descredenciar o cadastro.");

            fecharFormularioDescredenciamento();
            await carregarDocumentacao(true);
            showFeedback("Cadastro movido para Descredenciados.");
        } catch (error) {
            el.disaccreditFormError.textContent = error.message;
            el.disaccreditFormError.classList.remove("hidden");
        }
    }

    async function criarDocumentoParaMedico(medico) {
        try {
            const novo = await requestJson(DOCS_API_URL, {
                method: "POST",
                body: JSON.stringify({
                    nome_medico: medico,
                    documento: "Novo documento",
                }),
            });

            await carregarDocumentacao(true);
            state.docsPage = Math.max(1, state.docsPage);
            renderDocumentacao();
            showFeedback("Documento adicionado ao médico.");

            window.setTimeout(() => {
                const row = el.docsDoctorsList.querySelector(`[data-id="${novo.id}"]`);
                if (!row) return;
                const card = row.closest(".docs-doctor-card");
                if (card) card.classList.add("open");
                row.scrollIntoView({ behavior: "smooth", block: "center" });
                const firstCell = row.querySelector('[contenteditable="true"]');
                if (firstCell) firstCell.focus();
            }, 120);
        } catch (error) {
            showFeedback(error.message, "error");
        }
    }

    async function excluirRegistroDocumentacao(id) {
        const confirmar = window.confirm("Deseja apagar este registro da documentação?");
        if (!confirmar) return;

        try {
            await requestJson(`${DOCS_API_URL}/${id}`, { method: "DELETE" });
            state.docsAlterados.delete(id);
            await carregarDocumentacao(true);
            showFeedback("Registro apagado com sucesso.");
        } catch (error) {
            showFeedback(error.message, "error");
        }
    }

    async function excluirMedicoCredenciado(medico) {
        const total = medico.documentos.length;
        const confirmar = window.confirm(
            `Deseja apagar ${medico.nome} e todos os seus ${total} documento${total === 1 ? "" : "s"}?`
        );
        if (!confirmar) return;

        try {
            await requestJson(medico.id ? `${DOCTORS_API_URL}/${medico.id}` : `${DOCS_API_URL}/medico`, {
                method: "DELETE",
                body: JSON.stringify({
                    ids: medico.documentos.map((documento) => documento.id),
                }),
            });
            medico.documentos.forEach((documento) => state.docsAlterados.delete(documento.id));
            await carregarDocumentacao(true);
            showFeedback("Cadastro e documentos apagados com sucesso.");
        } catch (error) {
            showFeedback(error.message, "error");
        }
    }

    function abrirSeletorStatus(id) {
        state.statusEditingId = id;
        el.statusOverlay.classList.add("open");
    }

    function fecharSeletorStatus() {
        state.statusEditingId = null;
        el.statusOverlay.classList.remove("open");
    }

    async function escolherStatusDocumento(status) {
        if (!state.statusEditingId) return;
        const id = state.statusEditingId;
        registrarAlteracaoDocumento(id, { status });
        fecharSeletorStatus();
        await salvarDocumentoAutomaticamente(id);
    }

    function renderCalendar() {
        const cursor = state.calendarCursor;
        el.calMonthLabel.textContent = `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`;
        el.calGrid.innerHTML = "";

        DOW.forEach((day) => {
            const cell = document.createElement("div");
            cell.className = "dow";
            cell.textContent = day;
            el.calGrid.appendChild(cell);
        });

        const firstOfMonth = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
        const startWeekday = firstOfMonth.getDay();
        const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
        const daysInPrevMonth = new Date(cursor.getFullYear(), cursor.getMonth(), 0).getDate();
        const cellsCount = Math.ceil((startWeekday + daysInMonth) / 7) * 7;
        const todayISO = toISODate(new Date());

        for (let i = 0; i < cellsCount; i += 1) {
            const dayNum = i - startWeekday + 1;
            let cellDate;
            let muted = false;

            if (dayNum < 1) {
                cellDate = new Date(cursor.getFullYear(), cursor.getMonth() - 1, daysInPrevMonth + dayNum);
                muted = true;
            } else if (dayNum > daysInMonth) {
                cellDate = new Date(cursor.getFullYear(), cursor.getMonth() + 1, dayNum - daysInMonth);
                muted = true;
            } else {
                cellDate = new Date(cursor.getFullYear(), cursor.getMonth(), dayNum);
            }

            const iso = toISODate(cellDate);
            const cell = document.createElement("button");
            cell.type = "button";
            cell.className = `cal-day selectable${muted ? " muted" : ""}${iso === todayISO ? " today" : ""}${iso === state.selectedDate ? " selected" : ""}`;
            cell.textContent = cellDate.getDate();

            if (state.compromissos.some((item) => item.data === iso && item.status !== "cancelado")) {
                const mark = document.createElement("span");
                mark.className = "mark";
                cell.appendChild(mark);
            }

            cell.addEventListener("click", () => {
                state.selectedDate = iso;
                if (muted) {
                    state.calendarCursor = new Date(cellDate.getFullYear(), cellDate.getMonth(), 1);
                    carregarCompromissos();
                } else {
                    renderCalendar();
                    renderDay();
                }
            });

            el.calGrid.appendChild(cell);
        }
    }

    let pickerYear = state.calendarCursor.getFullYear();

    function renderMonthYearPicker() {
        el.myYearLabel.textContent = pickerYear;
        el.myGrid.innerHTML = "";

        MONTHS.forEach((month, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = month.slice(0, 3);
            if (pickerYear === state.calendarCursor.getFullYear() && index === state.calendarCursor.getMonth()) {
                button.classList.add("current");
            }
            button.addEventListener("click", () => {
                state.calendarCursor = new Date(pickerYear, index, 1);
                carregarCompromissos();
                closeMonthYearPicker();
            });
            el.myGrid.appendChild(button);
        });
    }

    function openMonthYearPicker() {
        pickerYear = state.calendarCursor.getFullYear();
        renderMonthYearPicker();
        el.myPicker.classList.add("open");
    }

    function closeMonthYearPicker() {
        el.myPicker.classList.remove("open");
    }

    // as opcoes vem do servidor (responsaveisDisponiveis), independente do mes
    // visivel — assim a lista nao muda conforme o usuario navega pelo calendario
    function refreshResponsavelFilter() {
        const responsaveis = (state.responsaveisDisponiveis || []).slice().sort();
        const current = el.filterResponsavel.value;
        el.filterResponsavel.innerHTML = '<option value="">Todos</option>' + responsaveis.map((item) => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join("");
        el.filterResponsavel.value = responsaveis.includes(current) ? current : "";
        el.respList.innerHTML = responsaveis.map((item) => `<option value="${escapeHtml(item)}">`).join("");
    }

    function compromissoFiltrado(item) {
        const searchTerm = el.searchInput.value.trim().toLowerCase();
        const responsavel = el.filterResponsavel.value;
        const status = el.filterStatus.value;

        if (item.data !== state.selectedDate) return false;
        if (responsavel && item.responsavel !== responsavel) return false;
        if (status && item.status !== status) return false;
        if (!searchTerm) return true;

        return [item.titulo, item.descricao, item.local, item.responsavel]
            .some((value) => (value || "").toLowerCase().includes(searchTerm));
    }

    // converte "9:00", "09:00", "9:00:" ou "09:00:00" em minutos desde 00:00,
    // para ordenar pelo horário real e não pelo texto
    // (como texto, "11:00" viria antes de "9:00")
    function horaParaMinutos(hora) {
        const match = String(hora || "").trim().match(/^(\d{1,2}):(\d{2})/);
        if (!match) return Number.MAX_SAFE_INTEGER; // sem hora válida vai para o fim
        return Number(match[1]) * 60 + Number(match[2]);
    }

    // padroniza qualquer variação de hora ("9:00", "9:00:", "09:00:00") para "HH:MM"
    function normalizarHora(hora) {
        const match = String(hora || "").trim().match(/^(\d{1,2}):(\d{2})/);
        if (!match) return "";
        return `${match[1].padStart(2, "0")}:${match[2]}`;
    }

    function renderDay() {
        const dateObj = parseISODate(state.selectedDate);
        el.selectedDateTitle.textContent = `${WEEKDAY_FULL[dateObj.getDay()]}, ${dateObj.getDate()} de ${MONTHS[dateObj.getMonth()].toLowerCase()}`;
        el.selectedDateSub.textContent = String(dateObj.getFullYear());

        const items = state.compromissos
            .filter(compromissoFiltrado)
            .sort((a, b) =>
                horaParaMinutos(a.horaInicio) - horaParaMinutos(b.horaInicio)
                || horaParaMinutos(a.horaFim) - horaParaMinutos(b.horaFim)
            );

        el.daySummary.textContent = items.length === 0
            ? "Nenhum compromisso encontrado para os filtros atuais."
            : `${items.length} compromisso${items.length > 1 ? "s" : ""} nesta data.`;

        el.apptList.innerHTML = "";

        if (items.length === 0) {
            el.apptList.innerHTML = `
                <div class="empty-state">
                    <h3>Nada agendado neste dia</h3>
                    <p>Use o botão Novo compromisso para incluir um horário.</p>
                    <button class="btn btn-primary" id="emptyAddBtn" type="button">Novo compromisso</button>
                </div>
            `;
            document.getElementById("emptyAddBtn").addEventListener("click", () => openModal());
            return;
        }

        items.forEach((item) => {
            const card = document.createElement("article");
            card.className = "appointment-card";
            const descricao = item.descricao || "";
            const descricaoLonga = descricao.length > 180;
            const descricaoResumo = descricaoLonga ? `${descricao.slice(0, 180).trim()}...` : descricao;

            const statusOptions = Object.entries(STATUS_LABELS)
                .map(([status, label]) => `<option value="${status}" ${status === item.status ? "selected" : ""}>${label}</option>`)
                .join("");

            card.innerHTML = `
                <div class="time-box">
                    <strong>${escapeHtml(normalizarHora(item.horaInicio) || "--:--")}</strong>
                    <span>${item.horaFim ? `até ${escapeHtml(normalizarHora(item.horaFim))}` : "sem fim"}</span>
                </div>
                <div class="appointment-body">
                    <h3>${escapeHtml(item.titulo)}</h3>
                    <div class="appointment-meta">
                        ${item.responsavel ? `<span>Responsável: ${escapeHtml(item.responsavel)}</span>` : ""}
                        ${item.local ? `<span>Local: ${escapeHtml(item.local)}</span>` : ""}
                    </div>
                    ${descricao ? `
                        <div class="appointment-desc-wrap">
                            <p class="appointment-desc" data-full="${escapeHtml(descricao)}" data-short="${escapeHtml(descricaoResumo)}">${escapeHtml(descricaoResumo)}</p>
                            ${descricaoLonga ? `<button class="desc-toggle" data-action="toggle-desc" type="button">Ver mais</button>` : ""}
                        </div>
                    ` : ""}
                </div>
                <div class="appointment-actions">
                    <select class="appointment-status-select stamp ${escapeHtml(item.status)}" data-action="status-select" data-id="${item.id}" aria-label="Alterar status do compromisso">
                        ${statusOptions}
                    </select>
                    <div class="appointment-direct-actions">
                        <button class="icon-btn" data-action="edit" data-id="${item.id}" type="button">Editar</button>
                        <button class="icon-btn danger-text" data-action="delete" data-id="${item.id}" type="button">Excluir</button>
                    </div>
                </div>
            `;
            el.apptList.appendChild(card);
        });

        el.apptList.querySelectorAll('[data-action="toggle-desc"]').forEach((button) => {
            button.addEventListener("click", () => {
                const wrapper = button.closest(".appointment-desc-wrap");
                const description = wrapper.querySelector(".appointment-desc");
                const expanded = wrapper.classList.toggle("expanded");

                description.textContent = expanded ? description.dataset.full : description.dataset.short;
                button.textContent = expanded ? "Ver menos" : "Ver mais";
            });
        });

        el.apptList.querySelectorAll('[data-action="edit"]').forEach((button) => {
            button.addEventListener("click", () => openModal(Number(button.dataset.id)));
        });

        el.apptList.querySelectorAll('[data-action="delete"]').forEach((button) => {
            button.addEventListener("click", () => {
                state.deletingId = Number(button.dataset.id);
                el.confirmOverlay.classList.add("open");
            });
        });

        el.apptList.querySelectorAll('[data-action="status-select"]').forEach((select) => {
            select.addEventListener("change", () => alterarStatus(Number(select.dataset.id), select.value));
        });
    }

    function openModal(id) {
        el.apptForm.reset();
        limparErroCompromisso();
        el.fData.value = state.selectedDate;
        el.fStatus.value = "agendado";
        el.fHoraFim.dataset.manual = "false";

        if (id) {
            const item = state.compromissos.find((compromisso) => compromisso.id === id);
            if (!item) return;

            el.modalTitle.textContent = "Editar compromisso";
            el.apptId.value = item.id;
            el.fTitulo.value = item.titulo || "";
            el.fData.value = item.data || state.selectedDate;
            // normaliza para HH:MM — o input type="time" rejeita formatos como "9:00:"
            el.fHoraInicio.value = normalizarHora(item.horaInicio);
            el.fHoraFim.value = normalizarHora(item.horaFim);
            el.fHoraFim.dataset.manual = item.horaFim ? "true" : "false";
            el.fResponsavel.value = item.responsavel || "";
            el.fLocal.value = item.local || "";
            el.fStatus.value = item.status || "agendado";
            el.fDescricao.value = item.descricao || "";
        } else {
            el.modalTitle.textContent = "Novo compromisso";
            el.apptId.value = "";
        }

        el.modalOverlay.classList.add("open");
        window.setTimeout(() => el.fTitulo.focus(), 50);
    }

    function closeModal() {
        limparErroCompromisso();
        el.modalOverlay.classList.remove("open");
    }

    function formPayload() {
        return {
            titulo: el.fTitulo.value.trim(),
            data: el.fData.value,
            horaInicio: normalizarHora(el.fHoraInicio.value),
            horaFim: normalizarHora(el.fHoraFim.value),
            responsavel: el.fResponsavel.value.trim(),
            local: el.fLocal.value.trim(),
            status: el.fStatus.value,
            descricao: el.fDescricao.value.trim(),
        };
    }

    function horaMaisUmaHora(hora) {
        if (!hora) return "";

        const [hours, minutes] = hora.split(":").map(Number);
        const date = new Date(2000, 0, 1, hours, minutes);
        date.setHours(date.getHours() + 1);
        return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
    }

    function preencherHoraFimAutomatica() {
        if (!el.fHoraInicio.value) return;
        if (el.fHoraFim.dataset.manual === "true" && el.fHoraFim.value) return;

        el.fHoraFim.value = horaMaisUmaHora(el.fHoraInicio.value);
        el.fHoraFim.dataset.manual = "false";
    }

    async function salvarCompromisso(event) {
        event.preventDefault();
        const id = el.apptId.value;
        const payload = formPayload();

        try {
            const item = await requestJson(id ? `${API_URL}/${id}` : API_URL, {
                method: id ? "PUT" : "POST",
                body: JSON.stringify(payload),
            });

            state.selectedDate = item.data;
            state.calendarCursor = new Date(parseISODate(item.data).getFullYear(), parseISODate(item.data).getMonth(), 1);
            closeModal();
            await carregarCompromissos();
            showFeedback("Compromisso salvo com sucesso.");
        } catch (error) {
            mostrarErroCompromisso(error.message);
        }
    }

    async function excluirCompromisso() {
        if (!state.deletingId) return;

        try {
            await requestJson(`${API_URL}/${state.deletingId}`, { method: "DELETE" });
            state.deletingId = null;
            el.confirmOverlay.classList.remove("open");
            await carregarCompromissos();
            showFeedback("Compromisso excluído com sucesso.");
        } catch (error) {
            showFeedback(error.message, "error");
        }
    }

    async function alterarStatus(id, status) {
        try {
            await requestJson(`${API_URL}/${id}/status`, {
                method: "PATCH",
                body: JSON.stringify({ status }),
            });
            await carregarCompromissos();
            showFeedback("Status atualizado com sucesso.");
        } catch (error) {
            showFeedback(error.message, "error");
        }
    }

    function bindEvents() {
        el.agendaTabs.forEach((tab) => {
            tab.addEventListener("click", () => switchView(tab.dataset.view));
        });
        const buscarAvaliacoesDebounced = debounce(() => {
            state.avaliacoesPagina = 1;
            carregarAvaliacoes(true);
        });
        el.evaluationFilterSearch?.addEventListener("input", buscarAvaliacoesDebounced);
        el.evaluationFilterStage?.addEventListener("change", () => {
            state.avaliacoesPagina = 1;
            carregarAvaliacoes(true);
        });
        el.evaluationFilterCategory?.addEventListener("change", () => {
            state.avaliacoesPagina = 1;
            carregarAvaliacoes(true);
        });
        el.evaluationProcessPrevPage?.addEventListener("click", () => {
            if (state.avaliacoesPagina <= 1) return;
            state.avaliacoesPagina -= 1;
            carregarAvaliacoes(true);
        });
        el.evaluationProcessNextPage?.addEventListener("click", () => {
            if (state.avaliacoesPagina >= state.avaliacoesTotalPaginas) return;
            state.avaliacoesPagina += 1;
            carregarAvaliacoes(true);
        });
        if (el.evaluationNewTrigger && el.evaluationNewOverlay) {
            el.evaluationNewTrigger.addEventListener("click", openEvaluationModal);
            el.evaluationModalCloseButtons.forEach((button) => {
                button.addEventListener("click", closeEvaluationModal);
            });
            el.evaluationProviderSelect.addEventListener("change", () => {
                el.evaluationStartButton.disabled = !el.evaluationProviderSelect.value;
                setEvaluationMessage(el.evaluationNewError);
            });
            el.evaluationStartButton.addEventListener("click", iniciarAvaliacao);
            el.evaluationProcessItems.addEventListener("click", (event) => {
                const button = event.target.closest("[data-evaluation-open]");
                if (button) abrirAvaliacao(Number(button.dataset.evaluationOpen));
            });
            el.evaluationTermFile.addEventListener("change", () => {
                el.evaluationTermFileName.textContent = el.evaluationTermFile.files?.[0]?.name || state.termoAdesao?.arquivo?.nome || "Nenhum arquivo selecionado";
                setEvaluationMessage(el.evaluationTermMessage);
            });
            el.evaluationTermPositions.forEach((input) => input.addEventListener("change", () => {
                setEvaluationMessage(el.evaluationTermMessage);
                atualizarDicaTermoAdesao();
            }));
            el.evaluationTermSaveButton.addEventListener("click", salvarTermoAdesao);
            el.evaluationAreaDashboard?.addEventListener("change", () => {
                if (el.evaluationAreaDashboard.checked) carregarDashboardAvaliacoes();
            });
            el.evaluationDashboardYear?.addEventListener("change", () => carregarDashboardAvaliacoes(true));
            el.evaluationAreaChecklistConfig?.addEventListener("change", () => {
                if (el.evaluationAreaChecklistConfig.checked && !state.checklistConfigCategoriasCarregadas) {
                    abrirAbaChecklistConfig();
                }
            });
            el.checklistConfigCategory?.addEventListener("change", () => carregarConfiguracaoChecklist());
            el.checklistConfigYear?.addEventListener("change", () => carregarConfiguracaoChecklist());
            el.checklistConfigCopyButton?.addEventListener("click", copiarConfiguracaoChecklistDeOutroAno);
            el.checklistConfigStartBlankButton?.addEventListener("click", comecarChecklistConfigEmBranco);
            el.checklistConfigAddSection?.addEventListener("click", adicionarSecaoChecklistConfig);
            el.checklistConfigSaveButton?.addEventListener("click", salvarConfiguracaoChecklist);
            el.checklistConfigPublishButton?.addEventListener("click", publicarConfiguracaoChecklist);
            el.checklistConfigSections?.addEventListener("click", (event) => {
                const button = event.target.closest("[data-action]");
                if (!button) return;
                const sectionEl = button.closest(".checklist-config-section");
                if (!sectionEl) return;
                const secaoIndice = Number(sectionEl.dataset.sectionIndex);
                const questionEl = button.closest(".checklist-config-question");
                const perguntaIndice = questionEl ? Number(questionEl.dataset.questionIndex) : null;
                switch (button.dataset.action) {
                    case "move-section-up": moverSecaoChecklistConfig(secaoIndice, -1); break;
                    case "move-section-down": moverSecaoChecklistConfig(secaoIndice, 1); break;
                    case "remove-section": removerSecaoChecklistConfig(secaoIndice); break;
                    case "add-question": adicionarPerguntaChecklistConfig(secaoIndice); break;
                    case "move-question-up": moverPerguntaChecklistConfig(secaoIndice, perguntaIndice, -1); break;
                    case "move-question-down": moverPerguntaChecklistConfig(secaoIndice, perguntaIndice, 1); break;
                    case "remove-question": removerPerguntaChecklistConfig(secaoIndice, perguntaIndice); break;
                    default: break;
                }
            });
            el.evaluationDashboardSearch?.addEventListener("input", debounce(filtrarDashboardDetalhes));
            el.evaluationDashboardDetailsPrevPage?.addEventListener("click", () => {
                if (state.dashboardDetalhesPagina <= 1) return;
                state.dashboardDetalhesPagina -= 1;
                carregarDashboardDetalhesAvaliacoes(state.dashboardDetalhesAno, true);
            });
            el.evaluationDashboardDetailsNextPage?.addEventListener("click", () => {
                if (state.dashboardDetalhesPagina >= state.dashboardDetalhesTotalPaginas) return;
                state.dashboardDetalhesPagina += 1;
                carregarDashboardDetalhesAvaliacoes(state.dashboardDetalhesAno, true);
            });
            el.evaluationChecklistAddButton.addEventListener("click", criarNovoChecklist);
            el.evaluationChecklistsList.addEventListener("click", async (event) => {
                const button = event.target.closest("[data-action]");
                if (!button) return;
                const card = button.closest("[data-checklist-card]");
                if (!card) return;
                const checklistId = Number(card.dataset.checklistCard);
                if (button.dataset.action === "toggle-checklist") {
                    state.checklistExpandedId = state.checklistExpandedId === checklistId ? null : checklistId;
                    renderChecklistCards();
                } else if (button.dataset.action === "save-checklist") {
                    await salvarChecklistCard(card);
                } else if (button.dataset.action === "complete-checklist") {
                    if (window.confirm("Deseja concluir este checklist? As respostas não poderão mais ser alteradas.")) {
                        await salvarChecklistCard(card, true);
                    }
                } else if (button.dataset.action === "close-without-visit") {
                    if (window.confirm("Deseja encerrar o atendimento sem visita? O processo será encerrado, mas pode ser reaberto e editado a qualquer momento.")) {
                        await encerrarAtendimentoSemVisita(card);
                    }
                } else if (button.dataset.action === "open-feedback") {
                    abrirFeedback(checklistId);
                }
            });
            function updateCompleteChecklistButtonState(card) {
                const total = card.querySelectorAll("[data-checklist-question]").length;
                const answered = card.querySelectorAll('[data-checklist-question] input[type="radio"]:checked').length;
                const nome = card.querySelector('[data-checklist-field="nome"]')?.value.trim();
                const completeButton = card.querySelector('[data-action="complete-checklist"]');
                if (completeButton) completeButton.disabled = !total || answered !== total || !nome;
            }
            el.evaluationChecklistsList.addEventListener("change", (event) => {
                if (event.target.matches('[data-checklist-field="teveVisita"]')) {
                    const card = event.target.closest("[data-checklist-card]");
                    const visitDateInput = card?.querySelector('[data-checklist-field="dataVisita"]');
                    const toggleState = event.target.closest(".evaluation-checklist-toggle")?.querySelector(".evaluation-checklist-toggle-state");
                    const closeAction = card?.querySelector(".evaluation-checklist-close-visit-action");
                    const teveVisita = event.target.checked;
                    if (visitDateInput) {
                        visitDateInput.disabled = !teveVisita;
                        if (!teveVisita) visitDateInput.value = "";
                    }
                    if (toggleState) toggleState.textContent = teveVisita ? "Ativado" : "Desativado";
                    if (closeAction) closeAction.hidden = teveVisita;
                    return;
                }
                if (!event.target.matches('input[type="radio"]')) return;
                const card = event.target.closest("[data-checklist-card]");
                if (card) updateCompleteChecklistButtonState(card);
            });
            el.evaluationChecklistsList.addEventListener("input", (event) => {
                if (!event.target.matches('[data-checklist-field="nome"]')) return;
                const card = event.target.closest("[data-checklist-card]");
                if (card) updateCompleteChecklistButtonState(card);
            });
            el.evaluationFeedbackChecklistSelect.addEventListener("change", () => {
                state.feedbackChecklistId = Number(el.evaluationFeedbackChecklistSelect.value) || null;
                renderFeedbackStage();
            });
            el.evaluationFeedbackSaveButton.addEventListener("click", () => salvarFeedback(false));
            el.evaluationFeedbackCompleteButton.addEventListener("click", () => {
                if (window.confirm("Deseja concluir o feedback deste checklist?")) {
                    salvarFeedback(true);
                }
            });
            el.evaluationFeedbackSendEmailButton.addEventListener("click", dispararEmailFeedback);
            if (el.evaluationFinalizeButton) {
                el.evaluationFinalizeButton.addEventListener("click", () => {
                    if (window.confirm("Finalizar esta avaliação? Não será possível editar checklists ou feedbacks depois.")) {
                        finalizarAvaliacao();
                    }
                });
            }
        }
        document.querySelectorAll('[data-action="open-minutes-form"]').forEach((button) => {
            button.addEventListener("click", abrirFormularioAta);
        });
        el.cancelMinutesBtn.addEventListener("click", fecharFormularioAta);
        el.secondaryCancelMinutesBtn.addEventListener("click", fecharFormularioAta);
        el.minutesOverlay.addEventListener("click", (event) => {
            if (event.target === el.minutesOverlay) fecharFormularioAta();
        });
        el.minutesFile.addEventListener("change", () => {
            el.minutesFileName.textContent = el.minutesFile.files?.[0]?.name || "PDF, DOC ou DOCX";
        });
        el.minutesForm.addEventListener("submit", salvarAta);
        el.minutesSearch.addEventListener("input", debounce(filtrarAtas));
        el.minutesYearFilter.addEventListener("change", filtrarAtas);
        el.minutesTypeFilter.addEventListener("change", filtrarAtas);
        el.minutesOrder.addEventListener("change", filtrarAtas);
        el.minutesPrevPage?.addEventListener("click", () => {
            if (state.atasPagina <= 1) return;
            state.atasPagina -= 1;
            carregarAtas(true);
        });
        el.minutesNextPage?.addEventListener("click", () => {
            if (state.atasPagina >= state.atasTotalPaginas) return;
            state.atasPagina += 1;
            carregarAtas(true);
        });
        el.nextVisitsSearchInput?.addEventListener("input", debounce(filtrarProximasVisitas));
        el.nextVisitsPrevPage?.addEventListener("click", () => {
            if (state.proximasVisitasPagina <= 1) return;
            state.proximasVisitasPagina -= 1;
            carregarProximasVisitas(true);
        });
        el.nextVisitsNextPage?.addEventListener("click", () => {
            if (state.proximasVisitasPagina >= state.proximasVisitasTotalPaginas) return;
            state.proximasVisitasPagina += 1;
            carregarProximasVisitas(true);
        });
        el.themeToggle.addEventListener("click", toggleTheme);
        el.exportMonthPdfBtn.addEventListener("click", () => {
            const ano = state.calendarCursor.getFullYear();
            const mes = state.calendarCursor.getMonth() + 1;
            window.location.href = `/agenda/pdf?ano=${ano}&mes=${mes}`;
        });
        el.newApptBtn.addEventListener("click", () => openModal());
        el.prevMonth.addEventListener("click", () => {
            state.calendarCursor = new Date(state.calendarCursor.getFullYear(), state.calendarCursor.getMonth() - 1, 1);
            carregarCompromissos();
        });
        el.nextMonth.addEventListener("click", () => {
            state.calendarCursor = new Date(state.calendarCursor.getFullYear(), state.calendarCursor.getMonth() + 1, 1);
            carregarCompromissos();
        });
        el.calMonthLabel.addEventListener("click", () => {
            if (el.myPicker.classList.contains("open")) closeMonthYearPicker();
            else openMonthYearPicker();
        });
        el.myPrevYear.addEventListener("click", () => {
            pickerYear -= 1;
            renderMonthYearPicker();
        });
        el.myNextYear.addEventListener("click", () => {
            pickerYear += 1;
            renderMonthYearPicker();
        });
        el.filterResponsavel.addEventListener("change", renderDay);
        el.filterStatus.addEventListener("change", renderDay);
        el.searchInput.addEventListener("input", renderDay);
        el.fHoraInicio.addEventListener("change", preencherHoraFimAutomatica);
        el.fHoraFim.addEventListener("input", () => {
            el.fHoraFim.dataset.manual = el.fHoraFim.value ? "true" : "false";
        });
        el.cancelModalBtn.addEventListener("click", closeModal);
        el.secondaryCancelModalBtn.addEventListener("click", closeModal);
        el.modalOverlay.addEventListener("click", (event) => {
            if (event.target === el.modalOverlay) closeModal();
        });
        el.apptForm.addEventListener("submit", salvarCompromisso);
        el.apptForm.addEventListener("input", limparErroCompromisso);
        el.cancelDeleteBtn.addEventListener("click", () => {
            state.deletingId = null;
            el.confirmOverlay.classList.remove("open");
        });
        el.confirmDeleteBtn.addEventListener("click", excluirCompromisso);
        el.cancelStatusBtn.addEventListener("click", fecharSeletorStatus);
        el.statusOverlay.querySelectorAll("[data-status-option]").forEach((button) => {
            button.addEventListener("click", () => escolherStatusDocumento(button.dataset.statusOption));
        });
        if (el.docsEmailGlobalButton) {
            el.docsEmailGlobalButton.addEventListener("click", alternarAvisosGlobais);
        }
        el.newDocsBtn.addEventListener("click", abrirModalMedico);
        el.doctorForm.addEventListener("submit", criarRegistroDocumentacao);
        el.doctorName.addEventListener("input", () => {
            el.doctorFormError.textContent = "";
            el.doctorFormError.classList.add("hidden");
        });
        el.cancelDoctorBtn.addEventListener("click", fecharModalMedico);
        el.secondaryCancelDoctorBtn.addEventListener("click", fecharModalMedico);
        el.doctorOverlay.addEventListener("click", (event) => {
            if (event.target === el.doctorOverlay) fecharModalMedico();
        });
        el.disaccreditForm.addEventListener("submit", salvarDescredenciamento);
        el.cancelDisaccreditBtn.addEventListener("click", fecharFormularioDescredenciamento);
        el.secondaryCancelDisaccreditBtn.addEventListener("click", fecharFormularioDescredenciamento);
        el.disaccreditOverlay.addEventListener("click", (event) => {
            if (event.target === el.disaccreditOverlay) fecharFormularioDescredenciamento();
        });
        window.addEventListener("online", tentarSalvarDocumentosPendentes);
        window.addEventListener("beforeunload", (event) => {
            if (
                state.docsAlterados.size > 0 ||
                state.docsSalvando.size > 0 ||
                state.docsSaveTimers.size > 0
            ) {
                event.preventDefault();
                event.returnValue = "";
            }
        });
        el.docsPrevPage.addEventListener("click", () => {
            if (state.docsPage <= 1) return;
            state.docsPage -= 1;
            carregarDocumentacao(true);
        });
        el.docsNextPage.addEventListener("click", () => {
            if (state.docsPage >= (state.documentacao?.totalPaginas || 1)) return;
            state.docsPage += 1;
            carregarDocumentacao(true);
        });
        el.docsStatusFilter.addEventListener("change", filtrarDocumentacao);
        el.docsCategoryFilter.addEventListener("change", filtrarDocumentacao);
        el.docsSearchInput.addEventListener("input", debounce(filtrarDocumentacao));
        el.confirmOverlay.addEventListener("click", (event) => {
            if (event.target === el.confirmOverlay) el.confirmOverlay.classList.remove("open");
        });
        el.statusOverlay.addEventListener("click", (event) => {
            if (event.target === el.statusOverlay) fecharSeletorStatus();
        });
        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                closeModal();
                closeMonthYearPicker();
                el.confirmOverlay.classList.remove("open");
                fecharSeletorStatus();
                fecharModalMedico();
                fecharFormularioDescredenciamento();
                fecharFormularioAta();
                closeEvaluationModal();
            }
        });
        document.addEventListener("click", (event) => {
            if (!el.myPicker.contains(event.target) && event.target !== el.calMonthLabel) {
                closeMonthYearPicker();
            }
        });
    }

    function init() {
        initTheme();
        bindEvents();
        carregarCompromissos();
        if (el.documentacaoView?.classList.contains("active")) {
            carregarEstadoAvisosGlobais();
        }
    }

    init();
})();
