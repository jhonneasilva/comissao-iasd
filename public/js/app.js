// ========================================================
// SISTEMA DE VOTAÇÃO DA COMISSÃO DE NOMEAÇÕES - IASD
// Lógica Frontend com Socket.io em Tempo Real
// IASD Vila Edna • Associação Paulista Sudeste
// ========================================================

const socket = io();

// Estado Local da Aplicação
let currentUser = null;
let appState = null;
let pendingVoteCandidate = null;
let currentMemberFilter = 'all';
let currentMemberSearch = '';
let searchMemberToIndicate = '';
let blockedCandidatePending = null;
let secSelectedCargoId = null;

// Efeitos Sonoros com Web Audio API
const audioCtx = (window.AudioContext || window.webkitAudioContext) ? new (window.AudioContext || window.webkitAudioContext)() : null;

function playChime(type = 'success') {
  try {
    const ctx = audioCtx || ((window.AudioContext || window.webkitAudioContext) ? new (window.AudioContext || window.webkitAudioContext)() : null);
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;

      // BIP DE NOVA INDICAÇÃO (Audível, alegre e nítido)
      if (type === 'bip') {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'triangle';
        osc2.type = 'sine';

        osc1.frequency.setValueAtTime(880, now); // A5
        osc1.frequency.setValueAtTime(1318.5, now + 0.1); // E6
        osc2.frequency.setValueAtTime(440, now);
        osc2.frequency.setValueAtTime(659.25, now + 0.1);

        gain.gain.setValueAtTime(0.7, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.45);
        osc2.stop(now + 0.45);
        return;
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'success') {
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880, now + 0.1);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (type === 'vote') {
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      } else if (type === 'alert') {
        osc.frequency.setValueAtTime(330, now);
        osc.frequency.setValueAtTime(220, now + 0.15);
        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
      }
    }
  } catch (e) {}
}

// Utilitário de Notificações Toast
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  if (type === 'error') {
    toast.style.borderLeftColor = 'var(--danger)';
  } else if (type === 'success') {
    toast.style.borderLeftColor = 'var(--success)';
  } else if (type === 'warning') {
    toast.style.borderLeftColor = 'var(--warning)';
  }
  toast.textContent = message;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 4500);
}

// Inicialização da Página
document.addEventListener('DOMContentLoaded', () => {
  setupNavigation();
  setupLogin();
  setupModals();
  setupPasswordChangeModal();
  setupSecretaryControls();
  setupPastorControls();
  setupVotingActions();
  setupMembersSearchAndFilter();
  setupLiveIndicationSearch();

  document.body.addEventListener('click', () => {
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }, { once: true });

  // Re-autenticar se o socket reconectar
  socket.on('connect', () => {
    const savedUser = sessionStorage.getItem('iasd_comissao_user');
    const savedPass = sessionStorage.getItem('iasd_comissao_pass');
    if (savedUser && savedPass) {
      socket.emit('login', { username: savedUser, password: savedPass }, (res) => {
        if (res && res.success) {
          handleLoginSuccess(res.user, res.state);
        }
      });
    }
  });
});

// 1. Navegação de Abas
function setupNavigation() {
  const tabBtns = document.querySelectorAll('.nav-tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-tab');
      switchTab(targetId);
    });
  });

  document.getElementById('btn-logout').addEventListener('click', () => {
    sessionStorage.clear();
    window.location.reload();
  });
}

function switchTab(tabId) {
  document.querySelectorAll('.nav-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
  });

  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.style.display = panel.id === tabId ? 'block' : 'none';
  });

  if (tabId === 'tab-membros') {
    renderMembersGrid();
  } else if (tabId === 'tab-ata') {
    renderAtaDocument();
  } else if (tabId === 'tab-usuarios') {
    renderUsersTable();
  }
}

// 2. Autenticação e Login
function setupLogin() {
  const form = document.getElementById('form-login');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value.trim();

    if (!username || !password) {
      showToast('Preencha o usuário e a senha.', 'error');
      return;
    }

    socket.emit('login', { username, password }, (res) => {
      if (res && res.success) {
        sessionStorage.setItem('iasd_comissao_user', username);
        sessionStorage.setItem('iasd_comissao_pass', password);
        const alertBox = document.getElementById('login-session-closed-alert');
        if (alertBox) alertBox.style.display = 'none';
        handleLoginSuccess(res.user, res.state, res.mustChangePassword);
        showToast(`Bem-vindo, ${res.user.name}!`, 'success');
        playChime('success');
      } else {
        if (res && res.sessionClosed) {
          const alertBox = document.getElementById('login-session-closed-alert');
          if (alertBox) {
            alertBox.style.display = 'block';
            const alertMsg = document.getElementById('login-session-closed-msg');
            if (alertMsg && res.message) alertMsg.innerHTML = res.message.replace(/\n/g, '<br>');
          }
        }
        showToast((res && res.message) || 'Erro ao realizar login.', 'error');
      }
    });
  });
}

function handleLoginSuccess(user, state, mustChangePassword = false) {
  currentUser = user;
  appState = state;

  document.getElementById('screen-login').style.display = 'none';
  document.getElementById('app-header').style.display = 'flex';
  document.getElementById('app-tabs').style.display = 'flex';

  document.getElementById('header-user-name').textContent = user.name;
  const roleBadge = document.getElementById('header-user-role');
  roleBadge.textContent = user.role.toUpperCase();
  roleBadge.className = `user-role-tag role-${user.role}`;

  const btnChangePwd = document.getElementById('btn-header-change-password');
  if (btnChangePwd) btnChangePwd.style.display = 'inline-flex';

  // CONTROLE DO BOTÃO SEGUNDA TELA E INICIAR DO ZERO: SECRETÁRIO E PASTOR!
  const btnTelao = document.getElementById('btn-header-telao');
  const btnResetHeader = document.getElementById('btn-header-reset-session');
  const btnResetAta = document.getElementById('btn-ata-reset-session');
  const tabSec = document.getElementById('tab-btn-secretario');
  const tabUsers = document.getElementById('tab-btn-usuarios');
  const tabConfig = document.getElementById('tab-btn-config');
  const btnAddChurchMember = document.getElementById('btn-open-modal-add-church-member');
  const btnRestoreMembers = document.getElementById('btn-restore-church-members');

  if (user.role === 'pastor' || user.role === 'secretario') {
    if (btnTelao) btnTelao.style.display = 'inline-flex';
    if (btnResetHeader) btnResetHeader.style.display = 'inline-flex';
    if (btnResetAta) btnResetAta.style.display = 'inline-flex';
    tabSec.style.display = 'inline-flex';
    tabUsers.style.display = 'inline-flex';
    btnAddChurchMember.style.display = 'inline-block';
    
    if (user.role === 'pastor') {
      tabConfig.style.display = 'inline-flex';
      btnRestoreMembers.style.display = 'inline-block';
    } else {
      tabConfig.style.display = 'none';
      btnRestoreMembers.style.display = 'none';
    }
  } else {
    // Membro Comum da Comissão
    if (btnTelao) btnTelao.style.display = 'none';
    if (btnResetHeader) btnResetHeader.style.display = 'none';
    if (btnResetAta) btnResetAta.style.display = 'none';
    tabSec.style.display = 'none';
    tabUsers.style.display = 'none';
    tabConfig.style.display = 'none';
    btnAddChurchMember.style.display = 'none';
    btnRestoreMembers.style.display = 'none';
  }

  switchTab('tab-votacao');
  renderAll();

  if (mustChangePassword) {
    setTimeout(() => {
      openChangePasswordModal(true);
    }, 400);
  }
}

// 3. Socket.io Eventos Recebidos
socket.on('state_update', (newState) => {
  const previousStatus = appState ? appState.sessionStatus : null;
  appState = newState;

  if (currentUser) {
    renderAll();

    if (previousStatus !== 'VOTING' && appState.sessionStatus === 'VOTING') {
      playChime('vote');
      showToast('🔔 A votação para o cargo está aberta! Registre seu voto.', 'success');
      if (currentUser.role === 'membro') {
        switchTab('tab-votacao');
      }
    }
  }
});

// BIP SONORO PARA TODAS AS PESSOAS QUANDO HOUVER INDICAÇÃO
socket.on('new_indication_bip', (data) => {
  playChime('bip');
  showToast(`🔔 ${data.suggestedByName} indicou: ${data.candidateName}! Pastor pedindo apoio do plenário...`, 'warning');
});

socket.on('candidate_limit_alert', (data) => {
  playChime('alert');
  showLimitAlertModal(data);
});

socket.on('session_reset_to_zero', (data) => {
  secSelectedCargoId = null;
  playChime('success');
  showToast(`A Comissão de Nomeações foi iniciada do ZERO por ${data.resetBy || 'uma autoridade'}. Dados e testes limpos com sucesso.`, 'info');
});

socket.on('info_message', (msg) => {
  showToast(msg, 'warning');
});

socket.on('error_message', (msg) => {
  showToast(msg, 'error');
});

socket.on('success_message', (msg) => {
  showToast(msg, 'success');
});

// 4. Renderização Geral
function renderAll() {
  if (!appState) return;

  if (appState.churchName) {
    document.getElementById('header-church-name').textContent = appState.churchName;
  }

  renderLiveVotingTab();
  renderSecretaryTab();
  renderMembersGrid();
  renderAtaDocument();
  renderUsersTable();
  renderPastorTab();
  updateMembersDatalist();
}

// 5. Pesquisa rápida na lista de indicação da Votação ao Vivo
function setupLiveIndicationSearch() {
  const searchInput = document.getElementById('live-search-member-to-indicate');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchMemberToIndicate = e.target.value.toLowerCase().trim();
      renderLiveIndicationGrid();
    });
  }
}

// 6. Renderização da Aba de Votação ao Vivo (Com Trava Sequencial e Botões de Indicação)
function renderLiveVotingTab() {
  const waitingRoom = document.getElementById('member-waiting-room');
  const activeContainer = document.getElementById('live-voting-active-container');
  const waitingMemberName = document.getElementById('waiting-room-member-name');

  // Trava de sessão aberta para membros comuns (não sendo pastor nem secretário)
  const isPastorOrSecretario = currentUser && (currentUser.role === 'pastor' || currentUser.role === 'secretario');
  const isSessionOpen = appState && appState.isSessionOpen;

  if (!isPastorOrSecretario && !isSessionOpen) {
    if (waitingRoom) {
      waitingRoom.style.display = 'block';
      if (waitingMemberName && currentUser) {
        waitingMemberName.textContent = currentUser.name;
      }
    }
    if (activeContainer) {
      activeContainer.style.display = 'none';
    }
    return;
  }

  if (waitingRoom) waitingRoom.style.display = 'none';
  if (activeContainer) activeContainer.style.display = 'block';

  const cargo = appState.activeCargo;
  const status = appState.sessionStatus;
  const hasVoted = appState.hasUserVoted;

  const cargoNameEl = document.getElementById('live-cargo-name');
  const cargoTypeEl = document.getElementById('live-cargo-type');
  const roundPill = document.getElementById('live-round-pill');
  const roundText = document.getElementById('live-round-text');
  const quorumText = document.getElementById('live-quorum-text');
  const banner = document.getElementById('live-status-banner');
  const bannerMsg = document.getElementById('live-status-message');
  const votedAlert = document.getElementById('user-voted-alert');
  const candSection = document.getElementById('voting-candidates-section');
  const candGrid = document.getElementById('candidates-vote-grid');
  const resultsSection = document.getElementById('voting-results-section');
  
  const activeSugBanner = document.getElementById('live-active-suggestion-banner');
  const membersIndicateSection = document.getElementById('live-members-indication-section');

  quorumText.textContent = `${appState.votedCount} de ${appState.totalVoters} votaram`;
  roundText.textContent = `${appState.activeRound}º Turno`;

  if (!cargo || status === 'IDLE') {
    cargoNameEl.textContent = 'Nenhum cargo em votação no momento';
    cargoTypeEl.textContent = 'AGUARDANDO';
    roundPill.style.display = 'none';
    banner.className = 'status-banner waiting';
    bannerMsg.textContent = 'Aguardando o secretário selecionar o próximo cargo da pauta...';
    votedAlert.style.display = 'none';
    candSection.style.display = 'none';
    resultsSection.style.display = 'none';
    activeSugBanner.style.display = 'none';
    membersIndicateSection.style.display = 'none';
    return;
  }

  roundPill.style.display = 'flex';
  cargoNameEl.textContent = cargo.name;
  cargoTypeEl.textContent = getCargoTypeLabel(cargo.type);

  // FASE: INDICAÇÕES
  if (status === 'INDICATIONS') {
    votedAlert.style.display = 'none';
    candSection.style.display = 'none';
    resultsSection.style.display = 'none';

    // Se houver uma indicação em análise: TRAVA ATIVADA!
    if (appState.currentSuggestion) {
      banner.className = 'status-banner waiting';
      bannerMsg.innerHTML = `<span>⏳</span> Indicação de "${appState.currentSuggestion.candidateName}" em avaliação no plenário. Votação de apoio aberta!`;
      
      activeSugBanner.style.display = 'block';
      document.getElementById('active-sug-candidate-name').textContent = `👤 ${appState.currentSuggestion.candidateName}`;
      document.getElementById('active-sug-author').textContent = appState.currentSuggestion.suggestedByName;

      // Exibe Nota da Pesquisa de Dons/Identificação do indicado, se houver
      const activeSugSurveyBox = document.getElementById('active-sug-survey-notice');
      if (activeSugSurveyBox) {
        if (appState.currentSuggestion.survey) {
          const s = appState.currentSuggestion.survey;
          let prefLabel = '🤝 Disponível para Líder ou Equipe';
          if (s.preferenceType === 'lider') prefLabel = '👑 Desejo de ser Líder';
          else if (s.preferenceType === 'equipe') prefLabel = '👥 Desejo de fazer parte da Equipe';
          
          activeSugSurveyBox.style.display = 'block';
          activeSugSurveyBox.innerHTML = `
            <div><strong>📋 Pesquisa Prévia:</strong> <span style="font-weight: 700; color: #1e3a8a;">${prefLabel}</span></div>
            ${s.preferredRoles ? `<div style="font-size: 0.82rem; margin-top: 2px;">📌 <strong>Identificação:</strong> ${s.preferredRoles}</div>` : ''}
            ${s.notes ? `<div style="font-size: 0.78rem; color: #475569; font-style: italic; margin-top: 2px;">💬 ${s.notes}</div>` : ''}
            <div style="font-size: 0.74rem; color: #92400e; margin-top: 4px;"><em>(Nota da pesquisa para conhecimento da comissão. Requer aprovação de apoio do plenário).</em></div>
          `;
        } else {
          activeSugSurveyBox.style.display = 'none';
        }
      }

      // Atualiza placar de apoio e botões da votação de apoio
      const sup = appState.supportSummary;
      const simEl = document.getElementById('live-support-sim-count');
      const naoEl = document.getElementById('live-support-nao-count');
      const totEl = document.getElementById('live-support-total-votes');
      const eligEl = document.getElementById('live-support-eligible');
      const myVoteStatus = document.getElementById('live-support-my-vote-status');
      const votingActions = document.getElementById('live-support-voting-actions');
      const authorMsg = document.getElementById('live-support-author-message');

      if (simEl) simEl.textContent = sup ? sup.simCount : 0;
      if (naoEl) naoEl.textContent = sup ? sup.naoCount : 0;
      if (totEl) totEl.textContent = sup ? sup.totalVotes : 0;
      if (eligEl) eligEl.textContent = sup ? sup.eligibleCount : 0;

      if (sup && sup.isAuthorOfSuggestion) {
        if (votingActions) votingActions.style.display = 'none';
        if (authorMsg) {
          authorMsg.style.display = 'block';
          authorMsg.innerHTML = '📣 <strong>Você indicou este nome:</strong> Conforme as normas da comissão, o apoio deve vir dos demais membros.';
        }
      } else if (currentUser && currentUser.role === 'pastor') {
        if (votingActions) votingActions.style.display = 'none';
        if (authorMsg) {
          authorMsg.style.display = 'block';
          authorMsg.innerHTML = '⛪ <strong>PASTOR (PRESIDENTE):</strong> O Pastor modera a sessão e acompanha a manifestação de apoio do plenário sem emitir voto regular.';
        }
      } else {
        if (authorMsg) authorMsg.style.display = 'none';
        if (votingActions) votingActions.style.display = 'flex';

        const btnYes = document.getElementById('btn-live-vote-support-yes');
        const btnNo = document.getElementById('btn-live-vote-support-no');

        if (sup && sup.hasUserVotedSupport) {
          // Já votou apoio: TRAVA TOTAL DOS BOTÕES (não pode mudar o voto)
          if (btnYes) {
            btnYes.disabled = true;
            btnYes.style.opacity = sup.userSupportVote === 'sim' ? '1' : '0.35';
            btnYes.style.cursor = 'not-allowed';
          }
          if (btnNo) {
            btnNo.disabled = true;
            btnNo.style.opacity = sup.userSupportVote === 'nao' ? '1' : '0.35';
            btnNo.style.cursor = 'not-allowed';
          }
          if (myVoteStatus) {
            myVoteStatus.style.display = 'block';
            myVoteStatus.innerHTML = `✓ Seu voto: <strong>${sup.userSupportVote === 'sim' ? '👍 Eu Apoio' : '👎 Não Apoio'}</strong> <span style="font-size: 0.75rem; color: #4b5563;">(Voto definitivo registrado)</span>`;
            myVoteStatus.style.color = sup.userSupportVote === 'sim' ? '#047857' : '#991b1b';
          }
        } else {
          // Ainda não votou apoio: botões liberados
          if (btnYes) {
            btnYes.disabled = false;
            btnYes.style.opacity = '1';
            btnYes.style.cursor = 'pointer';
          }
          if (btnNo) {
            btnNo.disabled = false;
            btnNo.style.opacity = '1';
            btnNo.style.cursor = 'pointer';
          }
          if (myVoteStatus) myVoteStatus.style.display = 'none';
        }
      }

      if (sup && sup.allSupportVoted) {
        banner.className = sup.supportApproved ? 'status-banner voting-open' : 'status-banner tie';
        bannerMsg.innerHTML = `<span>${sup.supportApproved ? '✅' : '❌'}</span> <strong>${sup.supportApproved ? 'APOIO CONFIRMADO PELO PLENÁRIO!' : 'NÃO OBTEVE APOIO DO PLENÁRIO'}</strong> Todos os ${sup.eligibleCount} membros votaram (${sup.simCount} apoios vs ${sup.naoCount} contrários).`;
      }
      
      membersIndicateSection.style.display = 'none';
    } else {
      banner.className = 'status-banner waiting';
      bannerMsg.innerHTML = `<span>💡</span> <strong>Fase de Indicações Aberta:</strong> Escolha um membro abaixo e clique em <strong>"Indicar"</strong>. O pastor solicitará o apoio da comissão.`;
      
      activeSugBanner.style.display = 'none';
      membersIndicateSection.style.display = 'block';
      renderLiveIndicationGrid();
    }
  } 
  // FASE: VOTAÇÃO ABERTA
  else if (status === 'VOTING') {
    activeSugBanner.style.display = 'none';
    membersIndicateSection.style.display = 'none';
    resultsSection.style.display = 'none';
    banner.className = 'status-banner voting-open';
    
    if (appState.allVoted) {
      bannerMsg.innerHTML = `<span>✅</span> <strong>100% DOS MEMBROS VOTARAM!</strong> Todos os ${appState.totalVoters} membros registraram seu voto. O Secretário pode encerrar e apurar os votos.`;
    } else {
      bannerMsg.innerHTML = `<span>🗳️</span> <strong>VOTAÇÃO ABERTA!</strong> Selecione seu candidato abaixo. O voto é estritamente sigiloso. (Faltam ${appState.totalVoters - appState.votedCount} votos)`;
    }

    // REGRA: Pastor não vota na votação regular
    if (currentUser && currentUser.role === 'pastor') {
      votedAlert.style.display = 'none';
      candSection.style.display = 'block';
      candGrid.innerHTML = `
        <div style="grid-column: 1/-1; background: #eff6ff; border: 2px solid #3b82f6; border-radius: var(--radius-md); padding: 24px; text-align: center;">
          <div style="font-size: 36px; margin-bottom: 8px;">⛪</div>
          <h3 style="font-size: 1.25rem; color: #1e40af; font-weight: 800; margin-bottom: 6px;">Pastor (Presidente da Comissão)</h3>
          <p style="font-size: 0.95rem; color: #1e3a8a; margin-bottom: 12px;">Conforme o Manual da Igreja, o Pastor preside os trabalhos e modera a comissão sem emitir voto regular.</p>
          <div style="font-size: 1.1rem; font-weight: 800; color: #1e40af;">Progresso: ${appState.votedCount} de ${appState.totalVoters} membros votaram (${Math.round((appState.votedCount / appState.totalVoters) * 100)}%)</div>
          ${appState.allVoted ? '<div style="margin-top: 10px; font-weight: 800; color: #166534; background: #dcfce7; padding: 8px 16px; border-radius: 20px; display: inline-block;">✅ Todos os membros votaram! Peça ao secretário para apurar.</div>' : ''}
        </div>
      `;
    } else if (hasVoted) {
      votedAlert.style.display = 'block';
      candSection.style.display = 'none';
    } else {
      votedAlert.style.display = 'none';
      candSection.style.display = 'block';

      candGrid.innerHTML = '';
      appState.candidates.forEach(cand => {
        const card = document.createElement('div');
        card.className = 'candidate-vote-card';
        card.innerHTML = `
          <div>
            <div class="candidate-name">${cand.name}</div>
            <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 4px;">Opção de Voto</div>
          </div>
          <button class="candidate-action-btn">Votar em ${cand.name}</button>
        `;
        card.addEventListener('click', () => {
          promptVoteConfirmation(cand);
        });
        candGrid.appendChild(card);
      });
    }
  } 
  // FASE: RESULTADO
  else if (status === 'VOTING_FINISHED') {
    activeSugBanner.style.display = 'none';
    membersIndicateSection.style.display = 'none';
    banner.className = 'status-banner waiting';
    bannerMsg.innerHTML = `<span>📊</span> Votação encerrada. Resultados apurados abaixo:`;
    votedAlert.style.display = 'none';
    candSection.style.display = 'none';
    resultsSection.style.display = 'block';

    renderElectionResults();
  }
}

// Renderiza a grade de membros com botão "👉 Indicar" que funciona instantaneamente
function renderLiveIndicationGrid() {
  const grid = document.getElementById('live-members-indicate-grid');
  if (!grid || !appState || !appState.churchMembersStatus) return;

  const alreadyCandidates = (appState.candidates || []).map(c => c.name.toLowerCase());

  const filtered = appState.churchMembersStatus.filter(m => {
    if (alreadyCandidates.includes(m.name.toLowerCase())) return false;
    if (searchMemberToIndicate && !m.name.toLowerCase().includes(searchMemberToIndicate)) return false;
    return true;
  });

  grid.innerHTML = '';

  // 1. REGRA: Se o usuário já indicou um nome para este cargo, exibe aviso e bloqueia
  if (appState.hasUserIndicatedForCurrentCargo) {
    const banner = document.createElement('div');
    banner.style.cssText = 'grid-column: 1/-1; background: #ecfdf5; border: 2px solid #10b981; border-radius: var(--radius-sm); padding: 14px 18px; margin-bottom: 8px; color: #065f46; font-size: 0.95rem; font-weight: 700; display: flex; align-items: center; gap: 10px;';
    banner.innerHTML = `
      <span style="font-size: 1.4rem;">✅</span>
      <div>
        Você já indicou <u>${appState.userIndicatedCandidateName || 'um membro'}</u> para este cargo.<br>
        <span style="font-size: 0.82rem; font-weight: 500; color: #047857;">Cada membro indica 1 nome por rodada. Aguarde os demais membros indicarem ou o secretário abrir uma nova rodada.</span>
      </div>
    `;
    grid.appendChild(banner);
  }

  // 2. Se houver indicação ativa aguardando aprovação
  if (appState.currentSuggestion) {
    const bannerSug = document.createElement('div');
    bannerSug.style.cssText = 'grid-column: 1/-1; background: #fffbeb; border: 2px solid #f59e0b; border-radius: var(--radius-sm); padding: 12px 16px; margin-bottom: 8px; color: #92400e; font-size: 0.9rem; font-weight: 700;';
    bannerSug.innerHTML = `
      ⏳ Indicação de <strong>${appState.currentSuggestion.candidateName}</strong> em análise pelo plenário (Pastor pedindo apoio). Novas indicações liberadas assim que o Secretário registrar.
    `;
    grid.appendChild(bannerSug);
  }

  if (filtered.length === 0) {
    const emptyMsg = document.createElement('div');
    emptyMsg.style.cssText = 'grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 20px;';
    emptyMsg.textContent = 'Nenhum membro encontrado com este filtro.';
    grid.appendChild(emptyMsg);
    return;
  }

  filtered.forEach(m => {
    const card = document.createElement('div');
    card.style.cssText = 'background: #fff; border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 10px 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px;';
    
    let isBlockedByMaxCargo = m.count >= 2;
    let badgeText = m.count === 1 ? '⚠️ 1 Cargo' : (isBlockedByMaxCargo ? '⛔ 2 Cargos' : '✓ 0 Cargos');
    let badgeColor = m.count === 1 ? '#92400e; background: #fef3c7;' : (isBlockedByMaxCargo ? '#991b1b; background: #fee2e2;' : '#166534; background: #dcfce7;');

    let actionBtnHtml = '';
    if (isBlockedByMaxCargo) {
      actionBtnHtml = `<button class="btn-secondary" style="font-size: 0.75rem; padding: 6px 8px; opacity: 0.5; cursor: not-allowed;" disabled>Limite 2</button>`;
    } else if (appState.hasUserIndicatedForCurrentCargo) {
      actionBtnHtml = `<button class="btn-secondary" style="font-size: 0.75rem; padding: 6px 8px; opacity: 0.6; cursor: not-allowed;" disabled>✓ Já indicou 1</button>`;
    } else if (appState.currentSuggestion) {
      actionBtnHtml = `<button class="btn-secondary" style="font-size: 0.75rem; padding: 6px 8px; opacity: 0.6; cursor: not-allowed;" disabled>⏳ Em análise</button>`;
    } else {
      actionBtnHtml = `<button class="btn-primary btn-submit-indication" data-name="${m.name}" style="font-size: 0.8rem; padding: 6px 12px; font-weight: 700; white-space: nowrap;">👉 Indicar</button>`;
    }

    let surveyChip = '';
    if (m.survey && (m.survey.preferenceType || m.survey.preferredRoles)) {
      let label = '🤝 Líder/Equipe';
      let colorClass = '#854d0e; background: #fef9c3; border-color: #fde047;';
      if (m.survey.preferenceType === 'lider') {
        label = '👑 Líder';
        colorClass = '#1e40af; background: #eff6ff; border-color: #bfdbfe;';
      } else if (m.survey.preferenceType === 'equipe') {
        label = '👥 Equipe';
        colorClass = '#065f46; background: #ecfdf5; border-color: #a7f3d0;';
      }
      surveyChip = `<span style="font-size: 0.68rem; font-weight: 700; color: ${colorClass} border: 1px solid; padding: 1px 6px; border-radius: 6px; display: inline-block; margin-top: 2px; margin-left: 4px;" title="Pesquisa: ${m.survey.preferredRoles || ''}">${label}</span>`;
    }

    card.innerHTML = `
      <div style="overflow: hidden;">
        <div style="font-size: 0.92rem; font-weight: 700; color: var(--iasd-blue-dark); text-overflow: ellipsis; white-space: nowrap; overflow: hidden;">${m.name}</div>
        <div style="display: flex; align-items: center; flex-wrap: wrap;">
          <span style="font-size: 0.7rem; font-weight: 700; padding: 2px 6px; border-radius: 8px; display: inline-block; margin-top: 2px; color: ${badgeColor}">${badgeText}</span>
          ${surveyChip}
        </div>
      </div>
      <div>
        ${actionBtnHtml}
      </div>
    `;

    grid.appendChild(card);
  });

  // Evento de clique no botão Indicar (com feedback imediato, áudio e proteção)
  grid.querySelectorAll('.btn-submit-indication').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();

      // Desbloquear áudio se suspenso
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      if (!socket.connected) {
        showToast('Conexão perdida com o servidor. Aguarde reconectar...', 'error');
        return;
      }

      if (appState && appState.hasUserIndicatedForCurrentCargo) {
        showToast('Você já indicou um nome para este cargo. Cada membro indica 1 por rodada.', 'warning');
        return;
      }

      if (appState && appState.currentSuggestion) {
        showToast(`Aguarde a decisão sobre "${appState.currentSuggestion.candidateName}" para indicar o próximo nome.`, 'warning');
        return;
      }

      const name = btn.getAttribute('data-name');
      console.log('Enviando indicação de:', name);

      // Trava visual imediata em TODOS os botões da grade para não permitir múltiplos cliques
      grid.querySelectorAll('.btn-submit-indication').forEach(b => {
        b.disabled = true;
      });

      btn.innerHTML = '⏳ Indicando...';

      // Dispara o som do BIP imediatamente para feedback tátil instantâneo
      playChime('bip');

      socket.emit('suggest_candidate', { 
        name: name,
        username: currentUser ? currentUser.username : sessionStorage.getItem('iasd_comissao_user')
      }, (res) => {
        if (res && res.success) {
          showToast(res.message, 'success');
        } else {
          // Reabilita os botões se falhar
          grid.querySelectorAll('.btn-submit-indication').forEach(b => {
            b.disabled = false;
            b.innerHTML = '👉 Indicar';
          });
          showToast((res && res.message) || 'Erro ao enviar indicação.', 'error');
        }
      });
    });
  });
}

// 7. Confirmação do Voto
function setupVotingActions() {
  const modal = document.getElementById('modal-confirm-vote');
  const btnCancel = document.getElementById('modal-btn-cancel-vote');
  const btnConfirm = document.getElementById('modal-btn-execute-vote');

  btnCancel.addEventListener('click', () => {
    modal.style.display = 'none';
    pendingVoteCandidate = null;
  });

  btnConfirm.addEventListener('click', () => {
    if (!pendingVoteCandidate) return;

    socket.emit('cast_vote', { candidateId: pendingVoteCandidate.id }, (res) => {
      modal.style.display = 'none';
      if (res && res.success) {
        showToast('Voto confirmado com sucesso!', 'success');
        playChime('success');
      } else {
        showToast((res && res.message) || 'Erro ao registrar voto.', 'error');
      }
      pendingVoteCandidate = null;
    });
  });

  // Ações de Voto de Apoio na aba Votação ao Vivo
  const btnLiveSupYes = document.getElementById('btn-live-vote-support-yes');
  const btnLiveSupNo = document.getElementById('btn-live-vote-support-no');
  if (btnLiveSupYes) {
    btnLiveSupYes.addEventListener('click', () => {
      playChime('bip'); // Feedback tátil e sonoro imediato
      socket.emit('vote_support', { support: true }, (res) => {
        if (res && res.success) {
          showToast('Você registrou apoio a este nome!', 'success');
          playChime('success');
        } else if (res && res.message) {
          showToast(res.message, 'warning');
        }
      });
    });
  }
  if (btnLiveSupNo) {
    btnLiveSupNo.addEventListener('click', () => {
      playChime('bip'); // Feedback sonoro com bip igual ao Eu Apoio
      socket.emit('vote_support', { support: false }, (res) => {
        if (res && res.success) {
          showToast('Você votou contrário ao apoio deste nome.', 'info');
          playChime('bip');
        } else if (res && res.message) {
          showToast(res.message, 'warning');
        }
      });
    });
  }

  // Ações de Voto de Apoio no Painel do Secretário
  const btnSecSupYes = document.getElementById('btn-sec-support-sim');
  const btnSecSupNo = document.getElementById('btn-sec-support-no');
  if (btnSecSupYes) {
    btnSecSupYes.addEventListener('click', () => {
      playChime('bip');
      socket.emit('vote_support', { support: true }, (res) => {
        if (res && res.success) {
          showToast('Seu apoio como membro foi registrado!', 'success');
          playChime('success');
        } else if (res && res.message) {
          showToast(res.message, 'warning');
        }
      });
    });
  }
  if (btnSecSupNo) {
    btnSecSupNo.addEventListener('click', () => {
      playChime('bip'); // Feedback sonoro com bip no Não Apoio
      socket.emit('vote_support', { support: false }, (res) => {
        if (res && res.success) {
          showToast('Seu voto contrário foi registrado.', 'info');
          playChime('bip');
        } else if (res && res.message) {
          showToast(res.message, 'warning');
        }
      });
    });
  }
}

function promptVoteConfirmation(candidate) {
  pendingVoteCandidate = candidate;
  document.getElementById('modal-vote-candidate-name').textContent = candidate.name;
  document.getElementById('modal-confirm-vote').style.display = 'flex';
}

// 8. Renderização dos Resultados Apurados
function renderElectionResults() {
  const res = appState.lastResult;
  if (!res) return;

  const verdictBanner = document.getElementById('results-verdict-banner');
  const rankingList = document.getElementById('results-ranking-list');
  const actionsBar = document.getElementById('result-control-actions');
  const btnConfirm = document.getElementById('btn-confirm-election');
  const btnRound2 = document.getElementById('btn-start-round-2');
  const btnPastorTie = document.getElementById('btn-pastor-tie-break-trigger');

  verdictBanner.textContent = res.message;
  if (res.isResolved) {
    verdictBanner.className = 'status-banner voting-open';
  } else if (res.needsPastorTieBreak) {
    verdictBanner.className = 'status-banner tie';
  } else {
    verdictBanner.className = 'status-banner tie';
  }

  rankingList.innerHTML = '';
  if (res.ranking && res.ranking.length > 0) {
    res.ranking.forEach((item, index) => {
      const row = document.createElement('div');
      const isTopWinner = res.isResolved && index === 0;
      row.className = `result-row ${isTopWinner ? 'winner' : ''}`;
      row.innerHTML = `
        <div style="display: flex; align-items: center; gap: 8px;">
          <span style="font-weight: 700; width: 24px;">${index + 1}º</span>
          <span>${item.name}</span>
          ${isTopWinner ? '<span style="font-size: 0.75rem; background: #10b981; color: #fff; padding: 2px 6px; border-radius: 4px;">ELEITO(A)</span>' : ''}
        </div>
        <span class="result-votes-badge">${item.votes} voto(s)</span>
      `;
      rankingList.appendChild(row);
    });
  }

  const isAuthority = currentUser && (currentUser.role === 'secretario' || currentUser.role === 'pastor');
  if (isAuthority) {
    actionsBar.style.display = 'flex';

    if (res.isResolved) {
      btnConfirm.style.display = 'inline-block';
      btnRound2.style.display = 'none';
      btnPastorTie.style.display = 'none';
    } else if (res.needsPastorTieBreak) {
      btnConfirm.style.display = 'none';
      btnRound2.style.display = 'none';
      btnPastorTie.style.display = (currentUser.role === 'pastor') ? 'inline-block' : 'none';
    } else {
      btnConfirm.style.display = 'none';
      btnRound2.style.display = 'inline-block';
      btnPastorTie.style.display = 'none';
    }
  } else {
    actionsBar.style.display = 'none';
  }
}

// 9. Consulta e Gestão de Membros da Igreja (Adicionar & Remover)
function setupMembersSearchAndFilter() {
  const searchInput = document.getElementById('input-search-members');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      currentMemberSearch = e.target.value.toLowerCase().trim();
      renderMembersGrid();
    });
  }

  const chips = document.querySelectorAll('.member-filters-bar .filter-chip');
  chips.forEach(chip => {
    chip.addEventListener('click', () => {
      chips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentMemberFilter = chip.getAttribute('data-filter');
      renderMembersGrid();
    });
  });

  const btnRestore = document.getElementById('btn-restore-church-members');
  if (btnRestore) {
    btnRestore.addEventListener('click', () => {
      if (confirm('Deseja realmente restaurar a lista original completa com todos os 77 membros da IASD Vila Edna?')) {
        socket.emit('restore_default_church_members');
      }
    });
  }
}

function renderMembersGrid() {
  if (!appState || !appState.churchMembersStatus) return;

  const grid = document.getElementById('members-cards-grid');
  if (!grid) return;

  const totalMembers = appState.churchMembersStatus.length;
  document.getElementById('membros-total-counter').textContent = `${totalMembers} Membros`;

  const countAvailable = appState.churchMembersStatus.filter(m => m.count === 0).length;
  const countWarning = appState.churchMembersStatus.filter(m => m.count === 1).length;
  const countLimit = appState.churchMembersStatus.filter(m => m.count >= 2).length;

  document.getElementById('chip-filter-all').textContent = `Todos (${totalMembers})`;
  document.getElementById('chip-filter-available').textContent = `Disponíveis (${countAvailable})`;
  document.getElementById('chip-filter-warning').textContent = `Com 1 Cargo (${countWarning})`;
  document.getElementById('chip-filter-limit').textContent = `Limite Atingido (${countLimit})`;

  const filtered = appState.churchMembersStatus.filter(m => {
    const matchesSearch = !currentMemberSearch || m.name.toLowerCase().includes(currentMemberSearch);
    if (!matchesSearch) return false;

    if (currentMemberFilter === 'available') return m.count === 0;
    if (currentMemberFilter === 'warning') return m.count === 1;
    if (currentMemberFilter === 'limit') return m.count >= 2;
    return true;
  });

  grid.innerHTML = '';

  if (filtered.length === 0) {
    grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 30px;">Nenhum membro encontrado com os filtros selecionados.</div>`;
    return;
  }

  const isSecOrPastor = currentUser && (currentUser.role === 'secretario' || currentUser.role === 'pastor');
  const hasActiveCargo = appState.activeCargoId && appState.sessionStatus === 'INDICATIONS';

  filtered.forEach(m => {
    const card = document.createElement('div');
    card.className = 'member-item-card';

    let badgeClass = 'badge-status-available';
    let badgeLabel = '✓ 0 / 2 Cargos (Disponível)';
    let borderStyle = 'border-color: var(--border-color);';

    if (m.count === 1) {
      badgeClass = 'badge-status-warning';
      badgeLabel = '⚠️ 1 / 2 Cargos (Pode +1)';
      borderStyle = 'border-color: #fde68a; background: #fffdf7;';
    } else if (m.count >= 2) {
      badgeClass = 'badge-status-limit';
      badgeLabel = '⛔ 2 / 2 Cargos (LIMITE ATINGIDO)';
      borderStyle = 'border-color: #fecaca; background: #fef8f8;';
    }

    let cargosListHtml = '';
    if (m.cargos && m.cargos.length > 0) {
      cargosListHtml = `
        <div style="font-size: 0.8rem; margin-top: 6px; padding: 6px 10px; background: rgba(0,0,0,0.03); border-radius: 4px;">
          <strong>Cargos assumidos:</strong>
          <ul style="margin-left: 18px; margin-top: 2px;">
            ${m.cargos.map(c => `<li>${c.cargoName} <span style="color: var(--text-muted);">(${c.role})</span></li>`).join('')}
          </ul>
        </div>
      `;
    }

    // Exibição das Notas da Pesquisa de Dons e Ministérios
    let surveyHtml = '';
    if (m.survey && (m.survey.preferenceType || m.survey.preferredRoles || m.survey.notes)) {
      let prefBadge = '';
      if (m.survey.preferenceType === 'lider') {
        prefBadge = `<span class="survey-badge-lider">👑 Desejo: Líder</span>`;
      } else if (m.survey.preferenceType === 'equipe') {
        prefBadge = `<span class="survey-badge-equipe">👥 Desejo: Equipe</span>`;
      } else if (m.survey.preferenceType === 'ambos') {
        prefBadge = `<span class="survey-badge-ambos">🤝 Líder ou Equipe</span>`;
      }

      surveyHtml = `
        <div class="member-survey-box">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; flex-wrap: wrap; gap: 4px;">
            <span style="font-size: 0.72rem; font-weight: 800; color: #475569; text-transform: uppercase;">📊 Pesquisa Prévia:</span>
            ${prefBadge}
          </div>
          ${m.survey.preferredRoles ? `<div style="font-size: 0.82rem; color: #1e3a8a; font-weight: 600;">📌 Identificação: <span style="font-weight: 500; color: #1e293b;">${m.survey.preferredRoles}</span></div>` : ''}
          ${m.survey.notes ? `<div style="font-size: 0.78rem; color: #64748b; font-style: italic; margin-top: 2px;">💬 ${m.survey.notes}</div>` : ''}
        </div>
      `;
    }

    let actionBtnsHtml = '<div style="display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap;">';

    if (isSecOrPastor && hasActiveCargo) {
      if (m.count >= 2) {
        actionBtnsHtml += `<button class="btn-secondary" style="font-size: 0.78rem; padding: 6px 10px; cursor: not-allowed; opacity: 0.6;" disabled title="Membro já atingiu o limite de 2 cargos">⛔ Limite Máximo</button>`;
      } else {
        actionBtnsHtml += `<button class="btn-primary btn-indicate-member" data-name="${m.name}" style="font-size: 0.78rem; padding: 6px 10px; flex: 1;">+ Indicar</button>`;
      }
    }

    // Botão de Pesquisa / Notas exclusivo para o Secretário e Pastor
    if (isSecOrPastor) {
      const hasSurvey = m.survey && (m.survey.preferenceType || m.survey.preferredRoles || m.survey.notes);
      actionBtnsHtml += `<button class="btn-secondary btn-edit-survey" data-name="${m.name}" style="font-size: 0.75rem; padding: 6px 10px; background: ${hasSurvey ? '#eff6ff' : '#f8fafc'}; border-color: ${hasSurvey ? '#93c5fd' : '#cbd5e1'}; font-weight: 700;" title="Adicionar ou editar notas da pesquisa de dons e ministérios">📊 ${hasSurvey ? 'Editar Pesquisa' : '+ Nota Pesquisa'}</button>`;
      actionBtnsHtml += `<button class="btn-danger btn-remove-member" data-name="${m.name}" style="font-size: 0.75rem; padding: 6px 10px;" title="Remover este membro da lista da igreja">🗑️ Remover</button>`;
    }

    actionBtnsHtml += '</div>';

    card.style.cssText = borderStyle;
    card.innerHTML = `
      <div>
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
          <h4 style="font-size: 1rem; color: var(--iasd-blue-dark); font-weight: 700;">${m.name}</h4>
          <span class="member-status-badge ${badgeClass}">${badgeLabel}</span>
        </div>
        ${surveyHtml}
        ${cargosListHtml}
      </div>
      ${actionBtnsHtml}
    `;

    grid.appendChild(card);
  });

  // Evento para abrir modal de edição da pesquisa
  document.querySelectorAll('.btn-edit-survey').forEach(btn => {
    btn.addEventListener('click', () => {
      const name = btn.getAttribute('data-name');
      openMemberSurveyModal(name);
    });
  });

  document.querySelectorAll('.btn-indicate-member').forEach(btn => {
    btn.addEventListener('click', () => {
      const name = btn.getAttribute('data-name');
      socket.emit('add_candidate', { name }, (res) => {
        if (res && res.success) {
          showToast(`Nome ${name} incluído na votação!`, 'success');
          switchTab('tab-secretario');
        }
      });
    });
  });

  document.querySelectorAll('.btn-remove-member').forEach(btn => {
    btn.addEventListener('click', () => {
      const name = btn.getAttribute('data-name');
      if (confirm(`Deseja realmente remover "${name}" da lista oficial de membros da igreja?`)) {
        socket.emit('remove_church_member', { name });
      }
    });
  });
}

function updateMembersDatalist() {
  const datalist = document.getElementById('datalist-church-members');
  if (!datalist || !appState || !appState.churchMembersStatus) return;

  datalist.innerHTML = '';
  appState.churchMembersStatus.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.name;
    let surveyTag = '';
    if (m.survey) {
      if (m.survey.preferenceType === 'lider') surveyTag = ' [👑 Líder';
      else if (m.survey.preferenceType === 'equipe') surveyTag = ' [👥 Equipe';
      else if (m.survey.preferenceType === 'ambos') surveyTag = ' [🤝 Ambos';
      if (m.survey.preferredRoles) {
        surveyTag += (surveyTag ? ' - ' : ' [') + m.survey.preferredRoles;
      }
      if (surveyTag) surveyTag += ']';
    }

    if (m.count >= 2) {
      opt.label = `${m.name}${surveyTag} (⛔ Limite 2 cargos)`;
    } else if (m.count === 1) {
      opt.label = `${m.name}${surveyTag} (⚠️ Já possui 1 cargo)`;
    } else {
      opt.label = `${m.name}${surveyTag} (✓ Disponível)`;
    }
    datalist.appendChild(opt);
  });
}

// 10. Controles do Secretário & Aprovação com Apoio
function setupSecretaryControls() {
  const inputCand = document.getElementById('sec-input-candidate-name');
  const btnAddCand = document.getElementById('btn-add-candidate');
  const previewBox = document.getElementById('sec-candidate-preview-box');

  inputCand.addEventListener('input', () => {
    const val = inputCand.value.trim().toLowerCase();
    if (!val || !appState || !appState.churchMembersStatus) {
      previewBox.style.display = 'none';
      return;
    }

    const found = appState.churchMembersStatus.find(m => m.name.toLowerCase() === val);
    if (found) {
      previewBox.style.display = 'block';
      if (found.count >= 2) {
        previewBox.style.background = '#fef2f2';
        previewBox.style.border = '1px solid #fecaca';
        previewBox.style.color = '#991b1b';
        previewBox.innerHTML = `<strong>⛔ ALERTA:</strong> ${found.name} já atingiu o LIMITE de 2 cargos: <em>${found.cargos.map(c => c.cargoName).join(', ')}</em>.`;
      } else if (found.count === 1) {
        previewBox.style.background = '#fffbeb';
        previewBox.style.border = '1px solid #fde68a';
        previewBox.style.color = '#92400e';
        previewBox.innerHTML = `<strong>⚠️ ATENÇÃO:</strong> ${found.name} já possui 1 cargo: <em>${found.cargos[0].cargoName}</em>. Pode assumir este como 2º e último cargo.`;
      } else {
        previewBox.style.background = '#f0fdf4';
        previewBox.style.border = '1px solid #bbf7d0';
        previewBox.style.color = '#166534';
        previewBox.innerHTML = `<strong>✓ DISPONÍVEL:</strong> ${found.name} ainda não possui nenhum cargo atribuído.`;
      }
    } else {
      previewBox.style.display = 'none';
    }
  });

  const submitCandidate = () => {
    const name = inputCand.value.trim();
    if (name) {
      socket.emit('add_candidate', { name }, (res) => {
        if (res && res.success) {
          inputCand.value = '';
          previewBox.style.display = 'none';
          inputCand.focus();
          if (res.warning) {
            showToast(res.warning, 'warning');
          }
        }
      });
    }
  };

  btnAddCand.addEventListener('click', submitCandidate);
  inputCand.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitCandidate();
    }
  });

  // Botões de Aceitar / Recusar indicação com apoio no painel do Secretário
  const btnSecApprove = document.getElementById('btn-sec-approve-sug');
  if (btnSecApprove) {
    btnSecApprove.addEventListener('click', () => {
      if (appState && appState.currentSuggestion) {
        socket.emit('approve_candidate_support', { suggestionId: appState.currentSuggestion.id });
        showToast('Indicação aceita com apoio! Próxima pessoa já pode indicar.', 'success');
        playChime('success');
      }
    });
  }

  const btnSecReject = document.getElementById('btn-sec-reject-sug');
  if (btnSecReject) {
    btnSecReject.addEventListener('click', () => {
      if (appState && appState.currentSuggestion) {
        socket.emit('reject_candidate_support', { suggestionId: appState.currentSuggestion.id });
        showToast('Indicação sem apoio descartada. Próxima pessoa já pode indicar.', 'info');
      }
    });
  }

  const btnSaveAnciaos = document.getElementById('btn-save-anciaos-count');
  if (btnSaveAnciaos) {
    btnSaveAnciaos.addEventListener('click', () => {
      const countEl = document.getElementById('sec-input-anciaos-count');
      const count = countEl ? countEl.value : 3;
      socket.emit('set_target_anciaos', { count });
      showToast(`Quantidade de Anciãos definida para ${count}.`, 'success');
    });
  }

  const btnSaveCargoNotes = document.getElementById('btn-save-cargo-notes');
  if (btnSaveCargoNotes) {
    btnSaveCargoNotes.addEventListener('click', () => {
      const notesEl = document.getElementById('sec-cargo-notes');
      const notes = notesEl ? notesEl.value : '';
      socket.emit('save_notes', { notes });
      showToast('Anotação da ata salva com sucesso.', 'success');
    });
  }

  const btnResetIndRound = document.getElementById('btn-sec-reset-indications-round');
  if (btnResetIndRound) {
    btnResetIndRound.addEventListener('click', () => {
      if (confirm('Deseja liberar uma nova rodada de indicações para este cargo? Quem já indicou poderá indicar mais um nome.')) {
        socket.emit('reset_indications_round');
      }
    });
  }

  // Ações de aprovação direta no card de Indicação Manual
  const btnDirectApprove = document.getElementById('btn-sec-direct-approve');
  const btnDirectReject = document.getElementById('btn-sec-direct-reject');
  if (btnDirectApprove) {
    btnDirectApprove.addEventListener('click', () => {
      if (appState && appState.currentSuggestion) {
        socket.emit('approve_candidate_support', { suggestionId: appState.currentSuggestion.id });
        showToast('Indicação aceita com apoio! Próxima pessoa já pode indicar.', 'success');
        playChime('success');
      }
    });
  }
  if (btnDirectReject) {
    btnDirectReject.addEventListener('click', () => {
      if (appState && appState.currentSuggestion) {
        socket.emit('reject_candidate_support', { suggestionId: appState.currentSuggestion.id });
        showToast('Indicação sem apoio descartada. Próxima pessoa já pode indicar.', 'info');
      }
    });
  }

  const btnSecStart = document.getElementById('sec-btn-start-voting');
  if (btnSecStart) {
    btnSecStart.addEventListener('click', () => {
      socket.emit('start_voting');
    });
  }

  const btnSecClose = document.getElementById('sec-btn-close-voting');
  if (btnSecClose) {
    btnSecClose.addEventListener('click', () => {
      if (confirm('Deseja realmente encerrar a votação e apurar os resultados agora?')) {
        socket.emit('close_voting');
      }
    });
  }

  const btnConfirmElection = document.getElementById('btn-confirm-election');
  if (btnConfirmElection) {
    btnConfirmElection.addEventListener('click', () => {
      socket.emit('confirm_election');
      showToast('Cargo concluído e registrado na ata oficial!', 'success');
      playChime('success');
    });
  }

  const btnStartRound2 = document.getElementById('btn-start-round-2');
  if (btnStartRound2) {
    btnStartRound2.addEventListener('click', () => {
      socket.emit('start_round_2');
      showToast('Segundo turno iniciado com os candidatos elegíveis!', 'info');
    });
  }
}

// Modal de Alerta de Limite Excedido
function showLimitAlertModal(data) {
  blockedCandidatePending = data;
  const modal = document.getElementById('modal-candidate-limit-alert');
  document.getElementById('limit-alert-member-name').textContent = data.name;
  
  const list = document.getElementById('limit-alert-cargos-list');
  list.innerHTML = '';
  data.assignedCargos.forEach(c => {
    const li = document.createElement('li');
    li.innerHTML = `<strong>${c.cargoName}</strong> (${c.role})`;
    list.appendChild(li);
  });

  const overrideBox = document.getElementById('pastor-override-box');
  const chkOverride = document.getElementById('chk-pastor-bypass-limit');
  const btnForce = document.getElementById('btn-force-add-candidate');

  if (currentUser && currentUser.role === 'pastor') {
    overrideBox.style.display = 'block';
    chkOverride.checked = false;
    btnForce.style.display = 'none';

    chkOverride.onchange = () => {
      btnForce.style.display = chkOverride.checked ? 'block' : 'none';
    };

    btnForce.onclick = () => {
      socket.emit('add_candidate', { name: data.name, bypassLimit: true });
      modal.style.display = 'none';
      document.getElementById('sec-input-candidate-name').value = '';
      showToast(`Indicação extraordinária de ${data.name} realizada com autorização pastoral.`, 'warning');
    };
  } else {
    overrideBox.style.display = 'none';
  }

  modal.style.display = 'flex';
}

function renderSecretaryTab() {
  if (!appState) return;

  // Determina qual cargo está sendo visualizado pelo Secretário (padrão: o cargo atualmente em pauta no plenário)
  if (!secSelectedCargoId && appState.activeCargoId) {
    secSelectedCargoId = appState.activeCargoId;
  }
  const targetCargo = (secSelectedCargoId && appState.cargos.find(c => c.id === secSelectedCargoId)) 
    || appState.activeCargo 
    || (appState.cargos && appState.cargos[0]);

  const listContainer = document.getElementById('secretary-cargos-list');
  listContainer.innerHTML = '';

  // Agrupamento por Departamento Oficial (IASD)
  let lastCategory = '';
  appState.cargos.forEach(cargo => {
    if (cargo.category && cargo.category !== lastCategory) {
      lastCategory = cargo.category;
      const catHeader = document.createElement('div');
      catHeader.style.cssText = 'font-size: 0.72rem; font-weight: 900; color: #1e3a8a; background: #e0e7ff; padding: 6px 10px; border-radius: 4px; margin: 10px 0 4px 0; text-transform: uppercase; letter-spacing: 0.2px; border-left: 3px solid #1e3a8a;';
      catHeader.textContent = lastCategory;
      listContainer.appendChild(catHeader);
    }

    const item = document.createElement('button');
    const isSelected = targetCargo && (cargo.id === targetCargo.id);
    const isLiveActive = cargo.id === appState.activeCargoId;
    const isCompleted = cargo.status === 'completed';
    item.className = `cargo-item-btn ${isSelected ? 'active' : ''} ${isCompleted ? 'completed' : ''}`;

    let statusTagClass = 'tag-pending';
    let statusLabel = 'Pendente';
    if (isCompleted) {
      statusTagClass = 'tag-completed';
      statusLabel = 'Eleito';
    } else if (isLiveActive) {
      statusTagClass = 'tag-in_progress';
      statusLabel = 'Em Pauta';
    }

    item.innerHTML = `
      <span>${cargo.name}</span>
      <span class="cargo-status-tag ${statusTagClass}">${statusLabel}</span>
    `;

    item.addEventListener('click', () => {
      secSelectedCargoId = cargo.id;
      renderSecretaryTab();
    });

    listContainer.appendChild(item);
  });

  const activeBadge = document.getElementById('sec-active-badge');
  const activeTitle = document.getElementById('sec-active-title');
  const activeDesc = document.getElementById('sec-active-type-desc');
  const statusTag = document.getElementById('sec-status-tag');
  const anciaoBox = document.getElementById('sec-ancionato-config-box');
  const roundBox = document.getElementById('sec-round-indications-box');
  const manualBox = document.getElementById('sec-manual-box-container');
  const candidatesList = document.getElementById('sec-candidates-list');
  const notesArea = document.getElementById('sec-cargo-notes');
  const btnStart = document.getElementById('sec-btn-start-voting');
  const btnClose = document.getElementById('sec-btn-close-voting');
  const votersAuditBox = document.getElementById('sec-voters-list-tags');
  const directAlert = document.getElementById('sec-indication-direct-alert');
  const secQuickVote = document.getElementById('sec-quick-vote-card');

  if (!targetCargo) {
    if (activeTitle) activeTitle.textContent = 'Nenhum cargo selecionado';
    if (activeDesc) activeDesc.textContent = 'Selecione um cargo na lista ao lado.';
    if (statusTag) {
      statusTag.textContent = 'Pendente';
      statusTag.className = 'cargo-status-tag tag-pending';
    }
    return;
  }

  const isLiveInPlenary = (targetCargo.id === appState.activeCargoId);
  const isCompleted = (targetCargo.status === 'completed');

  if (activeTitle) activeTitle.textContent = targetCargo.name;
  if (activeDesc) activeDesc.textContent = getCargoTypeDescription(targetCargo.type);
  if (notesArea) notesArea.value = targetCargo.notes || '';

  // Remove qualquer container de ativação anterior
  const existingActivate = document.getElementById('sec-activate-cargo-container');
  if (existingActivate) existingActivate.remove();
  const existingCompleted = document.getElementById('sec-completed-cargo-banner');
  if (existingCompleted) existingCompleted.remove();

  // CENÁRIO 1: Cargo Visualizado NÃO é o que está ativo no plenário
  if (!isLiveInPlenary) {
    if (isCompleted) {
      if (activeBadge) activeBadge.textContent = 'CARGO JÁ ELEITO (CONCLUÍDO)';
      if (statusTag) {
        statusTag.textContent = 'Eleito';
        statusTag.className = 'cargo-status-tag tag-completed';
      }
      if (roundBox) roundBox.style.display = 'none';
      if (manualBox) manualBox.style.display = 'none';
      if (anciaoBox) anciaoBox.style.display = 'none';
      if (btnStart) btnStart.style.display = 'none';
      if (btnClose) btnClose.style.display = 'none';
      if (secQuickVote) secQuickVote.style.display = 'none';

      const hist = appState.history && appState.history[targetCargo.id];
      const completedBanner = document.createElement('div');
      completedBanner.id = 'sec-completed-cargo-banner';
      completedBanner.style.cssText = 'background: #f0fdf4; border: 2px solid #86efac; border-radius: var(--radius-md); padding: 18px; margin-bottom: 20px;';
      completedBanner.innerHTML = `
        <h4 style="color: #166534; font-size: 1.1rem; font-weight: 800; margin-bottom: 6px;">✅ Cargo Eleito e Registrado na Ata Oficial</h4>
        <p style="font-size: 0.9rem; color: #15803d; margin-bottom: 12px;">Este cargo já passou pela apuração e teve seus líderes confirmados.</p>
        <button type="button" class="btn-secondary" id="btn-sec-reopen-cargo" style="font-size: 0.85rem; padding: 6px 14px;">🔄 Reabrir Cargo para Nova Votação (Se necessário)</button>
      `;
      manualBox.parentNode.insertBefore(completedBanner, manualBox);

      const btnReopen = document.getElementById('btn-sec-reopen-cargo');
      if (btnReopen) {
        btnReopen.onclick = () => {
          if (confirm(`Deseja realmente reabrir a votação para "${targetCargo.name}"?`)) {
            socket.emit('select_cargo', { cargoId: targetCargo.id });
          }
        };
      }
    } else {
      // Cargo Pendente aguardando sua vez
      if (activeBadge) activeBadge.textContent = 'CARGO EM ESPERA (PENDENTE)';
      if (statusTag) {
        statusTag.textContent = 'Pendente';
        statusTag.className = 'cargo-status-tag tag-pending';
      }
      if (roundBox) roundBox.style.display = 'none';
      if (manualBox) manualBox.style.display = 'none';
      if (anciaoBox) anciaoBox.style.display = 'none';
      if (btnStart) btnStart.style.display = 'none';
      if (btnClose) btnClose.style.display = 'none';
      if (secQuickVote) secQuickVote.style.display = 'none';

      const isUserPastor = currentUser && currentUser.role === 'pastor';
      const activateBanner = document.createElement('div');
      activateBanner.id = 'sec-activate-cargo-container';
      activateBanner.style.cssText = isUserPastor 
        ? 'background: #eff6ff; border: 2.5px solid #3b82f6; border-radius: var(--radius-md); padding: 22px; margin-bottom: 20px; text-align: center; box-shadow: 0 4px 15px rgba(59, 130, 246, 0.12);'
        : 'background: #fffbeb; border: 2px solid #f59e0b; border-radius: var(--radius-md); padding: 20px; margin-bottom: 20px; text-align: center;';
      
      if (isUserPastor) {
        activateBanner.innerHTML = `
          <div style="font-size: 38px; margin-bottom: 8px;">📋</div>
          <h3 style="font-size: 1.25rem; color: #1e40af; font-weight: 900; margin-bottom: 6px;">
            Abrir "${targetCargo.name}" em Pauta no Plenário?
          </h3>
          <p style="font-size: 0.95rem; color: #1e3a8a; margin-bottom: 18px; max-width: 500px; margin-left: auto; margin-right: auto;">
            Ao clicar abaixo, este cargo será definido como o <strong>único em pauta</strong> no plenário, liberando a fase de indicações para os membros e atualizando o Telão ao vivo.
          </p>
          <button type="button" class="btn-primary" id="btn-sec-activate-cargo" style="background: #2563eb; font-size: 1.05rem; padding: 14px 28px; font-weight: 800; border-radius: 8px; cursor: pointer; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);">
            ▶️ Colocar "${targetCargo.name}" em Pauta no Plenário
          </button>
        `;
      } else {
        activateBanner.innerHTML = `
          <div style="font-size: 36px; margin-bottom: 6px;">⏳</div>
          <h3 style="font-size: 1.18rem; color: #92400e; font-weight: 900; margin-bottom: 6px;">
            "${targetCargo.name}" aguardando abertura pelo Pastor
          </h3>
          <p style="font-size: 0.9rem; color: #78350f; margin-bottom: 10px; max-width: 500px; margin-left: auto; margin-right: auto;">
            Conforme o regimento, o <strong>Pastor (Presidente)</strong> decide e aciona no painel qual cargo entra em pauta para indicação e votação.
          </p>
          <div style="font-size: 0.82rem; color: #b45309; font-weight: 700;">
            🔒 Apenas o login do Pastor tem o botão de colocar este cargo em pauta no plenário.
          </div>
        `;
      }
      manualBox.parentNode.insertBefore(activateBanner, manualBox);

      const btnActivate = document.getElementById('btn-sec-activate-cargo');
      if (btnActivate) {
        btnActivate.onclick = () => {
          if (appState.sessionStatus === 'VOTING') {
            if (!confirm('Há uma votação em andamento no momento. Deseja mudar de cargo?')) return;
          }
          socket.emit('select_cargo', { cargoId: targetCargo.id });
        };
      }
    }
    return;
  }

  // CENÁRIO 2: Cargo Visualizado É O CARGO EM PAUTA NO PLENÁRIO
  if (activeBadge) activeBadge.textContent = '🟡 CARGO ATUALMENTE EM PAUTA NO PLENÁRIO';
  if (roundBox) roundBox.style.display = 'flex';
  if (manualBox) manualBox.style.display = 'block';

  if (targetCargo.type === 'ancionato') {
    if (anciaoBox) {
      anciaoBox.style.display = 'block';
      const inputAnciaos = document.getElementById('sec-input-anciaos-count');
      if (inputAnciaos) inputAnciaos.value = appState.targetAnciaosCount || 3;
    }
  } else {
    if (anciaoBox) anciaoBox.style.display = 'none';
  }

  // Contador de indicações da rodada
  const indCountEl = document.getElementById('sec-indications-count');
  const totCountEl = document.getElementById('sec-total-members-count');
  if (indCountEl) indCountEl.textContent = appState.indicationsCountForCurrentCargo || 0;
  if (totCountEl) totCountEl.textContent = appState.totalVoters || 0;

  // Alerta de indicação ativa recebida do plenário com votação de apoio
  const directCandName = document.getElementById('sec-direct-cand-name');
  const directSugAuthor = document.getElementById('sec-direct-sug-author');
  const secSimCount = document.getElementById('sec-direct-sim-count');
  const secNaoCount = document.getElementById('sec-direct-nao-count');
  const secTotVotes = document.getElementById('sec-direct-total-votes');
  const secEligible = document.getElementById('sec-direct-eligible');
  const secMyVoteTag = document.getElementById('sec-my-support-vote-tag');

  if (appState.currentSuggestion && appState.sessionStatus === 'INDICATIONS') {
    if (directAlert) {
      directAlert.style.display = 'block';
      if (directCandName) directCandName.textContent = `👤 ${appState.currentSuggestion.candidateName}`;
      if (directSugAuthor) directSugAuthor.innerHTML = `Sugerido por: <strong>${appState.currentSuggestion.suggestedByName}</strong> às ${appState.currentSuggestion.timestamp} • <em>Pastor perguntando apoio ao plenário...</em>`;

      // Exibe Nota da Pesquisa Prévia do indicado no painel do Secretário
      const secDirectSurvey = document.getElementById('sec-direct-survey-notice');
      if (secDirectSurvey) {
        if (appState.currentSuggestion.survey) {
          const s = appState.currentSuggestion.survey;
          let prefLabel = '🤝 Disponível para Líder ou Equipe';
          if (s.preferenceType === 'lider') prefLabel = '👑 Desejo de ser Líder';
          else if (s.preferenceType === 'equipe') prefLabel = '👥 Desejo de fazer parte da Equipe';
          secDirectSurvey.style.display = 'block';
          secDirectSurvey.innerHTML = `
            <div><strong>📋 Pesquisa Prévia de Identificação:</strong> <span style="font-weight: 700; color: #1e3a8a;">${prefLabel}</span></div>
            ${s.preferredRoles ? `<div style="font-size: 0.82rem; margin-top: 2px;">📌 <strong>Identificação:</strong> ${s.preferredRoles}</div>` : ''}
            ${s.notes ? `<div style="font-size: 0.78rem; color: #475569; font-style: italic; margin-top: 2px;">💬 ${s.notes}</div>` : ''}
            <div style="font-size: 0.74rem; color: #92400e; margin-top: 4px;"><em>(Nota consultiva: a pessoa necessita do apoio do plenário para prosseguir para a votação).</em></div>
          `;
        } else {
          secDirectSurvey.style.display = 'none';
        }
      }

      const sup = appState.supportSummary;
      if (secSimCount) secSimCount.textContent = sup ? sup.simCount : 0;
      if (secNaoCount) secNaoCount.textContent = sup ? sup.naoCount : 0;
      if (secTotVotes) secTotVotes.textContent = sup ? sup.totalVotes : 0;
      if (secEligible) secEligible.textContent = sup ? sup.eligibleCount : 0;

      const btnSecSupYes = document.getElementById('btn-sec-support-sim');
      const btnSecSupNo = document.getElementById('btn-sec-support-no');

      if (sup && sup.hasUserVotedSupport) {
        if (btnSecSupYes) { btnSecSupYes.disabled = true; btnSecSupYes.style.opacity = sup.userSupportVote === 'sim' ? '1' : '0.35'; btnSecSupYes.style.cursor = 'not-allowed'; }
        if (btnSecSupNo) { btnSecSupNo.disabled = true; btnSecSupNo.style.opacity = sup.userSupportVote === 'nao' ? '1' : '0.35'; btnSecSupNo.style.cursor = 'not-allowed'; }
        if (secMyVoteTag) {
          secMyVoteTag.style.display = 'inline';
          secMyVoteTag.innerHTML = `✓ Seu voto: <strong>${sup.userSupportVote === 'sim' ? '👍 Eu Apoio' : '👎 Não Apoio'}</strong> <span style="font-size: 0.75rem; color: #4b5563;">(Definitivo)</span>`;
          secMyVoteTag.style.color = sup.userSupportVote === 'sim' ? '#047857' : '#991b1b';
        }
      } else {
        if (btnSecSupYes) { btnSecSupYes.disabled = false; btnSecSupYes.style.opacity = '1'; btnSecSupYes.style.cursor = 'pointer'; }
        if (btnSecSupNo) { btnSecSupNo.disabled = false; btnSecSupNo.style.opacity = '1'; btnSecSupNo.style.cursor = 'pointer'; }
        if (secMyVoteTag) secMyVoteTag.style.display = 'none';
      }

      if (sup && sup.allSupportVoted) {
        if (directSugAuthor) {
          directSugAuthor.innerHTML = sup.supportApproved 
            ? `🎉 <strong style="color: #047857; font-size: 0.95rem;">100% DOS MEMBROS VOTARAM! APOIO CONFIRMADO (${sup.simCount} a favor vs ${sup.naoCount} contra).</strong> Pronto para aceitar.`
            : `⚠️ <strong style="color: #b91c1c; font-size: 0.95rem;">100% DOS MEMBROS VOTARAM! NÃO OBTEVE APOIO (${sup.naoCount} contra vs ${sup.simCount} a favor).</strong> Recomenda-se descartar.`;
        }
      }
    }
  } else {
    if (directAlert) directAlert.style.display = 'none';
  }

  // Voto Secreto do Secretário durante a votação oficial aberta
  const secQuickCandidates = document.getElementById('sec-quick-vote-candidates');
  const secQuickStatus = document.getElementById('sec-quick-vote-status');
  if (secQuickVote) {
    if (appState.sessionStatus === 'VOTING') {
      secQuickVote.style.display = 'block';
      if (appState.hasUserVoted) {
        if (secQuickStatus) {
          secQuickStatus.innerHTML = '<strong>✅ Seu voto foi computado com sucesso!</strong> (Voto secreto sigiloso)';
          secQuickStatus.style.color = '#047857';
        }
        if (secQuickCandidates) {
          secQuickCandidates.innerHTML = '<span style="font-size: 0.85rem; color: #047857; font-weight: 700;">Aguarde o encerramento da votação para a apuração oficial.</span>';
        }
      } else {
        if (secQuickStatus) {
          secQuickStatus.innerHTML = 'Clique no candidato abaixo para registrar seu voto secreto como membro da comissão:';
          secQuickStatus.style.color = '#065f46';
        }
        if (secQuickCandidates) {
          secQuickCandidates.innerHTML = '';
          appState.candidates.forEach(cand => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-primary';
            btn.style.cssText = 'background: #059669; font-size: 0.85rem; padding: 10px 14px; font-weight: 700; border-radius: 6px; cursor: pointer; text-align: left;';
            btn.innerHTML = `🗳️ Votar em <strong>${cand.name}</strong>`;
            btn.addEventListener('click', () => promptVoteConfirmation(cand));
            secQuickCandidates.appendChild(btn);
          });
        }
      }
    } else {
      secQuickVote.style.display = 'none';
    }
  }

  // Lista de Candidatos Oficiais Aprovados
  if (candidatesList) {
    candidatesList.innerHTML = '';
    if (appState.candidates.length === 0) {
      candidatesList.innerHTML = '<span style="color: var(--text-muted); font-size: 0.85rem;">Nenhum nome com apoio aprovado ainda.</span>';
    } else {
      appState.candidates.forEach(cand => {
        const tag = document.createElement('div');
        tag.style.cssText = 'background: #e2e8f0; padding: 6px 12px; border-radius: 20px; font-size: 0.85rem; display: flex; align-items: center; gap: 8px; font-weight: 600;';
        
        let badgeInfo = '';
        if (cand.cargosAlready && cand.cargosAlready.length === 1) {
          badgeInfo = `<span style="background: #fef3c7; color: #92400e; font-size: 0.7rem; padding: 2px 6px; border-radius: 10px;">(2º Cargo)</span>`;
        }

        tag.innerHTML = `
          <span>👤 ${cand.name} ${badgeInfo}</span>
          ${appState.sessionStatus !== 'VOTING' ? `<button style="background: none; border: none; cursor: pointer; color: var(--danger); font-weight: bold; font-size: 14px;" title="Remover da votação">✕</button>` : ''}
        `;

        if (appState.sessionStatus !== 'VOTING') {
          const btnRemove = tag.querySelector('button');
          if (btnRemove) {
            btnRemove.addEventListener('click', () => {
              socket.emit('remove_candidate', { candidateId: cand.id });
            });
          }
        }
        candidatesList.appendChild(tag);
      });
    }
  }

  // Status e botões de Iniciar / Encerrar Votação
  if (appState.sessionStatus === 'VOTING') {
    if (statusTag) {
      statusTag.textContent = appState.allVoted ? '100% Votaram (Pronto para Apurar)' : 'Votação em Andamento';
      statusTag.className = 'cargo-status-tag tag-in_progress';
    }
    if (btnStart) btnStart.style.display = 'none';
    if (btnClose) {
      btnClose.style.display = 'block';
      if (appState.allVoted) {
        btnClose.style.background = '#059669';
        btnClose.innerHTML = `⏹️ Todos Votaram (100%) - Encerrar e Apurar Agora`;
      } else {
        btnClose.style.background = 'var(--danger)';
        btnClose.innerHTML = `⏹️ Encerrar e Apurar Votos (${appState.votedCount}/${appState.totalVoters})`;
      }
    }
  } else {
    if (statusTag) {
      statusTag.textContent = targetCargo.status === 'completed' ? 'Concluído' : 'Indicações';
      statusTag.className = targetCargo.status === 'completed' ? 'cargo-status-tag tag-completed' : 'cargo-status-tag tag-pending';
    }
    if (btnStart) btnStart.style.display = 'block';
    if (btnClose) btnClose.style.display = 'none';
  }

  // Anotações e Botão de Não Aceite do Cargo
  const textareaNotes = document.getElementById('sec-cargo-notes');
  if (textareaNotes && document.activeElement !== textareaNotes) {
    textareaNotes.value = targetCargo.notes || '';
  }

  const btnDeclineCall = document.getElementById('btn-sec-decline-call');
  if (btnDeclineCall) {
    if (targetCargo.status === 'completed') {
      btnDeclineCall.style.display = 'inline-block';
      btnDeclineCall.onclick = () => {
        const declineNotes = prompt(`O membro eleito para "${targetCargo.name}" NÃO aceitou o chamado?\n\nDigite a observação da ata (ex: Irmão não aceitou por motivos pessoais/viagem):`, 'Irmão não aceitou o chamado. Cargo devolvido para nova deliberação.');
        if (declineNotes !== null) {
          socket.emit('decline_cargo_call', { cargoId: targetCargo.id, declineNotes });
          showToast(`Cargo "${targetCargo.name}" devolvido para votação com os nomes indicados preservados!`, 'info');
        }
      };
    } else {
      btnDeclineCall.style.display = 'none';
    }
  }

  // Auditoria de votantes em tempo real
  if (votersAuditBox) {
    votersAuditBox.innerHTML = '';
    if (appState.votersWhoVoted && appState.votersWhoVoted.length > 0) {
      appState.votersWhoVoted.forEach(voterUsername => {
        const tag = document.createElement('span');
        tag.style.cssText = 'background: #dcfce7; color: #166534; padding: 3px 8px; border-radius: 12px; font-size: 0.75rem; font-weight: 700;';
        tag.textContent = `✓ ${voterUsername}`;
        votersAuditBox.appendChild(tag);
      });
    } else {
      votersAuditBox.innerHTML = '<span style="color: var(--text-muted); font-size: 0.8rem;">Nenhum voto computado nesta rodada até o momento.</span>';
    }
  }
}

// 11. Ata Oficial & Relatório de Eleitos (Padrão Oficial IASD)
function renderAtaDocument() {
  if (!appState) return;

  const ataCfg = appState.ataConfig || {};
  const churchName = appState.churchName || 'IASD Vila Edna (Associação Paulista Sudeste)';
  const meetingDateFormatted = formatDate(appState.meetingDate);
  const startTime = (appState.meetingTime || '10:30').replace(':', 'H');
  const endTime = (appState.meetingEndTime || ataCfg.meetingEndTime || '12:02').replace(':', 'H');
  const pastorName = (ataCfg.pastorNome || 'DIEGO GASPAR BISPO').toUpperCase();
  const secName = (ataCfg.secretarioNome || 'RODRIGO FERREIRA COSTA').toUpperCase();
  const votoNum = ataCfg.votoNumero || '2025-075';
  const anoExercicio = ataCfg.anoExercicio || '2026';
  const prayerName = (ataCfg.oracaoFinalPor || 'PASTOR DIEGO GASPAR BISPO').toUpperCase();

  // Cabeçalho do Documento
  const elChurch = document.getElementById('ata-doc-church-name');
  if (elChurch) elChurch.textContent = churchName;
  const elDate = document.getElementById('ata-doc-date');
  if (elDate) elDate.textContent = meetingDateFormatted;
  const elStartTime = document.getElementById('ata-doc-start-time');
  if (elStartTime) elStartTime.textContent = startTime;
  const elEndTime = document.getElementById('ata-doc-end-time');
  if (elEndTime) elEndTime.textContent = endTime;

  const elPastorHeader = document.getElementById('ata-doc-pastor-header');
  if (elPastorHeader) elPastorHeader.textContent = pastorName;
  const elVotoNum = document.getElementById('ata-doc-voto-num');
  if (elVotoNum) elVotoNum.textContent = votoNum;
  const elAno = document.getElementById('ata-doc-ano');
  if (elAno) elAno.textContent = anoExercicio;

  const elPrayer1 = document.getElementById('ata-doc-prayer-name');
  if (elPrayer1) elPrayer1.textContent = prayerName;
  const elPrayer2 = document.getElementById('ata-doc-prayer-name-2');
  if (elPrayer2) elPrayer2.textContent = prayerName;

  const elSigPastor = document.getElementById('ata-sig-pastor-name');
  if (elSigPastor) elSigPastor.textContent = pastorName;
  const elSigSec = document.getElementById('ata-sig-sec-name');
  if (elSigSec) elSigSec.textContent = secName;

  // Preencher formulário de configuração se não estiver em foco
  const inputVoto = document.getElementById('cfg-ata-voto-num');
  const inputAno = document.getElementById('cfg-ata-ano');
  const inputEndTime = document.getElementById('cfg-ata-end-time');
  const inputPrayer = document.getElementById('cfg-ata-prayer');
  const inputPastor = document.getElementById('cfg-ata-pastor-name');
  const inputSec = document.getElementById('cfg-ata-sec-name');

  if (inputVoto && document.activeElement !== inputVoto) inputVoto.value = votoNum;
  if (inputAno && document.activeElement !== inputAno) inputAno.value = anoExercicio;
  if (inputEndTime && document.activeElement !== inputEndTime) inputEndTime.value = endTime;
  if (inputPrayer && document.activeElement !== inputPrayer) inputPrayer.value = ataCfg.oracaoFinalPor || 'PASTOR DIEGO GASPAR BISPO';
  if (inputPastor && document.activeElement !== inputPastor) inputPastor.value = ataCfg.pastorNome || 'DIEGO GASPAR BISPO';
  if (inputSec && document.activeElement !== inputSec) inputSec.value = ataCfg.secretarioNome || 'RODRIGO FERREIRA COSTA';

  // Membros da Comissão Presentes (com pastor e secretário identificados)
  const elCommission = document.getElementById('ata-doc-commission-members');
  if (elCommission) {
    if (appState.commissionMembers && appState.commissionMembers.length > 0) {
      elCommission.textContent = appState.commissionMembers.map(m => m.title).join(' • ');
    } else if (appState.usersList) {
      elCommission.textContent = appState.usersList.map(u => {
        if (u.role === 'pastor') return `${u.name} (Presidente)`;
        if (u.role === 'secretario') return `${u.name} (Secretário)`;
        return u.name;
      }).join(' • ');
    }
  }

  // Lista Oficial em Texto Padrão (Idêntico ao DOCX enviado)
  const textListDiv = document.getElementById('ata-official-text-list');
  if (textListDiv) {
    textListDiv.innerHTML = '';
    appState.cargos.forEach(cargo => {
      const hist = appState.history ? appState.history[cargo.id] : null;
      const p = document.createElement('p');
      p.style.margin = '4px 0';
      p.style.lineHeight = '1.7';
      p.style.color = '#000000';

      let names = '<span style="color: #000000; font-style: italic;">_______________________ (Pendente)</span>';
      if (hist && hist.elected) {
        if (cargo.type === 'ancionato') {
          names = Array.isArray(hist.elected) 
            ? hist.elected.map(a => `<strong style="color: #000000;">${a.name.toUpperCase()}</strong>`).join(', ') 
            : `<strong style="color: #000000;">${hist.elected.name.toUpperCase()}</strong>`;
        } else if (hist.team && hist.team.length > 0) {
          names = `<strong style="color: #000000;">${hist.elected.name.toUpperCase()}</strong> (Associados: ${hist.team.map(t => t.name.toUpperCase()).join(', ')})`;
        } else {
          names = `<strong style="color: #000000;">${hist.elected.name.toUpperCase()}</strong>`;
        }
      }

      // Nome limpo do cargo
      const cleanCargoName = cargo.name.replace(/^[0-9]+\.\s*/, '');
      p.innerHTML = `<span style="font-weight: 700; color: #000000;">${cleanCargoName}:</span> ${names}`;
      textListDiv.appendChild(p);
    });
  }
}

// 12. Gestão de Usuários
function renderUsersTable() {
  if (!appState || !appState.usersList) return;

  const tbody = document.getElementById('users-table-body');
  tbody.innerHTML = '';

  appState.usersList.forEach(u => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="font-weight: 600;">${u.name}</td>
      <td><code>${u.username}</code></td>
      <td><span class="user-role-tag role-${u.role}">${u.role.toUpperCase()}</span></td>
      <td>
        <button class="btn-secondary" style="font-size: 0.75rem; padding: 4px 8px;" onclick="promptResetPassword('${u.username}')">Alterar Senha</button>
        ${currentUser && currentUser.role === 'pastor' && u.username !== 'pastor' ? `
          <button class="btn-danger" style="font-size: 0.75rem; padding: 4px 8px; margin-left: 6px;" onclick="promptDeleteUser('${u.username}')">Excluir</button>
        ` : ''}
      </td>
    `;
    tbody.appendChild(tr);
  });
}

window.promptResetPassword = function(username) {
  const newPass = prompt(`Digite a nova senha para o usuário "${username}":`);
  if (newPass && newPass.trim()) {
    socket.emit('update_user_password', { username, newPassword: newPass.trim() });
  }
};

window.promptDeleteUser = function(username) {
  if (confirm(`Deseja realmente remover o usuário "${username}" da comissão?`)) {
    socket.emit('delete_user', { username });
  }
};

// 13. Configurações Administrativas do Pastor & Portaria Pastoral
function renderPastorTab() {
  if (!appState) return;

  // Atualizar Portaria Pastoral (Card de Controle de Acesso)
  const gateBox = document.getElementById('pastor-session-gate-box');
  const gateBadge = document.getElementById('pastor-gate-badge');
  const gateTitle = document.getElementById('pastor-gate-title');
  const gateDesc = document.getElementById('pastor-gate-desc');
  const gateBtn = document.getElementById('btn-toggle-session-gate');

  if (gateBox && gateBadge && gateTitle && gateDesc && gateBtn) {
    if (appState.isSessionOpen) {
      gateBox.style.borderColor = '#059669';
      gateBox.style.background = '#f0fdf4';
      gateBox.style.boxShadow = '0 4px 12px rgba(5, 150, 105, 0.15)';
      gateBadge.style.background = '#059669';
      gateBadge.textContent = '🟢 SESSÃO ABERTA - ENTRADA LIBERADA';
      gateTitle.style.color = '#166534';
      gateTitle.textContent = 'Portaria da Comissão Aberta';
      gateDesc.style.color = '#14532d';
      gateDesc.textContent = 'A entrada está liberada para todos os membros da comissão de nomeações. Eles podem entrar e votar.';
      gateBtn.style.background = '#dc2626';
      gateBtn.textContent = '🔴 Bloquear Entrada de Novos Logins';
    } else {
      gateBox.style.borderColor = '#dc2626';
      gateBox.style.background = '#fef2f2';
      gateBox.style.boxShadow = '0 4px 12px rgba(220, 38, 38, 0.1)';
      gateBadge.style.background = '#dc2626';
      gateBadge.textContent = '🔴 SESSÃO FECHADA - LOGIN DOS MEMBROS BLOQUEADO';
      gateTitle.style.color = '#991b1b';
      gateTitle.textContent = 'Portaria da Comissão Fechada';
      gateDesc.style.color = '#7f1d1d';
      gateDesc.textContent = 'O Pastor ainda não liberou a entrada. Apenas o Pastor e o Secretário podem acessar no momento. Clique no botão ao lado para liberar.';
      gateBtn.style.background = '#059669';
      gateBtn.textContent = '🟢 Liberar Entrada dos Membros';
    }
  }

  // Preencher formulário se os inputs não estiverem em edição ativa
  const inputChurch = document.getElementById('cfg-church-name');
  const inputDate = document.getElementById('cfg-meeting-date');
  const inputTime = document.getElementById('cfg-meeting-time');

  if (inputChurch && document.activeElement !== inputChurch && appState.churchName) {
    inputChurch.value = appState.churchName;
  }
  if (inputDate && document.activeElement !== inputDate && appState.meetingDate) {
    inputDate.value = appState.meetingDate;
  }
  if (inputTime && document.activeElement !== inputTime && appState.meetingTime) {
    inputTime.value = appState.meetingTime;
  }
}

function setupPastorControls() {
  const formInfo = document.getElementById('form-meeting-info');
  if (formInfo) {
    formInfo.addEventListener('submit', (e) => {
      e.preventDefault();
      const churchName = document.getElementById('cfg-church-name').value.trim();
      const meetingDate = document.getElementById('cfg-meeting-date').value;
      const inputTime = document.getElementById('cfg-meeting-time');
      const meetingTime = inputTime ? inputTime.value : '19:30';
      socket.emit('update_meeting_info', { churchName, meetingDate, meetingTime });
      showToast('Dados da reunião atualizados com sucesso.', 'success');
    });
  }

  const btnToggleGate = document.getElementById('btn-toggle-session-gate');
  if (btnToggleGate) {
    btnToggleGate.addEventListener('click', () => {
      const nextOpen = !(appState && appState.isSessionOpen);
      socket.emit('toggle_session_open', { isOpen: nextOpen });
      if (nextOpen) {
        showToast('🟢 Portaria aberta! Entrada liberada para os membros.', 'success');
        playChime('success');
      } else {
        showToast('🔴 Portaria fechada. Novos acessos bloqueados.', 'warning');
      }
    });
  }

  const btnResetMeeting = document.getElementById('btn-reset-entire-meeting');
  if (btnResetMeeting) {
    btnResetMeeting.addEventListener('click', () => {
      const confirmation = prompt('ATENÇÃO: Isso apagará todos os votos e resultados desta comissão. Digite "REINICIAR" para confirmar:');
      if (confirmation === 'REINICIAR') {
        socket.emit('reset_meeting');
        showToast('A comissão de nomeações foi reiniciada do zero.', 'info');
      }
    });
  }

  document.getElementById('btn-pastor-tie-break-trigger').addEventListener('click', () => {
    const res = appState.lastResult;
    if (!res || !res.candidatesForRound2) return;

    const list = document.getElementById('pastor-tie-break-candidates-list');
    list.innerHTML = '';

    res.candidatesForRound2.forEach(cand => {
      const btn = document.createElement('button');
      btn.className = 'btn-gold';
      btn.style.padding = '12px';
      btn.textContent = `Eleger: ${cand.name}`;
      btn.addEventListener('click', () => {
        socket.emit('pastor_tie_break', { candidateId: cand.id });
        document.getElementById('modal-pastor-tie-break').style.display = 'none';
        showToast(`Desempate pastoral realizado em favor de ${cand.name}.`, 'success');
      });
      list.appendChild(btn);
    });

    document.getElementById('modal-pastor-tie-break').style.display = 'flex';
  });

  document.getElementById('modal-pastor-cancel').addEventListener('click', () => {
    document.getElementById('modal-pastor-tie-break').style.display = 'none';
  });
}

// 13.1. Troca de Senha Pessoal e Confidencial (Sigilo do Voto)
function openChangePasswordModal(isFirstLogin = false) {
  const modal = document.getElementById('modal-change-password');
  if (!modal) return;
  const intro = document.getElementById('modal-pwd-intro-text');
  const closeBtn = document.getElementById('modal-pwd-close');
  const cancelBtn = document.getElementById('modal-pwd-cancel');
  const currentPassInput = document.getElementById('pwd-current');
  const newPassInput = document.getElementById('pwd-new');
  const confirmPassInput = document.getElementById('pwd-confirm');

  if (isFirstLogin) {
    if (intro) intro.innerHTML = '<strong>🔒 Primeiro Acesso Obrigatório:</strong> Por segurança e sigilo absoluto do seu voto, defina uma nova senha particular que somente você saiba.';
    if (closeBtn) closeBtn.style.display = 'none';
    if (cancelBtn) cancelBtn.style.display = 'none';
    if (currentPassInput) currentPassInput.value = '123';
  } else {
    if (intro) intro.textContent = 'Para garantir o sigilo absoluto do seu voto, defina uma senha particular que somente você conheça.';
    if (closeBtn) closeBtn.style.display = 'inline-block';
    if (cancelBtn) cancelBtn.style.display = 'inline-block';
    if (currentPassInput) currentPassInput.value = '';
  }
  if (newPassInput) newPassInput.value = '';
  if (confirmPassInput) confirmPassInput.value = '';

  modal.style.display = 'flex';
  if (newPassInput) newPassInput.focus();
}

function setupPasswordChangeModal() {
  const modal = document.getElementById('modal-change-password');
  const btnHeader = document.getElementById('btn-header-change-password');
  const closeBtn = document.getElementById('modal-pwd-close');
  const cancelBtn = document.getElementById('modal-pwd-cancel');
  const form = document.getElementById('form-change-password');

  if (btnHeader) {
    btnHeader.addEventListener('click', () => {
      openChangePasswordModal(false);
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      if (modal) modal.style.display = 'none';
    });
  }

  if (cancelBtn) {
    cancelBtn.addEventListener('click', () => {
      if (modal) modal.style.display = 'none';
    });
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const currentPassword = document.getElementById('pwd-current').value;
      const newPassword = document.getElementById('pwd-new').value;
      const confirmPassword = document.getElementById('pwd-confirm').value;

      if (!newPassword || newPassword.length < 3) {
        showToast('A nova senha deve ter no mínimo 3 caracteres.', 'error');
        return;
      }
      if (newPassword !== confirmPassword) {
        showToast('A confirmação da nova senha não confere.', 'error');
        return;
      }

      socket.emit('change_my_password', { currentPassword, newPassword }, (res) => {
        if (res && res.success) {
          sessionStorage.setItem('iasd_comissao_pass', newPassword);
          if (modal) modal.style.display = 'none';
          showToast('Senha alterada com sucesso! Seu voto permanece totalmente secreto.', 'success');
          playChime('success');
        } else {
          showToast((res && res.message) || 'Erro ao alterar senha.', 'error');
        }
      });
    });
  }
}

// 14. Modais Gerais (Adicionar Membro da Igreja, Novo Votante, Cargo Customizado)
function setupModals() {
  // Modal de Adicionar Novo Membro à Lista Oficial da Igreja
  const modalAddChurchMember = document.getElementById('modal-add-church-member');
  const btnOpenAddChurchMember = document.getElementById('btn-open-modal-add-church-member');
  const btnCancelChurchMember = document.getElementById('modal-church-member-cancel');
  const formAddChurchMember = document.getElementById('form-add-church-member');
  const inputNewChurchMember = document.getElementById('input-new-church-member-name');

  if (btnOpenAddChurchMember) {
    btnOpenAddChurchMember.addEventListener('click', () => {
      modalAddChurchMember.style.display = 'flex';
      inputNewChurchMember.focus();
    });
  }

  if (btnCancelChurchMember) {
    btnCancelChurchMember.addEventListener('click', () => {
      modalAddChurchMember.style.display = 'none';
      formAddChurchMember.reset();
    });
  }

  if (formAddChurchMember) {
    formAddChurchMember.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = inputNewChurchMember.value.trim();
      if (!name) return;

      socket.emit('add_church_member', { name });
      modalAddChurchMember.style.display = 'none';
      formAddChurchMember.reset();
    });
  }

  document.getElementById('modal-limit-btn-cancel').addEventListener('click', () => {
    document.getElementById('modal-candidate-limit-alert').style.display = 'none';
  });

  const modalUser = document.getElementById('modal-add-user');
  document.getElementById('btn-modal-add-user').addEventListener('click', () => {
    modalUser.style.display = 'flex';
  });
  document.getElementById('modal-user-cancel').addEventListener('click', () => {
    modalUser.style.display = 'none';
  });
  document.getElementById('form-create-user').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('new-user-fullname').value.trim();
    const username = document.getElementById('new-user-login').value.trim();
    const password = document.getElementById('new-user-password').value.trim();
    const role = document.getElementById('new-user-role').value;

    socket.emit('create_user', { name, username, password, role });
    modalUser.style.display = 'none';
    document.getElementById('form-create-user').reset();
    showToast('Novo membro adicionado com sucesso.', 'success');
  });

  const modalCargo = document.getElementById('modal-custom-cargo');
  document.getElementById('btn-open-custom-cargo-modal').addEventListener('click', () => {
    modalCargo.style.display = 'flex';
  });
  document.getElementById('modal-cargo-cancel').addEventListener('click', () => {
    modalCargo.style.display = 'none';
  });
  document.getElementById('form-add-custom-cargo').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('custom-cargo-name').value.trim();
    const type = document.getElementById('custom-cargo-type').value;

    socket.emit('add_custom_cargo', { name, type });
    modalCargo.style.display = 'none';
    document.getElementById('form-add-custom-cargo').reset();
    showToast('Novo cargo adicionado à pauta!', 'success');
  });

  // Modal de Pesquisa de Dons e Ministérios (Notas do Secretário)
  const modalSurvey = document.getElementById('modal-member-survey');
  const btnCloseSurvey = document.getElementById('modal-survey-close');
  const btnCancelSurvey = document.getElementById('modal-survey-btn-cancel');
  const btnClearSurvey = document.getElementById('modal-survey-btn-clear');
  const formSurvey = document.getElementById('form-member-survey');

  window.openMemberSurveyModal = function(memberName) {
    if (!appState || !appState.churchMembersStatus) return;
    const memberObj = appState.churchMembersStatus.find(m => m.name.toLowerCase() === memberName.toLowerCase());
    if (!modalSurvey) return;

    document.getElementById('survey-modal-member-name').textContent = memberName;
    document.getElementById('survey-member-name').value = memberName;

    const survey = memberObj ? memberObj.survey : null;
    const pref = (survey && survey.preferenceType) || '';

    // Seleciona radio correspondente
    const radios = document.querySelectorAll('input[name="survey-preference-type"]');
    radios.forEach(r => {
      r.checked = (r.value === pref);
    });

    document.getElementById('survey-preferred-roles').value = (survey && survey.preferredRoles) || '';
    document.getElementById('survey-notes').value = (survey && survey.notes) || '';

    modalSurvey.style.display = 'flex';
  };

  if (btnCloseSurvey) {
    btnCloseSurvey.addEventListener('click', () => {
      if (modalSurvey) modalSurvey.style.display = 'none';
    });
  }

  if (btnCancelSurvey) {
    btnCancelSurvey.addEventListener('click', () => {
      if (modalSurvey) modalSurvey.style.display = 'none';
    });
  }

  // Tags rápidas de cargos
  document.querySelectorAll('.survey-quick-tag').forEach(tagBtn => {
    tagBtn.addEventListener('click', () => {
      const tag = tagBtn.getAttribute('data-tag');
      const input = document.getElementById('survey-preferred-roles');
      if (!input) return;
      const current = input.value.trim();
      if (!current) {
        input.value = tag;
      } else if (!current.toLowerCase().includes(tag.toLowerCase())) {
        input.value = current + ', ' + tag;
      }
      input.focus();
    });
  });

  if (btnClearSurvey) {
    btnClearSurvey.addEventListener('click', () => {
      const memberName = document.getElementById('survey-member-name').value;
      if (!memberName) return;
      if (confirm(`Deseja realmente limpar as anotações da pesquisa de "${memberName}"?`)) {
        socket.emit('delete_member_survey', { memberName });
        if (modalSurvey) modalSurvey.style.display = 'none';
        showToast(`Nota da pesquisa de ${memberName} removida.`, 'info');
      }
    });
  }

  if (formSurvey) {
    formSurvey.addEventListener('submit', (e) => {
      e.preventDefault();
      const memberName = document.getElementById('survey-member-name').value;
      const selectedRadio = document.querySelector('input[name="survey-preference-type"]:checked');
      const preferenceType = selectedRadio ? selectedRadio.value : '';
      const preferredRoles = document.getElementById('survey-preferred-roles').value;
      const notes = document.getElementById('survey-notes').value;

      socket.emit('save_member_survey', {
        memberName,
        preferenceType,
        preferredRoles,
        notes
      });

      if (modalSurvey) modalSurvey.style.display = 'none';
      showToast(`Pesquisa de "${memberName}" gravada com sucesso!`, 'success');
      playChime('success');
    });
  }

  // Modal de Iniciar Comissão do Zero (Limpar Testes para Eleição Oficial)
  const modalReset = document.getElementById('modal-reset-session');
  const btnCancelReset = document.getElementById('modal-btn-cancel-reset');
  const btnExecuteReset = document.getElementById('modal-btn-execute-reset');
  const inputConfirmReset = document.getElementById('input-confirm-reset-text');

  document.querySelectorAll('.btn-open-reset-modal').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (modalReset) {
        modalReset.style.display = 'flex';
        if (inputConfirmReset) {
          inputConfirmReset.value = '';
          inputConfirmReset.focus();
        }
        if (btnExecuteReset) {
          btnExecuteReset.disabled = true;
          btnExecuteReset.style.opacity = '0.5';
          btnExecuteReset.style.cursor = 'not-allowed';
        }
      }
    });
  });

  if (inputConfirmReset) {
    inputConfirmReset.addEventListener('input', (e) => {
      const val = e.target.value.trim().toUpperCase();
      if (val === 'ZERAR') {
        btnExecuteReset.disabled = false;
        btnExecuteReset.style.opacity = '1';
        btnExecuteReset.style.cursor = 'pointer';
      } else {
        btnExecuteReset.disabled = true;
        btnExecuteReset.style.opacity = '0.5';
        btnExecuteReset.style.cursor = 'not-allowed';
      }
    });
    inputConfirmReset.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && !btnExecuteReset.disabled) {
        btnExecuteReset.click();
      }
    });
  }

  if (btnCancelReset) {
    btnCancelReset.addEventListener('click', () => {
      if (modalReset) modalReset.style.display = 'none';
    });
  }

  if (btnExecuteReset) {
    btnExecuteReset.addEventListener('click', () => {
      socket.emit('reset_meeting');
      if (modalReset) modalReset.style.display = 'none';
      showToast('A Comissão de Nomeações foi iniciada do ZERO com sucesso!', 'success');
      playChime('success');
    });
  }

  // Modal Google Sheets (Sincronização via Link)
  const modalSheets = document.getElementById('modal-google-sheets');
  const btnOpenSheets = document.getElementById('btn-open-google-sheets-modal');
  const btnCloseSheets = document.getElementById('modal-sheets-close');
  const btnCancelSheets = document.getElementById('modal-sheets-cancel');
  const formSheets = document.getElementById('form-google-sheets');
  const inputSheetsUrl = document.getElementById('input-google-sheets-url');

  if (btnOpenSheets) {
    btnOpenSheets.addEventListener('click', () => {
      if (inputSheetsUrl && appState && appState.googleSheetsUrl) {
        inputSheetsUrl.value = appState.googleSheetsUrl;
      }
      if (modalSheets) {
        modalSheets.style.display = 'flex';
        if (inputSheetsUrl) inputSheetsUrl.focus();
      }
    });
  }
  if (btnCloseSheets) {
    btnCloseSheets.addEventListener('click', () => {
      if (modalSheets) modalSheets.style.display = 'none';
    });
  }
  if (btnCancelSheets) {
    btnCancelSheets.addEventListener('click', () => {
      if (modalSheets) modalSheets.style.display = 'none';
    });
  }

  if (formSheets) {
    formSheets.addEventListener('submit', (e) => {
      e.preventDefault();
      const url = inputSheetsUrl ? inputSheetsUrl.value.trim() : '';
      if (!url) return;

      const btnSubmit = document.getElementById('btn-submit-google-sheets');
      if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.textContent = '⏳ Sincronizando Planilha...';
      }

      socket.emit('sync_google_sheets', { url }, (res) => {
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.textContent = '🔄 Sincronizar Agora';
        }
        if (res && res.success) {
          if (modalSheets) modalSheets.style.display = 'none';
          showToast(res.message, 'success');
          playChime('success');
        } else {
          showToast((res && res.message) || 'Erro ao sincronizar com Google Sheets.', 'error');
        }
      });
    });
  }

  // Modal Importar Arquivo / Colar Membros
  const modalImport = document.getElementById('modal-import-file');
  const btnOpenImport = document.getElementById('btn-open-import-file-modal');
  const btnCloseImport = document.getElementById('modal-import-close');
  const btnCancelImport = document.getElementById('modal-import-cancel');
  const inputFile = document.getElementById('input-file-members');
  const textareaPaste = document.getElementById('textarea-paste-members');
  const btnSubmitImport = document.getElementById('btn-submit-import-members');

  if (btnOpenImport) {
    btnOpenImport.addEventListener('click', () => {
      if (modalImport) {
        modalImport.style.display = 'flex';
        if (textareaPaste) textareaPaste.value = '';
        if (inputFile) inputFile.value = '';
      }
    });
  }
  if (btnCloseImport) {
    btnCloseImport.addEventListener('click', () => {
      if (modalImport) modalImport.style.display = 'none';
    });
  }
  if (btnCancelImport) {
    btnCancelImport.addEventListener('click', () => {
      if (modalImport) modalImport.style.display = 'none';
    });
  }

  if (inputFile) {
    inputFile.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (evt) => {
        const text = evt.target.result;
        if (textareaPaste) textareaPaste.value = text;
      };
      reader.readAsText(file);
    });
  }

  if (btnSubmitImport) {
    btnSubmitImport.addEventListener('click', () => {
      const text = textareaPaste ? textareaPaste.value.trim() : '';
      if (!text) {
        showToast('Nenhum dado informado para importar.', 'error');
        return;
      }
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const members = [];
      lines.forEach((line, idx) => {
        const cols = line.split(/[,;\t]/).map(c => c.replace(/^["']|["']$/g, '').trim());
        if (cols.length === 0 || !cols[0]) return;
        const name = cols[0];
        const lower = name.toLowerCase();
        if (idx === 0 && (lower === 'nome' || lower === 'membro' || lower === 'nome completo' || lower === 'nomes')) return;
        members.push({
          name: name,
          preferenceType: cols[1] ? (cols[1].toLowerCase().includes('lider') ? 'lider' : (cols[1].toLowerCase().includes('equipe') ? 'equipe' : (cols[1].toLowerCase().includes('ambos') ? 'ambos' : ''))) : '',
          preferredRoles: cols[2] || '',
          notes: cols[3] || ''
        });
      });

      if (members.length === 0) {
        showToast('Nenhum nome válido encontrado na lista.', 'error');
        return;
      }

      socket.emit('import_members_batch', { members }, (res) => {
        if (res && res.success) {
          if (modalImport) modalImport.style.display = 'none';
          showToast(res.message, 'success');
          playChime('success');
        } else {
          showToast((res && res.message) || 'Erro ao importar membros.', 'error');
        }
      });
    });
  }

  // Formulário de Configuração Oficial da Ata
  const formAta = document.getElementById('form-ata-settings');
  if (formAta) {
    formAta.addEventListener('submit', (e) => {
      e.preventDefault();
      const votoNumero = document.getElementById('cfg-ata-voto-num') ? document.getElementById('cfg-ata-voto-num').value.trim() : '';
      const anoExercicio = document.getElementById('cfg-ata-ano') ? document.getElementById('cfg-ata-ano').value.trim() : '';
      const meetingEndTime = document.getElementById('cfg-ata-end-time') ? document.getElementById('cfg-ata-end-time').value.trim() : '';
      const oracaoFinalPor = document.getElementById('cfg-ata-prayer') ? document.getElementById('cfg-ata-prayer').value.trim() : '';
      const pastorNome = document.getElementById('cfg-ata-pastor-name') ? document.getElementById('cfg-ata-pastor-name').value.trim() : '';
      const secretarioNome = document.getElementById('cfg-ata-sec-name') ? document.getElementById('cfg-ata-sec-name').value.trim() : '';

      socket.emit('update_ata_config', { votoNumero, anoExercicio, meetingEndTime, oracaoFinalPor, pastorNome, secretarioNome });
      showToast('Dados oficiais da Ata salvos com sucesso!', 'success');
      playChime('success');
    });
  }

  // Salvar Anotação de Cargo no Painel do Secretário
  const btnSaveNotes = document.getElementById('btn-save-cargo-notes');
  if (btnSaveNotes) {
    btnSaveNotes.addEventListener('click', () => {
      const textareaNotes = document.getElementById('sec-cargo-notes');
      const notes = textareaNotes ? textareaNotes.value.trim() : '';
      socket.emit('save_notes', { notes });
      showToast('Anotação do cargo salva com sucesso!', 'success');
    });
  }

  // MODAL: PREENCHIMENTO RÁPIDO DE TODOS OS CARGOS (IASD)
  const modalQuickFill = document.getElementById('modal-quick-fill');
  const btnOpenQuickFill = document.getElementById('btn-open-quick-fill-modal');
  const btnCloseQuickFill = document.getElementById('modal-quick-fill-close');
  const btnCancelQuickFill = document.getElementById('modal-quick-fill-cancel');
  const btnAutoQuickFill = document.getElementById('btn-quick-fill-auto-populate');
  const btnClearQuickFill = document.getElementById('btn-quick-fill-clear');
  const btnSaveQuickFill = document.getElementById('btn-quick-fill-save');
  const quickFillContainer = document.getElementById('quick-fill-cargos-container');

  function openQuickFillModal() {
    if (!modalQuickFill || !appState || !appState.cargos) return;
    renderQuickFillModalRows();
    modalQuickFill.style.display = 'flex';
  }

  function renderQuickFillModalRows() {
    if (!quickFillContainer || !appState || !appState.cargos) return;
    quickFillContainer.innerHTML = '';

    let currentCat = '';
    appState.cargos.forEach((cargo, idx) => {
      if (cargo.category && cargo.category !== currentCat) {
        currentCat = cargo.category;
        const catDiv = document.createElement('div');
        catDiv.style.cssText = 'background: #1e3a8a; color: #ffffff; font-weight: 900; font-size: 0.88rem; padding: 8px 14px; border-radius: 6px; margin: 16px 0 10px 0; text-transform: uppercase; letter-spacing: 0.3px;';
        catDiv.textContent = currentCat;
        quickFillContainer.appendChild(catDiv);
      }

      const hist = appState.history ? appState.history[cargo.id] : null;
      const row = document.createElement('div');
      row.style.cssText = 'background: #ffffff; border: 1.5px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; margin-bottom: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.03);';

      let inputHtml = '';
      if (cargo.type === 'ancionato') {
        const a1 = (hist && Array.isArray(hist.elected) && hist.elected[0]) ? hist.elected[0].name : '';
        const a2 = (hist && Array.isArray(hist.elected) && hist.elected[1]) ? hist.elected[1].name : '';
        const a3 = (hist && Array.isArray(hist.elected) && hist.elected[2]) ? hist.elected[2].name : '';
        inputHtml = `
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; margin-top: 6px;">
            <div>
              <label style="font-size: 0.75rem; color: #475569; font-weight: 700;">Ancião 1:</label>
              <input type="text" class="form-input qf-input" list="datalist-church-members" data-cargo-id="${cargo.id}" data-field="anciao-0" placeholder="Nome do 1º Ancião" value="${a1}">
            </div>
            <div>
              <label style="font-size: 0.75rem; color: #475569; font-weight: 700;">Ancião 2:</label>
              <input type="text" class="form-input qf-input" list="datalist-church-members" data-cargo-id="${cargo.id}" data-field="anciao-1" placeholder="Nome do 2º Ancião" value="${a2}">
            </div>
            <div>
              <label style="font-size: 0.75rem; color: #475569; font-weight: 700;">Ancião 3:</label>
              <input type="text" class="form-input qf-input" list="datalist-church-members" data-cargo-id="${cargo.id}" data-field="anciao-2" placeholder="Nome do 3º Ancião" value="${a3}">
            </div>
          </div>
        `;
      } else if (cargo.type === 'diaconos' || cargo.type === 'diaconisas') {
        const leader = (hist && hist.elected) ? hist.elected.name : '';
        const teamStr = (hist && hist.team && hist.team.length > 0) ? hist.team.map(t => t.name).join(', ') : '';
        const isM = cargo.type === 'diaconos';
        inputHtml = `
          <div style="display: grid; grid-template-columns: 1fr 1.5fr; gap: 8px; margin-top: 6px;">
            <div>
              <label style="font-size: 0.75rem; color: #475569; font-weight: 700;">${isM ? 'Diretor de Diáconos' : 'Diretora de Diaconisas'}:</label>
              <input type="text" class="form-input qf-input" list="datalist-church-members" data-cargo-id="${cargo.id}" data-field="leader" placeholder="Nome do(a) Diretor(a)" value="${leader}">
            </div>
            <div>
              <label style="font-size: 0.75rem; color: #475569; font-weight: 700;">Associados(as) (separados por vírgula):</label>
              <input type="text" class="form-input qf-input" data-cargo-id="${cargo.id}" data-field="team" placeholder="Ex: Nome 1, Nome 2" value="${teamStr}">
            </div>
          </div>
        `;
      } else {
        const elected = (hist && hist.elected) ? hist.elected.name : '';
        inputHtml = `
          <div style="margin-top: 6px;">
            <input type="text" class="form-input qf-input" list="datalist-church-members" data-cargo-id="${cargo.id}" data-field="individual" placeholder="Digite ou selecione o membro eleito..." value="${elected}">
          </div>
        `;
      }

      row.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px;">
          <strong style="color: var(--iasd-blue-dark); font-size: 0.95rem;">${cargo.name}</strong>
          ${cargo.notes ? `<span style="font-size: 0.75rem; color: #64748b; font-style: italic;">${cargo.notes}</span>` : ''}
        </div>
        ${inputHtml}
      `;
      quickFillContainer.appendChild(row);
    });
  }

  if (btnOpenQuickFill) {
    btnOpenQuickFill.addEventListener('click', openQuickFillModal);
  }
  if (btnCloseQuickFill) {
    btnCloseQuickFill.addEventListener('click', () => { modalQuickFill.style.display = 'none'; });
  }
  if (btnCancelQuickFill) {
    btnCancelQuickFill.addEventListener('click', () => { modalQuickFill.style.display = 'none'; });
  }

  // Preenchimento Automático Inteligente
  if (btnAutoQuickFill) {
    btnAutoQuickFill.addEventListener('click', () => {
      if (!appState || !appState.churchMembers || appState.churchMembers.length === 0) {
        return showToast('Nenhum membro cadastrado na lista da igreja.', 'warning');
      }

      const memberCounts = {};
      appState.churchMembers.forEach(m => { memberCounts[m] = 0; });

      function pickMember(exclude = []) {
        // Prioriza membros com 0 cargos (para todos participarem), depois com 1 cargo
        const pool0 = appState.churchMembers.filter(m => (memberCounts[m] || 0) === 0 && !exclude.includes(m));
        if (pool0.length > 0) {
          const picked = pool0[Math.floor(Math.random() * pool0.length)];
          memberCounts[picked] = (memberCounts[picked] || 0) + 1;
          return picked;
        }
        const pool1 = appState.churchMembers.filter(m => (memberCounts[m] || 0) < 2 && !exclude.includes(m));
        if (pool1.length > 0) {
          const picked = pool1[Math.floor(Math.random() * pool1.length)];
          memberCounts[picked] = (memberCounts[picked] || 0) + 1;
          return picked;
        }
        return appState.churchMembers[Math.floor(Math.random() * appState.churchMembers.length)];
      }

      appState.cargos.forEach(cargo => {
        if (cargo.type === 'ancionato') {
          const m1 = pickMember();
          const m2 = pickMember([m1]);
          const m3 = pickMember([m1, m2]);
          const inp0 = quickFillContainer.querySelector(`input[data-cargo-id="${cargo.id}"][data-field="anciao-0"]`);
          const inp1 = quickFillContainer.querySelector(`input[data-cargo-id="${cargo.id}"][data-field="anciao-1"]`);
          const inp2 = quickFillContainer.querySelector(`input[data-cargo-id="${cargo.id}"][data-field="anciao-2"]`);
          if (inp0) inp0.value = m1;
          if (inp1) inp1.value = m2;
          if (inp2) inp2.value = m3;
        } else if (cargo.type === 'diaconos' || cargo.type === 'diaconisas') {
          const leader = pickMember();
          const t1 = pickMember([leader]);
          const t2 = pickMember([leader, t1]);
          const inpl = quickFillContainer.querySelector(`input[data-cargo-id="${cargo.id}"][data-field="leader"]`);
          const inpt = quickFillContainer.querySelector(`input[data-cargo-id="${cargo.id}"][data-field="team"]`);
          if (inpl) inpl.value = leader;
          if (inpt) inpt.value = `${t1}, ${t2}`;
        } else {
          const elected = pickMember();
          const inp = quickFillContainer.querySelector(`input[data-cargo-id="${cargo.id}"][data-field="individual"]`);
          if (inp) inp.value = elected;
        }
      });

      showToast('Todos os 25 cargos foram preenchidos com membros da lista! Você pode revisar ou alterar antes de salvar.', 'success');
      playChime('success');
    });
  }

  // Limpar Campos
  if (btnClearQuickFill) {
    btnClearQuickFill.addEventListener('click', () => {
      const inputs = quickFillContainer.querySelectorAll('.qf-input');
      inputs.forEach(inp => { inp.value = ''; });
      showToast('Campos limpos com sucesso.', 'info');
    });
  }

  // Gravar Todos na Ata
  if (btnSaveQuickFill) {
    btnSaveQuickFill.addEventListener('click', () => {
      if (!appState || !appState.cargos) return;

      const items = [];
      appState.cargos.forEach(cargo => {
        if (cargo.type === 'ancionato') {
          const inp0 = quickFillContainer.querySelector(`input[data-cargo-id="${cargo.id}"][data-field="anciao-0"]`);
          const inp1 = quickFillContainer.querySelector(`input[data-cargo-id="${cargo.id}"][data-field="anciao-1"]`);
          const inp2 = quickFillContainer.querySelector(`input[data-cargo-id="${cargo.id}"][data-field="anciao-2"]`);
          const a0 = inp0 ? inp0.value.trim() : '';
          const a1 = inp1 ? inp1.value.trim() : '';
          const a2 = inp2 ? inp2.value.trim() : '';
          const anciaos = [a0, a1, a2].filter(Boolean);
          items.push({ cargoId: cargo.id, anciaos });
        } else if (cargo.type === 'diaconos' || cargo.type === 'diaconisas') {
          const inpl = quickFillContainer.querySelector(`input[data-cargo-id="${cargo.id}"][data-field="leader"]`);
          const inpt = quickFillContainer.querySelector(`input[data-cargo-id="${cargo.id}"][data-field="team"]`);
          const leader = inpl ? inpl.value.trim() : '';
          const teamRaw = inpt ? inpt.value.trim() : '';
          const team = teamRaw ? teamRaw.split(',').map(s => s.trim()).filter(Boolean) : [];
          items.push({ cargoId: cargo.id, electedName: leader, team });
        } else {
          const inp = quickFillContainer.querySelector(`input[data-cargo-id="${cargo.id}"][data-field="individual"]`);
          const elected = inp ? inp.value.trim() : '';
          items.push({ cargoId: cargo.id, electedName: elected });
        }
      });

      socket.emit('quick_fill_all_cargos', { items });
      modalQuickFill.style.display = 'none';
      showToast('Gravando os 25 cargos na Ata oficial da Comissão...', 'success');
      playChime('success');
    });
  }
}

// Helpers de Texto e Formatação
function getCargoTypeLabel(type) {
  // CORREÇÃO: Não existe "Primeiro Ancião + Equipe", apenas "ANCIONATO (ANCIÃOS)"
  if (type === 'ancionato') return 'ANCIONATO (ANCIÃOS)';
  if (type === 'diaconos') return 'DIÁCONOS (LÍDER + EQUIPE)';
  if (type === 'diaconisas') return 'DIACONISAS (LÍDER + EQUIPE)';
  return 'CARGO INDIVIDUAL';
}

function getCargoTypeDescription(type) {
  if (type === 'ancionato') return 'O secretário define a quantidade de anciãos. Os mais votados são eleitos Anciãos da igreja.';
  if (type === 'diaconos') return 'Votação individual: O mais votado é o Diretor de Diáconos e os demais formam a equipe.';
  if (type === 'diaconisas') return 'Votação individual: A mais votada é a Diretora de Diaconisas e as demais formam a equipe.';
  return 'Regra IASD: Exige diferença mínima de 2 votos no 1º turno. Se houver diferença de 1 voto ou empate, vai para 2º turno.';
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}
