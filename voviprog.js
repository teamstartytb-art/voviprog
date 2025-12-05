/* ========================================
   VOVIPROG - APPLICATION VOVINAM VIET VO DAO
   Créé par Gwenviet
   Version 2.0.1 - Firebase Edition
   Date: 2025-12-05
   ======================================== */

// ==================== CONFIGURATION FIREBASE ====================
// Import Firebase modules
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyDKsfXgeFuylEMF-914JoAP-vipMNrNAio",
    authDomain: "voviprog-app.firebaseapp.com",
    projectId: "voviprog-app",
    storageBucket: "voviprog-app.firebasestorage.app",
    messagingSenderId: "152801137366",
    appId: "1:152801137366:web:319452682a4c9fccd5af77"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);



// ==================== CONFIGURATION APPLICATION ====================
var APP_CONFIG = {
    appName: 'VoviProg',
    version: '2.0.1',
    company: 'Gwenviet',
    maxGuestTechniques: 3,
    codeLength: 7,
    storageKeys: {
        localUser: 'voviprog_local_user',
        localProgress: 'voviprog_local_progress',
        offlineQueue: 'voviprog_offline_queue',
        currentUser: 'voviprog_current_user',
        users: 'voviprog_users',
        accessCodes: 'voviprog_access_codes'
    },
    // Codes par défaut qui fonctionnent sans Firebase
    defaultCodes: {
        // Codes admin
        '2H8VC41': { type: 'admin', used: false },
        '2K65GV9': { type: 'admin', used: false },
        's@jk-j92b-b8hz-a#-6': { type: 'admin', used: false },
        // Codes enfants
        'GWV2024': { type: 'child', used: false },
        'GWV2025': { type: 'child', used: false },
        'VOVI001': { type: 'child', used: false },
        'VOVI002': { type: 'child', used: false },
        'VOVI003': { type: 'child', used: false },
        // Codes adultes
        'ADULT01': { type: 'adult', used: false },
        'ADULT02': { type: 'adult', used: false },
        // Codes enseignants
        'TEACH01': { type: 'teacher', used: false },
        'TEACH02': { type: 'teacher', used: false }
    }
};

// ==================== TYPES DE COMPTES ====================
var ACCOUNT_TYPES = {
    GUEST: 'guest',
    CHILD: 'child',      // Programme junior uniquement
    ADULT: 'adult',      // Programme adulte uniquement
    TEACHER: 'teacher',  // Accès complet, pas de validation
    ADMIN: 'admin'       // Accès complet + gestion
};

// ==================== TYPES DE PROGRAMMES ====================
var PROGRAM_TYPES = {
    JUNIOR: 'junior',
    ADULT: 'adult'
};

// ==================== ÉTAT GLOBAL DE L'APPLICATION ====================
var AppState = {
    // Firebase instances
    db: null,
    auth: null,
    
    // Utilisateur courant
    currentUser: null,
    
    // Navigation
    currentScreen: 'authScreen',
    currentGrade: null,
    currentModule: null,
    currentTechnique: null,
    currentProgramType: null,
    
    // Données en cache
    programData: {
        junior: {},
        adult: {}
    },
    accessCodes: [],
    allUsers: [],
    
    // État de connexion
    isOnline: navigator.onLine,
    isInitialized: false,
    
    // Listeners Firebase
    unsubscribers: []
};

// ==================== CLASSE FIREBASE MANAGER ====================
class FirebaseManager {
    constructor() {
        this.app = null;
        this.db = null;
        this.auth = null;
        this.isInitialized = false;
    }
    
    async initialize() {
        try {
            // Vérifier si Firebase est chargé
            if (typeof firebase === 'undefined') {
                console.warn('Firebase SDK non chargé, mode hors-ligne activé');
                return false;
            }
            
            // Initialiser Firebase
            if (!firebase.apps.length) {
                this.app = firebase.initializeApp(firebaseConfig);
            } else {
                this.app = firebase.apps[0];
            }
            
            this.db = firebase.firestore();
            this.auth = firebase.auth();
            
            // Activer la persistance hors-ligne
            await this.db.enablePersistence({ synchronizeTabs: true })
                .catch(err => {
                    if (err.code === 'failed-precondition') {
                        console.warn('Persistance désactivée: plusieurs onglets ouverts');
                    } else if (err.code === 'unimplemented') {
                        console.warn('Persistance non supportée par ce navigateur');
                    }
                });
            
            this.isInitialized = true;
            AppState.db = this.db;
            AppState.auth = this.auth;
            
            console.log('Firebase initialisé avec succès');
            return true;
            
        } catch (error) {
            console.error('Erreur initialisation Firebase:', error);
            return false;
        }
    }
    
    // ==================== GESTION DES UTILISATEURS ====================
    
    async createUser(userData) {
        if (!this.isInitialized) return this.handleOffline('createUser', userData);
        
        try {
            const userRef = this.db.collection('users').doc(userData.id);
            await userRef.set({
                ...userData,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                lastLogin: firebase.firestore.FieldValue.serverTimestamp()
            });
            return { success: true, data: userData };
        } catch (error) {
            console.error('Erreur création utilisateur:', error);
            return { success: false, error: error.message };
        }
    }
    
    async getUser(userId) {
        if (!this.isInitialized) return this.getLocalUser(userId);
        
        try {
            const doc = await this.db.collection('users').doc(userId).get();
            if (doc.exists) {
                return { success: true, data: { id: doc.id, ...doc.data() } };
            }
            return { success: false, error: 'Utilisateur non trouvé' };
        } catch (error) {
            console.error('Erreur récupération utilisateur:', error);
            return { success: false, error: error.message };
        }
    }
    
    async getUserByEmail(email) {
        if (!this.isInitialized) return this.getLocalUserByEmail(email);
        
        try {
            const snapshot = await this.db.collection('users')
                .where('email', '==', email.toLowerCase())
                .limit(1)
                .get();
            
            if (!snapshot.empty) {
                const doc = snapshot.docs[0];
                return { success: true, data: { id: doc.id, ...doc.data() } };
            }
            return { success: false, error: 'Utilisateur non trouvé' };
        } catch (error) {
            console.error('Erreur recherche utilisateur:', error);
            return { success: false, error: error.message };
        }
    }
    
    async updateUser(userId, updates) {
        if (!this.isInitialized) return this.handleOffline('updateUser', { userId, updates });
        
        try {
            await this.db.collection('users').doc(userId).update({
                ...updates,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            return { success: true };
        } catch (error) {
            console.error('Erreur mise à jour utilisateur:', error);
            return { success: false, error: error.message };
        }
    }
    
    async getAllUsers() {
        if (!this.isInitialized) return { success: true, data: [] };
        
        try {
            const snapshot = await this.db.collection('users').get();
            const users = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            return { success: true, data: users };
        } catch (error) {
            console.error('Erreur récupération utilisateurs:', error);
            return { success: false, error: error.message };
        }
    }
    
    async deleteUser(userId) {
        if (!this.isInitialized) return { success: false, error: 'Hors ligne' };
        
        try {
            await this.db.collection('users').doc(userId).delete();
            return { success: true };
        } catch (error) {
            console.error('Erreur suppression utilisateur:', error);
            return { success: false, error: error.message };
        }
    }
    
    // ==================== GESTION DES CODES D'ACCÈS ====================
    
    async createAccessCode(codeData) {
        if (!this.isInitialized) return { success: false, error: 'Hors ligne' };
        
        try {
            const codeRef = this.db.collection('accessCodes').doc(codeData.code);
            await codeRef.set({
                ...codeData,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            return { success: true, data: codeData };
        } catch (error) {
            console.error('Erreur création code:', error);
            return { success: false, error: error.message };
        }
    }
    
    async getAccessCode(code) {
        if (!this.isInitialized) return { success: false, error: 'Hors ligne' };
        
        try {
            const doc = await this.db.collection('accessCodes').doc(code.toUpperCase()).get();
            if (doc.exists) {
                return { success: true, data: { code: doc.id, ...doc.data() } };
            }
            return { success: false, error: 'Code non trouvé' };
        } catch (error) {
            console.error('Erreur récupération code:', error);
            return { success: false, error: error.message };
        }
    }
    
    async useAccessCode(code, userId) {
        if (!this.isInitialized) return { success: false, error: 'Hors ligne' };
        
        try {
            await this.db.collection('accessCodes').doc(code.toUpperCase()).update({
                used: true,
                usedBy: userId,
                usedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            return { success: true };
        } catch (error) {
            console.error('Erreur utilisation code:', error);
            return { success: false, error: error.message };
        }
    }
    
    async getAllAccessCodes() {
        if (!this.isInitialized) return { success: true, data: [] };
        
        try {
            const snapshot = await this.db.collection('accessCodes').get();
            const codes = snapshot.docs.map(doc => ({ code: doc.id, ...doc.data() }));
            return { success: true, data: codes };
        } catch (error) {
            console.error('Erreur récupération codes:', error);
            return { success: false, error: error.message };
        }
    }
    
    async deleteAccessCode(code) {
        if (!this.isInitialized) return { success: false, error: 'Hors ligne' };
        
        try {
            await this.db.collection('accessCodes').doc(code).delete();
            return { success: true };
        } catch (error) {
            console.error('Erreur suppression code:', error);
            return { success: false, error: error.message };
        }
    }
    
    // ==================== GESTION DU PROGRAMME ====================
    
    async saveProgram(programType, programData) {
        if (!this.isInitialized) return this.handleOffline('saveProgram', { programType, programData });
        
        try {
            const programRef = this.db.collection('programs').doc(programType);
            await programRef.set({
                data: programData,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            return { success: true };
        } catch (error) {
            console.error('Erreur sauvegarde programme:', error);
            return { success: false, error: error.message };
        }
    }
    
    async getProgram(programType) {
        if (!this.isInitialized) return { success: true, data: null };
        
        try {
            const doc = await this.db.collection('programs').doc(programType).get();
            if (doc.exists) {
                return { success: true, data: doc.data().data };
            }
            return { success: true, data: null };
        } catch (error) {
            console.error('Erreur récupération programme:', error);
            return { success: false, error: error.message };
        }
    }
    
    // ==================== LISTENERS TEMPS RÉEL ====================
    
    subscribeToProgram(programType, callback) {
        if (!this.isInitialized) return () => {};
        
        const unsubscribe = this.db.collection('programs').doc(programType)
            .onSnapshot(doc => {
                if (doc.exists) {
                    callback(doc.data().data);
                }
            }, error => {
                console.error('Erreur listener programme:', error);
            });
        
        AppState.unsubscribers.push(unsubscribe);
        return unsubscribe;
    }
    
    subscribeToUser(userId, callback) {
        if (!this.isInitialized) return () => {};
        
        const unsubscribe = this.db.collection('users').doc(userId)
            .onSnapshot(doc => {
                if (doc.exists) {
                    callback({ id: doc.id, ...doc.data() });
                }
            }, error => {
                console.error('Erreur listener utilisateur:', error);
            });
        
        AppState.unsubscribers.push(unsubscribe);
        return unsubscribe;
    }
    
    // ==================== GESTION HORS-LIGNE ====================
    
    handleOffline(action, data) {
        console.log('Mode hors-ligne:', action);
        
        // Ajouter à la file d'attente
        const queue = JSON.parse(localStorage.getItem(APP_CONFIG.storageKeys.offlineQueue) || '[]');
        queue.push({ action, data, timestamp: Date.now() });
        localStorage.setItem(APP_CONFIG.storageKeys.offlineQueue, JSON.stringify(queue));
        
        return { success: false, error: 'Hors ligne - Action mise en file d\'attente' };
    }
    
    getLocalUser(userId) {
        const localData = localStorage.getItem(APP_CONFIG.storageKeys.localUser);
        if (localData) {
            const user = JSON.parse(localData);
            if (user.id === userId) {
                return { success: true, data: user };
            }
        }
        return { success: false, error: 'Utilisateur non trouvé localement' };
    }
    
    getLocalUserByEmail(email) {
        const localData = localStorage.getItem(APP_CONFIG.storageKeys.localUser);
        if (localData) {
            const user = JSON.parse(localData);
            if (user.email === email.toLowerCase()) {
                return { success: true, data: user };
            }
        }
        return { success: false, error: 'Utilisateur non trouvé localement' };
    }
    
    async syncOfflineQueue() {
        if (!this.isInitialized) return;
        
        const queue = JSON.parse(localStorage.getItem(APP_CONFIG.storageKeys.offlineQueue) || '[]');
        if (queue.length === 0) return;
        
        console.log('Synchronisation de', queue.length, 'actions hors-ligne');
        
        for (const item of queue) {
            try {
                switch (item.action) {
                    case 'updateUser':
                        await this.updateUser(item.data.userId, item.data.updates);
                        break;
                    case 'saveProgram':
                        await this.saveProgram(item.data.programType, item.data.programData);
                        break;
                }
            } catch (error) {
                console.error('Erreur sync action:', error);
            }
        }
        
        localStorage.setItem(APP_CONFIG.storageKeys.offlineQueue, '[]');
    }
    
    // Nettoyage
    cleanup() {
        AppState.unsubscribers.forEach(unsub => unsub());
        AppState.unsubscribers = [];
    }
}

// Instance globale
var firebaseManager = new FirebaseManager();

// ==================== UTILITAIRES ====================

var Utils = {
    // Génération d'ID unique
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    },
    
    // Génération de code d'accès (7 caractères)
    generateAccessCode() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let code = '';
        for (let i = 0; i < APP_CONFIG.codeLength; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return code;
    },
    
    // Hash simple de mot de passe (pour démo - utiliser bcrypt en prod)
    hashPassword(password) {
        let hash = 0;
        for (let i = 0; i < password.length; i++) {
            const char = password.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return hash.toString();
    },
    
    // Validation email
    isValidEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    },
    
    // Extraction ID YouTube
    extractYoutubeId(url) {
        if (!url) return null;
        url = url.trim();
        
        const patterns = [
            /(?:https?:\/\/)?(?:www\.)?youtube\.com\/watch\?v=([^&\s]+)/,
            /(?:https?:\/\/)?(?:www\.)?youtube\.com\/embed\/([^?\s]+)/,
            /(?:https?:\/\/)?(?:www\.)?youtu\.be\/([^?\s]+)/,
            /(?:https?:\/\/)?(?:www\.)?youtube\.com\/shorts\/([^?\s]+)/
        ];
        
        for (const pattern of patterns) {
            const match = url.match(pattern);
            if (match && match[1]) {
                return match[1].substring(0, 11);
            }
        }
        
        if (/^[a-zA-Z0-9_-]{11}$/.test(url)) {
            return url;
        }
        
        return null;
    },
    
    // Formatage de date
    formatDate(timestamp) {
        if (!timestamp) return 'N/A';
        
        let date;
        if (timestamp.toDate) {
            date = timestamp.toDate();
        } else if (timestamp instanceof Date) {
            date = timestamp;
        } else {
            date = new Date(timestamp);
        }
        
        return date.toLocaleDateString('fr-FR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    },
    
    // Délai async
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    },
    
    // Debounce
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },
    
    // Sanitize HTML
    sanitizeHTML(str) {
        if (!str) return '';
        return str.replace(/[&<>"']/g, match => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[match]));
    },
    
    // Deep clone
    deepClone(obj) {
        return JSON.parse(JSON.stringify(obj));
    },
    
    // Vérification type de compte
    canAccessProgram(accountType, programType) {
        if (accountType === ACCOUNT_TYPES.ADMIN || accountType === ACCOUNT_TYPES.TEACHER) {
            return true;
        }
        if (accountType === ACCOUNT_TYPES.CHILD && programType === PROGRAM_TYPES.JUNIOR) {
            return true;
        }
        if (accountType === ACCOUNT_TYPES.ADULT && programType === PROGRAM_TYPES.ADULT) {
            return true;
        }
        return false;
    },
    
    // Vérification admin
    isAdmin(user) {
        return user && user.accountType === ACCOUNT_TYPES.ADMIN;
    },
    
    // Vérification professeur ou admin
    isTeacherOrAdmin(user) {
        return user && (user.accountType === ACCOUNT_TYPES.ADMIN || user.accountType === ACCOUNT_TYPES.TEACHER);
    }
};

// ==================== GESTION DES ÉVÉNEMENTS ====================

var EventBus = {
    events: {},
    
    on(event, callback) {
        if (!this.events[event]) {
            this.events[event] = [];
        }
        this.events[event].push(callback);
        
        // Retourner une fonction pour se désabonner
        return () => {
            this.events[event] = this.events[event].filter(cb => cb !== callback);
        };
    },
    
    emit(event, data) {
        if (this.events[event]) {
            this.events[event].forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error(`Erreur dans listener ${event}:`, error);
                }
            });
        }
    },
    
    off(event, callback) {
        if (this.events[event]) {
            if (callback) {
                this.events[event] = this.events[event].filter(cb => cb !== callback);
            } else {
                delete this.events[event];
            }
        }
    }
};

// Événements disponibles
var EVENTS = {
    USER_LOGIN: 'user:login',
    USER_LOGOUT: 'user:logout',
    USER_UPDATE: 'user:update',
    PROGRAM_UPDATE: 'program:update',
    TECHNIQUE_VALIDATED: 'technique:validated',
    TECHNIQUE_INVALIDATED: 'technique:invalidated',
    BADGE_EARNED: 'badge:earned',
    SCREEN_CHANGE: 'screen:change',
    NOTIFICATION: 'notification',
    ONLINE_STATUS: 'online:status'
};

// ==================== GESTION DE LA CONNEXION ====================

window.addEventListener('online', () => {
    AppState.isOnline = true;
    EventBus.emit(EVENTS.ONLINE_STATUS, true);
    Notifications.show('Connexion rétablie', 'success');
    
    // Synchroniser la file d'attente hors-ligne
    firebaseManager.syncOfflineQueue();
});

window.addEventListener('offline', () => {
    AppState.isOnline = false;
    EventBus.emit(EVENTS.ONLINE_STATUS, false);
    Notifications.show('Mode hors-ligne activé', 'warning');
});

// ==================== SYSTÈME DE NOTIFICATIONS ====================

var Notifications = {
    show(message, type = 'info', duration = 5000) {
        // Supprimer les notifications existantes
        document.querySelectorAll('.notification').forEach(n => n.remove());
        
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        
        const icons = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️'
        };
        
        notification.innerHTML = `
            <span class="notification-icon">${icons[type] || icons.info}</span>
            <span class="notification-message">${Utils.sanitizeHTML(message)}</span>
            <button class="notification-close" onclick="this.parentElement.remove()">×</button>
        `;
        
        document.body.appendChild(notification);
        
        // Animation d'entrée
        requestAnimationFrame(() => {
            notification.classList.add('show');
        });
        
        // Auto-suppression
        if (duration > 0) {
            setTimeout(() => {
                notification.classList.remove('show');
                setTimeout(() => notification.remove(), 300);
            }, duration);
        }
        
        EventBus.emit(EVENTS.NOTIFICATION, { message, type });
    },
    
    success(message, duration) {
        this.show(message, 'success', duration);
    },
    
    error(message, duration) {
        this.show(message, 'error', duration);
    },
    
    warning(message, duration) {
        this.show(message, 'warning', duration);
    },
    
    info(message, duration) {
        this.show(message, 'info', duration);
    }
};

// ==================== ÉCRAN DE CHARGEMENT ====================

var Loading = {
    show(message = 'Chargement...') {
        let overlay = document.getElementById('loadingOverlay');
        
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'loadingOverlay';
            overlay.className = 'loading-overlay';
            overlay.innerHTML = `
                <div class="loading-spinner"></div>
                <div class="loading-text">${Utils.sanitizeHTML(message)}</div>
            `;
            document.body.appendChild(overlay);
        } else {
            overlay.querySelector('.loading-text').textContent = message;
            overlay.style.display = 'flex';
        }
    },
    
    hide() {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            overlay.style.display = 'none';
        }
    },
    
    updateMessage(message) {
        const text = document.querySelector('#loadingOverlay .loading-text');
        if (text) {
            text.textContent = message;
        }
    }
};

console.log('✅ Partie 1/6 chargée: Configuration et Utilitaires');
// ==================== SYSTÈME DE BADGES ====================

var BADGES = {
    // ===== BADGES DE PROGRESSION =====
    progress_25: {
        id: 'progress_25',
        name: '25% du programme',
        description: 'Compléter 25% des techniques de votre programme',
        icon: '🎯',
        category: 'progression',
        checkCondition: (user) => BadgeManager.calculateProgress(user) >= 25
    },
    progress_50: {
        id: 'progress_50',
        name: '50% du programme',
        description: 'Compléter 50% des techniques de votre programme',
        icon: '📊',
        category: 'progression',
        checkCondition: (user) => BadgeManager.calculateProgress(user) >= 50
    },
    progress_75: {
        id: 'progress_75',
        name: '75% du programme',
        description: 'Compléter 75% des techniques de votre programme',
        icon: '🚀',
        category: 'progression',
        checkCondition: (user) => BadgeManager.calculateProgress(user) >= 75
    },
    progress_100: {
        id: 'progress_100',
        name: 'Programme complet',
        description: 'Compléter 100% des techniques de votre programme',
        icon: '🏆',
        category: 'progression',
        checkCondition: (user) => BadgeManager.calculateProgress(user) >= 100
    },
    
    // ===== BADGES PREMIÈRE TECHNIQUE =====
    first_technique: {
        id: 'first_technique',
        name: 'Première technique',
        description: 'Valider votre première technique',
        icon: '🌟',
        category: 'progression',
        checkCondition: (user) => (user.completedTechniques?.length || 0) >= 1
    },
    
    // ===== BADGES NOMBRE DE TECHNIQUES =====
    ten_techniques: {
        id: 'ten_techniques',
        name: 'Apprenti',
        description: 'Valider 10 techniques',
        icon: '🥉',
        category: 'progression',
        checkCondition: (user) => (user.completedTechniques?.length || 0) >= 10
    },
    twenty_five_techniques: {
        id: 'twenty_five_techniques',
        name: 'Pratiquant confirmé',
        description: 'Valider 25 techniques',
        icon: '🥈',
        category: 'progression',
        checkCondition: (user) => (user.completedTechniques?.length || 0) >= 25
    },
    fifty_techniques: {
        id: 'fifty_techniques',
        name: 'Expert',
        description: 'Valider 50 techniques',
        icon: '🥇',
        category: 'progression',
        checkCondition: (user) => (user.completedTechniques?.length || 0) >= 50
    },
    hundred_techniques: {
        id: 'hundred_techniques',
        name: 'Maître',
        description: 'Valider 100 techniques',
        icon: '👑',
        category: 'progression',
        checkCondition: (user) => (user.completedTechniques?.length || 0) >= 100
    },
    
    // ===== BADGES CEINTURES JUNIOR =====
    grade_tu_ve_complete: {
        id: 'grade_tu_ve_complete',
        name: 'Tu Ve complété',
        description: 'Compléter la ceinture bleu clair',
        icon: '🔵',
        category: 'grades',
        checkCondition: (user) => BadgeManager.isGradeComplete(user, 'tu_ve')
    },
    grade_nhap_mon_complete: {
        id: 'grade_nhap_mon_complete',
        name: 'Nhap Mon complété',
        description: 'Compléter la ceinture bleu clair supérieure',
        icon: '💫',
        category: 'grades',
        checkCondition: (user) => BadgeManager.isGradeComplete(user, 'nhap_mon')
    },
    grade_bleu_fonce: {
        id: 'grade_bleu_fonce',
        name: 'Ceinture bleu foncé',
        description: 'Atteindre la ceinture bleu foncé',
        icon: '🔷',
        category: 'grades',
        checkCondition: (user) => BadgeManager.hasUnlockedGrade(user, 'chuan_lam_dai')
    },
    grade_bleu_fonce_sup: {
        id: 'grade_bleu_fonce_sup',
        name: 'Bleu foncé supérieur',
        description: 'Compléter la ceinture bleu foncé supérieure',
        icon: '💎',
        category: 'grades',
        checkCondition: (user) => BadgeManager.isGradeComplete(user, 'thuong_lam_dai')
    },
    grade_noir_junior: {
        id: 'grade_noir_junior',
        name: 'Ceinture noire Junior',
        description: 'Atteindre le niveau ceinture noire junior',
        icon: '⬛',
        category: 'grades',
        checkCondition: (user) => BadgeManager.hasUnlockedGrade(user, 'chuan_huyen_dai')
    },
    
    // ===== BADGES CEINTURES ADULTE =====
    grade_lam_dai_adult: {
        id: 'grade_lam_dai_adult',
        name: 'Ceinture bleue adulte',
        description: 'Compléter le niveau ceinture bleue (adulte)',
        icon: '🔵',
        category: 'grades',
        checkCondition: (user) => BadgeManager.isGradeComplete(user, 'lam_dai_3_adult')
    },
    grade_jaune_adult: {
        id: 'grade_jaune_adult',
        name: 'Ceinture jaune',
        description: 'Atteindre la ceinture jaune (adulte)',
        icon: '🟡',
        category: 'grades',
        checkCondition: (user) => BadgeManager.hasUnlockedGrade(user, 'hoang_dai')
    },
    
    // ===== BADGES ENGAGEMENT =====
    first_login: {
        id: 'first_login',
        name: 'Bienvenue',
        description: 'Se connecter pour la première fois',
        icon: '👋',
        category: 'engagement',
        checkCondition: (user) => user.loginCount >= 1
    },
    regular_login: {
        id: 'regular_login',
        name: 'Régulier',
        description: 'Se connecter 7 jours de suite',
        icon: '📅',
        category: 'engagement',
        checkCondition: (user) => (user.consecutiveLogins || 0) >= 7
    },
    perseverance: {
        id: 'perseverance',
        name: 'Persévérance',
        description: 'Se connecter 30 jours de suite',
        icon: '💪',
        category: 'engagement',
        checkCondition: (user) => (user.consecutiveLogins || 0) >= 30
    },
    dedication: {
        id: 'dedication',
        name: 'Dévouement',
        description: 'Atteindre 100 connexions totales',
        icon: '🎖️',
        category: 'engagement',
        checkCondition: (user) => (user.loginCount || 0) >= 100
    },
    
    // ===== BADGES VIDÉOS =====
    first_video: {
        id: 'first_video',
        name: 'Première vidéo',
        description: 'Visionner votre première vidéo technique',
        icon: '🎬',
        category: 'videos',
        checkCondition: (user) => (user.videosWatched || 0) >= 1
    },
    video_explorer: {
        id: 'video_explorer',
        name: 'Explorateur',
        description: 'Visionner 10 vidéos techniques',
        icon: '📺',
        category: 'videos',
        checkCondition: (user) => (user.videosWatched || 0) >= 10
    },
    video_master: {
        id: 'video_master',
        name: 'Maître des vidéos',
        description: 'Visionner 50 vidéos techniques',
        icon: '🎥',
        category: 'videos',
        checkCondition: (user) => (user.videosWatched || 0) >= 50
    },
    
    // ===== BADGES SPÉCIAUX (manuels) =====
    champion: {
        id: 'champion',
        name: 'Champion',
        description: 'Badge spécial pour performances exceptionnelles en compétition',
        icon: '🏅',
        category: 'special',
        manual: true
    },
    instructor_star: {
        id: 'instructor_star',
        name: 'Étoile du cours',
        description: 'Badge attribué par l\'instructeur pour excellence',
        icon: '⭐',
        category: 'special',
        manual: true
    },
    helper: {
        id: 'helper',
        name: 'Entraide',
        description: 'Aide régulièrement les autres élèves',
        icon: '🤝',
        category: 'special',
        manual: true
    }
};

// ==================== GESTIONNAIRE DE BADGES ====================

var BadgeManager = {
    // Calculer la progression totale de l'utilisateur
    calculateProgress(user) {
        if (!user || !user.completedTechniques) return 0;
        
        const programType = user.accountType === ACCOUNT_TYPES.CHILD ? PROGRAM_TYPES.JUNIOR : PROGRAM_TYPES.ADULT;
        const program = AppState.programData[programType];
        
        if (!program || Object.keys(program).length === 0) return 0;
        
        let totalTechniques = 0;
        let completedCount = 0;
        
        // Compter les techniques accessibles selon le type de compte
        for (const grade of Object.values(program)) {
            if (!grade.modules) continue;
            
            for (const module of Object.values(grade.modules)) {
                if (!module.techniques) continue;
                
                for (const tech of module.techniques) {
                    totalTechniques++;
                    if (user.completedTechniques.includes(tech.id)) {
                        completedCount++;
                    }
                }
            }
        }
        
        return totalTechniques > 0 ? Math.round((completedCount / totalTechniques) * 100) : 0;
    },
    
    // Vérifier si une ceinture est complète
    isGradeComplete(user, gradeId) {
        if (!user || !user.completedTechniques) return false;
        
        const programType = user.accountType === ACCOUNT_TYPES.CHILD ? PROGRAM_TYPES.JUNIOR : PROGRAM_TYPES.ADULT;
        const program = AppState.programData[programType];
        
        if (!program || !program[gradeId]) return false;
        
        const grade = program[gradeId];
        if (!grade.modules) return false;
        
        for (const module of Object.values(grade.modules)) {
            if (!module.techniques) continue;
            
            for (const tech of module.techniques) {
                if (!user.completedTechniques.includes(tech.id)) {
                    return false;
                }
            }
        }
        
        return true;
    },
    
    // Vérifier si l'utilisateur a débloqué une ceinture
    hasUnlockedGrade(user, gradeId) {
        if (!user || !user.unlockedGrades) return false;
        return user.unlockedGrades.includes(gradeId);
    },
    
    // Vérifier tous les badges pour un utilisateur
    async checkAllBadges(user) {
        if (!user || user.accountType === ACCOUNT_TYPES.GUEST) return [];
        
        const newBadges = [];
        const currentBadges = user.badges || [];
        
        for (const [badgeId, badge] of Object.entries(BADGES)) {
            // Ignorer les badges manuels et déjà obtenus
            if (badge.manual || currentBadges.includes(badgeId)) continue;
            
            try {
                if (badge.checkCondition && badge.checkCondition(user)) {
                    newBadges.push(badgeId);
                }
            } catch (error) {
                console.error(`Erreur vérification badge ${badgeId}:`, error);
            }
        }
        
        // Si nouveaux badges, mettre à jour l'utilisateur
        if (newBadges.length > 0) {
            const allBadges = [...currentBadges, ...newBadges];
            
            await firebaseManager.updateUser(user.id, {
                badges: allBadges
            });
            
            // Notifier chaque nouveau badge
            for (const badgeId of newBadges) {
                const badge = BADGES[badgeId];
                Notifications.success(`${badge.icon} Badge obtenu : ${badge.name} !`);
                EventBus.emit(EVENTS.BADGE_EARNED, { badge, user });
            }
        }
        
        return newBadges;
    },
    
    // Attribuer un badge manuel (admin uniquement)
    async giveManualBadge(userId, badgeId) {
        const badge = BADGES[badgeId];
        if (!badge || !badge.manual) {
            return { success: false, error: 'Badge invalide ou non manuel' };
        }
        
        const userResult = await firebaseManager.getUser(userId);
        if (!userResult.success) return userResult;
        
        const user = userResult.data;
        const badges = user.badges || [];
        
        if (badges.includes(badgeId)) {
            return { success: false, error: 'Badge déjà attribué' };
        }
        
        badges.push(badgeId);
        await firebaseManager.updateUser(userId, { badges });
        
        return { success: true };
    },
    
    // Retirer un badge manuel
    async removeManualBadge(userId, badgeId) {
        const badge = BADGES[badgeId];
        if (!badge || !badge.manual) {
            return { success: false, error: 'Badge invalide ou non manuel' };
        }
        
        const userResult = await firebaseManager.getUser(userId);
        if (!userResult.success) return userResult;
        
        const user = userResult.data;
        const badges = (user.badges || []).filter(b => b !== badgeId);
        
        await firebaseManager.updateUser(userId, { badges });
        
        return { success: true };
    },
    
    // Obtenir les badges par catégorie
    getBadgesByCategory() {
        const categories = {
            progression: { name: 'Progression', badges: [] },
            grades: { name: 'Ceintures', badges: [] },
            engagement: { name: 'Engagement', badges: [] },
            videos: { name: 'Vidéos', badges: [] },
            special: { name: 'Spéciaux', badges: [] }
        };
        
        for (const [id, badge] of Object.entries(BADGES)) {
            const category = badge.category || 'progression';
            if (categories[category]) {
                categories[category].badges.push({ id, ...badge });
            }
        }
        
        return categories;
    }
};

// ==================== PROGRAMME JUNIOR COMPLET ====================

var PROGRAM_JUNIOR_DEFAULT = {
    // ===== TU VE - Ceinture bleu clair =====
    tu_ve: {
        id: "tu_ve",
        name: "Tự Vệ",
        frenchName: "Ceinture bleu clair",
        minAge: 4,
        duration: "3 mois",
        hours: 36,
        color: "bleu-clair",
        order: 1,
        unlocked: true,
        modules: {
            positions: {
                id: "positions",
                name: "Lối đứng tấn",
                frenchName: "Positions",
                techniques: [
                    { id: "j_lap_tan", name: "Lập tấn", frenchName: "Position debout", description: "Position de base debout, pieds joints", videoUrl: "", imageUrl: "" },
                    { id: "j_trung_binh_tan", name: "Trung bình tấn", frenchName: "Position centrale", description: "Position du cavalier, pieds écartés largeur d'épaules", videoUrl: "", imageUrl: "" },
                    { id: "j_dinh_tan", name: "Đinh tấn", frenchName: "Position du clou", description: "Position en T, un pied devant l'autre", videoUrl: "", imageUrl: "" },
                    { id: "j_trao_ma_tan", name: "Trảo mã tấn", frenchName: "Position du sabot", description: "Position du sabot de cheval", videoUrl: "", imageUrl: "" }
                ]
            },
            tranchants: {
                id: "tranchants",
                name: "Chém cạnh tay",
                frenchName: "Tranchants de main",
                techniques: [
                    { id: "j_chem_1", name: "Chém số 1", frenchName: "Tranchant n°1", description: "Tranchant de main de haut en bas", videoUrl: "", imageUrl: "" },
                    { id: "j_chem_2", name: "Chém số 2", frenchName: "Tranchant n°2", description: "Tranchant de main horizontal", videoUrl: "", imageUrl: "" },
                    { id: "j_chem_3", name: "Chém số 3", frenchName: "Tranchant n°3", description: "Tranchant de main remontant", videoUrl: "", imageUrl: "" },
                    { id: "j_chem_4", name: "Chém số 4", frenchName: "Tranchant n°4", description: "Tranchant de main diagonal", videoUrl: "", imageUrl: "" },
                    { id: "j_song_chem_4", name: "Song chém số 4", frenchName: "Double tranchant n°4", description: "Double tranchant de main simultané", videoUrl: "", imageUrl: "" }
                ]
            },
            coups_poing: {
                id: "coups_poing",
                name: "Đấm",
                frenchName: "Coups de poing",
                techniques: [
                    { id: "j_dam_thang", name: "Đấm thẳng", frenchName: "Coup de poing direct", description: "Coup de poing direct vers l'avant", videoUrl: "", imageUrl: "" },
                    { id: "j_dam_moc", name: "Đấm móc", frenchName: "Coup de poing crochet", description: "Coup de poing en arc horizontal", videoUrl: "", imageUrl: "" },
                    { id: "j_dam_lao", name: "Đấm lao", frenchName: "Coup de poing jeté", description: "Coup de poing jeté vers l'avant", videoUrl: "", imageUrl: "" },
                    { id: "j_dam_muc", name: "Đấm múc", frenchName: "Coup de poing remontant", description: "Uppercut, coup remontant", videoUrl: "", imageUrl: "" }
                ]
            },
            coups_pied: {
                id: "coups_pied",
                name: "Đá",
                frenchName: "Coups de pied",
                techniques: [
                    { id: "j_da_thang", name: "Đá thẳng", frenchName: "Coup de pied direct", description: "Coup de pied frontal direct", videoUrl: "", imageUrl: "" },
                    { id: "j_da_canh", name: "Đá cạnh", frenchName: "Coup de pied latéral", description: "Coup de pied de côté", videoUrl: "", imageUrl: "" },
                    { id: "j_da_tat", name: "Đá tạt", frenchName: "Coup de pied circulaire", description: "Coup de pied giflé circulaire", videoUrl: "", imageUrl: "" },
                    { id: "j_dap_ngang", name: "Đạp ngang", frenchName: "Écrasé latéral", description: "Coup de pied écrasé sur le côté", videoUrl: "", imageUrl: "" }
                ]
            },
            blocages: {
                id: "blocages",
                name: "Gạt cạnh tay",
                frenchName: "Blocages",
                techniques: [
                    { id: "j_gat_1", name: "Gạt số 1", frenchName: "Blocage n°1", description: "Blocage haut du tranchant de la main", videoUrl: "", imageUrl: "" },
                    { id: "j_gat_2", name: "Gạt số 2", frenchName: "Blocage n°2", description: "Blocage médian extérieur", videoUrl: "", imageUrl: "" },
                    { id: "j_gat_3", name: "Gạt số 3", frenchName: "Blocage n°3", description: "Blocage médian intérieur", videoUrl: "", imageUrl: "" },
                    { id: "j_gat_4", name: "Gạt số 4", frenchName: "Blocage n°4", description: "Blocage bas", videoUrl: "", imageUrl: "" }
                ]
            },
            coudes_genoux: {
                id: "coudes_genoux",
                name: "Chỏ và Gối",
                frenchName: "Coudes et Genoux",
                techniques: [
                    { id: "j_cho_1", name: "Chỏ số 1", frenchName: "Coude n°1", description: "Coup de coude horizontal", videoUrl: "", imageUrl: "" },
                    { id: "j_cho_2", name: "Chỏ số 2", frenchName: "Coude n°2", description: "Coup de coude remontant", videoUrl: "", imageUrl: "" },
                    { id: "j_goi_1", name: "Gối số 1", frenchName: "Genou n°1", description: "Coup de genou direct", videoUrl: "", imageUrl: "" }
                ]
            },
            chutes: {
                id: "chutes",
                name: "Ngã",
                frenchName: "Chutes et roulades",
                techniques: [
                    { id: "j_nga_nguoi", name: "Thế ngửa", frenchName: "Chute arrière", description: "Chute arrière amortie", videoUrl: "", imageUrl: "" },
                    { id: "j_nga_ngan", name: "Thế ngắn", frenchName: "Chute latérale", description: "Chute sur le côté", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Lý Thuyết",
                frenchName: "Théorie",
                techniques: [
                    { id: "j_salut", name: "Nghiêm lễ", frenchName: "Le salut", description: "Apprendre à saluer correctement", videoUrl: "", imageUrl: "" },
                    { id: "j_ceinture", name: "Thắt đai", frenchName: "Nouer la ceinture", description: "Savoir nouer sa ceinture", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    },
    
    // ===== TU VE 1 - Ceinture bleu clair I cap =====
    tu_ve_1: {
        id: "tu_ve_1",
        name: "Tự Vệ 1",
        frenchName: "Ceinture bleu clair I cap",
        minAge: 5,
        duration: "3 mois",
        hours: 36,
        color: "bleu-clair",
        order: 2,
        unlocked: false,
        modules: {
            positions: {
                id: "positions",
                name: "Lối đứng tấn",
                frenchName: "Positions",
                techniques: [
                    { id: "j1_lap_tan_thap", name: "Lập tấn thấp", frenchName: "Position basse", description: "Position debout basse", videoUrl: "", imageUrl: "" },
                    { id: "j1_tam_giac_tan", name: "Tam giác tấn", frenchName: "Position triangle", description: "Position en triangle", videoUrl: "", imageUrl: "" },
                    { id: "j1_hoi_tan", name: "Hồi tấn", frenchName: "Position de retour", description: "Position de repli", videoUrl: "", imageUrl: "" },
                    { id: "j1_quy_tan", name: "Quỳ tấn", frenchName: "Position à genoux", description: "Position agenouillée", videoUrl: "", imageUrl: "" }
                ]
            },
            tranchants: {
                id: "tranchants",
                name: "Song chém",
                frenchName: "Doubles tranchants",
                techniques: [
                    { id: "j1_song_chem_2", name: "Song chém số 2", frenchName: "Double tranchant n°2", description: "Double tranchant horizontal", videoUrl: "", imageUrl: "" },
                    { id: "j1_song_chem_3", name: "Song chém số 3", frenchName: "Double tranchant n°3", description: "Double tranchant remontant", videoUrl: "", imageUrl: "" }
                ]
            },
            coups_poing: {
                id: "coups_poing",
                name: "Đấm",
                frenchName: "Coups de poing",
                techniques: [
                    { id: "j1_bat_nguoc", name: "Bật ngược", frenchName: "Extérieur couché", description: "Coup de poing revers", videoUrl: "", imageUrl: "" },
                    { id: "j1_phat_ngang", name: "Phạt ngang", frenchName: "Frappe latérale", description: "Frappe horizontale", videoUrl: "", imageUrl: "" }
                ]
            },
            coups_pied: {
                id: "coups_pied",
                name: "Đá",
                frenchName: "Coups de pied",
                techniques: [
                    { id: "j1_da_hat", name: "Đá hất", frenchName: "Coup de pied relevé", description: "Coup de pied de bas en haut", videoUrl: "", imageUrl: "" },
                    { id: "j1_dap_thang", name: "Đạp thẳng", frenchName: "Coup poussé direct", description: "Coup de pied poussé frontal", videoUrl: "", imageUrl: "" }
                ]
            },
            coudes_genoux: {
                id: "coudes_genoux",
                name: "Chỏ và Gối",
                frenchName: "Coudes et Genoux",
                techniques: [
                    { id: "j1_cho_3", name: "Chỏ số 3", frenchName: "Coude n°3", description: "Coup de coude descendant", videoUrl: "", imageUrl: "" },
                    { id: "j1_cho_4", name: "Chỏ số 4", frenchName: "Coude n°4", description: "Coup de coude arrière", videoUrl: "", imageUrl: "" },
                    { id: "j1_goi_2", name: "Gối số 2", frenchName: "Genou n°2", description: "Coup de genou circulaire", videoUrl: "", imageUrl: "" }
                ]
            },
            chutes: {
                id: "chutes",
                name: "Ngã",
                frenchName: "Chutes et roulades",
                techniques: [
                    { id: "j1_nga_sap", name: "Ngã sấp", frenchName: "Chute avant", description: "Chute vers l'avant amortie", videoUrl: "", imageUrl: "" },
                    { id: "j1_lon_vai_truoc", name: "Lộn vai trước", frenchName: "Roulade avant", description: "Roulade avant de base", videoUrl: "", imageUrl: "" }
                ]
            },
            degagements: {
                id: "degagements",
                name: "Khóa gỡ N1",
                frenchName: "Dégagements debout N1 (1/5)",
                techniques: [
                    { id: "j1_saisie_cheveux_devant", name: "Nắm tóc trước 1", frenchName: "Saisie cheveux devant type 1", description: "Se dégager d'une saisie des cheveux par devant", videoUrl: "", imageUrl: "" },
                    { id: "j1_etranglement_devant", name: "Bóp cổ trước 1", frenchName: "Étranglement devant type 1", description: "Se dégager d'un étranglement par devant", videoUrl: "", imageUrl: "" },
                    { id: "j1_saisie_col", name: "Nắm áo 1", frenchName: "Saisie du col type 1", description: "Se dégager d'une saisie de col", videoUrl: "", imageUrl: "" },
                    { id: "j1_enlacer_devant", name: "Ôm trước cả tay", frenchName: "Enlacer devant avec bras", description: "Se dégager d'un enlacement par devant", videoUrl: "", imageUrl: "" },
                    { id: "j1_saisie_poignet", name: "Nắm tay cùng bên", frenchName: "Saisie poignet même côté", description: "Se dégager d'une saisie de poignet", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Lý Thuyết",
                frenchName: "Théorie",
                techniques: [
                    { id: "j1_vo_duong", name: "Võ đường", frenchName: "Le Võ Đường", description: "Le dojo et ses règles", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    },
    
    // ===== TU VE 2 - Ceinture bleu clair II cap =====
    tu_ve_2: {
        id: "tu_ve_2",
        name: "Tự Vệ 2",
        frenchName: "Ceinture bleu clair II cap",
        minAge: 6,
        duration: "3 mois",
        hours: 36,
        color: "bleu-clair",
        order: 3,
        unlocked: false,
        modules: {
            positions: {
                id: "positions",
                name: "Lối đứng tấn",
                frenchName: "Positions",
                techniques: [
                    { id: "j2_cung_tien_tan", name: "Cung tiền tấn", frenchName: "Position arc avant", description: "Position de l'arc vers l'avant", videoUrl: "", imageUrl: "" },
                    { id: "j2_bat_cuoc_tan", name: "Bát cước tấn", frenchName: "Position huit pieds", description: "Position des pieds en huit", videoUrl: "", imageUrl: "" }
                ]
            },
            tranchants: {
                id: "tranchants",
                name: "Chém",
                frenchName: "Tranchants",
                techniques: [
                    { id: "j2_chem_song_song", name: "Chém song song", frenchName: "Tranchant parallèle", description: "Double tranchant parallèle", videoUrl: "", imageUrl: "" },
                    { id: "j2_xia_1", name: "Xỉa số 1", frenchName: "Pique n°1", description: "Attaque en pique des doigts", videoUrl: "", imageUrl: "" }
                ]
            },
            coups_poing: {
                id: "coups_poing",
                name: "Đấm",
                frenchName: "Coups de poing",
                techniques: [
                    { id: "j2_dam_bua_xuong", name: "Đấm búa xuống", frenchName: "Coup marteau", description: "Coup de poing marteau vers le bas", videoUrl: "", imageUrl: "" },
                    { id: "j2_song_dam_thang", name: "Song đấm thẳng", frenchName: "Double direct", description: "Double coup de poing direct", videoUrl: "", imageUrl: "" }
                ]
            },
            coups_pied: {
                id: "coups_pied",
                name: "Đá",
                frenchName: "Coups de pied",
                techniques: [
                    { id: "j2_da_vong", name: "Đá vòng", frenchName: "Coup circulaire", description: "Coup de pied en cercle", videoUrl: "", imageUrl: "" },
                    { id: "j2_dap_ngang_lai", name: "Đạp ngang lại", frenchName: "Écrasé répété", description: "Coup de pied écrasé en retour", videoUrl: "", imageUrl: "" }
                ]
            },
            genoux: {
                id: "genoux",
                name: "Gối",
                frenchName: "Genoux",
                techniques: [
                    { id: "j2_goi_3", name: "Gối số 3", frenchName: "Genou n°3", description: "Coup de genou latéral", videoUrl: "", imageUrl: "" }
                ]
            },
            chutes: {
                id: "chutes",
                name: "Ngã",
                frenchName: "Chutes et roulades",
                techniques: [
                    { id: "j2_lon_vai_sau", name: "Lộn vai sau", frenchName: "Roulade arrière", description: "Roulade arrière de base", videoUrl: "", imageUrl: "" },
                    { id: "j2_chute_laterale", name: "Ngã nghiêng", frenchName: "Chute latérale amortie", description: "Chute sur le côté avec amortissement", videoUrl: "", imageUrl: "" }
                ]
            },
            degagements: {
                id: "degagements",
                name: "Khóa gỡ N1",
                frenchName: "Dégagements debout N1 (2/5)",
                techniques: [
                    { id: "j2_saisie_cheveux_derriere", name: "Nắm tóc sau 1", frenchName: "Saisie cheveux derrière", description: "Se dégager d'une saisie des cheveux par derrière", videoUrl: "", imageUrl: "" },
                    { id: "j2_etranglement_derriere", name: "Bóp cổ sau", frenchName: "Étranglement derrière", description: "Se dégager d'un étranglement par derrière", videoUrl: "", imageUrl: "" },
                    { id: "j2_enlacer_derriere", name: "Ôm sau cả tay", frenchName: "Enlacer derrière avec bras", description: "Se dégager d'un enlacement par derrière", videoUrl: "", imageUrl: "" },
                    { id: "j2_saisie_2_poignets", name: "Nắm 2 tay sau", frenchName: "Saisie deux poignets derrière", description: "Se dégager d'une saisie des deux poignets", videoUrl: "", imageUrl: "" },
                    { id: "j2_enlacer_cote", name: "Ôm ngang", frenchName: "Enlacer par le côté", description: "Se dégager d'un enlacement latéral", videoUrl: "", imageUrl: "" }
                ]
            },
            assaut: {
                id: "assaut",
                name: "Chiến lược",
                frenchName: "Techniques d'assaut N1 (1/2)",
                techniques: [
                    { id: "j2_chien_luoc_1", name: "Chiến lược 1", frenchName: "Stratégie 1", description: "Première stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j2_chien_luoc_2", name: "Chiến lược 2", frenchName: "Stratégie 2", description: "Deuxième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j2_chien_luoc_3", name: "Chiến lược 3", frenchName: "Stratégie 3", description: "Troisième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j2_chien_luoc_4", name: "Chiến lược 4", frenchName: "Stratégie 4", description: "Quatrième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j2_chien_luoc_5", name: "Chiến lược 5", frenchName: "Stratégie 5", description: "Cinquième stratégie de combat", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Lý Thuyết",
                frenchName: "Théorie",
                techniques: [
                    { id: "j2_vovinam", name: "Vovinam VVĐ", frenchName: "Le Vovinam Việt Võ Đạo", description: "Histoire et philosophie du Vovinam", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    },
    
    // ===== TU VE 3 - Ceinture bleu clair III cap =====
    tu_ve_3: {
        id: "tu_ve_3",
        name: "Tự Vệ 3",
        frenchName: "Ceinture bleu clair III cap",
        minAge: 6,
        duration: "3 mois",
        hours: 36,
        color: "bleu-clair",
        order: 4,
        unlocked: false,
        modules: {
            positions: {
                id: "positions",
                name: "Lối đứng tấn",
                frenchName: "Positions",
                techniques: [
                    { id: "j3_toa_tan", name: "Tọa tấn", frenchName: "Position assise", description: "Position assise de combat", videoUrl: "", imageUrl: "" },
                    { id: "j3_doc_cuoc_tan", name: "Độc cước tấn", frenchName: "Position un pied", description: "Position sur un pied", videoUrl: "", imageUrl: "" }
                ]
            },
            tranchants: {
                id: "tranchants",
                name: "Chém",
                frenchName: "Tranchants",
                techniques: [
                    { id: "j3_chem_5", name: "Chém số 5", frenchName: "Tranchant n°5", description: "Cinquième tranchant de main", videoUrl: "", imageUrl: "" },
                    { id: "j3_chem_6", name: "Chém số 6", frenchName: "Tranchant n°6", description: "Sixième tranchant de main", videoUrl: "", imageUrl: "" }
                ]
            },
            coups_poing: {
                id: "coups_poing",
                name: "Đấm",
                frenchName: "Coups de poing",
                techniques: [
                    { id: "j3_dam_toc_len", name: "Đấm tốc lên", frenchName: "Coup rapide montant", description: "Coup de poing rapide vers le haut", videoUrl: "", imageUrl: "" },
                    { id: "j3_song_dam_moc", name: "Song đấm móc", frenchName: "Double crochet", description: "Double coup de poing en crochet", videoUrl: "", imageUrl: "" }
                ]
            },
            coups_pied: {
                id: "coups_pied",
                name: "Đá",
                frenchName: "Coups de pied",
                techniques: [
                    { id: "j3_da_moc", name: "Đá móc", frenchName: "Coup crocheté", description: "Coup de pied en crochet", videoUrl: "", imageUrl: "" },
                    { id: "j3_dap_hau", name: "Đạp hậu", frenchName: "Coup arrière", description: "Coup de pied vers l'arrière", videoUrl: "", imageUrl: "" }
                ]
            },
            coudes_genoux: {
                id: "coudes_genoux",
                name: "Chỏ và Gối",
                frenchName: "Coudes et Genoux",
                techniques: [
                    { id: "j3_cho_5", name: "Chỏ số 5", frenchName: "Coude n°5", description: "Cinquième coup de coude", videoUrl: "", imageUrl: "" },
                    { id: "j3_cho_6", name: "Chỏ số 6", frenchName: "Coude n°6", description: "Sixième coup de coude", videoUrl: "", imageUrl: "" },
                    { id: "j3_goi_4", name: "Gối số 4", frenchName: "Genou n°4", description: "Coup de genou sauté", videoUrl: "", imageUrl: "" }
                ]
            },
            assaut: {
                id: "assaut",
                name: "Chiến lược",
                frenchName: "Techniques d'assaut N1 (2/2)",
                techniques: [
                    { id: "j3_chien_luoc_6", name: "Chiến lược 6", frenchName: "Stratégie 6", description: "Sixième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j3_chien_luoc_7", name: "Chiến lược 7", frenchName: "Stratégie 7", description: "Septième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j3_chien_luoc_8", name: "Chiến lược 8", frenchName: "Stratégie 8", description: "Huitième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j3_chien_luoc_9", name: "Chiến lược 9", frenchName: "Stratégie 9", description: "Neuvième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j3_chien_luoc_10", name: "Chiến lược 10", frenchName: "Stratégie 10", description: "Dixième stratégie de combat", videoUrl: "", imageUrl: "" }
                ]
            },
            contre_attaque: {
                id: "contre_attaque",
                name: "Phản đòn N1",
                frenchName: "Contre-attaques N1 (1/3)",
                techniques: [
                    { id: "j3_phan_dam_thang_p", name: "Phản đấm thẳng phải", frenchName: "Contre direct droit", description: "Contre-attaque coup de poing direct main droite", videoUrl: "", imageUrl: "" },
                    { id: "j3_phan_dam_moc_p", name: "Phản đấm móc phải", frenchName: "Contre crochet droit", description: "Contre-attaque coup de poing crochet main droite", videoUrl: "", imageUrl: "" },
                    { id: "j3_phan_dam_lao_p", name: "Phản đấm lao phải", frenchName: "Contre jeté droit", description: "Contre-attaque coup de poing jeté main droite", videoUrl: "", imageUrl: "" },
                    { id: "j3_phan_dam_muc_p", name: "Phản đấm múc phải", frenchName: "Contre remontant droit", description: "Contre-attaque uppercut main droite", videoUrl: "", imageUrl: "" },
                    { id: "j3_phan_dam_thap_p", name: "Phản đấm thấp phải", frenchName: "Contre bas droit", description: "Contre-attaque coup bas main droite", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Lý Thuyết",
                frenchName: "Théorie",
                techniques: [
                    { id: "j3_nghiem_le", name: "Nghiêm lễ", frenchName: "Le Nghiêm Lễ", description: "La discipline et sa signification", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    }
};

console.log('✅ Partie 2/6 chargée: Badges et Programme Junior (début)');
// ==================== PROGRAMME JUNIOR (SUITE) ====================

// Ajout des ceintures suivantes au PROGRAM_JUNIOR_DEFAULT

Object.assign(PROGRAM_JUNIOR_DEFAULT, {
    
    // ===== NHAP MON - Ceinture bleu clair supérieure =====
    nhap_mon: {
        id: "nhap_mon",
        name: "Nhập Môn",
        frenchName: "Ceinture bleu clair supérieure",
        minAge: 7,
        duration: "3 mois",
        hours: 36,
        color: "bleu-clair-sup",
        order: 5,
        unlocked: false,
        modules: {
            positions: {
                id: "positions",
                name: "Lối đứng tấn",
                frenchName: "Positions",
                techniques: [
                    { id: "j4_tau_ma_tan", name: "Tàu mã tấn", frenchName: "Position du taureau", description: "Position du taureau, jambes écartées basses", videoUrl: "", imageUrl: "" },
                    { id: "j4_ho_tan", name: "Hổ tấn", frenchName: "Position du tigre", description: "Position du tigre, prêt à bondir", videoUrl: "", imageUrl: "" }
                ]
            },
            tranchants: {
                id: "tranchants",
                name: "Chém",
                frenchName: "Tranchants",
                techniques: [
                    { id: "j4_chem_7", name: "Chém số 7", frenchName: "Tranchant n°7", description: "Septième tranchant de main", videoUrl: "", imageUrl: "" },
                    { id: "j4_chem_8", name: "Chém số 8", frenchName: "Tranchant n°8", description: "Huitième tranchant de main", videoUrl: "", imageUrl: "" }
                ]
            },
            coups_poing: {
                id: "coups_poing",
                name: "Đấm",
                frenchName: "Coups de poing",
                techniques: [
                    { id: "j4_dam_bua_ngan", name: "Đấm búa ngắn", frenchName: "Marteau court", description: "Coup de poing marteau court", videoUrl: "", imageUrl: "" },
                    { id: "j4_song_dam_moc", name: "Song đấm móc", frenchName: "Double crochet", description: "Double coup crochet simultané", videoUrl: "", imageUrl: "" }
                ]
            },
            coups_pied: {
                id: "coups_pied",
                name: "Đá",
                frenchName: "Coups de pied",
                techniques: [
                    { id: "j4_da_moc_lai", name: "Đá móc lại", frenchName: "Crocheté retour", description: "Coup de pied crocheté en retour", videoUrl: "", imageUrl: "" },
                    { id: "j4_da_tat_lai", name: "Đá tạt lại 360°", frenchName: "Fouetté 360°", description: "Coup de pied fouetté avec rotation complète", videoUrl: "", imageUrl: "" }
                ]
            },
            coudes: {
                id: "coudes",
                name: "Chỏ",
                frenchName: "Coudes",
                techniques: [
                    { id: "j4_cho_7", name: "Chỏ số 7", frenchName: "Coude n°7", description: "Septième coup de coude", videoUrl: "", imageUrl: "" },
                    { id: "j4_cho_8", name: "Chỏ số 8", frenchName: "Coude n°8", description: "Huitième coup de coude", videoUrl: "", imageUrl: "" }
                ]
            },
            degagements: {
                id: "degagements",
                name: "Khóa gỡ N1",
                frenchName: "Dégagements debout N1 (3/5)",
                techniques: [
                    { id: "j4_saisie_cheveux_devant_2", name: "Nắm tóc trước 2", frenchName: "Saisie cheveux devant type 2", description: "Deuxième méthode de dégagement cheveux devant", videoUrl: "", imageUrl: "" },
                    { id: "j4_etranglement_devant_2", name: "Bóp cổ trước 2", frenchName: "Étranglement devant type 2", description: "Deuxième méthode de dégagement étranglement", videoUrl: "", imageUrl: "" },
                    { id: "j4_saisie_col_2", name: "Nắm áo 2", frenchName: "Saisie du col type 2", description: "Deuxième méthode de dégagement saisie col", videoUrl: "", imageUrl: "" },
                    { id: "j4_saisie_bras_corps", name: "Ôm bras le corps", frenchName: "Saisie à bras le corps", description: "Dégagement saisie à bras le corps par devant", videoUrl: "", imageUrl: "" },
                    { id: "j4_saisie_poignet_oppose", name: "Nắm tay khác bên", frenchName: "Saisie poignet opposé", description: "Dégagement saisie poignet côté opposé", videoUrl: "", imageUrl: "" }
                ]
            },
            contre_attaque: {
                id: "contre_attaque",
                name: "Phản đòn N1",
                frenchName: "Contre-attaques N1 (2/3)",
                techniques: [
                    { id: "j4_phan_dam_thang_t", name: "Phản đấm thẳng trái", frenchName: "Contre direct gauche", description: "Contre-attaque coup de poing direct main gauche", videoUrl: "", imageUrl: "" },
                    { id: "j4_phan_dam_moc_t", name: "Phản đấm móc trái", frenchName: "Contre crochet gauche", description: "Contre-attaque coup de poing crochet main gauche", videoUrl: "", imageUrl: "" },
                    { id: "j4_phan_dam_lao_t", name: "Phản đấm lao trái", frenchName: "Contre jeté gauche", description: "Contre-attaque coup de poing jeté main gauche", videoUrl: "", imageUrl: "" },
                    { id: "j4_phan_dam_muc_t", name: "Phản đấm múc trái", frenchName: "Contre remontant gauche", description: "Contre-attaque uppercut main gauche", videoUrl: "", imageUrl: "" },
                    { id: "j4_phan_dam_thap_t", name: "Phản đấm thấp trái", frenchName: "Contre bas gauche", description: "Contre-attaque coup bas main gauche", videoUrl: "", imageUrl: "" }
                ]
            },
            formes: {
                id: "formes",
                name: "Quyền",
                frenchName: "Formes",
                techniques: [
                    { id: "j4_nhap_mon_quyen", name: "Nhập Môn Quyền", frenchName: "Forme d'introduction", description: "Première forme codifiée d'entraînement", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Lý Thuyết",
                frenchName: "Théorie",
                techniques: [
                    { id: "j4_10_principes", name: "10 điều tâm niệm", frenchName: "Les 10 principes", description: "Apprendre les 10 principes fondamentaux", videoUrl: "", imageUrl: "" },
                    { id: "j4_mon_sinh", name: "Môn sinh", frenchName: "Le disciple", description: "Signification et rôle du disciple", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    },
    
    // ===== CHUAN LAM DAI - Ceinture bleu foncé =====
    chuan_lam_dai: {
        id: "chuan_lam_dai",
        name: "Chuẩn Lam Đai",
        frenchName: "Ceinture bleu foncé",
        minAge: 7,
        duration: "6 mois",
        hours: 72,
        color: "bleu-fonce",
        order: 6,
        unlocked: false,
        modules: {
            positions: {
                id: "positions",
                name: "Lối đứng tấn",
                frenchName: "Positions",
                techniques: [
                    { id: "j5_hac_tan", name: "Hạc tấn", frenchName: "Position de la grue", description: "Position sur une jambe comme la grue", videoUrl: "", imageUrl: "" },
                    { id: "j5_xa_tan", name: "Xà tấn", frenchName: "Position du serpent", description: "Position basse et fluide du serpent", videoUrl: "", imageUrl: "" }
                ]
            },
            coups_pied: {
                id: "coups_pied",
                name: "Đá",
                frenchName: "Coups de pied",
                techniques: [
                    { id: "j5_dap_ngan_bay", name: "Đạp ngắn bẫy", frenchName: "Écrasé court piégé", description: "Coup de pied court avec piège", videoUrl: "", imageUrl: "" },
                    { id: "j5_da_song_phi", name: "Đá song phi thẳng", frenchName: "Double sauté", description: "Double coup de pied en sautant", videoUrl: "", imageUrl: "" }
                ]
            },
            degagements: {
                id: "degagements",
                name: "Khóa gỡ N1",
                frenchName: "Dégagements debout N1 (4/5)",
                techniques: [
                    { id: "j5_saisie_cheveux_derriere_2", name: "Nắm tóc sau 2", frenchName: "Saisie cheveux derrière type 2", description: "Deuxième méthode dégagement cheveux derrière", videoUrl: "", imageUrl: "" },
                    { id: "j5_cle_asphyxiante_derriere", name: "Khóa nghẹt sau", frenchName: "Clé asphyxiante derrière", description: "Dégagement clé asphyxiante par derrière", videoUrl: "", imageUrl: "" },
                    { id: "j5_enlacer_derriere_sans_bras", name: "Ôm sau không tay", frenchName: "Enlacer derrière sans bras", description: "Dégagement enlacement sans les bras", videoUrl: "", imageUrl: "" },
                    { id: "j5_cle_epaules", name: "Khóa vai (nelson)", frenchName: "Clé épaules (nelson)", description: "Dégagement clé nelson", videoUrl: "", imageUrl: "" },
                    { id: "j5_saisie_2_poignets_devant", name: "Nắm 2 tay trước", frenchName: "Saisie deux poignets devant", description: "Dégagement saisie deux poignets devant", videoUrl: "", imageUrl: "" }
                ]
            },
            contre_attaque: {
                id: "contre_attaque",
                name: "Phản đòn N1",
                frenchName: "Contre-attaques N1 (3/3)",
                techniques: [
                    { id: "j5_dam_tu_do_1", name: "Đấm tự do 1", frenchName: "Coup libre 1", description: "Premier coup de poing libre", videoUrl: "", imageUrl: "" },
                    { id: "j5_dam_tu_do_2", name: "Đấm tự do 2", frenchName: "Coup libre 2", description: "Deuxième coup de poing libre", videoUrl: "", imageUrl: "" },
                    { id: "j5_phan_da_thang", name: "Phản đá thẳng", frenchName: "Contre coup de pied direct", description: "Contre-attaque coup de pied direct", videoUrl: "", imageUrl: "" },
                    { id: "j5_phan_da_canh", name: "Phản đá cạnh", frenchName: "Contre coup de pied latéral", description: "Contre-attaque coup de pied latéral", videoUrl: "", imageUrl: "" },
                    { id: "j5_phan_da_tat", name: "Phản đá tạt", frenchName: "Contre coup de pied fouetté", description: "Contre-attaque coup de pied circulaire", videoUrl: "", imageUrl: "" },
                    { id: "j5_phan_dap_ngan", name: "Phản đạp ngắn", frenchName: "Contre coup de pied court", description: "Contre-attaque coup de pied court", videoUrl: "", imageUrl: "" }
                ]
            },
            lutte: {
                id: "lutte",
                name: "Thế vật",
                frenchName: "Techniques de lutte",
                techniques: [
                    { id: "j5_the_vat_1", name: "Thế vật 1", frenchName: "Projection 1", description: "Première technique de projection", videoUrl: "", imageUrl: "" },
                    { id: "j5_the_vat_2", name: "Thế vật 2", frenchName: "Projection 2", description: "Deuxième technique de projection", videoUrl: "", imageUrl: "" },
                    { id: "j5_the_vat_3", name: "Thế vật 3", frenchName: "Projection 3", description: "Troisième technique de projection", videoUrl: "", imageUrl: "" },
                    { id: "j5_the_vat_4", name: "Thế vật 4", frenchName: "Projection 4", description: "Quatrième technique de projection", videoUrl: "", imageUrl: "" },
                    { id: "j5_the_vat_5", name: "Thế vật 5", frenchName: "Projection 5", description: "Cinquième technique de projection", videoUrl: "", imageUrl: "" }
                ]
            },
            cles_bras: {
                id: "cles_bras",
                name: "Khóa tay vật",
                frenchName: "Clés de bras",
                techniques: [
                    { id: "j5_khoa_tay_vat_1", name: "Khóa tay vật 1", frenchName: "Clé de bras 1", description: "Première clé de bras en déplacement", videoUrl: "", imageUrl: "" }
                ]
            },
            attaque_pied: {
                id: "attaque_pied",
                name: "Đòn chân",
                frenchName: "Attaques de pied (ciseaux)",
                techniques: [
                    { id: "j5_don_chan_1", name: "Đòn chân 1", frenchName: "Ciseau 1", description: "Première technique de ciseau", videoUrl: "", imageUrl: "" }
                ]
            },
            formes: {
                id: "formes",
                name: "Quyền",
                frenchName: "Formes",
                techniques: [
                    { id: "j5_thap_tu_quyen", name: "Thập Tự Quyền", frenchName: "Forme de la croix", description: "Forme d'entraînement de la croix", videoUrl: "", imageUrl: "" }
                ]
            },
            formes_deux: {
                id: "formes_deux",
                name: "Đối luyện",
                frenchName: "Formes à deux",
                techniques: [
                    { id: "j5_doi_luyen_1", name: "Đối luyện 1", frenchName: "Combat codifié 1", description: "Premier combat codifié à deux", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Lý Thuyết",
                frenchName: "Théorie",
                techniques: [
                    { id: "j5_ecusson", name: "Huy hiệu", frenchName: "L'écusson et le drapeau", description: "Symboles officiels du Vovinam", videoUrl: "", imageUrl: "" },
                    { id: "j5_conception", name: "Quan niệm", frenchName: "Conception art martial", description: "Philosophie de l'art martial", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    },
    
    // ===== LAM DAI 1 - Ceinture bleu foncé I cap =====
    lam_dai_1: {
        id: "lam_dai_1",
        name: "Lam Đai 1",
        frenchName: "Ceinture bleu foncé I cap",
        minAge: 8,
        duration: "6 mois",
        hours: 72,
        color: "bleu-fonce",
        order: 7,
        unlocked: false,
        modules: {
            coups_poing: {
                id: "coups_poing",
                name: "Đấm",
                frenchName: "Coups de poing",
                techniques: [
                    { id: "j6_song_dam_muc", name: "Song đấm múc", frenchName: "Double remontant", description: "Double coup de poing remontant", videoUrl: "", imageUrl: "" },
                    { id: "j6_dam_song_song", name: "Đấm song song", frenchName: "Coup parallèle", description: "Coup de poing parallèle", videoUrl: "", imageUrl: "" }
                ]
            },
            degagements: {
                id: "degagements",
                name: "Khóa gỡ N1",
                frenchName: "Dégagements debout N1 (5/5)",
                techniques: [
                    { id: "j6_cle_asphyxiante_devant", name: "Khóa nghẹt trước", frenchName: "Clé asphyxiante devant", description: "Dégagement clé asphyxiante par devant", videoUrl: "", imageUrl: "" },
                    { id: "j6_cle_asphyxiante_cote", name: "Khóa nghẹt ngang", frenchName: "Clé asphyxiante côté", description: "Dégagement clé asphyxiante par le côté", videoUrl: "", imageUrl: "" },
                    { id: "j6_2_mains_1_main", name: "2 tay nắm 1 tay", frenchName: "Deux mains saisissent une", description: "Dégagement deux mains saisissent une main", videoUrl: "", imageUrl: "" },
                    { id: "j6_poignet_ecrasant", name: "Nắm tay đè", frenchName: "Poignet écrasante", description: "Dégagement prise écrasante du poignet", videoUrl: "", imageUrl: "" }
                ]
            },
            degagements_sol: {
                id: "degagements_sol",
                name: "Khóa gỡ sol N1",
                frenchName: "Dégagements au sol N1 (1/3)",
                techniques: [
                    { id: "j6_saisie_bras_ventre", name: "Nắm tay nằm sấp", frenchName: "Saisie bras sur ventre", description: "Dégagement saisie bras sur le ventre", videoUrl: "", imageUrl: "" },
                    { id: "j6_cle_etranglement_dos", name: "Khóa + bóp cổ nằm ngửa 1", frenchName: "Clé + étranglement dos type 1", description: "Dégagement clé et étranglement sur le dos", videoUrl: "", imageUrl: "" },
                    { id: "j6_double_cle_bras", name: "2 khóa tay nằm ngửa", frenchName: "Double clé bras sur dos", description: "Dégagement double clé de bras sur le dos", videoUrl: "", imageUrl: "" },
                    { id: "j6_cle_bras_dos", name: "Khóa tay nằm ngửa 1", frenchName: "Clé bras sur dos type 1", description: "Dégagement clé de bras sur le dos", videoUrl: "", imageUrl: "" },
                    { id: "j6_saisie_cou_dos", name: "Nắm cổ nằm ngửa", frenchName: "Saisie cou sur dos", description: "Dégagement saisie du cou sur le dos", videoUrl: "", imageUrl: "" }
                ]
            },
            lutte: {
                id: "lutte",
                name: "Thế vật",
                frenchName: "Techniques de lutte",
                techniques: [
                    { id: "j6_the_vat_6", name: "Thế vật 6", frenchName: "Projection 6", description: "Sixième technique de projection", videoUrl: "", imageUrl: "" },
                    { id: "j6_the_vat_7", name: "Thế vật 7", frenchName: "Projection 7", description: "Septième technique de projection", videoUrl: "", imageUrl: "" },
                    { id: "j6_the_vat_8", name: "Thế vật 8", frenchName: "Projection 8", description: "Huitième technique de projection", videoUrl: "", imageUrl: "" },
                    { id: "j6_the_vat_9", name: "Thế vật 9", frenchName: "Projection 9", description: "Neuvième technique de projection", videoUrl: "", imageUrl: "" },
                    { id: "j6_the_vat_10", name: "Thế vật 10", frenchName: "Projection 10", description: "Dixième technique de projection", videoUrl: "", imageUrl: "" }
                ]
            },
            cles_bras: {
                id: "cles_bras",
                name: "Khóa tay vật",
                frenchName: "Clés de bras",
                techniques: [
                    { id: "j6_khoa_tay_vat_2", name: "Khóa tay vật 2", frenchName: "Clé de bras 2", description: "Deuxième clé de bras en déplacement", videoUrl: "", imageUrl: "" }
                ]
            },
            attaque_pied: {
                id: "attaque_pied",
                name: "Đòn chân",
                frenchName: "Attaques de pied (ciseaux)",
                techniques: [
                    { id: "j6_don_chan_2", name: "Đòn chân 2", frenchName: "Ciseau 2", description: "Deuxième technique de ciseau", videoUrl: "", imageUrl: "" }
                ]
            },
            formes: {
                id: "formes",
                name: "Quyền",
                frenchName: "Formes",
                techniques: [
                    { id: "j6_tu_tru_quyen", name: "Tứ Trụ Quyền", frenchName: "Forme des quatre piliers", description: "Forme d'entraînement des quatre piliers", videoUrl: "", imageUrl: "" }
                ]
            },
            formes_deux: {
                id: "formes_deux",
                name: "Đối luyện",
                frenchName: "Formes à deux",
                techniques: [
                    { id: "j6_tien_hau_doi_luyen", name: "Tiến hậu đối luyện 1", frenchName: "Combat avant-arrière 1", description: "Combat codifié avant-arrière", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Lý Thuyết",
                frenchName: "Théorie",
                techniques: [
                    { id: "j6_grades_titres", name: "Cấp bậc", frenchName: "Grades et titres", description: "Système de grades et titres du Vovinam", videoUrl: "", imageUrl: "" },
                    { id: "j6_vertus", name: "Đức tính", frenchName: "Les vertus du VVĐS", description: "Les vertus des pratiquants", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    },
    
    // ===== LAM DAI 2 - Ceinture bleu foncé II cap =====
    lam_dai_2: {
        id: "lam_dai_2",
        name: "Lam Đai 2",
        frenchName: "Ceinture bleu foncé II cap",
        minAge: 8,
        duration: "6 mois",
        hours: 72,
        color: "bleu-fonce",
        order: 8,
        unlocked: false,
        modules: {
            degagements_n2: {
                id: "degagements_n2",
                name: "Khóa gỡ N2",
                frenchName: "Dégagements debout N2 (1/5)",
                techniques: [
                    { id: "j7_saisie_cheveux_devant_n2", name: "Nắm tóc trước N2", frenchName: "Saisie cheveux devant N2", description: "Dégagement saisie cheveux devant niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j7_etranglement_devant_n2", name: "Bóp cổ trước N2", frenchName: "Étranglement devant N2", description: "Dégagement étranglement devant niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j7_saisie_col_n2", name: "Nắm áo N2", frenchName: "Saisie col N2", description: "Dégagement saisie col niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j7_enlacer_devant_n2", name: "Ôm trước cả tay N2", frenchName: "Enlacer devant N2", description: "Dégagement enlacement devant niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j7_saisie_poignet_n2", name: "Nắm tay cùng bên N2", frenchName: "Saisie poignet N2", description: "Dégagement saisie poignet niveau 2", videoUrl: "", imageUrl: "" }
                ]
            },
            degagements_sol: {
                id: "degagements_sol",
                name: "Khóa gỡ sol N1",
                frenchName: "Dégagements au sol N1 (2/3)",
                techniques: [
                    { id: "j7_petit_paquet", name: "Gói nhỏ", frenchName: "Petit paquet", description: "Technique du petit paquet au sol", videoUrl: "", imageUrl: "" },
                    { id: "j7_saisie_cou_jambe_ventre", name: "Nắm cổ chân sấp", frenchName: "Saisie cou jambe ventre", description: "Dégagement saisie cou et jambe sur ventre", videoUrl: "", imageUrl: "" },
                    { id: "j7_saisie_cou_jambe_dos", name: "Nắm cổ chân ngửa", frenchName: "Saisie cou jambe dos", description: "Dégagement saisie cou et jambe sur dos", videoUrl: "", imageUrl: "" },
                    { id: "j7_saisie_cou_assis", name: "Nắm cổ ngồi", frenchName: "Saisie cou assis", description: "Dégagement saisie cou en position assise", videoUrl: "", imageUrl: "" }
                ]
            },
            assaut_n2: {
                id: "assaut_n2",
                name: "Chiến lược N2",
                frenchName: "Techniques d'assaut N2 (1/2)",
                techniques: [
                    { id: "j7_chien_luoc_11", name: "Chiến lược 11", frenchName: "Stratégie 11", description: "Onzième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j7_chien_luoc_12", name: "Chiến lược 12", frenchName: "Stratégie 12", description: "Douzième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j7_chien_luoc_13", name: "Chiến lược 13", frenchName: "Stratégie 13", description: "Treizième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j7_chien_luoc_14", name: "Chiến lược 14", frenchName: "Stratégie 14", description: "Quatorzième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j7_chien_luoc_15", name: "Chiến lược 15", frenchName: "Stratégie 15", description: "Quinzième stratégie de combat", videoUrl: "", imageUrl: "" }
                ]
            },
            cles_bras: {
                id: "cles_bras",
                name: "Khóa tay vật",
                frenchName: "Clés de bras",
                techniques: [
                    { id: "j7_khoa_tay_vat_3", name: "Khóa tay vật 3", frenchName: "Clé de bras 3", description: "Troisième clé de bras en déplacement", videoUrl: "", imageUrl: "" }
                ]
            },
            attaque_pied: {
                id: "attaque_pied",
                name: "Đòn chân",
                frenchName: "Attaques de pied (ciseaux)",
                techniques: [
                    { id: "j7_don_chan_3", name: "Đòn chân 3", frenchName: "Ciseau 3", description: "Troisième technique de ciseau", videoUrl: "", imageUrl: "" }
                ]
            },
            formes: {
                id: "formes",
                name: "Quyền",
                frenchName: "Formes",
                techniques: [
                    { id: "j7_lien_hoa_quyen", name: "Liên Hoa Quyền", frenchName: "Forme fleur de lotus", description: "Forme d'entraînement de la fleur de lotus", videoUrl: "", imageUrl: "" }
                ]
            },
            formes_deux: {
                id: "formes_deux",
                name: "Đối luyện",
                frenchName: "Formes à deux",
                techniques: [
                    { id: "j7_lien_hoan_doi_luyen", name: "Liên hoàn đối luyện 1", frenchName: "Combat enchaîné 1", description: "Combat codifié enchaîné", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Lý Thuyết",
                frenchName: "Théorie",
                techniques: [
                    { id: "j7_maitre_fondateur", name: "Sáng tổ sư", frenchName: "Le maître fondateur", description: "Histoire du maître fondateur", videoUrl: "", imageUrl: "" },
                    { id: "j7_intro_art_martial", name: "Giới thiệu võ đạo", frenchName: "Introduction art martial", description: "Introduction de l'art martial et de sa voie", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    },
    
    // ===== LAM DAI 3 - Ceinture bleu foncé III cap =====
    lam_dai_3: {
        id: "lam_dai_3",
        name: "Lam Đai 3",
        frenchName: "Ceinture bleu foncé III cap",
        minAge: 9,
        duration: "6 mois",
        hours: 72,
        color: "bleu-fonce",
        order: 9,
        unlocked: false,
        modules: {
            degagements_n2: {
                id: "degagements_n2",
                name: "Khóa gỡ N2",
                frenchName: "Dégagements debout N2 (2/5)",
                techniques: [
                    { id: "j8_saisie_cheveux_derriere_n2", name: "Nắm tóc sau N2", frenchName: "Saisie cheveux derrière N2", description: "Dégagement saisie cheveux derrière niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j8_etranglement_derriere_n2", name: "Bóp cổ sau N2", frenchName: "Étranglement derrière N2", description: "Dégagement étranglement derrière niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j8_enlacer_derriere_n2", name: "Ôm sau cả tay N2", frenchName: "Enlacer derrière N2", description: "Dégagement enlacement derrière niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j8_saisie_2_poignets_n2", name: "Nắm 2 tay sau N2", frenchName: "Saisie deux poignets N2", description: "Dégagement saisie deux poignets niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j8_enlacer_cote_n2", name: "Ôm ngang N2", frenchName: "Enlacer côté N2", description: "Dégagement enlacement côté niveau 2", videoUrl: "", imageUrl: "" }
                ]
            },
            assaut_n2: {
                id: "assaut_n2",
                name: "Chiến lược N2",
                frenchName: "Techniques d'assaut N2 (2/2)",
                techniques: [
                    { id: "j8_chien_luoc_16", name: "Chiến lược 16", frenchName: "Stratégie 16", description: "Seizième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j8_chien_luoc_17", name: "Chiến lược 17", frenchName: "Stratégie 17", description: "Dix-septième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j8_chien_luoc_18", name: "Chiến lược 18", frenchName: "Stratégie 18", description: "Dix-huitième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j8_chien_luoc_19", name: "Chiến lược 19", frenchName: "Stratégie 19", description: "Dix-neuvième stratégie de combat", videoUrl: "", imageUrl: "" },
                    { id: "j8_chien_luoc_20", name: "Chiến lược 20", frenchName: "Stratégie 20", description: "Vingtième stratégie de combat", videoUrl: "", imageUrl: "" }
                ]
            },
            contre_attaque_n2: {
                id: "contre_attaque_n2",
                name: "Phản đòn N2",
                frenchName: "Contre-attaques N2 (1/3)",
                techniques: [
                    { id: "j8_phan_dam_thang_p_n2", name: "Phản đấm thẳng phải N2", frenchName: "Contre direct droit N2", description: "Contre-attaque direct droit niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j8_phan_dam_moc_p_n2", name: "Phản đấm móc phải N2", frenchName: "Contre crochet droit N2", description: "Contre-attaque crochet droit niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j8_phan_dam_lao_p_n2", name: "Phản đấm lao phải N2", frenchName: "Contre jeté droit N2", description: "Contre-attaque jeté droit niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j8_phan_dam_muc_p_n2", name: "Phản đấm múc phải N2", frenchName: "Contre remontant droit N2", description: "Contre-attaque remontant droit niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j8_phan_dam_thap_p_n2", name: "Phản đấm thấp phải N2", frenchName: "Contre bas droit N2", description: "Contre-attaque bas droit niveau 2", videoUrl: "", imageUrl: "" }
                ]
            },
            cles_bras: {
                id: "cles_bras",
                name: "Khóa tay vật",
                frenchName: "Clés de bras",
                techniques: [
                    { id: "j8_khoa_tay_vat_4", name: "Khóa tay vật 4", frenchName: "Clé de bras 4", description: "Quatrième clé de bras en déplacement", videoUrl: "", imageUrl: "" }
                ]
            },
            attaque_pied: {
                id: "attaque_pied",
                name: "Đòn chân",
                frenchName: "Attaques de pied (ciseaux)",
                techniques: [
                    { id: "j8_don_chan_4", name: "Đòn chân 4", frenchName: "Ciseau 4", description: "Quatrième technique de ciseau", videoUrl: "", imageUrl: "" }
                ]
            },
            formes: {
                id: "formes",
                name: "Quyền",
                frenchName: "Formes",
                techniques: [
                    { id: "j8_long_ho_quyen", name: "Long Hổ Quyền (Tu Ve 1)", frenchName: "Forme dragon et tigre", description: "Forme du dragon et du tigre", videoUrl: "", imageUrl: "" }
                ]
            },
            formes_deux: {
                id: "formes_deux",
                name: "Đối luyện",
                frenchName: "Formes à deux",
                techniques: [
                    { id: "j8_bai_dau_vat_1", name: "Bài đấu vật 1", frenchName: "Combat de lutte 1", description: "Premier combat de lutte codifié", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Lý Thuyết",
                frenchName: "Théorie",
                techniques: [
                    { id: "j8_maitre_patriarche", name: "Chưởng môn", frenchName: "Le maître patriarche", description: "Histoire du maître patriarche", videoUrl: "", imageUrl: "" },
                    { id: "j8_harmonie", name: "Cương nhu phối hợp", frenchName: "Harmonie force souplesse", description: "Principe de l'harmonie entre force et souplesse", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    },
    
    // ===== THUONG LAM DAI - Ceinture bleu foncé supérieure =====
    thuong_lam_dai: {
        id: "thuong_lam_dai",
        name: "Thượng Lam Đai",
        frenchName: "Ceinture bleu foncé supérieure",
        minAge: 9,
        duration: "6 mois",
        hours: 72,
        color: "bleu-fonce-sup",
        order: 10,
        unlocked: false,
        modules: {
            degagements_n2: {
                id: "degagements_n2",
                name: "Khóa gỡ N2",
                frenchName: "Dégagements debout N2 (3/5)",
                techniques: [
                    { id: "j9_saisie_cheveux_devant_2_n2", name: "Nắm tóc trước 2 N2", frenchName: "Saisie cheveux devant type 2 N2", description: "Saisie cheveux devant type 2 niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j9_etranglement_devant_2_n2", name: "Bóp cổ trước 2 N2", frenchName: "Étranglement devant type 2 N2", description: "Étranglement devant type 2 niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j9_saisie_col_2_n2", name: "Nắm áo 2 N2", frenchName: "Saisie col type 2 N2", description: "Saisie col type 2 niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j9_saisie_bras_corps_n2", name: "Ôm bras le corps N2", frenchName: "Saisie à bras le corps N2", description: "Saisie à bras le corps niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j9_saisie_poignet_oppose_n2", name: "Nắm tay khác bên N2", frenchName: "Saisie poignet opposé N2", description: "Saisie poignet opposé niveau 2", videoUrl: "", imageUrl: "" }
                ]
            },
            degagements_sol: {
                id: "degagements_sol",
                name: "Khóa gỡ sol N1",
                frenchName: "Dégagements au sol N1 (3/3)",
                techniques: [
                    { id: "j9_cle_epaules_dos", name: "Khóa vai nằm ngửa", frenchName: "Clé épaules sur dos", description: "Clé aux épaules sur le dos", videoUrl: "", imageUrl: "" },
                    { id: "j9_etranglement_cle_dos_2", name: "Bóp cổ + khóa tay ngửa 2", frenchName: "Étranglement + clé dos type 2", description: "Étranglement et clé de bras sur dos type 2", videoUrl: "", imageUrl: "" },
                    { id: "j9_cle_poignet_dos", name: "Khóa cổ tay ngửa", frenchName: "Clé poignet sur dos", description: "Clé de poignet sur le dos", videoUrl: "", imageUrl: "" },
                    { id: "j9_cle_jambe_ventre", name: "Khóa chân nằm sấp", frenchName: "Clé jambe sur ventre", description: "Clé de jambe sur le ventre", videoUrl: "", imageUrl: "" }
                ]
            },
            contre_attaque_n2: {
                id: "contre_attaque_n2",
                name: "Phản đòn N2",
                frenchName: "Contre-attaques N2 (2/3)",
                techniques: [
                    { id: "j9_phan_dam_thang_t_n2", name: "Phản đấm thẳng trái N2", frenchName: "Contre direct gauche N2", description: "Contre-attaque direct gauche niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j9_phan_dam_moc_t_n2", name: "Phản đấm móc trái N2", frenchName: "Contre crochet gauche N2", description: "Contre-attaque crochet gauche niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j9_phan_dam_lao_t_n2", name: "Phản đấm lao trái N2", frenchName: "Contre jeté gauche N2", description: "Contre-attaque jeté gauche niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j9_phan_dam_muc_t_n2", name: "Phản đấm múc trái N2", frenchName: "Contre remontant gauche N2", description: "Contre-attaque remontant gauche niveau 2", videoUrl: "", imageUrl: "" },
                    { id: "j9_phan_dam_thap_t_n2", name: "Phản đấm thấp trái N2", frenchName: "Contre bas gauche N2", description: "Contre-attaque bas gauche niveau 2", videoUrl: "", imageUrl: "" }
                ]
            },
            lutte: {
                id: "lutte",
                name: "Thế vật",
                frenchName: "Techniques de lutte",
                techniques: [
                    { id: "j9_the_vat_11", name: "Thế vật 11", frenchName: "Projection 11", description: "Onzième technique de projection", videoUrl: "", imageUrl: "" },
                    { id: "j9_the_vat_12", name: "Thế vật 12", frenchName: "Projection 12", description: "Douzième technique de projection", videoUrl: "", imageUrl: "" },
                    { id: "j9_the_vat_13", name: "Thế vật 13", frenchName: "Projection 13", description: "Treizième technique de projection", videoUrl: "", imageUrl: "" },
                    { id: "j9_the_vat_14", name: "Thế vật 14", frenchName: "Projection 14", description: "Quatorzième technique de projection", videoUrl: "", imageUrl: "" },
                    { id: "j9_the_vat_15", name: "Thế vật 15", frenchName: "Projection 15", description: "Quinzième technique de projection", videoUrl: "", imageUrl: "" }
                ]
            },
            attaque_pied: {
                id: "attaque_pied",
                name: "Đòn chân",
                frenchName: "Attaques de pied (ciseaux)",
                techniques: [
                    { id: "j9_don_chan_5", name: "Đòn chân 5", frenchName: "Ciseau 5", description: "Cinquième technique de ciseau", videoUrl: "", imageUrl: "" }
                ]
            },
            formes: {
                id: "formes",
                name: "Quyền",
                frenchName: "Formes",
                techniques: [
                    { id: "j9_quyen_tan", name: "Quyền Tấn / TDQ", frenchName: "Forme des positions", description: "Forme d'entraînement des positions", videoUrl: "", imageUrl: "" },
                    { id: "j9_nhu_khi_cong_1", name: "Nhu Khí Công Quyền 1", frenchName: "Forme respiration 1", description: "Première forme de respiration et souplesse", videoUrl: "", imageUrl: "" }
                ]
            },
            formes_deux: {
                id: "formes_deux",
                name: "Đối luyện",
                frenchName: "Formes à deux",
                techniques: [
                    { id: "j9_song_luyen_1", name: "Song luyện 1", frenchName: "Pratique à deux 1", description: "Première pratique à deux", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Lý Thuyết",
                frenchName: "Théorie",
                techniques: [
                    { id: "j9_to_duong", name: "Tổ đường", frenchName: "Le Tổ Đường", description: "Le siège de l'école et son histoire", videoUrl: "", imageUrl: "" },
                    { id: "j9_10_principes_profonds", name: "10 điều tâm niệm sâu", frenchName: "10 principes approfondis", description: "Signification profonde des 10 principes", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    }
});


// ==================== PROGRAMME ADULTE (DÉBUT) ====================

var PROGRAM_ADULT_DEFAULT = {
    
    // ===== TU VE ADULTE - Niveau se défendre =====
    tu_ve_adult: {
        id: "tu_ve_adult",
        name: "Tự Vệ",
        frenchName: "Niveau Se Défendre",
        duration: "3 mois",
        hours: 60,
        color: "bleu-fonce",
        order: 1,
        unlocked: true,
        modules: {
            positions: {
                id: "positions",
                name: "Lối đứng tấn",
                frenchName: "Positions (6)",
                techniques: [
                    { id: "a_lap_tan", name: "Lập tấn", frenchName: "Position debout", description: "Position de base debout, pieds joints", videoUrl: "", imageUrl: "" },
                    { id: "a_trung_binh_tan", name: "Trung bình tấn", frenchName: "Position centrale", description: "Position du cavalier", videoUrl: "", imageUrl: "" },
                    { id: "a_dinh_tan", name: "Đinh tấn", frenchName: "Position du clou", description: "Position en T stable", videoUrl: "", imageUrl: "" },
                    { id: "a_hoi_tan", name: "Hồi tấn", frenchName: "Position de retour", description: "Position de repli", videoUrl: "", imageUrl: "" },
                    { id: "a_trao_ma_tan", name: "Trảo mã tấn", frenchName: "Position du sabot", description: "Position du sabot de cheval", videoUrl: "", imageUrl: "" },
                    { id: "a_quy_tan", name: "Quỳ tấn", frenchName: "Position à genoux", description: "Position agenouillée", videoUrl: "", imageUrl: "" }
                ]
            },
            coups_poing: {
                id: "coups_poing",
                name: "Đấm",
                frenchName: "Coups de poing (6)",
                techniques: [
                    { id: "a_dam_thang", name: "Đấm thẳng", frenchName: "Coup direct", description: "Coup de poing direct vers l'avant", videoUrl: "", imageUrl: "" },
                    { id: "a_dam_moc", name: "Đấm móc", frenchName: "Coup crochet", description: "Coup de poing en arc horizontal", videoUrl: "", imageUrl: "" },
                    { id: "a_dam_lao", name: "Đấm lao", frenchName: "Coup jeté", description: "Coup de poing jeté vers l'avant", videoUrl: "", imageUrl: "" },
                    { id: "a_dam_muc", name: "Đấm múc", frenchName: "Coup remontant", description: "Uppercut", videoUrl: "", imageUrl: "" },
                    { id: "a_bat_nguoc", name: "Bật ngược", frenchName: "Extérieur couché", description: "Coup de poing revers", videoUrl: "", imageUrl: "" },
                    { id: "a_phat_ngang", name: "Phạt ngang", frenchName: "Frappe latérale", description: "Frappe horizontale", videoUrl: "", imageUrl: "" }
                ]
            },
            tranchants: {
                id: "tranchants",
                name: "Chém cạnh tay",
                frenchName: "Tranchants de main (4)",
                techniques: [
                    { id: "a_chem_1", name: "Chém số 1", frenchName: "Tranchant n°1", description: "Tranchant de main de haut en bas", videoUrl: "", imageUrl: "" },
                    { id: "a_chem_2", name: "Chém số 2", frenchName: "Tranchant n°2", description: "Tranchant horizontal", videoUrl: "", imageUrl: "" },
                    { id: "a_chem_3", name: "Chém số 3", frenchName: "Tranchant n°3", description: "Tranchant remontant", videoUrl: "", imageUrl: "" },
                    { id: "a_chem_4", name: "Chém số 4", frenchName: "Tranchant n°4", description: "Tranchant diagonal", videoUrl: "", imageUrl: "" }
                ]
            },
            coups_pied: {
                id: "coups_pied",
                name: "Đá",
                frenchName: "Coups de pied (4)",
                techniques: [
                    { id: "a_da_thang", name: "Đá thẳng", frenchName: "Coup direct", description: "Coup de pied frontal direct", videoUrl: "", imageUrl: "" },
                    { id: "a_da_canh", name: "Đá cạnh", frenchName: "Coup latéral", description: "Coup de pied de côté", videoUrl: "", imageUrl: "" },
                    { id: "a_da_tat", name: "Đá tạt", frenchName: "Coup circulaire", description: "Coup de pied giflé circulaire", videoUrl: "", imageUrl: "" },
                    { id: "a_dap_ngang", name: "Đạp ngang", frenchName: "Écrasé latéral", description: "Coup de pied écrasé sur le côté", videoUrl: "", imageUrl: "" }
                ]
            },
            coudes: {
                id: "coudes",
                name: "Chỏ",
                frenchName: "Coups de coude (4)",
                techniques: [
                    { id: "a_cho_1", name: "Chỏ số 1", frenchName: "Coude n°1", description: "Coup de coude horizontal", videoUrl: "", imageUrl: "" },
                    { id: "a_cho_2", name: "Chỏ số 2", frenchName: "Coude n°2", description: "Coup de coude remontant", videoUrl: "", imageUrl: "" },
                    { id: "a_cho_3", name: "Chỏ số 3", frenchName: "Coude n°3", description: "Coup de coude descendant", videoUrl: "", imageUrl: "" },
                    { id: "a_cho_4", name: "Chỏ số 4", frenchName: "Coude n°4", description: "Coup de coude arrière", videoUrl: "", imageUrl: "" }
                ]
            },
            blocages: {
                id: "blocages",
                name: "Gạt cạnh tay",
                frenchName: "Blocages (4)",
                techniques: [
                    { id: "a_gat_1", name: "Gạt số 1", frenchName: "Blocage n°1", description: "Blocage haut", videoUrl: "", imageUrl: "" },
                    { id: "a_gat_2", name: "Gạt số 2", frenchName: "Blocage n°2", description: "Blocage médian extérieur", videoUrl: "", imageUrl: "" },
                    { id: "a_gat_3", name: "Gạt số 3", frenchName: "Blocage n°3", description: "Blocage médian intérieur", videoUrl: "", imageUrl: "" },
                    { id: "a_gat_4", name: "Gạt số 4", frenchName: "Blocage n°4", description: "Blocage bas", videoUrl: "", imageUrl: "" }
                ]
            },
            degagements: {
                id: "degagements",
                name: "Khóa gỡ",
                frenchName: "Dégagements (10)",
                techniques: [
                    { id: "a_bop_co_truoc_1", name: "Bóp cổ trước 1", frenchName: "Étranglement devant n°1", description: "Dégagement étranglement par devant n°1", videoUrl: "", imageUrl: "" },
                    { id: "a_bop_co_truoc_2", name: "Bóp cổ trước 2", frenchName: "Étranglement devant n°2", description: "Dégagement étranglement par devant n°2", videoUrl: "", imageUrl: "" },
                    { id: "a_bop_co_sau", name: "Bóp cổ sau", frenchName: "Étranglement derrière", description: "Dégagement étranglement par derrière", videoUrl: "", imageUrl: "" },
                    { id: "a_nam_nguc_ao_1", name: "Nắm ngực áo 1", frenchName: "Saisie au col n°1", description: "Dégagement saisie au col n°1", videoUrl: "", imageUrl: "" },
                    { id: "a_nam_nguc_ao_2", name: "Nắm ngực áo 2", frenchName: "Saisie au col n°2", description: "Dégagement saisie au col n°2", videoUrl: "", imageUrl: "" },
                    { id: "a_om_truoc_khong_tay", name: "Ôm trước không tay", frenchName: "Saisie devant sans bras", description: "Dégagement saisie par devant sans les bras", videoUrl: "", imageUrl: "" },
                    { id: "a_om_truoc_ca_tay", name: "Ôm trước cả tay", frenchName: "Saisie devant avec bras", description: "Dégagement saisie par devant avec les bras", videoUrl: "", imageUrl: "" },
                    { id: "a_om_sau_khong_tay", name: "Ôm sau không tay", frenchName: "Saisie derrière sans bras", description: "Dégagement saisie par derrière sans les bras", videoUrl: "", imageUrl: "" },
                    { id: "a_om_sau_ca_tay", name: "Ôm sau cả tay", frenchName: "Saisie derrière avec bras", description: "Dégagement saisie par derrière avec les bras", videoUrl: "", imageUrl: "" },
                    { id: "a_om_ngang", name: "Ôm ngang", frenchName: "Saisie sur le côté", description: "Dégagement saisie latérale", videoUrl: "", imageUrl: "" }
                ]
            },
            cles_bras: {
                id: "cles_bras",
                name: "Khóa tay đạt",
                frenchName: "Clés de bras (2)",
                techniques: [
                    { id: "a_khoa_tay_dat_1", name: "Khóa tay đạt 1", frenchName: "Clé de bras n°1", description: "Première clé de bras", videoUrl: "", imageUrl: "" },
                    { id: "a_khoa_tay_dat_2", name: "Khóa tay đạt 2", frenchName: "Clé de bras n°2", description: "Deuxième clé de bras", videoUrl: "", imageUrl: "" }
                ]
            },
            assaut: {
                id: "assaut",
                name: "Chiến lược",
                frenchName: "Techniques d'assaut (5)",
                techniques: [
                    { id: "a_chien_luoc_1", name: "Chiến lược 1", frenchName: "Technique d'assaut n°1", description: "Première technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a_chien_luoc_2", name: "Chiến lược 2", frenchName: "Technique d'assaut n°2", description: "Deuxième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a_chien_luoc_3", name: "Chiến lược 3", frenchName: "Technique d'assaut n°3", description: "Troisième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a_chien_luoc_4", name: "Chiến lược 4", frenchName: "Technique d'assaut n°4", description: "Quatrième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a_chien_luoc_5", name: "Chiến lược 5", frenchName: "Technique d'assaut n°5", description: "Cinquième technique d'assaut", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Võ Đạo",
                frenchName: "Théorie",
                techniques: [
                    { id: "a_intro_vovinam", name: "Giới thiệu VVN", frenchName: "Introduction Vovinam", description: "Introduction au Vovinam Việt Võ Đạo", videoUrl: "", imageUrl: "" },
                    { id: "a_vo_phuc", name: "Võ phục", frenchName: "Le võ phục", description: "La tenue et la façon de nouer la ceinture", videoUrl: "", imageUrl: "" },
                    { id: "a_vo_duong", name: "Võ đường", frenchName: "Le võ đường", description: "Le dojo et ses règles", videoUrl: "", imageUrl: "" },
                    { id: "a_nghiem_le", name: "Nghiêm lễ", frenchName: "Le salut", description: "La manière de saluer et sa signification", videoUrl: "", imageUrl: "" },
                    { id: "a_10_nguyen_ly", name: "10 điều tâm niệm", frenchName: "Les 10 principes", description: "Les 10 principes fondamentaux", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    },
    
    // ===== NHAP MON ADULTE - Niveau porte d'entrée =====
    nhap_mon_adult: {
        id: "nhap_mon_adult",
        name: "Nhập Môn",
        frenchName: "Niveau Porte d'entrée",
        duration: "3 mois",
        hours: 60,
        color: "bleu-fonce",
        order: 2,
        unlocked: false,
        modules: {
            positions: {
                id: "positions",
                name: "Lối đứng tấn",
                frenchName: "Positions (5)",
                techniques: [
                    { id: "a1_doc_cuoc_tan", name: "Độc cước tấn", frenchName: "Position pied solitaire", description: "Position sur un pied", videoUrl: "", imageUrl: "" },
                    { id: "a1_tam_giac_tan", name: "Tam giác tấn", frenchName: "Position du triangle", description: "Position en triangle", videoUrl: "", imageUrl: "" },
                    { id: "a1_cung_tien_tan", name: "Cung tiền tấn", frenchName: "Position de l'arc", description: "Position de l'arc vers l'avant", videoUrl: "", imageUrl: "" },
                    { id: "a1_xa_tan", name: "Xà tấn", frenchName: "Position du serpent", description: "Position basse du serpent", videoUrl: "", imageUrl: "" },
                    { id: "a1_bat_cuoc_tan", name: "Bát cước tấn", frenchName: "Position pieds en huit", description: "Position des pieds en huit", videoUrl: "", imageUrl: "" }
                ]
            },
            genoux: {
                id: "genoux",
                name: "Gối",
                frenchName: "Coups de genoux (4)",
                techniques: [
                    { id: "a1_goi_1", name: "Gối số 1", frenchName: "Genou n°1", description: "Coup de genou direct", videoUrl: "", imageUrl: "" },
                    { id: "a1_goi_2", name: "Gối số 2", frenchName: "Genou n°2", description: "Coup de genou circulaire", videoUrl: "", imageUrl: "" },
                    { id: "a1_goi_3", name: "Gối số 3", frenchName: "Genou n°3", description: "Coup de genou latéral", videoUrl: "", imageUrl: "" },
                    { id: "a1_goi_4", name: "Gối số 4", frenchName: "Genou n°4", description: "Coup de genou sauté", videoUrl: "", imageUrl: "" }
                ]
            },
            saut: {
                id: "saut",
                name: "Nhảy",
                frenchName: "Saut",
                techniques: [
                    { id: "a1_nhay_chan_tri", name: "Nhảy chân trì", frenchName: "Saut groupé", description: "Saut groupé de base", videoUrl: "", imageUrl: "" }
                ]
            },
            assaut: {
                id: "assaut",
                name: "Chiến lược",
                frenchName: "Techniques d'assaut (5)",
                techniques: [
                    { id: "a1_chien_luoc_6", name: "Chiến lược 6", frenchName: "Technique d'assaut n°6", description: "Sixième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a1_chien_luoc_7", name: "Chiến lược 7", frenchName: "Technique d'assaut n°7", description: "Septième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a1_chien_luoc_8", name: "Chiến lược 8", frenchName: "Technique d'assaut n°8", description: "Huitième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a1_chien_luoc_9", name: "Chiến lược 9", frenchName: "Technique d'assaut n°9", description: "Neuvième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a1_chien_luoc_10", name: "Chiến lược 10", frenchName: "Technique d'assaut n°10", description: "Dixième technique d'assaut", videoUrl: "", imageUrl: "" }
                ]
            },
            contre_attaque: {
                id: "contre_attaque",
                name: "Phản đòn cơ bản N1",
                frenchName: "Contre-attaques N1 (12)",
                techniques: [
                    { id: "a1_phan_dam_thang_p_1", name: "Phản đấm thẳng phải 1", frenchName: "Contre direct droit n°1", description: "Contre coup de poing direct droit n°1", videoUrl: "", imageUrl: "" },
                    { id: "a1_phan_dam_thang_t_1", name: "Phản đấm thẳng trái 1", frenchName: "Contre direct gauche n°1", description: "Contre coup de poing direct gauche n°1", videoUrl: "", imageUrl: "" },
                    { id: "a1_phan_dam_moc_p_1", name: "Phản đấm móc phải 1", frenchName: "Contre crochet droit n°1", description: "Contre coup de poing crochet droit n°1", videoUrl: "", imageUrl: "" },
                    { id: "a1_phan_dam_moc_t_1", name: "Phản đấm móc trái 1", frenchName: "Contre crochet gauche n°1", description: "Contre coup de poing crochet gauche n°1", videoUrl: "", imageUrl: "" },
                    { id: "a1_phan_dam_lao_p_1", name: "Phản đấm lao phải 1", frenchName: "Contre jeté droit n°1", description: "Contre coup de poing jeté droit n°1", videoUrl: "", imageUrl: "" },
                    { id: "a1_phan_dam_lao_t_1", name: "Phản đấm lao trái 1", frenchName: "Contre jeté gauche n°1", description: "Contre coup de poing jeté gauche n°1", videoUrl: "", imageUrl: "" },
                    { id: "a1_phan_dam_muc_p_1", name: "Phản đấm múc phải 1", frenchName: "Contre remontant droit n°1", description: "Contre coup de poing remontant droit n°1", videoUrl: "", imageUrl: "" },
                    { id: "a1_phan_dam_muc_t_1", name: "Phản đấm múc trái 1", frenchName: "Contre remontant gauche n°1", description: "Contre coup de poing remontant gauche n°1", videoUrl: "", imageUrl: "" },
                    { id: "a1_phan_dam_thap_p_1", name: "Phản đấm thấp phải 1", frenchName: "Contre bas droit n°1", description: "Contre coup de poing bas droit n°1", videoUrl: "", imageUrl: "" },
                    { id: "a1_phan_dam_thap_t_1", name: "Phản đấm thấp trái 1", frenchName: "Contre bas gauche n°1", description: "Contre coup de poing bas gauche n°1", videoUrl: "", imageUrl: "" },
                    { id: "a1_phan_dam_tu_do_1", name: "Phản đấm tự do 1", frenchName: "Contre coup libre n°1", description: "Contre coup de poing libre n°1", videoUrl: "", imageUrl: "" },
                    { id: "a1_phan_dam_tu_do_2", name: "Phản đấm tự do 2", frenchName: "Contre coup libre n°2", description: "Contre coup de poing libre n°2", videoUrl: "", imageUrl: "" }
                ]
            },
            formes: {
                id: "formes",
                name: "Đòn Luyện",
                frenchName: "Formes",
                techniques: [
                    { id: "a1_nhap_mon_quyen", name: "Nhập Môn Quyện", frenchName: "Forme porte d'entrée", description: "Leçon de la porte d'entrée", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Võ Đạo",
                frenchName: "Théorie",
                techniques: [
                    { id: "a1_conception_art", name: "Quan niệm võ thuật", frenchName: "Conception art martial", description: "Conception de l'art martial", videoUrl: "", imageUrl: "" },
                    { id: "a1_vertus", name: "Đức tính môn sinh", frenchName: "Vertus des adeptes", description: "Les vertus des adeptes du Vovinam", videoUrl: "", imageUrl: "" },
                    { id: "a1_couleurs_ceintures", name: "Màu đai", frenchName: "Couleurs des ceintures", description: "Signification des couleurs des ceintures", videoUrl: "", imageUrl: "" },
                    { id: "a1_titres_grades", name: "Cấp bậc", frenchName: "Titres et grades", description: "Les titres et grades du Vovinam", videoUrl: "", imageUrl: "" },
                    { id: "a1_ecusson", name: "Huy hiệu", frenchName: "L'écusson", description: "L'écusson du môn phai", videoUrl: "", imageUrl: "" },
                    { id: "a1_drapeau", name: "Cờ môn phai", frenchName: "Le drapeau", description: "Le drapeau du môn phai", videoUrl: "", imageUrl: "" },
                    { id: "a1_fondateur", name: "Sáng tổ sư", frenchName: "Le fondateur", description: "Quelques traits sur le fondateur", videoUrl: "", imageUrl: "" },
                    { id: "a1_histoire_1938_1960", name: "Lịch sử 1938-1960", frenchName: "Histoire 1938-1960", description: "Développement du môn phai de 1938 à 1960", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    }
};

console.log('✅ Partie 3/6 chargée: Suite Programme Junior + Début Programme Adulte');
// ==================== PROGRAMME ADULTE (SUITE) ====================

Object.assign(PROGRAM_ADULT_DEFAULT, {
    
    // ===== LAM DAI 1 ADULTE - Ceinture bleue une barrette =====
    lam_dai_1_adult: {
        id: "lam_dai_1_adult",
        name: "Lam Đai I cấp",
        frenchName: "Ceinture bleue I barrette",
        duration: "6 mois",
        hours: 120,
        color: "bleu-fonce",
        order: 3,
        unlocked: false,
        modules: {
            courses: {
                id: "courses",
                name: "Chạy tại chổ",
                frenchName: "Courses sur place (5)",
                techniques: [
                    { id: "a2_chay_1", name: "Chạy tại chổ 1", frenchName: "Course sur place n°1", description: "Première course sur place", videoUrl: "", imageUrl: "" },
                    { id: "a2_chay_2", name: "Chạy tại chổ 2", frenchName: "Course sur place n°2", description: "Deuxième course sur place", videoUrl: "", imageUrl: "" },
                    { id: "a2_chay_3", name: "Chạy tại chổ 3", frenchName: "Course sur place n°3", description: "Troisième course sur place", videoUrl: "", imageUrl: "" },
                    { id: "a2_chay_4", name: "Chạy tại chổ 4", frenchName: "Course sur place n°4", description: "Quatrième course sur place", videoUrl: "", imageUrl: "" },
                    { id: "a2_chay_5", name: "Chạy tại chổ 5", frenchName: "Course sur place n°5", description: "Cinquième course sur place", videoUrl: "", imageUrl: "" }
                ]
            },
            coudes: {
                id: "coudes",
                name: "Chỏ",
                frenchName: "Coups de coude (4)",
                techniques: [
                    { id: "a2_cho_5", name: "Chỏ số 5", frenchName: "Coude n°5", description: "Cinquième coup de coude", videoUrl: "", imageUrl: "" },
                    { id: "a2_cho_6", name: "Chỏ số 6", frenchName: "Coude n°6", description: "Sixième coup de coude", videoUrl: "", imageUrl: "" },
                    { id: "a2_cho_7", name: "Chỏ số 7", frenchName: "Coude n°7", description: "Septième coup de coude", videoUrl: "", imageUrl: "" },
                    { id: "a2_cho_8", name: "Chỏ số 8", frenchName: "Coude n°8", description: "Huitième coup de coude", videoUrl: "", imageUrl: "" }
                ]
            },
            degagements: {
                id: "degagements",
                name: "Khóa gỡ",
                frenchName: "Dégagements (10)",
                techniques: [
                    { id: "a2_nam_toc_truoc_1", name: "Nắm tóc trước 1", frenchName: "Saisie cheveux devant n°1", description: "Saisie des cheveux par devant n°1", videoUrl: "", imageUrl: "" },
                    { id: "a2_nam_toc_truoc_2", name: "Nắm tóc trước 2", frenchName: "Saisie cheveux devant n°2", description: "Saisie des cheveux par devant n°2", videoUrl: "", imageUrl: "" },
                    { id: "a2_nam_toc_sau_1", name: "Nắm tóc sau 1", frenchName: "Saisie cheveux derrière n°1", description: "Saisie des cheveux par derrière n°1", videoUrl: "", imageUrl: "" },
                    { id: "a2_nam_toc_sau_2", name: "Nắm tóc sau 2", frenchName: "Saisie cheveux derrière n°2", description: "Saisie des cheveux par derrière n°2", videoUrl: "", imageUrl: "" },
                    { id: "a2_nam_tay_cung_ben", name: "Nắm tay cùng bên", frenchName: "Saisie poignet même côté", description: "Saisie du poignet du même côté", videoUrl: "", imageUrl: "" },
                    { id: "a2_nam_tay_khac_ben", name: "Nắm tay khác bên", frenchName: "Saisie poignet opposé", description: "Saisie du poignet du côté opposé", videoUrl: "", imageUrl: "" },
                    { id: "a2_2_tay_nam_2_tay_truoc", name: "2 tay nắm 2 tay trước", frenchName: "Saisie poignets devant", description: "Saisie des poignets par devant", videoUrl: "", imageUrl: "" },
                    { id: "a2_2_tay_nam_2_tay_sau", name: "2 tay nắm 2 tay sau", frenchName: "Saisie poignets derrière", description: "Saisie des poignets par derrière", videoUrl: "", imageUrl: "" },
                    { id: "a2_2_tay_nam_1_tay", name: "2 tay nắm 1 tay trước", frenchName: "Deux mains saisissent une", description: "Saisie d'un poignet à deux mains", videoUrl: "", imageUrl: "" },
                    { id: "a2_khoa_sau_vong_gay", name: "Khóa sau vòng gáy", frenchName: "Clé épaules derrière", description: "Clé aux épaules par derrière (nelson)", videoUrl: "", imageUrl: "" }
                ]
            },
            cles_bras: {
                id: "cles_bras",
                name: "Khóa tay đạt",
                frenchName: "Clés de bras (2)",
                techniques: [
                    { id: "a2_khoa_tay_dat_3", name: "Khóa tay đạt 3", frenchName: "Clé de bras n°3", description: "Troisième clé de bras", videoUrl: "", imageUrl: "" },
                    { id: "a2_khoa_tay_dat_4", name: "Khóa tay đạt 4", frenchName: "Clé de bras n°4", description: "Quatrième clé de bras", videoUrl: "", imageUrl: "" }
                ]
            },
            assaut: {
                id: "assaut",
                name: "Chiến lược",
                frenchName: "Techniques d'assaut (5)",
                techniques: [
                    { id: "a2_chien_luoc_11", name: "Chiến lược 11", frenchName: "Technique d'assaut n°11", description: "Onzième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a2_chien_luoc_12", name: "Chiến lược 12", frenchName: "Technique d'assaut n°12", description: "Douzième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a2_chien_luoc_13", name: "Chiến lược 13", frenchName: "Technique d'assaut n°13", description: "Treizième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a2_chien_luoc_14", name: "Chiến lược 14", frenchName: "Technique d'assaut n°14", description: "Quatorzième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a2_chien_luoc_15", name: "Chiến lược 15", frenchName: "Technique d'assaut n°15", description: "Quinzième technique d'assaut", videoUrl: "", imageUrl: "" }
                ]
            },
            contre_pied: {
                id: "contre_pied",
                name: "Phản đá",
                frenchName: "Contre coups de pied (4)",
                techniques: [
                    { id: "a2_phan_da_thang_1", name: "Phản đá thẳng 1", frenchName: "Contre coup direct n°1", description: "Contre coup de pied direct n°1", videoUrl: "", imageUrl: "" },
                    { id: "a2_phan_da_canh_1", name: "Phản đá cạnh 1", frenchName: "Contre coup côté n°1", description: "Contre coup de pied de côté n°1", videoUrl: "", imageUrl: "" },
                    { id: "a2_phan_da_tat_1", name: "Phản đá tạt 1", frenchName: "Contre coup circulaire n°1", description: "Contre coup de pied circulaire n°1", videoUrl: "", imageUrl: "" },
                    { id: "a2_phan_dap_ngang_1", name: "Phản đạp ngang 1", frenchName: "Contre écrasé latéral n°1", description: "Contre écrasé latéral n°1", videoUrl: "", imageUrl: "" }
                ]
            },
            ciseaux: {
                id: "ciseaux",
                name: "Đòn chân",
                frenchName: "Ciseaux (4)",
                techniques: [
                    { id: "a2_don_chan_1", name: "Đòn chân 1", frenchName: "Ciseau n°1", description: "Première technique de ciseau", videoUrl: "", imageUrl: "" },
                    { id: "a2_don_chan_2", name: "Đòn chân 2", frenchName: "Ciseau n°2", description: "Deuxième technique de ciseau", videoUrl: "", imageUrl: "" },
                    { id: "a2_don_chan_3", name: "Đòn chân 3", frenchName: "Ciseau n°3", description: "Troisième technique de ciseau", videoUrl: "", imageUrl: "" },
                    { id: "a2_don_chan_4", name: "Đòn chân 4", frenchName: "Ciseau n°4", description: "Quatrième technique de ciseau", videoUrl: "", imageUrl: "" }
                ]
            },
            formes: {
                id: "formes",
                name: "Đòn Luyện",
                frenchName: "Formes",
                techniques: [
                    { id: "a2_thap_tu_quyen", name: "Thập Tự Quyền", frenchName: "Forme de la croix", description: "Leçon de la croix", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Võ Đạo",
                frenchName: "Théorie",
                techniques: [
                    { id: "a2_10_principes_profonds", name: "10 điều tâm niệm sâu", frenchName: "10 principes approfondis", description: "Significations profondes des 10 principes fondamentaux", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    },
    
    // ===== LAM DAI 2 ADULTE - Ceinture bleue deux barrettes =====
    lam_dai_2_adult: {
        id: "lam_dai_2_adult",
        name: "Lam Đai II cấp",
        frenchName: "Ceinture bleue II barrettes",
        duration: "6 mois",
        hours: 120,
        color: "bleu-fonce",
        order: 4,
        unlocked: false,
        modules: {
            cles_bras: {
                id: "cles_bras",
                name: "Khóa tay đạt",
                frenchName: "Clés de bras (2)",
                techniques: [
                    { id: "a3_khoa_tay_dat_5", name: "Khóa tay đạt 5", frenchName: "Clé de bras n°5", description: "Cinquième clé de bras", videoUrl: "", imageUrl: "" },
                    { id: "a3_khoa_tay_dat_6", name: "Khóa tay đạt 6", frenchName: "Clé de bras n°6", description: "Sixième clé de bras", videoUrl: "", imageUrl: "" }
                ]
            },
            degagement_pied: {
                id: "degagement_pied",
                name: "Xô ẩn đạp bụng",
                frenchName: "Dégagement pied au ventre (2)",
                techniques: [
                    { id: "a3_xo_an_dap_bung_1", name: "Xô ẩn đạp bụng 1", frenchName: "Dégagement pied ventre n°1", description: "Dégagement pied au ventre n°1", videoUrl: "", imageUrl: "" },
                    { id: "a3_xo_an_dap_bung_2", name: "Xô ẩn đạp bụng 2", frenchName: "Dégagement pied ventre n°2", description: "Dégagement pied au ventre n°2", videoUrl: "", imageUrl: "" }
                ]
            },
            assaut: {
                id: "assaut",
                name: "Chiến lược",
                frenchName: "Techniques d'assaut (5)",
                techniques: [
                    { id: "a3_chien_luoc_16", name: "Chiến lược 16", frenchName: "Technique d'assaut n°16", description: "Seizième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a3_chien_luoc_17", name: "Chiến lược 17", frenchName: "Technique d'assaut n°17", description: "Dix-septième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a3_chien_luoc_18", name: "Chiến lược 18", frenchName: "Technique d'assaut n°18", description: "Dix-huitième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a3_chien_luoc_19", name: "Chiến lược 19", frenchName: "Technique d'assaut n°19", description: "Dix-neuvième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a3_chien_luoc_20", name: "Chiến lược 20", frenchName: "Technique d'assaut n°20", description: "Vingtième technique d'assaut", videoUrl: "", imageUrl: "" }
                ]
            },
            ciseaux: {
                id: "ciseaux",
                name: "Đòn chân",
                frenchName: "Ciseaux (2)",
                techniques: [
                    { id: "a3_don_chan_5", name: "Đòn chân 5", frenchName: "Ciseau n°5", description: "Cinquième technique de ciseau", videoUrl: "", imageUrl: "" },
                    { id: "a3_don_chan_6", name: "Đòn chân 6", frenchName: "Ciseau n°6", description: "Sixième technique de ciseau", videoUrl: "", imageUrl: "" }
                ]
            },
            formes: {
                id: "formes",
                name: "Đòn Luyện",
                frenchName: "Formes",
                techniques: [
                    { id: "a3_long_ho_quyen", name: "Long Hổ Quyền", frenchName: "Forme dragon tigre", description: "Leçon du dragon et du tigre", videoUrl: "", imageUrl: "" }
                ]
            },
            formes_deux: {
                id: "formes_deux",
                name: "Song Luyện",
                frenchName: "Formes à deux",
                techniques: [
                    { id: "a3_song_luyen_1", name: "Song luyện 1", frenchName: "Pratique à deux n°1", description: "Pratique à deux n°1", videoUrl: "", imageUrl: "" },
                    { id: "a3_lien_hoan_doi_luyen_1", name: "Liên hoàn đối luyện 1", frenchName: "Pratique cercle n°1", description: "Pratique à deux en continuité de cercle n°1", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Võ Đạo",
                frenchName: "Théorie",
                techniques: [
                    { id: "a3_intro_art_martial", name: "Giới thiệu võ đạo", frenchName: "Introduction art martial", description: "Introduction de l'art martial et de la voie", videoUrl: "", imageUrl: "" },
                    { id: "a3_legs_nationaux", name: "Di sản dân tộc", frenchName: "Legs nationaux", description: "Les legs nationaux retransmis de génération en génération", videoUrl: "", imageUrl: "" },
                    { id: "a3_but_principes", name: "Mục đích và nguyên tắc", frenchName: "Buts et principes", description: "Le but et les principes directeurs du Vovinam", videoUrl: "", imageUrl: "" },
                    { id: "a3_harmonie", name: "Cương nhu phối hợp", frenchName: "Harmonie force souplesse", description: "Principe de l'harmonie entre force et souplesse", videoUrl: "", imageUrl: "" },
                    { id: "a3_adaptation", name: "Phương pháp thích nghi", frenchName: "Manières d'adaptation", description: "Les manières d'adaptation du Vovinam", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    },
    
    // ===== LAM DAI 3 ADULTE - Ceinture bleue trois barrettes =====
    lam_dai_3_adult: {
        id: "lam_dai_3_adult",
        name: "Lam Đai III cấp",
        frenchName: "Ceinture bleue III barrettes",
        duration: "6 mois",
        hours: 120,
        color: "bleu-fonce",
        order: 5,
        unlocked: false,
        modules: {
            contre_attaque_n2: {
                id: "contre_attaque_n2",
                name: "Phản đòn cơ bản N2",
                frenchName: "Contre-attaques N2 (16)",
                techniques: [
                    { id: "a4_phan_dam_thang_p_2", name: "Phản đấm thẳng phải 2", frenchName: "Contre direct droit n°2", description: "Contre coup de poing direct droit n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_dam_thang_t_2", name: "Phản đấm thẳng trái 2", frenchName: "Contre direct gauche n°2", description: "Contre coup de poing direct gauche n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_dam_moc_p_2", name: "Phản đấm móc phải 2", frenchName: "Contre crochet droit n°2", description: "Contre coup de poing crochet droit n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_dam_moc_t_2", name: "Phản đấm móc trái 2", frenchName: "Contre crochet gauche n°2", description: "Contre coup de poing crochet gauche n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_dam_lao_p_2", name: "Phản đấm lao phải 2", frenchName: "Contre jeté droit n°2", description: "Contre coup de poing jeté droit n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_dam_lao_t_2", name: "Phản đấm lao trái 2", frenchName: "Contre jeté gauche n°2", description: "Contre coup de poing jeté gauche n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_dam_muc_p_2", name: "Phản đấm múc phải 2", frenchName: "Contre remontant droit n°2", description: "Contre coup de poing remontant droit n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_dam_muc_t_2", name: "Phản đấm múc trái 2", frenchName: "Contre remontant gauche n°2", description: "Contre coup de poing remontant gauche n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_dam_thap_p_2", name: "Phản đấm thấp phải 2", frenchName: "Contre bas droit n°2", description: "Contre coup de poing bas droit n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_dam_thap_t_2", name: "Phản đấm thấp trái 2", frenchName: "Contre bas gauche n°2", description: "Contre coup de poing bas gauche n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_dam_2_tay_1", name: "Phản đấm hai tay 1", frenchName: "Contre double coup n°1", description: "Contre double coup de poing n°1", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_dam_2_tay_2", name: "Phản đấm hai tay 2", frenchName: "Contre double coup n°2", description: "Contre double coup de poing n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_da_thang_2", name: "Phản đá thẳng 2", frenchName: "Contre pied direct n°2", description: "Contre coup de pied direct n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_da_canh_2", name: "Phản đá cạnh 2", frenchName: "Contre pied côté n°2", description: "Contre coup de pied de côté n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_da_tat_2", name: "Phản đá tạt 2", frenchName: "Contre pied circulaire n°2", description: "Contre coup de pied circulaire n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_phan_dap_ngang_2", name: "Phản đạp ngang 2", frenchName: "Contre écrasé n°2", description: "Contre écrasé latéral n°2", videoUrl: "", imageUrl: "" }
                ]
            },
            lutte: {
                id: "lutte",
                name: "Thế vật",
                frenchName: "Techniques de lutte (10)",
                techniques: [
                    { id: "a4_the_vat_1", name: "Thế vật 1", frenchName: "Technique lutte n°1", description: "Technique de lutte n°1", videoUrl: "", imageUrl: "" },
                    { id: "a4_the_vat_2", name: "Thế vật 2", frenchName: "Technique lutte n°2", description: "Technique de lutte n°2", videoUrl: "", imageUrl: "" },
                    { id: "a4_the_vat_3", name: "Thế vật 3", frenchName: "Technique lutte n°3", description: "Technique de lutte n°3", videoUrl: "", imageUrl: "" },
                    { id: "a4_the_vat_4", name: "Thế vật 4", frenchName: "Technique lutte n°4", description: "Technique de lutte n°4", videoUrl: "", imageUrl: "" },
                    { id: "a4_the_vat_5", name: "Thế vật 5", frenchName: "Technique lutte n°5", description: "Technique de lutte n°5", videoUrl: "", imageUrl: "" },
                    { id: "a4_the_vat_6", name: "Thế vật 6", frenchName: "Technique lutte n°6", description: "Technique de lutte n°6", videoUrl: "", imageUrl: "" },
                    { id: "a4_the_vat_7", name: "Thế vật 7", frenchName: "Technique lutte n°7", description: "Technique de lutte n°7", videoUrl: "", imageUrl: "" },
                    { id: "a4_the_vat_8", name: "Thế vật 8", frenchName: "Technique lutte n°8", description: "Technique de lutte n°8", videoUrl: "", imageUrl: "" },
                    { id: "a4_the_vat_9", name: "Thế vật 9", frenchName: "Technique lutte n°9", description: "Technique de lutte n°9", videoUrl: "", imageUrl: "" },
                    { id: "a4_the_vat_10", name: "Thế vật 10", frenchName: "Technique lutte n°10", description: "Technique de lutte n°10", videoUrl: "", imageUrl: "" }
                ]
            },
            ciseaux: {
                id: "ciseaux",
                name: "Đòn chân",
                frenchName: "Ciseaux (3)",
                techniques: [
                    { id: "a4_don_chan_7", name: "Đòn chân 7", frenchName: "Ciseau n°7", description: "Septième technique de ciseau", videoUrl: "", imageUrl: "" },
                    { id: "a4_don_chan_8", name: "Đòn chân 8", frenchName: "Ciseau n°8", description: "Huitième technique de ciseau", videoUrl: "", imageUrl: "" },
                    { id: "a4_don_chan_9", name: "Đòn chân 9", frenchName: "Ciseau n°9", description: "Neuvième technique de ciseau", videoUrl: "", imageUrl: "" }
                ]
            },
            formes: {
                id: "formes",
                name: "Đòn Luyện",
                frenchName: "Formes",
                techniques: [
                    { id: "a4_tu_tru_quyen", name: "Tứ Trụ Quyền", frenchName: "Forme quatre piliers", description: "Leçon des quatre piliers", videoUrl: "", imageUrl: "" }
                ]
            },
            formes_deux: {
                id: "formes_deux",
                name: "Song Luyện",
                frenchName: "Formes à deux",
                techniques: [
                    { id: "a4_bai_dau_vat_1", name: "Bài đấu vật 1", frenchName: "Combat lutte n°1", description: "Leçon de combat de lutte n°1", videoUrl: "", imageUrl: "" },
                    { id: "a4_lien_hoan_doi_luyen_2", name: "Liên hoàn đối luyện 2", frenchName: "Pratique cercle n°2", description: "Pratique à deux en continuité de cercle n°2", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Võ Đạo",
                frenchName: "Théorie",
                techniques: [
                    { id: "a4_qualites", name: "Phẩm chất", frenchName: "Les qualités", description: "Les qualités du pratiquant", videoUrl: "", imageUrl: "" },
                    { id: "a4_esprit_chevaleresque", name: "Tinh thần hiệp sĩ", frenchName: "Esprit chevaleresque", description: "Analyse des similitudes et différences entre esprits chevaleresques", videoUrl: "", imageUrl: "" },
                    { id: "a4_chevalier_moderne", name: "Hiệp sĩ hiện đại", frenchName: "Chevalier moderne", description: "Conception du chevalier moderne", videoUrl: "", imageUrl: "" },
                    { id: "a4_12_regles", name: "12 quy tắc", frenchName: "12 règles perfectionnement", description: "Les 12 règles de perfectionnement", videoUrl: "", imageUrl: "" },
                    { id: "a4_histoire_arts_martiaux", name: "Lịch sử võ thuật", frenchName: "Histoire arts martiaux", description: "La progression traditionnelle de l'art martial", videoUrl: "", imageUrl: "" },
                    { id: "a4_epoques_creation", name: "Các thời kỳ", frenchName: "Époques création", description: "Les différentes époques de la création", videoUrl: "", imageUrl: "" },
                    { id: "a4_tradition_vietnamienne", name: "Truyền thống VN", frenchName: "Tradition vietnamienne", description: "La tradition des études sur l'art martial vietnamien", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    },
    
    // ===== HOANG DAI - Ceinture jaune =====
    hoang_dai: {
        id: "hoang_dai",
        name: "Hoàng Đai",
        frenchName: "Ceinture jaune",
        duration: "12 mois",
        hours: 240,
        color: "jaune",
        order: 6,
        unlocked: false,
        modules: {
            assaut: {
                id: "assaut",
                name: "Chiến lược",
                frenchName: "Techniques d'assaut (5)",
                techniques: [
                    { id: "a5_chien_luoc_21", name: "Chiến lược 21", frenchName: "Technique d'assaut n°21", description: "Vingt-et-unième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a5_chien_luoc_22", name: "Chiến lược 22", frenchName: "Technique d'assaut n°22", description: "Vingt-deuxième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a5_chien_luoc_23", name: "Chiến lược 23", frenchName: "Technique d'assaut n°23", description: "Vingt-troisième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a5_chien_luoc_24", name: "Chiến lược 24", frenchName: "Technique d'assaut n°24", description: "Vingt-quatrième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a5_chien_luoc_25", name: "Chiến lược 25", frenchName: "Technique d'assaut n°25", description: "Vingt-cinquième technique d'assaut", videoUrl: "", imageUrl: "" }
                ]
            },
            contre_attaque_n3: {
                id: "contre_attaque_n3",
                name: "Phản đòn cơ bản N3",
                frenchName: "Contre-attaques N3 (15)",
                techniques: [
                    { id: "a5_phan_dam_thang_p_3", name: "Phản đấm thẳng phải 3", frenchName: "Contre direct droit n°3", description: "Contre coup de poing direct droit n°3", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_thang_p_4", name: "Phản đấm thẳng phải 4", frenchName: "Contre direct droit n°4", description: "Contre coup de poing direct droit n°4", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_thang_p_5", name: "Phản đấm thẳng phải 5", frenchName: "Contre direct droit n°5", description: "Contre coup de poing direct droit n°5", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_thang_p_6", name: "Phản đấm thẳng phải 6", frenchName: "Contre direct droit n°6", description: "Contre coup de poing direct droit n°6", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_thang_p_7", name: "Phản đấm thẳng phải 7", frenchName: "Contre direct droit n°7", description: "Contre coup de poing direct droit n°7", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_moc_p_3", name: "Phản đấm móc phải 3", frenchName: "Contre crochet droit n°3", description: "Contre coup de poing crochet droit n°3", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_moc_p_4", name: "Phản đấm móc phải 4", frenchName: "Contre crochet droit n°4", description: "Contre coup de poing crochet droit n°4", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_moc_p_5", name: "Phản đấm móc phải 5", frenchName: "Contre crochet droit n°5", description: "Contre coup de poing crochet droit n°5", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_moc_p_6", name: "Phản đấm móc phải 6", frenchName: "Contre crochet droit n°6", description: "Contre coup de poing crochet droit n°6", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_moc_p_7", name: "Phản đấm móc phải 7", frenchName: "Contre crochet droit n°7", description: "Contre coup de poing crochet droit n°7", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_2_tay_3", name: "Phản đấm hai tay 3", frenchName: "Contre double coup n°3", description: "Contre double coup de poing n°3", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_2_tay_4", name: "Phản đấm hai tay 4", frenchName: "Contre double coup n°4", description: "Contre double coup de poing n°4", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_2_tay_5", name: "Phản đấm hai tay 5", frenchName: "Contre double coup n°5", description: "Contre double coup de poing n°5", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_2_tay_6", name: "Phản đấm hai tay 6", frenchName: "Contre double coup n°6", description: "Contre double coup de poing n°6", videoUrl: "", imageUrl: "" },
                    { id: "a5_phan_dam_2_tay_7", name: "Phản đấm hai tay 7", frenchName: "Contre double coup n°7", description: "Contre double coup de poing n°7", videoUrl: "", imageUrl: "" }
                ]
            },
            couteau: {
                id: "couteau",
                name: "Thế dao",
                frenchName: "Techniques contre couteau (12)",
                techniques: [
                    { id: "a5_the_dao_1", name: "Thế dao 1", frenchName: "Contre couteau n°1", description: "Technique contre couteau n°1", videoUrl: "", imageUrl: "" },
                    { id: "a5_the_dao_2", name: "Thế dao 2", frenchName: "Contre couteau n°2", description: "Technique contre couteau n°2", videoUrl: "", imageUrl: "" },
                    { id: "a5_the_dao_3", name: "Thế dao 3", frenchName: "Contre couteau n°3", description: "Technique contre couteau n°3", videoUrl: "", imageUrl: "" },
                    { id: "a5_the_dao_4", name: "Thế dao 4", frenchName: "Contre couteau n°4", description: "Technique contre couteau n°4", videoUrl: "", imageUrl: "" },
                    { id: "a5_the_dao_5", name: "Thế dao 5", frenchName: "Contre couteau n°5", description: "Technique contre couteau n°5", videoUrl: "", imageUrl: "" },
                    { id: "a5_the_dao_6", name: "Thế dao 6", frenchName: "Contre couteau n°6", description: "Technique contre couteau n°6", videoUrl: "", imageUrl: "" },
                    { id: "a5_the_dao_7", name: "Thế dao 7", frenchName: "Contre couteau n°7", description: "Technique contre couteau n°7", videoUrl: "", imageUrl: "" },
                    { id: "a5_the_dao_8", name: "Thế dao 8", frenchName: "Contre couteau n°8", description: "Technique contre couteau n°8", videoUrl: "", imageUrl: "" },
                    { id: "a5_the_dao_9", name: "Thế dao 9", frenchName: "Contre couteau n°9", description: "Technique contre couteau n°9", videoUrl: "", imageUrl: "" },
                    { id: "a5_the_dao_10", name: "Thế dao 10", frenchName: "Contre couteau n°10", description: "Technique contre couteau n°10", videoUrl: "", imageUrl: "" },
                    { id: "a5_the_dao_11", name: "Thế dao 11", frenchName: "Contre couteau n°11", description: "Technique contre couteau n°11", videoUrl: "", imageUrl: "" },
                    { id: "a5_the_dao_12", name: "Thế dao 12", frenchName: "Contre couteau n°12", description: "Technique contre couteau n°12", videoUrl: "", imageUrl: "" }
                ]
            },
            formes: {
                id: "formes",
                name: "Đòn Luyện",
                frenchName: "Formes",
                techniques: [
                    { id: "a5_ngu_mon_quyen", name: "Ngũ Môn Quyền", frenchName: "Forme cinq portes", description: "Leçon des cinq portes", videoUrl: "", imageUrl: "" },
                    { id: "a5_song_dao_phap", name: "Song Dao Pháp", frenchName: "Forme double couteau", description: "Leçon du double couteau", videoUrl: "", imageUrl: "" }
                ]
            },
            formes_deux: {
                id: "formes_deux",
                name: "Song Luyện",
                frenchName: "Formes à deux",
                techniques: [
                    { id: "a5_song_luyen_2", name: "Song luyện 2", frenchName: "Pratique à deux n°2", description: "Pratique à deux n°2", videoUrl: "", imageUrl: "" },
                    { id: "a5_song_luyen_dao", name: "Song luyện dao", frenchName: "Pratique couteau", description: "Pratique à deux au couteau", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Võ Đạo",
                frenchName: "Théorie",
                techniques: [
                    { id: "a5_sentiment_vovinam", name: "Tình cảm VVN", frenchName: "Sentiment Vovinam", description: "Le sentiment du Vovinam envers soi-même, famille, école...", videoUrl: "", imageUrl: "" },
                    { id: "a5_conception_amour", name: "Quan niệm tình yêu", frenchName: "Conception amour", description: "Conception de l'amour, psychologie homme et femme", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    },
    
    // ===== HOANG DAI 1 - Ceinture jaune une barrette =====
    hoang_dai_1: {
        id: "hoang_dai_1",
        name: "Hoàng Đai I cấp",
        frenchName: "Ceinture jaune I barrette",
        duration: "24 mois",
        hours: 480,
        color: "jaune",
        order: 7,
        unlocked: false,
        modules: {
            assaut: {
                id: "assaut",
                name: "Chiến lược",
                frenchName: "Techniques d'assaut (5)",
                techniques: [
                    { id: "a6_chien_luoc_26", name: "Chiến lược 26", frenchName: "Technique d'assaut n°26", description: "Vingt-sixième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a6_chien_luoc_27", name: "Chiến lược 27", frenchName: "Technique d'assaut n°27", description: "Vingt-septième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a6_chien_luoc_28", name: "Chiến lược 28", frenchName: "Technique d'assaut n°28", description: "Vingt-huitième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a6_chien_luoc_29", name: "Chiến lược 29", frenchName: "Technique d'assaut n°29", description: "Vingt-neuvième technique d'assaut", videoUrl: "", imageUrl: "" },
                    { id: "a6_chien_luoc_30", name: "Chiến lược 30", frenchName: "Technique d'assaut n°30", description: "Trentième technique d'assaut", videoUrl: "", imageUrl: "" }
                ]
            },
            epee: {
                id: "epee",
                name: "Thế kiếm",
                frenchName: "Techniques d'épée (15)",
                techniques: [
                    { id: "a6_the_kiem_1", name: "Thế kiếm 1", frenchName: "Technique épée n°1", description: "Technique d'épée n°1", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_2", name: "Thế kiếm 2", frenchName: "Technique épée n°2", description: "Technique d'épée n°2", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_3", name: "Thế kiếm 3", frenchName: "Technique épée n°3", description: "Technique d'épée n°3", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_4", name: "Thế kiếm 4", frenchName: "Technique épée n°4", description: "Technique d'épée n°4", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_5", name: "Thế kiếm 5", frenchName: "Technique épée n°5", description: "Technique d'épée n°5", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_6", name: "Thế kiếm 6", frenchName: "Technique épée n°6", description: "Technique d'épée n°6", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_7", name: "Thế kiếm 7", frenchName: "Technique épée n°7", description: "Technique d'épée n°7", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_8", name: "Thế kiếm 8", frenchName: "Technique épée n°8", description: "Technique d'épée n°8", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_9", name: "Thế kiếm 9", frenchName: "Technique épée n°9", description: "Technique d'épée n°9", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_10", name: "Thế kiếm 10", frenchName: "Technique épée n°10", description: "Technique d'épée n°10", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_11", name: "Thế kiếm 11", frenchName: "Technique épée n°11", description: "Technique d'épée n°11", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_12", name: "Thế kiếm 12", frenchName: "Technique épée n°12", description: "Technique d'épée n°12", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_13", name: "Thế kiếm 13", frenchName: "Technique épée n°13", description: "Technique d'épée n°13", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_14", name: "Thế kiếm 14", frenchName: "Technique épée n°14", description: "Technique d'épée n°14", videoUrl: "", imageUrl: "" },
                    { id: "a6_the_kiem_15", name: "Thế kiếm 15", frenchName: "Technique épée n°15", description: "Technique d'épée n°15", videoUrl: "", imageUrl: "" }
                ]
            },
            degagements_n2: {
                id: "degagements_n2",
                name: "Khóa gỡ N2",
                frenchName: "Dégagements N2 (12)",
                techniques: [
                    { id: "a6_bop_co_truoc_3", name: "Bóp cổ trước 3", frenchName: "Étranglement devant n°3", description: "Étranglement par devant n°3", videoUrl: "", imageUrl: "" },
                    { id: "a6_khoa_nghet_truoc", name: "Khóa nghẹt trước", frenchName: "Clé asphyxiante devant", description: "Clé asphyxiante par devant", videoUrl: "", imageUrl: "" },
                    { id: "a6_bop_co_sau_2", name: "Bóp cổ sau 2", frenchName: "Étranglement derrière n°2", description: "Étranglement par derrière n°2", videoUrl: "", imageUrl: "" },
                    { id: "a6_khoa_nghet_sau", name: "Khóa nghẹt sau", frenchName: "Clé asphyxiante derrière", description: "Clé asphyxiante par derrière", videoUrl: "", imageUrl: "" },
                    { id: "a6_khoa_co_ngang", name: "Khóa cổ ngang", frenchName: "Clé cou côté", description: "Clé de cou par le côté", videoUrl: "", imageUrl: "" },
                    { id: "a6_khoa_sau_vong_gay_2", name: "Khóa sau vòng gáy 2", frenchName: "Clé épaules n°2", description: "Clé aux épaules par derrière n°2", videoUrl: "", imageUrl: "" },
                    { id: "a6_nam_tay_cung_ben_2", name: "Nắm tay cùng bên 2", frenchName: "Saisie poignet même côté n°2", description: "Saisie poignet du même côté n°2", videoUrl: "", imageUrl: "" },
                    { id: "a6_nam_tay_khac_ben_2", name: "Nắm tay khác bên 2", frenchName: "Saisie poignet opposé n°2", description: "Saisie poignet du côté opposé n°2", videoUrl: "", imageUrl: "" },
                    { id: "a6_2_tay_nam_2_tay_truoc_2", name: "2 tay nắm 2 tay trước 2", frenchName: "Saisie poignets devant n°2", description: "Saisie des poignets par devant n°2", videoUrl: "", imageUrl: "" },
                    { id: "a6_2_tay_nam_2_tay_sau_2", name: "2 tay nắm 2 tay sau 2", frenchName: "Saisie poignets derrière n°2", description: "Saisie des poignets par derrière n°2", videoUrl: "", imageUrl: "" },
                    { id: "a6_2_tay_nam_1_tay_2", name: "2 tay nắm 1 tay 2", frenchName: "Deux mains saisissent une n°2", description: "Saisie d'un poignet à deux mains n°2", videoUrl: "", imageUrl: "" },
                    { id: "a6_khoa_tay_lay_dao", name: "Khóa tay để lấy dao", frenchName: "Clé pour récupérer couteau", description: "Clé de main pour récupérer un couteau", videoUrl: "", imageUrl: "" }
                ]
            },
            ciseaux: {
                id: "ciseaux",
                name: "Đòn chân",
                frenchName: "Ciseaux (5)",
                techniques: [
                    { id: "a6_don_chan_10", name: "Đòn chân 10", frenchName: "Ciseau n°10", description: "Dixième technique de ciseau", videoUrl: "", imageUrl: "" },
                    { id: "a6_don_chan_11", name: "Đòn chân 11", frenchName: "Ciseau n°11", description: "Onzième technique de ciseau", videoUrl: "", imageUrl: "" },
                    { id: "a6_don_chan_12", name: "Đòn chân 12", frenchName: "Ciseau n°12", description: "Douzième technique de ciseau", videoUrl: "", imageUrl: "" },
                    { id: "a6_don_chan_13", name: "Đòn chân 13", frenchName: "Ciseau n°13", description: "Treizième technique de ciseau", videoUrl: "", imageUrl: "" },
                    { id: "a6_don_chan_14", name: "Đòn chân 14", frenchName: "Ciseau n°14", description: "Quatorzième technique de ciseau", videoUrl: "", imageUrl: "" }
                ]
            },
            formes: {
                id: "formes",
                name: "Đòn Luyện",
                frenchName: "Formes",
                techniques: [
                    { id: "a6_vien_phuong_quyen", name: "Viên Phương Quyền", frenchName: "Forme cercle carré", description: "Leçon du cercle et du carré", videoUrl: "", imageUrl: "" },
                    { id: "a6_tinh_hoa_kiem", name: "Tinh hoa lưỡng nghi kiếm pháp", frenchName: "Forme épée dualité", description: "Leçon d'épée de la quintessence de la dualité", videoUrl: "", imageUrl: "" },
                    { id: "a6_nhu_khi_cong_2", name: "Nhu khí công quyền 2", frenchName: "Forme respiration n°2", description: "Leçon de souplesse et respiration n°2", videoUrl: "", imageUrl: "" }
                ]
            },
            formes_deux: {
                id: "formes_deux",
                name: "Song Luyện",
                frenchName: "Formes à deux",
                techniques: [
                    { id: "a6_song_luyen_3", name: "Song luyện 3", frenchName: "Pratique à deux n°3", description: "Pratique à deux n°3", videoUrl: "", imageUrl: "" }
                ]
            },
            theorie: {
                id: "theorie",
                name: "Võ Đạo",
                frenchName: "Théorie",
                techniques: [
                    { id: "a6_maniere_vivre", name: "Cách sống VVN", frenchName: "Manière de vivre", description: "La manière de vivre du Vovinam", videoUrl: "", imageUrl: "" },
                    { id: "a6_savoir_vivre", name: "Lễ nghi", frenchName: "Le savoir vivre", description: "Le savoir vivre", videoUrl: "", imageUrl: "" },
                    { id: "a6_gestion", name: "Quản lý", frenchName: "Gestion Direction", description: "Gestion – Direction – Commande", videoUrl: "", imageUrl: "" }
                ]
            }
        }
    }
});


// ==================== GESTIONNAIRE D'AUTHENTIFICATION ====================

var AuthManager = {
    
    // Connexion utilisateur
    async login(email, password) {
        if (!email || !password) {
            return { success: false, error: 'Email et mot de passe requis' };
        }
        
        const cleanEmail = email.toLowerCase().trim();
        
        try {
            // D'abord chercher dans les utilisateurs locaux
            const localUsers = JSON.parse(localStorage.getItem(APP_CONFIG.storageKeys.users) || '[]');
            let user = localUsers.find(u => u.email.toLowerCase() === cleanEmail);
            
            // Si pas trouvé localement, essayer Firebase
            if (!user) {
                try {
                    const userResult = await firebaseManager.getUserByEmail(cleanEmail);
                    if (userResult.success) {
                        user = userResult.data;
                    }
                } catch (fbError) {
                    console.log('Firebase non disponible');
                }
            }
            
            if (!user) {
                return { success: false, error: 'Compte non trouvé' };
            }
            
            // Vérifier le mot de passe
            if (user.password !== Utils.hashPassword(password)) {
                return { success: false, error: 'Mot de passe incorrect' };
            }
            
            // Mettre à jour les statistiques de connexion
            const now = new Date();
            const lastLogin = user.lastLogin ? new Date(user.lastLogin) : null;
            const isConsecutiveDay = lastLogin && 
                (now.getTime() - lastLogin.getTime()) < (48 * 60 * 60 * 1000) && // moins de 48h
                (now.getTime() - lastLogin.getTime()) > (12 * 60 * 60 * 1000);   // plus de 12h
            
            const updates = {
                lastLogin: now.toISOString(),
                loginCount: (user.loginCount || 0) + 1,
                consecutiveLogins: isConsecutiveDay ? (user.consecutiveLogins || 0) + 1 : 1
            };
            
            // Essayer de mettre à jour dans Firebase
            try {
                await firebaseManager.updateUser(user.id, updates);
            } catch (fbError) {
                console.log('Mise à jour Firebase non disponible');
            }
            
            // Mettre à jour l'état local
            const updatedUser = { ...user, ...updates };
            AppState.currentUser = updatedUser;
            
            // Mettre à jour dans le stockage local
            const userIndex = localUsers.findIndex(u => u.id === updatedUser.id);
            if (userIndex >= 0) {
                localUsers[userIndex] = updatedUser;
            } else {
                localUsers.push(updatedUser);
            }
            localStorage.setItem(APP_CONFIG.storageKeys.users, JSON.stringify(localUsers));
            localStorage.setItem(APP_CONFIG.storageKeys.currentUser, JSON.stringify(updatedUser));
            
            // Vérifier les badges
            await BadgeManager.checkAllBadges(updatedUser);
            
            // Émettre l'événement de connexion
            EventBus.emit(EVENTS.USER_LOGIN, { user: updatedUser });
            
            return { success: true, user: updatedUser };
            
        } catch (error) {
            console.error('Erreur de connexion:', error);
            return { success: false, error: 'Erreur de connexion' };
        }
    },
    
    // Inscription utilisateur
    async register(accessCode, name, email, password, confirmPassword) {
        // Validations
        if (!accessCode || !name || !email || !password || !confirmPassword) {
            return { success: false, error: 'Tous les champs sont requis' };
        }
        
        if (password !== confirmPassword) {
            return { success: false, error: 'Les mots de passe ne correspondent pas' };
        }
        
        if (password.length < 6) {
            return { success: false, error: 'Le mot de passe doit contenir au moins 6 caractères' };
        }
        
        if (!Utils.isValidEmail(email)) {
            return { success: false, error: 'Email invalide' };
        }
        
        const cleanCode = accessCode.trim().toUpperCase();
        const cleanEmail = email.toLowerCase().trim();
        const cleanName = name.trim();
        
        try {
            // Vérifier si l'email existe déjà (d'abord localement)
            const localUsers = JSON.parse(localStorage.getItem(APP_CONFIG.storageKeys.users) || '[]');
            const localEmailExists = localUsers.some(u => u.email.toLowerCase() === cleanEmail);
            if (localEmailExists) {
                return { success: false, error: 'Cet email est déjà utilisé' };
            }
            
            // Essayer Firebase, sinon utiliser les codes par défaut
            let codeData = null;
            
            // D'abord vérifier les codes par défaut (fonctionnent hors-ligne)
            const defaultCode = APP_CONFIG.defaultCodes[cleanCode];
            if (defaultCode) {
                // Vérifier si déjà utilisé localement
                const usedCodes = JSON.parse(localStorage.getItem('voviprog_used_codes') || '[]');
                if (usedCodes.includes(cleanCode)) {
                    return { success: false, error: 'Ce code d\'accès a déjà été utilisé' };
                }
                codeData = { ...defaultCode };
            } else {
                // Essayer Firebase
                try {
                    const codeResult = await firebaseManager.getAccessCode(cleanCode);
                    if (codeResult.success) {
                        codeData = codeResult.data;
                    }
                } catch (fbError) {
                    console.log('Firebase non disponible, utilisation des codes par défaut uniquement');
                }
            }
            
            if (!codeData) {
                return { success: false, error: 'Code d\'accès invalide' };
            }
            
            if (codeData.used) {
                return { success: false, error: 'Ce code d\'accès a déjà été utilisé' };
            }
            
            // Déterminer le type de compte selon le type de code
            let accountType;
            switch (codeData.type) {
                case 'admin':
                    accountType = ACCOUNT_TYPES.ADMIN;
                    break;
                case 'teacher':
                    accountType = ACCOUNT_TYPES.TEACHER;
                    break;
                case 'adult':
                    accountType = ACCOUNT_TYPES.ADULT;
                    break;
                case 'child':
                default:
                    accountType = ACCOUNT_TYPES.CHILD;
                    break;
            }
            
            // Créer l'utilisateur
            const newUser = {
                id: 'local_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
                name: cleanName,
                email: cleanEmail,
                password: Utils.hashPassword(password),
                accountType: accountType,
                createdAt: new Date().toISOString(),
                lastLogin: new Date().toISOString(),
                loginCount: 1,
                consecutiveLogins: 1,
                completedTechniques: [],
                badges: [],
                unlockedGrades: this.getInitialUnlockedGrades(accountType),
                videosWatched: 0,
                techniqueViews: {},
                totalViews: 0
            };
            
            // Essayer Firebase d'abord
            let userId = newUser.id;
            try {
                const createResult = await firebaseManager.createUser(newUser);
                if (createResult.success) {
                    userId = createResult.id;
                    // Marquer le code comme utilisé dans Firebase
                    await firebaseManager.useAccessCode(cleanCode, userId);
                }
            } catch (fbError) {
                console.log('Firebase non disponible, sauvegarde locale');
            }
            
            // Sauvegarder localement dans tous les cas
            const allLocalUsers = JSON.parse(localStorage.getItem(APP_CONFIG.storageKeys.users) || '[]');
            newUser.id = userId;
            allLocalUsers.push(newUser);
            localStorage.setItem(APP_CONFIG.storageKeys.users, JSON.stringify(allLocalUsers));
            
            // Marquer le code comme utilisé localement
            const usedCodes = JSON.parse(localStorage.getItem('voviprog_used_codes') || '[]');
            usedCodes.push(cleanCode);
            localStorage.setItem('voviprog_used_codes', JSON.stringify(usedCodes));
            
            // Connecter automatiquement
            AppState.currentUser = newUser;
            localStorage.setItem(APP_CONFIG.storageKeys.currentUser, JSON.stringify(newUser));
            
            // Vérifier les badges initiaux
            await BadgeManager.checkAllBadges(newUser);
            
            EventBus.emit(EVENTS.USER_LOGIN, { user: newUser });
            
            return { success: true, user: newUser };
            
        } catch (error) {
            console.error('Erreur d\'inscription:', error);
            return { success: false, error: 'Erreur lors de l\'inscription' };
        }
    },
    
    // Obtenir les ceintures débloquées initiales selon le type de compte
    getInitialUnlockedGrades(accountType) {
        switch (accountType) {
            case ACCOUNT_TYPES.CHILD:
                return ['tu_ve']; // Première ceinture junior
            case ACCOUNT_TYPES.ADULT:
                return ['tu_ve_adult']; // Première ceinture adulte
            case ACCOUNT_TYPES.TEACHER:
            case ACCOUNT_TYPES.ADMIN:
                // Professeurs et admins ont accès à tout
                return [
                    ...Object.keys(PROGRAM_JUNIOR_DEFAULT),
                    ...Object.keys(PROGRAM_ADULT_DEFAULT)
                ];
            default:
                return ['tu_ve'];
        }
    },
    
    // Connexion en mode invité
    loginAsGuest() {
        const guestUser = {
            id: 'guest_' + Utils.generateId(),
            name: 'Invité',
            accountType: ACCOUNT_TYPES.GUEST,
            isGuest: true,
            completedTechniques: [],
            badges: [],
            unlockedGrades: ['tu_ve'],
            videosWatched: 0,
            techniqueViews: {},
            totalViews: 0
        };
        
        AppState.currentUser = guestUser;
        // Ne pas sauvegarder localement pour les invités
        
        EventBus.emit(EVENTS.USER_LOGIN, { user: guestUser });
        
        return { success: true, user: guestUser };
    },
    
    // Déconnexion
    logout() {
        const wasLoggedIn = AppState.currentUser !== null;
        
        AppState.currentUser = null;
        localStorage.removeItem('voviprog_current_user');
        
        // Nettoyer les listeners Firebase
        AppState.unsubscribers.forEach(unsubscribe => {
            if (typeof unsubscribe === 'function') {
                unsubscribe();
            }
        });
        AppState.unsubscribers = [];
        
        if (wasLoggedIn) {
            EventBus.emit(EVENTS.USER_LOGOUT);
        }
        
        return { success: true };
    },
    
    // Vérifier la session au démarrage
    async checkSession() {
        const savedUser = localStorage.getItem('voviprog_current_user');
        
        if (!savedUser) {
            return { success: false, error: 'Aucune session' };
        }
        
        try {
            const user = JSON.parse(savedUser);
            
            // Vérifier que l'utilisateur existe toujours en base
            if (user.isGuest) {
                // Les invités ne sont pas persistés
                return { success: false, error: 'Session invité expirée' };
            }
            
            const dbUser = await firebaseManager.getUser(user.id);
            
            if (!dbUser.success) {
                // Utilisateur supprimé ou inexistant
                localStorage.removeItem('voviprog_current_user');
                return { success: false, error: 'Session invalide' };
            }
            
            // Mettre à jour avec les données fraîches de la base
            AppState.currentUser = dbUser.data;
            localStorage.setItem('voviprog_current_user', JSON.stringify(dbUser.data));
            
            return { success: true, user: dbUser.data };
            
        } catch (error) {
            console.error('Erreur vérification session:', error);
            localStorage.removeItem('voviprog_current_user');
            return { success: false, error: 'Erreur de session' };
        }
    },
    
    // Mot de passe oublié
    async forgotPassword(email) {
        if (!email || !Utils.isValidEmail(email)) {
            return { success: false, error: 'Email invalide' };
        }
        
        const cleanEmail = email.toLowerCase().trim();
        
        try {
            const userResult = await firebaseManager.getUserByEmail(cleanEmail);
            
            if (!userResult.success) {
                // Pour la sécurité, on ne révèle pas si l'email existe
                return { success: true, message: 'Si un compte existe avec cet email, un code de réinitialisation sera envoyé.' };
            }
            
            // Générer un code de réinitialisation
            const resetCode = Utils.generateAccessCode();
            const resetExpiry = new Date(Date.now() + 3600000).toISOString(); // 1 heure
            
            await firebaseManager.updateUser(userResult.data.id, {
                resetCode: resetCode,
                resetCodeExpiry: resetExpiry
            });
            
            // Dans une vraie application, on enverrait un email ici
            // Pour la démo, on affiche le code
            console.log(`Code de réinitialisation pour ${cleanEmail}: ${resetCode}`);
            
            return { 
                success: true, 
                message: 'Un code de réinitialisation a été généré.',
                // En production, ne pas retourner le code!
                code: resetCode 
            };
            
        } catch (error) {
            console.error('Erreur mot de passe oublié:', error);
            return { success: false, error: 'Erreur lors de la demande' };
        }
    },
    
    // Réinitialiser le mot de passe
    async resetPassword(email, code, newPassword, confirmPassword) {
        if (!email || !code || !newPassword || !confirmPassword) {
            return { success: false, error: 'Tous les champs sont requis' };
        }
        
        if (newPassword !== confirmPassword) {
            return { success: false, error: 'Les mots de passe ne correspondent pas' };
        }
        
        if (newPassword.length < 6) {
            return { success: false, error: 'Le mot de passe doit contenir au moins 6 caractères' };
        }
        
        try {
            const userResult = await firebaseManager.getUserByEmail(email.toLowerCase().trim());
            
            if (!userResult.success) {
                return { success: false, error: 'Compte non trouvé' };
            }
            
            const user = userResult.data;
            
            // Vérifier le code
            if (user.resetCode !== code.toUpperCase()) {
                return { success: false, error: 'Code invalide' };
            }
            
            // Vérifier l'expiration
            if (new Date() > new Date(user.resetCodeExpiry)) {
                return { success: false, error: 'Le code a expiré' };
            }
            
            // Mettre à jour le mot de passe
            await firebaseManager.updateUser(user.id, {
                password: Utils.hashPassword(newPassword),
                resetCode: null,
                resetCodeExpiry: null
            });
            
            return { success: true, message: 'Mot de passe réinitialisé avec succès' };
            
        } catch (error) {
            console.error('Erreur réinitialisation:', error);
            return { success: false, error: 'Erreur lors de la réinitialisation' };
        }
    },
    
    // Changer le mot de passe (utilisateur connecté)
    async changePassword(currentPassword, newPassword, confirmPassword) {
        if (!AppState.currentUser || AppState.currentUser.isGuest) {
            return { success: false, error: 'Vous devez être connecté' };
        }
        
        if (!currentPassword || !newPassword || !confirmPassword) {
            return { success: false, error: 'Tous les champs sont requis' };
        }
        
        if (newPassword !== confirmPassword) {
            return { success: false, error: 'Les nouveaux mots de passe ne correspondent pas' };
        }
        
        if (newPassword.length < 6) {
            return { success: false, error: 'Le nouveau mot de passe doit contenir au moins 6 caractères' };
        }
        
        try {
            const user = AppState.currentUser;
            
            // Vérifier l'ancien mot de passe
            if (user.password !== Utils.hashPassword(currentPassword)) {
                return { success: false, error: 'Mot de passe actuel incorrect' };
            }
            
            // Mettre à jour
            await firebaseManager.updateUser(user.id, {
                password: Utils.hashPassword(newPassword)
            });
            
            // Mettre à jour localement
            AppState.currentUser.password = Utils.hashPassword(newPassword);
            localStorage.setItem('voviprog_current_user', JSON.stringify(AppState.currentUser));
            
            return { success: true, message: 'Mot de passe modifié avec succès' };
            
        } catch (error) {
            console.error('Erreur changement mot de passe:', error);
            return { success: false, error: 'Erreur lors du changement' };
        }
    },
    
    // Vérifier si l'utilisateur courant est admin
    isAdmin() {
        return AppState.currentUser?.accountType === ACCOUNT_TYPES.ADMIN;
    },
    
    // Vérifier si l'utilisateur courant est professeur ou admin
    isTeacherOrAdmin() {
        const type = AppState.currentUser?.accountType;
        return type === ACCOUNT_TYPES.ADMIN || type === ACCOUNT_TYPES.TEACHER;
    },
    
    // Vérifier si l'utilisateur courant est invité
    isGuest() {
        return AppState.currentUser?.accountType === ACCOUNT_TYPES.GUEST || 
               AppState.currentUser?.isGuest === true;
    },
    
    // Obtenir le type de programme accessible
    getAccessibleProgramType() {
        if (!AppState.currentUser) return null;
        
        const type = AppState.currentUser.accountType;
        
        switch (type) {
            case ACCOUNT_TYPES.GUEST:
            case ACCOUNT_TYPES.CHILD:
                return PROGRAM_TYPES.JUNIOR;
            case ACCOUNT_TYPES.ADULT:
                return PROGRAM_TYPES.ADULT;
            case ACCOUNT_TYPES.TEACHER:
            case ACCOUNT_TYPES.ADMIN:
                return 'both'; // Accès aux deux programmes
            default:
                return PROGRAM_TYPES.JUNIOR;
        }
    }
};


// ==================== GESTIONNAIRE DE CODES D'ACCÈS ====================

var AccessCodeManager = {
    
    // Générer des codes d'accès
    async generateCodes(count, type = 'child') {
        if (!AuthManager.isAdmin()) {
            return { success: false, error: 'Accès non autorisé' };
        }
        
        if (count < 1 || count > 100) {
            return { success: false, error: 'Nombre de codes invalide (1-100)' };
        }
        
        const validTypes = ['child', 'adult', 'teacher', 'admin'];
        if (!validTypes.includes(type)) {
            return { success: false, error: 'Type de code invalide' };
        }
        
        const generatedCodes = [];
        
        try {
            for (let i = 0; i < count; i++) {
                const code = Utils.generateAccessCode();
                
                const codeData = {
                    code: code,
                    type: type,
                    used: false,
                    createdAt: new Date().toISOString(),
                    createdBy: AppState.currentUser.id
                };
                
                const result = await firebaseManager.createAccessCode(codeData);
                
                if (result.success) {
                    generatedCodes.push(code);
                }
            }
            
            return { success: true, codes: generatedCodes };
            
        } catch (error) {
            console.error('Erreur génération codes:', error);
            return { success: false, error: 'Erreur lors de la génération', codes: generatedCodes };
        }
    },
    
    // Obtenir tous les codes (admin uniquement)
    async getAllCodes() {
        if (!AuthManager.isAdmin()) {
            return { success: false, error: 'Accès non autorisé' };
        }
        
        return await firebaseManager.getAllAccessCodes();
    },
    
    // Supprimer un code
    async deleteCode(code) {
        if (!AuthManager.isAdmin()) {
            return { success: false, error: 'Accès non autorisé' };
        }
        
        return await firebaseManager.deleteAccessCode(code);
    },
    
    // Vérifier un code (sans l'utiliser)
    async verifyCode(code) {
        const result = await firebaseManager.getAccessCode(code.toUpperCase().trim());
        
        if (!result.success) {
            return { success: false, valid: false, error: 'Code invalide' };
        }
        
        if (result.data.used) {
            return { success: true, valid: false, error: 'Code déjà utilisé' };
        }
        
        return { success: true, valid: true, type: result.data.type };
    }
};

console.log('✅ Partie 4/6 chargée: Suite Programme Adulte + Authentification');
// ==================== GESTIONNAIRE DE PROGRAMME ====================

var ProgramManager = {
    
    // Obtenir le programme approprié pour l'utilisateur
    getProgram() {
        if (!AppState.currentUser) return null;
        
        const programType = AuthManager.getAccessibleProgramType();
        
        // Charger depuis AppState ou utiliser les défauts
        if (programType === 'both') {
            return {
                junior: AppState.programJunior || PROGRAM_JUNIOR_DEFAULT,
                adult: AppState.programAdult || PROGRAM_ADULT_DEFAULT
            };
        } else if (programType === PROGRAM_TYPES.ADULT) {
            return AppState.programAdult || PROGRAM_ADULT_DEFAULT;
        } else {
            return AppState.programJunior || PROGRAM_JUNIOR_DEFAULT;
        }
    },
    
    // Obtenir une ceinture spécifique
    getGrade(gradeId) {
        const juniorProgram = AppState.programJunior || PROGRAM_JUNIOR_DEFAULT;
        const adultProgram = AppState.programAdult || PROGRAM_ADULT_DEFAULT;
        
        return juniorProgram[gradeId] || adultProgram[gradeId] || null;
    },
    
    // Obtenir un module spécifique
    getModule(gradeId, moduleId) {
        const grade = this.getGrade(gradeId);
        if (!grade) return null;
        
        return grade.modules[moduleId] || null;
    },
    
    // Obtenir une technique spécifique
    getTechnique(gradeId, moduleId, techniqueId) {
        const module = this.getModule(gradeId, moduleId);
        if (!module) return null;
        
        return module.techniques.find(t => t.id === techniqueId) || null;
    },
    
    // Calculer la progression d'une ceinture
    calculateGradeProgress(gradeId) {
        const grade = this.getGrade(gradeId);
        if (!grade || !AppState.currentUser) return 0;
        
        let total = 0;
        let completed = 0;
        
        for (const module of Object.values(grade.modules)) {
            total += module.techniques.length;
            completed += module.techniques.filter(t => 
                AppState.currentUser.completedTechniques.includes(t.id)
            ).length;
        }
        
        return total > 0 ? Math.round((completed / total) * 100) : 0;
    },
    
    // Calculer la progression d'un module
    calculateModuleProgress(gradeId, moduleId) {
        const module = this.getModule(gradeId, moduleId);
        if (!module || !AppState.currentUser) return 0;
        
        const total = module.techniques.length;
        const completed = module.techniques.filter(t => 
            AppState.currentUser.completedTechniques.includes(t.id)
        ).length;
        
        return total > 0 ? Math.round((completed / total) * 100) : 0;
    },
    
    // Calculer la progression totale
    calculateTotalProgress() {
        if (!AppState.currentUser) return 0;
        
        const programType = AuthManager.getAccessibleProgramType();
        let programs = [];
        
        if (programType === 'both') {
            programs = [
                AppState.programJunior || PROGRAM_JUNIOR_DEFAULT,
                AppState.programAdult || PROGRAM_ADULT_DEFAULT
            ];
        } else if (programType === PROGRAM_TYPES.ADULT) {
            programs = [AppState.programAdult || PROGRAM_ADULT_DEFAULT];
        } else {
            programs = [AppState.programJunior || PROGRAM_JUNIOR_DEFAULT];
        }
        
        let total = 0;
        let completed = 0;
        
        for (const program of programs) {
            for (const grade of Object.values(program)) {
                for (const module of Object.values(grade.modules)) {
                    total += module.techniques.length;
                    completed += module.techniques.filter(t => 
                        AppState.currentUser.completedTechniques.includes(t.id)
                    ).length;
                }
            }
        }
        
        return total > 0 ? Math.round((completed / total) * 100) : 0;
    },
    
    // Compter le total des techniques
    getTotalTechniquesCount() {
        const programType = AuthManager.getAccessibleProgramType();
        let programs = [];
        
        if (programType === 'both') {
            programs = [
                AppState.programJunior || PROGRAM_JUNIOR_DEFAULT,
                AppState.programAdult || PROGRAM_ADULT_DEFAULT
            ];
        } else if (programType === PROGRAM_TYPES.ADULT) {
            programs = [AppState.programAdult || PROGRAM_ADULT_DEFAULT];
        } else {
            programs = [AppState.programJunior || PROGRAM_JUNIOR_DEFAULT];
        }
        
        let total = 0;
        for (const program of programs) {
            for (const grade of Object.values(program)) {
                for (const module of Object.values(grade.modules)) {
                    total += module.techniques.length;
                }
            }
        }
        
        return total;
    },
    
    // Vérifier si une ceinture est débloquée
    isGradeUnlocked(gradeId) {
        if (!AppState.currentUser) return false;
        
        // Admin et profs ont accès à tout
        if (AuthManager.isTeacherOrAdmin()) return true;
        
        // Vérifier les ceintures débloquées de l'utilisateur
        if (AppState.currentUser.unlockedGrades?.includes(gradeId)) {
            return true;
        }
        
        // Vérifier si c'est la première ceinture (toujours débloquée)
        const grade = this.getGrade(gradeId);
        return grade?.unlocked === true;
    },
    
    // Vérifier si une ceinture est complète
    isGradeComplete(gradeId) {
        return this.calculateGradeProgress(gradeId) === 100;
    },
    
    // Obtenir la prochaine ceinture
    getNextGrade(currentGradeId) {
        const currentGrade = this.getGrade(currentGradeId);
        if (!currentGrade) return null;
        
        // Déterminer le programme
        const juniorProgram = AppState.programJunior || PROGRAM_JUNIOR_DEFAULT;
        const adultProgram = AppState.programAdult || PROGRAM_ADULT_DEFAULT;
        
        let program;
        if (juniorProgram[currentGradeId]) {
            program = juniorProgram;
        } else if (adultProgram[currentGradeId]) {
            program = adultProgram;
        } else {
            return null;
        }
        
        // Trouver la prochaine ceinture par ordre
        const grades = Object.values(program).sort((a, b) => a.order - b.order);
        const currentIndex = grades.findIndex(g => g.id === currentGradeId);
        
        if (currentIndex >= 0 && currentIndex < grades.length - 1) {
            return grades[currentIndex + 1];
        }
        
        return null;
    },
    
    // Débloquer la ceinture suivante
    async unlockNextGrade(currentGradeId) {
        if (!AppState.currentUser || AppState.currentUser.isGuest) {
            return { success: false, error: 'Connexion requise' };
        }
        
        const nextGrade = this.getNextGrade(currentGradeId);
        if (!nextGrade) {
            return { success: false, error: 'Aucune ceinture suivante' };
        }
        
        if (AppState.currentUser.unlockedGrades?.includes(nextGrade.id)) {
            return { success: false, error: 'Ceinture déjà débloquée' };
        }
        
        try {
            const updatedGrades = [...(AppState.currentUser.unlockedGrades || []), nextGrade.id];
            
            await firebaseManager.updateUser(AppState.currentUser.id, {
                unlockedGrades: updatedGrades
            });
            
            AppState.currentUser.unlockedGrades = updatedGrades;
            localStorage.setItem('voviprog_current_user', JSON.stringify(AppState.currentUser));
            
            // Vérifier les badges liés aux ceintures
            await BadgeManager.checkAllBadges(AppState.currentUser);
            
            EventBus.emit(EVENTS.GRADE_UNLOCKED, { gradeId: nextGrade.id, grade: nextGrade });
            
            return { success: true, grade: nextGrade };
            
        } catch (error) {
            console.error('Erreur déblocage ceinture:', error);
            return { success: false, error: 'Erreur lors du déblocage' };
        }
    },
    
    // Obtenir les statistiques du programme
    getStats() {
        const user = AppState.currentUser;
        if (!user) return null;
        
        const totalTechniques = this.getTotalTechniquesCount();
        const completedTechniques = user.completedTechniques?.length || 0;
        const totalProgress = this.calculateTotalProgress();
        const badges = user.badges?.length || 0;
        const videosWatched = user.videosWatched || 0;
        
        return {
            totalTechniques,
            completedTechniques,
            totalProgress,
            badges,
            videosWatched,
            unlockedGrades: user.unlockedGrades?.length || 1
        };
    }
};


// ==================== GESTIONNAIRE DE TECHNIQUES ====================

var TechniqueManager = {
    
    // Valider une technique comme acquise
    async validateTechnique(techniqueId) {
        if (!AppState.currentUser) {
            return { success: false, error: 'Connexion requise' };
        }
        
        if (AppState.currentUser.isGuest) {
            showNotification('Créez un compte pour sauvegarder votre progression', 'warning');
            return { success: false, error: 'Mode invité' };
        }
        
        if (AppState.currentUser.completedTechniques?.includes(techniqueId)) {
            return { success: false, error: 'Technique déjà validée' };
        }
        
        try {
            const updatedTechniques = [
                ...(AppState.currentUser.completedTechniques || []),
                techniqueId
            ];
            
            await firebaseManager.updateUser(AppState.currentUser.id, {
                completedTechniques: updatedTechniques
            });
            
            AppState.currentUser.completedTechniques = updatedTechniques;
            localStorage.setItem('voviprog_current_user', JSON.stringify(AppState.currentUser));
            
            // Vérifier les badges
            await BadgeManager.checkAllBadges(AppState.currentUser);
            
            // Vérifier si la ceinture est complète
            await this.checkGradeCompletion(techniqueId);
            
            EventBus.emit(EVENTS.TECHNIQUE_COMPLETED, { techniqueId });
            
            return { success: true };
            
        } catch (error) {
            console.error('Erreur validation technique:', error);
            return { success: false, error: 'Erreur lors de la validation' };
        }
    },
    
    // Dévalider une technique
    async unvalidateTechnique(techniqueId) {
        if (!AppState.currentUser || AppState.currentUser.isGuest) {
            return { success: false, error: 'Connexion requise' };
        }
        
        const index = AppState.currentUser.completedTechniques?.indexOf(techniqueId);
        if (index === -1 || index === undefined) {
            return { success: false, error: 'Technique non validée' };
        }
        
        try {
            const updatedTechniques = AppState.currentUser.completedTechniques.filter(
                id => id !== techniqueId
            );
            
            await firebaseManager.updateUser(AppState.currentUser.id, {
                completedTechniques: updatedTechniques
            });
            
            AppState.currentUser.completedTechniques = updatedTechniques;
            localStorage.setItem('voviprog_current_user', JSON.stringify(AppState.currentUser));
            
            EventBus.emit(EVENTS.TECHNIQUE_UNCOMPLETED, { techniqueId });
            
            return { success: true };
            
        } catch (error) {
            console.error('Erreur dévalidation technique:', error);
            return { success: false, error: 'Erreur lors de la dévalidation' };
        }
    },
    
    // Vérifier si une ceinture est complète après validation
    async checkGradeCompletion(techniqueId) {
        // Trouver la ceinture de cette technique
        const programs = [
            AppState.programJunior || PROGRAM_JUNIOR_DEFAULT,
            AppState.programAdult || PROGRAM_ADULT_DEFAULT
        ];
        
        for (const program of programs) {
            for (const [gradeId, grade] of Object.entries(program)) {
                for (const module of Object.values(grade.modules)) {
                    const technique = module.techniques.find(t => t.id === techniqueId);
                    if (technique) {
                        // Technique trouvée, vérifier si la ceinture est complète
                        const progress = ProgramManager.calculateGradeProgress(gradeId);
                        
                        if (progress === 100) {
                            // Ceinture complète!
                            showCelebration();
                            showNotification(
                                `🎉 Félicitations ! ${grade.frenchName} complétée - Prêt pour le passage de grade !`,
                                'success'
                            );
                            
                            // Débloquer la ceinture suivante
                            await ProgramManager.unlockNextGrade(gradeId);
                            
                            EventBus.emit(EVENTS.GRADE_COMPLETED, { gradeId, grade });
                        }
                        
                        return;
                    }
                }
            }
        }
    },
    
    // Enregistrer une vue de vidéo
    async trackVideoView(techniqueId) {
        if (!AppState.currentUser) return;
        
        const user = AppState.currentUser;
        
        // Incrémenter les compteurs
        if (!user.techniqueViews) user.techniqueViews = {};
        if (!user.techniqueViews[techniqueId]) user.techniqueViews[techniqueId] = 0;
        
        user.techniqueViews[techniqueId]++;
        user.totalViews = (user.totalViews || 0) + 1;
        user.videosWatched = (user.videosWatched || 0) + 1;
        
        if (!user.isGuest) {
            try {
                await firebaseManager.updateUser(user.id, {
                    techniqueViews: user.techniqueViews,
                    totalViews: user.totalViews,
                    videosWatched: user.videosWatched
                });
                
                localStorage.setItem('voviprog_current_user', JSON.stringify(user));
                
                // Vérifier les badges vidéo
                await BadgeManager.checkAllBadges(user);
                
            } catch (error) {
                console.error('Erreur tracking vidéo:', error);
            }
        }
    },
    
    // Vérifier si une technique est validée
    isCompleted(techniqueId) {
        return AppState.currentUser?.completedTechniques?.includes(techniqueId) || false;
    }
};


// ==================== INTERFACE UTILISATEUR ====================

var UIManager = {
    
    currentScreen: null,
    currentGradeId: null,
    currentModuleId: null,
    currentTechniqueId: null,
    
    // Initialiser l'interface
    init() {
        this.setupEventListeners();
        this.checkInitialScreen();
    },
    
    // Configuration des écouteurs d'événements
    setupEventListeners() {
        // Fermer modal au clic extérieur
        window.addEventListener('click', (e) => {
            const modal = document.getElementById('modal');
            if (e.target === modal) {
                this.closeModal();
            }
        });
        
        // Touche Escape pour fermer les modals
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeModal();
            }
        });
        
        // Écouter les événements de l'application
        EventBus.on(EVENTS.USER_LOGIN, () => this.onUserLogin());
        EventBus.on(EVENTS.USER_LOGOUT, () => this.onUserLogout());
        EventBus.on(EVENTS.TECHNIQUE_COMPLETED, () => this.refreshCurrentView());
        EventBus.on(EVENTS.GRADE_UNLOCKED, () => this.refreshCurrentView());
    },
    
    // Vérifier l'écran initial
    async checkInitialScreen() {
        showLoading('Chargement...');
        
        const session = await AuthManager.checkSession();
        
        hideLoading();
        
        if (session.success) {
            this.onUserLogin();
        } else {
            this.showScreen('authScreen');
        }
    },
    
    // Afficher un écran
    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        
        const screen = document.getElementById(screenId);
        if (screen) {
            screen.classList.add('active');
            this.currentScreen = screenId;
        }
    },
    
    // Gestionnaire connexion utilisateur
    onUserLogin() {
        const user = AppState.currentUser;
        
        if (user.accountType === ACCOUNT_TYPES.ADMIN) {
            this.showScreen('adminScreen');
            this.populateAdminDashboard();
        } else {
            this.showScreen('mainScreen');
            this.populateGradesList();
        }
        
        this.updateUserInfo();
    },
    
    // Gestionnaire déconnexion
    onUserLogout() {
        this.currentGradeId = null;
        this.currentModuleId = null;
        this.showScreen('authScreen');
        this.resetForms();
    },
    
    // Rafraîchir la vue actuelle
    refreshCurrentView() {
        switch (this.currentScreen) {
            case 'mainScreen':
                this.populateGradesList();
                break;
            case 'gradeScreen':
                if (this.currentGradeId) {
                    this.showGrade(this.currentGradeId);
                }
                break;
            case 'adminScreen':
                this.populateAdminDashboard();
                break;
        }
    },
    
    // Réinitialiser les formulaires
    resetForms() {
        const inputs = document.querySelectorAll('.form-input');
        inputs.forEach(input => input.value = '');
    },
    
    // Mettre à jour les infos utilisateur dans la nav
    updateUserInfo() {
        const user = AppState.currentUser;
        if (!user) return;
        
        // Mettre à jour tous les éléments affichant le nom
        document.querySelectorAll('.user-name-display').forEach(el => {
            el.textContent = user.name;
        });
    },
    
    // ==================== LISTE DES CEINTURES ====================
    
    populateGradesList() {
        const container = document.getElementById('gradesList');
        if (!container) return;
        
        const user = AppState.currentUser;
        const programType = AuthManager.getAccessibleProgramType();
        
        let html = '';
        
        // Bannière invité si applicable
        if (AuthManager.isGuest()) {
            html += this.renderGuestBanner();
        }
        
        // Déterminer le programme à afficher
        let programs = [];
        
        if (programType === 'both') {
            html += '<h3 class="program-section-title">📚 Programme Junior</h3>';
            programs.push({ type: 'junior', data: AppState.programJunior || PROGRAM_JUNIOR_DEFAULT });
        } else if (programType === PROGRAM_TYPES.ADULT) {
            programs.push({ type: 'adult', data: AppState.programAdult || PROGRAM_ADULT_DEFAULT });
        } else {
            programs.push({ type: 'junior', data: AppState.programJunior || PROGRAM_JUNIOR_DEFAULT });
        }
        
        for (const program of programs) {
            const grades = Object.values(program.data).sort((a, b) => a.order - b.order);
            
            html += '<div class="grade-grid">';
            
            for (const grade of grades) {
                const isUnlocked = ProgramManager.isGradeUnlocked(grade.id);
                const progress = ProgramManager.calculateGradeProgress(grade.id);
                const isCompleted = progress === 100;
                
                // Limiter pour les invités
                if (AuthManager.isGuest() && grade.order > 1) {
                    html += this.renderLockedGradeCard(grade);
                    continue;
                }
                
                html += this.renderGradeCard(grade, isUnlocked, progress, isCompleted);
            }
            
            html += '</div>';
            
            // Ajouter section adulte si les deux programmes
            if (programType === 'both' && program.type === 'junior') {
                html += '<h3 class="program-section-title mt-30">📖 Programme Adulte</h3>';
                programs.push({ type: 'adult', data: AppState.programAdult || PROGRAM_ADULT_DEFAULT });
            }
        }
        
        container.innerHTML = html;
        this.updateUserStats();
    },
    
    renderGuestBanner() {
        return `
            <div class="guest-banner">
                <div class="guest-banner-icon">👤</div>
                <div class="guest-banner-text">
                    <strong>Mode Invité</strong>
                    <p>Accès limité à la 1ère ceinture et 3 techniques.
                    <span class="guest-upgrade-link" onclick="UIManager.showGuestRestrictionModal()">
                        Débloquez tout le programme →
                    </span></p>
                </div>
            </div>
        `;
    },
    
    renderGradeCard(grade, isUnlocked, progress, isCompleted) {
        const onClickAction = isUnlocked 
            ? `UIManager.showGrade('${grade.id}')` 
            : `showNotification('Ceinture verrouillée', 'warning')`;
        
        const progressClass = progress < 33 ? 'low' : progress < 66 ? 'medium' : 'high';
        
        return `
            <div class="grade-card ${grade.color} ${!isUnlocked ? 'locked' : ''} ${isCompleted ? 'completed' : ''}" 
                 onclick="${onClickAction}">
                <div class="grade-icon">🥋</div>
                <div class="grade-title">${grade.frenchName}</div>
                <div class="grade-level">${grade.name}</div>
                <div class="grade-info">
                    ${grade.minAge ? `Âge min: ${grade.minAge} ans | ` : ''}${grade.duration}
                </div>
                <div class="progress-bar">
                    <div class="progress-fill ${progressClass}" style="width: ${progress}%"></div>
                </div>
                <div class="progress-text">${progress}% complété</div>
            </div>
        `;
    },
    
    renderLockedGradeCard(grade) {
        return `
            <div class="grade-card ${grade.color} locked" onclick="UIManager.showGuestRestrictionModal()">
                <div class="grade-icon">🔒</div>
                <div class="grade-title">${grade.frenchName}</div>
                <div class="grade-level">Contenu verrouillé</div>
                <div class="grade-info">Créez un compte pour débloquer</div>
            </div>
        `;
    },
    
    // ==================== DÉTAIL CEINTURE ====================
    
    showGrade(gradeId) {
        const grade = ProgramManager.getGrade(gradeId);
        if (!grade) {
            showNotification('Ceinture non trouvée', 'error');
            return;
        }
        
        // Vérifier accès invité
        if (AuthManager.isGuest() && grade.order > 1) {
            this.showGuestRestrictionModal();
            return;
        }
        
        this.currentGradeId = gradeId;
        this.showScreen('gradeScreen');
        
        // Mettre à jour le header
        document.getElementById('gradeTitle').textContent = grade.frenchName;
        document.getElementById('gradeSubtitle').textContent = grade.name;
        document.getElementById('breadcrumbGrade').textContent = grade.frenchName;
        
        // Afficher les modules
        const container = document.getElementById('modulesList');
        let html = '';
        let techniqueCount = 0;
        const maxGuestTechniques = 3;
        
        for (const [moduleId, module] of Object.entries(grade.modules)) {
            const moduleProgress = ProgramManager.calculateModuleProgress(gradeId, moduleId);
            
            html += `
                <div class="module-card">
                    <div class="module-title">
                        <span class="module-title-icon">📚</span>
                        ${module.frenchName}
                    </div>
                    <div class="module-subtitle">${module.name}</div>
                    <div class="module-progress">
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${moduleProgress}%"></div>
                        </div>
                        <div class="progress-text">${moduleProgress}% | ${module.techniques.length} techniques</div>
                    </div>
                    <div class="technique-grid">
            `;
            
            for (const technique of module.techniques) {
                const isCompleted = TechniqueManager.isCompleted(technique.id);
                
                // Limiter pour les invités
                if (AuthManager.isGuest()) {
                    techniqueCount++;
                    if (techniqueCount > maxGuestTechniques) {
                        html += `
                            <div class="technique-card locked" onclick="UIManager.showGuestRestrictionModal()">
                                <div class="technique-name">🔒 Contenu verrouillé</div>
                                <div class="technique-name-viet">Créez un compte pour débloquer</div>
                            </div>
                        `;
                        continue;
                    }
                }
                
                html += `
                    <div class="technique-card ${isCompleted ? 'completed' : ''}" 
                         onclick="UIManager.showTechniqueDetail('${gradeId}', '${moduleId}', '${technique.id}')">
                        <div class="technique-name">${technique.frenchName}</div>
                        <div class="technique-name-viet">${technique.name}</div>
                        ${technique.videoUrl ? '<span class="technique-badge video">📹 Vidéo</span>' : ''}
                        ${technique.imageUrl ? '<span class="technique-badge image">🖼️ Image</span>' : ''}
                    </div>
                `;
            }
            
            html += `
                    </div>
                </div>
            `;
        }
        
        container.innerHTML = html;
    },
    
    // ==================== DÉTAIL TECHNIQUE ====================
    
    showTechniqueDetail(gradeId, moduleId, techniqueId) {
        const technique = ProgramManager.getTechnique(gradeId, moduleId, techniqueId);
        if (!technique) {
            showNotification('Technique non trouvée', 'error');
            return;
        }
        
        this.currentTechniqueId = techniqueId;
        
        // Tracker la vue
        TechniqueManager.trackVideoView(techniqueId);
        
        const isCompleted = TechniqueManager.isCompleted(techniqueId);
        
        // Générer le HTML du média
        let mediaHtml = this.renderTechniqueMedia(technique);
        
        // Boutons d'action
        let actionsHtml;
        if (AuthManager.isGuest()) {
            actionsHtml = `
                <button class="btn btn-warning" onclick="UIManager.showGuestRestrictionModal()">
                    🔒 Créer un compte pour valider
                </button>
            `;
        } else if (isCompleted) {
            actionsHtml = `
                <button class="btn btn-warning" onclick="UIManager.unvalidateTechnique('${techniqueId}')">
                    ❌ Dévalider
                </button>
            `;
        } else {
            actionsHtml = `
                <button class="btn btn-success" onclick="UIManager.validateTechnique('${techniqueId}')">
                    ✓ Valider comme acquise
                </button>
            `;
        }
        
        const modalBody = document.getElementById('modalBody');
        modalBody.innerHTML = `
            <div class="technique-detail">
                <div class="technique-detail-header">
                    <div class="technique-detail-name">${technique.frenchName}</div>
                    <div class="technique-detail-viet">${technique.name}</div>
                </div>
                
                ${mediaHtml}
                
                <div class="technique-detail-description">
                    <strong>Description :</strong><br>
                    ${technique.description || 'Aucune description disponible.'}
                </div>
                
                <div class="technique-detail-actions">
                    ${actionsHtml}
                </div>
            </div>
        `;
        
        document.getElementById('modalTitle').textContent = 'Détail de la technique';
        this.showModal();
    },
    
    renderTechniqueMedia(technique) {
        if (technique.imageUrl) {
            return `
                <div class="technique-media-container">
                    <img src="${technique.imageUrl}" alt="${technique.frenchName}" 
                         class="technique-image" onclick="UIManager.openImageFullscreen('${technique.imageUrl}')">
                    <div class="media-hint">Cliquez pour agrandir</div>
                </div>
            `;
        } else if (technique.videoUrl) {
            const videoId = Utils.extractYoutubeId(technique.videoUrl);
            
            if (videoId) {
                return `
                    <div class="video-container">
                        <iframe src="https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1" 
                                frameborder="0"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                                allowfullscreen></iframe>
                    </div>
                    <div class="video-fallback">
                        <p>Si la vidéo ne s'affiche pas, <a href="https://www.youtube.com/watch?v=${videoId}" target="_blank">cliquez ici</a></p>
                    </div>
                `;
            } else {
                return `
                    <div class="video-container">
                        <video controls playsinline>
                            <source src="${technique.videoUrl}" type="video/mp4">
                            Votre navigateur ne supporte pas la vidéo.
                        </video>
                    </div>
                `;
            }
        } else {
            return `
                <div class="video-container">
                    <div class="video-placeholder">
                        <span class="video-placeholder-icon">🎬</span>
                        <span>Aucun média disponible</span>
                    </div>
                </div>
            `;
        }
    },
    
    openImageFullscreen(imageUrl) {
        const overlay = document.createElement('div');
        overlay.className = 'image-fullscreen-overlay';
        overlay.innerHTML = `
            <div class="image-fullscreen-content">
                <button class="image-fullscreen-close" onclick="this.parentElement.parentElement.remove()">×</button>
                <img src="${imageUrl}" alt="Image en plein écran">
            </div>
        `;
        overlay.onclick = function(e) {
            if (e.target === overlay) overlay.remove();
        };
        document.body.appendChild(overlay);
    },
    
    // Actions sur les techniques
    async validateTechnique(techniqueId) {
        const result = await TechniqueManager.validateTechnique(techniqueId);
        
        if (result.success) {
            showNotification('✅ Technique validée !', 'success');
            this.closeModal();
            this.refreshCurrentView();
        } else {
            showNotification(result.error, 'error');
        }
    },
    
    async unvalidateTechnique(techniqueId) {
        const result = await TechniqueManager.unvalidateTechnique(techniqueId);
        
        if (result.success) {
            showNotification('Technique dévalidée', 'info');
            this.closeModal();
            this.refreshCurrentView();
        } else {
            showNotification(result.error, 'error');
        }
    },
    
    // ==================== STATISTIQUES UTILISATEUR ====================
    
    updateUserStats() {
        const stats = ProgramManager.getStats();
        if (!stats) return;
        
        const container = document.getElementById('userStats');
        if (!container) return;
        
        container.innerHTML = `
            <div class="stats-grid">
                <div class="stat-card primary">
                    <div class="stat-icon">📊</div>
                    <div class="stat-number">${stats.totalProgress}%</div>
                    <div class="stat-label">Progression totale</div>
                </div>
                <div class="stat-card success">
                    <div class="stat-icon">✅</div>
                    <div class="stat-number">${stats.completedTechniques}</div>
                    <div class="stat-label">Techniques validées</div>
                </div>
                <div class="stat-card warning">
                    <div class="stat-icon">🏆</div>
                    <div class="stat-number">${stats.badges}</div>
                    <div class="stat-label">Badges obtenus</div>
                </div>
                <div class="stat-card info">
                    <div class="stat-icon">🎬</div>
                    <div class="stat-number">${stats.videosWatched}</div>
                    <div class="stat-label">Vidéos vues</div>
                </div>
            </div>
        `;
    },
    
    // ==================== MODAL RESTRICTION INVITÉ ====================
    
    showGuestRestrictionModal() {
        const html = `
            <div class="guest-restriction">
                <div class="restriction-icon">🔒</div>
                <h3>Contenu réservé aux membres</h3>
                <p>En mode invité, vous avez accès uniquement à :</p>
                <ul>
                    <li>La première ceinture (Tu Ve)</li>
                    <li>Les 3 premières techniques</li>
                </ul>
                <p>Pour débloquer tout le programme, créez un compte avec un code d'accès.</p>
                
                <div class="restriction-pricing">
                    <strong>💰 Prix du code d'accès : 4,50€</strong>
                </div>
                
                <div class="restriction-contact">
                    <p>Pour obtenir un code, contactez-nous :</p>
                    <a href="mailto:gwenviet33@gmail.com" class="btn btn-primary">
                        📧 gwenviet33@gmail.com
                    </a>
                </div>
                
                <div class="mt-20">
                    <button class="btn btn-success" onclick="UIManager.closeModal(); UIManager.showRegisterForm();">
                        Créer un compte
                    </button>
                </div>
            </div>
        `;
        
        document.getElementById('modalTitle').textContent = 'Accès limité';
        document.getElementById('modalBody').innerHTML = html;
        this.showModal();
    },
    
    // ==================== BADGES ====================
    
    showBadges() {
        const user = AppState.currentUser;
        if (!user) return;
        
        const categorizedBadges = BadgeManager.getBadgesByCategory();
        
        let html = '';
        
        // Statistiques des badges
        const earnedCount = user.badges?.length || 0;
        const totalAutomatic = Object.values(BADGES).filter(b => !b.manual).length;
        
        html += `
            <div class="badges-stats">
                <div class="badges-progress">
                    <span class="badges-count">${earnedCount} / ${totalAutomatic}</span>
                    <span class="badges-label">badges obtenus</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${(earnedCount / totalAutomatic) * 100}%"></div>
                </div>
            </div>
        `;
        
        // Afficher par catégorie
        const categoryNames = {
            progression: 'Progression',
            grades: 'Ceintures',
            engagement: 'Engagement',
            videos: 'Vidéos',
            special: 'Badges spéciaux'
        };
        
        for (const [category, badges] of Object.entries(categorizedBadges)) {
            if (badges.length === 0) continue;
            
            html += `
                <div class="badge-category">
                    <h4 class="badge-category-title">${categoryNames[category] || category}</h4>
                    <div class="badge-grid">
            `;
            
            for (const badge of badges) {
                const isEarned = user.badges?.includes(badge.id);
                
                html += `
                    <div class="badge-card ${isEarned ? 'earned' : 'locked'}" 
                         onclick="UIManager.showBadgeInfo('${badge.id}')"
                         title="${badge.description}">
                        <div class="badge-icon">${badge.icon}</div>
                        <div class="badge-name">${badge.name}</div>
                        ${isEarned ? '<div class="badge-status">✓ Obtenu</div>' : '<div class="badge-status locked-status">🔒</div>'}
                        ${badge.manual ? '<div class="badge-special-tag">Spécial</div>' : ''}
                    </div>
                `;
            }
            
            html += `
                    </div>
                </div>
            `;
        }
        
        document.getElementById('modalTitle').textContent = 'Mes Badges';
        document.getElementById('modalBody').innerHTML = html;
        this.showModal();
    },
    
    showBadgeInfo(badgeId) {
        const badge = BADGES[badgeId];
        if (!badge) return;
        
        const isEarned = AppState.currentUser?.badges?.includes(badgeId);
        
        const html = `
            <div class="badge-info-detail">
                <div class="badge-info-icon">${badge.icon}</div>
                <h3 class="badge-info-name">${badge.name}</h3>
                <p class="badge-info-description">${badge.description}</p>
                <div class="badge-info-status ${isEarned ? 'earned' : 'locked'}">
                    ${isEarned ? '✅ Badge obtenu !' : '🔒 Badge non obtenu'}
                </div>
                ${badge.manual ? '<p class="badge-info-manual">Ce badge est attribué manuellement par un administrateur.</p>' : ''}
            </div>
        `;
        
        document.getElementById('modalTitle').textContent = 'Détail du badge';
        document.getElementById('modalBody').innerHTML = html;
        this.showModal();
    },
    
    // ==================== PROFIL ====================
    
    showProfile() {
        const user = AppState.currentUser;
        if (!user) return;
        
        const stats = ProgramManager.getStats();
        const accountTypes = {
            [ACCOUNT_TYPES.GUEST]: 'Invité',
            [ACCOUNT_TYPES.CHILD]: 'Enfant (Junior)',
            [ACCOUNT_TYPES.ADULT]: 'Adulte',
            [ACCOUNT_TYPES.TEACHER]: 'Professeur',
            [ACCOUNT_TYPES.ADMIN]: 'Administrateur'
        };
        
        let html = `
            <div class="profile-header">
                <div class="profile-avatar">
                    ${user.name.charAt(0).toUpperCase()}
                </div>
                <div class="profile-name">${user.name}</div>
                <div class="profile-email">${user.email || 'Invité'}</div>
                <div class="profile-type-tag">${accountTypes[user.accountType] || 'Utilisateur'}</div>
                
                <div class="profile-stats">
                    <div class="profile-stat">
                        <div class="profile-stat-value">${stats?.totalProgress || 0}%</div>
                        <div class="profile-stat-label">Progression</div>
                    </div>
                    <div class="profile-stat">
                        <div class="profile-stat-value">${stats?.completedTechniques || 0}</div>
                        <div class="profile-stat-label">Techniques</div>
                    </div>
                    <div class="profile-stat">
                        <div class="profile-stat-value">${stats?.badges || 0}</div>
                        <div class="profile-stat-label">Badges</div>
                    </div>
                    <div class="profile-stat">
                        <div class="profile-stat-value">${user.totalViews || 0}</div>
                        <div class="profile-stat-label">Vues</div>
                    </div>
                </div>
            </div>
        `;
        
        if (!user.isGuest) {
            html += `
                <div class="mt-20">
                    <h4>Informations du compte</h4>
                    <p><strong>Créé le :</strong> ${new Date(user.createdAt).toLocaleDateString('fr-FR')}</p>
                    <p><strong>Dernière connexion :</strong> ${new Date(user.lastLogin).toLocaleDateString('fr-FR')}</p>
                    <p><strong>Connexions consécutives :</strong> ${user.consecutiveLogins || 1} jour(s)</p>
                    <p><strong>Ceintures débloquées :</strong> ${user.unlockedGrades?.length || 1}</p>
                </div>
                
                <div class="mt-20">
                    <h4>Mes badges récents</h4>
                    <div class="profile-badges-preview">
                        ${user.badges?.length > 0 ? 
                            user.badges.slice(-5).reverse().map(badgeId => {
                                const badge = BADGES[badgeId];
                                return badge ? `<span class="profile-badge-item" title="${badge.name}">${badge.icon}</span>` : '';
                            }).join('') 
                            : '<p class="text-muted">Aucun badge encore</p>'
                        }
                    </div>
                </div>
                
                <div class="mt-20 profile-actions">
                    <button class="btn btn-primary" onclick="UIManager.showBadges()">
                        🏆 Voir tous mes badges
                    </button>
                    <button class="btn btn-outline" onclick="UIManager.showChangePasswordForm()">
                        🔑 Changer mot de passe
                    </button>
                    <button class="btn btn-danger" onclick="UIManager.confirmLogout()">
                        Déconnexion
                    </button>
                </div>
            `;
        } else {
            html += `
                <div class="mt-20 guest-profile-warning">
                    <h4>⚠️ Compte invité</h4>
                    <p>Votre progression n'est pas sauvegardée. Créez un compte pour :</p>
                    <ul>
                        <li>Sauvegarder votre progression</li>
                        <li>Débloquer tout le programme</li>
                        <li>Obtenir des badges</li>
                    </ul>
                    <button class="btn btn-success mt-10" onclick="UIManager.closeModal(); UIManager.showGuestRestrictionModal();">
                        Obtenir un code d'accès
                    </button>
                </div>
            `;
        }
        
        document.getElementById('modalTitle').textContent = 'Mon Profil';
        document.getElementById('modalBody').innerHTML = html;
        this.showModal();
    },
    
    showChangePasswordForm() {
        const html = `
            <div class="auth-form" style="max-width: 100%; margin: 0; box-shadow: none;">
                <div class="form-group">
                    <label class="form-label">Mot de passe actuel</label>
                    <input type="password" id="currentPassword" class="form-input" placeholder="Mot de passe actuel">
                </div>
                <div class="form-group">
                    <label class="form-label">Nouveau mot de passe</label>
                    <input type="password" id="newPassword" class="form-input" placeholder="Nouveau mot de passe">
                </div>
                <div class="form-group">
                    <label class="form-label">Confirmer le nouveau mot de passe</label>
                    <input type="password" id="confirmNewPassword" class="form-input" placeholder="Confirmer">
                </div>
                <button class="btn btn-success btn-block" onclick="UIManager.changePassword()">
                    Modifier le mot de passe
                </button>
                <button class="btn btn-outline btn-block mt-10" onclick="UIManager.showProfile()">
                    Annuler
                </button>
            </div>
        `;
        
        document.getElementById('modalTitle').textContent = 'Changer le mot de passe';
        document.getElementById('modalBody').innerHTML = html;
    },
    
    async changePassword() {
        const currentPassword = document.getElementById('currentPassword').value;
        const newPassword = document.getElementById('newPassword').value;
        const confirmNewPassword = document.getElementById('confirmNewPassword').value;
        
        const result = await AuthManager.changePassword(currentPassword, newPassword, confirmNewPassword);
        
        if (result.success) {
            showNotification('Mot de passe modifié avec succès', 'success');
            this.showProfile();
        } else {
            showNotification(result.error, 'error');
        }
    },
    
    confirmLogout() {
        if (confirm('Êtes-vous sûr de vouloir vous déconnecter ?')) {
            AuthManager.logout();
            this.closeModal();
            showNotification('Déconnexion réussie', 'success');
        }
    },
    
    // ==================== FORMULAIRES AUTH ====================
    
    showLoginForm() {
        document.getElementById('loginForm')?.classList.remove('hidden');
        document.getElementById('registerForm')?.classList.add('hidden');
        document.getElementById('forgotPasswordForm')?.classList.add('hidden');
    },
    
    showRegisterForm() {
        this.showScreen('authScreen');
        document.getElementById('loginForm')?.classList.add('hidden');
        document.getElementById('registerForm')?.classList.remove('hidden');
        document.getElementById('forgotPasswordForm')?.classList.add('hidden');
    },
    
    showForgotPasswordForm() {
        document.getElementById('loginForm')?.classList.add('hidden');
        document.getElementById('registerForm')?.classList.add('hidden');
        document.getElementById('forgotPasswordForm')?.classList.remove('hidden');
    },
    
    // ==================== MODAL ====================
    
    showModal() {
        document.getElementById('modal')?.classList.add('active');
    },
    
    closeModal() {
        document.getElementById('modal')?.classList.remove('active');
    },
    
    // ==================== NAVIGATION ====================
    
    goHome() {
        if (AuthManager.isAdmin()) {
            this.showScreen('adminScreen');
            this.populateAdminDashboard();
        } else {
            this.currentGradeId = null;
            this.currentModuleId = null;
            this.showScreen('mainScreen');
            this.populateGradesList();
        }
    },
    
    goBack() {
        if (this.currentGradeId) {
            this.currentGradeId = null;
            this.showScreen('mainScreen');
            this.populateGradesList();
        } else {
            this.goHome();
        }
    }
};


// ==================== FONCTIONS GLOBALES ====================

// Authentification - login, register, forgotPassword définies ci-dessous avec validations

// Fonction de connexion globale
async function login() {
    const email = document.getElementById('loginEmail')?.value?.trim();
    const password = document.getElementById('loginPassword')?.value;

    if (!email || !password) {
        showNotification('Veuillez remplir tous les champs', 'error');
        return;
    }

    showLoading('Connexion...');
    const result = await AuthManager.login(email, password);
    hideLoading();

    if (result.success) {
        showNotification(`Bienvenue ${result.user.name} !`, 'success');
        // Effacer les champs
        document.getElementById('loginEmail').value = '';
        document.getElementById('loginPassword').value = '';
    } else {
        showNotification(result.error, 'error');
    }
}

// Fonction d'inscription globale
async function register() {
    const code = document.getElementById('registerCode')?.value?.trim().toUpperCase();
    const name = document.getElementById('registerName')?.value?.trim();
    const email = document.getElementById('registerEmail')?.value?.trim();
    const password = document.getElementById('registerPassword')?.value;
    const confirmPassword = document.getElementById('registerConfirmPassword')?.value;

    // Validations
    if (!code || !name || !email || !password || !confirmPassword) {
        showNotification('Veuillez remplir tous les champs', 'error');
        return;
    }

    if (password !== confirmPassword) {
        showNotification('Les mots de passe ne correspondent pas', 'error');
        return;
    }

    if (password.length < 6) {
        showNotification('Le mot de passe doit contenir au moins 6 caractères', 'error');
        return;
    }

    showLoading('Création du compte...');
    const result = await AuthManager.register(code, name, email, password, confirmPassword);
    hideLoading();

    if (result.success) {
        showNotification('Compte créé avec succès !', 'success');
        // Effacer les champs
        document.getElementById('registerCode').value = '';
        document.getElementById('registerName').value = '';
        document.getElementById('registerEmail').value = '';
        document.getElementById('registerPassword').value = '';
        document.getElementById('registerConfirmPassword').value = '';
        // Retour à la connexion
        showLoginForm();
    } else {
        showNotification(result.error, 'error');
    }
}

// Fonction mot de passe oublié globale
async function forgotPassword() {
    const email = document.getElementById('forgotEmail')?.value?.trim();

    if (!email) {
        showNotification('Veuillez entrer votre email', 'error');
        return;
    }

    showLoading('Envoi en cours...');
    const result = await AuthManager.forgotPassword(email);
    hideLoading();

    if (result.success) {
        showNotification(`Instructions envoyées à ${email}`, 'success');
        document.getElementById('forgotEmail').value = '';
        showLoginForm();
    } else {
        showNotification(result.error, 'error');
    }
}

function loginAsGuest() {
    const result = AuthManager.loginAsGuest();
    if (result.success) {
        showNotification('Mode invité - Accès limité à la 1ère ceinture', 'warning');
    }
}

function logout() {
    AuthManager.logout();
    showNotification('Déconnexion réussie', 'success');
}

// Navigation (fonctions globales pour les onclick HTML)
function goHome() {
    UIManager.goHome();
}

function goBack() {
    UIManager.goBack();
}

function showProfile() {
    UIManager.showProfile();
}

function showBadges() {
    UIManager.showBadges();
}

function showLoginForm() {
    UIManager.showLoginForm();
}

function showRegisterForm() {
    UIManager.showRegisterForm();
}

function showForgotPasswordForm() {
    UIManager.showForgotPasswordForm();
}

function closeModal() {
    UIManager.closeModal();
}

console.log('✅ Partie 5/6 chargée: Gestionnaire Programme + Interface Utilisateur');
// ==================== ADMINISTRATION ====================

var AdminManager = {
    
    currentTab: 'users',
    
    // Peupler le tableau de bord admin
    async populateDashboard() {
        await this.updateStats();
        this.showTab('users');
    },
    
    // Mettre à jour les statistiques
    async updateStats() {
        const container = document.getElementById('adminStats');
        if (!container) return;
        
        let usersCount = 0;
        let codesCount = 0;
        
        try {
            const usersResult = await firebaseManager.getAllUsers();
            if (usersResult.success) {
                usersCount = usersResult.data.length;
            }
            
            const codesResult = await firebaseManager.getAllAccessCodes();
            if (codesResult.success) {
                codesCount = codesResult.data.filter(c => !c.used).length;
            }
        } catch (error) {
            console.error('Erreur chargement stats admin:', error);
        }
        
        const juniorGrades = Object.keys(PROGRAM_JUNIOR_DEFAULT).length;
        const adultGrades = Object.keys(PROGRAM_ADULT_DEFAULT).length;
        const totalTechniques = this.countAllTechniques();
        
        container.innerHTML = `
            <div class="stats-grid">
                <div class="stat-card primary">
                    <div class="stat-icon">👥</div>
                    <div class="stat-number">${usersCount}</div>
                    <div class="stat-label">Utilisateurs</div>
                </div>
                <div class="stat-card success">
                    <div class="stat-icon">🎓</div>
                    <div class="stat-number">${juniorGrades + adultGrades}</div>
                    <div class="stat-label">Ceintures</div>
                </div>
                <div class="stat-card warning">
                    <div class="stat-icon">🥋</div>
                    <div class="stat-number">${totalTechniques}</div>
                    <div class="stat-label">Techniques</div>
                </div>
                <div class="stat-card info">
                    <div class="stat-icon">🔑</div>
                    <div class="stat-number">${codesCount}</div>
                    <div class="stat-label">Codes disponibles</div>
                </div>
            </div>
        `;
    },
    
    countAllTechniques() {
        let total = 0;
        
        for (const grade of Object.values(PROGRAM_JUNIOR_DEFAULT)) {
            for (const module of Object.values(grade.modules)) {
                total += module.techniques.length;
            }
        }
        
        for (const grade of Object.values(PROGRAM_ADULT_DEFAULT)) {
            for (const module of Object.values(grade.modules)) {
                total += module.techniques.length;
            }
        }
        
        return total;
    },
    
    // Afficher un onglet
    showTab(tabName) {
        this.currentTab = tabName;
        
        // Mettre à jour les onglets actifs
        document.querySelectorAll('.admin-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelector(`[onclick="AdminManager.showTab('${tabName}')"]`)?.classList.add('active');
        
        // Mettre à jour le contenu
        document.querySelectorAll('.admin-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(`admin-${tabName}`)?.classList.add('active');
        
        // Charger le contenu de l'onglet
        switch (tabName) {
            case 'users':
                this.loadUsersTab();
                break;
            case 'codes':
                this.loadCodesTab();
                break;
            case 'program':
                this.loadProgramTab();
                break;
            case 'settings':
                this.loadSettingsTab();
                break;
        }
    },
    
    // ==================== ONGLET UTILISATEURS ====================
    
    async loadUsersTab() {
        const container = document.getElementById('usersList');
        if (!container) return;
        
        container.innerHTML = '<div class="loading-text">Chargement...</div>';
        
        try {
            const result = await firebaseManager.getAllUsers();
            
            if (!result.success || result.data.length === 0) {
                container.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-state-icon">👥</div>
                        <div class="empty-state-title">Aucun utilisateur</div>
                        <div class="empty-state-description">Les utilisateurs apparaîtront ici une fois inscrits.</div>
                    </div>
                `;
                return;
            }
            
            const users = result.data.sort((a, b) => 
                new Date(b.createdAt) - new Date(a.createdAt)
            );
            
            let html = `
                <div class="admin-section">
                    <div class="search-box">
                        <span class="search-icon">🔍</span>
                        <input type="text" class="search-input" placeholder="Rechercher un utilisateur..." 
                               onkeyup="AdminManager.filterUsers(this.value)">
                    </div>
                </div>
                <div class="user-list" id="usersListContent">
            `;
            
            for (const user of users) {
                const completedCount = user.completedTechniques?.length || 0;
                const accountType = this.getAccountTypeName(user.accountType);
                
                html += `
                    <div class="user-item" data-name="${user.name.toLowerCase()}" data-email="${user.email?.toLowerCase() || ''}">
                        <div class="user-info">
                            <div class="user-name">
                                ${user.name}
                                ${user.accountType === ACCOUNT_TYPES.ADMIN ? '<span class="user-badge admin">Admin</span>' : ''}
                                ${user.accountType === ACCOUNT_TYPES.TEACHER ? '<span class="user-badge teacher">Prof</span>' : ''}
                            </div>
                            <div class="user-email">${user.email || 'N/A'}</div>
                            <div class="user-meta">
                                ${accountType} | ${completedCount} techniques | 
                                Inscrit le ${new Date(user.createdAt).toLocaleDateString('fr-FR')}
                            </div>
                        </div>
                        <div class="user-actions">
                            <button class="btn btn-small btn-primary" onclick="AdminManager.viewUserDetails('${user.id}')">
                                Voir
                            </button>
                            <button class="btn btn-small btn-warning" onclick="AdminManager.resetUserProgress('${user.id}')">
                                Reset
                            </button>
                            ${user.accountType !== ACCOUNT_TYPES.ADMIN ? `
                                <button class="btn btn-small btn-danger" onclick="AdminManager.deleteUser('${user.id}')">
                                    Suppr.
                                </button>
                            ` : ''}
                        </div>
                    </div>
                `;
            }
            
            html += '</div>';
            container.innerHTML = html;
            
        } catch (error) {
            console.error('Erreur chargement utilisateurs:', error);
            container.innerHTML = `
                <div class="alert alert-error">
                    <span class="alert-icon">❌</span>
                    <span class="alert-message">Erreur lors du chargement des utilisateurs</span>
                </div>
            `;
        }
    },
    
    getAccountTypeName(type) {
        const types = {
            [ACCOUNT_TYPES.GUEST]: 'Invité',
            [ACCOUNT_TYPES.CHILD]: 'Junior',
            [ACCOUNT_TYPES.ADULT]: 'Adulte',
            [ACCOUNT_TYPES.TEACHER]: 'Professeur',
            [ACCOUNT_TYPES.ADMIN]: 'Admin'
        };
        return types[type] || 'Utilisateur';
    },
    
    filterUsers(query) {
        const q = query.toLowerCase();
        document.querySelectorAll('.user-item').forEach(item => {
            const name = item.dataset.name;
            const email = item.dataset.email;
            const visible = name.includes(q) || email.includes(q);
            item.style.display = visible ? 'flex' : 'none';
        });
    },
    
    async viewUserDetails(userId) {
        showLoading('Chargement...');
        
        try {
            const result = await firebaseManager.getUser(userId);
            hideLoading();
            
            if (!result.success) {
                showNotification('Utilisateur non trouvé', 'error');
                return;
            }
            
            const user = result.data;
            const stats = {
                techniques: user.completedTechniques?.length || 0,
                badges: user.badges?.length || 0,
                views: user.totalViews || 0,
                grades: user.unlockedGrades?.length || 1
            };
            
            let html = `
                <div class="user-detail">
                    <div class="profile-header" style="margin-bottom: 20px;">
                        <div class="profile-avatar">${user.name.charAt(0).toUpperCase()}</div>
                        <div class="profile-name">${user.name}</div>
                        <div class="profile-email">${user.email}</div>
                        <div class="profile-type-tag">${this.getAccountTypeName(user.accountType)}</div>
                    </div>
                    
                    <div class="stats-grid" style="margin-bottom: 20px;">
                        <div class="stat-card primary" style="padding: 10px;">
                            <div class="stat-number" style="font-size: 24px;">${stats.techniques}</div>
                            <div class="stat-label">Techniques</div>
                        </div>
                        <div class="stat-card success" style="padding: 10px;">
                            <div class="stat-number" style="font-size: 24px;">${stats.badges}</div>
                            <div class="stat-label">Badges</div>
                        </div>
                        <div class="stat-card info" style="padding: 10px;">
                            <div class="stat-number" style="font-size: 24px;">${stats.views}</div>
                            <div class="stat-label">Vues</div>
                        </div>
                    </div>
                    
                    <div class="admin-section">
                        <div class="admin-section-title">Informations</div>
                        <p><strong>ID :</strong> ${user.id}</p>
                        <p><strong>Créé le :</strong> ${new Date(user.createdAt).toLocaleString('fr-FR')}</p>
                        <p><strong>Dernière connexion :</strong> ${user.lastLogin ? new Date(user.lastLogin).toLocaleString('fr-FR') : 'N/A'}</p>
                        <p><strong>Connexions totales :</strong> ${user.loginCount || 1}</p>
                        <p><strong>Jours consécutifs :</strong> ${user.consecutiveLogins || 1}</p>
                    </div>
                    
                    <div class="admin-section mt-20">
                        <div class="admin-section-title">Gérer les ceintures</div>
                        <div class="form-group">
                            <label class="form-label">Débloquer une ceinture :</label>
                            <select id="unlockGradeSelect" class="form-input">
                                <optgroup label="Programme Junior">
                                    ${Object.entries(PROGRAM_JUNIOR_DEFAULT).map(([id, grade]) => `
                                        <option value="${id}" ${user.unlockedGrades?.includes(id) ? 'disabled' : ''}>
                                            ${grade.frenchName} ${user.unlockedGrades?.includes(id) ? '(débloqué)' : ''}
                                        </option>
                                    `).join('')}
                                </optgroup>
                                <optgroup label="Programme Adulte">
                                    ${Object.entries(PROGRAM_ADULT_DEFAULT).map(([id, grade]) => `
                                        <option value="${id}" ${user.unlockedGrades?.includes(id) ? 'disabled' : ''}>
                                            ${grade.frenchName} ${user.unlockedGrades?.includes(id) ? '(débloqué)' : ''}
                                        </option>
                                    `).join('')}
                                </optgroup>
                            </select>
                        </div>
                        <button class="btn btn-success btn-small" onclick="AdminManager.unlockGradeForUser('${userId}')">
                            Débloquer
                        </button>
                    </div>
                    
                    <div class="admin-section mt-20">
                        <div class="admin-section-title">Badges spéciaux</div>
                        <div class="manual-badges-grid">
                            ${Object.entries(BADGES).filter(([_, b]) => b.manual).map(([id, badge]) => `
                                <div class="manual-badge-item">
                                    <span class="badge-icon">${badge.icon}</span>
                                    <span>${badge.name}</span>
                                    ${user.badges?.includes(id) ? `
                                        <button class="btn btn-small btn-danger" onclick="AdminManager.removeManualBadge('${userId}', '${id}')">
                                            Retirer
                                        </button>
                                    ` : `
                                        <button class="btn btn-small btn-success" onclick="AdminManager.giveManualBadge('${userId}', '${id}')">
                                            Attribuer
                                        </button>
                                    `}
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    
                    <div class="admin-section mt-20">
                        <div class="admin-section-title">Badges actuels (${user.badges?.length || 0})</div>
                        <div class="user-badges-list">
                            ${user.badges?.length > 0 ? user.badges.map(badgeId => {
                                const badge = BADGES[badgeId];
                                return badge ? `<span class="user-badge-tag">${badge.icon} ${badge.name}</span>` : '';
                            }).join('') : '<p class="text-muted">Aucun badge</p>'}
                        </div>
                    </div>
                    
                    <div class="admin-section mt-20">
                        <div class="admin-section-title">Changer le type de compte</div>
                        <div class="form-group">
                            <select id="changeAccountType" class="form-input">
                                <option value="${ACCOUNT_TYPES.CHILD}" ${user.accountType === ACCOUNT_TYPES.CHILD ? 'selected' : ''}>Junior (Enfant)</option>
                                <option value="${ACCOUNT_TYPES.ADULT}" ${user.accountType === ACCOUNT_TYPES.ADULT ? 'selected' : ''}>Adulte</option>
                                <option value="${ACCOUNT_TYPES.TEACHER}" ${user.accountType === ACCOUNT_TYPES.TEACHER ? 'selected' : ''}>Professeur</option>
                                <option value="${ACCOUNT_TYPES.ADMIN}" ${user.accountType === ACCOUNT_TYPES.ADMIN ? 'selected' : ''}>Administrateur</option>
                            </select>
                        </div>
                        <button class="btn btn-primary btn-small" onclick="AdminManager.changeAccountType('${userId}')">
                            Modifier
                        </button>
                    </div>
                </div>
            `;
            
            document.getElementById('modalTitle').textContent = 'Détails utilisateur';
            document.getElementById('modalBody').innerHTML = html;
            UIManager.showModal();
            
        } catch (error) {
            hideLoading();
            console.error('Erreur:', error);
            showNotification('Erreur lors du chargement', 'error');
        }
    },
    
    async unlockGradeForUser(userId) {
        const gradeId = document.getElementById('unlockGradeSelect').value;
        
        try {
            const userResult = await firebaseManager.getUser(userId);
            if (!userResult.success) {
                showNotification('Utilisateur non trouvé', 'error');
                return;
            }
            
            const user = userResult.data;
            
            if (user.unlockedGrades?.includes(gradeId)) {
                showNotification('Ceinture déjà débloquée', 'warning');
                return;
            }
            
            const updatedGrades = [...(user.unlockedGrades || []), gradeId];
            
            await firebaseManager.updateUser(userId, {
                unlockedGrades: updatedGrades
            });
            
            const grade = ProgramManager.getGrade(gradeId);
            showNotification(`Ceinture ${grade?.frenchName || gradeId} débloquée`, 'success');
            
            // Rafraîchir la vue
            this.viewUserDetails(userId);
            
        } catch (error) {
            console.error('Erreur:', error);
            showNotification('Erreur lors du déblocage', 'error');
        }
    },
    
    async giveManualBadge(userId, badgeId) {
        try {
            const result = await BadgeManager.giveManualBadge(userId, badgeId);
            
            if (result.success) {
                showNotification(`Badge ${BADGES[badgeId]?.name} attribué`, 'success');
                this.viewUserDetails(userId);
            } else {
                showNotification(result.error, 'error');
            }
        } catch (error) {
            console.error('Erreur:', error);
            showNotification('Erreur lors de l\'attribution', 'error');
        }
    },
    
    async removeManualBadge(userId, badgeId) {
        try {
            const result = await BadgeManager.removeManualBadge(userId, badgeId);
            
            if (result.success) {
                showNotification(`Badge ${BADGES[badgeId]?.name} retiré`, 'info');
                this.viewUserDetails(userId);
            } else {
                showNotification(result.error, 'error');
            }
        } catch (error) {
            console.error('Erreur:', error);
            showNotification('Erreur lors du retrait', 'error');
        }
    },
    
    async changeAccountType(userId) {
        const newType = document.getElementById('changeAccountType').value;
        
        try {
            await firebaseManager.updateUser(userId, {
                accountType: newType,
                unlockedGrades: AuthManager.getInitialUnlockedGrades(newType)
            });
            
            showNotification('Type de compte modifié', 'success');
            this.viewUserDetails(userId);
            
        } catch (error) {
            console.error('Erreur:', error);
            showNotification('Erreur lors de la modification', 'error');
        }
    },
    
    async resetUserProgress(userId) {
        if (!confirm('Êtes-vous sûr de vouloir réinitialiser la progression de cet utilisateur ?')) {
            return;
        }
        
        try {
            const userResult = await firebaseManager.getUser(userId);
            if (!userResult.success) {
                showNotification('Utilisateur non trouvé', 'error');
                return;
            }
            
            const accountType = userResult.data.accountType;
            
            await firebaseManager.updateUser(userId, {
                completedTechniques: [],
                badges: [],
                unlockedGrades: AuthManager.getInitialUnlockedGrades(accountType),
                videosWatched: 0,
                techniqueViews: {},
                totalViews: 0
            });
            
            showNotification('Progression réinitialisée', 'success');
            this.loadUsersTab();
            
        } catch (error) {
            console.error('Erreur:', error);
            showNotification('Erreur lors de la réinitialisation', 'error');
        }
    },
    
    async deleteUser(userId) {
        if (!confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ? Cette action est irréversible.')) {
            return;
        }
        
        try {
            await firebaseManager.deleteUser(userId);
            showNotification('Utilisateur supprimé', 'success');
            this.loadUsersTab();
            this.updateStats();
            
        } catch (error) {
            console.error('Erreur:', error);
            showNotification('Erreur lors de la suppression', 'error');
        }
    },
    
    // ==================== ONGLET CODES ====================
    
    async loadCodesTab() {
        const container = document.getElementById('codesList');
        if (!container) return;
        
        container.innerHTML = '<div class="loading-text">Chargement...</div>';
        
        try {
            const result = await firebaseManager.getAllAccessCodes();
            const codes = result.success ? result.data : [];
            
            const unusedCodes = codes.filter(c => !c.used);
            const usedCodes = codes.filter(c => c.used);
            
            let html = `
                <div class="admin-section">
                    <div class="admin-section-title">Générer des codes</div>
                    <div class="form-group">
                        <label class="form-label">Type de code :</label>
                        <select id="newCodeType" class="form-input">
                            <option value="child">Junior (Enfant)</option>
                            <option value="adult">Adulte</option>
                            <option value="teacher">Professeur</option>
                            <option value="admin">Administrateur</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Nombre de codes :</label>
                        <input type="number" id="newCodeCount" class="form-input" value="5" min="1" max="50">
                    </div>
                    <button class="btn btn-success" onclick="AdminManager.generateCodes()">
                        🔑 Générer les codes
                    </button>
                </div>
                
                <div class="admin-section mt-20">
                    <div class="admin-section-title">Codes disponibles (${unusedCodes.length})</div>
                    <div class="code-list">
            `;
            
            if (unusedCodes.length === 0) {
                html += `
                    <div class="empty-state" style="padding: 20px;">
                        <div class="empty-state-icon">🔑</div>
                        <div class="empty-state-title">Aucun code disponible</div>
                        <div class="empty-state-description">Générez des codes ci-dessus.</div>
                    </div>
                `;
            } else {
                for (const code of unusedCodes.slice(0, 50)) { // Limiter l'affichage
                    html += `
                        <div class="code-item">
                            <div>
                                <div class="code-value">${code.code}</div>
                                <div class="code-type ${code.type === 'admin' ? 'admin' : ''}">
                                    ${this.getCodeTypeName(code.type)}
                                </div>
                            </div>
                            <div>
                                <button class="btn btn-small btn-outline" onclick="AdminManager.copyCode('${code.code}')">
                                    📋 Copier
                                </button>
                                <button class="btn btn-small btn-danger" onclick="AdminManager.deleteCode('${code.code}')">
                                    🗑️
                                </button>
                            </div>
                        </div>
                    `;
                }
            }
            
            html += `
                    </div>
                </div>
                
                <div class="admin-section mt-20">
                    <div class="admin-section-title">Codes utilisés (${usedCodes.length})</div>
                    <div class="code-list" style="max-height: 200px; overflow-y: auto;">
            `;
            
            if (usedCodes.length === 0) {
                html += '<p class="text-muted text-center">Aucun code utilisé</p>';
            } else {
                for (const code of usedCodes.slice(0, 20)) {
                    html += `
                        <div class="code-item" style="opacity: 0.6;">
                            <div>
                                <div class="code-value">${code.code}</div>
                                <div class="code-type">
                                    Utilisé le ${new Date(code.usedAt).toLocaleDateString('fr-FR')}
                                </div>
                            </div>
                        </div>
                    `;
                }
            }
            
            html += `
                    </div>
                </div>
            `;
            
            container.innerHTML = html;
            
        } catch (error) {
            console.error('Erreur chargement codes:', error);
            container.innerHTML = `
                <div class="alert alert-error">
                    <span class="alert-icon">❌</span>
                    <span class="alert-message">Erreur lors du chargement des codes</span>
                </div>
            `;
        }
    },
    
    getCodeTypeName(type) {
        const types = {
            'child': 'Junior',
            'adult': 'Adulte',
            'teacher': 'Professeur',
            'admin': 'Administrateur'
        };
        return types[type] || 'Standard';
    },
    
    async generateCodes() {
        const type = document.getElementById('newCodeType').value;
        const count = parseInt(document.getElementById('newCodeCount').value) || 5;
        
        showLoading('Génération des codes...');
        
        const result = await AccessCodeManager.generateCodes(count, type);
        
        hideLoading();
        
        if (result.success) {
            showNotification(`${result.codes.length} code(s) généré(s)`, 'success');
            this.loadCodesTab();
            this.updateStats();
        } else {
            showNotification(result.error, 'error');
        }
    },
    
    copyCode(code) {
        navigator.clipboard.writeText(code).then(() => {
            showNotification('Code copié !', 'success');
        }).catch(() => {
            // Fallback
            const input = document.createElement('input');
            input.value = code;
            document.body.appendChild(input);
            input.select();
            document.execCommand('copy');
            document.body.removeChild(input);
            showNotification('Code copié !', 'success');
        });
    },
    
    async deleteCode(code) {
        if (!confirm(`Supprimer le code ${code} ?`)) return;
        
        const result = await AccessCodeManager.deleteCode(code);
        
        if (result.success) {
            showNotification('Code supprimé', 'success');
            this.loadCodesTab();
            this.updateStats();
        } else {
            showNotification(result.error || 'Erreur', 'error');
        }
    },
    
    // ==================== ONGLET PROGRAMME ====================
    
    loadProgramTab() {
        const container = document.getElementById('programAdmin');
        if (!container) return;
        
        const juniorGrades = Object.values(PROGRAM_JUNIOR_DEFAULT).sort((a, b) => a.order - b.order);
        const adultGrades = Object.values(PROGRAM_ADULT_DEFAULT).sort((a, b) => a.order - b.order);
        
        let html = `
            <div class="admin-section">
                <div class="admin-section-title">Programme Junior (${juniorGrades.length} ceintures)</div>
                <div class="form-group">
                    <select id="adminJuniorGradeSelect" class="form-input" onchange="AdminManager.loadGradeForEdit('junior')">
                        <option value="">-- Sélectionner une ceinture --</option>
                        ${juniorGrades.map(g => `<option value="${g.id}">${g.frenchName}</option>`).join('')}
                    </select>
                </div>
            </div>
            
            <div class="admin-section mt-20">
                <div class="admin-section-title">Programme Adulte (${adultGrades.length} ceintures)</div>
                <div class="form-group">
                    <select id="adminAdultGradeSelect" class="form-input" onchange="AdminManager.loadGradeForEdit('adult')">
                        <option value="">-- Sélectionner une ceinture --</option>
                        ${adultGrades.map(g => `<option value="${g.id}">${g.frenchName}</option>`).join('')}
                    </select>
                </div>
            </div>
            
            <div id="gradeEditContainer" class="mt-20"></div>
            
            <div class="admin-section mt-30">
                <div class="admin-section-title">Actions globales</div>
                <div class="flex gap-10 flex-wrap">
                    <button class="btn btn-primary" onclick="AdminManager.exportProgram()">
                        📥 Exporter le programme
                    </button>
                    <button class="btn btn-secondary" onclick="AdminManager.showImportDialog()">
                        📤 Importer un programme
                    </button>
                </div>
            </div>
        `;
        
        container.innerHTML = html;
    },
    
    loadGradeForEdit(programType) {
        const selectId = programType === 'junior' ? 'adminJuniorGradeSelect' : 'adminAdultGradeSelect';
        const gradeId = document.getElementById(selectId).value;
        
        // Reset l'autre select
        const otherId = programType === 'junior' ? 'adminAdultGradeSelect' : 'adminJuniorGradeSelect';
        document.getElementById(otherId).value = '';
        
        const container = document.getElementById('gradeEditContainer');
        
        if (!gradeId) {
            container.innerHTML = '';
            return;
        }
        
        const grade = ProgramManager.getGrade(gradeId);
        if (!grade) {
            container.innerHTML = '<p class="text-muted">Ceinture non trouvée</p>';
            return;
        }
        
        let html = `
            <div class="admin-section">
                <div class="admin-section-title">${grade.frenchName} - ${grade.name}</div>
                <p class="text-muted">${grade.duration} | ${grade.hours}h | ${grade.color}</p>
        `;
        
        for (const [moduleId, module] of Object.entries(grade.modules)) {
            html += `
                <div class="module-card">
                    <div class="module-title">${module.frenchName}</div>
                    <div class="module-subtitle">${module.name} - ${module.techniques.length} techniques</div>
                    
                    <div class="technique-grid">
                        ${module.techniques.map(tech => `
                            <div class="technique-card" style="cursor: pointer;" 
                                 onclick="AdminManager.editTechnique('${gradeId}', '${moduleId}', '${tech.id}')">
                                <div class="technique-name">${tech.frenchName}</div>
                                <div class="technique-name-viet">${tech.name}</div>
                                ${tech.videoUrl ? '<span class="technique-badge video">📹</span>' : ''}
                                ${tech.imageUrl ? '<span class="technique-badge image">🖼️</span>' : ''}
                            </div>
                        `).join('')}
                    </div>
                    
                    <button class="btn btn-small btn-success mt-10" onclick="AdminManager.addTechnique('${gradeId}', '${moduleId}')">
                        + Ajouter une technique
                    </button>
                </div>
            `;
        }
        
        html += `
                <button class="btn btn-success mt-20" onclick="AdminManager.addModule('${gradeId}')">
                    + Ajouter un module
                </button>
            </div>
        `;
        
        container.innerHTML = html;
    },
    
    editTechnique(gradeId, moduleId, techniqueId) {
        const technique = ProgramManager.getTechnique(gradeId, moduleId, techniqueId);
        if (!technique) {
            showNotification('Technique non trouvée', 'error');
            return;
        }
        
        const html = `
            <div class="form-group">
                <label class="form-label">Nom français :</label>
                <input type="text" id="editTechFrench" class="form-input" value="${technique.frenchName}">
            </div>
            <div class="form-group">
                <label class="form-label">Nom vietnamien :</label>
                <input type="text" id="editTechViet" class="form-input" value="${technique.name}">
            </div>
            <div class="form-group">
                <label class="form-label">Description :</label>
                <textarea id="editTechDesc" class="form-input form-textarea">${technique.description || ''}</textarea>
            </div>
            
            <div class="media-type-selector">
                <h4>Média de la technique</h4>
                <div class="form-group">
                    <label class="form-label">Type de média :</label>
                    <select id="editMediaType" class="form-input" onchange="AdminManager.toggleMediaFields()">
                        <option value="none" ${!technique.videoUrl && !technique.imageUrl ? 'selected' : ''}>Aucun</option>
                        <option value="video" ${technique.videoUrl ? 'selected' : ''}>Vidéo YouTube</option>
                        <option value="image" ${technique.imageUrl ? 'selected' : ''}>Image</option>
                    </select>
                </div>
                
                <div id="videoFields" class="media-fields ${technique.videoUrl ? '' : 'hidden'}">
                    <div class="form-group">
                        <label class="form-label">URL YouTube :</label>
                        <input type="url" id="editTechVideo" class="form-input" value="${technique.videoUrl || ''}" 
                               placeholder="https://youtube.com/watch?v=...">
                    </div>
                </div>
                
                <div id="imageFields" class="media-fields ${technique.imageUrl ? '' : 'hidden'}">
                    <div class="form-group">
                        <label class="form-label">URL de l'image :</label>
                        <input type="url" id="editTechImage" class="form-input" value="${technique.imageUrl || ''}" 
                               placeholder="https://exemple.com/image.jpg">
                    </div>
                </div>
            </div>
            
            <div class="mt-20 flex gap-10">
                <button class="btn btn-success" onclick="AdminManager.saveTechnique('${gradeId}', '${moduleId}', '${techniqueId}')">
                    💾 Sauvegarder
                </button>
                <button class="btn btn-danger" onclick="AdminManager.deleteTechnique('${gradeId}', '${moduleId}', '${techniqueId}')">
                    🗑️ Supprimer
                </button>
            </div>
        `;
        
        document.getElementById('modalTitle').textContent = 'Modifier la technique';
        document.getElementById('modalBody').innerHTML = html;
        UIManager.showModal();
    },
    
    toggleMediaFields() {
        const type = document.getElementById('editMediaType')?.value || 
                     document.getElementById('newMediaType')?.value;
        
        const videoFields = document.getElementById('videoFields') || document.getElementById('newVideoFields');
        const imageFields = document.getElementById('imageFields') || document.getElementById('newImageFields');
        
        if (videoFields) videoFields.classList.add('hidden');
        if (imageFields) imageFields.classList.add('hidden');
        
        if (type === 'video' && videoFields) {
            videoFields.classList.remove('hidden');
        } else if (type === 'image' && imageFields) {
            imageFields.classList.remove('hidden');
        }
    },
    
    async saveTechnique(gradeId, moduleId, techniqueId) {
        const frenchName = document.getElementById('editTechFrench').value.trim();
        const vietName = document.getElementById('editTechViet').value.trim();
        const description = document.getElementById('editTechDesc').value.trim();
        const mediaType = document.getElementById('editMediaType').value;
        
        let videoUrl = '';
        let imageUrl = '';
        
        if (mediaType === 'video') {
            videoUrl = document.getElementById('editTechVideo').value.trim();
        } else if (mediaType === 'image') {
            imageUrl = document.getElementById('editTechImage').value.trim();
        }
        
        if (!frenchName || !vietName) {
            showNotification('Noms français et vietnamien requis', 'error');
            return;
        }
        
        // Mettre à jour la technique
        const program = PROGRAM_JUNIOR_DEFAULT[gradeId] ? PROGRAM_JUNIOR_DEFAULT : PROGRAM_ADULT_DEFAULT;
        const technique = program[gradeId]?.modules[moduleId]?.techniques.find(t => t.id === techniqueId);
        
        if (technique) {
            technique.frenchName = frenchName;
            technique.name = vietName;
            technique.description = description;
            technique.videoUrl = videoUrl;
            technique.imageUrl = imageUrl;
            
            // Sauvegarder dans Firebase
            await firebaseManager.saveProgram(
                PROGRAM_JUNIOR_DEFAULT[gradeId] ? 'junior' : 'adult',
                program
            );
            
            showNotification('Technique mise à jour', 'success');
            UIManager.closeModal();
            this.loadGradeForEdit(PROGRAM_JUNIOR_DEFAULT[gradeId] ? 'junior' : 'adult');
        } else {
            showNotification('Erreur: technique non trouvée', 'error');
        }
    },
    
    async deleteTechnique(gradeId, moduleId, techniqueId) {
        if (!confirm('Supprimer cette technique ?')) return;
        
        const program = PROGRAM_JUNIOR_DEFAULT[gradeId] ? PROGRAM_JUNIOR_DEFAULT : PROGRAM_ADULT_DEFAULT;
        const module = program[gradeId]?.modules[moduleId];
        
        if (module) {
            module.techniques = module.techniques.filter(t => t.id !== techniqueId);
            
            await firebaseManager.saveProgram(
                PROGRAM_JUNIOR_DEFAULT[gradeId] ? 'junior' : 'adult',
                program
            );
            
            showNotification('Technique supprimée', 'success');
            UIManager.closeModal();
            this.loadGradeForEdit(PROGRAM_JUNIOR_DEFAULT[gradeId] ? 'junior' : 'adult');
        }
    },
    
    addTechnique(gradeId, moduleId) {
        const html = `
            <div class="form-group">
                <label class="form-label">Nom français :</label>
                <input type="text" id="newTechFrench" class="form-input">
            </div>
            <div class="form-group">
                <label class="form-label">Nom vietnamien :</label>
                <input type="text" id="newTechViet" class="form-input">
            </div>
            <div class="form-group">
                <label class="form-label">Description :</label>
                <textarea id="newTechDesc" class="form-input form-textarea"></textarea>
            </div>
            
            <div class="media-type-selector">
                <h4>Média de la technique</h4>
                <div class="form-group">
                    <select id="newMediaType" class="form-input" onchange="AdminManager.toggleMediaFields()">
                        <option value="none">Aucun</option>
                        <option value="video">Vidéo YouTube</option>
                        <option value="image">Image</option>
                    </select>
                </div>
                
                <div id="newVideoFields" class="media-fields hidden">
                    <div class="form-group">
                        <label class="form-label">URL YouTube :</label>
                        <input type="url" id="newTechVideo" class="form-input" placeholder="https://youtube.com/watch?v=...">
                    </div>
                </div>
                
                <div id="newImageFields" class="media-fields hidden">
                    <div class="form-group">
                        <label class="form-label">URL de l'image :</label>
                        <input type="url" id="newTechImage" class="form-input" placeholder="https://exemple.com/image.jpg">
                    </div>
                </div>
            </div>
            
            <button class="btn btn-success btn-block mt-20" onclick="AdminManager.saveNewTechnique('${gradeId}', '${moduleId}')">
                Ajouter la technique
            </button>
        `;
        
        document.getElementById('modalTitle').textContent = 'Nouvelle technique';
        document.getElementById('modalBody').innerHTML = html;
        UIManager.showModal();
    },
    
    async saveNewTechnique(gradeId, moduleId) {
        const frenchName = document.getElementById('newTechFrench').value.trim();
        const vietName = document.getElementById('newTechViet').value.trim();
        const description = document.getElementById('newTechDesc').value.trim();
        const mediaType = document.getElementById('newMediaType').value;
        
        let videoUrl = '';
        let imageUrl = '';
        
        if (mediaType === 'video') {
            videoUrl = document.getElementById('newTechVideo').value.trim();
        } else if (mediaType === 'image') {
            imageUrl = document.getElementById('newTechImage').value.trim();
        }
        
        if (!frenchName || !vietName) {
            showNotification('Noms français et vietnamien requis', 'error');
            return;
        }
        
        const program = PROGRAM_JUNIOR_DEFAULT[gradeId] ? PROGRAM_JUNIOR_DEFAULT : PROGRAM_ADULT_DEFAULT;
        const module = program[gradeId]?.modules[moduleId];
        
        if (module) {
            const newTech = {
                id: Utils.generateId(),
                name: vietName,
                frenchName: frenchName,
                description: description,
                videoUrl: videoUrl,
                imageUrl: imageUrl
            };
            
            module.techniques.push(newTech);
            
            await firebaseManager.saveProgram(
                PROGRAM_JUNIOR_DEFAULT[gradeId] ? 'junior' : 'adult',
                program
            );
            
            showNotification('Technique ajoutée', 'success');
            UIManager.closeModal();
            this.loadGradeForEdit(PROGRAM_JUNIOR_DEFAULT[gradeId] ? 'junior' : 'adult');
        }
    },
    
    addModule(gradeId) {
        const html = `
            <div class="form-group">
                <label class="form-label">Nom français :</label>
                <input type="text" id="newModuleFrench" class="form-input" placeholder="Ex: Coups de pied">
            </div>
            <div class="form-group">
                <label class="form-label">Nom vietnamien :</label>
                <input type="text" id="newModuleViet" class="form-input" placeholder="Ex: Đá">
            </div>
            <button class="btn btn-success btn-block mt-20" onclick="AdminManager.saveNewModule('${gradeId}')">
                Ajouter le module
            </button>
        `;
        
        document.getElementById('modalTitle').textContent = 'Nouveau module';
        document.getElementById('modalBody').innerHTML = html;
        UIManager.showModal();
    },
    
    async saveNewModule(gradeId) {
        const frenchName = document.getElementById('newModuleFrench').value.trim();
        const vietName = document.getElementById('newModuleViet').value.trim();
        
        if (!frenchName || !vietName) {
            showNotification('Noms requis', 'error');
            return;
        }
        
        const moduleId = vietName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
        const program = PROGRAM_JUNIOR_DEFAULT[gradeId] ? PROGRAM_JUNIOR_DEFAULT : PROGRAM_ADULT_DEFAULT;
        
        if (program[gradeId]) {
            program[gradeId].modules[moduleId] = {
                id: moduleId,
                name: vietName,
                frenchName: frenchName,
                techniques: []
            };
            
            await firebaseManager.saveProgram(
                PROGRAM_JUNIOR_DEFAULT[gradeId] ? 'junior' : 'adult',
                program
            );
            
            showNotification('Module ajouté', 'success');
            UIManager.closeModal();
            this.loadGradeForEdit(PROGRAM_JUNIOR_DEFAULT[gradeId] ? 'junior' : 'adult');
        }
    },
    
    exportProgram() {
        const data = {
            junior: PROGRAM_JUNIOR_DEFAULT,
            adult: PROGRAM_ADULT_DEFAULT,
            exportDate: new Date().toISOString(),
            version: APP_CONFIG.VERSION
        };
        
        const dataStr = JSON.stringify(data, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `voviprog_programme_${new Date().toISOString().split('T')[0]}.json`;
        link.click();
        
        URL.revokeObjectURL(url);
        showNotification('Programme exporté', 'success');
    },
    
    showImportDialog() {
        const html = `
            <div class="form-group">
                <label class="form-label">Fichier JSON du programme :</label>
                <input type="file" id="programImportFile" accept=".json" class="form-input">
            </div>
            <div class="alert alert-warning mt-10">
                <span class="alert-icon">⚠️</span>
                <span class="alert-message">L'import remplacera tout le programme actuel.</span>
            </div>
            <button class="btn btn-success btn-block mt-20" onclick="AdminManager.importProgram()">
                Importer
            </button>
        `;
        
        document.getElementById('modalTitle').textContent = 'Importer un programme';
        document.getElementById('modalBody').innerHTML = html;
        UIManager.showModal();
    },
    
    async importProgram() {
        const fileInput = document.getElementById('programImportFile');
        const file = fileInput?.files[0];
        
        if (!file) {
            showNotification('Sélectionnez un fichier', 'error');
            return;
        }
        
        try {
            const text = await file.text();
            const data = JSON.parse(text);
            
            if (!data.junior && !data.adult) {
                showNotification('Format de fichier invalide', 'error');
                return;
            }
            
            if (!confirm('Cette action va remplacer tout le programme. Continuer ?')) {
                return;
            }
            
            if (data.junior) {
                Object.assign(PROGRAM_JUNIOR_DEFAULT, data.junior);
                await firebaseManager.saveProgram('junior', PROGRAM_JUNIOR_DEFAULT);
            }
            
            if (data.adult) {
                Object.assign(PROGRAM_ADULT_DEFAULT, data.adult);
                await firebaseManager.saveProgram('adult', PROGRAM_ADULT_DEFAULT);
            }
            
            showNotification('Programme importé avec succès', 'success');
            UIManager.closeModal();
            this.loadProgramTab();
            
        } catch (error) {
            console.error('Erreur import:', error);
            showNotification('Erreur lors de l\'import', 'error');
        }
    },
    
    // ==================== ONGLET PARAMÈTRES ====================
    
    loadSettingsTab() {
        const container = document.getElementById('settingsAdmin');
        if (!container) return;
        
        container.innerHTML = `
            <div class="admin-section">
                <div class="admin-section-title">Informations système</div>
                <p><strong>Version :</strong> ${APP_CONFIG.VERSION}</p>
                <p><strong>Créé par :</strong> ${APP_CONFIG.COMPANY}</p>
                <p><strong>Application :</strong> ${APP_CONFIG.APP_NAME}</p>
            </div>
            
            <div class="admin-section mt-20">
                <div class="admin-section-title">Code Admin Maître</div>
                <p class="text-muted">Ce code permet de créer des comptes administrateur.</p>
                <div class="code-item" style="margin-top: 10px;">
                    <div class="code-value">${APP_CONFIG.MASTER_ADMIN_CODE}</div>
                    <button class="btn btn-small btn-outline" onclick="AdminManager.copyCode('${APP_CONFIG.MASTER_ADMIN_CODE}')">
                        📋 Copier
                    </button>
                </div>
            </div>
            
            <div class="admin-section mt-20">
                <div class="admin-section-title">⚠️ Zone dangereuse</div>
                <p class="text-muted">Ces actions sont irréversibles.</p>
                <div class="flex gap-10 flex-wrap mt-10">
                    <button class="btn btn-danger" onclick="AdminManager.resetAllProgress()">
                        🔄 Réinitialiser toutes les progressions
                    </button>
                    <button class="btn btn-danger" onclick="AdminManager.deleteAllCodes()">
                        🗑️ Supprimer tous les codes
                    </button>
                </div>
            </div>
        `;
    },
    
    async resetAllProgress() {
        if (!confirm('Réinitialiser la progression de TOUS les utilisateurs ?')) return;
        if (!confirm('Dernière confirmation. Cette action est IRRÉVERSIBLE.')) return;
        
        showLoading('Réinitialisation...');
        
        try {
            const result = await firebaseManager.getAllUsers();
            
            if (result.success) {
                for (const user of result.data) {
                    await firebaseManager.updateUser(user.id, {
                        completedTechniques: [],
                        badges: [],
                        unlockedGrades: AuthManager.getInitialUnlockedGrades(user.accountType),
                        videosWatched: 0,
                        techniqueViews: {},
                        totalViews: 0
                    });
                }
            }
            
            hideLoading();
            showNotification('Toutes les progressions ont été réinitialisées', 'success');
            this.updateStats();
            
        } catch (error) {
            hideLoading();
            console.error('Erreur:', error);
            showNotification('Erreur lors de la réinitialisation', 'error');
        }
    },
    
    async deleteAllCodes() {
        if (!confirm('Supprimer TOUS les codes d\'accès non utilisés ?')) return;
        
        showLoading('Suppression...');
        
        try {
            const result = await firebaseManager.getAllAccessCodes();
            
            if (result.success) {
                const unusedCodes = result.data.filter(c => !c.used);
                
                for (const code of unusedCodes) {
                    await firebaseManager.deleteAccessCode(code.code);
                }
            }
            
            hideLoading();
            showNotification('Codes supprimés', 'success');
            this.loadCodesTab();
            this.updateStats();
            
        } catch (error) {
            hideLoading();
            console.error('Erreur:', error);
            showNotification('Erreur lors de la suppression', 'error');
        }
    }
};

// Fonction globale pour le tableau de bord admin
function populateAdminDashboard() {
    AdminManager.populateDashboard();
}

// Fonction globale pour les onglets admin
function showAdminTab(tabName) {
    AdminManager.showTab(tabName);
}


// ==================== CÉLÉBRATION ====================

function showCelebration() {
    const celebration = document.createElement('div');
    celebration.className = 'celebration';
    document.body.appendChild(celebration);
    
    const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#ffd93d', '#6c5ce7', '#a8e6cf', '#dc143c', '#ffd700', '#1e3c72'];
    
    // Créer les confettis
    for (let i = 0; i < 150; i++) {
        setTimeout(() => {
            const confetti = document.createElement('div');
            confetti.className = 'confetti';
            confetti.style.left = Math.random() * 100 + 'vw';
            confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            confetti.style.animationDelay = Math.random() * 2 + 's';
            confetti.style.transform = `rotate(${Math.random() * 360}deg)`;
            celebration.appendChild(confetti);
        }, i * 20);
    }
    
    // Supprimer après l'animation
    setTimeout(() => {
        celebration.remove();
    }, 5000);
}


// ==================== INITIALISATION DE L'APPLICATION ====================

async function initializeApp() {
    console.log(`🥋 ${APP_CONFIG.appName} v${APP_CONFIG.version}`);
    console.log(`📦 Créé par ${APP_CONFIG.company}`);
    
    showLoading('Initialisation...');
    
    try {
        // Initialiser Firebase
        await firebaseManager.initialize();
        
        // Charger les programmes depuis Firebase (si personnalisés)
        const juniorResult = await firebaseManager.getProgram('junior');
        if (juniorResult.success && juniorResult.data) {
            Object.assign(PROGRAM_JUNIOR_DEFAULT, juniorResult.data);
            AppState.programJunior = PROGRAM_JUNIOR_DEFAULT;
        }
        
        const adultResult = await firebaseManager.getProgram('adult');
        if (adultResult.success && adultResult.data) {
            Object.assign(PROGRAM_ADULT_DEFAULT, adultResult.data);
            AppState.programAdult = PROGRAM_ADULT_DEFAULT;
        }
        
        // Initialiser l'interface
        UIManager.init();
        
        hideLoading();
        
        console.log('✅ Application initialisée avec succès');
        
    } catch (error) {
        hideLoading();
        console.error('❌ Erreur d\'initialisation:', error);
        
        // Mode hors-ligne ou erreur - continuer quand même
        showNotification('Mode hors-ligne activé', 'warning');
        UIManager.init();
    }
}


// ==================== DÉMARRAGE ====================

// Attendre le chargement du DOM
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}

// Gestion des erreurs globales
// ==================== FONCTIONS UTILITAIRES GLOBALES ====================

/**
 * Affiche l'overlay de chargement
 */
function showLoading(message = 'Chargement...') {
    let overlay = document.getElementById('loadingOverlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'loadingOverlay';
        overlay.className = 'loading-overlay';
        overlay.innerHTML = `
            <div class="loading-spinner"></div>
            <div class="loading-text">${message}</div>
        `;
        document.body.appendChild(overlay);
    } else {
        const textEl = overlay.querySelector('.loading-text');
        if (textEl) textEl.textContent = message;
        overlay.style.display = 'flex';
    }
}

/**
 * Cache l'overlay de chargement
 */
function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.style.display = 'none';
    }
}

/**
 * Affiche une notification toast
 */
function showNotification(message, type = 'info') {
    // Supprimer les notifications existantes
    document.querySelectorAll('.notification').forEach(n => n.remove());

    const notification = document.createElement('div');
    notification.className = `notification ${type}`;

    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };

    notification.innerHTML = `
        <span class="notification-icon">${icons[type] || icons.info}</span>
        <span class="notification-message">${message}</span>
        <button class="notification-close" onclick="this.parentElement.remove()">×</button>
    `;

    document.body.appendChild(notification);

    // Auto-fermeture après 5 secondes
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

/**
 * Affiche un modal
 */
function showModal() {
    const modal = document.getElementById('modal');
    if (modal) {
        modal.classList.add('active');
    }
}

// ==================== GESTION DES ERREURS ====================

window.onerror = function(msg, url, lineNo, columnNo, error) {
    console.error('Erreur globale:', msg, url, lineNo, columnNo, error);
    return false;
};

// Gestion des promesses rejetées non gérées
window.addEventListener('unhandledrejection', function(event) {
    console.error('Promesse rejetée:', event.reason);
});

// Gestion de la visibilité de la page (économie de ressources)
document.addEventListener('visibilitychange', function() {
    if (document.hidden) {
        console.log('📴 Application en arrière-plan');
    } else {
        console.log('📱 Application au premier plan');
        // Rafraîchir les données si nécessaire
        if (AppState.currentUser && !AppState.currentUser.isGuest) {
            // Optionnel: recharger les données utilisateur
        }
    }
});

// Export des modules pour utilisation externe (si nécessaire)
window.VoviProg = {
    AppState,
    AuthManager,
    ProgramManager,
    TechniqueManager,
    BadgeManager,
    UIManager,
    AdminManager,
    Utils,
    EventBus
};

console.log('✅ Partie 6/6 chargée: Administration + Initialisation');
console.log('🎉 VoviProg JavaScript complet!');