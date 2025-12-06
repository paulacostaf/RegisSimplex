// ====================== UTIL ======================
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const el = (tag, attrs = {}, html = "") => {
  const e = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
  if (html) e.innerHTML = html;
  return e;
};
const fmt = v => {
  if (!Number.isFinite(v)) return "—";
  if (Math.abs(v) < 1e-10) return "0";
  // Arredonda para 6 casas (ex: 1/3 -> 0.333333)
  // Converte de volta para Number (ex: 6.000000 -> 6)
  const num = Number(v.toFixed(6));
  // Converte para string (ex: 6 -> "6", 0.500000 -> "0.5")
  return num.toString();
};

function readNumber(raw, notacao) {
  const v = (raw || "").toString().trim();
  if (!v) return 0;
  if (notacao === "fracao" && v.includes("/")) {
    const [a, b] = v.split("/").map(x => x.trim());
    const A = Number(a.replace(",", "."));
    const B = Number(b.replace(",", "."));
    if (Number.isFinite(A) && Number.isFinite(B) && B !== 0) return A / B;
  }
  const num = Number(v.replace(",", "."));
  return Number.isFinite(num) ? num : 0;
}

// Normaliza o sistema: se b_i < 0, multiplica a linha por -1 e inverte o sinal
function normalizeSystem(A, b, signos){
  const A2 = A.map(r => r.slice());
  const b2 = b.slice();
  const s2 = signos.slice();
  for (let i=0;i<b2.length;i++){
    if (b2[i] < 0){
      b2[i] = -b2[i];
      for (let j=0;j<A2[i].length;j++) A2[i][j] = -A2[i][j];
      s2[i] = s2[i] === "<=" ? ">=" : s2[i] === ">=" ? "<=" : "=";
    }
  }
  return {A: A2, b: b2, signos: s2};
}

// Ativar Regra de Bland para evitar ciclos
const USE_BLAND = true;

// Logger seguro: usa console e, se existir #logIteracoes, também mostra na tela
function log(msg){
  // manda para o console sem tags HTML (útil para debug)
  try { console.log(String(msg).replace(/<[^>]+>/g, '')); } catch(_) {}

  // se você criar um <ol id="logIteracoes"> no HTML, mostramos lá também
  const ol = document.getElementById("logIteracoes");
  if (ol) {
    const li = document.createElement("li");
    li.innerHTML = msg;
    ol.appendChild(li);
  }
}

// =================== TELA 1 (index) ===================
function bootIndex() {
  const btn = $("#btnAvancar");
  if (!btn) return;

  const nome = $("#nomeProblema");
  const numVars = $("#numVars");
  const numRes = $("#numRes");
  const chkDec = $("#chkDecimal");
  const chkFrac = $("#chkFracao");

  chkDec?.addEventListener("change", () => {
    if (chkDec.checked) chkFrac.checked = false;
  });
  chkFrac?.addEventListener("change", () => {
    if (chkFrac.checked) chkDec.checked = false;
  });

  btn.addEventListener("click", () => {
    const n = parseInt(numVars.value, 10);
    const m = parseInt(numRes.value, 10);
    if (!n || n <= 0 || !m || m <= 0) {
      alert("Informe números válidos para variáveis e restrições.");
      return;
    }
    const setup = {
      nome: (nome.value || "Problema sem título").trim(),
      n,
      m,
      notacao: chkFrac?.checked ? "fracao" : "decimal",
      tipo: "max"
    };
    localStorage.setItem("regis.setup", JSON.stringify(setup));
    window.location.href = "problema.html";
  });
}

// ================= TELA 2 (problema.html) =================
function bootProblema() {
  const btn = $("#btnMontar");
  const btnVoltar = $("#btnVoltar"); // <<< ADICIONE ESTA LINHA
  const linhaFO = $("#linhaFO");
  const boxRes  = $("#restricoesBox");
  if (!btn || !linhaFO || !boxRes) return;

  const setup = JSON.parse(localStorage.getItem("regis.setup") || "null");
  if (!setup) { window.location.href = "index.html"; return; }

  const selTipoProb = $("#tipoProblemaSel");
  const selTipoSol  = $("#tipoSolucaoSel");
  selTipoProb.value = setup.tipo || "";
  selTipoProb.addEventListener("change", () => {
    setup.tipo = selTipoProb.value;
    localStorage.setItem("regis.setup", JSON.stringify(setup));
  });

  // --- FUNÇÃO OBJETIVO: Z = c1 x1 + c2 x2 + ...
  linhaFO.innerHTML = "";
  const zEq = el("span", { class: "eq" }); zEq.textContent = "Z =";
  linhaFO.appendChild(zEq);

  for (let j = 1; j <= setup.n; j++) {
    const coef = el("input", {
      class: "input input--sm",
      type: setup.notacao === "fracao" ? "text" : "number",
      step: "any",
      placeholder: setup.notacao === "fracao" ? "3/2" : "1.5",
      ["data-fo"]: j
    });
    linhaFO.appendChild(coef);

    const varx = el("span", { class: "var" }); varx.textContent = `x${j}`;
    linhaFO.appendChild(varx);

    if (j < setup.n) {
      const plus = el("span", { class: "plus" }); plus.textContent = "+";
      linhaFO.appendChild(plus);
    }
  }

  // --- RESTRIÇÕES: com seletor de sinal (≤ = ≥) e RHS
  boxRes.innerHTML = "";
  for (let i = 1; i <= setup.m; i++) {
    const row  = el("div", { class: "restricao-row" });
    const rot  = el("span", { class: "pill" }); rot.textContent = `RESTRIÇÃO ${i}:`;
    row.appendChild(rot);

    const linha = el("div", { class: "math" });

    // Soma a_ij xj
    for (let j = 1; j <= setup.n; j++) {
      const aij = el("input", {
        class: "input input--sm",
        type: setup.notacao === "fracao" ? "text" : "number",
        step: "any",
        placeholder: setup.notacao === "fracao" ? "5/3" : "2",
        ["data-a"]: `${i}-${j}`
      });
      linha.appendChild(aij);

      const varx = el("span", { class: "var" }); varx.textContent = `x${j}`;
      linha.appendChild(varx);

      if (j < setup.n) {
        const plus = el("span", { class: "plus" }); plus.textContent = "+";
        linha.appendChild(plus);
      }
    }

    // seletor de sinal
    const sinal = el("select", { class: "input input--sm", ["data-sinal"]: `${i}` });
    sinal.innerHTML = `
      <option value="<=">≤</option>
      <option value="=" selected>=</option>
      <option value=">=">≥</option>`;
    linha.appendChild(sinal);

    // RHS (b_i)
    const bi = el("input", {
      class: "input input--sm",
      type: setup.notacao === "fracao" ? "text" : "number",
      step: "any",
      placeholder: setup.notacao === "fracao" ? "7/4" : "10",
      ["data-b"]: `${i}`
    });
    linha.appendChild(bi);

    row.appendChild(linha);
    boxRes.appendChild(row);
  }

  btnVoltar?.addEventListener("click", () => {
    window.location.href = "index.html";
  });

  // --- AVANÇAR: lê FO, A, b, sinais; normaliza (se helper existir) e vai pro tableau
  btn.addEventListener("click", () => {
    // FO
    const c = [];
    for (let j = 1; j <= setup.n; j++) {
      c.push(readNumber($(`[data-fo="${j}"]`).value, setup.notacao));
    }

    // A, b, signos
    const A = [], b = [], signos = [];
    for (let i = 1; i <= setup.m; i++) {
      const lin = [];
      for (let j = 1; j <= setup.n; j++) {
        lin.push(readNumber($(`[data-a="${i}-${j}"]`).value, setup.notacao));
      }
      A.push(lin);
      b.push(readNumber($(`[data-b="${i}"]`).value, setup.notacao));
      signos.push($(`[data-sinal="${i}"]`)?.value || "=");
    }

    // Normalização de RHS negativo
    let A2 = A, b2 = b, s2 = signos;
    if (typeof normalizeSystem === "function") {
      const norm = normalizeSystem(A, b, signos);
      A2 = norm.A; b2 = norm.b; s2 = norm.signos;
    }

    const problema = {
      ...setup,
      tipo: selTipoProb.value || setup.tipo || "max",
      solucao: selTipoSol.value || "simplex",
      c,
      A: A2,
      b: b2,
      signos: s2
    };

    localStorage.setItem("regis.problema", JSON.stringify(problema));
    window.location.href = "tableau.html";
  });
}
// ============== MEUS_PROBLEMAS.HTML ==============
function bootMeusProblemas(){
  const wrap = document.getElementById("listaProblemas");
  if(!wrap) return; // só roda nesta página

  const getAll = () => JSON.parse(localStorage.getItem("regis.historico")||"[]");
  const setAll = (arr) => localStorage.setItem("regis.historico", JSON.stringify(arr));

  const renderLista = () => {
    const arr = getAll();
    if(!arr.length){
      wrap.innerHTML = `<p style="margin:12px 0">Você ainda não salvou nenhum problema.</p>`;
      return;
    }
    wrap.innerHTML = arr.map(item=>{
      const nome = (item.nome || "Sem título");
      return `
        <div>
          <div class="problema-item">
            <div class="problema-nome">${nome}</div>
            <div class="problema-botoes">
              <button class="problema-btn" data-open="${item.id}">ACESSAR</button>
              <button class="problema-btn" data-del="${item.id}">DELETAR</button>
            </div>
          </div>
          <hr class="problema-hr">
        </div>
      `;
    }).join("");
  };

  // Delegação de eventos dos cards
  wrap.addEventListener("click",(e)=>{
    const t = e.target;
    if(!(t instanceof HTMLElement)) return;

    const openId = t.getAttribute("data-open");
    const expId  = t.getAttribute("data-export");
    const delId  = t.getAttribute("data-del");

    if(openId){
      const it = getAll().find(x=>String(x.id)===openId);
      if(it){
        localStorage.setItem("regis.problema", JSON.stringify(it.problema));
        window.location.href = "tableau.html";
      }
      return;
    }

    if(expId){
      const it = getAll().find(x=>String(x.id)===expId);
      if(it){
        const blob = new Blob([JSON.stringify(it, null, 2)], {type:"application/json"});
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${(it.nome||"problema").replace(/\s+/g,'_')}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }
      return;
    }

    if(delId){
      const arr = getAll().filter(x=>String(x.id)!==delId);
      setAll(arr);
      renderLista();
      return;
    }
  });

  // Botões do topo
  document.getElementById("btnNovo")?.addEventListener("click", ()=> window.location.href="index.html");
  document.getElementById("btnLimpar")?.addEventListener("click", ()=>{
    if(confirm("Apagar todos os problemas salvos?")){
      localStorage.removeItem("regis.historico");
      renderLista();
    }
  });

  renderLista();
}

// Salva o problema atual na lista "regis.historico"
function attachSalvar(S, prob){
  const btn = document.getElementById("btnSalvar");
  if (!btn) return;

  // evita listeners duplicados se reusar a tela
  btn.onclick = () => {
    const reg = {
      id: Date.now(),
      nome: prob.nome || "Sem título",
      n: prob.n,
      m: prob.m,
      tipo: prob.tipo,
      createdAt: new Date().toISOString(),
      // guardamos os dados de entrada; o tableau é remontado ao abrir
      problema: prob
    };
    const arr = JSON.parse(localStorage.getItem("regis.historico") || "[]");
    arr.unshift(reg);
    localStorage.setItem("regis.historico", JSON.stringify(arr));
    alert("Salvo em Meus Problemas.");
  };
}

function montarProblemaDual(primal) {
  if (!primal || !Array.isArray(primal.A) || !Array.isArray(primal.b) || !Array.isArray(primal.c)) {
    throw new Error("Problema primal inválido.");
  }

  const m = primal.m;  // restrições primal
  const n = primal.n;  // variáveis primal
  const cD = primal.b.map(v => -v);

  // Matriz Aᵀ (n restrições, m variáveis)
  const AD = [];
  for (let j = 0; j < n; j++) {
    const linha = [];
    for (let i = 0; i < m; i++) linha.push(-primal.A[i][j]);
    AD.push(linha);
  }

    // RHS vira -c
    const bD = primal.c.map(v => -v);

  // Sinais agora são todos ≤
  const signosD = Array(n).fill("<=");

  return {
    nome: (primal.nome || "Problema") + " — Dual",
    n: m,
    m: n,
    tipo: "max",
    notacao: primal.notacao,
    solucao: "simplex",
    c: cD,
    A: AD,
    b: bD,
    signos: signosD,
  };
}


function gerarPainelPrimalDual(primal) {
  try {
    const dual = montarProblemaDual(primal);

    // ===== helper para imprimir matriz de forma organizada =====
    const formatMatrix = (M) => {
      return M.map(row => 
        "[" + row.map(fmt).join("  ") + "]"
      ).join("<br>");
    };

    let html = `
      <h4>PRIMAL vs DUAL</h4>
      <table class="table">
        <thead>
          <tr><th>PRIMAL (Max)</th><th>DUAL (Min)</th></tr>
        </thead>
        <tbody>

          <tr>
            <td><b>Z =</b> ${primal.c.map(fmt).join(", ")}</td>
            <td><b>W =</b> ${dual.c.map(fmt).join(", ")}</td>
          </tr>

          <tr>
            <td>
              <b>A:</b><br>
              ${formatMatrix(primal.A)}
            </td>
            <td>
              <b>Aᵀ:</b><br>
              ${formatMatrix(dual.A)}
            </td>
          </tr>

          <tr>
            <td><b>b:</b> [${primal.b.map(fmt).join(", ")}]</td>
            <td><b>bᴰ:</b> [${dual.b.map(fmt).join(", ")}]</td>
          </tr>

        </tbody>
      </table>
    `;

    return html;

  } catch (e) {
    return `<p class="warn">${e.message}</p>`;
  }
}

// ============== TELA 3 (tableau.html) ==============
function bootTableau() {
  const box = $("#tableauBox");
  if (!box) return;

  const prob = JSON.parse(localStorage.getItem("regis.problema") || "null");
  if (!prob) { window.location.href = "problema.html"; return; }

  $("#resumoProblema") &&
    ($("#resumoProblema").textContent =
      `${prob.nome || "Problema"} — ${prob.n} variáveis, ${prob.m} restrições — ${prob.tipo.toUpperCase()}`);
        // === BOTÃO "RESOLVER DUAL"===

// ... dentro de bootTableau ...
  const btnDual = document.getElementById("btnDual");
  if (btnDual) {
    btnDual.addEventListener("click", () => {
      try {
        // Monta o objeto do problema Dual
        const dual = montarProblemaDual(prob);
        
        if (typeof normalizeSystem === "function") {
           const norm = normalizeSystem(dual.A, dual.b, dual.signos);
           dual.A = norm.A;
           dual.b = norm.b;
           dual.signos = norm.signos;
        }

        localStorage.setItem("regis.problema", JSON.stringify(dual));
        window.open("tableau.html", "_blank");
      } catch (e) {
        alert(e.message || "Não foi possível montar o problema dual automaticamente.");
      }
    });
  }


  // --------- Estado do Simplex ----------
  const S = {
    phase: 1,               // 1 = Fase I, 2 = Fase II
    tipo: prob.tipo,        // "max" | "min"
    n: prob.n,
    m: prob.m,
    c: prob.c.slice(),      // FO original
    A: prob.A.map(r => r.slice()),
    b: prob.b.slice(),
    signos: prob.signos.slice(), // "=" ou "≤"
    vars: [],
    basicas: [],
    tableau: null,
    iter: 0,
    log: [],
    lastPivot: { row: null, col: null, val: null }
  };
if (prob.isDualPadrao) {
  montarDualPadrao();
  updatePainelInteracao();
  return;
}

  $("#btnIterar")?.addEventListener("click", iteracao);
  $("#btnResolver")?.addEventListener("click", resolverTudo);
  $("#btnReiniciar")?.addEventListener("click", () => {
    montarFase1();
    updatePainelInteracao();
  $("#logIteracoes") && ($("#logIteracoes").innerHTML = "");
  $("#solucaoBox") && ($("#solucaoBox").innerHTML = "");
  });

const btnGrafico = $("#btnGrafico");

if (btnGrafico) {
    btnGrafico.style.display = "block";

    btnGrafico.addEventListener("click", () => {

        if (prob.n !== 2) {
            alert("O gráfico só está disponível para problemas com exatamente 2 variáveis.");
            return;
        }
        window.open("grafico.html", "_blank");
    });
}

// --- BOTÃO DE ANÁLISE DE SENSIBILIDADE ---
const btnSens = document.getElementById("btnSensibilidade");

if (btnSens) {

  btnSens.addEventListener("click", () => {

    // Condições para sensibilidade funcionar:
    const podeSensibilidade =
      prob.tipo === "max" &&
      prob.signos.every(s => s === "<=") &&
      prob.solucao !== "big-m" && prob.solucao !== "fase1" && prob.solucao !== "inviavel"


    if (!podeSensibilidade) {
      alert("A análise de sensibilidade está disponível somente para problemas de maximização com todas as restrições do tipo ≤.");
      return;
    }

    if (!S.tableau) {
      alert("Resolva o problema antes de gerar a análise de sensibilidade.");
      return;
    }

    const box = document.getElementById("sensibilidadeBox");
    const content = document.getElementById("sensibilidadeConteudo");

    box.style.display = "block";
    content.innerHTML = gerarAnaliseSensibilidade(S);
  });
}

  const MAX_HIST = 5;

  // ========================================================
  // FUNÇÃO DE ANÁLISE DE SENSIBILIDADE COMPLETA E À PROVA DE ERROS
  // ========================================================
  function gerarAnaliseSensibilidade(S) {
  const T = S.tableau;
  if (!T) return "<p>Nenhum tableau encontrado.</p>";

  const n = S.n;
  const m = S.m;
  const vars = S.vars;
  const basicas = S.basicas;
  const rowZ = T[0];
  const custosReduzidos = rowZ.slice(0, rowZ.length - 1);

  // ---------- FOLGAS VERDADEIRAS (b - A x*) ----------
  let folgas = Array(m).fill(0);

  if (prob && prob.A && prob.b && prob.solucao && prob.solucao.x) {
    const x = prob.solucao.x; // solução ótima contínua

    folgas = prob.A.map((linha, i) => {
      let lhs = 0;
      for (let j = 0; j < n; j++) {
        lhs += linha[j] * x[j];
      }
      return prob.b[i] - lhs; // folga = b - A x*
    });
  }

  // ---------- PREÇOS SOMBRA ----------
  const precosSombra = [];
  for (let i = 0; i < m; i++) {
    const nomeSlack = `f${i + 1}`;           // folga da restrição i+1
    const colIdx = vars.indexOf(nomeSlack);  // coluna dessa folga no tableau

    // No simplex padrão de max, λ_i = Z_j - C_j na coluna da folga
    const lambda = colIdx >= 0 ? rowZ[colIdx] : 0;
    precosSombra.push(lambda);
  }

  // ---------- INTERVALOS PARA C_i ----------
  const intervaloC = [];
  for (let j = 0; j < n; j++) {
    const nome = vars[j];
    const tipo = basicas.includes(nome) ? "Básica" : "Não Básica";
    const cr = custosReduzidos[j];

    if (tipo === "Não Básica") {
      if (cr > 0) {
        intervaloC.push({
          var: nome,
          intervalo: `Pode aumentar até ${fmt(rowZ[j])} (Zⱼ - Cⱼ = ${fmt(cr)})`,
        });
      } else if (cr < 0) {
        intervaloC.push({
          var: nome,
          intervalo: `Pode diminuir até ${fmt(rowZ[j])} (Zⱼ - Cⱼ = ${fmt(cr)})`,
        });
      } else {
        intervaloC.push({ var: nome, intervalo: "Neutro — variável no limite da base" });
      }
    } else {
      // Para variáveis básicas, estimativa simples
      const linhaBase = T[basicas.indexOf(nome) + 1] || [];
      const positivos = [], negativos = [];
      for (let k = 0; k < n; k++) {
        if (linhaBase[k] > 1e-10) positivos.push(custosReduzidos[k] / linhaBase[k]);
        if (linhaBase[k] < -1e-10) negativos.push(custosReduzidos[k] / linhaBase[k]);
      }
      const min = negativos.length ? Math.max(...negativos) : "-∞";
      const max = positivos.length ? Math.min(...positivos) : "+∞";
      intervaloC.push({ var: nome, intervalo: `[ ${fmt(min)} , ${fmt(max)} ]` });
    }
  }

  // ---------- INTERVALOS PARA b_i ----------
  const intervaloB = [];
  for (let i = 0; i < m; i++) {
    const nomeR = "R" + (i + 1);
    const sombra = precosSombra[i];
    const folga = folgas[i];

    if (Math.abs(sombra) < 1e-10) {
      intervaloB.push({ restricao: nomeR, intervalo: "Ilimitado (preço sombra = 0)" });
    } else if (Math.abs(folga) < 1e-12) {
      // restrição ativa → não pode variar mantendo a mesma base
      intervaloB.push({ restricao: nomeR, intervalo: "0 (restrição ativa)" });
    } else {
      const delta = folga / sombra;
      intervaloB.push({
        restricao: nomeR,
        intervalo: `Pode variar até ${fmt(delta)} (folga = ${fmt(folga)}, λ = ${fmt(sombra)})`,
      });
    }
  }

  // ---------- MONTAR HTML ----------
  let html = `
    <table class="table">
      <thead>
        <tr>
          <th>Variável</th>
          <th>Tipo</th>
          <th>Custo Reduzido (Z<sub>j</sub> - C<sub>j</sub>)</th>
        </tr>
      </thead>
      <tbody>
  `;

  for (let j = 0; j < n; j++) {
    const nome = vars[j];
    const tipo = basicas.includes(nome) ? "Básica" : "Não Básica";
    html += `
      <tr>
        <td>${nome}</td>
        <td>${tipo}</td>
        <td>${fmt(custosReduzidos[j])}</td>
      </tr>
    `;
  }
  html += `</tbody></table><br/>`;

  // Preços sombra
  html += `
    <h4>Preços Sombra (Multiplicadores Simplex)</h4>
    <table class="table">
      <thead>
        <tr>
          <th>Restrição</th>
          <th>Variável Básica</th>
          <th>Preço Sombra</th>
        </tr>
      </thead>
      <tbody>
  `;
  for (let i = 0; i < m; i++) {
    html += `
      <tr>
        <td>R${i + 1}</td>
        <td>${basicas[i]}</td>
        <td>${fmt(precosSombra[i])}</td>
      </tr>
    `;
  }
  html += `</tbody></table><br/>`;

  // Intervalos de estabilidade - c_i
  html += `
    <h4>Intervalos de Estabilidade — Coeficientes da FO (c<sub>i</sub>)</h4>
    <table class="table">
      <thead><tr><th>Variável</th><th>Intervalo de Variação</th></tr></thead>
      <tbody>
  `;
  intervaloC.forEach(it => {
    html += `<tr><td>${it.var}</td><td>${it.intervalo}</td></tr>`;
  });
  html += `</tbody></table><br/>`;

  // Intervalos de estabilidade - b_i
  html += `
    <h4>Intervalos de Estabilidade — Lados Direitos (b<sub>i</sub>)</h4>
    <table class="table">
      <thead><tr><th>Restrição</th><th>Intervalo de Variação</th></tr></thead>
      <tbody>
  `;
  intervaloB.forEach(it => {
    html += `<tr><td>${it.restricao}</td><td>${it.intervalo}</td></tr>`;
  });
  html += `</tbody></table>`;

  // Texto final
  html += `
    <p style="margin-top:16px; color:#0f2a4b;">
      <b>Interpretação:</b><br/>
      • Custos reduzidos mostram a variação no valor de Z se uma variável não básica entrar na base.<br/>
      • Preços sombra indicam o quanto Z muda por unidade de variação no limite da restrição.<br/>
      • Intervalos mostram a faixa de estabilidade da base ótima — se ultrapassados, a base muda.<br/>
      • Casos com "±∞" indicam variação ilimitada (solução robusta).
    </p>
  `;

  return html;
}


  function updatePainelInteracao() {

  const hist = document.getElementById("histBox");
  const tbl  = document.getElementById("tableauBox");
  if (hist && tbl && S.iter > (S.log.length > 0 ? (S.log[S.log.length-1].iter) : -1)) {
    S.log.push({iter: S.iter, html: tbl.innerHTML}); // Usamos S.log para evitar duplicatas
    
    const mini = document.createElement("div");
    mini.className = "mini";
    mini.innerHTML = `<h4>ITERAÇÃO ${S.iter}</h4>` + tbl.innerHTML;
    hist.prepend(mini);
    while (hist.children.length > MAX_HIST) hist.removeChild(hist.lastChild);
  }

  const nEl = document.getElementById("nInteracao");
  const pEl = document.getElementById("pivotDesc");
  const eEl = document.getElementById("entradaDesc");
  const sEl = document.getElementById("saidaDesc");

  if (!eEl || !sEl) {
  alert("ERRO DE CACHE: O seu navegador está a usar um tableau.html antigo. Por favor, limpe a cache do navegador (F12 -> clique direito em 'Recarregar' -> 'Esvaziar cache')!");
  return;
  }

  if (!nEl || !pEl || !eEl || !sEl) return; // Aborta se os elementos HTML não existirem

  nEl.textContent = String(S.iter); // Atualiza o número da iteração atual

  // 1. Verificar se a tabela atual já está otimizada
  if (isOtimizado()) {
    eEl.innerHTML = '<p><b>1. Análise de Entrada (Linha Z):</b><br>Todos os custos reduzidos são não-negativos.</p>';
    sEl.innerHTML = '<p><b>2. Análise de Saída (Teste da Razão):</b><br>—</p>';
    pEl.innerHTML = '<span style="color:#0a7f42; font-weight:700;">SOLUÇÃO ÓTIMA ATINGIDA</span>';
    return;
  }

  const painelPD = document.getElementById("painelPrimalDual");
  if (painelPD) {
  painelPD.innerHTML = gerarPainelPrimalDual(prob);
  }

  // 2. Encontrar Variável de Entrada (Coluna Pivô)
  const col = escolherEntrada();
  const varEntra = S.vars[col];
  const custo = S.tableau[0][col];
  eEl.innerHTML = `<p><b>1. Análise de Entrada (Linha Z):</b><br>
    O custo reduzido mais negativo é <b>${fmt(custo)}</b>, na coluna <b>${varEntra}</b>.<br>
    Portanto, <b>${varEntra}</b> entra na base.
    </p>`;

  // 3. Encontrar Variável de Saída (Linha Pivô)
  const T = S.tableau;
  let bestRow = -1, bestRatio = Infinity, bestTieIdx = Infinity;
  let razoesHtml = '<ul style="margin:0; padding-left:20px;">';
  let hasPositiveRatio = false;

  for (let i = 1; i < T.length; i++) {
    const aij = T[i][col];
    if (aij > 1e-12) { // Apenas se o denominador for positivo
      hasPositiveRatio = true;
      const bi = T[i][T[i].length - 1];
      const r = bi / aij;
      const varBase = S.basicas[i-1];
      razoesHtml += `<li>Linha <b>${varBase}</b>: ${fmt(bi)} / ${fmt(aij)} = <b>${fmt(r)}</b></li>`;

      // Lógica de Bland para desempate
      const tieIdx = S.vars.indexOf(varBase); 
      if (r < bestRatio - 1e-12 ||
         (USE_BLAND && Math.abs(r - bestRatio) <= 1e-12 && tieIdx < bestTieIdx)) {
        bestRatio = r;
        bestRow = i;
        bestTieIdx = tieIdx;
      }
    }
  }
  razoesHtml += "</ul>";
  
  if (!hasPositiveRatio) {
    // Caso de Problema Ilimitado
    sEl.innerHTML = `<p><b>2. Análise de Saída (Teste da Razão):</b><br>Não existem valores positivos (>) na coluna <b>${varEntra}</b>.</p>`;
    pEl.innerHTML = '<span class="warn">PROBLEMA ILIMITADO</span>';
  } else {
    // Caso Normal
    const varSai = S.basicas[bestRow - 1];
    const pivoVal = T[bestRow][col];
    sEl.innerHTML = `<p><b>2. Análise de Saída (Teste da Razão):</b><br>${razoesHtml}A menor razão positiva é <b>${fmt(bestRatio)}</b>, na linha <b>${varSai}</b>.<br>Portanto, <b>${varSai}</b> sai da base.</p>`;
    pEl.textContent = `${fmt(pivoVal)} (Linha ${varSai}, Coluna ${varEntra})`;
  }
  }
  // ---------- Montagem Fase I ----------
  function montarFase1(){
    const {n,m,A,b,signos} = S;
  
    // Contagem de colunas extras
    let sCount = 0, eCount = 0, aCount = 0;
    for (let i=0;i<m;i++){
      if (signos[i] === "<=") sCount++;
      else if (signos[i] === "=") aCount++;
      else if (signos[i] === ">="){ eCount++; aCount++; }
      else { alert("Sinal inválido."); throw new Error("signo"); }
    }
  
    const totalCols = n + sCount + eCount + aCount + 1; // + RHS
    const T = Array.from({length: m+1}, () => Array(totalCols).fill(0));
  
    // Cabeçalho
    const nomesX = Array.from({length:n}, (_,j)=>`x${j+1}`);
    const nomesS = Array.from({length:sCount}, (_,i)=>`f${i+1}`); // slack (+1)
    const nomesE = Array.from({length:eCount}, (_,i)=>`e${i+1}`); // excesso (-1)
    const nomesA = Array.from({length:aCount}, (_,i)=>`a${i+1}`); // artificial (+1)
    S.vars = [...nomesX, ...nomesS, ...nomesE, ...nomesA, "RHS"];
  
    // Mapas de colunas básicas
    let sCol = 0, eCol = 0, aCol = 0;
    const baseSlack = [], baseArt = [];
  
    for (let i=0;i<m;i++){
      // matriz A
      for (let j=0;j<n;j++) T[i+1][j] = A[i][j];
  
      if (signos[i] === "<="){
        const c = n + sCol++; T[i+1][c] = 1; baseSlack[i] = c; baseArt[i] = -1;
      } else if (signos[i] === "="){
        const c = n + sCount + eCount + aCol++; T[i+1][c] = 1; baseSlack[i] = -1; baseArt[i] = c;
      } else { // >=
        const cSur = n + sCount + eCol++; T[i+1][cSur] = -1; // excesso
        const cArt = n + sCount + eCount + aCol++; T[i+1][cArt] = 1; // artificial
        baseSlack[i] = -1; baseArt[i] = cArt;
      }
      T[i+1][totalCols-1] = b[i]; // RHS
    }
  
    // Objetivo da Fase I: -Σ artificiais
    for (let c = n + sCount + eCount; c < n + sCount + eCount + aCount; c++) T[0][c] = 1;
  
    // Colocar forma canônica (somar linhas das artificiais básicas na linha 0)
    S.basicas = [];
    for (let i=0;i<m;i++){
      if (baseSlack[i] !== -1) S.basicas.push(S.vars[baseSlack[i]]);
      else S.basicas.push(S.vars[baseArt[i]]);
      if (baseArt[i] !== -1){
        for (let j=0;j<totalCols;j++) T[0][j] -= T[i+1][j];
      }
    }
  
    S.tableau = T;
    S.iter = 0;
    S.log = [];
    
    // reset do painel (antes do render)
    const nEl = document.getElementById("nInteracao"); if (nEl) nEl.textContent = "0";
    const pEl = document.getElementById("pivotDesc");  if (pEl) pEl.textContent = "—";
    const ld  = document.getElementById("linhasDesc"); if (ld) ld.innerHTML = "";
    const hb  = document.getElementById("histBox");    if (hb) hb.innerHTML = "";
    
    // Se tem artificiais → Fase I; senão já inicia Fase II (linha Z original)
    if (aCount > 0) {
      S.phase = 1;
      log("Tabela inicial montada (Fase I).");
      render();
     
    } else {
      S.phase = 2;
      log("Sem artificiais — montando Fase II.");
      iniciarFase2(); // esta função já faz render()
    }
    
  }

  if (prob.isDualPadrao) {
    montarDualPadrao(); 
  } 
  else if (prob.solucao === "big-m") {
    montarBigM();
  } 
  else {
    montarFase1();
  }
  
  updatePainelInteracao(); 
  attachSalvar(S, prob); 
  // ---------- Montagem Big-M ----------
  function montarBigM() {
  const { n, m, A, b, signos } = S;
  const M_PENALTY = 1e7; // 10 milhões

  // 2. Contagem de colunas extras (idêntico a montarFase1)
  let sCount = 0, eCount = 0, aCount = 0;
  for (let i = 0; i < m; i++) {
    if (signos[i] === "<=") sCount++;
    else if (signos[i] === "=") aCount++;
    else if (signos[i] === ">=") { eCount++; aCount++; }
    else { alert("Sinal inválido."); throw new Error("signo"); }
  }

  const totalCols = n + sCount + eCount + aCount + 1; // + RHS
  const T = Array.from({ length: m + 1 }, () => Array(totalCols).fill(0));

  // 3. Cabeçalho (idêntico a montarFase1)
  const nomesX = Array.from({ length: n }, (_, j) => `x${j + 1}`);
  const nomesS = Array.from({ length: sCount }, (_, i) => `f${i + 1}`);
  const nomesE = Array.from({ length: eCount }, (_, i) => `e${i + 1}`);
  const nomesA = Array.from({ length: aCount }, (_, i) => `a${i + 1}`);
  S.vars = [...nomesX, ...nomesS, ...nomesE, ...nomesA, "RHS"];

  // 4. Mapas de colunas básicas (idêntico a montarFase1)
  let sCol = 0, eCol = 0, aCol = 0;
  const baseSlack = [], baseArt = [];

  for (let i = 0; i < m; i++) {
    // matriz A
    for (let j = 0; j < n; j++) T[i + 1][j] = A[i][j];

    if (signos[i] === "<=") {
      const c = n + sCol++; T[i + 1][c] = 1; baseSlack[i] = c; baseArt[i] = -1;
    } else if (signos[i] === "=") {
      const c = n + sCount + eCount + aCol++; T[i + 1][c] = 1; baseSlack[i] = -1; baseArt[i] = c;
    } else { // >=
      const cSur = n + sCount + eCol++; T[i + 1][cSur] = -1; // excesso
      const cArt = n + sCount + eCount + aCol++; T[i + 1][cArt] = 1; // artificial
      baseSlack[i] = -1; baseArt[i] = cArt;
    }
    T[i + 1][totalCols - 1] = b[i]; // RHS
  }
  const c = S.tipo === "max" ? S.c : S.c.map(x => -x);
  for (let j = 0; j < S.vars.length - 1; j++) {
    const name = S.vars[j];
    if (name.startsWith("x")) {
      const id = parseInt(name.slice(1), 10) - 1;
      T[0][j] = -c[id];
    } else {
      T[0][j] = 0;
    }
  }
  T[0][S.vars.length - 1] = 0; // RHS da Z

  for (let c = n + sCount + eCount; c < n + sCount + eCount + aCount; c++) {
    T[0][c] = M_PENALTY;
  }

  // 6. Canonizar a Linha Z (para as artificiais básicas)
  S.basicas = [];
  for (let i = 0; i < m; i++) {
    if (baseSlack[i] !== -1) S.basicas.push(S.vars[baseSlack[i]]);
    else S.basicas.push(S.vars[baseArt[i]]);
    
    if (baseArt[i] !== -1) {
      const factor = T[0][baseArt[i]];
      for (let j = 0; j < totalCols; j++) {
        T[0][j] -= factor * T[i + 1][j];
      }
    }
  }
  // 7. Finalizar Setup
  S.tableau = T;
  S.iter = 0;
  S.log = [];
  S.phase = 2; 

  const nEl = document.getElementById("nInteracao"); if (nEl) nEl.textContent = "0";
  const pEl = document.getElementById("pivotDesc");  if (pEl) pEl.textContent = "—";
  const ld  = document.getElementById("linhasDesc"); if (ld) ld.innerHTML = "";
  const hb  = document.getElementById("histBox");    if (hb) hb.innerHTML = "";

  log("Tabela inicial montada (Método Big-M).");
  render();
  updatePainelInteracao();
  }

  function montarDualPadrao() {
    const { n, m, A, b, c } = S;
  
    // Tamanho do tableau: m restrições dual + folgas + RHS
    const totalCols = n + m + 1;
  
    const T = Array.from({ length: m + 1 }, () => Array(totalCols).fill(0));
  
    // Nome das variáveis dual (y1..ym) e folgas (f1..fn)
    const varsY = Array.from({ length: m }, (_, i) => `y${i + 1}`);
    const varsS = Array.from({ length: n }, (_, i) => `f${i + 1}`);
    S.vars = [...varsY, ...varsS, "RHS"];
  
    // Linha Z = b (objetivo do dual MIN → convertendo para MAX)
    for (let i = 0; i < m; i++) T[0][i] = -b[i];
    T[0][totalCols - 1] = 0;
  
    // Restrições = A^T y >= c  → multiplicamos por -1 → -A^T y <= -c
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < m; i++) {
        T[j + 1][i] = -A[i][j];
      }
      T[j + 1][m + j] = 1;        // folga
      T[j + 1][totalCols - 1] = -c[j];
    }
  
    S.basicas = varsS.slice();  // base inicial = folgas
    S.tableau = T;
    S.phase = 2;
    S.iter = 0;
  
    render();
    updatePainelInteracao();
  }
  
  
  // ---------- Fase II ----------
  function iniciarFase2() {
    const T1 = S.tableau;
    const m = S.m;
    const vars = S.vars.slice();

    // remover artificiais
    const artIdx = [];
    vars.forEach((v, idx) => { if (v.startsWith("a")) artIdx.push(idx); });

    const keep = vars.map((_, idx) => !artIdx.includes(idx));
    const colCount = vars.length - artIdx.length;
    const T2 = Array.from({ length: m + 1 }, () => Array(colCount).fill(0));
    const newVars = [];
    for (let j = 0, jj = 0; j < vars.length; j++) {
      if (!keep[j]) continue;
      newVars.push(vars[j]);
      for (let i = 0; i < m + 1; i++) T2[i][jj] = T1[i][j];
      jj++;
    }
    S.vars = newVars;

    // z-row da FO original
    const n = S.n;
    const c = S.tipo === "max" ? S.c : S.c.map(x => -x);
    for (let j = 0; j < S.vars.length - 1; j++) {
      const name = S.vars[j];
      if (name.startsWith("x")) {
        const id = parseInt(name.slice(1), 10) - 1;
        T2[0][j] = -c[id];
      } else {
        T2[0][j] = 0;
      }
    }
    T2[0][S.vars.length - 1] = 0;

    // canônica: zerar coeficientes das básicas
    for (let i = 1; i <= m; i++) {
      const bas = S.basicas[i - 1];
      const j = S.vars.indexOf(bas);
      if (j >= 0) {
        const f = T2[0][j];
        if (Math.abs(f) > 1e-12) {
          for (let k = 0; k < T2[0].length; k++) T2[0][k] -= f * T2[i][k];
        }
      }
    }

    S.tableau = T2;
    S.phase = 2;
    $("#faseBadge") && ($("#faseBadge").textContent = "FASE II");
    log("Transição para Fase II concluída (artificiais removidas, Z original aplicado).");
    render();
    updatePainelInteracao();

  }

  // ---------- Operações ----------
  function isOtimizado() {
    const row0 = S.tableau[0];
    for (let j = 0; j < row0.length - 1; j++) if (row0[j] < -1e-10) return false;
    return true;
  }
  function escolherEntrada(){
    const row0 = S.tableau[0];
    if (USE_BLAND){
      for (let j=0;j<row0.length-1;j++) if (row0[j] < -1e-10) return j; // primeiro índice com custo reduzido negativo
      return -1;
    } else {
      let minVal = 0, col = -1;
      for (let j=0;j<row0.length-1;j++) if (row0[j] < minVal){ minVal = row0[j]; col = j; }
      return col;
    }
  }
  
  function escolherSaida(col){
    const T = S.tableau;
    let bestRow = -1, bestRatio = Infinity, bestTieIdx = Infinity;
  
    for (let i = 1; i < T.length; i++) {
      const aij = T[i][col];
      const bi = T[i][T[i].length - 1];
      const tieIdx = S.vars.indexOf(S.basicas[i - 1]);
  
    // ======== CASO 1 — DUAL PADRÃO (sem artificiais) ========
if (prob.isDualPadrao) {
  // No dual montado pelo seu código: restrição é Aᵀ y ≤ c
  // Portanto, a lógica é IGUAL ao primal: aij > 0
  if (aij > 1e-12) {
    const r = bi / aij;
    if (r < bestRatio - 1e-12 ||
       (USE_BLAND && Math.abs(r - bestRatio) <= 1e-12 && tieIdx < bestTieIdx)) {
      bestRatio = r;
      bestRow = i;
      bestTieIdx = tieIdx;
    }
  }
}
      // ======== CASO 2 — PRIMAL NORMAL (padrão) ========
      else {
        // No primal: coef > 0 → restrição ativa
        if (aij > 1e-12) {
          const r = bi / aij;
          if (r < bestRatio - 1e-12 ||
             (USE_BLAND && Math.abs(r - bestRatio) <= 1e-12 && tieIdx < bestTieIdx)) {
            bestRatio = r;
            bestRow = i;
            bestTieIdx = tieIdx;
          }
        }
      }
    }
  
    return bestRow;
  }
  
  function pivot(row, col) {
    const T = S.tableau;
    const piv = T[row][col];
    S.lastPivot = { row, col, val: T[row][col] };
    for (let j = 0; j < T[row].length; j++) T[row][j] /= piv;
    for (let i = 0; i < T.length; i++) {
      if (i === row) continue;
      const f = T[i][col];
      if (Math.abs(f) > 1e-12) {
        for (let j = 0; j < T[i].length; j++) T[i][j] -= f * T[row][j];
      }
    }
  }

  function iteracao() {
    if (S.phase === 1 && isOtimizado()) {
      const v = S.tableau[0][S.tableau[0].length - 1];
      if (Math.abs(v) > 1e-8) {
        log(`<span class="warn">Problema inviável (soma de artificiais ótima = ${fmt(v)}).</span>`);
        render();
        updatePainelInteracao();   
        return;
      }
      iniciarFase2();              
      updatePainelInteracao();    
      return;
    }
    const col = escolherEntrada();
    if (col === -1) {
      log("Ótimo atingido.");
      mostrarSolucao();   // <<< sempre mostra a solução quando col = -1
      render();
      updatePainelInteracao();
      return;
    }
     
    const row = escolherSaida(col);
    if (row === -1) {
      log(`<span class="warn">Não limitado (coluna ${S.vars[col]} sem razões positivas).</span>`);
      render();
      updatePainelInteracao();  
      return;
    }
    
    const saiu = S.basicas[row - 1];
    const entra = S.vars[col];
    pivot(row, col);
    S.basicas[row - 1] = entra;
    S.iter++;
    log(`Iteração ${S.iter} (${S.phase === 1 ? "Fase I" : "Fase II"}): entrou <b>${entra}</b>, saiu <b>${saiu}</b>.`);
    render();
    updatePainelInteracao()

    if (S.phase === 1 && isOtimizado()) {
      const v = S.tableau[0][S.tableau[0].length - 1];
      if (Math.abs(v) <= 1e-8) iniciarFase2();
      else log(`<span class="warn">Problema inviável (soma de artificiais = ${fmt(v)}).</span>`);
    }
    if (S.phase === 2 && isOtimizado()) mostrarSolucao();
  }

  function resolverTudo() {
    let guard = 0;
    while (guard < 400) {
      const pre = isOtimizado();
  
      if (S.phase === 1 && pre) {
        const v = S.tableau[0][S.tableau[0].length - 1];
        if (Math.abs(v) > 1e-8) {
          log(`<span class="warn">Problema inviável (soma de artificiais = ${fmt(v)}).</span>`);
          render();               // <<< mostrar estado final
          updatePainelInteracao(); // <<< snapshot final
          break;
        }
        iniciarFase2();
        continue;
      }
  
      if (S.phase === 2 && pre) {
        mostrarSolucao();
        render();                 // <<< garantir render final
        updatePainelInteracao();  // <<< snapshot final
        break;
      }
  
      const col = escolherEntrada();
      if (col === -1) {           // ótimo pelo critério de entrada
        render();
        updatePainelInteracao();
        break;
      }
  
      const row = escolherSaida(col);
      if (row === -1) {
        log(`<span class="warn">Não limitado.</span>`);
        render();                 // <<< mostrar tabela no ponto do diagnóstico
        updatePainelInteracao();  // <<< snapshot do diagnóstico
        break;
      }
  
      const saiu = S.basicas[row - 1], entra = S.vars[col];
      pivot(row, col);
      S.basicas[row - 1] = entra;
      S.iter++;
      log(`Iteração ${S.iter} (${S.phase === 1 ? "Fase I" : "Fase II"}): entrou <b>${entra}</b>, saiu <b>${saiu}</b>.`);
  
      render();                   // <<< após cada passo
      updatePainelInteracao();    // <<< snapshot de cada iteração
      guard++;
    }
  
    if (guard >= 400) {
      log(`<span class="warn">Parado por segurança (400 iterações).</span>`);
      render();
      updatePainelInteracao();
    }
  }
  
  // ============================================================
  // BUSCA INTEIRA SIMPLES (n = 2 variáveis)
  // ============================================================
  function buscarSolucaoInteira(prob) {
  if (prob.n !== 2) return null; // só funciona em 2 variáveis

  const A = prob.A;
  const b = prob.b;
  const sinais = prob.signos;
  const c = prob.c;

  // 1) determinar limites superiores para x1 e x2
  let maxX = 0, maxY = 0;

  for (let i = 0; i < prob.m; i++) {
    const a1 = A[i][0];
    const a2 = A[i][1];
    const bi = b[i];

    if (a1 > 0) maxX = Math.max(maxX, Math.floor(bi / a1));
    if (a2 > 0) maxY = Math.max(maxY, Math.floor(bi / a2));
  }

  // evitar limites muito pequenos
  maxX = Math.max(maxX, 10);
  maxY = Math.max(maxY, 10);

  let melhor = null;
  let melhorZ = -Infinity;

  // 2) testar todos os pares inteiros
  for (let x1 = 0; x1 <= maxX; x1++) {
    for (let x2 = 0; x2 <= maxY; x2++) {

      // testar viabilidade: A*x <= b, >= b, = b
      let ok = true;
      for (let r = 0; r < prob.m; r++) {
        const lhs = A[r][0] * x1 + A[r][1] * x2;
        const rhs = b[r];
        const sgn = sinais[r];

        if (sgn === "<=" && lhs > rhs + 1e-9) ok = false;
        if (sgn === ">=" && lhs < rhs - 1e-9) ok = false;
        if (sgn === "="  && Math.abs(lhs - rhs) > 1e-9) ok = false;

        if (!ok) break;
      }
      if (!ok) continue;

      // calcular Z
      const Z = c[0] * x1 + c[1] * x2;

      // maximização
      if (prob.tipo === "max") {
        if (Z > melhorZ) {
          melhorZ = Z;
          melhor = { x1, x2, Z };
        }
      }

      // minimização
      if (prob.tipo === "min") {
        if (melhor === null || Z < melhorZ) {
          melhorZ = Z;
          melhor = { x1, x2, Z };
        }
      }
    }
  }

  return melhor;
  }

  function mostrarSolucao() {
    const n = S.n, T = S.tableau;
  
    // --- Checagem de inviabilidade para Big-M ---
    if (prob.solucao === "big-m") {
      let inviavel = false;
      for (let i = 1; i < T.length; i++) { // Loop nas linhas da base
        const varName = S.basicas[i - 1];
        if (varName && varName.startsWith("a")) {
          const val = T[i][T[i].length - 1]; // Valor no RHS
          if (val > 1e-8) { // Se uma artificial é > 0
            inviavel = true;
            break;
          }
        }
      }
      
      if (inviavel) {
        log(`<span class="warn">Problema inviável (variável artificial na base ótima).</span>`);
        const box = $("#solucaoBox");
        if (box) box.innerHTML = `<hr/><p class="warn"><b>Solução Inválida</b> (Variável artificial permaneceu na base).</p>`;
  
        return; 
      }
    }
  
    // --- (2) Montar solução ótima contínua ---
    const sol = Array(n).fill(0);
    for (let i = 1; i < T.length; i++) {
      const varName = S.basicas[i - 1];
      if (varName && varName.startsWith("x")) {
        const id = parseInt(varName.slice(1), 10) - 1;
        sol[id] = T[i][T[i].length - 1];
      }
    }
    const zVal = T[0][T[0].length - 1];   // <<< DEFINE zVal 

    let Z;
    if (prob.isDualPadrao) {
      Z = -zVal;    // dual maximiza -W → exibir W
    } else {
      Z = (S.tipo === "max") ? zVal : -zVal;
    }
    
    // --- Detectar se existe solução múltipla ---
    const row0 = T[0];
    const basicas = S.basicas || [];
    const multiVarsX = [];
    const multiVarsOutras = [];
  
    for (let j = 0; j < row0.length - 1; j++) {
      const name = S.vars[j];
      if (!name || name === "RHS") continue;
      if (basicas.includes(name)) continue; // só olhamos variáveis NÃO básicas
  
      // custo reduzido ~ 0  => solução múltipla
      if (Math.abs(row0[j]) <= 1e-8) {
        if (name.startsWith("x")) multiVarsX.push(name);
        else multiVarsOutras.push(name);
      }
    }
  
    const multiAll = multiVarsX.length ? multiVarsX : multiVarsOutras;
    const hasMulti = multiAll.length > 0;
  
    let msgMulti = "";
    if (hasMulti) {
      const lista = multiAll.join(", ");
      msgMulti = `
        <p class="warn" style="margin-top:8px;">
          Há <b>solução múltipla</b>:
          a(s) variável(is) <b>${lista}</b> possui(em) custo reduzido zero na solução ótima.
        </p>
      `;
    }
  
    const box = $("#solucaoBox");
    if (box) {
      box.innerHTML = `
        <hr/>
        <p><b>Solução ótima (contínua):</b> 
          ${sol.map((v, i) => `x${i + 1}=${fmt(v)}`).join(", ")}
          &nbsp; • &nbsp; <b>Z = ${fmt(Z)}</b> 
          <span class="kpi">(ótimo)</span>
        </p>
        ${msgMulti}
      `;
  // ================= SOLUÇÃO INTEIRA ==================
  const solInt = buscarSolucaoInteira(prob);

  if (solInt) {
    box.innerHTML += `
      <p style="margin-top:10px;">
        <b>Solução inteira proposta:</b>
        x1 = ${fmt(solInt.x1)}, x2 = ${fmt(solInt.x2)}
        &nbsp; • &nbsp; <b>Z = ${fmt(solInt.Z)}</b>
        <span class="kpi">(inteira)</span>
      </p>
    `;
  
    prob.solucao_inteira = solInt;
    localStorage.setItem("regis.problema", JSON.stringify(prob));
  }  
      // Guardar no problema para uso em outras telas (gráfico, etc.)
      if (prob) {
        prob.solucao = { 
          x: sol, 
          z: Z,
          multipla: hasMulti,
          varsMultipla: multiAll 
        };
        localStorage.setItem("regis.problema", JSON.stringify(prob));
      }
    }
  }
  
  function render() {
    const wrap = $("#tableauBox");
    const T = S.tableau, vars = S.vars;
    if (!T) { wrap.innerHTML = "<p class='hint'>Nada montado ainda.</p>"; return; }

    let html = `<table class="table"><thead><tr><th>Base</th>`;
    for (let j = 0; j < vars.length - 1; j++) html += `<th>${vars[j]}</th>`;
    html += `<th>RHS</th></tr></thead><tbody>`;

    // Z
    html += `<tr><td class="var">Z</td>`;
    for (let j = 0; j < T[0].length - 1; j++) {
      const isPivot = S.lastPivot.row === 0 && S.lastPivot.col === j;
      html += `<td${isPivot ? ' class="pivot"' : ""}>${fmt(T[0][j])}</td>`;
    }
    html += `<td>${fmt(T[0][T[0].length - 1])}</td></tr>`;

    // Restrições
    for (let i = 1; i < T.length; i++) {
      html += `<tr><td class="var">${S.basicas[i - 1]}</td>`;
      for (let j = 0; j < T[i].length - 1; j++) {
        const isP = S.lastPivot.row === i && S.lastPivot.col === j;
        html += `<td${isP ? ' class="pivot"' : ""}>${fmt(T[i][j])}</td>`;
      }
      html += `<td>${fmt(T[i][T[i].length - 1])}</td></tr>`;
    }
    html += `</tbody></table>`;

    wrap.innerHTML = html;
    $("#faseBadge") && ($("#faseBadge").textContent = S.phase === 1 ? "FASE I" : "FASE II");
  }

  // Botões
  $("#btnIterar")?.addEventListener("click", iteracao);
  $("#btnResolver")?.addEventListener("click", resolverTudo);
  $("#btnReiniciar")?.addEventListener("click", () => {
        montarFase1();
        updatePainelInteracao(); // <<< ADICIONE ESTA LINHA
        $("#logIteracoes") && ($("#logIteracoes").innerHTML = ""); // (Ignorando se 'logIteracoes' não existir)
        $("#solucaoBox") && ($("#solucaoBox").innerHTML = "");
    const sensBox = document.getElementById("sensibilidadeBox");
  if (sensBox) sensBox.style.display = "none";
  });

// ====================== EXPORTAR PDF ======================
const btnPDF = document.getElementById("btnExportarPDF");
if (btnPDF) {
  btnPDF.addEventListener("click", async () => {

    const prob = JSON.parse(localStorage.getItem("regis.problema") || "null");
    if (!prob) {
      alert("Nenhum problema carregado.");
      return;
    }

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });

    const margem = 40;
    let y = 50;
    pdf.setFontSize(20);

    pdf.text("Relatório — Simplex Regis", margem, y);
    y += 30;

    // ====== Função Objetivo ======
    pdf.setFontSize(14);
    const tipo = prob.tipo === "min" ? "Minimizar" : "Maximizar";

    pdf.text(
      `${tipo} Z = ${prob.c.map((v,i)=>`${fmt(v)}x${i+1}`).join(" + ")}`,
      margem,
      y
    );
    
    y += 25;

    // ====== Restrições ======
    pdf.setFontSize(13);
    pdf.text("Restrições:", margem, y);
    y += 18;

    for (let i = 0; i < prob.m; i++) {
      const linha = `${prob.A[i]
        .map((v,j)=>`${fmt(v)}x${j+1}`)
        .join(" + ")} ${prob.signos[i]} ${fmt(prob.b[i])}`;
      pdf.text(`R${i+1}: ${linha}`, margem, y);
      y += 18;
    }

    pdf.text("x ≥ 0", margem, y);
    y += 30;

    // ================== Solução contínua ==================
    if (prob.solucao && prob.solucao.x) {
      pdf.setFontSize(14);
      pdf.text("Solução ótima (contínua):", margem, y);
      y += 20;

      prob.solucao.x.forEach((v, i) => {
        pdf.text(`x${i + 1} = ${fmt(v)}`, margem, y);
        y += 18;
      });
      
      pdf.text(`Z = ${fmt(prob.solucao.z)}`, margem, y);      
      y += 25;
    }

    // ================== Solução inteira ==================
    if (prob.solucao_inteira) {
      const si = prob.solucao_inteira;
      pdf.setFontSize(14);
      pdf.text("Solução inteira:", margem, y);
      y += 20;

      pdf.text(`x1 = ${fmt(si.x1)}`, margem, y); y += 18;
pdf.text(`x2 = ${fmt(si.x2)}`, margem, y); y += 18;
pdf.text(`Z = ${fmt(si.Z)}`, margem, y);   y += 25;

    }

    pdf.save("simplex-relatorio.pdf");
  });
}

    } //final da função bootTableau
    
  // ================== ÚLTIMO PROBLEMA RESOLVIDO ==================
  function mostrarUltimoProblema() {
  const box = document.getElementById("ultimoProblemaConteudo");
  const btn = document.getElementById("btnAbrirUltimo");
  if (!box) return;

  const historico = JSON.parse(localStorage.getItem("regis.historico") || "[]");
  if (!historico.length) {
    box.innerHTML = `<p>Nenhum problema resolvido ainda.</p>`;
    btn.style.display = "none";
    return;
  }

  const ultimo = historico[0];
  const p = ultimo.problema || {};
  const sol = p.solucao || {};
  const fmt = v => Number.isFinite(v) ? Number(v.toFixed(6)) : "—";

  box.innerHTML = `
    <p><b>Nome:</b> ${ultimo.nome || "Sem título"}</p>
    <p><b>Tipo:</b> ${p.tipo ? p.tipo.toUpperCase() : "—"}</p>
    <p><b>Variáveis:</b> ${p.n || "—"} &nbsp;&nbsp; <b>Restrições:</b> ${p.m || "—"}</p>
    <p><b>Solução ótima:</b> ${
      sol.x ? sol.x.map((v,i)=>`x${i+1}=${fmt(v)}`).join(", ") : "—"
    } &nbsp;&nbsp; • &nbsp;&nbsp; <b>Z = ${fmt(sol.z)}</b></p>
  `;

  // botão "abrir" leva direto pro tableau
  btn.style.display = "inline-block";
  btn.addEventListener("click", () => {
    localStorage.setItem("regis.problema", JSON.stringify(p));
    window.location.href = "tableau.html";
  });
  }


  // ================== BOOT GLOBAL ==================
  document.addEventListener("DOMContentLoaded", () => {
  bootIndex();
  bootProblema();
  bootTableau();
  bootMeusProblemas();
  mostrarUltimoProblema();
  });
