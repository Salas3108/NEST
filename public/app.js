//const API_URL = 'http://localhost:3000';

// TODO Décommenter pour l'exercice 5 (n'oubliez pas de commenter la ligne au dessus)
const API_URL = window.location.origin;


let token = localStorage.getItem('token');
let currentUser = null;
let bots = [];


function init() {
    if (token) {
        loadUser();
    }
    setupEventListeners();
    startAutoRefresh();
}


function setupEventListeners() {
    ['loginUsername', 'loginPassword'].forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            input.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') login();
            });
        }
    });

    ['signupUsername', 'signupPassword'].forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            input.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') signup();
            });
        }
    });
}


function startAutoRefresh() {
    setInterval(() => {
        if (token && currentUser && document.getElementById('gameSection').classList.contains('active')) {
            loadPlayers();
            loadPendingDuels();
            loadHistory();
            loadLeaderboard();
        }
    }, 5000);
}

async function login() {
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (!username || !password) {
        showMessage('Veuillez remplir tous les champs', 'error');
        return;
    }

    if (username.length < 3) {
        showMessage('Le nom d\'utilisateur doit contenir au moins 3 caractères', 'error');
        return;
    }

    if (password.length < 6) {
        showMessage('Le mot de passe doit contenir au moins 6 caractères', 'error');
        return;
    }

    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            token = data.access_token;
            currentUser = data.user;
            localStorage.setItem('token', token);
            showGame();
            showMessage('Connexion réussie ! Bienvenue ' + username, 'success');
        } else {
            showMessage('' + (data.message || 'Identifiants incorrects'), 'error');
        }
    } catch (error) {
        showMessage('Impossible de se connecter. Vérifiez que le serveur est démarré.', 'error');
        console.error('Erreur:', error);
    }
}

async function signup() {
    const username = document.getElementById('signupUsername').value.trim();
    const password = document.getElementById('signupPassword').value;

    if (!username || !password) {
        showMessage('Veuillez remplir tous les champs', 'error');
        return;
    }

    if (username.length < 3) {
        showMessage('Le nom d\'utilisateur doit contenir au moins 3 caractères', 'error');
        return;
    }

    if (password.length < 6) {
        showMessage('Le mot de passe doit contenir au moins 6 caractères', 'error');
        return;
    }

    try {
        const response = await fetch(`${API_URL}/auth/signup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            token = data.access_token;
            currentUser = data.user;
            localStorage.setItem('token', token);
            showGame();
            showMessage('Compte créé ! Bienvenue ' + username, 'success');
        } else {
            showMessage((data.message || 'Erreur lors de l\'inscription'), 'error');
        }
    } catch (error) {
        showMessage('Impossible de créer le compte. Vérifiez que le serveur est démarré.', 'error');
        console.error('Erreur:', error);
    }
}

function logout() {
    token = null;
    currentUser = null;
    localStorage.removeItem('token');
    document.getElementById('authSection').style.display = 'block';
    document.getElementById('gameSection').classList.remove('active');
}

async function loadUser() {
    try {
        const response = await fetch(`${API_URL}/players/me`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
            currentUser = await response.json();
            showGame();
        } else if (response.status === 401) {
            logout();
        }
    } catch (error) {
        console.error('Erreur de chargement utilisateur:', error);
    }
}

function showGame() {
    document.getElementById('authSection').style.display = 'none';
    document.getElementById('gameSection').classList.add('active');
    updateUserInfo();
    loadPlayers();
    loadPendingDuels();
    loadHistory();
    loadLeaderboard();
}


function updateUserInfo() {
    document.getElementById('username').textContent = currentUser.username;
    document.getElementById('wins').textContent = currentUser.wins;
    document.getElementById('losses').textContent = currentUser.losses;
    document.getElementById('score').textContent = currentUser.score;
}


function showMessage(message, type) {
    const authMessage = document.getElementById('authMessage');
    authMessage.innerHTML = `<div class="${type}">${message}</div>`;
    setTimeout(() => {
        authMessage.innerHTML = '';
    }, 3000);
}

function switchTab(tabName) {
    const tabs = document.querySelectorAll('.tab');
    const contents = document.querySelectorAll('.tab-content');
    
    tabs.forEach(tab => tab.classList.remove('active'));
    contents.forEach(content => content.classList.remove('active'));
    
    if (tabName === 'signup') {
        tabs[0].classList.add('active');
        document.getElementById('signupTab').classList.add('active');
    } else {
        tabs[1].classList.add('active');
        document.getElementById('loginTab').classList.add('active');
    }
}

async function loadPlayers() {
    try {
        const response = await fetch(`${API_URL}/players`);
        if (response.ok) {
            const allPlayers = await response.json();
            bots = allPlayers.filter(p => p.id !== currentUser.id);
        } else {
            console.error('Erreur chargement joueurs');
            bots = [];
        }
    } catch (error) {
        console.error('Erreur chargement joueurs:', error);
        bots = [];
    }

    renderPlayerList();
}

function renderPlayerList() {
    const playerList = document.getElementById('playerList');
    
    if (bots.length === 0) {
        playerList.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: #666;">
                <h3 style="margin-bottom: 10px;">Aucun autre joueur disponible</h3>
                <p style="margin-top: 15px; font-size: 14px; color: #999;">
                    Les autres joueurs apparaîtront ici une fois inscrits et connectés.
                </p>
            </div>
        `;
        return;
    }

    playerList.innerHTML = bots.map(player => createPlayerCard(player)).join('');
}

function createPlayerCard(player) {
    const statusColor = player.score > 50 ? '#e74c3c' : player.score > 20 ? '#f39c12' : '#27ae60';
    const level = player.score > 50 ? 'Expert' : player.score > 20 ? 'Expérimenté' : 'Débutant';
    
    return `
        <button
            onclick="challengePlayer(${player.id}, '${player.username.replace(/'/g, "\\'")}')"
            style="
                width:100%;
                text-align:left;
                padding:14px 16px;
                border-radius:10px;
                border:none;
                background: #ffffff;
                box-shadow: 0 6px 18px rgba(0,0,0,0.06);
                margin-bottom:12px;
                cursor:pointer;
                transition: transform 0.12s ease, box-shadow 0.12s ease, background 0.12s ease;
                display:flex;
                align-items:center;
                justify-content:space-between;
                color: #333;
            "
            onmouseover="this.style.transform='translateY(-3px)'; this.style.boxShadow='0 12px 30px rgba(102,126,234,0.18)'; this.style.background='#667eea'; this.querySelector('.player-name').style.color='white'; this.querySelector('.player-level').style.color='white'; this.querySelector('.player-stats').style.color='rgba(255,255,255,0.8)'; this.querySelector('.challenge-arrow').style.color='white';"
            onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 6px 18px rgba(0,0,0,0.06)'; this.style.background='#ffffff'; this.querySelector('.player-name').style.color='#333'; this.querySelector('.player-level').style.color='${statusColor}'; this.querySelector('.player-stats').style.color='#999'; this.querySelector('.challenge-arrow').style.color='#667eea';"
        >
            <div style="flex:1;">
                <div class="player-name" style="font-weight:700; font-size:16px; margin-bottom:4px; color:#333;">${player.username}</div>
                <div class="player-level" style="font-size:12px; color:${statusColor}; font-weight:600;">
                    ${level} (${player.score} pts)
                </div>
                <div class="player-stats" style="font-size:11px; color:#999; margin-top:6px;">
                    ${player.wins}V / ${player.losses}D
                </div>
            </div>
            <div class="challenge-arrow" style="margin-left:12px; font-weight:700; color:#667eea; font-size:14px;">
                Défier ➤
            </div>
        </button>
    `;
}

async function challengePlayer(playerId, playerName) {
    try {
        const response = await fetch(`${API_URL}/duels/challenge/${playerId}`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const duel = await response.json();

        if (response.ok) {
            showMessage(`Duel créé contre ${playerName} ! Jouez votre action.`, 'success');
            loadPendingDuels();
        } else {
            showMessage(duel.message || 'Impossible de créer le duel', 'error');
        }
    } catch (error) {
        showMessage('Erreur lors de la création du duel', 'error');
        console.error('Erreur:', error);
    }
}


async function playAction(duelId, action) {
    try {
        const response = await fetch(`${API_URL}/duels/${duelId}/play`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ action })
        });

        const result = await response.json();

        if (response.ok) {
            if (result.winnerId !== undefined) {
                showDuelResult(result);
                await loadUser();
                loadHistory();
                loadLeaderboard();
            } else {
                showMessage('✅ Action jouée ! En attente de l\'adversaire...', 'success');
            }
            loadPendingDuels();
        } else {
            showMessage((result.message || 'Erreur lors du jeu'), 'error');
        }
    } catch (error) {
        showMessage('Erreur lors de l\'action', 'error');
        console.error('Erreur:', error);
    }
}

async function loadPendingDuels() {
    try {
        const response = await fetch(`${API_URL}/duels/pending`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const duels = await response.json();
        const pendingDiv = document.getElementById('pendingDuels');

        if (duels.length === 0) {
            pendingDiv.innerHTML = '<p style="text-align: center; color: #666; padding: 20px;">Aucun duel actif. Lancez un duel pour commencer !</p>';
            return;
        }

        pendingDiv.innerHTML = duels.map(duel => createDuelCard(duel)).join('');
    } catch (error) {
        console.error('Erreur chargement duels:', error);
        document.getElementById('pendingDuels').innerHTML = 
            '<p style="color: #e74c3c; text-align: center;">Erreur de chargement des duels</p>';
    }
}

function createDuelCard(duel) {
    const isChallenger = duel.challengerId === currentUser.id;
    const opponent = isChallenger ? duel.targetUsername : duel.challengerUsername;
    const needsAction = isChallenger ? !duel.challengerAction : !duel.targetAction;
    const myAction = isChallenger ? duel.challengerAction : duel.targetAction;

    return `
        <div class="duel-item">
            <div class="duel-header">
                <span style="font-size: 16px;">
                    <strong>Vous</strong> <span class="vs">VS</span> <strong>${opponent}</strong>
                </span>
                <span style="font-size: 14px;">
                    ${needsAction ? 
                        ' <strong style="color: #e74c3c;">À vous de jouer !</strong>' : 
                        '<span style="color: #27ae60;">Action jouée : ' + getActionEmoji(myAction) + '</span>'}
                </span>
            </div>
            ${needsAction ? `
                <div class="action-buttons">
                    <button class="action-btn attack-btn" onclick="playAction(${duel.id}, 'attack')" title="Bat l'esquive">
                        ⚔️ ATTAQUE
                    </button>
                    <button class="action-btn defend-btn" onclick="playAction(${duel.id}, 'defend')" title="Bat l'attaque">
                        🛡️ DÉFENSE
                    </button>
                    <button class="action-btn dodge-btn" onclick="playAction(${duel.id}, 'dodge')" title="Bat la défense">
                        💨 ESQUIVE
                    </button>
                </div>
                <div style="margin-top: 10px; text-align: center; font-size: 12px; color: #666;">
                    Aide: Attaque bat Esquive | Esquive bat Défense | Défense bat Attaque
                </div>
            ` : `
                <p style="text-align: center; margin-top: 10px; color: #666;">
                    En attente de l'action de ${opponent}...
                </p>
            `}
        </div>
    `;
}

function showDuelResult(result) {
    const isWinner = result.winnerId === currentUser.id;
    const isDraw = result.winnerId === null;
    const resultClass = isDraw ? 'draw' : (isWinner ? 'win' : 'lose');
    
    const myAction = result.challengerId === currentUser.id ? result.challengerAction : result.targetAction;
    const opponentAction = result.challengerId === currentUser.id ? result.targetAction : result.challengerAction;
    
    let resultText = '';
    if (isDraw) {
        resultText = '🤝 Match Nul !';
    } else if (isWinner) {
        resultText = '🏆 VICTOIRE !';
    } else {
        resultText = '💀 Défaite...';
    }
    
    let message = `
        <div class="result ${resultClass}" style="margin-bottom: 20px; animation: fadeIn 0.5s;">
            <h3 style="font-size: 24px; margin-bottom: 15px;">${resultText}</h3>
            <div style="font-size: 18px; margin: 10px 0;">
                <strong>Vous :</strong> ${getActionEmoji(myAction)} 
                <span class="vs">VS</span> 
                <strong>Adversaire :</strong> ${getActionEmoji(opponentAction)}
            </div>
            ${result.bonusMessage ? `
                <div style="font-weight: bold; margin-top: 15px; font-size: 16px; padding: 10px; background: rgba(255,255,255,0.3); border-radius: 8px;">
                    ${result.bonusMessage}
                </div>
            ` : ''}
            ${result.pointsEarned ? `
                <div style="margin-top: 10px; font-size: 14px;">
                    Points gagnés : <strong>+${result.pointsEarned}</strong>
                </div>
            ` : ''}
        </div>
    `;

    const pendingDiv = document.getElementById('pendingDuels');
    pendingDiv.insertAdjacentHTML('afterbegin', message);

    setTimeout(() => {
        const resultDiv = pendingDiv.querySelector('.result');
        if (resultDiv) {
            resultDiv.style.animation = 'fadeOut 0.5s';
            setTimeout(() => {
                loadPendingDuels();
            }, 500);
        }
    }, 5000);
}

async function loadHistory() {
    try {
        const response = await fetch(`${API_URL}/duels/my-duels`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const duels = await response.json();
        const historyDiv = document.getElementById('history');

        if (duels.length === 0) {
            historyDiv.innerHTML = '<p>Aucun duel dans l\'historique</p>';
            return;
        }

        historyDiv.innerHTML = duels
            .filter(d => d.status === 'completed')
            .map(duel => createHistoryItem(duel))
            .join('');
    } catch (error) {
        console.error('Erreur chargement historique:', error);
    }
}

function createHistoryItem(duel) {
    const isWinner = duel.winnerId === currentUser.id;
    const isDraw = duel.winnerId === null;
    const resultClass = isDraw ? 'draw' : (isWinner ? 'win' : 'lose');
    const resultText = isDraw ? '🤝 Match nul' : (isWinner ? '🏆 Victoire!' : '💀 Défaite');

    return `
        <div class="duel-item">
            <div class="duel-header">
                <span>${duel.challengerUsername} <span class="vs">VS</span> ${duel.targetUsername}</span>
                <span class="${resultClass}">${resultText}</span>
            </div>
            <div style="margin-top: 10px;">
                ${duel.challengerUsername}: ${getActionEmoji(duel.challengerAction)} 
                <span class="vs">VS</span> 
                ${duel.targetUsername}: ${getActionEmoji(duel.targetAction)}
            </div>
            ${duel.bonusMessage ? `<div style="margin-top: 5px; color: #667eea; font-weight: bold;">${duel.bonusMessage}</div>` : ''}
        </div>
    `;
}

async function loadLeaderboard() {
    try {
        const response = await fetch(`${API_URL}/players/leaderboard`);
        const players = await response.json();

        const leaderboardBody = document.getElementById('leaderboard');
        leaderboardBody.innerHTML = players.map((player, index) => `
            <tr>
                <td class="rank">#${index + 1}</td>
                <td>${player.username}${player.id === currentUser.id ? ' (Vous)' : ''}</td>
                <td>${player.score}</td>
                <td>${player.wins}/${player.losses}</td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Erreur chargement classement:', error);
    }
}

function getActionEmoji(action) {
    const emojis = {
        'attack': '⚔️ Attaque',
        'defend': '🛡️ Défense',
        'dodge': '💨 Esquive'
    };
    return emojis[action] || action;
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
