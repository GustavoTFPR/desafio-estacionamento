export const metadata = {
  title: "Painel do estacionamento",
  description: "Vagas livres da turma, em tempo real via MQTT",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, background: "#111" }}>{children}</body>
    </html>
  );
}
