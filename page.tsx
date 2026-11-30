'use client';

import { useEffect, useState } from "react";
import mqtt from "mqtt";

const PREFIXO = "senai_estacionamento";       // o mesmo da lousa
const BROKER = "wss://iot.coreflux.cloud:443/mqtt";
const SILENCIO_MS = 15000;                    // sem notícia há mais que isso: cinza (Extra)

type Estado = "livre" | "ocupada" | "offline";
// Guarda o estado e a hora da última notícia de cada vaga
type Vagas = Record<string, { estado: Estado; ts: number }>;

export default function Painel() {
  const [vagas, setVagas] = useState<Vagas>({});
  const [agora, setAgora] = useState(() => Date.now());
  const [status, setStatus] = useState("conectando ao broker...");

  useEffect(() => {
    const cliente = mqtt.connect(BROKER);

    cliente.on("connect", () => {
      console.log("conectado ao broker");
      setStatus("conectado");
      // Um filtro só, com curinga (+) no lugar do código da vaga
      cliente.subscribe(`${PREFIXO}/vaga/+/estado`);
    });

    cliente.on("message", (topico, payload) => {
      const texto = payload.toString().trim();

      // topico = "PREFIXO/vaga/CODIGO/estado" -> o código da vaga é a posição 2
      const partes = topico.split("/");
      if (partes.length !== 4 || partes[0] !== PREFIXO || partes[1] !== "vaga" || partes[3] !== "estado") return;
      const codigo = partes[2];

      // Só "livre" e "ocupada" têm cor. Qualquer outra coisa (offline, desconhecida...) fica cinza.
      const estado: Estado = texto === "livre" || texto === "ocupada" ? texto : "offline";

      // Nunca vagas[codigo] = ...: cria um objeto NOVO a partir do anterior
      setVagas((anterior) => ({ ...anterior, [codigo]: { estado, ts: Date.now() } }));
    });

    cliente.on("error", (e) => {
      console.error("erro de conexão:", e);
      setStatus("erro de conexão");
    });
    cliente.on("close", () => setStatus("desconectado, tentando de novo..."));

    // Sem isto o React monta duas vezes em desenvolvimento e abre dois clientes
    return () => {
      cliente.end();
    };
  }, []);

  // Quem olha o relógio (Extra): a cada segundo atualiza "agora" e redesenha
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Vaga sem notícia há mais de 15 s é cinza, mesmo sem mensagem dizendo isso
  const estadoEfetivo = (v: { estado: Estado; ts: number }): Estado =>
    agora - v.ts > SILENCIO_MS ? "offline" : v.estado;

  const codigos = Object.keys(vagas).sort();
  const livres = codigos.filter((c) => estadoEfetivo(vagas[c]) === "livre").length;

  const cores: Record<Estado, string> = {
    livre: "#2e7d32",
    ocupada: "#c62828",
    offline: "#444",
  };

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", color: "#eee", padding: 24 }}>
      <h1>Estacionamento — turma da noite</h1>
      <div>
        VAGAS LIVRES:{" "}
        <span style={{ fontSize: 44, fontWeight: "bold" }}>
          {codigos.length ? livres : "—"}
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, 120px)",
          gap: 12,
          marginTop: 16,
        }}
      >
        {codigos.map((codigo) => {
          const estado = estadoEfetivo(vagas[codigo]);
          return (
            <div
              key={codigo}
              style={{
                height: 92,
                borderRadius: 8,
                display: "grid",
                placeItems: "center",
                textAlign: "center",
                fontWeight: "bold",
                background: cores[estado],
                opacity: estado === "offline" ? 0.45 : 1,
              }}
            >
              <div>
                {codigo}
                <small style={{ display: "block", fontWeight: "normal", wordBreak: "break-all", padding: "0 4px" }}>
                  {estado === "offline" ? "sem sinal" : estado}
                </small>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ marginTop: 16, fontSize: 14, opacity: 0.7 }}>{status}</div>
    </main>
  );
}
