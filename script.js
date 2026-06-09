let senhaMestra = "";
let dadosRoteiro = [];

// Função com nome isolado para evitar conflito com o motor do navegador
async function criarChaveSegura(senha, salt) {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    "raw",
    enc.encode(senha),
    { name: "PBKDF2" },
    false,
    ["deriveKey"],
  );
  return window.crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt, iterations: 100000, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

// 1. DESBLOQUEAR (Revisado para evitar travamento local)
async function desbloquearRoteiro() {
  const senhaDigitada = document.getElementById("senha-input").value;
  if (!senhaDigitada) return alert("Digite uma senha!");

  const payloadBruto = localStorage.getItem("roteiro_cronologico_cripto");

  if (payloadBruto) {
    try {
      const dadosParseados = JSON.parse(payloadBruto);

      const saltBuffer = new Uint8Array(dadosParseados.salt);
      const ivBuffer = new Uint8Array(dadosParseados.iv);
      const cipherBuffer = new Uint8Array(dadosParseados.ciphertext);

      const chave = await criarChaveSegura(senhaDigitada, saltBuffer);

      const decrypted = await window.crypto.subtle.decrypt(
        { name: "AES-GCM", iv: ivBuffer },
        chave,
        cipherBuffer,
      );

      dadosRoteiro = JSON.parse(new TextDecoder().decode(decrypted));
    } catch (error) {
      alert("Senha incorreta ou dados incompatíveis!");
      return;
    }
  } else {
    alert("Primeiro acesso detectado! Senha registrada com sucesso.");
    dadosRoteiro = [];
  }

  senhaMestra = senhaDigitada;
  await salvarDados();

  document.getElementById("tela-login").style.display = "none";
  document.getElementById("area-roteiro").style.display = "block";
  renderizarTela();
}

// 2. SALVAR
async function salvarDados() {
  if (!senhaMestra) return;
  try {
    const salt = window.crypto.getRandomValues(new Uint8Array(16));
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const chave = await criarChaveSegura(senhaMestra, salt);

    const ciphertext = await window.crypto.subtle.encrypt(
      { name: "AES-GCM", iv: iv },
      chave,
      new TextEncoder().encode(JSON.stringify(dadosRoteiro)),
    );

    const payload = {
      ciphertext: Array.from(new Uint8Array(ciphertext)),
      iv: Array.from(iv),
      salt: Array.from(salt),
    };

    localStorage.setItem("roteiro_cronologico_cripto", JSON.stringify(payload));
  } catch (e) {
    console.error("Erro ao encriptar dados locais:", e);
  }
}

// 3. ADICIONAR ATIVIDADE
async function adicionarItem() {
  const local = document.getElementById("local-input").value;
  const data = document.getElementById("data-select").value;
  const gasto = parseFloat(document.getElementById("gasto-input").value) || 0;

  if (!local) return alert("Digite a atividade/local!");

  dadosRoteiro.push({ local, data, gasto, checado: false });
  document.getElementById("local-input").value = "";
  document.getElementById("gasto-input").value = "";

  await salvarDados();
  renderizarTela();
}

// 4. ALTERNAR CHECK-LIST
async function alternarCheck(index) {
  dadosRoteiro[index].checado = !dadosRoteiro[index].checado;
  await salvarDados();
  renderizarTela();
}

// 5. EXCLUIR ITEM
async function excluirItem(index) {
  if (confirm("Remover este item?")) {
    dadosRoteiro.splice(index, 1);
    await salvarDados();
    renderizarTela();
  }
}

// 6. RENDERIZAR TELA POR DIAS FIXOS (Total discriminado por dia)
function renderizarTela() {
  document
    .querySelectorAll(".lista-atividades")
    .forEach((lista) => (lista.innerHTML = ""));

  const gastosPorDia = {
    "2026-06-19": 0,
    "2026-06-20": 0,
    "2026-06-21": 0,
    "2026-06-22": 0,
    "2026-06-23": 0,
    "2026-06-24": 0,
    "2026-06-25": 0,
    "2026-06-26": 0,
  };

  let totalGeral = 0;

  dadosRoteiro.forEach((item) => {
    totalGeral += item.gasto;
    if (gastosPorDia[item.data] !== undefined) {
      gastosPorDia[item.data] += item.gasto;
    }
  });

  document.querySelectorAll(".dia-bloco").forEach((bloco) => {
    const dataDoBloco = bloco.getAttribute("data-data");
    const valorDoDia = gastosPorDia[dataDoBloco] || 0;
    const tituloH3 = bloco.querySelector("h3");

    let textoDia = "";
    if (dataDoBloco === "2026-06-19") textoDia = "📅 19/06 - Sexta-feira";
    else if (dataDoBloco === "2026-06-20") textoDia = "📅 20/06 - Sábado";
    else if (dataDoBloco === "2026-06-21") textoDia = "📅 21/06 - Domingo";
    else if (dataDoBloco === "2026-06-22")
      textoDia = "📅 22/06 - Segunda-feira";
    else if (dataDoBloco === "2026-06-23") textoDia = "📅 23/06 - Terça-feira";
    else if (dataDoBloco === "2026-06-24") textoDia = "📅 24/06 - Quarta-feira";
    else if (dataDoBloco === "2026-06-25") textoDia = "📅 25/06 - Quinta-feira";
    else if (dataDoBloco === "2026-06-26") textoDia = "📅 26/06 - Sexta-feira";

    tituloH3.innerHTML = `${textoDia} <span style="float: right; color: #e74c3c; font-size: 14px;">Total do Dia: R$ ${valorDoDia.toFixed(2)}</span>`;
  });

  dadosRoteiro.forEach((item, index) => {
    const blocoDia = document.querySelector(
      `.dia-bloco[data-data="${item.data}"] .lista-atividades`,
    );
    if (!blocoDia) return;

    const div = document.createElement("div");
    div.className = "item-atividade";

    const checkedAttr = item.checado ? "checked" : "";
    const classeTexto = item.checado ? "texto-concluido" : "";

    div.innerHTML = `
            <div class="atividade-info">
                <input type="checkbox" ${checkedAttr} onchange="alternarCheck(${index})" style="width:auto; margin:0;">
                <span class="${classeTexto}">${item.local}</span>
            </div>
            <div style="display:flex; align-items:center;">
                <span class="item-gasto">R$ ${item.gasto.toFixed(2)}</span>
                <button onclick="excluirItem(${index})" style="background:none; color:#e74c3c; width:auto; margin:0; padding:0; font-size:14px;">❌</button>
            </div>
        `;
    blocoDia.appendChild(div);
  });

  document.getElementById("total-gastos").innerText = totalGeral.toFixed(2);
}

// 7. GERAR E-MAIL COM RELATÓRIO DE DESPESAS
function enviarRelatorioEmail() {
  const email = document.getElementById("email-input").value;
  if (!email) return alert("Por favor, insira um e-mail válido!");

  let assunto = encodeURIComponent("✈️ Relatório de Despesas da Viagem");
  let corpoMensagem = "Olá! Aqui está o resumo financeiro do roteiro:\n\n";
  let totalGeral = 0;

  dadosRoteiro.forEach((item) => {
    totalGeral += item.gasto;
    const dataBr = item.data.split("-").reverse().join("/");
    const statusText = item.checado ? "[Concluído]" : "[Pendente]";
    corpoMensagem += `- ${dataBr} | ${item.local}: R$ ${item.gasto.toFixed(2)} ${statusText}\n`;
  });

  corpoMensagem += `\n💰 GASTO TOTAL PLANEJADO: R$ ${totalGeral.toFixed(2)}`;
  window.location.href = `mailto:${email}?subject=${assunto}&body=${encodeURIComponent(corpoMensagem)}`;
}

// 8. BLOQUEAR
function bloquearNovamente() {
  senhaMestra = "";
  dadosRoteiro = [];
  document.getElementById("senha-input").value = "";
  document.getElementById("area-roteiro").style.display = "none";
  document.getElementById("tela-login").style.display = "block";
}
