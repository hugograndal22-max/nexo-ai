const CHAVE_GROQ = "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";
const CHAVE_GEMINI = "AIzaSyBCvS1Xt_OudkKFFFBmKRacrZMO_84VHRU";

let historicoConversa = [];
let meusRemedios = {};
let estoqueCasa = {};

// --- SISTEMA DE VOZ ---
function falar(texto) {
    window.speechSynthesis.cancel();
    const fala = new SpeechSynthesisUtterance(texto);
    const vozes = window.speechSynthesis.getVoices();
    fala.voice = vozes.find(v => v.name.includes("Natural") && v.lang.includes("pt-BR")) || vozes[0];
    fala.lang = 'pt-BR';
    window.speechSynthesis.speak(fala);
}

// --- OUVIDOS DO NEXO (WAKE WORD) ---
const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;
const escuta = new Reconhecimento();
escuta.lang = 'pt-BR';
escuta.continuous = true;

escuta.onresult = (event) => {
    const fala = event.results[event.results.length - 1][0].transcript.toLowerCase();
    console.log("Ouvi:", fala);
    if (fala.includes("nexo") || fala.includes("oi nexo")) {
        falar("Sim?");
        const comando = fala.replace(/.*nexo/, "").trim();
        if (comando) {
            document.getElementById('campoTexto').value = comando;
            chamarIA();
        }
    }
};
escuta.onend = () => escuta.start();

// --- INTELIGÊNCIA ARTIFICIAL ---
async function chamarIA() {
    const campo = document.getElementById('campoTexto');
    const visor = document.getElementById('resposta-texto');
    const status = document.getElementById('status-text');
    const msg = campo.value;
    if (!msg) return;

    status.innerText = "PROCESSANDO...";
    
    // Lógica rápida para remédios
    if (msg.toLowerCase().includes("agendar remédio")) {
        processarRemedio(msg, visor);
        campo.value = "";
        return;
    }

    try {
        historicoConversa.push({ role: "user", content: msg });
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: { "Authorization": `Bearer ${CHAVE_GROQ}`, "Content-Type": "application/json" },
            body: JSON.stringify({ model: "llama-3.3-70b-versatile", messages: [{role:"system", content:"Você é o Nexo, assistente de segurança e estoque."}, ...historicoConversa] })
        });
        const data = await res.json();
        const resposta = data.choices[0].message.content;
        visor.innerText = resposta;
        falar(resposta);
        historicoConversa.push({ role: "assistant", content: resposta });
    } catch (e) { status.innerText = "ERRO DE REDE"; }
    campo.value = "";
    status.innerText = "SISTEMA ONLINE";
}

// --- VISÃO (FOTO) ---
async function analisarImagem(input) {
    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = async (e) => {
        const base64 = e.target.result.split(',')[1];
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${CHAVE_GEMINI}`, {
            method: "POST",
            body: JSON.stringify({ contents: [{ parts: [{ text: "Identifique produto e preço nesta foto para o estoque." }, { inline_data: { mime_type: "image/jpeg", data: base64 } }] }] })
        });
        const data = await res.json();
        const texto = data.candidates[0].content.parts[0].text;
        document.getElementById('resposta-texto').innerText = texto;
        falar("Identifiquei o produto. Devo salvar?");
    };
    reader.readAsDataURL(file);
}

// --- REMÉDIOS E SAÚDE ---
function processarRemedio(txt, visor) {
    const hora = txt.match(/\d{2}:\d{2}/);
    if (hora) {
        meusRemedios[txt] = { hora: hora[0], status: "ativo" };
        visor.innerText = "Remédio agendado com sucesso.";
        falar("Remédio agendado.");
    }
}

setInterval(() => {
    const agora = new Date().toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'});
    for (let r in meusRemedios) {
        if (meusRemedios[r].hora === agora && meusRemedios[r].status === "ativo") {
            falar("Atenção, hora do seu medicamento!");
            alert("💊 HORA DO REMÉDIO!");
            meusRemedios[r].status = "avisado";
        }
    }
}, 30000);

// --- SOS E BATERIA ---
function dispararSOS() {
    navigator.geolocation.getCurrentPosition(p => {
        const link = `https://www.google.com/maps?q=${p.coords.latitude},${p.coords.longitude}`;
        document.getElementById('resposta-texto').innerHTML = `<a href="${link}" target="_blank">LOCALIZAÇÃO SOS ENVIADA</a>`;
        falar("SOS ativado. Localização capturada.");
    });
}

function monitorarBat() {
    navigator.getBattery().then(b => {
        const up = () => document.getElementById('label-bateria').innerText = `BAT: ${(b.level*100).toFixed(0)}%`;
        up(); b.onlevelchange = up;
    });
}

// --- START ---
window.onload = () => {
    monitorarBat();
    try { escuta.start(); } catch(e){}
    document.getElementById('enviarTexto').onclick = chamarIA;
    document.getElementById('btnEmergencia').onclick = dispararSOS;
    document.getElementById('btnFoto').onclick = () => document.getElementById('inputFoto').click();
    document.getElementById('inputFoto').onchange = (e) => analisarImagem(e.target);
    document.getElementById('btnOuvir').onclick = () => { falar("Ouvindo."); escuta.start(); };
};