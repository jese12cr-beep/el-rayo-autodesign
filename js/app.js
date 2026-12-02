/* El Rayo — Autodesign Studio | Orquestador Principal */
import { PaintEngine } from "./paintEngine.js?v=19";
import { SegmentationController } from "./segmentation.js?v=19";
import { DecalManager, DECAL_CATALOG } from "./decalManager.js?v=19";
import { BODY_PARTS_CATALOG, QuoteCalculator } from "./quoteCalculator.js?v=19";
import { AiDesignAssistant } from "./aiAssistant.js?v=19";
import { AIWorkshopAssistant } from "./aiWorkshopAssistant.js?v=19";
import {
  saveSessionToIndexedDB,
  loadSessionFromIndexedDB,
  exportOrderQuotePDF
} from "./storageAndExport.js?v=19";

const OEM_SWATCHES = [
  // Básicos Taller & Chevrolet
  { name: "Rojo El Rayo (Torch Red)", hex: "#DC2626", finish: "gloss" },
  { name: "Azul Cobalto (Ford/OEM)", hex: "#2563EB", finish: "metallic" },
  { name: "Negro Mosaic (Chevrolet)", hex: "#14171D", finish: "gloss" },
  { name: "Blanco Summit (Chevrolet)", hex: "#F1F5F9", finish: "gloss" },
  { name: "Rapid Blue (Chevrolet)", hex: "#0EA5E9", finish: "gloss" },
  { name: "Amarillo Shock (Camaro)", hex: "#D4E115", finish: "metallic" },
  { name: "Naranja Crush (Chevrolet)", hex: "#EA580C", finish: "metallic" },
  { name: "Shadow Gray (Chevrolet)", hex: "#475569", finish: "metallic" },

  // Ford Performance & Clásicos
  { name: "Grabber Blue (Ford)", hex: "#0284C7", finish: "gloss" },
  { name: "Race Red (Ford)", hex: "#E11D48", finish: "gloss" },
  { name: "Amarillo Cyber (Ford)", hex: "#EAB308", finish: "metallic" },
  { name: "Eruption Green (Ford)", hex: "#14532D", finish: "metallic" },
  { name: "Plata Iconic (Ford)", hex: "#94A3B8", finish: "metallic" },
  { name: "Carbonized Gray (Ford)", hex: "#3F3F46", finish: "metallic" },

  // BMW M & Exclusivos
  { name: "BMW Marina Bay Blue", hex: "#1D4ED8", finish: "metallic" },
  { name: "BMW Isle of Man Green", hex: "#065F46", finish: "metallic" },
  { name: "BMW Brooklyn Gray", hex: "#64748B", finish: "gloss" },
  { name: "BMW Yas Marina Blue", hex: "#38BDF8", finish: "metallic" },
  { name: "BMW Tanzanite Blue", hex: "#1E3A8A", finish: "metallic" },
  { name: "BMW Melbourne Red", hex: "#991B1B", finish: "metallic" },
  { name: "BMW Frozen Portimao (Mate)", hex: "#1E40AF", finish: "matte" },
  { name: "BMW Sao Paulo Yellow", hex: "#CA8A04", finish: "gloss" },

  // Perlados Tricapa (Pearlescent)
  { name: "Blanco Perla Tricapa", hex: "#F8FAFC", finish: "pearl" },
  { name: "Perla Champagne", hex: "#D6C5A3", finish: "pearl" },
  { name: "Azul Zafiro Perlado", hex: "#0369A1", finish: "pearl" },
  { name: "Violeta Camaleón Perla", hex: "#7C3AED", finish: "pearl" },

  // Candy Profundo (Tricapa)
  { name: "Candy Apple Red", hex: "#B91C1C", finish: "candy" },
  { name: "Candy Vino Cereza", hex: "#7F1D1D", finish: "candy" },
  { name: "Candy Mandarina", hex: "#C2410C", finish: "candy" },
  { name: "Candy Esmeralda", hex: "#15803D", finish: "candy" }
];

const ORDER_FIELD_IDS = [
  "clientName",
  "clientPhone",
  "vehicleBrand",
  "vehicleModel",
  "vehiclePlates",
  "vehicleVin",
  "paintNotes"
];

function isLightColor(hex) {
  const clean = hex.replace("#", "");
  const r = Number.parseInt(clean.slice(0, 2), 16) || 0;
  const g = Number.parseInt(clean.slice(2, 4), 16) || 0;
  const b = Number.parseInt(clean.slice(4, 6), 16) || 0;
  return (0.299 * r + 0.587 * g + 0.114 * b) > 155;
}

function formatCurrency(val) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0
  }).format(val || 0);
}

function generateSampleVehicleDataUrl() {
  const c = document.createElement("canvas");
  c.width = 1280;
  c.height = 720;
  const ctx = c.getContext("2d");

  // Fondo estudio automotriz iluminado
  const bg = ctx.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, "#dbe2ec");
  bg.addColorStop(0.68, "#eef2f7");
  bg.addColorStop(1, "#94a3b8");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 720);

  // Sombra piso
  const shadow = ctx.createRadialGradient(640, 560, 60, 640, 560, 440);
  shadow.addColorStop(0, "rgba(15, 23, 42, 0.58)");
  shadow.addColorStop(1, "rgba(15, 23, 42, 0)");
  ctx.fillStyle = shadow;
  ctx.fillRect(150, 480, 980, 160);

  // Carrocería Fastback Coupe con degradados volumétricos y reflejos blancos
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(205, 455);
  ctx.quadraticCurveTo(212, 372, 305, 345);
  ctx.lineTo(445, 255);
  ctx.quadraticCurveTo(605, 222, 805, 260);
  ctx.lineTo(955, 338);
  ctx.quadraticCurveTo(1065, 355, 1085, 435);
  ctx.lineTo(1075, 495);
  ctx.lineTo(980, 502);
  ctx.arc(890, 498, 86, 0, Math.PI, true);
  ctx.lineTo(475, 502);
  ctx.arc(385, 498, 86, 0, Math.PI, true);
  ctx.lineTo(212, 495);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(0, 235, 0, 515);
  bodyGrad.addColorStop(0, "#cbd5e1");
  bodyGrad.addColorStop(0.28, "#94a3b8");
  bodyGrad.addColorStop(0.36, "#f8fafc");
  bodyGrad.addColorStop(0.55, "#64748b");
  bodyGrad.addColorStop(0.88, "#334155");
  bodyGrad.addColorStop(1, "#1e293b");
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.restore();

  // Vidrios oscuros excluidos de lámina
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.moveTo(458, 270);
  ctx.quadraticCurveTo(615, 240, 770, 272);
  ctx.lineTo(885, 340);
  ctx.lineTo(355, 340);
  ctx.closePath();
  ctx.fill();

  // Faros y parrilla
  ctx.fillStyle = "#0b0f17";
  ctx.fillRect(1025, 392, 54, 42);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(1038, 398, 26, 22);

  // Rines y llantas
  for (const wx of [385, 890]) {
    ctx.beginPath();
    ctx.arc(wx, 502, 74, 0, Math.PI * 2);
    ctx.fillStyle = "#111827";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(wx, 502, 48, 0, Math.PI * 2);
    ctx.fillStyle = "#cbd5e1";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(wx, 502, 16, 0, Math.PI * 2);
    ctx.fillStyle = "#334155";
    ctx.fill();
  }

  return c.toDataURL("image/png");
}

class ElRayoStudioApp {
  constructor() {
    this.paint = new PaintEngine(document.getElementById("glPaintCanvas"), 1280, 720);
    this.quoteCalc = new QuoteCalculator();
    this.aiAssistant = new AiDesignAssistant();
    this.lastAiProposals = [];
    this.activeRecognition = null;

    this.state = {
      imageDataUrl: null,
      vehicleLabel: "Sin fotografía cargada",
      selectedColorName: OEM_SWATCHES[0].name,
      scope: "full", // "full" | "piece"
      paintOptions: { ...this.paint.options },
      partPaints: new Map(), // Map<partId, { hex, finish, contrast, metallic, specular, opacity }>
      zoom: 1,
      splitEnabled: false,
      splitPos: 0.5
    };

    this.decalManager = new DecalManager(document.getElementById("decalCanvas"), {
      width: 1280,
      height: 720,
      onChange: () => this._handleDecalChanged()
    });

    this.seg = new SegmentationController(document.getElementById("maskOverlayCanvas"), {
      width: 1280,
      height: 720,
      onMaskUpdated: (combinedCanvas, coveragePct, computeStats) => {
        this._refreshPaintRender();
        this.decalManager.render(combinedCanvas);
        this.seg.renderOverlay(ctx => this.decalManager.drawHandles(ctx));
        if (computeStats) {
          document.getElementById("maskCoverageBadge").textContent = `Área IA: ${coveragePct.toFixed(1)}%`;
          this.quoteCalc.setMaskCoveragePct(coveragePct);
          this._renderQuoteSummary();
          this._scheduleSave();
        }
      },
      onPartsDetected: (parts, protectedCount, ms) => {
        this.decalManager.setSceneContext({
          stageCanvas: this.paint.stageCanvas,
          detectedParts: parts,
          bodyMaskCanvas: this.seg.combinedCanvas
        });
        this._renderDetectedParts(parts, protectedCount, ms);
      },
      onPartClicked: part => {
        if (!part) {
          this._setScope("full");
          this.seg.selectedPartId = null;
          this._updateActiveTargetUI();
          this._renderDetectedParts(this.seg.detectedParts, this.seg.protectedCount, 0);
          this.showToast("Zona protegida (vidrios/rines/faros) · Objetivo: Todo el Auto");
          return;
        }
        this._setScope("piece");
        this.seg.selectedPartId = part.id;
        this._updateActiveTargetUI();
        this._renderDetectedParts(this.seg.detectedParts, this.seg.protectedCount, 0);
        this.showToast(`Pieza seleccionada: ${part.label} (${Math.round(part.confidence * 100)}%)`);
      },
      onSplitDrag: pos => {
        this.state.splitPos = pos;
        this.paint.setSplitCompare(this.state.splitEnabled, pos);
      },
      onStatus: (kind, text) => this._setAiStatus(kind, text),
      onProgress: (visible, text, value) => this._setAiOverlay(visible, text, value),
      onDecalPointer: (phase, pt, e, decalMode) => this.decalManager.handlePointer(phase, pt, e, decalMode)
    });

    this.saveTimer = null;
    this._tolRafId = 0;
    this.deferredPrompt = null;
    this.workshopAssistant = new AIWorkshopAssistant();
    this._lastWorkshopSuggestedParts = [];

    this._initUI();
    this._registerServiceWorker();
    this._restoreSavedSession();
    setTimeout(() => this.seg.preloadModels(), 150);
  }

  _initUI() {
    const webglBadge = document.getElementById("webglStatusBadge");
    if (webglBadge) {
      webglBadge.textContent = this.paint.isWebGL2 ? "WebGL2: activo" : "WebGL2: respaldo 2D";
    }

    // Swatches OEM
    const swatchGrid = document.getElementById("swatchGrid");
    for (const sw of OEM_SWATCHES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch-btn";
      btn.style.backgroundColor = sw.hex;
      btn.style.color = isLightColor(sw.hex) ? "#0f172a" : "#ffffff";
      btn.dataset.hex = sw.hex;
      btn.dataset.name = sw.name;
      if (sw.finish) btn.dataset.finish = sw.finish;
      btn.title = sw.name;
      btn.setAttribute("aria-label", sw.name);
      btn.setAttribute("aria-pressed", String(sw.hex === this.state.paintOptions.hex));
      btn.textContent = sw.hex === this.state.paintOptions.hex ? "✓" : "";
      btn.addEventListener("click", () => {
        if (sw.finish) {
          if (this.state.scope !== "piece") {
            this.quoteCalc?.setFinish(sw.finish);
          }
          document.querySelectorAll(".finish-btn").forEach(fb => {
            const act = fb.dataset.finish === sw.finish;
            fb.classList.toggle("active", act);
            fb.setAttribute("aria-pressed", String(act));
          });
        }
        this._applyColor(sw.hex, sw.name, sw.finish || null);
      });
      swatchGrid.appendChild(btn);
    }

    // Subida de vehículo
    const fileInput = document.getElementById("fileUploadInput");
    document.getElementById("btnUpload").addEventListener("click", () => fileInput.click());
    document.getElementById("btnEmptyUpload").addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", e => {
      const file = e.target.files?.[0];
      if (file) this._loadVehicleFile(file);
      fileInput.value = "";
    });

    // Auto demo local sin red
    document.getElementById("btnLoadSampleCar").addEventListener("click", () => {
      const demoUrl = generateSampleVehicleDataUrl();
      this._loadVehicleFromDataUrl(demoUrl, "Fastback Coupe Demo (Taller)", true);
    });

    // Drag & drop sobre el lienzo
    const dropZone = document.getElementById("canvasDropZone");
    dropZone.addEventListener("dragover", e => e.preventDefault());
    dropZone.addEventListener("drop", e => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith("image/")) {
        this._loadVehicleFile(file);
      }
    });

    // Barra superior de máscara y PDF
    document.getElementById("btnCommitPart").addEventListener("click", () => {
      this.seg.commitCurrentPart();
      this.showToast("Pieza fijada en la carrocería. Ya puedes seleccionar la siguiente.");
      this._scheduleSave();
    });

    document.getElementById("btnUndo").addEventListener("click", () => {
      if (this.seg.undo()) {
        this.showToast("Última acción deshecha");
      } else {
        this.showToast("No hay más acciones para deshacer");
      }
    });

    document.getElementById("btnResetMask").addEventListener("click", () => {
      this.state.partPaints.clear();
      this.seg.selectedPartId = null;
      this.seg.resetMask(true);
      this.decalManager.render(this.seg.combinedCanvas);
      this._renderDetectedParts(this.seg.detectedParts, this.seg.protectedCount, 0);
      this.showToast("Máscara limpiada");
    });

    document.getElementById("btnScopeFull")?.addEventListener("click", () => this._setScope("full"));
    document.getElementById("btnScopePiece")?.addEventListener("click", () => this._setScope("piece"));
    document.getElementById("btnBackToFull")?.addEventListener("click", () => {
      this._setScope("full");
      this.seg.selectedPartId = null;
      this.seg.renderOverlay(ctx => this.decalManager.drawHandles(ctx));
      this._updateActiveTargetUI();
      this._renderDetectedParts(this.seg.detectedParts, this.seg.protectedCount, 0);
    });

    document.getElementById("btnSplitCompare")?.addEventListener("click", e => {
      this.state.splitEnabled = !this.state.splitEnabled;
      e.currentTarget.setAttribute("aria-pressed", String(this.state.splitEnabled));
      this.paint.setSplitCompare(this.state.splitEnabled, this.state.splitPos);
      this.seg.setSplitState(this.state.splitEnabled, this.state.splitPos);
      if (this.state.splitEnabled) this.showToast("Arrastra la línea central ↔ para comparar Antes / Después");
    });

    const applyZoom = (nextZoom, originEvent = null) => {
      this.state.zoom = Math.max(1, Math.min(3.5, Number(nextZoom.toFixed(2))));
      const stack = document.getElementById("canvasStack");
      if (stack) {
        if (this.state.zoom <= 1) {
          stack.style.transformOrigin = "50% 50%";
        } else if (originEvent && this.state.zoom > 1) {
          const rect = document.getElementById("canvasDropZone").getBoundingClientRect();
          const ox = Math.max(0, Math.min(100, ((originEvent.clientX - rect.left) / Math.max(1, rect.width)) * 100));
          const oy = Math.max(0, Math.min(100, ((originEvent.clientY - rect.top) / Math.max(1, rect.height)) * 100));
          stack.style.transformOrigin = `${ox.toFixed(1)}% ${oy.toFixed(1)}%`;
        }
        stack.style.transform = `scale(${this.state.zoom})`;
      }
      const resetBtn = document.getElementById("btnZoomReset");
      if (resetBtn) resetBtn.textContent = `${Math.round(this.state.zoom * 100)}%`;
    };
    document.getElementById("btnZoomIn")?.addEventListener("click", () => applyZoom(this.state.zoom + 0.35));
    document.getElementById("btnZoomOut")?.addEventListener("click", () => applyZoom(this.state.zoom - 0.35));
    document.getElementById("btnZoomReset")?.addEventListener("click", () => applyZoom(1));
    document.getElementById("canvasDropZone")?.addEventListener("wheel", e => {
      if (!this.paint.hasImage) return;
      e.preventDefault();
      applyZoom(this.state.zoom + (e.deltaY < 0 ? 0.2 : -0.2), e);
    }, { passive: false });
    document.getElementById("btnScanCarParts")?.addEventListener("click", () => {
      if (!this.paint.hasImage) {
        this.showToast("Primero sube la foto de un vehículo.");
        return;
      }
      this.state.partPaints.clear();
      this.seg.runCarPartsScan(this.paint.stageCanvas);
    });
    document.getElementById("btnSyncAiToQuote")?.addEventListener("click", () => this._syncDetectedPartsToQuote());

    const handlePdfExport = () => this._handleExportPDF();
    document.getElementById("btnExportPDF").addEventListener("click", handlePdfExport);
    document.getElementById("btnExportPDFFooter").addEventListener("click", handlePdfExport);

    // Herramientas izquierda
    document.querySelectorAll(".tool-btn[data-tool]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tool-btn[data-tool]").forEach(b => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        this.seg.setTool(btn.dataset.tool);
        if (this.seg.decalMode) {
          this._setDecalMode(false);
        }
      });
    });

    const brushInput = document.getElementById("brushSize");
    const brushVal = document.getElementById("brushSizeValue");
    brushInput.addEventListener("input", () => {
      const val = Number(brushInput.value);
      brushVal.textContent = `${val} px`;
      this.seg.setBrushRadius(val);
    });

    const tolInput = document.getElementById("aiToleranceSlider");
    const tolVal = document.getElementById("aiToleranceVal");
    if (tolInput && tolVal) {
      const formatTolLabel = pct => {
        const tier = pct >= 75 ? "Máxima" : (pct >= 40 ? "Balanceada" : "Precisa");
        return `${pct}% · ${tier}`;
      };
      const applyTolerance = pct => {
        if (this.seg.recomputeWithTolerance(pct / 100)) {
          this.decalManager.setSceneContext({
            stageCanvas: this.paint.stageCanvas,
            detectedParts: this.seg.detectedParts,
            bodyMaskCanvas: this.seg.combinedCanvas
          });
          this.decalManager.render(this.seg.combinedCanvas);
          this._refreshPaintRender();
          this._scheduleSave();
        }
      };
      tolVal.textContent = formatTolLabel(Number(tolInput.value));
      tolInput.addEventListener("input", () => {
        const pct = Number(tolInput.value);
        tolVal.textContent = formatTolLabel(pct);
        clearTimeout(this._tolRafId);
        this._tolRafId = setTimeout(() => applyTolerance(pct), 160);
      });
      tolInput.addEventListener("change", () => {
        clearTimeout(this._tolRafId);
        applyTolerance(Number(tolInput.value));
      });
    }

    document.getElementById("btnToggleDecalMode").addEventListener("click", () => {
      this._setDecalMode(!this.seg.decalMode);
    });

    document.getElementById("btnAddPerspectiveStripe")?.addEventListener("click", () => {
      const hasHood = (this.seg.detectedParts || []).some(p => p.id === "hood");
      this.decalManager.addPerspectiveStripe(hasHood ? "hood" : "side");
      this._setDecalMode(true);
      this.showToast("Franja 3D en perspectiva agregada — arrástrala o ajusta escala/rotación en Viniles.");
    });

    // Pestaña 4: Asistente IA de Taller (Diagnóstico + Ficha Técnica de Mezcla)
    document.getElementById("btnAnalyzeWorkshop")?.addEventListener("click", () => {
      const notesEl = document.getElementById("workshopDiagnosticNotes");
      const orderNotesEl = document.getElementById("paintNotes");
      const notesText = (notesEl?.value || orderNotesEl?.value || "").trim();
      const diag = this.workshopAssistant.analyzeDamageAndNotes({
        notesText,
        maskCoverage: this.seg.lastCoveragePct,
        currentParts: Array.from(this.quoteCalc.selectedIds)
      });
      this._lastWorkshopSuggestedParts = diag.suggestedParts;

      const listEl = document.getElementById("workshopRecommendationsList");
      const applyBtn = document.getElementById("btnApplySuggestedParts");
      if (listEl) {
        listEl.innerHTML = "";
        for (const rec of diag.recommendations) {
          const li = document.createElement("li");
          li.textContent = rec;
          listEl.appendChild(li);
        }
      }
      if (applyBtn) {
        applyBtn.hidden = diag.suggestedParts.length === 0;
        applyBtn.textContent = `Marcar ${diag.suggestedParts.length} Piezas`;
      }
      this._renderPainterMixFormula();
      this.showToast(`Diagnóstico listo: ${diag.suggestedParts.length} piezas sugeridas.`);
    });

    document.getElementById("btnApplySuggestedParts")?.addEventListener("click", () => {
      for (const pid of this._lastWorkshopSuggestedParts || []) {
        this.quoteCalc.setPartSelected(pid, true);
      }
      this._syncPartsCheckboxes();
      this._renderQuoteSummary();
      this._scheduleSave();
      this.showToast(`${this._lastWorkshopSuggestedParts.length} piezas aplicadas al cotizador.`);
    });

    document.getElementById("btnAppendMixToOrder")?.addEventListener("click", () => {
      const q = this.quoteCalc.calculate();
      const formula = this.workshopAssistant.generatePainterMixFormula({
        colorHex: this.state.paintOptions.hex,
        colorName: this.state.selectedColorName,
        finish: this.state.paintOptions.finish,
        quote: q
      });
      const notesEl = document.getElementById("paintNotes");
      if (notesEl) {
        const block = `${formula.title} | ${formula.mixBreakdown.join(" | ")} | ${formula.applicationSpec} | ${formula.bakeSpec}`;
        notesEl.value = notesEl.value ? `${notesEl.value.trim()}\n${block}` : block;
        this._scheduleSave();
      }
      this.showToast("Ficha técnica de mezcla anexada a las observaciones de la orden / PDF.");
    });

    document.getElementById("chkShowMaskTint").addEventListener("change", e => {
      this.seg.setShowMaskTint(e.target.checked);
    });

    // Pestañas derecha + teclado WAI-ARIA
    const tabBtns = Array.from(document.querySelectorAll(".tab-btn[role='tab']"));
    const activateTab = btn => {
      tabBtns.forEach(t => {
        const isSel = t === btn;
        t.classList.toggle("active", isSel);
        t.setAttribute("aria-selected", String(isSel));
        const panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) {
          panel.hidden = !isSel;
          panel.classList.toggle("active", isSel);
        }
      });
    };
    tabBtns.forEach((btn, idx) => {
      btn.addEventListener("click", () => activateTab(btn));
      btn.addEventListener("keydown", e => {
        if (e.key === "ArrowRight") {
          const next = tabBtns[(idx + 1) % tabBtns.length];
          next.focus();
          activateTab(next);
        } else if (e.key === "ArrowLeft") {
          const prev = tabBtns[(idx - 1 + tabBtns.length) % tabBtns.length];
          prev.focus();
          activateTab(prev);
        }
      });
    });

    // Pintura: picker, hex, acabados y sliders
    document.getElementById("colorPicker").addEventListener("input", e => {
      this._applyColor(e.target.value.toUpperCase(), "Tono Personalizado");
    });

    document.getElementById("hexInput").addEventListener("change", e => {
      const raw = e.target.value.trim();
      if (/^#?[0-9A-Fa-f]{6}$/.test(raw)) {
        const hex = raw.startsWith("#") ? raw.toUpperCase() : `#${raw.toUpperCase()}`;
        this._applyColor(hex, "Tono Personalizado");
      } else {
        e.target.value = this.state.paintOptions.hex;
      }
    });

    document.querySelectorAll(".finish-btn[data-finish]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".finish-btn[data-finish]").forEach(b => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        this.state.paintOptions.finish = btn.dataset.finish;
        this._applyActivePaintUpdate({ finish: btn.dataset.finish });
        this.quoteCalc.setFinish(btn.dataset.finish);
        this._renderQuoteSummary();
        this._scheduleSave();
      });
    });

    this._bindRange("paintContrast", "paintContrastVal", v => `${v.toFixed(2)}`, v => {
      this._applyActivePaintUpdate({ contrast: v });
    });
    this._bindRange("paintMetallic", "paintMetallicVal", v => `${Math.round(v)}%`, v => {
      this._applyActivePaintUpdate({ metallic: v / 100 });
    });
    this._bindRange("paintSpecular", "paintSpecularVal", v => `${Math.round(v)}%`, v => {
      this._applyActivePaintUpdate({ specular: v / 100 });
    });
    this._bindRange("paintOpacity", "paintOpacityVal", v => `${Math.round(v)}%`, v => {
      this._applyActivePaintUpdate({ opacity: v / 100 });
    });

    // Piezas (14 partes)
    this._renderPartsChecklist();
    document.getElementById("repairTierSelect").addEventListener("change", e => {
      this.quoteCalc.setRepairTier(e.target.value);
      this._renderQuoteSummary();
      this._scheduleSave();
    });
    document.getElementById("btnSelectAllParts").addEventListener("click", () => {
      if (this.quoteCalc.selectedIds.size === BODY_PARTS_CATALOG.length) {
        this.quoteCalc.clearParts();
      } else {
        this.quoteCalc.selectAllParts();
      }
      this._syncPartsCheckboxes();
      this._renderQuoteSummary();
      this._scheduleSave();
    });

    // Viniles SVG + PNG upload
    this._renderDecalCatalog();
    const decalUpload = document.getElementById("decalUploadInput");
    document.getElementById("btnUploadDecal").addEventListener("click", () => decalUpload.click());
    decalUpload.addEventListener("change", async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      await this.decalManager.addCustomFile(file);
      this._setDecalMode(true);
      this.showToast(`Vinil "${file.name}" agregado`);
      decalUpload.value = "";
    });

    document.getElementById("decalColorPicker").addEventListener("input", e => {
      this.decalManager.updateSelected({ color: e.target.value });
    });
    document.getElementById("decalScale").addEventListener("input", e => {
      const pct = Number(e.target.value);
      document.getElementById("decalScaleVal").textContent = `${pct}%`;
      this.decalManager.updateSelected({ scale: pct / 100 });
    });
    document.getElementById("decalRotation").addEventListener("input", e => {
      const deg = Number(e.target.value);
      document.getElementById("decalRotationVal").textContent = `${deg}°`;
      this.decalManager.updateSelected({ rotationDeg: deg });
    });
    document.getElementById("decalOpacity").addEventListener("input", e => {
      const op = Number(e.target.value);
      document.getElementById("decalOpacityVal").textContent = `${op}%`;
      this.decalManager.updateSelected({ opacity: op / 100 });
    });
    document.getElementById("chkDecalClip").addEventListener("change", e => {
      this.decalManager.updateSelected({ clipToBody: e.target.checked });
    });

    // Autosave al editar orden de trabajo
    for (const id of ORDER_FIELD_IDS) {
      document.getElementById(id)?.addEventListener("input", () => this._scheduleSave());
    }

    // Atajos de teclado (Ctrl+Z)
    window.addEventListener("keydown", e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        const tag = (document.activeElement?.tagName || "").toUpperCase();
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        if (this.seg.undo()) this.showToast("Deshacer (Ctrl+Z)");
      }
    });

    // Conectividad offline/online y PWA Install
    const updateNetBadge = () => {
      const el = document.getElementById("offlineIndicator");
      if (el) el.textContent = navigator.onLine ? "En línea · Caché PWA activa" : "Sin conexión · Modo Offline activo";
    };
    window.addEventListener("online", updateNetBadge);
    window.addEventListener("offline", updateNetBadge);
    updateNetBadge();

    window.addEventListener("beforeinstallprompt", e => {
      e.preventDefault();
      this.deferredPrompt = e;
      const installBtn = document.getElementById("btnInstallPWA");
      if (installBtn) installBtn.hidden = false;
    });

    document.getElementById("btnInstallPWA")?.addEventListener("click", async () => {
      if (!this.deferredPrompt) return;
      this.deferredPrompt.prompt();
      await this.deferredPrompt.userChoice;
      this.deferredPrompt = null;
      document.getElementById("btnInstallPWA").hidden = true;
    });

    this._renderQuoteSummary();
    this._initAiCopilotUI();
  }

  _initAiCopilotUI() {
    const badge = document.getElementById("aiBrainBadge");
    const updateBadge = () => {
      if (!badge) return;
      badge.textContent = this.aiAssistant.hasGeminiKey()
        ? `Motor: Gemini (${this.aiAssistant.geminiModel}) + 3D`
        : "Motor: Pensamiento 3D Local";
    };
    updateBadge();

    const promptInput = document.getElementById("aiPromptInput");
    document.getElementById("aiPromptForm")?.addEventListener("submit", e => {
      e.preventDefault();
      this._handleAiPrompt(promptInput?.value || "");
    });

    document.querySelectorAll("#aiQuickChips .ai-quick-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        const text = btn.dataset.prompt || "";
        if (promptInput) promptInput.value = text;
        this._handleAiPrompt(text);
      });
    });

    const micBtn = document.getElementById("btnVoicePrompt");
    micBtn?.addEventListener("click", () => {
      const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Rec) {
        this.showToast("Dictado por voz no disponible en este navegador; escribe tu diseño arriba.");
        promptInput?.focus();
        return;
      }
      if (this.activeRecognition) {
        this.activeRecognition.stop();
        return;
      }
      const rec = new Rec();
      rec.lang = "es-MX";
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      this.activeRecognition = rec;
      micBtn.setAttribute("aria-pressed", "true");
      micBtn.textContent = "⏹ Escuchando…";

      rec.onresult = ev => {
        let txt = "";
        for (let i = 0; i < ev.results.length; i++) txt += ev.results[i][0].transcript;
        if (promptInput) promptInput.value = txt.trim();
      };
      rec.onerror = err => {
        this.showToast(`Micrófono: ${err.error || "permiso denegado"}`);
      };
      rec.onend = () => {
        this.activeRecognition = null;
        micBtn.setAttribute("aria-pressed", "false");
        micBtn.textContent = "🎙️ Voz";
        if (promptInput?.value?.trim()) {
          this._handleAiPrompt(promptInput.value);
        }
      };
      rec.start();
    });

    // Diálogo nativo de configuración Gemini (opcional)
    const dialog = document.getElementById("geminiConfigDialog");
    const openBtn = document.getElementById("btnOpenGeminiConfig");
    const keyInput = document.getElementById("geminiApiKeyInput");
    const modelSel = document.getElementById("geminiModelSelect");
    const imgModelSel = document.getElementById("geminiImageModelSelect");

    openBtn?.addEventListener("click", () => {
      if (!dialog) return;
      if (keyInput) keyInput.value = this.aiAssistant.apiKey || "";
      if (modelSel) modelSel.value = this.aiAssistant.geminiModel || "gemini-3.5-flash-lite";
      if (imgModelSel) imgModelSel.value = this.aiAssistant.imageModel || "gemini-nano-banana-2.1";
      dialog.showModal();
    });

    document.getElementById("btnRunNanoBanana")?.addEventListener("click", () => {
      this._handleNanoBananaRender(promptInput?.value || "");
    });

    dialog?.addEventListener("close", () => {
      dialog.returnValue = "";
    });

    if (dialog && !("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e, d) => {
        const r = d.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dialog.addEventListener("pointerdown", e => { pressedOutside = outside(e, dialog); });
      dialog.addEventListener("pointerup", e => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }

    document.getElementById("btnSaveGeminiKey")?.addEventListener("click", () => {
      this.aiAssistant.saveSettings({
        apiKey: keyInput?.value || "",
        model: modelSel?.value || "gemini-3.5-flash-lite",
        imageModel: imgModelSel?.value || "gemini-nano-banana-2.1"
      });
      updateBadge();
      dialog?.close();
      this.showToast(this.aiAssistant.hasGeminiKey()
        ? "Motor Gemini + Nano Banana 2.1 conectado para edición fotorealista."
        : "Modo local gratuito activo (sin clave Gemini).");
    });

    document.getElementById("btnClearGeminiKey")?.addEventListener("click", () => {
      this.aiAssistant.saveSettings({ apiKey: "", model: "gemini-3.5-flash-lite", imageModel: "gemini-nano-banana-2.1" });
      this.aiAssistant.resetNanoBananaSession();
      if (keyInput) keyInput.value = "";
      updateBadge();
      dialog?.close();
      this.showToast("Clave Gemini eliminada; usando motor 3D local gratuito.");
    });
  }

  _syncPaintControlsUI() {
    const opts = this.state.paintOptions;
    const upper = (opts.hex || "#DC2626").toUpperCase();
    document.getElementById("selectedColorName").textContent = this.state.selectedColorName || upper;
    document.getElementById("colorPicker").value = upper;
    document.getElementById("hexInput").value = upper;

    document.querySelectorAll(".swatch-btn").forEach(btn => {
      const match = btn.dataset.hex.toUpperCase() === upper;
      btn.setAttribute("aria-pressed", String(match));
      btn.textContent = match ? "✓" : "";
    });

    document.querySelectorAll(".finish-btn[data-finish]").forEach(b => {
      const active = b.dataset.finish === opts.finish;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    });

    const syncSlider = (id, outId, val, fmt) => {
      const el = document.getElementById(id);
      const out = document.getElementById(outId);
      if (el) el.value = val;
      if (out) out.textContent = fmt(val);
    };
    syncSlider("paintContrast", "paintContrastVal", opts.contrast, v => `${Number(v).toFixed(2)}`);
    syncSlider("paintMetallic", "paintMetallicVal", Math.round((opts.metallic ?? 0.6) * 100), v => `${v}%`);
    syncSlider("paintSpecular", "paintSpecularVal", Math.round((opts.specular ?? 0.85) * 100), v => `${v}%`);
    syncSlider("paintOpacity", "paintOpacityVal", Math.round((opts.opacity ?? 0.92) * 100), v => `${v}%`);
  }

  async _applyAiProposal(proposal, persist = true) {
    if (!proposal) return;
    this.paint.clearAiEditedImage();
    this._setScope("full");
    this.seg.selectedPartId = null;

    Object.assign(this.state.paintOptions, proposal.basePaint);
    this.state.selectedColorName = proposal.basePaint.name || proposal.basePaint.hex;

    this.state.partPaints.clear();
    for (const [pid, spec] of Object.entries(proposal.partOverrides || {})) {
      this.state.partPaints.set(pid, { ...spec });
    }

    // Asegurar geometría 3D actualizada del auto antes de proyectar franjas contorneadas
    this.decalManager.setSceneContext({
      stageCanvas: this.paint.stageCanvas,
      detectedParts: this.seg.detectedParts,
      bodyMaskCanvas: this.seg.combinedCanvas
    });

    this.decalManager.decals = (this.decalManager.decals || []).filter(d => d.kind !== "contour-stripe");
    for (const st of proposal.stripes || []) {
      this.decalManager.addContouredStripe({
        name: st.name || "Franjas Contorneadas 3D",
        zone: st.zone || "doors",
        style: st.style || "double-thin",
        color: st.colorHex || "#FFFFFF",
        bandPos: st.bandPos ?? 0.56,
        thicknessPx: st.thicknessPx ?? 6,
        gapPx: st.gapPx ?? 5,
        clipToBody: true
      });
    }
    this.decalManager.selectedId = null;
    this.decalManager.render(this.seg.combinedCanvas);
    this.seg.renderOverlay(ctx => this.decalManager.drawHandles(ctx));

    this._syncPaintControlsUI();
    this.quoteCalc.setFinish(this.state.paintOptions.finish);
    this._refreshPaintRender();
    this._renderDetectedParts(this.seg.detectedParts, this.seg.protectedCount, 0);
    this._renderQuoteSummary();

    if (persist) this._scheduleSave();
  }

  _captureCurrentThumbnailUrl() {
    const thumb = document.createElement("canvas");
    thumb.width = 360;
    thumb.height = 202;
    const tctx = thumb.getContext("2d");
    tctx.drawImage(this.paint.canvas, 0, 0, 360, 202);
    tctx.drawImage(this.decalManager.canvas, 0, 0, 360, 202);
    return thumb.toDataURL("image/jpeg", 0.86);
  }

  async _handleNanoBananaRender(rawText) {
    if (!this.paint.hasImage) {
      this.showToast("Primero sube una fotografía del vehículo.");
      document.getElementById("btnUpload")?.focus();
      return;
    }

    if (!this.aiAssistant.hasGeminiKey()) {
      this.showToast("Ingresa tu clave de Google AI Studio para activar la edición fotorealista con Nano Banana 2.1.");
      document.getElementById("btnOpenGeminiConfig")?.click();
      return;
    }

    const btn = document.getElementById("btnRunNanoBanana");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "🍌 Renderizando…";
    }
    this._setAiOverlay(true, "Editando vehículo con Nano Banana 2.1 (conservando vidrios, faros y entorno)…", 65);

    try {
      const res = await this.aiAssistant.editVehicleWithNanoBanana(rawText, {
        stageCanvas: this.paint.stageCanvas,
        drawRect: this.paint.lastDrawRect,
        paintOptions: {
          ...this.state.paintOptions,
          name: this.state.selectedColorName
        },
        partPaints: this.state.partPaints,
        detectedParts: this.seg.detectedParts,
        decals: this.decalManager.decals
      });

      await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          this.paint.setAiEditedImage(img);
          resolve();
        };
        img.onerror = () => reject(new Error("No se pudo decodificar la imagen devuelta por Nano Banana."));
        img.src = res.dataUrl;
      });

      this.showToast(`Render fotorealista listo (${res.modelUsed}). Usa Antes / Después o Exportar PDF.`);
    } catch (err) {
      console.error("Error Nano Banana:", err);
      this.showToast(`Nano Banana: ${err.message || err}`);
    } finally {
      this._setAiOverlay(false, "Listo", 100);
      if (btn) {
        btn.disabled = false;
        btn.textContent = "🍌 Nano Banana IA";
      }
    }
  }

  async _handleAiPrompt(rawText) {
    const text = (rawText || "").trim();
    if (!text) {
      this.showToast("Escribe o dicta qué colores y franjas quieres aplicar al vehículo.");
      document.getElementById("aiPromptInput")?.focus();
      return;
    }

    if (!this.paint.hasImage) {
      this.showToast("Primero sube una fotografía del vehículo o carga el Auto Demo.");
      document.getElementById("btnUpload")?.focus();
      return;
    }

    const runBtn = document.getElementById("btnRunAiDesign");
    if (runBtn) {
      runBtn.disabled = true;
      runBtn.textContent = "Pensando…";
    }

    try {
      if (this.seg.lastCoveragePct < 0.2 || !this.seg.detectedParts.length) {
        await this.seg.runCarPartsScan(this.paint.stageCanvas);
      }

      const result = await this.aiAssistant.generateDesignProposals(text, {
        paintEngine: this.paint,
        detectedParts: this.seg.detectedParts,
        stageCanvas: this.paint.stageCanvas,
        bodyMaskCanvas: this.seg.combinedCanvas
      });

      if (result.detectedVehicle) {
        const brandEl = document.getElementById("vehicleBrand");
        const modelEl = document.getElementById("vehicleModel");
        if (brandEl && !brandEl.value && result.detectedVehicle.brand) brandEl.value = result.detectedVehicle.brand;
        if (modelEl && !modelEl.value && result.detectedVehicle.model) modelEl.value = result.detectedVehicle.model;
      }

      const tray = document.getElementById("aiProposalsTray");
      const stepsEl = document.getElementById("aiThinkingSteps");
      const gridEl = document.getElementById("aiProposalsGrid");

      if (stepsEl) {
        stepsEl.innerHTML = "";
        for (const step of result.thinkingSteps || []) {
          const li = document.createElement("li");
          li.textContent = step;
          stepsEl.appendChild(li);
        }
      }

      this.lastAiProposals = result.proposals || [];
      const previews = [];
      for (const prop of this.lastAiProposals) {
        await this._applyAiProposal(prop, false);
        previews.push({ prop, thumbUrl: this._captureCurrentThumbnailUrl() });
      }

      // Dejar aplicada automáticamente la Opción 1 para el usuario
      if (this.lastAiProposals[0]) {
        await this._applyAiProposal(this.lastAiProposals[0], true);
      }

      if (gridEl) {
        gridEl.innerHTML = "";
        previews.forEach(({ prop, thumbUrl }, idx) => {
          const label = document.createElement("label");
          label.className = "proposal-card";

          const radio = document.createElement("input");
          radio.type = "radio";
          radio.name = "aiProposalChoice";
          radio.className = "visually-hidden";
          radio.value = prop.id;
          radio.checked = idx === 0;
          radio.addEventListener("change", async () => {
            if (radio.checked) {
              await this._applyAiProposal(prop, true);
              this.showToast(`Aplicada: ${prop.title}`);
            }
          });

          const img = document.createElement("img");
          img.src = thumbUrl;
          img.alt = `Vista previa ${prop.title}: ${prop.subtitle}`;
          img.width = 360;
          img.height = 202;

          const title = document.createElement("strong");
          title.textContent = prop.title;

          const sub = document.createElement("p");
          sub.textContent = prop.subtitle;

          const badge = document.createElement("span");
          badge.className = "proposal-check";
          badge.setAttribute("aria-hidden", "true");
          badge.textContent = idx === 0 ? "✓ Seleccionada" : "Elegir diseño";

          radio.addEventListener("change", () => {
            gridEl.querySelectorAll(".proposal-card").forEach(card => {
              const r = card.querySelector("input");
              const b = card.querySelector(".proposal-check");
              if (b) b.textContent = r?.checked ? "✓ Seleccionada" : "Elegir diseño";
            });
          });

          label.append(radio, img, title, sub, badge);
          gridEl.appendChild(label);
        });
      }

      if (tray) tray.hidden = false;
      this.showToast("3 opciones visuales contorneadas generadas. Elige tu favorita.");
    } catch (err) {
      console.error("Error en Asistente IA:", err);
      this.showToast(`Error generando propuestas IA: ${err.message || err}`);
    } finally {
      if (runBtn) {
        runBtn.disabled = false;
        runBtn.textContent = "✨ 3 Opciones IA";
      }
    }
  }

  _bindRange(inputId, outId, formatter, onVal) {
    const inp = document.getElementById(inputId);
    const out = document.getElementById(outId);
    if (!inp) return;
    inp.addEventListener("input", () => {
      const val = Number(inp.value);
      if (out) out.textContent = formatter(val);
      onVal(val);
      this._scheduleSave();
    });
  }

  _setScope(mode) {
    this.state.scope = mode === "piece" ? "piece" : "full";
    const btnFull = document.getElementById("btnScopeFull");
    const btnPiece = document.getElementById("btnScopePiece");
    if (btnFull) {
      btnFull.classList.toggle("active", this.state.scope === "full");
      btnFull.setAttribute("aria-pressed", String(this.state.scope === "full"));
    }
    if (btnPiece) {
      btnPiece.classList.toggle("active", this.state.scope === "piece");
      btnPiece.setAttribute("aria-pressed", String(this.state.scope === "piece"));
    }
    if (this.state.scope === "piece" && !this.seg.selectedPartId && this.seg.detectedParts.length) {
      this.seg.selectedPartId = this.seg.detectedParts[0].id;
    }
    this._updateActiveTargetUI();
    this._renderDetectedParts(this.seg.detectedParts, this.seg.protectedCount, 0);
  }

  _updateActiveTargetUI() {
    const pill = document.getElementById("activeTargetPill");
    const backBtn = document.getElementById("btnBackToFull");
    if (!pill) return;
    if (this.state.scope === "piece" && this.seg.selectedPartId) {
      const part = this.seg.detectedParts.find(p => p.id === this.seg.selectedPartId);
      pill.textContent = `Editando: ${part?.label || this.seg.selectedPartId}`;
      if (backBtn) backBtn.hidden = false;
    } else {
      pill.textContent = "Objetivo: Todo el Auto";
      if (backBtn) backBtn.hidden = true;
    }
  }

  _applyActivePaintUpdate(partial) {
    this.paint.clearAiEditedImage();
    if (this.state.scope === "piece" && this.seg.selectedPartId) {
      const pid = this.seg.selectedPartId;
      const base = this.state.partPaints.get(pid) || { ...this.state.paintOptions };
      this.state.partPaints.set(pid, { ...base, ...partial });
    } else {
      if (partial.hex && this.state.partPaints.size > 0) {
        this.state.partPaints.clear();
      }
      Object.assign(this.state.paintOptions, partial);
    }
    this._refreshPaintRender();
    this._renderDetectedParts(this.seg.detectedParts, this.seg.protectedCount, 0);
  }

  _refreshPaintRender() {
    this.paint.composePartPaints({
      fullMaskCanvas: this.seg.combinedCanvas,
      fullPaint: this.state.paintOptions,
      partPaintsMap: this.state.partPaints,
      detectedParts: this.seg.detectedParts
    });
  }

  _renderDetectedParts(parts = [], protectedCount = 0, ms = 0) {
    const grid = document.getElementById("detectedPartsGrid");
    const strip = document.getElementById("detectedPartsStrip");
    const summary = document.getElementById("aiProtectedSummary");
    if (!grid || !summary) return;

    if (!parts.length) {
      summary.textContent = "Sube un vehículo para separar cofre, puertas, salpicaderas, defensas y proteger rines/vidrios.";
      grid.innerHTML = "";
      if (strip) {
        strip.innerHTML = "";
        strip.hidden = true;
      }
      this._updateActiveTargetUI();
      return;
    }

    const timing = ms > 0 ? ` en ${ms} ms` : "";
    summary.textContent = `${parts.length} piezas pintables detectadas${timing} · ${protectedCount} zonas (vidrios/rines/faros) protegidas.`;
    grid.innerHTML = "";

    if (strip) {
      strip.hidden = false;
      strip.innerHTML = "";
      const allChip = document.createElement("button");
      allChip.type = "button";
      allChip.className = `part-chip${this.state.scope === "full" ? " active" : ""}`;
      allChip.setAttribute("aria-pressed", String(this.state.scope === "full"));
      allChip.textContent = "🚗 Todo el Auto";
      allChip.addEventListener("click", () => {
        this._setScope("full");
        this.seg.selectedPartId = null;
        this.seg.renderOverlay(ctx => this.decalManager.drawHandles(ctx));
      });
      strip.appendChild(allChip);
    }

    for (const part of parts) {
      const btn = document.createElement("button");
      btn.type = "button";
      const isSelected = this.state.scope === "piece" && this.seg.selectedPartId === part.id;
      const customPaint = this.state.partPaints.get(part.id);
      btn.className = `detected-part-btn${isSelected ? " active" : ""}`;
      btn.dataset.partId = part.id;
      btn.setAttribute("aria-pressed", String(isSelected));
      btn.innerHTML = `
        <span>${customPaint ? "🎨 " : ""}${part.label}</span>
        <small>${Math.round(part.confidence * 100)}% conf · ${part.areaPct}%</small>
      `;
      const selectPartAction = () => {
        this._setScope("piece");
        this.seg.selectedPartId = part.id;
        this._updateActiveTargetUI();
        this.seg.renderOverlay(ctx => this.decalManager.drawHandles(ctx));
        this._renderDetectedParts(parts, protectedCount, 0);
        this.showToast(`Editando pieza: ${part.label}. Elige un color para personalizarla.`);
      };
      btn.addEventListener("click", selectPartAction);
      grid.appendChild(btn);

      if (strip) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = `part-chip${isSelected ? " active" : ""}`;
        chip.setAttribute("aria-pressed", String(isSelected));
        chip.textContent = `${customPaint ? "🎨 " : ""}${part.label.split(" ")[0]} (${Math.round(part.confidence * 100)}%)`;
        chip.addEventListener("click", selectPartAction);
        strip.appendChild(chip);
      }
    }
    this._updateActiveTargetUI();
  }

  _syncDetectedPartsToQuote() {
    const parts = this.seg.detectedParts || [];
    if (!parts.length) {
      this.showToast("Aún no hay piezas detectadas por IA.");
      return;
    }
    this.quoteCalc.clearParts();
    let matched = 0;
    for (const p of parts) {
      if (p.quotePartId) {
        this.quoteCalc.setPartSelected(p.quotePartId, true);
        matched++;
      }
    }
    this._syncPartsCheckboxes();
    this._renderQuoteSummary();
    this._scheduleSave();
    this.showToast(`${matched} piezas mapeadas automáticamente al presupuesto.`);
  }

  _applyColor(hex, name, finish = null) {
    const upper = hex.toUpperCase();
    this.state.selectedColorName = name;
    document.getElementById("selectedColorName").textContent = name;
    document.getElementById("colorPicker").value = upper;
    document.getElementById("hexInput").value = upper;

    document.querySelectorAll(".swatch-btn").forEach(btn => {
      const match = btn.dataset.hex.toUpperCase() === upper;
      btn.setAttribute("aria-pressed", String(match));
      btn.textContent = match ? "✓" : "";
    });

    const patch = finish ? { hex: upper, finish } : { hex: upper };
    this._applyActivePaintUpdate(patch);
    if (this.paint.hasImage && this.seg.lastCoveragePct < 0.2) {
      this.seg.triggerAutoSegment();
      this.showToast("Segmentando vehículo para aplicar el tono…");
    }
    this._scheduleSave();
  }

  _setDecalMode(active) {
    this.seg.setDecalMode(active);
    const btn = document.getElementById("btnToggleDecalMode");
    btn.setAttribute("aria-pressed", String(active));
    this.seg.renderOverlay(ctx => this.decalManager.drawHandles(ctx));
  }

  _renderPartsChecklist() {
    const root = document.getElementById("partsChecklist");
    root.innerHTML = "";
    for (const part of BODY_PARTS_CATALOG) {
      const row = document.createElement("div");
      row.className = "part-item";

      const lbl = document.createElement("label");
      lbl.htmlFor = `part_${part.id}`;

      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.id = `part_${part.id}`;
      cb.dataset.partId = part.id;
      cb.addEventListener("change", () => {
        this.quoteCalc.setPartSelected(part.id, cb.checked);
        this._updatePartsCounter();
        this._renderQuoteSummary();
        this._scheduleSave();
      });

      const titleSpan = document.createElement("span");
      titleSpan.textContent = part.name;

      const meta = document.createElement("span");
      meta.className = "part-meta";
      meta.textContent = `${part.laborHours}h · ${formatCurrency(part.basePrice)}`;

      lbl.appendChild(cb);
      lbl.appendChild(titleSpan);
      row.appendChild(lbl);
      row.appendChild(meta);
      root.appendChild(row);
    }
    this._updatePartsCounter();
  }

  _syncPartsCheckboxes() {
    document.querySelectorAll("#partsChecklist input[type='checkbox']").forEach(cb => {
      cb.checked = this.quoteCalc.selectedIds.has(cb.dataset.partId);
    });
    this._updatePartsCounter();
  }

  _updatePartsCounter() {
    document.getElementById("partsSelectedCount").textContent = `${this.quoteCalc.selectedIds.size} piezas`;
  }

  _renderDecalCatalog() {
    const grid = document.getElementById("decalCatalogGrid");
    grid.innerHTML = "";
    for (const tpl of DECAL_CATALOG) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "decal-catalog-btn";

      if (tpl.svg) {
        const preview = document.createElement("div");
        preview.style.width = "48px";
        preview.style.height = "26px";
        preview.style.color = tpl.defaultColor;
        preview.innerHTML = tpl.svg;
        preview.querySelector("svg")?.setAttribute("aria-hidden", "true");
        preview.querySelector("svg")?.style.setProperty("width", "100%");
        preview.querySelector("svg")?.style.setProperty("height", "100%");
        btn.appendChild(preview);
      } else {
        const img = document.createElement("img");
        img.src = tpl.imageSrc;
        img.alt = "";
        img.width = 28;
        img.height = 28;
        btn.appendChild(img);
      }

      const name = document.createElement("span");
      name.textContent = tpl.name;
      btn.appendChild(name);

      btn.addEventListener("click", async () => {
        await this.decalManager.addFromCatalog(tpl.id);
        this._setDecalMode(true);
        this.showToast(`Vinil "${tpl.name}" agregado — arrástralo sobre el vehículo`);
      });

      grid.appendChild(btn);
    }
  }

  _handleDecalChanged() {
    this.decalManager.render(this.seg.combinedCanvas);
    this.seg.renderOverlay(ctx => this.decalManager.drawHandles(ctx));
    this._syncDecalInspector();
    this._scheduleSave();
  }

  _syncDecalInspector() {
    const selected = this.decalManager.getSelected();
    const controls = document.getElementById("decalControls");
    const hint = document.getElementById("noDecalHint");

    if (!selected) {
      controls.hidden = true;
      hint.hidden = false;
    } else {
      controls.hidden = false;
      hint.hidden = true;
      document.getElementById("decalColorPicker").value = selected.color || "#ffffff";
      document.getElementById("decalScale").value = Math.round(selected.scale * 100);
      document.getElementById("decalScaleVal").textContent = `${Math.round(selected.scale * 100)}%`;
      document.getElementById("decalRotation").value = Math.round(selected.rotationDeg);
      document.getElementById("decalRotationVal").textContent = `${Math.round(selected.rotationDeg)}°`;
      document.getElementById("decalOpacity").value = Math.round(selected.opacity * 100);
      document.getElementById("decalOpacityVal").textContent = `${Math.round(selected.opacity * 100)}%`;
      document.getElementById("chkDecalClip").checked = Boolean(selected.clipToBody);
    }

    const list = document.getElementById("activeDecalsList");
    list.innerHTML = "";
    for (const d of this.decalManager.decals) {
      const li = document.createElement("li");
      li.className = `decal-layer-item${d.id === this.decalManager.selectedId ? " selected" : ""}`;

      const selBtn = document.createElement("button");
      selBtn.type = "button";
      selBtn.className = "decal-select-btn";
      selBtn.textContent = d.name;
      selBtn.addEventListener("click", () => {
        this.decalManager.select(d.id);
        this._setDecalMode(true);
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-inline";
      delBtn.setAttribute("aria-label", `Eliminar vinil ${d.name}`);
      delBtn.textContent = "Quitar";
      delBtn.addEventListener("click", () => this.decalManager.deleteDecal(d.id));

      li.appendChild(selBtn);
      li.appendChild(delBtn);
      list.appendChild(li);
    }
  }

  _renderQuoteSummary() {
    const q = this.quoteCalc.calculate();
    const tbody = document.getElementById("quoteTableBody");
    const tfoot = document.getElementById("quoteTableFoot");

    tbody.innerHTML = `
      <tr>
        <td>${q.isAiEstimate ? "Área estimada por IA MobileSAM" : `Piezas seleccionadas (${q.selectedParts.length})`}</td>
        <td>${q.isAiEstimate ? `${q.maskCoveragePct.toFixed(1)}%` : q.tierLabel}</td>
        <td>—</td>
      </tr>
      <tr>
        <td>Base Color Automotriz</td>
        <td>${q.baseLiters} L</td>
        <td>${formatCurrency(q.baseCost)}</td>
      </tr>
      <tr>
        <td>Transparente + Catalizador (2:1)</td>
        <td>${q.clearLiters} L + ${q.catalystLiters} L</td>
        <td>${formatCurrency(q.clearAndCatCost)}</td>
      </tr>
      <tr>
        <td>Mano de Obra</td>
        <td>${q.laborHours} hrs</td>
        <td>${formatCurrency(q.laborCost)}</td>
      </tr>
    `;

    tfoot.innerHTML = `
      <tr>
        <th scope="row" colspan="2">Subtotal</th>
        <td>${formatCurrency(q.subtotal)}</td>
      </tr>
      <tr>
        <th scope="row" colspan="2">IVA (16%)</th>
        <td>${formatCurrency(q.iva)}</td>
      </tr>
      <tr>
        <th scope="row" colspan="2">Total Estimado MXN</th>
        <td>${formatCurrency(q.total)}</td>
      </tr>
    `;
    this._renderPainterMixFormula(q);
  }

  _renderPainterMixFormula(quoteSummary = null) {
    const box = document.getElementById("painterMixFormulaBox");
    if (!box || !this.workshopAssistant) return;
    const q = quoteSummary || this.quoteCalc.calculate();
    const f = this.workshopAssistant.generatePainterMixFormula({
      colorHex: this.state.paintOptions.hex,
      colorName: this.state.selectedColorName || this.state.paintOptions.hex,
      finish: this.state.paintOptions.finish,
      quote: q
    });
    box.innerHTML = `
      <h3 class="tips-title">${f.title}</h3>
      <ul class="tips-list">
        ${f.mixBreakdown.map(line => `<li>${line}</li>`).join("")}
        <li><strong>Aplicación:</strong> ${f.applicationSpec}</li>
        <li><strong>Cabina:</strong> ${f.bakeSpec}</li>
      </ul>
    `;
  }

  _loadVehicleFile(file) {
    const reader = new FileReader();
    reader.onload = ev => {
      const label = file.name.replace(/\.[^.]+$/, "").slice(0, 32);
      this._loadVehicleFromDataUrl(ev.target.result, label, false);
    };
    reader.readAsDataURL(file);
  }

  _loadVehicleFromDataUrl(dataUrl, label, applyDemoMask = false) {
    const img = new Image();
    img.onload = () => {
      this.state.imageDataUrl = dataUrl;
      this.state.vehicleLabel = label || "Vehículo";
      document.getElementById("emptyDropOverlay").hidden = true;
      document.getElementById("stageVehicleLabel").textContent = this.state.vehicleLabel;

      this.state.partPaints.clear();
      this.aiAssistant.resetNanoBananaSession?.();
      this.decalManager.clearByKind?.("contour-stripe");
      const tray = document.getElementById("aiProposalsTray");
      if (tray) tray.hidden = true;
      this._renderDetectedParts([], 0, 0);
      const imageData = this.paint.setImage(img);
      this.decalManager.setSceneContext({ stageCanvas: this.paint.stageCanvas, detectedParts: [], bodyMaskCanvas: this.seg.combinedCanvas });
      this.seg.encodeAndAnalyze(this.paint.stageCanvas, imageData, { autoAnalyze: !applyDemoMask });

      if (applyDemoMask) {
        // Permite probar inmediatamente la pintura WebGL2 y recorte de viniles en el demo
        const ctx = this.seg.workingCtx;
        ctx.clearRect(0, 0, 1280, 720);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(205, 455);
        ctx.quadraticCurveTo(212, 372, 305, 345);
        ctx.lineTo(445, 255);
        ctx.quadraticCurveTo(605, 222, 805, 260);
        ctx.lineTo(955, 338);
        ctx.quadraticCurveTo(1065, 355, 1085, 435);
        ctx.lineTo(1075, 495);
        ctx.lineTo(980, 502);
        ctx.arc(890, 498, 86, 0, Math.PI, true);
        ctx.lineTo(475, 502);
        ctx.arc(385, 498, 86, 0, Math.PI, true);
        ctx.lineTo(212, 495);
        ctx.closePath();
        ctx.fill();

        // Excluir cristal del demo
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        ctx.beginPath();
        ctx.moveTo(458, 270);
        ctx.quadraticCurveTo(615, 240, 770, 272);
        ctx.lineTo(885, 340);
        ctx.lineTo(355, 340);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        this.seg._composeCombinedMask(true);
        this.decalManager.setSceneContext({
          stageCanvas: this.paint.stageCanvas,
          detectedParts: [],
          bodyMaskCanvas: this.seg.combinedCanvas
        });
      }

      this._scheduleSave();
    };
    img.src = dataUrl;
  }

  _collectOrderData() {
    const out = {};
    for (const id of ORDER_FIELD_IDS) {
      out[id] = document.getElementById(id)?.value?.trim() || "";
    }
    return out;
  }

  async _handleExportPDF() {
    const wasSplit = this.state.splitEnabled;
    try {
      this.showToast("Generando orden de trabajo en PDF…");
      if (wasSplit) this.paint.setSplitCompare(false, this.state.splitPos);
      this.decalManager.render(this.seg.combinedCanvas);
      const quoteSummary = this.quoteCalc.calculate();
      const filename = await exportOrderQuotePDF({
        glCanvas: this.paint.canvas,
        decalCanvas: this.decalManager.canvas,
        quoteSummary,
        paintOptions: {
          ...this.state.paintOptions,
          colorName: this.state.selectedColorName
        },
        orderData: this._collectOrderData()
      });
      this.showToast(`PDF guardado: ${filename}`);
    } catch (err) {
      console.error("Error exportando PDF:", err);
      this.showToast(`Error al exportar PDF: ${err.message || err}`);
    } finally {
      if (wasSplit) this.paint.setSplitCompare(true, this.state.splitPos);
    }
  }

  _scheduleSave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(async () => {
      try {
        const masks = this.seg.exportMaskUrls();
        await saveSessionToIndexedDB({
          imageDataUrl: this.state.imageDataUrl,
          vehicleLabel: this.state.vehicleLabel,
          selectedColorName: this.state.selectedColorName,
          paintOptions: this.state.paintOptions,
          partPaints: Array.from(this.state.partPaints.entries()),
          committedMaskUrl: masks.committedUrl,
          workingMaskUrl: masks.workingUrl,
          selectedParts: Array.from(this.quoteCalc.selectedIds),
          repairTier: this.quoteCalc.repairTier,
          decals: this.decalManager.serialize(),
          orderData: this._collectOrderData()
        });
      } catch (err) {
        console.warn("Autoguardado IndexedDB omitido:", err);
      }
    }, 700);
  }

  async _restoreSavedSession() {
    try {
      const saved = await loadSessionFromIndexedDB();
      if (!saved) return;

      if (saved.orderData) {
        for (const id of ORDER_FIELD_IDS) {
          const el = document.getElementById(id);
          if (el && saved.orderData[id]) el.value = saved.orderData[id];
        }
      }

      if (Array.isArray(saved.selectedParts)) {
        saved.selectedParts.forEach(pid => this.quoteCalc.setPartSelected(pid, true));
        this._syncPartsCheckboxes();
      }
      if (saved.repairTier) {
        this.quoteCalc.setRepairTier(saved.repairTier);
        document.getElementById("repairTierSelect").value = saved.repairTier;
      }

      if (Array.isArray(saved.partPaints)) {
        this.state.partPaints = new Map(saved.partPaints);
      }

      if (saved.paintOptions?.hex) {
        this._applyColor(saved.paintOptions.hex, saved.selectedColorName || "Recuperado");
        this.state.paintOptions = { ...this.state.paintOptions, ...saved.paintOptions };
        this.paint.setOptions(this.state.paintOptions);
        this._syncPaintControlsUI();
      }

      if (Array.isArray(saved.decals) && saved.decals.length) {
        await this.decalManager.restore(saved.decals);
      }

      if (saved.imageDataUrl) {
        await new Promise(resolve => {
          const img = new Image();
          img.onload = async () => {
            this.state.imageDataUrl = saved.imageDataUrl;
            this.state.vehicleLabel = saved.vehicleLabel || "Sesión recuperada";
            document.getElementById("emptyDropOverlay").hidden = true;
            document.getElementById("stageVehicleLabel").textContent = this.state.vehicleLabel;
            const imageData = this.paint.setImage(img);
            this.decalManager.setSceneContext({
              stageCanvas: this.paint.stageCanvas,
              detectedParts: this.seg.detectedParts,
              bodyMaskCanvas: this.seg.combinedCanvas
            });
            this.seg.encodeAndAnalyze(this.paint.stageCanvas, imageData, { autoAnalyze: false });
            await this.seg.restoreFromDataUrls({
              committedUrl: saved.committedMaskUrl,
              workingUrl: saved.workingMaskUrl
            });
            if (this.seg.detectedParts.length === 0) {
              await this.seg.runCarPartsScan(this.paint.stageCanvas);
            }
            this._refreshPaintRender();
            resolve();
          };
          img.onerror = resolve;
          img.src = saved.imageDataUrl;
        });
        this.showToast("Trabajo anterior recuperado desde almacenamiento offline.");
      }

      this._renderQuoteSummary();
    } catch (err) {
      console.warn("No se pudo restaurar sesión IndexedDB:", err);
    }
  }

  _setAiStatus(kind, text) {
    const badge = document.getElementById("aiStatusBadge");
    if (!badge) return;
    badge.className = `status-pill status-${kind}`;
    badge.textContent = text;
  }

  _setAiOverlay(visible, text, value) {
    const overlay = document.getElementById("aiProgressOverlay");
    const txt = document.getElementById("aiProgressText");
    const bar = document.getElementById("aiProgressBar");
    if (!overlay) return;
    overlay.hidden = !visible;
    if (txt && text) txt.textContent = text;
    if (bar && typeof value === "number") {
      bar.value = value;
      bar.textContent = `${value}%`;
    }
  }

  _registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js?v=19").then(reg => {
        reg.update?.().catch(() => {});
      }).catch(err => {
        console.warn("Registro de Service Worker omitido:", err);
      });
    });
  }

  showToast(message) {
    const region = document.getElementById("toastRegion");
    if (!region) return;
    region.innerHTML = "";
    const msg = document.createElement("div");
    msg.className = "toast-msg";
    msg.textContent = message;
    region.appendChild(msg);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      msg.remove();
    }, 3200);
  }
}

window.elRayoApp = new ElRayoStudioApp();
