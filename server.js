const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'store.json');

// Lista oficial dos 77 membros da IASD Vila Edna (Associação Paulista Sudeste)
const OFFICIAL_CHURCH_MEMBERS = [
  "Adriana Ribeiro Da Cruz",
  "Alexandre Marcos Evangelista Ribeiro",
  "Alexsia Nascimento Galdino",
  "Alice de Jesus Silvano",
  "Ana Claudia Ribeiro de Sousa",
  "Andre Alexander Soares",
  "Antonia Andrade Da Silva",
  "Antonia Dayane Vital De Jesus",
  "Antonia Gomes Araujo Silva",
  "Antonio Raimundo Da Silva",
  "Cassia Iolanda Noronha Santos",
  "Cicera Mariano Da Silva",
  "Cleiton dos Santos Silvano",
  "Cleriston Ferreira Matos",
  "Creusa Dos Santos Silva Soares",
  "Darci Rocha de Souza",
  "Davi Mendes Barbosa da Silva",
  "David Martins de Melo Pessoa",
  "Dayane Vieira da Silva Santos",
  "Dinalva Andrade Da Silva",
  "Divina Marques dos Santos",
  "Edjane Souza Menezes Silvano",
  "Edson Luiz Dias Duarte",
  "Elaine Mendes Macario de Moraes",
  "Elisabete Correia dos Santos",
  "Everton Dos Santos",
  "Felipe Batista de Souza",
  "Francieli Verissimo Da Rocha",
  "Gloria Cristina Ferreira Gomes Matos",
  "Guilhermina Jaqueline Brito Lopes",
  "Isaac De Souza Vaz",
  "Isadora Estrado da Silva",
  "Ivan Ferreira Matos",
  "Ivanice Andrade Santana",
  "Izac Gabriel de Souza Batista",
  "Jhonne Alves da Silva",
  "Joao Vitor Dos Santos Nascimento",
  "Jose Edmilson Gomes da Luz",
  "Joseane Rodrigues Da Silva Brito",
  "Josefa De Jesus Souza Santos",
  "Josefa Maria Vieira de Andrade",
  "Joselina Pereira Nunes",
  "Joselito Vicente Santos",
  "Julia dos Santos Ribeiro",
  "Leticia Ferreira Gomes Matos",
  "Lívia Marisa Mendes Barbosa da Silva",
  "Luís Fernando Dos Santos Lima",
  "Luiz Carlos Da Rocha Junior",
  "Maria Aparecida Silva Dias Duarte",
  "Maria Da Paz Ferreira Vaz",
  "Maria Das Dores Ranieri",
  "Maria Do Socorro Ribeiro Gomes",
  "Maria Gorete Lopes",
  "Maria Jose Dos Santos",
  "Maria Mendes Ribeiro Oliveira",
  "Natali Ferreira Matos",
  "Nathaly Ribeiro da Silva Massão",
  "Nayla Correia Costa",
  "Olavo França de Lima",
  "Osmarina Rodrigues Da Silva",
  "Otavio França de Lima",
  "Pedro Donizetti Ribeiro",
  "Rodrigo Ferreira Costa",
  "Rodrigo Silva Massão",
  "Ronaldo Adriano De Sena Ferreira",
  "Sueli Izabel Do Nascimento",
  "Susana Ribeiro Massão",
  "Telma dos Santos Ribeiro",
  "Thalissa Silva Teles Meneguini",
  "Thiago Meneguini da Silva",
  "Tiago Dos Santos Brito",
  "Tiffany Ana Ribeiro Da Silva",
  "Vanessa Aragão Catura",
  "Vania Prates Dos Santos",
  "Vera Lucia Correia Costa",
  "Vera Lucia Dos Santos Brito De Souza",
  "Yasmin Vlasovas de Lima"
];

// Lista oficial dos 25 cargos da Igreja Adventista divididos pelos 5 departamentos
// CORREÇÃO: "Comunicação" (sem barra áudio), todos os 25 cargos oficiais atualizados
const DEFAULT_CARGOS = [
  // 1. Liderança Espiritual e Serviços de Culto
  { id: 'cargo-1', name: '1. Anciãos', category: '1. Liderança Espiritual e Serviços de Culto', type: 'ancionato', status: 'pending', notes: '', targetAnciaosCount: 3 },
  { id: 'cargo-2', name: '2. Diáconos (Diretor e Associados)', category: '1. Liderança Espiritual e Serviços de Culto', type: 'diaconos', status: 'pending', notes: '' },
  { id: 'cargo-3', name: '3. Diaconisas (Diretora e Associadas)', category: '1. Liderança Espiritual e Serviços de Culto', type: 'diaconisas', status: 'pending', notes: '' },
  { id: 'cargo-4', name: '4. Ministério da Recepção', category: '1. Liderança Espiritual e Serviços de Culto', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-5', name: '5. Ministério da Música', category: '1. Liderança Espiritual e Serviços de Culto', type: 'individual', status: 'pending', notes: '' },

  // 2. Administração e Infraestrutura
  { id: 'cargo-6', name: '6. Secretaria', category: '2. Administração e Infraestrutura', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-7', name: '7. Tesouraria', category: '2. Administração e Infraestrutura', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-8', name: '8. Comunicação', category: '2. Administração e Infraestrutura', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-9', name: '9. Zeladoria / Patrimônio', category: '2. Administração e Infraestrutura', type: 'individual', status: 'pending', notes: '' },

  // 3. Discipulado, Ensino e Missão
  { id: 'cargo-10', name: '10. Escola Sabatina', category: '3. Discipulado, Ensino e Missão', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-11', name: '11. Ministério Pessoal', category: '3. Discipulado, Ensino e Missão', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-12', name: '12. Coordenador(a) de Interessados', category: '3. Discipulado, Ensino e Missão', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-13', name: '13. Mordomia Cristã', category: '3. Discipulado, Ensino e Missão', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-14', name: '14. Publicações e Espírito de Profecia', category: '3. Discipulado, Ensino e Missão', type: 'individual', status: 'pending', notes: '' },

  // 4. Novas Gerações
  { id: 'cargo-15', name: '15. Ministério da Criança', category: '4. Novas Gerações', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-16', name: '16. Ministério do Adolescente', category: '4. Novas Gerações', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-17', name: '17. Ministério Jovem', category: '4. Novas Gerações', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-18', name: '18. Clube de Desbravadores', category: '4. Novas Gerações', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-19', name: '19. Clube de Aventureiros', category: '4. Novas Gerações', type: 'individual', status: 'pending', notes: '' },

  // 5. Ministérios Especializados e Ação Social
  { id: 'cargo-20', name: '20. Ministério da Família', category: '5. Ministérios Especializados e Ação Social', type: 'individual', status: 'pending', notes: 'Promove o fortalecimento conjugal, educação de filhos, encontros de casais e apoio familiar.' },
  { id: 'cargo-21', name: '21. Ministério da Mulher', category: '5. Ministérios Especializados e Ação Social', type: 'individual', status: 'pending', notes: 'Desenvolve projetos espirituais, missionários e de apoio voltados às mulheres da igreja e comunidade.' },
  { id: 'cargo-22', name: '22. Ministério da Saúde', category: '5. Ministérios Especializados e Ação Social', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-23', name: '23. Ação Solidária Adventista', category: '5. Ministérios Especializados e Ação Social', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-24', name: '24. Ministério Adventista das Possibilidades (MAP)', category: '5. Ministérios Especializados e Ação Social', type: 'individual', status: 'pending', notes: '' },
  { id: 'cargo-25', name: '25. Assuntos Públicos e Liberdade Religiosa', category: '5. Ministérios Especializados e Ação Social', type: 'individual', status: 'pending', notes: '' }
];

const DEFAULT_USERS = [
  { username: 'pastor', name: 'Pastor (Presidente)', role: 'pastor', password: 'iasd' },
  { username: 'secretario', name: 'Secretário(a) da Comissão', role: 'secretario', password: 'iasd' },
  { username: 'membro1', name: 'Membro 01', role: 'membro', password: '123' },
  { username: 'membro2', name: 'Membro 02', role: 'membro', password: '123' },
  { username: 'membro3', name: 'Membro 03', role: 'membro', password: '123' },
  { username: 'membro4', name: 'Membro 04', role: 'membro', password: '123' },
  { username: 'membro5', name: 'Membro 05', role: 'membro', password: '123' },
  { username: 'membro6', name: 'Membro 06', role: 'membro', password: '123' },
  { username: 'membro7', name: 'Membro 07', role: 'membro', password: '123' },
  { username: 'membro8', name: 'Membro 08', role: 'membro', password: '123' },
  { username: 'membro9', name: 'Membro 09', role: 'membro', password: '123' },
  { username: 'membro10', name: 'Membro 10', role: 'membro', password: '123' }
];

let state = {
  churchName: 'IASD Vila Edna (Associação Paulista Sudeste)',
  meetingDate: new Date().toISOString().split('T')[0],
  churchMembers: [...OFFICIAL_CHURCH_MEMBERS],
  cargos: JSON.parse(JSON.stringify(DEFAULT_CARGOS)),
  users: JSON.parse(JSON.stringify(DEFAULT_USERS)),
  // Estado da sessão atual
  activeCargoId: null,
  activeRound: 1, // 1 ou 2
  sessionStatus: 'IDLE', // 'IDLE', 'INDICATIONS', 'VOTING', 'VOTING_FINISHED'
  candidates: [], // Nomes oficiais aprovados com apoio para votação
  // TRAVA SEQUENCIAL: Indicação única em análise ativa pelo plenário
  currentSuggestion: null, // { id, candidateName, suggestedByUsername, suggestedByName, timestamp }
  targetAnciaosCount: 3,
  votes: {}, // Mapa de votos: { [username]: candidateId } (SIGILOSO)
  indicationsByCargo: {}, // { [cargoId]: { [username]: candidateName } } - Regra: 1 indicação por membro por cargo
  lastResult: null,
  history: {}, // { [cargoId]: { elected, team, notes, completedAt, round, difference } }
  memberSurveys: {}, // { [memberName]: { preferenceType: 'lider'|'equipe'|'ambos', preferredRoles: '', notes: '', updatedAt: '' } }
  isSessionOpen: false, // Liberação pelo Pastor para os membros logarem
  meetingTime: '19:30', // Horário oficial de início
  meetingEndTime: '', // Horário de encerramento gerado automaticamente
  googleSheetsUrl: '', // Link da planilha oficial do Google Sheets
  ataConfig: {
    votoNumero: '2025-075',
    anoExercicio: '2026',
    oracaoFinalPor: 'Pastor Diego Gaspar Bispo',
    pastorNome: 'DIEGO GASPAR BISPO',
    secretarioNome: 'RODRIGO FERREIRA COSTA'
  }
};

// Carregar dados salvos se existirem
function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      if (!data.churchMembers || data.churchMembers.length === 0) {
        data.churchMembers = [...OFFICIAL_CHURCH_MEMBERS];
      }
      state = { ...state, ...data };
      state.churchName = 'IASD Vila Edna (Associação Paulista Sudeste)';
      state.currentSuggestion = null; // Sempre limpo ao iniciar
      if (!state.indicationsByCargo) state.indicationsByCargo = {};
      if (!state.memberSurveys) state.memberSurveys = {};
      if (state.isSessionOpen === undefined) state.isSessionOpen = false;
      if (!state.meetingTime) state.meetingTime = '19:30';
      if (!state.meetingEndTime) state.meetingEndTime = '';
      if (!state.googleSheetsUrl) state.googleSheetsUrl = '';
      if (!state.ataConfig) {
        state.ataConfig = {
          votoNumero: '2025-075',
          anoExercicio: '2026',
          oracaoFinalPor: 'Pastor Diego Gaspar Bispo',
          pastorNome: 'DIEGO GASPAR BISPO',
          secretarioNome: 'RODRIGO FERREIRA COSTA'
        };
      }

      // SINCRONIZAÇÃO: Atualiza a lista de cargos para os 25 cargos oficiais (Comunicação sem barra áudio)
      const hasAudioVisual = state.cargos && state.cargos.some(c => c.name.includes('Audio-Visual') || c.name.includes('Audio'));
      if (!state.cargos || state.cargos.length !== DEFAULT_CARGOS.length || hasAudioVisual) {
        state.cargos = JSON.parse(JSON.stringify(DEFAULT_CARGOS));
      }

      // REGRA: Apenas 1 cargo pode ficar "Em Pauta" por vez!
      state.cargos.forEach(c => {
        if (c.id === state.activeCargoId) {
          c.status = 'in_progress';
        } else if (c.status !== 'completed') {
          c.status = 'pending';
        }
      });

      // REGRA: Todos os usuários precisam trocar a senha no 1º acesso se ainda usam a senha padrão
      if (state.users) {
        state.users.forEach(u => {
          if (u.passwordChanged === undefined) {
            u.passwordChanged = !(u.password === '123' || u.password === 'iasd');
          }
        });
      }

      console.log('✅ Dados carregados com sucesso do banco local.');
    } else {
      saveData();
    }
  } catch (err) {
    console.error('Erro ao carregar dados:', err);
  }
}

// Salvar dados de forma atômica
function saveData() {
  try {
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpFile = DATA_FILE + '.tmp';
    fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (err) {
    console.error('Erro ao salvar dados:', err);
  }
}

loadData();

function normalizeText(text) {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

// Helper: Obter cargos já atribuídos a uma pessoa nesta comissão
function getPersonAssignedCargos(name) {
  if (!name) return [];
  const normalizedTarget = normalizeText(name);
  const assigned = [];

  Object.values(state.history).forEach(hist => {
    if (hist.elected) {
      if (Array.isArray(hist.elected)) {
        if (hist.elected.some(e => normalizeText(e.name) === normalizedTarget)) {
          assigned.push({
            cargoId: hist.cargoId,
            cargoName: hist.cargoName,
            role: 'Ancião'
          });
        }
      } else if (normalizeText(hist.elected.name) === normalizedTarget) {
        assigned.push({
          cargoId: hist.cargoId,
          cargoName: hist.cargoName,
          role: 'Titular / Líder'
        });
      }
    }
    if (hist.team && Array.isArray(hist.team)) {
      const inTeam = hist.team.some(m => normalizeText(m.name) === normalizedTarget);
      if (inTeam) {
        assigned.push({
          cargoId: hist.cargoId,
          cargoName: hist.cargoName,
          role: 'Equipe'
        });
      }
    }
  });

  return assigned;
}

// Obter resumo de todos os membros com status de cargos e notas da pesquisa
function getChurchMembersWithStatus() {
  const surveys = state.memberSurveys || {};
  return state.churchMembers.map(memberName => {
    const assigned = getPersonAssignedCargos(memberName);
    const count = assigned.length;
    let status = 'available';
    if (count === 1) {
      status = 'warning';
    } else if (count >= 2) {
      status = 'limit_reached';
    }
    const norm = normalizeText(memberName);
    const survey = surveys[memberName] || surveys[norm] || null;
    return {
      name: memberName,
      cargos: assigned,
      count: count,
      status: status,
      survey: survey
    };
  });
}

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Rota de status/diagnóstico
app.get('/api/status', (req, res) => {
  res.json({
    online: true,
    churchName: state.churchName,
    totalMembers: state.churchMembers.length,
    totalCargos: state.cargos.length,
    usersCount: state.users.length,
    sessionStatus: state.sessionStatus,
    activeCargo: state.activeCargoId ? state.cargos.find(c => c.id === state.activeCargoId) : null,
    currentSuggestion: state.currentSuggestion
  });
});

// Rota de estado sanitizado para o Telão e clientes
app.get('/api/state', (req, res) => {
  res.json(getSanitizedStateForUser('public_screen'));
});

// Endpoint REST para Iniciar a Comissão do Zero
app.post('/api/reset', express.json(), (req, res) => {
  state.activeCargoId = null;
  state.activeRound = 1;
  state.sessionStatus = 'IDLE';
  state.candidates = [];
  state.currentSuggestion = null;
  state.votes = {};
  state.lastResult = null;
  state.history = {};
  state.indicationsByCargo = {};
  state.targetAnciaosCount = 3;
  state.churchMembers = [...OFFICIAL_CHURCH_MEMBERS];
  state.cargos = JSON.parse(JSON.stringify(DEFAULT_CARGOS));

  saveData();
  console.log('⚠️ Comissão de Nomeações reiniciada do ZERO via API.');

  io.emit('session_reset_to_zero', { resetBy: 'Administração da Comissão' });
  io.emit('success_message', 'A Comissão de Nomeações foi reiniciada do ZERO com sucesso! Todos os votos e cargos foram limpos para a eleição oficial.');
  broadcastState();

  res.json({ success: true, message: 'Comissão de Nomeações iniciada do ZERO com sucesso.' });
});

// Helper para obter representação pública e segura do estado
function getSanitizedStateForUser(username) {
  const user = state.users.find(u => u.username === username);
  const activeCargo = state.activeCargoId ? state.cargos.find(c => c.id === state.activeCargoId) : null;
  
  // REGRA IASD: O Pastor preside a comissão e NÃO emite voto regular
  const votingUsers = state.users.filter(u => u.role !== 'pastor');
  const totalVoters = votingUsers.length;
  
  const votersWhoVoted = Object.keys(state.votes).filter(uname => {
    const u = state.users.find(x => x.username === uname);
    return u && u.role !== 'pastor';
  });
  const votedCount = votersWhoVoted.length;
  const allVoted = (totalVoters > 0 && votedCount >= totalVoters);
  const hasUserVoted = user ? !!state.votes[username] : false;

  const cargoIndications = (state.indicationsByCargo && state.activeCargoId) 
    ? (state.indicationsByCargo[state.activeCargoId] || {}) 
    : {};
  const hasUserIndicatedForCurrentCargo = !!cargoIndications[username];
  const userIndicatedCandidateName = cargoIndications[username] || null;
  const indicationsCount = Object.keys(cargoIndications).length;

  // Resumo da votação de apoio do plenário
  let supportSummary = null;
  if (state.currentSuggestion) {
    const votes = state.currentSuggestion.supportVotes || {};
    const simCount = Object.values(votes).filter(v => v === 'sim').length;
    const naoCount = Object.values(votes).filter(v => v === 'nao').length;
    const userSupportVote = votes[username] || null;
    const isAuthorOfSuggestion = (username === state.currentSuggestion.suggestedByUsername);
    const isPastor = (user && user.role === 'pastor');
    
    // Votantes elegíveis para o apoio: Membros e Secretário (exceto autor da indicação e exceto pastor)
    const eligibleSupportUsers = state.users.filter(u => u.role !== 'pastor' && u.username !== state.currentSuggestion.suggestedByUsername);
    const eligibleCount = eligibleSupportUsers.length;
    const totalVotes = Object.keys(votes).length;
    const allSupportVoted = (eligibleCount > 0 && totalVotes >= eligibleCount);
    const supportApproved = (simCount > naoCount); // Mais apoios que contrários

    supportSummary = {
      simCount: simCount,
      naoCount: naoCount,
      totalVotes: totalVotes,
      eligibleCount: eligibleCount,
      userSupportVote: userSupportVote,
      hasUserVotedSupport: !!userSupportVote,
      isAuthorOfSuggestion: isAuthorOfSuggestion,
      isPastor: isPastor,
      allSupportVoted: allSupportVoted,
      supportApproved: supportApproved,
      hasSupport: simCount >= 1
    };
  }

  return {
    churchName: state.churchName,
    meetingDate: state.meetingDate,
    meetingTime: state.meetingTime || '',
    meetingEndTime: state.meetingEndTime || '',
    isSessionOpen: !!state.isSessionOpen,
    googleSheetsUrl: state.googleSheetsUrl || '',
    ataConfig: state.ataConfig || {
      votoNumero: '2025-075',
      anoExercicio: '2026',
      oracaoFinalPor: 'Pastor Diego Gaspar Bispo',
      pastorNome: 'DIEGO GASPAR BISPO',
      secretarioNome: 'RODRIGO FERREIRA COSTA'
    },
    commissionMembers: state.users.map(u => {
      let title = u.name;
      const lower = u.name.toLowerCase();
      if (u.role === 'pastor') {
        title = lower.includes('presidente') ? u.name : `${u.name} (Presidente)`;
      } else if (u.role === 'secretario') {
        title = (lower.includes('secretário') || lower.includes('secretaria')) ? u.name : `${u.name} (Secretário)`;
      }
      return {
        name: u.name,
        username: u.username,
        role: u.role,
        title: title
      };
    }),
    churchMembersStatus: getChurchMembersWithStatus(),
    cargos: state.cargos.map(c => ({
      ...c,
      status: c.status === 'completed' ? 'completed' : (c.id === state.activeCargoId ? 'in_progress' : 'pending'),
      savedCandidates: c.savedCandidates || []
    })),
    activeCargoId: state.activeCargoId,
    activeCargo: activeCargo,
    activeRound: state.activeRound,
    sessionStatus: state.sessionStatus,
    candidates: state.candidates,
    currentSuggestion: state.currentSuggestion ? {
      ...state.currentSuggestion,
      survey: (state.memberSurveys && (state.memberSurveys[state.currentSuggestion.candidateName] || state.memberSurveys[normalizeText(state.currentSuggestion.candidateName)])) || null
    } : null, // Indicação ativa com trava e nota da pesquisa
    supportSummary: supportSummary, // Votação de apoio do plenário (quem indicou não vota, pastor não vota)
    hasUserIndicatedForCurrentCargo: hasUserIndicatedForCurrentCargo, // Regra: 1 indicação por membro
    userIndicatedCandidateName: userIndicatedCandidateName,
    indicationsCountForCurrentCargo: indicationsCount,
    indicationsMapForCurrentCargo: (user && (user.role === 'pastor' || user.role === 'secretario')) ? cargoIndications : {},
    targetAnciaosCount: state.targetAnciaosCount,
    hasUserVoted: hasUserVoted,
    totalVoters: totalVoters,
    votedCount: votedCount,
    allVoted: allVoted,
    isPastor: (user && user.role === 'pastor'),
    votersWhoVoted: (user && (user.role === 'pastor' || user.role === 'secretario')) ? votersWhoVoted : [],
    lastResult: state.lastResult,
    history: state.history,
    usersList: (user && (user.role === 'pastor' || user.role === 'secretario')) 
      ? state.users.map(u => ({ username: u.username, name: u.name, role: u.role })) 
      : []
  };
}

// Broadcast de atualização para todos os clientes conectados
function broadcastState() {
  io.sockets.sockets.forEach(socket => {
    const username = socket.data && socket.data.user ? socket.data.user.username : 'public_screen';
    socket.emit('state_update', getSanitizedStateForUser(username));
  });
  saveData();
}

// Lógica de Apuração e Regras de Negócio da Comissão
function computeElectionResults() {
  const activeCargo = state.cargos.find(c => c.id === state.activeCargoId);
  if (!activeCargo) return null;

  const counts = {};
  state.candidates.forEach(c => {
    counts[c.id] = 0;
  });

  const totalVotesCast = Object.keys(state.votes).length;
  Object.values(state.votes).forEach(candId => {
    if (counts[candId] !== undefined) {
      counts[candId]++;
    }
  });

  const sorted = [...state.candidates].map(c => ({
    id: c.id,
    name: c.name,
    votes: counts[c.id] || 0
  })).sort((a, b) => b.votes - a.votes);

  const top1 = sorted[0] || null;
  const top2 = sorted[1] || null;

  // 1. REGRA: Diáconos e Diaconisas
  if (activeCargo.type === 'diaconos' || activeCargo.type === 'diaconisas') {
    const leader = top1 ? { ...top1 } : null;
    const team = sorted.slice(1).filter(c => c.votes > 0 || sorted.length <= 15);
    return {
      type: activeCargo.type,
      cargoName: activeCargo.name,
      round: state.activeRound,
      isResolved: true,
      leader: leader,
      team: team,
      ranking: sorted,
      totalVotes: totalVotesCast,
      message: leader 
        ? `Líder eleito(a): ${leader.name} com ${leader.votes} votos. Equipe composta pelos demais indicados (${team.length} membros).` 
        : 'Nenhum candidato votado.'
    };
  }

  // 2. REGRA: Ancionato
  // CORREÇÃO: "ancião não tem equipe, não existe primeiro ancião"
  // Todos os mais votados conforme a quantidade definida na hora são os Anciãos Eleitos!
  if (activeCargo.type === 'ancionato') {
    const targetCount = state.targetAnciaosCount || 3;
    const anciaosEleitos = sorted.slice(0, targetCount).filter(c => c.votes > 0 || sorted.length <= targetCount);

    return {
      type: 'ancionato',
      cargoName: activeCargo.name,
      round: state.activeRound,
      isResolved: anciaosEleitos.length > 0,
      needsPastorTieBreak: false,
      difference: 0,
      anciaosEleitos: anciaosEleitos,
      ranking: sorted,
      totalVotes: totalVotesCast,
      targetCount: targetCount,
      candidatesForRound2: [],
      message: anciaosEleitos.length > 0
        ? `Anciãos eleitos (${anciaosEleitos.length}): ${anciaosEleitos.map(a => `${a.name} (${a.votes} votos)`).join(', ')}.`
        : 'Nenhum ancião votado.'
    };
  }

  // 3. REGRA: Cargos Individuais Padrão (Secretaria, Tesouraria, etc.)
  let difference = 0;
  if (top1 && top2) {
    difference = top1.votes - top2.votes;
  } else if (top1) {
    difference = top1.votes;
  }

  let isResolved = false;
  let needsPastorTieBreak = false;
  let candidatesForRound2 = [];

  if (state.activeRound === 1) {
    if (difference >= 2) {
      isResolved = true;
    } else {
      isResolved = false;
      if (difference === 0) {
        candidatesForRound2 = sorted.filter(c => c.votes === top1.votes);
      } else {
        candidatesForRound2 = [top1, ...sorted.filter((c, idx) => idx > 0 && c.votes === top2.votes)];
      }
    }
  } else {
    if (difference >= 1) {
      isResolved = true;
    } else {
      needsPastorTieBreak = true;
      candidatesForRound2 = sorted.filter(c => c.votes === top1.votes);
    }
  }

  return {
    type: 'individual',
    cargoName: activeCargo.name,
    round: state.activeRound,
    isResolved: isResolved,
    needsPastorTieBreak: needsPastorTieBreak,
    difference: difference,
    elected: isResolved ? top1 : null,
    ranking: sorted,
    totalVotes: totalVotesCast,
    candidatesForRound2: candidatesForRound2,
    message: isResolved 
      ? `✅ Eleito(a): ${top1.name} com ${top1.votes} voto(s)! Diferença de ${difference} voto(s) (Critério atendido).`
      : (needsPastorTieBreak 
          ? `⚖️ Empate no 2º Turno entre os mais votados (${top1.name} e ${top2.name} com ${top1.votes} votos cada). Decisão pastoral requerida para desempatar.`
          : `⚠️ Segundo Turno Necessário! Diferença de ${difference} voto(s). Critério de 2 votos de diferença não atingido no 1º turno.`)
  };
}

// Socket.io
io.on('connection', (socket) => {
  // Enviar imediatamente o estado atual para qualquer nova conexão
  socket.emit('state_update', getSanitizedStateForUser(socket.data && socket.data.user ? socket.data.user.username : 'public_screen'));

  socket.on('join_telao', () => {
    socket.join('telao_room');
    socket.emit('state_update', getSanitizedStateForUser('public_screen'));
    console.log('🖥️ Segunda Tela (Projetor) conectada.');
  });

  // 1. Autenticação
  socket.on('login', ({ username, password }, callback) => {
    const user = state.users.find(u => u.username.toLowerCase() === (username || '').toLowerCase().trim());
    if (!user || user.password !== password) {
      return callback && callback({ success: false, message: 'Usuário ou senha incorretos.' });
    }

    // TODOS os membros podem logar e entrar no sistema (inclusive para definir sua senha pessoal)
    socket.data.user = user;
    socket.join(`role_${user.role}`);
    socket.join(`user_${user.username}`);

    // REGRA: TODOS os logins (pastor, secretário e todos os membros) são solicitados a trocar senha no primeiro acesso!
    const mustChangePassword = !user.passwordChanged;

    if (callback) {
      callback({
        success: true,
        mustChangePassword: mustChangePassword,
        user: {
          username: user.username,
          name: user.name,
          role: user.role
        },
        state: getSanitizedStateForUser(user.username)
      });
    }

    console.log(`👤 Usuário logado: ${user.name} (${user.role})`);
    broadcastState();
  });

  const requireRole = (roles) => {
    const user = socket.data.user;
    if (!user || !roles.includes(user.role)) {
      socket.emit('error_message', 'Você não tem permissão para realizar esta ação.');
      return false;
    }
    return true;
  };

  // 2. Selecionar Cargo em Pauta (Decisão Exclusiva do Pastor Presidente)
  socket.on('select_cargo', ({ cargoId }) => {
    if (!requireRole(['pastor'])) {
      return socket.emit('error_message', 'Apenas o Pastor (Presidente da Comissão) pode colocar cargos em pauta no plenário.');
    }

    const cargo = state.cargos.find(c => c.id === cargoId);
    if (!cargo) return;

    state.activeCargoId = cargo.id;
    state.activeRound = 1;
    state.sessionStatus = 'INDICATIONS';
    state.candidates = [];
    state.currentSuggestion = null; // Zera qualquer indicação anterior
    state.votes = {};
    state.lastResult = null;

    // REGRA FUNDAMENTAL: Apenas 1 cargo fica "Em Pauta" por vez!
    state.cargos.forEach(c => {
      if (c.id === cargo.id) {
        c.status = 'in_progress';
      } else if (c.status !== 'completed') {
        c.status = 'pending';
      }
    });

    // Inicializa lista de indicações deste cargo (1 por membro)
    if (!state.indicationsByCargo) state.indicationsByCargo = {};
    if (!state.indicationsByCargo[cargo.id]) {
      state.indicationsByCargo[cargo.id] = {};
    }

    console.log(`📋 Cargo em pauta: ${cargo.name}`);
    broadcastState();
  });

  // 3. FLUXO SEQUENCIAL COM TRAVA E BIP: MEMBRO CLICA EM "INDICAR"
  socket.on('suggest_candidate', (payload, callback) => {
    const data = (typeof payload === 'object' && payload !== null) ? payload : { name: payload };
    const name = data.name;

    // Recupera usuário autenticado (da conexão ou fallback por username)
    let user = socket.data && socket.data.user;
    if (!user && data.username) {
      user = state.users.find(u => u.username.toLowerCase() === String(data.username).toLowerCase().trim());
      if (user) {
        socket.data.user = user;
      }
    }

    if (!user) {
      const err = 'Sessão expirada. Faça login novamente para indicar.';
      socket.emit('error_message', err);
      if (typeof callback === 'function') callback({ success: false, message: err });
      return;
    }

    if (state.sessionStatus !== 'INDICATIONS' || !state.activeCargoId) {
      const err = 'O cargo não está na fase de indicações no momento.';
      socket.emit('error_message', err);
      if (typeof callback === 'function') callback({ success: false, message: err });
      return;
    }

    // REGRA DE OURO: 1 ÚNICA INDICAÇÃO POR MEMBRO POR CARGO
    if (!state.indicationsByCargo) state.indicationsByCargo = {};
    if (!state.indicationsByCargo[state.activeCargoId]) {
      state.indicationsByCargo[state.activeCargoId] = {};
    }
    const cargoIndications = state.indicationsByCargo[state.activeCargoId];

    if (cargoIndications[user.username]) {
      const err = `Você já indicou "${cargoIndications[user.username]}" para este cargo. Cada membro pode indicar apenas 1 nome por rodada.`;
      socket.emit('error_message', err);
      if (typeof callback === 'function') callback({ success: false, message: err });
      return;
    }

    // TRAVA SEQUENCIAL: Se já houver um nome sendo avaliado, ninguém mais pode indicar
    if (state.currentSuggestion) {
      const err = `Aguarde a avaliação da indicação de "${state.currentSuggestion.candidateName}". O Secretário precisa registrar o apoio da comissão.`;
      socket.emit('error_message', err);
      if (typeof callback === 'function') callback({ success: false, message: err });
      return;
    }

    if (!name || !name.trim()) {
      if (typeof callback === 'function') callback({ success: false, message: 'Nome não informado.' });
      return;
    }
    const trimmed = name.trim();

    // Verificar se já está na lista oficial deste cargo
    if (state.candidates.some(c => normalizeText(c.name) === normalizeText(trimmed))) {
      const err = `O irmão(ã) ${trimmed} já foi indicado e está na lista deste cargo.`;
      socket.emit('error_message', err);
      if (typeof callback === 'function') callback({ success: false, message: err });
      return;
    }

    // Verificar limite máximo de 2 cargos
    const currentAssigned = getPersonAssignedCargos(trimmed);
    if (currentAssigned.length >= 2) {
      const err = `⛔ ${trimmed} já atingiu o LIMITE MÁXIMO de 2 cargos permitidos.`;
      socket.emit('error_message', err);
      if (typeof callback === 'function') callback({ success: false, message: err });
      return;
    }

    // Registra que este membro utilizou sua indicação para este cargo
    cargoIndications[user.username] = trimmed;

    // Registra a indicação como ativa com trava e votação de apoio zerada
    state.currentSuggestion = {
      id: 'sug_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      candidateName: trimmed,
      suggestedByUsername: user.username,
      suggestedByName: user.name,
      cargosAlready: currentAssigned,
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      supportVotes: {} // { [username]: 'sim' | 'nao' }
    };

    console.log(`🔔 INDICAÇÃO RECEBIDA: ${trimmed} por ${user.name}`);

    // EMITE O BIP SONORO PARA TODOS OS DISPOSITIVOS (incluindo o Telão)
    io.emit('new_indication_bip', {
      candidateName: trimmed,
      suggestedByName: user.name
    });

    if (typeof callback === 'function') {
      callback({ success: true, message: `Indicação de ${trimmed} enviada! O Pastor está pedindo apoio do plenário...` });
    }
    broadcastState();
  });

  // VOTAÇÃO DE APOIO DO PLENÁRIO (Secretário e membros votam; autor não vota; Pastor não vota)
  socket.on('vote_support', ({ support }, callback) => {
    let user = socket.data && socket.data.user;
    if (!user) {
      const err = 'Sessão expirada. Faça login novamente.';
      socket.emit('error_message', err);
      if (typeof callback === 'function') callback({ success: false, message: err });
      return;
    }

    // REGRA IASD: O Pastor preside a comissão e NÃO emite voto
    if (user.role === 'pastor') {
      const err = 'O Pastor preside os trabalhos da comissão e não emite voto de apoio.';
      socket.emit('error_message', err);
      if (typeof callback === 'function') callback({ success: false, message: err });
      return;
    }

    if (!state.currentSuggestion) {
      const err = 'Nenhuma indicação aguardando apoio no momento.';
      socket.emit('error_message', err);
      if (typeof callback === 'function') callback({ success: false, message: err });
      return;
    }

    // REGRA DE OURO: Quem indicou não pode dar apoio (precisam ser os outros membros)
    if (user.username === state.currentSuggestion.suggestedByUsername) {
      const err = 'Você é quem indicou este nome. O apoio deve ser concedido pelos demais membros.';
      socket.emit('error_message', err);
      if (typeof callback === 'function') callback({ success: false, message: err });
      return;
    }

    // REGRA DE OURO: Uma vez apoiado não pode mudar, uma vez não apoiado não pode mudar!
    if (!state.currentSuggestion.supportVotes) {
      state.currentSuggestion.supportVotes = {};
    }

    if (state.currentSuggestion.supportVotes[user.username]) {
      const currentChoice = state.currentSuggestion.supportVotes[user.username] === 'sim' ? '👍 Eu Apoio' : '👎 Não Apoio';
      const err = `Você já registrou seu voto (${currentChoice}). O voto de apoio é definitivo e não pode ser alterado.`;
      socket.emit('error_message', err);
      if (typeof callback === 'function') callback({ success: false, message: err });
      return;
    }

    const voteVal = support ? 'sim' : 'nao';
    state.currentSuggestion.supportVotes[user.username] = voteVal;

    console.log(`👍 Apoio registrado: ${user.name} (${user.role}) votou ${voteVal.toUpperCase()} para ${state.currentSuggestion.candidateName}`);

    if (typeof callback === 'function') {
      callback({ success: true, vote: voteVal });
    }
    broadcastState();
  });

  // Liberar nova rodada de indicações para o cargo ativo (Secretário/Pastor)
  socket.on('reset_indications_round', () => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (state.indicationsByCargo && state.activeCargoId) {
      state.indicationsByCargo[state.activeCargoId] = {};
    }
    console.log(`🔄 Nova rodada de indicações liberada para o cargo ${state.activeCargoId}`);
    io.emit('info_message', 'Uma nova rodada de indicações foi liberada para este cargo! Quem já indicou pode indicar novamente.');
    broadcastState();
  });

  // 4. SECRETÁRIO ACEITA NOME COM APOIO -> Libera a trava imediatamente!
  socket.on('approve_candidate_support', ({ suggestionId }) => {
    if (!requireRole(['secretario', 'pastor'])) return;

    if (!state.currentSuggestion || state.currentSuggestion.id !== suggestionId) return;

    const sug = state.currentSuggestion;
    state.currentSuggestion = null; // LIBERA A TRAVA SEQUENCIAL

    const candidate = {
      id: 'cand_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      name: sug.candidateName,
      cargosAlready: sug.cargosAlready
    };
    state.candidates.push(candidate);

    console.log(`✅ Indicação aceita com apoio: ${sug.candidateName}. Pauta liberada para a próxima indicação.`);
    broadcastState();
  });

  // 5. SECRETÁRIO RECUSA NOME SEM APOIO -> Libera a trava imediatamente!
  socket.on('reject_candidate_support', ({ suggestionId }) => {
    if (!requireRole(['secretario', 'pastor'])) return;

    if (state.currentSuggestion && state.currentSuggestion.id === suggestionId) {
      state.currentSuggestion = null; // LIBERA A TRAVA SEQUENCIAL
      console.log(`❌ Indicação sem apoio descartada. Pauta liberada para a próxima indicação.`);
      broadcastState();
    }
  });

  // 6. Adicionar Indicação Manual Direta pelo Secretário / Pastor
  socket.on('add_candidate', ({ name, bypassLimit }, callback) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (!name || !name.trim()) return;

    const trimmed = name.trim();
    if (state.candidates.some(c => normalizeText(c.name) === normalizeText(trimmed))) {
      const err = 'Este nome já foi indicado para este cargo.';
      socket.emit('error_message', err);
      if (callback) callback({ success: false, message: err });
      return;
    }

    const currentAssigned = getPersonAssignedCargos(trimmed);
    if (currentAssigned.length >= 2 && !bypassLimit) {
      const limitAlert = {
        type: 'LIMIT_EXCEEDED',
        name: trimmed,
        count: currentAssigned.length,
        assignedCargos: currentAssigned,
        message: `⚠️ ALERTA: ${trimmed} já atingiu o LIMITE MÁXIMO de 2 cargos permitidos!`
      };
      socket.emit('candidate_limit_alert', limitAlert);
      if (callback) callback({ success: false, limitExceeded: true, limitAlert });
      return;
    }

    let warningAlert = null;
    if (currentAssigned.length === 1) {
      warningAlert = `ℹ️ ATENÇÃO: ${trimmed} já possui 1 cargo (${currentAssigned[0].cargoName}). Este será o seu 2º e ÚLTIMO cargo permitido.`;
    }

    const candidate = {
      id: 'cand_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      name: trimmed,
      cargosAlready: currentAssigned
    };
    state.candidates.push(candidate);

    if (warningAlert) {
      socket.emit('info_message', warningAlert);
    }

    if (callback) callback({ success: true, warning: warningAlert });
    broadcastState();
  });

  // 7. Remover Indicação da Lista Oficial
  socket.on('remove_candidate', ({ candidateId }) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (state.sessionStatus === 'VOTING') {
      return socket.emit('error_message', 'Não é possível remover candidatos com votação aberta.');
    }

    state.candidates = state.candidates.filter(c => c.id !== candidateId);
    broadcastState();
  });

  // 8. Definir Quantidade de Anciãos
  socket.on('set_target_anciaos', ({ count }) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    const num = parseInt(count, 10);
    if (num > 0) {
      state.targetAnciaosCount = num;
      const cargo = state.cargos.find(c => c.id === state.activeCargoId);
      if (cargo) cargo.targetAnciaosCount = num;
      broadcastState();
    }
  });

  // 9. Salvar Anotações
  socket.on('save_notes', ({ notes }) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    const cargo = state.cargos.find(c => c.id === state.activeCargoId);
    if (cargo) {
      cargo.notes = notes || '';
      broadcastState();
    }
  });

  // 10. Iniciar Votação
  socket.on('start_voting', () => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (state.candidates.length < 1) {
      return socket.emit('error_message', 'Adicione pelo menos 1 candidato antes de iniciar a votação.');
    }

    state.sessionStatus = 'VOTING';
    state.votes = {};
    state.lastResult = null;
    state.currentSuggestion = null;

    console.log(`🗳️ Votação iniciada para o cargo: ${state.activeCargoId} (Turno ${state.activeRound})`);
    broadcastState();
  });

  // 11. Emitir Voto
  socket.on('cast_vote', ({ candidateId }, callback) => {
    const user = socket.data.user;
    if (!user) {
      return callback && callback({ success: false, message: 'Não autenticado.' });
    }

    // REGRA IASD: O Pastor preside a comissão e NÃO emite voto regular
    if (user.role === 'pastor') {
      const msg = 'O Pastor preside os trabalhos da comissão e modera a sessão sem emitir voto regular.';
      socket.emit('error_message', msg);
      return callback && callback({ success: false, message: msg });
    }

    if (state.sessionStatus !== 'VOTING') {
      return callback && callback({ success: false, message: 'A votação não está aberta no momento.' });
    }

    // REGRA DE OURO: Voto secreto individual único (não pode alterar após confirmar)
    if (state.votes[user.username]) {
      return callback && callback({ success: false, message: 'Você já registrou seu voto nesta rodada.' });
    }

    const exists = state.candidates.some(c => c.id === candidateId);
    if (!exists) {
      return callback && callback({ success: false, message: 'Candidato inválido.' });
    }

    state.votes[user.username] = candidateId;
    console.log(`🗳️ Voto registrado de: ${user.name} (Sigiloso)`);

    if (callback) callback({ success: true, message: 'Voto confirmado com sucesso!' });
    broadcastState();
  });

  // 12. Encerrar e Apurar
  socket.on('close_voting', () => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (state.sessionStatus !== 'VOTING') return;

    state.sessionStatus = 'VOTING_FINISHED';
    state.lastResult = computeElectionResults();
    console.log(`📊 Votação encerrada. Resultado apurado.`);
    broadcastState();
  });

  // 13. Iniciar 2º Turno
  socket.on('start_round_2', () => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (!state.lastResult || !state.lastResult.candidatesForRound2 || state.lastResult.candidatesForRound2.length === 0) {
      return socket.emit('error_message', 'Não há candidatos elegíveis para o 2º turno.');
    }

    state.activeRound = 2;
    state.candidates = state.lastResult.candidatesForRound2.map(c => ({ id: c.id, name: c.name }));
    state.votes = {};
    state.lastResult = null;
    state.sessionStatus = 'VOTING';

    console.log(`🔁 2º Turno iniciado com ${state.candidates.length} candidatos.`);
    broadcastState();
  });

  // 14. Desempate Pastoral
  socket.on('pastor_tie_break', ({ candidateId }) => {
    if (!requireRole(['pastor'])) {
      return socket.emit('error_message', 'Apenas o Pastor pode realizar o voto de desempate pastoral.');
    }

    const candidate = state.candidates.find(c => c.id === candidateId);
    if (!candidate) return;

    if (!state.lastResult || !state.lastResult.needsPastorTieBreak) {
      return socket.emit('error_message', 'Desempate pastoral não é necessário no momento.');
    }

    state.lastResult.isResolved = true;
    state.lastResult.needsPastorTieBreak = false;
    state.lastResult.elected = { ...candidate, votes: (candidate.votes || 0) + 1 };
    state.lastResult.message = `⚖️ Eleito(a) por Desempate Pastoral: ${candidate.name}! Decisão confirmada pelo Pastor.`;

    console.log(`⚖️ Desempate pastoral realizado pelo Pastor em favor de: ${candidate.name}`);
    broadcastState();
  });

  // 15. Confirmar Eleição Oficial
  socket.on('confirm_election', () => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (!state.lastResult || !state.lastResult.isResolved) {
      return socket.emit('error_message', 'A eleição ainda não está resolvida para confirmação.');
    }

    const cargo = state.cargos.find(c => c.id === state.activeCargoId);
    if (!cargo) return;

    cargo.status = 'completed';
    // Armazena candidatos indicados caso o eleito não aceite e precise voltar
    cargo.savedCandidates = [...state.candidates];

    // Registra horário final automaticamente se for o último cargo ou atualiza
    state.meetingEndTime = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    // Para Ancionato: todos são Anciãos Eleitos (sem equipe / sem primeiro ancião)
    const electedData = cargo.type === 'ancionato' 
      ? state.lastResult.anciaosEleitos 
      : (state.lastResult.elected || state.lastResult.leader);

    state.history[cargo.id] = {
      cargoId: cargo.id,
      cargoName: cargo.name,
      cargoType: cargo.type,
      notes: cargo.notes || '',
      elected: electedData,
      team: cargo.type === 'ancionato' ? [] : (state.lastResult.team || []),
      ranking: state.lastResult.ranking || [],
      completedAt: new Date().toLocaleString('pt-BR'),
      round: state.activeRound
    };

    state.sessionStatus = 'IDLE';
    state.activeCargoId = null;
    state.activeRound = 1;
    state.candidates = [];
    state.currentSuggestion = null;
    state.votes = {};
    state.lastResult = null;

    console.log(`✅ Cargo finalizado e gravado na ata: ${cargo.name}`);
    broadcastState();
  });

  // 16. Reabrir Cargo Concluído
  socket.on('reopen_cargo', ({ cargoId }) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    const cargo = state.cargos.find(c => c.id === cargoId);
    if (cargo) {
      cargo.status = 'pending';
      delete state.history[cargo.id];
      broadcastState();
    }
  });

  // 16.1. Quando o Membro Eleito NÃO Aceita o Cargo (Volta com os Nomes já Indicados)
  socket.on('decline_cargo_call', ({ cargoId, declineNotes }) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    const cargo = state.cargos.find(c => c.id === cargoId);
    if (!cargo) return;

    cargo.status = 'pending';
    cargo.notes = declineNotes || 'Chamado não aceito pelo membro. Cargo devolvido para nova deliberação.';
    delete state.history[cargo.id];

    // Restaura os candidatos que já haviam sido indicados anteriormente!
    if (cargo.savedCandidates && cargo.savedCandidates.length > 0) {
      state.candidates = [...cargo.savedCandidates];
    } else {
      state.candidates = [];
    }

    state.activeCargoId = cargo.id;
    state.sessionStatus = 'INDICATIONS';
    state.activeRound = 1;
    state.currentSuggestion = null;
    state.votes = {};
    state.lastResult = null;

    state.cargos.forEach(c => {
      if (c.id === cargo.id) c.status = 'in_progress';
      else if (c.status !== 'completed') c.status = 'pending';
    });

    socket.emit('success_message', `O cargo "${cargo.name}" foi devolvido para deliberação com os nomes indicados preservados.`);
    broadcastState();
  });

  // 16.2. Atualizar Configurações da Ata Oficial
  socket.on('update_ata_config', (config) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (!state.ataConfig) state.ataConfig = {};
    if (config.votoNumero !== undefined) state.ataConfig.votoNumero = config.votoNumero;
    if (config.anoExercicio !== undefined) state.ataConfig.anoExercicio = config.anoExercicio;
    if (config.oracaoFinalPor !== undefined) state.ataConfig.oracaoFinalPor = config.oracaoFinalPor;
    if (config.pastorNome !== undefined) state.ataConfig.pastorNome = config.pastorNome;
    if (config.secretarioNome !== undefined) state.ataConfig.secretarioNome = config.secretarioNome;
    if (config.meetingEndTime !== undefined) state.meetingEndTime = config.meetingEndTime;
    saveData();
    broadcastState();
    socket.emit('success_message', 'Dados da Ata atualizados com sucesso.');
  });

  // 16.3. Preenchimento Rápido de Todos os Cargos (Para agilizar nomeações / ata oficial)
  socket.on('quick_fill_all_cargos', ({ items, autoGenerate }) => {
    if (!requireRole(['secretario', 'pastor'])) return;

    if (autoGenerate) {
      // Preenchimento automático inteligente com membros da igreja (respeitando limite de 2 cargos)
      const memberRoleCount = {};
      state.churchMembers.forEach(m => { memberRoleCount[m] = 0; });

      function getAvailableMember(exclude = []) {
        const pool0 = state.churchMembers.filter(m => (memberRoleCount[m] || 0) === 0 && !exclude.includes(m));
        if (pool0.length > 0) {
          const picked = pool0[Math.floor(Math.random() * pool0.length)];
          memberRoleCount[picked] = (memberRoleCount[picked] || 0) + 1;
          return picked;
        }
        const pool1 = state.churchMembers.filter(m => (memberRoleCount[m] || 0) < 2 && !exclude.includes(m));
        if (pool1.length > 0) {
          const picked = pool1[Math.floor(Math.random() * pool1.length)];
          memberRoleCount[picked] = (memberRoleCount[picked] || 0) + 1;
          return picked;
        }
        return state.churchMembers[Math.floor(Math.random() * state.churchMembers.length)];
      }

      state.cargos.forEach(cargo => {
        cargo.status = 'completed';
        if (cargo.type === 'ancionato') {
          const a1 = getAvailableMember();
          const a2 = getAvailableMember([a1]);
          const a3 = getAvailableMember([a1, a2]);
          state.history[cargo.id] = {
            cargoId: cargo.id,
            cargoName: cargo.name,
            cargoType: cargo.type,
            notes: cargo.notes || '',
            elected: [{ name: a1 }, { name: a2 }, { name: a3 }],
            team: [],
            completedAt: new Date().toLocaleString('pt-BR'),
            round: 1
          };
        } else if (cargo.type === 'diaconos' || cargo.type === 'diaconisas') {
          const dir = getAvailableMember();
          const d1 = getAvailableMember([dir]);
          const d2 = getAvailableMember([dir, d1]);
          state.history[cargo.id] = {
            cargoId: cargo.id,
            cargoName: cargo.name,
            cargoType: cargo.type,
            notes: cargo.notes || '',
            elected: { name: dir },
            team: [{ name: d1 }, { name: d2 }],
            completedAt: new Date().toLocaleString('pt-BR'),
            round: 1
          };
        } else {
          const elected = getAvailableMember();
          state.history[cargo.id] = {
            cargoId: cargo.id,
            cargoName: cargo.name,
            cargoType: cargo.type,
            notes: cargo.notes || '',
            elected: { name: elected },
            team: [],
            completedAt: new Date().toLocaleString('pt-BR'),
            round: 1
          };
        }
      });
    } else if (Array.isArray(items)) {
      items.forEach(item => {
        const cargo = state.cargos.find(c => c.id === item.cargoId);
        if (!cargo) return;

        cargo.status = 'completed';
        if (item.notes !== undefined) cargo.notes = item.notes;

        if (cargo.type === 'ancionato') {
          const anciaosList = Array.isArray(item.anciaos) 
            ? item.anciaos.filter(Boolean).map(n => ({ name: typeof n === 'string' ? n.trim() : n.name }))
            : (item.electedName ? [{ name: item.electedName.trim() }] : []);
          state.history[cargo.id] = {
            cargoId: cargo.id,
            cargoName: cargo.name,
            cargoType: cargo.type,
            notes: cargo.notes || '',
            elected: anciaosList.length > 0 ? anciaosList : [{ name: 'Pendente' }],
            team: [],
            completedAt: new Date().toLocaleString('pt-BR'),
            round: 1
          };
        } else if (cargo.type === 'diaconos' || cargo.type === 'diaconisas') {
          const teamList = Array.isArray(item.team) 
            ? item.team.filter(Boolean).map(n => ({ name: typeof n === 'string' ? n.trim() : n.name })) 
            : [];
          state.history[cargo.id] = {
            cargoId: cargo.id,
            cargoName: cargo.name,
            cargoType: cargo.type,
            notes: cargo.notes || '',
            elected: { name: (item.electedName && item.electedName.trim()) || 'Pendente' },
            team: teamList,
            completedAt: new Date().toLocaleString('pt-BR'),
            round: 1
          };
        } else {
          state.history[cargo.id] = {
            cargoId: cargo.id,
            cargoName: cargo.name,
            cargoType: cargo.type,
            notes: cargo.notes || '',
            elected: { name: (item.electedName && item.electedName.trim()) || 'Pendente' },
            team: [],
            completedAt: new Date().toLocaleString('pt-BR'),
            round: 1
          };
        }
      });
    }

    state.activeCargoId = null;
    state.sessionStatus = 'IDLE';
    state.candidates = [];
    state.currentSuggestion = null;
    state.votes = {};
    state.lastResult = null;
    if (!state.meetingEndTime) {
      state.meetingEndTime = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }

    saveData();
    broadcastState();
    socket.emit('success_message', 'Preenchimento rápido de todos os cargos concluído com sucesso!');
  });

  // 16.3. Sincronizar Membros com Google Sheets via Link
  socket.on('sync_google_sheets', async ({ url }, callback) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    try {
      if (!url || !url.trim()) {
        const err = 'Por favor, informe o link da planilha do Google Sheets.';
        if (callback) callback({ success: false, message: err });
        return socket.emit('error_message', err);
      }

      const rawUrl = url.trim();
      const match = rawUrl.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
      if (!match) {
        const err = 'Link do Google Sheets inválido. Cole o link no formato: https://docs.google.com/spreadsheets/d/...';
        if (callback) callback({ success: false, message: err });
        return socket.emit('error_message', err);
      }

      const id = match[1];
      const gidMatch = rawUrl.match(/gid=([0-9]+)/);
      const gid = gidMatch ? gidMatch[1] : '0';
      const exportUrl = `https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`;

      const res = await fetch(exportUrl, { redirect: 'follow' });
      if (!res.ok) {
        throw new Error('Não foi possível acessar a planilha. Verifique se o compartilhamento no Google Sheets está como "Qualquer pessoa com o link pode ler".');
      }

      const csvText = await res.text();
      const lines = csvText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      let importedCount = 0;
      let surveysCount = 0;

      lines.forEach((line, index) => {
        const cols = line.split(/[,;\t]/).map(c => c.replace(/^["']|["']$/g, '').trim());
        if (cols.length === 0 || !cols[0]) return;
        const name = cols[0];
        const lower = name.toLowerCase();
        if (index === 0 && (lower === 'nome' || lower === 'membro' || lower === 'nome completo' || lower === 'nomes')) return;

        // Adiciona à lista de membros se não existir
        if (!state.churchMembers.some(m => normalizeText(m) === normalizeText(name))) {
          state.churchMembers.push(name);
          importedCount++;
        }

        // Se houver dados de pesquisa nas colunas seguintes:
        const pref = cols[1] ? (cols[1].toLowerCase().includes('lider') ? 'lider' : (cols[1].toLowerCase().includes('equipe') ? 'equipe' : (cols[1].toLowerCase().includes('ambos') ? 'ambos' : ''))) : '';
        const roles = cols[2] || '';
        const notes = cols[3] || '';

        if (pref || roles || notes) {
          if (!state.memberSurveys) state.memberSurveys = {};
          state.memberSurveys[name] = {
            preferenceType: pref,
            preferredRoles: roles,
            notes: notes,
            updatedAt: new Date().toLocaleTimeString('pt-BR')
          };
          surveysCount++;
        }
      });

      state.churchMembers.sort((a, b) => a.localeCompare(b, 'pt-BR'));
      state.googleSheetsUrl = rawUrl;
      saveData();
      broadcastState();

      const successMsg = `Planilha sincronizada! Total de ${state.churchMembers.length} membros (${importedCount} novos, ${surveysCount} notas de pesquisa atualizadas).`;
      if (callback) callback({ success: true, message: successMsg, total: state.churchMembers.length });
      socket.emit('success_message', successMsg);
    } catch (err) {
      console.error('Erro ao sincronizar Google Sheets:', err);
      const errMsg = err.message || 'Erro ao sincronizar com Google Sheets.';
      if (callback) callback({ success: false, message: errMsg });
      socket.emit('error_message', errMsg);
    }
  });

  // 16.4. Importar Membros em Lote (Excel / CSV enviado pelo cliente)
  socket.on('import_members_batch', ({ members }, callback) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (!Array.isArray(members) || members.length === 0) {
      return socket.emit('error_message', 'Nenhum membro válido encontrado para importar.');
    }

    let addedCount = 0;
    members.forEach(item => {
      const name = typeof item === 'string' ? item.trim() : (item.name ? item.name.trim() : '');
      if (!name) return;
      if (!state.churchMembers.some(m => normalizeText(m) === normalizeText(name))) {
        state.churchMembers.push(name);
        addedCount++;
      }
      if (typeof item === 'object' && (item.preferenceType || item.preferredRoles || item.notes)) {
        if (!state.memberSurveys) state.memberSurveys = {};
        state.memberSurveys[name] = {
          preferenceType: item.preferenceType || '',
          preferredRoles: item.preferredRoles || '',
          notes: item.notes || '',
          updatedAt: new Date().toLocaleTimeString('pt-BR')
        };
      }
    });

    state.churchMembers.sort((a, b) => a.localeCompare(b, 'pt-BR'));
    saveData();
    broadcastState();

    const msg = `Importação concluída! ${addedCount} novos membros adicionados (Total: ${state.churchMembers.length} membros).`;
    if (callback) callback({ success: true, message: msg });
    socket.emit('success_message', msg);
  });

  // 17. Adicionar Cargo Personalizado
  socket.on('add_custom_cargo', ({ name, type }) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (!name || !name.trim()) return;

    const newId = 'cargo-' + (state.cargos.length + 1);
    const newCargo = {
      id: newId,
      name: `${state.cargos.length + 1}. ${name.trim()}`,
      type: type || 'individual',
      status: 'pending',
      notes: ''
    };
    state.cargos.push(newCargo);
    broadcastState();
  });

  // 18. Remover Membro da Lista Oficial
  socket.on('remove_church_member', ({ name }) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (!name) return;

    const initialLength = state.churchMembers.length;
    state.churchMembers = state.churchMembers.filter(m => normalizeText(m) !== normalizeText(name));

    if (state.churchMembers.length < initialLength) {
      socket.emit('success_message', `Membro ${name} removido da lista oficial.`);
      broadcastState();
    }
  });

  // 19. Restaurar Lista Original
  socket.on('restore_default_church_members', () => {
    if (!requireRole(['pastor'])) {
      return socket.emit('error_message', 'Apenas o Pastor pode restaurar a lista original de membros.');
    }

    state.churchMembers = [...OFFICIAL_CHURCH_MEMBERS];
    socket.emit('success_message', 'Lista oficial dos 77 membros restaurada com sucesso.');
    broadcastState();
  });

  // 20. Adicionar Novo Membro à Lista Oficial (Com botão dedicado)
  socket.on('add_church_member', ({ name }) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (!name || !name.trim()) return;

    const clean = name.trim();
    if (state.churchMembers.some(m => normalizeText(m) === normalizeText(clean))) {
      return socket.emit('error_message', 'Este membro já consta na lista da igreja.');
    }

    state.churchMembers.push(clean);
    state.churchMembers.sort((a, b) => a.localeCompare(b, 'pt-BR'));
    socket.emit('success_message', `Membro "${clean}" adicionado à lista oficial da igreja.`);
    broadcastState();
  });

  // 20.1 Salvar Pesquisa de Identificação / Dons (Secretário ou Pastor)
  socket.on('save_member_survey', ({ memberName, preferenceType, preferredRoles, notes }) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (!memberName) return;

    if (!state.memberSurveys) state.memberSurveys = {};

    const cleanName = memberName.trim();
    if (!preferenceType && !preferredRoles && !notes) {
      delete state.memberSurveys[cleanName];
      delete state.memberSurveys[normalizeText(cleanName)];
    } else {
      state.memberSurveys[cleanName] = {
        preferenceType: preferenceType || '', // 'lider', 'equipe', 'ambos' ou ''
        preferredRoles: (preferredRoles || '').trim(),
        notes: (notes || '').trim(),
        updatedAt: new Date().toLocaleDateString('pt-BR'),
        updatedBy: socket.data && socket.data.user ? socket.data.user.name : 'Secretário'
      };
    }

    saveData();
    console.log(`📝 Pesquisa/Nota atualizada para o membro "${cleanName}" por ${socket.data.user.name}`);
    socket.emit('success_message', `Pesquisa de identificação de "${cleanName}" salva com sucesso.`);
    broadcastState();
  });

  // 20.2 Excluir Pesquisa / Nota de Membro
  socket.on('delete_member_survey', ({ memberName }) => {
    if (!requireRole(['secretario', 'pastor'])) return;
    if (!memberName) return;

    if (state.memberSurveys) {
      delete state.memberSurveys[memberName.trim()];
      delete state.memberSurveys[normalizeText(memberName.trim())];
      saveData();
      broadcastState();
      socket.emit('success_message', `Nota da pesquisa de "${memberName}" removida.`);
    }
  });

  // 21. Gerenciamento de Usuários
  socket.on('create_user', ({ username, name, role, password }) => {
    if (!requireRole(['pastor', 'secretario'])) return;
    if (!username || !name || !password) {
      return socket.emit('error_message', 'Preencha todos os campos do usuário.');
    }

    const cleanUsername = username.trim().toLowerCase();
    if (state.users.some(u => u.username === cleanUsername)) {
      return socket.emit('error_message', 'Nome de usuário já existe.');
    }

    state.users.push({
      username: cleanUsername,
      name: name.trim(),
      role: role || 'membro',
      password: password.trim()
    });

    broadcastState();
  });

  socket.on('delete_user', ({ username }) => {
    if (!requireRole(['pastor'])) {
      return socket.emit('error_message', 'Apenas o Pastor pode excluir usuários.');
    }

    if (username === 'pastor') {
      return socket.emit('error_message', 'Não é possível excluir o pastor principal.');
    }

    state.users = state.users.filter(u => u.username !== username);
    broadcastState();
  });

  socket.on('update_user_password', ({ username, newPassword }) => {
    if (!requireRole(['pastor', 'secretario'])) return;
    const user = state.users.find(u => u.username === username);
    if (user && newPassword) {
      user.password = newPassword.trim();
      user.passwordChanged = true;
      saveData();
      broadcastState();
      socket.emit('success_message', `Senha de ${user.name} atualizada com sucesso.`);
    }
  });

  // 21.1 Abertura / Liberação de Entrada da Comissão pelo Pastor (Portaria Pastoral)
  socket.on('toggle_session_open', ({ isOpen }) => {
    if (!requireRole(['pastor', 'secretario'])) return;
    state.isSessionOpen = !!isOpen;
    saveData();
    const statusMsg = state.isSessionOpen 
      ? '🟢 A Comissão foi ABERTA pelo Pastor! Os membros já podem fazer login.' 
      : '🔴 A Comissão foi FECHADA pelo Pastor (login de membros bloqueado).';
    console.log(`🏛️ Portaria Pastoral: ${statusMsg}`);
    io.emit('success_message', statusMsg);
    broadcastState();
  });

  // 21.2 Troca de Senha Pessoal pelo Próprio Membro (Sigilo Absoluto)
  socket.on('change_my_password', ({ currentPassword, newPassword }, callback) => {
    const user = socket.data && socket.data.user;
    if (!user) return callback && callback({ success: false, message: 'Usuário não conectado.' });

    const target = state.users.find(u => u.username === user.username);
    if (!target) return callback && callback({ success: false, message: 'Usuário não encontrado.' });

    if (target.password !== currentPassword) {
      return callback && callback({ success: false, message: 'A senha atual informada está incorreta.' });
    }

    if (!newPassword || newPassword.trim().length < 3) {
      return callback && callback({ success: false, message: 'A nova senha deve ter no mínimo 3 caracteres.' });
    }

    target.password = newPassword.trim();
    target.passwordChanged = true;
    user.password = target.password;
    user.passwordChanged = true;
    saveData();
    console.log(`🔑 Senha pessoal alterada com sucesso pelo usuário: ${user.name}`);
    callback && callback({ success: true, message: 'Sua senha pessoal foi alterada com sucesso! Guarde-a com segurança.' });
  });

  // 22. Configurações da Igreja / Reunião (Nome, Data e Horário)
  socket.on('update_meeting_info', ({ churchName, meetingDate, meetingTime }) => {
    if (!requireRole(['pastor', 'secretario'])) return;
    if (churchName) state.churchName = churchName.trim();
    if (meetingDate) state.meetingDate = meetingDate;
    if (meetingTime) state.meetingTime = meetingTime;
    saveData();
    broadcastState();
    socket.emit('success_message', 'Dados da reunião atualizados com sucesso.');
  });

  // 23. Reset Geral da Reunião (Iniciar do Zero)
  socket.on('reset_meeting', () => {
    if (!requireRole(['pastor', 'secretario'])) return;

    state.activeCargoId = null;
    state.activeRound = 1;
    state.sessionStatus = 'IDLE';
    state.candidates = [];
    state.currentSuggestion = null;
    state.votes = {};
    state.lastResult = null;
    state.history = {};
    state.indicationsByCargo = {};
    state.targetAnciaosCount = 3;
    state.churchMembers = [...OFFICIAL_CHURCH_MEMBERS];
    state.cargos = JSON.parse(JSON.stringify(DEFAULT_CARGOS));

    saveData();
    console.log(`⚠️ Comissão de Nomeações reiniciada do ZERO por: ${socket.data.user.name} (${socket.data.user.role})`);

    io.emit('session_reset_to_zero', { resetBy: socket.data.user.name });
    io.emit('success_message', 'A Comissão de Nomeações foi reiniciada do ZERO com sucesso! Todos os votos e cargos foram limpos para a eleição oficial.');
    broadcastState();
  });

  socket.on('disconnect', () => {});
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`=======================================================`);
  console.log(`🏛️ SISTEMA DE VOTAÇÃO DA COMISSÃO DE NOMEAÇÕES (IASD)`);
  console.log(`📍 IASD Vila Edna (Associação Paulista Sudeste) - 77 Membros`);
  console.log(`📡 Servidor ativo na porta: http://localhost:${PORT}`);
  console.log(`=======================================================`);
});
