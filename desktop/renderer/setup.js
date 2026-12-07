const bridge = window.personDesktop;

const $ = (id) => document.getElementById(id);

const PHASES = {
  None: "no cliente",
  Lobby: "no lobby",
  Matchmaking: "procurando partida",
  ReadyCheck: "aceitando partida",
  ChampSelect: "na seleção de campeões",
  InProgress: "em jogo",
  WaitingForStats: "esperando estatísticas",
  PreEndOfGame: "fim de jogo",
  EndOfGame: "tela de fim de jogo",
};

function setStatus(el, text, tone) {
  el.textContent = text;
  el.className = `status ${tone ?? ""}`;
}

function render(status) {
  const { lol, person, lastReport, version } = status;

  if (lol.kind === "connected") {
    const phase = PHASES[lol.phase] ?? lol.phase ?? "";
    setStatus($("lol-status"), `Conectado${lol.riotId ? ` como ${lol.riotId}` : ""}${phase ? ` · ${phase}` : ""}`, "ok");
  } else if (lol.kind === "elevated") {
    setStatus($("lol-status"), "O LoL está aberto como administrador. Abra o Person Desktop como administrador também.", "warn");
  } else {
    setStatus($("lol-status"), "Esperando o cliente do LoL abrir…", "muted");
  }

  const paired = person.kind !== "unpaired";
  $("pair-form").hidden = paired;
  $("paired-actions").hidden = !paired;

  if (person.kind === "ok") {
    const match = person.activeMatchId ? ` · na partida #${person.activeMatchId}` : "";
    setStatus($("person-status"), `Pareado como ${person.playerName}${match}`, "ok");
  } else if (person.kind === "checking") {
    setStatus($("person-status"), "Conferindo no Person…", "muted");
  } else if (person.kind === "error") {
    setStatus($("person-status"), person.error, "bad");
  } else {
    setStatus($("person-status"), "Não pareado.", "muted");
  }

  const lobby = status.lobby;
  if (lobby) {
    const bots = lobby.bots ? ` + ${lobby.bots} bot${lobby.bots > 1 ? "s" : ""}` : "";
    setStatus($("lobby-status"), `${lobby.humans} jogador${lobby.humans === 1 ? "" : "es"} na sala${bots}`, lobby.humans === 10 ? "ok" : "warn");
  } else {
    setStatus($("lobby-status"), "Fora de uma sala personalizada.", "muted");
  }
  $("create-from-lobby").disabled = !lobby || person.kind === "unpaired";

  if (lastReport) {
    const at = new Date(lastReport.at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    setStatus($("last-report"), `${at} · ${lastReport.message}`, lastReport.ok ? "ok" : "bad");
  }

  $("version").textContent = `v${version}`;
}

$("pair-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("pair-button");
  const error = $("pair-error");
  button.disabled = true;
  button.textContent = "Pareando…";
  error.hidden = true;
  const result = await bridge.pair($("link").value);
  button.disabled = false;
  button.textContent = "Parear";
  if (!result.ok) {
    error.textContent = result.error;
    error.hidden = false;
  } else {
    $("link").value = "";
  }
});

$("open-wallet").addEventListener("click", () => bridge.openWallet());
$("create-from-lobby").addEventListener("click", async () => {
  const button = $("create-from-lobby");
  const error = $("lobby-error");
  button.disabled = true;
  error.hidden = true;
  const result = await bridge.createFromLobby();
  button.disabled = false;
  if (!result.ok) {
    error.textContent = result.error;
    error.hidden = false;
  }
});
$("open-person").addEventListener("click", () => bridge.openPerson());
$("unpair").addEventListener("click", () => bridge.unpair());

bridge.onStatus(render);
bridge.getStatus().then(render);
