function qs(sel, root = document) { return root.querySelector(sel); }
function qsa(sel, root = document) { return [...root.querySelectorAll(sel)]; }

document.addEventListener("DOMContentLoaded", () => {

  // ── Scroll Reveal ──
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
  );
  qsa(".reveal").forEach((el) => revealObserver.observe(el));

  // ── Hamburger Menu ──
  const navToggle = qs(".nav-toggle");
  const navDrawer = qs(".nav-drawer");
  const topbar    = qs(".topbar");

  if (navToggle && navDrawer) {
    navToggle.addEventListener("click", () => {
      const isOpen = navDrawer.classList.toggle("open");
      navToggle.classList.toggle("open", isOpen);
      navToggle.setAttribute("aria-expanded", String(isOpen));
      navToggle.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
      document.body.style.overflow = isOpen ? "hidden" : "";
    });

    navDrawer.addEventListener("click", (e) => {
      if (e.target.tagName === "A" || e.target.tagName === "BUTTON") {
        navDrawer.classList.remove("open");
        navToggle.classList.remove("open");
        navToggle.setAttribute("aria-expanded", "false");
        document.body.style.overflow = "";
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && navDrawer.classList.contains("open")) {
        navDrawer.classList.remove("open");
        navToggle.classList.remove("open");
        navToggle.setAttribute("aria-expanded", "false");
        document.body.style.overflow = "";
        navToggle.focus();
      }
    });
  }

  // ── Topbar scroll shadow ──
  if (topbar) {
    window.addEventListener("scroll", () => {
      topbar.classList.toggle("scrolled", window.scrollY > 10);
    }, { passive: true });
  }

  // ── Scroll-to-Top ──
  const scrollBtn = qs(".scroll-top-btn");
  if (scrollBtn) {
    window.addEventListener("scroll", () => {
      scrollBtn.classList.toggle("visible", window.scrollY > 500);
    }, { passive: true });
    scrollBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // ── FAQ acessível ──
  qsa(".faq-q").forEach((btn) => {
    const item   = btn.closest(".faq-item");
    const answer = item?.querySelector(".faq-a");
    if (answer && !answer.id)
      answer.id = "faq-" + Math.random().toString(36).slice(2, 9);
    if (answer) btn.setAttribute("aria-controls", answer.id);
    btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("click", () => {
      const isOpen = item.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(isOpen));
    });
  });

  // ── Upload + preview ──
  const uploadArea         = qs("[data-upload]");
  const uploadInput        = qs("[data-upload-input]");
  const uploadText         = qs("[data-upload-text]");
  const previewImg         = qs("#preview-exame");
  const previewPlaceholder = qs("#preview-placeholder");

  if (uploadArea && uploadInput) {
    uploadArea.addEventListener("click", () => uploadInput.click());

    uploadArea.addEventListener("dragover", (e) => {
      e.preventDefault();
      uploadArea.classList.add("dragover");
    });
    uploadArea.addEventListener("dragleave", () =>
      uploadArea.classList.remove("dragover")
    );
    uploadArea.addEventListener("drop", (e) => {
      e.preventDefault();
      uploadArea.classList.remove("dragover");
      if (e.dataTransfer.files.length) {
        uploadInput.files = e.dataTransfer.files;
        showFileInfo();
        showPreview();
      }
    });
    uploadInput.addEventListener("change", () => {
      showFileInfo();
      showPreview();
    });

    function showFileInfo() {
      const file = uploadInput.files[0];
      if (!file) return;
      const max = 5 * 1024 * 1024;
      if (file.size > max) {
        setUploadStatus(`⚠ Arquivo acima de 5MB (${(file.size/1024/1024).toFixed(1)}MB). Selecione uma imagem menor.`, "err");
        uploadInput.value = "";
        resetPreview();
        return;
      }
      const allowed = ["image/jpeg", "image/png"];
      if (!allowed.includes(file.type)) {
        setUploadStatus("Formato inválido. Use JPG ou PNG.", "err");
        uploadInput.value = "";
        resetPreview();
        return;
      }
      setUploadStatus(`✓ Selecionado: ${file.name} (${(file.size/1024/1024).toFixed(2)} MB)`, "ok");
    }

    function showPreview() {
      const file = uploadInput.files[0];
      if (!file || !previewImg || !previewPlaceholder) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        previewImg.src = e.target.result;
        previewImg.style.display = "block";
        previewPlaceholder.style.display = "none";
      };
      reader.readAsDataURL(file);
    }

    function resetPreview() {
      if (previewImg) previewImg.style.display = "none";
      if (previewPlaceholder) {
        previewPlaceholder.style.display = "inline";
        previewPlaceholder.textContent = "Nenhuma imagem válida selecionada.";
      }
    }

    function setUploadStatus(msg, type) {
      if (!uploadText) return;
      uploadText.textContent = msg;
      uploadText.className = "diag-upload-status " + (type || "");
    }
  }

  // ── Botão Processar com IA ──
  const processBtn = qs("[data-process]");
  if (processBtn) {
    processBtn.addEventListener("click", async () => {
      const resultTitle   = qs("[data-result-title]");
      const resultProb    = qs("[data-result-prob]");
      const resultTags    = qs("[data-result-tags]");
      const resultExplain = qs("[data-result-explain]");
      const status        = qs("[data-status]");
      const statusAnalise = qs("#status-analise");
      const confBar       = qs("#conf-bar");

      const idade   = qs("#idade")?.value.trim();
      const sexo    = qs("#sexo")?.value.trim();
      const local   = qs("#localizacao")?.value.trim();
      const sintoma = qs("#sintomas")?.value.trim();

      if (!uploadInput?.files.length || !idade || !sexo || !local) {
        setStatus(status, "error", "⚠ Preencha o upload e os dados clínicos obrigatórios antes de processar.");
        shakeEl(processBtn);
        return;
      }

      processBtn.disabled = true;
      processBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke-dasharray="31.4" stroke-dashoffset="10" style="animation:spin 1s linear infinite;transform-origin:center"/></svg> Processando…';
      setStatus(status, "", "Processando exame com IA...");
      if (statusAnalise) statusAnalise.textContent = "Em processo de análise...";

      await new Promise(r => setTimeout(r, 1600));

      const prob = (82 + Math.random() * 11).toFixed(1);

      if (resultTitle) resultTitle.textContent = "Provável cisto odontogênico inflamatório";
      if (resultProb) { resultProb.textContent = "–"; animateNumber(resultProb, parseFloat(prob), 900); }
      if (confBar) { setTimeout(() => { confBar.style.width = prob + "%"; }, 200); }

      if (resultTags) {
        resultTags.innerHTML = "";
        [idade + " anos", sexo, local, sintoma || "Sem sintoma informado"].forEach((t) => {
          const el = document.createElement("span");
          el.className = "diag-tag";
          el.textContent = t;
          resultTags.appendChild(el);
        });
      }

      if (resultExplain) {
        resultExplain.textContent =
          "A sugestão considera padrão radiográfico, localização, faixa etária e sintomas relatados. " +
          "Em uma versão real, esta área exibirá mapa de calor e fatores de relevância da IA.";
      }

      setStatus(status, "success", "✓ Análise concluída. Interprete o resultado junto à avaliação clínica.");
      if (statusAnalise) statusAnalise.textContent = "Análise concluída.";

      processBtn.disabled = false;
      processBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> Processar com IA`;
    });
  }

  // ── Formulário de Contato ──
  const contactBtn = qs(".form .btn-primary");
  if (contactBtn) {
    contactBtn.addEventListener("click", () => {
      const nome  = qs("#contNome")?.value.trim();
      const email = qs("#contEmail")?.value.trim();
      const msg   = qs("#contMensagem")?.value.trim();
      if (!nome || !email || !msg) {
        [qs("#contNome"), qs("#contEmail"), qs("#contMensagem")].forEach(f => {
          if (f && !f.value.trim()) {
            f.style.borderColor = "rgba(196,77,77,.6)";
            f.addEventListener("input", () => { f.style.borderColor = ""; }, { once: true });
          }
        });
        return;
      }
      contactBtn.disabled = true;
      contactBtn.textContent = "Enviando…";
      setTimeout(() => {
        contactBtn.textContent = "✓ Mensagem enviada!";
        contactBtn.style.borderColor = "rgba(42,157,111,.5)";
        contactBtn.style.color = "#4ecca3";
        setTimeout(() => {
          contactBtn.disabled = false;
          contactBtn.textContent = "Enviar mensagem";
          contactBtn.style.borderColor = "";
          contactBtn.style.color = "";
        }, 3000);
      }, 1200);
    });
  }

  // ── Exportar relatório ──
  const exportBtn = qs("#btn-exportar");
  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      const prob = qs("[data-result-prob]")?.textContent;
      if (!prob || prob === "–") {
        exportBtn.textContent = "⚠ Processe primeiro";
        setTimeout(() => { exportBtn.textContent = "Exportar relatório"; }, 2000);
        return;
      }
      exportBtn.textContent = "Em breve…";
      setTimeout(() => { exportBtn.textContent = "Exportar relatório"; }, 2000);
    });
  }

  // ── Navegação ──
  qsa("[data-open-home]").forEach((btn) =>
    btn.addEventListener("click", () => { window.location.href = "home.html"; })
  );
  qsa("[data-open-diagnostico]").forEach((btn) =>
    btn.addEventListener("click", () => { window.location.href = "diagnostico.html"; })
  );

  // ── Helpers ──
  function animateNumber(el, target, duration) {
    const start = performance.now();
    function update(now) {
      const progress = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      el.textContent = (target * ease).toFixed(1) + "%";
      if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  }

  function setStatus(el, type, msg) {
    if (!el) return;
    el.className = "diag-notice" + (type ? " " + type : "");
    el.textContent = msg;
  }

  function shakeEl(el) {
    el.style.animation = "none";
    el.offsetHeight;
    el.style.animation = "shake .35s ease";
    setTimeout(() => (el.style.animation = ""), 400);
  }
});

// ── Keyframes injetados ──
const styleEl = document.createElement("style");
styleEl.textContent = `
@keyframes shake {
  0%, 100% { transform: translateX(0); }
  25%       { transform: translateX(-6px); }
  75%       { transform: translateX(6px); }
}
@keyframes spin {
  from { transform: rotate(0deg); }
  to   { transform: rotate(360deg); }
}
`;
document.head.appendChild(styleEl);