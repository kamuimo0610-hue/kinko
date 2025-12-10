
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";

// --- Configuration ---
// Validation Rules (答えの定義)
// 0: A-F, 1: G-K, 2: L-P, 3: Q-U, 4: V-Z
const CHECKS = [/[a-f]/i, /[g-k]/i, /[l-p]/i, /[q-u]/i, /[v-z]/i];
const MAX_ATTEMPTS = 2; // チャンスは2回（2回間違えると爆発）

// --- Sound Manager (Web Audio API) ---
// ブラウザ標準機能で音を合成します（外部ファイル不要）
const SoundManager = {
  ctx: null as AudioContext | null,
  
  // ユーザー操作時にコンテキストを開始する
  init: () => {
    if (!SoundManager.ctx) {
      SoundManager.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (SoundManager.ctx.state === 'suspended') {
      SoundManager.ctx.resume().catch(() => {});
    }
  },

  // 基本的なトーン再生
  playTone: (freq: number, type: OscillatorType, duration: number, vol: number = 0.1, delay: number = 0) => {
    if (!SoundManager.ctx) return;
    const ctx = SoundManager.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    
    gain.gain.setValueAtTime(vol, ctx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + duration);
  },

  // タイピング音
  playType: () => {
    SoundManager.init();
    SoundManager.playTone(800 + Math.random() * 200, 'sine', 0.08, 0.1);
  },
  
  // 決定ボタン音
  playButton: () => {
    SoundManager.init();
    SoundManager.playTone(600, 'square', 0.1, 0.1);
    SoundManager.playTone(1200, 'square', 0.2, 0.1, 0.1);
  },
  
  // ナビゲーションボタン音（少し軽め）
  playNav: () => {
    SoundManager.init();
    SoundManager.playTone(400, 'square', 0.05, 0.1);
  },

  // ハッキング中のノイズ（ループ再生用IDを返す）
  playHackingLoop: () => {
    SoundManager.init();
    const id = window.setInterval(() => {
      if(Math.random() > 0.3 && SoundManager.ctx) {
         SoundManager.playTone(1000 + Math.random() * 3000, 'sawtooth', 0.03, 0.05);
      }
    }, 40);
    return id;
  },

  // 金庫のハンドル回転音
  playRatchet: () => {
    SoundManager.init();
    SoundManager.playTone(150, 'sawtooth', 0.05, 0.2);
  },

  // エラー/失敗音
  playError: () => {
    SoundManager.init();
    SoundManager.playTone(150, 'sawtooth', 0.4, 0.3);
    SoundManager.playTone(100, 'sawtooth', 0.4, 0.3, 0.1);
  },

  // 成功ファンファーレ
  playSuccess: () => {
    SoundManager.init();
    const base = 523.25; // C5
    // 明るいメジャーコードのアルペジオ
    SoundManager.playTone(base, 'triangle', 0.3, 0.2, 0);
    SoundManager.playTone(base * 1.25, 'triangle', 0.3, 0.2, 0.1); // E
    SoundManager.playTone(base * 1.5, 'triangle', 0.3, 0.2, 0.2); // G
    SoundManager.playTone(base * 2, 'triangle', 1.0, 0.2, 0.3); // C6
    
    // キラキラ音
    setTimeout(() => {
        for(let i=0; i<5; i++) {
             SoundManager.playTone(2000 + i*200, 'sine', 0.1, 0.05, i*0.05);
        }
    }, 400);
  },

  // 爆発音（ホワイトノイズ生成）
  playExplosion: () => {
    SoundManager.init();
    const ctx = SoundManager.ctx;
    if (!ctx) return;
    
    const bufferSize = ctx.sampleRate * 2; // 2秒
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1000, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(10, ctx.currentTime + 1.5);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(1.0, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }
};

// --- Styles ---
const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&family=M+PLUS+Rounded+1c:wght@400;800&display=swap');

  :root {
    --minion-yellow: #F5E050;
    --minion-blue: #005696;
    --vault-silver: #ecf0f1;
    --vault-dark: #bdc3c7;
    --alert-red: #e74c3c;
    --terminal-green: #00ff00;
  }

  * { box-sizing: border-box; }

  body {
    margin: 0;
    padding: 0;
    overflow: hidden;
    font-family: 'M PLUS Rounded 1c', sans-serif;
    background-color: #111;
  }

  /* --- Layout & Background --- */
  .app-container {
    display: flex;
    justify-content: center;
    align-items: center;
    height: 100vh;
    width: 100vw;
    background-color: var(--minion-yellow);
    transition: background-color 0.5s ease;
    perspective: 1200px;
    overflow: hidden;
  }

  .app-container.hacking-mode { background-color: #000; }
  .app-container.vault-mode { background-color: #2c3e50; }
  .app-container.game-over-mode { background-color: #000; }
  
  /* Hard Screen Shake for Explosion */
  .app-container.exploding {
    animation: shakeHard 0.5s cubic-bezier(.36,.07,.19,.97) both;
  }
  @keyframes shakeHard {
    0% { transform: translate(0, 0) rotate(0); }
    10% { transform: translate(-20px, -20px) rotate(-5deg); }
    20% { transform: translate(20px, 20px) rotate(5deg); }
    30% { transform: translate(-20px, 20px) rotate(-5deg); }
    40% { transform: translate(20px, -20px) rotate(5deg); }
    50% { transform: translate(0, 0) rotate(0); }
    60% { transform: translate(-10px, -10px) rotate(-2deg); }
    100% { transform: translate(0, 0) rotate(0); }
  }

  /* --- Minion Device UI (Input Screen) --- */
  .device-container {
    position: relative;
    width: 90%;
    max-width: 550px;
    padding: 30px;
    text-align: center;
    background: #e0e0e0;
    border: 8px solid var(--minion-blue);
    border-radius: 20px;
    box-shadow: 0 10px 20px rgba(0, 0, 0, 0.3), inset 0 0 20px rgba(0, 0, 0, 0.1);
    transform-style: preserve-3d;
    z-index: 10;
  }
  
  .device-container.hidden { display: none; }

  .screen-area {
    background: #1a1a1a;
    border: 4px solid #555;
    border-radius: 10px;
    padding: 20px;
    margin-bottom: 20px;
    box-shadow: inset 0 0 10px #000;
    color: #fff;
    position: relative;
    overflow: hidden;
  }
  
  /* Scanline effect */
  .screen-area::before {
    content: " ";
    position: absolute; top: 0; left: 0; bottom: 0; right: 0;
    background: linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.25) 50%);
    background-size: 100% 4px;
    z-index: 2;
    pointer-events: none;
  }

  @keyframes float {
    0% { transform: translateY(0px) rotate(0deg); }
    50% { transform: translateY(-15px) rotate(1deg); }
    100% { transform: translateY(0px) rotate(0deg); }
  }
  .floating { animation: float 6s ease-in-out infinite; }

  h1 {
    color: var(--minion-yellow);
    font-size: 1.5rem;
    margin-bottom: 20px;
    text-shadow: 0 0 5px var(--minion-yellow);
  }

  .pass-input-group {
    display: flex;
    justify-content: center;
    gap: 8px;
    margin-bottom: 10px;
    position: relative;
    z-index: 3;
  }

  /* Navigation Buttons */
  .nav-row {
    display: flex;
    justify-content: center;
    gap: 20px;
    margin-bottom: 15px;
    z-index: 5;
    position: relative;
  }
  .nav-btn {
    background-color: #666 !important;
    border: 3px solid #444 !important;
    padding: 0 !important;
    width: 60px !important;
    height: 45px !important;
    font-size: 1.5rem !important;
    line-height: 40px !important;
    border-radius: 8px !important;
    box-shadow: 0 4px 0 #222 !important;
    color: #fff !important;
    font-weight: bold;
    cursor: pointer;
  }
  .nav-btn:active {
    transform: translateY(4px) !important;
    box-shadow: none !important;
  }

  .char-input {
    width: 55px;
    height: 70px;
    font-size: 2.5rem;
    text-align: center;
    border: 2px solid var(--minion-blue);
    background: #000;
    color: var(--terminal-green);
    font-family: 'Courier Prime', monospace;
    outline: none;
    border-radius: 5px;
    text-transform: uppercase;
    box-shadow: 0 0 5px var(--terminal-green);
  }
  .char-input:focus {
    border-color: var(--minion-yellow);
    box-shadow: 0 0 15px var(--minion-yellow);
  }

  button.action-btn {
    background-color: var(--minion-blue);
    color: #fff;
    border: none;
    padding: 15px 40px;
    font-size: 1.2rem;
    border-radius: 50px;
    cursor: pointer;
    font-weight: 800;
    box-shadow: 0 4px 0 #003366;
    transition: all 0.1s;
    position: relative;
    z-index: 3;
  }
  button.action-btn:active { transform: translateY(4px); box-shadow: none; }

  .status-msg {
    margin-top: 15px;
    font-size: 1rem;
    color: var(--minion-yellow);
    min-height: 1.5em;
  }

  /* --- Immersive Hacking Overlay --- */
  .hacking-overlay {
    position: fixed;
    top: 0; left: 0; width: 100vw; height: 100vh;
    background: #000;
    color: var(--terminal-green);
    font-family: 'Courier Prime', monospace;
    padding: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    z-index: 9999;
    transition: opacity 0.5s;
    overflow: hidden;
  }
  .hacking-overlay.fade-out { opacity: 0; pointer-events: none; }
  
  .hacking-bg-text {
    position: absolute;
    top: 0; left: 0; width: 100%; height: 100%;
    font-size: 14px;
    line-height: 14px;
    word-break: break-all;
    opacity: 0.3;
    pointer-events: none;
    user-select: none;
    text-align: left;
  }

  .hacking-center-box {
    position: relative;
    z-index: 2;
    background: rgba(0,0,0,0.8);
    padding: 20px 40px;
    border: 2px solid var(--terminal-green);
    border-radius: 10px;
    text-align: center;
    box-shadow: 0 0 20px var(--terminal-green);
  }

  /* --- Wide Cartoon Vault CSS --- */
  .vault-scene-wrapper {
    position: relative;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    animation: slideUp 0.8s ease-out;
  }
  @keyframes slideUp { from { transform: translateY(100px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }

  .safe-box {
    width: 600px;
    height: 400px;
    background-color: var(--vault-silver);
    border: 10px solid var(--minion-blue);
    border-radius: 30px;
    position: relative;
    box-shadow: 0 25px 0 #003366, 0 40px 30px rgba(0,0,0,0.4);
    display: flex;
    justify-content: center;
    align-items: center;
  }
  /* Shake Animation */
  .safe-box.shake { animation: shake 0.5s cubic-bezier(.36,.07,.19,.97) both infinite; }
  @keyframes shake { 10%, 90% { transform: translate3d(-2px, 0, 0); } 20%, 80% { transform: translate3d(4px, 0, 0); } 30%, 50%, 70% { transform: translate3d(-8px, 0, 0); } 40%, 60% { transform: translate3d(8px, 0, 0); } }

  .safe-interior {
    position: absolute;
    width: 90%;
    height: 90%;
    background: radial-gradient(circle, #fff, #ffd700);
    border-radius: 20px;
    overflow: hidden; /* Default hidden for closed state */
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    z-index: 1;
    box-shadow: inset 0 0 20px rgba(0,0,0,0.5);
  }
  
  /* When revealed, allow content to pop out */
  .safe-interior.revealed {
    overflow: visible;
  }

  /* Sunburst */
  .sunburst {
    position: absolute; width: 200%; height: 200%;
    background: repeating-conic-gradient(from 0deg, rgba(255, 255, 255, 0.4) 0deg 10deg, transparent 10deg 20deg);
    animation: spin 10s linear infinite; z-index: -1;
  }
  @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

  /* Reward Container */
  .minion-party {
    z-index: 20; /* Higher than door frame when popped out */
    text-align: center;
    transform: scale(0) translateY(50px);
    opacity: 0;
    transition: transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.5s;
    display: flex;
    flex-direction: column;
    align-items: center;
    position: relative;
    padding-bottom: 10px;
  }
  /* POP OUT ANIMATION */
  .safe-door.open ~ .safe-interior .minion-party {
    transform: scale(1.3) translateY(-10px); /* Scale up and move up/forward */
    opacity: 1;
    transition-delay: 0.4s;
  }

  /* --- CSS Minion Character --- */
  .css-minion {
    position: relative;
    width: 100px;
    height: 160px;
    margin-bottom: 15px;
    animation: bounce 1s infinite alternate ease-in-out;
  }
  @keyframes bounce { from { transform: translateY(0); } to { transform: translateY(-20px); } }

  .minion-body {
    width: 100%; height: 100%;
    background: var(--minion-yellow);
    border-radius: 50px 50px 20px 20px;
    position: relative;
    overflow: hidden;
    border: 3px solid rgba(0,0,0,0.1);
  }
  
  .minion-goggle-strap {
    position: absolute; top: 40px; left: 0; width: 100%; height: 12px; background: #333;
  }
  
  .minion-goggle {
    position: absolute; top: 25px; left: 50%; transform: translateX(-50%);
    width: 50px; height: 50px;
    background: #ccc;
    border-radius: 50%;
    border: 5px solid #999;
    display: flex; justify-content: center; align-items: center;
    box-shadow: 0 4px 5px rgba(0,0,0,0.2);
  }
  
  .minion-eye {
    width: 30px; height: 30px; background: #fff; border-radius: 50%;
    position: relative;
  }
  
  .minion-pupil {
    width: 12px; height: 12px; background: #4a3b2a; border-radius: 50%;
    position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
  }
  .minion-pupil::after {
    content: ''; position: absolute; top: 3px; left: 3px; width: 4px; height: 4px; background: #fff; border-radius: 50%;
  }

  .minion-mouth {
    position: absolute; top: 90px; left: 50%; transform: translateX(-50%);
    width: 30px; height: 15px;
    border-bottom: 3px solid #333;
    border-radius: 0 0 30px 30px;
  }

  .minion-overalls {
    position: absolute; bottom: 0; width: 100%; height: 50px;
    background: var(--minion-blue);
    border-radius: 0 0 20px 20px;
  }
  .minion-overalls::before {
    content: ''; position: absolute; top: -15px; left: 50%; transform: translateX(-50%);
    width: 50px; height: 30px; background: var(--minion-blue);
    border-radius: 5px 5px 0 0;
  }
  .minion-pocket {
    position: absolute; bottom: 15px; left: 50%; transform: translateX(-50%);
    width: 25px; height: 20px; border: 2px solid #003366; border-radius: 0 0 5px 5px;
  }
  
  .minion-arm {
    position: absolute; top: 100px; width: 15px; height: 50px; background: var(--minion-yellow); z-index: -1;
  }
  .minion-arm.left { left: -5px; transform: rotate(30deg); }
  .minion-arm.right { right: -5px; transform: rotate(-30deg); }
  
  .minion-glove {
    position: absolute; bottom: -5px; left: -2px; width: 20px; height: 15px; background: #333; border-radius: 50%;
  }

  .minion-hair {
    position: absolute; top: 5px; left: 50%; transform: translateX(-50%);
    width: 2px; height: 10px; background: #333;
    box-shadow: 10px 0 #333, -10px 0 #333;
  }

  /* --- Success Text --- */
  .success-title { 
    font-size: 2.5rem; color: var(--minion-blue); text-shadow: 2px 2px 0 #fff; margin: 0;
    font-weight: 900;
  }

  /* Wide Door */
  .safe-door {
    position: absolute;
    width: 560px;
    height: 360px;
    background: linear-gradient(135deg, #ecf0f1 0%, #bdc3c7 100%);
    border: 4px solid #95a5a6;
    border-radius: 20px;
    z-index: 10;
    display: flex;
    justify-content: center;
    align-items: center;
    transform-origin: left center;
    transition: transform 1s cubic-bezier(0.4, 0, 0.2, 1);
    box-shadow: inset 5px 5px 15px rgba(255,255,255,1), 10px 0 20px rgba(0,0,0,0.3);
  }
  .safe-door.open { transform: perspective(1000px) rotateY(-105deg); }

  /* Handle */
  .handle-base {
    width: 140px; height: 140px;
    background: #e74c3c; border: 6px solid #c0392b;
    border-radius: 50%;
    position: relative;
    box-shadow: 0 5px 15px rgba(0,0,0,0.3);
    display: flex; justify-content: center; align-items: center;
    transition: transform 2s ease-out;
  }
  .handle-bar {
    position: absolute; width: 20px; height: 180px;
    background: #ecf0f1; border-radius: 10px; box-shadow: 0 2px 5px rgba(0,0,0,0.3);
  }
  .handle-bar:nth-child(2) { transform: rotate(90deg); }
  .handle-center {
    width: 50px; height: 50px; background: #fff; border-radius: 50%; z-index: 2;
    box-shadow: inset 0 -5px 5px rgba(0,0,0,0.1);
  }

  /* --- Advanced Explosion FX --- */
  .explosion-container {
    position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
    pointer-events: none; z-index: 9999;
    display: flex; justify-content: center; align-items: center;
    overflow: hidden;
  }

  .flash-screen {
    position: absolute; top: 0; left: 0; width: 100%; height: 100%;
    background: white;
    animation: flashFade 1s forwards ease-out;
  }
  @keyframes flashFade { 0% { opacity: 1; } 100% { opacity: 0; } }

  .fireball-core {
    position: absolute;
    width: 20px; height: 20px;
    background: radial-gradient(circle, #fff 0%, #ffaa00 30%, #ff4500 70%, transparent 100%);
    border-radius: 50%;
    transform: scale(1);
    animation: expandFire 1.2s forwards cubic-bezier(0.1, 1, 0.2, 1);
  }
  @keyframes expandFire {
    0% { transform: scale(0); opacity: 1; }
    30% { transform: scale(60); opacity: 0.9; }
    100% { transform: scale(100); opacity: 0; }
  }

  .particle {
    position: absolute;
    width: 10px; height: 10px;
    background: #444;
    border-radius: 50%;
    animation: flyOut 1s forwards cubic-bezier(0.2, 1, 0.3, 1);
  }
  @keyframes flyOut {
    0% { transform: translate(0, 0) scale(1); opacity: 1; }
    100% { transform: translate(var(--dx), var(--dy)) scale(0); opacity: 0; }
  }

  .game-over-screen {
    position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
    background: #000; color: #fff;
    display: flex; flex-direction: column; justify-content: center; align-items: center;
    z-index: 9000;
    animation: fadeIn 3s ease forwards;
  }
  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
`;

// --- Components ---

function ExplosionFX() {
  // Generate random particles
  const particles = Array.from({ length: 40 }).map((_, i) => {
    const angle = Math.random() * 2 * Math.PI;
    const dist = 500 + Math.random() * 500;
    const dx = Math.cos(angle) * dist + 'px';
    const dy = Math.sin(angle) * dist + 'px';
    const color = Math.random() > 0.5 ? '#ff4500' : '#333';
    return (
      <div 
        key={i} 
        className="particle" 
        style={{ 
          '--dx': dx, 
          '--dy': dy,
          backgroundColor: color,
          width: Math.random() * 20 + 5 + 'px',
          height: Math.random() * 20 + 5 + 'px'
        } as React.CSSProperties} 
      />
    );
  });

  return (
    <div className="explosion-container">
      <div className="flash-screen"></div>
      <div className="fireball-core"></div>
      {particles}
    </div>
  );
}

// --- Vault Component with Branching Logic ---
type VaultOutcome = "PENDING" | "OPEN" | "JAM" | "EXPLODE";

function CartoonVault({ outcome, onAnimationComplete, onReset }: { outcome: VaultOutcome, onAnimationComplete: () => void, onReset: () => void }) {
  const [handleDeg, setHandleDeg] = useState(0);
  const [doorOpen, setDoorOpen] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [showExplosion, setShowExplosion] = useState(false);

  useEffect(() => {
    // Sequence Logic
    
    // 1. Spin the handle immediately
    // Spin for 1.5s regardless of outcome
    const targetDeg = outcome === "OPEN" ? 720 : 500; // 500 is "stuck" angle
    
    // Sound Loop for spinning
    const spinInterval = setInterval(() => {
      SoundManager.playRatchet();
    }, 100);

    // Slight delay before spin starts for visual pacing
    const t1 = setTimeout(() => {
      setHandleDeg(targetDeg);
    }, 100);

    // 2. Resolve Outcome after spin (approx 1.5s)
    const t2 = setTimeout(() => {
      clearInterval(spinInterval); // Stop spin sound

      if (outcome === "OPEN") {
        setDoorOpen(true);
        SoundManager.playSuccess();
      } else if (outcome === "JAM") {
        // Retry visual
        setIsShaking(true);
        SoundManager.playError();
        setTimeout(() => {
          setIsShaking(false);
          onAnimationComplete(); 
        }, 1500);
      } else if (outcome === "EXPLODE") {
        // Explosion Sequence
        SoundManager.playExplosion();
        setShowExplosion(true);
        
        // Wait for explosion animation to cover screen before showing game over
        setTimeout(() => {
            onAnimationComplete(); 
        }, 1200);
      }
    }, 1600);

    return () => { 
        clearTimeout(t1); 
        clearTimeout(t2); 
        clearInterval(spinInterval);
    };
  }, [outcome]);

  return (
    <div className="vault-scene-wrapper">
      {/* Replaced old overlay with new FX component */}
      {showExplosion && <ExplosionFX />}
      
      <div className={`safe-box ${isShaking ? 'shake' : ''}`}>
        
        {/* Door */}
        <div className={`safe-door ${doorOpen ? 'open' : ''}`}>
          <div 
            className="handle-base" 
            style={{ transform: `rotate(${handleDeg}deg)` }}
          >
             <div className="handle-bar"></div>
             <div className="handle-bar"></div>
             <div className="handle-center"></div>
          </div>
        </div>

        {/* Interior */}
        <div className={`safe-interior ${doorOpen ? 'revealed' : ''}`}>
          <div className="sunburst"></div>
          <div className="minion-party">
            <div className="css-minion">
              <div className="minion-body">
                <div className="minion-hair"></div>
                <div className="minion-goggle-strap"></div>
                <div className="minion-goggle">
                  <div className="minion-eye">
                    <div className="minion-pupil"></div>
                  </div>
                </div>
                <div className="minion-mouth"></div>
                <div className="minion-overalls"></div>
                <div className="minion-pocket"></div>
              </div>
              <div className="minion-arm left"><div className="minion-glove"></div></div>
              <div className="minion-arm right"><div className="minion-glove"></div></div>
            </div>

            <div className="success-title">開いたー！</div>
            <p style={{ fontWeight: 'bold', color: '#333', marginTop: '5px', marginBottom: '10px' }}>Bello! よくやったね！</p>
            
            <div>
              <button 
                className="action-btn"
                onClick={onReset}
                style={{ 
                  background: '#fff', 
                  color: '#005696', 
                  border: '2px solid #005696',
                  fontSize: '1rem',
                  padding: '10px 30px',
                  boxShadow: 'none',
                  whiteSpace: 'nowrap'
                }}
              >
                もういちど あそぶ
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- Main App ---
function MinionApp() {
  const [inputs, setInputs] = useState(["", "", "", "", ""]);
  const [attempts, setAttempts] = useState(MAX_ATTEMPTS);
  const [focusedIndex, setFocusedIndex] = useState(0); // Track focus
  
  // States: GAME (Input), HACKING (Matrix), VAULT_ANIM (Handle Spin), GAME_OVER (Black screen)
  const [appMode, setAppMode] = useState<"GAME" | "HACKING" | "VAULT_ANIM" | "GAME_OVER">("GAME");
  const [vaultOutcome, setVaultOutcome] = useState<VaultOutcome>("PENDING");
  const [statusMsg, setStatusMsg] = useState("パスワード 5もじ いれてね");
  const [hackBgText, setHackBgText] = useState("");
  
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Focus management
  useEffect(() => {
    if (appMode === "GAME" && inputRefs.current[0]) {
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    }
  }, [appMode, attempts]);

  const handleInput = (index: number, val: string) => {
    if (appMode !== "GAME") return;
    
    // Play type sound
    if (val !== "") SoundManager.playType();

    const char = val.slice(-1).toUpperCase();
    const newInputs = [...inputs];
    newInputs[index] = char;
    setInputs(newInputs);
    if (char && index < 4) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (appMode !== "GAME") return;
    if (e.key === "Backspace" && !inputs[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === "Enter") handleUnlockAttempt();
  };

  const moveFocus = (direction: number) => {
    SoundManager.playNav();
    let newIndex = focusedIndex + direction;
    if (newIndex < 0) newIndex = 0;
    if (newIndex > 4) newIndex = 4;
    
    if (inputRefs.current[newIndex]) {
      inputRefs.current[newIndex]?.focus();
      // setFocusedIndex will be triggered by onFocus
    }
  };

  const handleUnlockAttempt = () => {
    SoundManager.playButton();
    const isComplete = inputs.every(c => c.length > 0);
    if (!isComplete) {
      setStatusMsg("エラー: 5もじ 全部うめて！");
      SoundManager.playError();
      return;
    }
    
    // Determine Result Logic BEFORE animation starts
    const isValid = inputs.every((char, i) => CHECKS[i].test(char));
    
    let outcome: VaultOutcome = "JAM";
    if (isValid) {
      outcome = "OPEN";
    } else {
      if (attempts <= 1) {
        outcome = "EXPLODE";
      } else {
        outcome = "JAM";
      }
    }
    setVaultOutcome(outcome);
    setAppMode("HACKING");
  };

  // Hacking Effect
  useEffect(() => {
    if (appMode === "HACKING") {
      // Start hacking sound loop
      const soundId = SoundManager.playHackingLoop();

      // Create a massive amount of random text to fill background
      const generateChunk = () => {
        let text = "";
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        for (let i = 0; i < 4000; i++) {
          text += chars.charAt(Math.floor(Math.random() * chars.length));
          if (i % 80 === 0) text += " "; // Occasional space
        }
        return text;
      };

      setHackBgText(generateChunk());

      // Animate background text rapidly
      const interval = setInterval(() => {
        setHackBgText(generateChunk());
      }, 80);

      // Duration: 2s
      const timeout = setTimeout(() => {
        clearInterval(interval);
        clearInterval(soundId); // Stop sound
        setAppMode("VAULT_ANIM");
      }, 2000);

      return () => {
        clearInterval(interval);
        clearInterval(soundId);
        clearTimeout(timeout);
      };
    }
  }, [appMode]);

  const handleVaultAnimationComplete = () => {
    if (vaultOutcome === "JAM") {
      setAttempts(prev => prev - 1);
      setAppMode("GAME");
      setStatusMsg("ぶぶー！ ちがうよ！ あかない！");
    } else if (vaultOutcome === "EXPLODE") {
      setAppMode("GAME_OVER");
    }
  };

  const resetGame = () => {
    SoundManager.playButton();
    setAttempts(MAX_ATTEMPTS);
    setStatusMsg("パスワード 5もじ いれてね");
    setInputs(["", "", "", "", ""]);
    setAppMode("GAME");
    setVaultOutcome("PENDING");
  };

  // Container Class Logic
  let containerClass = "app-container";
  if (appMode === "HACKING") containerClass += " hacking-mode";
  if (appMode === "VAULT_ANIM" || vaultOutcome === "OPEN") containerClass += " vault-mode";
  if (appMode === "GAME_OVER") containerClass += " game-over-mode";
  
  // Apply shake to container during explosion
  if (appMode === "VAULT_ANIM" && vaultOutcome === "EXPLODE") {
      containerClass += " exploding";
  }

  return (
    <div className={containerClass} onClick={() => SoundManager.init()}>
      <style>{STYLES}</style>

      {/* INPUT SCREEN */}
      {appMode === "GAME" && (
        <div className="device-container floating">
          <div className="screen-area">
            <h1>パスワード入力</h1>
            <div className="pass-input-group">
              {inputs.map((val, i) => (
                <input
                  key={i}
                  ref={el => { inputRefs.current[i] = el; }}
                  type="text"
                  className="char-input"
                  maxLength={1}
                  value={val}
                  onFocus={() => setFocusedIndex(i)}
                  onChange={(e) => handleInput(i, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(i, e)}
                  autoComplete="off"
                />
              ))}
            </div>
            
            {/* New Navigation Buttons */}
            <div className="nav-row">
                <button className="nav-btn" onClick={() => moveFocus(-1)}>←</button>
                <button className="nav-btn" onClick={() => moveFocus(1)}>→</button>
            </div>

            <div className="status-msg" style={{ color: statusMsg.includes("エラー") || statusMsg.includes("ぶぶ") ? "#ff5555" : "var(--minion-yellow)" }}>
              {statusMsg}
            </div>
            <div style={{ color: '#aaa', marginTop: '10px' }}>のこりチャンス: {attempts} かい</div>
          </div>
          <button className="action-btn" onClick={handleUnlockAttempt}>かいじょ！</button>
        </div>
      )}

      {/* HACKING OVERLAY */}
      {appMode === "HACKING" && (
        <div className="hacking-overlay">
          <div className="hacking-bg-text">{hackBgText}</div>
          <div className="hacking-center-box">
            <div style={{ fontSize: "2rem", marginBottom: "10px", fontWeight: "bold" }}>ACCESSING...</div>
            <div style={{ color: "yellow" }}>システム侵入中</div>
          </div>
        </div>
      )}

      {/* VAULT ANIMATION & RESULT */}
      {appMode === "VAULT_ANIM" && (
        <CartoonVault 
          outcome={vaultOutcome} 
          onAnimationComplete={handleVaultAnimationComplete}
          onReset={resetGame}
        />
      )}

      {/* GAME OVER SCREEN */}
      {appMode === "GAME_OVER" && (
        <div className="game-over-screen">
          {/* Removed emoji explosion */}
          <h1 style={{ color: '#e74c3c', fontSize: '3rem', marginBottom: '20px' }}>GAME OVER</h1>
          <p style={{fontSize: '1.2rem', marginBottom: '30px'}}>金庫はこっぱみじん...</p>
          <button className="action-btn" onClick={resetGame} style={{ marginTop: '20px', background: '#e74c3c' }}>リトライ</button>
        </div>
      )}
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(<MinionApp />);
